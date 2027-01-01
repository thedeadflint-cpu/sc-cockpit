# Flugschreiber prüfen

English: [`README.md`](README.md) (kürzer gefasst)

Seit 5.21.0 zeichnet SC Cockpit in allen drei Ansichten die letzten Minuten der eigenen Flugdaten auf und zeigt sie
als Kurven mit einer Ereignisliste (`quelltext/ui/flugschreiber.js`, siehe `ENTWICKLUNG.md`). Zwei Werkzeuge prüfen
das: eines die Regeln ohne Browser, eines den ganzen Weg vom Spiel bis ins Fenster. Ein drittes prüft die Prüfung der
Regeln. Gedacht für jede Änderung am Flugschreiber, an den Warnleuchten, an der Auswertung des Quantensprungs und für
jede neue Ansicht.

Alle Zahlen und Namen in den Werkzeugen sind erfunden. Keines sendet etwas an ein Spiel.

## Die Regeln: `flugschreiber.cjs`

    node pruefwerkzeug/flugschreiber/flugschreiber.cjs

Liest die Bausteine `LEUCHTEN`, `QWARN`, `ABWEHR` und `FLUGSCHREIBER` aus dem Quelltext und füttert sie mit einer
eigenen Uhr, ohne Browser und ohne Spiel. Braucht nur Node und dauert unter einer Sekunde. 429 Prüfpunkte, am Ende
steht `… bestanden, … fehlgeschlagen`, der Rückgabewert ist dann 0 oder 1.

Was geprüft wird:

- Das erste Paket und das erste nach einer Lücke oder nach dem Menü merken nur den Stand: eine Zeile „Aufzeichnung
  beginnt“ oder „Lücke in der Aufzeichnung: … s“, kein Ereignis aus dem, was schon so war.
- Messpunkte: einer je Sekunde, G-Last und eigenes Feuer als Spitze der Sekunde. Tempo bleibt im Quantensprung leer,
  Höhe im freien Raum, zu Fuß gibt es nur Figur und Server. Was älter ist als die gewählte Dauer, fällt heraus,
  Messpunkte wie Ereignisse.
- Jede Art von Ereignis mit ihrer Sperrzeit: Raketenwarnung und Entwarnung (Flackern zählt nicht), Treffer als eine
  Zeile je Salve mit Zähler, Anlagen nur bei Störung (Triebwerke nicht im NAV-Modus), Flugmodus, Quantensprung mit
  Ankunft und Abbruch, Landen und Abheben, Kraftwerk, Schildflächen, Rumpf, Waffen, Gegenmaßnahmen, Treibstoff,
  Figur, Server und Netz.
- Ein- und Ausschalten des Schiffs (seit 5.21.1): Eine Störung zählt erst nach fünf Sekunden, nach einem Treffer sofort,
  der Wasserstoff nur bei laufendem Schiff und nach drei Sekunden, der Bestand an Gegenmaßnahmen erst fünf Sekunden
  nach dem Einsteigen. Dazu die Folge aus den Berichten vom echten Spiel (30.12.2026), nachgestellt.
- Anlauf einer Anlage (seit 5.22.0): von „aus“ auf Rot ist keine Störung, mit Zeiten aus dem echten Spiel, Treffer, Pause
  der Daten und Schiffswechsel. Waffen zählen im NAV-Modus nicht.
- „Radar erfasst uns“ (seit 5.21.2): gelb wie rot ein Hinweis mit Zähler, nie eine Störung, auch nicht nach einem
  Treffer. Dazu `LEUCHTEN.erfasst`, `LEUCHTEN.bau` und `LEUCHTEN.meld`.
- Verdeckte Seite (seit 5.21.2, Baustein `STROM` mit gestelltem Browser): Der Flugschreiber bekommt jedes Paket sofort,
  gezeichnet wird nichts, und nach einer Pause des Browsers zählt nur das neueste Paket.
- Fahrzeug betreten, verlassen und wechseln: Der Stand am Fahrzeug beginnt neu.
- Tod: Das Ereignis des Spiels und Gesundheit null sind zusammen ein Tod. Die Aufnahme bis zum Tod bleibt liegen,
  bis zu einer Stunde, und die laufende Aufzeichnung geht weiter.
- Der letzte Stand vor dem Tod (`todwerte`, er steht im Fenster neben den Kurven): Er kommt aus dem letzten
  Datenpaket und nicht aus dem letzten Messpunkt, trägt dessen Zeit und ändert sich danach nicht mehr. Endeten die
  Schiffsdaten kurz vorher, gelten die letzten Werte des Schiffs, das die Aufnahme nennt.
- Sitzungsspeicher: Neuladen der Seite, Beispieldaten kommen nie hinein, und was nicht genau die erwartete Form hat,
  wird nicht gelesen. Auch über ein Neuladen hinweg bleibt es bei einem Messpunkt je Sekunde.
- Wie lange das Spiel schon schweigt (`still`, daraus macht das Fenster „Keine Daten“): null ohne jedes Paket und
  gleich nach einem Paket, sonst die Zeit seit dem letzten. Pakete aus dem Menü zählen nicht als Daten, und nach
  dem Neuladen zählt die Zeit ab dem letzten Messpunkt.
- Jede Kennung eines Ereignisses hat einen Text, und jeder Text steht im englischen Wörterbuch
  (`quelltext/ui/i18n/en_flugschreiber.json`). Dasselbe gilt für jeden festen Text des Fensters (`T('…')` und
  `Tf('…')` im Quelltext von `FLUG`).

### Gegenprobe: `gegenprobe.cjs`

    node pruefwerkzeug/flugschreiber/gegenprobe.cjs

Prüft die Prüfung: baut der Reihe nach 107 Fehler in eine Kopie der Regel ein (eine Schwelle verschoben, eine
Sperrzeit entfernt, eine Prüfung des Sitzungsspeichers gelockert, Beispieldaten im Speicher …) und lässt
`flugschreiber.cjs` jedes Mal darauf laufen. Jeder Fehler muss die Prüfung rot machen. Dauert rund zehn Sekunden,
Ende mit 0, wenn alle erkannt wurden, mit 1, wenn einer durchging.

- Jeder Eintrag der Liste nennt die Stelle im Quelltext wörtlich. Wer die Regel ändert, ändert die Stelle mit: Sonst
  meldet die Gegenprobe „Stelle nicht eindeutig“ und endet mit 2.
- Eine neue Regel bekommt hier einen Eintrag, der sie bricht. Geht er durch, fehlt in `flugschreiber.cjs` ein
  Prüfpunkt. So kamen 19 Prüfpunkte dazu.
- `flugschreiber.cjs` liest die Quelle dafür aus dem Ordner in der Umgebungsvariable `FLUG_QUELLE` (eine Kopie von
  `quelltext/ui` mit `gemeinsam.js`, `flugschreiber.js` und `i18n`).

## Der ganze Weg: `fenster.py`

    python3 pruefwerkzeug/flugschreiber/fenster.py

Je Ansicht läuft ein eigenes nachgebautes Spiel mit eigenem Programm in einem eigenen Ordner mit freien Ports
(`pruefwerkzeug/stabil/aufbau.py`), darum laufen die Ansichten nebeneinander. Das Spiel ändert seinen Zustand, das
Programm reicht die Pakete weiter, die Ansicht füttert den Flugschreiber, und die Prüfung liest, was im Fenster
steht. 288 Prüfpunkte (je Ansicht 89, dazu 21 im englischen Durchgang), ein Lauf dauert ohne Grafikkarte rund zehn
Minuten (Typ-79-C rechnet sein Bild dann auf dem Prozessor). Am Ende steht `… bestanden, … fehlgeschlagen`, der
Rückgabewert ist dann 0 oder 1. Die drei Ansichten lasten einen Rechner mit vier Kernen aus: nichts Schweres
daneben laufen lassen, sonst verschieben sich die Zeiten.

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
   Tipp neben das Fenster schließen es, ein Tipp auf seinen Rand nicht. Schließen und im selben Augenblick wieder
   öffnen: Das Fenster steht gefüllt da.
3. Rakete im Anflug: Zeile in der Liste und Warnband im offenen Fenster. Dann verstummt das Spiel mitten in der
   Warnung (Regel seit 5.15.2: ohne Daten keine Entwarnung): Nach zehn Sekunden steht „Keine Daten“ im Band, die
   Unterzeile nennt, seit wann, und in der Liste steht keine Entwarnung. Meldet es sich wieder, steht die Lücke in
   der Liste, das Warnband ist wieder da, und „Rakete im Anflug“ steht nur einmal in der Liste. Danach Entwarnung.
   Ein Tipp auf ein Ereignis setzt den Zeiger auf seinen Augenblick, „Zeiger lösen“ zeigt wieder den letzten Stand.
4. Klassik und Leitstand: Der kleine Flugschreiber auf dem Reiter „Quantum“ zeigt die gewählte Dauer mit vier Kurven,
   ein Tipp öffnet das große Fenster.
5. Ereignisse aus dem Spiel, eines nach dem anderen: Rumpftreffer, Schildfläche unter 30 %, Störung einer Anlage
   (ein gelber Hinweis und eine Leuchte, die schon beim ersten Paket rot war, bleiben draußen), Landen und Abheben,
   die rote Radarleuchte (die Ansicht und die Liste melden „Radar erfasst uns“ und nirgends eine Störung), ein verdecktes
   Fenster (die Aufzeichnung läuft weiter, die Ansicht zeichnet nichts; der Test-Browser verdeckt keine Seite, darum
   gibt die Probe `document.hidden` vor), das Aufdecken bei verstummtem Spiel (keine Lücke und kein Messpunkt, bis es
   wieder sendet), Kraftwerk aus und ein samt Triebwerken und Waffen, Flugmodus, Quantensprung mit Ziel (das Tempo bleibt im Sprung
   aus der Kurve), Abbruch weit vor dem Ziel, und ein Ereignis des Spiels („Kampfunfähig“).
6. Neuladen und Wechsel der Ansicht: Die Aufzeichnung bleibt. Nur wenn das Neuladen länger als zehn Sekunden dauert,
   steht „Lücke in der Aufzeichnung: … s“ in der Liste (gezählt wird nur, was seit dem Neuladen dazukam: Die Lücke aus Schritt 3
   steht schon davor).
7. Optionen, Abschnitt „Flugschreiber“: Dauer umstellen (die Aufzeichnung wird sofort gekürzt), Schalter „Nach dem
   Tod einblenden“, „Flugschreiber öffnen“.
8. Tod: Marke am Knopf, das Fenster blendet sich nach der Todesszene ein (nicht früher und nicht viel später), zeigt
   „Bis zum Tod um …“ mit Schiff und Ort, und schließt sich von selbst, wenn es unberührt blieb und die Figur wieder
   im Fahrzeug sitzt. Kurz vor dem Tod bekommt das Schiff noch einen Treffer: Er steht in der Liste, und neben den
   Kurven steht der Rumpf danach. Ein Tipp auf „Gestorben“ zeigt denselben Stand.
9. Speichern: Der Bericht ist eine HTML-Datei ohne Skript und ohne Verweis nach außen, mit Ereignisliste, Kurven
   und Messwerten, das Bild eine PNG-Datei, 1600 Punkte breit. Der Dateiname nennt Datum und Uhrzeit des Todes, der
   Name der Figur steht nicht im Bericht. Danach schweigt das Spiel, während die Aufnahme bis zum Tod offen ist: Das
   Band nennt die Dauer selbst („Keine Daten seit … s“), die Unterzeile bleibt die des Todes. Meldet es sich
   wieder, ist das Band weg.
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

- Der Browser meldet das Schließen eines Fensters (`close`) verzögert. Wer das Fenster schließt und im selben
  Augenblick wieder öffnet, bekommt die Meldung erst danach: Das Aufräumen dort prüft darum, ob das Fenster schon
  wieder offen ist. Vor dieser Prüfung stand es dann leer da und lief nicht weiter. Herausgekommen ist das an einem
  einzelnen Lauf dieser Probe unter Last, in dem sie das Fenster gleich nach dem Tipp daneben wieder öffnete: Schritt 2
  stellt den Fall seitdem mit Absicht.
- Klassik und Leitstand zeigen nach jedem Laden knapp zwei Sekunden lang ihr Startbild (`#boot`), auch über den
  Optionen. Bedienen lässt sich die Seite darunter schon. Ein Bild der Optionen gleich nach dem Neuladen zeigte nur
  das Startbild: Darum wartet `bild()`, bis es weg ist.
- `stand.spiel(stall=N)` lässt das nachgebaute Spiel N Sekunden schweigen, danach sendet es von selbst weiter. Das
  erste Paket danach merkt nur den Stand und schreibt „Lücke in der Aufzeichnung: … s“ in die laufende Liste: Wer danach Zeilen
  zählt, zählt diese mit.
- Ohne Grafikkarte braucht Typ-79-C im Test-Browser nach einem Neuladen rund 13 Sekunden bis zum ersten Paket.
  Dann steht zu Recht „Lücke in der Aufzeichnung: 13 s“ in der Liste. Die Prüfung misst die Lücke und erwartet die Zeile genau
  dann.
- Typ-79-C zeichnet den Knopf auf den Schirm. Die Probe sucht seine Stelle mit dem Zeiger über die ganze Fläche. Ohne
  Grafikkarte hält diese Suche die Seite sekundenlang an, und so lange kommt kein Datenpaket an: Darum sucht sie nur
  einmal je Fenster in einem groben Raster und fragt danach an der gemerkten Stelle nach.
- Nach einem Tod bleibt der Schirm von Typ-79-C dunkel, bis das Spiel wieder Leben meldet, und schaltet dann neu ein.
  So lange ist dort nichts zu treffen, auch der Knopf des Flugschreibers nicht. Die Probe wartet darauf (`knopf()`).
- Die Zeile „Lücke in der Aufzeichnung: … s“ zählt ab dem letzten Datenpaket, die Probe misst die Lücke zwischen zwei
  Messpunkten. Der letzte Messpunkt kann bis zu einer Sekunde vor dem letzten Paket liegen: Die Zahl in der Zeile
  darf darum um so viel kleiner sein (`luecke_passt`).
- Der zweite Tipp auf „Aufzeichnung leeren“ zählt nur binnen dreieinhalb Sekunden. Zwei Mausklicks der Probe können in
  Typ-79-C weiter auseinanderliegen: Die Prüfung liest die Frage und bestätigt in einem Zug.
- Der kleine Flugschreiber baut seine vier Zeilen erst mit dem nächsten Datenpaket nach dem Wechsel des Reiters.
- Ein Prüfwerkzeug für Klassik oder Leitstand, das einen Tod stellt und danach weiter bedient, setzt vorher
  `FLUG.c.tod = false`, sonst liegt nach der Todesszene das Fenster über der Ansicht.
