#!/usr/bin/env python3
"""Incorpora in index.html i personaggi di data/personaggi/ (elenco in index.json).

Uso: python3 tools/pubblica-personaggi.py
Ogni personaggio riceve una revisione calcolata dal contenuto: quando il file cambia,
la scheda sul Kindle mostra l'avviso "aggiornata sul sito" e propone l'aggiornamento
che conserva lo stato di gioco. Va rilanciato dopo ogni modifica ai personaggi.
"""
import hashlib, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIR = ROOT / 'data' / 'personaggi'
chars = []
for entry in json.loads((DIR / 'index.json').read_text(encoding='utf-8')):
    data = json.loads((DIR / (entry['id'] + '.json')).read_text(encoding='utf-8'))
    if data.get('version') != 1:
        raise SystemExit(f"{entry['id']}: formato non valido (version deve essere 1)")
    if 'Testo originale (EN)' in json.dumps(data, ensure_ascii=False):
        raise SystemExit(f"{entry['id']}: contiene testi originali EN; usa Esporta per il sito")
    # rete di sicurezza: testo inglese rimasto senza il marcatore "Testo originale (EN)"
    en = re.compile(r"\b(you|your|the|creature|within|can't|which)\b", re.I)
    sospetti = [f"{k}: {x.get('name')}" for k in ('actions', 'spells', 'features', 'resources', 'items')
                for x in data.get(k, []) if len(en.findall(str(x.get('notes', '')))) >= 3]
    if sospetti:
        raise SystemExit(f"{entry['id']}: note che sembrano in inglese: " + '; '.join(sospetti))
    canon = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    chars.append({'id': entry['id'], 'name': entry['name'], 'desc': entry.get('desc', ''),
                  'rev': hashlib.sha1(canon.encode('utf-8')).hexdigest()[:10], 'data': data})
html = (ROOT / 'index.html').read_text(encoding='utf-8').split('\n')
i = next(k for k, l in enumerate(html) if l.startswith('var siteCharacters='))
html[i] = 'var siteCharacters=' + json.dumps(chars, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';'
(ROOT / 'index.html').write_text('\n'.join(html), encoding='utf-8')
for c in chars:
    print(f"{c['id']}: {c['name']} · rev {c['rev']}")
