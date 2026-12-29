#!/usr/bin/env bash
# Das Programm prüft den Herkunftsnachweis von Paketen so, wie es seine Update-Funktion tut (Aufruf „-herkunft“,
# quelltext/bridge/herkunft_laden.go). Die Abläufe „Version veröffentlichen“ und „Prüfen“ rufen dieses Skript auf.
#
# Aufruf: bash .github/herkunft/programm_prueft.sh [--mild] <Programm> <Paket> [<Paket> …]
#         bash .github/herkunft/programm_prueft.sh [--mild] --neueste <Programm>
# Mit --neueste lädt das Skript die Pakete der neuesten veröffentlichten Version und prüft sie. Ist keine Version
# veröffentlicht (so in einer Kopie des Repositorys), endet es ohne Prüfung mit 0.
#
# Drei Wege je Paket:
#   1. Die Antwort von GitHub, wie sie heute kommt: Die Bescheinigung steht in der Antwort. Dazu die Gegenprobe:
#      Dasselbe Paket mit einem Byte mehr muss das Programm ablehnen.
#   2. Dieselbe Antwort ohne die Bescheinigung darin: Das Programm lädt sie von der Adresse, die GitHub nennt. So
#      antwortet GitHub ab der Schnittstellenversion 2026-03-10, und nach dem Ende der Version 2022-11-28 nur noch so.
#   3. Ganz aus dem Netz und ohne Anmeldung, wie bei jedem Nutzer.
# Weg 1 muss bestehen. Bei Weg 2 und 3 scheitert der Lauf, wenn das Programm den Nachweis ablehnt (Ende 1). Lässt sich
# nur etwas nicht laden (Ende 2), bleibt es bei einer Warnung. Mit --mild sind Weg 2 und 3 immer nur Warnungen: So
# ruft „Version veröffentlichen“ das Skript auf, denn die Programme bei den Nutzern gehen heute Weg 1.
#
# Braucht gh (angemeldet, in Abläufen über GH_TOKEN), jq, curl, sha256sum und GITHUB_REPOSITORY.
# Probe ohne Netz: bash .github/herkunft/test_programm_prueft.sh
set -euo pipefail

aufruf() { echo "Aufruf: programm_prueft.sh [--mild] <Programm> <Paket> [<Paket> …] oder programm_prueft.sh [--mild] --neueste <Programm>" >&2; exit 64; }
mild=""; neueste=""
while [ $# -gt 0 ]; do
  case "$1" in
    --mild) mild=ja; shift ;;
    --neueste) neueste=ja; shift ;;
    -*) echo "Unbekannter Schalter: $1" >&2; aufruf ;;
    *) break ;;
  esac
done
[ $# -ge 1 ] || aufruf
programm=$1; shift
if [ -n "$neueste" ]; then [ $# -eq 0 ] || aufruf; else [ $# -ge 1 ] || aufruf; fi
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY fehlt}"
[ -x "$programm" ] || { echo "::error::Das Programm $programm fehlt oder lässt sich nicht starten."; exit 1; }
pause="${HERKUNFT_PAUSE:-10}"
arbeit=$(mktemp -d); trap 'rm -rf "$arbeit"' EXIT

if [ -n "$neueste" ]; then
  if ! gh api "repos/$GITHUB_REPOSITORY/releases/latest" > "$arbeit/version.json" 2> "$arbeit/fehler"; then
    if grep -q "HTTP 404" "$arbeit/fehler"; then
      echo "In $GITHUB_REPOSITORY ist keine Version veröffentlicht. Nichts zu prüfen."; exit 0
    fi
    cat "$arbeit/fehler" >&2
    echo "::error::Die neueste veröffentlichte Version ließ sich nicht abfragen."; exit 1
  fi
  marke=$(jq -r .tag_name "$arbeit/version.json")
  mkdir "$arbeit/pakete"
  # Die Pakete einzeln über die Schnittstelle laden. Als Dateiname gilt nur, was wie ein Paket heißt.
  while IFS=$'\t' read -r nummer name; do
    gh api -H "Accept: application/octet-stream" "repos/$GITHUB_REPOSITORY/releases/assets/$nummer" > "$arbeit/pakete/$name"
  done < <(jq -r '.assets[] | select(.name | test("^SC-Cockpit-[0-9A-Za-z.-]+$")) | [.id, .name] | @tsv' "$arbeit/version.json")
  set -- "$arbeit/pakete"/*
  [ -f "$1" ] || { echo "::error::Die Version $marke hat keine Pakete."; exit 1; }
  echo "Neueste veröffentlichte Version: $marke"
fi
echo "Programm: $programm, Version $("$programm" -version)"

schlecht=0
# weg <Name des Wegs> <Paket> [weitere Angaben für das Programm]: ein Weg, der nur mit Ende 1 zählt (siehe oben).
weg() {
  local wie=$1 ende; shift
  set +e; "$programm" -herkunft "$@"; ende=$?; set -e
  case "$ende" in
    0) echo "$wie: bestätigt." ;;
    2) echo "::warning::$wie: nicht prüfbar, etwas ließ sich nicht laden ($(basename "$1"))." ;;
    *) if [ -n "$mild" ]; then
         echo "::warning::$wie: Das Programm lehnt den Nachweis von $(basename "$1") ab (Ende $ende)."
       else
         echo "::error::$wie: Das Programm lehnt den Nachweis von $(basename "$1") ab (Ende $ende)."; schlecht=$((schlecht + 1))
       fi ;;
  esac
}

for paket in "$@"; do
  name=$(basename "$paket"); summe=$(sha256sum "$paket" | cut -d' ' -f1)
  echo "== $name (sha256:$summe)"

  # Weg 1: die Antwort, wie GitHub sie heute gibt. Dieselbe Abfrage stellt das Programm (holeNachweise).
  antwort="$arbeit/antwort.json"; geholt=""
  for versuch in 1 2 3; do
    if gh api "repos/$GITHUB_REPOSITORY/attestations/sha256:$summe?per_page=30&predicate_type=provenance" > "$antwort" 2> "$arbeit/fehler"; then geholt=ja; break; fi
    echo "Versuch $versuch, die Bescheinigungen zu holen, ohne Erfolg: $(cat "$arbeit/fehler")"
    [ "$versuch" -eq 3 ] || sleep "$pause"
  done
  [ -n "$geholt" ] || { echo "::error::Zu $name ließ sich bei GitHub keine Bescheinigung abfragen."; exit 1; }
  if ! "$programm" -herkunft "$paket" -nachweis "$antwort"; then
    echo "::error::Das Programm erkennt den Herkunftsnachweis von $name nicht an. Seine Update-Funktion würde dieses Paket ablehnen."; exit 1
  fi

  # Gegenprobe: Ein Byte mehr, und derselbe Nachweis darf nicht mehr gelten. Die Kopie liegt abseits der Pakete.
  mkdir -p "$arbeit/anders"; cp "$paket" "$arbeit/anders/$name"; printf 'x' >> "$arbeit/anders/$name"
  set +e; "$programm" -herkunft "$arbeit/anders/$name" -nachweis "$antwort" > "$arbeit/ausgabe" 2>&1; ende=$?; set -e
  rm -f "$arbeit/anders/$name"
  if [ "$ende" -ne 1 ]; then
    cat "$arbeit/ausgabe"
    echo "::error::Gegenprobe: Das Programm hat ein verändertes Paket nicht abgelehnt (Ende $ende, erwartet 1)."; exit 1
  fi
  echo "Gegenprobe: Das veränderte Paket lehnt das Programm ab."

  # Weg 2: ohne die Bescheinigung in der Antwort. Das Programm muss sie von der genannten Adresse laden und auspacken.
  jq '.attestations |= map(del(.bundle))' "$antwort" > "$arbeit/adresse.json"
  weg "Von der Adresse der Bescheinigung" "$paket" -nachweis "$arbeit/adresse.json"

  # Weg 3: ohne Anmeldung. GitHub zählt solche Anfragen je Netzadresse, und die Rechner der Abläufe teilen sich Adressen:
  # Ist das Kontingent dort gerade aufgebraucht, sagt der Weg nichts aus und entfällt.
  rest=$(curl -sS -m 20 "${GITHUB_API_URL:-https://api.github.com}/rate_limit" 2> /dev/null | jq -r '.resources.core.remaining // empty' 2> /dev/null || true)
  if ! [[ $rest =~ ^[0-9]+$ ]]; then
    echo "::warning::Ohne Anmeldung: Das Kontingent ließ sich nicht abfragen. Dieser Weg entfällt ($name)."
  elif [ "$rest" -lt 5 ]; then
    echo "Ohne Anmeldung: GitHub nimmt von der Adresse dieses Rechners gerade keine Anfragen ohne Anmeldung an (Rest $rest). Dieser Weg entfällt."
  else
    weg "Ohne Anmeldung aus dem Netz" "$paket"
  fi
done

if [ "$schlecht" -gt 0 ]; then echo "$schlecht Prüfung(en) nicht bestanden."; exit 1; fi
echo "Das Programm erkennt den Herkunftsnachweis an: $# Paket(e)."
