#!/usr/bin/env bash
# Setzt die Marke einer veröffentlichten Version auf den Commit von main, der denselben Inhalt hat.
#
# Wozu: Führt jemand einen Pull Request über den Knopf auf GitHub zusammen, trägt der Commit die echte E-Mail-Adresse des
# Kontos. Wird main danach durch einen inhaltsgleichen Commit ersetzt (ENTWICKLUNG.md, „Marke umsetzen“) und war die
# Version da schon veröffentlicht, zeigt ihre Marke weiter auf den ersetzten Commit. Dieses Skript holt sie auf main zurück.
#
# Aufruf:  umsetzen.sh [--nur-pruefen] [--von <Repository>] [Marke …]
#   ohne Marke   alle Versionsmarken (vX.Y.Z)
#   --von        Name oder Adresse des Repositorys, Vorgabe origin
#   --nur-pruefen  nur nachsehen und sagen, was geschähe
#
# Je Marke:
#   - Liegt ihr Commit auf main, bleibt sie, wie sie ist.
#   - Sonst sucht das Skript auf main den Commit mit genau demselben Inhalt (derselbe Baum). Gibt es mehrere, zählt der
#     mit denselben Eltern. Findet es keinen oder bleibt es mehrdeutig, ändert es nichts und meldet einen Fehler.
#   - Es setzt die Marke um und sieht nach, dass sie angekommen ist. Zeigt die Marke im Repository inzwischen woandershin
#     als beim Nachsehen, lehnt das Repository die Änderung ab.
# Das Release der Version und seine Pakete bleiben unberührt: Sie hängen am Namen der Marke, nicht am Commit.
# Ende mit 1, wenn eine Marke nicht umgesetzt werden konnte, mit 2 bei einem falschen Aufruf.
set -euo pipefail

nur=0; von=origin; marken=()
while [ $# -gt 0 ]; do
  case "$1" in
    --nur-pruefen) nur=1 ;;
    --von) shift; von="${1:?--von braucht den Namen oder die Adresse eines Repositorys}" ;;
    -*) echo "Unbekannter Schalter: $1" >&2; exit 2 ;;
    *) marken+=("$1") ;;
  esac
  shift
done
muster='^v[0-9]+\.[0-9]+\.[0-9]+$'
for n in ${marken[@]+"${marken[@]}"}; do
  if ! [[ $n =~ $muster ]]; then echo "„$n“ ist keine Versionsmarke. Erwartet wird etwa v5.9.0." >&2; exit 2; fi
done
if [ "$(git rev-parse --is-shallow-repository)" != false ]; then
  echo "Dieses Skript braucht den ganzen Verlauf, kein flaches Abbild (in GitHub Actions: fetch-depth: 0)." >&2; exit 2
fi

# Den Stand des Repositorys in einen eigenen Namensraum holen: So zählt, was dort steht, nicht was hier zufällig liegt.
R=refs/umsetzen
aufraeumen() { git for-each-ref --format='%(refname)' "$R/" | while read -r r; do git update-ref -d "$r"; done; }
trap aufraeumen EXIT
aufraeumen
git fetch --quiet --no-tags "$von" "+refs/heads/main:$R/main" "+refs/tags/*:$R/marken/*"
main=$(git rev-parse "$R/main")
if [ ${#marken[@]} -eq 0 ]; then
  mapfile -t marken < <(git for-each-ref --format='%(refname:strip=3)' "$R/marken/" | grep -E "$muster" | sort -V || true)
fi

fehler=0; zeilen=()
melde() { zeilen+=("$1"); echo "$1"; }
kurz() { printf '%s' "${1:0:7}"; }
eltern() { git rev-parse "$1^@"; }

for n in ${marken[@]+"${marken[@]}"}; do
  ref="$R/marken/$n"
  if ! git rev-parse -q --verify "$ref" >/dev/null; then
    melde "FEHLER $n: Diese Marke gibt es im Repository nicht."; fehler=1; continue
  fi
  if [ "$(git cat-file -t "$ref")" != commit ]; then
    melde "FEHLER $n: Die Marke trägt einen eigenen Text (annotiert). Dieses Skript setzt nur einfache Marken um."; fehler=1; continue
  fi
  alt=$(git rev-parse "$ref")
  if git merge-base --is-ancestor "$alt" "$main"; then
    melde "$n: liegt auf main ($(kurz "$alt")), nichts zu tun."; continue
  fi
  baum=$(git rev-parse "$alt^{tree}")
  mapfile -t gleich < <(git log --format='%H %T' "$main" | awk -v b="$baum" '$2 == b { print $1 }')
  neu=""
  if [ ${#gleich[@]} -eq 1 ]; then
    neu=${gleich[0]}
  elif [ ${#gleich[@]} -gt 1 ]; then
    soll=$(eltern "$alt"); treffer=()
    for c in "${gleich[@]}"; do
      if [ "$(eltern "$c")" = "$soll" ]; then treffer+=("$c"); fi
    done
    if [ ${#treffer[@]} -eq 1 ]; then neu=${treffer[0]}; fi
  fi
  if [ -z "$neu" ]; then
    if [ ${#gleich[@]} -eq 0 ]; then
      melde "FEHLER $n: Die Marke zeigt auf $(kurz "$alt"), und auf main gibt es keinen Commit mit demselben Inhalt. Nichts geändert."
    else
      melde "FEHLER $n: Auf main haben ${#gleich[@]} Commits denselben Inhalt wie $(kurz "$alt"), und nicht genau einer hat dieselben Eltern. Nichts geändert."
    fi
    fehler=1; continue
  fi
  if [ "$nur" = 1 ]; then
    melde "$n: würde von $(kurz "$alt") auf $(kurz "$neu") umgesetzt. Nur geprüft, nichts geändert."; continue
  fi
  if ! git push --quiet --force-with-lease="refs/tags/$n:$alt" "$von" "$neu:refs/tags/$n"; then
    melde "FEHLER $n: Das Repository hat die Änderung abgelehnt. Die Marke ist unverändert."; fehler=1; continue
  fi
  ist=$(git ls-remote "$von" "refs/tags/$n" | cut -f1)
  if [ "$ist" = "$neu" ]; then
    melde "$n: umgesetzt von $(kurz "$alt") auf $(kurz "$neu"). Inhalt gleich, Release und Pakete unberührt."
  else
    melde "FEHLER $n: Nach dem Umsetzen zeigt die Marke auf $(kurz "${ist:-nichts}") statt auf $(kurz "$neu")."; fehler=1
  fi
done
if [ ${#marken[@]} -eq 0 ]; then melde "Keine Versionsmarke gefunden."; fi

if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  { echo "### Marke umsetzen"; echo; for z in ${zeilen[@]+"${zeilen[@]}"}; do echo "- $z"; done; } >> "$GITHUB_STEP_SUMMARY"
fi
exit $fehler
