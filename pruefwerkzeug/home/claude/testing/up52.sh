#!/bin/bash
# Test-Spiel und Brücke (neu gebaut) starten. FRISCH=1 leert die Profile, MOCK=1 startet auch das Test-Spiel neu, SPRACHE=en stellt Englisch ein,
# LOOK=leitstand stellt alle drei Profile auf diese Ansicht. Die Auswahl beim Start ist dabei abgestellt ("wahl":0), damit die
# Prüfskripte unter / gleich die Ansicht bekommen; WAHL=1 lässt sie an. Die reduzierte Kampfansicht (seit 5.19.0 ab Werk an) ist
# in den Profilen ebenfalls abgestellt ("gefecht":{"an":0}), damit Kampf und Turret die gewohnte Fassung zeigen, für die diese
# Skripte geschrieben sind; GEFECHT=1 lässt sie an.
set -e
if [ "$MOCK" = "1" ] || ! pgrep -f mock_game3.py >/dev/null; then
  M=$(cat /tmp/mock3.pid 2>/dev/null || true); [ -n "$M" ] && grep -qa mock_game3 /proc/$M/cmdline 2>/dev/null && kill $M || true; sleep 0.4
  cd /home/claude/testing
  setsid nohup python3 mock_game3.py /home/claude/sc-cockpit/proto pilot-vanguard-missile /home/claude/untrusted/repos/Sokren_sc-telemetry-deck/schema/actions.json 1 > /tmp/mock3.log 2>&1 < /dev/null &
  echo $! > /tmp/mock3.pid
  sleep 2.5
fi
cd /home/claude/sc5/ui && python3 build.py >/dev/null
node -e "const fs=require('fs');for(const f of ['klassik.html','leitstand.html','start.html']){const h=fs.readFileSync('/home/claude/sc5/bridge/assets/ui/'+f,'utf8');const m=h.match(/<script>([\s\S]*)<\/script>\s*<\/body>/);try{new Function(m[1])}catch(e){console.log('SYNTAXFEHLER in',f,e.message);process.exit(1)}}"
cd /home/claude/sc5/bridge && export GOPROXY=direct GOSUMDB=off GOFLAGS=-mod=mod GOTOOLCHAIN=local PATH=$PATH:/usr/local/go/bin && go build -o /tmp/sc5bin/sc-cockpit .
B=$(cat /tmp/sc5.pid 2>/dev/null || true); [ -n "$B" ] && grep -qa sc5bin /proc/$B/cmdline 2>/dev/null && kill $B || true; sleep 0.5
mkdir -p /tmp/sc5run
[ "$FRISCH" = "1" ] && rm -f /tmp/sc5run/profile.json
if [ "$FRISCH" = "1" ] || [ -n "$LOOK" ]; then
  D=""; [ -n "$LOOK" ] && D="\"look\":\"$LOOK\""
  if [ "$WAHL" != "1" ]; then [ -n "$D" ] && D="$D,"; D="$D\"wahl\":0"; fi
  if [ "$GEFECHT" != "1" ]; then [ -n "$D" ] && D="$D,"; D="$D\"gefecht\":{\"an\":0}"; fi
  [ -n "$D" ] && echo "{\"v\":1,\"pc\":1,\"netz\":2,\"profile\":[{\"daten\":{$D}},{\"daten\":{$D}},{\"daten\":{$D}}]}" > /tmp/sc5run/profile.json
fi
python3 - <<PY
import json,os
p='/tmp/sc5run/sc-cockpit.json'
c=json.load(open(p)) if os.path.exists(p) else {"port":8942,"sc_ordner":"/tmp/fakesc4/StarCitizen","oeffnen":"nein"}
c["sprache"]=os.environ.get("SPRACHE","de"); c["netzmodus"]=False
c["eingerichtet"]=1; c.setdefault("gamelog", True)  # seit 5.15.0: ohne das kaeme unter / die Einrichtung, und die Game.log bliebe ungelesen
json.dump(c,open(p,'w'),indent=1)
PY
setsid nohup /tmp/sc5bin/sc-cockpit -ordner /tmp/sc5run -kein-fenster > /tmp/sc5run/out.txt 2>&1 < /dev/null &
echo $! > /tmp/sc5.pid; sleep 1.3; echo "läuft"
