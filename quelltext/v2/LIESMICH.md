# Version 2: Typ 79

English: [`README.md`](README.md) (kürzer gefasst)

Typ-79-C ist die zweite Fassung der Oberfläche. Das Gerät läuft im selben Programm wie Klassik und Leitstand
(Version 1), ist aber getrennt gebaut: eine eigene Seite, eigene Module, eine eigene Grafik-Engine auf three.js
(WebGL 2). Gemeinsam haben beide Fassungen nur, was das Programm ausliefert, und den gemeinsamen Teil der Seite:
Profil, Sprache, Datenstrom, Trading, Inventar, Discord, AFK-Erinnerung, Updates (`ui/gemeinsam.js` und die Module daneben).

Typ-79-C (Adresse `/typ79c`) ist ein Flachschirm im schmalen Metallrahmen mit neun Fenstern, ab Werk in Türkis (zwölf Farbschemata). Bedient wird auf
dem Schirm. Es gibt ihn in zwei Anordnungen: quer und hochkant für einen gedrehten Monitor (9:16). Gezeichnet ist er
für einen großen Bildschirm ab Full HD, mit kleiner, feiner Schrift.

Der Inhalt: zwölf Reiter (Auto, Flug, Kampf, Turret, Scan, Bergbau, Bergung, Tanken, Quantum, Zu Fuß, Trading,
Inventar). Die meisten zeigen alles auf einem Schirm, „Zu Fuß“ hat zwei Blätter, Trading drei, Inventar zwei, und ein
Schiff mit Störgerät oder EMP bekommt in Kampf ein zweites. Zusammen sind das 15 Blätter und das eine nach Bedarf. Mit
der Testfunktion „Reduzierte Kampfansicht“ (seit 5.17.0, seit 5.19.0 ab Werk an) steht in Kampf und Turret das Blatt
„Übersicht“ davor. Seit 5.20.0 steht am Boden der Vorflugcheck (ab Werk an) als erste Seite vor den Schiffsdaten. Das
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
| `kern/engine.js` | Szene, Kamera, das vorab gerechnete Bild des Gehäuses, Nachbearbeitung (Überstrahlen, Farbsäume, Randabschattung, Korn), Gütestufen, Zeiger |
| `kern/roehre.js`, `kern/shader.js` | Bildröhre: Zeichnung (Canvas) wird zur Textur, geladen werden nur die geänderten Stellen, der Shader macht daraus Leuchtstoff hinter Glas |
| `kern/spur.js` | die Spur: eine Zeichenfläche, die mitschreibt statt zu malen. Daran erkennt das Gerät, welches Fenster sich geändert hat, siehe „Leistung“ |
| `kern/zeichner.js` | Zeichenhilfen für die Schirme: Text mit Sperrung, Kästen, Laufschrift (Fernschreiber), Herzlinie, Übersetzung (`U`, `G`) |
| `kern/bauteile.js` | Gehäuse als 3D-Körper: Blende um den Schirm, Platten, bedruckte Schilder, Leuchtflächen |
| `kern/draht.js` | Vektorgrafik für den Schirm: Schiff als Riss, Sternflug hinter der Fluganzeige, Sternstreifen des Quantensprungs, im Sprungtunnel als Wirbel |
| `daten/modell.js` | macht aus einem Datenpaket des Spiels die Werte `W`, die das Gerät liest, dazu die Tabellen der Schiffe und Waffen ab Werk |
| `daten/demo.js` | Demo: Datenpakete in der Form des Spiels, ohne Spiel |
| `blatt/blaetter.js` | Inhalt jedes Reiters: Blätter, Messwerte, Balken, Schnellbefehle, Listen, Tafeln neben der Grafik |
| `blatt/grafik.js` | Grafiken der Blätter: Kampf mit Waffentabelle und Feuerkraft nach Entfernung, Scan, Bergbau und Bergung, Tanks, Körper (die Figur als Hologramm), Störgerät, Listen |
| `regie.js` | hält den Stand der Anzeige `V` aktuell und führt die Abläufe: Einschalten, Laufschrift, Warnungen, Tod, Senden |
| `kulisse.js` | erfundene Systemzeilen für die Laufschrift, deutsch und englisch, siehe „Regeln“ |
| `farben.js` | die Farbschemata des Schirms: zehn Rollen je Schema, dazu Restleuchten und Schein, siehe „Regeln“ |
| `typ/basis.js` | Unterbau des Geräts: Grafik des Blatts, Banner, Todesbild, Halten |
| `typ/c.js` | das Gerät Typ-79-C: beide Anordnungen, die neun Fenster, Fluganzeige und Quantum als Bild, Malen in Stücken |
| `optionen.js` | meldet Typ-79-C am gemeinsamen Optionsmenü an (`OPT` in `ui/optionen.js`): was nur diese Ansicht hat, und wie ihre Werte gelesen und gesetzt werden |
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
- Gütestufen (`GUETE` in `engine.js`): hoch (bis 4K), mittel (bis WQHD), sparsam (bis Full HD). Sie unterscheiden sich
  außerdem in den Stufen des Überstrahlens. Jede rechnet 30 Bilder je Sekunde: Der Inhalt wechselt nie öfter (siehe
  „Leistung“), bis 5.11.0 rechneten „hoch“ und „mittel“ 60. „Automatisch“ beginnt mit „hoch“ und stellt sich eine
  Stufe sparsamer, wenn die Bildrate vier Sekunden lang unter 62 Prozent des Solls bleibt. Die erreichte Stufe steht
  im Profil (`gueteMerk`).
- Ein Bild entsteht in dieser Folge (`bild` in `engine.js`): Die Röhre lädt, was sich an der Zeichnung geändert hat,
  und rechnet das Nachleuchten. Das Gehäuse liegt fertig gerechnet bereit (`rtHaus`) und wird nur kopiert. Darauf
  kommt der Schirm, dann das Überstrahlen aus einem Viertel der Auflösung, dann das Schlussbild.
- Das Gehäuse wird nur neu gerechnet, wenn sich an ihm etwas ändert (`hausNeu`, `hausKennung`): beim Start, bei einer
  neuen Fenstergröße, wenn der Schein des Schirms auf dem Gehäuse heller oder dunkler wird oder die Farbe wechselt
  (Einschalten, Alarm, Farbschema) und wenn eine Leuchte am Gehäuse umschaltet. Wo der Schirm sitzt, schreibt ein
  Platzhalter in der Form des Glases Schwarz ohne Deckung (`FS_LOCH`). Die Deckung im Bild des Gehäuses sagt dem
  Schirm, wie viel eines Bildpunkts ihm gehört (`tHaus` in `FS_SCHIRM`). Wer am Gehäuse etwas ändert, das die Engine
  nicht selbst sieht (Farbe eines Materials, Sichtbarkeit eines Körpers), ruft `engine.hausNeu()`.
- Kantenglättung (Optionen, Darstellung, ab Werk aus, im Profil `glatt`): glättet die Kanten des Gehäuses vierfach.
  Sie wirkt nur noch auf das vorab gerechnete Bild des Gehäuses und kostet deshalb keine Rechenzeit je Bild, nur
  Grafikspeicher. Der Schirm braucht sie nicht: Er liegt Punkt auf Punkt, und sein Rand ist im Shader weich gerechnet.
  Bis 5.11.0 war die Kantenglättung in „hoch“ und „mittel“ fest an und galt für das ganze Bild.
- Die Zeichnung liegt ungestürzt in der Textur (`flipY` aus, der Shader des Nachleuchtens liest sie gestürzt). Nur so
  ist ein Ausschnitt beim Hochladen eindeutig: Soll der Browser stürzen, wählen manche den Ausschnitt vor dem Stürzen
  und manche danach.
- Verkleinerte Kopien des Bilds (Mipmaps) rechnet die Röhre nur, solange das Bild kleiner erscheint, als es gezeichnet
  ist: beim Ein- und Ausschalten und in einem Fenster, das für die kleinste Zeichnung zu klein ist (`mipImmer`). Für
  den Betrieb gibt es eine zweite Fassung des Schirm-Shaders (`matFein`, Schalter `FEIN`), die das Bild geradewegs in
  voller Größe liest. Das Ergebnis ist auf den Punkt dasselbe, weil der andere Weg bei einem Bild, das Punkt auf
  Punkt liegt, auch nur die volle Größe liest. Er sucht sie aber für jeden Punkt neu, und das kostete ohne
  Grafikkarte mehr als der ganze Rest des Bilds.
- Das Gehäuse besteht aus 3D-Körpern. Berührbare Stellen meldet das Gerät als Flächen der Röhre an (`flaeche` in
  `kern/roehre.js`), die Röhre selbst ist ein Ziel der Engine (`engine.ziele`). Die Engine trifft sie mit einem Strahl
  vom Zeiger. Tasten und Meldeleuchten am Gehäuse gab es nur an Typ-79-A und Typ-79-B, ihre Bausteine sind entfernt.
- Auf kleinen Bildschirmen (Handy, kleines Fenster) legt die Seite eine Zeile über das Bild, die Klassik und Leitstand
  empfiehlt (`#klein` in `typ79.css`): quer unter 1000 Punkten Breite oder 520 Höhe, hochkant unter 560 Breite oder
  1000 Höhe. Das Bild bleibt bedienbar.
- „Bewegung reduzieren“ (Schalter in den Optionen oder die Einstellung des Betriebssystems, `RUHIG`): kein Flackern,
  kein Zusammenfallen der Röhre, kein Nachleuchten, das Krisseln steht still (die Zeit des Shaders bleibt 0), die
  Laufschrift steht sofort, Sterne, Sternstreifen, Suchstrahl und Herzlinie stehen still, die Fluganzeige zeigt ihre
  Zier (umlaufender Ring und Suchkeil) nicht. Windrose, Bänder und Zahlen folgen weiter den Werten. Die Kamera steht
  immer fest: Das frühere Mitschwenken mit der Maus ist auf Bastis Wunsch seit 5.9.1 entfernt.
- Krisseln (`krissel` im Profil: `voll`, `halb`, `aus`; `KRISSEL` in `regie.js`, `setzeKrissel` in `engine.js`): die
  Stärke von Rauschen (`uRausch`) und Korn (`uKorn`), 1, 0,4 oder 0. Nur `voll` flimmert auch in der Helligkeit
  (`uFlimm`).
- Blinken und Flackern: Alles, was blinkt, blinkt höchstens einmal je Sekunde (`blink`, Schreibzeiger). Das Flackern
  beim Tod (`flackerTief` in `roehre.js`) bricht höchstens zweimal je Sekunde ein. Die Grenze schützt lichtempfindliche
  Menschen (üblicher Richtwert: höchstens drei Wechsel je Sekunde auf großen Flächen, bei Rot besonders streng) und
  soll nicht gelockert werden.

## Leistung

Basti am 27.12.2026: „Wichtig wäre mir noch, das alles auch wie bisher sehr performant läuft“. Am 28.12.2026 nannte er
Typ-79-C das leistungshungrigste Gerät und ließ messen, was die Leistung schluckt. Ergebnis: nicht eine einzelne
Animation, sondern die 3D-Kette, die 60-mal je Sekunde in voller Auflösung lief, obwohl der Inhalt höchstens 31-mal
wechselt, und das Hochladen des ganzen Schirmbilds bei jeder kleinen Änderung. Aus neun Vorschlägen wählte er acht.
Seit 5.12.0 gilt deshalb:

- Die Kette rechnet 30 Bilder je Sekunde, das Gehäuse liegt vorab gerechnet bereit, verkleinerte Kopien des Bilds
  entstehen nur beim Ein- und Ausschalten, das Überstrahlen beginnt bei einem Viertel der Auflösung, die
  Kantenglättung ist eine Option. Das steht unter „Wie ein Bild entsteht“.
- Das Gerät malt in Stücken (`male` in `typ/c.js`): Kopf, Schiff, Anlagen, Pilot, Herzlinie, Umgebung, Blatt, Auftrag,
  Laufschrift, Messwerte, Schnellbefehle, Konto. Zehnmal je Sekunde, so oft kommen die Daten, malt jedes Stück zuerst
  in die Spur (`kern/spur.js`): eine Zeichenfläche, die nichts malt, sondern jeden Befehl mitschreibt und daraus eine
  Kennung bildet. Ist die Kennung dieselbe wie beim letzten Mal, steht das Stück schon richtig auf dem Schirm, und es
  wird weder gemalt noch geladen. Sonst spielt `lege` die mitgeschriebenen Befehle in das Feld des Stücks. Niemand
  muss also angeben, wovon ein Fenster abhängt: Es gilt, was gezeichnet würde.
- In den Bildern dazwischen prüft das Gerät nur, was sich von selbst bewegt (`maleSchnell`, höchstens 31-mal je
  Sekunde, in „sparsam“ 21-mal): die Grafik des Blatts, die Herzlinie, die Laufschrift, eine gehaltene Taste. Welcher
  Teil einer Grafik sich bewegt, sagt `BEWEGT` in `blatt/grafik.js`. Auch hier entscheidet die Kennung: Eine Grafik,
  die gerade stillsteht, wird nicht neu gemalt.
- Das Blatt hat drei Lagen in einem Feld: Kopf, Grafik, Rest (Tafeln, Meldezeile). Ändert sich nur die Grafik, entsteht
  nur ihr Feld neu, ändert sich nur der Rest, nur die Spalte der Tafeln und der Streifen unten (`pruefeBlatt`).
- Zur Grafikkarte geht nur, was neu gemalt wurde (`neuTeil` und `#lade` in `kern/roehre.js`): je Stück ein Ausschnitt.
  Ist mehr als die Hälfte des Schirms neu, geht das ganze Bild.
- Damit eine Kennung stehen bleibt, kommen geglättete Werte an (Tempo, Kurs, Höhe, Steigrate, Stärke der
  Sternstreifen): Nahe am Ziel springen sie auf den Wert (`folge` in `bewege`), statt sich ihm endlos zu nähern.
- Was sich nie ändert (Fensterrahmen, Titel, Raster), liegt deckend in einer eigenen Zeichnung (`malFest`). `lege` holt
  daraus den Grund für ein Feld, bevor es neu entsteht.
- Ein Bild von einer anderen Zeichenfläche (`drawImage` mit einem Canvas) kann sich ändern, ohne dass die Spur es
  merkt. Ein Stück, das so etwas malt, gilt als flüchtig und entsteht jedes Mal neu, es sei denn, der Aufrufer meldet
  den Stand der Fläche (`standVon` in `kern/spur.js`, so die Figur unter „Zu Fuß“).

Regeln für alles, was in einem eigenen Feld neu entsteht. Sie stammen aus Befunden der Prüfung „Teilbild gleich
Vollbild“:

- Ein Feld hat ganze Punkte der Zeichenfläche als Grenzen (`pix`), und der Beschnitt wird ohne Maßstab gesetzt.
- Felder überlappen nicht, und kein Stück malt in das Feld eines anderen. Die Grafik hält deshalb einen Punkt Abstand
  zum Rahmen und zur Trennlinie (`bildFeld`), die Laufschrift zum Rahmen, der bei einem neuen Auftrag aufleuchtet
  (`schriftFeld`).
- Eine Linie an der Grenze eines Felds ist ein gefülltes Rechteck (`Z.kante`): Ein gezogener Strich von einem Punkt
  Breite hinterlässt in der Nachbarspalte eine Spur.
- Eine Feldgrenze teilt weder eine schräge Kante noch einen Text. Der Browser rastert die beiden Hälften anders als
  das Ganze.
- Jedes Stück beginnt im Grundzustand der Zeichenfläche. Was von einem früheren Stück stehen blieb (etwa runde
  Linienecken vom letzten Text mit Strich), gilt nicht mehr: Wer es braucht, setzt es selbst.

Weiter gilt:

- Viele Linien einzeln ziehen, nicht als einen Pfad: Ein Pfad aus hunderten sich kreuzender Linien füllt der Browser
  sehr langsam. Die Sterne und die Sternstreifen ziehen deshalb jede Linie für sich. Linien bis zu einem Bildpunkt
  Breite sind am billigsten.
- `window.FILM` (Prüfskripte) erzwingt mit jedem Bild ein ganzes Neumalen. `FILM.teilweise` lässt das Gerät trotz
  gestellter Uhr malen wie im Betrieb, so prüft `teilbild.cjs`.

Gemessen ist das nur ohne Grafikkarte, mit `pruefwerkzeug/typ79/messen.cjs` gegen 5.10.2 (der letzte Stand vor dem
Umbau, 5.11.0 änderte an der Kette nichts): Rechenarbeit in Sekunden je Sekunde Laufzeit in der Stufe „hoch“, jede
Fassung in ihrem Takt (5.10.2 mit 60 Bildern, 5.12.0 mit 30). Der Test-Browser rechnet die Grafik in Software auf
einem Prozessorkern, darum sind die Zahlen so groß: Sie taugen zum Vergleich, nicht als Aussage über eine Grafikkarte.

| Blatt | Full HD, 5.10.2 | Full HD, 5.12.0 | weniger | 4K, 5.10.2 | 4K, 5.12.0 | weniger |
|---|---|---|---|---|---|---|
| Flug über Grund | 81,4 | 10,7 | 87 % | 324,0 | 51,5 | 84 % |
| Flug im freien Raum | 82,7 | 11,0 | 87 % | 307,3 | 46,5 | 85 % |
| Kampf, ruhig | 78,8 | 11,8 | 85 % | 324,7 | 49,7 | 85 % |
| Kampf, Raketenalarm | 82,2 | 12,5 | 85 % | 310,4 | 56,3 | 82 % |
| Quantum im Sprung | 79,2 | 11,0 | 86 % | 306,3 | 48,3 | 84 % |
| Zu Fuß | 77,6 | 13,1 | 83 % | 318,1 | 46,7 | 85 % |
| Trading | 77,7 | 10,1 | 87 % | 312,7 | 52,9 | 83 % |

Davon das Malen der Zeichnung und das Hochladen, in Millisekunden je Sekunde Laufzeit (Malen + Hochladen), und wie
viele Millionen Bildpunkte dabei je Sekunde zur Grafik gehen:

| Blatt | Full HD, 5.10.2 | Full HD, 5.12.0 | Punkte vorher | nachher | 4K, 5.10.2 | 4K, 5.12.0 | Punkte vorher | nachher |
|---|---|---|---|---|---|---|---|---|
| Flug über Grund | 292 + 289 | 217 + 75 | 54 | 30 | 589 + 1223 | 416 + 370 | 214 | 120 |
| Flug im freien Raum | 147 + 279 | 190 + 72 | 54 | 30 | 349 + 1290 | 370 + 339 | 214 | 120 |
| Kampf, ruhig | 144 + 293 | 172 + 52 | 54 | 23 | 337 + 1390 | 349 + 310 | 214 | 91 |
| Kampf, Raketenalarm | 181 + 269 | 195 + 73 | 54 | 32 | 390 + 1251 | 368 + 363 | 214 | 128 |
| Quantum im Sprung | 229 + 287 | 235 + 65 | 54 | 26 | 499 + 1269 | 457 + 299 | 214 | 103 |
| Zu Fuß | 102 + 270 | 137 + 21 | 54 | 9 | 215 + 1253 | 172 + 99 | 214 | 38 |
| Trading | 95 + 274 | 92 + 8 | 54 | 6 | 198 + 1356 | 166 + 75 | 214 | 28 |

Das Malen selbst ist nicht billiger geworden: Mitschreiben und Abspielen kostet etwa so viel, wie das gesparte Malen
einbringt, und die Demo ändert zehnmal je Sekunde fast jeden Wert. Gewonnen ist das Hochladen. Ein einzelnes Bild
der Kette kostet im Test-Browser noch knapp ein Drittel (Full HD rund 0,4 statt 1,3 Sekunden, 4K rund 1,7 statt 5,3),
vor allem, weil der Schirm sein Bild geradewegs liest: Dieser eine Schritt war dort teurer als alles andere zusammen.
Mit Kantenglättung kostet ein Bild dasselbe, solange das Gehäuse steht. Nur wenn es neu entsteht, etwa im Takt des
roten Alarms, kommt die Glättung dazu (Kampf mit Raketenalarm in Full HD: 17,2 statt 12,5).

Wie viel der Umbau auf einer echten Grafikkarte bringt, ist nicht gemessen. Dort zählen vor allem die halbe Zahl der
Bilder, das Gehäuse, das nicht mehr mit jedem Bild entsteht, und die entfallene Kantenglättung. Wer trotzdem Ruckeln
sieht, wählt in den Optionen WQHD oder Full HD.

### Ruhe (seit 5.13.0)

Ein Bild, das dem vorigen Punkt für Punkt gliche, wird nicht gerechnet. Der Browser zeigt dann das letzte weiter.

- `bild` in `engine.js` rechnet nur, wenn etwas es verlangt (`muss`, etwa nach einer neuen Größe oder einem neuen Wert
  der Optionen), am Prüfstand (`FILM`), wenn seit dem letzten gerechneten Bild eine Sekunde vergangen ist (`neuZeit`),
  wenn das Gehäuse neu entsteht, wenn sich ein Wert des Schlussbilds geändert hat oder das Korn läuft, oder wenn eine
  Röhre in `leuchte` meldet, dass ihr Schirm anders aussehen kann. Die Aufgaben vor dem Bild (`vorBild`: Regie, Malen)
  laufen in jedem Takt.
- `leuchte` in `kern/roehre.js` meldet das, solange etwas hochgeladen wurde, das Nachleuchten noch ausklingt
  (`klingt`, `klingtLang`, danach ein Durchlauf zur Sicherheit: `nachlauf`), sich ein Wert des Shaders geändert hat
  (`#werteGleich`) oder das Bild von der Zeit abhängt: Krisseln, Flimmern, Störung, Brummstreifen, Zeilenzittern. Mit
  `RUHIG` steht die Zeit des Shaders, und es gibt kein Nachleuchten.
- Die Folge: Ab Werk entsteht weiter fast jedes Bild (Krisseln, Herzlinie, Nachleuchten acht Bilder nach jeder
  Änderung, Schreibzeiger). Mit „Bewegung reduzieren“ entsteht ein Bild je Datenpaket, zehn je Sekunde, ohne Daten
  rund zwei.
- Bildrate (`bildrate` im Profil: 30, 20 oder 15, `fps` in `engine.js`): die Obergrenze des Takts. `fpsMess` zählt
  Takte (`wert`) und davon gerechnete Bilder (`neu`), beides steht in der Zeile unter der Wahl. Ob die Grafik zu
  langsam ist (Stufe „Automatisch“), entscheiden die Takte.
- Puls-Animation (`puls` im Profil, `setzeHerz` in `typ/c.js`): Ohne sie malt das Feld der Herzlinie nur die
  Grundlinie und „Herzlinie aus“ und leuchtet nicht länger nach als der Rest.
- Das Fenster „Konto und Netz“ hat ein eigenes Feld für seine vier Zeilen mit Server, Client, Paketzähler, Sitzung und
  Bildrate (`taktOrt`, `maleTakt`), das einmal je Sekunde neu entsteht, mit der Uhr der Sitzung. Vorher entstand das
  ganze Fenster zehnmal je Sekunde neu.
- Ein Datenpaket wirkt im nächsten Bild auf alle Fenster zugleich (`paketNeu` in `regie.js`, `datenNeu` in
  `typ/c.js`). Vorher verteilten sich die Fenster auf mehrere Bilder, und jedes davon musste gerechnet werden.
- Textbreiten misst `kern/zeichner.js` auf einer eigenen Fläche (`MASS`). Die Messung auf der aufzeichnenden Fläche
  verstellte deren Schrift: Die Kennung eines Fensters änderte sich nach neuem Text ein zweites Mal, und es entstand
  doppelt.
- Hochkant gehört die Trennlinie über den Feldern des Fensters „Auftrag“ zum Stück der Laufschrift (`maleSchrift`,
  `schriftFeld`): Der Unterstrich der letzten Zeile liegt dort auf derselben Punktzeile. Bis 5.12.0 fehlte er, wenn
  die Laufschrift allein neu entstand, oder er blieb als Rest stehen.

Geprüft wird die Ruhe mit `pruefwerkzeug/typ79/ruhe.cjs`: Jedes übersprungene Bild wird dort trotzdem gerechnet und
muss dem gezeigten in jedem Farbwert gleichen. Gemessen mit `messen.cjs` wie oben (Full HD, Stufe „hoch“, Sekunden
Rechenarbeit je Sekunde Laufzeit), beide Fassungen nacheinander am selben Tag. Der Testrechner lief dabei langsamer
als bei den Tabellen oben, vergleichbar sind nur die Zahlen dieser Tabelle untereinander:

| Blatt | 5.12.0 | 5.13.0 | 5.12.0, Bewegung reduziert | 5.13.0, Bewegung reduziert | weniger |
|---|---|---|---|---|---|
| Flug über Grund | 15,0 | 14,9 | 15,6 | 5,0 | 68 % |
| Flug im freien Raum | 15,8 | 17,8 | 13,3 | 4,7 | 64 % |
| Kampf, ruhig | 14,2 | 16,0 | 15,1 | 4,8 | 69 % |
| Kampf, Raketenalarm | 18,1 | 19,0 | 16,1 | 4,8 | 70 % |
| Quantum im Sprung | 16,6 | 13,3 | 14,4 | 4,7 | 67 % |
| Zu Fuß | 14,1 | 15,0 | 16,6 | 3,3 | 80 % |
| Trading | 14,5 | 15,9 | 15,2 | 5,1 | 67 % |

Ab Werk liegt der Unterschied (im Mittel 3 Prozent mehr) unter der Schwankung zweier Läufe von rund zehn Prozent. Mit
„Bewegung reduzieren“ sind es im Mittel 70 Prozent weniger. Mit einer echten Grafikkarte ist auch das ungemessen.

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
- Das Blatt „Lage“ ist seit 5.12.0 eine Fluganzeige im Aufbau der klassischen Ansicht (`maleFlug`, Bastis Auftrag vom
  28.12.2026: das Gitter durch die Optik der Klassik ersetzen, angepasst an Typ-79-C). In der
  Mitte der Kompassring mit der Windrose, die mit dem Kurs dreht, darin Kurs, Flugmodus, das Tempo groß und in km/h
  und der Balken des Tempos mit der Marke für SCM. Im Ring zwei Bögen: links die G-Last mit der Marke der Spitze
  (gelb ab 4 g, rot ab 7 g), rechts die Reserve des Boosts (gelb unter 35, rot unter 15 Prozent). Links das Band der
  Höhe über Grund, rechts das Band der Steigrate, unten vier Felder: G-Last, Radarhöhe, Luftdichte, Boost. Hinter
  allem fliegen matt die Sterne, so schnell wie das Schiff. Gezeichnet ist sie in den Rollen des Farbschemas und in
  den Schriften des Geräts, nicht in den Farben der Klassik.
- Die Fluganzeige zeigt nur, was das Spiel meldet: Tempo (ohne Richtung), Kurs, Höhe über Grund, Steigen und Sinken,
  G-Last, Luftdichte, Boost. Einen Kurs meldet das Spiel nur in der Nähe eines Himmelskörpers: Im freien Raum steht
  die Windrose still und matt, und statt der Zahl steht ein Strich. Seitwärts, rückwärts, Nicken und Rollen meldet
  das Spiel nicht, sie erscheinen deshalb nicht (Bastis Wahl am 27.12.2026: „Tempo, Steigen und Drehen“). Das flache
  Gitter und der Sternhimmel von 5.10.0 bis 5.11.0 sind entfernt, das Gitter war die teuerste Zeichnung des Geräts.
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
- Die Optionen zeigt seit 5.13.0 das gemeinsame Menü `OPT` (`ui/optionen.js`), eine Leiste am rechten Rand wie in
  Klassik und Leitstand. `optionen.js` meldet Typ-79-C dort an (`OPT.start`) und liefert, was nur diese Ansicht hat:
  Farbschema, Güte, Auflösung, Kantenglättung, Systemzeilen, „Bewegung reduzieren“, Krisseln, die Wahl der Bildrate
  mit ihrer Zeile, und was „Sparsam einstellen“ setzt (`sparsam`).
- Trading und Inventar kommen aus den gemeinsamen Modulen (`HD`, `INV`): Die Blätter zeigen deren Listen, ein Tipp auf
  eine Zeile öffnet denselben Dialog wie in den anderen Ansichten.

## Regeln

- Schaden am Schiffsbild (seit 5.14.0, Regel `SCHADEN` in `ui/gemeinsam.js`, siehe `ENTWICKLUNG.md`): `modell.js` ruft
  `SCHADEN.neu` je Paket, die Regie legt `SCHADEN.bild(E.schaden)` als `V.schaden` in den Stand der Anzeige, und
  `schiffsBild` in `blatt/grafik.js` zeichnet es (`schadenLage`): Anlagen gefüllt, Seiten schraffiert, beides an der
  Kontur beschnitten. Die Pfade der Bereiche, der Keile und der Schraffur liegen je Zeichnung im Zwischenspeicher
  (`PFADE`), denn die Spur zählt ein `Path2D` nach seiner Identität: Ein neu gebauter Pfad ließe das Fenster „Schiff“
  mit jedem Paket neu malen. Eine blinkende Anlage malt das Fenster zweimal je Sekunde neu, sonst nur bei einer
  Änderung (`teilbild.cjs` und `ruhe.cjs` haben dafür die Szene `kampf-treffer`).
- Reduzierte Kampfansicht (seit 5.17.0, eine Testfunktion, seit 5.19.0 ab Werk an; Regel `GEFECHT` in
  `ui/gemeinsam.js`, siehe `ENTWICKLUNG.md`): `modell.js` ruft `GEFECHT.neu` je Paket. Ist der Schalter an (also
  immer, solange im Profil nicht ausdrücklich `an: 0` steht), steht in Kampf und Turret das Blatt `gefecht`
  („Übersicht“, in Turret `gefechtTurm`; `BLATT_GEFECHT` in `blatt/blaetter.js`, sichtbar über `da`) vor dem
  gewohnten. `GRAFIK.gefecht` zeichnet es: oben eine Kopfzeile mit der Bewaffnung ab Werk, links das Schiff im breiten
  Schildring mit dem Stand jeder Fläche, rechts sechs Felder mit großen Zahlen, darunter der Boost mit den Marken
  seiner zwei Grenzen und die Warnleuchten, die das Spiel gerade meldet. In Turret zeigen die beiden unteren Felder
  seit 5.19.0 die Reise statt Decoys und Noise: „Ankunft in“ mit dem Ziel und „Reststrecke“ mit dem Zustand des
  Antriebs, ohne Schwellen (`W.sprung`, `dauer` und `strecke` aus `kern/zeichner.js`). Ein großer Wert wird dort nie
  gekürzt: Passt er auch enger gesetzt nicht, wird die Schrift kleiner. Auf dem Blatt bewegt sich nichts: Es entsteht
  nur neu, wenn sich ein Wert ändert, und zweimal je Sekunde, solange ein rotes Feld blinkt. Solange es gezeigt wird,
  steht der Raketenwarner klein im Fenster „Schiff“ (`tausch()` in `typ/c.js`), das Schiff also nur einmal auf dem
  Schirm. Schweigt das Spiel länger als zehn Sekunden (`datenAlt()` in `daten/modell.js`), sagen der Warner und die
  Zeile der Warnleuchten „Keine Daten“ statt „Keine Bedrohung“ und „Keine Warnleuchte an“, ebenso der große Warner des
  gewohnten Blatts: Entwarnung gibt nur das Spiel. Gelb und Rot kommen aus `GEFECHT.stufe`, und jedes auffällige Feld
  und jede auffällige Schildseite trägt eine Marke: Unter einer Raketenwarnung ist der ganze Schirm rot, die Farbe
  allein sagte dort nichts. Die Optionen setzen Schalter und Schwellen (`gefecht.neu` in `optionen.js`); nach dem
  Schalten gilt in beiden Reitern wieder das erste Blatt. `teilbild.cjs` hat dafür die Szenen `gefecht-ruhig`,
  `gefecht-alarm`, `gefecht-turret` und `gefecht-turret-sprung`, `ruhe.cjs` die Fälle `gefecht` und `gefecht-alarm`,
  `bedienung.cjs` einen eigenen Abschnitt. Ein Werkzeug, das das gewohnte Blatt meint, schaltet ausdrücklich aus
  (`GEFECHT.schalte(false)`) und löscht am Ende den Eintrag `gefecht` aus dem Profil: Das ist der Zustand ab Werk.
- Vorflugcheck (seit 5.20.0, ab Werk an, Regel `VORFLUG` in `ui/gemeinsam.js`, siehe `ENTWICKLUNG.md`): Steht das
  Schiff am Boden, stellt `listeSchiff` in `blatt/blaetter.js` den Check als erste Seite vor die Schiffsdaten. Das
  gilt auf den Blättern, die diese Tafel tragen (`TAFELN_SCHIFF`): „Lage“ im Reiter Flug, „Bergbau“ und „Strahl“.
  `zeilenVorflug` baut die Zeilen aus `VORFLUG.pruefe`. Jede beginnt mit einem Zeichen (`marke`): „+“ in Ordnung, „!“
  gelb, „X“ rot, „?“ ohne Wertung, denn unter einer Raketenwarnung ist der ganze Schirm rot. Die Seite wird mit leeren
  Zeilen aufgefüllt, damit die Schiffsdaten auf einer neuen Seite beginnen; wie viele Zeilen eine Seite fasst, steht
  erst nach dem ersten Malen fest (`zu.n`). Kopf, Nebenzeile und Fuß gehören zur gezeigten Seite: vorn „Vorflugcheck“,
  die Zahl der offenen Zeilen und wogegen verglichen wird (`sollText`), dahinter wie bisher. Die Zeile „Soll merken“
  trägt `klick` und ist die einzige berührbare Zeile der Tafel. Ein Tipp merkt das Soll; ist schon eines da, fragt der
  erste Tipp nach („Soll ersetzen?“, dreieinhalb Sekunden lang). Sie sendet nichts ans Spiel und ist mit „Bedienung
  sperren“ gesperrt. Entspricht der Zustand dem Soll, steht dort „Soll gemerkt“ ohne Tipp. `regie.js` ruft
  `VORFLUG.neu` mit jedem Paket und zeigt den Hinweis beim Abheben als Banner für sieben Sekunden und im
  Fernschreiber, mit dem Hinweiston nur, wenn Töne an sind. Die Optionen setzen Schalter, Zeilen und Grenzen selbst
  (`vorflug.neu` in `optionen.js`). `teilbild.cjs` hat dafür die Szene `flug-gelandet`, `ruhe.cjs` die Fälle
  `still-flug-gelandet` und `ruhig-flug-gelandet`, `bedienung.cjs` einen eigenen Abschnitt. Die Demo steht nie am
  Boden: Ein Prüfwerkzeug setzt dafür `TYP79.DEMO.D.gelandet = true` und `D.raum = false`.
- Flugschreiber (seit 5.21.0, Bausteine `FLUGSCHREIBER` und `FLUG` in `ui/flugschreiber.js`, siehe `ENTWICKLUNG.md`):
  Die Regie füttert ihn je echtem Paket (`FLUG.neu` in `spur`, nach `QWARN.neu`) und je Ereignis des Spiels
  (`FLUG.ereignis` in `ereignisse`). Sein Knopf ist das erste der vier Felder im Fenster „Konto und Netz“ (`KNOEPFE`
  und `maleKonto` in `typ/c.js`, Stelle `knopf-flug`): Ein Tipp ruft über `vomGeraet('flug')` die Funktion `regie.flug`,
  die `haupt.js` auf `FLUG.um()` setzt. Er zeigt nur an und geht darum auch mit Sperre. Solange eine Aufnahme „bis zum
  Tod“ noch nicht angesehen ist, ist das Feld in der Warnfarbe gefüllt: `stand()` legt dazu `FLUG.wartet` als `V.flug`
  in den Stand der Anzeige, das Fenster malt sich dann von selbst neu. Das Fenster des Flugschreibers ist kein Teil
  des Schirms, sondern ein `dialog` der Seite über dem Bild, im Stil des Geräts (`body #flug` in `typ79.css`, die
  Leitfarbe folgt dem Farbschema über `--ink`). Nach dem Tod blendet es sich nach der Todesszene ein (`verzug` in
  `haupt.js`: 7,2 Sekunden, mit „Bewegung reduzieren“ 6,6), in den Prüfwerkzeugen nicht (siehe „Prüfen“). Es steht
  dann über dem dunklen Schirm: Solange die Röhren nach dem Tod aus sind, ist auf dem Schirm nichts zu treffen, auch
  der Knopf nicht. Die Optionen (Taste M, „Flugschreiber öffnen“) gehen in dieser Zeit weiter.
- Keine Ansicht sendet von selbst einen Befehl an das Spiel. Gesendet wird nur in `Regie.sende`, und nur aus einem Tipp
  des Spielers: eine Aktion je Tipp. Notausstieg, Schleudersitz und „Fracht abwerfen“ lösen erst aus, wenn die Taste
  gehalten wurde (`halten` am Blatt, die Dauer misst das Gerät auf der Uhr der Engine).
- Wechselt unter einer gedrückten Taste das Blatt, löst sie nichts mehr aus.
- Das große Warnbanner verdeckt nichts, was sich antippen lässt, und schneidet keine Zeile an (`bannerOrt` und
  `bannerPlatz` in `typ/c.js`). Blätter aus Text rücken darunter zusammen: Listen, das Blatt der Störgeräte und die
  Figur in Zu Fuß ganz (`TEXTBLATT`, das Feld der Grafik beginnt dann tiefer), Kampf und Turret mit ihren Tabellen
  rechts vom Raketenwarner (`k.oben`). Über der reduzierten Kampfansicht liegt es auf der Kopfzeile des Blatts
  (`GEFECHT_KOPF` in `blatt/grafik.js`): Dort rückt nichts, und kein großer Wert wird verdeckt. Die berührbaren Stellen der Listen rücken mit (`legeListen`), ein Finger, der
  dabei auf einer Zeile liegt, löst nichts aus. Über einer gezeichneten Grafik (Flug, Quantum, Scan, Bergbau, Bergung,
  Tanken) liegt das Banner mittig in der Grafik, im Flug zwischen den Bändern für Höhe und Steigrate. Ein neues Blatt
  mit Text oder berührbaren Stellen in der Grafik gehört in `TEXTBLATT`.
- Das Todesbild liegt über dem Blatt (`todOrt`). Was verdeckt ist, ist nicht zu berühren: Unter dem Todesbild und
  unter einem Banner trifft ein Tipp nichts (`verdeckt` in `typ/c.js`, `decke` in `kern/roehre.js`).
- Mit der Sperre senden Tasten, Listenzeilen und Notausstieg nichts. Reiter, Blätter und Optionen bleiben frei.
- Die Tastatur sendet nie etwas: Pfeile wechseln Reiter und Blatt, M öffnet und schließt die Optionen. Das gilt auch
  mit der Option „Reiter schalten auch das Schiff um“, die sonst beim Tipp auf einen Reiter den passenden Modus
  sendet.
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
| `bild.cjs` | Standbilder mit von Hand gestellter Uhr, einzeln oder als Folge (`blaetter.json`: alle Blätter, `ereignisse.json`: Raketenalarm, Sprungabbruch, Sperre, ohne Fahrzeug, Laufschrift, Störung an einem Bauteil, Kulisse, Tod, Optionen, Flugschreiber). Schalter für Bildschirmgröße (auch hochkant), Sprache, Gütestufe, Bewegung reduzieren, Kulisse, Farbschema |
| `englisch.py` | englischer Durchlauf: meldet Unübersetztes, halb Übersetztes und Gekürztes |
| `bedienung.cjs` | Bedienprobe mit echtem Zeiger, quer und hochkant: ein Tipp eine Aktion, Halten, Sperre, Blattwechsel unter dem Finger, Tastatur, Reiter mit Moduswechsel, das große Banner auf jedem Blatt (nichts Berührbares darunter, Listenzeilen rücken mit), die Zeile „Soll merken“ des Vorflugchecks, Todesbild, der Knopf des Flugschreibers (öffnet auch mit Sperre, sendet nichts, unter dem offenen Fenster ist der Schirm nicht zu treffen) |
| `../flugschreiber/fenster.py` | der Flugschreiber in allen drei Ansichten mit echten Daten vom nachgebauten Spiel. Für Typ-79-C: Der gezeichnete Knopf öffnet das Fenster, Kurven und Ereignisse, Einblenden nach der Todesszene, Speichern, Optionen, Englisch, und dass sich auf dem Prüfstand (`window.PROBE`) nichts von selbst einblendet |
| `aufloesung.cjs` | Auswahl „Auflösung“ und „Grafik“ in den Optionen auf einem WQHD- und einem 4K-Bildschirm: Größe des Bilds, Knopf, Profil und die Zeile mit der Größe. Dazu die Kantenglättung: ab Werk aus, das Häkchen glättet nur das Bild des Gehäuses, es entsteht dabei genau einmal neu, und die Wahl steht im Profil |
| `teilbild.cjs` | Teilbild gleich Vollbild: lässt das Gerät malen wie im Betrieb und vergleicht nach jedem Bild Punkt für Punkt, ob die Zeichnung einem ganz neu gemalten Bild gleicht und ob auf der Grafikkarte dasselbe liegt. 25 Szenen mit Eingriffen (Tippen, Halten, Laufschrift, neuer Auftrag, Farbwechsel, Bewegung reduzieren, eine Warnschwelle der reduzierten Kampfansicht, ein Sprung im reduzierten Turret, „Soll merken“ und eine Grenze des Vorflugchecks). Einmal quer, einmal hochkant, einmal fein laufen lassen, nach jeder Änderung am Malen |
| `schirmbild.cjs` | der direkte Leseweg des Schirms (`matFein`) gegen den Weg über die verkleinerten Kopien: dasselbe Bild auf den Wert genau, quer, hochkant und in Full HD, mit Gegenprobe |
| `messen.cjs` | Leistung: Rechenarbeit je Sekunde Laufzeit in neun Szenen (seit 5.17.0 auch das Blatt „Übersicht“ der reduzierten Kampfansicht), getrennt nach Malen, Hochladen und 3D-Kette, dazu hochgeladene Bildpunkte, neu gerechnete Gehäuse, Mipmaps und Zeichenaufrufe. Greift nur von außen zu und läuft deshalb auch gegen ältere Fassungen (`--fps=60` für Fassungen vor 5.12.0). `--setze='{"ruhig":true}'` stellt Optionen für den Lauf, `--dauer=2` die gemessene Laufzeit in Sekunden (für Szenen mit Alarm) |
| `ruhe.cjs` | Ruhe: lässt das Gerät im Takt laufen wie im Betrieb, rechnet jedes übersprungene Bild trotzdem und vergleicht es Farbwert für Farbwert mit dem gezeigten. 49 Fälle (Krisseln in drei Stufen, jedes Blatt ohne Krisseln und Puls-Animation und mit „Bewegung reduzieren“, Alarm, Schaden am Schiffsbild, reduzierte Kampfansicht, Vorflugcheck am Boden, Tod, Aus- und Einschalten, Eingriffe), je mit Kontrolle. Zählt die gerechneten Bilder. Teil 2: die gewählte Bildrate an Bildschirmen mit 60 und 144 Hz. Einmal quer, einmal hochkant |
| `start.cjs` | Auswahl beim Start mit drei Karten in 15 Bildschirmgrößen und ihre Reihenfolge (seit 5.14.4: Typ-79-C, Leitstand, Klassisch), Wechsel der Ansicht aus den Optionen in beide Richtungen, entfernte Ansichten, Hinweis ohne WebGL, gedrehter Monitor, Hinweis auf kleinen Bildschirmen |
| `vorschau.py` | Vorschaubilder für die Auswahl beim Start, quer und hochkant |
| `kulisse.cjs` | die erfundenen Systemzeilen: jede Zeile deutsch und englisch gegen die Regeln (Kennung, verbotene und verwechselbare Wörter, Bauteile nur als Buchhaltung unter LOG, Zeichen, Breite hochkant), die Auswahl (ein Eintrag je Auftritt, keine frühe Wiederholung, zu Fuß nichts über Schiffstechnik), dazu das Verhalten quer und hochkant (matt, stumm, Block unter den echten Zeilen, echte Meldung, Tipp, Banner, Tod, Bewegung reduzieren, Schalter, anderes Format) und wie oft sie kommen |
| `farben.cjs` | die Farbschemata: jedes Schema gegen die Regeln (Rollen, Kontrast wie Türkis, Abstand zu Gelb und Rot, Unterschied zu den anderen), dazu am laufenden Gerät quer und hochkant: Auswahl in den Optionen, Umschalten, nur Farben des gewählten Schemas auf dem Schirm (die Figur unter „Zu Fuß“ ist ein fertig eingefärbtes Bild, ihre Farben liest die Prüfung vom Schirm ab), Profil, Rückfall auf Türkis |
| `../figur/figur.cjs` | die Figur unter „Zu Fuß“ in allen drei Ansichten. Für Typ-79-C quer und hochkant: Die Figur steht ganz im Feld der Grafik, Rot nur für ein schwer verletztes Körperteil (leuchtet einmal je Sekunde auf), Gelb für ein verletztes, das Lichtband bewegt nur die Figur, mit „Bewegung reduzieren“ steht alles still |
| `ton.cjs` | rechnet jeden Ton stumm aus und misst ihn (Pegel, Dauer, Schwerpunkt der Tonhöhe, Anteil über 2000 Hz); `--wav` schreibt alle Töne als Hörprobe in eine Datei |

Dazu `bridge/typ79_test.go`: Adressen, Auslieferung der Module samt ihrer Importe, Schriften, Vorschaubilder, Profil.

Für Prüfskripte gibt die Seite `window.TYP79` heraus (`engine`, `regie`, `W`, `DEMO`, `bereit`). `window.FILM` hält die
Uhr an: `engine.einzelbild(t)` zeichnet genau ein Bild zur Zeit `t`. `window.PROBE = { halt, guete }` startet ohne
eigene Bildschleife und mit fester Gütestufe, `PROBE.glatt` schaltet dabei die Kantenglättung ein, `window.SCHNELL`
überspringt die Wartezeiten des Einschaltens. Unter `PROBE` schweigt die Kulisse der Laufschrift,
`PROBE.kulisse = Saat` schaltet sie mit festem Zufall ein. Ebenso steht unter `PROBE` die Veränderung des Rumpfs in der
reduzierten Kampfansicht fest, auf null oder auf `PROBE.gang` (Prozentpunkte), weil sie an der echten Uhr hängt. Und
der Flugschreiber blendet sich unter `PROBE` nach dem Tod nicht von selbst ein (er liefe nach der Wanduhr, während
die Probe die Uhr des Geräts stellt, und läge dann über den Bildern), `PROBE.flug = true` lässt es zu. Mit `FILM` malt
das Gerät jedes Bild ganz neu, mit
`FILM.teilweise` trotz gestellter Uhr in Stücken wie im Betrieb.

Stolpersteine: Zwei Läufe im selben Profil stören einander, weil sich Seiten eines Profils gegenseitig neu laden. Die
Seite verbietet `eval`, Prüfskripte fügen deshalb Skripte ein (`addScriptTag`). Ohne Grafikkarte rechnet der Test-Browser
das Bild in Software, ein Durchlauf aller 30 Bilder in voller Größe dauert dann rund zehn Minuten.
`engine.bild(t)` rechnet zweimal zur selben Zeit nur einmal (Obergrenze der Bildrate). Die Seite hat ein eigenes
globales `MESS` (das Messprotokoll): Ein Prüfskript nimmt einen anderen Namen. Die Demo wechselt
den Raketenalarm von selbst: Für eine Messung oder ein Bild stellt `TYP79.DEMO.rakFest` ihn fest (0, 1, 2, `null` gibt
ihn wieder frei). Ebenso hält `TYP79.DEMO.trefferFest` (Sekunden seit Beginn) den Ablauf „Treffer von der Seite“ an
einer Stelle fest.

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
