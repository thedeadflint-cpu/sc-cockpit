"""Baut die Seiten des Programms nach bridge/assets/ui: die klassische Ansicht (klassik/klassik.html), den Leitstand
(dieselbe Quelle mit dem Blatt aus leitstand/), die Auswahl beim Start (start/start.html), die Einrichtung beim ersten
Start (einrichtung/einrichtung.html) und die Seite der Version 2 (Typ 79, ../v2/typ79.html). Die Module der Version 2
kopiert es nach bridge/assets/v2."""
import json
import pathlib
import re

here = pathlib.Path(__file__).parent
ziel_ordner = here.parent / "bridge" / "assets" / "ui"

# Wörterbuch Deutsch -> Englisch (i18n/en.json) und der gemeinsame Teil aller Ansichten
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
handel = (here / "handel.js").read_text(encoding="utf-8") + "\n" + (here / "afk.js").read_text(encoding="utf-8")  # Trading und AFK-Erinnerung: gemeinsame Teile der Ansichten
handel += "\n" + (here / "inventar.js").read_text(encoding="utf-8")  # Inventar (Blueprints, Schiffsliste): nutzt die Dialoge aus handel.js
handel += "\n" + (here / "optionen.js").read_text(encoding="utf-8")  # Optionen: ein Menü für alle Ansichten (Leiste rechts)
handel += "\n" + (here / "flugschreiber.js").read_text(encoding="utf-8")  # Flugschreiber: Aufzeichnung, Ereignisse und Fenster für alle Ansichten
discord = (here / "discord.js").read_text(encoding="utf-8")  # Discord: Bedienfeld der Ansichten


def umrisse():
    """Draufsichten der Fahrzeuge (umrisse.json) für alle Ansichten: geprüft und knapp in umrisse.js eingesetzt."""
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


def figur():
    """Figur unter „Zu Fuß“ (figur.json) für alle Ansichten: geprüft und knapp in figur.js eingesetzt."""
    import base64

    quelle = (here / "figur.js").read_text(encoding="utf-8")
    assert quelle.count("/*FIGUR*/{}") == 1
    roh = (here / "figur.json").read_bytes()
    if len(roh) > 120_000:
        raise SystemExit(f"figur.json: {len(roh) // 1024} KB sind zu viel, die Tabelle steht in jeder Ansicht (Graubild verkleinern, Linien vereinfachen)")
    tab = json.loads(roh.decode("utf-8"))
    tab.pop("_hinweis", None)
    falsch = SystemExit("figur.json ist nicht in der Form, die figur.js beschreibt")
    if set(tab) != {"b", "boden", "anker", "l", "t", "ton"}:
        raise falsch
    ganz = lambda v: isinstance(v, int) and not isinstance(v, bool)
    b = tab["b"]
    if not (isinstance(b, list) and len(b) == 2 and all(ganz(v) and v > 0 for v in b) and ganz(tab["boden"]) and 0 < tab["boden"] <= b[1]):
        raise falsch

    def punkte(d, mindestens):
        """Punkte stehen als Differenzen. Prüft die Form und dass keiner außerhalb der Zeichnung liegt."""
        if not (isinstance(d, list) and len(d) % 2 == 0 and len(d) >= 2 * mindestens and all(ganz(v) for v in d)):
            raise falsch
        x = y = 0
        for i in range(0, len(d), 2):
            x, y = x + d[i], y + d[i + 1]
            if not (0 <= x <= b[0] and 0 <= y <= b[1]):
                raise SystemExit("figur.json: Ein Punkt liegt außerhalb der Zeichnung")

    if not (isinstance(tab["l"], list) and tab["l"]):
        raise falsch
    for e in tab["l"]:
        if not (isinstance(e, list) and len(e) == 3 and e[0] in (1, 2, 3) and e[1] in (1, 2, 3, 4, 5, 6)):
            raise falsch
        punkte(e[2], 2)
    if not (isinstance(tab["t"], dict) and set(tab["t"]) == {"1", "2", "3", "4", "5", "6"}):
        raise SystemExit("figur.json: Unter t stehen die sechs Körperteile 1 bis 6")
    for ringe in tab["t"].values():
        if not (isinstance(ringe, list) and ringe):
            raise falsch
        for r in ringe:
            punkte(r, 3)
    # Bezugspunkte: Körperteile für Klassik und Leitstand, Rüstungsplätze für Typ-79-C
    namen = {"kopf", "torso", "armR", "armL", "beinR", "beinL", "helm", "ruck", "brust", "arme", "unter", "beine"}
    if not (isinstance(tab["anker"], dict) and set(tab["anker"]) == namen):
        raise SystemExit("figur.json: Unter anker stehen genau diese Punkte: " + ", ".join(sorted(namen)))
    for a in tab["anker"].values():
        if not (isinstance(a, list) and len(a) == 2 and all(ganz(v) for v in a) and 0 <= a[0] <= b[0] and 0 <= a[1] <= b[1]):
            raise falsch
    kopf = "data:image/webp;base64,"
    if not (isinstance(tab["ton"], str) and tab["ton"].startswith(kopf)):
        raise SystemExit("figur.json: ton muss ein Graubild als Daten-URL sein (WebP)")
    bild = base64.b64decode(tab["ton"][len(kopf):], validate=True)
    if bild[:4] != b"RIFF" or bild[8:12] != b"WEBP":
        raise SystemExit("figur.json: ton ist kein WebP-Bild")
    return quelle.replace("/*FIGUR*/{}", json.dumps(tab, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"))


fig = figur()
assert "</script" not in (gem + umr + fig + discord + handel).lower()  # diese Teile stehen in jeder Seite in einem Skript-Element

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
    aus = quelle.replace("/*GEMEINSAM*/", gem + "\n" + umr + "\n" + fig).replace("/*HANDEL*/", discord + "\n" + handel)
    assert "/*HANDEL*/" not in aus and "/*I18N*/" not in aus and "/*LOOK" not in aus and "/*UMRISSE*/" not in aus and "/*FIGUR*/" not in aus
    return aus


for name, quelle in (("klassik", ksrc.replace(LOOKCSS, "").replace(LOOKJS, "")),
                     ("leitstand", leitstand_farben(ksrc).replace(LOOK, 'const LOOK = "leitstand";').replace(LOOKCSS, leitstand_schriften(ksrc) + lcss).replace(LOOKJS, ljs))):
    text = seite(quelle)
    ziel = ziel_ordner / (name + ".html")
    ziel.write_text(text, encoding="utf-8")
    print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")

# Auswahl der Ansicht beim Start (start/start.html): eine kleine Seite mit dem gemeinsamen Teil für Profil und Sprache.
# Ihre Vorschaubilder liegen fertig unter bridge/assets/ui/v/ (erzeugt mit pruefwerkzeug/home/claude/testing/vorschau.py,
# die beiden von Typ-79-C mit pruefwerkzeug/typ79/vorschau.py).
ssrc = (here / "start" / "start.html").read_text(encoding="utf-8")
if ssrc.count("/*GEMEINSAM*/") != 1:
    raise SystemExit("start.html: die Marke /*GEMEINSAM*/ muss genau einmal vorkommen")
BILDER = ("klassik", "leitstand", "typ79c", "klassik-hoch", "leitstand-hoch", "typ79c-hoch")
for bild in BILDER:
    if f'"/v/{bild}.webp"' not in ssrc or not (ziel_ordner / "v" / f"{bild}.webp").is_file():
        raise SystemExit(f"Startauswahl: das Vorschaubild v/{bild}.webp fehlt")
for bild in sorted(p.stem for p in (ziel_ordner / "v").glob("*.webp")):
    if bild not in BILDER:
        raise SystemExit(f"Startauswahl: v/{bild}.webp gehört zu keiner Karte (eine entfernte Ansicht?). Bitte löschen.")
text = ssrc.replace("/*GEMEINSAM*/", gem)
ziel = ziel_ordner / "start.html"
ziel.write_text(text, encoding="utf-8")
print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")

# Einrichtung beim ersten Start (einrichtung/einrichtung.html): wie die Auswahl eine kleine Seite mit dem gemeinsamen Teil.
esrc = (here / "einrichtung" / "einrichtung.html").read_text(encoding="utf-8")
for marke in ("/*GEMEINSAM*/", "<!--SCC-->"):
    if esrc.count(marke) != 1:
        raise SystemExit(f"einrichtung.html: die Marke {marke} muss genau einmal vorkommen")
text = esrc.replace("/*GEMEINSAM*/", gem)
ziel = ziel_ordner / "einrichtung.html"
ziel.write_text(text, encoding="utf-8")
print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")

# ---------------------------------------------------------------- Version 2 (Typ 79)
# Das Gerät Typ-79-C läuft auf einer eigenen Engine (quelltext/v2, siehe LIESMICH.md dort). Ihre Module liegen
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
    if not (ziel_ordner / "f" / schrift).is_file():
        raise SystemExit(f"typ79.css: die Schrift f/{schrift} fehlt")
text = seite(tsrc.replace("/*CSS*/", tcss))
ziel = ziel_ordner / "typ79.html"
ziel.write_text(text, encoding="utf-8")
print(f"{ziel} geschrieben, {len(text.encode()) // 1024} KB")
