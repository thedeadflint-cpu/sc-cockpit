#!/usr/bin/env bash
# Alle JavaScript-Prüfungen, die weder Browser noch Spiel brauchen, nacheinander: bash pruefwerkzeug/regeln.sh
# Laufen bei jedem Push („Prüfen“) und vor jeder Version („Version veröffentlichen“). Braucht nur Node, rund 20 Sekunden.
# Ein neues Werkzeug ohne Browser gehört in die Liste. Fehlt es dort, endet das Skript mit einem Fehler.
set -euo pipefail
cd "$(dirname "$0")"
liste=(
  gefecht/gefecht.cjs
  schaden/schaden.cjs
  vorflug/vorflug.cjs
  entwarnung/entwarnung.cjs
  reise/reise.cjs
  flugschreiber/flugschreiber.cjs
  flugschreiber/gegenprobe.cjs
)
ordner=$(mktemp -d); trap 'rm -rf "$ordner"' EXIT
schlecht=0
# Werkzeuge mit Browser erkennt man am Wort „playwright“.
while IFS= read -r datei; do
  datei=${datei#./}
  if ! grep -q playwright "$datei" && [[ " ${liste[*]} " != *" $datei "* ]]; then
    echo "FEHLER: $datei braucht keinen Browser, steht aber nicht in der Liste von regeln.sh"; schlecht=1
  fi
done < <(find . -name '*.cjs' -not -path '*/node_modules/*' | sort)
for datei in "${liste[@]}"; do
  if node "$datei" > "$ordner/aus" 2>&1; then
    echo "in Ordnung: $datei: $(tail -n 1 "$ordner/aus")"
  else
    echo "FEHLER: $datei"; cat "$ordner/aus"; schlecht=1
  fi
done
exit "$schlecht"
