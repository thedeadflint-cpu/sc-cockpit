#!/usr/bin/env python3
"""Vorschaubilder von Typ-79-C (Version 2) für die Auswahl beim Start.

Schreibt quelltext/bridge/assets/ui/v/typ79c.webp (1280 × 720) und typ79c-hoch.webp (720 × 1280). Die Bilder zeigen
das Blatt „Flug“ mit den Beispielwerten der Demo, so wie die Ansicht im Browser aussieht: aufgenommen auf einem
Bildschirm mit 1920 × 1080 Punkten, quer und gedreht, und dann verkleinert.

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
    for name, b, h in (("typ79c", 1920, 1080), ("typ79c-hoch", 1080, 1920)):
        png = os.path.join(tmp, name + ".png")
        # nacheinander und im selben Profil: Zwei Seiten eines Profils zugleich laden sich gegenseitig neu
        subprocess.run(["node", str(hier / "bild.cjs"), png, f"--adresse={basis}/typ79c", "--profil=1", f"--b={b}", f"--h={h}",
                        "--schnell", "--t=4", "--guete=hoch", "--vor=zeige('flug', 'lage')", "--nach=1.5"], check=True, env=umgebung)
        bild = Image.open(png).convert("RGB").resize((b * 2 // 3, h * 2 // 3), Image.LANCZOS)
        bild.save(ziel / f"{name}.webp", "WEBP", quality=82, method=6)
        print(ziel / f"{name}.webp", os.path.getsize(ziel / f"{name}.webp") // 1024, "KB")
