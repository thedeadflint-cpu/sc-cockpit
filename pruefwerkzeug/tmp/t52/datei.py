import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server", "--allow-file-access-from-files"])
        for f, js in (("index.html", "({demo:ST.demo, n:MFDS.length, ohne:SCC.ohne, lang:LANG, ver:document.getElementById('ver').textContent})"), ("klassik.html", "({demo, view, ohne:SCC.ohne, lang:LANG, pill:document.getElementById('pillTxt').textContent})")):
            for loc in ("de-DE", "en-US"):
                ctx = await b.new_context(viewport={"width":1080,"height":1920}, locale=loc); pg = await ctx.new_page(); errs=[]
                pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
                await pg.goto("file:///home/claude/sc5/bridge/assets/ui/" + f); await pg.wait_for_timeout(3000)
                print(f, loc, json.dumps(await pg.evaluate(js), ensure_ascii=False), "Fehler:", errs or "keine")
                if f == "index.html" and loc == "de-DE":
                    # Einstellung ändern und neu laden: ohne Programm bleibt sie im Browser
                    await pg.evaluate("CFG.fs='cyan'; saveCfg()"); await pg.wait_for_timeout(700); await pg.reload(); await pg.wait_for_timeout(1500)
                    print("   nach Neuladen:", await pg.evaluate("CFG.fs"))
                await ctx.close()
        await b.close()
asyncio.run(main())
