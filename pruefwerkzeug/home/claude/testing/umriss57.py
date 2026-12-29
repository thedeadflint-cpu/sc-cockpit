"""5.7 gegen das Test-Spiel, in allen drei Ansichten zugleich: Die Schiffsansichten zeigen das geflogene Fahrzeug von oben, als
eigenen Umriss aus ui/umrisse.json. Geprüft wird die Zuordnung aller Klassen der Schiffsdaten, jede Zeichnung in jeder Ansicht
(Leitstand: Riss und das neue Feld „Schild, Draufsicht“; Klassik: „Schilde und Schäden“ und „Türen und Luken“; MFD: Seite SCHILD),
und dass ohne Eintrag überall der allgemeine Umriss bleibt.
Aufruf: umriss57.py   (vorher FRISCH=1 MOCK=1 up52.sh; dauert rund fünf Minuten. KURZ=1 nimmt nur zehn Zeichnungen durch)
Am veröffentlichten 5.6.1 schlägt die Prüfung an: Dort gab es nur den allgemeinen Umriss und auf dem Blatt Kampf kein Feld dafür."""
import asyncio, importlib.util, json, os, re, time
from playwright.async_api import async_playwright
U = "http://127.0.0.1:8942"; Q = "/home/claude/sc5"; ok = bad = 0
spec = importlib.util.spec_from_file_location("umrisse", Q + "/werkzeug/umrisse.py"); W = importlib.util.module_from_spec(spec); spec.loader.exec_module(W)
VERSION = re.search(r'const version = "([\d.]+)"', open(Q + "/bridge/main.go", encoding="utf-8").read()).group(1)
KLASSEN = sorted(W.SCH); SOLL = {c: W.zeichnung(c) for c in KLASSEN}
ZEICHNUNGEN = sorted(k for k, e in W.TAB.items() if isinstance(e, dict))
VERTRETER = {k: next((c for c in KLASSEN if SOLL[c] == k), None) for k in ZEICHNUNGEN}
BASIS = {"foot": False, "space": True, "landed": False, "gear": False, "cls": "DRAK_Cutlass_Black", "name": "Drake Cutlass Black", "role": "PILOT", "op": "FLIGHT", "mm": "SCM",
         "qt": "IDLE", "misl": 0, "hull": 0.72, "doors": "CLOSED", "lock": "LOCKED", "arm": True, "pwr": True, "pwr_wpn": True, "pwr_shd": True, "pwr_eng": True, "ann": {},
         "loc": ["Stanton", "microTech", "Port Tressler"]}
def ctl(**d):  # erst fertig schreiben, dann tauschen: das Test-Spiel liest die Datei laufend
    x = dict(BASIS); x.update(d); json.dump(x, open("/tmp/mock_ctl.json.tmp", "w")); os.replace("/tmp/mock_ctl.json.tmp", "/tmp/mock_ctl.json"); time.sleep(.7)
def check(n, c, i=""):
    global ok, bad; ok += bool(c); bad += not c; print(("  ok     " if c else "  FEHLER ") + n + ("" if c else "  " + str(i)[:1200]), flush=True)
# Zuordnung, wie sie feststehen muss: Baureihe, längster Schlüssel, Verweis, ausgenommene Variante, unbekannt, Grenze am Unterstrich
FEST = {"DRAK_Cutlass_Black": "drak_cutlass", "drak_cutlass_steel": "drak_cutlass", "MISC_Freelancer": "misc_freelancer", "MISC_Freelancer_MAX": "misc_freelancer_max",
        "ANVL_Hornet_F7C": "anvl_hornet_f7c", "ANVL_Hornet_F7CM_Heartseeker": "anvl_hornet_f7c", "ANVL_Hornet_F7A_Mk1": "anvl_hornet_f7c", "ANVL_Hornet_F7C_Mk2": "anvl_hornet",
        "ANVL_Hornet_F7A_Mk2": "anvl_hornet", "ORIG_350r": "orig_300i", "ORIG_300i": "orig_300i", "RSI_Meteor": "rsi_mantis", "AEGS_Sabre": "aegs_sabre", "AEGS_Sabre_Raven": "aegs_sabre_firebird",
        "GRIN_ROC": "grin_roc", "GRIN_ROC_DS": "", "DRAK_Golem_OX": "", "DRAK_Golem": "drak_golem", "RSI_Constellation_MK5_Centaurus": "", "RSI_Constellation_Andromeda_GS": "rsi_constellation",
        "XYZ_Unbekannt": "", "drak_cutlassx": "", "drak": "", "": ""}
# ---- alle Klassen auf einmal, ohne das Test-Spiel: Zuordnung, Zahlen, Rand der Fläche (Fenster „Schilde und Schäden“, „Türen und Luken“, Seite SCHILD)
ALLE = """(klassen)=>{const karte={}, fehler=[];
  for (const c of klassen){ const k=RISS.schluessel(c); karte[c]=k; if (RISS.schluessel(c.toUpperCase())!==k) fehler.push('Großschreibung '+c);
    const fm=RISS.form(c); if (!!fm!==!!k) fehler.push('Form '+c); if (!fm) continue; if (RISS.form(c.toUpperCase())!==fm||fm.key!==k) fehler.push('Zwischenspeicher '+c);
    for (const [cx,cy,lang,breit,kreis] of [[0,0,190,184,126],[100,105,182,152,0],[500,482,440,420,268]]){
      const Z=RISS.zeichnung(fm,cx,cy,lang,breit,kreis), zo=RISS.zonen(Z), text=Z.kontur+Z.linien+Object.values(zo).join('');
      if (!/^M[-0-9. L]+Z/.test(Z.kontur)||/NaN|Infinity|undefined|e[-+]\\d/.test(text)) fehler.push('Zahl '+c);
      const z=(Z.kontur.match(/-?\\d+\\.?\\d*/g)||[]).map(Number); let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,weit=0;
      for (let i=0;i+1<z.length;i+=2){ x0=Math.min(x0,z[i]); x1=Math.max(x1,z[i]); y0=Math.min(y0,z[i+1]); y1=Math.max(y1,z[i+1]); weit=Math.max(weit,Math.hypot(z[i]-cx,z[i+1]-cy)); }
      if (x0<cx-breit/2-.2||x1>cx+breit/2+.2||y0<cy-lang/2-.2||y1>cy+lang/2+.2||(kreis&&weit>kreis+.3)) fehler.push('über den Rand '+c+' '+[x0,x1,y0,y1,weit]);
      if (y1-y0<lang-.4&&Math.max(cx-x0,x1-cx)*2<breit-.4&&!(kreis&&weit>kreis-.4)) fehler.push('nutzt die Fläche nicht '+c+' '+[x0,x1,y0,y1,weit]);
      for (const u of [-480,-250,0,250,480]) for (const li of [false,true]) if (!(Z.hw(u,li)>=0)||!(Z.wand(u,li)>=0)||Z.wand(u,li)>Z.hw(u,li)+.01) fehler.push('Breite '+c+' '+u); } }
  return {karte, fehler: fehler.slice(0,12), zahl: RISS.zahl}}"""
# ---- jede Zeichnung im Fenster „Schilde und Schäden“: Jeder Bereich einer Anlage muss nach dem Beschneiden an der Kontur zu sehen sein.
# Gemessen wird die Fläche, die vom Bereich im Rumpf bleibt: auf einer Zeichenfläche in vierfacher Größe gemalt und ausgezählt, in Pixel² der Zeichnung.
ZONEN = """(mindest)=>{const cv=document.createElement('canvas'); cv.width=cv.height=800; const x=cv.getContext('2d',{willReadFrequently:true}), fehlt=[]; let klein=[1e9,''], zahl=0;
  for (const k of Object.keys(RISS_TAB)){ const fm=RISS.form(k); if (!fm||fm.key!==k) continue; zahl++;
    const Z=RISS.zeichnung(fm,0,0,190,184,126), zo=RISS.zonen(Z), rumpf=new Path2D(Z.kontur);
    for (const [name,d] of Object.entries(zo)) d.split('Z').filter(t=>/\\d/.test(t)).forEach((t,i,alle)=>{ const n=t.match(/-?\\d+\\.?\\d*/g).map(Number);
      const l=Math.max(0,Math.floor(400+4*Math.min(n[0],n[2]))), o=Math.max(0,Math.floor(400+4*Math.min(n[1],n[3]))), r=Math.min(800,Math.ceil(400+4*Math.max(n[0],n[2]))), u=Math.min(800,Math.ceil(400+4*Math.max(n[1],n[3])));
      x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,800,800); x.setTransform(4,0,0,4,400,400); x.save(); x.clip(rumpf); x.fill(new Path2D(t+'Z')); x.restore();
      let a=0; if (r>l&&u>o){ const b=x.getImageData(l,o,r-l,u-o).data; for (let j=3;j<b.length;j+=4) a+=b[j]; } a=a/255/16;
      const wo=k+' '+name+(alle.length>1? (i? ' links':' rechts'):''); if (a<klein[0]) klein=[Math.round(a),wo]; if (!(a>=mindest)) fehlt.push(wo+' '+Math.round(a)); }); }
  return {zahl, fehlt, klein}}"""
# ---- was eine Ansicht gerade zeigt
L_RISS = """(cls)=>{const s=document.getElementById('lsRissS'), g=s.querySelector('g[transform]'), fm=RISS.form(cls), r=g.getBoundingClientRect(), o=s.getBoundingClientRect(), f=566/o.width, d=g.querySelector('path').getAttribute('d');
  return {u: document.getElementById('lsRissU').textContent, eigen: !!fm&&d===fm.R.rumpf, d, box: [(r.left-o.left)*f,(r.top-o.top)*f,(r.right-o.left)*f,(r.bottom-o.top)*f].map(v=>Math.round(v)),
    blass: /blass/.test(s.getAttribute('class')), breite: document.getElementById('lsBreite').textContent, cls: get(F,'vehicle.state.className')||''}}"""
L_LAGE = """(cls)=>{const s=document.getElementById('lsLageS'), g=s&&s.querySelector('#lsLaS g[transform]'); if (!g) return null; const fm=RISS.form(cls), t=i=>document.getElementById(i).textContent, p1=g.querySelector('path'); let weit=0;
  for (const p of g.querySelectorAll('path')){ const L=p.getTotalLength(), m=p.getCTM(); if (!L) continue; for (let i=0;i<=160;i++){ const q=p.getPointAtLength(L*i/160).matrixTransform(m); weit=Math.max(weit,Math.hypot(q.x-205,q.y-206)); } }
  return {u: t('lsLaU'), eigen: !!fm&&p1.getAttribute('d')===fm.R.rumpf, weit: Math.round(weit), rand: p1.getAttribute('stroke'), fl: [0,1,2,3].map(i=>t('lsLn'+i)+' '+t('lsLv'+i)).join(', '),
    kl: [0,1,2,3].map(i=>document.getElementById('lsLv'+i).className.replace(/^mo ?/,'')).join(','), g: t('lsLaG'), hp: t('lsLaHp'), lage: document.getElementById('lsLage').checkVisibility(),
    polar: !!(document.getElementById('lsPolar')&&document.getElementById('lsPolar').checkVisibility()), ring: document.querySelectorAll('#lsLaR path').length, cls: get(F,'vehicle.state.className')||''}}"""
K_DEF = """(cls)=>{const fm=RISS.form(cls), Z=RISS.zeichnung(fm,0,0,190,184,126), zo=Z? RISS.zonen(Z):null, h=document.getElementById('hullBody'), b=h.getBBox(), a=i=>document.getElementById(i).getAttribute('d'); let weit=0;
  const L=h.getTotalLength(); for (let i=0;i<=300;i++){ const q=h.getPointAtLength(L*i/300); weit=Math.max(weit,Math.hypot(q.x,q.y+2)); }
  return {eigen: !!Z&&a('hullBody')===Z.kontur&&a('hullClipP')===Z.kontur&&a('hullCracks')===Z.kontur&&a('hullLines')===Z.linien&&COMP.every(c=>a('z_'+c[0])===zo[c[0]]), clip: document.getElementById('zoneG').getAttribute('clip-path')||'',
    box: [b.x,b.y,b.x+b.width,b.y+b.height].map(v=>Math.round(v*10)/10), weit: Math.round(weit), d: a('hullBody'), zone: a('z_radr'), linien: a('hullLines'), rand: h.getAttribute('stroke'),
    sicht: document.getElementById('def').checkVisibility(), cls: get(F,'vehicle.state.className')||''}}"""
K_TUER = """(cls)=>{const Z=RISS.zeichnung(RISS.form(cls),100,105,182,152), a=i=>document.getElementById(i).getAttribute('d'), b=document.getElementById('doorHull').getBBox();
  const m=[...document.querySelectorAll('#doorMarks .dm')].map(g=>(g.getAttribute('transform').match(/-?\\d+\\.?\\d*/g)||[]).map(Number));
  return {eigen: !!Z&&a('doorHull')===Z.kontur&&a('doorLines')===Z.linien, box: [b.x,b.y,b.x+b.width,b.y+b.height].map(v=>Math.round(v*10)/10), marken: m, d: a('doorHull'), linien: a('doorLines'),
    wand: Z? [Z.wand((98-105)/182*1000,true),Z.wand((98-105)/182*1000,false)].map(v=>Math.round(v*10)/10):null, namen: shipRec&&shipRec.doors||[], sicht: document.getElementById('doors').checkVisibility(), cls: get(F,'vehicle.state.className')||''}}"""
M_SCHILD = """(cls)=>{const d=MFDS.find(x=>x.pid==='schild'); if (!d) return null; const g=d.pg.querySelector('[data-r="hull"]'), Z=RISS.zeichnung(RISS.form(cls),500,482,440,420,268), p=g.querySelector('path'), b=g.getBBox(); let weit=0;
  const L=p.getTotalLength(); for (let i=0;i<=300;i++){ const q=p.getPointAtLength(L*i/300); weit=Math.max(weit,Math.hypot(q.x-500,q.y-482)); }
  return {eigen: !!Z&&g.children.length===2&&p.getAttribute('d')===Z.kontur&&g.children[1].getAttribute('d')===Z.linien, allgemein: !!g.querySelector('.gl'), kl: g.getAttribute('class'), weit: Math.round(weit),
    box: [b.x,b.y,b.x+b.width,b.y+b.height].map(v=>Math.round(v)), farbe: getComputedStyle(p).stroke, cls: M.cls||''}}"""
async def main():
    ctl()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"]); errs = []; seiten = []
        async def neu(url, w=1920, h=1080):
            c = await b.new_context(viewport={"width": w, "height": h}); g = await c.new_page(); g.sent = []; seiten.append(g)
            g.on("pageerror", lambda e: errs.append(url + " " + str(e)[:300])); g.on("request", lambda r: g.sent.append(r.post_data) if "/api/aktion" in r.url else None)
            await g.goto(U + url); await g.wait_for_timeout(3000); return g
        # Die Adresse hält die Ansicht fest, ohne sie ins Profil zu schreiben: so stehen zwei Seiten derselben Ansicht nebeneinander
        kk, kf, lb, lk, m = await neu("/klassik?view=combat"), await neu("/klassik?view=flight"), await neu("/leitstand?view=sheet"), await neu("/leitstand?view=combat"), await neu("/mfd")
        async def stand(cls):  # was die fünf Seiten zeigen, sobald alle das Fahrzeug haben
            for _ in range(6):
                z = [await kk.evaluate(K_DEF, cls), await kf.evaluate(K_TUER, cls), await lb.evaluate(L_RISS, cls), await lk.evaluate(L_LAGE, cls), await m.evaluate(M_SCHILD, cls)]
                if all(x and x["cls"] == cls for x in z): break
                await kk.wait_for_timeout(700)
            return z
        async def zeige(warte=2200, **kw):
            ctl(**kw); await kk.wait_for_timeout(warte); return await stand(kw.get("cls", BASIS["cls"]) if not kw.get("foot") else "")

        # ---- Tabelle und Zuordnung
        try: je, ohne = W.pruefen(); fehler = ""
        except SystemExit as x: je, ohne, fehler = {}, [], str(x)
        check("Tabelle: Jeder Schlüssel erreicht ein Fahrzeug der Schiffsdaten, jede Zeichnung hat einen Vertreter", not fehler and sorted(je) == ZEICHNUNGEN and all(VERTRETER.values()), fehler or [k for k, v in VERTRETER.items() if not v])
        v = [await kk.evaluate("[LOOK,VERSION,view,RISS.zahl]"), await kf.evaluate("[LOOK,VERSION,view,RISS.zahl]"), await lb.evaluate("[LOOK,VERSION,view,RISS.zahl]"), await lk.evaluate("[LOOK,VERSION,view,RISS.zahl]"), await m.evaluate("[VER,ST.mode,RISS.zahl]")]
        n = len(ZEICHNUNGEN)
        check("alle Seiten melden die Version des Programms und kennen dieselben %d Zeichnungen" % n, v == [["klassik", VERSION, "combat", n], ["klassik", VERSION, "flight", n], ["leitstand", VERSION, "sheet", n], ["leitstand", VERSION, "combat", n], [VERSION, "FLUG", n]], v)
        alle = [await g.evaluate(ALLE, KLASSEN) for g in (kk, lb, m)]
        ab = [c for c in KLASSEN if any(a["karte"][c] != SOLL[c] for a in alle)]
        check("Zuordnung aller %d Klassen der Schiffsdaten, in jeder Ansicht gleich: %d mit eigenem Umriss, auch groß geschrieben" % (len(KLASSEN), sum(1 for c in KLASSEN if SOLL[c])), not ab and sum(1 for c in KLASSEN if SOLL[c]) == sum(len(x) for x in je.values()), ab[:12])
        check("jede Zeichnung rechnet ohne Fehler, bleibt in ihrer Fläche und im Ring der Schilde und nutzt die Fläche aus", all(a["fehler"] == [] and a["zahl"] == n for a in alle), [a["fehler"] for a in alle])
        fest = await m.evaluate("(k)=>Object.fromEntries(k.map(c=>[c,RISS.schluessel(c)]))", list(FEST))
        check("Baureihe, längster Schlüssel, Verweis, ausgenommene Variante, unbekannt und die Grenze am Unterstrich", fest == FEST, {c: [fest[c], FEST[c]] for c in FEST if fest[c] != FEST[c]})
        z = await kk.evaluate(ZONEN.replace("RISS_TAB", json.dumps(dict.fromkeys(ZEICHNUNGEN, 1))), 40)
        check("„Schilde und Schäden“: Bei jeder Zeichnung bleibt von jedem Bereich einer Anlage genug im Umriss zu sehen (mindestens 40 Pixel² der Zeichnung, etwa 6 × 7)", z["zahl"] == n and z["fehlt"] == [], z)
        print("    kleinster Bereich: %s Pixel², %s" % tuple(z["klein"]), flush=True)

        # ---- ein bekanntes Schiff: die Cutlass in jeder Ansicht
        z = await zeige(); kd, kt, lr, ll, ms = z
        check("Leitstand, Blatt „Leitstand“: Der Riss zeigt den eigenen Umriss, darunter „Umriss vereinfacht“, daneben die Breite aus den Schiffsdaten", lr["eigen"] and lr["u"] == "Umriss vereinfacht" and re.fullmatch(r"\d+,\d m", lr["breite"]) and not lr["blass"], lr)
        check("Leitstand, Blatt Kampf: Feld „Schild, Draufsicht“ statt des Polardiagramms, das Schiff im Ring, vier Flächen, Gesamtwert und Schild ab Werk",
              ll and ll["lage"] and not ll["polar"] and ll["eigen"] and ll["u"] == "Umriss vereinfacht" and ll["fl"] == "Vorn 90 %, Heck 40 %, Links 80 %, Rechts 70 %" and ll["kl"] == ",w,," and ll["g"] == "70 %" and ll["hp"].endswith(" HP") and ll["rand"] != "", ll)
        check("Klassik, „Schilde und Schäden“: eigener Umriss mit Linien, die Bereiche der Anlagen liegen darin und sind an der Kontur beschnitten", kd["sicht"] and kd["eigen"] and kd["clip"] == "url(#hullClip)" and kd["linien"] != "", kd)
        seit = [x for x in kt["marken"] if x[2] == 90]
        check("Klassik, „Türen und Luken“: eigener Umriss, drei Türmarken, die seitlichen sitzen an der Bordwand", kt["sicht"] and kt["eigen"] and len(kt["marken"]) == 3 == len(kt["namen"]) and sorted(round(x[0], 1) for x in seit) == [round(100 - kt["wand"][0], 1), round(100 + kt["wand"][1], 1)] and kt["wand"][0] > 5, kt)
        check("MFD, Seite SCHILD: eigener Umriss mit Linien im Ring", ms and ms["eigen"] and not ms["allgemein"] and ms["kl"] == "ship", ms)
        os.makedirs("/tmp/shots", exist_ok=True)
        for name, g in (("klassik_kampf", kk), ("klassik_flug", kf), ("leitstand", lb), ("leitstand_kampf", lk), ("mfd", m)): await g.screenshot(path="/tmp/shots/u57_%s.png" % name)
        eigen_d = {"kd": kd["d"], "kt": kt["d"], "lr": lr["d"]}; zone_eigen = kd["zone"]

        # ---- ohne Eintrag bleibt überall der allgemeine Umriss, und der Wechsel geht in beide Richtungen
        z = await zeige(cls="XYZ_Unbekannt", name="Unbekanntes Schiff"); kd, kt, lr, ll, ms = z
        allg = {"kd": kd["d"], "kt": kt["d"], "lr": lr["d"], "zone": kd["zone"]}
        check("unbekanntes Schiff: allgemeiner Umriss in allen fünf Feldern, im Leitstand „Umriss schematisch“ und samt Triebwerksstrahl im Ring der Schilde, in Klassik die Bereiche ohne Beschnitt",
              not kd["eigen"] and kd["clip"] == "" and kd["linien"] == "" and kd["d"].startswith("M0 -98 L14 -70") and kd["zone"] == "M0 -92 L9 -72 L-9 -72 Z" and not kt["eigen"] and kt["d"].startswith("M100 14 L114 42") and kt["linien"] == ""
              and not lr["eigen"] and lr["u"] == "Umriss schematisch" and not ll["eigen"] and ll["u"] == "Umriss schematisch" and ll["weit"] <= 126 and not ms["eigen"] and ms["allgemein"], z)
        z = await zeige(); kd, kt, lr, ll, ms = z
        check("zurück in der Cutlass: wieder der eigene Umriss, derselbe wie vorher", all(x["eigen"] for x in z) and {"kd": kd["d"], "kt": kt["d"], "lr": lr["d"]} == eigen_d and kd["zone"] == zone_eigen, z)
        z = await zeige(cls="GRIN_ROC_DS", name="Greycat ROC-DS", vtyp="GROUND"); boden = z[2]["d"]
        check("ausgenommene Variante (ROC-DS, Bodenfahrzeug): kein eigener Umriss, der Leitstand zeigt das allgemeine Bodenfahrzeug, auch das im Ring der Schilde", not any(x["eigen"] for x in z) and z[2]["u"] == "Umriss schematisch" and boden != allg["lr"] and z[0]["d"] == allg["kd"] and z[3]["weit"] <= 126, z)
        z = await zeige(cls="GRIN_ROC", name="Greycat ROC", vtyp="GROUND")
        check("ROC: eigener Umriss, auch als Bodenfahrzeug", all(x["eigen"] for x in z) and z[2]["u"] == "Umriss vereinfacht", z)
        a = await zeige(cls="ORIG_300i", name="Origin 300i"); e = await zeige(cls="ORIG_350r", name="Origin 350r")
        check("Verweis: Die 350r zeigt die Zeichnung der 300i", all(x["eigen"] for x in a + e) and a[0]["d"] == e[0]["d"] and a[2]["d"] == e[2]["d"] and a[0]["d"] != eigen_d["kd"], [a[0]["d"][:60], e[0]["d"][:60]])
        z = await zeige(cls="DRAK_Caterpillar", name="Drake Caterpillar"); kd, kt, lr, ll, ms = z
        check("ungleiche Hälften (Caterpillar): Die Mittellinie bleibt in der Mitte, die rechte Seite reicht weiter als die linke, nichts ragt aus dem Feld",
              all(x["eigen"] for x in z) and kd["box"][2] > -kd["box"][0] + 4 and (lr["box"][2] - 190) > (190 - lr["box"][0]) + 8 and (ms["box"][2] - 500) > (500 - ms["box"][0]) + 8 and lr["box"][0] >= 42 and lr["box"][2] <= 338, [kd["box"], lr["box"], ms["box"]])

        # ---- jede Zeichnung einmal in allen fünf Feldern: gezeichnet, im Feld, im Ring
        reihe = ZEICHNUNGEN if not os.environ.get("KURZ") else ZEICHNUNGEN[:6] + ["drak_corsair", "grin_roc", "misc_fury", "aegs_sabre"]; schlecht = []
        for k in reihe:
            c = VERTRETER[k]; z = await zeige(warte=1700, cls=c, name=W.TAB[k].get("n", k), vtyp="GROUND" if k in ("grin_roc", "rsi_ursa", "tmbl_cyclone") else "SPACESHIP"); kd, kt, lr, ll, ms = z; f = []
            if not all(x and x["cls"] == c for x in z): f.append("Fahrzeug kam nicht an")
            if not (kd["eigen"] and kd["clip"] and kd["box"][0] >= -92.3 and kd["box"][2] <= 92.3 and kd["box"][1] >= -95.3 and kd["box"][3] <= 95.3 and kd["weit"] <= 130): f.append("Klassik Schäden %s %s" % (kd["box"], kd["weit"]))
            if not (kt["eigen"] and kt["box"][0] >= 22.7 and kt["box"][2] <= 177.3 and kt["box"][1] >= 12.7 and kt["box"][3] <= 197.3 and all(8 <= x[0] <= 192 and 8 <= x[1] <= 212 for x in kt["marken"])): f.append("Klassik Türen %s %s" % (kt["box"], kt["marken"]))
            if not (lr["eigen"] and lr["u"] == "Umriss vereinfacht" and lr["box"][0] >= 42 and lr["box"][2] <= 338 and lr["box"][1] >= 72 and lr["box"][3] <= 344): f.append("Leitstand Riss %s" % lr["box"])
            if not (ll["eigen"] and ll["u"] == "Umriss vereinfacht" and ll["weit"] <= 126): f.append("Leitstand Kampf %s" % ll["weit"])
            if not (ms["eigen"] and ms["weit"] <= 271 and ms["box"][0] >= 288 and ms["box"][2] <= 712 and ms["box"][1] >= 260 and ms["box"][3] <= 704): f.append("MFD %s %s" % (ms["box"], ms["weit"]))
            if f: schlecht.append(k + ": " + "; ".join(f))
            print("    " + k + ("  " + "; ".join(f) if f else ""), flush=True)
        check("alle %d Zeichnungen nacheinander geflogen: in jedem der fünf Felder der eigene Umriss, im Feld und im Ring der Schilde" % len(reihe), not schlecht, schlecht)

        # ---- Zustand des Rumpfs färbt auch den eigenen Umriss
        normal = (await zeige())[3]["rand"]; z = await zeige(hull=0.35); gelb = [z[0]["rand"], z[3]["rand"], z[4]["kl"]]; z = await zeige(hull=0.15); rot = [z[0]["rand"], z[3]["rand"], z[4]["kl"]]
        check("Rumpf 35 % färbt den Rand des Umrisses gelb, 15 % rot: Klassik, Leitstand Kampf, MFD", gelb[0] == "#ffb13b" and gelb[2] == "ship a" and rot[0] == "#ff3d4d" and rot[2] == "ship r" and len({normal, gelb[1], rot[1]}) == 3, [normal, gelb, rot])
        z = await zeige(faces=[0.2, 0.9, 0.9, 0.9]); ll = z[3]
        check("Leitstand, Blatt Kampf: Die Schildfläche vorn bei 20 % steht rot da", ll["fl"].startswith("Vorn 20 %") and ll["kl"].startswith("x,"), ll)
        z = await zeige(foot=True); kd, kt, lr, ll, ms = z
        check("zu Fuß, ohne Fahrzeug: allgemeiner Umriss, im Leitstand blass", not kd["eigen"] and kd["d"] == allg["kd"] and not lr["eigen"] and lr["blass"] and lr["u"] == "Umriss schematisch" and not ll["eigen"], [kd["d"][:40], lr, ll])
        z = await zeige()

        # ---- schmales Gerät: Der Leitstand zeigt dort die Fenster, auch sie mit dem eigenen Umriss
        h = await neu("/leitstand?view=combat", 390, 844); hd = await h.evaluate(K_DEF, BASIS["cls"])
        check("Leitstand auf dem Handy (390 Punkte breit): Das Fenster „Schilde und Schäden“ zeigt den eigenen Umriss", hd["sicht"] and hd["eigen"] and hd["clip"] == "url(#hullClip)" and await h.evaluate("!LS.passt()"), hd)
        await h.close(); seiten.remove(h)

        check("keine Ansicht hat von selbst einen Befehl an das Spiel gesendet", all(g.sent == [] for g in seiten), [g.sent for g in seiten])
        check("keine Skriptfehler", not errs, errs); await b.close()
    print(ok, "ok", bad, "Fehler")
asyncio.run(main())
