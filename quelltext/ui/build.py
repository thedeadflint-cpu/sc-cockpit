"""Setzt die MFD-Oberfläche aus src/ zu einer Datei zusammen (bridge/assets/ui/index.html)
und legt die klassische Ansicht (klassik/klassik.html), den Leitstand (dieselbe Quelle
mit dem Blatt aus leitstand/) und die Auswahl beim Start (start/start.html) daneben."""
import pathlib

here = pathlib.Path(__file__).parent
src = here / "src"
html = (src / "index.html").read_text(encoding="utf-8")
css = (src / "style.css").read_text(encoding="utf-8")
import json

# Wörterbuch Deutsch -> Englisch (i18n/en.json) und der gemeinsame Teil beider Ansichten
en = {}
for f in sorted((here / "i18n").glob("en*.json")):
    for k, v in json.loads(f.read_text(encoding="utf-8")).items():
        if k in en and en[k] != v:
            raise SystemExit(f"Wörterbuch: „{k}“ steht zweimal mit verschiedener Übersetzung ({en[k]!r} / {v!r})")
        en[k] = v
# Eine Übersetzung darf nicht selbst ein deutscher Schlüssel mit anderem Ergebnis sein, sonst würde doppelt übersetzt.
for k, v in en.items():
    if v in en and en[v] != v and "{0" not in k:
        raise SystemExit(f"Wörterbuch: „{k}“ wird zu „{v}“, und das ist selbst ein Schlüssel")
gem_src = (here / "gemeinsam.js").read_text(encoding="utf-8")
assert gem_src.count('/*I18N*/"{}"') == 1
# als Zeichenkette eingesetzt: der Browser liest sie nur im Englischen (JSON.parse), im Deutschen kostet sie nichts
gem = gem_src.replace('/*I18N*/"{}"', json.dumps(json.dumps(en, ensure_ascii=False, separators=(",", ":")), ensure_ascii=False).replace("</", "<\\/"))
handel = (here / "handel.js").read_text(encoding="utf-8") + "\n" + (here / "afk.js").read_text(encoding="utf-8")  # Trading und AFK-Erinnerung: gemeinsame Teile beider Ansichten
handel += "\n" + (here / "inventar.js").read_text(encoding="utf-8")  # Inventar (Blueprints, Schiffsliste): nutzt die Dialoge aus handel.js
discord = (here / "discord.js").read_text(encoding="utf-8")  # Discord: Bedienfeld beider Ansichten
js = gem + "\n" + discord + "\n" + handel + "\n" + "\n".join((src / n).read_text(encoding="utf-8") for n in ["core.js", "frei.js", "pages1.js", "pages2.js", "seiten_handel.js", "seiten_inventar.js", "demo.js", "boot.js"])
assert "</script" not in js.lower()
out = html.replace("/*CSS*/", css).replace("/*JS*/", js)
target = here.parent / "bridge" / "assets" / "ui" / "index.html"
target.write_text(out, encoding="utf-8")
print(f"{target} geschrieben, {len(out.encode()) // 1024} KB")

# Klassische Ansicht und Leitstand entstehen aus derselben Quelle. Der Leitstand bekommt dazu sein Blatt
# (leitstand/leitstand.js) und seine Gestaltung (leitstand/leitstand.css); LOOK sagt der Seite, welche der beiden sie ist.
ksrc = (here / "klassik" / "klassik.html").read_text(encoding="utf-8")
LOOK, LOOKCSS, LOOKJS = 'const LOOK = "klassik";', "/*LOOKCSS*/", "/*LOOKJS*/"
for marke in (LOOK, LOOKCSS, LOOKJS, "/*GEMEINSAM*/", "/*HANDEL*/"):
    if ksrc.count(marke) != 1:
        raise SystemExit(f"klassik.html: die Marke {marke} muss genau einmal vorkommen")
lcss = (here / "leitstand" / "leitstand.css").read_text(encoding="utf-8")
ljs = (here / "leitstand" / "leitstand.js").read_text(encoding="utf-8")
assert "</style" not in lcss.lower() and "</script" not in ljs.lower()


# Der Leitstand zeigt dieselben Fenster in seiner eigenen Palette. Die festen Farbwerte der klassischen Quelle
# (Stylesheet und Zeichnungen im Skript) werden dafür nach leitstand/farben.json getauscht.
import re
farben = json.loads((here / "leitstand" / "farben.json").read_text(encoding="utf-8"))
HEX = {k.lower(): v for k, v in farben["hex"].items()}
RGB = {tuple(k.split(",")): v for k, v in farben["rgb"].items()}
BLEIBEN = {x.lower() for x in farben["bleiben"]}


def leitstand_farben(text):
    fremd = set()

    def hexwert(m):
        k = m.group(0).lower()
        if k not in HEX and k not in BLEIBEN:
            fremd.add(k)
        return HEX.get(k, m.group(0))

    def tripel(m):
        k = (m.group(2), m.group(3), m.group(4))
        if k not in RGB and ",".join(k) not in BLEIBEN:
            fremd.add(",".join(k))
        return m.group(1) + RGB[k] if k in RGB else m.group(0)

    text = re.sub(r"#[0-9a-fA-F]{6}\b", hexwert, text)
    text = re.sub(r"(rgba?\(\s*)(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\b", tripel, text)
    if fremd:
        print("Leitstand: Farben ohne Zuordnung in leitstand/farben.json (bleiben, wie sie sind):", ", ".join(sorted(fremd)))
    return text


def leitstand_schriften(text):
    """Die klassische Ansicht setzt Zahlen (font-stretch 70 %) und Zustandswörter (72 bis 75 %) in schmaler Schrift.
    Der Leitstand gibt diesen Feldern seine Zahlenschrift und seine Wortschrift (--zahl und --wort in leitstand.css)."""
    css = text[text.index("<style>"):text.index("</style>")]
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    aus = ""
    for muster, schrift in (("70", "--zahl"), ("7[1-5]", "--wort")):
        wahl = []
        for sel, regeln in re.findall(r"([^{}@]+)\{([^{}]*font-stretch:" + muster + r"%[^{}]*)\}", css):
            wahl += [x.strip() for x in sel.split(",") if x.strip()]
        if not wahl:
            raise SystemExit("klassik.html: keine schmal gesetzten Felder gefunden, die Regel für die Leitstand-Schrift liefe ins Leere")
        aus += ",".join(dict.fromkeys(wahl)) + "{font-family:var(" + schrift + ");font-stretch:normal}\n"
    return aus


def seite(quelle):
    aus = quelle.replace("/*GEMEINSAM*/", gem).replace("/*HANDEL*/", discord + "\n" + handel)
    assert "/*HANDEL*/" not in aus and "/*I18N*/" not in aus and "/*LOOK" not in aus
    return aus


assert "/*I18N*/" not in out
for name, quelle in (("klassik", ksrc.replace(LOOKCSS, "").replace(LOOKJS, "")),
                     ("leitstand", leitstand_farben(ksrc).replace(LOOK, 'const LOOK = "leitstand";').replace(LOOKCSS, leitstand_schriften(ksrc) + lcss).replace(LOOKJS, ljs))):
    text = seite(quelle)
    ziel = target.with_name(name + ".html")
    ziel.write_text(text, encoding="utf-8")
    print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")

# Auswahl der Ansicht beim Start (start/start.html): eine kleine Seite mit dem gemeinsamen Teil für Profil und Sprache.
# Ihre drei Vorschaubilder liegen fertig unter bridge/assets/ui/v/ (erzeugt mit pruefwerkzeug/home/claude/testing/vorschau.py).
ssrc = (here / "start" / "start.html").read_text(encoding="utf-8")
if ssrc.count("/*GEMEINSAM*/") != 1:
    raise SystemExit("start.html: die Marke /*GEMEINSAM*/ muss genau einmal vorkommen")
for bild in ("klassik", "mfd", "leitstand", "klassik-hoch", "mfd-hoch", "leitstand-hoch"):
    if f'"/v/{bild}.webp"' not in ssrc or not (target.parent / "v" / f"{bild}.webp").is_file():
        raise SystemExit(f"Startauswahl: das Vorschaubild v/{bild}.webp fehlt")
text = ssrc.replace("/*GEMEINSAM*/", gem)
ziel = target.with_name("start.html")
ziel.write_text(text, encoding="utf-8")
print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")
