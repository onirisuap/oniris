"""ONIRIS · pubblica ogni mattina sul canale Telegram la puntata del fascicolo della settimana.

Uso: python scripts/fascicolo.py fascicoli.json CARTELLA_STATO
- lunedì: presentazione del nuovo fascicolo
- da martedì a venerdì: il documento del giorno
- sabato: il sondaggio dei lettori
- domenica: il verdetto di ONIRIS
Nella CARTELLA_STATO tiene stato.json con l'ultimo giorno pubblicato, così non pubblica due volte.
Servono le variabili TELEGRAM_TOKEN e TELEGRAM_CHAT (gli stessi segreti delle notizie).
"""
import html
import json
import os
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

SITO = 'https://onirisuap.pages.dev/fascicolo.html'
GRUPPO = 'https://t.me/onirisuap_discussioni'
PRIMO = '2026-12-07'   # i fascicoli precedenti non vanno sul canale
GIORNI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica']


def telegram(metodo, dati):
    tok = os.environ['TELEGRAM_TOKEN'].strip()
    req = urllib.request.Request('https://api.telegram.org/bot%s/%s' % (tok, metodo),
                                 data=json.dumps(dati).encode(), headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def oggi_roma():
    return datetime.now(timezone.utc).astimezone(ZoneInfo('Europe/Rome')).date()


def trova(fascicoli, giorno):
    for n, f in enumerate(fascicoli, 1):
        inizio = date.fromisoformat(f['da'])
        if inizio <= giorno < inizio + timedelta(days=7):
            return n, f, (giorno - inizio).days
    return None, None, None


def messaggio(n, f, g):
    e = lambda s: html.escape(s, quote=False)
    sigla, titolo, paragrafi = f['giorni'][g][:3]
    link = '<a href="%s">Apri il fascicolo sul sito</a>' % SITO
    if g == 0:
        return ('📂 <b>Il fascicolo della settimana · N. %d</b>\n<b>%s</b>\n\n%s\n\n'
                'Ogni mattina, fino a domenica, un nuovo documento. Oggi si parte dal caso.\n\n%s' % (n, e(f['titolo']), e(f['lead']), link))
    if g == 5:
        return ('📂 <b>%s</b> · giorno 6 di 7\n<b>Il voto dei lettori</b>\n\n'
                'Hai letto il caso, le testimonianze, i documenti e le ipotesi. Ora tocca a te: il sondaggio è qui sotto. '
                'Domani il verdetto di ONIRIS.\n\n%s' % (e(f['titolo']), link))
    if g == 6:
        corpo = '\n\n'.join(e(p) for p in paragrafi)
        return ('📂 <b>%s</b> · giorno 7 di 7\n<b>Il verdetto di ONIRIS</b>\n\n%s\n\n'
                'Se non hai ancora votato, il sondaggio di ieri è poco più su. Per parlarne c\'è il <a href="%s">gruppo di discussione</a>.\n\n%s'
                % (e(f['titolo']), corpo, GRUPPO, link))
    return ('📂 <b>%s</b> · giorno %d di 7\n<b>%s</b>\n\n%s\n\n%s'
            % (e(f['titolo']), g + 1, e(titolo), e(paragrafi[0]), '<a href="%s">Leggi il documento completo</a>' % SITO))


def avviso_scorte(fascicoli, giorno):
    # quando restano meno di 10 giorni di fascicoli, il giro finisce in errore: GitHub manda un'email e il giro si vede rosso
    fine = max(date.fromisoformat(f['da']) for f in fascicoli) + timedelta(days=7)
    resto = (fine - giorno).days
    if resto <= 10:
        sys.exit('ATTENZIONE: i fascicoli pronti finiscono tra %d giorni (%s). È ora di preparare il prossimo blocco.' % (max(resto, 0), fine - timedelta(days=1)))


def main(percorso, cartella):
    fascicoli = json.load(open(percorso, encoding='utf-8'))['fascicoli']
    os.makedirs(cartella, exist_ok=True)
    ps = os.path.join(cartella, 'stato.json')
    try:
        stato = json.load(open(ps, encoding='utf-8'))
    except (OSError, ValueError):
        stato = {}
    giorno = oggi_roma()
    n, f, g = trova(fascicoli, giorno)
    if not f:
        print('Oggi (%s) non c\'è nessun fascicolo in programma: aggiungine di nuovi in fascicoli.json.' % giorno)
        return
    if f['da'] < PRIMO:
        print('Il fascicolo in corso (%s) è precedente all\'avvio su Telegram: niente da pubblicare.' % f['titolo'])
        return
    if stato.get('ultimo') == giorno.isoformat():
        print('La puntata di oggi è già stata pubblicata.')
        return
    if not (os.environ.get('TELEGRAM_TOKEN', '').strip() and os.environ.get('TELEGRAM_CHAT', '').strip()):
        sys.exit('Mancano i segreti TELEGRAM_TOKEN e TELEGRAM_CHAT.')
    chat = os.environ['TELEGRAM_CHAT'].strip()
    telegram('sendMessage', {'chat_id': chat, 'text': messaggio(n, f, g), 'parse_mode': 'HTML',
                             'link_preview_options': {'is_disabled': True}})
    if g == 5:
        telegram('sendPoll', {'chat_id': chat, 'question': '%s: qual è il tuo verdetto?' % f['titolo'],
                              'options': [{'text': v} for v in f['voti']], 'is_anonymous': True})
    print('Pubblicato: fascicolo N. %d, %s (%s)' % (n, f['giorni'][g][1], GIORNI[g]))
    stato['ultimo'] = giorno.isoformat()
    with open(ps, 'w', encoding='utf-8') as fh:
        json.dump(stato, fh)


if __name__ == '__main__':
    _p = sys.argv[1] if len(sys.argv) > 1 else 'fascicoli.json'
    main(_p, sys.argv[2] if len(sys.argv) > 2 else 'out')
    avviso_scorte(json.load(open(_p, encoding='utf-8'))['fascicoli'], oggi_roma())
