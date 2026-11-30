#!/usr/bin/env python3
"""Genera sport/chiaro.css: aspetto chiaro automatico (prefers-color-scheme: light).
Legge app.css, screens.css, revisione.css; per ogni regola con colori scuri fissi crea la stessa regola
sotto html[data-scheme="light"] con i colori convertiti. Uso: python3 genlight.py <cartella sport>"""
import re, sys, os
root = sys.argv[1]
FILES = ['app.css', 'screens.css', 'revisione.css']
SKIP_SEL = re.compile(r'tvstage|tvdock|tvidle|tvplay|tvd-|\.three|pitch|rpitch|f1frame|f1full|video|iframe|\.intro|lsm-pitch|shot|qrbox|\.logo|::backdrop|il-tv|il-play|\.tvm|fullscreen|tv-on|tvmin|\.pf|\.fm\.|itachip|tag\.ita|\.ita\b.*flag|kit|\.jer|\.sgl-screen|ms-stage|\.mon\b|dsrv|regia')
SKIP_REGIA = re.compile(r'data-style="regia"')
COLOR = re.compile(r'#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)')

def parse(c):
    if c.startswith('#'):
        h = c[1:]
        if len(h) in (3, 4): h = ''.join(x * 2 for x in h)
        r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1
        return r, g, b, a
    n = [float(x) for x in re.findall(r'[\d.]+', c)]
    return int(n[0]), int(n[1]), int(n[2]), (n[3] if len(n) > 3 else 1)

def fmt(r, g, b, a):
    r, g, b = [max(0, min(255, int(round(v)))) for v in (r, g, b)]
    return '#%02x%02x%02x' % (r, g, b) if a >= 0.999 else 'rgba(%d,%d,%d,%s)' % (r, g, b, ('%.3f' % a).rstrip('0').rstrip('.'))

def lum(r, g, b): return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
def chroma(r, g, b): return max(r, g, b) - min(r, g, b)

def dark2light(c, shadow=False):
    r, g, b, a = parse(c)
    if lum(r, g, b) < 0.16 and chroma(r, g, b) < 34:
        if shadow:  # ombre: più leggere e bluastre
            return fmt(30, 40, 60, a * 0.32)
        # inverto la luminosità tenendo una punta di blu
        return fmt(255 - 0.42 * b, 255 - 0.42 * g, 255 - 0.42 * r, a)
    return c

def light2dark(c):
    r, g, b, a = parse(c)
    if lum(r, g, b) > 0.8 and chroma(r, g, b) < 40:
        return fmt(13, 19, 32, a)
    return c

def map_colors(v, fn):
    return COLOR.sub(lambda m: fn(m.group(0)), v)

BG_PROPS = {'background', 'background-color', 'background-image', 'border', 'border-color', 'border-top', 'border-bottom', 'border-left', 'border-right',
            'border-top-color', 'border-bottom-color', 'border-left-color', 'border-right-color', 'fill', 'stroke', 'outline', 'outline-color', '--ring'}
SAT_BG = re.compile(r'var\(--(live-bg|red|sa|accent|green|tc|tabc|ita|yellow|cyan|orange|purple|blue)\)|#e5383b|#ef4444|#2fbf71|#c9dc3c|#f5803e|#3fa7d6|#d8b45a|#5bc0eb')

def convert(decls):
    out = []
    bg_changed = False
    has_sat_bg = False
    for p, v in decls:
        if p in ('background', 'background-color') and SAT_BG.search(v): has_sat_bg = True
    for p, v in decls:
        nv = v
        if p in BG_PROPS:
            nv = map_colors(v, dark2light)
            if p.startswith('background') and nv != v: bg_changed = True
        elif p in ('box-shadow', 'text-shadow', 'filter'):
            nv = map_colors(v, lambda c: dark2light(c, shadow=True))
        elif p == 'color':
            if re.fullmatch(r'\s*var\(--(sa|tc|tabc)\)\s*(!important)?\s*', v):
                nv = v.replace(re.search(r'var\(--(sa|tc|tabc)\)', v).group(0), 'color-mix(in srgb,%s 52%%,#000)' % re.search(r'var\(--(sa|tc|tabc)\)', v).group(0))
            elif not has_sat_bg:
                nv = map_colors(v, light2dark)
        elif p.startswith('--') and p not in ('--ring',):
            pass
        # tengo anche le proprietà di colore non cambiate: così gli stati (scelto, premuto, sopra col mouse) restano in ordine
        if nv != v or (p in BG_PROPS or p in ('color', 'box-shadow')) and (COLOR.search(v) or 'var(' in v or 'color-mix' in v or v.strip() in ('none', 'transparent', 'inherit', 'currentColor')):
            out.append((p, nv))
    return out if any(True for p, v in out) and changed_any(decls, out) else out_if_state(decls, out)

def changed_any(decls, out):
    d = dict(decls)
    return any(d.get(p) != v for p, v in out)

def out_if_state(decls, out):
    return out

def prefix(sel):
    sel = sel.strip()
    if SKIP_REGIA.search(sel): return None
    if sel.startswith('html'):
        m = re.match(r'html((?:\[[^\]]*\])*)', sel)
        return 'html[data-scheme="light"]' + sel[4:]
    if sel.startswith(':root'):
        return ':root[data-scheme="light"]' + sel[5:]
    return 'html[data-scheme="light"] ' + sel

def split_decls(body):
    # dichiarazioni separate da ; (fuori dalle parentesi)
    res, depth, cur = [], 0, ''
    for ch in body:
        if ch == '(': depth += 1
        elif ch == ')': depth -= 1
        if ch == ';' and depth == 0:
            res.append(cur); cur = ''
        else: cur += ch
    if cur.strip(): res.append(cur)
    out = []
    for d in res:
        if ':' not in d: continue
        p, v = d.split(':', 1)
        out.append((p.strip().lower(), v.strip()))
    return out

def split_sels(s):
    res, depth, cur = [], 0, ''
    for ch in s:
        if ch in '([': depth += 1
        elif ch in ')]': depth -= 1
        if ch == ',' and depth == 0: res.append(cur); cur = ''
        else: cur += ch
    res.append(cur)
    return [x.strip() for x in res if x.strip()]

def strip_comments(s): return re.sub(r'/\*.*?\*/', '', s, flags=re.S)

def walk(s, wrappers, out):
    i = 0
    while i < len(s):
        j = s.find('{', i)
        if j < 0: break
        head = s[i:j].strip()
        # trova la graffa di chiusura corrispondente
        depth, k = 1, j + 1
        while k < len(s) and depth:
            if s[k] == '{': depth += 1
            elif s[k] == '}': depth -= 1
            k += 1
        body = s[j + 1:k - 1]
        if head.startswith('@media') or head.startswith('@supports'):
            walk(body, wrappers + [head], out)
        elif head.startswith('@'):
            pass  # keyframes, font-face
        else:
            sels = split_sels(head)
            keep = [x for x in sels if not SKIP_SEL.search(x)]
            if keep:
                ch = convert(split_decls(body))
                if ch:
                    ps = [prefix(x) for x in keep]
                    ps = [x for x in ps if x]
                    if ps:
                        out.append((tuple(wrappers), ',\n'.join(ps), ';'.join(p + ':' + v for p, v in ch)))
        i = k

rules = []
for f in FILES:
    walk(strip_comments(open(os.path.join(root, f)).read()), [], rules)
lines = ['/* Sport LIVE APP — aspetto chiaro (generato da genlight.py: non modificare a mano, le rifiniture sono in fondo a chiaro.css) */']
for wr, sel, decl in rules:
    rule = sel + '{' + decl + '}'
    for w in reversed(wr): rule = w + '{' + rule + '}'
    lines.append(rule)
open(os.path.join(root, 'chiaro-auto.css'), 'w').write('\n'.join(lines) + '\n')
print(len(rules), 'regole')
