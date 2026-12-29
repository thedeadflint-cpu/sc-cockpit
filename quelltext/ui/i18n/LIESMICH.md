# Englische Fassung

English: [`README.md`](README.md)

`en.json` ist das Wörterbuch Deutsch → Englisch für alle Ansichten. Schlüssel ist der deutsche Text, so wie er
im Quelltext steht. Das Bauskript (`ui/build.py`) setzt die Datei in alle Seiten ein; gelesen wird sie nur,
wenn Englisch gewählt ist.

- Einfache Einträge: `"Fahrwerk": "Landing gear"`. GROSS geschriebene Texte finden auch den Eintrag in normaler
  Schreibung (`FAHRWERK` wird `LANDING GEAR`), ein eigener Eintrag in Großbuchstaben geht vor.
- Muster für zusammengesetzte Texte: `"Rumpftreffer −{0#} %": "Hull hit −{0} %"`. `{0}` steht für beliebigen
  Text (er wird selbst übersetzt), `{0#}` nur für Zahlen.
- Die GROSS geschriebenen Einträge stammen aus der MFD-Ansicht, die es bis 5.9.0 gab. Sie bleiben, weil Typ 79 auf sie
  zurückgreift (siehe unten). Zwei Zeilen einer Tastenbeschriftung trennt dort ein senkrechter Strich:
  `"FLUG-|BEREIT": "FLIGHT|READY"`.

Die Texte des gemeinsamen Optionsmenüs (`ui/optionen.js`, seit 5.13.0) stehen in `en_optionen.json`, die der
reduzierten Kampfansicht (Testfunktion, seit 5.17.0) für alle drei Ansichten in `en_gefecht.json`, die des
Vorflugchecks (seit 5.20.0) samt seinem Abschnitt in den Optionen in `en_vorflug.json`. Im Wert einer Zeile des
Vorflugchecks heißt „kein Soll“ dort kurz „no ref.“: Die schmalen Felder schneiden die lange Form ab. Ausgeschrieben
steht sie in der Angabe neben dem Knopf („kein Soll gemerkt“, „no reference saved“).

Was noch fehlt, zeigt `python3 werkzeug/texte_sammeln.py --fehlend` (sucht im Quelltext nach deutschen Texten
ohne Eintrag; Namen und Kennungen meldet es mit, die brauchen keinen).

## Version 2 (Typ 79)

Die Einträge der Geräte Typ 79 stehen in `en_typ79.json`. Wie alle `en*.json` wird die Datei in jede Seite
eingesetzt; das Bauskript bricht ab, wenn zwei Dateien denselben Schlüssel verschieden übersetzen.

- Version 2 zeichnet ihre Texte und übersetzt dabei mit `U(text)` und `G(text)` aus `v2/kern/zeichner.js`. Findet `U`
  keinen Eintrag in normaler Schreibung, nimmt es den GROSS geschriebenen der früheren MFD-Ansicht und schreibt ihn
  wie den deutschen Text. So braucht ein Wort, das es dort schon gibt, keinen zweiten Eintrag.
- Kein neuer Eintrag „Groß am Anfang“, wenn es den Text klein geschrieben schon mit anderer Bedeutung gibt: `T` findet
  für GROSS geschriebene Texte beide Schreibungen, und die andere Ansicht bekäme die falsche (`mittel` heißt im Trading
  „moderate“, als Gütestufe „Medium“).
- Hat ein deutsches Wort im Wörterbuch schon eine andere Bedeutung oder wäre das englische zu lang für seinen Platz,
  steht die Übersetzung im Code: `LX('Puls', 'Pulse')`. So bei Frei, Netz, Rest, Seite, Getrennt, Mittel und Puls.
- Keine Einträge, die mit `{0}` beginnen: Sie werden zu Mustern für alle Ansichten und übersetzen dort Texte halb.
  Zahlen laufen über `{0#}` am fertig zusammengesetzten Text (`"{0#} Gesten": "{0} emotes"`).
- Englische Texte sind oft länger. Der Zeichner verkleinert einen Text mit `max` erst im Abstand, dann in der Größe
  und kürzt zuletzt mit „…“. `python3 pruefwerkzeug/typ79/englisch.py` meldet, was unübersetzt blieb, was halb
  übersetzt ist und was verkleinert oder gekürzt wurde.
