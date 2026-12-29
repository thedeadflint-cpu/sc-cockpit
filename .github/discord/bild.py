#!/usr/bin/env python3
"""Vorschaubild mit Schriftzug: „SC COCKPIT“, darunter die drei Ansichten in der Reihenfolge der Startauswahl.

  python3 .github/discord/bild.py ziel.png 5.14.4   Bild für die Versionsmeldung in Discord, mit Versionsnummer, 2560 × 1280.
                                                    Ruft melden.py bei jeder Meldung selbst auf, die Datei wird nicht eingecheckt.
  python3 .github/discord/bild.py --link            schreibt bilder/link-vorschau.png, ohne Versionsnummer, 1280 × 640: das Bild
                                                    der Link-Vorschau des Repositorys. Discord, Reddit und andere zeigen es, wenn
                                                    jemand die Adresse des Repositorys teilt. GitHub nimmt es nur von Hand an:
                                                    Settings, General, „Social preview“, Edit, „Upload an image“ (unter 1 MB).

Das Bild setzt ein Chrome oder Chromium ohne Fenster: Die Rechner von GitHub Actions haben eines, sonst nennt die
Umgebungsvariable CHROME das Programm. Schriften und Bilder kommen aus dem Repository (quelltext/bridge/assets/ui/f und
bilder/*-en.webp, erzeugt von pruefwerkzeug/anleitungsbilder.cjs), nichts wird aus dem Netz geladen. Englisch, weil ein
Bild nur eine Sprache haben kann. Nach neuen Bildern der Ansichten --link neu laufen lassen und das Bild neu hochladen.
"""
import base64
import html
import pathlib
import re
import shutil
import struct
import subprocess
import sys
import tempfile

WURZEL = pathlib.Path(__file__).resolve().parents[2]
ANSICHTEN = (("typ79c", "Typ-79-C"), ("leitstand", "Leitstand"), ("klassik", "Classic"))
BREITE, HOEHE = 1280, 640
PROGRAMME = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome")


def daten(datei, art):
    return f"data:{art};base64," + base64.b64encode((WURZEL / datei).read_bytes()).decode()


def seite(version=""):
    """Die Seite, die Chrome abbildet. Die Versionsnummer steht hinter dem Schriftzug, ohne sie bleibt der Schriftzug allein."""
    version = html.escape(re.sub(r"[^0-9A-Za-z.+-]", "", version or "")[:24])
    bilder = "".join(f'<figure><img src="{daten(f"bilder/{n}-en.webp", "image/webp")}"><figcaption>{t}</figcaption></figure>' for n, t in ANSICHTEN)
    return f"""<!doctype html><meta charset="utf-8"><style>
@font-face {{ font-family: T; src: url({daten("quelltext/bridge/assets/ui/f/orbitron.woff2", "font/woff2")}); font-weight: 400 900; }}
@font-face {{ font-family: S; src: url({daten("quelltext/bridge/assets/ui/f/saira-a.woff2", "font/woff2")}); font-weight: 100 900; }}
* {{ box-sizing: border-box; margin: 0; }}
html, body {{ width: {BREITE}px; height: {HOEHE}px; overflow: hidden; }}
body {{ color: #e6f4f7; font-family: S, sans-serif;
  background: linear-gradient(#ffffff08 1px, transparent 1px) 0 0 / 40px 40px, linear-gradient(90deg, #ffffff08 1px, transparent 1px) 0 0 / 40px 40px,
    radial-gradient(1200px 520px at 30% 0%, #12384a, #071018 70%) #071018; }}
header {{ position: absolute; left: 64px; top: 58px; }}
h1 {{ font: 800 78px/1 T, sans-serif; letter-spacing: 6px; white-space: nowrap; }}
h1 b {{ color: #2fb7c6; font-weight: 800; }}
h1 i {{ font: 500 54px/1 T, sans-serif; letter-spacing: 3px; color: #2fb7c6; margin-left: 22px; }}
h2 {{ font: 500 33px/1.2 S, sans-serif; margin-top: 20px; color: #bfe6ee; }}
p {{ font: 400 22px/1.2 S, sans-serif; margin-top: 12px; color: #86a6b0; letter-spacing: .5px; }}
main {{ position: absolute; left: 46px; right: 46px; bottom: 44px; display: flex; gap: 24px; }}
figure {{ flex: 1; }}
img {{ display: block; width: 100%; border: 1px solid #2fb7c688; border-radius: 6px; box-shadow: 0 14px 40px #000c; }}
figcaption {{ font: 600 19px/1 S, sans-serif; letter-spacing: 3px; text-transform: uppercase; color: #8fd3df; margin-top: 13px; text-align: center; }}
</style>
<header><h1><b>SC</b> COCKPIT{f"<i>{version}</i>" if version else ""}</h1><h2>Second-screen dashboard for Star Citizen</h2>
<p>Windows · Linux · free · full source included · unofficial fan project</p></header>
<main>{bilder}</main>"""


def chrome(umgebung=None):
    import os
    eigenes = (umgebung if umgebung is not None else os.environ).get("CHROME", "").strip()
    for p in ((eigenes,) if eigenes else PROGRAMME):
        gefunden = shutil.which(p)
        if gefunden:
            return gefunden
    return None


def masse(png):
    """Breite und Höhe eines PNG-Bildes aus seinem Kopf, None wenn es keines ist."""
    if len(png) < 24 or png[:8] != b"\x89PNG\r\n\x1a\n" or png[12:16] != b"IHDR":
        return None
    return struct.unpack(">II", png[16:24])


def erzeuge(ziel, version="", faktor=2, programm=None):
    """Schreibt das Bild nach ziel. Gibt eine Fehlermeldung zurück, wenn es nicht geht, sonst None."""
    programm = programm or chrome()
    if not programm:
        return "kein Chrome oder Chromium gefunden (CHROME nennt das Programm)"
    ziel = pathlib.Path(ziel).resolve()
    with tempfile.TemporaryDirectory() as tmp:
        quelle = pathlib.Path(tmp) / "bild.html"
        quelle.write_text(seite(version), encoding="utf-8")
        # --no-sandbox: Die Seite ist eine eigene Datei aus dem Repository und lädt nichts nach. Auf den Rechnern von GitHub
        # Actions startet Chrome mit Sandbox nicht überall.
        befehl = [programm, "--headless", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--disable-background-networking",
                  "--disable-component-update", f"--user-data-dir={tmp}/profil",
                  f"--window-size={BREITE},{HOEHE}", f"--force-device-scale-factor={faktor}", "--virtual-time-budget=10000",
                  f"--screenshot={ziel}", quelle.as_uri()]
        try:
            lauf = subprocess.run(befehl, capture_output=True, timeout=120)
        except (OSError, subprocess.TimeoutExpired) as e:
            return f"Chrome lief nicht ({type(e).__name__})"
    try:
        png = ziel.read_bytes()
    except OSError:
        return f"Chrome hat kein Bild geschrieben (Ende {lauf.returncode})"
    # Ein Bild ohne die drei Ansichten oder in falscher Größe soll nicht in den Kanal: Die Ansichten machen den Großteil der Datei aus.
    if masse(png) != (BREITE * faktor, HOEHE * faktor) or len(png) < 150000 * faktor:
        return f"das Bild von Chrome ist unvollständig ({masse(png)}, {len(png)} Bytes)"
    return None


if __name__ == "__main__":
    if len(sys.argv) == 2 and sys.argv[1] == "--html":
        print(seite())
        sys.exit(0)
    link = sys.argv[1:] == ["--link"]
    if not link and len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    ziel = WURZEL / "bilder/link-vorschau.png" if link else pathlib.Path(sys.argv[1])
    fehler = erzeuge(ziel, "" if link else "".join(sys.argv[2:3]), 1 if link else 2)
    if fehler:
        sys.exit("Kein Vorschaubild: " + fehler)
    b, h = masse(ziel.read_bytes())
    print(f"{ziel}: {b} × {h}, {ziel.stat().st_size // 1024} KB")
    if link and ziel.stat().st_size >= 1000 * 1024:
        sys.exit("Das Bild ist zu groß: GitHub nimmt als Link-Vorschau nur Bilder unter 1 MB.")
