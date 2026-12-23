"""Klassische Ansicht 5.2: Profile, eigener Ruckel-Schalter, Wartungsnachfrage nach Ort, Wechsel der Ansicht, zwei Geräte."""
import asyncio, json, subprocess, time, os
from playwright.async_api import async_playwright
OK = []; BAD = []
def chk(name, cond, info=""):
    (OK if cond else BAD).append(name); print(("ok   " if cond else "FEHL ") + name + (("  " + str(info)[:700]) if info != "" and not cond else ""), flush=True)
def ctl(d):
    while os.path.exists('/tmp/mock_ctl.json'): time.sleep(0.05)
    open('/tmp/mock_ctl.json','w').write(json.dumps(d))
BASE = {"foot":False,"space":False,"op":"FLIGHT","qt":"IDLE","misl":0,"landed":False,"gear":False,"cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black","doors":"CLOSED","lock":"LOCKED","arm":True,"hull":0.72,"loc":None}
async def page(b, url="http://127.0.0.1:8942/", w=1080, h=1920, ctx=None):
    ctx = ctx or await b.new_context(viewport={"width":w,"height":h}, locale="de-DE"); pg = await ctx.new_page(); pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and pg.errs.append(m.text[:300]))
    await pg.goto(url); await pg.wait_for_timeout(2600); return ctx, pg
KL = "!!document.getElementById('canvas')"
async def main():
    ctl(BASE); time.sleep(0.8)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctxA, A = await page(b)
        chk("Neues Profil: Startadresse zeigt die MFD-Ansicht", await A.evaluate("!!document.getElementById('modes') && !document.getElementById('canvas')"))
        await A.click("#bmenu"); await A.wait_for_timeout(200); await A.click("#llist [data-l=klassik]"); await A.wait_for_timeout(3200)
        st = await A.evaluate("({kl:" + KL + ", url:location.pathname, look:PROF.d.look, n:PROF.n})")
        chk("„Zur klassischen Ansicht“: gleiche Adresse zeigt jetzt klassisch", st == {"kl": True, "url": "/", "look": "klassik", "n": 1}, st)
        # ---------- Ruckeln
        await A.evaluate("window.__r=0; new MutationObserver(()=>{ if(document.body.classList.contains('shake')) window.__r++; }).observe(document.body,{attributes:true,attributeFilter:['class']})")
        st = await A.evaluate("({shake:CFG.shake, an:AN})")
        chk("Vorgabe: Animationen dezent, Ruckeln ein", st == {"shake": 1, "an": 1}, st)
        ctl({"hull": 0.60}); await A.wait_for_timeout(1500)
        chk("Treffer: Bild ruckelt", await A.evaluate("window.__r") >= 1, await A.evaluate("window.__r"))
        await A.click("#optBtn"); await A.wait_for_timeout(500)
        row = await A.query_selector('#optBody .orow[data-o="cfg"][data-id="shake"]')
        chk("Optionen: Schalter „Ruckeln bei Treffern“ vorhanden und ein", row is not None and "on" in (await row.get_attribute("class")))
        await row.click(); await A.wait_for_timeout(600)
        st = await A.evaluate("({shake:CFG.shake, an:AN, on:document.querySelector('#optBody .orow[data-id=shake]').classList.contains('on')})")
        chk("Schalter aus: Ruckeln aus, Animationen unverändert", st == {"shake": 0, "an": 1, "on": False}, st)
        await A.evaluate("window.__r=0"); ctl({"hull": 0.50}); await A.wait_for_timeout(1500)
        chk("Treffer bei ausgeschaltetem Ruckeln: nichts ruckelt", await A.evaluate("window.__r") == 0)
        toast = await A.evaluate("[...document.querySelectorAll('#toasts .toast')].map(t=>t.textContent).join('|')")
        chk("Die Treffermeldung kommt weiterhin", "Rumpftreffer" in toast, toast)
        # Animationen aus, Ruckeln ein: unabhängig voneinander
        await A.click('#optBody .orow[data-id="shake"]'); await A.wait_for_timeout(300)
        await A.click('#optBody .ochip[data-o="anim"][data-id="0"]'); await A.wait_for_timeout(500)
        st = await A.evaluate("({shake:CFG.shake, an:AN})")
        await A.evaluate("window.__r=0"); ctl({"hull": 0.40}); await A.wait_for_timeout(1500)
        chk("Animationen aus, Ruckeln ein: es ruckelt trotzdem", st == {"shake": 1, "an": 0} and await A.evaluate("window.__r") >= 1, (st, await A.evaluate("window.__r")))
        await A.click('#optBody .ochip[data-o="anim"][data-id="1"]'); await A.wait_for_timeout(300)
        # ---------- Nachfrage nach der Landung
        vis = "document.getElementById('svc').classList.contains('show')"
        await A.click("#optClose"); ctl({"hull": 0.72, "landed": True, "gear": True, "arm": True}); await A.wait_for_timeout(4200)
        chk("Gelandet in Waffenruhezone: Karte erscheint", await A.evaluate(vis))
        await A.click("#svcLater"); await A.wait_for_timeout(300)
        ctl({"landed": False, "gear": False, "arm": False, "loc": ["Stanton", "Daymar"]}); await A.wait_for_timeout(4200)
        ctl({"landed": True, "gear": True}); await A.wait_for_timeout(4200)
        chk("Gelandet in der Wildnis: keine Karte (Vorgabe)", not await A.evaluate(vis), await A.evaluate("[CFG.svc, F.actor.state.location.armisticeZone, F.vehicle.state.flight.state.isLanded]"))
        await A.click("#optBtn"); await A.wait_for_timeout(400); await A.click('#optBody .ochip[data-o="svc"][data-id="immer"]'); await A.wait_for_timeout(800)
        chk("Einstellung „überall“: Karte erscheint auch dort", await A.evaluate(vis) and await A.evaluate("CFG.svc") == "immer")
        await A.click('#optBody .ochip[data-o="svc"][data-id="aus"]'); await A.wait_for_timeout(800)
        chk("Einstellung „aus“: keine Karte", not await A.evaluate(vis))
        await A.click('#optBody .ochip[data-o="svc"][data-id="zone"]'); await A.wait_for_timeout(300)
        ctl({"landed": False, "gear": False, "arm": True, "loc": None}); await A.wait_for_timeout(1200)
        # ---------- Fenster ausblenden, Farbe, feste Ansicht -> im Profil
        await A.click('#optBody .orow[data-o="vis"][data-id="perf"]'); await A.wait_for_timeout(300)
        await A.click('#optBody .ochip[data-o="theme"][data-id="sand"]'); await A.wait_for_timeout(300)
        await A.click("#optClose"); await A.click('#modebar .mt[data-v="combat"]'); await A.wait_for_timeout(900)
        # Fenster verschieben: Bearbeiten-Modus, Fenster am Griff ein Stück nach unten ziehen
        await A.evaluate("setEdit(true)"); await A.wait_for_timeout(500)
        hb = await A.evaluate("(()=>{const e=[...document.querySelectorAll('.eh')].find(x=>x.offsetParent);const r=e.getBoundingClientRect();return [r.x+r.width/2, r.y+12, e.parentElement.id]})()")
        await A.mouse.move(hb[0], hb[1]); await A.mouse.down(); await A.mouse.move(hb[0], hb[1] + 260, steps=10); await A.mouse.up(); await A.wait_for_timeout(500)
        await A.evaluate("setEdit(false)"); await A.wait_for_timeout(700)
        st = await A.evaluate("({cus:Object.keys(CUS), vis:VIS, theme:CFG.theme, vm:viewMode, view, lay:layoutName})")
        chk("Eigene Anordnung, ausgeblendetes Fenster, Farbe, feste Ansicht gesetzt", len(st["cus"]) >= 1 and st["vis"].get("flight", {}).get("perf") == 0 and st["theme"] == "sand" and st["vm"] == "combat", st)
        cus = st["cus"]
        await A.wait_for_timeout(600)
        disk0 = await A.evaluate("fetch('/api/profil?n=1').then(r=>r.json())")
        chk("Alles steht im Profil des Programms", set(disk0["daten"]["klassik"].keys()) >= {"cfg", "vis", "cus", "view"} and disk0["daten"]["look"] == "klassik", list(disk0["daten"]["klassik"].keys()))
        chk("Der Browser-Speicher wird nicht mehr gebraucht", await A.evaluate("Object.keys(localStorage).filter(k=>k.indexOf('scc')===0).length") == 0, await A.evaluate("Object.keys(localStorage)"))
        chk("keine Skriptfehler", not A.errs, A.errs)
        await ctxA.close()
        # ---------- Programm neu starten, frischer Browser
        pid = open("/tmp/sc5.pid").read().strip(); subprocess.run(["kill", pid]); time.sleep(1.0)
        subprocess.Popen("setsid nohup /tmp/sc5bin/sc-cockpit -ordner /tmp/sc5run -kein-fenster > /tmp/sc5run/out.txt 2>&1 < /dev/null & echo $! > /tmp/sc5.pid", shell=True); time.sleep(1.8)
        ctxA, A = await page(b)
        st = await A.evaluate("({kl:" + KL + ", cus:Object.keys(CUS), vis:VIS, theme:CFG.theme, vm:viewMode, view, shake:CFG.shake, svc:CFG.svc, hex:THEME_HEX})")
        chk("Nach Neustart und in frischem Browser: klassische Ansicht mit allen Einstellungen", st["kl"] and st["cus"] == cus and st["vis"]["flight"]["perf"] == 0 and st["theme"] == "sand" and st["vm"] == "combat" and st["view"] == "combat" and st["shake"] == 1 and st["svc"] == "zone", st)
        await A.click('#modebar .mt[data-v="auto"]'); await A.wait_for_timeout(900)
        # ---------- zweites Gerät mit eigenem Profil
        ctxB, B = await page(b, w=1280, h=800)
        st = await B.evaluate("({kl:" + KL + ", n:PROF.n})")
        chk("Zweites Gerät ohne eigene Wahl: nimmt die PC-Vorgabe (Profil 1, klassisch)", st == {"kl": True, "n": 1}, st)
        await B.click("#optBtn"); await B.wait_for_timeout(400); await B.click('#optBody .ochip[data-o="prof"][data-id="2"]'); await B.wait_for_timeout(3200)
        st = await B.evaluate("({mfd:!!document.getElementById('modes'), n:PROF.n, name:PROF.name(PROF.n)})")
        chk("Zweites Gerät wählt Profil 2 „Tablet“: dort gilt die MFD-Ansicht", st == {"mfd": True, "n": 2, "name": "Tablet"}, st)
        await A.reload(); await A.wait_for_timeout(2600)
        st = await A.evaluate("({kl:" + KL + ", n:PROF.n})")
        chk("Erstes Gerät bleibt in seinem Profil 1 (klassisch)", st == {"kl": True, "n": 1}, st)
        # gleiche Profile auf zwei Geräten: Änderung kommt sofort beim anderen an
        await B.click("#bprof"); await B.wait_for_timeout(300); await B.click("#plist [data-n='1']"); await B.wait_for_timeout(3200)
        st = await B.evaluate("({kl:" + KL + ", n:PROF.n, theme:CFG.theme})")
        chk("Zweites Gerät wechselt in Profil 1: sieht dieselbe klassische Ansicht", st == {"kl": True, "n": 1, "theme": "sand"}, st)
        await A.click("#optBtn"); await A.wait_for_timeout(400); await A.click('#optBody .ochip[data-o="theme"][data-id="magenta"]'); await A.wait_for_timeout(3500)
        st = await B.evaluate("({theme:CFG.theme, hex:THEME_HEX})")
        chk("Änderung am ersten Gerät erscheint von selbst am zweiten", st["theme"] == "magenta", st)
        chk("Das ändernde Gerät lädt dabei nicht neu (Optionen bleiben offen)", await A.evaluate("document.getElementById('opt').classList.contains('show')"))
        # Umbenennen: das andere Gerät sieht den neuen Namen ohne Neuladen
        await B.click("#optBtn"); await B.wait_for_timeout(400)
        await A.fill("#optPName", "Hauptschirm"); await A.click('#optBody [data-o="pren"]'); await A.wait_for_timeout(1200)
        names = await B.evaluate("[...document.querySelectorAll('#optBody .ochip[data-o=prof]')].map(x=>x.textContent)")
        chk("Neuer Profilname erscheint am zweiten Gerät", names == ["Hauptschirm", "Tablet", "Profil 3"], names)
        # zurück zur MFD-Ansicht: beide Geräte im selben Profil wechseln mit
        await A.click('#optBody [data-o="look"]'); await A.wait_for_timeout(4000)
        st = [await A.evaluate("!!document.getElementById('modes')"), await B.evaluate("!!document.getElementById('modes')")]
        chk("„Zur MFD-Ansicht“ gilt für das Profil: beide Geräte zeigen MFD", st == [True, True], st)
        chk("keine Skriptfehler (Gerät 1)", not A.errs, A.errs); chk("keine Skriptfehler (Gerät 2)", not B.errs, B.errs)
        await A.wait_for_timeout(400); await b.close()
    ctl(BASE)
    print(f"\n{len(OK)} bestanden, {len(BAD)} fehlgeschlagen", BAD or "")
asyncio.run(main())
