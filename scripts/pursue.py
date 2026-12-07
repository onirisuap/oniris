#!/usr/bin/env python3
"""ONIRIS · aggiorna pursue.json dai file ufficiali PURSUE (war.gov/UFO).
Gira su GitHub Actions. Non copia i documenti: salva solo titolo, metadati e link ufficiale."""
import csv, io, json, os, re, sys, urllib.request, urllib.parse, datetime

SRC = 'https://www.war.gov/Portals/1/Interactive/2026/UFO/uap-data.csv'
OUT = 'pursue.json'
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

GEO = {
 # Stati USA
 'alabama':(32.8,-86.8),'alaska':(64.0,-150.0),'arizona':(34.2,-111.7),'arkansas':(34.9,-92.4),'california':(37.2,-119.5),'colorado':(39.0,-105.5),'connecticut':(41.6,-72.7),'delaware':(39.0,-75.5),'florida':(28.6,-82.4),'georgia':(32.7,-83.4),'hawaii':(20.8,-156.3),'idaho':(44.4,-114.6),'illinois':(40.0,-89.2),'indiana':(39.9,-86.3),'iowa':(42.1,-93.5),'kansas':(38.5,-98.4),'kentucky':(37.5,-85.3),'louisiana':(31.1,-92.0),'maine':(45.4,-69.2),'maryland':(39.0,-76.8),'massachusetts':(42.3,-71.8),'michigan':(44.3,-85.4),'minnesota':(46.3,-94.3),'mississippi':(32.7,-89.7),'missouri':(38.4,-92.5),'montana':(47.0,-109.6),'nebraska':(41.5,-99.8),'nevada':(39.3,-116.6),'new hampshire':(43.7,-71.6),'new jersey':(40.2,-74.7),'new mexico':(34.4,-106.1),'new york':(42.9,-75.5),'north carolina':(35.6,-79.4),'north dakota':(47.5,-100.5),'ohio':(40.3,-82.8),'oklahoma':(35.6,-97.5),'oregon':(43.9,-120.6),'pennsylvania':(40.9,-77.8),'rhode island':(41.7,-71.5),'south carolina':(33.9,-80.9),'south dakota':(44.4,-100.2),'tennessee':(35.9,-86.4),'texas':(31.5,-99.3),'utah':(39.3,-111.7),'vermont':(44.1,-72.7),'virginia':(37.5,-78.8),'washington':(47.4,-120.5),'west virginia':(38.6,-80.6),'wisconsin':(44.6,-89.9),'wyoming':(43.0,-107.6),
 'washington, d.c.':(38.9,-77.04),'washington, d.c':(38.9,-77.04),'washington d.c':(38.9,-77.04),'d.c':(38.9,-77.04),'washington dc':(38.9,-77.04),'washington, dc':(38.9,-77.04),'washington d.c.':(38.9,-77.04),'d.c.':(38.9,-77.04),'las vegas':(36.17,-115.14),'detroit':(42.33,-83.05),'mi':(44.3,-85.4),'tremonton':(41.71,-112.17),'roswell':(33.39,-104.52),'los alamos':(35.88,-106.3),
 'western united states':(40.0,-114.0),'westen united states':(40.0,-114.0),'eastern united states':(37.0,-78.0),'united states':(39.5,-98.4),'usa':(39.5,-98.4),'north america':(45.0,-100.0),'pacific time zone':(40.0,-120.0),'puerto rico':(18.2,-66.5),
 # Paesi e regioni
 'germany':(51.2,10.4),'netherlands':(52.2,5.3),'azerbaijan':(40.3,47.7),'baku':(40.41,49.87),'hungary':(47.2,19.5),'budapest':(47.5,19.04),'ussr':(55.8,37.6),'russia':(55.8,37.6),'soviet union':(55.8,37.6),'nepal':(28.2,84.1),'ladakh':(34.2,77.6),'sikkim':(27.5,88.5),'india':(22.0,79.0),'bhutan':(27.5,90.4),'bhutam':(27.5,90.4),'zimbabwe':(-19.0,29.8),'harare':(-17.83,31.05),'australia':(-25.3,133.8),'brazil':(-10.0,-52.0),'bahia':(-12.6,-41.7),'iraq':(33.2,43.7),'syria':(35.0,38.5),'iran':(32.4,53.7),'middle east':(29.0,45.0),'sweden':(62.0,15.0),'japan':(36.2,138.3),'china':(35.9,104.2),'korea':(36.5,127.9),'south korea':(36.5,127.9),'canada':(56.1,-106.3),'mexico':(23.6,-102.6),'united kingdom':(54.0,-2.0),'england':(52.5,-1.5),'france':(46.6,2.4),'italy':(42.8,12.8),'spain':(40.4,-3.7),'greece':(39.1,21.8),'turkey':(39.0,35.2),'egypt':(26.8,30.8),'libya':(26.3,17.2),'israel':(31.0,34.9),'jordan':(30.6,36.2),'saudi arabia':(23.9,45.1),'kuwait':(29.3,47.5),'qatar':(25.3,51.2),'bahrain':(26.0,50.55),'united arab emirates':(23.4,53.8),'uae':(23.4,53.8),'oman':(21.5,55.9),'yemen':(15.6,48.5),'djibouti':(11.8,42.6),'somalia':(5.2,46.2),'afghanistan':(33.9,67.7),'pakistan':(30.4,69.3),'philippines':(12.9,121.8),'taiwan':(23.7,121.0),'vietnam':(14.1,108.3),'thailand':(15.9,101.0),'indonesia':(-0.8,113.9),'chile':(-35.7,-71.5),'argentina':(-38.4,-63.6),'peru':(-9.2,-75.0),'colombia':(4.6,-74.3),'venezuela':(6.4,-66.6),'cuba':(21.5,-77.8),'greenland':(72.0,-40.0),'iceland':(64.9,-19.0),'norway':(60.5,8.5),'finland':(61.9,25.7),'denmark':(56.3,9.5),'belgium':(50.5,4.5),'poland':(51.9,19.1),'ukraine':(48.4,31.2),'romania':(45.9,25.0),'kazakhstan':(48.0,66.9),'south africa':(-30.6,22.9),'nigeria':(9.1,8.7),'kenya':(-0.0,37.9),'antarctica':(-82.0,0.0),
 # Mari e oceani
 'arabian gulf':(26.5,52.0),'persian gulf':(26.5,52.0),'gulf of oman':(24.5,58.5),'strait of hormuz':(26.6,56.3),'arabian sea':(15.0,64.0),'gulf of aden':(12.5,47.5),'red sea':(20.0,38.5),'mediterranean sea':(35.0,18.0),'aegean sea':(39.0,25.0),'black sea':(43.4,34.0),'caribbean sea':(15.0,-75.0),'gulf of mexico':(25.0,-90.0),'atlantic ocean':(30.0,-45.0),'pacific ocean':(20.0,-150.0),'indian ocean':(-10.0,75.0),'east china sea':(29.0,125.0),'south china sea':(12.0,114.0),'sea of japan':(40.0,135.0),'north sea':(56.0,3.0),'baltic sea':(58.0,20.0),'bering sea':(58.0,-178.0),
 'centcom':(27.0,47.0),'eucom':(50.0,10.0),'africom':(5.0,20.0),'northcom':(40.0,-100.0),'indopacom':(15.0,140.0),'indo-pacom':(15.0,140.0),
 'gulf of america':(25.0,-90.0),'yellow sea':(35.5,123.5),'guam':(13.45,144.8),'morocco':(31.8,-7.1),'papua new guinea':(-6.3,143.9),'turkmenistan':(38.97,59.56),
 'northeastern united states':(42.0,-73.0),'northeastern u.s.':(42.0,-73.0),'southeastern united states':(32.0,-84.0),'southern united states':(32.0,-92.0),'midwestern united states':(41.5,-89.0),
 'north atlantic ocean':(40.0,-40.0),'catalina island':(33.39,-118.42),'colorado springs':(38.83,-104.82),'san fransisco':(37.77,-122.42),'san francisco':(37.77,-122.42),'boston':(42.36,-71.06),'cape kennedy':(28.4,-80.6),'washington state':(47.4,-120.5),
}
SKIP = {'', 'n/a', 'na', 'various', 'undated', 'unknown', 'multiple', 'moon', 'low earth orbit', 'low-earth orbit', 'cislunar space'}

TYPES = {'VID': 'VIDEO', 'IMG': 'IMAGE', 'AUD': 'AUDIO', 'PHOTO': 'IMAGE'}

def geo(loc):
    l = ' '.join(loc.lower().replace('|', ',').split()).strip(' .')
    if l in SKIP: return None
    if l in GEO: return GEO[l]
    parts = [p.strip(' .') for p in re.split(r'[,;/]', l) if p.strip(' .')]
    for p in parts:
        if p in GEO: return GEO[p]
    for p in reversed(parts):
        for k in sorted(GEO, key=len, reverse=True):
            if re.search(r'\b' + re.escape(k) + r'\b', p): return GEO[k]
    return None

def mdy(s):
    m = re.match(r'^\s*(\d{1,2})/(\d{1,2})/(\d{2,4})\s*$', s or '')
    if not m: return None
    y = int(m.group(3)); y = y + 2000 if y < 100 else y
    return f'{y:04d}-{int(m.group(1)):02d}-{int(m.group(2)):02d}'

def build(text):
    rows = list(csv.DictReader(io.StringIO(text)))
    files, unknown = [], set()
    for r in rows:
        title = ' '.join((r.get('Title') or '').split())
        rd = mdy(r.get('Release Date'))
        if not title or not rd: continue
        loc = ' '.join((r.get('Incident Location') or '').split())
        g = geo(loc)
        if g is None and loc.lower() not in SKIP: unknown.add(loc)
        url = (r.get('PDF | Image Link') or '').strip()
        if url.startswith('/'): url = 'https://www.war.gov' + url
        vid = (r.get('DVIDS Video ID') or '').strip()
        f = {'title': title, 'ty': TYPES.get((r.get('Type') or '').strip().upper(), (r.get('Type') or '').strip().upper() or 'PDF'), 'ag': (r.get('Agency') or '').strip(), 'rd': rd,
             'id': ' '.join((r.get('Incident Date') or '').split()), 'loc': loc, 'url': url, 'feat': (r.get('Featured') or '').strip().upper() == 'YES'}
        if vid: f['video'] = 'https://www.dvidshub.net/video/' + vid
        if g: f['lat'], f['lon'] = g
        files.append(f)
    dates = sorted({f['rd'] for f in files})
    num = {d: i + 1 for i, d in enumerate(dates)}
    for f in files: f['rel'] = num[f['rd']]
    files.sort(key=lambda f: (f['rd'], f['title']), reverse=True)
    rels = []
    for d in reversed(dates):
        fs = [f for f in files if f['rd'] == d]
        ag = {}
        for f in fs: ag[f['ag']] = ag.get(f['ag'], 0) + 1
        rels.append({'n': num[d], 'date': d, 'count': len(fs), 'pdf': sum(f['ty'] == 'PDF' for f in fs), 'video': sum(f['ty'] == 'VIDEO' for f in fs), 'audio': sum(f['ty'] == 'AUDIO' for f in fs),
                     'img': sum(f['ty'] == 'IMAGE' for f in fs), 'agencies': sorted(ag.items(), key=lambda x: -x[1]), 'mapped': sum('lat' in f for f in fs)})
    return {'updated': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'source': 'https://www.war.gov/UFO/',
            'releases': rels, 'files': files}, sorted(unknown)

def telegram(text):
    tok, chat = os.environ.get('TELEGRAM_TOKEN'), os.environ.get('TELEGRAM_CHAT')
    if not tok or not chat: return
    data = json.dumps({'chat_id': chat, 'text': text, 'disable_web_page_preview': False}).encode()
    req = urllib.request.Request(f'https://api.telegram.org/bot{tok}/sendMessage', data, {'Content-Type': 'application/json'})
    try: urllib.request.urlopen(req, timeout=20)
    except Exception as e: print('Telegram non inviato:', e)

def _get(url, headers, timeout=60):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode('utf-8-sig', errors='replace')

def _pulisci(text):
    # Taglia eventuali intestazioni aggiunte dai servizi di lettura: il CSV parte dalla riga con 'Release Date'.
    i = text.find('Featured')
    j = text.find('Release Date')
    if j < 0: return None
    k = text.rfind('\n', 0, i if 0 <= i < j else j) + 1
    return text[k:]

def scarica():
    t = datetime.datetime.now().strftime('%Y%m%d%H')
    full = {'User-Agent': UA, 'Accept': 'text/csv,text/plain,*/*;q=0.8', 'Accept-Language': 'en-US,en;q=0.9',
            'Referer': 'https://www.war.gov/UFO/', 'Cache-Control': 'no-cache'}
    strade = [
        ('diretta', SRC + '?t=' + t, full),
        ('diretta senza parametri', SRC, full),
        ('lettore r.jina.ai', 'https://r.jina.ai/' + SRC, {'User-Agent': UA, 'X-Return-Format': 'text', 'Accept': 'text/plain'}),
        ('lettore allorigins', 'https://api.allorigins.win/raw?url=' + urllib.parse.quote(SRC, safe=''), {'User-Agent': UA}),
    ]
    for nome, url, h in strade:
        try:
            text = _pulisci(_get(url, h))
            if text and text.count('\n') > 5:
                print(f'Download riuscito via: {nome}')
                return text
            print(f'{nome}: risposta senza dati CSV')
        except Exception as e:
            print(f'{nome}: {type(e).__name__} {e}')
    return None

def main():
    if len(sys.argv) > 1: text = open(sys.argv[1], encoding='utf-8-sig').read()
    else:
        text = scarica()
        if text is None:
            # Nessuna strada ha funzionato: il sito resta con i dati precedenti, il giro non va in errore.
            print('::warning::Download PURSUE non riuscito da nessuna strada. Dati invariati, riprovo al prossimo giro.')
            return
    data, unknown = build(text)
    old = None
    if os.path.exists(OUT):
        try: old = json.load(open(OUT, encoding='utf-8'))
        except Exception: old = None
    if not data['files']:
        print('Nessun file letto: struttura cambiata? Non sovrascrivo.'); sys.exit(1)
    if old and [len(old.get('files', [])), old.get('releases', [{}])[0].get('date')] == [len(data['files']), data['releases'][0]['date']]:
        print('Nessuna novità.'); return
    json.dump(data, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    r = data['releases'][0]
    print(f"Aggiornato: {len(data['files'])} file, ultimo rilascio n.{r['n']} del {r['date']} ({r['count']} file).")
    if unknown: print('Luoghi da aggiungere alla tabella:', '; '.join(unknown))
    if old and old.get('releases') and old['releases'][0].get('date') != r['date']:
        telegram(f"🛰 NUOVO RILASCIO PURSUE\nIl Dipartimento della Guerra USA ha pubblicato la tranche n.{r['n']} ({r['count']} file).\n\nTutti i rilasci, in ordine di data, su ONIRIS:\nhttps://onirisuap.pages.dev/pursue.html\n\nFonte ufficiale: https://www.war.gov/UFO/")

if __name__ == '__main__':
    main()
