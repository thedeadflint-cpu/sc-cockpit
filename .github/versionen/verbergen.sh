#!/usr/bin/env bash
# Verbirgt alte Versionen auf GitHub oder holt sie zurück. Gestartet vom Workflow „Alte Versionen verbergen“.
#
#   verbergen.sh [--nur-pruefen] verbergen [vX.Y.Z]       alle veröffentlichten Versionen außer der neuesten, oder nur die eine
#   verbergen.sh [--nur-pruefen] zurueckholen [vX.Y.Z]    alle verborgenen Versionen, oder nur die eine
#
# „Verbergen“ stellt ein Release auf Entwurf zurück: Seite und Pakete sieht dann nur noch, wer ins Repository schreiben darf.
# Die Marke, der Quelltext dahinter und der Verlauf bleiben öffentlich. Die neueste Version bleibt immer stehen, denn nur
# nach ihr fragt die Update-Funktion (quelltext/bridge/update.go). Zurückgeholte Versionen werden nie zur neuesten erklärt.
# Braucht gh mit einem Token, das Inhalte schreiben darf (GH_TOKEN), und GITHUB_REPOSITORY (Besitzer/Name).
# Ende 0: alles in Ordnung. Ende 1: mindestens eine Version ließ sich nicht ändern. Ende 2: falscher Aufruf.
set -euo pipefail

nur_pruefen=0; aktion=""; tag=""
for a in "$@"; do
  case "$a" in
    --nur-pruefen) nur_pruefen=1 ;;
    verbergen|zurueckholen) if [ -n "$aktion" ]; then echo "FEHLER: Nur eine Aktion angeben." >&2; exit 2; fi; aktion="$a" ;;
    v*) if [ -n "$tag" ]; then echo "FEHLER: Nur eine Version angeben." >&2; exit 2; fi; tag="$a" ;;
    *) echo "FEHLER: Unbekannte Angabe „$a“." >&2; exit 2 ;;
  esac
done
if [ -z "$aktion" ]; then echo "FEHLER: Aktion fehlt (verbergen oder zurueckholen)." >&2; exit 2; fi
muster='^v[0-9]+\.[0-9]+\.[0-9]+$'
if [ -n "$tag" ] && ! [[ $tag =~ $muster ]]; then echo "FEHLER: „$tag“ ist kein Versionsname wie v5.9.0." >&2; exit 2; fi
repo="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY fehlt}"

# Alle Releases, eine Zeile je Release: Nummer, Marke, Entwurf (true/false). Entwürfe sieht nur ein Token mit Schreibrecht.
liste=""; seite=1
while :; do
  teil=$(gh api "repos/$repo/releases?per_page=100&page=$seite" --jq '.[] | [.id, .tag_name, .draft] | @tsv')
  [ -n "$teil" ] || break
  liste+="$teil"$'\n'; seite=$((seite + 1))
done
neueste=$(gh api "repos/$repo/releases/latest" --jq '.tag_name')
if ! [[ $neueste =~ $muster ]]; then echo "FEHLER: Die neueste Version ließ sich nicht bestimmen (Antwort: „$neueste“). Nichts geändert." >&2; exit 1; fi
echo "Neueste Version: $neueste. Sie bleibt, wie sie ist."

fehler=0; geaendert=0; gefunden=0
if [ "$aktion" = verbergen ] && [ "$tag" = "$neueste" ]; then
  echo "FEHLER $tag: Das ist die neueste Version. Ohne sie fände die Update-Funktion nichts mehr. Nichts geändert." >&2; exit 1
fi
while IFS=$'\t' read -r id name entwurf; do
  [ -n "$id" ] || continue
  [[ $name =~ $muster ]] || continue
  if [ -n "$tag" ] && [ "$name" != "$tag" ]; then continue; fi
  if [ "$aktion" = verbergen ]; then
    [ "$name" != "$neueste" ] || continue
    if [ "$entwurf" = true ]; then if [ -n "$tag" ]; then gefunden=1; echo "$name: ist schon verborgen, nichts zu tun."; fi; continue; fi
    gefunden=1
    if [ "$nur_pruefen" = 1 ]; then echo "$name: würde verborgen."; continue; fi
    if gh api -X PATCH "repos/$repo/releases/$id" -F draft=true --silent < /dev/null; then geaendert=$((geaendert + 1)); echo "$name: verborgen."
    else fehler=1; echo "FEHLER $name: GitHub hat die Änderung abgelehnt." >&2; fi
  else
    if [ "$entwurf" != true ]; then if [ -n "$tag" ]; then gefunden=1; echo "$name: ist öffentlich, nichts zu tun."; fi; continue; fi
    gefunden=1
    # Ein Entwurf ohne Marke bekäme beim Veröffentlichen eine neue Marke: Das wäre eine neue Version, kein Zurückholen.
    if ! gh api "repos/$repo/git/ref/tags/$name" --silent < /dev/null 2>/dev/null; then
      fehler=1; echo "FEHLER $name: Zu diesem Entwurf gibt es keine Marke. Das ist keine verborgene Version, nichts geändert." >&2; continue
    fi
    if [ "$nur_pruefen" = 1 ]; then echo "$name: würde zurückgeholt."; continue; fi
    if gh api -X PATCH "repos/$repo/releases/$id" -F draft=false -f make_latest=false --silent < /dev/null; then geaendert=$((geaendert + 1)); echo "$name: zurückgeholt."
    else fehler=1; echo "FEHLER $name: GitHub hat die Änderung abgelehnt." >&2; fi
  fi
done <<< "$liste"

if [ -n "$tag" ] && [ "$gefunden" = 0 ]; then echo "FEHLER $tag: Diese Version gibt es unter den Releases nicht." >&2; exit 1; fi
if [ "$gefunden" = 0 ]; then echo "Nichts zu tun."; fi
danach=$(gh api "repos/$repo/releases/latest" --jq '.tag_name')
if [ "$danach" != "$neueste" ]; then
  fehler=1; echo "FEHLER: Als neueste Version gilt jetzt $danach statt $neueste. Bitte unter Releases nachsehen." >&2
fi
if [ "$nur_pruefen" = 1 ]; then echo "Nur nachgesehen, nichts geändert."; else echo "Geändert: $geaendert."; fi
exit "$fehler"
