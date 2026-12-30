#!/usr/bin/env bash
# Probe für pruefen.sh ohne Netz: bash .github/freigabe/test_pruefen.sh
# Ein nachgebautes gh liefert je Fall eine Antwort, wie GitHub sie für eine Umgebung gibt (Form der Antwort: GitHub-Doku,
# „Get an environment“ und „Get the review history for a workflow run“). Danach sieht die Probe in den Abläufen nach:
# Schreibrechte stehen nur an Jobs, die an der Umgebung hängen, nur auf main laufen und die Prüfung als Erstes aufrufen.
# Braucht jq.
set -euo pipefail
hier="$(cd "$(dirname "$0")" && pwd)"
skript="$hier/pruefen.sh"
ordner=$(mktemp -d); trap 'rm -rf "$ordner"' EXIT
mkdir "$ordner/bin"
cat > "$ordner/bin/gh" <<'GH'
#!/usr/bin/env bash
# Nachbau von „gh api“ für die Probe. $UMGEBUNG: Datei mit der Antwort zur Umgebung, fehlt sie, gibt es 404.
# $FREIGABEN: Datei mit der Antwort zu den Freigaben des Laufs, fehlt sie, gibt es 403.
set -euo pipefail
[ "$1" = api ] || { echo "gh-Nachbau: nur api" >&2; exit 64; }; shift
echo "$*" >> "$AUFRUFE"
case "$1" in
  repos/x/y/environments/*)
    [ "${1##*/}" = "${ERWARTET:-freigabe}" ] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }
    [ -f "$UMGEBUNG" ] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }
    cat "$UMGEBUNG" ;;
  repos/x/y/actions/runs/77/approvals)
    [ -f "$FREIGABEN" ] || { echo "gh: Resource not accessible by integration (HTTP 403)" >&2; exit 1; }
    cat "$FREIGABEN" ;;
  *) echo "gh-Nachbau: unbekannt: $*" >&2; exit 64 ;;
esac
GH
chmod +x "$ordner/bin/gh"
export PATH="$ordner/bin:$PATH" GITHUB_REPOSITORY=x/y UMGEBUNG="$ordner/umgebung.json" FREIGABEN="$ordner/freigaben.json" AUFRUFE="$ordner/aufrufe.log"
unset GITHUB_ACTIONS GITHUB_RUN_ID ERWARTET
punkte=0; schlecht=0
pruefe() { punkte=$((punkte + 1)); if [ "$2" = "$3" ]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   ist:  $2"; echo "   soll: $3"; fi; }
enthaelt() { punkte=$((punkte + 1)); if [[ $2 == *"$3"* ]]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   Ausgabe: $2"; echo "   erwartet darin: $3"; fi; }
ohne() { punkte=$((punkte + 1)); if [[ $2 != *"$3"* ]]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   Ausgabe: $2"; echo "   darf nicht enthalten: $3"; fi; }
lauf() { set +e; aus=$(bash "$skript" "$@" 2>&1); ende=$?; set -e; }
umgebung() { rm -f "$UMGEBUNG" "$FREIGABEN" "$AUFRUFE"; : > "$AUFRUFE"; if [ $# -gt 0 ]; then printf '%s\n' "$1" > "$UMGEBUNG"; fi; }

# So antwortet GitHub für eine eingerichtete Umgebung: ein Konto als Prüfer, nur main, Administratoren ohne Ausnahme.
gut='{"id": 1, "name": "freigabe", "can_admins_bypass": false,
  "protection_rules": [
    {"id": 2, "type": "required_reviewers", "prevent_self_review": false,
     "reviewers": [{"type": "User", "reviewer": {"login": "betreuer", "id": 3, "type": "User"}}]},
    {"id": 4, "type": "branch_policy"}],
  "deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}'

# 1. Geschützt: weiter, und der Prüfer wird genannt.
umgebung "$gut"; lauf
pruefe "geschützt: Ende" "$ende" 0
enthaelt "geschützt: nennt den Prüfer" "$aus" "Freigabe nötig durch betreuer."
ohne "geschützt: kein Hinweis auf Administratoren" "$aus" "Administratoren"
ohne "geschützt: kein Hinweis auf Zweige" "$aus" "jeden Zweig"
ohne "geschützt: ohne Laufnummer keine Frage nach Freigaben" "$(cat "$AUFRUFE")" "approvals"
pruefe "geschützt: genau eine Abfrage" "$(wc -l < "$AUFRUFE")" 1

# 2. Von GitHub selbst angelegt (Ablauf lief, bevor die Umgebung eingerichtet war): keine Regeln. Abbruch.
umgebung '{"id": 1, "name": "freigabe", "can_admins_bypass": true, "protection_rules": [], "deployment_branch_policy": null}'; lauf
pruefe "ohne Regeln: Ende" "$ende" 1
enthaelt "ohne Regeln: sagt, was fehlt" "$aus" "verlangt keine Freigabe"
enthaelt "ohne Regeln: nennt die Einstellungen" "$aus" "https://github.com/x/y/settings/environments"

# 3. Feld fehlt ganz. Abbruch.
umgebung '{"id": 1, "name": "freigabe"}'; lauf
pruefe "ohne Feld protection_rules: Ende" "$ende" 1

# 4. Nur Wartezeit und Zweigregel, keine Prüfer. Abbruch.
umgebung '{"id": 1, "name": "freigabe", "protection_rules": [{"id": 5, "type": "wait_timer", "wait_timer": 30}, {"id": 4, "type": "branch_policy"}],
  "deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}'; lauf
pruefe "nur Wartezeit: Ende" "$ende" 1
enthaelt "nur Wartezeit: sagt, was fehlt" "$aus" "verlangt keine Freigabe"

# 5. Regel „Required reviewers“ ohne einen einzigen Prüfer. Abbruch.
umgebung '{"id": 1, "name": "freigabe", "protection_rules": [{"id": 2, "type": "required_reviewers", "reviewers": []}]}'; lauf
pruefe "Regel ohne Prüfer: Ende" "$ende" 1
umgebung '{"id": 1, "name": "freigabe", "protection_rules": [{"id": 2, "type": "required_reviewers"}]}'; lauf
pruefe "Regel ohne Feld reviewers: Ende" "$ende" 1

# 6. Umgebung gibt es nicht oder GitHub antwortet nicht. Abbruch.
umgebung; lauf
pruefe "nicht abfragbar: Ende" "$ende" 1
enthaelt "nicht abfragbar: sagt es" "$aus" "ließ sich nicht abfragen"

# 7. Antwort ist kein JSON. Abbruch.
umgebung 'Das ist keine Antwort von GitHub <html>'; lauf
pruefe "kein JSON: Ende" "$ende" 1
enthaelt "kein JSON: sagt es" "$aus" "ließ sich nicht lesen"
umgebung '[]'; lauf
pruefe "Liste statt Objekt: Ende" "$ende" 1
umgebung 'null'; lauf
pruefe "null: Ende" "$ende" 1

# 8. Ein Team als Prüfer zählt, mehrere werden alle genannt.
umgebung '{"id": 1, "name": "freigabe", "protection_rules": [{"id": 2, "type": "required_reviewers", "reviewers": [
  {"type": "Team", "reviewer": {"id": 9, "name": "Betreuer", "slug": "betreuer-team"}},
  {"type": "User", "reviewer": {"login": "anna", "id": 3}}]}],
  "deployment_branch_policy": {"protected_branches": true, "custom_branch_policies": false}}'; lauf
pruefe "Team und Konto: Ende" "$ende" 0
enthaelt "Team und Konto: nennt beide" "$aus" "Freigabe nötig durch anna, betreuer-team."

# 9. Hinweise: Administratoren dürfen überspringen, jeder Zweig erlaubt. Kein Abbruch.
umgebung "$(jq '.can_admins_bypass = true | .deployment_branch_policy = null' <<< "$gut")"; lauf
pruefe "Hinweise: Ende" "$ende" 0
enthaelt "Hinweise: Administratoren" "$aus" "Administratoren dürfen die Freigabe überspringen"
enthaelt "Hinweise: Zweige" "$aus" "lässt jeden Zweig zu"

# 10. Im Lauf: nennt, wer freigegeben hat. Abgelehnte und fremde Einträge zählen nicht.
umgebung "$gut"
printf '%s\n' '[{"state": "rejected", "comment": "", "user": {"login": "nein"}, "environments": [{"name": "freigabe"}]},
  {"state": "approved", "comment": "", "user": {"login": "betreuer"}, "environments": [{"name": "freigabe"}]}]' > "$FREIGABEN"
GITHUB_RUN_ID=77 lauf
pruefe "im Lauf: Ende" "$ende" 0
enthaelt "im Lauf: nennt die Freigabe" "$aus" "Diesen Lauf freigegeben hat: betreuer."
ohne "im Lauf: Ablehnung zählt nicht" "$aus" "nein"

# 11. Im Lauf, aber die Freigaben sind nicht abfragbar, leer oder unlesbar: kein Fehler, die Freigabe selbst ist belegt.
umgebung "$gut"; GITHUB_RUN_ID=77 lauf
pruefe "Freigaben nicht abfragbar: Ende" "$ende" 0
enthaelt "Freigaben nicht abfragbar: sagt es" "$aus" "ließ sich nicht abfragen"
umgebung "$gut"; echo '[]' > "$FREIGABEN"; GITHUB_RUN_ID=77 lauf
pruefe "Freigaben leer: Ende" "$ende" 0
enthaelt "Freigaben leer: sagt es" "$aus" "ließ sich nicht abfragen"
umgebung "$gut"; echo 'kaputt' > "$FREIGABEN"; GITHUB_RUN_ID=77 lauf
pruefe "Freigaben unlesbar: Ende" "$ende" 0

# 12. Unter Actions erscheint der Abbruch als Fehlermeldung des Laufs.
umgebung '{"id": 1, "name": "freigabe", "protection_rules": []}'; GITHUB_ACTIONS=true lauf
pruefe "unter Actions: Ende" "$ende" 1
enthaelt "unter Actions: Fehlermeldung des Laufs" "$aus" "::error::Die Umgebung „freigabe“ verlangt keine Freigabe"

# 13. Anderer Name, falscher Aufruf, fehlende Angabe zum Repository.
umgebung "$(jq '.name = "probe"' <<< "$gut")"; ERWARTET=probe lauf probe
pruefe "anderer Name: Ende" "$ende" 0
enthaelt "anderer Name: fragt nach ihm" "$(cat "$AUFRUFE")" "repos/x/y/environments/probe"
umgebung "$gut"; lauf "Frei Gabe"
pruefe "Name mit Leerzeichen: Ende" "$ende" 2
lauf "../../releases"
pruefe "Name mit Pfad: Ende" "$ende" 2
lauf freigabe zwei
pruefe "zwei Angaben: Ende" "$ende" 2
pruefe "falscher Aufruf: keine Abfrage" "$(wc -l < "$AUFRUFE")" 0
set +e; aus=$(env -u GITHUB_REPOSITORY bash "$skript" 2>&1); ende=$?; set -e
pruefe "ohne GITHUB_REPOSITORY: Ende ungleich 0" "$([ "$ende" -ne 0 ] && echo ja)" ja
enthaelt "ohne GITHUB_REPOSITORY: sagt es" "$aus" "GITHUB_REPOSITORY fehlt"

# 14. Die Abläufe: Wer Versionen herausgibt, zurückholt oder Marken umsetzt, hängt an der Umgebung und prüft sie als Erstes.
ablaeufe="${ABLAEUFE:-$hier/../workflows}"
for datei in version.yml versionen-verbergen.yml marke-umsetzen.yml; do
  text=$(cat "$ablaeufe/$datei")
  enthaelt "$datei: hängt an der Umgebung freigabe" "$text" "name: freigabe"
  enthaelt "$datei: ruft die Prüfung auf" "$text" "run: bash .github/freigabe/pruefen.sh"
  # Die Prüfung ist der erste Schritt mit einem Befehl, und davor steht nur das Auschecken.
  erster=$(grep -n -E '^\s+(- )?run:' "$ablaeufe/$datei" | head -1)
  enthaelt "$datei: die Prüfung ist der erste Befehl" "$erster" "bash .github/freigabe/pruefen.sh"
  davor=$(sed -n "1,$(( ${erster%%:*} - 1 ))p" "$ablaeufe/$datei" | grep -E '^\s+(- )?uses:' || true)
  pruefe "$datei: vor der Prüfung läuft nur das Auschecken" "$(sed -E 's/^\s+(- )?uses:\s*//; s/@.*//' <<< "$davor")" "actions/checkout"
  pruefe "$datei: läuft nur auf main" "$(grep -c "if: github.ref == 'refs/heads/main'" "$ablaeufe/$datei")" 1
done
# Kein weiterer Ablauf legt Releases an oder ändert sie, ohne an der Umgebung zu hängen.
for datei in "$ablaeufe"/*.yml; do
  if grep -q -E 'gh release (create|edit|upload|delete)|versionen/verbergen\.sh' "$datei"; then
    enthaelt "$(basename "$datei"): ändert Releases, hängt also an der Umgebung" "$(cat "$datei")" "name: freigabe"
  fi
done
# Schreibrechte: In keinem Ablauf stehen sie über allen Jobs, und jeder Job, der eines hat, liegt hinter der Freigabe.
# Die Abläufe werden dafür Job für Job gelesen (zwei Leerzeichen Einzug unter „jobs:“, wie in allen Dateien hier).
for datei in "$ablaeufe"/*.yml; do
  b=$(basename "$datei")
  oben=$(awk '/^permissions:/ { an = 1; print; next } an && /^[^ #]/ { an = 0 } an { print }' "$datei")
  ohne "$b: kein Schreibrecht über allen Jobs" "$oben" "write"
  pruefe "$b: nennt seine Rechte über den Jobs" "$([ -n "$oben" ] && echo ja)" ja
  rm -rf "$ordner/jobs"; mkdir "$ordner/jobs"
  awk -v o="$ordner/jobs" '/^jobs:/ { in_jobs = 1; next } in_jobs && /^[^ #]/ { in_jobs = 0 }
       in_jobs && /^  [A-Za-z0-9_-]+:[ \t]*$/ { name = $1; sub(/:$/, "", name) } in_jobs && name != "" { print > (o "/" name) }' "$datei"
  pruefe "$b: Jobs gefunden" "$([ -n "$(ls "$ordner/jobs")" ] && echo ja)" ja
  for job in "$ordner/jobs"/*; do
    j="$b, Job $(basename "$job")"
    if sed 's/#.*//' "$job" | grep -q -E ':\s*write\b|write-all'; then
      enthaelt "$j: hat Schreibrechte, hängt also an der Umgebung" "$(cat "$job")" "      name: freigabe"
      enthaelt "$j: hat Schreibrechte, läuft also nur auf main" "$(cat "$job")" "    if: github.ref == 'refs/heads/main'"
      enthaelt "$j: hat Schreibrechte, prüft also als Erstes die Freigabe" "$(grep -m1 -E '^\s+(- )?run:' "$job")" "bash .github/freigabe/pruefen.sh"
    elif grep -q -E '^    uses:' "$job"; then
      # Ein Job, der einen anderen Ablauf aufruft, gibt ihm nur die Rechte, die er selbst nennt.
      enthaelt "$j: ruft einen Ablauf auf, nennt also seine Rechte" "$(cat "$job")" "    permissions:"
    fi
  done
done

# Fremde Bausteine hängen an einem festen Commit (40 Zeichen), dahinter steht die Version. Eine Marke wie „v7“ ließe sich
# umsetzen, ein Commit nicht. Aufrufe eigener Abläufe („./…“) zählen nicht. Kein Ablauf reicht alle Geheimnisse weiter.
for datei in "$ablaeufe"/*.yml; do
  b=$(basename "$datei")
  lose=$(sed -n -E 's/^\s*(- )?uses:\s*//p' "$datei" | grep -v '^\./' | grep -v -E '^[^@ ]+@[0-9a-f]{40} # v[0-9]+(\.[0-9]+)+$' || true)
  pruefe "$b: Bausteine hängen an einem festen Commit" "$lose" ""
  ohne "$b: reicht nicht alle Geheimnisse weiter" "$(sed 's/#.*//' "$datei" | tr -d ' ')" "secrets:inherit"
done

# „Version veröffentlichen“ bescheinigt die Pakete, prüft die Bescheinigung und lässt das neue Programm und das der
# bisher neuesten Version die Pakete prüfen, wie es die Update-Funktion tut, bevor es veröffentlicht.
v="$ablaeufe/version.yml"
zeile() { grep -n -m1 -E "$1" "$v" | cut -d: -f1 || true; }
bauen=$(zeile '\./paket\.sh'); bescheinigen=$(zeile 'uses: actions/attest@'); nachpruefen=$(zeile 'gh attestation verify'); raus=$(zeile 'gh release create')
selbst=$(zeile '^\s+bash \.github/herkunft/programm_prueft\.sh '); vorige=$(zeile '^\s+bash \.github/herkunft/vorversion_prueft\.sh ')
pruefe "version.yml: alle sechs Schritte da" "$([ -n "$bauen" ] && [ -n "$bescheinigen" ] && [ -n "$nachpruefen" ] && [ -n "$selbst" ] && [ -n "$vorige" ] && [ -n "$raus" ] && echo ja)" ja
pruefe "version.yml: Reihenfolge bauen, bescheinigen, nachprüfen, Programme fragen, veröffentlichen" "$([ "${bauen:-0}" -lt "${bescheinigen:-0}" ] && [ "${bescheinigen:-0}" -lt "${nachpruefen:-0}" ] && [ "${nachpruefen:-0}" -lt "${selbst:-0}" ] && [ "${selbst:-0}" -lt "${vorige:-0}" ] && [ "${vorige:-0}" -lt "${raus:-0}" ] && echo ja)" ja
# Gefragt werden das Programm aus dem Paket und die Pakete, die gleich veröffentlicht werden. Kein Schritt dazwischen darf scheitern dürfen.
enthaelt "version.yml: das Programm aus dem Paket prüft die Pakete" "$(cat "$v")" 'bash .github/herkunft/programm_prueft.sh --mild "probe/SC-Cockpit-$V/sc-cockpit" dist/*'
enthaelt "version.yml: das Programm der bisherigen Version prüft die Pakete" "$(cat "$v")" 'bash .github/herkunft/vorversion_prueft.sh "$V" "probe/SC-Cockpit-$V/sc-cockpit" dist/*'
regeln=$(zeile '^\s+run: bash pruefwerkzeug/regeln\.sh$')
pruefe "version.yml: die JavaScript-Prüfungen laufen vor dem Bauen" "$([ -n "$regeln" ] && [ "$regeln" -lt "${bauen:-0}" ] && echo ja)" ja
ohne "version.yml: kein Schritt darf scheitern" "$(sed 's/#.*//' "$v")" "continue-on-error"
ohne "version.yml: kein Schritt wird übersprungen" "$(sed 's/#.*//' "$v" | grep -E '^\s+if:' | grep -v "if: github.ref == 'refs/heads/main'" || true)" "if:"
for recht in "id-token: write" "attestations: write" "contents: write"; do
  enthaelt "version.yml: Recht $recht" "$(cat "$v")" "$recht"
done

if [ "$schlecht" -gt 0 ]; then echo "$schlecht von $punkte Prüfpunkten fehlgeschlagen."; exit 1; fi
echo "Probe bestanden: $punkte Prüfpunkte."
