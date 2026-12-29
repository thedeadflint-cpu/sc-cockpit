"""Prüft, was seit 5.15.2 für Raketenwarnung, Waffensumme und alte Daten gilt, mit dem nachgebauten Spiel.

    python3 pruefwerkzeug/stabil/warnung.py [--programm PFAD] [--bilder ORDNER] [--sprache de,en]

Je Sprache ein eigener Stand (Spiel und SC Cockpit, freie Ports). Geprüft wird:
- Klassik: Die Summe im Fenster „Waffen“ zählt alle Waffen der Gruppe (zwölf gemeldet, sieben Zeilen und „… und 5 weitere“),
  und neben dem Namen der Gruppe steht „x / y bereit“.
- Der Rat zur Abwehr: bei bloßer Aufschaltung „bereithalten“, erst im Anflug „auswerfen“ (Klassik, Leitstand, Typ-79-C).
- Schweigt das Spiel mitten in einer Warnung: Der Warnton endet nach drei Sekunden, Banner und roter Schein nach zehn, der
  Hinweis nennt das Alter der letzten Daten. Meldet sich das Spiel wieder, beginnt die Warnung von vorn.
- Typ-79-C (seit 5.17.0): Solange das Spiel schweigt, sagt der Raketenwarner „Keine Daten“. „Keine Bedrohung“ steht erst
  wieder da, wenn das Spiel keine Rakete mehr meldet.
"""
import argparse, re, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from aufbau import GEWOHNT, Stand  # noqa: E402
from playwright.sync_api import sync_playwright  # noqa: E402
import os  # noqa: E402

CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
WAFFEN4 = ["KLWE_LaserRepeater_S3_834300373229", "KLWE_LaserRepeater_S3_834300373230", "BEHR_LaserCannon_S4_834300373301", "BEHR_LaserCannon_S4_834300373302"]
WAFFEN12 = [n[:-3] + f"{i:03d}" for i in range(3) for n in WAFFEN4]
STUMM_S = 22  # so lange schweigt das Spiel
TEXT = {
    "de": {"bereit": "bereit", "weitere": "… und 5 weitere", "halten": "Noch keine Rakete im Anflug: Täuschkörper bereithalten.", "werfen": "Decoys in kurzen Stößen auswerfen.",
           "alter": r"Letzte Daten vom Spiel vor (\d+) s\.", "keine": "Keine Daten", "anflug": "Rakete im Anflug", "warner": "RAKETENWARNER", "ruhe": "KEINE BEDROHUNG"},
    "en": {"bereit": "ready", "weitere": "… and 5 more", "halten": "No missile inbound yet: keep countermeasures ready.", "werfen": "Drop Decoys in short bursts.",
           "alter": r"Last data from the game (\d+) s ago\.", "keine": "No data", "anflug": "Missile inbound", "warner": "MISSILE WARNING SYSTEM", "ruhe": "NO THREAT"},
}


class Bericht:
    def __init__(self):
        self.gut = self.schlecht = 0

    def pruefe(self, was, ok, mehr=""):
        if ok:
            self.gut += 1
        else:
            self.schlecht += 1
        print(("  ok      " if ok else "  FEHLER  ") + was + (f"  ({mehr})" if mehr else ""), flush=True)


def zahl(text):
    return int(re.sub(r"[^\d]", "", text) or 0)


# Typ-79-C zeichnet auf eine Fläche: eine halbe Sekunde mitlesen, welche Texte das Gerät schreibt (es prüft alle Fenster zehnmal je Sekunde)
T79_TEXTE = """() => new Promise(fertig => { const Z = TYP79.regie.akt.Z, alt = Z.text, t = []; Z.text = function (...a) { t.push(String(a[2])); return alt.apply(this, a); };
  setTimeout(() => { Z.text = alt; fertig(t); }, 500); })"""


def warner(pg, X):
    """Was der Raketenwarner von Typ-79-C unter seinem Namen sagt („Keine Bedrohung“, „Erfasst“, „Im Anflug“, „Keine Daten“)."""
    texte = pg.evaluate(T79_TEXTE)
    return texte[texte.index(X["warner"]) + 1] if X["warner"] in texte[:-1] else ""


def lauf(sprache, programm, bilder, b):
    X = TEXT[sprache]
    print(f"\n== Sprache {sprache}", flush=True)
    # Die gewohnte Fassung von „Kampf“: Dort stehen das Fenster „Waffen“ der Klassik und der große Raketenwarner von Typ-79-C.
    # Die reduzierte Kampfansicht (seit 5.19.0 ab Werk an) prüft gefecht/ansichten.py, auch ihre Raketenwarnung.
    with Stand(programm=programm, sprache=sprache, profil=GEWOHNT) as st, sync_playwright() as p:
        st.spiel_start()
        st.programm_start()
        br = p.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])
        seiten = {}
        for i, name in enumerate(["klassik", "leitstand", "typ79c"]):
            k = br.new_context(viewport={"width": 1600, "height": 900}, locale="de-DE" if sprache == "de" else "en-US")
            k.add_cookies([{"name": "scp", "value": str(i + 1), "url": st.adresse}])  # je Ansicht ein eigenes Profil
            pg = k.new_page()
            pg.fehler = []
            pg.on("pageerror", lambda e, pg=pg: pg.fehler.append(str(e)[:300]))
            pg.goto(st.adresse + "/" + name)
            seiten[name] = pg
        kl, ls, t79 = seiten["klassik"], seiten["leitstand"], seiten["typ79c"]
        t79.wait_for_function("() => window.TYP79 && window.TYP79.bereit === true", timeout=60000)

        def bild(pg, name):
            if bilder:
                pg.screenshot(path=str(bilder / f"{sprache}-{name}.png"))

        # ---------------------------------------------------------------- Waffensumme (Klassik)
        st.spiel(op="COMBAT", wpn=WAFFEN4)
        kl.wait_for_function("() => document.querySelectorAll('#wlist .wrow:not(.wh)').length === 4", timeout=15000)
        s4 = [zahl(t) for t in kl.locator("#wtot b").all_inner_texts()]
        st.spiel(op="COMBAT", wpn=WAFFEN12)
        kl.wait_for_function("() => document.querySelectorAll('#wlist .wrow:not(.wh)').length === 8", timeout=15000)
        s12 = [zahl(t) for t in kl.locator("#wtot b").all_inner_texts()]
        b.pruefe("Klassik: Alpha und DPS zählen alle zwölf Waffen", len(s4) >= 2 and s4[0] > 0 and abs(s12[0] - 3 * s4[0]) <= 3 and abs(s12[1] - 3 * s4[1]) <= 3, f"vier Waffen {s4[:2]}, zwölf Waffen {s12[:2]}")
        b.pruefe("Klassik: die Reichweite der Gruppe bleibt die kürzeste", s12[2] == s4[2], f"{s4[2]} und {s12[2]}")
        zeilen = kl.locator("#wlist .wrow:not(.wh)").all_inner_texts()
        b.pruefe("Klassik: sieben Zeilen und ein Verweis auf die übrigen", len(zeilen) == 8 and X["weitere"] in zeilen[-1], zeilen[-1].strip())
        klein = kl.locator("#preset small").inner_text()
        b.pruefe("Klassik: „12 / 12 bereit“ neben der Gruppe", klein.strip().lower() == f"12 / 12 {X['bereit']}", klein)
        st.spiel(op="COMBAT", wpn=WAFFEN12, pwr_wpn=False)
        kl.wait_for_function("() => /^0 \\/ 12/.test(document.querySelector('#preset small').textContent.trim())", timeout=15000)
        b.pruefe("Klassik: ohne Waffenenergie „0 / 12“, hervorgehoben, die Summe ab Werk bleibt", "a" in (kl.locator("#preset small").get_attribute("class") or "") and [zahl(t) for t in kl.locator("#wtot b").all_inner_texts()] == s12)
        bild(kl, "klassik-waffen-12")
        st.spiel(op="COMBAT", wpn=WAFFEN4, pwr_wpn=True)

        # ---------------------------------------------------------------- Rat bei Aufschaltung und im Anflug
        kl.evaluate("() => { window.TOENE = 0; const alt = window.tone; window.tone = (f, ...r) => { if (f === 920) window.TOENE++; return alt(f, ...r); }; CFG.sound = 1; }")
        st.spiel(op="COMBAT", misl=1)
        kl.wait_for_function("() => TH.level === 1", timeout=15000)
        rat = kl.locator("#thrAdv li").all_inner_texts()
        b.pruefe("Klassik: aufgeschaltet heißt bereithalten", X["halten"] in rat and X["werfen"] not in rat, " | ".join(rat))
        ls.wait_for_function("() => TH.level === 1", timeout=15000)
        rat = ls.locator("#thrAdv li, #thrCardL li").all_text_contents()  # im Blatt „Kampf“ steht der Rat im Fenster, sonst auf der Karte
        b.pruefe("Leitstand: aufgeschaltet heißt bereithalten", X["halten"] in rat and X["werfen"] not in rat, " | ".join(rat))
        bild(ls, "leitstand-aufgeschaltet")
        t79.wait_for_function("() => TYP79.W.leuchten.misl === 1", timeout=15000)
        rat = t79.evaluate("() => ABWEHR.rat(1, TYP79.regie.abwehrBestand())")
        b.pruefe("Typ-79-C: aufgeschaltet heißt bereithalten", len(rat) == 2 and "bereithalten" in rat[0], " | ".join(rat))
        bild(t79, "typ79c-aufgeschaltet")
        st.spiel(op="COMBAT", misl=2)
        kl.wait_for_function("() => TH.level === 2", timeout=15000)
        rat = kl.locator("#thrAdv li").all_inner_texts()
        b.pruefe("Klassik: im Anflug heißt auswerfen", X["werfen"] in rat and X["halten"] not in rat, " | ".join(rat))
        b.pruefe("Klassik: der Warnton läuft", kl.evaluate("() => !!TH.alarm"))

        # ---------------------------------------------------------------- Das Spiel schweigt mitten in der Warnung
        ls.wait_for_function("() => TH.level === 2", timeout=15000)
        t79.wait_for_function("() => TYP79.W.leuchten.misl === 2", timeout=15000)
        st.spiel(stall=STUMM_S)
        t0 = time.time()
        time.sleep(6)
        n6 = kl.evaluate("() => window.TOENE")
        b.pruefe("Klassik: nach 6 s Schweigen ist der Warnton aus, das Banner steht noch", kl.evaluate("() => !TH.alarm && document.getElementById('missile').classList.contains('show')"))
        hinweis = kl.locator("#noticeTxt").inner_text()
        m = re.search(X["alter"], hinweis)
        b.pruefe("Klassik: der Hinweis nennt das Alter der letzten Daten", bool(m) and 3 <= int(m.group(1)) <= 9, hinweis)
        hinweis = ls.locator("#lsHt").inner_text() if ls.locator("#lsHt").count() else ""
        m = re.search(X["alter"], hinweis, re.I)  # der Leitstand schreibt den Hinweis groß
        b.pruefe("Leitstand: der Hinweis nennt das Alter der letzten Daten", bool(m), hinweis)
        bild(kl, "klassik-stumm-6s")
        bild(ls, "leitstand-stumm-6s")
        time.sleep(max(0, 13 - (time.time() - t0)))
        b.pruefe("Klassik: kein Ton mehr seit dem Verstummen", kl.evaluate("() => window.TOENE") == n6, f"{n6} Töne")
        b.pruefe("Klassik: nach 13 s sind Banner und roter Schein weg", kl.evaluate("() => !document.getElementById('missile').classList.contains('show') && !document.body.classList.contains('red') && TH.level === 0"))
        b.pruefe("Klassik: die Raketenabwehr sagt „Keine Daten“", kl.locator("#thrState").inner_text().strip().lower() == X["keine"].lower(), kl.locator("#thrState").inner_text())
        b.pruefe("Leitstand: nach 13 s kein roter Schein und keine Karte", ls.evaluate("() => !document.body.classList.contains('red') && TH.level === 0 && !document.getElementById('thrCard').classList.contains('show')"))
        b.pruefe("Leitstand: die Meldeliste nennt keine Rakete mehr", X["anflug"].lower() not in ls.locator("#lsMeld").inner_text().lower() if ls.locator("#lsMeld").count() else False)
        b.pruefe("Typ-79-C: nach 13 s kein Banner und kein Rotalarm", t79.evaluate("() => TYP79.W.leuchten.misl === 0 && TYP79.regie.bannerStand(TYP79.regie.uhr()) === null"))
        sagt = warner(t79, X)
        b.pruefe("Typ-79-C: der Raketenwarner sagt „Keine Daten“, keine Entwarnung", sagt == X["keine"].upper(), sagt)
        bild(kl, "klassik-stumm-13s")
        bild(ls, "leitstand-stumm-13s")
        bild(t79, "typ79c-stumm-13s")
        # ---------------------------------------------------------------- Das Spiel meldet sich wieder, die Rakete kommt noch
        kl.wait_for_function("() => TH.level === 2 && !!TH.alarm", timeout=(STUMM_S + 15) * 1000)
        b.pruefe("Klassik: Das Spiel ist wieder da, Warnung und Ton beginnen von vorn", kl.evaluate("() => document.getElementById('missile').classList.contains('show') && window.TOENE > %d" % n6))
        kl.wait_for_function("() => !document.getElementById('notice').classList.contains('show')", timeout=8000)
        b.pruefe("Klassik: der Hinweis ist wieder weg", True)
        t79.wait_for_function("() => TYP79.W.leuchten.misl === 2", timeout=15000)
        b.pruefe("Typ-79-C: Das Spiel ist wieder da, das Banner steht wieder", t79.evaluate("() => { const B = TYP79.regie.bannerStand(TYP79.regie.uhr()); return !!B && B.art === 'rot'; }"))
        st.spiel(op="COMBAT", misl=0)
        kl.wait_for_function("() => TH.level === 0 && !TH.alarm", timeout=15000)
        t79.wait_for_function("() => TYP79.W.leuchten.misl === 0", timeout=15000)
        t79.wait_for_timeout(300)  # das Gerät zeichnet den Warner mit dem nächsten Bild neu
        sagt = warner(t79, X)
        b.pruefe("Typ-79-C: Entwarnung erst, wenn das Spiel keine Rakete mehr meldet", sagt == X["ruhe"], sagt)
        for name, pg in seiten.items():
            b.pruefe(f"{name}: keine Fehler in der Seite", not pg.fehler, "; ".join(pg.fehler[:3]))
        br.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--programm", help="fertiges Programm statt eines neuen Baus")
    ap.add_argument("--bilder", help="Ordner für Bildschirmfotos")
    ap.add_argument("--sprache", default="de,en")
    a = ap.parse_args()
    bilder = Path(a.bilder) if a.bilder else None
    if bilder:
        bilder.mkdir(parents=True, exist_ok=True)
    b = Bericht()
    for s in a.sprache.split(","):
        lauf(s.strip(), a.programm, bilder, b)
    print(f"\n{b.gut} bestanden, {b.schlecht} fehlgeschlagen")
    return 1 if b.schlecht else 0


if __name__ == "__main__":
    sys.exit(main())
