import sys, re
src = {f: open('/home/claude/sc5/ui/src/'+f, encoding='utf-8').read() for f in ['core.js','pages1.js','pages2.js','boot.js','demo.js','frei.js']}
src['klassik'] = open('/home/claude/sc5/ui/klassik/klassik.html', encoding='utf-8').read()
only = None
args = sys.argv[1:]
if args and args[0].startswith('-f='): only = args[0][3:]; args = args[1:]
for w in args:
    n = 0
    for f, s in src.items():
        if only and only not in f: continue
        for m in re.finditer(re.escape(w), s):
            a, b = max(0, m.start()-70), min(len(s), m.end()+80)
            print('%-12s %s: …%s…' % (w[:12], f[:7], s[a:b].replace('\n', ' ')))
            n += 1
            if n >= 2: break
        if n >= 2: break
    if not n: print(w, ': nicht gefunden')
