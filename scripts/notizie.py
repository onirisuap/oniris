"""ONIRIS · raccoglie le notizie su UFO e UAP dai feed pubblici di fonti ufficiali e testate riconosciute.

Uso: python scripts/notizie.py CARTELLA
Nella CARTELLA legge e aggiorna:
  notizie.json  {"t": "...", "voci": [{"id", "t", "u", "f", "r", "z", "c", "d", "l"}, ...]}
  inviati.json  elenco degli id già pubblicati sul canale Telegram
Del singolo articolo teniamo solo titolo, fonte, data e link: il testo resta sul sito della fonte.

Telegram (facoltativo): se esistono le variabili TELEGRAM_TOKEN e TELEGRAM_CHAT, le notizie nuove
di fonti ufficiali e testate riconosciute vengono pubblicate sul canale, al massimo MAX_POST per giro.
"""
import email.utils
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

UA = 'Mozilla/5.0 (compatible; ONIRIS/1.0; aggregatore di notizie, solo titoli e link)'
# nome, url del feed, affidabilità (uff = ufficiale, gio = testata riconosciuta, spe = specializzata),
# lingua, tutto = True se il feed parla solo di UFO/UAP (niente filtro per parole chiave)
FEED = [
    ('NASA', 'https://www.nasa.gov/feed/', 'uff', 'en', False),
    ('The Guardian', 'https://www.theguardian.com/world/ufos/rss', 'gio', 'en', True),
    ('BBC News', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'gio', 'en', False),
    ('BBC News', 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', 'gio', 'en', False),
    # la sezione UFO di NewsNation dà spazio anche a testimonianze e ipotesi non verificate: la teniamo tra le fonti da verificare
    ('NewsNation', 'https://www.newsnationnow.com/space/ufo/feed/', 'spe', 'en', True),
    ('The Hill', 'https://thehill.com/policy/defense/feed/', 'gio', 'en', False),
    ('Breaking Defense', 'https://breakingdefense.com/feed/', 'gio', 'en', False),
    ('Defense News', 'https://www.defensenews.com/arc/outboundfeeds/rss/', 'gio', 'en', False),
    ('Space.com', 'https://www.space.com/feeds/all', 'gio', 'en', False),
    ('Live Science', 'https://www.livescience.com/feeds/all', 'gio', 'en', False),
    ('Scientific American', 'https://www.scientificamerican.com/platform/syndication/rss/', 'gio', 'en', False),
    ('Euronews', 'https://www.euronews.com/rss', 'gio', 'en', False),
    ('CBC News', 'https://www.cbc.ca/webfeed/rss/rss-world', 'gio', 'en', False),
    ('Le Monde', 'https://www.lemonde.fr/rss/une.xml', 'gio', 'fr', False),
    ('Le Monde', 'https://www.lemonde.fr/sciences/rss_full.xml', 'gio', 'fr', False),
    ('ANSA', 'https://www.ansa.it/sito/ansait_rss.xml', 'gio', 'it', False),
    ('ANSA', 'https://www.ansa.it/canale_scienza/notizie/spazio_astronomia_rss.xml', 'gio', 'it', False),
    ('Il Post', 'https://www.ilpost.it/feed/', 'gio', 'it', False),
    ('la Repubblica', 'https://www.repubblica.it/rss/scienze/rss2.0.xml', 'gio', 'it', False),
    ('The Debrief', 'https://thedebrief.org/feed/', 'spe', 'en', False),
]
# parole che bastano da sole (cercate solo nel titolo)
PAROLE = re.compile(r"\b(UAPs?|UFOs?|OVNIs?|AARO|GEIPAN|unidentified anomalous|unidentified aerial|non-human intelligence|"
                    r"fenomeni aerei non identificati|phénomènes aérospatiaux non identifiés|PURSUE program)\b", re.I)
# rubriche di opinione e podcast: restano fuori, noi teniamo solo articoli di cronaca
PODCAST = re.compile(r'/podcasts?[-/]|/opinion/|/commento/', re.I)
# sezioni dei siti dedicate solo al tema (lì non serve la parola nel titolo)
SEZIONE = re.compile(r'/ufos?/', re.I)
# titoli che citano la sigla ma parlano d'altro
ESCLUDI = re.compile(r'\b(UFO (?:FC|Robot|361|Sweden)|Space ?X|Starliner)\b', re.I)
CAT = [('doc', r'declassif|desecret|release[sd]?\b|files?\b|documents?|records?|archiv|FOIA|PURSUE|tranche|rilasc|pubblica'),
       ('gov', r'Congress|Senate|House|hearing|Pentagon|AARO|government|parliament|parlament|governo|ministr|minist[eè]re|lawmaker|deputat|senat|commission|Department of War|army|military|militar|Air Force|Navy'),
       ('sci', r'scien|study|studio|étude|research|ricerc|NASA|telescope|telescopio|astronom|Galileo Project|Loeb|analysis|analisi|data\b|dati\b'),
       ('avv', r'sighting|spotted|seen|filmed|video|avvistament|observ|osservat|lights?\b|luci\b|sky\b|cielo|pilot|pilota')]
ZONE = [('USA', r'\b(US|U\.S\.|USA|American|America|Pentagon|Congress|Senate|NASA|AARO|FBI|CIA|Trump|Washington|Department of War|Stati Uniti|americano|américain)\b'),
        ('Regno Unito', r'\b(UK|Britain|British|England|Scotland|Wales|MoD|Regno Unito|britannic\w*)\b'),
        ('Francia', r'\b(France|French|GEIPAN|CNES|Francia|francese|française?)\b'),
        ('Italia', r'\b(Ital\w*|Aeronautica)\b'),
        ('Canada', r'\b(Canad\w*)\b'), ('Giappone', r'\b(Japan\w*|Giappon\w*|Japon)\b'),
        ('Brasile', r'\b(Brazil\w*|Brasil\w*|Varginha)\b'), ('Messico', r'\b(Mexic\w*|Messic\w*)\b'),
        ('Unione Europea', r'\b(EU|European Union|Brussels|Bruxelles|Unione Europea)\b'),
        ('Australia', r'\b(Australia\w*)\b'), ('Cina', r'\b(China|Chinese|Cina|cinese)\b'), ('Spazio', r'\b(Mars|Marte|interstellar|interstellare|3I/ATLAS|Oumuamua)\b')]
GIORNI = 75        # le notizie più vecchie escono dall'elenco
MAX_VOCI = 400
MAX_POST = 4       # pubblicazioni Telegram per giro, per non intasare il canale
FRESCHE = 48       # su Telegram vanno solo notizie uscite nelle ultime 48 ore
SITO = 'https://onirisuap.pages.dev/notizie'
MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']


def scarica(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*'})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read()


def testo(el, *nomi):
    for n in nomi:
        x = el.find(n)
        if x is not None:
            if x.text and x.text.strip():
                return x.text.strip()
            if x.get('href'):
                return x.get('href').strip()
    return ''


def data(s):
    if not s:
        return None
    try:
        d = email.utils.parsedate_to_datetime(s)
    except (TypeError, ValueError):
        try:
            d = datetime.fromisoformat(s.replace('Z', '+00:00'))
        except ValueError:
            return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def pulisci(t):
    t = re.sub(r'<[^>]+>', ' ', html.unescape(t or ''))
    return re.sub(r'\s+', ' ', t).strip()


def leggi_feed(xml):
    radice = ET.fromstring(xml)
    for el in radice.iter():
        if '}' in el.tag:
            el.tag = el.tag.split('}', 1)[1]
    voci = radice.findall('.//item') or radice.findall('.//entry')
    for v in voci:
        link = testo(v, 'link', 'guid')
        if v.find('link') is not None and v.find('link').get('href'):
            alt = [l for l in v.findall('link') if l.get('rel', 'alternate') == 'alternate']
            link = (alt[0] if alt else v.find('link')).get('href')
        yield pulisci(testo(v, 'title')), link.strip(), data(testo(v, 'pubDate', 'published', 'updated', 'date')), pulisci(testo(v, 'description', 'summary'))[:600]


def chiave(url):
    p = urllib.parse.urlsplit(url)
    return hashlib.sha1((p.netloc.replace('www.', '') + p.path.rstrip('/')).lower().encode()).hexdigest()[:12]


def valida(titolo, link, dedicato=False):
    if ESCLUDI.search(titolo) or PODCAST.search(link):
        return False
    return bool(dedicato or SEZIONE.search(link) or PAROLE.search(titolo))


def categoria(s):
    for c, rx in CAT:
        if re.search(rx, s, re.I):
            return c
    return 'gov'


def zona(s):
    z = [n for n, rx in ZONE if re.search(rx, s)]
    return ' · '.join(z[:2]) if z else 'Mondo'


def iso(d):
    return d.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%MZ')


def carica(percorso, vuoto):
    try:
        with open(percorso, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return vuoto


def telegram(metodo, dati):
    tok = os.environ.get('TELEGRAM_TOKEN', '').strip()
    req = urllib.request.Request('https://api.telegram.org/bot%s/%s' % (tok, metodo),
                                 data=json.dumps(dati).encode(), headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def messaggio(v):
    d = datetime.fromisoformat(v['d'].replace('Z', '+00:00'))
    lingua = {'en': ' · in inglese', 'fr': ' · in francese'}.get(v['l'], '')
    return ('🛰 <b>%s</b>\n%s · %d %s %d%s\n\n<a href="%s">Leggi alla fonte</a>  ·  <a href="%s">Tutte le notizie su ONIRIS</a>'
            % (html.escape(v['t'], quote=False), html.escape(v['f'], quote=False), d.day, MESI[d.month - 1], d.year, lingua, html.escape(v['u'], quote=True), SITO))


def main(cartella):
    os.makedirs(cartella, exist_ok=True)
    pn, pi = os.path.join(cartella, 'notizie.json'), os.path.join(cartella, 'inviati.json')
    # anche le notizie già salvate ripassano dal filtro, così una regola nuova pulisce l'elenco
    vecchie = {v['id']: v for v in carica(pn, {}).get('voci', []) if valida(v['t'], v['u'], v.get('k'))}
    affid = {nome: rel for nome, _, rel, _, _ in FEED}
    for v in vecchie.values():  # se cambiamo l'affidabilità di una fonte, vale anche per le notizie già salvate
        v['r'] = affid.get(v['f'], v['r'])
    primo_giro = not os.path.exists(pi)
    inviati = set(carica(pi, []))
    ora = datetime.now(timezone.utc)
    limite = ora - timedelta(days=GIORNI)
    nuove, ok = {}, 0
    for nome, url, rel, lingua, tutto in FEED:
        try:
            voci = list(leggi_feed(scarica(url)))
        except Exception as e:  # un feed che non risponde non deve fermare gli altri
            print('  %-20s non disponibile (%s)' % (nome, str(e)[:80]))
            continue
        ok += 1
        prese = 0
        for titolo, link, quando, desc in voci:
            if not titolo or not link.startswith('http') or not quando or quando < limite or quando > ora + timedelta(hours=2):
                continue
            if not valida(titolo, link, tutto):
                continue
            k = chiave(link)
            if k in nuove or k in vecchie:
                continue
            s = titolo + ' ' + desc
            nuove[k] = {'id': k, 't': titolo, 'u': link, 'f': nome, 'r': rel, 'z': zona(titolo), 'c': categoria(titolo + ' ' + desc[:200]),
                        'd': iso(quando), 'l': lingua}
            if tutto:
                nuove[k]['k'] = 1
            prese += 1
        print('  %-20s %3d voci nel feed, %d nuove su UFO/UAP' % (nome, len(voci), prese))
    if ok < 3:
        sys.exit('Risposta da meno di 3 feed: probabilmente un problema di rete, riprovo al prossimo giro.')
    # stesso titolo da due feed della stessa testata: ne teniamo uno
    tutte, visti = [], set()
    for v in sorted(list(nuove.values()) + list(vecchie.values()), key=lambda v: v['d'], reverse=True):
        firma = (v['f'], re.sub(r'\W+', '', v['t'].lower())[:60])
        if v['d'] < iso(limite) or firma in visti:
            continue
        visti.add(firma)
        tutte.append(v)
    tutte = tutte[:MAX_VOCI]
    with open(pn, 'w', encoding='utf-8') as f:
        json.dump({'t': iso(ora), 'voci': tutte}, f, ensure_ascii=False, separators=(',', ':'))
    print('notizie.json: %d voci (%d nuove in questo giro)' % (len(tutte), len(nuove)))

    if not (os.environ.get('TELEGRAM_TOKEN', '').strip() and os.environ.get('TELEGRAM_CHAT', '').strip()):
        print('Telegram non configurato: salto la pubblicazione.')
        return
    fresche = iso(ora - timedelta(hours=FRESCHE))
    da_fare = [v for v in tutte if v['id'] not in inviati and v['r'] in ('uff', 'gio') and v['d'] >= fresche]
    if primo_giro:
        # al primo collegamento pubblichiamo solo la più recente, il resto lo segniamo come già visto
        inviati.update(v['id'] for v in tutte)
        da_fare = da_fare[:1]
        print('Primo collegamento a Telegram: pubblico solo la notizia più recente.')
    for v in sorted(da_fare, key=lambda v: v['d'])[-MAX_POST:]:
        try:
            telegram('sendMessage', {'chat_id': os.environ['TELEGRAM_CHAT'].strip(), 'text': messaggio(v), 'parse_mode': 'HTML',
                                     'link_preview_options': {'url': v['u'], 'prefer_large_media': True}})
            print('  Telegram: pubblicata "%s"' % v['t'][:70])
            inviati.add(v['id'])
            time.sleep(3)
        except Exception as e:
            print('  Telegram: errore (%s)' % str(e)[:120])
            break
    inviati.update(v['id'] for v in tutte if v['d'] < fresche)  # le vecchie non vanno più pubblicate
    with open(pi, 'w', encoding='utf-8') as f:
        json.dump(sorted(inviati & {v['id'] for v in tutte}), f)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'out')
