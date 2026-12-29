# Flugschreiber prüfen

English: [`README.md`](README.md) (kürzer gefasst)

Seit 5.19.0 zeichnet SC Cockpit in allen drei Ansichten die letzten Minuten der eigenen Flugdaten auf und zeigt sie
als Kurven mit einer Ereignisliste (`quelltext/ui/flugschreiber.js`, siehe `ENTWICKLUNG.md`). Zwei Werkzeuge prüfen
das: eines die Regeln ohne Browser, eines den ganzen Weg vom Spiel bis ins Fenster. Ein drittes prüft die Prüfung der
Regeln. Gedacht für jede Änderung am Flugschreiber, an den Warnleuchten, an der Auswertung des Quantensprungs und für
jede neue Ansicht.

Alle Zahlen und Namen in den Werkzeugen sind erfunden. Keines sendet etwas an ein Spiel.

## Die Regeln: `flugschreiber.cjs`

    node pruefwerkzeug/flugschreiber/flugschreiber.cjs

Liest die Bausteine `LEUCHTEN`, `QWARN`, `ABWEHR` und `FLUGSCHREIBER` aus dem Quelltext und füttert sie mit einer
eigenen Uhr, ohne Browser und ohne Spiel. Braucht nur Node und dauert unter einer Sekunde. 320 Prüfpunkte, am Ende
steht `… bestanden, … fehlgeschlagen`, der Rückgabewert ist dann 0 oder 1.

Was geprüft wird:

- Das erste Paket und das erste nach einer Lücke oder nach dem Menü merken nur den Stand: eine Zeile „Aufzeichnung
  beginnt“ oder „Keine Daten für … s“, kein Ereignis aus dem, was schon so war.
- Messpunkte: einer je Sekunde, G-Last und eigenes Feuer als Spitze der Sekunde. Tempo bleibt im Quantensprung leer,
  Höhe im freien Raum, zu Fuß gibt es nur Figur und Server. Was älter ist als die gewählte Dauer, fällt heraus,
  Messpunkte wie Ereignisse.
- Jede Art von Ereignis mit ihrer Sperrzeit: Raketenwarnung und Entwarnung (Flackern zählt nicht), Treffer als eine
  Zeile je Salve mit Zähler, Anlagen nur bei Störung (Triebwerke nicht im NAV-Modus), Flugmodus, Quantensprung mit
  Ankunft und Abbruch, Landen und Abheben, Kraftwerk, Schildflächen, Rumpf, Waffen, Gegenmaßnahmen, Treibstoff,
  Figur, Server und Netz.
- Fahrzeug betreten, verlassen und wechseln: Der Stand am Fahrzeug beginnt neu.
- Tod: Das Ereignis des Spiels und Gesundheit null sind zusammen ein Tod. Die Aufnahme bis zum Tod bleibt liegen,
  bis zu einer Stunde, und die laufende Aufzeichnung geht weiter.
- Sitzungsspeicher: Neuladen der Seite, Beispieldaten kommen nie hinein, und was nicht genau die erwartete Form hat,
  wird nicht gelesen.
- Jede Kennung eines Ereignisses hat einen Text, und jeder Text steht im englischen Wörterbuch
  (`quelltext/ui/i18n/en_flugschreiber.json`).

### Gegenprobe: `gegenprobe.cjs`

    node pruefwerkzeug/flugschreiber/gegenprobe.cjs

Prüft die Prüfung: baut der Reihe nach 71 Fehler in eine Kopie der Regel ein (eine Schwelle verschoben, eine
Sperrzeit entfernt, eine Prüfung des Sitzungsspeichers gelockert, Beispieldaten im Speicher …) und lässt
`flugschreiber.cjs` jedes Mal darauf laufen. Jeder Fehler muss die Prüfung rot machen. Dauert rund zehn Sekunden,
Ende mit 0, wenn alle erkannt wurden, mit 1, wenn einer durchging.

- Jeder Eintrag der Liste nennt die Stelle im Quelltext wörtlich. Wer die Regel ändert, ändert die Stelle mit: Sonst
  meldet die Gegenprobe „Stelle nicht eindeutig“ und endet mit 2.
- Eine neue Regel bekommt hier einen Eintrag, der sie bricht. Geht er durch, fehlt in `flugschreiber.cjs` ein
  Prüfpunkt. So kamen 19 der 320 Prüfpunkte dazu.
- `flugschreiber.cjs` liest die Quelle dafür aus dem Ordner in der Umgebungsvariable `FLUG_QUELLE` (eine Kopie von
  `quelltext/ui` mit `gemeinsam.js`, `flugschreiber.js` und `i18n`).

## Der ganze Weg: `fenster.py`

    python3 pruefwerkzeug/flugschreiber/fenster.py

Je Ansicht läuft ein eigenes nachgebautes Spiel mit eigenem Programm in einem eigenen Ordner mit freien Ports
(`pruefwerkzeug/stabil/aufbau.py`), darum laufen die Ansichten nebeneinander. Das Spiel ändert seinen Zustand, das
Programm reicht die Pakete weiter, die Ansicht füttert den Flugschreiber, und die Prüfung liest, was im Fenster
steht. 243 Prüfpunkte (je Ansicht 74, dazu 21 im englischen Durchgang), ein Lauf dauert ohne Grafikkarte rund acht
Minuten (Typ-79-C rechnet sein Bild dann auf dem Prozessor). Am Ende steht `… bestanden, … fehlgeschlagen`, der
Rückgabewert ist dann 0 oder 1.

| Schalter | Wirkung |
|---|---|
| `--ansicht NAME` | nur diese Ansicht, mehrfach möglich: `klassik`, `leitstand`, `typ79c`. Ohne Angabe alle drei |
| `--programm PFAD` | ein fertiges Programm prüfen statt aus `quelltext/bridge` zu bauen |
| `--bilder ORDNER` | Bildschirmfotos jeder Station und die gespeicherten Dateien (Bericht und Bild) ablegen |
| `--ohne-englisch` | den englischen Durchgang weglassen |

Gebraucht werden Go, Python 3 mit `playwright`, `grpcio`, `grpcio-tools`, `protobuf` und `Pillow`, dazu Google Chrome
(`/usr/bin/google-chrome`, sonst die Umgebungsvariable `CHROME`).

Was je Ansicht geprüft wird:

1. Die Aufzeichnung läuft mit echten Daten, ein Messpunkt je Sekunde, die Liste beginnt mit „Aufzeichnung beginnt“.
2. Der Knopf der Ansicht öffnet das Fenster (in Typ-79-C sucht die Probe die gezeichnete Stelle mit dem Zeiger): 13
   Kurven mit Namen, die Werte des Spiels stehen richtig darin, die laufende Aufzeichnung ist gewählt. Esc und ein
   Tipp neben das Fenster schließen es, ein Tipp auf seinen Rand nicht.
3. Rakete im Anflug: Zeile in der Liste und Warnband im offenen Fenster, danach Entwarnung. Ein Tipp auf ein Ereignis
   setzt den Zeiger auf seinen Augenblick, „Zeiger lösen“ zeigt wieder den letzten Stand.
4. Klassik und Leitstand: Der kleine Flugschreiber auf dem Reiter „Quantum“ zeigt die gewählte Dauer mit vier Kurven,
   ein Tipp öffnet das große Fenster.
5. Ereignisse aus dem Spiel, eines nach dem anderen: Rumpftreffer, Schildfläche unter 30 %, Störung einer Anlage
   (ein gelber Hinweis und eine Leuchte, die schon beim ersten Paket rot war, bleiben draußen), Landen und Abheben,
   Kraftwerk aus und ein samt Triebwerken und Waffen, Flugmodus, Quantensprung mit Ziel (das Tempo bleibt im Sprung
   aus der Kurve), Abbruch weit vor dem Ziel, und ein Ereignis des Spiels („Kampfunfähig“).
6. Neuladen und Wechsel der Ansicht: Die Aufzeichnung bleibt. Nur wenn das Neuladen länger als zehn Sekunden dauert,
   steht „Keine Daten für … s“ in der Liste.
7. Optionen, Abschnitt „Flugschreiber“: Dauer umstellen (die Aufzeichnung wird sofort gekürzt), Schalter „Nach dem
   Tod einblenden“, „Flugschreiber öffnen“.
8. Tod: Marke am Knopf, das Fenster blendet sich nach der Todesszene ein (nicht früher und nicht viel später), zeigt
   „Bis zum Tod um …“ mit Schiff und Ort, und schließt sich von selbst, wenn es unberührt blieb und die Figur wieder
   im Fahrzeug sitzt.
9. Speichern: Der Bericht ist eine HTML-Datei ohne Skript und ohne Verweis nach außen, mit Ereignisliste, Kurven
   und Messwerten, das Bild eine PNG-Datei, 1600 Punkte breit. Der Dateiname nennt Datum und Uhrzeit des Todes, der
   Name der Figur steht nicht im Bericht.
10. Schalter aus: kein Einblenden, die Marke bleibt, der Knopf zeigt die Aufnahme. Sind die Optionen offen, blendet
    sich nichts darüber ein. Wer die Aufnahme schon selbst angesehen hat, bekommt sie nicht noch einmal eingeblendet.
11. „Aufzeichnung leeren“ fragt nach und leert dann Aufzeichnung, Aufnahme und Sitzungsspeicher.
12. Beispieldaten: flüchtig, die echte Aufzeichnung im Sitzungsspeicher bleibt unberührt, auch beim Verlassen der
    Seite.
13. Nichts ging ans Spiel, kein Fehler in der Seite, der Name der Figur steht nirgends im Fenster.
14. Schmaler Bildschirm (Handy hochkant): Das Fenster füllt ihn und läuft nirgends über.
15. Nur Typ-79-C: Auf dem Prüfstand (`window.PROBE`, so laufen die Werkzeuge unter `pruefwerkzeug/typ79`) blendet
    sich nichts von selbst ein. Die Aufnahme und die Marke am Knopf gibt es trotzdem.

Der englische Durchgang öffnet jede Ansicht auf Englisch: Ereignisse, Unterzeile nach dem Tod, Titel, Knöpfe, Namen
der Kurven, der Abschnitt in den Optionen und die Beschriftung des Knopfs (in Typ-79-C der gezeichnete Text) sind
englisch, ohne deutschen Rest.

## Stolpersteine

- Ohne Grafikkarte braucht Typ-79-C im Test-Browser nach einem Neuladen rund 13 Sekunden bis zum ersten Paket.
  Dann steht zu Recht „Keine Daten für 13 s“ in der Liste. Die Prüfung misst die Lücke und erwartet die Zeile genau
  dann.
- Typ-79-C zeichnet den Knopf auf den Schirm. Die Probe sucht seine Stelle mit dem Zeiger über die ganze Fläche. Ohne
  Grafikkarte hält diese Suche die Seite sekundenlang an, und so lange kommt kein Datenpaket an: Darum sucht sie nur
  einmal je Fenster in einem groben Raster und fragt danach an der gemerkten Stelle nach.
- Nach einem Tod bleibt der Schirm von Typ-79-C dunkel, bis das Spiel wieder Leben meldet, und schaltet dann neu ein.
  So lange ist dort nichts zu treffen, auch der Knopf des Flugschreibers nicht. Die Probe wartet darauf (`knopf()`).
- Die Zeile „Keine Daten für … s“ zählt ab dem letzten Datenpaket, die Probe misst die Lücke zwischen zwei
  Messpunkten. Der letzte Messpunkt kann bis zu einer Sekunde vor dem letzten Paket liegen: Die Zahl in der Zeile
  darf darum um so viel kleiner sein (`luecke_passt`).
- Der zweite Tipp auf „Aufzeichnung leeren“ zählt nur binnen dreieinhalb Sekunden. Zwei Mausklicks der Probe können in
  Typ-79-C weiter auseinanderliegen: Die Prüfung liest die Frage und bestätigt in einem Zug.
- Der kleine Flugschreiber baut seine vier Zeilen erst mit dem nächsten Datenpaket nach dem Wechsel des Reiters.
- Ein Prüfwerkzeug für Klassik oder Leitstand, das einen Tod stellt und danach weiter bedient, setzt vorher
  `FLUG.c.tod = false`, sonst liegt nach der Todesszene das Fenster über der Ansicht.
