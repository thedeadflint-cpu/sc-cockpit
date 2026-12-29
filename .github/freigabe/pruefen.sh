#!/usr/bin/env bash
# Prüft, ob die Umgebung, an der die Freigabe hängt, auf GitHub wirklich geschützt ist. Erster Schritt der Abläufe
# „Version veröffentlichen“ und „Alte Versionen verbergen“.
#
#   pruefen.sh [Name der Umgebung]     Vorgabe: freigabe
#
# Warum: Ein Ablauf mit „environment: freigabe“ hält an, bis der Betreuer ihn auf GitHub freigibt, aber nur, wenn die
# Umgebung dort mit „Required reviewers“ eingerichtet ist. Fehlt sie, legt GitHub sie beim ersten Lauf von selbst an,
# ohne jeden Schutz, und der Lauf liefe ohne Freigabe durch. Dasselbe gilt, wenn jemand die Freigabe in den
# Einstellungen wieder herausnimmt. Dieses Skript bricht in beiden Fällen ab, bevor etwas gebaut oder geändert wird.
#
# Braucht gh mit einem Token (GH_TOKEN), jq und GITHUB_REPOSITORY (Besitzer/Name). Mit GITHUB_RUN_ID nennt es
# außerdem, wer diesen Lauf freigegeben hat; gelingt das nicht, ist es kein Fehler.
# Ende 0: geschützt. Ende 1: nicht geschützt oder nicht feststellbar. Ende 2: falscher Aufruf.
set -euo pipefail

if [ $# -gt 1 ]; then echo "FEHLER: Höchstens eine Angabe, den Namen der Umgebung." >&2; exit 2; fi
name="${1:-freigabe}"
if ! [[ $name =~ ^[a-z0-9_-]+$ ]]; then echo "FEHLER: „$name“ ist kein Name einer Umgebung (Kleinbuchstaben, Ziffern, - und _)." >&2; exit 2; fi
repo="${GITHUB_REPOSITORY:?GITHUB_REPOSITORY fehlt}"
wo="https://github.com/$repo/settings/environments"

fehler() { if [ "${GITHUB_ACTIONS:-}" = true ]; then echo "::error::$1"; else echo "FEHLER: $1" >&2; fi; }

if ! antwort=$(gh api "repos/$repo/environments/$name"); then
  fehler "Die Umgebung „$name“ ließ sich nicht abfragen. Ohne Nachweis der Freigabe geht es nicht weiter. Einrichten: $wo"
  exit 1
fi
# Je Zeile ein Prüfer: Name eines Kontos oder eines Teams. Eine Regel ohne Prüfer zählt nicht.
if ! pruefer=$(jq -r '[.protection_rules[]? | select(.type == "required_reviewers") | .reviewers[]?
                       | (.reviewer.login // .reviewer.slug // .reviewer.name // empty)] | unique | join(", ")' <<< "$antwort"); then
  fehler "Die Antwort von GitHub zur Umgebung „$name“ ließ sich nicht lesen. Ohne Nachweis der Freigabe geht es nicht weiter."
  exit 1
fi
if [ -z "$pruefer" ]; then
  fehler "Die Umgebung „$name“ verlangt keine Freigabe: Unter „Required reviewers“ steht niemand. Der Lauf bricht ab, bevor etwas geschieht. Einrichten: $wo"
  exit 1
fi
echo "Umgebung „$name“: Freigabe nötig durch $pruefer."
if [ "$(jq -r '.can_admins_bypass // false' <<< "$antwort")" = true ]; then
  echo "Hinweis: Administratoren dürfen die Freigabe überspringen („Allow administrators to bypass configured protection rules“ ist an)."
fi
if [ "$(jq -r '.deployment_branch_policy == null' <<< "$antwort")" = true ]; then
  echo "Hinweis: Die Umgebung lässt jeden Zweig zu („Deployment branches and tags“ steht auf „No restriction“). Die Abläufe selbst laufen nur auf main."
fi
# Wer hat diesen Lauf freigegeben? Nur zur Auskunft im Protokoll.
if [ -n "${GITHUB_RUN_ID:-}" ]; then
  if wer=$(gh api "repos/$repo/actions/runs/$GITHUB_RUN_ID/approvals" 2>/dev/null) &&
     wer=$(jq -r '[.[]? | select(.state == "approved") | .user.login // empty] | unique | join(", ")' <<< "$wer" 2>/dev/null) && [ -n "$wer" ]; then
    echo "Diesen Lauf freigegeben hat: $wer."
  else
    echo "Wer diesen Lauf freigegeben hat, ließ sich nicht abfragen. Es steht auf der Seite des Laufs."
  fi
fi
