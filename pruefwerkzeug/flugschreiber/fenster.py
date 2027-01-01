#!/usr/bin/env python3
"""Prüft den Flugschreiber im Browser, in jeder Ansicht und mit echten Daten vom nachgebauten Spiel.

    python3 pruefwerkzeug/flugschreiber/fenster.py                      alle drei Ansichten, deutsch und englisch
    python3 pruefwerkzeug/flugschreiber/fenster.py --ansicht klassik    nur eine Ansicht (mehrfach möglich)
    python3 pruefwerkzeug/flugschreiber/fenster.py --programm PFAD      fertiges Programm statt Bau aus quelltext/bridge
    python3 pruefwerkzeug/flugschreiber/fenster.py --bilder ORDNER      Bildschirmfotos und die gespeicherten Dateien ablegen
    python3 pruefwerkzeug/flugschreiber/fenster.py --ohne-englisch      den englischen Durchgang weglassen

Die Regeln der Aufzeichnung prüft flugschreiber.cjs daneben, ohne Browser. Hier geht es um den ganzen Weg: Das nachgebaute
Spiel ändert seinen Zustand, das Programm reicht die Pakete weiter, die Ansicht füttert den Flugschreiber, das Fenster zeigt
es. Je Ansicht läuft ein eigenes Spiel mit eigenem Programm (pruefwerkzeug/stabil/aufbau.py), darum laufen die Ansichten
nebeneinander. Was geprüft wird, steht in LIESMICH.md daneben."""
import argparse, asyncio, json, os, re, shutil, struct, subprocess, sys, tempfile, time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "stabil"))
from aufbau import SPIELER, WURZEL, Stand  # noqa: E402

CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
ANSICHTEN = {"klassik": "/klassik", "leitstand": "/leitstand", "typ79c": "/typ79c"}
# Knopf der Ansicht für den Flugschreiber und für die Optionen. Typ-79-C zeichnet seine Knöpfe auf den Schirm:
# Die Probe sucht die Stelle „knopf-flug“ mit dem Zeiger, die Optionen öffnet dort die Taste M.
KNOPF = {"klassik": "#recBtn", "leitstand": "#lsRec"}
MENUE = {"klassik": "#optBtn", "leitstand": "#lsMenu"}
KLEIN = {"klassik": 'button.mt[data-v="%s"]', "leitstand": '#ls button.lt[data-v="%s"]'}   # Reiter der Ansicht: Dort steht der kleine Flugschreiber auf „Quantum“
# So lange nach dem Tod darf das Fenster frühestens und muss es spätestens von selbst stehen (Sekunden): nach der Todesszene
# der Ansicht. Klassik und Leitstand: 5,2 s mit Animationen, 1,5 s ohne. Typ-79-C: 7,2 s, mit „Bewegung reduzieren“ 6,6 s.
NACH_TOD = {"klassik": (4.2, 9.0), "leitstand": (4.2, 9.0), "typ79c": (6.0, 11.5)}
SCHIFF = "Drake Cutlass Black"   # so heißt das Schiff im nachgebauten Spiel
STUMM = 16   # so viele Sekunden schweigt das nachgebaute Spiel in Teil 3 (ab zehn Sekunden gilt es als stumm)
# Das Startbild von Klassik und Leitstand (#boot) liegt nach dem Laden über allem und blendet sich dann aus. Typ-79-C hat keines.
FREI = """() => { const b = document.getElementById('boot'); if (!b) return true; const s = getComputedStyle(b);
  return s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0; }"""
GRUND = dict(foot=False, landed=False, mm="SCM", qt="IDLE", op="FLIGHT", space=False, misl=0, hull=0.72, faces=[0.9, 0.4, 0.8, 0.7],
             pwr=True, ann={}, qeta=None, qweg=None)
WOERTER = json.loads((WURZEL / "quelltext/ui/i18n/en_flugschreiber.json").read_text(encoding="utf-8"))

LAGE = """() => { const R = FLUGSCHREIBER, q = s => document.querySelector(s), t = q('#flugTod');
  return {n: R.m.length, fl: R.fl, erste: R.m.length ? R.m[0][0] : 0, e: R.e.map(x => R.text(x)), offen: FLUG.offen, wartet: FLUG.wartet,
    dauer: FLUG.c.dauer, tod: FLUG.c.tod, hatTod: !!R.tod, art: t && FLUG.offen ? (t.getAttribute('aria-pressed') === 'true' ? 'tod' : 'live') : '',
    unter: q('#flugU') ? q('#flugU').textContent : '', liste: [...document.querySelectorAll('#flugE li span')].map(x => x.textContent),
    werte: Object.fromEntries([...document.querySelectorAll('#flug .f-r')].map(r => [r.querySelector('span').textContent, r.querySelector('b').textContent])),
    luecke: R.m.reduce((g, p, i) => i ? Math.max(g, p[0] - R.m[i - 1][0]) : 0, 0), kurven: document.querySelectorAll('#flugS path.li').length, banner: !!q('#flugM') && !q('#flugM').hidden, band: q('#flugM') && !q('#flugM').hidden ? q('#flugM').textContent : '', bandAlt: !!q('#flugM') && q('#flugM').classList.contains('f-alt'), todKnopf: !!t && !t.disabled,
    speicher: (sessionStorage.getItem('sccFlug') || '').length, optionen: typeof OPT === 'object' && OPT.offen, jetzt: Date.now()}; }"""
MARKE = {"klassik": "() => document.querySelector('#recBtn').classList.contains('neu')",
         "leitstand": "() => document.querySelector('#lsRec').classList.contains('neu')",
         "typ79c": "() => TYP79.regie.V.flug === true"}
# Typ-79-C: die Mitte der Stelle auf dem Schirm, die den Flugschreiber öffnet (wie pruefwerkzeug/typ79/bedienung.cjs). Die Suche über
# die ganze Fläche hält die Seite ohne Grafikkarte sekundenlang an (jede Stelle ist ein Strahl durch das Bild), und so lange kommt
# kein Datenpaket an: Darum ein Raster von acht Punkten, und nur einmal je Fenster. Danach fragt TRIFFT an der gemerkten Stelle nach.
SUCHE = """() => { const c = document.getElementById('bild'), q = c.getBoundingClientRect(), E = TYP79.engine; let n = 0, sx = 0, sy = 0;
  for (let y = q.top + 1; y < q.bottom; y += 8) for (let x = q.left + 1; x < q.right; x += 8) {
    c.dispatchEvent(new PointerEvent('pointermove', {clientX: x, clientY: y, pointerType: 'mouse', bubbles: true}));
    const s = E.schwebt; if (s && s.id === 'knopf-flug') { n++; sx += x; sy += y; } }
  c.dispatchEvent(new PointerEvent('pointerleave', {}));
  return n ? {x: sx / n, y: sy / n, n} : null; }"""
TRIFFT = """o => { const c = document.getElementById('bild'), E = TYP79.engine;
  c.dispatchEvent(new PointerEvent('pointermove', {clientX: o.x, clientY: o.y, pointerType: 'mouse', bubbles: true}));
  const s = E.schwebt; c.dispatchEvent(new PointerEvent('pointerleave', {}));
  return !!s && s.id === 'knopf-flug' && !TYP79.regie.totLauf; }"""
# Typ-79-C schreibt seine Knöpfe auf den Schirm: Die Probe schreibt mit, welche Texte die Seite zeichnet.
GEMALT = """(() => { const L = window.__gemalt = new Set();
  for (const K of [self.CanvasRenderingContext2D, self.OffscreenCanvasRenderingContext2D]) { if (!K) continue;
    const alt = K.prototype.fillText; K.prototype.fillText = function (t, ...a) { L.add(String(t)); return alt.call(this, t, ...a); }; } })()"""
TEXTE = """sel => { const aus = [], wurzel = document.querySelector(sel); if (!wurzel) return aus;
  const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
  for (let k; (k = w.nextNode());) { const s = k.nodeValue.replace(/\\s+/g, ' ').trim(); if (s) aus.push(s); }
  for (const e of wurzel.querySelectorAll('[title],[aria-label]')) for (const a of ['title', 'aria-label']) { const s = (e.getAttribute(a) || '').trim(); if (s) aus.push(s); }
  return aus; }"""


VERDECKT = """v => { if (!('__hid' in window)) Object.defineProperty(document, 'hidden', {configurable: true, get: () => !!window.__hid});
  window.__hid = v; document.dispatchEvent(new Event('visibilitychange')); }"""
# Was die Ansicht meldet: Klassik und Leitstand als Hinweis am Rand (toast), Typ-79-C als Banner und Laufschrift
LAUSCHE = """() => { const L = window.__radar = [];
  if (window.TYP79) { const R = TYP79.regie; for (const n of ['melde', 'banner']) { const alt = R[n]; R[n] = function (...a) { L.push(JSON.stringify(a)); return alt.apply(this, a); }; } }
  else { const alt = window.toast; window.toast = (...a) => { L.push(a.join(' ')); return alt(...a); }; } }"""


class Bericht:
    def __init__(self):
        self.gut, self.schlecht = [], []

    def pruefe(self, name, ok, wert=""):
        (self.gut if ok else self.schlecht).append(name)
        print(("ok   " if ok else "FEHL ") + name + (f"  ({wert})" if wert != "" else ""), flush=True)
        return bool(ok)

    def hinweis(self, text):
        print("     " + text, flush=True)


class Probe:
    """Eine Ansicht in einem eigenen Browserfenster, mit eigenem Spiel und eigenem Programm."""

    def __init__(self, name, stand, b, bilder, sprache="de", vorab=""):
        self.name, self.pfad, self.stand, self.b, self.bilder, self.sprache, self.vorab = name, ANSICHTEN[name], stand, b, bilder, sprache, vorab
        self.fehler, self.gesendet, self.ort = [], [], None

    def P(self, text, ok, wert=""):
        return self.b.pruefe(f"{self.name}{' (englisch)' if self.sprache == 'en' else ''}: {text}", ok, wert)

    async def spiel(self, **zustand):
        await asyncio.to_thread(self.stand.spiel, **zustand)

    async def oeffne(self, browser, breite=1600, hoehe=900, profil=1):
        self.ctx = await browser.new_context(viewport={"width": breite, "height": hoehe}, locale="en-US" if self.sprache == "en" else "de-DE", accept_downloads=True)
        await self.ctx.add_cookies([{"name": "scp", "value": str(profil), "url": self.stand.adresse}])
        if self.name == "typ79c":
            await self.ctx.add_init_script(GEMALT)
        if self.vorab:
            await self.ctx.add_init_script(self.vorab)
        self.pg = await self.ctx.new_page()
        self.pg.on("pageerror", lambda e: self.fehler.append(str(e)[:300]))
        self.pg.on("console", lambda m: self.fehler.append(m.text[:300]) if m.type == "error" and "Failed to load resource" not in m.text and "net::ERR" not in m.text and "GPU stall" not in m.text else None)
        self.pg.on("request", lambda r: self.gesendet.append(r.url) if r.method == "POST" and "/api/aktion" in r.url else None)
        await self.lade()
        return self

    async def lade(self, pfad=None, echt=True):
        await self.pg.goto(self.stand.adresse + (pfad or self.pfad))
        if (pfad or self.pfad).startswith("/typ79c"):
            await self.pg.wait_for_function("() => window.TYP79 && window.TYP79.bereit === true", timeout=60000)
        await self.pg.wait_for_function("() => typeof FLUG === 'object' && typeof FLUGSCHREIBER === 'object' && FLUGSCHREIBER.m.length >= 2 && FLUGSCHREIBER.fl === " + ("false" if echt else "true"), timeout=30000)

    async def lage(self):
        l = await self.pg.evaluate(LAGE)
        l["marke"] = await self.pg.evaluate(MARKE[self.name]) if self.pfad == ANSICHTEN[self.name] else None
        return l

    async def bis(self, bedingung, sekunden, schritt=0.15):
        """Wartet, bis bedingung(lage) wahr ist. Antwort: die Lage und ob es geklappt hat."""
        ende = time.time() + sekunden
        while True:
            l = await self.lage()
            if bedingung(l):
                return l, True
            if time.time() > ende:
                return l, False
            await asyncio.sleep(schritt)

    async def ereignis(self, muster, sekunden=6):
        l, ok = await self.bis(lambda l: any(re.search(muster, t) for t in l["e"]), sekunden)
        return ok, l

    async def knopf(self, geduld=45):
        """Öffnet den Flugschreiber mit dem Knopf der Ansicht, mit der echten Maus. Antwort: ob der Knopf zu treffen war.
        Typ-79-C zeichnet den Knopf auf den Schirm. Nach einem Tod bleibt der Schirm dunkel, bis das Spiel wieder Leben meldet, und
        schaltet dann neu ein: So lange ist dort nichts zu treffen, auch dieser Knopf nicht. Darauf wartet die Probe.
        Sie wartet das Ende der Todesszene ab (totLauf): Ohne Grafikkarte dauert die Szene doppelt so lang, und ein Klick, bei dem der
        Schirm zwischen Drücken und Loslassen dunkel wird, löst zu Recht nichts aus."""
        if self.name in KNOPF:
            await self.pg.click(KNOPF[self.name])
            return True
        ende = time.time() + geduld
        if not self.ort:
            self.ort = await self.pg.evaluate(SUCHE)
        while not (self.ort and await self.pg.evaluate(TRIFFT, self.ort)):
            if time.time() > ende:
                return False
            await asyncio.sleep(0.5)
            if not self.ort:
                self.ort = await self.pg.evaluate(SUCHE)
        await self.pg.mouse.move(self.ort["x"], self.ort["y"]); await self.pg.mouse.down(); await asyncio.sleep(0.15); await self.pg.mouse.up()
        return True

    async def gemalt(self):
        """Typ-79-C: alle Texte, die die Seite bisher auf den Schirm gezeichnet hat."""
        return set(await self.pg.evaluate("() => [...(window.__gemalt || [])]"))

    async def radar(self):
        """Rote Radarleuchte: Was die Ansicht selbst dazu zeigt. Antwort: (in Ordnung, Beleg)."""
        await asyncio.sleep(0.5)
        if self.name == "typ79c":
            r = await self.pg.evaluate("() => ({lampe: TYP79.W.leuchten.radr, anlage: TYP79.W.anlagen.sensoren, bau: LEUCHTEN.bau(TYP79.W.f.vehicle.state).radr})")
            zeilen = await self.pg.evaluate("() => window.__radar")
            return r["lampe"] == 2 and any("Radar erfasst uns" in z for z in zeilen) and not any("Störung: Radar" in z for z in zeilen), [r, zeilen]
        r = await self.pg.evaluate("""() => ({zeile: document.getElementById('cp_radr').lastElementChild.textContent, zone: document.getElementById('z_radr').getAttribute('class'), lampe: document.getElementById('ann_radr').className,
          toasts: window.__radar, liste: document.getElementById('lsMl') ? document.getElementById('lsMl').textContent : '', tafel: document.getElementById("lsA_radr") ? document.getElementById("lsA_radr").className : "", sens: document.getElementById('lsCs_sens') ? document.getElementById('lsCs_sens').textContent : ''})""")
        gut = not re.search("major|minor", r["zone"]) and r["zeile"] != "Störung" and (self.name != "klassik" or "major" in r["lampe"]) and any("Radar erfasst uns" in t for t in r["toasts"]) and not any("Störung: Radar" in t for t in r["toasts"])
        return gut and (self.name == "klassik" or ("Radar erfasst uns" in r["liste"] and r["sens"] == "Ein" and " x" in r["tafel"])), r

    async def optionen(self, abschnitt="flug"):
        if self.name in MENUE:
            await self.pg.click(MENUE[self.name])
        else:
            await self.pg.keyboard.press("m")
        await self.pg.wait_for_selector("#optNav [data-nav]", timeout=5000)
        await self.pg.click(f'#optNav [data-nav="{abschnitt}"]')
        await self.pg.wait_for_selector('#opt [data-f="flug/leer"]', timeout=5000)

    async def optionen_zu(self):
        await self.pg.click("#optClose")
        await self.pg.wait_for_function("() => !OPT.offen", timeout=5000)

    async def zu(self):
        await self.pg.click("#flugZu")
        await self.pg.wait_for_function("() => !FLUG.offen", timeout=5000)

    async def bild(self, name):
        """Legt ein Bild ab. Klassik und Leitstand zeigen nach jedem Laden knapp zwei Sekunden lang ihr Startbild, auch über den
        Optionen: Ein Bild gleich nach dem Neuladen zeigte nur dieses. Darum wartet die Probe hier, bis es weg ist."""
        if self.bilder:
            try:
                await self.pg.wait_for_function(FREI, timeout=8000)
            except Exception:
                pass
            await self.pg.screenshot(path=str(self.bilder / f"{self.name}-{self.sprache}-{name}.png"))

    async def sterbe(self):
        await self.spiel(ev="ACTOR_DEAD")
        return time.time()

    async def speichere(self, was, ablage):
        async with self.pg.expect_download(timeout=15000) as d:
            await self.pg.click(f'#flug button[data-tu="{was}"]')
        dl = await d.value
        ziel = ablage / f"{self.name}-{self.sprache}-{dl.suggested_filename}"
        await dl.save_as(str(ziel))
        return dl.suggested_filename, ziel


def zahl(text):
    m = re.search(r"-?\d+(?:[.,]\d+)?", text.replace(".", "").replace("\u202f", "") if re.search(r"\d\.\d{3}", text) else text)
    return float(m.group(0).replace(",", ".")) if m else None


def luecke_passt(zeilen, g):
    """Passen die Zeilen „Lücke in der Aufzeichnung: N s“ zur längsten Lücke g (Sekunden) zwischen zwei Messpunkten?"""
    zahlen = [int(m.group(1)) for m in (re.fullmatch(r"Lücke in der Aufzeichnung: (\d+) s", t) for t in zeilen) if m]
    if len(zahlen) != len(zeilen) or len(zeilen) > 1 or any(not g - 1.6 <= n <= g + 0.5 for n in zahlen):
        return False
    return not zeilen if g <= 10 else bool(zeilen) or g <= 11.2


async def pruefe_ansicht(p, programm, name, b, bilder, ablage):
    """Der ganze Weg in einer Ansicht, deutsch, mit echten Daten."""
    with Stand(programm) as stand:
        stand.spiel_start()
        stand.programm_start()
        stand.spiel(**GRUND)
        browser = await p.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])
        try:
            s = await Probe(name, stand, b, bilder).oeffne(browser)
            P = s.P
            await asyncio.sleep(4)

            # ---- 1 Aufzeichnung läuft mit echten Daten
            l = await s.lage()
            P("zeichnet echte Daten auf, ein Messpunkt je Sekunde", l["fl"] is False and 4 <= l["n"] <= 9, f"{l['n']} Punkte nach rund 5 s")
            P("die Liste beginnt mit „Aufzeichnung beginnt“", l["e"][:1] == ["Aufzeichnung beginnt"], l["e"][:2])
            P("der Knopf trägt ohne Tod keine Marke", l["marke"] is False and not l["hatTod"])

            # ---- 2 Der Knopf der Ansicht öffnet das Fenster
            P("der Knopf der Ansicht ist da", await s.knopf())
            if name == "typ79c":
                g = await s.gemalt()
                P("der gezeichnete Knopf heißt „FLUG SCHREIBER“", {"FLUG", "SCHREIBER"} <= g, sorted(x for x in g if "SCHREIB" in x or x == "FLUG"))
            l, ok = await s.bis(lambda l: l["offen"] and l["kurven"] >= 10, 5)
            P("ein Tipp auf den Knopf öffnet das Fenster mit den Kurven", ok, f"{l['kurven']} Kurven")
            w = l["werte"]
            P("das Fenster zeigt 13 Kurven mit Namen", len(w) == 13 and list(w)[:3] == ["Tempo", "Boost", "G-Last"], list(w))
            P("die laufende Aufzeichnung ist gewählt, „Letzter Tod“ ist ohne Tod gesperrt", l["art"] == "live" and not l["todKnopf"])
            P("die Unterzeile nennt Dauer und Schiff", l["unter"] == f"letzte 5 Minuten · {SCHIFF}", l["unter"])
            soll = {"Rumpf": "72 %", "Schild": "70 %", "Waffen bereit": "4/4", "Gegenmaßnahmen": "D 20 · N 4", "Anlagen mit Strom": "9/9", "Gesundheit": "92 %", "Boost": "80 %", "G-Last": "1,0 G", "Eigenes Feuer": "0 %"}
            falsch = {k: w.get(k) for k, v in soll.items() if w.get(k) != v}
            P("feste Werte des Spiels stehen richtig im Fenster (Rumpf, Schild, Waffen, Gegenmaßnahmen, Strom, Gesundheit, Boost, G, Feuer)", not falsch, falsch or "")
            bereich = {"Tempo": (119, 181), "Höhe": (859, 941), "Server-FPS": (25.5, 30.5), "Ping": (35.5, 44.5)}
            daneben = {k: w.get(k) for k, (a, z) in bereich.items() if zahl(w.get(k, "")) is None or not a <= zahl(w[k]) <= z}
            P("laufende Werte liegen im Bereich des Spiels (Tempo, Höhe, Server-FPS, Ping)", not daneben, daneben or "")
            await s.bild("1-fenster")
            # Schließen ohne den Knopf „Schließen“: mit Esc und mit einem Tipp neben das Fenster. Ein Tipp in das Fenster schließt nicht.
            await s.pg.keyboard.press("Escape")
            l, ok = await s.bis(lambda l: not l["offen"], 3)
            P("Esc schließt das Fenster", ok)
            await s.pg.evaluate("() => FLUG.auf('live')")
            await s.bis(lambda l: l["offen"], 3)
            q = await s.pg.evaluate("() => { const r = document.getElementById('flug').getBoundingClientRect(); return {l: r.left, o: r.top, r: r.right, u: r.bottom, b: innerWidth, h: innerHeight}; }")
            await s.pg.mouse.click(q["l"] + 6, q["o"] + 6)   # Rand des Fensters selbst: gehört zum Fenster
            await asyncio.sleep(0.4)
            innen = (await s.lage())["offen"]
            frei = q["l"] >= 12 or q["o"] >= 12
            if frei:
                await s.pg.mouse.click(*((q["l"] / 2, q["h"] / 2) if q["l"] >= 12 else (q["b"] / 2, q["o"] / 2)))
            l, ok = await s.bis(lambda l: not l["offen"], 3)
            P("ein Tipp neben das Fenster schließt es, ein Tipp auf seinen Rand nicht", frei and innen and ok, {**q, "innen": innen})
            await s.pg.evaluate("() => FLUG.auf('live')")
            l, ok = await s.bis(lambda l: l["offen"] and l["kurven"] >= 10, 5)
            # Schließen und im selben Augenblick wieder öffnen: Der Browser meldet das Schließen verzögert, und das Aufräumen danach darf
            # das neu geöffnete Fenster nicht leeren und anhalten. (So stand es einmal leer da: Die Probe hatte es gleich nach dem Tipp
            # neben das Fenster wieder geöffnet.) Die Sekunde Wartezeit lässt die verzögerte Meldung sicher eintreffen.
            await s.pg.evaluate("() => { FLUG.zu(); FLUG.auf('live'); }")
            await asyncio.sleep(1.2)
            l, ok2 = await s.bis(lambda l: l["offen"] and l["kurven"] >= 10 and len(l["liste"]) >= 1, 3)
            P("schließen und im selben Augenblick wieder öffnen: Das Fenster steht gefüllt da, mit Liste und Kurven", ok and ok2, f"offen {l['offen']}, {l['kurven']} Kurven, {len(l['liste'])} Zeilen in der Liste")

            # ---- 3 Rakete: Zeile in der Liste und Warnung im offenen Fenster
            await s.spiel(misl=2)
            l, ok = await s.bis(lambda l: "Rakete im Anflug" in l["liste"] and l["banner"], 5)
            P("Rakete im Anflug: Zeile in der Liste und Warnband im offenen Fenster", ok and l["band"] == "Rakete im Anflug" and not l["bandAlt"], [l["liste"][-2:], l["band"]])
            # Das Spiel verstummt mitten in der Warnung. Ohne Daten gibt es keine Entwarnung (Regel der Ansichten seit 5.15.2 und 5.17.0):
            # Nach zehn Sekunden steht statt des Warnbands „Keine Daten“ da, und die Unterzeile nennt, seit wann.
            await s.spiel(misl=2, stall=STUMM)
            l, ok = await s.bis(lambda l: l["band"] == "Keine Daten", STUMM - 1)
            P("das Spiel verstummt mitten in der Warnung: Nach zehn Sekunden steht „Keine Daten“ im Band, keine Entwarnung in der Liste",
              ok and l["bandAlt"] and "Keine Bedrohung" not in l["liste"], [l["band"], l["liste"][-2:]])
            m = re.search(r"^letzte 5 Minuten · keine Daten seit (\d+) s · " + SCHIFF + "$", l["unter"])
            P("die Unterzeile nennt, seit wann die Daten fehlen", bool(m) and 10 <= int(m.group(1)) <= STUMM, l["unter"])
            l, ok = await s.bis(lambda l: l["band"] == "Rakete im Anflug" and any(re.fullmatch(r"Lücke in der Aufzeichnung: \d+ s", t) for t in l["liste"]), STUMM + 6)
            P("es meldet sich wieder, die Rakete kommt noch: Lücke in der Liste, das Warnband steht wieder da, die Unterzeile ist wie zuvor",
              ok and not l["bandAlt"] and "keine Daten seit" not in l["unter"] and l["liste"].count("Rakete im Anflug") == 1, [l["band"], l["unter"], l["liste"][-3:]])
            await s.spiel(misl=0)
            l, ok = await s.bis(lambda l: "Keine Bedrohung" in l["liste"] and not l["banner"], 6)
            P("Entwarnung: „Keine Bedrohung“, das Warnband geht weg", ok, l["liste"][-2:])
            # Zeiger: Tipp auf ein Ereignis hält die Werte dieses Augenblicks fest
            await s.pg.click("#flugE li:has-text('Rakete im Anflug') button")
            zt = await s.pg.text_content("#flugZT")
            P("ein Tipp auf ein Ereignis setzt den Zeiger auf seinen Augenblick", zt.startswith("Zeiger: ") and ", vor " in zt and await s.pg.is_visible("#flugZL"), zt)
            await s.pg.click("#flugZL")
            P("„Zeiger lösen“ zeigt wieder den letzten Stand", (await s.pg.text_content("#flugZT")).startswith("Die Werte links zeigen den letzten Stand"))
            await s.zu()

            # ---- 3b Der kleine Flugschreiber (Klassik: Fenster auf dem Reiter Quantum, Leitstand: Feld auf dem Blatt Quantum)
            if name in KLEIN:
                await s.pg.click(KLEIN[name] % "nav")
                # Die vier Zeilen entstehen erst mit dem nächsten Datenpaket nach dem Wechsel des Reiters: darauf warten, nicht nur auf das Fenster
                await s.pg.wait_for_function("() => { const r = document.getElementById('rec'), w = document.getElementById('rc_spd'); return !!(r && r.offsetParent && w) && /\\d/.test(w.textContent); }", timeout=6000)
                k = await s.pg.evaluate("""() => ({note: document.getElementById('recNote').textContent, werte: ['spd', 'alt', 'g', 'hull'].map(k => document.getElementById('rc_' + k).textContent),
                  gemalt: ['spd', 'alt', 'g', 'hull'].map(k => { const c = document.getElementById('rcc_' + k); if (!c || !c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })})""")
                P("kleiner Flugschreiber auf dem Reiter Quantum: vier Kurven über die gewählte Dauer, mit Werten", k["note"] == "letzte 5 Minuten" and k["werte"][3] == "72 %" and all(re.search(r"\d", w) for w in k["werte"]) and all(n > 20 for n in k["gemalt"]), k)
                q = await (await s.pg.query_selector("#rec")).bounding_box()
                await s.pg.mouse.click(q["x"] + q["width"] / 2, q["y"] + q["height"] / 2)
                l, ok = await s.bis(lambda l: l["offen"] and l["art"] == "live", 4)
                P("ein Tipp auf den kleinen Flugschreiber öffnet das große Fenster", ok)
                await s.zu()
                await s.pg.click(KLEIN[name] % "auto")

            # ---- 4 Ereignisse aus dem Spiel, eines nach dem anderen
            await s.spiel(hull=0.60)
            t_schlag = time.time()
            ok, l = await s.ereignis(r"^Rumpftreffer: −12 %, Rumpf bei 60 %$")
            P("Rumpfschaden: „Rumpftreffer: −12 %, Rumpf bei 60 %“", ok, l["e"][-1])
            await s.spiel(faces=[0.9, 0.4, 0.2, 0.7])
            ok, l = await s.ereignis(r"^Schild (vorn|hinten|links|rechts) unter 30 %$")
            P("Schildfläche fällt unter 30 %", ok, l["e"][-1])
            await s.spiel(ann={"pwr": "MAJOR_ON"})
            ok, l = await s.ereignis(r"^Störung: Energie$")
            P("rote Warnleuchte: „Störung: Energie“", ok, l["e"][-1])
            # Die Radarleuchte meldet, dass ein fremdes Radar uns erfasst (seit 5.21.2): ein Hinweis, keine Störung, auch wenn sie rot ist
            await s.pg.evaluate(LAUSCHE)
            await s.spiel(ann={"radr": "MAJOR_ON"})
            ok, l = await s.ereignis(r"^Radar erfasst uns$")
            P("rote Radarleuchte: „Radar erfasst uns“, keine Störung", ok and not any("Störung: Radar" in t for t in l["e"]), l["e"][-1])
            P("die Ansicht selbst meldet „Radar erfasst uns“ und nirgends eine Störung am Radar", *await s.radar())
            P("die gelbe Triebwerksleuchte und die schon rote Kühlung des Spiels stehen nicht in der Liste", not any(re.search(r"Triebwerke$|Kühlung$", t) for t in l["e"]), [t for t in l["e"] if "Störung" in t])
            # Verdecktes Fenster (seit 5.21.2): Der Test-Browser verdeckt keine Seite, darum antwortet hier document.hidden nach Vorgabe
            await s.pg.evaluate(VERDECKT, True)
            n0 = (await s.lage())["n"]
            await s.pg.evaluate("() => { window.__bilder = 0; const alt = MESS.bild; MESS.bild = ms => { window.__bilder++; alt(ms); }; }")
            await s.spiel(landed=True)
            await asyncio.sleep(5)
            await s.spiel(landed=False)
            ok, l = await s.ereignis(r"^Abgehoben$")
            k = await s.pg.evaluate("() => window.__bilder")
            sperre = await s.pg.evaluate("async () => (await navigator.locks.query()).held.filter(x => x.name === 'sc-cockpit-wach').length")
            await s.pg.evaluate(VERDECKT, False)
            P("verdecktes Fenster: Der Flugschreiber zeichnet weiter auf, ein Messpunkt je Sekunde, mit Ereignissen, die Ansicht zeichnet nichts, und die Seite bittet den Browser, wach zu bleiben",
              ok and l["e"][-2:] == ["Gelandet", "Abgehoben"] and 4 <= l["n"] - n0 <= 9 and l["luecke"] < 11000 + STUMM * 1000 and k == 0 and sperre == 1, f"{l['n'] - n0} Punkte, {k} Bilder, {sperre} Sperre, {l['e'][-2:]}")
            # Das Spiel verstummt, während die Seite verdeckt ist, und sie wird aufgedeckt, bevor es wieder sendet (seit 5.21.3): Sie zeichnet
            # dann das aufgehobene, alte Paket. Aufgezeichnet ist es schon. Erst mit dem nächsten Paket steht die wirkliche Lücke da.
            await s.pg.evaluate(VERDECKT, True)
            await asyncio.sleep(2)
            await s.spiel(stall=16)
            await asyncio.sleep(12.5)
            vor = await s.lage()
            await s.pg.evaluate(VERDECKT, False)
            await asyncio.sleep(1.5)
            l = await s.lage()
            P("Aufdecken bei verstummtem Spiel: keine Lücke in der Liste und kein weiterer Messpunkt", l["e"] == vor["e"] and l["n"] == vor["n"], f"{l['n'] - vor['n']} Punkte, {l['e'][len(vor['e']):]}")
            l, ok = await s.bis(lambda l: len(l["e"]) > len(vor["e"]) and l["e"][-1].startswith("Lücke in der Aufzeichnung"), 10)
            P("danach sendet das Spiel wieder: Die wirkliche Lücke steht in der Liste", ok, l["e"][len(vor["e"]):])
            await s.spiel(landed=True)
            l, ok = await s.bis(lambda l: l["e"][-1] == "Gelandet", 6)
            P("Landung: „Gelandet“", ok, l["e"][-1])
            await s.spiel(landed=False)
            l, ok = await s.bis(lambda l: l["e"][-1] == "Abgehoben", 6)
            P("Start: „Abgehoben“", ok, l["e"][-1])
            await s.spiel(pwr=False)
            ok1, l = await s.ereignis(r"^Kraftwerk aus$")
            ok2, l = await s.ereignis(r"^Waffen: 4 von 4 nicht bereit$")
            P("Kraftwerk aus: „Kraftwerk aus“ und „Waffen: 4 von 4 nicht bereit“", ok1 and ok2, l["e"][-4:])
            # Wie im echten Spiel (Aufnahme vom 30.12.2026): Mit dem Kraftwerk fällt der gemeldete Wasserstoff, und beim Hochfahren leuchtet
            # eine Anlage kurz rot. Beides ist kein Ereignis. Eine Störung, die stehen bleibt, kommt nach fünf Sekunden.
            await s.spiel(h2=0.13)
            await asyncio.sleep(max(4, t_schlag + 12 - time.time()))   # zehn Sekunden nach einem Treffer zählt eine Störung sofort
            await s.spiel(pwr=True, h2=0.43, ann={"shld": "MAJOR_ON"})
            ok, l = await s.ereignis(r"^Kraftwerk ein$")
            P("Kraftwerk ein", ok, l["e"][-3:])
            await asyncio.sleep(1.5)
            await s.spiel(ann={"qdrv": "MAJOR_ON"})
            ok, l = await s.ereignis(r"^Störung: Quantum-Antrieb$", 9)
            P("Störung ohne Treffer: Sie kommt in die Liste, sobald sie fünf Sekunden steht", ok, l["e"][-3:])
            P("Aus- und Einschalten: kein „Wasserstoff unter 20 %“, und das kurze Rot der Schildgeneratoren fehlt", not any(re.search(r"Wasserstoff|^Störung: Schild", t) for t in l["e"]), [t for t in l["e"] if re.search("Wasser|Störung", t)])
            await s.spiel(ann={})
            await s.spiel(qt="TRAVELING", op="QUANTUM_NAVIGATION", mm="NAV", space=True, qeta=120, qweg=2e10)
            ok1, l = await s.ereignis(r"^Flugmodus NAV$")
            ok2, l = await s.ereignis(r"^Quantensprung nach ArcCorp$")
            P("Quantensprung: „Flugmodus NAV“ und „Quantensprung nach ArcCorp“", ok1 and ok2, l["e"][-3:])
            await asyncio.sleep(2.5)
            m = await s.pg.evaluate("() => FLUGSCHREIBER.m[FLUGSCHREIBER.m.length - 1].slice(0, 2)")
            P("im Sprung bleibt das Tempo aus der Kurve", m[1] is None, m)
            await s.spiel(qt="IDLE", op="FLIGHT", space=False, mm="SCM", qeta=None, qweg=None)
            ok, l = await s.ereignis(r"^Quantensprung abgebrochen$")
            P("Sprung endet weit vor dem Ziel: „Quantensprung abgebrochen“", ok, l["e"][-3:])
            await s.spiel(ev="ACTOR_DOWNED")
            ok, l = await s.ereignis(r"^Kampfunfähig$")
            P("Ereignis des Spiels: „Kampfunfähig“", ok, l["e"][-1])

            # ---- 5 Neuladen und Wechsel der Ansicht: Die Aufzeichnung bleibt (Sitzungsspeicher des Browsers)
            vor = await s.lage()
            t_vor = await s.pg.evaluate("() => FLUGSCHREIBER.m.length ? FLUGSCHREIBER.m[FLUGSCHREIBER.m.length - 1][0] : 0")
            await s.lade()
            l = await s.lage()
            P("Neuladen: Messpunkte und Ereignisse sind noch da", l["n"] >= vor["n"] and l["e"][:len(vor["e"])] == vor["e"], f"{vor['n']} und {l['n']} Punkte, {len(vor['e'])} und {len(l['e'])} Ereignisse")
            # Typ-79-C lädt im Test-Browser manchmal länger als zehn Sekunden: Dann ist die Zeile richtig. Die Zeile zählt ab dem letzten
            # Datenpaket, die Probe misst zwischen zwei Messpunkten. Der letzte Messpunkt kann bis zu einer Sekunde vor dem letzten Paket
            # liegen: Die Zahl in der Zeile darf darum um so viel kleiner sein, und bei einer Lücke knapp über zehn Sekunden darf sie fehlen.
            # Gezählt wird nur, was seit dem Neuladen dazukam: Die Lücke aus Teil 3 (das Spiel schwieg) steht schon davor in der Liste.
            g = await s.pg.evaluate("t => FLUGSCHREIBER.m.reduce((g, p, i, a) => i && p[0] > t ? Math.max(g, p[0] - a[i - 1][0]) : g, 0)", t_vor) / 1000
            stumm = [t for t in l["e"][len(vor["e"]):] if t.startswith("Lücke")]
            P("Neuladen: keine neue Zeile „Aufzeichnung beginnt“, und eine Lücke nur nach mehr als zehn Sekunden ohne Daten",
              l["e"].count("Aufzeichnung beginnt") == 1 and luecke_passt(stumm, g), f"längste Lücke {g:.1f} s, {stumm}")
            P("die Aufzeichnung liegt im Sitzungsspeicher des Browsers", l["speicher"] > 500, f"{l['speicher']} Zeichen")
            andere = "/leitstand" if name == "klassik" else "/klassik"
            await s.lade(andere)
            l2 = await s.pg.evaluate(LAGE)
            P(f"Wechsel nach {andere}: dieselbe Aufzeichnung läuft weiter", l2["n"] >= l["n"] and l2["e"][:len(vor["e"])] == vor["e"] and l2["e"].count("Aufzeichnung beginnt") == 1, f"{l2['n']} Punkte, {len(l2['e'])} Ereignisse")
            await s.lade()

            # ---- 6 Optionen: Abschnitt „Flugschreiber“
            await s.optionen()
            texte = await s.pg.evaluate(TEXTE, "#optBody")
            P("Optionen: Abschnitt „Flugschreiber“ mit Dauer, Schalter, Hinweis zum Verbleib der Daten und „Aufzeichnung leeren“",
              all(any(t.startswith(x) for t in texte) for x in ["Flugschreiber öffnen", "Dauer der Aufzeichnung", "1 Minute", "5 Minuten", "10 Minuten", "Nach dem Tod einblenden", "Die Aufzeichnung enthält nur deine eigenen Daten.", "Aufzeichnung leeren"]), texte)
            await s.bild("2-optionen")
            await s.pg.click('#opt [data-f="flugdauer/60"]')
            l, ok = await s.bis(lambda l: l["dauer"] == 60 and l["n"] <= 61 and l["erste"] >= l["jetzt"] - 61500, 3)
            P("Dauer „1 Minute“: Was älter ist, fällt sofort heraus", ok, f"{l['n']} Punkte, ältester {round((l['jetzt'] - l['erste']) / 1000)} s alt")
            await s.pg.click('#opt [data-f="flugdauer/600"]')
            l, ok = await s.bis(lambda l: l["dauer"] == 600, 3)
            P("Dauer „10 Minuten“ gewählt", ok)
            await asyncio.sleep(1.5)   # das Profil speichert mit kurzer Verzögerung
            await s.lade()
            l = await s.lage()
            P("die Dauer steht im Profil und gilt nach dem Neuladen weiter", l["dauer"] == 600, l["dauer"])
            await s.optionen()
            await s.pg.click('#opt [data-f="flug/auf"]')
            l, ok = await s.bis(lambda l: l["offen"] and not l["optionen"], 4)
            P("„Flugschreiber öffnen“ schließt die Optionen und öffnet das Fenster", ok)
            P("die Unterzeile nennt die neue Dauer", l["unter"].startswith("letzte 10 Minuten"), l["unter"])
            await s.zu()

            # ---- 7 Tod: Marke am Knopf, Einblenden nach der Todesszene, von selbst wieder zu
            früh, spät = NACH_TOD[name]
            await s.spiel(hull=0.41)   # ein Treffer unmittelbar vor dem Tod: Der letzte Messpunkt kennt ihn meist noch nicht
            # Ohne Grafikkarte braucht Typ-79-C bis zu einer Sekunde je Bild. Der Treffer muss auf der Seite sein, bevor der Tod
            # kommt, sonst prüft dieser Abschnitt die Bildrate des Rechners statt der Reihenfolge.
            await asyncio.sleep(0.35)
            await s.pg.wait_for_function("() => FLUGSCHREIBER.paket && Math.round(FLUGSCHREIBER.paket.L.hull) === 41", timeout=5000)
            t0 = await s.sterbe()
            l, ok = await s.bis(lambda l: l["hatTod"] and l["marke"], 2.5)
            P("Tod: sofort eine Aufnahme „bis zum Tod“ und die Marke am Knopf", ok and not l["offen"], f"Marke {l['marke']}, offen {l['offen']}")
            l, ok = await s.bis(lambda l: l["offen"], spät + 1, 0.1)
            dt = time.time() - t0
            P(f"das Fenster blendet sich nach der Todesszene von selbst ein ({früh} bis {spät} s)", ok and früh <= dt <= spät, f"nach {dt:.1f} s")
            l, _ = await s.bis(lambda l: l["art"] == "tod" and "Gestorben" in l["liste"], 3)
            P("es zeigt die Aufnahme bis zum Tod: Unterzeile mit Uhrzeit, Schiff und Ort, letzte Zeile „Gestorben“",
              l["art"] == "tod" and re.match(r"^Bis zum Tod um \d\d:\d\d:\d\d · " + SCHIFF + " · New Babbage, microTech$", l["unter"]) is not None and l["liste"][-1:] == ["Gestorben"], [l["unter"], l["liste"][-1:]])
            P("neben den Kurven steht der letzte Stand vor dem Tod, samt dem Treffer unmittelbar davor", l["werte"].get("Rumpf") == "41 %" and "Rumpftreffer: −19 %, Rumpf bei 41 %" in l["liste"], [l["werte"].get("Rumpf"), l["liste"][-3:]])
            P("angesehen: Die Marke am Knopf ist weg", l["marke"] is False and not l["wartet"])
            ab = await s.pg.evaluate("() => [...document.querySelectorAll('#flugE li i')].map(x => x.textContent)")
            P("die Liste nennt den Abstand zum Tod", ab[-1:] == ["0 s"] and all(re.match(r"^(−\d+(:\d\d)? (s|min)|0 s)$", x) for x in ab), ab[-3:])
            await s.bild("3-tod")
            await s.spiel(foot=True)
            await asyncio.sleep(2.5)
            l = await s.lage()
            P("zu Fuß bleibt das eingeblendete Fenster stehen", l["offen"])
            await s.spiel(foot=False)
            l, ok = await s.bis(lambda l: not l["offen"], 4)
            P("unberührt schließt es sich, sobald die Figur wieder in einem Fahrzeug sitzt", ok)
            l = await s.lage()
            P("Aussteigen und Einsteigen stehen in der laufenden Liste", f"Schiffsdaten enden: {SCHIFF}" in l["e"] and f"Im Fahrzeug: {SCHIFF}" in l["e"], l["e"][-3:])

            # ---- 8 Speichern: Bericht und Bild der Aufnahme bis zum Tod
            da = await s.knopf()
            await s.bis(lambda l: l["offen"], 4)
            l = await s.lage()
            P("nach dem Ansehen öffnet der Knopf wieder die laufende Aufzeichnung", da and l["art"] == "live" and l["todKnopf"], "" if da else "Knopf nicht zu treffen")
            await s.pg.click("#flugTod")
            l, ok = await s.bis(lambda l: l["art"] == "tod", 3)
            P("„Letzter Tod“ zeigt die Aufnahme wieder", ok)
            await s.pg.click("#flugE li:last-child button")
            zt = await s.pg.text_content("#flugZT")
            l = await s.lage()
            P("ein Tipp auf „Gestorben“ zeigt denselben Stand, nicht den Messpunkt daneben", "Augenblick des Todes" in zt and l["werte"].get("Rumpf") == "41 %", [zt, l["werte"].get("Rumpf")])
            await s.pg.click("#flugZL")
            n1, f1 = await s.speichere("bericht", ablage)
            html = f1.read_text(encoding="utf-8")
            P("Bericht: Dateiname mit Datum und Uhrzeit des Todes", re.match(r"^SC-Cockpit-Flugschreiber-\d{4}-\d\d-\d\d-\d{6}\.html$", n1) is not None, n1)
            P("Bericht: eine HTML-Datei ohne Skripte, ohne Verweise nach außen", "<script" not in html.lower() and re.findall(r"https?://[^\"'\s<>]+", html) in ([], ["http://www.w3.org/2000/svg"]) and not re.search(r"\son\w+\s*=|<(a|form|iframe|img|link|object|embed)\b", html, re.I))
            P("Bericht: Kurven, Ereignisse und Messwerte stehen darin", "<svg" in html and '<td class="t">Gestorben</td>' in html and "Messwerte je Sekunde" in html and html.count("<tr>") >= 20 and SCHIFF in html and "New Babbage, microTech" in html,
              f"{html.count('<tr>')} Zeilen Messwerte, {html.count('<td class=')} Zellen der Ereignisse")
            P("Bericht: der Name der Spielfigur steht nicht darin", SPIELER not in html and "Basti" not in html)
            P("Bericht: Hinweis zum Verbleib und zum Fan-Werkzeug", "Diese Datei enthält nur deine eigenen Flugdaten" in html and "Inoffizielles Fan-Werkzeug" in html)
            n2, f2 = await s.speichere("bild", ablage)
            kopf = f2.read_bytes()[:32]
            P("Bild: eine PNG-Datei, 1600 Punkte breit", n2.endswith(".png") and kopf[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">I", kopf[16:20])[0] == 1600 and f2.stat().st_size > 30000, f"{n2}, {f2.stat().st_size} Bytes")
            sag = await s.pg.text_content("#flugSag")
            P("das Fenster nennt die gespeicherte Datei", sag == f"Bild gespeichert: {n2}", sag)
            # Die Aufnahme bis zum Tod ist offen, und das Spiel schweigt (so sähe es aus, falls das echte Spiel nach dem Tod eine Weile
            # nichts meldet): Die Unterzeile gehört hier dem Tod, darum nennt das Band die Dauer selbst.
            await s.spiel(stall=STUMM)
            l, ok = await s.bis(lambda l: re.fullmatch(r"Keine Daten seit \d+ s", l["band"] or "") is not None, STUMM - 1)
            m = re.fullmatch(r"Keine Daten seit (\d+) s", l["band"] or "")
            P("Aufnahme bis zum Tod offen, das Spiel schweigt: Das Band nennt selbst, seit wann („Keine Daten seit … s“), die Unterzeile bleibt die des Todes",
              ok and l["bandAlt"] and l["art"] == "tod" and bool(m) and 10 <= int(m.group(1)) <= STUMM and l["unter"].startswith("Bis zum Tod um ") and "keine Daten" not in l["unter"], [l["band"], l["unter"]])
            l, ok = await s.bis(lambda l: not l["band"], STUMM + 6)
            P("es meldet sich wieder: Das Band ist weg, die Aufnahme bis zum Tod steht unverändert da", ok and l["art"] == "tod" and l["liste"][-1:] == ["Gestorben"], [l["band"], l["liste"][-1:]])
            await s.zu()

            # ---- 9 Schalter aus: kein Einblenden, die Marke bleibt, der Knopf zeigt die Aufnahme
            await s.optionen()
            await s.pg.click('#opt [data-f="flug/tod"]')
            l, ok = await s.bis(lambda l: l["tod"] is False, 3)
            P("Schalter „Nach dem Tod einblenden“ lässt sich ausschalten", ok)
            await s.optionen_zu()
            await asyncio.sleep(max(0, 16 - (time.time() - t0)))   # zwei Tode binnen 15 Sekunden zählt der Flugschreiber als einen
            t1 = await s.sterbe()
            await asyncio.sleep(spät + 1.5)
            l = await s.lage()
            P("Schalter aus: Das Fenster bleibt nach dem Tod zu, die Marke am Knopf steht", not l["offen"] and l["marke"] is True and l["wartet"], f"offen {l['offen']}, Marke {l['marke']}")
            da = await s.knopf()
            l, ok = await s.bis(lambda l: l["offen"] and l["art"] == "tod", 4)
            P("der Knopf öffnet dann die Aufnahme bis zum Tod, die Marke geht weg", da and ok and l["marke"] is False, "" if da else "Knopf nicht zu treffen")
            await s.zu()
            await s.optionen()
            await s.pg.click('#opt [data-f="flug/tod"]')
            await s.bis(lambda l: l["tod"] is True, 3)
            # ---- 10 Optionen offen: kein Einblenden über die Optionen hinweg
            await asyncio.sleep(max(0, 16 - (time.time() - t1)))
            t2 = await s.sterbe()
            await asyncio.sleep(spät + 1.5)
            l = await s.lage()
            P("sind die Optionen offen, bleibt das Fenster zu und die Marke steht", not l["offen"] and l["optionen"] and l["marke"] is True)

            await s.optionen_zu()
            # ---- 10b Wer die Aufnahme schon selbst angesehen hat, bekommt sie nach der Todesszene nicht noch einmal eingeblendet
            await asyncio.sleep(max(0, 16 - (time.time() - t2)))
            tode = (await s.lage())["e"].count("Gestorben")
            await s.sterbe()
            l, ok = await s.bis(lambda l: l["e"].count("Gestorben") > tode and l["wartet"], 2.5)
            await s.pg.evaluate("() => FLUG.auf()")
            l, ok2 = await s.bis(lambda l: l["offen"] and l["art"] == "tod" and not l["wartet"], 3)
            await s.pg.evaluate("() => FLUG.zu()")
            await asyncio.sleep(spät + 1.5)
            l = await s.lage()
            P("selbst angesehen und geschlossen: Nach der Todesszene blendet sich das Fenster nicht noch einmal ein", ok and ok2 and not l["offen"] and l["marke"] is False, f"offen {l['offen']}, Marke {l['marke']}")

            # ---- 11 Leeren
            await s.optionen()
            await s.pg.click('#opt [data-f="flug/leer"]')
            # Der zweite Tipp zählt nur binnen dreieinhalb Sekunden. Typ-79-C rechnet im Test-Browser ohne Grafikkarte so langsam, dass
            # zwei Mausklicks der Probe weiter auseinanderliegen können: Frage lesen und bestätigen darum in einem Zug.
            frage = await s.pg.evaluate("""() => { const k = document.querySelector('#opt [data-f="flug/leer"]'), f = k.textContent; k.click(); return f; }""")
            P("„Aufzeichnung leeren“ fragt erst nach", frage.strip() == "Wirklich leeren?" and l["hatTod"], frage)
            l, ok = await s.bis(lambda l: not l["hatTod"] and l["e"] == ["Aufzeichnung beginnt"] and l["n"] <= 3, 4)
            P("der zweite Tipp leert Aufzeichnung, Aufnahme bis zum Tod und Marke", ok and l["marke"] is False and l["speicher"] < 400, f"{l['n']} Punkte, {l['e']}, Speicher {l['speicher']} Zeichen")
            await s.optionen_zu()

            # ---- 12 Beispieldaten: flüchtig, die echte Aufzeichnung bleibt unberührt
            await s.spiel(misl=2)
            await s.ereignis(r"^Rakete im Anflug$")
            await s.spiel(misl=0)
            await s.lade(s.pfad + "?demo", echt=False)   # beim Verlassen der Seite legt der Flugschreiber die echte Aufzeichnung ab
            echt = await s.pg.evaluate("() => sessionStorage.getItem('sccFlug')")
            await asyncio.sleep(3)
            d = await s.pg.evaluate(LAGE)
            P("Demo: Beispieldaten laufen als eigene, flüchtige Aufzeichnung", d["fl"] is True and 2 <= d["n"] <= 9 and "Rakete im Anflug" not in d["e"], f"{d['n']} Punkte, {d['e']}")
            inhalt = json.loads(echt or "{}")
            P("Demo: Der Sitzungsspeicher behält die echte Aufzeichnung unverändert", await s.pg.evaluate("() => sessionStorage.getItem('sccFlug')") == echt and [x.get("k") for x in inhalt.get("e", [])][:2] == ["start", "anflug"], [x.get("k") for x in inhalt.get("e", [])][:4])
            await s.pg.goto(stand.adresse + "/lizenz-cig.txt")   # eine Seite desselben Ursprungs ohne Cockpit: Sie liest nur, was die Demo beim Verlassen hinterließ
            P("Demo: Auch beim Verlassen der Demo kommt nichts von ihr in den Sitzungsspeicher", await s.pg.evaluate("() => sessionStorage.getItem('sccFlug')") == echt)
            await s.lade()
            l = await s.lage()
            P("zurück bei echten Daten: Die echte Aufzeichnung läuft weiter", l["fl"] is False and "Rakete im Anflug" in l["e"], l["e"][:3])

            # ---- 13 nichts ging ans Spiel, kein Fehler in der Seite, der Name der Figur steht nirgends im Fenster
            await s.knopf()
            await s.bis(lambda l: l["offen"], 4)
            fenster = " | ".join(await s.pg.evaluate(TEXTE, "#flug"))
            P("im Fenster steht der Name der Spielfigur nicht", SPIELER not in fenster, "")
            P("der Flugschreiber hat nichts an das Spiel gesendet", not s.gesendet, s.gesendet[:3] or "")
            P("kein Skriptfehler in der Seite", not s.fehler, s.fehler[:3] or "")
            await s.ctx.close()

            # ---- 14 schmaler Bildschirm (Handy hochkant): Das Fenster füllt ihn und läuft nirgends über
            stand.spiel(**GRUND)
            h = await Probe(name, stand, b, bilder).oeffne(browser, 390, 844)
            await h.pg.evaluate("() => FLUG.auf()")
            await h.bis(lambda l: l["offen"] and l["kurven"] >= 10, 5)
            m = await h.pg.evaluate("""() => { const d = document.querySelector('#flug'), r = d.getBoundingClientRect();
              const raus = [...d.querySelectorAll('*')].filter(e => e instanceof HTMLElement && e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className || e.tagName);
              const z = document.querySelector('#flugZu').getBoundingClientRect();
              return {r: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], b: innerWidth, h: innerHeight, raus, zu: z.top >= 0 && z.bottom <= innerHeight && z.right <= innerWidth, breit: document.documentElement.scrollWidth}; }""")
            h.P("Handy hochkant: Das Fenster füllt den Bildschirm", m["r"] == [0, 0, m["b"], m["h"]], m["r"])
            h.P("Handy hochkant: nichts ragt über den Rand, „Schließen“ ist zu erreichen", not m["raus"] and m["zu"] and m["breit"] <= m["b"], m["raus"][:4] or "")
            await h.bild("4-schmal")
            h.P("Handy hochkant: kein Skriptfehler in der Seite", not h.fehler, h.fehler[:3] or "")
            await h.ctx.close()

            # ---- 15 Typ-79-C auf dem Prüfstand (window.PROBE, so laufen die Prüfwerkzeuge unter pruefwerkzeug/typ79): kein Einblenden
            #         von selbst, damit deren Bilder wiederholbar bleiben. Die Aufnahme und die Marke am Knopf gibt es trotzdem.
            if name == "typ79c":
                stand.spiel(**GRUND)
                t = await Probe(name, stand, b, bilder, vorab="window.PROBE = {};").oeffne(browser)
                await asyncio.sleep(3)
                await t.sterbe()
                await asyncio.sleep(spät + 1.5)
                l = await t.lage()
                t.P("auf dem Prüfstand (window.PROBE) blendet sich das Fenster nach dem Tod nicht von selbst ein, die Marke steht", not l["offen"] and l["hatTod"] and l["marke"] is True, f"offen {l['offen']}, Marke {l['marke']}")
                await t.ctx.close()
        finally:
            await browser.close()


def deutsch_geblieben(texte):
    """Texte, die es im Wörterbuch des Flugschreibers gibt und die noch deutsch dastehen."""
    funde = []
    for de, en in WOERTER.items():
        if de == en:
            continue
        muster = re.compile("^" + re.sub(r"\\\{\d\\\}", ".+", re.escape(de)) + "$")
        funde += [t for t in texte if muster.match(t)]
    return sorted(set(funde))


async def pruefe_englisch(p, programm, namen, b, bilder):
    """Englische Fassung: Fenster und Optionen in jeder Ansicht, nichts bleibt deutsch."""
    with Stand(programm, sprache="en") as stand:
        stand.spiel_start()
        stand.programm_start()
        stand.spiel(**GRUND)
        browser = await p.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])
        try:
            for i, name in enumerate(namen):
                s = await Probe(name, stand, b, bilder, "en").oeffne(browser, profil=i % 3 + 1)
                await s.spiel(misl=2)
                await s.ereignis(r"^Missile incoming$")
                await s.spiel(misl=0, hull=0.60 - 0.05 * i)
                ok, l = await s.ereignis(r"^Hull hit: −\d+%, hull at \d+%$")
                s.P("Ereignisse stehen englisch in der Liste", ok and l["e"][:2] == ["Recording starts", "Missile incoming"], l["e"])
                t0 = await s.sterbe()
                l, ok = await s.bis(lambda l: l["offen"] and l["art"] == "tod", NACH_TOD[name][1] + 1)
                s.P("nach dem Tod blendet sich das Fenster ein, die Unterzeile ist englisch", ok and re.match(r"^Up to your death at \d\d:\d\d:\d\d · " + SCHIFF + " · New Babbage, microTech$", l["unter"]) is not None, l["unter"])
                texte = await s.pg.evaluate(TEXTE, "#flug")
                s.P("Fenster: Titel, Knöpfe und Namen der Kurven sind englisch", all(x in texte for x in ["Flight recorder", "Events", "Live", "Last death", "Save report", "Save image", "Close", "Speed", "Hull", "Gunfire", "Powered systems", "Show after death", "Set length", "Died"]), [x for x in ["Flight recorder", "Events", "Live", "Last death", "Save report", "Save image", "Close", "Speed", "Hull", "Gunfire", "Powered systems", "Show after death", "Set length", "Died"] if x not in texte])
                rest = deutsch_geblieben(texte)
                s.P("Fenster: kein Text bleibt deutsch", not rest and not any(re.search(r"[äöüß]", t) for t in texte), rest or [t for t in texte if re.search(r"[äöüß]", t)])
                await s.bild("1-fenster")
                await s.zu()
                await s.optionen()
                texte = await s.pg.evaluate(TEXTE, "#optBody")
                rest = deutsch_geblieben(texte)
                s.P("Optionen: Abschnitt „Flight recorder“ ist englisch", not rest and any(t.startswith("Keeps the last minutes of your own flight data") for t in texte) and "Clear recording" in texte, rest or texte[:3])
                await s.optionen_zu()
                if name in KNOPF:
                    t = await s.pg.get_attribute(KNOPF[name], "title")
                    n = (await s.pg.text_content(KNOPF[name])).strip() if name == "klassik" else await s.pg.get_attribute(KNOPF[name], "aria-label")
                    s.P("der Knopf der Ansicht ist englisch beschriftet", t == "Flight recorder: the last minutes as curves and an event list" and n == "Flight recorder", [n, t])
                else:
                    g = await s.gemalt()
                    s.P("der gezeichnete Knopf heißt „FLIGHT RECORDER“, nichts davon bleibt deutsch", {"FLIGHT", "RECORDER"} <= g and not g & {"FLUG", "SCHREIBER"}, sorted(x for x in g if "RECORD" in x or "SCHREIB" in x or x in ("FLUG", "FLIGHT")))
                s.P("kein Skriptfehler in der Seite", not s.fehler, s.fehler[:3] or "")
                await s.ctx.close()
                await asyncio.sleep(max(0, 16 - (time.time() - t0)))   # der nächste Tod soll als neuer zählen
        finally:
            await browser.close()


async def haupt():
    ap = argparse.ArgumentParser(description="Prüft den Flugschreiber im Browser, in jeder Ansicht, mit dem nachgebauten Spiel.")
    ap.add_argument("--ansicht", action="append", choices=list(ANSICHTEN), help="nur diese Ansicht, mehrfach möglich")
    ap.add_argument("--programm", help="fertiges Programm statt Bau aus quelltext/bridge")
    ap.add_argument("--bilder", help="Ordner für Bildschirmfotos und gespeicherte Dateien")
    ap.add_argument("--ohne-englisch", action="store_true", help="den englischen Durchgang weglassen")
    arg = ap.parse_args()
    namen = arg.ansicht or list(ANSICHTEN)
    bilder = Path(arg.bilder).resolve() if arg.bilder else None
    if bilder:
        bilder.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="scc-flug-"))
    b = Bericht()
    try:
        programm = arg.programm
        if not programm:   # einmal bauen, jede Ansicht bekommt eine Kopie
            programm = str(tmp / "sc-cockpit")
            subprocess.run(["go", "build", "-o", programm, "."], cwd=WURZEL / "quelltext" / "bridge", check=True)
        ablage = bilder or tmp
        async with async_playwright() as p:
            lauf = [pruefe_ansicht(p, programm, n, b, bilder, ablage) for n in namen]
            if not arg.ohne_englisch:
                lauf.append(pruefe_englisch(p, programm, namen, b, bilder))
            fehl = [e for e in await asyncio.gather(*lauf, return_exceptions=True) if isinstance(e, BaseException)]
            for e in fehl:
                b.pruefe("Lauf ohne Abbruch", False, f"{type(e).__name__}: {str(e)[:400]}")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"\nFlugschreiber im Browser: {len(b.gut)} bestanden, {len(b.schlecht)} fehlgeschlagen")
    for n in b.schlecht:
        print("  FEHL " + n)
    return 1 if b.schlecht else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(haupt()))
