"""Prüft in allen drei Ansichten den Knopf „Update 5.x.y“ und den Knopf „Messprotokoll speichern“ (seit 5.21.3).

    python3 pruefwerkzeug/stabil/update.py [--bilder ORDNER] [--sprache de,en]

Baut das Programm mit einem nachgebauten GitHub als Bezugsquelle. Es fragt also nie das echte. Geprüft wird je Sprache:
- Solange GitHub keine neuere Version nennt, ist in keiner Ansicht ein Knopf zu sehen.
- Nennt es eine, steht der Knopf mit ihrer Nummer oben rechts, liegt ganz im Fenster, deckt nichts Bedienbares zu und bleibt
  stehen. Ein Klick öffnet die Optionen bei „Updates“, eingebaut wird dabei nichts.
- Kommt danach eine noch neuere heraus, zeigt der Knopf nach der nächsten Suche deren Nummer.
- „Messprotokoll speichern“ ist ohne Aufzeichnung gesperrt, während der Aufzeichnung und danach nutzbar, und der Satz darunter
  sagt, was gerade gilt.
- In kleinen und großen Fenstern, quer und hochkant, bleibt es bei einem Knopf, der ganz im Fenster liegt.
"""
import argparse, http.server, json, os, re, subprocess, sys, tempfile, threading, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from aufbau import WURZEL, Stand, warte  # noqa: E402
from warnung import CHROME, Bericht  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402

KNOEPFE = {"klassik": "#updBtn", "leitstand": "#lsUpd", "typ79c": "#updk"}
GROESSEN = [(1280, 720), (1600, 900), (1920, 1080), (2560, 1440), (3840, 2160), (1080, 1920), (1024, 768), (800, 1280)]
TEXT = {"de": {"keine": "Es gibt noch keine Aufzeichnung.", "laeuft": "Die Aufzeichnung läuft.", "aus": r"Ausgeschaltet\. Letzte Aufzeichnung: \d\d\.\d\d\.\d{4}, \d\d:\d\d\."},
        "en": {"keine": "There is no recording yet.", "laeuft": "Recording is running.", "aus": r"Switched off\. Last recording: \d\d/\d\d/\d{4}, \d\d:\d\d\."}}
# Sichtbar, ganz im Fenster, und unter seiner Mitte liegt der Knopf selbst. frei: Er überdeckt keinen anderen Knopf.
LAGE = """s => { const k = document.querySelector(s), r = k.getBoundingClientRect(), o = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  const andere = [...document.querySelectorAll('button')].filter(b => b !== k && b.offsetParent && !b.closest('#opt')).map(b => b.getBoundingClientRect());
  return {da: r.width > 0 && getComputedStyle(k).visibility === 'visible', text: k.textContent, oben: o === k, drin: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    rechts: r.x + r.width / 2 > innerWidth / 2, hoehe: Math.round(r.height), frei: !andere.some(a => a.width && a.x < r.right - 1 && a.right > r.x + 1 && a.y < r.bottom - 1 && a.bottom > r.y + 1), ueber: k.scrollWidth <= k.clientWidth + 1}; }"""
MESS = """() => { const b = [...document.querySelectorAll('#optBody .btn')].find(x => /Messprotokoll speichern|Save measurement log/.test(x.textContent)), t = document.querySelector('#optMess');
  return {art: b ? b.tagName : '', aus: !!b && !!b.disabled, ziel: b && b.getAttribute('href'), text: t ? t.textContent : ''}; }"""


class GitHub(http.server.BaseHTTPRequestHandler):
    neu = "0.0.1"

    def do_GET(self):
        v = GitHub.neu
        b = json.dumps({"tag_name": "v" + v, "html_url": f"https://github.com/a/b/releases/tag/v{v}", "assets": [
            {"name": f"SC-Cockpit-{v}-Linux.tar.gz", "browser_download_url": "http://127.0.0.1:9/", "size": 10, "digest": "sha256:" + "0" * 64}]}).encode()
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b)

    def log_message(self, *_):
        pass


def lauf(pw, programm, sprache, B, bilder):
    X = TEXT[sprache]
    GitHub.neu = "0.0.1"
    with Stand(programm=programm, sprache=sprache) as st:
        cfg = st.app / "sc-cockpit.json"
        cfg.write_text(json.dumps(json.loads(cfg.read_text(encoding="utf-8")) | {"update_suche": True}), encoding="utf-8")
        st.spiel_start()
        st.programm_start()
        warte(lambda: st.get("/api/info")["update"].get("geprueft"), 25, "Die erste Suche nach Updates kommt nicht")
        browser = pw.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])
        seiten = {}
        for i, name in enumerate(KNOEPFE):
            k = browser.new_context(viewport={"width": 1600, "height": 900}, locale="de-DE" if sprache == "de" else "en-GB")
            k.add_cookies([{"name": "scp", "value": str(i + 1), "url": st.adresse}])  # je Ansicht ein eigenes Profil
            pg = k.new_page()
            pg.fehler = []
            pg.on("pageerror", lambda e, pg=pg: pg.fehler.append(str(e)[:300]))
            pg.goto(st.adresse + "/" + name)
            seiten[name] = pg
        seiten["typ79c"].wait_for_function("() => window.TYP79 && TYP79.bereit === true", timeout=60000)
        time.sleep(1)
        for name, pg in seiten.items():
            B.pruefe(f"{sprache} {name}: ohne neue Version kein Knopf", not pg.evaluate(LAGE, KNOEPFE[name])["da"])
        # Aufzeichnung: keine, laufend, vorbei
        def mess(pg):
            pg.evaluate("() => OPT.auf('programm')")
            pg.wait_for_function("() => document.querySelector('#optMess')", timeout=20000)
            pg.wait_for_timeout(700)
            m = pg.evaluate(MESS)
            pg.evaluate("() => OPT.zu()")
            return m
        for name, pg in seiten.items():
            m = mess(pg)
            B.pruefe(f"{sprache} {name}: „Messprotokoll speichern“ ohne Aufzeichnung gesperrt", m["art"] == "BUTTON" and m["aus"] and m["text"] == X["keine"], m)
        st.post("/api/einstellungen", {"messen": True})
        for name, pg in seiten.items():
            m = mess(pg)
            B.pruefe(f"{sprache} {name}: während der Aufzeichnung nutzbar", m["ziel"] == "/api/messung" and m["text"] == X["laeuft"], m)
        st.post("/api/einstellungen", {"messen": False})
        for name, pg in seiten.items():
            m = mess(pg)
            B.pruefe(f"{sprache} {name}: nach dem Ausschalten nutzbar, mit Zeitpunkt", m["ziel"] == "/api/messung" and bool(re.fullmatch(X["aus"], m["text"])), m)
        # Neue Version, danach eine noch neuere. Das Prüfprogramm sucht alle vier Sekunden.
        for v in ("9.8.7", "9.8.8"):
            GitHub.neu = v
            warte(lambda: st.get("/api/info")["update"].get("neu") == v, 15, "Die nächste Suche kommt nicht")
            for name, pg in seiten.items():
                pg.wait_for_function("([s, v]) => document.querySelector(s).textContent === 'Update ' + v", arg=[KNOEPFE[name], v], timeout=30000)
                l = pg.evaluate(LAGE, KNOEPFE[name])
                B.pruefe(f"{sprache} {name}: Knopf „Update {v}“ oben rechts, frei und anklickbar", all(l[k] for k in ("da", "oben", "drin", "rechts", "frei", "ueber")), l)
        time.sleep(6)  # die kurze Meldung ist weg, der Knopf bleibt
        for name, pg in seiten.items():
            B.pruefe(f"{sprache} {name}: der Knopf bleibt stehen", pg.evaluate(LAGE, KNOEPFE[name])["da"])
            if bilder:
                pg.screenshot(path=str(bilder / f"{name}-{sprache}.png"))
            pg.click(KNOEPFE[name], timeout=30000)
            pg.wait_for_function("() => OPT.offen && document.querySelector('#optBody section[data-s=updates] #optUpd')", timeout=20000)
            pg.wait_for_timeout(900)
            o = pg.evaluate("() => { const r = document.querySelector('#optUpd').getBoundingClientRect(); return r.y >= 0 && r.bottom <= innerHeight; }")
            u = st.get("/api/info")["update"]
            B.pruefe(f"{sprache} {name}: Klick zeigt „Updates“, eingebaut wird nichts", o and not u.get("phase") and not u.get("fehler"), u)
            if bilder:
                pg.screenshot(path=str(bilder / f"{name}-{sprache}-optionen.png"))
            pg.evaluate("() => OPT.zu()")
        for name, pg in seiten.items():
            for b, h in GROESSEN:
                pg.set_viewport_size({"width": b, "height": h})
                for _ in range(20):  # das Blatt des Leitstands richtet sich erst nach einem Augenblick neu aus
                    pg.wait_for_timeout(250)
                    alle = [pg.evaluate(LAGE, s) for s in KNOEPFE.values() if pg.query_selector(s)]
                    da = [l for l in alle if l["da"]]
                    gut = len(da) == 1 and all(da[0][k] for k in ("oben", "drin", "frei", "ueber"))
                    if gut:
                        break
                B.pruefe(f"{sprache} {name}: {b} × {h}, genau ein Knopf, im Fenster und frei", gut, da)
                if bilder:
                    pg.screenshot(path=str(bilder / f"{name}-{sprache}-{b}x{h}.png"))
        for name, pg in seiten.items():
            B.pruefe(f"{sprache} {name}: kein Fehler in der Seite", not pg.fehler, pg.fehler)
        browser.close()


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument("--bilder", type=Path)
    a.add_argument("--sprache", default="de,en")
    w = a.parse_args()
    if w.bilder:
        w.bilder.mkdir(parents=True, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), GitHub)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    os.environ["NO_PROXY"] = os.environ["no_proxy"] = "127.0.0.1"
    B = Bericht()
    with tempfile.TemporaryDirectory(prefix="scc-update-") as d, sync_playwright() as pw:
        programm = Path(d) / "sc-cockpit"
        subprocess.run(["go", "build", "-ldflags", f"-X main.updateAPI=http://127.0.0.1:{srv.server_port} -X main.updateRepo=a/b -X main.updateTaktText=4s", "-o", str(programm), "."],
                       cwd=WURZEL / "quelltext" / "bridge", check=True)
        for sprache in w.sprache.split(","):
            lauf(pw, programm, sprache, B, w.bilder)
    srv.shutdown()
    print(f"{B.gut} bestanden, {B.schlecht} fehlgeschlagen")
    sys.exit(1 if B.schlecht else 0)


if __name__ == "__main__":
    main()
