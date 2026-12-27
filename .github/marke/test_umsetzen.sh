#!/usr/bin/env bash
# Probe für umsetzen.sh an einem nachgebauten Repository (SHA-256 wie das echte), ohne Netz: bash .github/marke/test_umsetzen.sh
# Baut in einem Wegwerf-Ordner nach, was am 27.12.2026 mit v5.9.0 geschah: Der Merge über den Knopf wird veröffentlicht,
# danach ersetzt ein inhaltsgleicher Merge den Kopf von main. Dazu die Fälle, in denen das Skript nichts ändern darf.
set -euo pipefail
skript="$(cd "$(dirname "$0")" && pwd)/umsetzen.sh"
ordner=$(mktemp -d); trap 'rm -rf "$ordner"' EXIT
cd "$ordner"
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null GIT_AUTHOR_DATE='2026-12-27T00:00:00Z' GIT_COMMITTER_DATE='2026-12-27T00:00:00Z'
als() { GIT_AUTHOR_NAME="$1" GIT_AUTHOR_EMAIL="$2" GIT_COMMITTER_NAME="$1" GIT_COMMITTER_EMAIL="$2" "${@:3}"; }
punkte=0; schlecht=0
pruefe() { punkte=$((punkte + 1)); if [ "$2" = "$3" ]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   ist:  $2"; echo "   soll: $3"; fi; }
enthaelt() { punkte=$((punkte + 1)); if [[ $2 == *"$3"* ]]; then :; else schlecht=$((schlecht + 1)); echo "FEHLER: $1"; echo "   Ausgabe: $2"; echo "   erwartet darin: $3"; fi; }
marke() { git --git-dir="$ordner/origin.git" rev-parse -q --verify "refs/tags/$1" || true; }

git init -q --bare --object-format=sha256 -b main origin.git
git init -q --object-format=sha256 -b main bau; cd bau; git remote add origin ../origin.git
echo a > a; git add a; als Claude noreply@example.org git commit -q -m A; A=$(git rev-parse HEAD)
git checkout -q -b thema; echo b > b; git add b; als Claude noreply@example.org git commit -q -m B; B=$(git rev-parse HEAD)
# der Merge über den Knopf (trägt die Adresse des Kontos) und die veröffentlichte Version
git checkout -q main; als Mensch mensch@example.org git merge -q --no-ff -m "Merge pull request" thema; KNOPF=$(git rev-parse HEAD)
git push -q origin main; git push -q origin "$KNOPF:refs/tags/v1.0.0"
# main wird durch einen inhaltsgleichen Merge mit denselben Eltern ersetzt
git checkout -q --detach "$A"; GIT_AUTHOR_DATE='2026-12-27T00:30:00Z' GIT_COMMITTER_DATE='2026-12-27T00:30:00Z' als Claude noreply@example.org git merge -q --no-ff -m "Merge pull request" "$B"; SAUBER=$(git rev-parse HEAD)
pruefe "Aufbau: beide Merges haben denselben Inhalt und sind verschiedene Commits" "$(git rev-parse "$KNOPF^{tree}") $([ "$KNOPF" != "$SAUBER" ] && echo verschieden)" "$(git rev-parse "$SAUBER^{tree}") verschieden"
git push -q --force origin "$SAUBER:refs/heads/main"
# weitere Marken, an denen das Skript nichts ändern darf oder genau weiß, was zu tun ist
git push -q origin "$A:refs/tags/v0.9.0"                                              # liegt auf main
als Claude noreply@example.org git tag -a -m "mit Text" v1.0.1 "$KNOPF"; git push -q origin refs/tags/v1.0.1    # annotiert
git checkout -q --detach "$A"; echo x > x; git add x; als Claude noreply@example.org git commit -q -m X; X=$(git rev-parse HEAD)
git push -q origin "$X:refs/tags/v1.0.2"                                              # Inhalt gibt es auf main nicht
Y=$(als Claude noreply@example.org git commit-tree -m Y "$B^{tree}"); git push -q origin "$Y:refs/tags/v1.0.3"   # Inhalt zweimal auf main (B und der Merge), Eltern passen zu keinem
Z=$(als Claude noreply@example.org git commit-tree -m Z "$A^{tree}"); git push -q origin "$Z:refs/tags/v1.0.4"   # Inhalt genau einmal auf main (A)
git push -q origin "$KNOPF:refs/tags/v1.0.5"                                          # wird während des Umsetzens von jemand anderem geändert
git push -q origin "$KNOPF:refs/tags/nicht-version"                                   # keine Versionsmarke: bleibt außen vor
cd ..

git clone -q origin.git klon; cd klon
# 1 nur prüfen
aus=$(bash "$skript" --nur-pruefen v1.0.0 2>&1) && status=0 || status=$?
pruefe "Nur prüfen: Ende 0" "$status" 0
enthaelt "Nur prüfen: sagt, was geschähe" "$aus" "v1.0.0: würde von ${KNOPF:0:7} auf ${SAUBER:0:7} umgesetzt"
pruefe "Nur prüfen: Die Marke ist unverändert" "$(marke v1.0.0)" "$KNOPF"
# 2 Fehlaufrufe
aus=$(bash "$skript" main 2>&1) && status=0 || status=$?; pruefe "Kein Versionsname: Ende 2" "$status" 2
aus=$(bash "$skript" --quatsch 2>&1) && status=0 || status=$?; pruefe "Unbekannter Schalter: Ende 2" "$status" 2
aus=$(bash "$skript" v9.9.9 2>&1) && status=0 || status=$?; pruefe "Marke, die es nicht gibt: Ende 1" "$status" 1
enthaelt "Marke, die es nicht gibt: Meldung" "$aus" "FEHLER v9.9.9: Diese Marke gibt es im Repository nicht."
# 3 während des Umsetzens ändert jemand anderes die Marke: Das Repository lehnt ab
printf '#!/bin/sh\ngit --git-dir="%s/origin.git" update-ref refs/tags/v1.0.5 %s\n' "$ordner" "$A" > .git/hooks/pre-push; chmod +x .git/hooks/pre-push
aus=$(bash "$skript" v1.0.5 2>&1) && status=0 || status=$?; rm .git/hooks/pre-push
pruefe "Marke zwischendurch geändert: Ende 1" "$status" 1
enthaelt "Marke zwischendurch geändert: Meldung" "$aus" "FEHLER v1.0.5: Das Repository hat die Änderung abgelehnt."
pruefe "Marke zwischendurch geändert: Die fremde Änderung bleibt stehen" "$(marke v1.0.5)" "$A"
# 4 alle Versionsmarken auf einmal
aus=$(bash "$skript" 2>&1) && status=0 || status=$?
pruefe "Alle Marken: Ende 1, weil drei Marken nicht umgesetzt werden können" "$status" 1
enthaelt "v0.9.0 liegt auf main" "$aus" "v0.9.0: liegt auf main (${A:0:7}), nichts zu tun."
enthaelt "v1.0.0 umgesetzt" "$aus" "v1.0.0: umgesetzt von ${KNOPF:0:7} auf ${SAUBER:0:7}."
enthaelt "v1.0.1 annotiert" "$aus" "FEHLER v1.0.1: Die Marke trägt einen eigenen Text (annotiert)."
enthaelt "v1.0.2 ohne Gegenstück" "$aus" "FEHLER v1.0.2: Die Marke zeigt auf ${X:0:7}, und auf main gibt es keinen Commit mit demselben Inhalt."
enthaelt "v1.0.3 mehrdeutig" "$aus" "FEHLER v1.0.3: Auf main haben 2 Commits denselben Inhalt wie ${Y:0:7}"
enthaelt "v1.0.4 eindeutig" "$aus" "v1.0.4: umgesetzt von ${Z:0:7} auf ${A:0:7}."
enthaelt "v1.0.5 liegt nach der fremden Änderung auf main" "$aus" "v1.0.5: liegt auf main (${A:0:7}), nichts zu tun."
pruefe "Marken im Repository danach" "$(marke v0.9.0) $(marke v1.0.0) $(marke v1.0.2) $(marke v1.0.3) $(marke v1.0.4) $(marke nicht-version)" "$A $SAUBER $X $Y $A $KNOPF"
pruefe "Die annotierte Marke ist unverändert" "$(git --git-dir=../origin.git rev-parse 'refs/tags/v1.0.1^{commit}')" "$KNOPF"
pruefe "main ist unverändert" "$(git --git-dir=../origin.git rev-parse refs/heads/main)" "$SAUBER"
pruefe "Im Klon bleibt vom Nachsehen nichts liegen" "$(git for-each-ref refs/umsetzen/ | wc -l | tr -d ' ')" 0
# 5 noch einmal: nichts mehr zu tun für v1.0.0
aus=$(bash "$skript" v1.0.0 2>&1) && status=0 || status=$?
pruefe "Zweiter Lauf: Ende 0" "$status" 0
enthaelt "Zweiter Lauf: nichts zu tun" "$aus" "v1.0.0: liegt auf main (${SAUBER:0:7}), nichts zu tun."
# 6 Zusammenfassung für GitHub
GITHUB_STEP_SUMMARY="$ordner/zusammenfassung.md" bash "$skript" v1.0.0 >/dev/null
enthaelt "Zusammenfassung für GitHub" "$(cat "$ordner/zusammenfassung.md")" "- v1.0.0: liegt auf main"
cd ..
# 7 flaches Abbild
git clone -q --depth 1 "file://$ordner/origin.git" flach; cd flach
aus=$(bash "$skript" v1.0.0 2>&1) && status=0 || status=$?
pruefe "Flaches Abbild: Ende 2" "$status" 2
cd ..

echo "umsetzen.sh: $punkte Prüfpunkte, $([ "$schlecht" = 0 ] && echo 'alles in Ordnung' || echo "$schlecht Fehler")"
[ "$schlecht" = 0 ]
