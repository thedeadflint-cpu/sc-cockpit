"""Kurzprüfung: Seite laden, Ausdruck auswerten, optional Bildschirmfoto. q.py URL JS [B H] [bild.png] [locale]"""
import asyncio, sys, json
from playwright.async_api import async_playwright
url, js = sys.argv[1], sys.argv[2]
W = int(sys.argv[3]) if len(sys.argv) > 3 else 1080; H = int(sys.argv[4]) if len(sys.argv) > 4 else 1920
shot = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] != '-' else None; loc = sys.argv[6] if len(sys.argv) > 6 else "de-DE"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width":W,"height":H}, locale=loc); pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)[:400])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300]))
        await pg.goto(url); await pg.wait_for_timeout(2600)
        try: r = await pg.evaluate(js)
        except Exception as e: r = "AUSNAHME " + str(e)[:500]
        if shot: await pg.wait_for_timeout(300); await pg.screenshot(path=shot)
        print(json.dumps(r, ensure_ascii=False)[:2500]); print("Fehler:", errs if errs else "keine")
        await b.close()
asyncio.run(main())
