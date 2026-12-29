"""Inventar 5.5.1 gegen das Test-Spiel: „An Bord“ und „Du bist hier“ zu Fuß, bei stummem Spiel und nach dem Ende des Spiels.
Aufruf: inventar551.py   (vorher FRISCH=1 MOCK=1 up52.sh; läuft in der klassischen Ansicht, dauert rund anderthalb Minuten, beendet am Ende das Test-Spiel)
Am veröffentlichten 5.5.0 schlägt die Prüfung an: Dort galt das Spiel nach 30 s Stille als weg, nach seinem Ende blieb „An Bord“ bis zu
30 s stehen, und einen neuen Standort erfuhr die Seite zu Fuß erst beim nächsten Nachladen."""
import asyncio, json, os, signal, sys, time, urllib.request
from playwright.async_api import async_playwright
U = "http://127.0.0.1:8942"
FUSS = {"foot": True, "landed": True, "gear": True, "cls": "", "name": "", "role": "", "mode": "SC_Default", "op": "FLIGHT", "loc": ["Stanton", "ArcCorp", "Area18"]}
FLUG = {"foot": False, "space": True, "landed": False, "gear": False, "cls": "DRAK_Cutlass_Black", "name": "Drake Cutlass Black", "role": "PILOT", "mode": "SC_Default", "op": "FLIGHT",
        "mm": "SCM", "qt": "IDLE", "pwr": True, "pwr_wpn": True, "pwr_shd": True, "pwr_eng": True, "loc": ["Stanton", "Crusader"]}
def ctl(d):  # erst fertig schreiben, dann tauschen: das Test-Spiel liest die Datei laufend
    json.dump(d, open("/tmp/mock_ctl.json.tmp", "w")); os.replace("/tmp/mock_ctl.json.tmp", "/tmp/mock_ctl.json"); time.sleep(.9)
def lage():  # was das Programm selbst sagt
    d = json.load(urllib.request.urlopen(U + "/api/inventar"))
    return {"anBord": [s["name"] for s in d.get("schiffe", []) if s.get("anBord")], "hier": " › ".join(d.get("hier") or []), "rev": d.get("rev")}
ok = bad = 0
def check(n, c, i=""):
    global ok, bad
    if c: ok += 1
    else: bad += 1
    print(("  ok     " if c else "  FEHLER ") + n + ("" if c else "  " + str(i)[:400]), flush=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"]); errs = []
        g = await b.new_page(viewport={"width": 1920, "height": 1080}); g.set_default_timeout(6000); g.on("pageerror", lambda e: errs.append(str(e)[:300]))
        seite = lambda: g.evaluate("document.getElementById('flt').innerText")  # das Fenster „Schiffe“, wie es dasteht
        async def bis(f, t):  # wartet höchstens t Sekunden, bis Programm und Seite passen; gibt den letzten Stand zurück
            e = time.time() + t
            while True:
                l, s = lage(), await seite()
                if f(l, s) or time.time() > e: return l, s
                await g.wait_for_timeout(300)
        ctl(FUSS); await g.goto(U + "/klassik"); await g.wait_for_timeout(2500)
        await g.locator(".mt[data-v=inv]:visible").first.click()
        await g.wait_for_timeout(24000)  # die ersten 20 s einer Sitzung zählen noch nicht, danach übernimmt das Programm einmalig Schiffe aus dem Kassenbuch

        # ---- zu Fuß: der Standort wandert mit, ohne dass jemand die Seite anfasst
        l, s = lage(), await seite(); r0 = l["rev"]
        check("zu Fuß in Area18: Standort bekannt, niemand an Bord", l["anBord"] == [] and l["hier"] == "Stanton › ArcCorp › Area18" and "Du bist hier: Stanton › ArcCorp › Area18" in s, (l, s[:300]))
        ctl(dict(FUSS, loc=["Stanton", "Crusader", "Orison"]))
        l, s = await bis(lambda l, s: "Du bist hier: Stanton › Crusader › Orison" in s, 4)
        check("neuer Standort zu Fuß steht von selbst auf der Seite", l["hier"] == "Stanton › Crusader › Orison" and "Du bist hier: Stanton › Crusader › Orison" in s, (l, s[:300]))
        check("dafür genau eine Meldung an die Anzeigen", l["rev"] == r0 + 1, (r0, l["rev"]))
        await g.wait_for_timeout(6000); l2 = lage()
        check("ohne Änderung keine weitere Meldung", l2["rev"] == l["rev"], (l["rev"], l2["rev"]))

        # ---- im Schiff: das Spiel schweigt länger als die früheren 30 s
        ctl(FLUG)
        l, s = await bis(lambda l, s: l["anBord"] == ["Drake Cutlass Black"] and "An Bord" in s, 15)
        check("im Flug: an Bord, Standort bekannt", l["anBord"] == ["Drake Cutlass Black"] and l["hier"] == "Stanton › Crusader" and "An Bord" in s and "Du bist hier: Stanton › Crusader" in s, (l, s[:300]))
        ctl(dict(FLUG, stall=50, ganz=True, qt="TRAVELING")); t0 = time.time()
        await g.wait_for_timeout(36000)
        l = lage()
        check("36 s Stille: laut Programm weiter an Bord, Standort bleibt", l["anBord"] == ["Drake Cutlass Black"] and l["hier"] == "Stanton › Crusader", l)
        await g.locator(".mt[data-v=trade]:visible").first.click(); await g.wait_for_timeout(700)
        await g.locator(".mt[data-v=inv]:visible").first.click(); await g.wait_for_timeout(1800)
        s = await seite()
        check("Reiter neu geöffnet: weiter „An Bord“ und „Du bist hier“", "An Bord" in s and "Du bist hier: Stanton › Crusader" in s, s[:300])
        await g.wait_for_timeout(max(0, int((t0 + 53 - time.time()) * 1000)))  # die Stille ist vorbei
        ctl(dict(FLUG, loc=["Stanton", "Hurston"]))
        l, s = await bis(lambda l, s: "Du bist hier: Stanton › Hurston" in s, 10)
        check("nach der Stille: neuer Standort steht von selbst auf der Seite, weiter an Bord", l["anBord"] == ["Drake Cutlass Black"] and "Du bist hier: Stanton › Hurston" in s and "An Bord" in s, (l, s[:300]))

        # ---- das Spiel wird beendet: der Datenstrom endet wirklich
        os.kill(int(open("/tmp/mock3.pid").read().strip()), signal.SIGTERM)
        l, s = await bis(lambda l, s: l["anBord"] == [] and "An Bord" not in s, 8)
        check("Spiel beendet: gleich nicht mehr an Bord, kein Standort, die Seite zieht von selbst nach", l["anBord"] == [] and l["hier"] == "" and "An Bord" not in s and "Du bist hier" not in s, (l, s[:300]))
        check("keine Skriptfehler", not errs, errs); await b.close()
    print(f"{ok} ok, {bad} Fehler")
asyncio.run(main())
sys.exit(1 if bad else 0)
