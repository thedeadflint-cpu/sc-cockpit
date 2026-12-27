"""Englische Fassung der Version 2 (Typ 79) prüfen.

Lässt die drei Geräte im Test-Browser auf Englisch durch alle Blätter (blaetter.json) und Ereignisse (ereignisse.json)
laufen. bild.cjs schreibt dabei mit, was die Seite übersetzen ließ und was sie zeichnete. Gemeldet wird:

  1. was unübersetzt blieb (weder ein Eintrag in normaler Schreibung noch der GROSS geschriebene der MFD-Ansicht),
  2. was übersetzt wurde, aber noch ein deutsches Wort enthält (halb übersetzt), ebenso gezeichnete Texte und der
     Dialog „Optionen“ mit deutschem Wort oder Umlaut,
  3. was im Englischen stark verkleinert oder mit … gekürzt werden musste (am Bild ansehen).

Aufruf:  python3 englisch.py [http://127.0.0.1:8942] [--bilder=<ordner>] [--auswerten=<ordner mit a.json, b.json, c.json>]
Ohne --bilder läuft der Durchlauf klein und ohne Bilddateien (rund drei Minuten). Mit --bilder entstehen alle 37 Bilder
je Gerät in voller Größe (rund zehn Minuten ohne Grafikkarte). Das Programm muss laufen, siehe bild.cjs.
Ende mit 1, wenn unter 1 oder 2 etwas steht.
"""
import json, os, pathlib, re, subprocess, sys, tempfile

HIER = pathlib.Path(__file__).resolve().parent
I18N = HIER.parent.parent / "quelltext" / "ui" / "i18n"
# In beiden Sprachen gleich: Namen, Kürzel und Begriffe des Spiels. Zahlen mit Einheit erkennt die Auswertung selbst.
GLEICH = set("""/min Agree Alarm All ATC aUEC Auto Blueprints Boost Dampener Decoy Demo Deutsch Discord English ESP Gimbal Gold
Hand Holster INFO Interdiction kaUEC/h Leitstand MFD mobiGlas Name NAV Noise PILOT Ping Profit QT QUANTUM Radar Radius Salute
SCAN SCM Snare Status TANKS Temp Titanium Torso Trading TURRET Unlocked Update Version Wave Window Medium OFFLINE""".split()) | {
    "Decoy / Noise", "From here", "HUD +", "Last used", "Limit +", "Limit −", "NAV / SCM", "Ping 2 s", "Quantum Enforcement",
    "SC Cockpit · Typ 79", "Typ-79-A", "Typ-79-B", "Typ-79-C", "Time left", "Over 30 km from any armistice zone"}
WORT = re.compile(r"[A-Za-zÄÖÜäöüß]{2}")
ZAHL = re.compile(r"[\d.,:+\-−% ]*\d[\d.,:+\-−% ]*(?:[A-Za-z/°]{1,7})?")


def vokabeln():
    """Wörter, die nur in deutschen Schlüsseln des Wörterbuchs vorkommen, nie in einer englischen Fassung."""
    de, en = set(), set()
    wort = lambda s: set(re.findall(r"[a-zäöüß]{4,}", s.lower()))
    for p in sorted(I18N.glob("en*.json")):
        for k, v in json.loads(p.read_text(encoding="utf-8")).items():
            de |= wort(k); en |= wort(v)
    return de - en


NUR_DE = vokabeln()


def deutsch(s):
    return sorted(w for w in set(re.findall(r"[a-zäöüß]{4,}", s.lower())) if w in NUR_DE) + (["Umlaut"] if re.search(r"[äöüÄÖÜß]", s) else [])


def laufe(adresse, bilder):
    ziel = pathlib.Path(tempfile.mkdtemp(prefix="typ79-en-"))
    env = dict(os.environ)
    if "NODE_PATH" not in env: env["NODE_PATH"] = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip()
    laeufe = []
    for n, g in enumerate("abc", 1):
        cmd = ["node", str(HIER / "bild.cjs"), str(pathlib.Path(bilder) / g if bilder else ziel / g), "--adresse=%s/typ79%s" % (adresse.rstrip("/"), g),
               "--folge=%s,%s" % (HIER / "blaetter.json", HIER / "ereignisse.json"), "--sprache=en", "--profil=%d" % n, "--schnell", "--t=4", "--texte=%s" % (ziel / (g + ".json"))]
        if not bilder: cmd += ["--ohne-bild", "--b=640", "--h=360", "--guete=sparsam"]
        laeufe.append((g, subprocess.Popen(cmd, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)))
    for g, p in laeufe:
        aus = p.communicate()[0].strip()
        print("Typ-79-%s: %s" % (g.upper(), aus))
    return ziel


def werte_aus(ordner):
    offen, halb, eng = {}, {}, {}
    for g in "abc":
        d = json.loads((pathlib.Path(ordner) / (g + ".json")).read_text(encoding="utf-8"))
        if d["sprache"] != "en": sys.exit("Die Seite lief nicht auf Englisch (Typ-79-%s)" % g.upper())
        log = {s: e for s, e, hat in d["t"]}
        eigen = {s for s, e, hat in d["t"] if hat}
        for s, e in log.items():
            if s != e:
                if deutsch(e): halb.setdefault("%s -> %s" % (s, e), set()).add(g)
                continue
            if s in eigen or s in GLEICH or not WORT.search(s) or ZAHL.fullmatch(s): continue
            gross = s.upper()
            if gross != s and log.get(gross, gross) != gross: continue      # der GROSS geschriebene Eintrag hat gegriffen
            if gross == s and any(k.upper() == s and (k in GLEICH or log.get(k, k) != k) for k in list(log) + list(GLEICH)): continue  # derselbe Text, vom Rückgriff groß geschrieben
            offen.setdefault(s, set()).add(g)
        for s, n, kleiner, kurz in d["z"]:
            if deutsch(s): halb.setdefault("gezeichnet: " + s, set()).add(g)
            if kurz or kleiner < 0.7: eng.setdefault("%s  (%s)" % (s, "gekürzt" if kurz else "auf %d %%" % round(kleiner * 100)), set()).add(g)
        for t in d["dom"]:
            for z in t.split("\n"):
                if deutsch(z): halb.setdefault("Dialog: " + z.strip()[:120], set()).add(g)
    zeige = lambda titel, m: (print("\n%s: %d" % (titel, len(m))), [print("  %-3s %s" % ("".join(sorted(v)), k)) for k, v in sorted(m.items(), key=lambda x: x[0].lower())])
    zeige("1. Unübersetzt", offen); zeige("2. Halb übersetzt oder deutsches Wort", halb); zeige("3. Im Englischen verkleinert oder gekürzt (am Bild ansehen)", eng)
    return 1 if offen or halb else 0


if __name__ == "__main__":
    arg = {a.split("=", 1)[0]: a.split("=", 1)[1] if "=" in a else True for a in sys.argv[1:] if a.startswith("--")}
    frei = [a for a in sys.argv[1:] if not a.startswith("--")]
    ordner = arg.get("--auswerten") or laufe(frei[0] if frei else "http://127.0.0.1:8942", arg.get("--bilder"))
    sys.exit(werte_aus(ordner))
