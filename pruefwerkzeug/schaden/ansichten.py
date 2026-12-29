"""Schaden am Schiffsbild (5.14.0) in allen drei Ansichten am nachgebauten Spiel.

    python3 pruefwerkzeug/schaden/ansichten.py [--bilder ORDNER] [--programm PFAD]

Die Regel selbst (welche Seite einen Verlust bekommt) prüft schaden.cjs ohne Browser und mit gestellter Uhr. Hier geht es um
den Weg vom Spiel bis ins Bild: Das Test-Spiel meldet Rumpf, Schildflächen und Warnleuchten, das Programm reicht sie durch,
und Klassik, Leitstand (Blatt „Leitstand“ mit dem Riss und Blatt „Kampf“ mit dem Lagefeld) und Typ-79-C zeigen dasselbe:

- heil: nichts gefärbt, keine Beschriftung
- eine Fläche fällt, der Rumpf verliert: Diese Seite ist schraffiert, „Trefferseite geschätzt“ steht da
- eine zweite Seite, eine blinkende Störung an den Waffen
- die Option „Schaden am Schiffsbild“ mit echten Klicks im Menü: „Nur Anlagen“, „Aus“, zurück
- die Seite neu laden, aussteigen und wieder einsteigen: Die Seiten sind noch da
- Reparatur, ein Schiff mit zwei Flächen, eines mit einer, ein Fahrzeug ohne eigene Zeichnung, der Platz des Schützen

Die beiden Seiten des Leitstands teilen sich ein Profil (das Programm kennt drei): Die Option stellt nur die erste, die zweite
lädt daraufhin von selbst neu und muss danach dasselbe zeigen.

Aufbau und Voraussetzungen wie stabil/stabil.py (Go, Python mit playwright, grpcio, grpcio-tools, protobuf, Pillow; der
Browser aus der Umgebungsvariable CHROME). Ein Lauf dauert rund zwei Minuten. Rückgabewert 1 bei einem Befund."""
import argparse, asyncio, os, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "stabil"))
from aufbau import GEWOHNT, Stand  # noqa: E402

CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
ANLAGEN = ["radr", "shld", "pwr", "cool", "wpn", "qdrv", "thr"]
HEIL = {"ann": {"thr": "NOMINAL", "cool": "NOMINAL"}}

# Was die Regel der Seite gerade sagt (in jeder Ansicht derselbe Baustein SCHADEN)
LAGE = """() => { const t79 = !!window.TYP79, stufe = t79 ? TYP79.regie.E.schaden : CFG.schaden, b = SCHADEN.bild(stufe);
  const kurz = x => x && { n: x.n, da: x.da, ohne: Math.round(x.ohne * 1000) / 1000, seiten: Object.fromEntries(x.seiten.map(q => [q.k, q.st])),
    an: Object.fromEntries(Object.entries(x.an).map(([k, a]) => [k, a.st + (a.blink ? 'b' : '') + (a.aus ? 'a' : '')])) };
  const aus = { stufe, hp: SCHADEN.hp, bild: kurz(b) || null }; if (t79) aus.gezeigt = kurz(TYP79.regie.V.schaden) || null;
  return aus; }"""
KLASSIK = """() => { const kl = k => { const e = document.getElementById('sd_' + k); return (e.classList.contains('s2') ? 2 : e.classList.contains('s1') ? 1 : 0) + ((e.getAttribute('d') || '').length ? '' : ' leer'); };
  const note = document.getElementById('sdNote');
  return { seiten: { v: kl('v'), h: kl('h'), l: kl('l'), r: kl('r') }, schrift: getComputedStyle(note).display !== 'none' && note.getBoundingClientRect().width > 0,
    zonen: Object.fromEntries(['radr', 'shld', 'pwr', 'cool', 'wpn', 'qdrv', 'thr'].map(k => [k, document.getElementById('z_' + k).getAttribute('class')])),
    sichtbar: !!document.getElementById('def').offsetParent, ansicht: document.body.dataset.view }; }"""
LEITSTAND = """([feld, nr, tid]) => { const f = document.querySelector(feld); if (!f) return null; const g = `g[clip-path="url(#lsSc${nr})"]`, t = document.getElementById(tid);
  return { m1: f.querySelectorAll(`path[fill="url(#lsSc${nr}m1)"]`).length, m2: f.querySelectorAll(`path[fill="url(#lsSc${nr}m2)"]`).length, gruppe: f.querySelectorAll(g).length,
    gefuellt: f.querySelectorAll(g + ' path[fill-opacity]').length, blink: f.querySelectorAll(g + ' path.bl').length, schrift: t ? t.textContent.trim() : null, sichtbar: !!f.offsetParent }; }"""


class Bericht:
    def __init__(self):
        self.gut = self.schlecht = 0

    def pruefe(self, name, ok, einzelheit=""):
        if ok:
            self.gut += 1
        else:
            self.schlecht += 1
        print(("  ok      " if ok else "  FEHLER  ") + name + (" · " + str(einzelheit) if einzelheit and not ok else ""), flush=True)
        return ok


class Seite:
    def __init__(self, name, pfad, art, profil, feld=None, folgt=False):
        self.name, self.pfad, self.art, self.profil, self.feld, self.folgt = name, pfad, art, profil, feld, folgt
        self.fehler = []

    async def oeffne(self, browser, stand):
        gross = {"width": 1280, "height": 720} if self.art == "typ79c" else {"width": 1920, "height": 1080}
        self.ctx = await browser.new_context(viewport=gross, locale="de-DE")
        await self.ctx.add_cookies([{"name": "scp", "value": str(self.profil), "url": stand.adresse}])
        self.pg = await self.ctx.new_page()
        self.pg.on("pageerror", lambda e: self.fehler.append(str(e)[:300]))
        self.pg.on("console", lambda m: self.fehler.append(m.text[:300]) if m.type == "error" and "Failed to load resource" not in m.text and "net::ERR" not in m.text else None)
        await self.pg.goto(stand.adresse + self.pfad)
        return self

    async def bereit(self, b):
        try:
            await self.pg.wait_for_function("() => typeof SCHADEN === 'object' && SCHADEN.hp !== null && (!window.TYP79 || TYP79.bereit === true)", timeout=90000)
        except Exception:
            b.pruefe(f"{self.name}: Seite zeigt Daten", False, "nach 90 s kein Rumpfwert")

    async def lage(self):
        try:
            return await self.pg.evaluate(LAGE)
        except Exception:  # die Seite lädt gerade neu
            return None

    async def dom(self):
        if self.art == "klassik":
            return await self.pg.evaluate(KLASSIK)
        if self.art == "leitstand":
            return await self.pg.evaluate(LEITSTAND, list(self.feld))
        return None

    async def stufe(self, wert):
        """Stellt die Option mit einem echten Klick im Menü. Eine Seite, die ihr Profil mit einer anderen teilt, folgt von selbst."""
        if self.folgt:
            for _ in range(60):
                l = await self.lage()
                if l and l["stufe"] == wert and l["hp"] is not None:
                    return
                await asyncio.sleep(0.25)
            return
        await self.pg.evaluate("() => OPT.auf('darstellung')")
        # Ohne Grafikkarte rechnet Typ-79-C an jedem Bild: Bis die Seite einen Klick beantwortet, vergehen dort mehrere Sekunden
        await self.pg.locator(f'.ochip[data-o="schaden"][data-id="{wert}"]').click(timeout=30000)
        await self.pg.wait_for_timeout(300)
        await self.pg.evaluate("() => OPT.zu()")


def passt(l, soll):
    """soll: None (kein Bild) oder {seiten, da, n, an (Auswahl), ohne}. Typ-79-C: Was gezeichnet wird, muss dasselbe sein."""
    if l is None or l["hp"] is None and soll is not None:
        return False
    for b in [l["bild"]] + ([l["gezeigt"]] if "gezeigt" in l else []):
        if soll is None:
            if b is not None:
                return False
            continue
        if b is None or b["seiten"] != soll["seiten"] or b["da"] != any(soll["seiten"].values()) or b["n"] != soll["n"]:
            return False
        if any(b["an"].get(k) != v for k, v in soll.get("an", {}).items()):
            return False
        if "ohne" in soll and abs(b["ohne"] - soll["ohne"]) > 0.011:
            return False
    return True


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bilder")
    ap.add_argument("--programm")
    arg = ap.parse_args()
    bilder = Path(arg.bilder) if arg.bilder else None
    if bilder:
        bilder.mkdir(parents=True, exist_ok=True)
    from playwright.async_api import async_playwright
    b = Bericht()
    async with async_playwright() as p:
        # Die gewohnte Fassung von „Kampf“: Dort steht im Leitstand das Lagefeld, das diese Prüfung liest. Die reduzierte
        # Kampfansicht (seit 5.19.0 ab Werk an) prüft gefecht/ansichten.py.
        with Stand(arg.programm, profil=GEWOHNT) as stand:
            stand.spiel_start()
            stand.programm_start()
            stand.spiel(foot=False, landed=False, space=True, op="COMBAT", role="PILOT", cls="DRAK_Cutlass_Black", name="Drake Cutlass Black", hull=1.0, faces=[1, 1, 1, 1], **HEIL)
            browser = await p.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])
            seiten = [await s.oeffne(browser, stand) for s in (
                Seite("Klassik", "/klassik?view=combat", "klassik", 1),
                Seite("Leitstand, Lagefeld", "/leitstand?view=combat", "leitstand", 2, ("#lsLage", 2, "lsLaT")),
                Seite("Leitstand, Riss", "/leitstand?view=sheet", "leitstand", 2, ("#lsRiss", 1, "lsRissT"), folgt=True),
                Seite("Typ-79-C", "/typ79c", "typ79c", 3))]
            for s in seiten:
                await s.bereit(b)

            async def schritt(titel, soll, schrift=None, extra=None, nur=None):
                """Wartet, bis jede Ansicht den Sollstand hat (höchstens 8 s), und prüft dann, was im Bild steht."""
                print("\n== " + titel, flush=True)
                for s in seiten:
                    if nur and s.art not in nur:
                        continue
                    l = None
                    for _ in range(40):
                        l = await s.lage()
                        if passt(l, soll):
                            break
                        await asyncio.sleep(0.2)
                    ok = b.pruefe(f"{s.name}: Regel", passt(l, soll), l)
                    await s.pg.wait_for_timeout(400)  # ein Bild Zeit zum Zeichnen
                    d = await s.dom()
                    sei = (soll or {}).get("seiten", {})
                    da = any(sei.values()) if schrift is None else schrift
                    if s.art == "klassik" and ok:
                        b.pruefe(f"{s.name}: Fenster sichtbar", d["sichtbar"], d)
                        erw = {k: str(sei.get(k, 0)) for k in "vhlr"}
                        ist = {k: v.replace(" leer", "") for k, v in d["seiten"].items()}
                        b.pruefe(f"{s.name}: Schraffur der Seiten", ist == erw, d["seiten"])
                        if soll is not None:
                            n = soll["n"]
                            leer = {k for k, v in d["seiten"].items() if v.endswith("leer")}
                            b.pruefe(f"{s.name}: Keile für {n} Flächen", leer == ({"l", "r"} if n == 2 else set("vhlr") if n < 2 else set()), d["seiten"])
                        b.pruefe(f"{s.name}: Beschriftung {'da' if da else 'weg'}", d["schrift"] == da, d["schrift"])
                    if s.art == "leitstand" and ok:
                        b.pruefe(f"{s.name}: Feld sichtbar", d and d["sichtbar"], d)
                        b.pruefe(f"{s.name}: Schraffur der Seiten", d["m1"] == sum(1 for v in sei.values() if v == 1) and d["m2"] == sum(1 for v in sei.values() if v == 2), d)
                        b.pruefe(f"{s.name}: Beschriftung {'da' if da else 'weg'}", (d["schrift"] == "Trefferseite geschätzt") == da and d["schrift"] in ("", "Trefferseite geschätzt"), d["schrift"])
                        b.pruefe(f"{s.name}: Anlagen {'gezeichnet' if soll is not None else 'weg'}", d["gruppe"] == (1 if soll is not None else 0), d)
                    if extra and ok:
                        extra(s, d, l)
                    if bilder:
                        await s.pg.screenshot(path=str(bilder / f"{titel.split(' ')[0]}-{s.art}{'-' + s.feld[0][3:].lower() if s.feld else ''}.png"))

            vier = lambda **k: {"n": 4, "seiten": {"v": 0, "h": 0, "l": 0, "r": 0, **k}}

            await schritt("01 heil: nichts gefärbt", {**vier(), "ohne": 0, "an": {k: "0" for k in ANLAGEN}})

            stand.spiel(faces=[1, 1, 1, 0.3], hull=0.8)
            await schritt("02 rechte Fläche fällt, Rumpf 80 %: rechts rot", {**vier(r=2), "ohne": 0})

            await asyncio.sleep(2.2)  # die rechte Fläche fällt nicht mehr
            stand.spiel(faces=[0, 1, 1, 0.3], hull=0.76)
            await schritt("03 vordere Fläche fällt, Rumpf 76 %: vorn orange dazu", {**vier(v=1, r=2), "ohne": 0})

            for s in seiten:  # jede Seite merkt sich die Seiten für die Sitzung des Browsers
                await s.pg.wait_for_timeout(1300)
                await s.pg.reload()
                await s.bereit(b)
            await schritt("03b Seite neu geladen: Die Seiten sind noch da", {**vier(v=1, r=2), "ohne": 0})

            def anlagen(s, d, l):
                if s.art == "klassik":
                    b.pruefe(f"{s.name}: Waffen und Kühlung gefärbt, Rest neutral", all((d["zonen"][k] != "zone") == (k in ("wpn", "cool")) for k in ANLAGEN), d["zonen"])
                if s.art == "leitstand":
                    b.pruefe(f"{s.name}: zwei Anlagen gefüllt, eine blinkt", d["gefuellt"] == 2 and d["blink"] == 1, d)
            stand.spiel(ann={"thr": "NOMINAL", "cool": "MINOR_ON", "wpn": "MAJOR_FLASHING"})
            await schritt("04 Waffen gestört (blinkt), Kühlung Hinweis", {**vier(v=1, r=2), "an": {"wpn": "2b", "cool": "1", "thr": "0", "pwr": "0"}}, extra=anlagen)

            for s in seiten:
                await s.stufe("anlagen")
            await schritt("05 Option „Nur Anlagen“: keine Seite, Anlagen bleiben", {"n": 4, "seiten": {}, "an": {"wpn": "2b", "cool": "1"}}, extra=anlagen)

            def neutral(s, d, l):
                if s.art == "klassik":
                    b.pruefe(f"{s.name}: alle Bereiche neutral", all(v == "zone" for v in d["zonen"].values()), d["zonen"])
            for s in seiten:
                await s.stufe("aus")
            await schritt("06 Option „Aus“: nichts am Schiffsbild", None, extra=neutral)

            for s in seiten:
                await s.stufe("voll")
            await schritt("07 Option „Anlagen und Trefferseite“: wie zuvor", {**vier(v=1, r=2), "an": {"wpn": "2b", "cool": "1"}}, extra=anlagen)

            stand.spiel(foot=True)
            await schritt("08 ausgestiegen: kein Schiffsbild", None, nur=("typ79c",))
            await asyncio.sleep(1.5)
            stand.spiel(foot=False)
            await schritt("09 wieder eingestiegen: Die Seiten sind noch da", vier(v=1, r=2))

            stand.spiel(hull=1.0, faces=[1, 1, 1, 1], **HEIL)
            await schritt("10 repariert: nichts gefärbt", {**vier(), "ohne": 0, "an": {k: "0" for k in ANLAGEN}})

            stand.spiel(faces=[1, 1])
            await asyncio.sleep(1)
            stand.spiel(faces=[1, 0.2], hull=0.9)
            await schritt("11 zwei Flächen, die hintere fällt, Rumpf 90 %: hinten orange", {"n": 2, "seiten": {"v": 0, "h": 1}, "ohne": 0})

            stand.spiel(hull=1.0, faces=[1])
            await asyncio.sleep(1)
            stand.spiel(faces=[0.4], hull=0.6)
            await schritt("12 eine Fläche rundum, Rumpf 60 %: keine Seite", {"n": 0, "seiten": {}, "ohne": 0.4})

            stand.spiel(cls="XXXX_Unbekannt_Neu", name="Unbekanntes Fahrzeug", hull=1.0, faces=[1, 1, 1, 1])
            await asyncio.sleep(1.5)
            stand.spiel(faces=[1, 1, 0.1, 1], hull=0.7)
            await schritt("13 Fahrzeug ohne eigene Zeichnung, links getroffen: links rot", {**vier(l=2), "ohne": 0})

            stand.spiel(role="GUNNER", op="TURRET")
            await asyncio.sleep(2.5)
            await schritt("14 Platz des Schützen: Die Seite bleibt", vier(l=2), nur=("klassik", "typ79c"))

            print("\n== Meldungen der Seiten", flush=True)
            for s in seiten:
                b.pruefe(f"{s.name}: keine Fehler in der Seite", not s.fehler, s.fehler[:4])
            await browser.close()
    print(f"\n{b.gut} bestanden, {b.schlecht} fehlgeschlagen", flush=True)
    return 1 if b.schlecht else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
