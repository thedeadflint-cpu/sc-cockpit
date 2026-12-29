#!/usr/bin/env bash
# Die veröffentlichte Version prüft die Pakete der nächsten: Nähme ihre Update-Funktion sie an?
#
# Jedes SC Cockpit prüft vor einem Update den Herkunftsnachweis des neuen Pakets mit dem Stand, den es selbst mitbringt
# (Vertrauensdaten von Sigstore, erwarteter Ablauf, Zweig und Umgebung). Ändert sich daran oder an der Form der
# Bescheinigung etwas, kann das neue Programm seinen eigenen Nachweis anerkennen, während alle Programme bei den
# Nutzern ihn ablehnen. Dann käme niemand mehr per Klick auf die neue Version. Darum fragt „Version veröffentlichen“
# vor dem Veröffentlichen auch das Programm aus der bisher neuesten Version.
#
# Aufruf: bash .github/herkunft/vorversion_prueft.sh <neue Version> <neues Programm> <Paket> [<Paket> …]
# Das neue Programm ist das eben gebaute. Es prüft zuerst den Herkunftsnachweis der veröffentlichten Version: Nur ein
# Paket, das nachweislich aus „Version veröffentlichen“ stammt, wird hier ausgeführt.
#
# Ende 0: Die veröffentlichte Version nähme die Pakete an. Oder es gibt niemanden zu fragen: Es ist keine Version
#         veröffentlicht, sie hat keinen Herkunftsnachweis, oder ihr Programm prüft noch keinen.
# Ende 1: Die beiden Versionen erkennen einander nicht an, oder die Frage ließ sich nicht klären. Nichts veröffentlichen.
# Ist der Bruch gewollt, weil es nicht anders geht, steht die neue Version in .github/herkunft/bruch: Dann bleibt es bei
# einer Warnung (ENTWICKLUNG.md, „Das Programm prüft den Herkunftsnachweis“).
#
# Braucht gh (angemeldet, in Abläufen über GH_TOKEN), jq, tar, sha256sum und GITHUB_REPOSITORY.
# Probe ohne Netz: bash .github/herkunft/test_vorversion_prueft.sh
set -euo pipefail

[ $# -ge 3 ] || { echo "Aufruf: vorversion_prueft.sh <neue Version> <neues Programm> <Paket> [<Paket> …]" >&2; exit 64; }
neu=$1; programm=$2; shift 2
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY fehlt}"
[ -x "$programm" ] || { echo "::error::Das Programm $programm fehlt oder lässt sich nicht starten."; exit 1; }
hier="$(cd "$(dirname "$0")" && pwd)"
pause="${HERKUNFT_PAUSE:-10}"
arbeit=$(mktemp -d); trap 'rm -rf "$arbeit"' EXIT

# dreimal <Befehl …>: bis zu drei Versuche. Die Ausgabe des letzten steht in $arbeit/ausgabe, sein Fehlertext in $arbeit/fehler.
dreimal() {
  local versuch
  for versuch in 1 2 3; do
    if "$@" > "$arbeit/ausgabe" 2> "$arbeit/fehler"; then return 0; fi
    [ "$versuch" -eq 3 ] || sleep "$pause"
  done
  return 1
}
# gibt_es_nicht: Der letzte Versuch von dreimal endete mit „404“, GitHub hat das Gefragte also nicht.
gibt_es_nicht() { grep -q "HTTP 404" "$arbeit/fehler"; }
# bescheinigungen <Paket> <Zieldatei>: die Antwort von GitHub zu einem Paket, wie das Programm sie abfragt.
bescheinigungen() {
  local summe
  summe=$(sha256sum "$1" | cut -d' ' -f1)
  dreimal gh api "repos/$GITHUB_REPOSITORY/attestations/sha256:$summe?per_page=30&predicate_type=provenance" || return 1
  cp "$arbeit/ausgabe" "$2"
}
# bruch <Text>: Die Versionen erkennen einander nicht an. Ein Fehler, außer der Bruch ist für die neue Version angesagt:
# Dann steht ihre Nummer allein in einer Zeile der Datei (eine Zeile mit # davor zählt so von selbst nicht).
bruch() {
  if tr -d ' \t\r' 2> /dev/null < "${HERKUNFT_BRUCH:-$hier/bruch}" | grep -q -x -F "$neu"; then
    echo "::warning::$1 Für Version $neu ist das in .github/herkunft/bruch angesagt: Wer eine ältere Version hat, muss diese von Hand laden. Das gehört in die Änderungsliste."
    exit 0
  fi
  echo "::error::$1 Nichts veröffentlicht. Was zu tun ist: ENTWICKLUNG.md, „Das Programm prüft den Herkunftsnachweis“."
  exit 1
}

# 1. Welche Version haben die Nutzer?
if ! dreimal gh api "repos/$GITHUB_REPOSITORY/releases/latest"; then
  if gibt_es_nicht; then echo "In $GITHUB_REPOSITORY ist keine Version veröffentlicht. Niemand zu fragen."; exit 0; fi
  cat "$arbeit/fehler" >&2; echo "::error::Die neueste veröffentlichte Version ließ sich nicht abfragen. Nichts veröffentlicht."; exit 1
fi
cp "$arbeit/ausgabe" "$arbeit/version.json"
marke=$(jq -r .tag_name "$arbeit/version.json")
# Ihr Linux-Paket: Dessen Programm läuft hier. Für Windows gilt dasselbe, die Prüfung ist derselbe Quelltext.
nummer=$(jq -r '[.assets[] | select(.name | test("^SC-Cockpit-[0-9A-Za-z.-]+-Linux\\.tar\\.gz$")) | .id][0] // empty' "$arbeit/version.json")
[ -n "$nummer" ] || { echo "::error::Die veröffentlichte Version $marke hat kein Linux-Paket. Nichts veröffentlicht."; exit 1; }
mkdir "$arbeit/alt"; altpaket="$arbeit/alt/SC-Cockpit-${marke#v}-Linux.tar.gz"
if ! dreimal gh api -H "Accept: application/octet-stream" "repos/$GITHUB_REPOSITORY/releases/assets/$nummer"; then
  cat "$arbeit/fehler" >&2
  echo "::error::Das Linux-Paket der veröffentlichten Version $marke ließ sich nicht laden. Nichts veröffentlicht."; exit 1
fi
cp "$arbeit/ausgabe" "$altpaket"

# 2. Stammt ihr Paket nachweislich aus „Version veröffentlichen“? Sonst wird es nicht ausgeführt.
if ! bescheinigungen "$altpaket" "$arbeit/alt.json"; then
  if gibt_es_nicht; then echo "Die veröffentlichte Version $marke hat keinen Herkunftsnachweis. Ihr Programm wird nicht ausgeführt, niemand zu fragen."; exit 0; fi
  cat "$arbeit/fehler" >&2; echo "::error::Der Herkunftsnachweis der veröffentlichten Version $marke ließ sich nicht abfragen. Nichts veröffentlicht."; exit 1
fi
set +e; "$programm" -herkunft "$altpaket" -nachweis "$arbeit/alt.json"; ende=$?; set -e
case "$ende" in
  0) ;;
  1) bruch "Das neue Programm erkennt den Herkunftsnachweis der veröffentlichten Version $marke nicht an. Dann erkennt auch sie den der neuen nicht an." ;;
  *) echo "::error::Der Herkunftsnachweis der veröffentlichten Version $marke ließ sich nicht prüfen (Ende $ende). Nichts veröffentlicht."; exit 1 ;;
esac

# 3. Ihr Programm auspacken. Prüft es schon Herkunftsnachweise?
tar xzf "$altpaket" -C "$arbeit/alt"
alt=$(find "$arbeit/alt" -mindepth 2 -maxdepth 2 -type f -name sc-cockpit | head -1)
[ -n "$alt" ] && [ -x "$alt" ] || { echo "::error::Im Paket der veröffentlichten Version $marke steckt kein Programm. Nichts veröffentlicht."; exit 1; }
hilfe=$("$alt" -h 2>&1 || true)   # die Liste der Schalter
if [[ $hilfe != *"-herkunft"* ]]; then
  echo "Die veröffentlichte Version $marke prüft noch keinen Herkunftsnachweis. Niemand zu fragen."; exit 0
fi
echo "Veröffentlichte Version: $marke, ihr Programm meldet $("$alt" -version)"

# 4. Nähme es die neuen Pakete an?
for paket in "$@"; do
  name=$(basename "$paket")
  bescheinigungen "$paket" "$arbeit/neu.json" || { cat "$arbeit/fehler" >&2; echo "::error::Zu $name ließ sich bei GitHub keine Bescheinigung abfragen. Nichts veröffentlicht."; exit 1; }
  ende=2
  for versuch in 1 2 3; do
    set +e; "$alt" -herkunft "$paket" -nachweis "$arbeit/neu.json"; ende=$?; set -e
    [ "$ende" -eq 2 ] || break   # 2: Etwas ließ sich nicht laden, das kann beim nächsten Versuch anders sein
    [ "$versuch" -eq 3 ] || sleep "$pause"
  done
  case "$ende" in
    0) ;;
    1) bruch "Die veröffentlichte Version $marke würde $name ablehnen: Ihre Update-Funktion erkennt den Herkunftsnachweis nicht an." ;;
    *) echo "::error::Die veröffentlichte Version $marke konnte $name nicht prüfen (Ende $ende). Nichts veröffentlicht."; exit 1 ;;
  esac
done
echo "Die veröffentlichte Version $marke nähme die neuen Pakete an: $# Paket(e)."
