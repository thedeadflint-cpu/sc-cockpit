"""Ausschnitt einer Anzeige vergrößert aufnehmen. clip.py URL SELEKTOR bild.png [B H] [vorher-JS] [skala] [locale]"""
import asyncio, sys, json
from playwright.async_api import async_playwright
url, sel, out = sys.argv[1], sys.argv[2], sys.argv[3]
W = int(sys.argv[4]) if len(sys.argv) > 4 else 1080; H = int(sys.argv[5]) if len(sys.argv) > 5 else 1920
pre = sys.argv[6] if len(sys.argv) > 6 else ""; sc = float(sys.argv[7]) if len(sys.argv) > 7 else 2; loc = sys.argv[8] if len(sys.argv) > 8 else "de-DE"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width":W,"height":H}, locale=loc, device_scale_factor=sc); pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)[:400]))
        await pg.goto(url); await pg.wait_for_timeout(2400)
        if pre:
            try: print(json.dumps(await pg.evaluate(pre), ensure_ascii=False)[:1500])
            except Exception as e: print("AUSNAHME", str(e)[:400])
            await pg.wait_for_timeout(1500)
        el = await pg.query_selector(sel)
        if el: await el.screenshot(path=out)
        else: print("Selektor nicht gefunden"); await pg.screenshot(path=out)
        print("Fehler:", errs if errs else "keine"); await b.close()
asyncio.run(main())
