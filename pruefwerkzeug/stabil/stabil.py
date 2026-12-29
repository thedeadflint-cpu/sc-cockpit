#!/usr/bin/env python3
"""Prüft an jeder Ansicht, was SC Cockpit seit 5.4 für lange Sitzungen zusichert.

    python3 pruefwerkzeug/stabil/stabil.py                      alles, an allen Ansichten
    python3 pruefwerkzeug/stabil/stabil.py --teil sprung        nur ein Teil: sprung, handel, last, geraete
    python3 pruefwerkzeug/stabil/stabil.py --ansicht klassik    nur eine Ansicht (mehrfach möglich, auch NAME=/adresse)
    python3 pruefwerkzeug/stabil/stabil.py --programm PFAD      fertiges Programm statt Bau aus quelltext/bridge
    python3 pruefwerkzeug/stabil/stabil.py --bilder ORDNER      Bildschirmfotos der Stationen ablegen

Die Prüfung kennt den Aufbau der Ansichten nicht. Sie zählt die Datenpakete, die eine Seite auswertet, liest den
sichtbaren Text und misst die Helligkeit des Bildes. Deshalb gilt sie für jede Ansicht, auch für eine neue.
Was sie zusichert und wie sie misst, steht in LIESMICH.md daneben."""
import argparse, asyncio, io, json, os, re, shutil, sys, tempfile, time
from pathlib import Path

from PIL import Image, ImageStat
from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from aufbau import PASSPHRASE, SPIELER, WURZEL, Stand, warte  # noqa: E402

ANSICHTEN = {"klassik": "/klassik", "leitstand": "/leitstand"}

# Findet die Suche nach Text einen Knopf nicht, steht hier je Ansicht ein CSS-Selektor:
#   menue    öffnet Menü oder Optionen          trading  wechselt zum Reiter Trading
#   eta      JS-Ausdruck, der den Text der Ankunftszeit liefert
#   start    JS-Ausdruck, der nach jedem Laden einmal läuft, etwa um eine Auswahl beim ersten Start zu schließen
EIGENHEITEN = {
    "klassik": {"menue": "#optBtn"},
    # Seit 5.6 ist im Leitstand jeder Reiter ein Blatt; dessen Menüknopf zeigt nur ein Symbol. Schmale Geräte haben weiter „Optionen“.
    "leitstand": {"menue": "#lsMenu:visible, #optBtn:visible"},
}

CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
STUMM_S = 18     # so lange schweigt das Spiel
BLOCK_S = 12     # so lange hängt die Seite
HELL_MIN = 0.75  # dunkler als das gilt als abgedunkelt. Gemessen: 5.3 fiel auf 64 % (Klassik) und 55 % (MFD), 5.4 bleibt bei 89 und 100 %
LAST_MAX = 1.5   # Last im Sprung, gemessen an der klassischen Ansicht im Flug. Gemessen: 5.3 lag beim 2,5-Fachen, 5.4 beim 0,95-Fachen
RUHE_S = 10      # so lange darf sich bei mehreren Geräten im selben Profil nichts mehr tun
UEX_S = 150      # so lange darf das erste Laden der Handelspreise dauern. Braucht UEX länger, vergleicht der Teil „handel“ die Routen nicht
VERDECKT_S = 3   # so lange gilt die Seite im Messprotokoll-Teil als verdeckt
SCHLAF_S = 5     # so lange steht die verdeckte Seite still, als hätte der Browser sie eingefroren
ALT_MAX = 2      # so viele Pakete von vor einem Hänger darf die Seite danach noch auswerten. Gemessen: 5.3 holte über 100 nach, 5.4 keines bis eines
SAGT_ES = r"stumm|keine daten|sendet gerade nichts|schweigt|antwortet nicht|keine antwort"  # so nennt eine Ansicht ein Spiel, das nichts schickt

# Läuft in jeder Seite vor deren eigenem Code.
SONDE = r"""
(() => {
  const echt = JSON.parse;
  const P = window.__stabil = {n: 0, t: 0, eta: null, alter: -1, alte: 0, zustand: []};
  JSON.parse = function (s) {
    const r = echt.apply(this, arguments);
    try {
      if (typeof s === 'string' && r && typeof r === 'object') {
        if (r.header && r.header.gameTimeUnixMs) {                     // Datenpaket des Spiels
          P.n++; P.t = performance.now();
          P.alter = Date.now() - Number(r.header.gameTimeUnixMs); if (P.alter > 2000) P.alte++;
          const q = r.vehicle && r.vehicle.state && r.vehicle.state.quantumTravel;
          P.eta = q && typeof q.etaSeconds === 'number' ? q.etaSeconds : null;
        } else if (typeof r.state === 'string' && 'v' in r) {           // Statusmeldung des Programms
          P.zustand.push(r.state); if (P.zustand.length > 200) P.zustand.shift();
        }
      }
    } catch (e) {}
    return r;
  };
  // Sichtbarer Text: je Textknoten und je Block zusammengezogen (Ziffern stehen oft in eigenen Elementen).
  P.text = () => {
    const teile = [], block = new Map();
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let k; (k = w.nextNode());) {
      const s = k.nodeValue.replace(/\s+/g, ' ').trim(), e = k.parentElement;
      if (!s || !e || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(e.tagName)) continue;
      if (e.checkVisibility && !e.checkVisibility({checkOpacity: true, checkVisibilityCSS: true})) continue;
      teile.push(s);
      let b = e;
      while (b.parentElement && b !== document.body && !(b instanceof SVGTextElement) && /^(inline|contents)/.test(getComputedStyle(b).display)) b = b.parentElement;
      if (!block.has(b)) block.set(b, []);
      block.get(b).push(s);
    }
    return {teile, eng: [...block.values()].map(l => l.join('')), weit: [...block.values()].map(l => l.join(' '))};
  };
  // Der Hauptthread tut so lange nichts, wie bei einem Hänger des Browsers.
  P.blockiere = ms => { const t = performance.now(); while (performance.now() - t < ms); P.n = 0; P.alte = 0; P.frei = performance.now(); };
})();
"""

ZEIT = re.compile(r"(?<![\d:.,])(\d{1,3}):(\d{2})(?::(\d{2}))?(?![\d:])")


class Bericht:
    def __init__(self):
        self.gut, self.schlecht = [], []

    def pruefe(self, name, ok, wert=""):
        (self.gut if ok else self.schlecht).append(name)
        print(("ok   " if ok else "FEHL ") + name + (f"  ({wert})" if wert != "" else ""), flush=True)
        return bool(ok)

    def hinweis(self, text):
        print("     " + text, flush=True)


def sekunden(texte):
    """Alle Zeitangaben wie 2:54 oder 0:02:54 in den Texten, in Sekunden."""
    aus = set()
    for t in texte:
        for m in ZEIT.finditer(t):
            a, b, c = m.groups()
            aus.add(int(a) * 3600 + int(b) * 60 + int(c) if c else int(a) * 60 + int(b))
    return aus


def perzentil(histogramm, anteil):
    """Der Grauwert, unter dem dieser Anteil der Bildpunkte liegt."""
    stelle, lauf = int(sum(histogramm) * anteil), 0
    for wert, anzahl in enumerate(histogramm):
        lauf += anzahl
        if lauf > stelle:
            return wert
    return len(histogramm) - 1


class Seite:
    """Eine Ansicht in einem eigenen Browserprofil, mit eigenem Profil von SC Cockpit."""

    def __init__(self, name, pfad, eigen):
        self.name, self.pfad, self.eigen = name, pfad, eigen
        self.fehler, self.meldungen = [], []  # Skriptfehler; was die Seite an das Messprotokoll schickt

    async def oeffne(self, browser, stand, profil):
        self.ctx = await browser.new_context(viewport={"width": 1080, "height": 1920}, locale="de-DE")
        await self.ctx.add_cookies([{"name": "scp", "value": str(profil), "url": stand.adresse}])
        await self.ctx.add_init_script(SONDE)
        self.pg = await self.ctx.new_page()
        self.pg.on("pageerror", lambda e: self.fehler.append(str(e)[:300]))
        self.pg.on("console", self._konsole)
        self.pg.on("request", self._anfrage)
        await self.lade(stand)
        return self

    async def lade(self, stand):
        await self.pg.goto(stand.adresse + self.pfad)
        if self.eigen.get("start"):
            await self.pg.wait_for_timeout(500)
            await self.pg.evaluate(self.eigen["start"])

    def _konsole(self, m):  # abgebrochene Verbindungen meldet der Browser selbst, das ist kein Fehler der Seite
        if m.type == "error" and "Failed to load resource" not in m.text and "net::ERR" not in m.text:
            self.fehler.append(m.text[:300])

    def _anfrage(self, r):
        if r.method == "POST" and r.url.endswith("/api/messung"):
            try:
                self.meldungen.append(json.loads(r.post_data or "{}"))
            except ValueError:
                pass

    async def lage(self):
        """Was die Seite gerade auswertet und zeigt."""
        l = await self.pg.evaluate("""() => { const P = window.__stabil, t = P.text();
            return {n: P.n, alter: P.alter, eta: P.eta, erwartet: P.eta === null ? null : P.eta - (performance.now() - P.t) / 1000,
                    zustand: P.zustand.slice(), teile: t.teile, eng: t.eng, weit: t.weit}; }""")
        texte = l["teile"] + l["eng"] + l["weit"]
        if self.eigen.get("eta"):
            texte = [str(await self.pg.evaluate(self.eigen["eta"]))]
        l["zeiten"] = sekunden(texte)
        l["zeichen"] = sum(len(t) for t in l["teile"])
        l["text"] = " | ".join(l["weit"])
        return l

    async def helligkeit(self, ablage=None, name=""):
        bild = await self.pg.screenshot(type="jpeg", quality=80)
        if ablage:
            (ablage / f"{self.name}-{name}.jpg").write_bytes(bild)
        return ImageStat.Stat(Image.open(io.BytesIO(bild)).convert("L")).mean[0]

    async def glanz(self, texte):
        """Wie hell die Schrift dort ist, wo einer der Texte steht: der dunkelste Fund zählt. None, wenn keiner dasteht."""
        werte = []
        for t in texte:
            funde = self.pg.get_by_text(t).locator("visible=true")
            for i in range(min(await funde.count(), 4)):
                kasten = await funde.nth(i).bounding_box()
                if not kasten or kasten["width"] < 4 or kasten["height"] < 4:
                    continue
                grau = Image.open(io.BytesIO(await self.pg.screenshot(type="png", clip=kasten))).convert("L")
                werte.append(perzentil(grau.histogram(), 0.99))  # die hellsten Punkte sind die Schrift
        return min(werte) if werte else None

    async def klicke(self, schluessel, muster):
        """Klickt den Knopf aus EIGENHEITEN oder den ersten sichtbaren, dessen Text passt."""
        if self.eigen.get(schluessel):
            ziel = self.pg.locator(self.eigen[schluessel]).first
        else:
            ziel = self.pg.get_by_text(re.compile(muster, re.I)).locator("visible=true").first
        try:
            await ziel.click(timeout=3000)
            return True
        except Exception:  # nicht gefunden oder verdeckt
            return False

    async def sieht(self, muster):
        try:
            return await self.pg.get_by_text(re.compile(muster)).locator("visible=true").count() > 0
        except Exception:
            return False


async def starte_browser(p):
    return await p.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])


async def oeffne_alle(browser, stand, ansichten):
    seiten = []
    for i, (name, pfad) in enumerate(ansichten.items()):  # je Ansicht ein eigenes Profil, sonst stellen sie einander um
        seiten.append(await Seite(name, pfad, EIGENHEITEN.get(name, {})).oeffne(browser, stand, i % 3 + 1))
    return seiten


MENUE = r"^\s*(Menü|Optionen|Einstellungen)\s*$"
SCHALTER = r"^\s*Messprotokoll(?!\s+speichern)"


async def schalter_messprotokoll(s, stand, b):
    """Der Schalter steht im Menü der Ansicht und stellt das Programm wirklich um."""
    vorher = stand.get("/api/info").get("messen")
    if not await s.klicke("menue", MENUE):
        return b.pruefe(f"{s.name}: Messprotokoll im Menü schaltbar", False, "Menüknopf nicht gefunden, bitte in EIGENHEITEN eintragen")
    await s.pg.wait_for_timeout(600)
    gefunden = await s.sieht(SCHALTER)
    if gefunden:
        try:
            await s.pg.get_by_text(re.compile(SCHALTER)).locator("visible=true").first.click(timeout=3000)
        except Exception:
            gefunden = False
    try:
        umgestellt = gefunden and warte(lambda: stand.get("/api/info").get("messen") != vorher, 3, "")
    except TimeoutError:
        umgestellt = False
    b.pruefe(f"{s.name}: Messprotokoll im Menü schaltbar", umgestellt, "" if umgestellt else ("Schalter gefunden, stellt aber nichts um" if gefunden else "kein sichtbarer Schalter „Messprotokoll“ im Menü"))
    # Menü wieder schließen, sonst verdeckt es das Bild
    await s.pg.keyboard.press("Escape")
    await s.pg.wait_for_timeout(300)
    if await s.sieht(SCHALTER):
        await s.klicke("menue", MENUE) or await s.klicke("zu", r"^\s*Schließen\s*$")
        await s.pg.wait_for_timeout(300)
    if await s.sieht(SCHALTER):
        b.hinweis(f"{s.name}: das Menü ließ sich nicht schließen, die Helligkeitswerte dieser Ansicht sind damit unsicher")


async def teil_sprung(p, programm, ansichten, b, bilder):
    """Quantumsprung: Das Spiel schweigt, danach hängt die Seite. Dabei läuft das Messprotokoll mit."""
    print("\n== Sprung: Spiel schweigt, Seite hängt, Messprotokoll", flush=True)
    with Stand(programm) as stand:
        stand.spiel_start()
        stand.programm_start()
        stand.spiel(qt="TRAVELING", op="QUANTUM_NAVIGATION", mm="NAV", space=True)
        browser = await starte_browser(p)
        seiten = await oeffne_alle(browser, stand, ansichten)
        await asyncio.sleep(4)

        # ---- Messprotokoll einschalten, in jeder Ansicht über ihr eigenes Menü
        for s in seiten:
            await schalter_messprotokoll(s, stand, b)
        if not stand.get("/api/info").get("messen"):
            stand.post("/api/einstellungen", {"messen": True})
        an = time.time()
        for s in seiten:
            s.meldungen.clear()

        # ---- Ausgangslage im Sprung
        vor = {}
        for s in seiten:
            a = await s.lage()
            await asyncio.sleep(2)
            l = vor[s.name] = await s.lage()
            l["hell"] = await s.helligkeit(bilder, "1-sprung")
            b.pruefe(f"{s.name}: Datenpakete kommen an", l["n"] - a["n"] >= 5, f"{l['n'] - a['n']} in 2 s")
            l["eta_ok"] = l["erwartet"] is not None and any(abs(z - l["erwartet"]) <= 2.5 for z in l["zeiten"])
            b.pruefe(f"{s.name}: Ankunftszeit des Sprungs steht da", l["eta_ok"],
                     "" if l["eta_ok"] else f"erwartet rund {l['erwartet'] and round(l['erwartet'])} s, gefunden {sorted(l['zeiten'])}. Zeigt die Ansicht sie anders, hilft „eta“ in EIGENHEITEN")

        # ---- Jede Ansicht meldet sich im Messprotokoll (alle 10 s)
        await asyncio.sleep(max(0, an + 12.5 - time.time()))
        namen = []
        for s in seiten:
            m = [x for x in s.meldungen if x.get("pakete", 0) > 0 and x.get("bilder", 0) > 0]
            name = str(m[0].get("ansicht", "")) if m else ""
            namen.append(name)
            fremd = s.name == "klassik" and name != s.name  # dann zeigt die Adresse eine andere Ansicht als gedacht
            b.pruefe(f"{s.name}: meldet dem Messprotokoll Pakete und Bilder unter eigenem Namen", bool(name) and not fremd,
                     (f"als „{name}“" + (f": Die Adresse {s.pfad} zeigt also nicht die Ansicht {s.name}" if fremd else "")) if name else f"{len(s.meldungen)} Meldungen: {s.meldungen[:1]}")
        if len(seiten) > 1:
            b.pruefe("Messprotokoll: jede Ansicht hat einen anderen Namen", len(set(namen)) == len(namen) and all(namen), ", ".join(namen))

        # ---- Das Spiel antwortet auf nichts mehr
        marke = {s.name: len((await s.lage())["zustand"]) for s in seiten}
        stand.spiel(stall=STUMM_S, ganz=True)
        t0 = time.time()
        for nach in (6, 14):
            await asyncio.sleep(max(0, t0 + nach - time.time()))
            for s in seiten:
                l, v = await s.lage(), vor[s.name]
                hell = await s.helligkeit(bilder, f"2-stumm-{nach}s") / v["hell"]
                text = l["zeichen"] / max(1, v["zeichen"])
                b.pruefe(f"{s.name}: Spiel schweigt seit {nach} s, Anzeige bleibt stehen", hell >= HELL_MIN and text >= 0.6, f"Helligkeit {hell:.0%}, Text {text:.0%}")
                if nach == 6:
                    sagt, schon = re.search(SAGT_ES, l["text"], re.I), re.search(SAGT_ES, v["text"], re.I)
                    b.pruefe(f"{s.name}: Spiel schweigt, die Ansicht sagt es", bool(sagt and not schon),
                             f"„{sagt.group(0)}“" if sagt and not schon else (f"„{schon.group(0)}“ stand schon da, als das Spiel noch sendete" if schon else "kein Hinweis wie „Spiel stumm“ im sichtbaren Text"))
                if v["eta_ok"]:
                    ok = any(abs(z - l["erwartet"]) <= 2.5 for z in l["zeiten"])
                    b.pruefe(f"{s.name}: Spiel schweigt seit {nach} s, Ankunftszeit zählt weiter", ok, f"erwartet rund {round(l['erwartet'])} s, gezeigt {sorted(l['zeiten'])}")
        await asyncio.sleep(max(0, t0 + STUMM_S + 3 - time.time()))
        for s in seiten:
            l = await s.lage()
            neu = l["zustand"][marke[s.name]:]
            b.pruefe(f"{s.name}: Programm blieb die ganze Zeit verbunden", all(z == "connected" for z in neu), f"gemeldet: {neu or 'nichts Neues'}")
            b.pruefe(f"{s.name}: nach dem Schweigen sofort wieder aktuell", 0 <= l["alter"] < 1500, f"letztes Paket {l['alter']} ms alt")
            noch = re.search(SAGT_ES, l["text"], re.I)
            b.pruefe(f"{s.name}: der Hinweis auf das Schweigen ist wieder weg", not noch, f"„{noch.group(0)}“ steht noch da" if noch else "")

        # ---- Die Seite selbst hängt
        await asyncio.gather(*(s.pg.evaluate("ms => window.__stabil.blockiere(ms)", BLOCK_S * 1000) for s in seiten))
        await asyncio.sleep(2)
        for s in seiten:
            r = await s.pg.evaluate("() => ({n: __stabil.n, alte: __stabil.alte, alter: __stabil.alter, s: (performance.now() - __stabil.frei) / 1000})")
            # Ein Paket kann beim Beginn des Hängers schon zum Zeichnen vorgemerkt gewesen sein, deshalb sind bis zu ALT_MAX alte erlaubt.
            b.pruefe(f"{s.name}: nach {BLOCK_S} s Hänger nur der neueste Stand, nichts wird nachgeholt", r["alte"] <= ALT_MAX and r["n"] <= 25 * r["s"] + 5 and 0 <= r["alter"] < 1500,
                     f"{r['n']} Pakete in {r['s']:.1f} s ausgewertet, davon {r['alte']} älter als 2 s, das letzte {r['alter']} ms alt")

        # ---- Messprotokoll: wie lange die Seite sichtbar war. Gleich nach einer Meldung gilt die Seite VERDECKT_S lang als verdeckt
        # (der Test-Browser verdeckt keine Seite, darum antwortet hier document.hidden nach Vorgabe), die nächste Meldung muss das zeigen.
        async def neue_meldung(ab, frist):
            ende = time.time() + frist
            while time.time() < ende and not all(len(s.meldungen) > ab[s.name] for s in seiten):
                await asyncio.sleep(0.1)
        ab = {s.name: len(s.meldungen) for s in seiten}
        await neue_meldung(ab, 12)
        ab = {s.name: len(s.meldungen) for s in seiten}
        verdecke = """v => { if (!('__hid' in window)) Object.defineProperty(document, 'hidden', {configurable: true, get: () => !!window.__hid});
            window.__hid = v; document.dispatchEvent(new Event('visibilitychange')); }"""
        await asyncio.gather(*(s.pg.evaluate(verdecke, True) for s in seiten))
        await asyncio.sleep(VERDECKT_S)
        await asyncio.gather(*(s.pg.evaluate(verdecke, False) for s in seiten))
        await neue_meldung(ab, 12)
        for s in seiten:
            m = s.meldungen[ab[s.name]] if len(s.meldungen) > ab[s.name] else {}
            sek, sicht, fokus = m.get("sek", 0), m.get("sichtbar_s", -1), m.get("fokus_s", -1)
            b.pruefe(f"{s.name}: Messprotokoll zählt, wie lange die Seite sichtbar war", 9.5 <= sek <= 12 and abs(sek - sicht - VERDECKT_S) <= 0.6 and 0 <= fokus <= sicht + 0.01,
                     f"Meldung über {sek} s, davon {sicht} s sichtbar und {fokus} s im Fokus, verdeckt waren {VERDECKT_S} s")

        # ---- Messprotokoll: Eine verdeckte Seite, die der Browser anhält, hat geschlafen und nicht gehangen (seit 5.14.1).
        # Die Seite gilt als verdeckt, steht SCHLAF_S lang still und ist sichtbar, bevor ihr nächster Messschritt läuft: So wacht ein
        # eingefrorenes Fenster auf. Vor 5.14.1 stand die ganze Zeit als Hänger in der Meldung.
        ab = {s.name: len(s.meldungen) for s in seiten}
        await neue_meldung(ab, 12)
        ab = {s.name: len(s.meldungen) for s in seiten}
        schlafe = "ms => { const v = %s; v(true); const ende = performance.now() + ms; while (performance.now() < ende); v(false); }" % verdecke
        await asyncio.gather(*(s.pg.evaluate(schlafe, SCHLAF_S * 1000) for s in seiten))
        await neue_meldung(ab, 14)
        for s in seiten:
            m = s.meldungen[ab[s.name]] if len(s.meldungen) > ab[s.name] else {}
            schlaf, hang, n = m.get("geschlafen_s", -1), m.get("max_hang_ms", -1), m.get("haenger", -1)
            b.pruefe(f"{s.name}: Messprotokoll zählt den Schlaf einer verdeckten Seite nicht als Hänger", n == 0 and 0 <= hang < 1000 and SCHLAF_S - 0.5 <= schlaf <= SCHLAF_S + 1,
                     f"{n} Hänger, längster {hang} ms, geschlafen {schlaf} s, die Seite stand {SCHLAF_S} s still")

        # ---- Was im Messprotokoll steht
        await asyncio.sleep(1.5)
        for s in seiten:
            hang = max([x.get("max_hang_ms", 0) for x in s.meldungen] or [0])
            b.pruefe(f"{s.name}: Messprotokoll hat den Hänger der Seite bemerkt", hang >= (BLOCK_S - 2) * 1000, f"längster Hänger {hang} ms")
            b.pruefe(f"{s.name}: keine Skriptfehler", not s.fehler, "; ".join(s.fehler[:3]))
        roh = stand.get("/api/messung", roh=True)
        zeilen = [json.loads(z) for z in roh.splitlines() if z.startswith("{")]
        # Unter welchen Umständen gemessen wurde: Fenster 1080 mal 1920 wie geöffnet, Güte-Einstellungen der Ansicht, Bildzähler
        for s in seiten:
            name = next((str(x.get("ansicht", "")) for x in s.meldungen), "")
            z = [x for x in zeilen if x["art"] == "anzeige" and x.get("ansicht") == name]
            g = z[-1].get("guete", {}) if z else {}
            soll = {"guete", "guete_wahl", "aufl", "glatt", "bildrate", "ruhig", "krissel", "puls", "bild_b", "bild_h", "takte", "bilder_3d"} if "bild_b" in g else {"anim", "hz", "ruhig", "puls", "schleife", "takte"}
            fenster = bool(z) and all(x.get("breite") == 1080 and x.get("hoehe") == 1920 and x.get("schirm_b", 0) > 0 and x.get("schirm_h", 0) > 0 and x.get("dpr", 0) > 0 for x in z)
            felder = bool(z) and all(isinstance(x.get(k), t) for x in z for k, t in (("fokus", bool), ("vollbild", bool), ("sek", (int, float)), ("sichtbar_s", (int, float)), ("fokus_s", (int, float)), ("geschlafen_s", (int, float))))
            b.pruefe(f"{s.name}: Messprotokoll nennt Fenstergröße, Sichtbarkeit und Güte-Einstellungen", fenster and felder and set(g) == soll,
                     f"{len(z)} Zeilen, Fenster {z[-1].get('breite')} x {z[-1].get('hoehe')}, Güte: {json.dumps(g, ensure_ascii=False)}" if z else "keine Zeile dieser Ansicht in der Datei")
            if "bilder_3d" in g:
                b.pruefe(f"{s.name}: Messprotokoll zählt die gerechneten Bilder der 3D-Kette", any(0 < x.get("guete", {}).get("bilder_3d", 0) <= x.get("guete", {}).get("takte", 0) for x in z),
                         ", ".join(f"{x.get('guete', {}).get('bilder_3d')} von {x.get('guete', {}).get('takte')}" for x in z[-3:]))
        vorn = {x.get("vorn", "") for x in zeilen if x["art"] == "takt"}
        b.pruefe("Messprotokoll: Fenster im Vordergrund nur als Spiel, Cockpit, anderes oder gar nicht", vorn <= {"", "spiel", "cockpit", "anderes"} and all(x.get("spiel_vorn_s", 0) <= x.get("sek", 0) + 0.6 for x in zeilen if x["art"] == "takt"), ", ".join(sorted(vorn)) or "nicht feststellbar")
        arten = {z["art"] for z in zeilen}
        pause = max([z.get("pause_s", 0) for z in zeilen if z["art"] == "spiel_wieder_da"] or [0])
        b.pruefe("Messprotokoll: Takt, Schweigen des Spiels und Anzeigen stehen in der Datei", {"start", "takt", "spiel_stumm", "spiel_wieder_da", "anzeige"} <= arten, ", ".join(sorted(arten)))
        b.pruefe("Messprotokoll: Dauer des Schweigens stimmt", STUMM_S - 2 <= pause <= STUMM_S + 4, f"{pause} s")
        privat = [w for w in (SPIELER, PASSPHRASE, "New Babbage", "microTech", "euw1b", "1284550", "1.284.550") if w.lower() in roh.lower()]
        b.pruefe("Messprotokoll: ohne Namen, Passphrase, Ort, Server und Kontostand", not privat, ", ".join(privat))
        stand.post("/api/einstellungen", {"messen": False})
        await browser.close()


def handel_sicht(stand):
    z = stand.get("/api/handel")
    schiff = (z.get("schiffe") or [{}])[0].get("cls", "")
    r = stand.post("/api/handel/routen", {"ab": "hier", "sort": "gewinn", "schiff": schiff})
    return {"ort": z.get("ort") or [], "routen": len(r.get("routen") or []), "vorgaenge": len(z.get("vorgaenge") or []), "schiffe": len(z.get("schiffe") or []),
            "kanal": z.get("kanal"), "laedt": bool(r.get("laedt")), "ziele": sorted({x["nach"] for x in r.get("routen") or []})}


def handel_datei_vorgaenge(datei):
    """Zählt die Vorgänge in handel.json, über alle Kassenbücher."""
    try:
        d = json.loads(datei.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return -1
    return sum(len(buch.get("vorgaenge") or []) for buch in (d.get("buecher") or {}).values())


TRADING = r"^\s*Trading\s*$"


async def teil_handel(p, programm, ansichten, b, bilder):
    """Trading: Standort, Routen und Kassenbuch überstehen Hauptmenü, Neuverbindung, Absturz des Spiels und Neustart."""
    print("\n== Trading: Neuverbindung und Neustart", flush=True)
    with Stand(programm) as stand:
        stand.spiel_start()
        stand.programm_start()
        stand.spiel(qt="IDLE", op="FLIGHT", space=False)
        warte(lambda: (lambda s: s["ort"] and s["schiffe"])(handel_sicht(stand)), 30, "Das Programm kennt nach 30 s weder Ort noch Schiff")
        stand.post("/api/handel", {"op": "kauf", "ware": "Titanium", "scu": 10, "preis": 5000, "ort": "New Babbage", "schiff": "Drake Cutlass Black"})
        # Die Preise kommen von UEX. Ein frischer Ordner lädt Stammdaten, Preise und Entfernungen nacheinander, das braucht
        # das Internet und an manchen Tagen über eine Minute. Erst wenn das Laden zu Ende ist, steht die Zahl der Routen fest.
        felder = ["ort", "routen", "vorgaenge", "schiffe", "kanal"]
        try:
            warte(lambda: not handel_sicht(stand)["laedt"], UEX_S, "")
            try:
                warte(lambda: handel_sicht(stand)["routen"] > 0, 20, "")
            except TimeoutError:
                b.hinweis("Keine Routen: UEX ist nicht erreichbar oder nennt für New Babbage gerade keine. Geprüft wird dann nur Ort, Vorgang und Schiff.")
        except TimeoutError:
            felder.remove("routen")  # sie können mitten im Lauf noch eintreffen
            b.hinweis(f"UEX lädt nach {UEX_S} s noch. Die Routen werden in diesem Lauf nicht verglichen, geprüft wird nur Ort, Vorgang und Schiff.")
        vor = handel_sicht(stand)
        if "routen" not in felder:
            vor["ziele"] = []
        b.pruefe("Trading: Ausgangslage mit Ort, Schiff und gebuchtem Einkauf", vor["ort"][-1:] == ["New Babbage"] and vor["schiffe"] >= 1 and vor["vorgaenge"] >= 1, f"{' › '.join(vor['ort'])}, {vor['routen']} Routen")
        gleich = lambda s: all(s[k] == vor[k] for k in felder)
        kurz = lambda s: f"{' › '.join(s['ort']) or 'kein Ort'}, {s['routen']} Routen, {s['vorgaenge']} Vorgänge, {s['schiffe']} Schiffe"

        browser = await starte_browser(p)
        seiten = await oeffne_alle(browser, stand, ansichten)
        await asyncio.sleep(3)
        anker = vor["ziele"] or ["New Babbage"]  # daran wird gemessen, ob die Seite lesbar bleibt
        hell = {}
        for s in seiten:
            s.im_reiter = await s.klicke("trading", TRADING)
            await s.pg.wait_for_timeout(2500)
            if bilder:
                await s.helligkeit(bilder, "3-trading-mit-spiel")
            hell[s.name] = await s.glanz(anker)
            b.pruefe(f"{s.name}: Reiter Trading zeigt den Standort", s.im_reiter and "New Babbage" in (await s.lage())["text"], "" if s.im_reiter else "Reiter „Trading“ nicht gefunden, bitte in EIGENHEITEN eintragen")

        stand.spiel(gs="FRONT_END")
        await asyncio.sleep(2.5)
        s1 = handel_sicht(stand)
        b.pruefe("Trading: im Hauptmenü bleibt alles stehen", gleich(s1), kurz(s1))
        stand.spiel(gs="", loc=[])
        await asyncio.sleep(3)
        s2 = handel_sicht(stand)
        b.pruefe("Trading: zurück im Spiel, das noch keinen Ort nennt: alles bleibt", gleich(s2), kurz(s2))
        stand.spiel(loc=None)
        await asyncio.sleep(1.5)
        s3 = handel_sicht(stand)
        b.pruefe("Trading: Ort wieder gemeldet", gleich(s3), kurz(s3))
        stand.spiel_ende()
        await asyncio.sleep(4)
        s4 = handel_sicht(stand)
        b.pruefe("Trading: Spiel abgestürzt, alles bleibt", gleich(s4), kurz(s4))
        for s in seiten:  # die Seiten sind noch offen und stehen im Reiter Trading
            if bilder:
                await s.helligkeit(bilder, "4-trading-spiel-weg")
            jetzt = await s.glanz(anker)
            h = jetzt / hell[s.name] if jetzt is not None and hell[s.name] else 0
            b.pruefe(f"{s.name}: Trading bleibt lesbar, wenn das Spiel wegfällt", h >= HELL_MIN and "New Babbage" in (await s.lage())["text"],
                     f"Schrift der Routen {h:.0%} so hell wie mit Spiel" if h else "Routen und Standort stehen nicht mehr da")
        stand.programm_ende()
        stand.programm_start()
        s5 = handel_sicht(stand)
        b.pruefe("Trading: Programm neu gestartet, ohne Spiel: alles wieder da", gleich(s5), kurz(s5))

        # Die Seiten wie beim nächsten Login frisch laden: Das Spiel läuft nicht.
        for s in seiten:
            s.fehler.clear()
            await s.lade(stand)
        await asyncio.sleep(3)
        for s in seiten:
            await s.klicke("trading", TRADING)
            await s.pg.wait_for_timeout(2500)
            l = await s.lage()
            if bilder:
                await s.helligkeit(bilder, "5-trading-neustart-ohne-spiel")
            b.pruefe(f"{s.name}: Trading zeigt nach dem Neustart ohne Spiel den letzten Standort, als „Zuletzt“ gekennzeichnet", "New Babbage" in l["text"] and "Zuletzt" in l["text"])
            if vor["ziele"]:
                b.pruefe(f"{s.name}: Trading zeigt nach dem Neustart ohne Spiel die Routen", any(z in l["text"] for z in vor["ziele"]), "gesucht: " + ", ".join(vor["ziele"]))
            b.pruefe(f"{s.name}: keine Skriptfehler", not s.fehler, "; ".join(s.fehler[:3]))
        await browser.close()

        # Sicherung: Vor dem ersten Schreiben eines Programmlaufs bleibt der Stand vom Start liegen.
        stand.post("/api/handel", {"op": "kauf", "ware": "Waste", "scu": 5, "preis": 240, "ort": "New Babbage", "schiff": "Drake Cutlass Black"})
        datei, sicherung = stand.app / "handel.json", stand.app / "handel.json.sicherung"
        try:
            warte(sicherung.exists, 5, "")
        except TimeoutError:
            pass
        b.pruefe("Trading: Sicherung des Kassenbuchs entsteht vor dem ersten Schreiben", sicherung.exists(), ", ".join(sorted(x.name for x in stand.app.glob("handel.json*"))))
        stand.programm_ende()
        zwei = handel_datei_vorgaenge(datei)
        datei.write_text("{ kaputt", encoding="utf-8")  # wie nach einem Absturz mitten im Schreiben
        stand.programm_start()
        s6 = handel_sicht(stand)
        b.pruefe("Trading: beschädigtes Kassenbuch, das Programm liest die Sicherung", zwei == vor["vorgaenge"] + 1 and s6["vorgaenge"] == vor["vorgaenge"] and s6["ort"] == vor["ort"],
                 f"vor dem Schaden {zwei} Vorgänge, aus der Sicherung {s6['vorgaenge']}, {' › '.join(s6['ort']) or 'kein Ort'}")


async def last(p, stand, name, pfad, sek, profil=1):
    """Rechenzeit einer Ansicht: Hauptthread der Seite in ms je Sekunde, dazu Prozessorzeit des ganzen Browsers in Prozent eines Kerns."""
    browser = await starte_browser(p)
    s = await Seite(name, pfad, EIGENHEITEN.get(name, {})).oeffne(browser, stand, profil)
    await asyncio.sleep(4)
    seite, ganz = await s.ctx.new_cdp_session(s.pg), await browser.new_browser_cdp_session()
    await seite.send("Performance.enable")

    async def stand_jetzt():
        m = {x["name"]: x["value"] for x in (await seite.send("Performance.getMetrics"))["metrics"]}
        return m["TaskDuration"], sum(x["cpuTime"] for x in (await ganz.send("SystemInfo.getProcessInfo"))["processInfo"]), time.time()
    a = await stand_jetzt()
    await asyncio.sleep(sek)
    e = await stand_jetzt()
    await browser.close()
    return (e[0] - a[0]) * 1000 / (e[2] - a[2]), (e[1] - a[1]) * 100 / (e[2] - a[2])


async def teil_last(p, programm, ansichten, b, bilder):
    """Der Quantumsprung darf eine Ansicht nicht teurer machen als den normalen Flug: Das war in 5.3 die größte Last."""
    print("\n== Last im Quantumsprung", flush=True)
    with Stand(programm) as stand:
        stand.spiel_start()
        stand.programm_start()
        stand.spiel(qt="IDLE", op="FLIGHT", space=False)
        bezug = None
        if "klassik" in ansichten:
            bezug = await last(p, stand, "klassik", ansichten["klassik"], 12)
            b.hinweis(f"Bezug, klassische Ansicht im Flug: Hauptthread {bezug[0]:.0f} ms/s, Browser {bezug[1]:.0f} %")
        stand.spiel(qt="TRAVELING", op="QUANTUM_NAVIGATION", mm="NAV", space=True)
        # je Ansicht ein eigener Browser und ein eigenes Profil
        werte = await asyncio.gather(*(last(p, stand, name, pfad, 12, i % 3 + 1) for i, (name, pfad) in enumerate(ansichten.items())))
        for name, (haupt, cpu) in zip(ansichten, werte):
            wert = f"Hauptthread {haupt:.0f} ms/s, Browser {cpu:.0f} %"
            if bezug:
                b.pruefe(f"{name}: Last im Quantumsprung höchstens das {LAST_MAX}-Fache der klassischen Ansicht im Flug", haupt <= LAST_MAX * bezug[0] and cpu <= LAST_MAX * bezug[1], wert)
            else:
                b.hinweis(f"{name} im Quantumsprung: {wert} (ohne klassische Ansicht kein Bezug)")


async def teil_geraete(p, programm, ansichten, b, bilder):
    """Mehrere Geräte im selben Profil, jedes öffnet eine andere Ansicht über deren feste Adresse."""
    print("\n== Mehrere Geräte im selben Profil", flush=True)
    with Stand(programm) as stand:
        stand.spiel_start()
        stand.programm_start()
        stand.spiel(qt="IDLE", op="FLIGHT", space=False)
        adressen = dict(ansichten)
        if len(adressen) < 2:
            b.hinweis("Übersprungen: Dafür braucht es mindestens zwei Ansichten.")
            return
        browser = await starte_browser(p)
        seiten = []
        for name, pfad in adressen.items():  # alle im selben Profil, nacheinander wie im Alltag
            s = await Seite(name, pfad, EIGENHEITEN.get(name, {})).oeffne(browser, stand, 2)
            s.geladen = s.geschrieben = 0

            def geladen(frame, s=s):
                if frame == s.pg.main_frame:
                    s.geladen += 1

            def geschrieben(anfrage, s=s):
                if anfrage.method == "POST" and anfrage.url.endswith("/api/profil"):
                    s.geschrieben += 1
            s.pg.on("framenavigated", geladen)
            s.pg.on("request", geschrieben)
            seiten.append(s)
            await asyncio.sleep(2)
        # Dass eine Seite neu lädt, wenn ein anderes Gerät ihr Profil ändert, ist gewollt. Danach muss Ruhe sein.
        await asyncio.sleep(6)
        for s in seiten:
            s.geladen = s.geschrieben = 0
        await asyncio.sleep(RUHE_S)
        wer = " und ".join(adressen.values())
        b.pruefe(f"{wer} im selben Profil: keine Seite lädt die andere dauernd neu", all(s.geladen <= 1 for s in seiten),
                 f"in {RUHE_S} s neu geladen: " + ", ".join(f"{s.name} {s.geladen}-mal" for s in seiten))
        b.pruefe(f"{wer} im selben Profil: das Profil wird nicht dauernd geschrieben", sum(s.geschrieben for s in seiten) <= 1,
                 f"in {RUHE_S} s geschrieben: " + ", ".join(f"{s.name} {s.geschrieben}-mal" for s in seiten))
        for s in seiten:
            try:
                a = await s.pg.evaluate("() => window.__stabil ? __stabil.n : 0")
                await asyncio.sleep(1.5)
                n = await s.pg.evaluate("() => window.__stabil ? __stabil.n : 0") - a
            except Exception:  # die Seite lädt gerade neu
                n = 0
            b.pruefe(f"{s.name}: zeigt dabei laufend Daten", n >= 5, f"{n} Pakete in 1,5 s")
        await browser.close()


TEILE = {"sprung": teil_sprung, "handel": teil_handel, "last": teil_last, "geraete": teil_geraete}


async def main():
    ap = argparse.ArgumentParser(description="Stabilität je Ansicht prüfen", epilog="Beschreibung: pruefwerkzeug/stabil/LIESMICH.md")
    ap.add_argument("--teil", default=",".join(TEILE), help="sprung, handel, last, geraete (mit Komma getrennt)")
    ap.add_argument("--ansicht", action="append", metavar="NAME[=ADRESSE]", help="statt aller Ansichten, mehrfach möglich")
    ap.add_argument("--programm", help="fertiges Programm statt Bau aus quelltext/bridge")
    ap.add_argument("--bilder", help="Ordner für Bildschirmfotos")
    arg = ap.parse_args()
    teile = [t.strip() for t in arg.teil.split(",") if t.strip()]
    if any(t not in TEILE for t in teile):
        ap.error("unbekannter Teil, es gibt: " + ", ".join(TEILE))
    bilder = Path(arg.bilder) if arg.bilder else None
    if bilder:
        bilder.mkdir(parents=True, exist_ok=True)
    b = Bericht()

    bau = None
    programm = arg.programm
    if not programm:  # einmal bauen, alle Teile nehmen dasselbe Programm
        bau = Path(tempfile.mkdtemp(prefix="scc-stabil-bau-"))
        programm = str(bau / "sc-cockpit")
        import subprocess
        subprocess.run(["go", "build", "-o", programm, "."], cwd=WURZEL / "quelltext" / "bridge", check=True)
    try:
        # Welche Ansichten kennt dieses Programm?
        with Stand(programm) as probe:
            probe.programm_start()
            version = probe.get("/api/info").get("v", "?")
            ansichten = {}
            for a in arg.ansicht or list(ANSICHTEN):
                name, _, pfad = a.partition("=")
                pfad = pfad or ANSICHTEN.get(name, "/" + name)
                if probe.gibt_es(pfad):
                    ansichten[name] = pfad
                elif arg.ansicht:
                    b.pruefe(f"{name}: Adresse {pfad} gibt es", False)
                else:
                    b.hinweis(f"Ansicht „{name}“ übersprungen: Dieses Programm kennt die Adresse {pfad} nicht.")
        print(f"SC Cockpit {version}, Ansichten: {', '.join(ansichten) or 'keine'}", flush=True)
        if ansichten:
            async with async_playwright() as p:
                for t in teile:
                    try:
                        await TEILE[t](p, programm, ansichten, b, bilder)
                    except Exception as e:  # ein Abbruch ist ein Befund, die übrigen Teile laufen trotzdem
                        b.pruefe(f"Teil „{t}“ lief bis zum Ende", False, f"{type(e).__name__}: {e}")
    finally:
        if bau:
            shutil.rmtree(bau, ignore_errors=True)
    print(f"\n{len(b.gut)} bestanden, {len(b.schlecht)} fehlgeschlagen" + ("".join("\n  FEHL " + x for x in b.schlecht)), flush=True)
    return 1 if b.schlecht or not ansichten else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
