"""Englische Fassung ansehen: einige Lagen beider Ansichten als Bild."""
import asyncio, json, os, time, urllib.request
from playwright.async_api import async_playwright
def post(path, body):
    r = urllib.request.Request("http://127.0.0.1:8942" + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}); return urllib.request.urlopen(r).read()
def ctl(d):
    while os.path.exists('/tmp/mock_ctl.json'): time.sleep(0.05)
    open('/tmp/mock_ctl.json','w').write(json.dumps(d))
BASE = {"foot":False,"space":False,"op":"FLIGHT","qt":"IDLE","misl":0,"landed":False,"gear":False,"cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black","doors":"CLOSED","lock":"LOCKED","arm":True,"hull":0.72,"loc":None,"ctr":0}
async def main():
    post("/api/sprache", {"s": "en"}); errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width":1080,"height":1920}, locale="en-GB")
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        ctl(dict(BASE, op="COMBAT", misl=2, ctr=1)); await pg.goto("http://127.0.0.1:8942/?mfd"); await pg.wait_for_timeout(3000); await pg.screenshot(path="e_kampf.png")
        ctl(dict(BASE, landed=True, gear=True)); await pg.wait_for_timeout(4500); await pg.screenshot(path="e_boden.png")
        ctl(dict(BASE, foot=True)); await pg.wait_for_timeout(2500); await pg.screenshot(path="e_fuss.png")
        ctl(dict(BASE, op="MINING", cls="MISC_Prospector", name="MISC Prospector")); await pg.wait_for_timeout(2500); await pg.screenshot(path="e_bergbau.png")
        ctl(BASE); await pg.wait_for_timeout(1500)
        await pg.click("#bmenu"); await pg.wait_for_timeout(600); await pg.screenshot(path="e_menu.png")
        await pg.evaluate("document.getElementById('menu').scrollTop = 900"); await pg.wait_for_timeout(200); await pg.screenshot(path="e_menu2.png")
        await pg.evaluate("document.getElementById('menu').close(); editStart()"); await pg.wait_for_timeout(400); await pg.screenshot(path="e_edit.png", clip={"x":0,"y":0,"width":1080,"height":140})
        await pg.evaluate("editStop(); MFDS[0].openPicker()"); await pg.wait_for_timeout(300); await pg.screenshot(path="e_picker.png", clip={"x":0,"y":90,"width":545,"height":590})
        await pg.close()
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        ctl(dict(BASE, op="COMBAT", misl=2, ctr=1)); await pg.goto("http://127.0.0.1:8942/klassik"); await pg.wait_for_timeout(3500); await pg.screenshot(path="ek_kampf.png")
        ctl(dict(BASE, foot=True)); await pg.wait_for_timeout(2800); await pg.screenshot(path="ek_fuss.png")
        ctl(dict(BASE, landed=True, gear=True)); await pg.wait_for_timeout(4800); await pg.screenshot(path="ek_land.png")
        ctl(dict(BASE, op="MINING", cls="MISC_Prospector", name="MISC Prospector")); await pg.wait_for_timeout(2800); await pg.screenshot(path="ek_bergbau.png")
        ctl(BASE); await pg.wait_for_timeout(1200); await pg.click("#optBtn"); await pg.wait_for_timeout(700); await pg.screenshot(path="ek_opt.png")
        await pg.evaluate("document.getElementById('optBody').parentElement.scrollTop = 1500; document.getElementById('optBody').scrollTop = 1500; document.getElementById('opt').scrollTop = 1500"); await pg.wait_for_timeout(200); await pg.screenshot(path="ek_opt2.png")
        await b.close()
    post("/api/sprache", {"s": "de"}); ctl(BASE); print("Fehler:", errs or "keine")
asyncio.run(main())
