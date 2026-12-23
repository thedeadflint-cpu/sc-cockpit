"""Vorschaubilder für die Auswahl der Ansicht beim Start (quelltext/bridge/assets/ui/v/*.webp).

Aufruf, während SC Cockpit läuft (etwa nach up52.sh):   python3 vorschau.py [zielordner] [adresse]
Je Ansicht entstehen zwei Bilder aus den Beispieldaten der Demo, jeweils der ganze Bildschirm: eines im Querformat
(1600 x 900, verkleinert auf 1280 x 720) und eines für hochkant stehende Bildschirme (1080 x 1920, verkleinert auf 720 x 1280).
Die Bilder gehören ins Repository. Nach einer sichtbaren Änderung an einer Ansicht neu erzeugen, danach build.py.
"""
import asyncio, io, pathlib, sys
from PIL import Image
from playwright.async_api import async_playwright

ZIEL = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/sc5/bridge/assets/ui/v")
BASIS = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:8942"
# Die Demo der klassischen Ansicht und des Leitstands läuft als Film. Ihr Hinweis „Demomodus“ steht zwölf Sekunden lang:
# Das Bild entsteht danach, bei Sekunde 20 des Films (ruhiger Flug über Daymar).
SEITEN = {"klassik": "/klassik?demo=6", "mfd": "/mfd", "leitstand": "/leitstand?demo=6"}
WARTE = {"klassik": 12500, "mfd": 3500, "leitstand": 12500}
# Der Name des Demo-Piloten soll in den Bildern neutral sein.
NEUTRAL = """(()=>{ const w=document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n=w.nextNode())) { if (/basti/i.test(n.nodeValue)) n.nodeValue=n.nodeValue.replace(/basti(_test)?/ig, m=> m===m.toUpperCase()? 'DEMO_PILOT':'Demo_Pilot'); } })()"""


async def bild(br, name, pfad, w, h):
    c = await br.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
    g = await c.new_page()
    fehler = []
    g.on("pageerror", lambda e: fehler.append(str(e)[:300]))
    await g.goto(BASIS + pfad)
    await g.wait_for_timeout(1500)
    if name == "mfd":
        await g.evaluate("startDemo()")
    await g.wait_for_timeout(WARTE[name])
    await g.evaluate(NEUTRAL)
    roh = await g.screenshot()
    await c.close()
    if fehler:
        raise SystemExit(f"{name}: Fehler in der Seite: {fehler[0]}")
    return Image.open(io.BytesIO(roh)).convert("RGB")


async def main():
    ZIEL.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        for name, pfad in SEITEN.items():
            quer = (await bild(br, name, pfad, 1600, 900)).resize((1280, 720), Image.LANCZOS)
            hoch = (await bild(br, name, pfad, 1080, 1920)).resize((720, 1280), Image.LANCZOS)
            for datei, im in ((name + ".webp", quer), (name + "-hoch.webp", hoch)):
                im.save(ZIEL / datei, "WEBP", quality=80, method=6)
                print(f"{ZIEL / datei}: {im.size[0]} x {im.size[1]}, {(ZIEL / datei).stat().st_size // 1024} KB")
        await br.close()


asyncio.run(main())
