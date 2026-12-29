"""Klassik-Ansicht gegen das Test-Spiel: Tasten lösen Aktionen aus, Zustand kommt zurück."""
import asyncio, sys, json
from playwright.async_api import async_playwright
def ctl(d): open('/tmp/mock_ctl.json','w').write(json.dumps(d))
ok = bad = 0
def check(name, cond, info=""):
    global ok, bad
    if cond: ok += 1
    else: bad += 1
    print(("  ok   " if cond else "  FEHLER ") + name + (("  " + str(info)) if info != "" and not cond else ""))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        pg = await b.new_page(viewport={"width":1080,"height":1920}); errs=[]; posts=[]
        pg.on("pageerror", lambda e: errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
        pg.on("request", lambda r: r.method=="POST" and posts.append((r.url.split("/")[-1], r.post_data)))
        ctl({"foot":False,"space":False,"op":"FLIGHT","qt":"IDLE","misl":0,"landed":False,"gear":False,"cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black"})
        await pg.goto("http://127.0.0.1:8942/klassik"); await pg.wait_for_timeout(3000); await pg.evaluate("CFG.svc")
        F = lambda path: pg.evaluate("(p)=>p.split('.').reduce((o,k)=>o&&o[k], F)", path)
        check("verbunden, Ansicht Flug", await pg.evaluate("[view, document.getElementById('pillTxt').textContent]") == ["flight","Live"])
        check("Aktionsliste geladen (190)", await pg.evaluate("ACTS.list.length") == 190, await pg.evaluate("ACTS.list.length"))
        check("Selbstzerstörung nicht angeboten", await pg.evaluate("!ACTS.names.has('v_self_destruct')"))
        # Licht umschalten über eine Taste der Seite
        l0 = await F("vehicle.state.lightsEnabled")
        el = await pg.query_selector('[data-act="v_lights"]')
        check("Licht-Taste vorhanden", el is not None)
        if el:
            await el.click(); await pg.wait_for_timeout(900)
            check("Licht umgeschaltet", (await F("vehicle.state.lightsEnabled")) != l0)
        g0 = await F("vehicle.state.flight.state.gear")
        el = await pg.query_selector('[data-act="v_toggle_landing_system"]')
        if el:
            await el.click(); await pg.wait_for_timeout(900)
            check("Fahrwerk umgeschaltet", (await F("vehicle.state.flight.state.gear")) != g0)
        # gefährliche Aktion: kurzer Klick darf nichts auslösen, Halten schon
        n0 = len(posts)
        ej = await pg.query_selector('[data-act="v_eject"]')
        check("Schleudersitz-Taste vorhanden", ej is not None)
        if ej:
            await ej.click(); await pg.wait_for_timeout(500)
            check("kurzer Klick auf Schleudersitz sendet nichts", len([1 for u,d in posts[n0:] if u=="aktion"]) == 0, posts[n0:])
            box = await ej.bounding_box(); await pg.mouse.move(box["x"]+box["width"]/2, box["y"]+box["height"]/2); await pg.mouse.down(); await pg.wait_for_timeout(1700); await pg.mouse.up(); await pg.wait_for_timeout(600)
            sent = [json.loads(d) for u,d in posts[n0:] if u=="aktion"]
            check("Halten sendet Schleudersitz mit Bestätigung", len(sent)==1 and sent[0].get("name")=="v_eject" and sent[0].get("confirm") is True, sent)
        # Ansicht folgt dem Spiel
        ctl({"op":"SCANNING"}); await pg.wait_for_timeout(1800)
        check("Auto-Wechsel auf Scan", await pg.evaluate("view") == "scan", await pg.evaluate("view"))
        n0 = len(posts)
        await pg.click('#scan [data-act="v_invoke_ping"][data-holdms]'); await pg.wait_for_timeout(700)
        sent = [json.loads(d) for u,d in posts[n0:] if u=="aktion"]
        check("Ping geladen sendet Haltezeit 2000 ms", len(sent)==1 and sent[0].get("hold")==2000, sent)
        ctl({"op":"MINING","cls":"MISC_Prospector","name":"MISC Prospector"}); await pg.wait_for_timeout(1800)
        check("Auto-Wechsel auf Bergbau", await pg.evaluate("view") == "mining", await pg.evaluate("view"))
        # seit 5.6.1 nur Tasten: immer drei Module, keine Werte des Lasers ab Werk, keine Einstellung der Modulplätze
        mods = await pg.evaluate("[...document.querySelectorAll('#mine [data-act^=v_mining_use_consumable]')].filter(e=>e.offsetParent).length")
        rest = await pg.evaluate("[!!document.querySelector('#mine [data-mod],#mineSvg,#mineData'), /ab Werk|Optimal|Instabil|Widerstand/i.test(document.getElementById('mine').innerText)]")
        check("Bergbau: drei Modultasten, keine Laserwerte, keine Modulplätze", mods == 3 and rest == [False, False], [mods, rest])
        n0 = len(posts)
        await pg.click('#mine [data-act="v_mining_use_consumable2"]'); await pg.wait_for_timeout(700)
        sent = [json.loads(d) for u,d in posts[n0:] if u=="aktion"]
        check("Modul 2 sendet genau die Aktion consumable2", len(sent)==1 and sent[0].get("name")=="v_mining_use_consumable2", sent)
        ctl({"op":"FLIGHT","cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black","landed":True,"gear":True}); await pg.wait_for_timeout(4500)
        check("Wartungsnachfrage nach der Landung", await pg.evaluate("document.getElementById('svc').classList.contains('show')"), await pg.evaluate("document.getElementById('svcList').textContent"))
        n0 = len(posts)
        await pg.click("#svcLater"); await pg.wait_for_timeout(1200)
        check("Später schließt die Nachfrage und sendet nichts", (not await pg.evaluate("document.getElementById('svc').classList.contains('show')")) and len([1 for u,d in posts[n0:] if u=="aktion"])==0)
        ctl({"landed":False,"gear":False}); await pg.wait_for_timeout(4500); ctl({"landed":True,"gear":True}); await pg.wait_for_timeout(4500)
        check("nach neuem Abheben und Landen fragt sie wieder", await pg.evaluate("document.getElementById('svc').classList.contains('show')"))
        n0 = len(posts)
        await pg.click("#svcGo"); await pg.wait_for_timeout(700)
        sent = [json.loads(d) for u,d in posts[n0:] if u=="aktion"]
        check("mobiGlas öffnen sendet genau die Aktion mobiglas", len(sent)==1 and sent[0].get("name")=="mobiglas", sent)
        ctl({"landed":False,"gear":False,"foot":True}); await pg.wait_for_timeout(1800)
        check("Auto-Wechsel auf zu Fuß", await pg.evaluate("view") == "foot")
        check("sechs Rüstungsplätze und Waffen im selben Fenster", await pg.evaluate("[document.querySelectorAll('#char #slots .slot').length, document.querySelectorAll('#char #gearList .slot').length>0, !document.getElementById('gear')]") == [6, True, True])
        ctl({"foot":False}); await pg.wait_for_timeout(800)
        print("Fehler in der Seite:", errs if errs else "keine"); print("Ergebnis: %d von %d" % (ok, ok+bad))
        await b.close()
asyncio.run(main())
