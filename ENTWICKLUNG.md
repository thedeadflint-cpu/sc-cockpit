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

Patches gegen ein Paket passen im Hauptordner mit `git apply -p1`.

## Nie einchecken

`sc-cockpit.json` (Passphrase, Netzschlüssel), `profile.json`, `handel.json`, Protokolle und echte `Game.log`-Dateien.
Die üblichen Namen sperrt `.gitignore`. Die Passphrase im Prüfwerkzeug gehört zum nachgebauten Spiel.
