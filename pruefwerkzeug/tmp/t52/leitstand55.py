"""5.5 und 5.6: Leitstand gegen das Test-Spiel. Prüft die Blätter (seit 5.6 ist jeder Reiter eines, die Raketen gehören zu Kampf),
die Warnung ohne Energie und alles, was 5.4 zusichert und auch im Leitstand gelten muss: Turret, Panzerung, Quantumsprung,
AFK-Erinnerung, Trading mit kaUEC/h und Flugzeiten.
Dazu: Keine Taste sendet von selbst, jeder Tipp sendet genau einen Befehl.
Vorher: FRISCH=1 MOCK=1 up52.sh. Was im Sprung bei schweigendem Spiel und nach einem Neustart gilt, prüft stabil/stabil.py."""
import asyncio, json, os, time
from playwright.async_api import async_playwright
U = "http://127.0.0.1:8942"; ok = bad = 0
BASIS = {"foot": False, "space": False, "landed": False, "gear": False, "cls": "DRAK_Cutlass_Black", "name": "Drake Cutlass Black", "role": "PILOT", "op": "FLIGHT", "mm": "SCM",
         "qt": "IDLE", "misl": 0, "hull": 0.72, "doors": "CLOSED", "lock": "LOCKED", "arm": True, "pwr": True, "pwr_wpn": True, "pwr_shd": True, "pwr_eng": True,
         "loc": ["Stanton", "microTech", "Port Tressler"], "bal": 1000000}
def ctl(**d):
    x = dict(BASIS); x.update(d); json.dump(x, open("/tmp/mock_ctl.json.tmp", "w")); os.replace("/tmp/mock_ctl.json.tmp", "/tmp/mock_ctl.json"); time.sleep(.7)
def check(n, c, i=""):
    global ok, bad; ok += bool(c); bad += not c; print(("  ok     " if c else "  FEHLER ") + n + ("" if c else "  " + str(i)[:500]), flush=True)
REITER = "auto sheet flight combat turret scan mining salvage refuel nav foot trade inv"
# Die Fenster der klassischen Ansicht, die auf dem Blatt eines Reiters als feste Felder stehen (leitstand.js, SEITEN)
BLATT = {"flight": "chk doors ifcs pil", "combat": "msl threat weap", "turret": "qt weap", "scan": "scan", "mining": "mine", "salvage": "salv", "refuel": "refuel", "nav": "fuel qt rec spec",
         "foot": "act char env log perf srv", "trade": "trf trl trp", "inv": "bpl flt"}
PRUEF = """([v,soll,nr])=>{const b=document.getElementById('lsB'),R=b.getBoundingClientRect(),ganz=['foot','trade','inv'].includes(v),G=[...b.querySelectorAll('.gast')].filter(e=>!e.hidden);
  const drin=e=>{const r=e.getBoundingClientRect();return r.width>60&&r.height>40&&r.left>=R.left-1&&r.top>=R.top-1&&r.right<=R.right+1&&r.bottom<=R.bottom+1};
  return {blatt:view===v&&document.body.classList.contains('blatt')&&b.dataset.s===v&&!editMode&&!!document.querySelector('#canvas #ls'),
    fenster:G.map(e=>e.id.slice(4)).sort().join(' ')===soll&&soll.split(' ').every(i=>MOUNTED.has(i)&&document.getElementById('lsG_'+i).contains(document.getElementById(i))),
    haupt:document.getElementById('lsSchema').hidden===ganz&&document.getElementById('lsMeld').hidden===ganz&&document.getElementById('lsKopf').checkVisibility()&&document.getElementById('lsTasten').checkVisibility(),
    drin:G.every(drin)&&document.getElementById('lsS').offsetHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1,nr:document.getElementById('lsBl').textContent===nr,
    ueber:G.filter(e=>[e.querySelector('.pnl'),e.querySelector('.pnl>.body')].some(p=>p&&(p.scrollHeight>p.clientHeight+2||p.scrollWidth>p.clientWidth+2))).map(e=>e.id)}}"""
KARTE = "i=>(e=>e.classList.contains('show')&&!!e.closest('#lsKarten')&&e.checkVisibility()&&(r=>r.width>200&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1)(e.getBoundingClientRect()))(document.getElementById(i))"
TASTEN = "['mm','vtol','shd','wpn'].map(k=>document.getElementById('lsK_'+k).checkVisibility()?1:0).join('')"
OPTIONEN = "Profil · Sprache · Ansicht · Fenster · Anordnung · Automatischer Wechsel · Darstellung · Hinweise · Verbindung und Demo · Programm · Discord · Updates · Info"
ROUTE = "HD.route({ware:'Gold',von:'A',vonSys:'Stanton',vonTerm:'A',nach:'B',nachSys:'Stanton',nachTerm:'B',kauf:1,verkauf:2,scu:1,invest:1,erloes:2,gewinn:1,rendite:100,gm:128,eta:18.42,flug:16.6,minuten:26.6,stunde:2,lager:1,bedarf:1,t:Date.now()})"
RAND = "document.documentElement.scrollWidth<=innerWidth+1"
# Fenster statt Blatt: Jedes Fenster der Ansicht muss auch wirklich dastehen (5.6.0 und 5.6.1 zeigten im Leitstand auf schmalen Geräten keines)
SICHT = "[...MOUNTED].every(id=>document.getElementById(id).checkVisibility())"
async def main():
    ctl()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"]); errs = []
        async def neu(url, w=1080, h=1920):
            c = await b.new_context(viewport={"width": w, "height": h}); g = await c.new_page(); g.sent = []
            g.on("pageerror", lambda e: errs.append(str(e)[:300])); g.on("request", lambda r: g.sent.append(r.post_data) if "/api/aktion" in r.url else None)
            await g.goto(U + url); await g.wait_for_timeout(3000); return g
        text = lambda g, i: g.evaluate("i=>(document.getElementById(i)||{}).textContent", i)
        g = await neu("/leitstand")

        # ---- Das Blatt
        check("/leitstand zeigt den Leitstand, Auto zeigt im Flug das Blatt", await g.evaluate("LOOK=='leitstand'&&view=='sheet'&&viewMode=='auto'&&!!document.querySelector('#canvas #ls')"), await g.evaluate("[LOOK,view,viewMode]"))
        check("meldet sich im Messprotokoll als leitstand", await g.evaluate("MESS.ansicht") == "leitstand")
        check("Blatt nennt Schiff, Ort und Modus", [await text(g, "lsName"), await text(g, "lsOrt"), await text(g, "lsModus")] == ["Drake Cutlass Black", "Port Tressler", "Flug"], [await text(g, "lsName"), await text(g, "lsOrt"), await text(g, "lsModus")])
        sicht = await g.evaluate("[...document.querySelectorAll('#lsLeiste .lt[data-v]')].filter(e=>!e.hidden).map(e=>e.dataset.v).join(' ')")  # „Interdiction“ steht nur auf Schiffen mit Gerät in der Leiste (geraete58.py)
        check("Reiterleiste des Blatts: alle Ansichten, nichts abgeschnitten, „Interdiction“ bleibt ohne Gerät verborgen", sicht == REITER and await g.evaluate("document.querySelector('#lsLeiste .lt[data-v=inter]').hidden") and await g.evaluate("(()=>{const t=document.querySelector('#ls .ltabs');return t.scrollWidth<=t.clientWidth+1})()"), sicht)
        check("Hochformat: ganzes Blatt ohne Rollen", await g.evaluate("document.getElementById('lsB').className=='hoch'&&!document.getElementById('ls').classList.contains('rollt')&&" + RAND))
        check("Panzerung ab Werk steht auf dem Blatt", "8.821 HP" in await g.evaluate("document.getElementById('lsRiss').textContent"))
        await g.screenshot(path="/tmp/shots/ls_blatt.png")

        # ---- Turret und Sprung (aus 5.4)
        for name, kw in [("Schütze, Modus Flug", dict(role="GUNNER", op="FLIGHT")), ("Pilot, Modus Turret", dict(role="PILOT", op="TURRET")), ("Schütze im Sprung", dict(role="GUNNER", op="TURRET", qt="TRAVELING"))]:
            ctl(); await g.wait_for_timeout(1800); zur = await g.evaluate("view"); ctl(**kw); await g.wait_for_timeout(2500)
            check("Turret: " + name, zur == "sheet" and await g.evaluate("view") == "turret", [zur, await g.evaluate("view")])
        check("Turret ohne Komponenten, Täuschkörper, Moduswahl", await g.evaluate("['comps','cms','opSeg','dmgLog','z_cool'].every(i=>getComputedStyle(document.getElementById(i)).display=='none')&&!['threat','ann','ifcs','doors'].some(i=>MOUNTED.has(i))"))
        check("Turret: Panzerung ab Werk und Reise", await text(g, "lsZrAr") == "8.821 HP" and await g.evaluate("/\\d:\\d\\d/.test(document.getElementById('qtEta').textContent)&&document.getElementById('rtTo').textContent=='ArcCorp'"))
        await g.screenshot(path="/tmp/shots/ls_turret.png")
        ctl(qt="TRAVELING", op="QUANTUM_NAVIGATION", mm="NAV", space=True); await g.wait_for_timeout(2500)
        check("Sprung: Auto zeigt Quantum mit Ankunftszeit und Ziel", await g.evaluate("view=='nav'&&/\\d:\\d\\d/.test(document.getElementById('qtEta').textContent)&&document.getElementById('rtTo').textContent=='ArcCorp'"), await g.evaluate("[view,document.getElementById('qtEta').textContent]"))
        ctl(); await g.wait_for_timeout(2500); check("nach dem Sprung wieder das Blatt", await g.evaluate("view") == "sheet")

        # ---- Warnung bei Bergbau und Bergung ohne Energie (neu in 5.5): zeigt nur an
        g.sent.clear(); ctl(op="MINING", pwr=False); await g.wait_for_timeout(2500)
        check("Bergbau ohne Kraftwerk: Fenster Bergbau warnt", await g.evaluate("view=='mining'&&(e=>e.checkVisibility()&&/Energie aus/.test(e.textContent))(document.getElementById('minePw'))"), await g.evaluate("[view,document.getElementById('minePw').textContent]"))
        await g.screenshot(path="/tmp/shots/ls_bergbau.png")
        await g.evaluate("pickView('sheet')"); await g.wait_for_timeout(1500)
        z = await g.evaluate("(()=>{const e=document.getElementById('lsMMs');return {t:e.textContent,k:e.className,ganz:e.scrollWidth<=e.clientWidth,rahmen:document.getElementById('lsKM').className,meld:document.getElementById('lsRiss').textContent}})()")
        check("Blatt: „Energie aus“ rot und ungekürzt am Modus, dazu die Meldung", z["t"] == "Energie aus" and " px" in z["k"] and z["ganz"] and z["rahmen"].endswith(" x") and "Bergbau ohne Strom" in z["meld"], z)
        await g.screenshot(path="/tmp/shots/ls_blatt_energie.png")
        await g.wait_for_timeout(6000); check("die Warnung sendet nichts von selbst", g.sent == [], g.sent)
        await g.evaluate("pickView('mining')"); await g.wait_for_timeout(800); await g.click("#minePw button"); await g.wait_for_timeout(1000)
        check("Taste der Warnung: ein Tipp, genau ein Befehl zum Einschalten", len(g.sent) == 1 and ("v_power_set_on" in g.sent[0] or '"v_power_toggle"' in g.sent[0]), g.sent)
        g.sent.clear(); ctl(op="SALVAGE", pwr_wpn=False); await g.evaluate("pickView('auto')"); await g.wait_for_timeout(2500)
        check("Bergung ohne Waffenenergie: Fenster Bergung warnt", await g.evaluate("view=='salvage'&&(e=>e.checkVisibility()&&/Waffenenergie aus|Waffen aus/.test(e.textContent))(document.getElementById('salvPw'))"), await g.evaluate("[view,document.getElementById('salvPw').textContent]"))
        await g.evaluate("pickView('sheet')"); await g.wait_for_timeout(1500)
        z = await g.evaluate("(()=>{const e=document.getElementById('lsMMs');return {t:e.textContent,k:e.className,ganz:e.scrollWidth<=e.clientWidth,rahmen:document.getElementById('lsKM').className}})()")
        check("Blatt: „Waffen aus“ gelb und ungekürzt", z["t"] == "Waffen aus" and " pw" in z["k"] and z["ganz"] and z["rahmen"].endswith(" w"), z)
        ctl(op="MINING"); await g.wait_for_timeout(2500)
        check("mit Energie keine Warnung", await g.evaluate("!document.getElementById('minePw').checkVisibility()&&!/ p[xw]/.test(document.getElementById('lsMMs').className)"))
        # abschaltbar, und die Einstellung gehört dem Leitstand allein
        ctl(op="MINING", pwr=False); await g.wait_for_timeout(2000); await g.evaluate("pickView('sheet')"); await g.wait_for_timeout(800)
        await g.click("#lsMenu"); await g.wait_for_timeout(800)
        check("Knopf im Blatt öffnet die Optionen, Abschnitte in der gemeinsamen Reihenfolge", await g.evaluate("document.getElementById('opt').classList.contains('show')") and await g.evaluate("[...document.querySelectorAll('#optBody h4')].filter(e=>e.checkVisibility()).map(e=>e.textContent.trim()).join(' · ')") == OPTIONEN, await g.evaluate("[...document.querySelectorAll('#optBody h4')].filter(e=>e.checkVisibility()).map(e=>e.textContent.trim()).join(' · ')"))
        check("Optionen: Die Blätter sind fest, kein Ausblenden und kein Verschieben", await g.evaluate("!document.querySelector('#optBody [data-o=vis],#optBody [data-o=edit],#optBody [data-o=autoarr]')&&/jeder Reiter ein festes Blatt/.test(document.getElementById('optBody').textContent)"))
        await g.click("[data-o=cfg][data-id=pwWarn]"); await g.wait_for_timeout(1500)
        check("Warnung abgeschaltet: nichts mehr zu sehen", await g.evaluate("CFG.pwWarn===0&&!/ p[xw]/.test(document.getElementById('lsMMs').className)&&!document.getElementById('minePw').checkVisibility()"))
        check("Einstellung steht nur beim Leitstand", await g.evaluate("PROF.d.leitstand.cfg.pwWarn===0&&!(PROF.d.klassik&&PROF.d.klassik.cfg&&'pwWarn' in PROF.d.klassik.cfg)"), await g.evaluate("JSON.stringify([PROF.d.leitstand,PROF.d.klassik]).slice(0,400)"))
        await g.click("[data-o=cfg][data-id=pwWarn]"); await g.wait_for_timeout(800); await g.evaluate("closeOpt()"); await g.wait_for_timeout(900)
        ctl(); await g.wait_for_timeout(2500)

        # ---- Tasten des Blatts: ein Tipp, ein Befehl. Der Hauptschalter schaltet nur mit Halten aus.
        g.sent.clear(); await g.click('#lsTasten [data-act="v_lights"]'); await g.wait_for_timeout(900)
        check("Taste Licht: genau ein Befehl", len(g.sent) == 1 and "v_lights" in g.sent[0], g.sent)
        g.sent.clear(); await g.click("#lsQ0b"); await g.wait_for_timeout(900)
        check("Hauptschalter bei laufendem Kraftwerk: kurzer Tipp sendet nichts", g.sent == [], g.sent)
        await g.hover("#lsQ0b"); await g.mouse.down(); await g.wait_for_timeout(1900); await g.mouse.up(); await g.wait_for_timeout(900)
        check("Hauptschalter gehalten: genau ein Befehl, als bestätigt", len(g.sent) == 1 and "v_power_toggle" in g.sent[0] and '"confirm":true' in g.sent[0], g.sent)
        g.sent.clear(); ctl(pwr=False); await g.wait_for_timeout(2500); await g.click("#lsQ0b"); await g.wait_for_timeout(900)
        check("Hauptschalter bei stehendem Kraftwerk: ein Tipp schaltet ein", len(g.sent) == 1 and "v_power_toggle" in g.sent[0], g.sent)
        ctl(); await g.wait_for_timeout(2500); g.sent.clear()
        await g.click("#lsSperre"); await g.wait_for_timeout(500); gesperrt = await g.evaluate("controlsLocked"); await g.click('#lsTasten [data-act="v_lights"]', force=True); await g.wait_for_timeout(900)
        check("Sperre im Blatt: Tasten senden nichts", gesperrt and g.sent == [], [gesperrt, g.sent]); await g.click("#lsSperre"); await g.wait_for_timeout(500)
        ctl(misl=2); await g.wait_for_timeout(2500)
        check("Rakete im Anflug: Blatt meldet es", await g.evaluate("view=='sheet'&&/Rakete im Anflug/.test(document.getElementById('lsRiss').textContent)&&document.body.classList.contains('mslOn')"), await g.evaluate("document.getElementById('lsRiss').textContent.slice(0,300)"))
        ctl(); await g.wait_for_timeout(2500)

        # ---- AFK-Erinnerung (aus 5.4) über dem Blatt
        g.sent.clear(); await g.evaluate("AFK.seit-=9*60000"); await g.wait_for_timeout(1500); check("AFK: ab Werk aus, keine Karte", await g.evaluate("!AFK.c.an&&!document.getElementById('afk')"))
        await g.evaluate("AFK.setze({an:true})"); await g.wait_for_timeout(1500); await g.evaluate("AFK.seit-=7*60000"); await g.wait_for_timeout(1500); check("AFK: nach 7 min noch nicht", not await g.evaluate("AFK.offen"))
        await g.evaluate("AFK.seit-=60000"); await g.wait_for_timeout(1500)
        check("AFK: nach 8 min Karte über dem Blatt, im Stil des Leitstands", await g.evaluate("(()=>{const e=document.getElementById('afk');if(!AFK.offen||!e||e.hidden)return false;const r=e.getBoundingClientRect();return view=='sheet'&&e.contains(document.elementFromPoint(r.left+r.width/2,r.top+8))&&/B612/.test(getComputedStyle(e).fontFamily)})()")); await g.screenshot(path="/tmp/shots/ls_afk.png")
        await g.evaluate("AFK.seit-=60*60000"); await g.wait_for_timeout(2500); check("AFK: ohne Tipp wird nichts gesendet", g.sent == [], g.sent)
        await g.click("#afk button.hp"); await g.wait_for_timeout(1500); check("AFK: ein Tipp, genau ein Ping, Karte weg", len(g.sent) == 1 and "v_invoke_ping" in g.sent[0] and not await g.evaluate("AFK.offen"), g.sent)
        await g.evaluate("AFK.seit-=9*60000"); await g.wait_for_timeout(1500); await g.click("#afk button:not(.hp)"); await g.wait_for_timeout(1200); check("AFK: Bin da sendet nichts", len(g.sent) == 1 and not await g.evaluate("AFK.offen"))
        ctl(foot=True); await g.wait_for_timeout(1500); g.sent.clear(); await g.evaluate("AFK.seit-=9*60000"); await g.wait_for_timeout(1500); await g.click("#afk button.hp"); await g.wait_for_timeout(800); check("AFK: zu Fuß Winken", len(g.sent) == 1 and "emote_wave" in g.sent[0], g.sent); ctl(); await g.wait_for_timeout(1500)
        await g.evaluate("AFK.setze({an:false,min:8})"); await g.wait_for_timeout(600)
        await g.evaluate("pickView('sheet')"); await g.wait_for_timeout(600); await g.click("#lsMenu"); await g.wait_for_timeout(800); await g.click("[data-o=afk][data-id=an]"); check("AFK: Schalter in den Optionen", await g.evaluate("AFK.c.an")); await g.fill("#optAfk", "12"); await g.press("#optAfk", "Tab"); check("AFK: Minuten", await g.evaluate("AFK.c.min") == 12)
        await g.click("[data-o=afk][data-id=an]"); await g.evaluate("closeOpt()"); await g.wait_for_timeout(900)

        # ---- Trading (aus 5.3 und 5.4): kaUEC/h, Flugzeiten, Finanzen
        await g.evaluate("pickView('auto')"); await g.wait_for_timeout(900); await g.evaluate("HD.setDemo(true)"); await g.click('#lsLeiste .lt[data-v="trade"]'); await g.wait_for_timeout(2500); await g.screenshot(path="/tmp/shots/ls_trading.png")
        t = await g.evaluate("[...document.querySelectorAll('body *')].filter(e=>!e.children.length&&/^(SCRIPT|STYLE)$/.test(e.tagName)==false).map(e=>e.textContent).join('\\n')")
        check("Reiter Trading im Blatt öffnet die Handelsfenster", await g.evaluate("view") == "trade" and await g.evaluate("['trp','trl','trf'].every(i=>MOUNTED.has(i))"), await g.evaluate("[view,[...MOUNTED].join(',')]"))
        check("Trading: Routen mit kaUEC/h", await g.evaluate("/≈ [\\d.,]+ kaUEC\\/h/.test(document.getElementById('canvas').innerText)"))
        check("Trading: Missionen ohne Fragezeichen, Sonstige Ausgaben mit", "Missionen" in t and "Missionen ?" not in t and "Sonstige Ausgaben ?" in t)
        await g.evaluate(ROUTE); await g.wait_for_timeout(600); t = await g.evaluate("document.body.innerText")
        check("Trading: ETA laut UEX neben der eigenen Flugzeit", "ETA laut UEX" in t and "Flugzeit hin und zurück" in t)
        check("Trading: Dialog im Stil des Leitstands, nichts läuft über", await g.evaluate("(()=>{const d=document.getElementById('hdlg');return d.open&&/B612/.test(getComputedStyle(d).fontFamily)&&![...d.querySelectorAll('*')].some(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX!='visible')})()")); await g.screenshot(path="/tmp/shots/ls_route.png")
        await g.keyboard.press("Escape"); await g.wait_for_timeout(400); await g.evaluate("HD.setDemo(false)"); await g.evaluate("pickView('auto')"); await g.wait_for_timeout(900)

        # ---- Jeder Reiter ist ein Blatt (neu in 5.6): links die Hauptanzeige, rechts die Felder des Reiters; Zu Fuß, Trading, Inventar über das ganze Blatt
        for lage, w, h in (("Hochformat", 1080, 1920), ("Querformat", 1920, 1080)):
            q = g if w < h else await neu("/leitstand", w, h); schlecht = []
            for i, (v, soll) in enumerate(BLATT.items()):
                await q.evaluate("v=>pickView(v)", v); await q.wait_for_timeout(1200); z = await q.evaluate(PRUEF, [v, soll, f"{i + 2} / 12"])
                if z["ueber"] or not all(z[k] for k in ("blatt", "fenster", "haupt", "drin", "nr")): schlecht.append([v, z])
            check(lage + ": Flug bis Inventar sind feste Blätter mit ihren Feldern, nichts läuft über", not schlecht, schlecht)
            if q is not g: await q.close()
        await g.evaluate("setEdit(true)"); await g.wait_for_timeout(500)
        check("Die Blätter sind fest: Der Bearbeiten-Modus bleibt aus, ein Hinweis sagt es", await g.evaluate("!editMode&&/Die Blätter sind fest/.test(document.getElementById('toasts').textContent)"), await g.evaluate("document.getElementById('toasts').textContent"))
        # Raketen gehören zu Kampf: kein eigener Reiter mehr, im Raketenmodus zeigt Auto das Blatt Kampf
        ctl(op="MISSILE"); await g.evaluate("pickView('auto')"); await g.wait_for_timeout(2500)
        check("Raketenmodus im Spiel: Auto zeigt das Blatt Kampf, das Feld Raketen steht dort", await g.evaluate("view=='combat'&&document.body.classList.contains('blatt')&&MOUNTED.has('msl')&&document.getElementById('mslNote').textContent=='Raketenmodus aktiv'"), await g.evaluate("[view,document.getElementById('mslNote').textContent]"))
        q = await neu("/leitstand?view=missile"); check("alte Adresse ?view=missile öffnet Kampf", await q.evaluate("view") == "combat", await q.evaluate("view")); await q.close(); ctl(); await g.wait_for_timeout(2500)
        # Tasten und Knöpfe der Felder: ein Tipp, ein Befehl; Gefährliches nur mit Halten; die Sperre gilt überall
        await g.evaluate("pickView('flight')"); await g.wait_for_timeout(900); a = await g.evaluate(TASTEN); g.sent.clear(); await g.click("#lsK_vtol"); await g.wait_for_timeout(900)
        check("Blatt Flug: Tasten Flugmodus und VTOL, ein Tipp sendet genau einen Befehl", a == "1100" and len(g.sent) == 1 and "v_vtol_toggle" in g.sent[0], [a, g.sent])
        g.sent.clear(); await g.click('#cmds [data-act="v_flightready"]'); await g.wait_for_timeout(900)
        check("Knopf in einem Feld des Blatts: ein Tipp, genau ein Befehl", len(g.sent) == 1 and "v_flightready" in g.sent[0], g.sent)
        g.sent.clear(); await g.click('#cmds [data-act="v_eject"]'); await g.wait_for_timeout(900); check("Schleudersitz im Feld: ein kurzer Tipp sendet nichts", g.sent == [], g.sent)
        await g.click("#lsSperre"); await g.wait_for_timeout(500); await g.click('#cmds [data-act="v_flightready"]', force=True); await g.wait_for_timeout(900)
        check("Sperre gilt auch für die Felder", await g.evaluate("controlsLocked") and g.sent == [], g.sent); await g.click("#lsSperre"); await g.wait_for_timeout(500)
        await g.evaluate("pickView('combat')"); await g.wait_for_timeout(900); check("übrige Blätter: Tasten Schilde und Waffen statt Flugmodus und VTOL", await g.evaluate(TASTEN) == "0011", await g.evaluate(TASTEN))
        # Karten über dem Blatt: Nachfrage nach der Landung und Abwehrhinweis (in der klassischen Ansicht über den Instrumenten)
        await g.evaluate("CFG.svc='immer';pickView('flight')"); ctl(landed=True, gear=True); await g.wait_for_timeout(4500); g.sent.clear(); da = await g.evaluate(KARTE, "svc"); await g.click("#svcGo"); await g.wait_for_timeout(900)
        check("Gelandet: Die Nachfrage „Wartung?“ liegt über dem Blatt, ein Tipp sendet genau einen Befehl (mobiGlas)", da and len(g.sent) == 1 and "mobiglas" in g.sent[0].lower(), [da, g.sent]); await g.screenshot(path="/tmp/shots/ls_wartung.png")
        await g.click("#svcLater"); await g.wait_for_timeout(600); check("„Später“ nimmt die Nachfrage weg", not await g.evaluate("document.getElementById('svc').classList.contains('show')"))
        g.sent.clear(); ctl(misl=2, space=True); await g.wait_for_timeout(3000); check("Rakete im Anflug: Abwehrhinweis über dem Blatt Flug, gesendet wird nichts", await g.evaluate(KARTE, "thrCard") and g.sent == [], g.sent); await g.screenshot(path="/tmp/shots/ls_abwehr.png")
        await g.evaluate("pickView('combat')"); await g.wait_for_timeout(1500)
        check("Blatt Kampf: Das Feld Raketenabwehr sagt es selbst, keine Karte", await g.evaluate("!document.getElementById('thrCard').classList.contains('show')&&document.getElementById('thrState').textContent=='Rakete im Anflug'"))
        # Wird das Fenster schmal, stehen die Fenster untereinander und die Karten liegen wieder über den Instrumenten; wird es breit, steht wieder das Blatt
        await g.set_viewport_size({"width": 560, "height": 900}); await g.wait_for_timeout(1500)
        check("schmal gezogen: Fenster statt Blatt, Karte über den Instrumenten", await g.evaluate("view=='combat'&&!document.body.classList.contains('blatt')&&!document.querySelector('#canvas #ls')&&MOUNTED.has('hero')&&MOUNTED.has('msl')&&!!document.getElementById('thrCard').closest('#stage')&&!!document.getElementById('svc').closest('#stage')&&" + SICHT + "&&" + RAND), await g.evaluate("[view,document.body.className,[...MOUNTED].join(' ')]"))
        await g.set_viewport_size({"width": 1080, "height": 1920}); await g.wait_for_timeout(1500)
        check("wieder breit: wieder das Blatt", await g.evaluate("document.body.classList.contains('blatt')&&!!document.querySelector('#canvas #ls')&&!!document.getElementById('msl').closest('#lsG_msl')"))
        await g.evaluate("CFG.svc='zone';pickView('auto')"); ctl(); await g.wait_for_timeout(2500)

        # ---- Formate
        q = await neu("/leitstand", 1920, 1080); check("Querformat 1920 x 1080: Blatt quer, ganz zu sehen", await q.evaluate("view=='sheet'&&document.getElementById('lsB').className=='quer'&&!document.getElementById('ls').classList.contains('rollt')&&" + RAND)); await q.screenshot(path="/tmp/shots/ls_quer.png"); await q.close()
        q = await neu("/leitstand", 1280, 800); check("Tablet 1280 x 800: Blatt in voller Breite, die Seite rollt", await q.evaluate("view=='sheet'&&document.getElementById('ls').classList.contains('rollt')&&" + RAND))
        await q.evaluate("CFG.blattGanz=1;LS.passe()"); await q.wait_for_timeout(500); check("mit „Blatt immer ganz zeigen“ rollt nichts", await q.evaluate("!document.getElementById('ls').classList.contains('rollt')&&document.getElementById('lsS').offsetHeight<=innerHeight+1")); await q.screenshot(path="/tmp/shots/ls_tablet.png"); await q.close()
        q = await neu("/leitstand", 390, 844); check("Handy: Auto zeigt statt des Blatts die Fenster, nichts ragt über den Rand", await q.evaluate("view=='flight'&&viewMode=='auto'&&!document.querySelector('#canvas #ls')&&MOUNTED.has('hero')&&" + SICHT + "&&" + RAND), await q.evaluate("[view,viewMode,document.documentElement.scrollWidth,innerWidth]")); await q.screenshot(path="/tmp/shots/ls_handy.png")
        await q.evaluate("pickView('combat')"); await q.wait_for_timeout(900); check("Handy: Kampf zeigt die Fenster untereinander, mit den Raketen", await q.evaluate("view=='combat'&&!document.body.classList.contains('blatt')&&MOUNTED.has('hero')&&MOUNTED.has('msl')&&" + SICHT + "&&" + RAND), await q.evaluate("[view,[...MOUNTED].join(' ')]")); await q.close()
        q = await neu("/leitstand", 1000, 700); await q.evaluate("pickView('trade')"); await q.wait_for_timeout(1500); z = await q.evaluate(PRUEF, ["trade", BLATT["trade"], "11 / 12"])
        check("kleines Tablet 1000 x 700: Trading als Blatt in voller Breite, die Seite rollt", z["blatt"] and z["fenster"] and not z["ueber"] and await q.evaluate("document.getElementById('ls').classList.contains('rollt')&&" + RAND), z); await q.close()

        # ---- Ansicht wechseln, Einstellungen bleiben getrennt
        await g.evaluate("pickView('sheet')"); await g.wait_for_timeout(600); await g.click("#lsMenu"); await g.wait_for_timeout(800)
        await g.click("[data-o=cfg][data-id=tabAct]"); await g.wait_for_timeout(1200); gesetzt = await g.evaluate("CFG.tabAct")
        await g.click("[data-o=look][data-id=klassik]"); await g.wait_for_timeout(3500)
        check("Optionen, Ansicht: Wechsel zur klassischen Ansicht", await g.evaluate("LOOK=='klassik'&&!document.getElementById('ls')&&PROF.d.look=='klassik'"), await g.evaluate("[LOOK,PROF.d.look,location.pathname+location.search]"))
        check("ein Schalter des Leitstands gilt in der klassischen Ansicht nicht", gesetzt == 1 and await g.evaluate("CFG.tabAct") != 1, [gesetzt, await g.evaluate("CFG.tabAct")])
        await g.evaluate("openOpt()"); await g.wait_for_timeout(800); await g.click("[data-o=look][data-id=leitstand]"); await g.wait_for_timeout(3500)
        check("und zurück zum Leitstand, mit seinem Schalter", await g.evaluate("LOOK=='leitstand'&&view=='sheet'&&PROF.d.look=='leitstand'&&CFG.tabAct===1"), await g.evaluate("[LOOK,view,PROF.d.look,CFG.tabAct]"))
        check("keine Skriptfehler", not errs, errs); ctl(); await b.close()
    print(ok, "ok", bad, "Fehler")
asyncio.run(main())
