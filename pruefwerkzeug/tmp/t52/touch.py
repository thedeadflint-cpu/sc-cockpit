"""Anordnen per Finger (Tablet, Querformat): Anzeige verschieben und in der Größe ändern über echte Berührungsereignisse."""
import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width":1280,"height":800}, locale="de-DE", has_touch=True, is_mobile=True, device_scale_factor=1.5)
        pg = await ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        await pg.goto("http://127.0.0.1:8942/?mfd"); await pg.wait_for_timeout(2200)
        cdp = await ctx.new_cdp_session(pg)
        async def drag(x0, y0, x1, y1, steps=8):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y0}]})
            for i in range(1, steps + 1):
                await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + (x1 - x0) * i / steps, "y": y0 + (y1 - y0) * i / steps}]}); await pg.wait_for_timeout(30)
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); await pg.wait_for_timeout(250)
        print("Start:", await pg.evaluate("({ori:ORI, lay:LAY.id, n:MFDS.length})"))
        await pg.tap("#bmenu"); await pg.wait_for_timeout(300); await pg.tap("#bedit"); await pg.wait_for_timeout(500)
        t0 = await pg.evaluate("JSON.parse(JSON.stringify(ED.tiles))")
        bb = await pg.evaluate("(()=>{const r=document.querySelector('#grid .mfd:last-child .ed').getBoundingClientRect(); const h=document.querySelector('#grid .mfd:last-child .edh').getBoundingClientRect(); const f=document.querySelector('#grid .mfd:first-child .ed').getBoundingClientRect(); return {m:[r.x+r.width/2, r.y+r.height/2], h:[h.x+h.width/2, h.y+h.height/2], f:[f.x+f.width/2, f.y+f.height/2], hh:[h.width,h.height]}})()")
        await drag(bb["h"][0], bb["h"][1], bb["h"][0] - 90, bb["h"][1] - 90)
        t1 = await pg.evaluate("JSON.parse(JSON.stringify(ED.tiles))")
        print("Größe per Finger geändert:", t1[-1]["w"] < t0[-1]["w"], t0[-1], "->", t1[-1], "| Griff", [round(x) for x in bb["hh"]], "px")
        bb = await pg.evaluate("(()=>{const r=document.querySelector('#grid .mfd:last-child .ed').getBoundingClientRect(); const f=document.querySelector('#grid .mfd:first-child').getBoundingClientRect(); return {m:[r.x+r.width/2, r.y+r.height/2], f:[f.x, f.y], w:r.width, h:r.height}})()")
        await drag(bb["m"][0], bb["m"][1], bb["f"][0] + bb["w"]/2 + 3, bb["f"][1] + bb["h"]/2 + 3, 12)
        t2 = await pg.evaluate("JSON.parse(JSON.stringify(ED.tiles))")
        print("Per Finger verschoben nach oben links:", t2[-1]["x"] == 0 and t2[-1]["y"] == 0, t2[-1])
        over = await pg.evaluate("(()=>{const T=ED.tiles;for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++)if(hitT(T[i],T[j]))return [i,j];return null})()")
        print("Überdeckung:", over); await pg.screenshot(path="touch_edit.png")
        x = await pg.evaluate("(()=>{const r=document.querySelector('#edbar [data-e=done]').getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2, r.width, r.height, document.getElementById('edbar').scrollWidth - document.getElementById('edbar').clientWidth]})()")
        print("Taste Fertig:", [round(v) for v in x])
        await pg.tap("#edbar [data-e=done]"); await pg.wait_for_timeout(800)
        print("Gespeichert:", await pg.evaluate("({edit:ST.edit, lay:CFG.lay, q:(CFG.frei.q||[]).length, h:(CFG.frei.h||[]).length})"))
        pos = await pg.evaluate("MFDS.map(m=>{const r=m.el.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.right),Math.round(r.bottom)]})")
        print("Alles im Fenster:", all(a >= 0 and b_ >= 0 and c <= 1281 and d <= 801 for a, b_, c, d in pos))
        await pg.screenshot(path="touch_frei.png")
        # aufräumen: Standard
        await pg.evaluate("editStart()"); await pg.wait_for_timeout(200); await pg.tap("#edbar [data-e=std]"); await pg.wait_for_timeout(200); await pg.tap("#edbar [data-e=std]"); await pg.wait_for_timeout(700)
        print("Standard wieder:", await pg.evaluate("[LAY.id, JSON.stringify(CFG.lay), JSON.stringify(CFG.frei)]"), "Fehler:", errs or "keine")
        await b.close()
asyncio.run(main())
