"""Hilfe zum Ändern der Klassik-Quelle: ersetzt Textstellen und prüft, dass jede genau einmal vorkommt."""
import sys
PATH = '/home/claude/sc5/ui/klassik/klassik.html'
def apply(reps, path=PATH):
    s = open(path, encoding='utf-8').read()
    for i, (a, b) in enumerate(reps):
        n = s.count(a)
        if n != 1: raise SystemExit(f'Ersetzung {i}: {n} Treffer für {a[:70]!r}')
        s = s.replace(a, b)
    open(path, 'w', encoding='utf-8').write(s)
    print(len(reps), 'Ersetzungen')
