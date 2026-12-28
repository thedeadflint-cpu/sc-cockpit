# Version 2: Typ 79

Typ-79-C ist die zweite Fassung der Oberfläche. Das Gerät läuft im selben Programm wie Klassik und Leitstand
(Version 1), ist aber getrennt gebaut: eine eigene Seite, eigene Module, eine eigene Grafik-Engine auf three.js
(WebGL 2). Gemeinsam haben beide Fassungen nur, was das Programm ausliefert, und den gemeinsamen Teil der Seite:
Profil, Sprache, Datenstrom, Trading, Inventar, Discord, AFK-Erinnerung, Updates (`ui/gemeinsam.js` und die Module daneben).

Typ-79-C (Adresse `/typ79c`) ist ein Flachschirm im schmalen Metallrahmen mit neun Fenstern, ab Werk in Türkis (elf Farbschemata). Bedient wird auf
dem Schirm. Es gibt ihn in zwei Anordnungen: quer und hochkant für einen gedrehten Monitor (9:16). Gezeichnet ist er
für einen großen Bildschirm ab Full HD, mit kleiner, feiner Schrift.

Der Inhalt: zwölf Reiter (Auto, Flug, Kampf, Turret, Scan, Bergbau, Bergung, Tanken, Quantum, Zu Fuß, Trading,
Inventar). Die meisten zeigen alles auf einem Schirm, „Zu Fuß“ hat zwei Blätter, Trading drei, Inventar zwei, und ein
Schiff mit Störgerät oder EMP bekommt in Kampf ein zweites. Zusammen sind das 15 Blätter und das eine nach Bedarf. Das
Fenster der Schnellbefehle hat immer sechzehn Plätze.

Was es nicht mehr gibt:

- Typ-79-B (ein Brückenpult mit vier Bildröhren) gab es nur in 5.9.0. Basti hat es am 27.12.2026 zusammen mit der
  MFD-Ansicht streichen lassen.
- Typ-79-A (eine grüne Bildröhre mit Bedienfeld aus Meldeleuchten und Tasten) gab es bis 5.9.1. Basti am 27.12.2026:
  „Lass uns Typ-79-A auch offline nehmen aber was mir hier gefallen hat, war die höhere Informationsdichte.“ Deshalb
  ist Typ-79-C seit 5.10.0 so dicht gezeichnet.

Die Adressen `/typ79a` und `/typ79b` leiten zur Auswahl beim Start (`/start?weg=…`), und ein Profil, das eine der
beiden Ansichten nennt, fragt neu.

## Ordner

| Datei | Aufgabe |
|---|---|
| `typ79.html`, `typ79.css` | die Seite. `build.py` setzt den gemeinsamen Teil ein, wie bei den anderen Ansichten |
| `haupt.js` | Startprogramm: Gerät bestimmen, Engine starten, Schriften und Tabellen laden, verdrahten, Tastatur |
| `kern/engine.js` | Szene, Kamera, Nachbearbeitung (Überstrahlen, Farbsäume, Randabschattung, Korn), Gütestufen, Zeiger |
| `kern/roehre.js`, `kern/shader.js` | Bildröhre: Zeichnung (Canvas) wird zur Textur, der Shader macht daraus Leuchtstoff hinter Glas |
| `kern/zeichner.js` | Zeichenhilfen für die Schirme: Text mit Sperrung, Kästen, Laufschrift (Fernschreiber), Herzlinie, Übersetzung (`U`, `G`) |
| `kern/bauteile.js` | Gehäuse als 3D-Körper: Blende um den Schirm, Platten, bedruckte Schilder, Leuchtflächen |
| `kern/draht.js` | Vektorgrafik für den Schirm: Schiff als Riss, ebenes Gitter in Fluchtperspektive, Sternhimmel, Sternflug, Sternstreifen des Quantensprungs |
| `daten/modell.js` | macht aus einem Datenpaket des Spiels die Werte `W`, die das Gerät liest, dazu die Tabellen der Schiffe und Waffen ab Werk |
| `daten/demo.js` | Demo: Datenpakete in der Form des Spiels, ohne Spiel |
| `blatt/blaetter.js` | Inhalt jedes Reiters: Blätter, Messwerte, Balken, Schnellbefehle, Listen, Tafeln neben der Grafik |
| `blatt/grafik.js` | Grafiken der Blätter: Kampf mit Waffentabelle und Feuerkraft nach Entfernung, Scan, Bergbau und Bergung, Tanks, Körper (die Figur als Hologramm), Störgerät, Listen |
| `regie.js` | hält den Stand der Anzeige `V` aktuell und führt die Abläufe: Einschalten, Laufschrift, Warnungen, Tod, Senden |
| `kulisse.js` | erfundene Systemzeilen für die Laufschrift, deutsch und englisch, siehe „Regeln“ |
| `farben.js` | die Farbschemata des Schirms: zehn Rollen je Schema, dazu Restleuchten und Schein, siehe „Regeln“ |
| `typ/basis.js` | Unterbau des Geräts: Grafik des Blatts, Banner, Todesbild, Halten |
| `typ/c.js` | das Gerät Typ-79-C: beide Anordnungen, die neun Fenster, Lage und Quantum als Bild, Maltakt |
| `optionen.js` | Optionen als gewöhnlicher HTML-Dialog über dem Bild |
| `ton.js` | Töne, ab Werk aus, siehe „Töne“ |

three.js liegt unverändert in `bridge/assets/v2/lib` (MIT, siehe `LIESMICH.md` dort und `lizenzen/three.js-MIT.txt`), die
Schriften in `bridge/assets/ui/f` (SIL OFL, `lizenzen/Schriften-Typ79-OFL.txt`). Aus dem Internet wird nichts geladen.

## Bauen und ausliefern

Es gibt keinen Bündler. Der Browser lädt die Module einzeln (ES-Module), three.js eingeschlossen.

- `python3 quelltext/ui/build.py` kopiert alle `*.js` aus diesem Ordner nach `bridge/assets/v2` und schreibt
  `bridge/assets/ui/typ79.html`. Beides wird mit eingecheckt. Das Skript bricht ab, wenn ein Modul etwas anderes lädt als
  einen Nachbarn mit relativem Pfad, wenn ein Dateiname nicht zur Auslieferung passt (nur kleine Buchstaben, Ziffern,
  Punkt, Binde- und Unterstrich) oder wenn die zwei Dateien von three.js nicht die erwarteten sind (SHA-256).
- Das Programm liefert die Seite unter `/typ79c` aus und die Module unter `/v2/<Version>/<Pfad>.js` (`web.go`). Die
  Versionsnummer im Pfad sorgt dafür, dass nach einem Update niemand alte Module aus dem Zwischenspeicher bekommt: Zur
  laufenden Version gehörende Pfade dürfen dauerhaft gespeichert werden, alle anderen nicht.
- Die Seite braucht das Programm. Einen Betrieb aus der Datei heraus wie bei den anderen Ansichten gibt es nicht, weil
  Browser Module nur von einem Server laden.
- Eine neue Fassung von three.js: die zwei Dateien und `LICENSE` in `bridge/assets/v2/lib` ersetzen, die Prüfsummen in
  `build.py` und in `lib/LIESMICH.md` nachtragen, den Lizenztext in `lizenzen/` abgleichen, danach das Gerät am Bild
  ansehen, quer und hochkant.

## Wie ein Bild entsteht

- Die Bühne misst 1600 × 900 Einheiten und wird in das Fenster eingepasst. Ist das Fenster höher als breit, misst sie
  900 × 1600 (`kannHoch`, `passe` in `engine.js`), und das Gerät baut sich für die andere Anordnung neu (`beiFormat`,
  `umbau` in `typ/c.js`). Was der Schirm zeigt, bleibt dabei erhalten.
- Die zwei Anordnungen stehen als Tabellen am Anfang von `typ/c.js` (`QUER`, `HOCH`): Bild in logischen Punkten
  (1920 × 1022 quer, 1052 × 1890 hochkant), Lage des Glases auf der Bühne, die Reiter und die neun Fenster. Quer steht
  das Blatt in der Mitte zwischen zwei Spalten, hochkant oben über die ganze Breite.
- Der Schirm ist eine gewöhnliche Zeichnung (Canvas 2D) in logischen Bildpunkten. Die Engine legt sie als Textur auf
  die Röhre, der Shader fügt Nachleuchten, Zeilenraster, Rauschen und Störungen hinzu, die Nachbearbeitung das
  Überstrahlen. Dunkle Schrift auf leuchtenden Feldern braucht deshalb einen Strich (`fett`), sonst überstrahlt sie.
- Das Bild folgt dem Bildschirm (`folgt` in `kern/roehre.js`): Die Zeichnung bekommt genau so viele Punkte, wie das
  Glas am Bildschirm belegt, und das Glas rückt um Bruchteile eines Punkts zurecht, damit jeder Punkt des Bildes auf
  einen des Bildschirms fällt. Auf Full HD sind das 1832 × 975 Punkte, auf WQHD 2442 × 1300, auf 4K 3664 × 1950. Darum
  bleibt die kleine Schrift scharf, und ein Bildschirm mit mehr Punkten zeigt dasselbe Bild feiner. Bis 5.9.1 war die
  Zeichnung fest 2304 × 1224 Punkte groß und wurde auf den Bildschirm umgerechnet.
- Auflösung (`AUFL` in `engine.js`): Gerechnet wird in den Bildpunkten des Bildschirms, höchstens in der gewählten
  Grenze Full HD, WQHD oder 4K. „Automatisch“ nimmt die Grenze der Gütestufe. Die Wahl steht im Profil (`aufl`).
- Gütestufen (`GUETE` in `engine.js`): hoch (bis 4K), mittel (bis WQHD), sparsam (bis Full HD, ohne Kantenglättung,
  30 Bilder je Sekunde). Sie unterscheiden sich außerdem in den Stufen des Überstrahlens. „Automatisch“ beginnt mit
  „hoch“ und stellt sich eine Stufe sparsamer, wenn die Bildrate vier Sekunden lang unter 62 Prozent des Solls bleibt.
  Die erreichte Stufe steht im Profil (`gueteMerk`).
- Das Gehäuse besteht aus 3D-Körpern. Berührbare Stellen meldet das Gerät als Flächen der Röhre an (`flaeche` in
  `kern/roehre.js`), die Röhre selbst ist ein Ziel der Engine (`engine.ziele`). Die Engine trifft sie mit einem Strahl
  vom Zeiger. Tasten und Meldeleuchten am Gehäuse gab es nur an Typ-79-A und Typ-79-B, ihre Bausteine sind entfernt.
- Auf kleinen Bildschirmen (Handy, kleines Fenster) legt die Seite eine Zeile über das Bild, die Klassik und Leitstand
  empfiehlt (`#klein` in `typ79.css`): quer unter 1000 Punkten Breite oder 520 Höhe, hochkant unter 560 Breite oder
  1000 Höhe. Das Bild bleibt bedienbar.
- „Bewegung reduzieren“ (Schalter in den Optionen oder die Einstellung des Betriebssystems, `RUHIG`): kein Flackern,
  kein Zusammenfallen der Röhre, die Laufschrift steht sofort, Gitter, Sterne, Sternstreifen, Suchstrahl und Herzlinie
  stehen still. Das Gitter zieht dann nicht durch, dreht nicht mit dem Kurs und folgt der Höhe nur in Stufen (erst
  nach mehr als 15 % Änderung, `augBild`): Kurs, Tempo und Steigen zeigen die Bänder und Zahlen. Die Kamera steht immer fest: Das frühere Mitschwenken mit der Maus ist auf Bastis Wunsch seit 5.9.1
  entfernt.
- Blinken und Flackern: Alles, was blinkt, blinkt höchstens einmal je Sekunde (`blink`, Schreibzeiger). Das Flackern
  beim Tod (`flackerTief` in `roehre.js`) bricht höchstens zweimal je Sekunde ein. Die Grenze schützt lichtempfindliche
  Menschen (üblicher Richtwert: höchstens drei Wechsel je Sekunde auf großen Flächen, bei Rot besonders streng) und
  soll nicht gelockert werden.

## Leistung

Basti am 27.12.2026: „Wichtig wäre mir noch, das alles auch wie bisher sehr performant läuft“. Das Bild hat auf einem
4K-Monitor rund 2,5-mal so viele Punkte wie die feste Zeichnung von 5.9.1. Damit es trotzdem nicht mehr kostet:

- Ganz neu gemalt wird zehnmal je Sekunde, so oft kommen die Daten (`male` in `typ/c.js`). In den Bildern dazwischen
  malt das Gerät nur, was sich bewegt (`maleSchnell`, höchstens 31-mal je Sekunde, in „sparsam“ 21-mal): die Grafik des
  Blatts, die Herzlinie, die Laufschrift, eine gehaltene Taste. Welcher Teil eines Blatts sich bewegt, sagt `BEWEGT` in
  `blatt/grafik.js`. Listen stehen zwischen zwei Datenpaketen still.
- Was sich nie ändert (Fensterrahmen, Titel, Raster), liegt deckend in einer eigenen Zeichnung (`malFest`) und wird
  nur kopiert. `teil` holt daraus den Grund für einen Ausschnitt, bevor der neu gemalt wird.
- Viele Linien einzeln ziehen, nicht als einen Pfad: Ein Pfad aus hunderten sich kreuzender Linien füllt der Browser
  sehr langsam. Das Gitter, die Sterne und die Sternstreifen ziehen deshalb jede Linie für sich, in einer deckend
  vorgemischten Farbe statt durchscheinend (`dunkler` in `kern/draht.js`). Gemessen in 4K ohne Grafikkarte kostete das
  Gitter als ein Pfad rund 12 Millisekunden je Bild, einzeln gezogen rund 5. Linien bis zu einem Bildpunkt Breite sind
  am billigsten.
- `window.FILM` (Prüfskripte) erzwingt mit jedem Bild ein ganzes Neumalen. Den sparsamen Weg prüft man deshalb nur mit
  laufender Uhr.

Gemessen ist das nur ohne Grafikkarte: die Malzeit der Zeichnung in Millisekunden je Sekunde Laufzeit, bei 60 Bildern
je Sekunde, gegen 5.9.1 (dessen Bild 2,82 Millionen Punkte hatte).

| Blatt | 5.9.1 | Full HD | WQHD | 4K |
|---|---|---|---|---|
| Flug | 370 | 135 | 208 | 379 |
| Kampf, ruhig | 186 | 80 | 130 | 194 |
| Kampf, Raketenalarm | 213 | 122 | 158 | 254 |
| Quantum im Sprung | 217 | 103 | 171 | 300 |
| Trading | 165 | 45 | 63 | 98 |
| Zu Fuß | 176 | 48 | 69 | 111 |

Dazu kommt das Hochladen der Zeichnung zur Grafikkarte, das mit der Zahl der Punkte wächst und sich ohne Grafikkarte
nicht sinnvoll messen lässt. Wie flüssig 4K auf einer echten Grafikkarte läuft, ist nicht geprüft. Wer dort Ruckeln
sieht, wählt in den Optionen WQHD oder Full HD.

## Inhalt, Stand der Anzeige, Werte

- `W` (`daten/modell.js`) sind die Werte des Spiels. Was das Spiel nicht meldet, ist `null` und erscheint als Strich.
  Hier wird nichts geschätzt. Ohne Daten (`W.ok` falsch) zeigt das Gerät „N/V“ und den Zustand der Verbindung.
- Werte ab Werk (Waffen: Alpha, DPS, Dauer-DPS, Reichweite; Raketen; Schiffsdaten) kommen aus den Tabellen des
  gemeinsamen Teils und heißen auf dem Schirm „ab Werk“. Sie sagen nichts über Umbauten des Spielers: Das Spiel meldet
  zu einer Waffe nur Name, Energie und Bereitschaft.
- Ein Blatt (`blatt/blaetter.js`) beschreibt, was ein Reiter zeigt: Name, Grafik, Messwerte, Balken, acht oder sechzehn
  Schnellbefehle, bei Listen die Zeilen, dazu Tafeln (`tafeln`): Listen und Kacheln neben der Grafik. Der Kopf der
  Datei erklärt die Felder. „Lage“ (Flug) und „Bahn“ (Quantum) zeichnet `typ/c.js` selbst, alle anderen Grafiken
  stehen in `blatt/grafik.js`.
- Die Lage folgt dem, was das Spiel meldet: Tempo (ohne Richtung), Steigen und Sinken, Kurs, Höhe über Grund. Über
  Grund zieht ein flaches Gitter unter dem Schiff durch, dessen Abstand zur Augenhöhe die Höhe über Grund zeigt. Ohne
  Grund fliegen Sterne vorbei, bei Stillstand stehen sie. Seitwärts, rückwärts, Nicken und Rollen meldet das Spiel
  nicht, sie erscheinen deshalb nicht (Bastis Wahl am 27.12.2026: „Tempo, Steigen und Drehen“).
- Temperatur und Atemluft am Platz der Figur (`external_temperature`, `breathable_atmosphere`) stehen im Fenster
  „Umgebung“ auf jedem Schirm. Gelb unter −20 und über 40 °C und bei nicht atembarer Luft, wie in Klassik und
  Leitstand, kein Rot. Ob der Wert bei einem Brand an Bord steigt, ist ungeprüft.
- Auf dem Schirm spricht das Gerät, nicht das Programm (Bastis Wunsch vom 27.12.2026). Meldungen und Beschriftungen im
  Betrieb nennen deshalb nicht „das Spiel“: Eine Störung meldet „das Bordsystem“, eine Aktion lehnt „das System“ ab,
  und was das Spiel nicht meldet, heißt „nicht erfasst“ oder „unbekannt“. Das Spiel nennen weiterhin die Texte, bei
  denen man dort etwas tun oder nachsehen muss: Optionen, Passphrase, „Warte auf Spiel“, Laden, Hauptmenü, der Verweis
  auf die Spieloption „Game Telemetry Actions“ und die Quellenangabe „Game.log“.
- Das Blatt „Körper“ (Zu Fuß) zeigt die Figur als Hologramm: ein flaches Bild von vorn, kein 3D-Körper, nichts dreht
  sich (Bastis Vorgabe vom 28.12.2026). Gemalt wird sie von `FIGUR` aus dem gemeinsamen Teil (`ui/figur.js`, Zeichnung
  in `ui/figur.json`), dieselbe Figur wie in Klassik und Leitstand. `koerper` in `blatt/grafik.js` reicht nur Rollen
  des Farbschemas herein: Flächen in `satt`, Linien in `klar` und `hell`, der Sockel in `satt`. Ein verletztes
  Körperteil steht ganz in Warngelb, ein schwer verletztes in Rot und leuchtet einmal je Sekunde auf. Ein Platz ohne
  Rüstung ist matter. Ein Lichtband wandert in neun Sekunden vom Boden zum Scheitel; mit „Bewegung reduzieren“ steht
  alles still. Das fertige Bild liegt in einem Zwischenspeicher (`hologramm`) und entsteht nur neu, wenn sich Größe,
  Farbschema, Verletzungen oder Rüstung ändern. Es wird Punkt auf Punkt der Zeichenfläche gelegt, und seine Zeilen
  sind ganze Punkte hoch: Schräg oder skaliert gäben sie mit den Zeilen der Röhre ein Flimmern. Der Schein um die
  Figur entfällt hier, den macht die Röhre selbst. Ohne `FIGUR` bleibt das Blatt ohne Figur, die Texte stehen.
- `V` ist der Stand der Anzeige, den die Regie zehnmal je Sekunde aus `W`, dem Blatt und den Einstellungen bildet. Das
  Gerät malt nur `V`. Rückmeldungen laufen über `rufe(was, k)` zur Regie (`vomGeraet`).
- Einstellungen der Version 2 stehen im Profil unter `t79` (`VORGABE` in `regie.js`).
- Trading und Inventar kommen aus den gemeinsamen Modulen (`HD`, `INV`): Die Blätter zeigen deren Listen, ein Tipp auf
  eine Zeile öffnet denselben Dialog wie in den anderen Ansichten.

## Regeln

- Keine Ansicht sendet von selbst einen Befehl an das Spiel. Gesendet wird nur in `Regie.sende`, und nur aus einem Tipp
  des Spielers: eine Aktion je Tipp. Notausstieg, Schleudersitz und „Fracht abwerfen“ lösen erst aus, wenn die Taste
  gehalten wurde (`halten` am Blatt, die Dauer misst das Gerät auf der Uhr der Engine).
- Wechselt unter einer gedrückten Taste das Blatt, löst sie nichts mehr aus.
- Das große Warnbanner verdeckt nichts, was sich antippen lässt, und schneidet keine Zeile an (`bannerOrt` und
  `bannerPlatz` in `typ/c.js`). Blätter aus Text rücken darunter zusammen: Listen, das Blatt der Störgeräte und die
  Figur in Zu Fuß ganz (`TEXTBLATT`, das Feld der Grafik beginnt dann tiefer), Kampf und Turret mit ihren Tabellen
  rechts vom Raketenwarner (`k.oben`). Die berührbaren Stellen der Listen rücken mit (`legeListen`), ein Finger, der
  dabei auf einer Zeile liegt, löst nichts aus. Über einer gezeichneten Grafik (Flug, Quantum, Scan, Bergbau, Bergung,
  Tanken) liegt das Banner mittig in der Grafik, im Flug zwischen den Leitern für Tempo und Höhe. Ein neues Blatt
  mit Text oder berührbaren Stellen in der Grafik gehört in `TEXTBLATT`.
- Das Todesbild liegt über dem Blatt (`todOrt`). Was verdeckt ist, ist nicht zu berühren: Unter dem Todesbild und
  unter einem Banner trifft ein Tipp nichts (`verdeckt` in `typ/c.js`, `decke` in `kern/roehre.js`).
- Mit der Sperre senden Tasten, Listenzeilen und Notausstieg nichts. Reiter, Blätter und Optionen bleiben frei.
- Die Tastatur sendet nie etwas: Pfeile wechseln Reiter und Blatt, M öffnet die Optionen. Das gilt auch mit der Option
  „Reiter schalten auch das Schiff um“, die sonst beim Tipp auf einen Reiter den passenden Modus sendet.
- Gelb und Rot sind Warnfarben und stehen für nichts anderes. Geblinkt wird höchstens einmal je Sekunde.
- Die Farben des Schirms kommen aus einem Farbschema (`farben.js`, ab Werk Türkis; Wahl unter Optionen, Darstellung;
  im Profil `farbe`). Ein Schema besetzt zehn Rollen von `weiss` bis `tinte`. Das Gerät malt nur mit diesen Rollen
  (`C` in `typ/c.js`, in den Grafiken `P`), nie mit einer fest eingetragenen Farbe eines Schemas. `setzeFarbe()` tauscht
  die Rollen am laufenden Gerät, dazu das Restleuchten des Schirms, seinen Schein auf dem Gehäuse und die Leitfarbe der
  Seite. Für ein neues Schema gilt:
  - Jede Rolle ist so hell wie in Türkis (gleicher Kontrast zu Schwarz), damit Lesbarkeit und Gewicht der Linien
    bleiben. Nur `hell`, `klar` und `satt` dürfen dunkler sein, wenn der Farbton sonst fast weiß würde (Blau bis
    Magenta), aber nicht unter 15, 10 und 8 zu 1.
  - Deutlicher Abstand zu Warngelb und Warnrot. Ein Schema in Gelb, Bernstein, Orange oder Rot gibt es nicht.
  - Es unterscheidet sich sichtbar von jedem anderen Schema.
  - Die Kulisse der Laufschrift (`mittel`) bleibt deutlich matter als eine echte Zeile (`klar`).
  `pruefwerkzeug/typ79/farben.cjs` prüft jedes Schema gegen diese Regeln und am laufenden Gerät, dass nach dem
  Umschalten keine Farbe eines anderen Schemas mehr gemalt wird.
- Kleine Zahlen am Rand sind echte Werte (Paketfolge, Sitzung, Datum). Was nur Zeichnung ist, heißt „Schema“.
- Erfunden ist auf dem Schirm nur eines, und das mit Absicht (Bastis Wunsch vom 27.12.2026): die Kulisse der
  Laufschrift (`kulisse.js`). Zwischen den echten Meldungen schreibt das Gerät Prüfungen und Debug-Zeilen, etwa
  „MEM · BANK 3 GEPRÜFT · 8192 WORTE · OK“ oder „NAV · OM-TABELLE GELADEN · 6 MARKER“. Damit sie niemand für eine echte
  Angabe hält, gilt:
  - Die Zeilen handeln vom erdachten Gerät selbst (Speicher, interner Bus, Taktgeber, Schreibwerk, Lochstreifen) und,
    seit 5.11.0, von seiner Buchhaltung rund um die Technik von Star Citizen (Bastis Wunsch vom 28.12.2026: „noch mehr
    nach der Technik von Star Citizen“): Kataloge und Tabellen der Navigation (OM, QT-Marker, Lagrange-Punkte), IFCS,
    Avionik-Blades, MFD, HUD, mobiGlas, Normzeit SET, RegTag, Landeprotokoll, Signaturtabellen. Zeilen zur Bildröhre
    (Kennung CRT) gab es nur in 5.10.1, Basti hat sie am 27.12.2026 streichen lassen.
  - Nie nennen sie einen Zustand, einen Messwert oder ein Ereignis von etwas, das die Anzeige echt zeigt oder nach dem
    der Pilot handelt: nichts über Ort, Ziel, Auftrag, Konto, Pilot, Waffen, Raketen, Treibstoff, Rumpf oder Türen,
    nichts über die Verbindung zum Spiel und nichts, was das Programm wirklich tut.
  - Über ein Bauteil, das die Anzeige überwacht (Kraftwerk, Schilde, Kühlung, Quantum-Antrieb, Triebwerke, Radar),
    steht nur Buchhaltung, und nur unter der Kennung LOG: Eine Messreihe wurde abgelegt, eine Kennlinie archiviert.
    Nie, wie es dem Bauteil geht. So kann keine Zeile einer echten Meldung widersprechen.
  - Zeilen über die Technik eines Schiffs (`fz`: IFCS, REG, ATC, LOG) kommen nur, solange der Pilot in einem Fahrzeug
    sitzt. Zu Fuß und ohne Daten bleiben die übrigen 56 Einträge.
  - Sie gehen immer gut aus. Störung, Fehler, Warnung, Alarm, Ausfall und Verwandte kommen nicht vor, auch nicht
    verneint.
  - Jede beginnt mit einer Kennung und passt hochkant in eine Zeile. Vom Gerät: SYS, MEM, BUS, CLK, TTY, DBG, I/O.
    Aus der Technik von Star Citizen: NAV, IFCS, AVI, MFD, HUD, MOBI, COMM, REG, ATC, SIG, LOG.
  - Sie stehen matt (`C.mittel`), nie in Gelb, Rot oder Weiß, und lösen keinen Ton aus.
  - Sie stehen als Block von höchstens vier Zeilen unter den echten Zeilen (`Fernschreiber.neben`). Jede echte
    Meldung räumt sie weg, der Verlauf der echten Zeilen bleibt unberührt. Danach bleibt die Kulisse mindestens neun
    Sekunden still.
  - Sie kommt etwa einmal je Minute, und jedes Mal mit nur einem Eintrag (Bastis Wunsch vom 28.12.2026: „nur 1 mal
    pro Minute“): Nach einem Auftritt ruht sie 50 bis 66 Sekunden, im Mittel 58 (`ruhe` in `kulisse.js`). Öfter
    schreibt sie nie, auch nicht nach einer echten Meldung (`kulisseNach` in `regie.js`). Die erste Zeile kommt fünf
    bis neun Sekunden nach dem Einschalten. Ein Eintrag wiederholt sich frühestens nach zwanzig anderen (`MERKE`). In
    5.10.2 waren es rund vier Zeilen je Minute, in 5.10.1 rund acht.
  - Sie schweigt beim Einschalten, im Tod, unter einem Banner, mit „Bewegung reduzieren“ und wenn der Schalter
    „Systemzeilen in der Laufschrift“ aus ist (`kulisse` im Profil, ab Werk an).
  - In den Prüfwerkzeugen (`window.PROBE`) schweigt sie, damit jedes Bild wiederholbar bleibt. `PROBE.kulisse = 7`
    schaltet sie dort mit festem Zufall ein.
  Ein neuer Eintrag kommt in `KULISSE`, deutsch und englisch nebeneinander. `pruefwerkzeug/typ79/kulisse.cjs` prüft
  jede Zeile gegen diese Regeln.
- Alle Formen sind eigene Zeichnungen. Bilder, Namen, Logos oder Modelle aus dem Spiel, aus Filmen oder von Dritten
  kommen nicht ins Repository, auch nicht als Vorlage. Eine Ausnahme gibt es, mit Bastis Einverständnis vom
  28.12.2026: Die Körperform der Figur unter „Zu Fuß“ stammt aus dem gemeinfreien Grundkörper von MakeHuman (CC0 1.0).
  Auch er liegt nicht im Repository, nur die daraus gezeichnete Ansicht von vorn; der Kampfanzug ist ein eigener
  Entwurf (`lizenzen/FIGUR.txt`, Werkzeug: `quelltext/werkzeug/figur`).

## Töne

Ab Werk aus (Optionen, „Töne“). `ton.js` erzeugt alles im Browser (Web Audio) aus Sinusschwingungen, es gibt keine
Aufnahmen und nichts aus Filmen. Wie es klingen soll, hat Basti am 27.12.2026 an Hörproben entschieden: Der
Dauerton der Herzlinie „ist cool“, eine erste Fassung mit Anschlägen, Rauschen und fallenden Tönen war „zu klicky und
niedlich, das muss cooler und dunkler werden“. Deshalb sind die Töne gebaut wie der Dauerton, bis auf den Schlag:

- `puls`: zwei Sinusschwingungen knapp nebeneinander, die zweite gegenläufig. Ihre Summe schwillt aus der Stille an und
  wieder ab, auf fester Tonhöhe. Nichts setzt hart ein, nichts gleitet.
- Die Tonhöhen der Pulse sind Bruchteile von 980 Hz, der Tonhöhe des Dauertons. Kein Ton liegt höher.
- Dringendes (Alarm, abgebrochener Sprung, abgelehnte Taste) ist ein Zweiklang, der sich reibt, und pulst schneller.
- `schlag`: ein dumpfer, tiefer Schlag für das Schalten einer Röhre und für Treffer. Seine Tonhöhe sackt von 120 auf
  58 Hz ab.
- Laufschrift: Mit jedem Wort fällt derselbe Schlag, gut 4 dB leiser, weil er sich wiederholt. Basti hat ihn an der
  zweiten Hörprobe gewählt: Nach dem Klang der Laufschrift gefragt, nannte er „Sekunde 17-18“, dort stand dieser
  Schlag. Die drei Fassungen aus weichen Pulsen, die zur Wahl standen (je Wort, je Zeile, je Zeichen), nahm er nicht.
  Der Fernschreiber meldet jedes Wort mit seinem ersten Zeichen (`wort` in `kern/zeichner.js`).

Nach Gehör lässt sich im Test-Browser nichts prüfen. `ton.cjs` misst deshalb nur, was messbar ist: Jeder Ton ist da,
keiner übersteuert, keiner fällt in der Lautstärke aus der Reihe, keiner liegt über dem Dauerton, oberhalb von
2000 Hz ist praktisch nichts (dort läge, was klickt und zischt), und die Laufschrift liegt so tief wie der Schlag.
Ob es gut klingt, entscheidet die Hörprobe.

## Texte und Englisch

Texte stehen deutsch im Quelltext. Übersetzt wird beim Zeichnen mit `U(text)` und `G(text)` (groß geschrieben) aus
`kern/zeichner.js`; die Einträge stehen in `ui/i18n/en_typ79.json`. Findet `U` keinen Eintrag, nimmt es den groß
geschriebenen der früheren MFD-Ansicht. Hat ein deutsches Wort im Wörterbuch schon eine andere Bedeutung oder wäre das
englische zu lang, steht im Code `LX('deutsch', 'englisch')`. Zahlen kommen über Muster mit `{0#}` am fertig zusammengesetzten Text.
Mehr dazu in `ui/i18n/LIESMICH.md`. Die erfundenen Zeilen der Kulisse stehen in beiden Sprachen in `kulisse.js` und nicht im
Wörterbuch: Es gibt sie nur dort, und ihre Muster gälten sonst für alle Ansichten.

## Prüfen

Fast alles liegt in `pruefwerkzeug/typ79` und läuft mit Node und Playwright gegen das laufende Programm, zum Beispiel
`sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc`. Aufruf mit `NODE_PATH=$(npm root -g)`.

| Werkzeug | Was es tut |
|---|---|
| `bild.cjs` | Standbilder mit von Hand gestellter Uhr, einzeln oder als Folge (`blaetter.json`: alle Blätter, `ereignisse.json`: Raketenalarm, Sprungabbruch, Sperre, ohne Fahrzeug, Laufschrift, Störung an einem Bauteil, Kulisse, Tod, Optionen). Schalter für Bildschirmgröße (auch hochkant), Sprache, Gütestufe, Bewegung reduzieren, Kulisse, Farbschema |
| `englisch.py` | englischer Durchlauf: meldet Unübersetztes, halb Übersetztes und Gekürztes |
| `bedienung.cjs` | Bedienprobe mit echtem Zeiger, quer und hochkant: ein Tipp eine Aktion, Halten, Sperre, Blattwechsel unter dem Finger, Tastatur, Reiter mit Moduswechsel, das große Banner auf jedem Blatt (nichts Berührbares darunter, Listenzeilen rücken mit), Todesbild |
| `aufloesung.cjs` | Auswahl „Auflösung“ und „Grafik“ in den Optionen auf einem WQHD- und einem 4K-Bildschirm: Größe des Bilds, Knopf, Profil und die Zeile mit der Größe |
| `start.cjs` | Auswahl beim Start mit drei Karten in 15 Bildschirmgrößen, Wechsel der Ansicht aus den Optionen in beide Richtungen, entfernte Ansichten, Hinweis ohne WebGL, gedrehter Monitor, Hinweis auf kleinen Bildschirmen |
| `vorschau.py` | Vorschaubilder für die Auswahl beim Start, quer und hochkant |
| `kulisse.cjs` | die erfundenen Systemzeilen: jede Zeile deutsch und englisch gegen die Regeln (Kennung, verbotene und verwechselbare Wörter, Bauteile nur als Buchhaltung unter LOG, Zeichen, Breite hochkant), die Auswahl (ein Eintrag je Auftritt, keine frühe Wiederholung, zu Fuß nichts über Schiffstechnik), dazu das Verhalten quer und hochkant (matt, stumm, Block unter den echten Zeilen, echte Meldung, Tipp, Banner, Tod, Bewegung reduzieren, Schalter, anderes Format) und wie oft sie kommen |
| `farben.cjs` | die Farbschemata: jedes Schema gegen die Regeln (Rollen, Kontrast wie Türkis, Abstand zu Gelb und Rot, Unterschied zu den anderen), dazu am laufenden Gerät quer und hochkant: Auswahl in den Optionen, Umschalten, nur Farben des gewählten Schemas auf dem Schirm (die Figur unter „Zu Fuß“ ist ein fertig eingefärbtes Bild, ihre Farben liest die Prüfung vom Schirm ab), Profil, Rückfall auf Türkis |
| `../figur/figur.cjs` | die Figur unter „Zu Fuß“ in allen drei Ansichten. Für Typ-79-C quer und hochkant: Die Figur steht ganz im Feld der Grafik, Rot nur für ein schwer verletztes Körperteil (leuchtet einmal je Sekunde auf), Gelb für ein verletztes, das Lichtband bewegt nur die Figur, mit „Bewegung reduzieren“ steht alles still |
| `ton.cjs` | rechnet jeden Ton stumm aus und misst ihn (Pegel, Dauer, Schwerpunkt der Tonhöhe, Anteil über 2000 Hz); `--wav` schreibt alle Töne als Hörprobe in eine Datei |

Dazu `bridge/typ79_test.go`: Adressen, Auslieferung der Module samt ihrer Importe, Schriften, Vorschaubilder, Profil.

Für Prüfskripte gibt die Seite `window.TYP79` heraus (`engine`, `regie`, `W`, `DEMO`, `bereit`). `window.FILM` hält die
Uhr an: `engine.einzelbild(t)` zeichnet genau ein Bild zur Zeit `t`. `window.PROBE = { halt, guete }` startet ohne
eigene Bildschleife und mit fester Gütestufe, `window.SCHNELL` überspringt die Wartezeiten des Einschaltens. Unter
`PROBE` schweigt die Kulisse der Laufschrift, `PROBE.kulisse = Saat` schaltet sie mit festem Zufall ein.

Stolpersteine: Zwei Läufe im selben Profil stören einander, weil sich Seiten eines Profils gegenseitig neu laden. Die
Seite verbietet `eval`, Prüfskripte fügen deshalb Skripte ein (`addScriptTag`). Ohne Grafikkarte rechnet der Test-Browser
das Bild in Software, ein Durchlauf aller 30 Bilder in voller Größe dauert dann rund zehn Minuten. Die Demo wechselt
den Raketenalarm von selbst: Für eine Messung oder ein Bild stellt `TYP79.DEMO.rakFest` ihn fest (0, 1, 2, `null` gibt
ihn wieder frei).

## Was Version 2 nicht hat

- die Karte „Gelandet. Wartung?“ und die freie Anordnung von Fenstern,
- eine Bedienung für Screenreader: Das Bild ist eine Zeichnung, die Tastatur kennt nur Reiter, Blätter und Optionen,
- eine Anordnung für Handys und kleine Tablets: Dort zeigt die Seite einen Hinweis auf Klassik und Leitstand,
- die vier einzelnen Türbefehle (öffnen, schließen, verriegeln, entriegeln): Es gibt die Umschalter „Türen“ und
  „Schlösser“ mit Zustand.

Geprüft ist Version 2 im Test-Browser mit den Beispieldaten der Demo und ohne Grafikkarte. Mit dem echten Spiel hat
bisher nur Basti sie gesehen (Typ-79-C in 5.9.0 am 27.12.2026, die Anzeige stimmte). Nicht geprüft sind Befehle an das
echte Spiel (der Weg über `/api/aktion` ist derselbe wie in Version 1), die Leistung auf echten Grafikkarten, Windows,
und ob Kurs und Steigrate im freien All sinnvolle Werte tragen.
