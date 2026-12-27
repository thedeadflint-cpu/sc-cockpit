#!/usr/bin/env python3
"""Vorschaubilder der Version 2 (Typ-79-A, B und C) für die Auswahl beim Start.

Schreibt quelltext/bridge/assets/ui/v/typ79a.webp, typ79b.webp und typ79c.webp (1280 × 720). Die Bilder zeigen das
Blatt „Flug“ mit den Beispielwerten der Demo, so wie die Ansicht im Browser aussieht. Typ 79 gibt es nur im
Querformat, deshalb entsteht anders als bei Klassik, MFD und Leitstand kein Bild im Hochformat.

Das Programm muss mit -demo laufen, zum Beispiel:  sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
Aufruf:  python3 vorschau.py [http://127.0.0.1:8942]
Braucht Node mit Playwright (wie bild.cjs) und Pillow. Danach quelltext/ui/build.py laufen lassen.
"""
import os
import pathlib
import subprocess
import sys
import tempfile

from PIL import Image

hier = pathlib.Path(__file__).resolve().parent
ziel = hier.parents[1] / "quelltext" / "bridge" / "assets" / "ui" / "v"
basis = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8942").rstrip("/")
umgebung = dict(os.environ)
if not umgebung.get("NODE_PATH"):
    umgebung["NODE_PATH"] = subprocess.run(["npm", "root", "-g"], capture_output=True, text=True, check=True).stdout.strip()

with tempfile.TemporaryDirectory() as tmp:
    for nummer, typ in enumerate("abc", 1):
        png = os.path.join(tmp, f"typ79{typ}.png")
        # eigenes Profil je Gerät: Seiten im selben Profil laden sich sonst gegenseitig neu
        subprocess.run(["node", str(hier / "bild.cjs"), png, f"--adresse={basis}/typ79{typ}", f"--profil={nummer}",
                        "--schnell", "--t=4", "--guete=hoch"], check=True, env=umgebung)
        bild = Image.open(png).convert("RGB").resize((1280, 720), Image.LANCZOS)
        bild.save(ziel / f"typ79{typ}.webp", "WEBP", quality=82, method=6)
        print(ziel / f"typ79{typ}.webp", os.path.getsize(ziel / f"typ79{typ}.webp") // 1024, "KB")
