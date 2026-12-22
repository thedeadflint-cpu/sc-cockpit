# Englische Fassung

`en.json` ist das Wörterbuch Deutsch → Englisch für beide Ansichten. Schlüssel ist der deutsche Text, so wie er
im Quelltext steht. Das Bauskript (`ui/build.py`) setzt die Datei in beide Seiten ein; gelesen wird sie nur,
wenn Englisch gewählt ist.

- Einfache Einträge: `"Fahrwerk": "Landing gear"`. GROSS geschriebene Texte finden auch den Eintrag in normaler
  Schreibung (`FAHRWERK` wird `LANDING GEAR`), ein eigener Eintrag in Großbuchstaben geht vor.
- Muster für zusammengesetzte Texte: `"Rumpftreffer −{0#} %": "Hull hit −{0} %"`. `{0}` steht für beliebigen
  Text (er wird selbst übersetzt), `{0#}` nur für Zahlen.
- Tastenbeschriftungen der MFD-Ansicht mit zwei Zeilen trennt ein senkrechter Strich: `"FLUG-|BEREIT": "FLIGHT|READY"`.

Was noch fehlt, zeigt `python3 werkzeug/texte_sammeln.py --fehlend` (sucht im Quelltext nach deutschen Texten
ohne Eintrag; Namen und Kennungen meldet es mit, die brauchen keinen).
