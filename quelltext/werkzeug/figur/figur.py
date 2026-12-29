"""Erzeugt die Figur unter „Zu Fuß“ neu (quelltext/ui/figur.json). Ablauf, Herkunft und Adressen: LIESMICH.md daneben.

  python3 -I quelltext/werkzeug/figur/figur.py ORDNER              schreibt quelltext/ui/figur.json
  python3 -I quelltext/werkzeug/figur/figur.py ORDNER --ziel DATEI schreibt die Tabelle woandershin (zum Vergleichen)

ORDNER enthält die drei Dateien des Grundkörpers von MakeHuman: base.obj, default.mhskel, default_weights.mhw. Sie gehören nicht
ins Repository. Braucht Python 3 mit numpy, scipy, scikit-image und Pillow, rund 5 GB Arbeitsspeicher und etwa eine Minute.
Danach: python3 quelltext/ui/build.py (prüft die Tabelle und setzt sie in die Ansichten ein)."""

import argparse
import hashlib
import pathlib
import sys
import time

HIER = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HIER))  # mit -I steht der Ordner des Skripts nicht im Suchpfad

from haltung import haltung  # noqa: E402
from koerperfeld import koerperfeld  # noqa: E402
from zeichnung import zeichne  # noqa: E402

# Stand der drei Dateien, aus dem die Figur im Repository entstanden ist (sha256, geladen am 28.12.2026)
QUELLEN = {
    "base.obj": "8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c",
    "default.mhskel": "99f179bce0aa850b45d4191a1d0d234c5851f881c057439470ded3bddf729a24",
    "default_weights.mhw": "0f3641d651ae3d00ad6b4ccee43142edb109d3bd909d27d9e4139ef1beed8625",
}
ZIEL = HIER.parent.parent / "ui" / "figur.json"


def main():
    p = argparse.ArgumentParser(description="Figur unter „Zu Fuß“ neu erzeugen")
    p.add_argument("ordner", type=pathlib.Path, help="Ordner mit base.obj, default.mhskel und default_weights.mhw")
    p.add_argument("--ziel", type=pathlib.Path, default=ZIEL, help="Zieldatei (Vorgabe: quelltext/ui/figur.json)")
    p.add_argument("--masche", type=float, default=0.02, help="Maschenweite des Gitters in Dezimetern (Vorgabe 0.02, also 2 mm)")
    a = p.parse_args()

    for name, soll in QUELLEN.items():
        datei = a.ordner / name
        if not datei.is_file():
            raise SystemExit(f"{datei} fehlt. Adressen der drei Dateien: {HIER / 'LIESMICH.md'}")
        if hashlib.sha256(datei.read_bytes()).hexdigest() != soll:
            print(f"Hinweis: {name} ist ein anderer Stand als der, aus dem die Figur im Repository entstanden ist. Das Ergebnis kann abweichen.")

    t0 = time.time()
    punkte, gelenke, gruppen = haltung(a.ordner)
    print(f"Haltung eingestellt ({time.time() - t0:.0f} s)")
    feld = koerperfeld(punkte, gelenke, gruppen, a.masche)
    print(f"Körper als Abstandsfeld, {feld['sd'].shape[0]} × {feld['sd'].shape[1]} × {feld['sd'].shape[2]} Zellen ({time.time() - t0:.0f} s)")
    text, zahlen = zeichne(feld)
    alt = a.ziel.read_text(encoding="utf-8") if a.ziel.is_file() else None
    a.ziel.write_text(text, encoding="utf-8")
    print(
        f"{a.ziel}: {zahlen['bytes']} Bytes, {zahlen['linien']} Linien mit {zahlen['punkte']} Punkten, "
        f"{zahlen['flaechenpunkte']} Punkte der Flächen, Graubild {zahlen['bild'][0]} × {zahlen['bild'][1]} ({zahlen['graubild']} Bytes), "
        f"{time.time() - t0:.0f} s"
    )
    print("Die Datei ist neu." if alt is None else "Unverändert gegenüber der bisherigen Datei." if alt == text else "Die Datei hat sich geändert.")


if __name__ == "__main__":
    main()
