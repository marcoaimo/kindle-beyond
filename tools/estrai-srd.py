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

def equipment(L):
    """Proprietà e padronanze delle armi, tabelle di armi e armature, strumenti ed equipaggiamento d'avventura."""
    def idx(text, start=0):
        return next(i for i in range(start, len(L)) if L[i].strip() == text)
    def section(a, b, names):
        out, cur = {}, None
        for l in L[a:b]:
            if PAGE.match(l): continue
            t = l.strip()
            if t in names and not l.endswith(' '):
                cur = t; out[cur] = []
            elif cur: out[cur].append(l)
        return {k: join(v) for k, v in out.items()}
    mast = idx('Proprietà di padronanza', 9000 if len(L) > 9000 else 0)
    props_start = max(i for i in range(mast) if L[i].strip() == 'Accurata')
    props = section(props_start, mast, ['Accurata', 'A due mani', 'Gittata', 'Lancio', 'Leggera', 'Armi improvvisate', 'Munizioni', 'Pesante', 'Portata', 'Ricarica', 'Versatile'])
    props.pop('Armi improvvisate', None)
    weapons_start = idx('Armi da mischia semplici', mast)
    masteries = section(mast + 1, weapons_start, ['Colpo di striscio', 'Doppio fendente', 'Fiaccare', 'Graffio', 'Lentezza', 'Rovesciamento', 'Spinta', 'Vessazione'])
    for k in masteries: masteries[k] = masteries[k].split('\nArmi\n')[0].strip()
    armor_start = next(i for i in range(weapons_start, len(L)) if L[i].startswith('Armature Classe Armatura')) - 1
    cats = ('Armi da mischia semplici', 'Armi a distanza semplici', 'Armi da mischia da guerra', 'Armi a distanza da guerra')
    flat = ' '.join(l.strip() for l in L[weapons_start:armor_start] if not PAGE.match(l) and l.strip() not in cats and not l.startswith('Nome Danni'))
    flat = re.sub(r'\s+', ' ', flat.replace('\x02', ''))
    weapons = {}
    for m in re.finditer(r"([A-ZÀ-Ý][a-zà-ù]+(?: [a-zà-ù]+)*) (\d+d\d+|1) (perforanti|perforante|contundenti|taglienti) (.+?) (Colpo di striscio|Doppio fendente|Fiaccare|Graffio|Lentezza|Rovesciamento|Spinta|Vessazione) (\S+ kg|—) ([\d.]+ m[aorp])", flat, re.I):
        weapons[m.group(1)] = [m.group(2) + ' ' + m.group(3), m.group(4).strip(), m.group(5).capitalize(), m.group(6), m.group(7)]
    armor_end = next(i for i in range(armor_start, len(L)) if L[i].startswith('Scudo +2'))
    flat, cat, armors = '', '', {}
    for l in L[armor_start + 2:armor_end + 1]:
        if PAGE.match(l): continue
        t = l.strip()
        if re.match(r'^(Armatura (leggera|media|pesante)|Scudo) \(', t):
            for m in re.finditer(r"([A-ZÀ-Ý][a-zà-ù]+(?: [a-zà-ù]+)*) (\+?\d+(?: \+ modificatore di Des(?: \(max 2\))?)?) (—|For \d+) (—|Svantaggio) ([\d,.]+ kg) ([\d.]+ m[aor])", flat):
                armors[m.group(1)] = [m.group(2), m.group(3), m.group(4), m.group(5), m.group(6), cat]
            flat, cat = '', t
        else:
            flat += ' ' + t
    for m in re.finditer(r"([A-ZÀ-Ý][a-zà-ù]+(?: [a-zà-ù]+)*) (\+?\d+(?: \+ modificatore di Des(?: \(max 2\))?)?) (—|For \d+) (—|Svantaggio) ([\d,.]+ kg) ([\d.]+ m[aor])", flat):
        armors[m.group(1)] = [m.group(2), m.group(3), m.group(4), m.group(5), m.group(6), cat]
    tools_start = idx('Strumenti', armor_end); gear_end = idx('Cavalcature e veicoli', tools_start)
    head = re.compile(r"^([A-ZÀ-Ý][^().]{1,45}) \(((?:[\d.]+ m[aorp])|variabil[ei])\)$")
    items, cur = {}, None
    for l in L[tools_start:gear_end]:
        if PAGE.match(l): continue
        m = head.match(l.strip())
        if m and not l.endswith(' '):
            cur = m.group(1); items[cur] = [m.group(2), []]
        elif cur: items[cur][1].append(l)
    items = {k: [v[0], join(v[1]).split("\nEquipaggiamento\nd'avventura")[0].strip()] for k, v in items.items()}
    return {'proprieta': props, 'padronanze': masteries, 'armi': weapons, 'armature': armors, 'oggetti': items}

if __name__ == '__main__':
    L = open(sys.argv[1], encoding='utf-8').read().split('\n')
    g, s, e = glossary(L), spells(L), equipment(L)
    json.dump(s, open(ROOT / 'data/incantesimi-srd.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    html = (ROOT / 'index.html').read_text(encoding='utf-8').split('\n')
    i = next(k for k, l in enumerate(html) if l.startswith('var srdGlossary='))
    html[i] = 'var srdGlossary=' + json.dumps(g, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';'
    j = next(k for k, l in enumerate(html) if l.startswith('var srdEquip='))
    html[j] = 'var srdEquip=' + json.dumps(e, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';'
    (ROOT / 'index.html').write_text('\n'.join(html), encoding='utf-8')
    print(f"glossario: {len(g)} voci · incantesimi: {len(s)} · equipaggiamento: {len(e['oggetti'])} oggetti, {len(e['armi'])} armi, {len(e['armature'])} armature, {len(e['proprieta'])} proprietà, {len(e['padronanze'])} padronanze")
