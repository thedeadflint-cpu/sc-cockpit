"""MFD-Ansicht 5.1: Hinweisleiste, Sprungfenster, Zahlen im freien Raum, Optik-Wechsel."""
import asyncio, json
from playwright.async_api import async_playwright
def ctl(d): open('/tmp/mock_ctl.json','w').write(json.dumps(d))
ok = bad = 0
def check(name, cond, info=""):
    global ok, bad
    ok += 1 if cond else 0; bad += 0 if cond else 1
    print(("  ok   " if cond else "  FEHLER ") + name + (("  " + str(info)) if not cond else ""))
NOTE = "[!document.getElementById('note').hidden, document.getElementById('note').className.replace(' dk',''), document.getElementById('noteT').textContent, document.body.classList.contains('alarm')]"
CARD = "[!document.getElementById('svc').hidden, document.getElementById('svcT').textContent]"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width":1080,"height":1920}); pg = await ctx.new_page(); errs=[]; posts=[]
        pg.on("pageerror", lambda e: errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
        pg.on("request", lambda r: r.method=="POST" and posts.append((r.url.split("/")[-1], r.post_data)))
        ctl({"foot":False,"space":False,"op":"FLIGHT","qt":"IDLE","misl":0,"landed":False,"gear":False,"cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black"})
        await pg.goto("http://127.0.0.1:8942/"); await pg.wait_for_timeout(2500)
        check("Version unten links", (await pg.inner_text("#ver")) == "SC Cockpit " + await pg.evaluate("VER"), await pg.inner_text("#ver"))
        check("ohne Anlass keine Leiste", (await pg.evaluate(NOTE))[0] is False)
        ctl({"misl":1}); await pg.wait_for_timeout(1200); n = await pg.evaluate(NOTE)
        check("Rakete erfasst: gelbe Leiste, kein Alarmrahmen", n == [True, "a", "RAKETE ERFASST UNS", False], n)
        ctl({"misl":2}); await pg.wait_for_timeout(1200); n = await pg.evaluate(NOTE)
        check("Rakete im Anflug: rote Leiste und Alarmrahmen", n == [True, "r", "RAKETE IM ANFLUG", True], n)
        check("Leiste nennt Täuschkörper an Bord", "Decoy" in await pg.inner_text("#noteS"), await pg.inner_text("#noteS"))
        check("bei Raketenwarnung wird nichts gesendet", len([1 for u,d in posts if u=="aktion"]) == 0, posts)
        ctl({"misl":0}); await pg.wait_for_timeout(1200)
        check("Warnung vorbei: Leiste weg", (await pg.evaluate(NOTE))[0] is False)
        # freier Raum: keine Riesenzahlen
        ctl({"space":True}); await pg.wait_for_timeout(1500)
        txt = await pg.evaluate("[...document.querySelectorAll('.mfd text')].map(e=>e.textContent).filter(s=>/e\\+\\d|\\d{9,}|3[.,]4028/.test(s))")
        check("freier Raum: keine Riesenzahl in irgendeiner Anzeige", txt == [], txt)
        vals = await pg.evaluate("(()=>{const m=[...document.querySelectorAll('.mfd')].find(m=>m.querySelector('[data-r=ht]').textContent==='FLUG'); const g=r=>m.querySelector('[data-r='+r+']').textContent; return [g('ra'), g('rho'), M.ralt, M.near, M.f.vehicle.state.flight.instruments.radarAltitude];})()")
        check("Radarhöhe „--“, Luftdichte „VAKUUM“, Rohwert von der Brücke leer", vals[:4] == ["--", "VAKUUM", None, False] and vals[4] is None, vals)
        # Quantensprung
        ctl({"qt":"TRAVELING"}); await pg.wait_for_timeout(2000)
        check("Ansicht Quantum mit Seite NAV", await pg.evaluate("ST.mode==='QT' && MFDS[0].pid==='nav'"))
        RAY = "(()=>{const e=document.querySelector('.mfd [data-r=rays]'); return [e.getAttribute('class'), +e.getAttribute('stroke-dashoffset')];})()"
        a = await pg.evaluate(RAY); await pg.wait_for_timeout(700); c = await pg.evaluate(RAY)
        check("Sternstreifen laufen im Sprung", a[0] == "rays hot" and c[1] < a[1] - 100, [a, c])
        await pg.click("#bmenu"); await pg.wait_for_timeout(300); await pg.click("#oanim"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(600)
        a = await pg.evaluate(RAY); await pg.wait_for_timeout(700); c = await pg.evaluate(RAY)
        check("Animationen aus: Streifen stehen", a[1] == c[1], [a, c])
        await pg.click("#bmenu"); await pg.wait_for_timeout(300); await pg.click("#oanim"); await pg.keyboard.press("Escape"); await pg.wait_for_timeout(600)
        ctl({"qt":"IDLE"}); await pg.wait_for_timeout(2200)
        still = await pg.evaluate("(()=>{const e=document.querySelector('.mfd [data-r=rays]'); return e? [e.getAttribute('class'), +e.getAttribute('stroke-dashoffset')] : null;})()")
        await pg.wait_for_timeout(600)
        still2 = await pg.evaluate("(()=>{const e=document.querySelector('.mfd [data-r=rays]'); return e? [e.getAttribute('class'), +e.getAttribute('stroke-dashoffset')] : null;})()")
        check("Sprung vorbei: nichts bewegt sich mehr", still == still2, [still, still2])
        # Landung
        ctl({"space":False,"landed":True,"gear":True}); await pg.wait_for_timeout(4200); n = await pg.evaluate(CARD)
        check("Nachfrage nach der Landung (Karte)", n == [True, "GELANDET. WARTUNG?"] and (await pg.evaluate(NOTE))[0] is False, n)
        n0 = len(posts); await pg.click("#svcLater"); await pg.wait_for_timeout(800)
        check("Später: Karte weg, nichts gesendet", (await pg.evaluate(CARD))[0] is False and len([1 for u,d in posts[n0:] if u=="aktion"]) == 0)
        ctl({"landed":False,"gear":False}); await pg.wait_for_timeout(4500); ctl({"landed":True,"gear":True}); await pg.wait_for_timeout(4200)
        check("nach Abheben und neuer Landung fragt sie wieder", (await pg.evaluate(CARD))[0] is True)
        n0 = len(posts); await pg.click("#svcGo"); await pg.wait_for_timeout(800)
        sent = [json.loads(d) for u,d in posts[n0:] if u=="aktion"]
        check("mobiGlas öffnen sendet genau die Aktion mobiglas", len(sent)==1 and sent[0]["name"]=="mobiglas", sent)
        ctl({"landed":False,"gear":False}); await pg.wait_for_timeout(800)
        # Optik-Wechsel
        await pg.click("#bmenu"); await pg.wait_for_timeout(300); await pg.click("#llist [data-l=klassik]"); await pg.wait_for_timeout(3000)
        check("Wechsel zur klassischen Ansicht (Adresse /?ansicht, damit die Auswahl nicht noch einmal fragt)", pg.url.endswith(":8942/?ansicht") and await pg.evaluate("typeof view==='string' && !!document.getElementById('canvas')"), pg.url)
        await pg.goto("http://127.0.0.1:8942/"); await pg.wait_for_timeout(2500)
        check("Startadresse zeigt jetzt die klassische Ansicht", await pg.evaluate("!!document.getElementById('canvas')"), pg.url)
        await pg.click("#optBtn"); await pg.wait_for_timeout(500); await pg.click('#opt [data-o="look"][data-id="mfd"]'); await pg.wait_for_timeout(2500)
        check("zurück zur MFD-Ansicht", pg.url.endswith(":8942/?ansicht") and await pg.evaluate("typeof MFDS==='object' && MFDS.length>0"), pg.url)
        await pg.goto("http://127.0.0.1:8942/"); await pg.wait_for_timeout(1500)
        check("Startadresse bleibt bei MFD", pg.url.rstrip("/").endswith(":8942") and await pg.evaluate("typeof MFDS==='object' && MFDS.length>0"), pg.url)
        print("Fehler in der Seite:", errs if errs else "keine"); print("Ergebnis: %d von %d" % (ok, ok+bad))
        await b.close()
asyncio.run(main())
