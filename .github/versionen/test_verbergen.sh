#!/usr/bin/env bash
# Probe für verbergen.sh ohne Netz: bash .github/versionen/test_verbergen.sh
# Ein nachgebautes gh führt die Releases in einer Datei und verhält sich wie GitHub: Entwürfe zählen nicht als neueste
# Version, ein Release, das ohne „make_latest=false“ veröffentlicht wird, gilt danach als neueste, und ein unveränderliches
# Release lässt sich nicht auf Entwurf zurückstellen (422, so am 29.12.2026 bei v5.14.2 erlebt). Braucht jq.
set -euo pipefail
skript="$(cd "$(dirname "$0")" && pwd)/verbergen.sh"
ordner=$(mktemp -d); trap 'rm -rf "$ordner"' EXIT
mkdir "$ordner/bin"
cat > "$ordner/bin/gh" <<'GH'
#!/usr/bin/env bash
# Nachbau von „gh api“ für die Probe. Zustand: $ZUSTAND (JSON), Protokoll der Änderungen: $ZUSTAND.log
set -euo pipefail
[ "$1" = api ] || { echo "gh-Nachbau: nur api" >&2; exit 64; }; shift
methode=GET; pfad=""; jqa=""; declare -A feld=()
while [ $# -gt 0 ]; do
  case "$1" in
    -X) methode="$2"; shift 2 ;;
    -F|-f) feld["${2%%=*}"]="${2#*=}"; shift 2 ;;
    --jq) jqa="$2"; shift 2 ;;
    --silent) jqa="empty"; shift ;;
    *) pfad="$1"; shift ;;
  esac
done
aus() { if [ -n "$jqa" ]; then jq -r "$jqa"; else cat; fi; }
neueste='(.fest // ([.r[] | select(.draft | not)] | sort_by(.created_at) | last | .tag_name))'
case "$methode $pfad" in
  "GET repos/x/y/releases?per_page=100&page="*)
    seite="${pfad##*page=}"; jq --argjson s "$seite" '.r | sort_by(.created_at) | reverse | .[($s - 1) * 2:$s * 2]' "$ZUSTAND" | sed 's/^/ /' | jq '.' | aus ;;   # zwei je Seite: Blättern wird geprüft
  "GET repos/x/y/releases/latest")
    jq "{tag_name: $neueste}" "$ZUSTAND" | aus ;;
  "GET repos/x/y/git/ref/tags/"*)
    jq -e --arg t "${pfad##*/}" '.marken | index($t) != null' "$ZUSTAND" > /dev/null || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; } ;;
  "PATCH repos/x/y/releases/"*)
    id="${pfad##*/}"
    if jq -e --argjson i "$id" '.ablehnen | index($i) != null' "$ZUSTAND" > /dev/null; then echo "gh: Validation Failed (HTTP 422)" >&2; exit 1; fi
    if [ "${feld[draft]:-}" = true ] && jq -e --argjson i "$id" '.r[] | select(.id == $i) | .immutable == true' "$ZUSTAND" > /dev/null; then
      echo "PATCH $id abgelehnt (unveränderlich)" >> "$ZUSTAND.log"; echo "gh: Validation Failed (HTTP 422)" >&2; exit 1
    fi
    echo "PATCH $id draft=${feld[draft]:-} make_latest=${feld[make_latest]:-}" >> "$ZUSTAND.log"
    neu=$(jq --argjson i "$id" --argjson d "${feld[draft]}" --arg ml "${feld[make_latest]:-true}" '
      (.r[] | select(.id == $i) | .draft) = $d
      | if ($d | not) and $ml != "false" then .fest = (.r[] | select(.id == $i) | .tag_name) else . end' "$ZUSTAND")
    printf '%s\n' "$neu" > "$ZUSTAND" ;;
  *) echo "gh-Nachbau: unbekannt: $methode $pfad" >&2; exit 64 ;;
esac
GH
chmod +x "$ordner/bin/gh"
export PATH="$ordner/bin:$PATH" GITHUB_REPOSITORY=x/y ZUSTAND="$ordner/zustand.json"
punkte=0; schlecht=0
pruefe() { punkte=$((punkte + 1)); if [ "$2" = "$3" ]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   ist:  $2"; echo "   soll: $3"; fi; }
enthaelt() { punkte=$((punkte + 1)); if [[ $2 == *"$3"* ]]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   Ausgabe: $2"; echo "   erwartet darin: $3"; fi; }
frisch() {   # fünf Versionen, ein älteres Release ohne Versionsnamen, ein fremder Entwurf ohne Marke
  cat > "$ZUSTAND" <<'J'
{"fest": null, "ablehnen": [], "marken": ["v1.0.0", "v1.1.0", "v1.2.0", "v1.3.0", "v1.4.0", "probe"],
 "r": [{"id": 1, "tag_name": "v1.0.0", "draft": false, "created_at": "2026-01-01"},
       {"id": 2, "tag_name": "v1.1.0", "draft": false, "created_at": "2026-01-02"},
       {"id": 3, "tag_name": "v1.2.0", "draft": false, "created_at": "2026-01-03"},
       {"id": 4, "tag_name": "v1.3.0", "draft": false, "created_at": "2026-01-04"},
       {"id": 5, "tag_name": "v1.4.0", "draft": false, "created_at": "2026-01-05"},
       {"id": 6, "tag_name": "probe", "draft": false, "created_at": "2025-12-31"},
       {"id": 7, "tag_name": "v2.0.0", "draft": true, "created_at": "2026-01-07"}]}
J
  : > "$ZUSTAND.log"
}
stand() { jq -r '[.r[] | select(.draft) | .tag_name] | sort | join(" ")' "$ZUSTAND"; }   # was gerade verborgen ist
lauf() { aus=$(bash "$skript" "$@" 2>&1) && status=0 || status=$?; }

# 1 Fehlaufrufe ändern nichts
frisch
lauf;                        pruefe "Ohne Aktion: Ende 2" "$status" 2
lauf loeschen;               pruefe "Unbekannte Aktion: Ende 2" "$status" 2
lauf verbergen main;         pruefe "Kein Versionsname: Ende 2" "$status" 2
lauf verbergen v1.0;         pruefe "Halber Versionsname: Ende 2" "$status" 2
lauf verbergen zurueckholen; pruefe "Zwei Aktionen: Ende 2" "$status" 2
pruefe "Fehlaufrufe: keine Änderung verschickt" "$(cat "$ZUSTAND.log")" ""
# 2 nur nachsehen
lauf --nur-pruefen verbergen
pruefe "Nur nachsehen: Ende 0" "$status" 0
enthaelt "Nur nachsehen: nennt die älteste Version (zweite Seite der Liste)" "$aus" "v1.0.0: würde verborgen."
enthaelt "Nur nachsehen: sagt, dass nichts geändert ist" "$aus" "Nur nachgesehen, nichts geändert."
pruefe "Nur nachsehen: keine Änderung verschickt" "$(cat "$ZUSTAND.log")" ""
# 3 die neueste Version lässt sich nicht verbergen
lauf verbergen v1.4.0
pruefe "Neueste Version: Ende 1" "$status" 1
enthaelt "Neueste Version: Meldung" "$aus" "FEHLER v1.4.0: Das ist die neueste Version."
pruefe "Neueste Version: keine Änderung verschickt" "$(cat "$ZUSTAND.log")" ""
# 4 alle alten Versionen verbergen
lauf verbergen
pruefe "Alle verbergen: Ende 0" "$status" 0
pruefe "Alle verbergen: vier alte Versionen sind Entwürfe, die neueste und „probe“ nicht" "$(stand)" "v1.0.0 v1.1.0 v1.2.0 v1.3.0 v2.0.0"
enthaelt "Alle verbergen: Zahl" "$aus" "Geändert: 4."
pruefe "Alle verbergen: neueste Version unverändert" "$(gh api repos/x/y/releases/latest --jq .tag_name)" "v1.4.0"
lauf verbergen
pruefe "Zweiter Lauf: Ende 0" "$status" 0
enthaelt "Zweiter Lauf: nichts zu tun" "$aus" "Nichts zu tun."
lauf verbergen v1.1.0
enthaelt "Einzelne Version, schon verborgen" "$aus" "v1.1.0: ist schon verborgen, nichts zu tun."
# 5 eine Version zurückholen: Sie wird nicht zur neuesten
lauf zurueckholen v1.1.0
pruefe "Eine zurückholen: Ende 0" "$status" 0
pruefe "Eine zurückholen: nur sie ist wieder öffentlich" "$(stand)" "v1.0.0 v1.2.0 v1.3.0 v2.0.0"
pruefe "Eine zurückholen: verschickt mit make_latest=false" "$(tail -1 "$ZUSTAND.log")" "PATCH 2 draft=false make_latest=false"
pruefe "Eine zurückholen: neueste Version unverändert" "$(gh api repos/x/y/releases/latest --jq .tag_name)" "v1.4.0"
# 6 alle zurückholen: Der fremde Entwurf ohne Marke bleibt Entwurf und wird gemeldet
lauf zurueckholen
pruefe "Alle zurückholen: Ende 1 wegen des Entwurfs ohne Marke" "$status" 1
enthaelt "Alle zurückholen: Meldung zum Entwurf ohne Marke" "$aus" "FEHLER v2.0.0: Zu diesem Entwurf gibt es keine Marke."
pruefe "Alle zurückholen: nur der fremde Entwurf ist noch Entwurf" "$(stand)" "v2.0.0"
pruefe "Alle zurückholen: neueste Version unverändert" "$(gh api repos/x/y/releases/latest --jq .tag_name)" "v1.4.0"
# 7 GitHub lehnt eine Änderung ab: Die übrigen laufen durch, das Ende ist 1
frisch; neu=$(jq '.ablehnen = [2]' "$ZUSTAND"); printf '%s\n' "$neu" > "$ZUSTAND"
lauf verbergen
pruefe "Abgelehnt: Ende 1" "$status" 1
enthaelt "Abgelehnt: Meldung" "$aus" "FEHLER v1.1.0: GitHub hat die Änderung abgelehnt."
pruefe "Abgelehnt: die anderen drei sind verborgen" "$(stand)" "v1.0.0 v1.2.0 v1.3.0 v2.0.0"
# 8 eine Version, die es nicht gibt
lauf verbergen v9.9.9
pruefe "Unbekannte Version: Ende 1" "$status" 1
enthaelt "Unbekannte Version: Meldung" "$aus" "FEHLER v9.9.9: Diese Version gibt es unter den Releases nicht."
# 9 gilt danach eine andere Version als neueste, endet der Lauf mit einem Fehler
frisch; neu=$(jq '.r[4].draft = true' "$ZUSTAND"); printf '%s\n' "$neu" > "$ZUSTAND"   # v1.4.0 ist verborgen, v1.3.0 die neueste
sed 's/ -f make_latest=false//' "$skript" > "$ordner/ohne.sh"                          # Skript ohne den Schutz: Der Nachbau erklärt v1.4.0 zur neuesten
aus=$(bash "$ordner/ohne.sh" zurueckholen v1.4.0 2>&1) && status=0 || status=$?
pruefe "Neueste wechselt: Ende 1" "$status" 1
enthaelt "Neueste wechselt: Meldung" "$aus" "FEHLER: Als neueste Version gilt jetzt v1.4.0 statt v1.3.0."
# 10 trägt die neueste Version keinen Versionsnamen, ändert das Skript nichts
frisch; neu=$(jq '.r[5].created_at = "2026-02-01"' "$ZUSTAND"); printf '%s\n' "$neu" > "$ZUSTAND"
lauf verbergen
pruefe "Neueste ohne Versionsnamen: Ende 1" "$status" 1
enthaelt "Neueste ohne Versionsnamen: Meldung" "$aus" "FEHLER: Die neueste Version ließ sich nicht bestimmen"
pruefe "Neueste ohne Versionsnamen: keine Änderung verschickt" "$(cat "$ZUSTAND.log")" ""
# 11 unveränderliche Versionen: ohne Versionsangabe übergangen und genannt, ausdrücklich verlangt ein Fehler
frisch; neu=$(jq '.r[3].immutable = true | .r[4].immutable = true' "$ZUSTAND"); printf '%s\n' "$neu" > "$ZUSTAND"   # v1.3.0 und die neueste, v1.4.0
lauf --nur-pruefen verbergen
pruefe "Unveränderlich, nur nachsehen: Ende 0" "$status" 0
enthaelt "Unveränderlich, nur nachsehen: genannt" "$aus" "v1.3.0: ist unveränderlich und bleibt öffentlich."
lauf verbergen
pruefe "Unveränderlich: Ende 0" "$status" 0
enthaelt "Unveränderlich: genannt" "$aus" "v1.3.0: ist unveränderlich und bleibt öffentlich."
enthaelt "Unveränderlich: Zahl" "$aus" "Geändert: 3."
pruefe "Unveränderlich: die drei älteren sind verborgen, sie nicht" "$(stand)" "v1.0.0 v1.1.0 v1.2.0 v2.0.0"
pruefe "Unveränderlich: GitHub wurde gar nicht erst gefragt" "$(grep -c '^PATCH 4 ' "$ZUSTAND.log" || true)" 0
lauf verbergen
pruefe "Unveränderlich, zweiter Lauf: Ende 0" "$status" 0
enthaelt "Unveränderlich, zweiter Lauf: weiter genannt statt „Nichts zu tun“" "$aus" "v1.3.0: ist unveränderlich und bleibt öffentlich."
lauf verbergen v1.3.0
pruefe "Unveränderlich, ausdrücklich verlangt: Ende 1" "$status" 1
enthaelt "Unveränderlich, ausdrücklich verlangt: Meldung" "$aus" "FEHLER v1.3.0: Diese Version ist unveränderlich."
pruefe "Unveränderlich, ausdrücklich verlangt: GitHub wurde nicht gefragt" "$(grep -c '^PATCH 4 ' "$ZUSTAND.log" || true)" 0
# 12 zurückholen warnt, wenn die neueste Version unveränderlich ist: Die zurückgeholte würde es auch
lauf --nur-pruefen zurueckholen v1.0.0
pruefe "Zurückholen mit Warnung: Ende 0" "$status" 0
enthaelt "Zurückholen mit Warnung: Warnung" "$aus" "Achtung: Neue Versionen sind hier unveränderlich."
enthaelt "Zurückholen mit Warnung: nennt die Version" "$aus" "v1.0.0: würde zurückgeholt."
frisch; neu=$(jq '.r[0].draft = true' "$ZUSTAND"); printf '%s\n' "$neu" > "$ZUSTAND"
lauf --nur-pruefen zurueckholen v1.0.0
pruefe "Zurückholen ohne unveränderliche Versionen: keine Warnung" "$(grep -c 'Achtung' <<< "$aus" || true)" 0

if [ "$schlecht" = 0 ]; then echo "verbergen.sh: $punkte Prüfpunkte, alles in Ordnung"; else echo "verbergen.sh: $schlecht von $punkte Prüfpunkten fehlgeschlagen"; exit 1; fi
