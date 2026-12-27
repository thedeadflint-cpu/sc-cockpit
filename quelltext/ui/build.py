"""Setzt die MFD-Oberfläche aus src/ zu einer Datei zusammen (bridge/assets/ui/index.html)
und legt die klassische Ansicht (klassik/klassik.html), den Leitstand (dieselbe Quelle
mit dem Blatt aus leitstand/) und die Auswahl beim Start (start/start.html) daneben."""
import pathlib

here = pathlib.Path(__file__).parent
src = here / "src"
html = (src / "index.html").read_text(encoding="utf-8")
css = (src / "style.css").read_text(encoding="utf-8")
import json
import re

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


def umrisse():
    """Draufsichten der Fahrzeuge (umrisse.json) für alle drei Ansichten: geprüft und knapp in umrisse.js eingesetzt."""
    quelle = (here / "umrisse.js").read_text(encoding="utf-8")
    assert quelle.count("/*UMRISSE*/{}") == 1
    tab = json.loads((here / "umrisse.json").read_text(encoding="utf-8"))["d"]
    punkt, weg = re.compile(r"\d+,\d+( \d+,\d+)+"), re.compile(r"[MLHVZ0-9 .\-]*")
    for k, e in tab.items():
        if k != k.lower() or not k:
            raise SystemExit(f"umrisse.json: Der Schlüssel „{k}“ muss klein geschrieben sein")
        if isinstance(e, str):
            # Verweis auf eine andere Zeichnung, oder leer: bewusst ohne eigenen Umriss
            if e and not isinstance(tab.get(e), dict):
                raise SystemExit(f"umrisse.json: „{k}“ verweist auf „{e}“, dort steht keine Zeichnung")
            continue
        if not isinstance(e, dict) or not isinstance(e.get("r"), str) or set(e) - {"n", "r", "l", "t", "tl", "d", "dl", "m"}:
            raise SystemExit(f"umrisse.json: Eintrag „{k}“ ist nicht in der Form, die umrisse.js beschreibt")
        haelften = [e["r"]] + ([e["l"]] if "l" in e else [])
        teile = haelften + e.get("t", []) + e.get("tl", [])
        if not all(isinstance(t, str) and punkt.fullmatch(t) for t in teile) or not all(weg.fullmatch(e.get(f, "")) for f in ("d", "dl", "m")):
            raise SystemExit(f"umrisse.json: Eintrag „{k}“ ist nicht in der Form, die umrisse.js beschreibt")
        for h in haelften:
            if h.split()[0].split(",")[0] != "0" or h.split()[-1].split(",")[0] != "0":
                raise SystemExit(f"umrisse.json: Die Kontur von „{k}“ muss auf der Mittellinie beginnen und enden")
        ys = [int(p.split(",")[1]) for t in teile for p in t.split()]
        if min(ys) != 0 or max(ys) != 1000:
            raise SystemExit(f"umrisse.json: „{k}“ muss von y = 0 (Bug) bis y = 1000 (Heck) reichen, nicht von {min(ys)} bis {max(ys)}")
    return quelle.replace("/*UMRISSE*/{}", json.dumps(tab, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))


umr = umrisse()
js = gem + "\n" + umr + "\n" + discord + "\n" + handel + "\n" + "\n".join((src / n).read_text(encoding="utf-8") for n in ["core.js", "frei.js", "pages1.js", "pages2.js", "seiten_handel.js", "seiten_inventar.js", "demo.js", "boot.js"])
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
    aus = quelle.replace("/*GEMEINSAM*/", gem + "\n" + umr).replace("/*HANDEL*/", discord + "\n" + handel)
    assert "/*HANDEL*/" not in aus and "/*I18N*/" not in aus and "/*LOOK" not in aus and "/*UMRISSE*/" not in aus
    return aus


assert "/*I18N*/" not in out
for name, quelle in (("klassik", ksrc.replace(LOOKCSS, "").replace(LOOKJS, "")),
                     ("leitstand", leitstand_farben(ksrc).replace(LOOK, 'const LOOK = "leitstand";').replace(LOOKCSS, leitstand_schriften(ksrc) + lcss).replace(LOOKJS, ljs))):
    text = seite(quelle)
    ziel = target.with_name(name + ".html")
    ziel.write_text(text, encoding="utf-8")
    print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")

# Auswahl der Ansicht beim Start (start/start.html): eine kleine Seite mit dem gemeinsamen Teil für Profil und Sprache.
# Ihre Vorschaubilder liegen fertig unter bridge/assets/ui/v/ (erzeugt mit pruefwerkzeug/home/claude/testing/vorschau.py,
# die drei der Version 2 mit pruefwerkzeug/typ79/vorschau.py).
ssrc = (here / "start" / "start.html").read_text(encoding="utf-8")
if ssrc.count("/*GEMEINSAM*/") != 1:
    raise SystemExit("start.html: die Marke /*GEMEINSAM*/ muss genau einmal vorkommen")
for bild in ("klassik", "mfd", "leitstand", "klassik-hoch", "mfd-hoch", "leitstand-hoch", "typ79a", "typ79b", "typ79c"):
    if f'"/v/{bild}.webp"' not in ssrc or not (target.parent / "v" / f"{bild}.webp").is_file():
        raise SystemExit(f"Startauswahl: das Vorschaubild v/{bild}.webp fehlt")
text = ssrc.replace("/*GEMEINSAM*/", gem)
ziel = target.with_name("start.html")
ziel.write_text(text, encoding="utf-8")
print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")

# ---------------------------------------------------------------- Version 2 (Typ 79)
# Die drei Geräte Typ-79-A, B und C laufen auf einer eigenen Engine (quelltext/v2, siehe LIESMICH.md dort). Ihre Module liegen
# einzeln im Programm (bridge/assets/v2) und werden vom Browser nachgeladen, ohne Bündler. Hier werden sie dorthin kopiert und
# geprüft, und die Seite typ79.html bekommt denselben gemeinsamen Teil wie die anderen Ansichten.
import hashlib
import shutil

v2 = here.parent / "v2"
v2_ziel = here.parent / "bridge" / "assets" / "v2"
# three.js liegt unverändert bei (bridge/assets/v2/lib, MIT-Lizenz). Die Prüfsummen halten fest, welche Dateien das sind.
THREE = {"three.module.js": "39285d39d35cc2200d6f702a4ecdd72289ee905fdc47efee823b3b254221e25d",
         "three.core.js": "d1b39908842386771ba74ea324af1e0e9778f9c3667a95fb2e4bef07038519a7"}
for name, summe in THREE.items():
    datei = v2_ziel / "lib" / name
    if not datei.is_file() or hashlib.sha256(datei.read_bytes()).hexdigest() != summe:
        raise SystemExit(f"Version 2: lib/{name} fehlt oder ist nicht die erwartete Datei von three.js (siehe lib/LIESMICH.md)")
if not (v2_ziel / "lib" / "LICENSE").is_file():
    raise SystemExit("Version 2: lib/LICENSE (Lizenztext von three.js) fehlt")
# So liefert das Programm die Module aus (web.go, v2Pfad): nur kleine Buchstaben, Ziffern, Punkt, Binde- und Unterstrich
erlaubt = re.compile(r"(?:[a-z0-9_-]+/)*[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.js")
module = sorted(p.relative_to(v2).as_posix() for p in v2.rglob("*.js"))
if "haupt.js" not in module:
    raise SystemExit("Version 2: quelltext/v2/haupt.js fehlt")
for alt in v2_ziel.rglob("*"):  # was es in der Quelle nicht mehr gibt, verschwindet auch aus dem Programm
    rel = alt.relative_to(v2_ziel).as_posix()
    if alt.is_file() and not rel.startswith("lib/") and rel not in module:
        alt.unlink()
for rel in module:
    if not erlaubt.fullmatch(rel) or rel.startswith("lib/"):
        raise SystemExit(f"Version 2: Der Dateiname „{rel}“ passt nicht zur Auslieferung (nur kleine Buchstaben, Ziffern, . - _)")
    text = (v2 / rel).read_text(encoding="utf-8")
    # Jedes Modul darf nur Nachbarn laden: relative Pfade, die es gibt. Nichts aus dem Internet, kein Paketname.
    for ziel_pfad in re.findall(r"""(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]""", text):
        if not ziel_pfad.startswith("."):
            raise SystemExit(f"Version 2: {rel} lädt „{ziel_pfad}“. Erlaubt sind nur relative Pfade zu eigenen Modulen.")
        gemeint = (v2 / rel).parent.joinpath(ziel_pfad).resolve()
        try:
            in_v2 = gemeint.relative_to(v2.resolve()).as_posix()
        except ValueError:
            raise SystemExit(f"Version 2: {rel} lädt „{ziel_pfad}“ von außerhalb")
        if in_v2 not in module and not (in_v2.startswith("lib/") and (v2_ziel / in_v2).is_file()):
            raise SystemExit(f"Version 2: {rel} lädt „{ziel_pfad}“, die Datei gibt es nicht")
    (v2_ziel / rel).parent.mkdir(parents=True, exist_ok=True)
    (v2_ziel / rel).write_text(text, encoding="utf-8")
for leer in sorted((p for p in v2_ziel.rglob("*") if p.is_dir()), reverse=True):
    if not any(leer.iterdir()):
        leer.rmdir()
print(f"{v2_ziel} geschrieben, {len(module)} Module")

tsrc = (v2 / "typ79.html").read_text(encoding="utf-8")
for marke in ("/*CSS*/", "/*GEMEINSAM*/", "/*HANDEL*/", "<!--SCC-->"):
    if tsrc.count(marke) != 1:
        raise SystemExit(f"typ79.html: die Marke {marke} muss genau einmal vorkommen")
tcss = (v2 / "typ79.css").read_text(encoding="utf-8")
assert "</style" not in tcss.lower()
for schrift in re.findall(r"url\('/f/([^']+)'\)", tcss):
    if not (target.parent / "f" / schrift).is_file():
        raise SystemExit(f"typ79.css: die Schrift f/{schrift} fehlt")
text = seite(tsrc.replace("/*CSS*/", tcss))
ziel = target.with_name("typ79.html")
ziel.write_text(text, encoding="utf-8")
print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")
