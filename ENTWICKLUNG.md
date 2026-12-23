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

- Der Leitstand ist die klassische Ansicht mit anderem Stil und einem zusätzlichen Reiter. `build.py` setzt dafür in der
  klassischen Quelle `LOOK` auf `"leitstand"`, tauscht die Farben nach `ui/leitstand/farben.json` und hängt
  `leitstand.css` und `leitstand.js` an. Ein neues Fenster oder ein neuer Reiter in der klassischen Ansicht (`VIEWS`,
  `TPL_H`, `TPL_Q`) erscheint damit von selbst im Leitstand. Prüfe danach, ob die Reiterleiste des Blatts noch passt.
- Was nur eine der beiden betrifft, hängt in der klassischen Quelle an `LOOK` oder am Objekt `LS`.
- Gemeinsames gehört nach `ui/gemeinsam.js` (Profile, Sprache, Datenstrom, Warnung ohne Energie), damit die MFD-Ansicht
  es mitbekommt.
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
