"""Freie Anordnung: ziehen, Größe ändern, hinzufügen, entfernen, speichern, in frischem Browser und nach Programm-Neustart wiederfinden."""
import asyncio, json, subprocess, time
from playwright.async_api import async_playwright
OK = []; BAD = []
def chk(name, cond, info=""):
    (OK if cond else BAD).append(name); print(("ok   " if cond else "FEHL ") + name + (("  " + str(info)) if info and not cond else ""))
async def page(b, w=1080, h=1920):
    ctx = await b.new_context(viewport={"width":w,"height":h}, locale="de-DE"); pg = await ctx.new_page(); pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and pg.errs.append(m.text[:300]))
    await pg.goto("http://127.0.0.1:8942/"); await pg.wait_for_timeout(2000); return ctx, pg
async def box(pg, sel):
    return await pg.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}", sel)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx, pg = await page(b)
        await pg.evaluate("editStart()"); await pg.wait_for_timeout(300)
        t0 = await pg.evaluate("JSON.parse(JSON.stringify(ED.tiles))")
        chk("Ausgangspunkt ist die feste Aufteilung (6 Anzeigen)", len(t0) == 6 and t0[1]["x"] == 30)
        # 1) Größe: Anzeige 6 kleiner ziehen (Ecke unten rechts nach links oben)
        r = await box(pg, "#grid .mfd:nth-child(6) .edh")
        await pg.mouse.move(r["x"] + r["w"] - 6, r["y"] + r["h"] - 6); await pg.mouse.down()
        await pg.mouse.move(r["x"] + r["w"] - 150, r["y"] + r["h"] - 160, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(200)
        t1 = await pg.evaluate("JSON.parse(JSON.stringify(ED.tiles))")
        chk("Größe ändern: Anzeige 6 ist schmaler", t1[5]["w"] < 30 and t1[5]["w"] >= 8, t1[5])
        # 2) Verschieben: Anzeige 6 nach oben rechts auf Anzeige 2 ziehen -> die überdeckte rückt nach unten
        r = await box(pg, "#grid .mfd:nth-child(6) .ed")
        await pg.mouse.move(r["x"] + r["w"]/2, r["y"] + r["h"]/2); await pg.mouse.down()
        r2 = await box(pg, "#grid .mfd:nth-child(2)")
        await pg.mouse.move(r2["x"] + r["w"]/2 + 4, r2["y"] + r["h"]/2 + 4, steps=10); await pg.mouse.up(); await pg.wait_for_timeout(250)
        t2 = await pg.evaluate("JSON.parse(JSON.stringify(ED.tiles))")
        chk("Verschieben: Anzeige 6 sitzt oben rechts", t2[5]["y"] == 0 and t2[5]["x"] == 30, t2[5])
        over = await pg.evaluate("(()=>{const T=ED.tiles;for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++)if(hitT(T[i],T[j]))return [i,j];return null})()")
        chk("Nach dem Verschieben überdeckt sich nichts", over is None, over)
        chk("Die verdrängte Anzeige 2 ist nach unten gerückt", t2[1]["y"] > 0, t2[1])
        # 3) Hinzufügen und Entfernen
        await pg.click("#edbar [data-e=add]"); await pg.wait_for_timeout(250)
        n3 = await pg.evaluate("[ED.tiles.length, MFDS.length]")
        chk("Hinzufügen: 7 Anzeigen", n3 == [7, 7], n3)
        over = await pg.evaluate("(()=>{const T=ED.tiles;for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++)if(hitT(T[i],T[j]))return [i,j];return null})()")
        chk("Die neue Anzeige überdeckt nichts", over is None, over)
        await pg.click("#grid .mfd:nth-child(3) .edx"); await pg.wait_for_timeout(250)
        n4 = await pg.evaluate("[ED.tiles.length, MFDS.length]")
        chk("Entfernen: wieder 6 Anzeigen", n4 == [6, 6], n4)
        await pg.screenshot(path="edit2.png")
        # 4) Fertig -> gespeichert, Tasten gehen wieder
        await pg.click("#edbar [data-e=done]"); await pg.wait_for_timeout(900)
        st = await pg.evaluate("({edit:ST.edit, lay:CFG.lay, frei:CFG.frei, cls:document.getElementById('grid').className, bar:!!document.getElementById('edbar'), ed:document.querySelectorAll('.ed').length, pages:MFDS.map(m=>m.pid)})")
        chk("Fertig: Bearbeiten beendet, Griffe weg", st["edit"] is False and not st["bar"] and st["ed"] == 0, st)
        chk("Eigene Anordnung ist aktiv und gespeichert", st["lay"].get("h") == "frei" and len(st["frei"].get("h", [])) == 6, st)
        await pg.screenshot(path="frei1.png")
        saved = st["frei"]["h"]; pages = st["pages"]
        pos = await pg.evaluate("MFDS.map(m=>{const r=m.el.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})")
        inside = all(x >= 0 and y >= 80 and x + w <= 1081 and y + h <= 1921 for x, y, w, h in pos)
        chk("Alle Anzeigen liegen im Fenster", inside, pos)
        chk("keine Skriptfehler", not pg.errs, pg.errs)
        await pg.wait_for_timeout(600); await ctx.close()
        # 5) Frischer Browser ohne eigenen Speicher: Anordnung kommt aus dem Programm
        ctx, pg = await page(b)
        st = await pg.evaluate("({lay:CFG.lay, frei:CFG.frei, cls:document.getElementById('grid').className, n:MFDS.length, pages:MFDS.map(m=>m.pid), ls:Object.keys(localStorage)})")
        chk("Frischer Browser: eigene Anordnung ist da", st["lay"].get("h") == "frei" and st["frei"].get("h") == saved and st["cls"] == "frei", st)
        chk("Frischer Browser: gleiche Seiten", st["pages"] == pages, (st["pages"], pages))
        await ctx.close()
        # 6) Programm neu starten
        pid = open("/tmp/sc5.pid").read().strip(); subprocess.run(["kill", pid]); time.sleep(1.0)
        disk = json.load(open("/tmp/sc5run/profile.json"))
        chk("profile.json enthält die Anordnung", '"frei"' in json.dumps(disk) and disk["profile"][0]["daten"]["mfd"]["lay"]["h"] == "frei", str(disk)[:300])
        subprocess.Popen("setsid nohup /tmp/sc5bin/sc-cockpit -ordner /tmp/sc5run -kein-fenster > /tmp/sc5run/out.txt 2>&1 < /dev/null & echo $! > /tmp/sc5.pid", shell=True); time.sleep(1.8)
        ctx, pg = await page(b)
        st = await pg.evaluate("({lay:CFG.lay, frei:CFG.frei, n:MFDS.length, pages:MFDS.map(m=>m.pid)})")
        chk("Nach Programm-Neustart: Anordnung und Seiten erhalten", st["frei"].get("h") == saved and st["pages"] == pages, st)
        # 7) andere Fenstergröße gleichen Formats: gleiche Anordnung, passend verkleinert
        await pg.set_viewport_size({"width": 800, "height": 1280}); await pg.wait_for_timeout(500)
        pos = await pg.evaluate("MFDS.map(m=>{const r=m.el.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})")
        chk("Kleineres Fenster: alles sichtbar", all(x >= 0 and y >= 60 and x + w <= 801 and y + h <= 1281 for x, y, w, h in pos) and len(pos) == 6, pos)
        # 8) Querformat hat seine eigene Anordnung (noch die feste)
        await pg.set_viewport_size({"width": 1920, "height": 1080}); await pg.wait_for_timeout(500)
        st = await pg.evaluate("({ori:ORI, lay:LAY.id, cls:document.getElementById('grid').className})")
        chk("Querformat: eigene (hier feste) Aufteilung", st["ori"] == "q" and st["lay"] != "frei" and st["cls"] == "", st)
        # 9) Standard stellt die feste Aufteilung wieder her
        await pg.set_viewport_size({"width": 1080, "height": 1920}); await pg.wait_for_timeout(500)
        await pg.evaluate("editStart()"); await pg.wait_for_timeout(200)
        await pg.click("#edbar [data-e=std]"); await pg.wait_for_timeout(200)
        t = await pg.evaluate("document.querySelector('#edbar [data-e=std]').textContent")
        chk("Standard fragt nach", t == "Wirklich zurücksetzen?", t)
        await pg.click("#edbar [data-e=std]"); await pg.wait_for_timeout(700)
        st = await pg.evaluate("({edit:ST.edit, lay:CFG.lay, frei:CFG.frei, id:LAY.id})")
        chk("Standard: feste Aufteilung zurück", st["edit"] is False and "h" not in st["lay"] and st["id"] == "H6", st)
        chk("keine Skriptfehler (2)", not pg.errs, pg.errs)
        await pg.wait_for_timeout(600); await b.close()
    print(f"\n{len(OK)} bestanden, {len(BAD)} fehlgeschlagen", BAD or "")
asyncio.run(main())
