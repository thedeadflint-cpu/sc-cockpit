# Version 2: Typ 79

Typ-79-A und Typ-79-C sind die zweite Fassung der Oberfläche. Sie laufen im selben Programm wie Klassik und Leitstand
(Version 1), sind aber getrennt gebaut: eine eigene Seite, eigene Module, eine eigene Grafik-Engine auf three.js
(WebGL 2). Gemeinsam haben beide Fassungen nur, was das Programm ausliefert, und den gemeinsamen Teil der Seite:
Profil, Sprache, Datenstrom, Trading, Inventar, Discord, AFK-Erinnerung, Updates (`ui/gemeinsam.js` und die Module daneben).

| Gerät | Adresse | Was man sieht |
|---|---|---|
| Typ-79-A | `/typ79a` | eine grüne Bildröhre, rechts daneben das Bedienfeld mit Meldeleuchten und Tasten |
| Typ-79-C | `/typ79c` | Flachschirm: acht Fenster in Türkis, bedient wird auf dem Schirm |

Beide zeigen denselben Inhalt: zwölf Reiter (Auto, Flug, Kampf, Turret, Scan, Bergbau, Bergung, Tanken, Quantum,
Zu Fuß, Trading, Inventar) mit zusammen 24 Blättern, je Blatt acht Schnellbefehle.

Typ-79-B (ein Brückenpult mit vier Bildröhren) gab es nur in 5.9.0. Basti hat es am 27.12.2026 zusammen mit der
MFD-Ansicht streichen lassen. Die Adresse `/typ79b` leitet seitdem zur Auswahl beim Start.

## Ordner

| Datei | Aufgabe |
|---|---|
| `typ79.html`, `typ79.css` | die Seite. `build.py` setzt den gemeinsamen Teil ein, wie bei den anderen Ansichten |
| `haupt.js` | Startprogramm: Gerät bestimmen, Engine starten, Schriften und Tabellen laden, verdrahten, Tastatur |
| `kern/engine.js` | Szene, Kamera, Nachbearbeitung (Überstrahlen, Farbsäume, Randabschattung, Korn), Gütestufen, Zeiger |
| `kern/roehre.js`, `kern/shader.js` | Bildröhre: Zeichnung (Canvas) wird zur Textur, der Shader macht daraus Leuchtstoff hinter Glas |
| `kern/zeichner.js` | Zeichenhilfen für die Schirme: Text mit Sperrung, Kästen, Laufschrift (Fernschreiber), Herzlinie, Übersetzung (`U`, `G`) |
| `kern/bauteile.js` | Gehäuse, Blenden, Tasten, Meldeleuchten als 3D-Körper |
| `kern/draht.js` | Drahtgitter- und Vektorgrafik: Himmelskörper, Schiff, Bahnbild, Sprungtunnel, Sternkarte |
| `daten/modell.js` | macht aus einem Datenpaket des Spiels die Werte `W`, die alle Geräte lesen |
| `daten/demo.js` | Demo: Datenpakete in der Form des Spiels, ohne Spiel |
| `blatt/blaetter.js` | Inhalt jedes Reiters, einmal für alle Geräte: Blätter, Messwerte, Balken, Tasten, Listen |
| `blatt/grafik.js` | Grafiken der Blätter, die auf allen Geräten gleich aufgebaut sind |
| `regie.js` | hält den Stand der Anzeige `V` aktuell und führt die Abläufe: Einschalten, Laufschrift, Warnungen, Tod, Senden |
| `typ/basis.js` | gemeinsamer Unterbau der Geräte: Grafik des Blatts, Banner, Todesbild, Halten |
| `typ/a.js`, `typ/c.js` | die beiden Geräte. Geladen wird nur das gewählte |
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
- Das Programm liefert `/typ79a` und `/typ79c` mit derselben Seite aus und die Module unter
  `/v2/<Version>/<Pfad>.js` (`web.go`). Die Versionsnummer im Pfad sorgt dafür, dass nach einem Update niemand alte
  Module aus dem Zwischenspeicher bekommt: Zur laufenden Version gehörende Pfade dürfen dauerhaft gespeichert werden, alle
  anderen nicht.
- Die Seite braucht das Programm. Einen Betrieb aus der Datei heraus wie bei den anderen Ansichten gibt es nicht, weil
  Browser Module nur von einem Server laden.
- Eine neue Fassung von three.js: die zwei Dateien und `LICENSE` in `bridge/assets/v2/lib` ersetzen, die Prüfsummen in
  `build.py` und in `lib/LIESMICH.md` nachtragen, den Lizenztext in `lizenzen/` abgleichen, danach alle Geräte am Bild
  ansehen.

## Wie ein Bild entsteht

- Die Bühne misst 1600 × 900 Einheiten und wird in das Fenster eingepasst. Hochkant zeigt die Seite nur einen Hinweis.
- Jeder Schirm ist eine gewöhnliche Zeichnung (Canvas 2D) in logischen Bildpunkten. Die Engine legt sie als Textur auf
  die Röhre, der Shader fügt Nachleuchten, Zeilenraster, Wölbung, Rauschen und Störungen hinzu, die Nachbearbeitung das
  Überstrahlen. Dunkle Schrift auf leuchtenden Feldern braucht deshalb einen Strich (`fett`), sonst überstrahlt sie.
- Gehäuse, Tasten und Leuchten sind 3D-Körper. Berührbare Stellen meldet ein Gerät als Ziele an (`engine.ziele`, auf
  einem Schirm als Fläche der Röhre). Die Engine trifft sie mit einem Strahl vom Zeiger.
- Gütestufen (`GUETE` in `engine.js`): hoch, mittel, sparsam. Sie unterscheiden sich in Auflösung, Kantenglättung,
  Stufen des Überstrahlens und Bildrate. „Automatisch“ beginnt mit „hoch“ und stellt sich eine Stufe sparsamer, wenn die
  Bildrate vier Sekunden lang unter 62 Prozent des Solls bleibt. Die erreichte Stufe steht im Profil (`gueteMerk`).
- „Bewegung reduzieren“ (Schalter in den Optionen oder die Einstellung des Betriebssystems, `RUHIG`): kein Flackern,
  kein Zusammenfallen der Röhre, die Laufschrift steht sofort, Sprungtunnel und Suchstrahl stehen still. Die Kamera
  steht immer fest: Das frühere Mitschwenken mit der Maus ist auf Bastis Wunsch seit 5.9.1 entfernt.
- Blinken und Flackern: Alles, was blinkt, blinkt höchstens einmal je Sekunde (`blink`, Meldeleuchten, Schreibzeiger).
  Das Flackern beim Tod (`flackerTief` in `roehre.js`) bricht höchstens zweimal je Sekunde ein, auf allen Röhren im
  selben Takt. Die Grenze schützt lichtempfindliche Menschen (üblicher Richtwert: höchstens drei Wechsel je Sekunde
  auf großen Flächen, bei Rot besonders streng) und soll nicht gelockert werden.

## Inhalt, Stand der Anzeige, Werte

- `W` (`daten/modell.js`) sind die Werte des Spiels. Was das Spiel nicht meldet, ist `null` und erscheint als Strich.
  Hier wird nichts geschätzt. Ohne Daten (`W.ok` falsch) zeigen die Geräte „N/V“ und den Zustand der Verbindung.
- Ein Blatt (`blatt/blaetter.js`) beschreibt, was ein Reiter zeigt: Name, Grafik, Messwerte, Balken, acht Tasten, bei
  Listen die Zeilen. Der Kopf der Datei erklärt die Felder. Jedes Gerät malt dasselbe Blatt auf seine Art; nur „Lage“
  (Flug) und „Bahn“ (Quantum) zeichnet jedes Gerät selbst, alle anderen Grafiken stehen in `blatt/grafik.js`.
- `V` ist der Stand der Anzeige, den die Regie zehnmal je Sekunde aus `W`, dem Blatt und den Einstellungen bildet. Ein
  Gerät malt nur `V`. Rückmeldungen laufen über `rufe(was, k)` zur Regie (`vomGeraet`).
- Einstellungen der Version 2 stehen im Profil unter `t79` (`VORGABE` in `regie.js`).
- Trading und Inventar kommen aus den gemeinsamen Modulen (`HD`, `INV`): Die Blätter zeigen deren Listen, ein Tipp auf
  eine Zeile öffnet denselben Dialog wie in den anderen Ansichten.

## Regeln

- Keine Ansicht sendet von selbst einen Befehl an das Spiel. Gesendet wird nur in `Regie.sende`, und nur aus einem Tipp
  des Spielers: eine Aktion je Tipp. Notausstieg, Schleudersitz und „Fracht abwerfen“ lösen erst aus, wenn die Taste
  gehalten wurde (`halten` am Blatt, die Dauer misst das Gerät auf der Uhr der Engine).
- Wechselt unter einer gedrückten Taste das Blatt, löst sie nichts mehr aus.
- Mit der Sperre senden Tasten, Listenzeilen und Notausstieg nichts. Reiter, Blätter und Optionen bleiben frei.
- Die Tastatur sendet nie etwas: Pfeile wechseln Reiter und Blatt, M öffnet die Optionen. Das gilt auch mit der Option
  „Reiter schalten auch das Schiff um“, die sonst beim Tipp auf einen Reiter den passenden Modus sendet.
- Gelb und Rot sind Warnfarben und stehen für nichts anderes. Geblinkt wird höchstens einmal je Sekunde.
- Kleine Zahlen am Rand sind echte Werte (Paketfolge, Sitzung, Datum). Was nur Zeichnung ist, heißt „Schema“.
- Alle Formen sind eigene Zeichnungen. Bilder, Namen, Logos oder Modelle aus dem Spiel, aus Filmen oder von Dritten
  kommen nicht ins Repository, auch nicht als Vorlage.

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
Mehr dazu in `ui/i18n/LIESMICH.md`.

## Prüfen

Alles liegt in `pruefwerkzeug/typ79` und läuft mit Node und Playwright gegen das laufende Programm, zum Beispiel
`sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc`. Aufruf mit `NODE_PATH=$(npm root -g)`.

| Werkzeug | Was es tut |
|---|---|
| `bild.cjs` | Standbilder mit von Hand gestellter Uhr, einzeln oder als Folge (`blaetter.json`: alle 24 Blätter, `ereignisse.json`: Raketenalarm, Sprungabbruch, Sperre, Laufschrift, Tod, Optionen). Schalter für Sprache, Gütestufe, Bewegung reduzieren |
| `englisch.py` | englischer Durchlauf aller Geräte: meldet Unübersetztes, halb Übersetztes und Gekürztes |
| `bedienung.cjs` | Bedienprobe mit echtem Zeiger je Gerät: ein Tipp eine Aktion, Halten, Sperre, Blattwechsel unter dem Finger, Tastatur, Reiter mit Moduswechsel |
| `start.cjs` | Auswahl beim Start in 15 Bildschirmgrößen (zwei Reihen, eine Reihe, Liste), Wechsel der Ansicht aus den Optionen in beide Richtungen, entfernte Ansichten, Hinweis ohne WebGL und im Hochformat |
| `vorschau.py` | Vorschaubilder der beiden Geräte für die Auswahl beim Start |
| `ton.cjs` | rechnet jeden Ton stumm aus und misst ihn (Pegel, Dauer, Schwerpunkt der Tonhöhe, Anteil über 2000 Hz); `--wav` schreibt alle Töne als Hörprobe in eine Datei |

Dazu `bridge/typ79_test.go`: Adressen, Auslieferung der Module samt ihrer Importe, Schriften, Vorschaubilder, Profil.

Für Prüfskripte gibt die Seite `window.TYP79` heraus (`engine`, `regie`, `W`, `DEMO`, `bereit`). `window.FILM` hält die
Uhr an: `engine.einzelbild(t)` zeichnet genau ein Bild zur Zeit `t`. `window.PROBE = { halt, guete }` startet ohne
eigene Bildschleife und mit fester Gütestufe, `window.SCHNELL` überspringt die Wartezeiten des Einschaltens.

Stolpersteine: Zwei Läufe im selben Profil stören einander, weil sich Seiten eines Profils gegenseitig neu laden. Die
Seite verbietet `eval`, Prüfskripte fügen deshalb Skripte ein (`addScriptTag`). Ohne Grafikkarte rechnet der Test-Browser
das Bild in Software, ein Durchlauf aller 37 Bilder eines Geräts dauert dann rund zehn Minuten.

## Was Version 2 nicht hat

- die Karte „Gelandet. Wartung?“ und die freie Anordnung von Fenstern,
- eine Bedienung für Screenreader: Das Bild ist eine Zeichnung, die Tastatur kennt nur Reiter, Blätter und Optionen,
- ein Hochformat.

Geprüft ist Version 2 im Test-Browser mit den Beispieldaten der Demo und ohne Grafikkarte. Mit dem echten Spiel hat
bisher nur Basti sie gesehen (Typ-79-C am 27.12.2026, die Anzeige stimmte). Nicht geprüft sind Befehle an das echte
Spiel (der Weg über `/api/aktion` ist derselbe wie in Version 1), die Leistung auf echten Grafikkarten und Windows.
