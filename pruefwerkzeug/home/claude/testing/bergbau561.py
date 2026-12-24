"""5.6.1 gegen das Test-Spiel, in allen drei Ansichten zugleich: Bergbau zeigt nur Tasten, im Turm eines Bergbauschiffs zeigt „Auto“
Bergbau statt Turret, Hinweise und Störungen der Triebwerke zählen nur im SCM-Modus, und der gelbe Hinweis der Waffen bleibt still.
Dazu der englische Leitstand: Der Text am Kühlkreis passt in seinen Platz, die letzte Meldung im Feld „Zustand“ ist übersetzt.
Aufruf: bergbau561.py   (vorher FRISCH=1 MOCK=1 up52.sh; dauert knapp drei Minuten)
Am veröffentlichten 5.6.0 schlägt die Prüfung an: Dort zeigte der Turm der MOLE die Ansicht Turret, Bergbau die Werte „Laser ab Werk“,
die Meldungen der Triebwerke standen auch im NAV-Modus und im Quantensprung da, „Waffen prüfen“ stand bei jedem gelben Hinweis des Spiels da,
und englisch ragte „Cooling loop running“ in das Feld des Kraftwerks."""
import asyncio, json, os, time, urllib.request
from playwright.async_api import async_playwright
U = "http://127.0.0.1:8942"; ok = bad = 0
BASIS = {"foot": False, "space": True, "landed": False, "gear": False, "cls": "DRAK_Cutlass_Black", "name": "Drake Cutlass Black", "role": "PILOT", "op": "FLIGHT", "mm": "SCM",
         "qt": "IDLE", "misl": 0, "hull": 0.72, "doors": "CLOSED", "lock": "LOCKED", "arm": True, "pwr": True, "pwr_wpn": True, "pwr_shd": True, "pwr_eng": True, "ann": {},
         "loc": ["Stanton", "microTech", "Port Tressler"]}
MOLE = {"cls": "ARGO_MOLE", "name": "ARGO MOLE"}; ROC = {"cls": "GRIN_ROC_DS", "name": "Greycat ROC-DS"}; PROSP = {"cls": "MISC_Prospector", "name": "MISC Prospector"}
RECL = {"cls": "AEGS_Reclaimer", "name": "Aegis Reclaimer"}
def ctl(**d):  # erst fertig schreiben, dann tauschen: das Test-Spiel liest die Datei laufend
    x = dict(BASIS); x.update(d); json.dump(x, open("/tmp/mock_ctl.json.tmp", "w")); os.replace("/tmp/mock_ctl.json.tmp", "/tmp/mock_ctl.json"); time.sleep(.7)
def check(n, c, i=""):
    global ok, bad; ok += bool(c); bad += not c; print(("  ok     " if c else "  FEHLER ") + n + ("" if c else "  " + str(i)[:900]), flush=True)
# Platz und Modus, dazu die Ansicht, die „Auto“ zeigen muss: [Klassik und Leitstand, MFD]. Im Flug zeigt der Leitstand sein Blatt „sheet“.
PLATZ = [("MOLE, Pilot im Flugmodus: Flug", dict(MOLE), "flight", "FLUG"),
         ("MOLE, Pilot im Bergbaumodus: Bergbau", dict(MOLE, op="MINING"), "mining", "BERGBAU"),
         ("MOLE, Turm, das Spiel meldet Turret: Bergbau", dict(MOLE, role="GUNNER", op="TURRET"), "mining", "BERGBAU"),
         ("MOLE, Turm, das Spiel meldet Flug: Bergbau", dict(MOLE, role="GUNNER", op="FLIGHT"), "mining", "BERGBAU"),
         ("MOLE, Turm, das Spiel meldet Bergbau: Bergbau", dict(MOLE, role="GUNNER", op="MINING"), "mining", "BERGBAU"),
         ("ROC-DS, zweiter Sitz: Bergbau", dict(ROC, role="GUNNER", op="FLIGHT"), "mining", "BERGBAU"),
         ("Prospector, Pilot im Bergbaumodus: Bergbau", dict(PROSP, op="MINING"), "mining", "BERGBAU"),
         ("Cutlass, Schütze: weiter Turret", dict(role="GUNNER", op="TURRET"), "turret", "TURRET"),
         ("Reclaimer, Schütze am Geschütz: weiter Turret", dict(RECL, role="GUNNER", op="TURRET"), "turret", "TURRET"),
         ("Reclaimer, Schütze im Bergungsmodus: Bergung", dict(RECL, role="GUNNER", op="SALVAGE"), "salvage", "BERGUNG")]
TASTEN = "v_mining_use_consumable1 v_mining_use_consumable2 v_mining_use_consumable3 v_toggle_mining_laser_type v_ifcs_speed_limiter_down v_ifcs_speed_limiter_up v_jettison_volatile_cargo"
ALT = "Laser ab Werk|Optimal|Instabilit|Widerstand|Modulpl|Größter Abstand|KEIN BERGBAULASER"
# Fenster (Klassik) und Feld (Leitstand) „Bergbau“: sichtbare Tasten, Reste der alten Anzeige, Überlauf
MINE_K = """(()=>{const m=document.getElementById('mine'); if(!m||!MOUNTED.has('mine')) return null; const b=[...m.querySelectorAll('#mineCtl .btn')].filter(e=>e.checkVisibility()), k=m.querySelector('.body');
  return {acts:b.map(e=>e.dataset.act).join(' '), alt:!!m.querySelector('[data-mod],#mineSvg,#mineData,#mineLeft')||/%s/i.test(m.textContent), satz:/Laser, Gestein und Ladung meldet das Spiel nicht\\./.test(m.textContent),
    ueber:[m,k].filter(e=>e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2).length+b.filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).length, ruf:document.getElementById('mineCall').checkVisibility()}})()""" % ALT
MINE_M = """(()=>{const d=MFDS.find(x=>x.pid==='bergbau'); if(!d) return null; const g=d.pg;
  return {acts:[...g.querySelectorAll('[data-a]')].map(e=>e.getAttribute('data-a')).join(' '), keys:d.kst.slice(1).join(''), alt:!!g.querySelector('[data-f]')||/%s|PLÄTZE/i.test(g.textContent),
    satz:/Laser, Gestein und Ladung meldet das Spiel nicht\\./.test(g.textContent), slot:MFDS.indexOf(d)}})()""" % ALT
# Die Meldung der Triebwerke, wie sie dasteht. Klassik: Warnleuchte, Zustand der Komponente, Grund der Wartungsnachfrage, Protokoll.
THR_K = """(()=>{const c=i=>String(document.getElementById(i).getAttribute('class')||'').replace(/^(cell|zone) ?/,''), vs=get(F,'vehicle.state');
  return {lampe:c('ann_thr'), zone:c('z_thr'), wartung:serviceNeeds(vs,get(vs,'flight.instruments')).filter(n=>n[0]==='Störungen').map(n=>n[1]).join(''), log:sess.dmg.filter(d=>/Triebwerke/.test(d.text)).length}})()"""
# Leitstand, Blatt Flug: Abgang im Anlagenschema, Meldetafel (Feld THR), Checkliste. Die Meldeliste steht nur auf dem Blatt „Leitstand“.
THR_L = """(()=>({schema:document.getElementById('lsCs_thr').textContent, kasten:document.getElementById('lsC_thr').className.replace('la lc ',''), tafel:document.getElementById('lsA_thr').className.replace(/^lme ?/,''),
  chk:[...document.querySelectorAll('#chkList .ck')].filter(e=>/Keine Störung/.test(e.textContent)).map(e=>e.classList.contains('ok')?'ok':'offen').join('')}))()"""
# MFD: was die Seiten bekommen, und der Grund der Wartungsnachfrage
THR_M = "(()=>({an:en(M.an&&M.an.thr), wartung:needs(M).filter(n=>n[0]==='Störungen').map(n=>n[1]).join('')}))()"
async def main():
    ctl()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"]); errs = []
        async def neu(url, w=1920, h=1080):
            c = await b.new_context(viewport={"width": w, "height": h}); g = await c.new_page(); g.sent = []
            g.on("pageerror", lambda e: errs.append(url + " " + str(e)[:300])); g.on("request", lambda r: g.sent.append(json.loads(r.post_data)) if "/api/aktion" in r.url else None)
            await g.goto(U + url); await g.wait_for_timeout(3000); return g
        async def halte(g, ort, ms):  # Zeiger auf die Mitte, drücken, halten, loslassen
            r = await ort.bounding_box(); await g.mouse.move(r["x"] + r["width"] / 2, r["y"] + r["height"] / 2); await g.mouse.down(); await g.wait_for_timeout(ms); await g.mouse.up(); await g.wait_for_timeout(700)
        k, l, m = await neu("/klassik"), await neu("/leitstand"), await neu("/mfd")
        check("alle drei Ansichten melden 5.6.1 und stehen auf Auto", [await k.evaluate("[LOOK,VERSION,viewMode]"), await l.evaluate("[LOOK,VERSION,viewMode]"), await m.evaluate("[VER,ST.pin||'']")] == [["klassik", "5.6.1", "auto"], ["leitstand", "5.6.1", "auto"], ["5.6.1", ""]],
              [await k.evaluate("[LOOK,VERSION,viewMode]"), await l.evaluate("[LOOK,VERSION,viewMode]"), await m.evaluate("[VER,ST.pin||'']")])

        # ---- Platz und Ansicht: Bergbau und Bergung gehen vor dem Turm, der Turm eines Bergbauschiffs ist ein Bergbauplatz
        for name, kw, kv, mv in PLATZ:
            ctl(); await k.wait_for_timeout(1900); vor = [await k.evaluate("view"), await l.evaluate("view"), await m.evaluate("ST.mode")]
            ctl(**kw); await k.wait_for_timeout(2600); ist = [await k.evaluate("view"), await l.evaluate("view"), await m.evaluate("ST.mode")]
            check("Auto: " + name, vor == ["flight", "sheet", "FLUG"] and ist == [kv, "sheet" if kv == "flight" else kv, mv], [vor, ist])
        ctl(**dict(RECL, role="GUNNER", op="TURRET")); await l.wait_for_timeout(2600)
        check("Leitstand nennt im Geschützturm den Modus Turret", await l.evaluate("document.getElementById('lsModus').textContent") == "Turret", await l.evaluate("document.getElementById('lsModus').textContent"))

        # ---- Bergbau zeigt nur Tasten: im Turm der MOLE, in allen drei Ansichten
        ctl(**dict(MOLE, role="GUNNER", op="TURRET")); await k.wait_for_timeout(2800)
        for n, g in (("Klassik", k), ("Leitstand", l)):
            z = await g.evaluate(MINE_K)
            check(n + ": Bergbau hat genau die sieben Tasten, keine Laserwerte, nichts läuft über", z and z["acts"] == TASTEN and not z["alt"] and z["satz"] and not z["ueber"] and z["ruf"], z)
            g.sent.clear(); await g.click('#mine [data-act="v_mining_use_consumable2"]'); await g.wait_for_timeout(800)
            check(n + ": Modul 2, ein Tipp sendet genau einen Befehl", len(g.sent) == 1 and g.sent[0].get("name") == "v_mining_use_consumable2", g.sent)
            g.sent.clear(); await g.click('#mine [data-act="v_jettison_volatile_cargo"]'); await g.wait_for_timeout(800); kurz = list(g.sent)
            await halte(g, g.locator('#mine [data-act="v_jettison_volatile_cargo"]'), 1900)
            check(n + ": Fracht abwerfen nur mit Halten", kurz == [] and len(g.sent) == 1 and g.sent[0].get("name") == "v_jettison_volatile_cargo" and g.sent[0].get("confirm") is True, [kurz, g.sent])
        z = await m.evaluate(MINE_M)
        check("MFD: Seite BERGBAU hat sechs Kacheln und den Abwurf, Tasten MODUL 1 bis 3 und LASER-ART, keine Laserwerte", z and z["acts"] == TASTEN and z["keys"] == "00003" and not z["alt"] and z["satz"], z)
        seite = m.locator(".mfd").nth(z["slot"] if z else 0)
        m.sent.clear(); await seite.locator('[data-a="v_ifcs_speed_limiter_down"]').click(); await m.wait_for_timeout(800); kachel = list(m.sent)
        m.sent.clear(); await seite.locator('[data-k="2"]').click(); await m.wait_for_timeout(800)
        check("MFD: Kachel LIMIT − und Taste MODUL 2, je Tipp genau ein Befehl", [x.get("name") for x in kachel] == ["v_ifcs_speed_limiter_down"] and [x.get("name") for x in m.sent] == ["v_mining_use_consumable2"], [kachel, m.sent])
        m.sent.clear(); await seite.locator('[data-a="v_jettison_volatile_cargo"]').click(); await m.wait_for_timeout(800); kurz = list(m.sent)
        await halte(m, seite.locator('[data-a="v_jettison_volatile_cargo"]'), 1600)
        check("MFD: Fracht abwerfen nur mit Halten", kurz == [] and len(m.sent) == 1 and m.sent[0].get("name") == "v_jettison_volatile_cargo" and m.sent[0].get("confirm") is True, [kurz, m.sent])
        for g in (k, l, m): g.sent.clear()
        ctl(**dict(MOLE, role="GUNNER", op="MINING")); await k.wait_for_timeout(2500)
        check("im Bergbaumodus: kein Hinweis „nicht im Bergbaumodus“, und keine Ansicht hat von selbst gesendet", not (await k.evaluate(MINE_K))["ruf"] and not (await l.evaluate(MINE_K))["ruf"] and k.sent + l.sent + m.sent == [], [k.sent, l.sent, m.sent])
        await k.screenshot(path="/tmp/shots/b561_klassik.png"); await l.screenshot(path="/tmp/shots/b561_leitstand.png"); await m.screenshot(path="/tmp/shots/b561_mfd.png")

        # ---- Meldungen der Triebwerke zählen nur im SCM-Modus. Das Test-Spiel meldet hier eine Störung der Triebwerke und sonst nichts.
        STOER = {"ann": {"thr": "MAJOR_ON", "cool": "NOMINAL"}}
        async def thr(): return [await k.evaluate(THR_K), await l.evaluate(THR_L), await m.evaluate(THR_M)]
        da = lambda z, w="Triebwerke": z[0]["lampe"].startswith("major") and z[0]["zone"].startswith("major") and w in z[0]["wartung"] and z[1]["schema"] == "Störung" and z[1]["kasten"] == "alarm" and z[1]["tafel"] == "x" and z[1]["chk"] == "offen" and z[2]["an"].startswith("MAJOR") and w in z[2]["wartung"]
        still = lambda z: z[0]["lampe"] == "nom" and z[0]["zone"] == "" and z[0]["wartung"] == "" and z[1]["schema"] == "Ein" and z[1]["kasten"] == "norm" and z[1]["tafel"] == "" and z[1]["chk"] == "ok" and z[2]["an"] == "NOMINAL" and z[2]["wartung"] == ""
        ctl(**STOER); await l.evaluate("pickView('flight')"); await k.wait_for_timeout(4200); z = await thr()
        check("SCM-Modus: Die Störung der Triebwerke steht in allen drei Ansichten, in Klassik einmal im Protokoll", da(z) and z[0]["log"] == 1, z)
        ctl(mm="NAV", **STOER); await k.wait_for_timeout(1500); z = await thr()
        check("NAV-Modus: Warnleuchte, Komponente, Anlagenschema, Meldetafel, Checkliste und Wartungsgrund bleiben still", still(z), z)
        ctl(**STOER); z = await thr()
        check("zurück im SCM-Modus: in den ersten drei Sekunden noch still", still(z), z)
        await k.wait_for_timeout(3600); z = await thr()
        check("danach steht die Störung wieder da, ohne zweiten Eintrag im Protokoll", da(z) and z[0]["log"] == 1, z)
        for qt in ("ALIGNING", "TRAVELING"):
            ctl(qt=qt, **STOER); await k.wait_for_timeout(1500); z = await thr()
            check("Quantumantrieb %s, auch ohne NAV-Modus: still" % ("richtet aus" if qt == "ALIGNING" else "springt"), still(z), z)
        ctl(mm="STEALTH", **STOER); await k.wait_for_timeout(4200); z = await thr()
        check("Stealth-Modus zählt wie SCM: Die Störung steht da", da(z), z)
        ctl(mm="", **STOER); await k.wait_for_timeout(1500); z = await thr()
        check("Fahrzeug ohne Flugmodus: Die Störung steht da", da(z) and await k.evaluate("!get(F,'vehicle.state.masterMode')"), z)
        ctl(mm="NAV", ann={"thr": "OFF", "cool": "NOMINAL"}); await k.wait_for_timeout(1500); z = await thr()
        check("NAV-Modus: „Triebwerke aus“ steht weiter da", z[0]["lampe"] == "off" and z[1]["tafel"] == "ab" and z[2]["an"] == "OFF", z)
        liste = "document.getElementById('lsMl').textContent"; await l.evaluate("pickView('auto')"); ctl(**STOER); await l.wait_for_timeout(4200); a = await l.evaluate(liste)
        ctl(mm="NAV", **STOER); await l.wait_for_timeout(1500); e = await l.evaluate(liste)
        check("Blatt „Leitstand“: Die Meldeliste nennt die Störung im SCM-Modus und schweigt im NAV-Modus", "Schub Störung" in a and "Schub" not in e, [a, e])
        # frisch geladene Seite im NAV-Modus: Das Test-Spiel meldet wie sonst einen Hinweis der Triebwerke und eine Störung der Kühlung
        ctl(mm="NAV"); n = await neu("/klassik"); log = "sess.dmg.map(d=>d.text)"; a = await n.evaluate(log)
        ctl(); await n.wait_for_timeout(4200); e = await n.evaluate(log)
        check("Klassik im NAV-Modus geladen: nur die Kühlung im Protokoll; im SCM-Modus folgt der Hinweis der Triebwerke mit seiner Meldung", a == ["Kühlung: Störung"] and e == ["Triebwerke: Hinweis", "Kühlung: Störung"] and "Hinweis: Triebwerke" in await n.evaluate("document.getElementById('toasts').textContent"),
              [a, e, await n.evaluate("document.getElementById('toasts').textContent")])
        await n.close()

        # ---- Den gelben Hinweis der Waffen schaltet das echte Spiel auch im normalen Flug, wenn alle Waffen bereit melden: Er gilt als unauffällig.
        WPN = [x.replace("thr", "wpn").replace("Triebwerke", "Waffen") for x in (THR_K, THR_L, THR_M)]
        async def wpn(): return [await k.evaluate(WPN[0]), await l.evaluate(WPN[1]), await m.evaluate(WPN[2])]
        nur = lambda s: {"ann": {"wpn": s, "thr": "NOMINAL", "cool": "NOMINAL"}}
        await l.evaluate("pickView('flight')")
        for s, wie in (("MINOR_ON", "leuchtet"), ("MINOR_FLASHING", "blinkt")):
            ctl(**nur(s)); await k.wait_for_timeout(4200); z = await wpn()
            check("Waffen, gelber Hinweis %s: Warnleuchte, Komponente, Anlagenschema, Meldetafel und Wartungsgrund bleiben still, nichts im Protokoll" % wie, still(z) and z[0]["log"] == 0, z)
        ctl(**nur("MAJOR_ON")); await k.wait_for_timeout(2200); z = await wpn()
        check("Waffen, rote Störung: steht in allen drei Ansichten, in Klassik einmal im Protokoll", da(z, "Waffen") and z[0]["log"] == 1, z)
        ctl(mm="NAV", **nur("MAJOR_ON")); await k.wait_for_timeout(1500); z = await wpn()
        check("Waffen, rote Störung im NAV-Modus: steht weiter da", da(z, "Waffen") and z[0]["log"] == 1, z)
        ctl(**nur("MINOR_ON")); await k.wait_for_timeout(2200); z = await wpn()
        check("Waffen, zurück auf Gelb: wieder still, kein weiterer Eintrag", still(z) and z[0]["log"] == 1, z)
        ctl(**nur("OFF")); await k.wait_for_timeout(1500); z = await wpn()
        check("„Waffen aus“ steht weiter da", z[0]["lampe"] == "off" and z[1]["tafel"] == "ab" and z[2]["an"] == "OFF", z)
        await l.evaluate("pickView('auto')"); ctl(**nur("MINOR_ON")); await l.wait_for_timeout(2200); a = await l.evaluate(liste)
        ctl(**nur("MAJOR_ON")); await l.wait_for_timeout(1500); e = await l.evaluate(liste)
        check("Blatt „Leitstand“: Die Meldeliste schweigt beim gelben Hinweis und nennt die rote Störung der Waffen", "Waffen" not in a and "Waffen Störung" in e, [a, e])

        # ---- Englischer Leitstand: Der Text am Kühlkreis passt in seinen Platz (läuft und steht), die letzte Meldung im Feld „Zustand“ ist übersetzt
        sprache = lambda s: urllib.request.urlopen(urllib.request.Request(U + "/api/sprache", data=json.dumps({"s": s}).encode(), headers={"Content-Type": "application/json"})).read()
        KK = """(()=>{const e=document.getElementById('lsKkT'), r=document.createRange(); r.selectNodeContents(e); const t=r.getBoundingClientRect(), q=document.getElementById('lsC_pp').getBoundingClientRect();
          return {text:e.textContent, passt:e.scrollWidth<=e.clientWidth, frei:Math.round(q.left-t.right), zd:document.getElementById('lsZd').textContent}})()"""
        sprache("en")
        try:
            ctl(ann={"thr": "NOMINAL", "cool": "NOMINAL"}); en = await neu("/leitstand?view=combat"); a = await en.evaluate(KK)  # Blatt Kampf: Anlagenschema und Feld „Zustand“
            ctl(ann={"thr": "MINOR_ON", "cool": "MAJOR_ON"}); await en.wait_for_timeout(2600); e = await en.evaluate(KK)
            check("Leitstand englisch: „Coolant flowing“ und „Coolant stopped“ enden vor dem Feld des Kraftwerks, die Meldung im Feld „Zustand“ ist englisch",
                  [a["text"], e["text"]] == ["Coolant flowing", "Coolant stopped"] and a["passt"] and e["passt"] and a["frei"] >= 2 and e["frei"] >= 2 and e["zd"].endswith(("Thrusters: notice", "Cooling: fault")) and await en.evaluate("LANG") == "en", [a, e])
            await en.close()
        finally: sprache("de")

        # ---- Die Auswahl beim Start lädt dieselben gemeinsamen Teile
        s = await neu("/start"); check("Auswahl beim Start zeigt ihre drei Karten", await s.evaluate("document.querySelectorAll('[data-l]').length") >= 3, await s.evaluate("document.body.innerText.slice(0,200)")); await s.close()
        ctl(); await k.wait_for_timeout(1200)
        check("keine Skriptfehler", not errs, errs); await b.close()
    print(ok, "ok", bad, "Fehler")
asyncio.run(main())
