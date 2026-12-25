"""5.8 gegen das Test-Spiel, in allen drei Ansichten zugleich: Schiffe mit Quantum-Störgerät (Snare, Dampener) oder EMP zeigen ihr Gerät
mit den Werten ab Werk (Klassik: Fenster in Kampf, Leitstand: eigener Reiter und Abgang Q9, MFD: Seite in Kampf), auf allen anderen
Schiffen bleibt es verborgen. Die eigene Uhr läuft nur in der Anzeige. Endet ein Quantensprung vorzeitig, steht drei Sekunden der große
rote Hinweis in der Mitte, mit Ton nur bei eingeschalteten Tönen; wird der NAV-Modus nicht bereit, kommt der dezente Hinweis. Beides
lässt sich abschalten. Keine Ansicht sendet dabei von selbst einen Befehl oder schreibt von selbst ins Profil.
Dazu die Raketenliste in Kampf (Klassik und Leitstand): Aufgefallen an der Antares, deren „16×“ als „1…“ dastand.
Aufruf: geraete58.py [geraete] [uhr] [abbruch] [nav] [raketen] [schmal] [englisch]   (ohne Angabe alle Teile; vorher FRISCH=1 MOCK=1 up52.sh;
        dauert sechs bis sieben Minuten)
Für 5.7.0 und älter ist die Prüfung nicht gedacht: Dort gibt es weder die Anzeige noch die beiden Warnungen (dagegen nicht gelaufen)."""
import asyncio, json, os, re, sys, time, urllib.request
from playwright.async_api import async_playwright
U = "http://127.0.0.1:8942"; ok = bad = 0
TEILE = [a for a in sys.argv[1:] if not a.startswith("-")] or ["geraete", "uhr", "abbruch", "nav", "raketen", "schmal", "englisch"]
VERSION = re.search(r'const version = "([\d.]+)"', open("/home/claude/sc5/bridge/main.go", encoding="utf-8").read()).group(1)
HIER = os.path.dirname(os.path.realpath(__file__))
def quelle(*orte):
    for o in orte:
        if os.path.exists(o): return open(o, encoding="utf-8").read()
    raise SystemExit("nicht gefunden: " + orte[0])
# Überlauf messen wie die Prüfung der englischen Fassung: LOVER für ein Blatt des Leitstands, CHECK für die Anzeigen des MFD
LOVER = re.search(r'LOVER = """(.*?)"""', quelle(os.path.join(HIER, "../../../tmp/t52/pruefen_en.py"), "/tmp/t52/pruefen_en.py"), re.S).group(1)
CHECK = re.search(r'CHECK = """(.*?)"""', quelle(os.path.join(HIER, "shot5.py")), re.S).group(1)
BASIS = {"foot": False, "space": True, "landed": False, "gear": False, "cls": "DRAK_Cutlass_Black", "name": "Drake Cutlass Black", "vtyp": "SPACESHIP", "role": "PILOT", "op": "FLIGHT",
         "mm": "SCM", "spool": True, "mmfest": False, "qt": "IDLE", "qeta": None, "qweg": None, "misl": 0, "hull": 0.72, "doors": "CLOSED", "lock": "LOCKED", "arm": False, "pwr": True,
         "pwr_wpn": True, "pwr_shd": True, "pwr_eng": True, "ann": {"thr": "NOMINAL", "cool": "NOMINAL"}, "loc": ["Stanton", "microTech", "Port Tressler"]}
def ctl(**d):  # erst fertig schreiben, dann tauschen: das Test-Spiel liest die Datei laufend
    x = dict(BASIS); x.update(d); json.dump(x, open("/tmp/mock_ctl.json.tmp", "w")); os.replace("/tmp/mock_ctl.json.tmp", "/tmp/mock_ctl.json"); time.sleep(.7)
def check(n, c, i=""):
    global ok, bad; ok += bool(c); bad += not c; print(("  ok     " if c else "  FEHLER ") + n + ("" if c else "  " + str(i)[:int(os.environ.get("GRENZE", 1400))]), flush=True)  # GRENZE=20000 zeigt den ganzen Befund
# Die elf Schiffe mit Gerät ab Werk: Klasse, Name, Name des Reiters, Geräte [Art, Name, große Strecke] in der Reihenfolge der Anzeige.
# Die Werte stehen hier von Hand, abgeschrieben aus den Spieldaten 5.0: So prüft der Lauf auch die Tabelle der Schiffsdaten.
ART = {"snare": "Quantum Snare", "damp": "Quantum Dampener", "emp": "EMP"}
SCHIFFE = [("RSI_Mantis", "RSI Mantis", "Interdiction", [("snare", "Reynie QED", "20 km"), ("damp", "Reynie QED", "12 km")]),
           ("RSI_Scorpius_Antares", "RSI Scorpius Antares", "Interdiction", [("emp", "Magstrand EMP Generator", "1.100 m"), ("damp", "Tidelock QD", "5 km")]),
           ("AEGS_Sabre_Raven_EX", "Aegis Sabre Raven EX", "Interdiction", [("damp", "Vertine QD", "4,75 km")]),
           ("MRAI_Guardian_QI", "Mirai Guardian QI", "Interdiction", [("damp", "Captor QD", "4,5 km")]),
           ("MRAI_Guardian_QI_Collector_Indust", "Mirai Guardian QI Wikelo Special", "Interdiction", [("damp", "Captor QD", "4,5 km")]),
           ("DRAK_Cutlass_Blue", "Drake Cutlass Blue", "Interdiction", [("damp", "Burke QD", "4 km")]),
           ("AEGS_Vanguard_Sentinel", "Aegis Vanguard Sentinel", "EMP", [("emp", "REP-VS EMP Generator", "900 m")]),
           ("AEGS_Avenger_Warlock", "Aegis Avenger Warlock", "EMP", [("emp", "REP-8 EMP Generator", "750 m")]),
           ("ANVL_Hawk", "Anvil Hawk", "EMP", [("emp", "TroMag Burst Generator", "750 m")]),
           ("AEGS_Sabre_Raven", "Aegis Sabre Raven", "EMP", [("emp", "2 × TroMag Burst Generator", "600 m")]),
           ("TMBL_Cyclone_AA", "Tumbril Cyclone AA", "EMP", [("emp", "TroMag Burst Generator", "400 m")])]
MANTIS = {"cls": "RSI_Mantis", "name": "RSI Mantis"}; ANTARES = {"cls": "RSI_Scorpius_Antares", "name": "RSI Scorpius Antares"}
CYCLONE = {"cls": "TMBL_Cyclone_AA", "name": "Tumbril Cyclone AA", "vtyp": "GROUND", "mm": "", "space": False}
def lage(cls, name): return dict(CYCLONE) if cls.startswith("TMBL") else {"cls": cls, "name": name}
# In jeder Seite: den Warnton zählen statt spielen, und mitzählen, wie oft eine Warnung beginnt
HAKEN = """(()=>{ ALARMTON.n=0; ALARMTON.sprung=function(){ this.n++; }; QWARN.zahl={ab:0,nav:0}; const alt=QWARN.neu;
  QWARN.neu=function(){ const w=alt.apply(this,arguments); if(w.ab) this.zahl.ab++; if(w.nav) this.zahl.nav++; return w; }; })()"""
# Klassik: Fenster „Interdiction und EMP“. Geräte [Art, Bezeichnung, Name, große Strecke], Uhren [Stufe, Wort, noch/seit, Zeit, Knopf, Knopf gesperrt], Überlauf
IDEV_K = """(()=>{const e=document.getElementById('idev'); if(!MOUNTED.has('idev')||!e.checkVisibility()) return null; const t=(x,s)=>{const y=x.querySelector(s); return y?y.textContent:''}, k=e.querySelector('.body'), q=e.getBoundingClientRect(), ueber=[];
  if(e.scrollHeight>e.clientHeight+3||e.scrollWidth>e.clientWidth+3||k.scrollHeight>k.clientHeight+3||k.scrollWidth>k.clientWidth+3) ueber.push('Fenster zu klein: '+[e.scrollHeight-e.clientHeight,k.scrollHeight-k.clientHeight,k.scrollWidth-k.clientWidth]);
  for(const x of e.querySelectorAll('*')){ if(x.children.length||!x.textContent.trim()||!x.checkVisibility()) continue; const cs=getComputedStyle(x), r=x.getBoundingClientRect();
    if(cs.overflow==='visible'&&cs.textOverflow!=='ellipsis'){ if(r.width&&(r.right>q.right+2||r.left<q.left-2||r.bottom>q.bottom+2)) ueber.push('ragt heraus: '+x.textContent.trim().slice(0,30)); }
    else if(x.scrollWidth>x.clientWidth+1) ueber.push('abgeschnitten: '+x.textContent.trim().slice(0,30)); }
  return {ger:[...e.querySelectorAll('.idv')].map(x=>[x.id.slice(4), t(x,'.idvH b'), t(x,'.idvH span'), t(x,'.idvG .big')]),
    uhr:[...e.querySelectorAll('.idv')].map(x=>[x.className.replace('idv s-',''), t(x,'.idvU > i'), t(x,'.idvT span'), t(x,'.idvT b'), t(x,'[data-uhr]'), x.querySelector('[data-uhr]').disabled]),
    zeilen:[...e.querySelectorAll('.idvZ')].map(z=>[...z.children].map(c=>c.textContent).join('|')), note:document.getElementById('idvNote').textContent, noteArt:document.getElementById('idvNote').className,
    msl:MOUNTED.has('msl'), ueber, seite:document.documentElement.scrollWidth<=innerWidth+1}})()"""
# Leitstand: Reiter, Blatt „Interdiction“ mit seinen vier Feldern, Abgang Q9 im Anlagenschema
INTER_L = """(()=>{const d=i=>document.getElementById(i), t=i=>{const e=d(i); return e?e.textContent:null}, weg=i=>{const e=d(i); return !e||e.hidden}, aus=i=>{const e=d(i); return !e||e.disabled}, b=document.querySelector('#lsLeiste .lt[data-v="inter"]');
  return {view, modus:viewMode, blatt:document.body.classList.contains('blatt')&&d('lsB').dataset.s===view, reiter:!b?null:b.hidden?'':b.textContent, nr:t('lsBl'), ben:t('lsBen'), titel:t('lsGerT'),
    ger:[0,1].filter(i=>!weg('lsGb'+i)).map(i=>[t('lsGk'+i), t('lsGn'+i), (t('lsGw'+i)+' '+t('lsGe'+i)).trim()]),
    q9:[t('lsNres'), t('lsCt_res'), t('lsCs_res'), d('lsC_res')?d('lsC_res').className:null, !weg('lsMf_res')], mess:[0,1].filter(i=>!weg('lsMr_res'+i)).map(i=>t('lsM_res'+i+'n')+' '+t('lsM_res'+i)),
    uhr:[t('lsUhrT'), t('lsUd'), t('lsUz'), t('lsUv'), t('lsUkb0'), aus('lsUk0'), weg('lsUk1')?null:t('lsUkb1'), weg('lsUk1')?null:t('lsUks1'), aus('lsUk2'),
      [0,1,2,3,4].filter(i=>!weg('lsUs'+i)).map(i=>t('lsUs'+i)+(/ an/.test(d('lsUs'+i).className)?'*':'')).join(' ')],
    check:[0,1,2,3,4,5].filter(i=>!weg('lsCr'+i)).map(i=>[t('lsCn'+i), t('lsCv'+i), d('lsCr'+i).className.replace('cz ','')]), live:[0,1,2,3].map(i=>t('lsGv'+i+'n')+': '+t('lsGv'+i)), ringe:t('lsRingS'),
    q9passt:(e=>!e||!e.parentNode.clientWidth||e.getBoundingClientRect().width<=e.parentNode.getBoundingClientRect().width)(d('lsCs_res')), seite:document.documentElement.scrollWidth<=innerWidth+1}})()"""
# MFD: Seite „inter“. Überschrift, Geräte, Uhr [Gerät, noch/seit, Zeit, von, zweites Gerät, Stufen], Schaltflächen [oben, unten, Gerät der Taste]
INTER_M = """(()=>{const d=MFDS.find(x=>x.pid==='inter'); if(!d) return null; const e=s=>d.pg.querySelector('[data-r="'+s+'"]'), q=s=>{const x=e(s); return x?x.textContent:null}, an=s=>{const x=e(s); return !!x&&!/(^| )off( |$)/.test(x.getAttribute('class')||'')};
  return {slot:MFDS.indexOf(d), kopf:d.svg.querySelector('[data-r="ht"]').textContent, leer:an('leer'), ger:an('da')?[0,1].filter(i=>an('g'+i)).map(i=>[q('k'+i), q('n'+i), q('w'+i)]):[],
    uhr:[q('ut'), q('ud'), q('uz'), q('uv'), q('u2'), [0,1,2,3,4].filter(i=>an('p'+i)).map(i=>q('p'+i+'t')+(/box/.test(e('p'+i+'b').getAttribute('class'))?'*':'')).join(' ')],
    tasten:[0,1,2].map(i=>an('t'+i)?[q('t'+i+'l'), q('t'+i+'t'), e('t'+i+'h').getAttribute('data-u')||'']:null), live:[0,1,2,3].map(i=>q('v'+i+'n')+': '+q('v'+i)), pruef:[0,1].map(i=>q('c'+i+'n')+': '+q('c'+i))}})()"""
MFD_LAGE = "({mode:ST.mode, ger:ST.ger, seiten:MFDS.map(d=>d.pid), soll:pagesFor('KAMPF',MFDS.length)})"
# Der große Hinweis „Quantensprung abgebrochen“ (#qab), in allen drei Ansichten
ABB = """(()=>{const e=document.getElementById('qab'), r=e.getBoundingClientRect(), k=e.firstElementChild, z=e.lastElementChild, cs=getComputedStyle(k), mfd=typeof MFDS!=='undefined';
  return {an:(mfd?!e.hidden:e.classList.contains('show'))&&e.checkVisibility(), kopf:k.textContent, zeile:z.textContent, mitte:Math.abs(r.left+r.width/2-innerWidth/2)<4&&Math.abs(r.top+r.height/2-innerHeight/2)<4,
    drin:r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&k.scrollWidth<=k.clientWidth+1&&z.scrollWidth<=z.clientWidth+1, breit:Math.round(r.width), schrift:Math.round(parseFloat(cs.fontSize)),
    rot:(m=>!!m&&+m[1]>200&&+m[2]<130&&+m[3]<130)(/(\\d+), (\\d+), (\\d+)/.exec(cs.color)), ton:ALARMTON.n, zahl:QWARN.zahl.ab,
    log:mfd?LOG.filter(x=>x.s==='Quantensprung abgebrochen').map(x=>x.c).join(''):document.getElementById('evlog')?[...document.querySelectorAll('#evlog .r')].map(x=>x.textContent).join('|'):''}})()"""
# Der dezente Hinweis „NAV-Modus nicht bereit“: Klassik im Hinweisstreifen der Instrumente, Leitstand im Streifen über dem Kopf und als Marke am
# Quantumantrieb, MFD als rotes Feld in der Kopfzeile, auf der Seite NAV, einmal in Fußzeile und Protokoll
NAV_K = """(()=>{const n=document.getElementById('notice'); return {an:n.classList.contains('show')&&n.checkVisibility(), art:n.className, kopf:document.getElementById('noticeHead').textContent, text:document.getElementById('noticeTxt').textContent,
  toast:document.getElementById('toasts').textContent, kurz:QWARN.navKurz(), zahl:QWARN.zahl.nav, rot:(m=>!!m&&+m[1]>200&&+m[2]<130)(/(\\d+), (\\d+), (\\d+)/.exec(getComputedStyle(n).borderLeftColor))}})()"""  # rot: der Streifen hat einen roten Rand
NAV_L = """(()=>{const d=i=>document.getElementById(i), h=d('lsHinweis'); return {an:!h.hidden&&h.checkVisibility(), art:h.className, kopf:d('lsHk').textContent, text:d('lsHt').textContent, marke:!d('lsT_qd').hasAttribute('hidden'),
  liste:d('lsMl').textContent, kurz:QWARN.navKurz(), zahl:QWARN.zahl.nav, passt:d('lsHt').scrollWidth<=d('lsHt').clientWidth+1&&d('lsHk').scrollWidth<=d('lsHk').clientWidth+1}})()"""
NAV_M = """(()=>{const c=document.getElementById('cnav'), f=document.getElementById('msg'), s=MFDS.find(x=>x.pid==='nav'); return {an:!c.hidden&&c.checkVisibility(), kopf:c.textContent, fuss:f.textContent, fussArt:f.className,
  log:LOG.filter(x=>/^NAV /.test(x.s)).map(x=>x.s+'/'+x.c), kurz:QWARN.navKurz(), zahl:QWARN.zahl.nav, mm:s?s.pg.querySelector('[data-r=mm]').textContent:null, seite:s?[...s.pg.querySelectorAll('text')].filter(t=>/^NAV (NICHT BEREIT|OHNE WIRKUNG)$/.test(t.textContent)).map(t=>t.getAttribute('class')):null}})()"""
# Leitstand: die Reiterleiste. Mit Gerät hat sie 14 Reiter; ist Discord eingeschaltet, steht rechts daneben noch ein Knopf
LEISTE = """(()=>{const t=document.querySelector('#ls .ltabs'), r=[...t.querySelectorAll('.lt')].filter(e=>!e.hidden);
  return {passt:t.scrollWidth<=t.clientWidth+1&&r.every(e=>e.scrollWidth<=e.clientWidth+1)&&document.querySelector('#ls .ltr').getBoundingClientRect().right<=document.getElementById('lsB').getBoundingClientRect().right+1, rand:t.style.getPropertyValue('--tp'), discord:!document.getElementById('lsDc').hidden, reiter:r.length}})()"""
DISCORD_AN = "DC.meldung({an:true,phase:'bereit',kanal:'Staffel',leute:[{name:'A'},{name:'B'},{name:'C'}]})"; DISCORD_AUS = "DC.meldung({phase:'aus',leute:[]})"
OPT_K = """id=>{const r=document.querySelector('#optBody .orow[data-id="'+id+'"]'); if(!r||!r.checkVisibility()) return null; let h=r; while(h&&h.tagName!=='H4') h=h.previousElementSibling;
  return {abschnitt:h?h.textContent:'', an:r.classList.contains('on'), text:r.textContent, passt:r.firstElementChild.scrollWidth<=r.firstElementChild.clientWidth+2}}"""
OPT_M = """id=>{const c=document.getElementById(id); if(!c||!c.closest('label').checkVisibility()) return null; return {abschnitt:c.closest('section').querySelector('h3').textContent, an:c.checked, text:c.closest('label').textContent}}"""
SOLL_OPT = {"qtAb": "Warnung bei abgebrochenem Quantensprung", "navH": "Hinweis, wenn der NAV-Modus nicht bereit wird"}


# Raketenliste in Kampf (Klassik und Leitstand, dieselbe Liste): jede abgeschnittene Zelle, getrennt nach Kopfzeile und Zahlen ("eng") und Namen
RAKETEN = """(() => { const L = document.getElementById('mslList'); if (!L || !L.checkVisibility()) return {fehlt: true};
  const SP = ['Anzahl', 'Name', 'Lenkung', 'Größe', 'Schaden', 'Aufschalten', 'Tempo'], eng = [], namen = [], reihen = [...L.querySelectorAll('.mrow')];
  for (const r of reihen) [...r.children].forEach((c, i) => { if (!c.checkVisibility() || c.scrollWidth <= c.clientWidth) return; (i === 1 && !r.classList.contains('mh') ? namen : eng).push(SP[i] + ' „' + c.textContent + '“ ' + c.clientWidth + ' von ' + c.scrollWidth); });
  const daten = reihen.filter(r => !r.classList.contains('mh'));
  return {n: daten.length, eng, namen, zahlen: daten.map(r => r.children[0].textContent), schaden: daten.map(r => r.children[4].textContent)}; })()"""
# Alle Raketen der Schiffstabelle, jede mit der größten Stückzahl, die ein Schiff von ihr trägt: Die Seite bekommt sie als Bestückung des
# geflogenen Schiffs untergeschoben und zeichnet die Liste selbst. RAKETEN_ZURUECK stellt die Tabelle wieder her.
RAKETEN_ALLE = """(() => { const alle = new Map(); for (const s of Object.values(SDB)) for (const m of (s.msl || [])) { const a = alle.get(m[0]); if (!a || a[5] < m[5]) alle.set(m[0], m); }
  const k = (get(F, 'vehicle.state.className') || '').toLowerCase(); window._mslAlt = [k, SDB[k]]; SDB[k] = Object.assign({}, SDB[k], {msl: [...alle.values()]}); shipKey = ''; return alle.size; })()"""
RAKETEN_ZURUECK = "(() => { if (window._mslAlt) { SDB[window._mslAlt[0]] = window._mslAlt[1]; window._mslAlt = null; shipKey = ''; } })()"
async def main():
    ctl()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"]); errs = []
        async def neu(url, profil, w=1920, h=1080):  # jede Ansicht in ihrem eigenen Profil: Schreibt eine ins Profil, laden die anderen nicht neu
            c = await b.new_context(viewport={"width": w, "height": h}); await c.add_cookies([{"name": "scp", "value": str(profil), "url": U}])
            g = await c.new_page(); g.sent = []; g.prof = []; g.on("pageerror", lambda e: errs.append(url + " " + str(e)[:300]))
            def anfrage(r):
                if r.method != "POST": return
                if "/api/aktion" in r.url: g.sent.append(json.loads(r.post_data).get("name"))
                elif r.url.endswith("/api/profil"): g.prof.append(r.post_data[:200])
            g.on("request", anfrage); await g.goto(U + url); await g.wait_for_timeout(3000); await g.evaluate(HAKEN); return g
        async def menu_k(g, auf):  # Optionen der klassischen Ansicht und des Leitstands öffnen oder schließen
            if auf: await g.evaluate("openOpt()")
            else: await g.evaluate("closeOpt()")
            await g.wait_for_timeout(500)
        async def schalte_k(g, zeile):  # ein Tipp auf die Zeile in den Optionen, wie der Spieler
            await menu_k(g, True); await g.click('#optBody .orow[data-id="%s"]' % zeile); await g.wait_for_timeout(500); await menu_k(g, False)
        async def schalte_m(g, kasten):
            await g.click("#bmenu"); await g.wait_for_timeout(500); await g.click("label:has(#%s)" % kasten); await g.wait_for_timeout(500); await g.evaluate("document.getElementById('menu').close()"); await g.wait_for_timeout(300)
        async def seite_m(g): z = await g.evaluate(INTER_M); return g.locator(".mfd").nth(z["slot"]) if z else None
        async def alle(js): return [await k.evaluate(js), await l.evaluate(js), await m.evaluate(js)]
        async def leer(*seiten):
            for g in seiten: g.sent.clear(); g.prof.clear()

        k, l, m = await neu("/klassik", 1), await neu("/leitstand", 2), await neu("/mfd", 3); await leer(k, l, m)
        z = [await k.evaluate("[LOOK,VERSION,viewMode,PROF.n]"), await l.evaluate("[LOOK,VERSION,viewMode,PROF.n]"), await m.evaluate("[VER,ST.pin||'',PROF.n]")]
        check("alle drei Ansichten melden die Version des Programms und stehen auf Auto, jede in ihrem eigenen Profil", z == [["klassik", VERSION, "auto", 1], ["leitstand", VERSION, "auto", 2], [VERSION, "", 3]], z)

        if "geraete" in TEILE:
            # ---- Ohne Gerät bleibt alles verborgen: Cutlass Black im Kampfmodus
            ctl(op="COMBAT"); await k.wait_for_timeout(2600)
            zk = await k.evaluate("({view, idev:MOUNTED.has('idev'), msl:MOUNTED.has('msl')})"); zl = await l.evaluate(INTER_L); zm = await m.evaluate(MFD_LAGE)
            check("Cutlass Black, Klassik: Kampf ohne das Fenster „Interdiction und EMP“, die Raketen stehen da", zk == {"view": "combat", "idev": False, "msl": True}, zk)
            check("Cutlass Black, Leitstand: kein Reiter „Interdiction“, der Abgang Q9 bleibt Reserve, zwölf Blätter", zl["view"] == "combat" and zl["reiter"] == "" and zl["q9"] == ["Reserve", "Reserve", "Nicht belegt", "la lc hatch", False] and zl["nr"] == "3 / 12", zl)
            check("Cutlass Black, MFD: Kampf ohne die Seite INTERDICTION", zm["mode"] == "KAMPF" and zm["ger"] is False and "inter" not in zm["seiten"] and "inter" not in zm["soll"], zm)
            await m.evaluate("MFDS[0].mount('inter')"); await m.wait_for_timeout(700); z = await m.evaluate(INTER_M)
            check("MFD: Von Hand gewählt sagt die Seite „KEIN GERÄT“", z and z["leer"] and z["ger"] == [] and z["kopf"] == "INTERDICTION" and "KEIN GERÄT" in await m.evaluate("MFDS[0].pg.textContent"), z); await m.evaluate("assignPages(true)")

            # ---- Mantis: „Auto“ wechselt nie auf den Reiter, der Spieler wählt ihn selbst
            ctl(op="COMBAT", **MANTIS); await k.wait_for_timeout(2600); zl = await l.evaluate(INTER_L); zm = await m.evaluate(MFD_LAGE)
            check("Mantis, Leitstand: Der Reiter „Interdiction“ steht in der Leiste, Auto bleibt auf Kampf, dreizehn Blätter", zl["view"] == "combat" and zl["modus"] == "auto" and zl["reiter"] == "Interdiction" and zl["nr"] == "3 / 13", zl)
            check("Mantis, Leitstand: Die Reiterleiste passt mit dem zusätzlichen Reiter in ihren Platz", await l.evaluate("(()=>{const t=document.querySelector('#ls .ltabs');return t.scrollWidth<=t.clientWidth+1&&[...t.querySelectorAll('.lt')].every(e=>e.hidden||e.scrollWidth<=e.clientWidth+1)})()"))
            check("Mantis, MFD: INTERDICTION steht in Kampf an zweiter Stelle", zm["mode"] == "KAMPF" and zm["ger"] is True and zm["seiten"][:2] == ["waffen", "inter"] and zm["soll"][1] == "inter", zm)
            await l.click('#lsLeiste .lt[data-v="inter"]'); await l.wait_for_timeout(1500); zl = await l.evaluate(INTER_L)
            check("Leitstand: Ein Tipp auf den Reiter öffnet das Blatt „Quantum Enforcement“ (4 / 13)", zl["view"] == "inter" and zl["modus"] == "inter" and zl["blatt"] and zl["nr"] == "4 / 13" and zl["ben"] == "Quantum Enforcement" and zl["titel"] == "Quantum Enforcement", zl)
            check("Die Wahl des Reiters ist die einzige Änderung im Profil, gesendet wurde nichts", len(l.prof) >= 1 and k.prof + m.prof == [] and k.sent + l.sent + m.sent == [], [k.prof, l.prof, m.prof, k.sent, l.sent, m.sent]); await leer(k, l, m)
            # zweite Geräte desselben Profils im Hochformat: Sie messen nur, ob alles passt
            kh, lh = await neu("/klassik", 1, 1080, 1920), await neu("/leitstand", 2, 1080, 1920)
            check("Leitstand im Hochformat, zweites Gerät desselben Profils: zeigt die gewählte Ansicht, ohne selbst ins Profil zu schreiben", await lh.evaluate("view") == "inter" and lh.prof == [] and kh.prof == [], [await lh.evaluate("[view,viewMode]"), lh.prof, kh.prof])
            for g in (l, lh): await g.evaluate(DISCORD_AN)
            await l.wait_for_timeout(900); z = [await l.evaluate(LEISTE), await lh.evaluate(LEISTE)]
            check("Leitstand, quer und hoch: Auch mit dem Discord-Knopf daneben passen alle 14 Reiter in die Leiste", all(x["passt"] and x["discord"] and x["reiter"] == 14 for x in z), z)
            for g in (l, lh): await g.evaluate(DISCORD_AUS)

            # ---- Alle elf Schiffe: Geräte, Namen und Reichweiten wie in den Spieldaten, in jeder Ansicht, nichts läuft über
            schlecht = []
            for cls, name, reiter, ger in SCHIFFE:
                ctl(op="COMBAT", **lage(cls, name)); await k.wait_for_timeout(2600)
                soll_k = [[a, ART[a], n, s] for a, n, s in ger]; soll_l = [[ART[a], n, s] for a, n, s in ger]; soll_m = [[ART[a].upper(), n.upper()[:27], s] for a, n, s in ger]
                for wo, g in (("Klassik quer", k), ("Klassik hoch", kh)):
                    z = await g.evaluate(IDEV_K)
                    if not z or z["ger"] != soll_k or z["ueber"] or z["msl"] or not z["seite"] or z["note"] != "Werte ab Werk": schlecht.append([name, wo, z])
                for wo, g in (("Leitstand quer", l), ("Leitstand hoch", lh)):
                    z = await g.evaluate(INTER_L); ov = await g.evaluate(LOVER)
                    if z["view"] != "inter" or not z["blatt"] or z["reiter"] != reiter or z["ger"][:len(ger)] != soll_l or z["q9"][0] != "Gerät" or z["q9"][3] != "la lc norm" or not z["q9"][4] or z["uhr"][0] != {"snare": "Snare", "damp": "Dampener", "emp": "EMP"}[ger[0][0]] \
                            or (len(ger) == 1 and len(z["ger"]) == 2 and z["ger"][1][0] != "Raketen ab Werk") or ov or not z["seite"] or not z["q9passt"]: schlecht.append([name, wo, z, ov])  # q9passt: der Gerätename am Abgang Q9 ist nicht abgeschnitten
                z = await m.evaluate(INTER_M); ov = await m.evaluate(CHECK)
                if not z or z["kopf"] != reiter.upper() or z["ger"] != soll_m or z["leer"] or z["slot"] != 1 or ov["over"] or ov["clash"]: schlecht.append([name, "MFD", z, ov["over"], ov["clash"]])
            check("alle elf Schiffe: Geräte, Namen und Reichweiten stimmen in Klassik, Leitstand und MFD, quer und hoch läuft nichts über", not schlecht, schlecht)
            await k.screenshot(path="/tmp/shots/g58_klassik.png"); await l.screenshot(path="/tmp/shots/g58_leitstand.png"); await m.screenshot(path="/tmp/shots/g58_mfd.png"); await kh.screenshot(path="/tmp/shots/g58_klassik_hoch.png"); await lh.screenshot(path="/tmp/shots/g58_leitstand_hoch.png")

            # ---- Einzelheiten an drei Schiffen
            ctl(op="COMBAT", **MANTIS); await k.wait_for_timeout(2600); zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L); zm = await m.evaluate(INTER_M)
            check("Mantis, Klassik: Snare mit Laden 90 s, Entladen 30 s, Abklingen 1 s, Abstand 30 km; Dampener ohne Ladezeit, Abstand 4 km",
                  zk["zeilen"] == ["Ladezeit|90 s|Entladezeit|30 s|Abklingzeit|1 s|Waffenruhe-Abstand|30 km", "Einschalten|ohne Ladezeit|Waffenruhe-Abstand|4 km"], zk["zeilen"])
            check("Mantis, Leitstand: Q9 trägt „Interdiction“ mit dem Gerät und beiden Reichweiten", zl["q9"] == ["Gerät", "Interdiction", "Reynie QED", "la lc norm", True] and zl["mess"] == ["Snare 20 km", "Damp. 12 km"], [zl["q9"], zl["mess"]])
            check("Mantis, Leitstand: „Vor dem Auslösen“ nennt, was das Spiel meldet, und was du selbst prüfen musst",
                  zl["check"] == [["Waffen-Energie", "Ein", "live"], ["Quantumantrieb", "Bereit", "live"], ["Waffenruhezone", "Nein", "live"], ["Über 30 km von jeder Waffenruhezone", "Selbst prüfen", "selbst"], ["Aktive Snare: hohe IR- und EM-Signatur", "Hinweis", "hinweis"]]
                  and zl["live"] == ["Waffen-Energie: Ein", "Quantumantrieb: Bereit", "Waffenruhezone: Nein", "Flugmodus: SCM"] and "SNARE 20 km" in zl["ringe"] and "DAMPENER 12 km" in zl["ringe"], [zl["check"], zl["live"], zl["ringe"]])
            check("Mantis, MFD: Schaltflächen SNARE, DAMPENER und UHR AUF NULL, darunter die Werte vom Spiel",
                  zm["tasten"] == [["SNARE", "LADEN GESTARTET", "snare"], ["DAMPENER", "EINGESCHALTET", "damp"], ["UHR", "AUF NULL", ""]] and zm["live"] == ["WAFFEN-ENERGIE: EIN", "QUANTUMANTRIEB: BEREIT", "WAFFENRUHEZONE: NEIN", "FLUGMODUS: SCM"]
                  and zm["pruef"][0] == "Über 30 km von jeder Waffenruhezone: SELBST PRÜFEN", zm)
            ctl(op="COMBAT", arm=True, pwr_wpn=False, **MANTIS); await k.wait_for_timeout(2600); zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L); zm = await m.evaluate(INTER_M)
            check("in der Waffenruhezone, Waffen-Energie aus: Nur die Zone ist gewertet (Klassik Kopfzeile, Leitstand Prüfzeile, MFD Wert), die Energie steht ohne Wertung da",
                  zk["note"] == "Waffenruhezone" and "a" in zk["noteArt"].split() and zl["check"][0] == ["Waffen-Energie", "Aus", "live"] and zl["check"][2] == ["Waffenruhezone", "Ja", "live w"] and zm["live"][0] == "WAFFEN-ENERGIE: AUS" and zm["live"][2] == "WAFFENRUHEZONE: JA", [zk["note"], zk["noteArt"], zl["check"], zm["live"]])
            ctl(op="COMBAT", **{"cls": "AEGS_Sabre_Raven", "name": "Aegis Sabre Raven"}); await k.wait_for_timeout(2600); zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L)
            check("Sabre Raven: zwei EMP, Distortion je Gerät, der Platz ist umrüstbar", zk["zeilen"] == ["Ladezeit|15 s|Auslösezeit|0,75 s|Abklingzeit|12 s|Distortion je Gerät|2.750|Platz|umrüstbar"] and zl["mess"] == ["EMP 600 m", "Laden 15 s"] and zl["check"][-1] == ["Eigene Staffel außerhalb 600 m", "Selbst prüfen", "selbst"], [zk["zeilen"], zl["mess"], zl["check"]])
            await kh.close(); await lh.close()

            # ---- Die gespeicherte Wahl „Interdiction“ gilt ohne Gerät als Auto und bleibt im Profil stehen
            await leer(k, l, m); ctl(); await l.wait_for_timeout(2600); a = await l.evaluate(INTER_L)
            await l.reload(); await l.wait_for_timeout(3000); await l.evaluate(HAKEN); e = await l.evaluate(INTER_L)
            ctl(**MANTIS); await l.wait_for_timeout(2600); z = await l.evaluate(INTER_L)
            check("Leitstand: Ohne Gerät zeigt die gewählte Ansicht „Interdiction“, was Auto zeigt, auch nach dem Neuladen; in der Mantis steht das Blatt wieder da. Ins Profil schreibt dabei nichts",
                  a["view"] == "sheet" and a["reiter"] == "" and e["view"] == "sheet" and z["view"] == "inter" and z["modus"] == "inter" and l.prof == [], [a["view"], a["reiter"], e["view"], z["view"], z["modus"], l.prof])
            check("bis hier hat keine Ansicht von selbst etwas gesendet oder ins Profil geschrieben", k.sent + l.sent + m.sent == [] and k.prof + l.prof + m.prof == [], [k.sent, l.sent, m.sent, k.prof, l.prof, m.prof])

        if "uhr" in TEILE:
            # ---- Die eigene Uhr: Sie zählt in der Anzeige, sendet nichts und schreibt nichts ins Profil
            await l.evaluate("pickView('inter')"); ctl(op="COMBAT", **MANTIS); await k.wait_for_timeout(2600); await leer(k, l, m); sm = await seite_m(m)
            zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L); zm = await m.evaluate(INTER_M)
            check("Mantis in Ruhe: beide Uhren aus, die Tasten heißen „Laden gestartet“ und „Eingeschaltet“",
                  zk["uhr"] == [["ruhe", "Aus", "", "—", "Laden gestartet", False], ["ruhe", "Aus", "", "—", "Eingeschaltet", False]] and zl["uhr"] == ["Snare", "", "—", "", "Laden gestartet", False, "Eingeschaltet", "Dampener Aus", True, "Aus* Lädt auf Geladen Aktiv Entlädt"]
                  and zm["uhr"] == ["SNARE", "", "--:--", "", "DAMPENER  AUS", "AUS* LÄDT AUF GELADEN AKTIV ENTLÄDT"], [zk["uhr"], zl["uhr"], zm["uhr"]])
            await k.click("#idvK_snare"); await l.click("#lsUk0"); await sm.locator('[data-r="t0h"]').click(); await k.wait_for_timeout(900)
            zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L); zm = await m.evaluate(INTER_M); zeit = re.compile(r"1:(30|2[89])$")
            check("ein Tipp auf „Laden gestartet“: Die Snare lädt, die Uhr zählt von 1:30 herunter, die Taste heißt „Ausgelöst“",
                  zk["uhr"][0][:3] == ["lad", "Lädt auf", "noch"] and zeit.match(zk["uhr"][0][3]) and zk["uhr"][0][4:] == ["Ausgelöst", False] and zl["uhr"][1] == "noch" and zeit.match(zl["uhr"][2]) and zl["uhr"][3] == "/ 1:30" and zl["uhr"][4] == "Ausgelöst"
                  and zl["uhr"][9] == "Aus Lädt auf* Geladen Aktiv Entlädt" and zm["uhr"][1] == "NOCH" and zeit.match(zm["uhr"][2]) and zm["uhr"][3] == "/ 1:30" and zm["uhr"][5] == "AUS LÄDT AUF* GELADEN AKTIV ENTLÄDT" and zm["tasten"][0] == ["SNARE", "AUSGELÖST", "snare"], [zk["uhr"], zl["uhr"], zm["uhr"], zm["tasten"]])
            check("Leitstand: Der Abgang Q9 nennt den Stand der Uhr", zl["q9"][2] == "Snare Lädt auf", zl["q9"])
            # Neuladen der Seite: Der Stand bleibt (Sitzung des Browsers), ins Profil geht nichts
            await k.reload(); await k.wait_for_timeout(3000); await k.evaluate(HAKEN); zk = await k.evaluate(IDEV_K)
            check("Klassik neu geladen: Die Uhr läuft weiter", zk and zk["uhr"][0][:3] == ["lad", "Lädt auf", "noch"] and re.match(r"1:[12]\d$", zk["uhr"][0][3]), zk and zk["uhr"])
            # zu Fuß und zurück: Der Stand bleibt stehen. Anderes Schiff: Es beginnt bei null.
            ctl(foot=True, **MANTIS); await k.wait_for_timeout(2000); ctl(op="COMBAT", **MANTIS); await k.wait_for_timeout(2600); zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L)
            check("Sitz verlassen und zurück: Die Uhr läuft weiter", zk["uhr"][0][0] == "lad" and zl["uhr"][9] == "Aus Lädt auf* Geladen Aktiv Entlädt", [zk["uhr"], zl["uhr"]])
            await k.click("#idvK_snare"); await l.click("#lsUk0"); await sm.locator('[data-r="t0h"]').click(); await k.click("#idvK_damp"); await l.click("#lsUk1"); await sm.locator('[data-r="t1h"]').click(); await k.wait_for_timeout(900)
            zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L); zm = await m.evaluate(INTER_M)
            check("„Ausgelöst“ und „Eingeschaltet“: Snare und Dampener aktiv, die Uhren zählen vorwärts, die Ringe im Leitstand tragen „AKTIV“",
                  [x[:3] for x in zk["uhr"]] == [["aktiv", "Aktiv", "seit"], ["aktiv", "Aktiv", "seit"]] and zk["uhr"][0][4] == "Abgeschaltet" and zk["uhr"][1][4] == "Ausgeschaltet" and zl["uhr"][1] == "seit" and zl["uhr"][4] == "Abgeschaltet" and zl["uhr"][6] == "Ausgeschaltet"
                  and re.match(r"Dampener Aktiv 0:0\d$", zl["uhr"][7]) and "SNARE 20 km / AKTIV" in zl["ringe"] and "DAMPENER 12 km / AKTIV" in zl["ringe"] and zm["uhr"][1] == "SEIT" and re.match(r"DAMPENER  AKTIV  0:0\d$", zm["uhr"][4])
                  and zm["tasten"] == [["SNARE", "ABGESCHALTET", "snare"], ["DAMPENER", "AUSGESCHALTET", "damp"], ["UHR", "AUF NULL", "*"]], [zk["uhr"], zl["uhr"], zl["ringe"], zm["uhr"], zm["tasten"]])
            await k.click("#idvK_snare"); await l.click("#lsUk0"); await sm.locator('[data-r="t0h"]').click(); await k.wait_for_timeout(900); zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L); zm = await m.evaluate(INTER_M)
            check("„Abgeschaltet“: Die Snare entlädt 31 s lang (Entladen und Abklingen), solange ist ihre Taste gesperrt",
                  zk["uhr"][0][:3] == ["entl", "Entlädt", "noch"] and re.match(r"0:(31|30|29)$", zk["uhr"][0][3]) and zk["uhr"][0][4:] == ["Läuft ab", True] and zl["uhr"][3] == "/ 0:31" and zl["uhr"][4:6] == ["Läuft ab", True] and zm["uhr"][3] == "/ 0:31" and zm["tasten"][0] == ["SNARE", "LÄUFT AB", ""], [zk["uhr"], zl["uhr"], zm["uhr"], zm["tasten"]])
            # Sperre: gesperrte Bedienung hält auch die Uhr an ihrem Stand fest. Die Sperre selbst merkt sich das Profil: Das ist ein Tipp des Spielers.
            vor = k.prof + l.prof + m.prof; await k.click("#lockBtn"); await k.wait_for_timeout(400); await k.click("#idvK_damp", force=True); await k.wait_for_timeout(600); a = await k.evaluate(IDEV_K); await k.click("#lockBtn"); await k.wait_for_timeout(400)
            await l.click("#lsSperre"); await l.wait_for_timeout(400); await l.click("#lsUk1", force=True); await l.wait_for_timeout(600); e = await l.evaluate(INTER_L); await l.click("#lsSperre"); await l.wait_for_timeout(400)
            check("Bedienung gesperrt: Ein Tipp auf eine Taste der Uhr ändert nichts. Bis dahin stand nichts Neues im Profil", await k.evaluate("!controlsLocked") and a["uhr"][1][0] == "aktiv" and await l.evaluate("!controlsLocked") and e["uhr"][6] == "Ausgeschaltet" and vor == [], [a["uhr"], e["uhr"], vor])
            k.prof.clear(); l.prof.clear()
            await k.click('#idv_snare [data-uhr0]'); await k.click("#idvK_damp"); await l.click("#lsUk2"); await sm.locator('[data-r="t2h"]').click(); await k.wait_for_timeout(900); zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L); zm = await m.evaluate(INTER_M)
            check("„Auf null“ und „Ausgeschaltet“: alle Uhren wieder aus", [x[0] for x in zk["uhr"]] == ["ruhe", "ruhe"] and zl["uhr"][9].startswith("Aus*") and zl["uhr"][7] == "Dampener Aus" and zl["uhr"][8] is True and zm["uhr"][2] == "--:--" and zm["uhr"][4] == "DAMPENER  AUS", [zk["uhr"], zl["uhr"], zm["uhr"]])
            await k.click("#idvK_snare"); await l.click("#lsUk0"); await sm.locator('[data-r="t0h"]').click(); await k.wait_for_timeout(600)
            ctl(op="COMBAT", **ANTARES); await k.wait_for_timeout(2600); a = [await k.evaluate(IDEV_K), await l.evaluate(INTER_L), await m.evaluate(INTER_M)]
            ctl(op="COMBAT", **MANTIS); await k.wait_for_timeout(2600); e = [await k.evaluate(IDEV_K), await l.evaluate(INTER_L), await m.evaluate(INTER_M)]
            check("anderes Schiff: Die Uhren der Antares (EMP und Dampener) beginnen bei null, und zurück in der Mantis ebenso",
                  [x[0] for x in a[0]["uhr"]] == ["ruhe", "ruhe"] and a[1]["uhr"][0] == "EMP" and a[1]["uhr"][9] == "Aus* Lädt auf Geladen Kühlt ab" and a[2]["uhr"][:3] == ["EMP", "", "--:--"] and a[2]["uhr"][5] == "AUS* LÄDT AUF GELADEN KÜHLT AB"
                  and [x[0] for x in e[0]["uhr"]] == ["ruhe", "ruhe"] and e[1]["uhr"][9].startswith("Aus*") and e[2]["uhr"][2] == "--:--", [a[0]["uhr"], a[1]["uhr"], a[2]["uhr"], e[0]["uhr"], e[1]["uhr"], e[2]["uhr"]])
            # Der Ablauf von selbst, am EMP der Cyclone AA (Laden 12 s, Auslösen und Abklingen 6,75 s): ein Bodenfahrzeug ohne Flugmodus
            ctl(op="COMBAT", **CYCLONE); await k.wait_for_timeout(2600); sm = await seite_m(m); await k.click("#idvK_emp"); await l.click("#lsUk0"); await sm.locator('[data-r="t0h"]').click(); await k.wait_for_timeout(700)
            a = [(await k.evaluate(IDEV_K))["uhr"][0][:5], (await l.evaluate(INTER_L))["uhr"][9], (await m.evaluate(INTER_M))["uhr"][5]]; await k.wait_for_timeout(12200)
            e = [(await k.evaluate(IDEV_K))["uhr"][0][:5], (await l.evaluate(INTER_L))["uhr"][9], (await m.evaluate(INTER_M))["uhr"][5]]
            check("Cyclone AA: Das EMP lädt 12 s und steht danach von selbst auf „Geladen“", a[0][:3] == ["lad", "Lädt auf", "noch"] and re.match(r"0:1[12]$", a[0][3]) and a[1] == "Aus Lädt auf* Geladen Kühlt ab" and a[2] == "AUS LÄDT AUF* GELADEN KÜHLT AB"
                  and e[0] == ["bereit", "Geladen", "seit", e[0][3], "Ausgelöst"] and e[1] == "Aus Lädt auf Geladen* Kühlt ab" and e[2] == "AUS LÄDT AUF GELADEN* KÜHLT AB", [a, e])
            await k.click("#idvK_emp"); await l.click("#lsUk0"); await sm.locator('[data-r="t0h"]').click(); await k.wait_for_timeout(700)
            a = [(await k.evaluate(IDEV_K))["uhr"][0], (await l.evaluate(INTER_L))["uhr"][9], (await m.evaluate(INTER_M))["uhr"][5]]; await k.wait_for_timeout(7000)
            e = [(await k.evaluate(IDEV_K))["uhr"][0][0], (await l.evaluate(INTER_L))["uhr"][9], (await m.evaluate(INTER_M))["uhr"][5]]
            check("„Ausgelöst“: Das EMP kühlt ab (Taste gesperrt) und steht nach 6,75 s von selbst wieder auf „Aus“", a[0][:3] == ["kuehl", "Kühlt ab", "noch"] and a[0][4:] == ["Läuft ab", True] and a[1] == "Aus Lädt auf Geladen Kühlt ab*"
                  and a[2] == "AUS LÄDT AUF GELADEN KÜHLT AB*" and e == ["ruhe", "Aus* Lädt auf Geladen Kühlt ab", "AUS* LÄDT AUF GELADEN KÜHLT AB"], [a, e])
            check("Die Uhr hat in keiner Ansicht etwas ans Spiel gesendet oder ins Profil geschrieben", k.sent + l.sent + m.sent == [] and k.prof + l.prof + m.prof == [], [k.sent, l.sent, m.sent, k.prof, l.prof, m.prof])

        if "abbruch" in TEILE:
            # ---- Warnung „Quantensprung abgebrochen“. Der Sprung läuft mit 120 s und 30 Gm Rest, dann meldet das Spiel den Antrieb wieder frei.
            SPRUNG = dict(MANTIS, mm="NAV", qt="TRAVELING", qeta=120, qweg=3.0e10); ENDE = dict(MANTIS, mm="NAV")
            await l.evaluate("pickView('auto')"); ctl(**ENDE); await k.wait_for_timeout(2600); await leer(k, l, m)
            n0 = [x["zahl"] for x in await alle(ABB)]; ctl(**SPRUNG); await k.wait_for_timeout(1500); a = await alle(ABB); ctl(**ENDE); e = await alle(ABB)
            gut = lambda x, n, ton: x["an"] and x["kopf"] == "Quantensprung abgebrochen" and re.match(r"Mögliche Interdiction\. Noch (29,\d+|30(,0+)?) (Gm|Mio\. km) bis ArcCorp$", x["zeile"]) and x["mitte"] and x["drin"] and x["breit"] >= 760 and x["schrift"] >= 40 and x["rot"] and x["zahl"] == n and x["ton"] == ton
            check("im Sprung steht kein Hinweis", not any(x["an"] for x in a) and [x["zahl"] for x in a] == n0, a)
            check("der Sprung endet mit 120 s und 30 Gm Rest: In allen drei Ansichten steht groß und rot in der Mitte „Quantensprung abgebrochen“ mit Reststrecke und Ziel; ohne eingeschaltete Töne bleibt es still",
                  all(gut(x, n0[i] + 1, 0) for i, x in enumerate(e)), e)
            check("der Abbruch steht rot im Protokoll (Klassik: Ereignisse, MFD: Protokoll)", "Quantensprung abgebrochen" in e[0]["log"] and e[2]["log"] == "r", [e[0]["log"], e[2]["log"]])
            await k.screenshot(path="/tmp/shots/g58_abbruch_klassik.png"); await l.screenshot(path="/tmp/shots/g58_abbruch_leitstand.png"); await m.screenshot(path="/tmp/shots/g58_abbruch_mfd.png")
            await k.wait_for_timeout(2200); z = await alle(ABB)  # seit dem Beginn sind gut drei Sekunden vergangen
            check("nach drei Sekunden ist der Hinweis wieder weg", not any(x["an"] for x in z), z)
            # Kein Hinweis: reguläre Ankunft, Ankunft über das Abkühlen, Sitz verlassen, anderes Schiff
            n1 = [x["zahl"] for x in z]
            ctl(**dict(SPRUNG, qeta=3, qweg=30000)); await k.wait_for_timeout(1300); ctl(**ENDE); await k.wait_for_timeout(600); a = await alle(ABB)
            ctl(**dict(SPRUNG, qeta=0, qweg=0)); await k.wait_for_timeout(1300); ctl(**dict(ENDE, qt="COOLDOWN")); await k.wait_for_timeout(600); e = await alle(ABB)
            check("reguläre Ankunft (3 s und 30 km Rest, oder null und danach Abkühlen): kein Hinweis", not any(x["an"] for x in a + e) and [x["zahl"] for x in e] == n1, [a, e])
            ctl(**SPRUNG); await k.wait_for_timeout(1300); ctl(foot=True, **ENDE); await k.wait_for_timeout(600); a = await alle(ABB); ctl(**ENDE); await k.wait_for_timeout(1500)
            ctl(**SPRUNG); await k.wait_for_timeout(1300); ctl(**dict(ANTARES, mm="NAV")); await k.wait_for_timeout(600); e = await alle(ABB)
            check("Sitz mitten im Sprung verlassen, oder plötzlich ein anderes Schiff: kein Hinweis", not any(x["an"] for x in a + e) and [x["zahl"] for x in e] == n1, [a, e])
            # Das Spiel nimmt Restzeit und Strecke kurz vor dem Ende zurück (so beschreibt es das Schema für ein vorzeitiges Ende)
            ctl(**ENDE); await k.wait_for_timeout(1500); ctl(**SPRUNG); await k.wait_for_timeout(1300); ctl(**dict(SPRUNG, qeta=-1, qweg=-1)); ctl(**ENDE); e = await alle(ABB)
            check("das Spiel meldet eine Sekunde vor dem Ende weder Restzeit noch Strecke: Der Hinweis kommt trotzdem, mit der zuletzt gemeldeten Strecke", all(x["an"] and x["zahl"] == n1[i] + 1 and re.search(r"Noch 29,\d+ (Gm|Mio\. km) bis ArcCorp$", x["zeile"]) for i, x in enumerate(e)), e)
            await k.wait_for_timeout(3200)
            # Eigene Taste: Wer den Sprung von hier aus beendet, bekommt keinen Hinweis. Die anderen Geräte wissen davon nichts.
            n2 = [x["zahl"] for x in await alle(ABB)]; ctl(op="COMBAT", **SPRUNG); await k.wait_for_timeout(2600); sm = await seite_m(m); await sm.locator('[data-k="2"]').click(); await m.wait_for_timeout(500); ctl(op="COMBAT", **dict(MANTIS, mm="SCM")); e = await alle(ABB)
            check("MFD: Taste SCM mitten im Sprung, der Sprung endet: kein Hinweis im MFD. Klassik und Leitstand wissen von der Taste nichts und warnen",
                  m.sent == ["v_master_mode_set_scm"] and not e[2]["an"] and e[2]["zahl"] == n2[2] and e[0]["an"] and e[1]["an"] and k.sent + l.sent == [], [m.sent, e]); await k.wait_for_timeout(3200); await leer(k, l, m)
            # Töne an: Der Warnton kommt genau einmal. Geschaltet wird wie der Spieler, in den Optionen.
            await menu_k(k, True); a = [await k.evaluate(OPT_K, i) for i in ("qtAb", "navH")]; await menu_k(k, False); await menu_k(l, True); a += [await l.evaluate(OPT_K, i) for i in ("qtAb", "navH")]; await menu_k(l, False)
            await m.click("#bmenu"); await m.wait_for_timeout(500); a += [await m.evaluate(OPT_M, i) for i in ("oqab", "onavh")]; await m.evaluate("document.getElementById('menu').close()")
            check("Optionen: Beide Schalter stehen in allen drei Ansichten im Abschnitt „Hinweise“ und sind ab Werk an",
                  all(x and x["abschnitt"] == "Hinweise" and x["an"] and x["text"].startswith(SOLL_OPT[i]) and x.get("passt", True) for x, i in zip(a, ("qtAb", "navH") * 3)), a)
            await schalte_k(k, "sound"); await schalte_k(l, "sound"); await schalte_m(m, "oton"); n3 = [x["zahl"] for x in await alle(ABB)]
            ctl(**ENDE); await k.wait_for_timeout(1500); ctl(**SPRUNG); await k.wait_for_timeout(1300); ctl(**ENDE); e = await alle(ABB)
            check("Töne eingeschaltet: Zum Hinweis kommt in jeder Ansicht genau ein Warnton", await k.evaluate("!!CFG.sound") and await l.evaluate("!!CFG.sound") and await m.evaluate("!!CFG.ton") and all(gut(x, n3[i] + 1, 1) for i, x in enumerate(e)), e)
            await k.wait_for_timeout(3200)
            # Warnung aus: kein Hinweis, kein Ton, kein Eintrag
            await schalte_k(k, "qtAb"); await schalte_k(l, "qtAb"); await schalte_m(m, "oqab")
            ctl(**SPRUNG); await k.wait_for_timeout(1300); ctl(**ENDE); e = await alle(ABB)
            check("Warnung in den Optionen ausgeschaltet: kein Hinweis und kein Ton", await k.evaluate("CFG.qtAb===0") and await l.evaluate("CFG.qtAb===0") and await m.evaluate("CFG.qab===false") and all(not x["an"] and x["zahl"] == n3[i] + 1 and x["ton"] == 1 for i, x in enumerate(e)), e)
            await schalte_k(k, "qtAb"); await schalte_k(l, "qtAb"); await schalte_m(m, "oqab"); await schalte_k(k, "sound"); await schalte_k(l, "sound"); await schalte_m(m, "oton")
            check("wieder eingeschaltet, Töne wieder aus; geschrieben hat nur, wer in den Optionen getippt hat, gesendet wurde nichts",
                  await k.evaluate("CFG.qtAb!==0&&!CFG.sound") and await l.evaluate("CFG.qtAb!==0&&!CFG.sound") and await m.evaluate("CFG.qab!==false&&!CFG.ton") and k.sent + l.sent + m.sent == [] and all(len(g.prof) >= 1 for g in (k, l, m)), [k.sent, l.sent, m.sent, len(k.prof), len(l.prof), len(m.prof)])
            await leer(k, l, m)

        if "nav" in TEILE:
            # ---- Hinweis „NAV-Modus nicht bereit“. Mantis: Spulzeit 4,4 s, die Grenze liegt bei 15 s.
            await l.evaluate("pickView('sheet')"); ctl(**MANTIS); await k.wait_for_timeout(2600); await m.evaluate("(()=>{const o={}; ['nav','inter'].forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);})()"); await leer(k, l, m)
            n0 = [(await k.evaluate(NAV_K))["zahl"], (await l.evaluate(NAV_L))["zahl"], (await m.evaluate(NAV_M))["zahl"]]
            ctl(mm="NAV", spool=False, **MANTIS); t0 = time.time(); await k.wait_for_timeout(8500); a = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]
            check("NAV gewählt, der Modus wird nicht bereit: nach neun Sekunden noch kein Hinweis", not any(x["an"] or x["kurz"] for x in a), a)
            await k.wait_for_timeout(max(0, int((t0 + 17.2 - time.time()) * 1000))); zk, zl, zm = await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)
            satz = re.compile(r"Der Antrieb spult seit 1[5-9] s\. Mögliche Quantum-Sperre\.$")
            check("Klassik: nach gut 15 Sekunden steht dezent rot „NAV-Modus nicht bereit“ im Hinweisstreifen der Instrumente, ohne eigene Meldung", zk["an"] and "err" in zk["art"] and zk["kopf"] == "NAV-Modus nicht bereit" and satz.match(zk["text"]) and zk["rot"] and "NAV" not in zk["toast"] and zk["zahl"] == n0[0] + 1, zk)
            check("Leitstand: Streifen über dem Kopf, Eintrag in der Meldeliste und Marke am Quantumantrieb", zl["an"] and zl["art"].endswith(" x") and zl["kopf"] == "NAV-Modus nicht bereit" and satz.match(zl["text"]) and zl["passt"] and zl["marke"] and "NAV nicht bereit" in zl["liste"] and zl["zahl"] == n0[1] + 1, zl)
            check("MFD: rotes Feld in der Kopfzeile, Seite NAV, einmal in Fußzeile und Protokoll", zm["an"] and zm["kopf"] == "NAV NICHT BEREIT" and zm["fussArt"] == "r" and re.match(r"NAV-Modus nicht bereit\. Der Antrieb spult seit 1[5-9] s\. Mögliche Quantum-Sperre\.$", zm["fuss"])
                  and zm["log"] == ["NAV nicht bereit/r"] and zm["seite"] and all("a" not in c.split() and ("r" in c.split() or "x" in c.split()) for c in zm["seite"]) and zm["zahl"] == n0[2] + 1, zm)
            await k.screenshot(path="/tmp/shots/g58_nav_klassik.png"); await l.screenshot(path="/tmp/shots/g58_nav_leitstand.png"); await m.screenshot(path="/tmp/shots/g58_nav_mfd.png")
            # In den Optionen ausgeschaltet verschwindet der Hinweis, wieder eingeschaltet steht er sofort wieder da (das Spulen dauert ja an)
            await schalte_k(k, "navH"); await schalte_k(l, "navH"); await schalte_m(m, "onavh"); await k.wait_for_timeout(900); a = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]
            await schalte_k(k, "navH"); await schalte_k(l, "navH"); await schalte_m(m, "onavh"); await k.wait_for_timeout(900); e = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]
            check("Hinweis in den Optionen ausgeschaltet: weg. Wieder eingeschaltet: wieder da", not any(x["an"] or x["kurz"] for x in a) and all(x["an"] and x["kurz"] == "NAV nicht bereit" for x in e), [a, e])
            ctl(mm="NAV", spool=True, **MANTIS); await k.wait_for_timeout(1200); a = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]
            check("der Modus wird bereit: Der Hinweis verschwindet", not any(x["an"] or x["kurz"] for x in a) and not a[1]["marke"], a)
            ctl(mm="NAV", spool=False, qt="OFF", **MANTIS); await k.wait_for_timeout(16500); a = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]
            check("Quantumantrieb aus: Dann spult nichts, es bleibt ohne Hinweis", not any(x["an"] or x["kurz"] for x in a), a)
            # Von hier aus NAV gewählt, das Spiel nimmt die Taste an, der Modus ändert sich aber nicht
            await leer(k, l, m); ctl(mmfest=True, **MANTIS); await l.evaluate("pickView('flight')"); await k.wait_for_timeout(2600)
            # zwischen den Tipps eine Pause: Das Programm nimmt von einem Rechner nur alle 30 ms eine Aktion an
            await k.click("#cMaster"); await k.wait_for_timeout(250); await l.click("#lsK_mm"); await k.wait_for_timeout(250); await (m.locator(".mfd").nth(1)).locator('[data-k="1"]').click(); t0 = time.time(); await k.wait_for_timeout(3000)
            a = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]; await k.wait_for_timeout(max(0, int((t0 + 7.6 - time.time()) * 1000))); e = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]
            check("Taste Flugmodus in allen drei Ansichten, das Spiel bleibt im SCM-Modus: nach drei Sekunden noch nichts, nach sechs Sekunden „NAV-Modus nicht erreicht“",
                  [k.sent, l.sent, m.sent] == [["v_master_mode_set_nav"]] * 3 and not any(x["an"] or x["kurz"] for x in a) and all(x["an"] and x["kurz"] == "NAV ohne Wirkung" for x in e)
                  and e[0]["kopf"] == "NAV-Modus nicht erreicht" and e[0]["text"] == "Der Wechsel blieb ohne Wirkung. Mögliche Quantum-Sperre." and e[1]["kopf"] == "NAV-Modus nicht erreicht" and e[2]["kopf"] == "NAV OHNE WIRKUNG" and "NAV ohne Wirkung/r" in e[2]["log"], [k.sent, l.sent, m.sent, a, e])
            await k.wait_for_timeout(max(0, int((t0 + 15.5 - time.time()) * 1000))); a = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]
            check("acht Sekunden später ist dieser Hinweis von selbst wieder weg", not any(x["an"] or x["kurz"] for x in a), a)
            await leer(k, l, m); ctl(**MANTIS); await k.wait_for_timeout(1500); await (m.locator(".mfd").nth(1)).locator('[data-k="1"]').click(); await k.wait_for_timeout(7600); a = [await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M)]
            check("MFD: Taste NAV, das Spiel wechselt wie gewünscht: kein Hinweis", m.sent == ["v_master_mode_set_nav"] and await m.evaluate("M.mm") == "NAVIGATION" and not any(x["an"] or x["kurz"] for x in a), [m.sent, a])
            # Ohne die Fluginstrumente kommt der Hinweis in der klassischen Ansicht einmal als Meldung
            await k.evaluate("(()=>{ (VIS.flight=VIS.flight||{}).hero=0; layoutRev++; applyLayout(false); kick(); })()"); n1 = (await k.evaluate(NAV_K))["zahl"]
            ctl(mm="NAV", spool=False, **MANTIS); await k.wait_for_timeout(16800); z = await k.evaluate(NAV_K); z["hero"] = await k.evaluate("MOUNTED.has('hero')")
            check("Klassik ohne das Fenster der Instrumente: Der Hinweis kommt einmal als Meldung", not z["hero"] and z["zahl"] == n1 + 1 and "NAV-Modus nicht bereit" in z["toast"], z)
            await k.evaluate("(()=>{ delete VIS.flight.hero; layoutRev++; applyLayout(false); kick(); })()"); await m.evaluate("CFG.assign={}; assignPages(true)"); await l.evaluate("pickView('auto')"); ctl(**MANTIS); await k.wait_for_timeout(1500)
            check("gesendet wurden nur die getippten Tasten", k.sent + l.sent == [] and m.sent == ["v_master_mode_set_nav"], [k.sent, l.sent, m.sent])

        if "raketen" in TEILE:
            # ---- Raketenliste in Kampf: Jede Zahl steht ganz da. Bis 5.7 war die Spalte der Stückzahl für zwei Stellen zu schmal (78 Schiffe), die des Schadens für die schwersten Torpedos und Raketen (ab 100.000)
            await l.evaluate("pickView('auto')"); ctl(op="COMBAT", cls="RSI_Scorpius_Antares", name="RSI Scorpius Antares"); await l.wait_for_timeout(2200); z = await l.evaluate(RAKETEN)
            check("Leitstand, Antares im Kampf: Die Raketenliste zeigt „16×“ ganz", z.get("zahlen") == ["16×"] and not z["eng"] and not z["namen"], z)
            ctl(op="COMBAT", cls="RSI_Polaris", name="RSI Polaris"); await l.wait_for_timeout(2200); a = [await k.evaluate(RAKETEN), await l.evaluate(RAKETEN)]
            check("Klassik und Leitstand, Polaris: „28×“, „16×“, „12×“ und der Schaden des Torpedos (1.592.500) stehen ganz da",
                  all(x.get("zahlen") == ["28×", "16×", "12×"] and x["schaden"][0] == "1.592.500" and not x["eng"] and not x["namen"] for x in a), a)
            await k.screenshot(path="/tmp/shots/g58_raketen_klassik.png"); await l.screenshot(path="/tmp/shots/g58_raketen_leitstand.png")
            n = [await k.evaluate(RAKETEN_ALLE), await l.evaluate(RAKETEN_ALLE)]; await l.wait_for_timeout(1800); a = [await k.evaluate(RAKETEN), await l.evaluate(RAKETEN)]
            check("Klassik und Leitstand: Bei keiner Rakete der Schiffstabelle ist Stückzahl, Name, Lenkung, Schaden, Reichweite oder die Kopfzeile abgeschnitten",
                  n[0] == n[1] and n[0] >= 20 and all(x.get("n") == n[0] and not x["eng"] and not x["namen"] for x in a), [n, a])
            for g in (k, l): await g.evaluate(RAKETEN_ZURUECK)
            ctl(); await l.wait_for_timeout(1500)

        if "schmal" in TEILE:
            # ---- Handy: Fenster statt Blatt, der große Hinweis bleibt im Bild. Die Wahl der Ansicht steht im Profil: Sie gilt auch für das Handy, darum zuerst zurück auf Auto
            await l.evaluate("pickView('auto')"); await l.wait_for_timeout(600); await k.close(); await l.close(); await m.close()
            ctl(op="COMBAT", **MANTIS); k, l, m = await neu("/klassik", 1, 390, 844), await neu("/leitstand", 2, 390, 844), await neu("/mfd", 3, 390, 844)
            zk = await k.evaluate(IDEV_K)
            check("Handy, Klassik: Kampf zeigt das Fenster „Interdiction und EMP“, nichts läuft über, die Seite ist nicht breiter als das Bild", zk and [x[0] for x in zk["ger"]] == ["snare", "damp"] and not zk["ueber"] and zk["seite"], zk)
            a = await l.evaluate("({view, blatt:document.body.classList.contains('blatt'), knopf:[...document.querySelectorAll('#modebar [data-v], #modes [data-v], .mb [data-v]')].filter(e=>e.checkVisibility()).map(e=>e.dataset.v)})")
            await l.evaluate("pickView('inter')"); await l.wait_for_timeout(1500); zl = await l.evaluate(IDEV_K); e = await l.evaluate("({view, blatt:document.body.classList.contains('blatt'), oben:[...MOUNTED][0], breit:document.documentElement.scrollWidth<=innerWidth+1})")
            check("Handy, Leitstand: Die Ansicht „Interdiction“ zeigt statt des Blatts die Fenster, das Gerät steht dabei, nichts läuft über", a["view"] == "combat" and not a["blatt"] and e["view"] == "inter" and not e["blatt"] and e["breit"] and zl and [x[0] for x in zl["ger"]] == ["snare", "damp"] and not zl["ueber"], [a, e, zl])
            for g in (k, l): await g.evaluate("document.getElementById('idev').scrollIntoView({block:'center'})")
            await k.wait_for_timeout(400); await k.screenshot(path="/tmp/shots/g58_handy_klassik.png"); await l.screenshot(path="/tmp/shots/g58_handy_leitstand.png"); await k.evaluate("scrollTo(0,0)"); await l.evaluate("scrollTo(0,0)")
            ctl(op="COMBAT", mm="NAV", qt="TRAVELING", qeta=120, qweg=3.0e10, **MANTIS); await k.wait_for_timeout(1500); ctl(op="COMBAT", mm="NAV", **MANTIS); e = await alle(ABB)
            check("Handy: Der große Hinweis steht in allen drei Ansichten ganz im Bild, in der Mitte, nichts abgeschnitten", all(x["an"] and x["mitte"] and x["drin"] and x["rot"] and x["schrift"] >= 20 for x in e), e)
            await k.screenshot(path="/tmp/shots/g58_handy_abbruch_klassik.png"); await l.screenshot(path="/tmp/shots/g58_handy_abbruch_leitstand.png"); await m.screenshot(path="/tmp/shots/g58_handy_abbruch_mfd.png"); await k.wait_for_timeout(3200)
            await l.evaluate("pickView('auto')"); await l.wait_for_timeout(600)

        if "englisch" in TEILE:
            # ---- Englisch: Namen aus dem Spiel bleiben, alles Übrige ist übersetzt und passt
            sprache = lambda s: urllib.request.urlopen(urllib.request.Request(U + "/api/sprache", data=json.dumps({"s": s}).encode(), headers={"Content-Type": "application/json"})).read()
            await k.close(); await l.close(); await m.close(); sprache("en")
            try:
                ctl(op="COMBAT", mm="NAV", **MANTIS); k, l, m = await neu("/klassik", 1), await neu("/leitstand?view=inter", 2), await neu("/mfd", 3)
                await k.click("#idvK_snare"); await l.click("#lsUk0"); await (await seite_m(m)).locator('[data-r="t0h"]').click(); await k.wait_for_timeout(900); zk = await k.evaluate(IDEV_K); zl = await l.evaluate(INTER_L); zm = await m.evaluate(INTER_M); ov = await l.evaluate(LOVER); om = await m.evaluate(CHECK)
                check("englisch, Mantis: Gerätenamen wie im Spiel, Werte und Uhr übersetzt, nichts läuft über",
                      await k.evaluate("LANG") == "en" and zk["ger"] == [["snare", "Quantum Snare", "Reynie QED", "20 km"], ["damp", "Quantum Dampener", "Reynie QED", "12 km"]] and zk["zeilen"][0] == "Charge time|90 s|Discharge time|30 s|Cooldown|1 s|Armistice distance|30 km"
                      and zk["uhr"][0][1:3] == ["Charging", "left"] and zk["uhr"][0][4] == "Triggered" and zk["note"] == "Stock values" and not zk["ueber"] and zl["view"] == "inter" and zl["reiter"] == "Interdiction" and zl["uhr"][9] == "Off Charging* Charged Active Discharging"
                      and zl["check"][3] == ["Over 30 km from any armistice zone", "Check manually", "selbst"] and zl["q9"][2] == "Snare Charging" and not ov and zm["kopf"] == "INTERDICTION" and zm["uhr"][5] == "OFF CHARGING* CHARGED ACTIVE DISCHARGING"
                      and zm["tasten"][0] == ["SNARE", "TRIGGERED", "snare"] and not om["over"] and not om["clash"], [zk, zl, ov, zm, om["over"], om["clash"]])
                await k.screenshot(path="/tmp/shots/g58_en_klassik.png"); await l.screenshot(path="/tmp/shots/g58_en_leitstand.png"); await m.screenshot(path="/tmp/shots/g58_en_mfd.png")
                lh = await neu("/leitstand?view=inter", 2, 1080, 1920); ov = await lh.evaluate(LOVER)
                for g in (l, lh): await g.evaluate(DISCORD_AN)
                await l.wait_for_timeout(900); z = [await l.evaluate(LEISTE), await lh.evaluate(LEISTE)]
                check("englisch, Leitstand: Das Blatt passt auch im Hochformat, und mit dem Discord-Knopf passen alle 14 Reiter in die Leiste", not ov and all(x["passt"] and x["discord"] and x["reiter"] == 14 for x in z), [ov, z]); await lh.screenshot(path="/tmp/shots/g58_en_leitstand_hoch.png"); await lh.close(); await l.evaluate(DISCORD_AUS)
                ctl(op="COMBAT", mm="NAV", qt="TRAVELING", qeta=120, qweg=3.0e10, **MANTIS); await k.wait_for_timeout(1500); ctl(op="COMBAT", mm="NAV", **MANTIS); e = await alle(ABB)
                check("englisch: „Quantum travel aborted“ mit Reststrecke und Ziel, groß, rot, in der Mitte", all(x["an"] and x["kopf"] == "Quantum travel aborted" and re.match(r"Possible interdiction\. (29\.\d+|30(\.0+)?) Gm short of ArcCorp$", x["zeile"]) and x["mitte"] and x["drin"] and x["rot"] for x in e), e)
                await k.wait_for_timeout(3200)
                # der dezente Hinweis auf Englisch. Die MFD-Seite NAV schreibt ihn groß: erst übersetzt, dann groß („NAV NICHT READY“ stand dort bis zur Korrektur)
                ctl(mm="NAV", spool=False, **MANTIS); await l.evaluate("pickView('sheet')"); await k.wait_for_timeout(1500)  # die Meldeliste steht nur auf dem Blatt „Leitstand“
                await m.evaluate("(()=>{const o={}; ['nav','inter'].forEach((id,i)=>o[i]=id); CFG.assign={}; CFG.assign[ORI+'|'+ST.mode]=o; assignPages(true);})()")
                await k.wait_for_timeout(15700); zk, zl, zm = await k.evaluate(NAV_K), await l.evaluate(NAV_L), await m.evaluate(NAV_M); ov = await l.evaluate(LOVER); om = await m.evaluate(CHECK)
                satz = r"The drive has been spooling for 1[5-9] s\. Possible quantum dampening\.$"
                check("englisch: „NAV mode not ready“ steht in allen drei Ansichten an seinem Platz, auf der MFD-Seite NAV „NAV NOT READY“, nichts läuft über",
                      zk["an"] and zk["kopf"] == "NAV mode not ready" and re.match(satz, zk["text"]) and zl["an"] and zl["kopf"] == "NAV mode not ready" and re.match(satz, zl["text"]) and zl["passt"] and "NAV not ready" in zl["liste"] and not ov
                      and zm["an"] and zm["kopf"] == "NAV NOT READY" and zm["mm"] == "NAV NOT READY" and re.match(r"NAV mode not ready\. " + satz, zm["fuss"]) and not om["over"] and not om["clash"], [zk, zl, ov, zm, om["over"], om["clash"]])
                await k.screenshot(path="/tmp/shots/g58_en_nav_klassik.png"); await l.screenshot(path="/tmp/shots/g58_en_nav_leitstand.png"); await m.screenshot(path="/tmp/shots/g58_en_nav_mfd.png")
                # und der Wechsel ohne Wirkung: Taste in Klassik und MFD, das Spiel bleibt im SCM-Modus
                ctl(mmfest=True, **MANTIS); await k.wait_for_timeout(2600); await k.click("#cMaster"); await k.wait_for_timeout(250); await (m.locator(".mfd").nth(1)).locator('[data-k="1"]').click(); await k.wait_for_timeout(7600)
                zk, zm = await k.evaluate(NAV_K), await m.evaluate(NAV_M)
                check("englisch: „NAV mode not reached“ nach einem Wechsel ohne Wirkung, auf der MFD-Seite NAV „NAV: NO EFFECT“", zk["an"] and zk["kopf"] == "NAV mode not reached" and zk["text"] == "The switch had no effect. Possible quantum dampening."
                      and zm["an"] and zm["kopf"] == "NAV: NO EFFECT" and zm["mm"] == "NAV: NO EFFECT", [zk, zm])
                # Meldeliste des Blatts „Leitstand“ bei mehr als vier Meldungen: Die Sammelzeile und die Namen der Marken sind übersetzt („3 weitere“ und „Meldung 1“ blieben dort bis 5.7 deutsch)
                ctl(ann={"pwr": "MAJOR_ON", "wpn": "MAJOR_ON", "thr": "MAJOR_ON", "shld": "MINOR_ON", "cool": "MAJOR_ON", "radr": "MINOR_ON"}); await l.wait_for_timeout(2200)
                z = await l.evaluate("({liste:[...document.querySelectorAll('#lsMl tr')].map(r=>r.textContent.trim()), marken:[...document.querySelectorAll('[id^=lsT_]')].filter(e=>!e.hasAttribute('hidden')).map(e=>e.getAttribute('aria-label'))})")
                check("englisch, Leitstand: Bei mehr als vier Meldungen heißt die Sammelzeile „3 more“, die Marken im Schema heißen „Alert 1“, „Alert 2“ …",
                      len(z["liste"]) == 4 and re.match(r"\+[3-9] more$", z["liste"][3]) and len(z["marken"]) >= 4 and all(re.match(r"Alert \d+$", x or "") for x in z["marken"]), z)
            finally: sprache("de")

        ctl(); await k.wait_for_timeout(1200)
        check("keine Skriptfehler", not errs, errs); await b.close()
    print(ok, "ok", bad, "Fehler")
asyncio.run(main())
