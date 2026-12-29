#!/usr/bin/env python3
"""Trading seit 5.18.0: Filter, Rückfracht und die gemessene Dauer der eigenen Routen, in allen drei Ansichten, deutsch und englisch.

    python3 pruefwerkzeug/handel/rundreise.py [--programm PFAD] [--teil klassik,leitstand,typ79c,handy] [--bilder ORDNER]

Das Programm läuft in einem eigenen Ordner mit freiem Port, ohne Spiel und ohne Internet: Preise und Kassenbuch legt die
Prüfung selbst hinein (erfundene Zahlen). Geprüft wird, was die Anzeige vom Programm bekommt und zeigt, jeder Filter über
die Seite, die Fenster „Route“, „Filter“ und „Eigene Routen“, die Taste „Als Plan übernehmen“ mit Rückfracht, und dass im
Englischen kein deutsches Wort stehen bleibt. Beschreibung: pruefwerkzeug/LIESMICH.md
"""
import argparse, asyncio, json, os, re, subprocess, sys, tempfile, time
from pathlib import Path

from playwright.async_api import async_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "stabil"))
from aufbau import WURZEL, Stand  # noqa: E402

CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
CUT, MAX = "Drake Cutlass Black", "MISC Freelancer MAX"
KONTO = 1284550
TEILE = ("klassik", "leitstand", "typ79c", "handy")
ALLE, KLEIN, GROSS = [1, 2, 4, 8, 16, 24, 32], [1, 2, 4, 8], [8, 16, 24, 32]


def preise(jetzt):
    """Zwischenspeicher der Preise, wie ihn das Programm selbst schreibt (Fassung 2). Alle Zahlen sind erfunden."""
    ms = int(jetzt * 1000)

    def ort(i, bahn, name, system="Stanton", auto=1, **k):
        return dict(id=i, id_orbit=bahn, id_star_system=2 if system == "Nyx" else 1, name=name, star_system_name=system, is_available_live=1, is_auto_load=auto, **k)

    def preis(ware, terminal, std, kisten=ALLE, **k):
        return dict(id_commodity=WAREN.index(ware) + 1, id_terminal=terminal, commodity_name=ware, date_modified=int(jetzt - std * 3600), container_sizes=kisten, **k)

    kauf = lambda p, lager: dict(price_buy=p, scu_buy=lager, status_buy=5)
    verkauf = lambda p, bedarf: dict(price_sell=p, scu_sell=bedarf, status_sell=2)
    return {"V": 2, "PreiseT": ms, "StammT": ms, "WegeT": ms,
            "Waren": [dict(id=i + 1, name=n, is_illegal=1 if n == "Widow" else 0) for i, n in enumerate(WAREN)],
            "Terminals": [
                ort(10, 100, "Admin - Port Tressler", space_station_name="Port Tressler", planet_name="microTech"),
                ort(11, 101, "TDD - Lorville", city_name="Lorville", planet_name="Hurston"),
                ort(12, 200, "Levski", "Nyx", city_name="Levski"),  # liegt auf einem Asteroiden: weder Planet noch Mond
                ort(15, 102, "Shubin SAL-2", auto=0, outpost_name="Shubin Mining Facility SAL-2", planet_name="microTech", moon_name="Calliope"),
                ort(16, 103, "Admin - Everus Harbor", space_station_name="Everus Harbor", planet_name="Hurston"),
                ort(17, 104, "TDD - Area18", city_name="Area18", planet_name="ArcCorp")],
            "Wege": [dict(id_orbit_origin=100, id_orbit_destination=z, distance=gm) for z, gm in ((101, 30), (200, 90), (102, 5), (103, 31), (104, 41))],
            "Preise": [
                # Einkauf in Port Tressler
                preis("Quartz", 10, 2, **kauf(1000, 100)), preis("Gold", 10, 1, **kauf(5800, 180)), preis("Titanium", 10, 1, **kauf(4100, 200)),
                preis("Medical Supplies", 10, 3, GROSS, **kauf(1700, 90)),
                # Verkauf: Lorville nimmt Quartz nur in kleinen Kisten und hat es zuletzt vor 30 Stunden gemeldet
                preis("Quartz", 11, 30, KLEIN, **verkauf(1500, 500)), preis("Quartz", 12, 1, **verkauf(1400, 500)), preis("Quartz", 15, 1, [8, 16], **verkauf(1600, 500)),
                preis("Gold", 11, 1, **verkauf(6630, 420)), preis("Gold", 17, 5, **verkauf(6500, 420)),
                preis("Titanium", 17, 1, **verkauf(4720, 300)), preis("Titanium", 16, 2, **verkauf(4600, 300)),
                preis("Medical Supplies", 12, 4, **verkauf(2260, 150)),
                # Rückfracht: lohnt ab Lorville und Levski, ab Area18 nicht
                preis("Processed Food", 11, 1, **kauf(1200, 300)), preis("Processed Food", 10, 1, **verkauf(1800, 400)),
                preis("Stims", 12, 1, **kauf(2000, 300)), preis("Stims", 10, 1, **verkauf(2500, 400)),
                preis("Aluminum", 17, 1, **kauf(300, 300)), preis("Aluminum", 10, 1, **verkauf(330, 400)),
                preis("Widow", 11, 1, **kauf(10, 100)), preis("Widow", 10, 1, **verkauf(9000, 400))]}


WAREN = ["Quartz", "Gold", "Titanium", "Medical Supplies", "Processed Food", "Stims", "Aluminum", "Widow"]


def kassenbuch(jetzt):
    """Kassenbuch mit Durchgängen, wie sie die Game.log meldet: zwölfmal Port Tressler nach Area18, neunmal zurück, zweimal
    mit einem anderen Schiff ab Lorville. Je eine Fahrt war unterbrochen. Dazu Gold, das noch an Bord ist."""
    ms, v, nr = int(jetzt * 1000), [], 0

    def fahrt(vor_std, minuten, ware, von, nach, schiff, scu, kauf, erloes):
        nonlocal nr
        nr += 1
        t = ms - int(vor_std * 3600000)
        v.append(dict(id=nr, t=t, ware=ware, ort=von, scu=scu, kosten=kauf, schiff=schiff, verkaeufe=[dict(t=t + int(minuten * 60000), ort=nach, scu=scu, erloes=erloes)]))

    for i, m in enumerate([14, 13, 15, 14, 45, 14, 13, 16, 14, 15, 13, 14]):
        fahrt(400 - 6 * i, m, "Titanium", "Port Tressler", "Area18", CUT, 46, 188600, 217120)
    for i, m in enumerate([13, 12, 13, 14, 13, 12, 30, 13, 13]):
        fahrt(397 - 6 * i, m, "Aluminum", "Area18", "Port Tressler", CUT, 46, 13800, 35100)
    for i in range(2):
        fahrt(600 - 6 * i, 23, "Processed Food", "Lorville", "Port Tressler", MAX, 100, 120000, 181400)
    nr += 1
    v.append(dict(id=nr, t=ms - 1800000, ware="Gold", ort="Port Tressler", scu=20, kosten=116000, schiff=CUT))
    buch = dict(start=ms - 700 * 3600000, stand=KONTO, standT=ms, nr=nr, vorgaenge=v, buchungen=[], verlauf=[[ms - 700 * 3600000, 900000], [ms, KONTO]],
                schiffe=[dict(cls="DRAK_Cutlass_Black", name=CUT, scu=46, t=ms), dict(cls="MISC_Freelancer_MAX", name=MAX, scu=120, t=ms - 590 * 3600000)],
                gesehen={}, ort=["Stanton", "microTech", "Port Tressler"])
    return dict(v=1, uexAus=False, buecher=dict(LIVE=buch))


# Was die Anzeige mit den Vorgaben zeigen muss: Ware, Ziel, Menge, Gewinn der Rundreise, Grenze, Rückfracht, Durchgänge, größte Kiste
VORGABE = dict(ab="hier", scu=0, budget=0, ohneGeld=False, reserve=0, systeme=[], lager=False, bedarf=False, illegal=False, sort="gewinn", lade=10,
               rueck=True, lern=True, auto=False, frei=False, ohne=[], alter=0, kiste=0)
MIT = [["Gold", "Lorville", 46, 65780, "raum", "Processed Food", 0, 32], ["Quartz", "Lorville", 46, 50600, "raum", "Processed Food", 0, 8],
       ["Medical Supplies", "Levski", 40, 45400, "kiste", "Stims", 0, 32], ["Titanium", "Area18", 46, 28520, "raum", None, 12, 32]]
OHNE = [["Gold", "Lorville", 46, 38180, "raum", None, 0, 32], ["Titanium", "Area18", 46, 28520, "raum", None, 12, 32],
        ["Quartz", "Shubin Mining Facility SAL-2", 40, 24000, "kiste", None, 0, 16], ["Medical Supplies", "Levski", 40, 22400, "kiste", None, 0, 32]]
# Jeder Filter einzeln, über die Seite gesetzt: Name, was umgestellt wird, was danach dastehen muss
FILTER = [
    ("Rückfracht aus", dict(rueck=False), OHNE),
    ("nur automatisches Be- und Entladen", dict(rueck=False, auto=True), [OHNE[0], OHNE[1], ["Quartz", "Lorville", 46, 23000, "raum", None, 0, 8], OHNE[3]]),
    ("keine Orte auf Planeten und Monden", dict(rueck=False, frei=True), [["Titanium", "Everus Harbor", 46, 23000, "raum", None, 0, 32], OHNE[3], ["Quartz", "Levski", 46, 18400, "raum", None, 0, 32]]),
    ("Ort ausgeschlossen", dict(ohne=["Lorville|Stanton"]), [MIT[2], ["Quartz", "Levski", 46, 41400, "raum", "Stims", 0, 32], ["Gold", "Area18", 46, 32200, "raum", None, 12, 32], MIT[3]]),
    ("Preise höchstens 24 Stunden alt", dict(rueck=False, auto=True, alter=24), [OHNE[0], OHNE[1], OHNE[3], ["Quartz", "Levski", 46, 18400, "raum", None, 0, 32]]),
    ("nur Kisten ab 16 SCU", dict(rueck=False, kiste=16), [["Gold", "Lorville", 40, 33200, "kiste", None, 0, 32], ["Titanium", "Area18", 40, 24800, "kiste", None, 12, 32],
                                                       ["Medical Supplies", "Levski", 40, 22400, "kiste", None, 0, 32], ["Quartz", "Shubin Mining Facility SAL-2", 32, 19200, "kiste", None, 0, 16]]),
    ("Mindestreserve", dict(rueck=False, reserve=KONTO - 20000), [["Quartz", "Lorville", 20, 10000, "geld", None, 0, 8], ["Medical Supplies", "Levski", 8, 4480, "kiste", None, 0, 32],
                                                                  ["Gold", "Lorville", 3, 2490, "geld", None, 0, 32], ["Titanium", "Area18", 4, 2480, "geld", None, 12, 32]]),
    ("verbotene Ware auch als Rückfracht", dict(illegal=True), [["Gold", "Lorville", 46, 451720, "raum", "Widow", 0, 32], ["Quartz", "Lorville", 46, 436540, "raum", "Widow", 0, 8], MIT[2], MIT[3]]),
    ("gemessene Dauer aus", dict(lern=False), [MIT[0], MIT[1], MIT[2], ["Titanium", "Area18", 46, 28520, "raum", None, 0, 32]]),
]
KURZ = "(HD.r&&HD.r.routen||[]).map(r=>[r.ware,r.nach,r.scu,r.summe,r.grenze,r.rueck?r.rueck.ware:null,r.hinN,r.kiste])"
# Deutsche Wörter, die im Englischen nirgends im Trading stehen dürfen
DEUTSCH = re.compile(r"Rückfracht|Rundreise|Durchg[aä]ng|Kiste|\bOrte?\b|gemessen|beladen|\bleer\b|Einkauf|Verkauf|\bEgal\b|Stunden|\bTage\b|zurück|davon|aktiv|Mindestreserve|ausschließen|Dauer|Gewinn|Eigene|Übernehmen|Vorgaben|öffnen|Schätzung")


DEUTSCH_GROSS = re.compile(DEUTSCH.pattern, re.I)  # Typ-79-C schreibt Tasten und Köpfe groß


class Bericht:
    def __init__(self):
        self.gut = self.schlecht = 0

    def pruefe(self, name, ok, wert=""):
        self.gut, self.schlecht = self.gut + bool(ok), self.schlecht + (not ok)
        print(("  ok      " if ok else "  FEHLER  ") + name + ("" if ok else "\n            " + str(wert)[:900]), flush=True)
        return bool(ok)


async def warte(pg, js, sek=10):
    """Wartet, bis der Ausdruck auf der Seite zutrifft. Gefragt wird von außen: Die Seiten verbieten eval, und damit auch
    das Warten, das der Browser selbst anbietet (wait_for_function)."""
    ende = time.monotonic() + sek
    while True:
        try:
            if await pg.evaluate(js):
                return True
        except Exception:
            pass
        if time.monotonic() > ende:
            return False
        await pg.wait_for_timeout(100)


async def stelle(pg, b, name, was, soll):
    """Setzt Filter über die Seite (wie ein Tipp auf einen Schalter) und vergleicht, was das Programm danach liefert."""
    await pg.evaluate("o => HD.setze(o)", dict(VORGABE, **was))
    ok = await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(soll, separators=(',', ':'), ensure_ascii=False))}", 8)
    return b.pruefe(name, ok, await pg.evaluate(f"JSON.stringify({KURZ})"))


async def dialog(pg):
    """Text und Maße des offenen Dialogfensters."""
    return await pg.evaluate("""() => { const d = document.getElementById('hdlg'); if (!d || !d.open) return null; const b = d.querySelector('.hb');
        return {titel: d.querySelector('#hdt').textContent, text: d.innerText, breit: b.scrollWidth <= b.clientWidth + 1, tasten: [...d.querySelectorAll('.hf button')].map(x => x.textContent)}; }""")


async def bild(pg, ordner, name, ganz=False):
    if ordner:
        await pg.screenshot(path=str(Path(ordner) / (name + ".png")), full_page=ganz)


def zahl(v, sprache):
    """Schreibweise der Anzeige: 65.780 oder 65,780"""
    return f"{v:,}".replace(",", "." if sprache == "de" else ",")


async def fenster(pg, b, n, sprache, ordner):
    """Die drei Fenster des Trading-Reiters in Klassik und Leitstand (dieselben Bausteine)."""
    de = sprache == "de"
    L = lambda d, e: d if de else e
    await pg.evaluate("o => HD.setze(o)", VORGABE)
    b.pruefe(f"{n}: Routen mit Rückfracht, gemessener Strecke und Kistengrenze kommen an", await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(MIT, separators=(',', ':')))}"), await pg.evaluate(f"JSON.stringify({KURZ})"))
    await pg.wait_for_timeout(2200 if ordner else 400)  # für das Bild: bis die Einblendung des Reiters vorbei ist
    t = await pg.evaluate("document.getElementById('trpB').innerText")
    zeile = L("← Rückfracht: Processed Food 46 SCU", "← Return cargo: Processed Food 46 SCU")
    b.pruefe(f"{n}: Zeile der Route nennt Gewinn der Rundreise und die Rückfracht", all(x in t for x in ["+" + zahl(65780, sprache), zeile, L("davon", "of which") + " +" + zahl(27600, sprache)]), t)
    b.pruefe(f"{n}: gemessene Strecke trägt die Zahl der Durchgänge", "kaUEC/h (12×)" in t and t.count("×)") == 1, t)
    knopf = await pg.evaluate("[...document.querySelectorAll('#trpB .trb button')].map(x => x.textContent + (x.classList.contains('on') ? '*' : ''))")
    b.pruefe(f"{n}: Tasten „Rückfracht“ (an) und „Filter“ ohne Zähler", L("Rückfracht*", "Return cargo*") in knopf and L("Filter", "Filters") in knopf, knopf)
    b.pruefe(f"{n}: Fracht an Bord wird angeboten", any(x.startswith(L("An Bord 1", "On board 1")) for x in knopf), knopf)
    await bild(pg, ordner, f"{n}-{sprache}-routen")

    # Die Taste „Rückfracht“ über der Liste schaltet sie für alle Routen ab und wieder an
    gleich = lambda soll: f"JSON.stringify({KURZ})==={json.dumps(json.dumps(soll, separators=(',', ':')))}"
    await pg.click("#trpB [data-tr=rueck]")
    aus = await warte(pg, gleich(OHNE))
    knopf = await pg.evaluate("[...document.querySelectorAll('#trpB .trb button')].map(x => x.textContent + (x.classList.contains('on') ? '*' : ''))")
    await pg.click("#trpB [data-tr=rueck]")
    b.pruefe(f"{n}: Taste „Rückfracht“ schaltet ab und wieder an", aus and L("Rückfracht", "Return cargo") in knopf and await warte(pg, gleich(MIT)), [aus, knopf, await pg.evaluate(f"JSON.stringify({KURZ})")])

    # Fenster der Route: Rückfracht, Dauer, Kisten
    await pg.click("#trpB [data-tr=route][data-i='0']")
    d = await dialog(pg)
    soll = L(["Rückfracht: Processed Food", "Gewinn hin und zurück", "+" + zahl(65780, "de") + " aUEC", "Hin, beladen", "Zurück, beladen", "Dauer der Rundreise", "Kisten laut UEX", "bis 32 SCU", "Automatisch beladen / entladen", "Ja / Ja",
               "TDD - Lorville", "Rückfracht auch als Plan übernehmen"],
             ["Return cargo: Processed Food", "Profit there and back", "+" + zahl(65780, "en") + " aUEC", "Outbound, loaded", "Return, loaded", "Round trip time", "Containers per UEX", "up to 32 SCU", "Automatic loading / unloading", "Yes / Yes",
              "TDD - Lorville", "Save the return cargo as a plan too"])
    leer = L("Der leere Rückweg ist daraus geschätzt", "The empty return is estimated from it")
    b.pruefe(f"{n}: Fenster der Route zeigt Rückfracht, Dauer und Kisten", d and all(x in d["text"] for x in soll) and d["text"].count(L("Kisten laut UEX\nbis 32 SCU", "Containers per UEX\nup to 32 SCU")) == 2 and leer not in d["text"] and d["breit"], d)
    b.pruefe(f"{n}: Fenster der Route hat die drei Tasten", d and d["tasten"] == L(["Als Plan übernehmen", "Einkaufsort ausschließen", "Verkaufsort ausschließen"], ["Save as plan", "Exclude purchase place", "Exclude sale place"]), d and d["tasten"])
    if not de:
        b.pruefe(f"{n}: Fenster der Route ohne deutsche Wörter", d and not DEUTSCH.search(d["text"]), d and DEUTSCH.findall(d["text"]))
    await bild(pg, ordner, f"{n}-{sprache}-route")
    await pg.click("#hdlg [data-zu]")

    # Quartz nach Lorville: Das Ziel nimmt nur kleine Kisten. Der Verkaufsort lässt sich von hier ausschließen.
    await pg.click("#trpB [data-tr=route][data-i='1']")
    d = await dialog(pg)
    b.pruefe(f"{n}: Hinweis, wenn das Ziel nur kleinere Kisten nimmt", d and L("Das Ziel nimmt laut UEX nur Kisten bis 8 SCU. Wähle beim Einkauf keine größeren.", "According to UEX the destination only takes containers up to 8 SCU. Do not pick larger ones when you buy.") in d["text"]
             and L("Kisten laut UEX\nbis 8 SCU", "Containers per UEX\nup to 8 SCU") in d["text"], d)
    await pg.click("#hdlg [data-t=ausNach]")
    ohne = FILTER[3][2]
    b.pruefe(f"{n}: „Verkaufsort ausschließen“ nimmt Lorville aus den Routen", await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(ohne, separators=(',', ':')))}"), await pg.evaluate(f"JSON.stringify([HD.f.ohne,{KURZ}])"))
    knopf = await pg.evaluate("[...document.querySelectorAll('#trpB .trb button')].map(x => x.textContent + (x.classList.contains('on') ? '*' : ''))")
    b.pruefe(f"{n}: Taste „Filter“ zählt den aktiven Filter", L("Filter (1)*", "Filters (1)*") in knopf, knopf)

    # Titanium nach Area18: gemessen, leer zurück
    await pg.click("#trpB [data-tr=route][data-i='3']")
    d = await dialog(pg)
    soll = L(["14 min (gemessen, 12 Durchgänge)", "Zurück, leer", "Gemessen: der Median deiner letzten Durchgänge", leer], ["14 min (measured, 12 runs)", "Return, empty", "Measured: the median of your latest runs", leer])
    b.pruefe(f"{n}: Fenster einer gemessenen Strecke nennt Dauer und Durchgänge", d and d["titel"] == "Titanium" and all(x in d["text"] for x in soll) and L("Rückfracht", "Return cargo") not in d["text"], d)
    if not de:
        b.pruefe(f"{n}: Fenster der gemessenen Strecke ohne deutsche Wörter", d and not DEUTSCH.search(d["text"]), d and DEUTSCH.findall(d["text"]))
    await bild(pg, ordner, f"{n}-{sprache}-route-gemessen")
    await pg.click("#hdlg [data-zu]")

    # Filterfenster: der ausgeschlossene Ort steht darin, neue Filter werden von Hand gesetzt
    await pg.click("#trpB [data-tr=filter]")
    d = await dialog(pg)
    soll = L(["Mindestreserve in aUEC (bleibt auf dem Konto)", "Minuten zum Be- und Entladen je Ladung (für kaUEC/h)", "Rundreise", "Rückfracht einrechnen: am Ziel einkaufen, am Startort verkaufen", "Gemessene Dauer meiner eigenen Routen nutzen",
               "Nur Orte mit automatischem Be- und Entladen", "Keine Orte auf Planeten und Monden", "Ort ausschließen", "Lorville (Stanton) ✕", "Preise höchstens so alt", "Nur Kisten ab"],
             ["Minimum reserve in aUEC (stays in your account)", "Minutes for loading and unloading per cargo run (for kaUEC/h)", "Round trip", "Include return cargo: buy at the destination, sell where you started", "Use the measured duration of my own routes",
              "Only places with automatic loading and unloading", "No places on planets and moons", "Exclude a place", "Lorville (Stanton) ✕", "Prices no older than", "Only containers of at least"])
    b.pruefe(f"{n}: Filterfenster zeigt die neuen Filter und den ausgeschlossenen Ort", d and all(x in d["text"] for x in soll) and d["breit"], d)
    wahl = await pg.evaluate("[...document.querySelectorAll('#hd_ohne option')].map(o => o.textContent)")
    b.pruefe(f"{n}: Auswahl nennt die übrigen Orte nach System und Name", wahl[1:] == ["Levski (Nyx)", "Area18 (Stanton)", "Everus Harbor (Stanton)", "Port Tressler (Stanton)", "Shubin Mining Facility SAL-2 (Stanton)"], wahl)
    if not de:
        rest = DEUTSCH.findall(d["text"]) if d else ["?"]
        b.pruefe(f"{n}: Filterfenster ohne deutsche Wörter", not rest, rest)
    await bild(pg, ordner, f"{n}-{sprache}-filter")
    # Lorville wieder zulassen, den Außenposten ausschließen, Reserve eintragen, Rückfracht und gemessene Dauer abwählen, Kisten ab 16 SCU
    await pg.click("#hd_ohneL [data-ow='0']")
    await pg.select_option("#hd_ohne", "Shubin Mining Facility SAL-2|Stanton")
    await pg.fill("#hd_reserve", zahl(KONTO - 250000, sprache))
    await pg.uncheck("#hdlg [name=rueck]")
    await pg.uncheck("#hdlg [name=lern]")
    await pg.check("#hdlg [name=auto]")
    await pg.select_option("#hd_kiste", "16")
    await pg.select_option("#hd_alter", "48")
    await bild(pg, ordner, f"{n}-{sprache}-filter-gesetzt")
    await pg.click("#hdlg [data-t=ok]")
    hand = [["Gold", "Lorville", 40, 33200, "kiste", None, 0, 32], ["Titanium", "Area18", 40, 24800, "kiste", None, 0, 32], ["Medical Supplies", "Levski", 40, 22400, "kiste", None, 0, 32], ["Quartz", "Levski", 40, 16000, "kiste", None, 0, 32]]
    b.pruefe(f"{n}: von Hand gesetzte Filter wirken", await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(hand, separators=(',', ':')))}"), await pg.evaluate(f"JSON.stringify([HD.f,{KURZ}])"))
    f = await pg.evaluate("HD.f")
    b.pruefe(f"{n}: Filter stehen im Profil", [f["ohne"], f["reserve"], f["rueck"], f["auto"], f["kiste"], f["alter"], f["lern"]] == [["Shubin Mining Facility SAL-2|Stanton"], KONTO - 250000, False, True, 16, 48, False], f)
    knopf = await pg.evaluate("[...document.querySelectorAll('#trpB .trb button')].map(x => x.textContent + (x.classList.contains('on') ? '*' : ''))")
    b.pruefe(f"{n}: Taste „Filter“ zählt fünf, „Rückfracht“ ist aus", L("Filter (5)*", "Filters (5)*") in knopf and L("Rückfracht", "Return cargo") in knopf, knopf)
    # Vorgaben stellt alles zurück
    await pg.click("#trpB [data-tr=filter]")
    await pg.click("#hdlg [data-t=std]")
    b.pruefe(f"{n}: „Vorgaben“ stellt alles zurück", await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(MIT, separators=(',', ':')))}") and await pg.evaluate("HD.aktiv()") == 0, await pg.evaluate(f"JSON.stringify([HD.f,{KURZ}])"))

    # Eigene Routen
    await pg.click("#trlB [data-tr=strecken]")
    d = await dialog(pg)
    zeilen = await pg.evaluate("[...document.querySelectorAll('#hdlg table tr')].map(r => [...r.children].map(c => c.innerText.replace(/\\s+/g, ' ').trim()))")
    soll = [L(["Route", "Durchgänge", "Typische Dauer", "Typischer Gewinn", "kaUEC/h"], ["Route", "Runs", "Typical time", "Typical profit", "kaUEC/h"]),
            ["Port Tressler → Area18 " + CUT, "12", "14 min", "+" + zahl(28520, sprache), "122"],
            ["Area18 → Port Tressler " + CUT, "9", "13 min", "+" + zahl(21300, sprache), "98" + L(",", ".") + "3"],
            ["Lorville → Port Tressler " + MAX, "2", "23 min", "+" + zahl(61400, sprache), "160"]]
    b.pruefe(f"{n}: Tabelle „Eigene Routen“ mit Median von Dauer und Gewinn", zeilen == soll and d["breit"], zeilen)
    # Der Prüfstand liest keine Game.log mit: Das Fenster sagt, dass so keine neuen Durchgänge dazukommen
    b.pruefe(f"{n}: Hinweis, dass die Game.log nicht mitgelesen wird", L("„Game.log des Spiels auswerten“ ist ausgeschaltet (Optionen).", "“Evaluate the game's Game.log” is switched off (Options).") in d["text"], d["text"][-400:])
    if not de:
        rest = DEUTSCH.findall(d["text"]) if d else ["?"]
        b.pruefe(f"{n}: „Eigene Routen“ ohne deutsche Wörter", not rest, rest)
    await bild(pg, ordner, f"{n}-{sprache}-eigene-routen")
    await pg.click("#hdlg [data-zu]")
    if not de:
        t = await pg.evaluate("['trpB','trlB'].map(i => document.getElementById(i).innerText).join(' ')")
        b.pruefe(f"{n}: Fenster des Reiters ohne deutsche Wörter", not DEUTSCH.search(t), DEUTSCH.findall(t))


async def filter_einzeln(pg, b, stand):
    """Jeder Filter für sich, über die Seite gesetzt: So ist auch geprüft, dass Seite und Programm dieselben Namen benutzen."""
    for name, was, soll in FILTER:
        await stelle(pg, b, "Filter: " + name, was, soll)
    await pg.evaluate("o => HD.setze(o)", dict(VORGABE, sort="stunde"))
    da = await warte(pg, "HD.r&&HD.r.routen.map(r=>r.ware).join()==='Gold,Quartz,Titanium,Medical Supplies'&&HD.r.routen[2].hinN===12", 8)
    r = await pg.evaluate("HD.r.routen.map(r=>[r.ware,r.stunde,r.summe,r.minuten,r.hin,r.zurueck])")
    b.pruefe("Sortiert nach kaUEC/h: Verdienst der Rundreise je Stunde, absteigend", da and all(abs(x[1] / (x[2] / x[3] * 60) - 1) < 0.01 and abs(x[3] - x[4] - x[5]) < 0.11 for x in r) and [x[1] for x in r] == sorted((x[1] for x in r), reverse=True), r)
    # Reserve über dem Kontostand: Die Seite sagt, woran es liegt
    await pg.evaluate("o => HD.setze(o)", dict(VORGABE, reserve=KONTO + 1))
    await warte(pg, "HD.r&&HD.r.routen.length===0&&HD.r.reserve>0", 8)
    b.pruefe("Reserve über dem Kontostand: Hinweis statt leerer Liste", "Mindestreserve" in await pg.evaluate("document.getElementById('trpB').innerText"), await pg.evaluate("document.getElementById('trpB').innerText"))
    # Mehr als hundert ausgeschlossene Orte passen in die Anfrage
    await pg.evaluate("o => HD.setze(o)", dict(VORGABE, ohne=[f"Ein recht langer erfundener Ortsname Nummer {i}|Stanton" for i in range(99)] + ["Lorville|Stanton"]))
    b.pruefe("Hundert ausgeschlossene Orte: Die Anfrage geht durch", await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(FILTER[3][2], separators=(',', ':')))}", 8), await pg.evaluate(f"JSON.stringify([HD.fehler,{KURZ}])"))
    await pg.evaluate("o => HD.setze(o)", VORGABE)
    await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(MIT, separators=(',', ':')))}", 8)


async def plan(pg, b, stand):
    """„Als Plan übernehmen“ legt mit Rückfracht zwei Pläne an."""
    await pg.click("#trpB [data-tr=route][data-i='0']")
    await pg.click("#hdlg [data-t=ok]")
    ok = await warte(pg, "!document.getElementById('hdlg').open && HD.z.vorgaenge.filter(v => v.status === 'geplant').length === 2", 8)
    p = sorted(([v["ware"], v["plan"]["von"], v["plan"]["nach"], v["plan"]["scu"], v["plan"]["kauf"], v["plan"]["erloes"], v.get("schiff")] for v in stand.get("/api/handel")["vorgaenge"] if v["status"] == "geplant"), key=str)
    b.pruefe("Plan für Hinfracht und Rückfracht gespeichert", ok and p == [["Gold", "Port Tressler", "Lorville", 46, 266800, 304980, CUT], ["Processed Food", "Lorville", "Port Tressler", 46, 55200, 82800, CUT]], p)
    # Ohne den Haken entsteht nur der Plan für die Hinfracht
    await pg.click("#trpB [data-tr=route][data-i='2']")
    await pg.uncheck("#hdlg [name=rueckPlan]")
    await pg.click("#hdlg [data-t=ok]")
    ok = await warte(pg, "!document.getElementById('hdlg').open && HD.z.vorgaenge.filter(v => v.status === 'geplant').length === 3", 8)
    w = sorted(v["ware"] for v in stand.get("/api/handel")["vorgaenge"] if v["status"] == "geplant")
    b.pruefe("Ohne den Haken nur der Plan für die Hinfracht", ok and w == ["Gold", "Medical Supplies", "Processed Food"], w)


MASS = """() => { const d = document.getElementById('hdlg'), b = d.querySelector('.hb'), r = d.getBoundingClientRect(), rb = b.getBoundingClientRect();
    return {fenster: [Math.round(r.left), Math.round(r.right), innerWidth], inhalt: [b.scrollWidth, b.clientWidth],
        ragt: [...d.querySelectorAll('.hb *, .hf *')].filter(e => e.getBoundingClientRect().right > rb.right + 1).map(e => e.tagName + ' ' + (e.textContent || '').slice(0, 30)).slice(0, 5)}; }"""


async def schmal(browser, b, stand, sprache, ordner):
    """Die drei Fenster auf einem Handy (390 und 320 Punkte breit): Nichts darf seitlich hinausragen."""
    for breit, hoch in ((390, 844), (320, 640)):
        ctx = await browser.new_context(viewport={"width": breit, "height": hoch}, locale="de-DE" if sprache == "de" else "en-GB", device_scale_factor=2 if ordner else 1)
        pg = await ctx.new_page()
        await pg.goto(stand.adresse + "/klassik")
        await pg.wait_for_timeout(1200)
        await pg.evaluate("o => { HD.setze(o); HD.zeigen(); }", dict(VORGABE, ohne=["Shubin Mining Facility SAL-2|Stanton"]))
        if not b.pruefe(f"{breit} Punkte breit: Routen kommen an", await warte(pg, "!!(HD.r && HD.z && HD.r.routen && HD.r.routen.length === 4)", 15)):
            await ctx.close()
            continue
        for name, js in (("Route", "HD.route(HD.r.routen[1])"), ("Filter", "HD.filter()"), ("Eigene Routen", "HD.strecken()")):
            await pg.evaluate(js)
            await pg.wait_for_timeout(300)
            m = await pg.evaluate(MASS)
            b.pruefe(f"{breit} Punkte breit: Fenster „{name}“ passt", m["inhalt"][0] <= m["inhalt"][1] + 1 and not m["ragt"] and m["fenster"][0] >= 0 and m["fenster"][1] <= m["fenster"][2], m)
            if name == "Eigene Routen":
                t = await pg.evaluate("getComputedStyle(document.querySelector('#hdlg .hs tr:nth-child(2)')).display + ' ' + getComputedStyle(document.querySelector('#hdlg .hs td[data-l]'), '::before').content")
                b.pruefe(f"{breit} Punkte breit: Werte stehen unter der Route, jeder mit seinem Namen", t == 'block "' + ("Durchgänge" if sprache == "de" else "Runs") + ' "', t)
                if breit == 390:
                    await bild(pg, ordner, f"handy-{sprache}-eigene-routen")
            await pg.evaluate("document.getElementById('hdlg').close()")
        await pg.evaluate("o => HD.setze(o)", VORGABE)
        await ctx.close()


LAGE79 = """() => { const r = TYP79.regie; r.stand(); const V = r.V, L = V.L || {}, name = k => typeof k.n === 'function' ? k.n() : k.n;
    return {blatt: V.def && V.def.id, zeilen: (L.zeilen || []).map(z => [z.z[0], z.z[1], z.u, z.ur]), rand: [L.kopf, L.neben, L.fuss, V.kopf, V.name].concat(V.blaetter).join(' | '),
        tasten: V.tasten.map((t, i) => t ? [name(V.def.tasten[i]), t.n, t.z, t.an] : null)}; }"""
LANG79 = 40  # Sekunden: Ohne Grafikkarte rechnet der Test-Browser das 3D-Bild selbst, bei doppelter Pixeldichte braucht die Seite über zehn Sekunden bis zur ersten Liste
DRUCK79 = "n => { const r = TYP79.regie; r.taste(r.V.def.tasten.findIndex(t => t && t.n === n)); }"


async def typ79(pg, b, sprache, ordner):
    """Typ-79-C malt seine Listen selbst. Geprüft wird, was die Ansicht in die Liste und auf die Tasten schreibt, und was ein
    Druck auf die Taste bewirkt (über dieselbe Funktion wie ein Tipp auf die Taste)."""
    de = sprache == "de"
    L = lambda d, e: d if de else e
    if not b.pruefe("typ79c: Ansicht ist bereit", await warte(pg, "!!(window.TYP79 && window.TYP79.bereit === true)", 60)):
        return
    lage = lambda: pg.evaluate(LAGE79)
    tasten = lambda v: {x[0]: x[1:] for x in v["tasten"] if x}
    await pg.evaluate("o => HD.setze(o)", VORGABE)
    await pg.evaluate("() => { const r = TYP79.regie; r.reiter('trading'); r.blattWahl[r.V.seite] = 'routen'; r.stand(); }")
    da = await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(MIT, separators=(',', ':')))}", LANG79)
    v = await lage()
    z = v["zeilen"]
    b.pruefe("typ79c: Blatt Routen nennt Gewinn der Rundreise und die Rückfracht", da and v["blatt"] == "routen" and len(z) == 4 and z[0][0] == "Gold 46 SCU" and z[0][1] == "+" + zahl(65780, sprache)
             and z[0][2] == "Port Tressler > Lorville (Stanton) · " + L("zurück mit", "back with") + " Processed Food", v)
    b.pruefe("typ79c: gemessene Strecke trägt die Zahl der Durchgänge, ohne Rückfracht stehen die Preise da", len(z) == 4 and "kaUEC/h (12×) · " in z[3][3] and L("EK ", "Buy ") in z[3][2] and "×" not in z[0][3], z)
    t = tasten(v)
    b.pruefe("typ79c: Tasten „Filter“ und „Rückfracht“", t.get("Filter") == [L("FILTER", "FILTERS"), L("ÖFFNEN", "OPEN"), 0] and t.get("Rückfracht") == [L("RÜCKFRACHT", "RETURN CARGO"), L("JA", "YES"), 1], v["tasten"])
    await pg.wait_for_timeout(1500)
    await bild(pg, ordner, f"typ79c-{sprache}-routen")
    # Taste „Rückfracht“ schaltet um, die Taste „Filter“ zählt
    await pg.evaluate(DRUCK79, "Rückfracht")
    da = await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(OHNE, separators=(',', ':')))}", LANG79)
    v = await lage()
    b.pruefe("typ79c: Taste „Rückfracht“ schaltet ab", da and tasten(v).get("Rückfracht", [0])[1:] == [L("NEIN", "NO"), 0] and v["zeilen"][0][1] == "+" + zahl(38180, sprache) and L("zurück mit", "back with") not in v["zeilen"][0][2], v)
    await pg.evaluate("o => HD.setze(o)", dict(VORGABE, auto=True, kiste=16))
    da = await warte(pg, "HD.f.kiste===16&&!!HD.r&&HD.r.routen.length===4&&HD.r.routen[0].grenze==='kiste'", LANG79)
    v = await lage()
    b.pruefe("typ79c: Taste „Filter“ zählt die aktiven Filter", da and tasten(v).get("Filter", [0])[1:] == [L("AKTIV: 2", "ACTIVE: 2"), 1], v["tasten"])
    await pg.evaluate("o => HD.setze(o)", VORGABE)
    await warte(pg, f"JSON.stringify({KURZ})==={json.dumps(json.dumps(MIT, separators=(',', ':')))}", LANG79)
    v = await lage()
    if not de:
        rest = [x for x in [v["rand"]] + [y for z in v["zeilen"] for y in z] + [y for x in v["tasten"] if x for y in x[1:3]] if DEUTSCH_GROSS.search(str(x))]
        b.pruefe("typ79c: Blatt Routen ohne deutsche Wörter", not rest, rest)
    # Ein Tipp auf die Zeile öffnet das Fenster der Route, die Taste im Logbuch die eigenen Routen
    await pg.evaluate("() => TYP79.regie.V.L.zeilen[0].klick()")
    d = await dialog(pg)
    b.pruefe("typ79c: Fenster der Route öffnet sich mit Rückfracht", d and L("Rückfracht: Processed Food", "Return cargo: Processed Food") in d["text"] and d["breit"], d)
    await pg.wait_for_timeout(300)
    await bild(pg, ordner, f"typ79c-{sprache}-route")
    await pg.click("#hdlg [data-zu]")
    await pg.evaluate("() => { const r = TYP79.regie; r.blattWahl[r.V.seite] = 'log'; r.stand(); }")
    v = await lage()
    b.pruefe("typ79c: Logbuch hat die Taste „Eigene Routen“ mit der Zahl der Routen", v["blatt"] == "log" and tasten(v).get("Eigene Routen") == [L("EIGENE ROUTEN", "MY ROUTES"), "3", 0], v["tasten"])
    await pg.evaluate(DRUCK79, "Eigene Routen")
    d = await dialog(pg)
    b.pruefe("typ79c: Fenster „Eigene Routen“ öffnet sich", d and "Port Tressler → Area18" in d["text"] and L("Typische Dauer", "Typical time") in d["text"] and d["breit"], d)
    if not de:
        b.pruefe("typ79c: „Eigene Routen“ ohne deutsche Wörter", d and not DEUTSCH.search(d["text"]), d and DEUTSCH.findall(d["text"]))
    await pg.wait_for_timeout(300)
    await bild(pg, ordner, f"typ79c-{sprache}-eigene-routen")
    await pg.click("#hdlg [data-zu]")


async def lauf(p, programm, sprache, b, ordner, teile):
    jetzt = time.time()
    with Stand(programm, sprache) as stand:
        conf = stand.app / "sc-cockpit.json"
        conf.write_text(json.dumps(dict(json.loads(conf.read_text(encoding="utf-8")), gamelog=False)), encoding="utf-8")  # nichts aus einer Game.log dazulesen
        (stand.app / "uex-cache.json").write_text(json.dumps(preise(jetzt)), encoding="utf-8")
        (stand.app / "handel.json").write_text(json.dumps(kassenbuch(jetzt)), encoding="utf-8")
        stand.programm_start()
        browser = await p.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])
        try:
            for name in [x for x in ("klassik", "leitstand", "typ79c") if x in teile]:
                print(f"\n{name}, {'Deutsch' if sprache == 'de' else 'Englisch'}", flush=True)
                ctx = await browser.new_context(viewport={"width": 1600, "height": 900}, locale="de-DE" if sprache == "de" else "en-GB", device_scale_factor=2 if ordner else 1)
                pg = await ctx.new_page()
                fehler = []
                pg.on("pageerror", lambda e, f=fehler: f.append(str(e)[:300]))
                pg.on("console", lambda m, f=fehler: f.append(m.text[:300]) if m.type == "error" and "Failed to load resource" not in m.text and "net::ERR" not in m.text and "GPU stall" not in m.text else None)
                try:
                    await pg.goto(stand.adresse + "/" + name)
                    if name == "typ79c":
                        await typ79(pg, b, sprache, ordner)
                    else:
                        await pg.wait_for_timeout(1200)
                        await pg.locator(".lt[data-v=trade]:visible, .mt[data-v=trade]:visible").first.click()
                        await warte(pg, "HD.r && HD.z", 15)
                        await fenster(pg, b, name, sprache, ordner)
                        if name == "klassik" and sprache == "de":
                            print("\nFilter einzeln (über die Seite der klassischen Ansicht)", flush=True)
                            await filter_einzeln(pg, b, stand)
                            await plan(pg, b, stand)
                except Exception as e:  # ein Schritt ging nicht (etwa ein Knopf, den es nicht gibt): melden, die übrigen Ansichten laufen weiter
                    b.pruefe(f"{name}: Ablauf ohne Abbruch", False, f"{type(e).__name__}: {e}")
                b.pruefe(f"{name}: keine Skriptfehler", not fehler, fehler)
                await ctx.close()
            if "handy" in teile:
                print(f"\nHandy, {'Deutsch' if sprache == 'de' else 'Englisch'}", flush=True)
                try:
                    await schmal(browser, b, stand, sprache, ordner)
                except Exception as e:
                    b.pruefe("Handy: Ablauf ohne Abbruch", False, f"{type(e).__name__}: {e}")
            c = json.loads((stand.app / "uex-cache.json").read_text(encoding="utf-8"))
            b.pruefe(f"Preise kamen aus dem Zwischenspeicher, nichts wurde nachgeladen ({sprache})", [c.get("V"), c.get("PreiseT"), len(c.get("Terminals", [])), len(c.get("Preise", []))] == [2, int(jetzt * 1000), 6, 20], [c.get("V"), c.get("PreiseT"), len(c.get("Terminals", [])), len(c.get("Preise", []))])
        finally:
            await browser.close()


async def main():
    ap = argparse.ArgumentParser(description="Trading: Filter, Rückfracht, eigene Routen", epilog="Beschreibung: pruefwerkzeug/LIESMICH.md")
    ap.add_argument("--programm", help="fertiges Programm statt Bau aus quelltext/bridge")
    ap.add_argument("--bilder", help="Ordner für Bildschirmfotos")
    ap.add_argument("--teil", default=",".join(TEILE), help="klassik, leitstand, typ79c, handy (mit Komma getrennt)")
    a = ap.parse_args()
    teile = [x.strip() for x in a.teil.split(",") if x.strip()]
    if not teile or any(x not in TEILE for x in teile):
        ap.error("--teil kennt nur: " + ", ".join(TEILE))
    if a.bilder:
        Path(a.bilder).mkdir(parents=True, exist_ok=True)
    programm = a.programm
    with tempfile.TemporaryDirectory(prefix="scc-rundreise-") as bau:
        if not programm:
            programm = str(Path(bau) / "sc-cockpit")
            subprocess.run(["go", "build", "-o", programm, "."], cwd=WURZEL / "quelltext" / "bridge", check=True)
        b = Bericht()
        async with async_playwright() as p:
            for sprache in ("de", "en"):
                await lauf(p, programm, sprache, b, a.bilder, teile)
    print(f"\n{b.gut} bestanden, {b.schlecht} fehlgeschlagen")
    return 1 if b.schlecht else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
