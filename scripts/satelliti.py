"""ONIRIS · scarica le orbite pubbliche dei satelliti attivi da CelesTrak e le salva in un unico file per il sito.

Uso: python scripts/satelliti.py CARTELLA_DI_USCITA
Scrive CARTELLA_DI_USCITA/satelliti.json con questa forma:
  {"t": "2026-12-06T14:00Z", "fonte": "CelesTrak", "sat": [[nome, categoria, riga1, riga2], ...]}
Le categorie vengono dai gruppi ufficiali di CelesTrak; Starlink e le altre reti internet si riconoscono dal nome.
"""
import json
import os
import re
import sys
import time
import urllib.request

CT = 'https://celestrak.org/NORAD/elements/gp.php?FORMAT=tle&GROUP='
UA = 'ONIRIS/1.0 (sito di divulgazione; aggiornamento ogni 6 ore)'
# ordine di priorità: se un satellite è in più gruppi vince il primo
GRUPPI = [('stations', 'st'), ('military', 'mil'), ('gnss', 'nav'), ('weather', 'met'), ('resource', 'obs'),
          ('science', 'sci'), ('oneweb', 'net'), ('kuiper', 'net'), ('geo', 'geo')]
RETI = re.compile(r'^(ONEWEB|KUIPER|QIANFAN|GUOWANG|SPACESAIL|HULIANWANG)')
STAZIONI = re.compile(r'^(ISS|CSS|TIANHE|TIANGONG)')


def scarica(gruppo):
    req = urllib.request.Request(CT + gruppo, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read().decode('utf-8', errors='replace')


def tle(testo):
    righe = [l.rstrip('\r') for l in testo.split('\n')]
    out, i = [], 0
    while i + 2 < len(righe) + 1:
        if i + 2 < len(righe) and righe[i + 1].startswith('1 ') and righe[i + 2].startswith('2 '):
            out.append((righe[i].strip(), righe[i + 1], righe[i + 2]))
            i += 3
        else:
            i += 1
    return out


def main():
    uscita = sys.argv[1] if len(sys.argv) > 1 else '.'
    os.makedirs(uscita, exist_ok=True)
    attivi = tle(scarica('active'))
    if len(attivi) < 1000:
        print('Dati CelesTrak incompleti (%d satelliti): non aggiorno.' % len(attivi))
        sys.exit(1)
    cat = {}
    for gruppo, c in reversed(GRUPPI):
        try:
            for _, l1, _ in tle(scarica(gruppo)):
                cat[l1[2:7]] = c
        except Exception as e:
            print('Gruppo %s non scaricato: %s' % (gruppo, e))
        time.sleep(1)
    sat = []
    for nome, l1, l2 in attivi:
        c = cat.get(l1[2:7]) or ('sl' if nome.startswith('STARLINK') else 'net' if RETI.match(nome) else 'oth')
        if STAZIONI.match(nome):
            c = 'st'
        sat.append([nome, c, l1, l2])
    dati = {'t': time.strftime('%Y-%m-%dT%H:%MZ', time.gmtime()), 'fonte': 'CelesTrak', 'sat': sat}
    with open(os.path.join(uscita, 'satelliti.json'), 'w', encoding='utf-8') as f:
        json.dump(dati, f, ensure_ascii=False, separators=(',', ':'))
    conta = {}
    for s in sat:
        conta[s[1]] = conta.get(s[1], 0) + 1
    print('Satelliti salvati: %d · per categoria: %s' % (len(sat), conta))


if __name__ == '__main__':
    main()
