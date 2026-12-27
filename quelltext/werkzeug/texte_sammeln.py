"""Sammelt aus dem Quelltext aller Ansichten alle Zeichenketten, die wie sichtbarer deutscher Text aussehen.
Dient der englischen Fassung: was hier steht und nicht im Wörterbuch (ui/i18n/en.json), ist noch nicht übersetzt.
Aufruf: python3 texte_sammeln.py [--fehlend]"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent / "ui"
FILES = [ROOT / "src" / n for n in ["core.js", "frei.js", "pages1.js", "pages2.js", "seiten_handel.js", "seiten_inventar.js", "demo.js", "boot.js", "index.html"]] + [ROOT / "klassik" / "klassik.html", ROOT / "leitstand" / "leitstand.js", ROOT / "start" / "start.html", ROOT / "gemeinsam.js", ROOT / "handel.js", ROOT / "afk.js", ROOT / "inventar.js"]
# Version 2 (Typ 79): alle Module und die Seite. Die Schattierer (kern/shader.js) sind Programmtext und bleiben draußen.
V2 = ROOT.parent / "v2"
FILES += [f for f in sorted(V2.rglob("*.js")) if f.name != "shader.js"] + [V2 / "typ79.html"]

def literals(src):
    """Liefert (art, text) für jede Zeichenkette: ' " oder ` (Vorlagen mit ${…} als {0}, {1} …)."""
    i, n, out = 0, len(src), []
    while i < n:
        c = src[i]
        if c == '/' and src[i:i+2] == '//':
            j = src.find('\n', i); i = n if j < 0 else j; continue
        if c == '/' and src[i:i+2] == '/*':
            j = src.find('*/', i + 2); i = n if j < 0 else j + 2; continue
        if c in '\'"':
            j, buf = i + 1, []
            while j < n and src[j] != c:
                if src[j] == '\\' and j + 1 < n:
                    buf.append({'n': '\n', 't': '\t'}.get(src[j+1], src[j+1])); j += 2; continue
                if src[j] == '\n': break
                buf.append(src[j]); j += 1
            if j < n and src[j] == c: out.append((c, ''.join(buf)))
            i = j + 1; continue
        if c == '`':
            j, buf, k = i + 1, [], 0
            while j < n and src[j] != '`':
                if src[j] == '\\' and j + 1 < n: buf.append(src[j+1]); j += 2; continue
                if src[j] == '$' and src[j:j+2] == '${':
                    d, m = 1, j + 2
                    while m < n and d:
                        if src[m] == '{': d += 1
                        elif src[m] == '}': d -= 1
                        elif src[m] == '`':  # verschachtelte Vorlage überspringen
                            m2 = m + 1; dd = 0
                            while m2 < n and (src[m2] != '`' or dd):
                                if src[m2:m2+2] == '${': dd += 1; m2 += 1
                                elif src[m2] == '}' and dd: dd -= 1
                                m2 += 1
                            m = m2
                        m += 1
                    inner = src[j+2:m-1]
                    out.extend(literals(inner))
                    buf.append('{%d}' % k); k += 1; j = m; continue
                buf.append(src[j]); j += 1
            out.append(('`', ''.join(buf))); i = j + 1; continue
        i += 1
    return out

WORD = re.compile(r'[A-Za-zÄÖÜäöüß]{2}')
def pieces(kind, s):
    """Zerlegt HTML-Stücke in ihre Textteile und Hinweis-Attribute."""
    if '<' in s and '>' in s:
        for m in re.finditer(r'>([^<>]+)<', '>' + s + '<'):
            yield m.group(1).strip()
        for m in re.finditer(r'\b(?:title|placeholder|aria-label|alt)="([^"]+)"', s):
            yield m.group(1)
    else:
        yield s.strip()

CODE = re.compile(r'^(?:[a-z0-9_$.#:\-\[\]=>,()*+|/ ]*|[A-Z0-9]*_[A-Z0-9_]*|[A-Z]{1,2}\d*|#[0-9a-fA-F]{3,8}|[a-zA-Z]+\([^)]*\).*|M[\d .\-LHVZCQAlhvzcqa,]+|https?:.*|/[a-z/?=.{}0-9]*|[a-z]+[A-Z][A-Za-z.]*|[\w.]+\.(?:png|json|html|js|css))$')
def looks_text(s):
    if not s or len(s) < 2 or not WORD.search(s): return False
    if CODE.match(s): return False
    if re.fullmatch(r'[\w\-.:/#%@=&?+,;(){}\[\]<>!|*~^ \'"]*', s) and not re.search(r'[A-ZÄÖÜ][a-zäöüß]|[äöüßÄÖÜ]| [a-zäöüß]{3,}', s):
        # GROSS geschriebene Beschriftungen der MFD-Ansicht zählen mit (ab drei Buchstaben, auch mit Leerzeichen, Punkt, Strich)
        return bool(re.fullmatch(r'[A-Z][A-Z0-9 .\-/|+−:×%]*', s) and re.search(r'[A-Z]{3}', s))
    return True

def collect():
    seen = {}
    for f in FILES:
        src = f.read_text(encoding='utf-8')
        if f.suffix == '.html':
            m = re.search(r'<script>(.*)</script>', src, re.S)
            js = m.group(1) if m else ''
            html = src[:m.start()] if m else src
            html = re.sub(r'<style>.*?</style>', '', html, flags=re.S)
            for t in pieces('"', html):
                if looks_text(t): seen.setdefault(re.sub(r'\s+', ' ', t), f.name)
            src = js
        for kind, s in literals(src):
            for t in pieces(kind, s):
                t = re.sub(r'\s+', ' ', t)
                if looks_text(t): seen.setdefault(t, f.name)
    return seen

if __name__ == '__main__':
    seen = collect()
    en = {}
    for p in sorted((ROOT / "i18n").glob("en*.json")): en.update(json.loads(p.read_text(encoding='utf-8')))
    if '--fehlend' in sys.argv:
        pats = [re.compile('^' + re.sub(r'\\\{\d(?:\\#|#)?\\\}', '(.+?)', re.escape(k)) + '$') for k in en if '{0' in k]
        low = {k.lower() for k in en}
        miss = [(t, f) for t, f in seen.items() if t not in en and t.lower() not in low and not any(r.match(t) for r in pats)]
        for t, f in sorted(miss, key=lambda x: (x[1], x[0])): print('%-14s %s' % (f, t))
        print(len(miss), 'von', len(seen), 'ohne Eintrag', file=sys.stderr)
    else:
        for t, f in sorted(seen.items(), key=lambda x: (x[1], x[0])): print('%-14s %s' % (f, t))
        print(len(seen), 'Texte', file=sys.stderr)
