# SC Cockpit weiterentwickeln

| Ordner | Inhalt |
|---|---|
| `quelltext/bridge` | Programm (Go), für Windows und Linux |
| `quelltext/ui` | die drei Ansichten und die Auswahl beim Start, Wörterbuch `i18n`, Bauskript `build.py` |
| `quelltext/werkzeug` | Spieldaten erzeugen, fehlende Übersetzungen finden |
| `pruefwerkzeug` | nachgebautes Spiel und Testskripte, siehe `pruefwerkzeug/LIESMICH.md` |
| `lizenzen`, `*.md` | gehören ins fertige Paket |

## Ändern

1. Nach Änderungen in `quelltext/ui` immer `python3 quelltext/ui/build.py`. Die vier erzeugten Seiten in
   `quelltext/bridge/assets/ui` werden mit eingecheckt; bei einem Konflikt dort einfach neu bauen.
2. In `quelltext/bridge`: `go vet ./... && go test ./...`
3. Neue deutsche Texte brauchen einen Eintrag in `quelltext/ui/i18n`. Zwei Fallen: Einen Eintrag mit `{0#}` (nur
   Zahlen) findet `T` am fertig zusammengesetzten Text, `Tf` an der Vorlage mit `{0}` findet ihn nicht. Und GROSS
   geschriebene Texte erst übersetzen, dann groß schreiben: `T(text).toUpperCase()`.
4. Nach Änderungen am Datenstrom, am Trading oder an einer Ansicht: `python3 pruefwerkzeug/stabil/stabil.py`.
   Es prüft an jeder Ansicht, was seit 5.4 für lange Sitzungen gilt, siehe `pruefwerkzeug/stabil/LIESMICH.md`.

Patches gegen ein Paket passen im Hauptordner mit `git apply -p1`.

## Die drei Ansichten

| Ansicht | Quelle | Seite |
|---|---|---|
| Klassik | `ui/klassik/klassik.html` | `klassik.html` |
| MFD | `ui/src` | `index.html` |
| Leitstand | `ui/klassik/klassik.html` und `ui/leitstand` | `leitstand.html` |
| Auswahl beim Start | `ui/start/start.html` | `start.html` |

- Der Leitstand entsteht aus der klassischen Quelle. `build.py` setzt dort `LOOK` auf `"leitstand"`, tauscht die Farben
  nach `ui/leitstand/farben.json` und hängt `leitstand.css` und `leitstand.js` an.
- Seit 5.6 ist im Leitstand jeder Reiter ein festes Blatt (`leitstand.js`, Tabelle `SEITEN`). Ein Blatt hat links die
  Hauptanzeige (Kopf, Reiterleiste, Meldungen, Anlagenschema) und rechts Zeilen von Feldern. Ein Feld ist entweder
  gezeichnet (`riss`, `lage`, `polar`, `inst`, `quant`, `zust`, `konto`, `auf`, `schrift`) oder ein Fenster der klassischen
  Ansicht (`f:<Kennung>`). Fenster hängen in einer Hülle `.gw`, die so skaliert ist, dass ein rem des Fensters zehn Pixel
  des Blatts misst (`REM`, `passe`). Die klassischen Zeichenroutinen füllen sie unverändert, sie stehen in `MOUNTED`.
- Ein neues Fenster oder ein neuer Reiter der klassischen Ansicht (`VIEWS`, `TPL_H`, `TPL_Q`) erscheint im Leitstand nur
  auf schmalen Geräten von selbst (unter 640 Punkten zeigt er die Fenster untereinander). Für das Blatt trägst du das
  Fenster in `SEITEN` ein und prüfst, ob es in sein Feld passt (`leitstand55.py`, `pruefen_en.py`) und ob die
  Reiterleiste noch reicht. Ohne Eintrag in `SEITEN` zeigt der Reiter auch auf breiten Geräten die Fenster.
- Die Fenster „Fluginstrumente“, „Schilde und Schäden“, „Warnpanel und Energie“, „Ort und Gesetz“ und „Auftrag“ stehen
  auf keinem Blatt: Ihre Werte und Tasten zeigen Kopf, Meldungen, Anlagenschema, Instrumente, Zustand, Konto, Auftrag und
  die Tastenreihe. Die Karten „Gelandet. Wartung?“ und der Abwehrhinweis liegen über dem Blatt (`KARTEN`).
- Regeln des Blatts in `leitstand.css` gelten nicht in den Fenstern: allgemeine Selektoren wie `#ls button` tragen
  deshalb `:where(:not(.gw *))`. Was ein Fenster auf dem Blatt anders braucht, steht unter „Fenster als Felder des Blatts“.
- Raketen gehören seit 5.6 zu Kampf. Klassik und Leitstand zeigen das Fenster „Raketen“ in der Ansicht Kampf; in der
  MFD-Ansicht rücken im Raketenmodus die Seiten von Kampf um (`KAMPF_RAK` in `core.js`). Alte Angaben (`?view=missile`,
  festgehaltene Ansicht `RAK`) führen zu Kampf.
- Was nur eine der beiden betrifft, hängt in der klassischen Quelle an `LOOK` oder am Objekt `LS`.
- Gemeinsames gehört nach `ui/gemeinsam.js` (Profile, Sprache, Datenstrom, Warnung ohne Energie), damit die MFD-Ansicht
  es mitbekommt.
- Seit 5.6.1 stehen dort auch Regeln, die alle drei Ansichten teilen. `PLATZ.arbeit` sagt, ob ein Platz Bergbau
  oder Bergung ist: Der Modus des Platzes geht vor der Rolle Schütze, und ein Turm auf einem Schiff mit `caps`
  „mining“ zählt als Bergbau. `LEUCHTEN` gibt die Warnleuchten so zurück, wie die Ansichten sie zeigen: Hinweise und
  Störungen der Triebwerke gelten im NAV-Modus und im Quantensprung als unauffällig, dazu drei Sekunden danach.
  `LEUCHTEN.neu` läuft einmal je Datenpaket, `LEUCHTEN.meld` gibt die Warnleuchten zurück. Wer die Warnleuchten liest,
  nimmt `LEUCHTEN.meld` und nicht `annunciators` direkt. Eine weitere Regel dieser Art gehört ebenfalls dorthin. Den
  gelben Hinweis der Waffen schaltet das echte Spiel auch bei bereiten Waffen. Er bleibt trotzdem stehen, wie das
  Spiel ihn meldet: So hat es Basti am 24.12.2026 entschieden.
- Bergbau zeigt seit 5.6.1 nur Tasten, weil das Spiel weder Laser noch Gestein, Ladung oder Module meldet. Die Angaben
  `laser` und `lasers` in `schiffe.json` liest keine Ansicht mehr. Werte ab Werk gehören dort nicht wieder hin: Sie
  stimmen nicht, sobald der Spieler etwas anderes einbaut.
- Seit 5.7 zeigen die Schiffsansichten das geflogene Fahrzeug von oben. Das Spiel meldet nur den Klassennamen
  (`vehicle.state.className`), die Form kommt aus `ui/umrisse.json`. `build.py` prüft die Tabelle und setzt sie in
  `ui/umrisse.js` ein (Baustein `RISS`), der in allen drei Ansichten steckt. Wer ein Fahrzeug zeichnet, fragt
  `RISS.form(klasse)` und `RISS.zeichnung(form, cx, cy, lang, breit, kreis)`: Ohne Eintrag kommt `null` zurück, dann
  zeichnet jede Ansicht ihren allgemeinen Umriss wie bisher. Es zeichnen: `umriss`, `rissZeichne` und `lageZeichne` in
  `leitstand.js` (Felder `riss` und `lage`), `defV4` und `renderDoors` in `klassik.html`, die Seite `schild` in
  `src/pages1.js`.
- Die Tabelle hat einen Eintrag je Baureihe. Schlüssel ist der Anfang des Klassennamens, klein geschrieben und bis zu
  einem Unterstrich (`drak_cutlass` gilt für `DRAK_Cutlass_Black`, nicht für `drak_cutlassx`); der längste passende
  gewinnt. Ein Text als Wert verweist auf einen anderen Schlüssel (`"orig_350r": "orig_300i"`), ein leerer Text nimmt
  eine Variante aus, deren Form nicht zur Baureihe passt. Die Maße stehen im Kopf von `umrisse.js`: y von 0 (Bug) bis
  1000 (Heck), x ab der Mittellinie; `r` rechte Hälfte, `l` linke nur bei ungleichen Hälften, `t` abgesetzte Teile,
  `d` und `m` Linien. Die Zeichnung behält ihre eigenen Verhältnisse: Länge und Breite aus `schiffe.json` zählen teils
  anders (eingeklappte Flügel, Fahrwerk) und verzerrten sie nur.
- Ein neuer Umriss: eine Zeile in `umrisse.json`, dann `python3 quelltext/werkzeug/umrisse.py` (zählt, und meldet
  Schlüssel, die kein Fahrzeug der Schiffsdaten erreichen), `python3 quelltext/werkzeug/umrisse.py blatt.svg` (alle
  Zeichnungen auf einem Blatt zum Ansehen) und `pruefwerkzeug/home/claude/testing/umriss57.py`. Die Zeichnungen sind
  eigene Arbeit nach Augenmaß. Bilder, Renderings oder Modelle aus dem Spiel oder von Dritten kommen nicht ins
  Repository, auch nicht als Vorlage oder Zwischenstand, und nichts wird maschinell abgepaust (`lizenzen/UMRISSE.txt`).
- `RISS.zonen` legt die Bereiche der Anlagen für „Schilde und Schäden“ in den Umriss. Sie werden an der Kontur
  beschnitten, deshalb richten sie sich nach der Strecke, auf der der Rumpf die Mittellinie deckt, und zwei von ihnen
  (Radar, Waffen) nach der Fläche, die nach dem Beschneiden bleibt. `umriss57.py` misst das für jede Zeichnung nach.
- Seit 5.8 haben Schiffe mit Quantum-Störgerät (Snare, Dampener) oder EMP eine eigene Anzeige. Welche das sind und was
  ihre Geräte ab Werk leisten, steht in `schiffe.json` (Felder `qig` und `emp`). `werkzeug/daten_bauen.py` liest beides
  aus den Spieldaten; mit `--geraete` trägt es nur diese zwei Felder in die vorhandene Tabelle ein und lässt alles andere
  stehen. Werte ab Werk sind hier vertretbar, anders als beim Bergbau: Die Plätze sind fest verbaut. Nur die zwei EMP der
  Sabre Raven lassen sich umrüsten (`fest: false`), die Anzeige sagt das dazu. Das Spiel meldet für diese Geräte nichts
  und lässt sie nicht schalten: kein Feld der Telemetrie, keine auslösbare Aktion.
- Die Logik steht in `ui/gemeinsam.js` und gilt für alle drei Ansichten. `GERAET.von(schiff)` gibt die Geräte des
  besetzten Schiffs zurück oder `null`, dazu Namen, Werte ab Werk (`werte`), die Reichweiten für die Zeichnung, was das
  Spiel rundherum meldet (`live`: Flugmodus, Quantumantrieb, Waffen-Energie, Waffenruhezone) und die Liste „Vor dem
  Auslösen“ (`vorher`). `UHR` ist die eigene Uhr je Gerät: Der Spieler tippt an, wenn er im Spiel lädt, auslöst oder
  abschaltet, die Uhr zählt Ladezeit, Entladen und Abklingen ab Werk herunter. Sie sendet nichts an das Spiel und
  schreibt nichts ins Profil; ihr Stand liegt in `sessionStorage` und gilt für dieses Schiff und diese Sitzung des
  Browsers. Was das Spiel nicht meldet, steht als „Selbst prüfen“ da und wird nicht geraten.
- `QWARN` (ebenfalls `gemeinsam.js`) erkennt zwei Dinge am eigenen Quantumantrieb, für die das Spiel kein Signal hat.
  Abbruch: Der Zustand verlässt `TRAVELING`, obwohl nach der letzten Meldung noch mindestens fünf Sekunden und 50 km
  offen waren. Die Ursache ist nicht unterscheidbar (Snare, Hindernis, eigener Abbruch im Spiel), darum heißt der Banner
  „Quantensprung abgebrochen“ mit dem Zusatz „Mögliche Interdiction“. NAV hängt: Der Flugmodus steht auf NAV, der
  Antrieb ist an und frei, `masterMode.spooled` wird aber deutlich länger nicht wahr, als der Antrieb zum Spulen braucht
  (`qspool` aus den Schiffsdaten); oder der Spieler hat von hier aus NAV gewählt und der Modus ändert sich nicht. Dass ein
  Dampener den Modus so festhält, ist eine Annahme und am echten Spiel nicht geprüft. Jede Ansicht ruft `QWARN.neu`
  einmal je echtem Datenpaket (nicht für fortgerechnete), meldet eigene Tasten mit `QWARN.gesendet` und `QWARN.wirkte`
  (ein Abbruch kurz nach einer eigenen Taste bleibt ohne Warnung) und zeigt nur, was `QWARN` zurückgibt. Beide Warnungen
  haben in allen drei Ansichten einen Schalter im Abschnitt „Hinweise“ und sind ab Werk an. Der Ton zum Banner
  (`ALARMTON.sprung`) folgt dem Schalter für die Warntöne.
- Wo die Anzeige steht. Klassik: Fenster `idev` in Kampf. In den Vorlagen steht dafür statt der 0 ein `"g"` (Fenster
  nur auf Geräteschiffen, dort anfangs an) und bei den Raketen ein `"ng"` (anfangs an, nur auf Geräteschiffen anfangs
  aus); `isVis` und `visWahl` werten das aus, eine eigene Wahl des Spielers geht vor. Leitstand: Reiter `inter` hinter
  Kampf (`SEITEN.inter` mit den Feldern `geraet`, `ringe`, `uhr`, `check`). `LS.leiste` blendet ihn nur ein, solange man
  in einem solchen Schiff sitzt, und benennt ihn nach dem Gerät („Interdiction“ oder „EMP“). „Auto“ wechselt nie
  dorthin, weil das Spiel keinen Modus dafür meldet; eine gespeicherte Wahl gilt ohne Gerät als „Auto“ (`modus()`) und
  wird dabei nicht überschrieben. Im Anlagenschema trägt der Abgang Q9 (`res`) das Gerät mit dem Stand der eigenen Uhr,
  auf anderen Schiffen bleibt er Reserve. MFD: Seite `inter` (`src/pages1.js`), `pagesFor` setzt sie in Kampf an die
  zweite Stelle, solange `ST.ger` wahr ist. Eine Seite kann ihre Überschrift mit `kopf` je Schiff bestimmen.
- Zum Ansehen ohne Spiel kennt die Demo aller drei Ansichten `?schiff=<Klassenname>` (etwa `rsi_mantis`),
  `?abbruch` (der Sprung endet vorzeitig) und `?navsperre` (NAV wird nicht bereit). Der Leitstand öffnet den Reiter mit
  `?view=inter`. Geprüft wird das mit `pruefwerkzeug/home/claude/testing/geraete58.py`.
- Die Optionen haben in allen Ansichten dieselben Abschnitte in derselben Reihenfolge: Profil, Sprache, Ansicht,
  Fenster (MFD: Anzeigen), Anordnung, Automatischer Wechsel, Darstellung, Hinweise, Verbindung und Demo, Programm,
  Discord, Updates, Info. Ein neuer Schalter kommt in allen dreien in denselben Abschnitt.
- Die Vorschaubilder der Auswahl (`bridge/assets/ui/v`) zeigen die Demo jeder Ansicht. Ändert sich das Aussehen einer
  Ansicht oder die Versionsnummer, erzeugt `pruefwerkzeug/home/claude/testing/vorschau.py` sie neu.
- Die festen Adressen `/klassik`, `/mfd` und `/leitstand` merken ihre Ansicht im Profil über `PROF.merkeAnsicht`, und nur
  wenn die Seite geöffnet wurde, nicht wenn sie neu lädt. Schriebe eine Seite bei jedem Laden ins Profil, lüden sich zwei
  Geräte desselben Profils mit verschiedenen Ansichten endlos gegenseitig neu (`pruefwerkzeug/stabil/stabil.py`, Teil
  `geraete`). Dasselbe gilt für alles andere, was eine Seite beim Laden von sich aus ins Profil schreibt.
- Keine Ansicht sendet von selbst einen Befehl an das Spiel: eine Aktion je Tipp, Gefährliches nur mit Halten.
- Bedienprüfungen: `pruefwerkzeug/tmp/t52/leitstand55.py` (Leitstand), `start55.py` (Auswahl), dazu die älteren für MFD und
  Klassik. Welche es gibt und was sie brauchen, steht in `pruefwerkzeug/LIESMICH.md`.

## Neue Version veröffentlichen

1. In `CHANGELOG.md` oben einen Abschnitt für die neue Version anlegen, etwa `## 5.5`, und abschließen. Er wird zum Text der Version auf GitHub.
2. `python3 quelltext/werkzeug/version.py 5.5.0` setzt die Nummer an allen Stellen. Einchecken, nach `main` bringen.
3. Auf GitHub unter Actions „Version veröffentlichen“ starten. Das prüft, baut beide Pakete und legt Marke und Release an.

Ab dann bietet jedes SC Cockpit ab 5.4 die Version an. `./paket.sh` baut dieselben Pakete zum Ausprobieren nach `dist/`.

Paketnamen, Ordnername darin und die Marke `v5.4.0` sind mit `quelltext/bridge/update.go` verabredet. Eine Version, die den
Schalter `-version` oder `/api/info` verliert, ließe sich nicht mehr per Update einspielen.

## Frühere Stände

| Version | Commit |
|---|---|
| 5.2.0 | cf900e0 |
| 5.2.1 | 9da4ca9 |
| 5.3.0 Windows | 1946c96 |
| 5.3.0 Linux | 2ae30d8 |

## Nie einchecken

`sc-cockpit.json` (Passphrase, Netzschlüssel, Discord-Zugang), `discord-token.json`, `profile.json`, `handel.json`, `inventar.json`, Protokolle und echte `Game.log`-Dateien.
Die üblichen Namen sperrt `.gitignore`. Die Passphrase im Prüfwerkzeug gehört zum nachgebauten Spiel.
