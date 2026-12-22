"""Laufzeit-Sammlung: alle Texte, die durch die Übersetzung laufen und (noch) keinen Eintrag haben.
Die ausgelieferten Seiten bleiben unverändert; für die Sammlung bekommt eine Kopie einen Zähler.
Aufruf: sammeln.py AUSGABE.json   (das Programm muss laufen; die Sprache wird auf Englisch gestellt und danach zurück)"""
import asyncio, json, sys, os, time, urllib.request
from playwright.async_api import async_playwright
OUT = sys.argv[1]
SRC = "/home/claude/sc5/bridge/assets/ui/"; DST = "/tmp/sc5run/ui/"
HOOK_A = "  if (e === undefined) e = s;\n  if (TCACHE.size > 5000) TCACHE.clear();"
HOOK_B = "  if (e === undefined) { e = s; (window.__miss || (window.__miss = new Set())).add(s); }\n  if (TCACHE.size > 5000) TCACHE.clear();"
def variant(on):
    os.makedirs(DST, exist_ok=True)
    for f in ("index.html", "klassik.html"):
        if not on:
            if os.path.exists(DST + f): os.remove(DST + f)
            continue
        s = open(SRC + f, encoding="utf-8").read(); assert s.count(HOOK_A) == 1, f
        open(DST + f, "w", encoding="utf-8").write(s.replace(HOOK_A, HOOK_B))
def post(path, body):
    r = urllib.request.Request("http://127.0.0.1:8942" + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}); return urllib.request.urlopen(r).read()
def ctl(d):
    while os.path.exists('/tmp/mock_ctl.json'): time.sleep(0.05)
    open('/tmp/mock_ctl.json','w').write(json.dumps(d))
BASE = {"foot":False,"space":False,"op":"FLIGHT","qt":"IDLE","misl":0,"landed":False,"gear":False,"cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black","doors":"CLOSED","lock":"LOCKED","arm":True,"hull":0.72,"loc":None,"ctr":0}
LAGEN = [
  ("Flug Cutlass", {}),
  ("Kampf im Sprung mit Raketenwarnung", {"space":True,"qt":"TRAVELING","misl":2,"op":"COMBAT","ctr":1}),
  ("Raketenmodus, Rakete erfasst", {"op":"MISSILE","misl":1,"cls":"AEGS_Gladius","name":"Aegis Gladius"}),
  ("freier Raum, Ausrichten", {"space":True,"qt":"ALIGNING","op":"QUANTUM_NAVIGATION"}),
  ("Abkühlen", {"space":True,"qt":"COOLDOWN"}),
  ("MOLE gelandet, Türen offen", {"landed":True,"gear":True,"op":"MINING","cls":"ARGO_MOLE","name":"ARGO MOLE","doors":"OPENED","lock":"UNLOCKED"}),
  ("Prospector Bergbau", {"op":"MINING","cls":"MISC_Prospector","name":"MISC Prospector"}),
  ("Vulture Bergung", {"op":"SALVAGE","cls":"DRAK_Vulture","name":"Drake Vulture"}),
  ("Starfarer Tanken", {"op":"REFUEL","cls":"MISC_Starfarer","name":"MISC Starfarer"}),
  ("Scan", {"op":"SCANNING"}),
  ("Geschützturm", {"op":"TURRET"}),
  ("unbekanntes Schiff, Schilde aus", {"cls":"XXXX_Unbekannt","name":"Unbekannt"}),
  ("Wildnis gelandet", {"landed":True,"gear":True,"arm":False,"loc":["Stanton","Daymar"]}),
  ("zu Fuß", {"foot":True}),
]
async def main():
    variant(True); post("/api/sprache", {"s": "en"}); res = {"mfd": set(), "klassik": set()}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width":2160,"height":3840}, device_scale_factor=0.5, locale="en-GB")
        errs = []
        async def grab(pg, key):
            res[key] |= set(await pg.evaluate("[...(window.__miss||[])]"))
        # ------------------------------------------------ MFD
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append("MFD " + str(e)[:300]))
        ctl(BASE); await pg.goto("http://127.0.0.1:8942/?mfd"); await pg.wait_for_timeout(2500)
        print("MFD Sprache", await pg.evaluate("[LANG, typeof window.__miss]"))
        n = await pg.evaluate("ORDER.length")
        for name, d in LAGEN:
            st = dict(BASE); st.update(d); ctl(st); await pg.wait_for_timeout(4200 if d.get("landed") else 2200)
            for part in range(0, n, 12):
                await pg.evaluate("(a)=>{const ids=ORDER.slice(a,a+12), o={}; ids.forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);}", part)
                await pg.wait_for_timeout(1200)
            await grab(pg, "mfd"); print("  MFD", name, len(res["mfd"]), flush=True)
        ctl(BASE); await pg.wait_for_timeout(1500)
        # Tabellen, Menü, Seitenwahl, Bearbeiten, Meldungen
        await pg.evaluate("""(()=>{
          const all = [];
          const walk = v => { if (typeof v === 'string') all.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
          for (const o of [typeof ACT_TXT!=='undefined'&&ACT_TXT, typeof STATE_TXT!=='undefined'&&STATE_TXT, typeof STATE_MENU!=='undefined'&&STATE_MENU, typeof QTS!=='undefined'&&QTS, MODES, PRESETS.map(p=>p.t)]) if (o) walk(o);
          for (const id of Object.keys(PAGES)) { all.push(PAGES[id].t); for (const k of (PAGES[id].keys||[])) if (k && k.l) k.l.split('|').forEach(x=>all.push(x)), all.push(k.l); }
          all.forEach(s => T(s));
        })()""")
        await pg.click("#bmenu"); await pg.wait_for_timeout(700); await pg.evaluate("document.getElementById('menu').close()")
        await pg.evaluate("MFDS[0].openPicker()"); await pg.wait_for_timeout(200); await pg.evaluate("MFDS[0].all=true; MFDS[0].openPicker()"); await pg.wait_for_timeout(200); await pg.evaluate("MFDS[0].closePicker(true)")
        await pg.evaluate("editStart()"); await pg.wait_for_timeout(300); await pg.click("#edbar [data-e=scope]"); await pg.click("#edbar [data-e=std]"); await pg.wait_for_timeout(200); await pg.click("#edbar [data-e=scope]"); await pg.evaluate("editStop()")
        for m in ["Profil umbenannt", "Nicht gespeichert", "Einstellung nicht gespeichert", "Passphrase gespeichert, verbinde neu", "Alle Seiten stehen wieder auf Standard"]: await pg.evaluate("s=>msg(s)", m)
        await pg.evaluate("onEvents({k:['ACTOR_DEAD','ACTOR_RESPAWN','ACTOR_DOWNED','ACTOR_SPAWN','ACTOR_ENTER_SEAT','ACTOR_LEAVE_SEAT'], t:Date.now()})"); await pg.wait_for_timeout(300)
        await pg.evaluate("(()=>{const o={}; ['log','sitzung','srv','daten','auftrag','vital'].forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);})()"); await pg.wait_for_timeout(1500)
        await grab(pg, "mfd")
        # Demo: alle Szenen
        await pg.goto("http://127.0.0.1:8942/?mfd&demo"); await pg.wait_for_timeout(2500)
        for mode in await pg.evaluate("MODE_IDS"):
            await pg.evaluate("m=>{ST.pin=m; demoScene(m); setMode(m);}", mode); await pg.wait_for_timeout(900)
            for part in range(0, n, 12):
                await pg.evaluate("(a)=>{const ids=ORDER.slice(a,a+12), o={}; ids.forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);}", part); await pg.wait_for_timeout(700)
        await grab(pg, "mfd"); print("  MFD mit Demo", len(res["mfd"]), flush=True)
        await pg.close()
        # ------------------------------------------------ Klassik
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append("Klassik " + str(e)[:300]))
        ctl(BASE); await pg.goto("http://127.0.0.1:8942/klassik"); await pg.wait_for_timeout(3000)
        print("Klassik Sprache", await pg.evaluate("[LANG, typeof window.__miss]"))
        views = await pg.evaluate("VIEWS.map(v=>v[0])")
        # alle Fenster jeder Ansicht einblenden
        await pg.evaluate("(()=>{ for (const [v] of VIEWS) for (const [id] of viewIds(v)) (VIS[v]=VIS[v]||{})[id]=1; layoutRev++; applyLayout(false); })()")
        for name, d in LAGEN:
            st = dict(BASE); st.update(d); ctl(st); await pg.wait_for_timeout(4500 if d.get("landed") else 2400)
            await grab(pg, "klassik"); print("  Klassik", name, len(res["klassik"]), flush=True)
        ctl(BASE); await pg.wait_for_timeout(1200)
        for v in views:
            await pg.evaluate("v=>{viewMode=v; decideView(); renderModebar(); kick();}", v); await pg.wait_for_timeout(900)
        await pg.evaluate("viewMode='auto'; decideView()")
        await pg.click("#optBtn"); await pg.wait_for_timeout(700)
        for v in views:
            await pg.evaluate("v=>{optView=v; renderOpt();}", v); await pg.wait_for_timeout(120)
        await pg.click("#optClose"); await pg.evaluate("setEdit(true)"); await pg.wait_for_timeout(500); await pg.evaluate("setEdit(false)")
        await pg.evaluate("""(()=>{ const all=[]; const walk = v => { if (typeof v === 'string') all.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
          for (const o of [TXT, ANN, COMP, PWR, IFCS, FLAGS, WSET, EMOTES, VIEWS, PN, typeof THEMES!=='undefined'&&THEMES, typeof RECS!=='undefined'&&RECS, typeof CALLOUTS!=='undefined'&&CALLOUTS]) if (o) walk(o);
          all.forEach(s=>T(s)); })()""")
        await pg.evaluate("onEvents({events:['ACTOR_DEAD','ACTOR_RESPAWN','ACTOR_DOWNED','ACTOR_SPAWN','ACTOR_ENTER_SEAT','ACTOR_LEAVE_SEAT'].map(k=>({type:'GAME_EVENT_TYPE_'+k})), wall:Date.now()})"); await pg.wait_for_timeout(400)
        ctl({"hull":0.5}); await pg.wait_for_timeout(1500); ctl({"hull":0.72}); await pg.wait_for_timeout(800)
        await grab(pg, "klassik")
        for off in (5, 38, 60, 80, 100, 112, 135, 160):
            await pg.goto("http://127.0.0.1:8942/klassik?demo=%d" % off); await pg.wait_for_timeout(1500)
            await pg.evaluate("(()=>{ for (const [v] of VIEWS) for (const [id] of viewIds(v)) (VIS[v]=VIS[v]||{})[id]=1; layoutRev++; applyLayout(false); })()"); await pg.wait_for_timeout(2200)
            await grab(pg, "klassik")
        await grab(pg, "klassik"); print("  Klassik mit Demo", len(res["klassik"]), flush=True)
        await b.close()
    variant(False); post("/api/sprache", {"s": "de"}); ctl(BASE)
    json.dump({k: sorted(v) for k, v in res.items()}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("Fehler:", errs or "keine"); print({k: len(v) for k, v in res.items()})
asyncio.run(main())
