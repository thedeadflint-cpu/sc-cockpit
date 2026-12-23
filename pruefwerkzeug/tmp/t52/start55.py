"""Auswahl der Ansicht beim Start (5.5): Seite mit drei Vorschaubildern, „Nicht mehr fragen“, Schalter in den Optionen aller drei
Ansichten, feste Adressen, Neustart, zweites Gerät auf demselben Profil.
Vorher: FRISCH=1 WAHL=1 up52.sh (leere Profile, die Frage bleibt an). Das Skript startet das Programm zwischendurch selbst neu."""
import asyncio, json, os, subprocess, time, urllib.request
from playwright.async_api import async_playwright
U = "http://127.0.0.1:8942"
OK = []; BAD = []
def chk(name, cond, info=""):
    (OK if cond else BAD).append(name); print(("ok   " if cond else "FEHL ") + name + (("  " + str(info)[:700]) if info != "" and not cond else ""), flush=True)
def neustart(leeren=False):
    time.sleep(1.5) # die Seite schreibt nach 300 ms, das Programm nach weiteren 700 ms
    pid = open("/tmp/sc5.pid").read().strip(); subprocess.run(["kill", pid]); time.sleep(1.0)
    if leeren and os.path.exists("/tmp/sc5run/profile.json"): os.remove("/tmp/sc5run/profile.json")
    starte()
def starte():
    p = subprocess.Popen(["/tmp/sc5bin/sc-cockpit", "-ordner", "/tmp/sc5run", "-kein-fenster"], stdout=open("/tmp/sc5run/out.txt", "w"), stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, start_new_session=True)
    open("/tmp/sc5.pid", "w").write(str(p.pid)); time.sleep(1.8)
def datei(n=1):
    """Was das Programm für ein Profil auf die Platte geschrieben hat."""
    try: return json.load(open("/tmp/sc5run/profile.json"))["profile"][n - 1].get("daten") or {}
    except Exception as e: return {"fehler": str(e)}
def fremd(n, aendern):
    """Ein anderes Gerät ändert dasselbe Profil: Stand holen, ändern, zurückschreiben."""
    j = json.load(urllib.request.urlopen(U + "/api/profil?n=%d" % n)); d = j.get("daten") or {}; aendern(d)
    rq = urllib.request.Request(U + "/api/profil", data=json.dumps({"n": n, "rev": j["rev"], "daten": d, "von": "anderes-geraet"}).encode(), headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(rq))
# Welche Seite ist das? Die Auswahl hat #wahl, MFD hat #modes, klassisch und Leitstand haben #canvas und nennen sich in LOOK.
ART = "document.getElementById('wahl') ? 'start' : document.getElementById('modes') && !document.getElementById('canvas') ? 'mfd' : typeof LOOK === 'string' ? LOOK : '?'"
async def auf(pg, pfad, warte=1500):
    await pg.goto(U + pfad); await pg.wait_for_timeout(warte); return await pg.evaluate(ART)
async def optionen(pg):
    """Optionen öffnen: in der klassischen Ansicht über die Kopfzeile, auf dem Blatt des Leitstands über dessen Menütaste."""
    await pg.click("#lsMenu" if await pg.evaluate("!!document.getElementById('lsMenu') && document.getElementById('lsMenu').offsetParent !== null") else "#optBtn"); await pg.wait_for_timeout(500)
async def seite(b, w=1600, h=900, sprache="de-DE"):
    ctx = await b.new_context(viewport={"width": w, "height": h}, locale=sprache); pg = await ctx.new_page(); pg.errs = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and pg.errs.append(m.text[:300]))
    return ctx, pg
KARTEN = """[...document.querySelectorAll('#wahl .karte')].map(k => ({l: k.dataset.l, vorgabe: !k.querySelector('.kv').hidden, name: k.querySelector('b').firstChild.nodeValue,
  bild: k.querySelector('img').currentSrc.replace(location.origin, ''), geladen: k.querySelector('img').complete && k.querySelector('img').naturalWidth,
  ganz: Math.abs(k.querySelector('img').naturalWidth / k.querySelector('img').naturalHeight - k.querySelector('picture').clientWidth / k.querySelector('picture').clientHeight) < .02}))"""
async def main():
    neustart(leeren=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx, A = await seite(b)
        # ---------- die Seite selbst
        chk("Leeres Profil: die Startadresse zeigt die Auswahl", await auf(A, "/") == "start")
        k = await A.evaluate(KARTEN)
        chk("Drei Karten in der Reihenfolge klassisch, MFD, Leitstand", [x["l"] for x in k] == ["klassik", "mfd", "leitstand"] and [x["name"] for x in k] == ["Klassisch", "MFD", "Leitstand"], k)
        chk("Querformat: jede Karte zeigt ihr Bild im Querformat, ganz und geladen", all(x["bild"] == "/v/%s.webp" % x["l"] and x["geladen"] == 1280 and x["ganz"] for x in k), k)
        chk("Ohne Angabe im Profil ist die klassische Ansicht die Vorgabe", [x["vorgabe"] for x in k] == [True, False, False], k)
        st = await A.evaluate("({merken: document.getElementById('merken').checked, fokus: document.activeElement && document.activeElement.dataset.l, rollt: document.documentElement.scrollHeight > innerHeight + 1, fuss: document.getElementById('fuss').textContent})")
        chk("„Nicht mehr fragen“ ist aus, die Vorgabe hat den Fokus, nichts rollt", st["merken"] is False and st["fokus"] == "klassik" and not st["rollt"], st)
        chk("Fußzeile nennt Profil und Version", "Monitor" in st["fuss"] and "SC Cockpit 5." in st["fuss"], st)
        for (w, h, name) in ((1080, 1920, "Hochformat"), (390, 844, "Handy"), (1024, 768, "Tablet quer"), (768, 1024, "Tablet hoch"), (2560, 1440, "großer Monitor"), (3440, 1440, "breiter Monitor")):
            await A.set_viewport_size({"width": w, "height": h}); await A.wait_for_timeout(700)
            k = await A.evaluate(KARTEN); hoch = h > w
            st = await A.evaluate("({quer: document.documentElement.scrollWidth > innerWidth + 1, rollt: document.documentElement.scrollHeight > innerHeight + 1, unten: Math.round(document.querySelector('footer').getBoundingClientRect().bottom)})")
            chk("%s %d×%d: Bilder im passenden Format, ganz, nichts ragt seitlich hinaus" % (name, w, h),
                all(x["bild"] == "/v/%s%s.webp" % (x["l"], "-hoch" if hoch else "") and x["geladen"] and x["ganz"] for x in k) and not st["quer"], (k, st))
            if name != "Handy": chk("%s: die Seite passt ohne Rollen auf den Bildschirm" % name, not st["rollt"], st)
        await A.set_viewport_size({"width": 1600, "height": 900}); await A.wait_for_timeout(400)
        # ---------- wählen, ohne die Frage abzustellen
        await A.click('#wahl .karte[data-l="leitstand"]'); await A.wait_for_timeout(2600)
        st = await A.evaluate("({art: " + ART + ", adresse: location.pathname + location.search, look: PROF.d.look, wahl: PROF.d.wahl})")
        chk("Tipp auf „Leitstand“: der Leitstand erscheint", st == {"art": "leitstand", "adresse": "/?ansicht", "look": "leitstand", "wahl": None}, st)
        chk("Im Profil steht die Ansicht, die Frage bleibt an", datei().get("look") == "leitstand" and "wahl" not in datei(), datei())
        chk("Nächster Start: die Auswahl kommt wieder", await auf(A, "/") == "start")
        k = await A.evaluate(KARTEN)
        chk("Vorgabe ist jetzt der Leitstand", [x["vorgabe"] for x in k] == [False, False, True], k)
        # ---------- Tastatur und „Nicht mehr fragen“
        await A.check("#merken"); await A.keyboard.press("2"); await A.wait_for_timeout(2600)
        st = await A.evaluate("({art: " + ART + ", look: PROF.d.look, wahl: PROF.d.wahl})")
        chk("„Nicht mehr fragen“ und Taste 2: MFD erscheint, die Frage ist abgestellt", st == {"art": "mfd", "look": "mfd", "wahl": 0}, st)
        chk("Nächster Start: MFD kommt direkt", await auf(A, "/") == "mfd")
        neustart()
        chk("Nach Neustart des Programms: MFD kommt direkt", await auf(A, "/") == "mfd" and datei().get("wahl") == 0 and datei().get("look") == "mfd", datei())
        chk("/start zeigt die Auswahl trotzdem, Vorgabe MFD", await auf(A, "/start") == "start" and [x["vorgabe"] for x in await A.evaluate(KARTEN)] == [False, True, False])
        # ---------- Optionen der MFD-Ansicht
        await auf(A, "/"); await A.click("#bmenu"); await A.wait_for_timeout(300)
        st = await A.evaluate("({fragt: document.getElementById('owahl').checked, an: [...document.querySelectorAll('#llist .on')].map(x => x.dataset.l)})")
        chk("MFD-Optionen: „Ansicht“ zeigt MFD als gewählt, die Frage als aus", st == {"fragt": False, "an": ["mfd"]}, st)
        await A.click('#llist [data-l="klassik"]'); await A.wait_for_timeout(2800)
        chk("MFD-Optionen, „Klassisch“: die klassische Ansicht erscheint ohne Rückfrage", await A.evaluate(ART) == "klassik" and datei().get("look") == "klassik" and datei().get("wahl") == 0, datei())
        # ---------- Optionen der klassischen Ansicht
        await optionen(A)
        st = await A.evaluate("({fragt: document.querySelector('#optBody .orow[data-o=wahl]').classList.contains('on'), an: [...document.querySelectorAll('#optBody .ochip[data-o=look].on')].map(x => x.dataset.id), alle: [...document.querySelectorAll('#optBody .ochip[data-o=look]')].map(x => x.dataset.id)})")
        chk("Klassische Optionen: drei Ansichten zur Wahl, klassisch gewählt, die Frage aus", st == {"fragt": False, "an": ["klassik"], "alle": ["klassik", "mfd", "leitstand"]}, st)
        await A.click('#optBody .orow[data-o="wahl"]'); await A.wait_for_timeout(1600)
        chk("Schalter „Beim Start nach der Ansicht fragen“ ein: steht im Profil", datei().get("wahl") == 1 and await A.evaluate("document.querySelector('#optBody .orow[data-o=wahl]').classList.contains('on')"), datei())
        chk("Nächster Start: die Auswahl kommt wieder, Vorgabe klassisch", await auf(A, "/") == "start" and [x["vorgabe"] for x in await A.evaluate(KARTEN)] == [True, False, False])
        # ---------- Optionen des Leitstands
        await A.check("#merken"); await A.click('#wahl .karte[data-l="leitstand"]'); await A.wait_for_timeout(2800)
        chk("Auswahl mit „Nicht mehr fragen“: Leitstand, Frage wieder aus", await A.evaluate(ART) == "leitstand" and datei().get("wahl") == 0, datei())
        await optionen(A)
        st = await A.evaluate("({fragt: document.querySelector('#optBody .orow[data-o=wahl]').classList.contains('on'), an: [...document.querySelectorAll('#optBody .ochip[data-o=look].on')].map(x => x.dataset.id)})")
        chk("Leitstand-Optionen: Leitstand gewählt, die Frage aus", st == {"fragt": False, "an": ["leitstand"]}, st)
        await A.click('#optBody .ochip[data-o="look"][data-id="mfd"]'); await A.wait_for_timeout(2800)
        chk("Leitstand-Optionen, „MFD“: MFD erscheint ohne Rückfrage", await A.evaluate(ART) == "mfd" and datei().get("look") == "mfd")
        await A.click("#bmenu"); await A.wait_for_timeout(300); await A.check("#owahl"); await A.wait_for_timeout(1600)
        chk("MFD-Optionen, Schalter ein: die Auswahl kommt beim nächsten Start", datei().get("wahl") == 1 and await auf(A, "/") == "start", datei())
        await A.click('#wahl .karte[data-l="leitstand"]'); await A.wait_for_timeout(2600)
        # ---------- feste Adressen und Sonderfälle (die Frage ist an, im Profil steht der Leitstand)
        chk("/klassik zeigt klassisch und merkt es im Profil", await auf(A, "/klassik") == "klassik" and (await A.wait_for_timeout(1500)) is None and datei().get("look") == "klassik", datei())
        chk("/leitstand zeigt den Leitstand und merkt es im Profil", await auf(A, "/leitstand") == "leitstand" and (await A.wait_for_timeout(1500)) is None and datei().get("look") == "leitstand", datei())
        chk("/mfd zeigt MFD und merkt es im Profil", await auf(A, "/mfd") == "mfd" and (await A.wait_for_timeout(1500)) is None and datei().get("look") == "mfd", datei())
        await auf(A, "/leitstand"); await A.wait_for_timeout(1500)
        chk("/?mfd zeigt MFD, ohne das Profil zu ändern", await auf(A, "/?mfd") == "mfd" and (await A.wait_for_timeout(1500)) is None and datei().get("look") == "leitstand", datei())
        chk("/?ansicht zeigt die Ansicht des Profils ohne Auswahl", await auf(A, "/?ansicht") == "leitstand")
        chk("/?demo=6 zeigt die Ansicht des Profils ohne Auswahl", await auf(A, "/?demo=6") == "leitstand")
        chk("/index.html verhält sich wie die Startadresse", await auf(A, "/index.html") == "start")
        # ---------- ein zweites Gerät ändert dasselbe Profil, während die Auswahl offen ist
        await auf(A, "/")
        fremd(1, lambda d: d.update(merke_fremd=7))
        await A.check("#merken"); await A.click('#wahl .karte[data-l="klassik"]'); await A.wait_for_timeout(3000)
        d = datei()
        chk("Fremde Änderung am Profil während der Auswahl: die Wahl gilt trotzdem und die fremde Änderung bleibt", await A.evaluate(ART) == "klassik" and d.get("look") == "klassik" and d.get("wahl") == 0 and d.get("merke_fremd") == 7, d)
        # ---------- Profil wechseln und zurücksetzen
        await optionen(A); await A.click('#optBody .ochip[data-o="prof"][data-id="2"]'); await A.wait_for_timeout(2800)
        st = await A.evaluate("({art: " + ART + ", n: PROF.n})")
        chk("Wechsel auf Profil 2 (leer): seine Ansicht (klassisch) kommt ohne Auswahl", st == {"art": "klassik", "n": 2}, st)
        chk("Start mit Profil 2: die Auswahl kommt, weil dieses Profil noch fragt", await auf(A, "/") == "start" and "Tablet" in await A.evaluate("document.getElementById('fuss').textContent"))
        await auf(A, "/?ansicht"); await optionen(A); await A.click('#optBody .ochip[data-o="prof"][data-id="1"]'); await A.wait_for_timeout(2800)
        chk("Zurück auf Profil 1: klassisch, Start ohne Frage", await A.evaluate("PROF.n") == 1 and await auf(A, "/") == "klassik")
        await optionen(A)
        await A.click('#optBody [data-o="preset"]'); await A.wait_for_timeout(300); await A.click('#optBody [data-o="preset"]'); await A.wait_for_timeout(2800)
        chk("„Dieses Profil zurücksetzen“: danach fragt der Start wieder", await A.evaluate(ART) == "start" and datei() == {}, datei())
        # ---------- Programm nicht erreichbar
        pid = open("/tmp/sc5.pid").read().strip(); subprocess.run(["kill", pid]); time.sleep(1.0)
        await A.click('#wahl .karte[data-l="mfd"]'); await A.wait_for_timeout(1500)
        st = await A.evaluate("({art: " + ART + ", meld: document.getElementById('meld').hidden ? '' : document.getElementById('meld').textContent, wartet: document.querySelectorAll('.wartet').length})")
        chk("Programm beendet: die Auswahl bleibt stehen und sagt, dass nichts gespeichert wurde", st["art"] == "start" and "nicht speichern" in st["meld"] and st["wartet"] == 0, st)
        starte()
        await A.click('#wahl .karte[data-l="mfd"]'); await A.wait_for_timeout(2800)
        chk("Programm läuft wieder: derselbe Tipp führt zur MFD-Ansicht", await A.evaluate(ART) == "mfd" and datei().get("look") == "mfd", datei())
        fehler = [e for e in A.errs if "ERR_CONNECTION_REFUSED" not in e and "Failed to fetch" not in e and "Failed to load resource" not in e]
        chk("Keine Fehler in der Konsole", not fehler, fehler[:6])
        await b.close()
    print("\n%d ok, %d Fehler" % (len(OK), len(BAD))); [print("  FEHL", x) for x in BAD]
asyncio.run(main())
