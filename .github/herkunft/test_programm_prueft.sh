#!/usr/bin/env bash
# Probe für programm_prueft.sh ohne Netz: bash .github/herkunft/test_programm_prueft.sh
# Nachgebaut sind gh, curl und das Programm. Das nachgebaute Programm urteilt nicht selbst, es endet je Weg mit dem
# Wert, den der Fall vorgibt: Die Probe gilt dem Skript, also welcher Weg zählt, was nur warnt und was der Lauf meldet.
# Dass das echte Programm richtig urteilt, prüfen die Tests in quelltext/bridge (herkunft_test.go, herkunft_laden_test.go).
# Braucht jq.
set -euo pipefail
hier="$(cd "$(dirname "$0")" && pwd)"
skript="$hier/programm_prueft.sh"
ordner=$(mktemp -d); trap 'rm -rf "$ordner"' EXIT
mkdir "$ordner/bin" "$ordner/dist"

cat > "$ordner/bin/gh" <<'GH'
#!/usr/bin/env bash
# Nachbau von gh. $NEUESTE: Marke der neuesten Version, „404“ (keine veröffentlicht) oder „kaputt“.
# $BESCHEINIGUNG: „da“, „fehlt“ oder eine Zahl (so viele Abfragen scheitern, dann klappt es).
set -euo pipefail
echo "gh $*" >> "$AUFRUFE"
case "$1 $2" in
  "api repos/x/y/releases/latest")
    case "$NEUESTE" in
      404) echo "gh: Not Found (HTTP 404)" >&2; exit 1 ;;
      kaputt) echo "gh: Server Error (HTTP 502)" >&2; exit 1 ;;
    esac
    # Neben den Paketen hängt etwas, das nicht wie ein Paket heißt: Es darf nicht geladen werden.
    pakete='{"id":11,"name":"SC-Cockpit-9.9.9.zip"},{"id":12,"name":"SC-Cockpit-9.9.9-Linux.tar.gz"},'
    [ -z "${OHNE_PAKETE:-}" ] || pakete=""
    echo "{\"tag_name\":\"$NEUESTE\",\"assets\":[$pakete{\"id\":13,\"name\":\"SC-Cockpit-../../boese\"},{\"id\":14,\"name\":\"Anleitung.pdf\"}]}" ;;
  "api -H")
    [ "$3" = "Accept: application/octet-stream" ] || { echo "gh-Nachbau: unerwartet: $*" >&2; exit 64; }
    case "$4" in
      repos/x/y/releases/assets/11) printf 'zip' ;;
      repos/x/y/releases/assets/12) printf 'tar' ;;
      *) echo "gh-Nachbau: fremdes Paket: $*" >&2; exit 64 ;;
    esac ;;
  "api repos/x/y/attestations/sha256:"*)
    case "$BESCHEINIGUNG" in
      fehlt) echo "gh: Not Found (HTTP 404)" >&2; exit 1 ;;
      da) ;;
      *) n=$(cat "$ZAEHLER" 2> /dev/null || echo 0); echo $((n + 1)) > "$ZAEHLER"
         [ "$n" -ge "$BESCHEINIGUNG" ] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; } ;;
    esac
    echo '{"attestations":[{"bundle":{"mediaType":"x"},"bundle_url":"https://speicher.invalid/a.json.sn","repository_id":1,"initiator":"user"}]}' ;;
  *) echo "gh-Nachbau: unbekannt: $*" >&2; exit 64 ;;
esac
GH
cat > "$ordner/bin/curl" <<'CURL'
#!/usr/bin/env bash
# Nachbau von curl für die Abfrage des Kontingents ohne Anmeldung. $REST: Zahl oder „kaputt“.
echo "curl $*" >> "$AUFRUFE"
[ "$REST" != kaputt ] || exit 7
echo "{\"resources\":{\"core\":{\"limit\":60,\"remaining\":$REST}}}"
CURL
cat > "$ordner/programm" <<'PROGRAMM'
#!/usr/bin/env bash
# Nachbau des Programms: „-version“ und „-herkunft <Paket> [-nachweis <Datei>]“. Endet je Weg, wie der Fall es vorgibt.
set -euo pipefail
[ "$1" != -version ] || { echo 9.9.9; exit 0; }
[ "$1" = -herkunft ] || exit 64
paket=$2; summe=$(sha256sum "$paket" | cut -d' ' -f1)
if [ $# -eq 2 ]; then weg=netz; ende=${ENDE_NETZ:-0}
elif [[ $paket == */anders/* ]]; then weg=anders; ende=${ENDE_ANDERS:-1}
elif jq -e '.attestations[0] | has("bundle")' "$4" > /dev/null; then weg=antwort; ende=${ENDE_ANTWORT:-0}
else
  weg=adresse; ende=${ENDE_ADRESSE:-0}
  jq -e '.attestations[0].bundle_url == "https://speicher.invalid/a.json.sn"' "$4" > /dev/null || weg=adresse-fehlt
fi
echo "programm $weg $(basename "$paket") $summe" >> "$AUFRUFE"
exit "$ende"
PROGRAMM
chmod +x "$ordner/bin/gh" "$ordner/bin/curl" "$ordner/programm"
printf 'Windows-Paket' > "$ordner/dist/SC-Cockpit-9.9.9.zip"
printf 'Linux-Paket' > "$ordner/dist/SC-Cockpit-9.9.9-Linux.tar.gz"
sz=$(sha256sum "$ordner/dist/SC-Cockpit-9.9.9.zip" | cut -d' ' -f1); st=$(sha256sum "$ordner/dist/SC-Cockpit-9.9.9-Linux.tar.gz" | cut -d' ' -f1)
sx=$(printf 'Linux-Paketx' | sha256sum | cut -d' ' -f1)
export PATH="$ordner/bin:$PATH" GITHUB_REPOSITORY=x/y AUFRUFE="$ordner/aufrufe.log" ZAEHLER="$ordner/zaehler" HERKUNFT_PAUSE=0
unset GITHUB_API_URL

punkte=0; schlecht=0
pruefe() { punkte=$((punkte + 1)); if [ "$2" = "$3" ]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   ist:  $2"; echo "   soll: $3"; fi; }
enthaelt() { punkte=$((punkte + 1)); if [[ $2 == *"$3"* ]]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   Ausgabe: $2"; echo "   erwartet darin: $3"; fi; }
ohne() { punkte=$((punkte + 1)); if [[ $2 != *"$3"* ]]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   Ausgabe: $2"; echo "   darf nicht enthalten: $3"; fi; }
# lauf <Angaben für das Skript …>: setzt $aus, $ende und $rufe (die Aufrufe von gh, curl und Programm).
lauf() { rm -f "$AUFRUFE" "$ZAEHLER"; : > "$AUFRUFE"; set +e; aus=$(bash "$skript" "$@" 2>&1); ende=$?; set -e; rufe=$(cat "$AUFRUFE"); }
# Vorgaben eines Falls: alles in Ordnung.
vorgabe() { export NEUESTE=v9.9.9 BESCHEINIGUNG=da REST=57; unset ENDE_NETZ ENDE_ANDERS ENDE_ANTWORT ENDE_ADRESSE OHNE_PAKETE; }
beide=("$ordner/dist/SC-Cockpit-9.9.9-Linux.tar.gz" "$ordner/dist/SC-Cockpit-9.9.9.zip")

# 1. Alles in Ordnung: je Paket alle drei Wege und die Gegenprobe, in dieser Reihenfolge.
vorgabe; lauf "$ordner/programm" "${beide[@]}"
pruefe "alles gut: Ende" "$ende" 0
enthaelt "alles gut: Schlusszeile" "$aus" "Das Programm erkennt den Herkunftsnachweis an: 2 Paket(e)."
enthaelt "alles gut: nennt die Version des Programms" "$aus" "Version 9.9.9"
ohne "alles gut: keine Warnung" "$aus" "::warning::"
ohne "alles gut: kein Fehler" "$aus" "::error::"
pruefe "alles gut: Wege des Programms" "$(grep '^programm' <<< "$rufe" | cut -d' ' -f2,3 | tr '\n' ';')" \
  "antwort SC-Cockpit-9.9.9-Linux.tar.gz;anders SC-Cockpit-9.9.9-Linux.tar.gz;adresse SC-Cockpit-9.9.9-Linux.tar.gz;netz SC-Cockpit-9.9.9-Linux.tar.gz;antwort SC-Cockpit-9.9.9.zip;anders SC-Cockpit-9.9.9.zip;adresse SC-Cockpit-9.9.9.zip;netz SC-Cockpit-9.9.9.zip;"
enthaelt "alles gut: fragt mit der Prüfsumme des Linux-Pakets" "$rufe" "gh api repos/x/y/attestations/sha256:$st?per_page=30&predicate_type=provenance"
enthaelt "alles gut: fragt mit der Prüfsumme des Windows-Pakets" "$rufe" "gh api repos/x/y/attestations/sha256:$sz?per_page=30&predicate_type=provenance"
enthaelt "alles gut: Gegenprobe hat ein Byte mehr" "$rufe" "programm anders SC-Cockpit-9.9.9-Linux.tar.gz $sx"
pruefe "alles gut: die Pakete sind unverändert" "$(cat "$ordner/dist/SC-Cockpit-9.9.9-Linux.tar.gz")$(cat "$ordner/dist/SC-Cockpit-9.9.9.zip")" "Linux-PaketWindows-Paket"
pruefe "alles gut: neben den Paketen liegt nichts Neues" "$(ls "$ordner/dist" | tr '\n' ' ')" "SC-Cockpit-9.9.9-Linux.tar.gz SC-Cockpit-9.9.9.zip "
ohne "alles gut: fragt nicht nach der neuesten Version" "$rufe" "releases/latest"

# 2. Weg 1 scheitert: sofort Schluss, auch mit --mild.
for schalter in "" --mild; do
  for wert in 1 2; do
    vorgabe; export ENDE_ANTWORT=$wert; lauf $schalter "$ordner/programm" "${beide[@]}"
    pruefe "Weg 1 Ende $wert ${schalter:-streng}: Ende" "$ende" 1
    enthaelt "Weg 1 Ende $wert ${schalter:-streng}: sagt es" "$aus" "::error::Das Programm erkennt den Herkunftsnachweis von SC-Cockpit-9.9.9-Linux.tar.gz nicht an."
    pruefe "Weg 1 Ende $wert ${schalter:-streng}: danach kein weiterer Aufruf des Programms" "$(grep -c '^programm' <<< "$rufe")" 1
  done
done

# 3. Die Gegenprobe: Ein verändertes Paket muss mit 1 enden. 0 (angenommen) und 2 (nicht prüfbar) sind beides Fehler.
for wert in 0 2; do
  vorgabe; export ENDE_ANDERS=$wert; lauf --mild "$ordner/programm" "${beide[@]}"
  pruefe "Gegenprobe Ende $wert: Ende" "$ende" 1
  enthaelt "Gegenprobe Ende $wert: sagt es" "$aus" "::error::Gegenprobe: Das Programm hat ein verändertes Paket nicht abgelehnt (Ende $wert, erwartet 1)."
done

# 4. Weg 2 und 3: Ablehnen (Ende 1) lässt den Lauf scheitern, aber erst am Schluss, mit --mild nur eine Warnung.
for weg in ADRESSE NETZ; do
  [ $weg = ADRESSE ] && text="Von der Adresse der Bescheinigung" || text="Ohne Anmeldung aus dem Netz"
  vorgabe; export ENDE_$weg=1; lauf "$ordner/programm" "${beide[@]}"
  pruefe "$weg lehnt ab, streng: Ende" "$ende" 1
  enthaelt "$weg lehnt ab, streng: Fehler" "$aus" "::error::$text: Das Programm lehnt den Nachweis von SC-Cockpit-9.9.9.zip ab (Ende 1)."
  enthaelt "$weg lehnt ab, streng: Schlusszeile" "$aus" "2 Prüfung(en) nicht bestanden."
  pruefe "$weg lehnt ab, streng: trotzdem alle Wege gegangen" "$(grep -c '^programm' <<< "$rufe")" 8
  lauf --mild "$ordner/programm" "${beide[@]}"
  pruefe "$weg lehnt ab, mild: Ende" "$ende" 0
  enthaelt "$weg lehnt ab, mild: Warnung" "$aus" "::warning::$text: Das Programm lehnt den Nachweis von SC-Cockpit-9.9.9.zip ab (Ende 1)."
  ohne "$weg lehnt ab, mild: kein Fehler" "$aus" "::error::"
  # Nicht ladbar (Ende 2): immer nur eine Warnung.
  for schalter in "" --mild; do
    vorgabe; export ENDE_$weg=2; lauf $schalter "$ordner/programm" "${beide[@]}"
    pruefe "$weg nicht ladbar ${schalter:-streng}: Ende" "$ende" 0
    enthaelt "$weg nicht ladbar ${schalter:-streng}: Warnung" "$aus" "::warning::$text: nicht prüfbar, etwas ließ sich nicht laden (SC-Cockpit-9.9.9.zip)."
    ohne "$weg nicht ladbar ${schalter:-streng}: kein Fehler" "$aus" "::error::"
  done
done
# Ein unbekanntes Ende (etwa ein Absturz) zählt wie Ablehnen.
vorgabe; export ENDE_ADRESSE=137; lauf "$ordner/programm" "${beide[@]}"
pruefe "Weg 2 stürzt ab: Ende" "$ende" 1
enthaelt "Weg 2 stürzt ab: Fehler" "$aus" "(Ende 137)"

# 5. Weg 2 bekommt die Antwort ohne Bescheinigung, aber mit der Adresse.
vorgabe; lauf "$ordner/programm" "${beide[@]}"
ohne "Weg 2: die Adresse steht noch in der Antwort" "$rufe" "adresse-fehlt"

# 6. Kontingent ohne Anmeldung: aufgebraucht oder nicht abfragbar, dann entfällt Weg 3.
vorgabe; export REST=0 ENDE_NETZ=1; lauf "$ordner/programm" "${beide[@]}"
pruefe "Kontingent leer: Ende" "$ende" 0
enthaelt "Kontingent leer: sagt es" "$aus" "gerade keine Anfragen ohne Anmeldung an (Rest 0). Dieser Weg entfällt."
ohne "Kontingent leer: Weg 3 nicht gegangen" "$rufe" "programm netz"
ohne "Kontingent leer: keine Warnung" "$aus" "::warning::"
vorgabe; export REST=kaputt ENDE_NETZ=1; lauf "$ordner/programm" "${beide[@]}"
pruefe "Kontingent nicht abfragbar: Ende" "$ende" 0
enthaelt "Kontingent nicht abfragbar: Warnung" "$aus" "::warning::Ohne Anmeldung: Das Kontingent ließ sich nicht abfragen."
ohne "Kontingent nicht abfragbar: Weg 3 nicht gegangen" "$rufe" "programm netz"
vorgabe; export REST=5; lauf "$ordner/programm" "${beide[@]}"
enthaelt "Kontingent 5: Weg 3 gegangen" "$rufe" "programm netz"
enthaelt "Kontingent: fragt ohne Anmeldung bei GitHub" "$rufe" "https://api.github.com/rate_limit"
ohne "Kontingent: gibt curl keine Anmeldung mit" "$rufe" "uthorization"

# 7. Die Bescheinigung ist noch nicht abfragbar: drei Versuche, dann Schluss.
vorgabe; export BESCHEINIGUNG=2; lauf "$ordner/programm" "${beide[@]:0:1}"
pruefe "Bescheinigung beim dritten Versuch: Ende" "$ende" 0
pruefe "Bescheinigung beim dritten Versuch: drei Abfragen" "$(grep -c '^gh api repos/x/y/attestations' <<< "$rufe")" 3
vorgabe; export BESCHEINIGUNG=fehlt; lauf "$ordner/programm" "${beide[@]}"
pruefe "Bescheinigung fehlt: Ende" "$ende" 1
enthaelt "Bescheinigung fehlt: sagt es" "$aus" "::error::Zu SC-Cockpit-9.9.9-Linux.tar.gz ließ sich bei GitHub keine Bescheinigung abfragen."
pruefe "Bescheinigung fehlt: drei Abfragen" "$(grep -c '^gh api repos/x/y/attestations' <<< "$rufe")" 3
pruefe "Bescheinigung fehlt: Programm nicht gefragt" "$(grep -c '^programm' <<< "$rufe" || true)" 0

# 8. --neueste: lädt die Pakete der neuesten Version und prüft sie.
vorgabe; lauf --neueste "$ordner/programm"
pruefe "neueste: Ende" "$ende" 0
enthaelt "neueste: nennt die Version" "$aus" "Neueste veröffentlichte Version: v9.9.9"
enthaelt "neueste: Schlusszeile" "$aus" "Das Programm erkennt den Herkunftsnachweis an: 2 Paket(e)."
pruefe "neueste: alle Wege für beide Pakete" "$(grep -c '^programm' <<< "$rufe")" 8
enthaelt "neueste: Prüfsumme des geladenen Pakets" "$rufe" "sha256:$(printf 'tar' | sha256sum | cut -d' ' -f1)?"
pruefe "neueste: lädt genau die beiden Pakete" "$(grep '^gh api -H' <<< "$rufe" | sed 's/.*assets\///' | sort | tr '\n' ' ')" "11 12 "
ohne "neueste: nichts gereicht, was nicht passt" "$rufe" "fremdes Paket"
vorgabe; export NEUESTE=404; lauf --neueste "$ordner/programm"
pruefe "keine Version veröffentlicht: Ende" "$ende" 0
enthaelt "keine Version veröffentlicht: sagt es" "$aus" "In x/y ist keine Version veröffentlicht. Nichts zu prüfen."
pruefe "keine Version veröffentlicht: nichts geladen, nichts geprüft" "$(grep -c -E '^(programm|gh api -H)' <<< "$rufe" || true)" 0
vorgabe; export NEUESTE=kaputt; lauf --neueste "$ordner/programm"
pruefe "neueste nicht abfragbar: Ende" "$ende" 1
enthaelt "neueste nicht abfragbar: sagt es" "$aus" "::error::Die neueste veröffentlichte Version ließ sich nicht abfragen."
enthaelt "neueste nicht abfragbar: zeigt die Antwort von gh" "$aus" "HTTP 502"
vorgabe; export OHNE_PAKETE=ja; lauf --neueste "$ordner/programm"
pruefe "neueste ohne Pakete: Ende" "$ende" 1
enthaelt "neueste ohne Pakete: sagt es" "$aus" "::error::Die Version v9.9.9 hat keine Pakete."

# 9. Falsche Aufrufe und fehlende Angaben.
vorgabe
lauf; pruefe "ohne Angaben: Ende" "$ende" 64
lauf "$ordner/programm"; pruefe "ohne Paket: Ende" "$ende" 64
lauf --neueste "$ordner/programm" "${beide[@]}"; pruefe "neueste mit Paketen: Ende" "$ende" 64
lauf --anders "$ordner/programm" "${beide[@]}"; pruefe "unbekannter Schalter: Ende" "$ende" 64
enthaelt "unbekannter Schalter: sagt es" "$aus" "Unbekannter Schalter: --anders"
pruefe "falsche Aufrufe: keine Abfrage" "$(wc -l < "$AUFRUFE")" 0
lauf "$ordner/gibt-es-nicht" "${beide[@]}"; pruefe "Programm fehlt: Ende" "$ende" 1
enthaelt "Programm fehlt: sagt es" "$aus" "::error::Das Programm $ordner/gibt-es-nicht fehlt oder lässt sich nicht starten."
set +e; aus=$(env -u GITHUB_REPOSITORY bash "$skript" "$ordner/programm" "${beide[@]}" 2>&1); ende=$?; set -e
pruefe "ohne GITHUB_REPOSITORY: Ende ungleich 0" "$([ "$ende" -ne 0 ] && echo ja)" ja
enthaelt "ohne GITHUB_REPOSITORY: sagt es" "$aus" "GITHUB_REPOSITORY fehlt"

if [ "$schlecht" -gt 0 ]; then echo "$schlecht von $punkte Prüfpunkten fehlgeschlagen."; exit 1; fi
echo "Probe bestanden: $punkte Prüfpunkte."
