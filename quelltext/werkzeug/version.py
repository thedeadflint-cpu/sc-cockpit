"""Versionsnummer an allen Stellen prüfen oder setzen.
  python3 quelltext/werkzeug/version.py            zeigt die Version, Fehler bei Widersprüchen
  python3 quelltext/werkzeug/version.py 5.4.0      setzt sie überall und baut die Oberflächen neu
  python3 quelltext/werkzeug/version.py --notizen  gibt den Abschnitt aus CHANGELOG.md zu dieser Version aus und prüft,
                                                   ob er beide Sprachen hat („### Deutsch“, dann „### English“). Unter
                                                   jede der beiden Überschriften setzt es die Bilder der drei Ansichten

Hat die neue Nummer eine andere Länge als die alte (5.9.1 zu 5.10.0), muss die Windows-Ressource neu erzeugt werden. Das
macht das Skript selbst, wenn es das Werkzeug rsrc findet: im Suchpfad oder über die Umgebungsvariable RSRC.
  go install github.com/akavel/rsrc@v0.10.2        (mit dieser Fassung ist die eingecheckte Datei erzeugt)"""
import html, os, pathlib, re, shutil, subprocess, sys

Q = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ("bridge/app.manifest", r'(<assemblyIdentity version=")(\d+\.\d+\.\d+)(\.0" processorArchitecture="amd64" name="SCCockpit")')
STELLEN = [("bridge/main.go", r'(const version = ")(\d+\.\d+\.\d+)(")'), ("ui/klassik/klassik.html", r'(const VERSION = ")(\d+\.\d+\.\d+)(")'), MANIFEST,
           ("../LIESMICH.md", r'(\A# SC Cockpit )(\d+\.\d+\.\d+)(\n)'), ("../README.md", r'(\A# SC Cockpit )(\d+\.\d+\.\d+)(\n)')]  # Überschrift der Anleitungen
SYSO = Q / "bridge/rsrc_windows_amd64.syso"  # enthält das Manifest noch einmal, dazu das Symbol

# Der erste Satz je Sprache: verlangt die Telemetrie-Lizenz (Abschnitt 3) bei jeder Veröffentlichung. Der zweite: ohne Gewähr,
# siehe „Haftung und Gewähr“ in LIESMICH.md. Gleicher Wortlaut in .github/discord/melden.py.
HINWEIS = "Inoffizielles, unabhängiges Fan-Projekt, von Roberts Space Industries und Cloud Imperium Games weder gebilligt noch unterstützt. Kostenlos und ohne Gewähr, Nutzung auf eigenes Risiko. / This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Free of charge, provided as is, use at your own risk."

# Vorschaubilder im Text der Version auf GitHub: die Bilder aus dem Einstieg der Anleitungen (Ordner bilder), je Sprache, in
# der Reihenfolge der Startauswahl. Die Meldung in Discord (.github/discord/melden.py) nimmt diese Zeilen aus ihrem Text
# wieder heraus und zeigt stattdessen ein Bild mit Schriftzug, Versionsnummer und den drei Ansichten (.github/discord/bild.py).
ANSICHTEN = (("typ79c", "Ansicht Typ-79-C: ein Flachschirm im Stil alter Bordrechner mit Fluganzeige, Schiffsdaten und Schnellbefehlen",
              "Typ-79-C view: a flat panel in the style of old shipboard computers with flight display, ship data and quick commands"),
             ("leitstand", "Ansicht Leitstand: ein technisches Blatt mit dem Anlagenschema des Schiffs, seiner Draufsicht und den Flugwerten",
              "Leitstand view: a technical sheet with the system schematic of the ship, its top view and the flight values"),
             ("klassik", "Ansicht Klassik: Fluginstrumente, Schilde, Tanks, Warnpanel und Auftrag in freien Fenstern",
              "Classic view: flight instruments, shields, tanks, warning panel and contract in free windows"))


def lies():
    v = {}
    for f, rx in STELLEN:
        t = re.findall(rx, (Q / f).read_bytes().decode("utf-8"))
        if len(t) != 1:
            sys.exit(f"{f}: Versionsnummer nicht eindeutig gefunden")
        v[f] = t[0][1]
    if (Q / "bridge/app.manifest").read_bytes() not in SYSO.read_bytes():
        sys.exit(f"{SYSO.name} passt nicht zu app.manifest")
    if len(set(v.values())) != 1:
        sys.exit("Versionsnummern widersprechen sich: " + ", ".join(f"{f} {x}" for f, x in v.items()))
    return v["bridge/main.go"]


def setze(neu):
    if not re.fullmatch(r"(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}", neu):
        sys.exit("Die Version muss aus drei Zahlen bestehen, etwa 5.4.0")
    alt = (Q / "bridge/app.manifest").read_bytes()
    manifest = re.sub(MANIFEST[1], rf"\g<1>{neu}\g<3>", alt.decode("utf-8")).encode("utf-8")
    # Gleich lang: Das Manifest lässt sich in der Ressource an Ort und Stelle ersetzen. Sonst stimmen deren Längenangaben nicht mehr.
    rsrc = None
    if len(manifest) != len(alt):
        rsrc = os.environ.get("RSRC") or shutil.which("rsrc")
        if not rsrc:
            sys.exit(f"{neu} ist länger oder kürzer als bisher. Dann muss {SYSO.name} neu erzeugt werden. Dazu fehlt das Werkzeug rsrc:\n"
                     "  go install github.com/akavel/rsrc@v0.10.2\n"
                     "Danach noch einmal aufrufen (rsrc im Suchpfad oder RSRC=<Pfad zu rsrc>).")
    else:
        SYSO.write_bytes(SYSO.read_bytes().replace(alt, manifest))
    for f, rx in STELLEN:
        p = Q / f
        p.write_bytes(re.sub(rx, rf"\g<1>{neu}\g<3>", p.read_bytes().decode("utf-8")).encode("utf-8"))
    if rsrc:
        subprocess.run([rsrc, "-manifest", "app.manifest", "-ico", "assets/icon.ico", "-arch", "amd64", "-o", SYSO.name], cwd=Q / "bridge", check=True)
    subprocess.run([sys.executable, str(Q / "ui/build.py")], check=True)


def bildzeilen(v, sprache):
    """Drei Bilder nebeneinander. Die Adressen zeigen auf die Marke der Version: Der Text einer Version löst keine Pfade im
    Repository auf, und so zeigt jede Versionsseite die Ansichten, wie sie zu ihr gehören."""
    repo = os.environ.get("GITHUB_REPOSITORY") or "thedeadflint-cpu/sc-cockpit"
    zeilen = []
    for name, de, en in ANSICHTEN:
        datei = f"bilder/{name}-{sprache}.webp"
        if not (Q.parent / datei).is_file():
            sys.exit(f"{datei} fehlt: Der Text der Version zeigt die Bilder der drei Ansichten (pruefwerkzeug/anleitungsbilder.cjs)")
        zeilen.append(f'  <img src="https://raw.githubusercontent.com/{repo}/v{v}/{datei}" width="32%" alt="{html.escape(de if sprache == "de" else en)}">')
    return "<p>\n" + "\n".join(zeilen) + "\n</p>"


def notizen(v):
    text = (Q.parent / "CHANGELOG.md").read_text(encoding="utf-8")
    kurz = v[:-2] if v.endswith(".0") else v
    m = re.search(rf"^## (?:{re.escape(v)}|{re.escape(kurz)})(?![.\d]).*?\n(.*?)(?=^## |\Z)", text, re.S | re.M)
    if not m or not m[1].strip():
        sys.exit(f"CHANGELOG.md hat keinen Abschnitt „## {kurz}“")
    # Jede Version steht auf Deutsch und Englisch da (Basti, 29.12.2026). Die zwei Überschriften trennen auch die beiden
    # Karten der Meldung in Discord (.github/discord/melden.py, sprachen).
    teile = re.fullmatch(r"### Deutsch[ \t]*\n(.*?)\n### English[ \t]*\n(.*)", m[1].strip(), re.S)
    if not teile or not teile[1].strip() or not teile[2].strip():
        sys.exit(f"CHANGELOG.md: Der Abschnitt „## {kurz}“ braucht beide Sprachen, erst „### Deutsch“ mit dem deutschen Text, dann „### English“ mit dem englischen")
    if re.search(r"^#{1,3} ", teile[1] + "\n" + teile[2], re.M):
        sys.exit(f"CHANGELOG.md: Im Abschnitt „## {kurz}“ stehen Zwischenüberschriften mit vier Rauten („#### Neu“, „#### New“), „###“ ist den Sprachen vorbehalten")
    return (f"### Deutsch\n\n{bildzeilen(v, 'de')}\n\n{teile[1].strip()}\n\n### English\n\n{bildzeilen(v, 'en')}\n\n{teile[2].strip()}"
            + "\n\n---\n\n" + HINWEIS)


if len(sys.argv) > 1 and sys.argv[1] != "--notizen":
    setze(sys.argv[1])
v = lies()
print(notizen(v) if "--notizen" in sys.argv else v)
