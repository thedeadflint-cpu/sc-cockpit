import asyncio, json, os, time, urllib.request
from playwright.async_api import async_playwright
def post(path, body):
    r = urllib.request.Request("http://127.0.0.1:8942" + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}); return urllib.request.urlopen(r).read()
def ctl(d):
    while os.path.exists('/tmp/mock_ctl.json'): time.sleep(0.05)
    open('/tmp/mock_ctl.json','w').write(json.dumps(d))
BASE = {"foot":False,"space":False,"op":"FLIGHT","qt":"IDLE","misl":0,"landed":False,"gear":False,"cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black","doors":"CLOSED","lock":"LOCKED","arm":True,"hull":0.72,"loc":None,"ctr":0}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        errs = []
        async def page(url, loc="de-DE"):
            ctx = await b.new_context(viewport={"width":1080,"height":1920}, locale=loc); pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)[:200])); await pg.goto(url); await pg.wait_for_timeout(2500); return ctx, pg
        post("/api/sprache", {"s": "de"})
        # A: Quantensprung mit Reisestrahl und neuem Schiff
        ctl(dict(BASE, space=True, qt="TRAVELING", op="QUANTUM_NAVIGATION", loc=["Stanton", "Daymar"], arm=False)); time.sleep(1.2)
        c, pg = await page("http://127.0.0.1:8942/?mfd")
        await pg.evaluate("(()=>{const o={}; ['nav','schild','pfd','sys','ort','srv'].forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);})()")
        await pg.wait_for_timeout(26000); await pg.screenshot(path="a.png"); await c.close()
        # B: freie Anordnung im Bearbeiten
        ctl(BASE); time.sleep(1.2)
        c, pg = await page("http://127.0.0.1:8942/?mfd")
        await pg.evaluate("(()=>{ CFG.assign={}; CFG.lay.h='frei'; CFG.frei.h=[{x:0,y:0,w:40},{x:40,y:0,w:20},{x:40,y:21.6,w:20},{x:0,y:43.2,w:20},{x:20,y:43.2,w:20},{x:40,y:43.2,w:20},{x:0,y:64.8,w:30},{x:30,y:64.8,w:30}]; applyLayout(); editStart(); })()")
        await pg.wait_for_timeout(1500); await pg.screenshot(path="b.png")
        await pg.evaluate("editStop(); CFG.lay={}; CFG.frei={}; saveCfg()"); await pg.wait_for_timeout(700); await c.close()
        # C: Englisch, gelandet, Karte
        post("/api/sprache", {"s": "en"}); ctl(dict(BASE, landed=True, gear=True)); time.sleep(1.0)
        c, pg = await page("http://127.0.0.1:8942/?mfd", "en-GB"); await pg.wait_for_timeout(3500); await pg.screenshot(path="c.png"); await c.close()
        # D: Klassik, Englisch, Optionen mit Profil und Sprache
        ctl(BASE); time.sleep(1.0)
        c, pg = await page("http://127.0.0.1:8942/klassik", "en-GB"); await pg.wait_for_timeout(2500); await pg.click("#optBtn"); await pg.wait_for_timeout(900); await pg.screenshot(path="d.png")
        await pg.click("#optClose"); await pg.wait_for_timeout(300); await pg.click('#optBtn'); await pg.wait_for_timeout(300); await pg.click('#optBody [data-o="look"]'); await pg.wait_for_timeout(2500); await c.close()
        post("/api/sprache", {"s": "de"}); ctl(BASE); print("Fehler:", errs or "keine"); await b.close()
asyncio.run(main())
