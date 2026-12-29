#!/usr/bin/env bash
# Probe für vorversion_prueft.sh ohne Netz: bash .github/herkunft/test_vorversion_prueft.sh
# Nachgebaut sind gh und beide Programme, das neue und das aus der veröffentlichten Version (es steckt wie das echte in
# einem Paket, das der Nachbau von gh „lädt“). Beide urteilen nicht selbst, sie enden, wie der Fall es vorgibt: Die
# Probe gilt dem Skript, also wann nichts veröffentlicht wird, wann niemand zu fragen ist und was ein angesagter Bruch ändert.
set -euo pipefail
hier="$(cd "$(dirname "$0")" && pwd)"
skript="$hier/vorversion_prueft.sh"
ordner=$(mktemp -d); trap 'rm -rf "$ordner"' EXIT
mkdir "$ordner/bin" "$ordner/dist" "$ordner/bau"

cat > "$ordner/bin/gh" <<'GH'
#!/usr/bin/env bash
# Nachbau von gh. $NEUESTE: Marke, „404“ oder „kaputt“. $ALTPAKET: „da“, „fehlt“ (nicht ladbar), „keins“ (die Version hat
# kein Linux-Paket) oder „leer“ (Paket ohne Programm).
# $ALT_NACHWEIS und $NEU_NACHWEIS: „da“, „fehlt“ (404) oder „kaputt“, für das Paket der veröffentlichten Version und die neuen.
set -euo pipefail
echo "gh $*" >> "$AUFRUFE"
case "$1 $2" in
  "api repos/x/y/releases/latest")
    case "$NEUESTE" in
      404) echo "gh: Not Found (HTTP 404)" >&2; exit 1 ;;
      kaputt) echo "gh: Server Error (HTTP 502)" >&2; exit 1 ;;
    esac
    v=${NEUESTE#v}; linux="{\"id\":22,\"name\":\"SC-Cockpit-$v-Linux.tar.gz\"},"
    [ "$ALTPAKET" != keins ] || linux=""
    echo "{\"tag_name\":\"$NEUESTE\",\"assets\":[{\"id\":21,\"name\":\"SC-Cockpit-$v.zip\"},$linux{\"id\":23,\"name\":\"SC-Cockpit-x-Linux.tar.gz.sig\"}]}" ;;
  "api -H")
    [ "$3 $4" = "Accept: application/octet-stream repos/x/y/releases/assets/22" ] || { echo "gh-Nachbau: unerwartet: $*" >&2; exit 64; }
    [ "$ALTPAKET" != fehlt ] || { echo "gh: Server Error (HTTP 502)" >&2; exit 1; }
    v=${NEUESTE#v}; rm -rf "$BAU/SC-Cockpit-$v"; mkdir -p "$BAU/SC-Cockpit-$v"
    [ "$ALTPAKET" = leer ] || cp "$ALTPROGRAMM" "$BAU/SC-Cockpit-$v/sc-cockpit"
    echo "Anleitung" > "$BAU/SC-Cockpit-$v/LIESMICH.md"
    tar czf "$BAU/paket.tar.gz" -C "$BAU" "SC-Cockpit-$v"
    sha256sum "$BAU/paket.tar.gz" | cut -d' ' -f1 > "$ALTSUMME"
    cat "$BAU/paket.tar.gz" ;;
  "api repos/x/y/attestations/sha256:"*)
    summe=${2#repos/x/y/attestations/sha256:}; summe=${summe%%\?*}
    if [ "$summe" = "$(cat "$ALTSUMME" 2> /dev/null)" ]; then wie=$ALT_NACHWEIS; else wie=$NEU_NACHWEIS; fi
    case "$wie" in
      fehlt) echo "gh: Not Found (HTTP 404)" >&2; exit 1 ;;
      kaputt) echo "gh: Server Error (HTTP 502)" >&2; exit 1 ;;
    esac
    echo "{\"attestations\":[{\"bundle\":{\"zu\":\"$summe\"}}]}" ;;
  *) echo "gh-Nachbau: unbekannt: $*" >&2; exit 64 ;;
esac
GH
# Das neue Programm: wird nur nach dem Paket der veröffentlichten Version gefragt.
cat > "$ordner/neu" <<'NEU'
#!/usr/bin/env bash
set -euo pipefail
[ "$1 $3" = "-herkunft -nachweis" ] || exit 64
summe=$(sha256sum "$2" | cut -d' ' -f1)
grep -q "\"zu\":\"$summe\"" "$4" || { echo "neu: falsche Antwort für $2" >> "$AUFRUFE"; exit 64; }
echo "neu $(basename "$2")" >> "$AUFRUFE"
exit "${ENDE_NEU:-0}"
NEU
# Das Programm der veröffentlichten Version. $ALT_KANN=nein: kennt den Schalter -herkunft noch nicht.
# $ALT_ERST_ZWEI: so viele Aufrufe enden mit 2 (nicht prüfbar), danach gilt $ENDE_ALT.
cat > "$ordner/alt" <<'ALT'
#!/usr/bin/env bash
set -euo pipefail
case "$1" in
  -version) echo 9.9.8; exit 0 ;;
  -h) echo "Usage of sc-cockpit:" >&2; echo "  -version" >&2; [ "${ALT_KANN:-ja}" = nein ] || echo "  -herkunft string" >&2; exit 0 ;;
  -herkunft)
    [ "${ALT_KANN:-ja}" = ja ] || { echo "flag provided but not defined: -herkunft" >&2; exit 2; }
    [ "$3" = -nachweis ] || exit 64
    summe=$(sha256sum "$2" | cut -d' ' -f1)
    grep -q "\"zu\":\"$summe\"" "$4" || { echo "alt: falsche Antwort für $2" >> "$AUFRUFE"; exit 64; }
    echo "alt $(basename "$2")" >> "$AUFRUFE"
    n=$(cat "$ZAEHLER" 2> /dev/null || echo 0); echo $((n + 1)) > "$ZAEHLER"
    [ "$n" -ge "${ALT_ERST_ZWEI:-0}" ] || exit 2
    exit "${ENDE_ALT:-0}" ;;
  *) exit 64 ;;
esac
ALT
chmod +x "$ordner/bin/gh" "$ordner/neu" "$ordner/alt"
printf 'Windows-Paket' > "$ordner/dist/SC-Cockpit-9.9.9.zip"
printf 'Linux-Paket' > "$ordner/dist/SC-Cockpit-9.9.9-Linux.tar.gz"
beide=("$ordner/dist/SC-Cockpit-9.9.9-Linux.tar.gz" "$ordner/dist/SC-Cockpit-9.9.9.zip")
export PATH="$ordner/bin:$PATH" GITHUB_REPOSITORY=x/y AUFRUFE="$ordner/aufrufe.log" ZAEHLER="$ordner/zaehler" HERKUNFT_PAUSE=0
export BAU="$ordner/bau" ALTPROGRAMM="$ordner/alt" ALTSUMME="$ordner/altsumme" HERKUNFT_BRUCH="$ordner/bruch"

punkte=0; schlecht=0
pruefe() { punkte=$((punkte + 1)); if [ "$2" = "$3" ]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   ist:  $2"; echo "   soll: $3"; fi; }
enthaelt() { punkte=$((punkte + 1)); if [[ $2 == *"$3"* ]]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   Ausgabe: $2"; echo "   erwartet darin: $3"; fi; }
ohne() { punkte=$((punkte + 1)); if [[ $2 != *"$3"* ]]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   Ausgabe: $2"; echo "   darf nicht enthalten: $3"; fi; }
# lauf [<Angaben …>]: ohne Angaben der übliche Aufruf. Setzt $aus, $ende, $rufe und $programme (nur die Aufrufe der Programme).
lauf() {
  [ $# -gt 0 ] || set -- 9.9.9 "$ordner/neu" "${beide[@]}"
  rm -f "$AUFRUFE" "$ZAEHLER" "$ALTSUMME"; : > "$AUFRUFE"
  set +e; aus=$(bash "$skript" "$@" 2>&1); ende=$?; set -e
  rufe=$(cat "$AUFRUFE"); programme=$(grep -E '^(neu|alt) ' "$AUFRUFE" | tr '\n' ';' || true)
}
vorgabe() { export NEUESTE=v9.9.8 ALTPAKET=da ALT_NACHWEIS=da NEU_NACHWEIS=da; unset ENDE_NEU ENDE_ALT ALT_KANN ALT_ERST_ZWEI; : > "$HERKUNFT_BRUCH"; }
gut="neu SC-Cockpit-9.9.8-Linux.tar.gz;alt SC-Cockpit-9.9.9-Linux.tar.gz;alt SC-Cockpit-9.9.9.zip;"

# 1. Alles in Ordnung: erst bürgt das neue Programm für das alte Paket, dann prüft das alte Programm die neuen.
vorgabe; lauf
pruefe "alles gut: Ende" "$ende" 0
enthaelt "alles gut: Schlusszeile" "$aus" "Die veröffentlichte Version v9.9.8 nähme die neuen Pakete an: 2 Paket(e)."
enthaelt "alles gut: nennt, was das alte Programm meldet" "$aus" "Veröffentlichte Version: v9.9.8, ihr Programm meldet 9.9.8"
pruefe "alles gut: Reihenfolge der Programme" "$programme" "$gut"
ohne "alles gut: keine Warnung" "$aus" "::warning::"
ohne "alles gut: kein Fehler" "$aus" "::error::"
ohne "alles gut: keine falsche Antwort gereicht" "$rufe" "falsche Antwort"
enthaelt "alles gut: fragt wie das Programm" "$rufe" "?per_page=30&predicate_type=provenance"

# 2. Niemand zu fragen: keine Version veröffentlicht, kein Nachweis, oder das alte Programm prüft noch keinen.
vorgabe; export NEUESTE=404; lauf
pruefe "keine Version: Ende" "$ende" 0
enthaelt "keine Version: sagt es" "$aus" "In x/y ist keine Version veröffentlicht. Niemand zu fragen."
pruefe "keine Version: kein Programm gefragt" "$programme" ""
ohne "keine Version: nichts geladen" "$rufe" "gh api -H"
vorgabe; export ALT_NACHWEIS=fehlt; lauf
pruefe "alte Version ohne Nachweis: Ende" "$ende" 0
enthaelt "alte Version ohne Nachweis: sagt es" "$aus" "Die veröffentlichte Version v9.9.8 hat keinen Herkunftsnachweis. Ihr Programm wird nicht ausgeführt"
pruefe "alte Version ohne Nachweis: kein Programm gefragt, das alte nicht ausgeführt" "$programme" ""
vorgabe; export ALT_KANN=nein; lauf
pruefe "altes Programm kennt die Prüfung nicht: Ende" "$ende" 0
enthaelt "altes Programm kennt die Prüfung nicht: sagt es" "$aus" "Die veröffentlichte Version v9.9.8 prüft noch keinen Herkunftsnachweis. Niemand zu fragen."
pruefe "altes Programm kennt die Prüfung nicht: nur das neue gefragt" "$programme" "neu SC-Cockpit-9.9.8-Linux.tar.gz;"

# 3. Das neue Programm erkennt die veröffentlichte Version nicht an: Bruch. Das alte Programm wird dann nicht ausgeführt.
vorgabe; export ENDE_NEU=1; lauf
pruefe "neu lehnt alt ab: Ende" "$ende" 1
enthaelt "neu lehnt alt ab: Fehler" "$aus" "::error::Das neue Programm erkennt den Herkunftsnachweis der veröffentlichten Version v9.9.8 nicht an."
enthaelt "neu lehnt alt ab: nichts veröffentlicht, Verweis" "$aus" "Nichts veröffentlicht. Was zu tun ist: ENTWICKLUNG.md"
pruefe "neu lehnt alt ab: das alte Programm nicht ausgeführt" "$programme" "neu SC-Cockpit-9.9.8-Linux.tar.gz;"
echo "9.9.9" > "$HERKUNFT_BRUCH"; lauf
pruefe "neu lehnt alt ab, Bruch angesagt: Ende" "$ende" 0
enthaelt "neu lehnt alt ab, Bruch angesagt: Warnung" "$aus" "::warning::Das neue Programm erkennt den Herkunftsnachweis der veröffentlichten Version v9.9.8 nicht an."
enthaelt "neu lehnt alt ab, Bruch angesagt: sagt, was folgt" "$aus" "Für Version 9.9.9 ist das in .github/herkunft/bruch angesagt"
ohne "neu lehnt alt ab, Bruch angesagt: kein Fehler" "$aus" "::error::"
# Nicht prüfbar ist kein Bruch: Dann hilft auch die Ansage nicht.
vorgabe; export ENDE_NEU=2; echo "9.9.9" > "$HERKUNFT_BRUCH"; lauf
pruefe "neu kann alt nicht prüfen: Ende" "$ende" 1
enthaelt "neu kann alt nicht prüfen: Fehler" "$aus" "::error::Der Herkunftsnachweis der veröffentlichten Version v9.9.8 ließ sich nicht prüfen (Ende 2)."
pruefe "neu kann alt nicht prüfen: das alte Programm nicht ausgeführt" "$programme" "neu SC-Cockpit-9.9.8-Linux.tar.gz;"

# 4. Die veröffentlichte Version würde die neue ablehnen: Bruch, außer er ist für genau diese Version angesagt.
vorgabe; export ENDE_ALT=1; lauf
pruefe "alt lehnt neu ab: Ende" "$ende" 1
enthaelt "alt lehnt neu ab: Fehler" "$aus" "::error::Die veröffentlichte Version v9.9.8 würde SC-Cockpit-9.9.9-Linux.tar.gz ablehnen"
pruefe "alt lehnt neu ab: nach dem ersten Paket Schluss" "$programme" "neu SC-Cockpit-9.9.8-Linux.tar.gz;alt SC-Cockpit-9.9.9-Linux.tar.gz;"
for inhalt in "9.9.7" "# 9.9.9" "  # 9.9.9" "v9.9.9" "9.9.90" "19.9.9" ""; do
  printf '%s\n' "$inhalt" > "$HERKUNFT_BRUCH"; lauf
  pruefe "alt lehnt neu ab, in der Datei steht „$inhalt“: Ende" "$ende" 1
done
rm -f "$HERKUNFT_BRUCH"; lauf
pruefe "alt lehnt neu ab, Datei fehlt: Ende" "$ende" 1
for inhalt in "9.9.9" $'# Kopf\n9.9.7\n  9.9.9  ' $'9.9.9\r'; do
  printf '%s\n' "$inhalt" > "$HERKUNFT_BRUCH"; lauf
  pruefe "alt lehnt neu ab, Bruch angesagt („$(tr -d '\r' <<< "$inhalt" | tr '\n' '|')“): Ende" "$ende" 0
  enthaelt "alt lehnt neu ab, Bruch angesagt: Warnung" "$aus" "::warning::Die veröffentlichte Version v9.9.8 würde SC-Cockpit-9.9.9-Linux.tar.gz ablehnen"
done
# Die Ansage gilt nur für die genannte Version.
vorgabe; export ENDE_ALT=1; echo "9.9.9" > "$HERKUNFT_BRUCH"
printf 'Linux-Paket' > "$ordner/dist/SC-Cockpit-9.9.10-Linux.tar.gz"
lauf 9.9.10 "$ordner/neu" "$ordner/dist/SC-Cockpit-9.9.10-Linux.tar.gz"; rm "$ordner/dist/SC-Cockpit-9.9.10-Linux.tar.gz"
pruefe "Ansage für 9.9.9, veröffentlicht wird 9.9.10: Ende" "$ende" 1

# 5. Nicht prüfbar (Ende 2): drei Versuche. Klappt keiner, wird nichts veröffentlicht, auch mit Ansage.
vorgabe; export ALT_ERST_ZWEI=2; lauf "9.9.9" "$ordner/neu" "${beide[@]:0:1}"
pruefe "alt beim dritten Versuch: Ende" "$ende" 0
pruefe "alt beim dritten Versuch: drei Aufrufe" "$(grep -c '^alt ' <<< "$rufe")" 3
vorgabe; export ALT_ERST_ZWEI=99; echo "9.9.9" > "$HERKUNFT_BRUCH"; lauf
pruefe "alt kann nie prüfen: Ende" "$ende" 1
enthaelt "alt kann nie prüfen: Fehler" "$aus" "::error::Die veröffentlichte Version v9.9.8 konnte SC-Cockpit-9.9.9-Linux.tar.gz nicht prüfen (Ende 2)."
pruefe "alt kann nie prüfen: drei Aufrufe" "$(grep -c '^alt ' <<< "$rufe")" 3
vorgabe; export ENDE_ALT=139; lauf
pruefe "alt stürzt ab: Ende" "$ende" 1
enthaelt "alt stürzt ab: Fehler" "$aus" "nicht prüfen (Ende 139)"

# 6. Was sich nicht laden lässt, hält das Veröffentlichen an.
vorgabe; export NEUESTE=kaputt; lauf
pruefe "neueste nicht abfragbar: Ende" "$ende" 1
enthaelt "neueste nicht abfragbar: Fehler" "$aus" "::error::Die neueste veröffentlichte Version ließ sich nicht abfragen."
pruefe "neueste nicht abfragbar: drei Versuche" "$(grep -c 'releases/latest' <<< "$rufe")" 3
vorgabe; export ALTPAKET=fehlt; lauf
pruefe "altes Paket nicht ladbar: Ende" "$ende" 1
enthaelt "altes Paket nicht ladbar: Fehler" "$aus" "::error::Das Linux-Paket der veröffentlichten Version v9.9.8 ließ sich nicht laden."
pruefe "altes Paket nicht ladbar: drei Versuche" "$(grep -c '^gh api -H' <<< "$rufe")" 3
vorgabe; export ALTPAKET=keins; lauf
pruefe "veröffentlichte Version ohne Linux-Paket: Ende" "$ende" 1
enthaelt "veröffentlichte Version ohne Linux-Paket: Fehler" "$aus" "::error::Die veröffentlichte Version v9.9.8 hat kein Linux-Paket."
vorgabe; export ALT_NACHWEIS=kaputt; lauf
pruefe "alter Nachweis nicht abfragbar: Ende" "$ende" 1
enthaelt "alter Nachweis nicht abfragbar: Fehler" "$aus" "::error::Der Herkunftsnachweis der veröffentlichten Version v9.9.8 ließ sich nicht abfragen."
pruefe "alter Nachweis nicht abfragbar: kein Programm gefragt" "$programme" ""
for wie in fehlt kaputt; do
  vorgabe; export NEU_NACHWEIS=$wie; lauf
  pruefe "neuer Nachweis $wie: Ende" "$ende" 1
  enthaelt "neuer Nachweis $wie: Fehler" "$aus" "::error::Zu SC-Cockpit-9.9.9-Linux.tar.gz ließ sich bei GitHub keine Bescheinigung abfragen."
done
vorgabe; export ALTPAKET=leer; lauf
pruefe "altes Paket ohne Programm: Ende" "$ende" 1
enthaelt "altes Paket ohne Programm: Fehler" "$aus" "::error::Im Paket der veröffentlichten Version v9.9.8 steckt kein Programm."

# 7. Falsche Aufrufe und fehlende Angaben.
vorgabe
lauf 9.9.9 "$ordner/neu"; pruefe "ohne Paket: Ende" "$ende" 64
lauf 9.9.9; pruefe "ohne Programm: Ende" "$ende" 64
pruefe "falsche Aufrufe: keine Abfrage" "$(wc -l < "$AUFRUFE")" 0
lauf 9.9.9 "$ordner/gibt-es-nicht" "${beide[@]}"; pruefe "Programm fehlt: Ende" "$ende" 1
enthaelt "Programm fehlt: sagt es" "$aus" "fehlt oder lässt sich nicht starten"
set +e; aus=$(env -u GITHUB_REPOSITORY bash "$skript" 9.9.9 "$ordner/neu" "${beide[@]}" 2>&1); ende=$?; set -e
pruefe "ohne GITHUB_REPOSITORY: Ende ungleich 0" "$([ "$ende" -ne 0 ] && echo ja)" ja
enthaelt "ohne GITHUB_REPOSITORY: sagt es" "$aus" "GITHUB_REPOSITORY fehlt"

# 8. Die Datei im Repository: Eine Ansage darf dort nur für die Version stehen, die gerade vorbereitet wird. So bleibt
# keine für eine spätere Version liegen. Ohne Ansage stehen dort nur Zeilen mit # und leere.
aktuell=$(python3 "$hier/../../quelltext/werkzeug/version.py")
pruefe "bruch: nichts eingetragen außer der aktuellen Version $aktuell" "$(grep -v -E '^[[:space:]]*(#|$)' "$hier/bruch" | tr -d ' \t\r' | grep -v -x -F "$aktuell" || true)" ""

if [ "$schlecht" -gt 0 ]; then echo "$schlecht von $punkte Prüfpunkten fehlgeschlagen."; exit 1; fi
echo "Probe bestanden: $punkte Prüfpunkte."
