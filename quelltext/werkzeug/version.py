"""Versionsnummer an allen Stellen prüfen oder setzen.
  python3 quelltext/werkzeug/version.py            zeigt die Version, Fehler bei Widersprüchen
  python3 quelltext/werkzeug/version.py 5.4.0      setzt sie überall und baut die Oberflächen neu
  python3 quelltext/werkzeug/version.py --notizen  gibt den Abschnitt aus CHANGELOG.md zu dieser Version aus und prüft,
                                                   ob er beide Sprachen hat („### Deutsch“, dann „### English“). Unter
                                                   jede der beiden Überschriften setzt es die Bilder der drei Ansichten
  python3 quelltext/werkzeug/version.py --notizen --seit 5.18.0
                                                   dazu vollständig die Abschnitte aller Versionen, die neuer sind als die
                                                   genannte: was seit der letzten Veröffentlichung dazugekommen und nie
                                                   einzeln erschienen ist. So ruft es der Ablauf „Version veröffentlichen“

Der Text einer Version führt mitgelieferte Versionen vollständig auf (Basti, 29.12.2026). Welche das sind:
  - von selbst jede Version zwischen der mit --seit genannten und der laufenden,
  - dazu jede, die ein Abschnitt ausdrücklich nennt, mit einer Zeile zwischen seiner Überschrift und „### Deutsch“:
        Im Versionstext auch / Also in the release text: 5.17.0, 5.16.0, 5.15.2
    Die Zeile eines mitgelieferten Abschnitts gilt mit.
Je Sprache steht zuerst die laufende Version, darunter jede mitgelieferte unter „#### Auch in dieser Version: 5.17.0
(29.12.2026)“ und “#### Also in this version: …”, die neueste zuerst. An diesen Überschriften trennt die Meldung in
Discord (.github/discord/melden.py, versionen) die Versionen wieder: Jede mitgelieferte bekommt dort ihre eigene Meldung.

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


# Die Zeile, mit der ein Abschnitt der Änderungsliste weitere Versionen in den Text seiner Veröffentlichung holt
AUCH_ZEILE = "Im Versionstext auch / Also in the release text: "
# Überschrift über einer mitgelieferten Version im Text der Veröffentlichung, je Sprache. .github/discord/melden.py trennt
# die Versionen an genau diesen Zeilen wieder (RX_AUCH dort, gleicher Wortlaut): Ein Abschnitt darf sie darum nicht selbst enthalten.
AUCH_KOPF = {"de": "#### Auch in dieser Version: {v} ({datum})", "en": "#### Also in this version: {v} ({datum})"}
RX_AUCH_KOPF = r"^#### (?:Auch in dieser Version|Also in this version): \d+\.\d+\.\d+ \("


def nummer(v, was="Die Version"):
    """Drei Zahlen aus „5.19.0“, „v5.19.0“ oder „5.19“ (so nennen ältere Überschriften der Änderungsliste eine x.y.0)."""
    m = re.fullmatch(r"v?(\d+)\.(\d+)(?:\.(\d+))?", v.strip())
    if not m:
        sys.exit(f"{was} muss aus drei Zahlen bestehen, etwa 5.4.0, nicht „{v}“")
    return int(m[1]), int(m[2]), int(m[3] or 0)


def abschnitte(text):
    """Die Abschnitte der Änderungsliste: {(5, 19, 0): (Datum aus der Überschrift, Inhalt)}"""
    aus = {}
    for m in re.finditer(r"^## (\d+\.\d+(?:\.\d+)?)(?![.\d])([^\n]*)\n(.*?)(?=^## |\Z)", text, re.S | re.M):
        tag = re.search(r"\((\d\d\.\d\d\.\d{4})\)", m[2])
        aus.setdefault(nummer(m[1]), (tag[1] if tag else "", m[3].strip()))
    return aus


def punkte(n):
    return ".".join(map(str, n))


def teile(alle, n):
    """Ein Abschnitt, zerlegt und geprüft: (Datum, deutscher Text, englischer Text, ausdrücklich mitgenannte Versionen)"""
    name = punkte(n)
    if n not in alle or not alle[n][1]:
        sys.exit(f"CHANGELOG.md hat keinen Abschnitt „## {name}“")
    datum, inhalt = alle[n]
    # Jede Version steht auf Deutsch und Englisch da (Basti, 29.12.2026). Die zwei Überschriften trennen auch die beiden
    # Karten der Meldung in Discord (.github/discord/melden.py, sprachen).
    m = re.fullmatch(r"(?:(?P<auch>[^\n#][^\n]*)\n\s*)?### Deutsch[ \t]*\n(?P<de>.*?)\n### English[ \t]*\n(?P<en>.*)", inhalt, re.S)
    if not m or not m["de"].strip() or not m["en"].strip():
        sys.exit(f"CHANGELOG.md: Der Abschnitt „## {name}“ braucht beide Sprachen, erst „### Deutsch“ mit dem deutschen Text, dann „### English“ mit dem englischen. "
                 f"Davor darf nur die Zeile „{AUCH_ZEILE}…“ stehen")
    de, en = m["de"].strip(), m["en"].strip()
    if re.search(r"^#{1,3} ", de + "\n" + en, re.M):
        sys.exit(f"CHANGELOG.md: Im Abschnitt „## {name}“ stehen Zwischenüberschriften mit vier Rauten („#### Neu“, „#### New“), „###“ ist den Sprachen vorbehalten")
    if re.search(RX_AUCH_KOPF, de + "\n" + en, re.M):
        sys.exit(f"CHANGELOG.md: Im Abschnitt „## {name}“ steht eine Überschrift „#### Auch in dieser Version: x.y.z (…“ oder „#### Also in this version: x.y.z (…“. "
                 "Diese Zeilen setzt version.py selbst über mitgelieferte Versionen")
    auch = []
    if m["auch"] is not None:
        zeile = m["auch"].strip()
        liste = zeile[len(AUCH_ZEILE):].split(",") if zeile.startswith(AUCH_ZEILE) else []
        if not liste or not all(re.fullmatch(r"\d+\.\d+\.\d+", x.strip()) for x in liste):
            sys.exit(f"CHANGELOG.md: Im Abschnitt „## {name}“ steht vor „### Deutsch“ etwas anderes als „{AUCH_ZEILE}5.17.0, 5.16.0“ (Versionen mit drei Zahlen, durch Komma getrennt)")
        auch = [nummer(x) for x in liste]
    return datum, de, en, auch


def tiefer(md):
    """Zwischenüberschriften eine Stufe tiefer („#### Neu“ wird „##### Neu“): Im Text der Veröffentlichung steht eine
    mitgelieferte Version unter einer Überschrift mit vier Rauten. Zeilen in Code-Blöcken bleiben."""
    aus, code = [], False
    for z in md.split("\n"):
        if z.lstrip().startswith("```"):
            code = not code
        aus.append(re.sub(r"^(#{4,5})(?=\s)", r"#\1", z) if not code else z)
    return "\n".join(aus)


def notizen(v, seit=None, text=None):
    """Der Text der Veröffentlichung. seit: die bisher neueste veröffentlichte Version (oder nichts). text: die
    Änderungsliste, sonst CHANGELOG.md daneben (für die Proben test_version.py und .github/discord/test_melden.py)."""
    alle = abschnitte((Q.parent / "CHANGELOG.md").read_text(encoding="utf-8") if text is None else text)
    n = nummer(v)
    _, de, en, auch = teile(alle, n)
    # Mitgelieferte Versionen: alles zwischen der letzten Veröffentlichung und dieser Version, dazu was ein Abschnitt
    # ausdrücklich nennt, auch der einer mitgelieferten Version.
    mit, offen = {}, [(x, n) for x in auch]
    if seit:
        ab = nummer(seit, "Die Angabe nach --seit")
        if ab >= n:
            sys.exit(f"Version {punkte(n)} ist nicht neuer als die bisher neueste veröffentlichte ({punkte(ab)})")
        offen += [(x, n) for x in alle if ab < x < n]
    while offen:
        x, von = offen.pop()
        if x >= n:
            sys.exit(f"CHANGELOG.md: Der Abschnitt „## {punkte(von)}“ nennt mit {punkte(x)} eine Version, die nicht älter ist als {punkte(n)}")
        if x in mit:
            continue
        if x not in alle:
            sys.exit(f"CHANGELOG.md: Der Abschnitt „## {punkte(von)}“ nennt die Version {punkte(x)}, die keinen eigenen Abschnitt hat")
        mit[x] = teile(alle, x)
        offen += [(y, x) for y in mit[x][3]]
    de, en = [de], [en]
    for x in sorted(mit, reverse=True):  # die neueste zuerst, wie in der Änderungsliste
        datum, d, e, _ = mit[x]
        if not datum:
            sys.exit(f"CHANGELOG.md: Die Überschrift von „## {punkte(x)}“ nennt kein Datum in der Form (TT.MM.JJJJ)")
        de += [AUCH_KOPF["de"].format(v=punkte(x), datum=datum), tiefer(d)]
        en += [AUCH_KOPF["en"].format(v=punkte(x), datum=datum), tiefer(e)]
    return (f"### Deutsch\n\n{bildzeilen(v, 'de')}\n\n" + "\n\n".join(de) + f"\n\n### English\n\n{bildzeilen(v, 'en')}\n\n" + "\n\n".join(en)
            + "\n\n---\n\n" + HINWEIS)


def main(arg):
    arg, seit = list(arg), None
    if "--seit" in arg:
        i = arg.index("--seit")
        if i + 1 >= len(arg) or "--notizen" not in arg:
            sys.exit("--seit gehört zu --notizen und braucht eine Version: --notizen --seit 5.18.0")
        seit = arg[i + 1].strip()  # leer: Es gibt noch keine veröffentlichte Version
        del arg[i:i + 2]
    if arg and arg[0] != "--notizen":
        setze(arg[0])
    v = lies()
    print(notizen(v, seit) if "--notizen" in arg else v)


if __name__ == "__main__":
    main(sys.argv[1:])
