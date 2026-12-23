"""Prüft Standardansicht, Turret-Ansicht, Panzerung, Rundreise-Rechnung und AFK-Erinnerung gegen das Test-Spiel.
Vorher: FRISCH=1 MOCK=1 up52.sh. Das Test-Spiel muss "role" kennen (siehe mock_game3.py daneben)."""
import asyncio, json, time, os
from playwright.async_api import async_playwright
U="http://127.0.0.1:8942"; ok=bad=0
def ctl(**d): open('/tmp/mock_ctl.json','w').write(json.dumps(d)); time.sleep(.7)
def check(n,c,i=""):
    global ok,bad; ok+=bool(c); bad+=not c; print(("  ok     " if c else "  FEHLER ")+n+("" if c else "  "+str(i)[:400]),flush=True)
async def main():
    ctl(foot=False,landed=False,cls="DRAK_Cutlass_Black",name="Drake Cutlass Black",role="PILOT",op="FLIGHT",qt="IDLE",loc=["Stanton","microTech","Port Tressler"],bal=1000000)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-proxy-server"]); errs=[]
        async def neu(url,w=1080,h=1920):
            c=await b.new_context(viewport={"width":w,"height":h}); g=await c.new_page(); g.sent=[]
            g.on("pageerror",lambda e:errs.append(str(e)[:300])); g.on("request",lambda r:g.sent.append(r.post_data) if "/api/aktion" in r.url else None)
            await g.goto(U+url); await g.wait_for_timeout(3000); return g
        g=await neu("/"); check("leeres Profil: / zeigt Klassik", await g.evaluate("!!document.getElementById('canvas')"))
        check("Reiter passen auf 1080", await g.evaluate("[...document.querySelectorAll('.mt span')].every(e=>e.scrollWidth<=e.clientWidth)"), await g.evaluate("[...document.querySelectorAll('.mt span')].filter(e=>e.scrollWidth>e.clientWidth).map(e=>e.textContent)"))
        check("Auto im Pilotensitz: Flug", await g.evaluate("view")=="flight"); check("Panzerung ab Werk (Klassik)", await g.evaluate("document.getElementById('armor').textContent")=="Panzerung ab Werk 8.821 HP")
        check("Komponenten im Flug weiter da", await g.evaluate("getComputedStyle(document.getElementById('comps')).display!='none'"))
        m=await neu("/?mfd"); check("/?mfd zeigt MFD", await m.evaluate("typeof MFDS=='object'&&!document.getElementById('canvas')"))
        for name,kw in [("Schütze, Modus Flug",dict(role="GUNNER",op="FLIGHT")),("Pilot, Modus Turret",dict(role="PILOT",op="TURRET")),("Schütze im Sprung",dict(role="GUNNER",op="TURRET",qt="TRAVELING"))]:
            ctl(role="PILOT",op="FLIGHT",qt="IDLE"); await g.wait_for_timeout(1800); ctl(**kw); await g.wait_for_timeout(2500)
            check("Klassik Turret: "+name, await g.evaluate("view")=="turret"); check("MFD Turret: "+name, await m.evaluate("ST.mode")=="TURRET")
        check("Turret ohne Komponenten, Täuschkörper, Moduswahl", await g.evaluate("['comps','cms','opSeg','dmgLog','z_cool'].every(i=>getComputedStyle(document.getElementById(i)).display=='none')&&!['threat','ann','ifcs','doors'].some(i=>MOUNTED.has(i))"))
        check("Reise in Klassik", await g.evaluate("/\\d:\\d\\d/.test(document.getElementById('qtEta').textContent)&&document.getElementById('rtTo').textContent=='ArcCorp'"))
        t=await m.evaluate("MFDS[0].el.textContent"); check("MFD-Seite TURRET", all(x in t for x in ["TURRET","ArcCorp","IM SPRUNG","PANZERUNG","8.821 HP","SCHILD","RUMPF"]) and "Decoy" not in t, t)
        check("MFD ohne SYSTEME und ABWEHR", await m.evaluate("!SETS.TURRET.includes('sys')&&!SETS.TURRET.includes('abwehr')"))
        await g.wait_for_timeout(5000); await g.screenshot(path="/tmp/shots/live_k.png"); await m.screenshot(path="/tmp/shots/live_m.png")
        f=await neu("/klassik",420,860); await f.screenshot(path="/tmp/shots/live_handy.png"); check("Handy: keine Breite über Rand", await f.evaluate("document.documentElement.scrollWidth<=innerWidth+1")); await f.close()
        ctl(role="PILOT",op="FLIGHT",qt="IDLE"); await g.wait_for_timeout(2000)
        # AFK
        for n,x in (("Klassik",g),("MFD",m)):
            x.sent.clear(); alt="AFK.seit-=9*60000"
            await x.evaluate(alt); await x.wait_for_timeout(1500); check(n+": ab Werk aus, keine Karte", await x.evaluate("!AFK.c.an&&!document.getElementById('afk')"))
            await x.evaluate("AFK.setze({an:true})"); await x.wait_for_timeout(1500); await x.evaluate("AFK.seit-=7*60000"); await x.wait_for_timeout(1500); check(n+": nach 7 min noch nicht", not await x.evaluate("AFK.offen"))
            await x.evaluate("AFK.seit-=60000"); await x.wait_for_timeout(1500); check(n+": nach 8 min Karte", await x.evaluate("AFK.offen&&!document.getElementById('afk').hidden")); await x.screenshot(path=f"/tmp/shots/afk_{n}.png")
            await x.evaluate("AFK.seit-=60*60000"); await x.wait_for_timeout(2500); check(n+": ohne Tipp wird nichts gesendet", x.sent==[], x.sent)
            await x.click("#afk button.hp"); await x.wait_for_timeout(1500); check(n+": ein Tipp, genau ein Ping, Karte weg", len(x.sent)==1 and "v_invoke_ping" in x.sent[0] and not await x.evaluate("AFK.offen"), x.sent)
            await x.evaluate("AFK.seit-=9*60000"); await x.wait_for_timeout(1500); await x.click("#afk button:not(.hp)"); await x.wait_for_timeout(1200); check(n+": Bin da sendet nichts", len(x.sent)==1 and not await x.evaluate("AFK.offen"))
            await x.evaluate("AFK.seit-=7.5*60000"); ctl(op="SCANNING"); await x.wait_for_timeout(1500); check(n+": eigene Eingabe setzt die Zeit zurück", await x.evaluate("Date.now()-AFK.seit<5000")); ctl(op="FLIGHT"); await x.wait_for_timeout(1500)
            ctl(foot=True); await x.wait_for_timeout(1500); x.sent.clear(); await x.evaluate("AFK.seit-=9*60000"); await x.wait_for_timeout(1500); await x.click("#afk button.hp"); await x.wait_for_timeout(800); check(n+": zu Fuß Winken", len(x.sent)==1 and "emote_wave" in x.sent[0], x.sent); ctl(foot=False); await x.wait_for_timeout(1500)
            await x.evaluate("AFK.setze({an:false,min:999})"); check(n+": Grenze 60 min", await x.evaluate("AFK.c.min")==60); await x.evaluate("AFK.setze({min:8})"); await x.wait_for_timeout(800)
        # Schalter in den Menüs
        await g.evaluate("openOpt()"); await g.wait_for_timeout(800); await g.click("[data-o=afk][data-id=an]"); check("Klassik: Schalter in den Optionen", await g.evaluate("AFK.c.an")); await g.fill("#optAfk","12"); await g.press("#optAfk","Tab"); check("Klassik: Minuten", await g.evaluate("AFK.c.min")==12)
        await g.evaluate("document.getElementById('optAfk').scrollIntoView({block:'center'})"); await g.screenshot(path="/tmp/shots/opt.png"); await g.evaluate("closeOpt()"); await g.wait_for_timeout(900); await m.wait_for_timeout(2500)
        await m.click("#bmenu"); check("MFD übernimmt Schalter aus dem Profil", await m.is_checked("#oafk") and await m.input_value("#oafkm")=="12"); await m.uncheck("#oafk"); check("MFD: aus", not await m.evaluate("AFK.c.an")); await m.screenshot(path="/tmp/shots/menu.png")
        # altes Profil mit 15 Minuten je Fahrt
        await g.close(); await m.close(); g=await neu("/klassik")
        await g.evaluate("PROF.d.handel={minuten:15,sort:'stunde'};PROF.save()"); await g.wait_for_timeout(900); await g.reload(); await g.wait_for_timeout(2500)
        check("altes Profil: 10 min Ladezeit, minuten weg", await g.evaluate("HD.f.lade==10&&!('minuten' in HD.f)&&HD.f.sort=='stunde'"))
        # Finanzen: Missionen ohne Fragezeichen; Einzelheiten einer Route mit der ETA von UEX (Beispieldaten)
        for n,x in (("Klassik",await neu("/klassik")),("MFD",await neu("/?mfd"))):
            await x.evaluate("HD.setDemo(true)"); await x.click('[data-v="trade"]' if n=="Klassik" else '#modes >> text=Trading'); await x.wait_for_timeout(2500); await x.screenshot(path=f"/tmp/shots/trade_{n}.png")
            t=await x.evaluate("[...document.querySelectorAll('body *')].filter(e=>!e.children.length&&/^(SCRIPT|STYLE)$/.test(e.tagName)==false).map(e=>e.textContent).join('\\n')")
            check(n+": Missionen ohne Fragezeichen, Sonstige Ausgaben mit", "Missionen" in t and "Missionen ?" not in t and "Sonstige Ausgaben ?" in t)
            await x.evaluate("HD.route({ware:'Gold',von:'A',vonSys:'Stanton',vonTerm:'A',nach:'B',nachSys:'Stanton',nachTerm:'B',kauf:1,verkauf:2,scu:1,invest:1,erloes:2,gewinn:1,rendite:100,gm:128,eta:18.42,flug:16.6,minuten:26.6,stunde:2,lager:1,bedarf:1,t:Date.now()})"); await x.wait_for_timeout(600)
            t=await x.evaluate("document.body.innerText"); check(n+": ETA laut UEX neben der eigenen Flugzeit", "ETA laut UEX" in t and "Flugzeit hin und zurück" in t); await x.screenshot(path=f"/tmp/shots/route_{n}.png"); await x.close()
        # Wahl MFD bleibt
        await g.evaluate("PROF.d.look='mfd';PROF.save();PROF.go()"); await g.wait_for_timeout(3000); check("wer MFD wählt, bekommt MFD unter /", await g.evaluate("!document.getElementById('canvas')"))
        await g.evaluate("document.querySelector('#llist [data-l=klassik]').click()"); await g.wait_for_timeout(3000); check("und zurück auf Klassik", await g.evaluate("!!document.getElementById('canvas')"))
        check("keine Skriptfehler", not errs, errs); await b.close()
    print(ok,"ok",bad,"Fehler")
asyncio.run(main())
