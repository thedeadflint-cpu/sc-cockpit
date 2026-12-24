"""Draufsichten der Fahrzeuge prüfen und ansehen (ui/umrisse.json, Beschreibung in ui/umrisse.js).
  python3 quelltext/werkzeug/umrisse.py              prüft die Tabelle gegen die Schiffsdaten und zählt, welche Klassen einen Umriss haben
  python3 quelltext/werkzeug/umrisse.py blatt.svg    zeichnet dazu alle Umrisse auf ein Blatt (zum Ansehen beim Zeichnen, nicht für das Programm)
  python3 quelltext/werkzeug/umrisse.py --ohne       nennt dazu die Klassen der Schiffsdaten, die den allgemeinen Umriss behalten
Die Form der einzelnen Einträge prüft schon das Bauskript (ui/build.py). Hier geht es um die Zuordnung: Jeder Schlüssel muss
der Anfang eines Klassennamens aus bridge/assets/daten/schiffe.json sein, sonst erreicht ihn kein Fahrzeug."""
import html, json, pathlib, re, sys

Q = pathlib.Path(__file__).resolve().parent.parent
TAB = json.loads((Q / "ui/umrisse.json").read_text(encoding="utf-8"))["d"]
SCH = json.loads((Q / "bridge/assets/daten/schiffe.json").read_text(encoding="utf-8"))["d"]
KEYS = sorted(TAB, key=len, reverse=True)


def treffer(klasse):
    """Schlüssel der Tabelle, der für diese Klasse gilt: der längste, mit dem der Name beginnt. '' ohne Eintrag."""
    return next((k for k in KEYS if klasse == k or klasse.startswith(k + "_")), "")


def zeichnung(klasse):
    """Schlüssel der Zeichnung für diese Klasse, '' ohne eigenen Umriss (wie RISS.schluessel in umrisse.js)."""
    k = treffer(klasse)
    if isinstance(TAB.get(k), str):
        k = TAB[k]
    return k if isinstance(TAB.get(k), dict) else ""


def pruefen():
    je, ohne, verwaist = {}, [], []
    genutzt = {treffer(c) for c in SCH}
    for k, e in TAB.items():
        if k not in genutzt and not (isinstance(e, dict) and k in TAB.values()):
            verwaist.append(k)
    for c in sorted(SCH):
        z = zeichnung(c)
        if z:
            je.setdefault(z, []).append(c)
        else:
            ohne.append(c)
    leer = [k for k, e in TAB.items() if isinstance(e, dict) and k not in je]
    if verwaist or leer:
        sys.exit("umrisse.json: Kein Fahrzeug aus schiffe.json erreicht " + ", ".join(sorted(set(verwaist + leer)))
                 + ". Der Schlüssel muss der Anfang eines Klassennamens sein (bis zu einem Unterstrich).")
    return je, ohne


def punkte(s):
    return [tuple(float(v) for v in p.split(",")) for p in s.split()]


def pfad(d, sx, sy, ox, oy):
    """Pfad aus M, L, H, V, Z umrechnen: x' = ox + x·sx, y' = oy + y·sy (wie RISS.pfad)."""
    tok, aus, cmd, i = re.findall(r"[MLHVZ]|-?\d+\.?\d*", d or ""), "", "", 0
    while i < len(tok):
        t = tok[i]
        if t in "MLHVZ":
            cmd, aus, i = t, aus + t, i + 1
        elif cmd in "ML":
            aus += f"{ox + float(t) * sx:.1f} {oy + float(tok[i + 1]) * sy:.1f} "
            i += 2
        elif cmd == "H":
            aus += f"{ox + float(t) * sx:.1f} "
            i += 1
        elif cmd == "V":
            aus += f"{oy + float(t) * sy:.1f} "
            i += 1
        else:
            i += 1
    return aus


def blatt(ziel, je):
    """Alle Zeichnungen auf einem Blatt: Bug oben, darunter Name, Schlüssel und Zahl der Klassen."""
    spalten, bw, bh, lang, breit = 10, 168, 232, 168, 150
    keys = sorted(je, key=lambda k: TAB[k].get("n", k).lower())
    zeilen = -(-len(keys) // spalten)
    aus = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {spalten * bw} {zeilen * bh + 34}" width="{spalten * bw}" height="{zeilen * bh + 34}" '
           'font-family="DejaVu Sans, Arial, sans-serif">', f'<rect width="100%" height="100%" fill="#0b1118"/>',
           f'<text x="12" y="22" font-size="13" fill="#8fa3b5">SC Cockpit · eigene, vereinfachte Umrisse · {len(keys)} Zeichnungen für '
           f'{sum(len(v) for v in je.values())} von {len(SCH)} Klassen</text>']
    for n, k in enumerate(keys):
        e = TAB[k]
        r, l = punkte(e["r"]), punkte(e["l"]) if "l" in e else punkte(e["r"])
        tr, tl = [punkte(t) for t in e.get("t", [])], [punkte(t) for t in e["tl"]] if "tl" in e else [punkte(t) for t in e.get("t", [])]
        halb = max(max(x for p in [r] + tr for x, _ in p), max(x for p in [l] + tl for x, _ in p))
        s = min(lang / 1000, breit / (2 * halb))
        cx, oy = (n % spalten) * bw + bw / 2, 34 + (n // spalten) * bh + 8 + (lang - 1000 * s) / 2
        zug = lambda p: "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in p) + "Z"
        kontur = zug([(cx + x * s, oy + y * s) for x, y in r] + [(cx - x * s, oy + y * s) for x, y in reversed(l)])
        kontur += "".join(zug([(cx + x * s, oy + y * s) for x, y in t]) for t in tr) + "".join(zug([(cx - x * s, oy + y * s) for x, y in t]) for t in tl)
        linien = pfad(e.get("d"), s, s, cx, oy) + pfad(e["dl"] if "dl" in e else e.get("d"), -s, s, cx, oy) + pfad(e.get("m"), s, s, cx, oy)
        ty = 34 + (n // spalten) * bh + lang + 26
        aus.append(f'<path d="{kontur}" fill="#16222e" stroke="#6fd3ff" stroke-width="1.3" stroke-linejoin="round"/>'
                   f'<path d="{linien}" fill="none" stroke="#3f6f8c" stroke-width=".8"/>'
                   f'<text x="{cx:.0f}" y="{ty}" text-anchor="middle" font-size="11" fill="#d8e4ee">{html.escape(e.get("n", k))}</text>'
                   f'<text x="{cx:.0f}" y="{ty + 14}" text-anchor="middle" font-size="9" fill="#7c8fa1">{html.escape(k)} · {len(je[k])}</text>')
    aus.append("</svg>")
    pathlib.Path(ziel).write_text("\n".join(aus), encoding="utf-8")
    print(f"{ziel} geschrieben")


if __name__ == "__main__":
    je, ohne = pruefen()
    verweise = sum(1 for e in TAB.values() if isinstance(e, str) and e)
    aus = sum(1 for e in TAB.values() if e == "")
    print(f"{len(je)} Zeichnungen, {verweise} Verweise, {aus} ausgenommen. {sum(len(v) for v in je.values())} von {len(SCH)} Klassen "
          f"aus schiffe.json haben einen eigenen Umriss, {len(ohne)} behalten den allgemeinen.")
    for a in sys.argv[1:]:
        if a == "--ohne":
            print("\n".join(ohne))
        elif a.endswith(".svg"):
            blatt(a, je)
        else:
            sys.exit(__doc__)
