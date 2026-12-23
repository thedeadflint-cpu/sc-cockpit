# SC Cockpit weiterentwickeln

| Ordner | Inhalt |
|---|---|
| `quelltext/bridge` | Programm (Go), für Windows und Linux |
| `quelltext/ui` | beide Ansichten, Wörterbuch `i18n`, Bauskript `build.py` |
| `quelltext/werkzeug` | Spieldaten erzeugen, fehlende Übersetzungen finden |
| `pruefwerkzeug` | nachgebautes Spiel und Testskripte, siehe `pruefwerkzeug/LIESMICH.md` |
| `lizenzen`, `*.md` | gehören ins fertige Paket |

## Ändern

1. Nach Änderungen in `quelltext/ui` immer `python3 quelltext/ui/build.py`. Die beiden erzeugten Seiten in
   `quelltext/bridge/assets/ui` werden mit eingecheckt; bei einem Konflikt dort einfach neu bauen.
2. In `quelltext/bridge`: `go vet ./... && go test ./...`
3. Neue deutsche Texte brauchen einen Eintrag in `quelltext/ui/i18n`.
4. Nach Änderungen am Datenstrom, am Trading oder an einer Ansicht: `python3 pruefwerkzeug/stabil/stabil.py`.
   Es prüft an jeder Ansicht, was seit 5.4 für lange Sitzungen gilt, siehe `pruefwerkzeug/stabil/LIESMICH.md`.

Patches gegen ein Paket passen im Hauptordner mit `git apply -p1`.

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

`sc-cockpit.json` (Passphrase, Netzschlüssel, Discord-Zugang), `discord-token.json`, `profile.json`, `handel.json`, Protokolle und echte `Game.log`-Dateien.
Die üblichen Namen sperrt `.gitignore`. Die Passphrase im Prüfwerkzeug gehört zum nachgebauten Spiel.
