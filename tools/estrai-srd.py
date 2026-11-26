#!/usr/bin/env python3
"""Estrae glossario delle regole e incantesimi dal testo dell'SRD 5.2.1 italiano.

Uso: python3 tools/estrai-srd.py fonti/IT_SRD_CC_v5.2.1.pdf.txt
Scrive data/incantesimi-srd.json e aggiorna la riga `var srdGlossary=` in index.html.
Il testo viene dall'estrazione del PDF ufficiale (https://www.dndbeyond.com/srd), CC BY 4.0.
"""
import json, re, sys, unicodedata, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = re.compile(r'^\d+ System Reference Document 5\.2\.1\s*$')

def join(lines):
    """Ricompone le righe del PDF: riga con spazio finale = a capo morbido, \\x02 = parola sillabata."""
    out = ''
    for l in lines:
        if l.rstrip(' ').endswith('\x02'):
            out += l.rstrip(' ')[:-1]; continue
        out += l if l.endswith(' ') else l + '\n'
    out = re.sub(r'[ \t]+\n', '\n', out).replace('\x02', '').strip()
    return re.sub(r'([^.:;!?)"»\n])\n(?=[a-zà-ù])', r'\1 ', out)

def glossary(L):
    start = next(i for i, l in enumerate(L) if l.strip() == 'Definizione delle regole')
    end = next(i for i, l in enumerate(L) if i > start and re.match(r'^220 System Reference Document', l))
    body = [l for l in L[start + 3:end] if not PAGE.match(l)]
    head = re.compile(r"^[A-ZÀ-Ý][^.:;!?\"«»]{0,55}?( \[[a-zà-ù ]+\])?$")
    raw, cur, prev_end = [], None, True
    for l in body:
        t = l.strip()
        if not t: continue
        if prev_end and not l.endswith(' ') and head.match(t) and len(t.split()) <= 7:
            cur = {'title': t, 'lines': []}; raw.append(cur)
        elif cur: cur['lines'].append(l)
        prev_end = not l.endswith(' ')
    # i titoli veri sono in ordine alfabetico (spazi ignorati): sottosequenza crescente più lunga
    key = lambda t: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', re.sub(r'\s*\[.*\]$', '', t)).encode('ascii', 'ignore').decode().lower())
    bad = lambda t: (bool(re.search(r'\d', t)) and 'D20' not in t) or t in ('Tipo Esempi', 'Taglia Acqua')
    n = len(raw); best = [1] * n; prev = [-1] * n
    for i in range(n):
        if bad(raw[i]['title']): best[i] = -10**6; continue
        for j in range(i):
            if not bad(raw[j]['title']) and key(raw[j]['title']) < key(raw[i]['title']) and best[j] + 1 > best[i]:
                best[i], prev[i] = best[j] + 1, j
    i = max(range(n), key=lambda k: best[k]); keep = set()
    while i >= 0: keep.add(i); i = prev[i]
    entries = []
    for idx, e in enumerate(raw):
        if idx in keep: entries.append({'title': e['title'], 'lines': list(e['lines'])})
        else: entries[-1]['lines'] += [e['title']] + e['lines']
    res = []
    for e in entries:
        m = re.match(r'^(.*?)(?: \[(.+)\])?$', e['title'])
        res.append([m.group(1), m.group(2) or '', join(e['lines'])])
    return res

def spells(L):
    g_start = next(i for i, l in enumerate(L) if re.match(r'^202 System Reference Document', l))
    hdr = re.compile(r'^(Trucchetto di [A-Za-zà-ù]+|[A-ZÀ-Ý][a-zà-ù]+ di \d+º livello) \(')
    fld = re.compile(r'^(Tempo di lancio|Gittata|Componenti|Componente|Durata): (.*)$')
    keys = {'Tempo di lancio': 4, 'Gittata': 5, 'Componenti': 6, 'Componente': 6, 'Durata': 7}
    heads = [i for i in range(1, g_start) if hdr.match(L[i].strip()) and L[i-1].strip() and not L[i-1].endswith(' ') and not PAGE.match(L[i-1])]
    out = []
    for k, h in enumerate(heads):
        end = heads[k+1] - 1 if k + 1 < len(heads) else g_start
        block = [l for l in L[h:end] if not PAGE.match(l)]
        meta = block[0].strip(); j = 1
        while not meta.endswith(')') and j < len(block): meta += ' ' + block[j].strip(); j += 1
        rec = [L[h-1].strip(), 0, '', re.search(r'\((.*)\)', meta).group(1), '', '', '', '', '']
        lv = re.match(r'^Trucchetto di ([A-Za-zà-ù]+)|^([A-ZÀ-Ý][a-zà-ù]+) di (\d+)º livello', meta)
        rec[1] = 0 if lv.group(1) else int(lv.group(3)); rec[2] = (lv.group(1) or lv.group(2)).capitalize()
        rest = block[j:]
        while rest:
            m = fld.match(rest[0])
            if not m: break
            val = m.group(2); rest = rest[1:]
            while rest and rest[0] and not fld.match(rest[0]) and (val.endswith(',') or val.endswith(' ') or '(' in val and ')' not in val):
                val = val.rstrip() + ' ' + rest[0]; rest = rest[1:]
            rec[keys[m.group(1)]] = val.replace('\x02 ', '').replace('\x02', '').strip()
        rec[8] = join(rest)
        out.append(rec)
    return out

if __name__ == '__main__':
    L = open(sys.argv[1], encoding='utf-8').read().split('\n')
    g, s = glossary(L), spells(L)
    json.dump(s, open(ROOT / 'data/incantesimi-srd.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    html = (ROOT / 'index.html').read_text(encoding='utf-8').split('\n')
    i = next(k for k, l in enumerate(html) if l.startswith('var srdGlossary='))
    html[i] = 'var srdGlossary=' + json.dumps(g, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';'
    (ROOT / 'index.html').write_text('\n'.join(html), encoding='utf-8')
    print(f'glossario: {len(g)} voci · incantesimi: {len(s)}')
