"""Versionsnummer an allen Stellen prüfen oder setzen.
  python3 quelltext/werkzeug/version.py            zeigt die Version, Fehler bei Widersprüchen
  python3 quelltext/werkzeug/version.py 5.4.0      setzt sie überall und baut die Oberflächen neu
  python3 quelltext/werkzeug/version.py --notizen  gibt den Abschnitt aus CHANGELOG.md zu dieser Version aus"""
import pathlib, re, subprocess, sys

Q = pathlib.Path(__file__).resolve().parent.parent
STELLEN = [("bridge/main.go", r'(const version = ")(\d+\.\d+\.\d+)(")'), ("ui/src/core.js", r"(const VER = ')(\d+\.\d+\.\d+)(')"),
           ("ui/klassik/klassik.html", r'(const VERSION = ")(\d+\.\d+\.\d+)(")'),
           ("bridge/app.manifest", r'(<assemblyIdentity version=")(\d+\.\d+\.\d+)(\.0" processorArchitecture="amd64" name="SCCockpit")')]
SYSO = Q / "bridge/rsrc_windows_amd64.syso"  # enthält das Manifest noch einmal, dazu das Symbol

# Verlangt die Telemetrie-Lizenz (Abschnitt 3) bei jeder Veröffentlichung. Gleicher Wortlaut in .github/discord/melden.py.
HINWEIS = "Inoffizielles, unabhängiges Fan-Projekt, von Roberts Space Industries und Cloud Imperium Games weder gebilligt noch unterstützt. / This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games."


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
    manifest = re.sub(STELLEN[3][1], rf"\g<1>{neu}\g<3>", alt.decode("utf-8")).encode("utf-8")
    if len(manifest) != len(alt):
        sys.exit(f"{neu} ist länger oder kürzer als bisher. Dann muss {SYSO.name} neu erzeugt werden, etwa mit github.com/akavel/rsrc:\n"
                 "  rsrc -manifest app.manifest -ico assets/icon.ico -arch amd64 -o rsrc_windows_amd64.syso")
    SYSO.write_bytes(SYSO.read_bytes().replace(alt, manifest))
    for f, rx in STELLEN:
        p = Q / f
        p.write_bytes(re.sub(rx, rf"\g<1>{neu}\g<3>", p.read_bytes().decode("utf-8")).encode("utf-8"))
    subprocess.run([sys.executable, str(Q / "ui/build.py")], check=True)


def notizen(v):
    text = (Q.parent / "CHANGELOG.md").read_text(encoding="utf-8")
    kurz = v[:-2] if v.endswith(".0") else v
    m = re.search(rf"^## (?:{re.escape(v)}|{re.escape(kurz)})(?![.\d]).*?\n(.*?)(?=^## |\Z)", text, re.S | re.M)
    if not m or not m[1].strip():
        sys.exit(f"CHANGELOG.md hat keinen Abschnitt „## {kurz}“")
    return m[1].strip() + "\n\n---\n\n" + HINWEIS


if len(sys.argv) > 1 and sys.argv[1] != "--notizen":
    setze(sys.argv[1])
v = lies()
print(notizen(v) if "--notizen" in sys.argv else v)
