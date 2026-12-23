"""Sprache umschalten (beide Ansichten, zwei Geräte), automatische Erkennung, Übernahme der Einstellungen aus 5.1."""
import asyncio, json, re, subprocess, time, os, urllib.request
from playwright.async_api import async_playwright
OK = []; BAD = []
def chk(name, cond, info=""):
    (OK if cond else BAD).append(name); print(("ok   " if cond else "FEHL ") + name + (("  " + str(info)[:700]) if info != "" and not cond else ""), flush=True)
def post(path, body):
    r = urllib.request.Request("http://127.0.0.1:8942" + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}); return urllib.request.urlopen(r).read()
async def page(b, url="http://127.0.0.1:8942/", loc="de-DE", init=None):
    ctx = await b.new_context(viewport={"width":1080,"height":1920}, locale=loc); pg = await ctx.new_page(); pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and pg.errs.append(m.text[:300]))
    if init: await ctx.add_init_script(init)
    await pg.goto(url); await pg.wait_for_timeout(2600); return ctx, pg
MT = "[...document.querySelectorAll('.mfd [data-r=ht]')].map(e=>e.textContent)"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        # ---------- automatische Erkennung
        post("/api/sprache", {"s": "auto"})
        c1, A = await page(b, loc="de-DE"); c2, B = await page(b, loc="en-US")
        chk("Automatisch: deutscher Browser bekommt Deutsch", await A.evaluate("[LANG, document.documentElement.lang]") == ["de", "de"])
        chk("Automatisch: englischer Browser bekommt Englisch", await B.evaluate("[LANG, document.documentElement.lang]") == ["en", "en"])
        ta, tb = await A.evaluate(MT), await B.evaluate(MT)
        chk("Seitentitel deutsch und englisch", ta[:4] == ["FLUG", "SYSTEME", "NAV", "SCHILD"] and tb[:4] == ["FLIGHT", "SYSTEMS", "NAV", "SHIELD"], (ta, tb))
        num = [await A.evaluate("[...document.querySelectorAll('.mfd text')].map(e=>e.textContent).find(s=>/HP$/.test(s))"), await B.evaluate("[...document.querySelectorAll('.mfd text')].map(e=>e.textContent).find(s=>/HP$/.test(s))")]
        chk("Zahlen: deutsch mit Punkt (6.912), englisch mit Komma (6,912)", bool(re.search(r"\d\.\d{3} HP$", num[0]) and re.search(r"\d,\d{3} HP$", num[1])) and num[0].split()[-2].replace(".", ",") == num[1].split()[-2], num)
        # ---------- Umschalten im Menü: gilt für das Programm, alle Geräte ziehen nach
        await A.click("#bmenu"); await A.wait_for_timeout(300)
        chk("Menü zeigt „Automatisch“", await A.evaluate("document.getElementById('olang').value") == "auto")
        await A.select_option("#olang", "en"); await A.wait_for_timeout(3500); await B.wait_for_timeout(500)
        st = [await A.evaluate("[LANG, document.title, document.querySelector('#modes [data-m=FLUG]').textContent, document.getElementById('bmenu').textContent]"), await B.evaluate("LANG")]
        chk("„English“ gewählt: dieses Gerät ist englisch, Fenstertitel bleibt „SC Cockpit“", st[0] == ["en", "SC Cockpit", "Flight", "Options"] and st[1] == "en", st)
        cfg = json.load(open("/tmp/sc5run/sc-cockpit.json"))
        chk("Die Sprache steht in den Einstellungen des Programms", cfg.get("sprache") == "en", cfg.get("sprache"))
        await A.click("#bmenu"); await A.wait_for_timeout(300); await A.select_option("#olang", "de"); await A.wait_for_timeout(3500)
        st = [await A.evaluate("LANG"), await B.evaluate("LANG")]
        chk("Zurück auf Deutsch: beide Geräte deutsch (auch der englische Browser)", st == ["de", "de"], st)
        # ---------- klassische Ansicht
        await A.goto("http://127.0.0.1:8942/klassik"); await A.wait_for_timeout(2800)
        await A.click("#optBtn"); await A.wait_for_timeout(500)
        await A.select_option('#optBody select[data-o="lang"]', "en"); await A.wait_for_timeout(3800)
        st = await A.evaluate("[LANG, document.documentElement.lang, document.querySelector('#modebar .mt[data-v=flight] span').textContent, document.getElementById('optBtn').textContent.trim()]")
        chk("Klassische Ansicht: „English“ gewählt, Seite ist englisch", st[0] == "en" and st[1] == "en" and st[2] == "Flight" and st[3].lower() == "options", st)
        n = await A.evaluate("document.getElementById('altTxt') ? document.getElementById('altTxt').textContent : ''")
        await A.click("#optBtn"); await A.wait_for_timeout(500)
        heads = await A.evaluate("[...document.querySelectorAll('#optBody h4')].map(x=>x.textContent)")
        chk("Optionen englisch, in der gemeinsamen Reihenfolge", heads == ["Profile", "Language", "View", "Windows", "Arrangement", "Automatic switching", "Appearance", "Notices", "Connection and demo", "Program", "Discord", "Updates", "Info"], heads)
        await A.select_option('#optBody select[data-o="lang"]', "de"); await A.wait_for_timeout(3800)
        chk("Zurück auf Deutsch", await A.evaluate("LANG") == "de")
        chk("keine Skriptfehler", not A.errs and not B.errs, (A.errs, B.errs))
        await c1.close(); await c2.close()
        # ---------- Übernahme aus 5.1: Einstellungen lagen im Browser
        pid = open("/tmp/sc5.pid").read().strip(); subprocess.run(["kill", pid]); time.sleep(0.8)
        os.remove("/tmp/sc5run/profile.json")
        subprocess.Popen("setsid nohup /tmp/sc5bin/sc-cockpit -ordner /tmp/sc5run -kein-fenster > /tmp/sc5run/out.txt 2>&1 < /dev/null & echo $! > /tmp/sc5.pid", shell=True); time.sleep(1.8)
        alt = """try { if (!localStorage.getItem('test51')) { localStorage.setItem('test51','1');
          localStorage.setItem('scc5', JSON.stringify({fs:'cyan', hz:20, ton:true, anim:false, lay:{}, assign:{'FLUG|H6':{'5':'srv'}, 'FUSS|H6':{'5':'srv'}}, mods:{}}));
          localStorage.setItem('scc_cfg', JSON.stringify({theme:'sand', anim:0, hz:5, sound:1, tabAct:0, thrCard:1, auto:{}, mods:{}}));
          localStorage.setItem('scc_vis', JSON.stringify({flight:{perf:0}})); localStorage.setItem('scc_cus', '{}'); localStorage.setItem('scc_lv', '51'); localStorage.setItem('scc_view', 'combat');
          localStorage.setItem('scc5look', 'klassik'); } } catch (e) {}"""
        c1, A = await page(b, init=alt); await A.wait_for_timeout(1500)
        # Seit 5.5 fragt das noch leere Profil zuerst nach der Ansicht. Die Vorgabe dort kommt aus den Einstellungen von 5.1.
        chk("5.1 mit klassischer Ansicht: Auswahl beim Start, „Klassisch“ ist als Vorgabe markiert", await A.evaluate("!!document.querySelector('#wahl .karte[data-l=klassik][aria-current=true]')"), A.url)
        await A.click("#wahl .karte[data-l=klassik]"); await A.wait_for_timeout(3500)
        st = await A.evaluate("({kl:!!document.getElementById('canvas'), theme:typeof CFG!=='undefined'&&CFG.theme, an:typeof AN!=='undefined'&&AN, shake:typeof CFG!=='undefined'&&CFG.shake, vm:typeof viewMode!=='undefined'&&viewMode, perf:typeof VIS!=='undefined'&&VIS.flight&&VIS.flight.perf, hz:typeof HZ!=='undefined'&&HZ})")
        chk("5.1 mit klassischer Ansicht: nach dem Update wieder klassisch, mit Farbe, Fenstern, Ansicht", st == {"kl": True, "theme": "sand", "an": 0, "shake": 0, "vm": "combat", "perf": 0, "hz": 5}, st)
        chk("Ruckeln bleibt aus, weil die Animationen in 5.1 aus waren", st.get("shake") == 0)
        disk = await A.evaluate("fetch('/api/profil?n=1').then(r=>r.json())")
        m = disk["daten"].get("mfd", {})
        chk("MFD-Einstellungen aus 5.1 übernommen, Seitenwahl auf das neue Schema gebracht", m.get("fs") == "cyan" and m.get("hz") == 20 and m.get("assign", {}).get("FLUG|H6") is not None or m.get("assign", {}).get("h|FLUG") is not None, m)
        await A.click("#optBtn"); await A.wait_for_timeout(400); await A.click('#optBody [data-o="look"][data-id="mfd"]'); await A.wait_for_timeout(3500)
        st = await A.evaluate("({mfd:!!document.getElementById('modes'), fs:CFG.fs, hz:CFG.hz, anim:CFG.anim, a:CFG.assign, p:MFDS.map(m=>m.pid), ruck:CFG.ruck})")
        chk("MFD-Ansicht danach: Farbe, Bildrate, Seitenwahl aus 5.1 gelten", st["mfd"] and st["fs"] == "cyan" and st["hz"] == 20 and st["anim"] is False and st["a"].get("h|FLUG", {}).get("5") == "srv" and st["p"][5] == "srv" and st["ruck"] is False, st)
        await c1.close()
        c1, A = await page(b)  # frischer Browser: nichts mehr im Browser nötig
        chk("Frischer Browser: Auswahl beim Start, jetzt ist „MFD“ die Vorgabe", await A.evaluate("!!document.querySelector('#wahl .karte[data-l=mfd][aria-current=true]')"), A.url)
        await A.check("#merken"); await A.click("#wahl .karte[data-l=mfd]"); await A.wait_for_timeout(3500)
        st = await A.evaluate("({mfd:!!document.getElementById('modes'), fs:CFG.fs, p5:MFDS[5].pid})")
        chk("Danach kommt alles aus dem Programm (frischer Browser)", st == {"mfd": True, "fs": "cyan", "p5": "srv"}, st)
        await A.goto("http://127.0.0.1:8942/"); await A.wait_for_timeout(2600)
        chk("Mit „Nicht mehr fragen“ öffnet die Startadresse gleich die MFD-Ansicht", await A.evaluate("typeof MFDS==='object'&&MFDS.length>0&&!document.getElementById('wahl')"), A.url)
        chk("keine Skriptfehler (2)", not A.errs, A.errs)
        await b.close()
    post("/api/sprache", {"s": "de"})
    print(f"\n{len(OK)} bestanden, {len(BAD)} fehlgeschlagen", BAD or "")
asyncio.run(main())
