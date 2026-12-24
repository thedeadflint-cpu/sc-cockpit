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
3. Neue deutsche Texte brauchen einen Eintrag in `quelltext/ui/i18n`.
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
  gezeichnet (`riss`, `polar`, `inst`, `quant`, `zust`, `konto`, `auf`, `schrift`) oder ein Fenster der klassischen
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
