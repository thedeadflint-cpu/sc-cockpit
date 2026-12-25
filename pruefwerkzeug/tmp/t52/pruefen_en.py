"""Prüfung der englischen Fassung der Ansichten gegen die deutsche:
   - Texte, die noch deutsch sind (nicht durch die Übersetzung gelaufen oder ohne Eintrag)
   - Überläufe und Überdeckungen, die es nur im Englischen gibt
Aufruf: pruefen_en.py [mfd|klassik|leitstand|start|beide|alle]   (beide = mfd und klassik, alle = dazu Leitstand und Auswahl beim Start)"""
import asyncio, json, sys, os, time, re, urllib.request
from playwright.async_api import async_playwright
WAS = sys.argv[1] if len(sys.argv) > 1 else "beide"
SRC = "/home/claude/sc5/bridge/assets/ui/"; DST = "/tmp/sc5run/ui/"
HOOK_A = "  if (e === undefined) e = s;\n  if (TCACHE.size > 5000) TCACHE.clear();"
HOOK_B = "  if (e === undefined) { e = s; (window.__miss || (window.__miss = new Set())).add(s); }\n  if (TCACHE.size > 5000) TCACHE.clear();"
def variant(on):
    os.makedirs(DST, exist_ok=True)
    for f in ("index.html", "klassik.html", "leitstand.html", "start.html"):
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
BASE = {"foot":False,"space":False,"op":"FLIGHT","qt":"IDLE","misl":0,"landed":False,"gear":False,"cls":"DRAK_Cutlass_Black","name":"Drake Cutlass Black","doors":"CLOSED","lock":"LOCKED","arm":True,"hull":0.72,"loc":None,"ctr":0,
        "mm":"SCM","spool":True,"mmfest":False,"qeta":None,"qweg":None}
MANTIS = {"space":True,"cls":"RSI_Mantis","name":"RSI Mantis"}
ANTARES = {"space":True,"op":"COMBAT","cls":"RSI_Scorpius_Antares","name":"RSI Scorpius Antares"}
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
  ("unbekanntes Schiff", {"cls":"XXXX_Unbekannt","name":"Unbekannt"}),
  ("Wildnis gelandet", {"landed":True,"gear":True,"arm":False,"loc":["Stanton","Daymar"]}),
  ("zu Fuß", {"foot":True}),
  # Schiffe mit Interdiction- oder EMP-Gerät: Nur dort stehen das Fenster (Klassik), das Blatt (Leitstand) und die Seite (MFD)
  ("Mantis im Kampf", dict(MANTIS, op="COMBAT")),
  ("Antares im Kampf", ANTARES),
  ("Sabre Raven im Kampf", {"space":True,"op":"COMBAT","cls":"AEGS_Sabre_Raven","name":"Aegis Sabre Raven"}),
  # der große Hinweis: Der Sprung endet mit offener Restzeit und Reststrecke. Die beiden Lagen gehören zusammen
  ("Mantis im Sprung", dict(MANTIS, qt="TRAVELING", qeta=120, qweg=2.4e10)),
  ("Mantis, Sprung bricht ab", MANTIS),
  # der dezente Hinweis: NAV gewählt, der Flugmodus wird nicht bereit. Er kommt nach 15 s ("warte" in ms, geht nicht ans Test-Spiel)
  ("Mantis, NAV wird nicht bereit", dict(MANTIS, mm="NAV", spool=False, warte=17500)),
]
def lage(d, **dazu):
    st = dict(BASE); st.update(dazu); st.update(d); st.pop("warte", None); return st
src = open('/home/claude/testing/shot5.py', encoding='utf-8').read()
CHECK = re.search(r'CHECK = """(.*?)"""', src, re.S).group(1)
# Texte der Seite, die genau einem deutschen Schlüssel entsprechen (also nicht übersetzt wurden)
LEFT = """() => { const out = new Set(); if (LANG !== 'en') return [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, p = n.parentElement; if (!p || p.closest('script,style')) continue; const k = n.nodeValue.trim(); if (k.length < 2) continue;
    if (EN[k] !== undefined && EN[k] !== k) { const r = p.getBoundingClientRect(); out.add(k + (r.width ? '' : ' (unsichtbar)')); } }
  for (const el of document.querySelectorAll('[title],[placeholder],[aria-label]')) for (const a of ['title','placeholder','aria-label']) { const v = el.getAttribute(a); if (v && EN[v] !== undefined && EN[v] !== v) out.add(a + '=' + v); }
  return [...out]; }"""
# Klassik: abgeschnittene Texte und überlaufende Fenster
KOVER = """() => { const out = [];
  for (const e of document.querySelectorAll('#canvas .pnl')) if (e.id !== 'hero' && e.offsetParent && (e.scrollHeight > e.clientHeight + 3 || e.scrollWidth > e.clientWidth + 3)) out.push('Fenster ' + e.id + ' +' + Math.max(e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth));
  for (const e of document.querySelectorAll('#hdr *, #modebar *, #canvas *, #svc *, #thrCard *, #notice *')) {
    if (!e.offsetParent || e.children.length || !e.textContent.trim()) continue;
    const cs = getComputedStyle(e); if (cs.overflow === 'visible' && cs.textOverflow !== 'ellipsis') {
      // läuft der Text über den Rand seines Fensters hinaus?
      const p = e.closest('.pnl'); if (p) { const r = e.getBoundingClientRect(), q = p.getBoundingClientRect(); if (r.width && (r.right > q.right + 2 || r.left < q.left - 2)) out.push('ragt heraus: ' + (e.id || e.className || e.tagName) + ' „' + e.textContent.trim().slice(0, 40) + '“'); }
      continue; }
    if (e.scrollWidth > e.clientWidth + 1) out.push('abgeschnitten: ' + (e.id || e.className || e.tagName) + ' „' + e.textContent.trim().slice(0, 40) + '“');
  }
  return out; }"""
# Leitstand: das Blatt. Abgeschnittene Texte, Texte, die aus ihrem Kasten ragen, frei stehende Beschriftungen, die breiter sind als ihr Platz,
# und Texte, die über einem fremden Kasten liegen (so ragte englisch „Cooling loop running“ in das Kraftwerk)
LOVER = """() => { const out = [], B = document.getElementById('lsB'); if (!B || !B.isConnected) return out;
  for (const e of B.querySelectorAll('*')) {
    const cs = getComputedStyle(e); if (cs.display === 'none' || !e.getClientRects().length) continue;
    if (e instanceof HTMLElement && e.children.length === 0 && e.textContent.trim() && cs.overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 1) out.push('abgeschnitten: ' + (e.id || e.className) + ' „' + e.textContent.trim().slice(0, 40) + '“');
  }
  const kasten = '.lsp,.lpl,.lpap,.lc,.lmf,.lme,.lk,.lauf,.lsf>div,.ltank,.lleg,.labg,.lt';
  for (const e of B.querySelectorAll('span,b,div,td,th,button')) {
    if (e.children.length || !e.textContent.trim()) continue; const cs = getComputedStyle(e); if (cs.display === 'none' || !e.getClientRects().length) continue;
    const k = e.closest(kasten); if (!k || k === e) continue; const q = k.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect();
    if (t.right > q.right + 1 || t.left < q.left - 1 || t.bottom > q.bottom + 2 || t.top < q.top - 2) out.push('ragt heraus: ' + (e.id || e.className) + ' „' + e.textContent.trim().slice(0, 40) + '“');
  }
  const sicht = e => { const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && e.getClientRects().length > 0; };
  const boxen = [...B.querySelectorAll(kasten + ',.gw')].filter(sicht).map(k => [k, k.getBoundingClientRect()]).filter(x => x[1].width > 0 && x[1].height > 0);
  for (const e of B.querySelectorAll('span,b,div,td,th,button')) {
    if (e.children.length || !e.textContent.trim() || e.closest('.gw') || !sicht(e)) continue;
    const rg = document.createRange(); rg.selectNodeContents(e); const t = rg.getBoundingClientRect(); if (!t.width || !t.height) continue;
    const wer = (e.id || e.className) + ' „' + e.textContent.trim().slice(0, 40) + '“';
    if (!e.closest(kasten)) { const k = e.closest('.la'); if (k && k.style.width) { const q = k.getBoundingClientRect(); if (t.right > q.right + 1 || t.left < q.left - 1) out.push('frei, ragt heraus: ' + wer); } }
    for (const [k, q] of boxen) { if (k.contains(e) || e.contains(k)) continue;
      if (Math.min(t.right, q.right) - Math.max(t.left, q.left) > 2 && Math.min(t.bottom, q.bottom) - Math.max(t.top, q.top) > 2) out.push('liegt über ' + (k.id || k.className) + ': ' + wer); }
  }
  const t = B.querySelector('.ltabs'); if (t && t.scrollWidth > t.clientWidth + 1) out.push('Reiterleiste zu lang');
  return out; }"""
GER = re.compile(r"[äöüßÄÖÜ]|\b(der|die|das|und|nicht|kein|keine|ist|für|mit|auf|von|im|ein|eine|wird|nur|aus|bei|nach|über|unter|vor|zum|zur|dem|den|des|oder|laut|noch|wenn|ohne|alle|alles|zu|an|am|ab|bis)\b|\b(NICHT|KEIN|KEINE|UND|ODER|OHNE|WIRD|NUR|NACH|NOCH|WENN|ALLE|ALLES)\b")
SEITEN = ("mfd", "klassik", "leitstand", "start")
# Texte zu Interdiction und EMP, die keine Lage zeigt: die Wörter der eigenen Uhr (erst nach einem Tipp), die Texte der beiden Hinweise
# und alles, was die gemeinsame Logik zu den Geräten der drei Schiffe liefert. Jeder Text geht einmal durch die Übersetzung
GERAETE = """(()=>{ const all=[]; const walk = v => { if (typeof v === 'string') all.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; for (const o of [GERAET.NAME, GERAET.KURZ, GERAET.MM, GERAET.QT]) walk(o); for (const a of Object.values(UHR.ABLAUF)) for (const st of Object.values(a)) all.push(st[0], st[3]); all.push('noch', 'seit', 'NAV nicht bereit', 'NAV ohne Wirkung', 'NAV-Modus nicht bereit', 'NAV-Modus nicht erreicht', 'Quantensprung abgebrochen', 'Mögliche Interdiction', 'Der Wechsel blieb ohne Wirkung. Mögliche Quantum-Sperre.'); all.filter(s=>s).forEach(s=>T(s)); for (const [cls] of [['rsi_mantis'],['rsi_scorpius_antares'],['aegs_sabre_raven']]) { const g = GERAET.von((typeof SDB !== 'undefined' ? SDB : SD.d)[cls]); if (!g) throw new Error('kein Gerät: '+cls); [g.reiter, g.titel, g.kurz].forEach(s=>T(s)); for (const a of g.arten) { const w = GERAET.werte(g, a); T(w.gross[0]); w.zeilen.forEach(z=>z.forEach(x=>T(x))); } GERAET.vorher(g, null, null).forEach(z=>{T(z[0]); T(z[1]);}); } })()"""
# Lagen für die Warnung bei Bergbau und Bergung ohne Energie (Kraftwerk aus, nur Waffenenergie aus)
ENERGIE = [("Bergbau ohne Kraftwerk", {"op":"MINING","cls":"MISC_Prospector","name":"MISC Prospector","pwr":False}), ("Bergbau ohne Waffenenergie", {"op":"MINING","cls":"MISC_Prospector","name":"MISC Prospector","pwr_wpn":False}),
           ("Bergung ohne Kraftwerk", {"op":"SALVAGE","cls":"DRAK_Vulture","name":"Drake Vulture","pwr":False}), ("Bergung ohne Waffenenergie", {"op":"SALVAGE","cls":"DRAK_Vulture","name":"Drake Vulture","pwr_wpn":False})]
async def run(lang):
    post("/api/sprache", {"s": lang}); R = {"miss": {k: set() for k in SEITEN}, "over": {}, "left": {k: set() for k in SEITEN}, "errs": []}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width":2160,"height":3840}, device_scale_factor=0.5, locale="en-GB" if lang == "en" else "de-DE")
        async def grab(pg, key):
            R["miss"][key] |= set(await pg.evaluate("[...(window.__miss||[])]")); R["left"][key] |= set(await pg.evaluate(LEFT))
        if WAS in ("mfd", "beide", "alle"):
            pg = await ctx.new_page(); pg.on("pageerror", lambda e: R["errs"].append("MFD " + str(e)[:300]))
            ctl(BASE); await pg.goto("http://127.0.0.1:8942/?mfd"); await pg.wait_for_timeout(2500)
            n = await pg.evaluate("ORDER.length")
            for name, d in LAGEN:
                ctl(lage(d)); await pg.wait_for_timeout(d.get("warte") or (4200 if d.get("landed") else 2200))
                for part in range(0, n, 12):
                    await pg.evaluate("(a)=>{const ids=ORDER.slice(a,a+12), o={}; ids.forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);}", part)
                    await pg.wait_for_timeout(1200)
                    info = await pg.evaluate(CHECK); ids = await pg.evaluate("MFDS.map(m=>m.pid)")
                    for x in info["over"]: R["over"].setdefault("MFD %s | %s | Rand" % (name, ids[info["mfds"].index(x.split(': ')[0])] if x.split(': ')[0] in info["mfds"] else '?'), []).append(x)
                    for x in info["clash"]: R["over"].setdefault("MFD %s | Kollision" % name, []).append(x)
                    note = await pg.evaluate("(()=>{const e=document.getElementById('note'); return e.hidden? 0 : Math.round(e.scrollWidth-e.clientWidth)})()")
                    if note > 1: R["over"].setdefault("MFD %s | Leiste" % name, []).append(str(note))
                await grab(pg, "mfd")
            ctl(BASE); await pg.wait_for_timeout(1500)
            await pg.click("#bmenu"); await pg.wait_for_timeout(700); await grab(pg, "mfd")
            mo = await pg.evaluate("[...document.querySelectorAll('#menu button, #menu label, #menu h3, #menu select')].filter(e=>e.offsetParent && e.scrollWidth > e.clientWidth + 2).map(e=>(e.id||e.tagName)+' „'+e.textContent.trim().slice(0,40)+'“')")
            if mo: R["over"]["MFD Menü"] = mo
            await pg.evaluate("document.getElementById('menu').close()")
            await pg.evaluate("MFDS[0].all=true; MFDS[0].openPicker()"); await pg.wait_for_timeout(300)
            info = await pg.evaluate(CHECK)
            if info["over"] or info["clash"]: R["over"]["MFD Seitenwahl"] = info["over"] + info["clash"]
            await grab(pg, "mfd"); await pg.evaluate("MFDS[0].closePicker(true)")
            await pg.set_viewport_size({"width": 1080, "height": 1920}); await pg.wait_for_timeout(500)
            await pg.evaluate("editStart()"); await pg.wait_for_timeout(300)
            eb = await pg.evaluate("(()=>{const e=document.getElementById('edbar'); return [e.scrollWidth-e.clientWidth, [...e.querySelectorAll('button')].map(b=>b.textContent)]})()")
            if eb[0] > 1: R["over"]["MFD Bearbeitungsleiste"] = [str(eb)]
            await grab(pg, "mfd"); await pg.evaluate("editStop()")
            for m in ["Profil umbenannt", "Nicht gespeichert", "Einstellung nicht gespeichert", "Passphrase gespeichert, verbinde neu", "Alle Seiten stehen wieder auf Standard"]: await pg.evaluate("s=>msg(s)", m)
            await pg.evaluate("for (const k of Object.keys(ACT_TXT)) T(ACT_TXT[k]); for (const k of Object.keys(STATE_TXT)) STATE_TXT[k].forEach(x=>T(x)); for (const k of Object.keys(STATE_MENU)) T(STATE_MENU[k]);")
            await pg.evaluate(GERAETE)
            await pg.evaluate("onEvents({k:['ACTOR_DEAD','ACTOR_RESPAWN','ACTOR_DOWNED','ACTOR_SPAWN','ACTOR_ENTER_SEAT','ACTOR_LEAVE_SEAT'], t:Date.now()})"); await pg.wait_for_timeout(300)
            await pg.evaluate("(()=>{const o={}; ['log','sitzung','srv','daten','auftrag','vital'].forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);})()"); await pg.wait_for_timeout(1500)
            await grab(pg, "mfd")
            # Karte und Leiste in schmalem Fenster
            ctl({"landed": True, "gear": True}); await pg.wait_for_timeout(4200)
            sv = await pg.evaluate("(()=>{const e=document.getElementById('svc'); if (e.hidden) return 'keine Karte'; const r=e.getBoundingClientRect(); return (r.right>innerWidth+1||r.left<-1)? 'Karte ragt heraus':''})()")
            if sv: R["over"]["MFD Wartungskarte"] = [sv]
            await grab(pg, "mfd"); ctl(BASE)
            await pg.set_viewport_size({"width": 2160, "height": 3840})
            await pg.goto("http://127.0.0.1:8942/?mfd&demo"); await pg.wait_for_timeout(2500)
            for mode in await pg.evaluate("MODE_IDS"):
                await pg.evaluate("m=>{ST.pin=m; demoScene(m); setMode(m);}", mode); await pg.wait_for_timeout(900)
                for part in range(0, n, 12):
                    await pg.evaluate("(a)=>{const ids=ORDER.slice(a,a+12), o={}; ids.forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);}", part); await pg.wait_for_timeout(800)
                    info = await pg.evaluate(CHECK)
                    for x in info["over"]: R["over"].setdefault("MFD Demo %s | Rand" % mode, []).append(x)
                    for x in info["clash"]: R["over"].setdefault("MFD Demo %s | Kollision" % mode, []).append(x)
            await grab(pg, "mfd"); await pg.close()
        if WAS in ("klassik", "beide", "alle"):
            for W, H, tag in ((1080, 1920, "hoch"), (1920, 1080, "quer")):
                await ctx.close(); ctx = await b.new_context(viewport={"width":W,"height":H}, locale="en-GB" if lang == "en" else "de-DE")
                pg = await ctx.new_page(); pg.on("pageerror", lambda e: R["errs"].append("Klassik " + str(e)[:300]))
                ctl(BASE); await pg.goto("http://127.0.0.1:8942/klassik"); await pg.wait_for_timeout(3000)
                views = await pg.evaluate("VIEWS.map(v=>v[0])")
                for name, d in LAGEN:
                    ctl(lage(d)); await pg.wait_for_timeout(d.get("warte") or (4500 if d.get("landed") else 2400))
                    ov = await pg.evaluate(KOVER)
                    if ov: R["over"]["Klassik %s %s" % (tag, name)] = ov
                    await grab(pg, "klassik")
                ctl(BASE); await pg.wait_for_timeout(1200)
                # jede Ansicht mit allen Fenstern (alle Fenster der Ansicht eingeblendet)
                for v in views:
                    await pg.evaluate("v=>{ for (const [id] of viewIds(v)) (VIS[v]=VIS[v]||{})[id]=1; viewMode=v; layoutRev++; decideView(); applyLayout(false); renderModebar(); kick(); }", v); await pg.wait_for_timeout(1100)
                    ov = await pg.evaluate(KOVER)
                    ov = [x for x in ov if not x.startswith('Fenster')]  # mit allen Fenstern zugleich reicht der Platz nie, das ist kein Fehler der Sprache
                    if ov: R["over"]["Klassik %s Ansicht %s (alle Fenster)" % (tag, v)] = ov
                    await grab(pg, "klassik")
                await pg.evaluate("viewMode='auto'; decideView()")
                if tag == "hoch":
                    await pg.click("#optBtn"); await pg.wait_for_timeout(700)
                    for v in views:
                        await pg.evaluate("v=>{optView=v; renderOpt();}", v); await pg.wait_for_timeout(100)
                    oo = await pg.evaluate("[...document.querySelectorAll('#optBody .ochip, #optBody .btn, #optBody .orow span')].filter(e=>e.offsetParent && e.scrollWidth > e.clientWidth + 2).map(e=>e.textContent.trim().slice(0,50))")
                    if oo: R["over"]["Klassik Optionen"] = oo
                    await grab(pg, "klassik"); await pg.click("#optClose")
                    await pg.evaluate("setEdit(true)"); await pg.wait_for_timeout(500); await grab(pg, "klassik"); await pg.evaluate("setEdit(false)")
                    await pg.evaluate("(()=>{ const all=[]; const walk = v => { if (typeof v === 'string') all.push(v); else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; for (const o of [TXT, ANN, COMP, PWR, IFCS, FLAGS, WSET, EMOTES, VIEWS, PN]) walk(o); all.forEach(s=>T(s)); })()")
                    await pg.evaluate(GERAETE)
                    await pg.evaluate("onEvents({events:['ACTOR_DEAD','ACTOR_RESPAWN','ACTOR_DOWNED','ACTOR_SPAWN','ACTOR_ENTER_SEAT','ACTOR_LEAVE_SEAT'].map(k=>({type:'GAME_EVENT_TYPE_'+k})), wall:Date.now()})"); await pg.wait_for_timeout(400)
                    ctl({"hull":0.5}); await pg.wait_for_timeout(1500); ctl({"hull":0.72}); await pg.wait_for_timeout(800); await grab(pg, "klassik")
                    for off in (5, 38, 60, 80, 100, 112, 135, 160):
                        await pg.goto("http://127.0.0.1:8942/klassik?demo=%d" % off); await pg.wait_for_timeout(3000)
                        ov = await pg.evaluate(KOVER)
                        if ov: R["over"]["Klassik Demo %d s" % off] = ov
                        await grab(pg, "klassik")
                await pg.close()
        if WAS in ("leitstand", "alle"):
            for W, H, tag in ((1080, 1920, "hoch"), (1920, 1080, "quer")):
                await ctx.close(); ctx = await b.new_context(viewport={"width":W,"height":H}, locale="en-GB" if lang == "en" else "de-DE")
                pg = await ctx.new_page(); pg.on("pageerror", lambda e: R["errs"].append("Leitstand " + str(e)[:300]))
                ctl(BASE); await pg.goto("http://127.0.0.1:8942/leitstand"); await pg.wait_for_timeout(3000)
                views = await pg.evaluate("VIEWS.map(v=>v[0])")
                for name, d in LAGEN + ENERGIE:
                    ctl(lage(d, pwr=True, pwr_wpn=True)); await pg.wait_for_timeout(d.get("warte") or (4500 if d.get("landed") else 2400))
                    # was „Auto“ zeigt (das Blatt im Flug, sonst die Fenster der Ansicht) und danach immer auch das Blatt
                    ov = await pg.evaluate(LOVER) + await pg.evaluate(KOVER)
                    if ov: R["over"]["Leitstand %s %s" % (tag, name)] = ov
                    await pg.evaluate("pickView('sheet')"); await pg.wait_for_timeout(900)
                    ov = await pg.evaluate(LOVER)
                    if ov: R["over"]["Leitstand %s %s (Blatt)" % (tag, name)] = ov
                    if await pg.evaluate("(()=>{const e=document.querySelector('#lsLeiste .lt[data-v=inter]'); return !!e&&!e.hidden})()"):  # Schiff mit Gerät: dazu sein eigenes Blatt
                        await pg.evaluate("pickView('inter')"); await pg.wait_for_timeout(900); ov = await pg.evaluate(LOVER)
                        if ov: R["over"]["Leitstand %s %s (Blatt Interdiction)" % (tag, name)] = ov
                    await grab(pg, "leitstand"); await pg.evaluate("pickView('auto')"); await pg.wait_for_timeout(300)
                st = dict(BASE); st.update({"pwr": True, "pwr_wpn": True}); ctl(st); await pg.wait_for_timeout(1200)
                for v in views:
                    if v == "sheet": continue
                    if v == "inter": ctl(lage(ANTARES, pwr=True, pwr_wpn=True)); await pg.wait_for_timeout(2400)  # diese Ansicht gibt es nur auf einem Schiff mit Gerät
                    await pg.evaluate("v=>{ for (const [id] of viewIds(v)) (VIS[v]=VIS[v]||{})[id]=1; viewMode=v; layoutRev++; decideView(); applyLayout(false); renderModebar(); kick(); }", v); await pg.wait_for_timeout(1100)
                    ov = [x for x in await pg.evaluate(KOVER) if not x.startswith('Fenster')] + await pg.evaluate(LOVER)  # dazu das Blatt dieses Reiters
                    if ov: R["over"]["Leitstand %s Ansicht %s (alle Fenster)" % (tag, v)] = ov
                    await grab(pg, "leitstand")
                    if v == "inter": ctl(lage({}, pwr=True, pwr_wpn=True)); await pg.wait_for_timeout(1200)
                await pg.evaluate("viewMode='auto'; decideView()")
                if tag == "hoch":
                    await pg.evaluate("openOpt()"); await pg.wait_for_timeout(700)
                    for v in views:
                        await pg.evaluate("v=>{optView=v; renderOpt();}", v); await pg.wait_for_timeout(100)
                    oo = await pg.evaluate("[...document.querySelectorAll('#optBody .ochip, #optBody .btn, #optBody .orow span')].filter(e=>e.offsetParent && e.scrollWidth > e.clientWidth + 2).map(e=>e.textContent.trim().slice(0,50))")
                    if oo: R["over"]["Leitstand Optionen"] = oo
                    await grab(pg, "leitstand"); await pg.evaluate("closeOpt()")
                    await pg.evaluate("pickView('flight'); setEdit(true)"); await pg.wait_for_timeout(500); await grab(pg, "leitstand"); await pg.evaluate("setEdit(false); pickView('sheet'); setEdit(true)"); await pg.wait_for_timeout(400); await grab(pg, "leitstand"); await pg.evaluate("pickView('auto')")
                    for off in (5, 38, 60, 80, 100, 112, 135, 160):
                        await pg.goto("http://127.0.0.1:8942/leitstand?demo=%d" % off); await pg.wait_for_timeout(3000)
                        ov = await pg.evaluate(LOVER) + await pg.evaluate(KOVER)
                        if ov: R["over"]["Leitstand Demo %d s" % off] = ov
                        await grab(pg, "leitstand")
                await pg.close()
        if WAS in ("start", "alle"):
            for W, H, tag in ((1920, 1080, "quer"), (1080, 1920, "hoch"), (390, 844, "Handy")):
                await ctx.close(); ctx = await b.new_context(viewport={"width":W,"height":H}, locale="en-GB" if lang == "en" else "de-DE")
                pg = await ctx.new_page(); pg.on("pageerror", lambda e: R["errs"].append("Start " + str(e)[:300]))
                await pg.goto("http://127.0.0.1:8942/start"); await pg.wait_for_timeout(1500)
                await pg.evaluate("(()=>{ const m = document.getElementById('meld'); m.textContent = T('Die Wahl ließ sich nicht speichern. Läuft SC Cockpit noch?'); m.hidden = false; })()")
                ov = await pg.evaluate("[...document.querySelectorAll('main *')].filter(e=>e.offsetParent && !e.children.length && e.scrollWidth > e.clientWidth + 1).map(e=>'abgeschnitten: „'+e.textContent.trim().slice(0,40)+'“').concat(document.documentElement.scrollWidth > innerWidth + 1 ? ['Seite breiter als der Bildschirm'] : [])")
                if ov: R["over"]["Start %s" % tag] = ov
                await grab(pg, "start"); await pg.close()
        await b.close()
    return R
async def main():
    variant(True)
    try:
        de = await run("de"); en = await run("en")
    finally:
        variant(False); post("/api/sprache", {"s": "de"}); ctl(BASE)
    print("Skriptfehler de:", de["errs"] or "keine", "| en:", en["errs"] or "keine")
    for k in SEITEN:
        if not (WAS == k or WAS == "alle" or (WAS == "beide" and k in ("mfd", "klassik"))): continue
        miss = sorted(s for s in en["miss"][k] if GER.search(s))
        print("\n=== %s: %d Texte ohne Eintrag, davon %d mit deutschen Merkmalen" % (k, len(en["miss"][k]), len(miss)))
        shapes = {}
        for s in miss: shapes.setdefault(re.sub(r'\d+([.,]\d+)?', '#', s), s)
        print("~".join(shapes.values()))
        print("--- unübersetzt im Dokument (Text entspricht einem deutschen Eintrag):", sorted(en["left"][k]) or "nichts")
        other = sorted(s for s in en["miss"][k] if not GER.search(s)); sh2 = {}
        for s in other: sh2.setdefault(re.sub(r'\d+([.,]\d+)?', '#', s), s)
        json.dump(sorted(sh2.values()), open("en_rest_%s.json" % k, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    # alle Fundstellen beider Sprachen zum Nachlesen, die Ausgabe unten nennt von den deutschen nur die ersten
    json.dump({"de": de["over"], "en": en["over"]}, open("en_ueberlauf_%s.json" % WAS, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("\n=== Überläufe nur im Englischen")
    n = 0
    for key, lst in en["over"].items():
        norm = lambda x: re.sub(r'„.*“|\d+', '', x)
        base = {norm(x) for x in de["over"].get(key, [])}
        neu = [x for x in lst if norm(x) not in base]
        if neu: n += 1; print(" ", key, "→", sorted(set(neu))[:8])
    print("  (%d Stellen)" % n)
    print("=== Überläufe auch im Deutschen (zur Kenntnis):", sum(len(v) for v in de["over"].values()))
    for key, lst in list(de["over"].items())[:12]: print("  ", key, "→", sorted(set(lst))[:4])
asyncio.run(main())
