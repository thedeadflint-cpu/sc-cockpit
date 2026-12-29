"""Reiter Inventar gegen das Test-Spiel: Blueprints aus der Game.log und den alten Protokollen, eigene Schiffsliste, Handeinträge.
Aufruf: inventar55.py klassik|leitstand   (vorher FRISCH=1 MOCK=1 up52.sh; Protokolle, Sprachdatei und handel.json legt das Skript selbst an, siehe start())
Der Leitstand entsteht aus der Klassik-Quelle, seine beiden Fenster sind dieselben: Er durchläuft dieselben Schritte wie Klassik."""
import asyncio, sys, json, time, os, datetime, subprocess, signal, shutil, urllib.request
from playwright.async_api import async_playwright
ART = sys.argv[1]; K = ART in ("klassik", "leitstand")
if ART not in ("klassik", "leitstand"): sys.exit("Aufruf: inventar55.py klassik|leitstand (die MFD-Ansicht gibt es seit 5.9.1 nicht mehr)")
KANAL = "/tmp/fakesc4/StarCitizen/LIVE"; LOG = KANAL + "/Game.log"; ALT = KANAL + "/logbackups"; ICH = "200000000001"
UTC = datetime.timezone.utc
def ctl(d): open('/tmp/mock_ctl.json', 'w').write(json.dumps(d)); time.sleep(.5)
def stempel(t=None): return (t or datetime.datetime.now(UTC)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
def zeile(s, t=None): open(LOG, "a").write("<" + stempel(t) + "> " + s + "\n")
def plan(name, nr=50, text="Received Blueprint"): return f'[Notice] <SHUDEvent_OnNotification> Added notification "{text}: {name}: " [{nr}] to queue. New queue size: 2, MissionId: [00000000-0000-0000-0000-000000000000], ObjectiveId: [] [Team_CoreGameplayFeatures][Missions][Comms]'
def nochmal(name, nr=50): return f'[Notice] <SHUDEvent_OnNotification> Next notification "Received Blueprint: {name}: " [{nr}], Action: Next [Team_CoreGameplayFeatures][Missions][Comms]'
def kaputt(cls, eid, eigner, grund="Collision", stufe=2): return f"[Notice] <Vehicle Destroyed> Vehicle '{cls}_{eid}' [{eid}] class '{cls}' (owner player [{eigner}], driver [0]) destroyed: reason [{grund}] level [0] -> [{stufe}] flags [2022] killer 'unknown' [0] authority [0] [Team_CGP4][Vehicle]"
def post(path, body):
    r = urllib.request.Request("http://127.0.0.1:8942" + path, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"}); return urllib.request.urlopen(r).read()
def programm(an):
    if not an:
        try: os.kill(int(open('/tmp/sc5.pid').read().strip()), signal.SIGTERM); time.sleep(1.2)
        except (ProcessLookupError, FileNotFoundError, ValueError): pass
        return
    p = subprocess.Popen(["/tmp/sc5bin/sc-cockpit", "-ordner", "/tmp/sc5run", "-kein-fenster"], stdout=open("/tmp/sc5run/out.txt", "w"), stderr=subprocess.STDOUT, start_new_session=True)
    open('/tmp/sc5.pid', 'w').write(str(p.pid)); time.sleep(1.5)
def start():
    B = '/tmp/Game.log.basis'  # Protokoll ohne Zusätze, beim ersten Lauf gesichert (wie trade53.py)
    shutil.copy(*((B, LOG) if os.path.exists(B) else (LOG, B)))
    programm(False)
    for f in ("inventar.json", "inventar.json.sicherung", "profile.json", "handel.json", "handel.json.sicherung"):
        if os.path.exists("/tmp/sc5run/" + f): os.remove("/tmp/sc5run/" + f)
    jetzt = datetime.datetime.now(UTC); viertel = datetime.timedelta(minutes=15)
    # das Kassenbuch kennt seit 5.3 ein geflogenes Schiff: die Schiffsliste übernimmt es einmalig, sein Ort ist unbekannt
    json.dump({"v": 1, "buecher": {"LIVE": {"schiffe": [{"cls": "ORIG_300i", "name": "Origin 300i", "scu": 8, "t": int((jetzt - datetime.timedelta(days=3)).timestamp() * 1000)}]}}}, open("/tmp/sc5run/handel.json", "w"))
    shutil.rmtree(ALT, ignore_errors=True); os.makedirs(ALT)
    def alt(name, tage, zeilen):  # ein altes Protokoll, wie es das Spiel beim nächsten Start nach logbackups verschiebt
        t = jetzt - datetime.timedelta(days=tage); p = os.path.join(ALT, name)
        with open(p, "w", encoding="utf-8") as f:
            f.write(f"<{stempel(t)}> Log started on Sun Dec 13 19:04:11 2026\n<{stempel(t)}> Branch: sc-alpha-5.0.0\n")
            for i, z in enumerate(zeilen): f.write(f"<{stempel(t + i * viertel)}> {z}\n")
        ts = (t + 20 * viertel).timestamp(); os.utime(p, (ts, ts))
    alt("Game Build(11234567) 13 Dec 26 (19 04 11).log", 10, [plan("Karna Rifle"), nochmal("Karna Rifle"), plan("Arden-SL Core", 51), plan("Attrition-4 Repeater", 52),
        '[Notice] <SHUDEvent_OnNotification> Added notification "Minor Injury Detected - Left arm - Tier 3 Treatment Required : " [53] to queue.'])
    alt("Game Build(11234999) 15 Dec 26 (20 30 02).log", 8, [plan("Coda Pistol"), plan("Pembroke Backpack", 51, "Bauplan erhalten"), plan("Karna Rifle", 52), plan('Arrowhead "Desert Shadow" Sniper Rifle', 53),
        plan("Spectre", 54), plan("Morozov-SH Helmet", 55, "Blaupause bekommen"), plan("Nicht gemeint", 56, "Etwas anderes")])
    open(ALT + "/notizen.txt", "w").write(plan("Falsche Datei") + "\n")
    # die Sprachdatei des Spielers: nur aus ihr kennt das Programm den Text „Blaupause bekommen“
    os.makedirs(KANAL + "/data/Localization/german_(germany)", exist_ok=True)
    open(KANAL + "/data/Localization/german_(germany)/global.ini", "w", encoding="utf-8-sig").write("ui_irgendwas,P=Etwas\ncrafting_hud_notification_received_blueprint,P=Blaupause bekommen: %s\n")
    # laufende Datei: wer ich bin, Spielmodus, ein Blueprint dieser Sitzung
    t = jetzt - 4 * viertel
    zeile("[Notice] <AccountLoginCharacterStatus_Character> Character: createdAt 1700000000000 - updatedAt 1700000000001 - geid " + ICH + " - accountId 1234567 - name Basti_Test - state STATE_CURRENT [Team_GameServices][Login]", t)
    zeile('[Notice] <ContextEstablisherTaskFinished> establisher="CReplicationModel" message="CET completed" taskname="SC_Default.StopTimer" state=eCVS_InGame(6) status="Finished" runningTime=0.000 numRuns=1 map="megamap" gamerules="SC_Default" sessionId="x" [Team_Network][Network][Replication][Loading][Persistence]', t)
    zeile("[Notice] <Player Inventory Request Complete> Request[4] for 'Basti_Test' [" + ICH + "] Type[QueryInventory] Result[Success] [Team_CoreGameplayFeatures][Inventory]", t)
    zeile(plan("[P-S4] Deadbolt IV Cannon"), t + viertel); zeile(nochmal("[P-S4] Deadbolt IV Cannon"), t + viertel)
    programm(True)
ok = bad = 0
def check(n, c, i=""):
    global ok, bad
    if c: ok += 1
    else: bad += 1
    print(("  ok     " if c else "  FEHLER ") + n + ("" if c else "  " + str(i)[:500]), flush=True)
HIER = ["Stanton", "microTech", "Port Tressler"]
CUTTY = {"foot": False, "landed": True, "gear": True, "cls": "DRAK_Cutlass_Black", "name": "Drake Cutlass Black", "loc": HIER, "role": "PILOT", "mode": "SC_Default", "op": "FLIGHT"}
async def main():
    os.makedirs("/tmp/bild", exist_ok=True)
    ctl(CUTTY); start()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"]); errs = []
        g = await b.new_page(viewport={"width": 1080, "height": 1920}); g.set_default_timeout(6000); g.on("pageerror", lambda e: errs.append(str(e)[:300]))
        async def auf():
            await g.goto("http://127.0.0.1:8942/" + (ART if K else "?mfd")); await g.wait_for_timeout(2500)
            # Reiter: im Leitstand trägt ihn zuerst das Blatt (.lt), in den übrigen Ansichten die Leiste darüber (.mt)
            await (g.locator(".lt[data-v=inv]:visible, .mt[data-v=inv]:visible").first if K else g.locator("#modes [data-m=INVENTAR]")).click(); await g.wait_for_timeout(600)
        await auf()
        async def warte(js, t=40):
            e = time.time() + t
            while time.time() < e:
                try:
                    if await g.evaluate(js): return True
                except Exception as x: errs.append(str(x)[:100])
                await g.wait_for_timeout(300)
            return False
        F = lambda i: "document.getElementById(['bplB','fltB'][%d])" % i if K else "MFDS[%d].el" % i
        text = lambda i: g.evaluate(F(i) + ".textContent")
        async def tipp(i, sel):
            if not K: await g.evaluate("document.getElementById('svc').hidden||document.getElementById('svcLater').click()")  # die Karte „Gelandet. Wartung?“ läge über den Anzeigen
            e = (await g.evaluate_handle("(s)=>" + F(i) + ".querySelector(s)", sel)).as_element()
            if not e: raise Exception("fehlt " + sel)
            await e.click()
        taste = lambda i, n: tipp(i, '[data-k="%d"] .hit' % n)  # MFD: Taste unter der Anzeige
        dlg = lambda s: g.locator("#hdlg " + s)  # Titel mit text_content lesen: Der Leitstand setzt Dialogtitel in Großbuchstaben, inner_text gäbe sie so zurück
        zu = lambda: g.evaluate("document.getElementById('hdlg').close()")
        J = lambda js: g.evaluate(js)
        namen = lambda: J("INV.plaene().map(p=>p.n)")
        schiff = lambda c: "INV.z.schiffe.find(s=>(s.cls||'').toLowerCase()=='%s')" % c.lower()

        # ---- Blueprints aus den Protokollen
        check("Ansicht Inventar gewählt, zwei Fenster", await J("view=='inv'&&MOUNTED.has('bpl')&&MOUNTED.has('flt')" if K else "ST.mode=='INVENTAR'&&MFDS[0].pid=='bp'&&MFDS[1].pid=='flotte'"))
        erwartet = sorted(["Karna Rifle", "Arden-SL Core", "Attrition-4 Repeater", "Coda Pistol", "Pembroke Backpack", 'Arrowhead "Desert Shadow" Sniper Rifle', "Spectre", "Morozov-SH Helmet", "[P-S4] Deadbolt IV Cannon"])
        check("neun Blueprints aus alten Protokollen und laufender Datei", await warte("INV.z&&INV.z.plaene.length==9&&!INV.z.scan.laeuft"), await J("JSON.stringify(INV.z&&INV.z.plaene)"))
        check("Namen stimmen: englisch, deutsch, Text aus der Sprachdatei, mit Anführungszeichen; Wiederholungen zählen nicht", sorted(await J("INV.z.plaene.map(p=>p.n)")) == erwartet, await J("INV.z.plaene.map(p=>p.n)"))
        check("zwei alte Protokolle gelesen, fremde Datei übergangen", await J("INV.z.gelesen==2&&INV.z.scan.gesamt==2&&INV.z.kanal=='LIVE'&&INV.z.logAn&&INV.z.logDa"), await J("JSON.stringify([INV.z.gelesen,INV.z.scan])"))
        check("Gruppen aus den Tabellen des Programms", await J("Object.fromEntries(INV.z.plaene.map(p=>[p.n,p.art||'']))") == {"Karna Rifle": "waffe", "Arden-SL Core": "ruestung", "Attrition-4 Repeater": "bordwaffe",
            "Coda Pistol": "waffe", "Pembroke Backpack": "ruestung", 'Arrowhead "Desert Shadow" Sniper Rifle': "waffe", "Spectre": "", "Morozov-SH Helmet": "ruestung", "[P-S4] Deadbolt IV Cannon": "bordwaffe"}, await J("JSON.stringify(INV.z.plaene)"))
        check("nach Name sortiert, der Vorsatz [P-S4] zählt nicht", await namen() == ["Arden-SL Core", 'Arrowhead "Desert Shadow" Sniper Rifle', "Attrition-4 Repeater", "Coda Pistol", "[P-S4] Deadbolt IV Cannon", "Karna Rifle", "Morozov-SH Helmet", "Pembroke Backpack", "Spectre"], await namen())
        t = await text(0); check("Liste zeigt Namen, Gruppe, Anzahl", all(x in t for x in ["Arden-SL Core", "Rüstung", "Handwaffen", "Bordwaffen", "Sonstiges", "9 Blueprints"]), t)
        await g.screenshot(path=f"/tmp/bild/inv_{ART}_1.png")
        zeile(plan("Bulwark", 60)); zeile(nochmal("Bulwark", 60))
        check("neuer Blueprint erscheint, während das Spiel läuft", await warte("INV.z.plaene.length==10&&INV.z.plaene.some(p=>p.n=='Bulwark')", 15), await J("JSON.stringify(INV.z.plaene)"))

        # ---- Sortieren, Gruppe, Suche
        if K: await g.select_option("#bplB select[data-invs=sortP]", "neu")
        else: await taste(0, 2)
        check("Neueste zuerst", await warte("INV.f.sortP=='neu'&&INV.plaene()[0].n=='Bulwark'&&INV.plaene()[1].n=='[P-S4] Deadbolt IV Cannon'", 5), await namen())
        if K: await g.select_option("#bplB select[data-invs=art]", "bordwaffe")
        else:
            for _ in range(4): await taste(0, 1)
        check("Gruppe Bordwaffen", await warte("INV.f.art=='bordwaffe'&&INV.plaene().length==2", 5) and sorted(await namen()) == ["Attrition-4 Repeater", "[P-S4] Deadbolt IV Cannon"], await namen())
        t = await text(0); check("Anzeige nennt die Auswahl", ("2 von 10 Blueprints" in t) and "Karna" not in t, t)
        await J("INV.setze({art:''})")
        if K:
            await g.click("#bplB input[type=search]"); await g.keyboard.type("rifle", delay=60)
            check("Suchfeld behält beim Tippen Fokus und Text", await J("document.activeElement&&document.activeElement.dataset.invs=='such'&&document.activeElement.value=='rifle'"), await J("document.activeElement&&document.activeElement.outerHTML"))
        else:
            await taste(0, 3); await dlg("[name=such]").fill("rifle"); await dlg("[data-t=ok]").click()
        check("Suche findet zwei Gewehre", await warte("INV.such=='rifle'&&INV.plaene().length==2", 5) and sorted(await namen()) == ['Arrowhead "Desert Shadow" Sniper Rifle', "Karna Rifle"], await namen())
        await g.screenshot(path=f"/tmp/bild/inv_{ART}_suche.png")
        if K: await g.fill("#bplB input[type=search]", "")
        else: await taste(0, 3); await dlg("[data-t=alle]").click()
        check("Suche geleert", await warte("INV.such==''&&INV.plaene().length==10", 5), await namen())
        await J("INV.setze({sortP:'name'})")

        # ---- Blueprint von Hand
        await (tipp(0, '[data-inv="planNeu"]') if K else taste(0, 4)); check("Dialog zum Eintragen offen", await dlg("[name=name]").is_visible())
        await dlg("[data-t=ok]").click(); check("leerer Name wird abgelehnt", "Namen" in await dlg(".he").inner_text(), await dlg(".he").inner_text())
        await dlg("[name=name]").fill("Testplan <b>x</b>"); await dlg("[data-t=ok]").click()
        check("von Hand eingetragen", await warte("INV.z.plaene.some(p=>p.n=='Testplan <b>x</b>'&&p.hand)", 8), await J("JSON.stringify(INV.z.plaene)"))
        check("Dialog bleibt für den nächsten offen und bestätigt", await dlg("[name=name]").is_visible() and await dlg("[name=name]").input_value() == "" and "Testplan <b>x</b>" in await dlg("[data-ok]").inner_text(), await dlg(".hb").inner_text())
        await dlg("[name=name]").fill("testplan  <B>x</b>"); await dlg("[data-t=ok]").click(); await g.wait_for_timeout(700)
        check("doppelter Name wird abgelehnt", "steht schon in der Liste" in await dlg(".he").inner_text(), await dlg(".he").inner_text())
        await g.screenshot(path=f"/tmp/bild/inv_{ART}_dlg_neu.png"); await zu()
        i = (await namen()).index("Testplan <b>x</b>")
        if not K and i >= 9: await taste(0, 5); await g.wait_for_timeout(400)  # MFD: der Eintrag steht auf dem zweiten Blatt
        t = await text(0); check("Text sicher dargestellt, als von Hand markiert", "Testplan <b>x</b>" in t and "von Hand" in t and not await J(F(0) + ".querySelector('b b, text b')"), t)
        await tipp(0, '.trr:nth-child(%d)' % (i + 1) if K else '[data-f="zeile"][data-i="%d"]' % i)
        check("Tipp auf die Zeile öffnet den Blueprint", "Testplan" in await dlg("h2").text_content() and "Von Hand" in await dlg(".hl").inner_text(), await dlg(".hb").inner_text())
        await dlg("[data-t=weg]").click(); check("Entfernen fragt nach", await J("INV.z.plaene.length==11") and "Wirklich" in await dlg("[data-t=weg]").inner_text())
        await dlg("[data-t=weg]").click(); check("entfernt", await warte("INV.z.plaene.length==10&&!document.getElementById('hdlg').open", 8))
        post("/api/inventar", {"op": "planNeu", "name": "Stronghold"}); zeile(plan("Stronghold", 61))
        check("Handeintrag, den das Spiel später meldet, gilt als gemeldet", await warte("INV.z.plaene.some(p=>p.n=='Stronghold'&&!p.hand)", 15), await J("JSON.stringify(INV.z.plaene)"))

        # ---- Schiffe: was der Spieler steuert, mit Ort
        C = schiff("DRAK_Cutlass_Black")
        check("Schiff aus dem Kassenbuch übernommen, Ort unbekannt", await warte(schiff("ORIG_300i") + "&&" + schiff("ORIG_300i") + ".name=='Origin 300i'&&!" + schiff("ORIG_300i") + ".ort.length&&" + schiff("ORIG_300i") + ".seit>0", 8), await J("JSON.stringify(INV.z.schiffe)"))
        check("gesteuertes Schiff steht mit Ort in der Liste", await warte(C + "&&" + C + ".anBord&&INV.z.schiffe.length==2&&" + C + ".stand=='gelandet'&&" + C + ".ort.join('>')=='Stanton>microTech>Port Tressler'", 50), await J("JSON.stringify(INV.z.schiffe)"))
        t = await text(1); check("Anzeige: Name, An Bord, Ort, das übernommene mit „Ort unbekannt“", all(x in t for x in ["Drake Cutlass Black", "An Bord", "Port Tressler", "2 Schiffe", "Origin 300i", "Ort unbekannt"]), t)
        check("das Schiff, in dem man sitzt, steht oben", await J("INV.schiffe()[0].cls=='DRAK_Cutlass_Black'"), await J("JSON.stringify(INV.schiffe())"))
        ctl(dict(CUTTY, landed=False, gear=False, loc=["Stanton", "Hurston", "Lorville"]))
        check("Ort wandert mit", await warte(C + ".stand=='flug'&&" + C + ".ort[2]=='Lorville'&&INV.z.hier[2]=='Lorville'", 15), await J("JSON.stringify(INV.z)"))
        ctl(dict(CUTTY, role="GUNNER", cls="ANVL_Hornet_F7C", name="Anvil F7C Hornet Mk I", loc=["Stanton", "Hurston", "Everus Harbor"]))
        check("am Geschütz eines fremden Schiffs: kein Eintrag, das eigene bleibt, wo es war", await warte("INV.z.schiffe.length==2&&!" + C + ".anBord&&" + C + ".ort[2]=='Lorville'&&INV.z.hier[2]=='Everus Harbor'", 15), await J("JSON.stringify(INV.z)"))
        t = await text(1); check("Anzeige: zuletzt im Flug gesehen", "Zuletzt im Flug" in t and "Lorville" in t, t)
        ctl(dict(CUTTY, mode="EA_FreeFlight", cls="AEGS_Gladius", name="Aegis Gladius", loc=["Arena"])); await g.wait_for_timeout(4000)
        check("Arena Commander zählt nicht", await J("INV.z.schiffe.length==2"), await J("JSON.stringify(INV.z.schiffe)"))
        ctl(dict(CUTTY, cls="MISC_Freelancer_MAX", name="MISC Freelancer MAX", loc=["Stanton", "ArcCorp", "Area18"]))
        check("weiteres Schiff, gelandet in Area18", await warte("INV.z.schiffe.length==3&&" + schiff("MISC_Freelancer_MAX") + ".stand=='gelandet'&&" + schiff("MISC_Freelancer_MAX") + ".ort[2]=='Area18'", 50), await J("JSON.stringify(INV.z.schiffe)"))
        ctl(dict(CUTTY, foot=True, loc=["Stanton", "ArcCorp", "Area18"]))
        check("ausgestiegen: Schiff bleibt am Ort stehen", await warte("!" + schiff("MISC_Freelancer_MAX") + ".anBord&&" + schiff("MISC_Freelancer_MAX") + ".stand=='gelandet'", 15), await J("JSON.stringify(INV.z.schiffe)"))
        check("zuletzt genutztes zuerst", await J("INV.schiffe()[0].cls=='MISC_Freelancer_MAX'"), await J("JSON.stringify(INV.schiffe())"))
        await g.screenshot(path=f"/tmp/bild/inv_{ART}_schiffe.png")
        zeile(kaputt("DRAK_Cutlass_Black", "9002", "300000000001", "Combat")); zeile(kaputt("MISC_Freelancer_MAX", "9001", ICH, "GameRules")); await g.wait_for_timeout(2500)
        check("fremdes Schiff zerstört oder vom Server aufgeräumt: nichts vermerkt", await J("INV.z.schiffe.every(s=>!s.kaputt)"), await J("JSON.stringify(INV.z.schiffe)"))
        zeile(kaputt("MISC_Freelancer_MAX", "9001", ICH, "Combat"))
        check("eigenes Schiff laut Game.log zerstört", await warte(schiff("MISC_Freelancer_MAX") + ".kaputt&&" + schiff("MISC_Freelancer_MAX") + ".stufe==2", 15), await J("JSON.stringify(INV.z.schiffe)"))
        t = await text(1); check("Anzeige: Zerstört", "Zerstört" in t, t)
        M = schiff("MISC_Freelancer_MAX")
        await (tipp(1, '.trr') if K else tipp(1, '[data-f="zeile"][data-i="0"]'))
        t = await dlg(".hb").inner_text(); check("Tipp auf das Schiff: Einzelheiten mit Grund", "MISC Freelancer MAX" in await dlg("h2").text_content() and "Kampf" in t and "Telemetrie" in t and await dlg("[name=ort]").input_value() == "Stanton › ArcCorp › Area18", t)
        await g.screenshot(path=f"/tmp/bild/inv_{ART}_dlg_schiff.png")
        await dlg("[name=heil]").check(); await dlg("[data-t=ok]").click()
        check("„Ist ersetzt oder repariert“ nimmt nur den Vermerk weg, Ort und Stand bleiben", await warte("!" + M + ".kaputt&&" + M + ".stand=='gelandet'&&" + M + ".ort[2]=='Area18'", 8), await J("JSON.stringify(INV.z.schiffe)"))
        await J("INV.schiff(" + M + ")"); check("ohne Vermerk bietet der Dialog den Haken nicht an", await dlg("[name=ort]").is_visible() and await dlg("[name=heil]").count() == 0); await zu()
        await g.wait_for_timeout(1100); zeile(kaputt("MISC_Freelancer_MAX", "9001", ICH, "Combat"))
        check("eine neue Zeile vermerkt es wieder", await warte(M + ".kaputt&&" + M + ".stufe==2", 15), await J("JSON.stringify(INV.z.schiffe)"))
        await J("INV.schiff(" + M + ")")
        await dlg("[name=ort]").fill("Pyro > Ruin Station"); await dlg("[name=notiz]").fill("Wrack <i>"); await dlg("[data-t=ok]").click()
        check("Ort und Notiz von Hand geändert, Zerstört-Vermerk ist damit weg", await warte(schiff("MISC_Freelancer_MAX") + ".stand=='hand'&&" + schiff("MISC_Freelancer_MAX") + ".ort.join('>')=='Pyro>Ruin Station'&&" + schiff("MISC_Freelancer_MAX") + ".notiz=='Wrack <i>'&&!" + schiff("MISC_Freelancer_MAX") + ".kaputt", 8), await J("JSON.stringify(INV.z.schiffe)"))
        t = await text(1); check("Notiz sicher dargestellt", "Wrack <i>" in t and "Ort von Hand" in t and not await J(F(1) + ".querySelector('i:not(.rz)')"), t)
        await J("INV.schiff(" + schiff("MISC_Freelancer_MAX") + ")"); await dlg("[data-t=hier]").click()
        check("„Steht hier“ nimmt den Standort des Spielers", await warte(schiff("MISC_Freelancer_MAX") + ".ort.join('>')=='Stanton>ArcCorp>Area18'", 8), await J("JSON.stringify(INV.z.schiffe)"))

        # ---- Schiff von Hand
        await (tipp(1, '[data-inv="schiffNeu"]') if K else taste(1, 2))
        check("Vorschläge aus der Schiffstabelle", await warte("document.querySelectorAll('#invsl option').length>250", 8), await J("document.querySelectorAll('#invsl option').length"))
        await dlg("[name=name]").fill("Drake Caterpillar"); await dlg("[name=ort]").fill("Stanton / Crusader / Orison"); await dlg("[name=notiz]").fill("geliehen"); await dlg("[data-t=ok]").click()
        check("Schiff von Hand eingetragen, Klasse aus dem Namen", await warte("INV.z.schiffe.length==4&&" + schiff("drak_caterpillar") + "&&" + schiff("drak_caterpillar") + ".hand&&" + schiff("drak_caterpillar") + ".ort.join('>')=='Stanton>Crusader>Orison'", 8), await J("JSON.stringify(INV.z.schiffe)"))
        await (tipp(1, '[data-inv="schiffNeu"]') if K else taste(1, 2)); await dlg("[name=name]").fill("drake caterpillar"); await dlg("[data-t=ok]").click(); await g.wait_for_timeout(700)
        check("dasselbe Schiff noch einmal wird abgelehnt", "steht schon in der Liste" in await dlg(".he").inner_text(), await dlg(".he").inner_text())
        await dlg("[name=name]").fill("Leihschiff"); await dlg("[name=hier]").check(); await dlg("[data-t=ok]").click()
        check("freier Eintrag am eigenen Standort", await warte("INV.z.schiffe.length==5&&INV.z.schiffe.some(s=>s.name=='Leihschiff'&&!s.cls&&s.ort[2]=='Area18')", 8), await J("JSON.stringify(INV.z.schiffe)"))
        ctl(dict(CUTTY, cls="DRAK_Caterpillar_Pirate", name="Drake Caterpillar", loc=["Stanton", "Crusader", "Orison"]))
        check("wird das Schiff geflogen, gilt der Handeintrag weiter (keine Dublette)", await warte("INV.z.schiffe.length==5&&" + schiff("DRAK_Caterpillar_Pirate") + "&&" + schiff("DRAK_Caterpillar_Pirate") + ".anBord&&" + schiff("DRAK_Caterpillar_Pirate") + ".notiz=='geliehen'", 50), await J("JSON.stringify(INV.z.schiffe)"))
        ctl(dict(CUTTY, foot=True, loc=["Stanton", "Crusader", "Orison"])); await warte("!INV.z.schiffe.some(s=>s.anBord)", 15)
        await J("INV.schiff(INV.z.schiffe.find(s=>s.name=='Leihschiff'))"); await dlg("[data-t=weg]").click(); await dlg("[data-t=weg]").click()
        check("Schiff entfernt", await warte("INV.z.schiffe.length==4&&!INV.z.schiffe.some(s=>s.name=='Leihschiff')", 8), await J("JSON.stringify(INV.z.schiffe)"))
        if K: await g.select_option("#fltB select[data-invs=sortS]", "name")
        else: await taste(1, 1)
        check("Schiffe nach Name", await warte("INV.f.sortS=='name'", 5) and await J("INV.schiffe().map(s=>s.name)") == ["Drake Caterpillar", "Drake Cutlass Black", "MISC Freelancer MAX", "Origin 300i"], await J("INV.schiffe().map(s=>s.name)"))

        # ---- Hinweise, neu einlesen, leeren
        await (tipp(1, '[data-inv="infoS"]') if K else tipp(1, '[data-f="info"]')); t = await dlg(".hb").inner_text()
        check("Hinweis zur Schiffsliste", "lässt sich nicht auslesen" in t and "LIVE" in t and "Orison" in t, t); await zu()
        await (tipp(0, '[data-inv="infoP"]') if K else tipp(0, '[data-f="info"]')); t = await dlg(".hb").inner_text()
        check("Hinweis zu den Blueprints: Herkunft, Zahl, gelesene Protokolle", all(x in t for x in ["keine Abfrage", "LIVE", "11", "wird mitgelesen", "2 gelesen"]), t)
        await g.screenshot(path=f"/tmp/bild/inv_{ART}_dlg_info.png")
        await dlg("[data-t=leer]").click(); check("Leeren fragt nach", await J("INV.z.plaene.length==11") and "Wirklich" in await dlg("[data-t=leer]").inner_text()); await dlg("[data-t=leer]").click()
        check("Liste geleert", await warte("INV.z.plaene.length==0&&INV.z.ab>0", 8), await J("JSON.stringify(INV.z.plaene)"))
        t = await text(0); check("leere Liste erklärt sich", "Noch kein Blueprint bekannt" in t, t)
        programm(False); programm(True)
        check("nach dem Neustart bleibt sie leer: ältere Meldungen zählen nicht mehr", await warte("INV.z&&INV.z.plaene.length==0&&INV.z.gelesen==2&&INV.z.schiffe.length==4", 25) and (await g.wait_for_timeout(2500) or await J("INV.z.plaene.length==0")), await J("JSON.stringify(INV.z)"))
        check("die Game.log wird dabei von vorn gelesen: der abgeräumte Zerstört-Vermerk kommt nicht zurück, Orte bleiben", await J("INV.z.schiffe.every(s=>!s.kaputt)&&" + M + ".ort[2]=='Area18'&&" + M + ".stand=='hand'&&" + schiff("DRAK_Caterpillar_Pirate") + ".ort[2]=='Orison'"), await J("JSON.stringify(INV.z.schiffe)"))
        zeile(plan("Snowpack", 62)); check("neue Meldung zählt wieder", await warte("INV.z.plaene.length==1&&INV.z.plaene[0].n=='Snowpack'", 15), await J("JSON.stringify(INV.z.plaene)"))
        await J("INV.infoPlaene()"); await dlg("[data-t=lesen]").click()
        check("Neu einlesen bringt alles zurück, was in den Protokollen steht", await warte("INV.z.plaene.length==12&&!INV.z.scan.laeuft&&INV.z.ab==0", 20) and sorted(await J("INV.z.plaene.map(p=>p.n)")) == sorted(erwartet + ["Bulwark", "Stronghold", "Snowpack"]), await J("JSON.stringify(INV.z)"))
        await g.wait_for_timeout(1500)  # gespeichert wird kurz nach der Änderung
        d = json.load(open("/tmp/sc5run/inventar.json")).get("buecher", {})
        check("Datei liegt neben dem Programm, getrennt nach Kanal", list(d) == ["LIVE"] and len(d["LIVE"].get("plaene") or []) == 12 and len(d["LIVE"].get("schiffe") or []) == 4, str(d)[:300])

        # ---- Einstellungen bleiben, Englisch, ohne Spiel
        await J("INV.setze({sortP:'neu',art:'waffe'})"); await g.wait_for_timeout(900); await g.goto("about:blank"); await auf()
        check("Gruppe und Sortierung überleben das Neuladen", await warte("INV.f.sortP=='neu'&&INV.f.art=='waffe'&&INV.z&&INV.plaene().length==3", 8), await J("JSON.stringify(INV.f)"))
        await J("INV.setze({sortP:'name',art:''})"); await g.wait_for_timeout(900)
        post("/api/sprache", {"s": "en"}); await g.wait_for_timeout(1200); await auf(); await warte("INV.z&&INV.z.plaene.length==12", 8)
        t = await text(0) + await text(1); check("englische Fassung", all(x in t for x in (["12 blueprints", "Armor", "Ship weapons", "4 ships", "Location set manually", "Location unknown"] if K else ["12 blueprints", "Armor", "Ship weapons", "4 ships", "SEARCH", "Location set manually", "Location unknown"])), t)
        de = await J("""(()=>{ const out=[]; for (const r of [""" + F(0) + "," + F(1) + """]){ const w=document.createTreeWalker(r,NodeFilter.SHOW_TEXT); while(w.nextNode()){ const k=w.currentNode.nodeValue.trim(); if (k.length>1&&EN[k]!==undefined&&EN[k]!==k) out.push(k); } } return out; })()""")
        check("kein deutscher Rest in den Fenstern", not de, de)
        await J("INV.infoPlaene()"); t = await dlg(".hb").inner_text(); check("englischer Hinweis", "offers no way to query blueprints" in t and "Read again" in await dlg(".hf").inner_text(), t); await zu()
        await g.screenshot(path=f"/tmp/bild/inv_{ART}_en.png")
        post("/api/sprache", {"s": "de"}); await g.wait_for_timeout(1200); await auf()
        m = open("/tmp/mock3.pid").read().strip(); os.kill(int(m), signal.SIGTERM); await g.wait_for_timeout(7000)
        t = await text(0) + await text(1); check("läuft ohne Spiel weiter", "Karna Rifle" in t and "Drake Cutlass Black" in t, t)
        if K: check("Fenster bleiben ohne Spiel lesbar", await J("getComputedStyle(document.getElementById('bpl')).opacity=='1'"), await J("document.body.className"))
        await g.screenshot(path=f"/tmp/bild/inv_{ART}_ohne.png")
        check("keine Skriptfehler", not errs, errs); await b.close()
    print(f"{ok} ok, {bad} Fehler")
asyncio.run(main())
