#!/bin/bash
# laeuft in dbus-run-session; Xvfb mit zwei gedachten Monitoren (A 1920x1080 links, B 1080x1920 rechts, hochkant)
export DISPLAY=:97 NO_AT_BRIDGE=1 LANG=de_DE.UTF-8; W=/tmp/lx/gui; rm -rf $W; mkdir -p "$W/SC Cockpit" $W/home
P=/tmp/bau/pw/SC-Cockpit-5.2.1-Pruefwerkzeug
Xvfb :97 -screen 0 3000x1920x24 >/dev/null 2>&1 & XV=$!; sleep 1.2
openbox >/dev/null 2>&1 & OB=$!; sleep .6
OUT=$(xrandr | awk '/ connected/{print $1;exit}')
xrandr --setmonitor A 1920/500x1080/280+0+0 $OUT; xrandr --setmonitor B 1080/280x1920/500+1920+0 none; xrandr --listmonitors
mkdir -p "$W/home/Games/star-citizen/drive_c/Program Files/Roberts Space Industries"; cp -r $P/tmp/fakesc4/StarCitizen "$W/home/Games/star-citizen/drive_c/Program Files/Roberts Space Industries/"
PYTHONPATH=/tmp/pyg python3 /tmp/ltest/mock.py $P/home/claude/sc-cockpit/proto pilot-vanguard-missile $P/home/claude/untrusted/repos/Sokren_sc-telemetry-deck/schema/actions.json 1 >$W/mock.log 2>&1 & MK=$!
mkfifo $W/in; /tmp/lx/watcher <$W/in >$W/watch.log 2>&1 & WA=$!; exec 9>$W/in; sleep 1
cp /tmp/lx/sc-cockpit "$W/SC Cockpit/"; echo '{"port":8961,"browser_optionen":["--no-sandbox"],"eingerichtet":1,"gamelog":true}' > "$W/SC Cockpit/sc-cockpit.json"
export HOME=$W/home TMPDIR=$W/tmp; mkdir -p $TMPDIR
B="$W/SC Cockpit/sc-cockpit"; lage(){ local i=$(xdotool search --class sc-cockpit 2>/dev/null | while read x; do [ "$(xdotool getwindowname $x)" = "SC Cockpit" ] && echo $x; done | head -1); [ -z "$i" ] && { echo "kein Fenster"; return; }; echo "$(xdotool getwindowgeometry --shell $i | tr '\n' ' ') $(xprop -id $i _NET_WM_STATE | cut -d= -f2)"; }
anz(){ xprop -root _NET_CLIENT_LIST | tr ',' '\n' | grep -c 0x; }
warte(){ for i in $(seq 40); do [ "$(lage)" != "kein Fenster" ] && break; sleep .25; done; sleep 2.5; }
fen(){ xdotool search --class sc-cockpit | while read x; do [ "$(xdotool getwindowname $x)" = "SC Cockpit" ] && echo $x; done | head -1; }
post(){ curl -s --noproxy '*' -H 'Content-Type: application/json' -d "$2" 127.0.0.1:8961$1; }
"$B" 2>$W/err1 & PR=$!; warte
echo "1 Start zwei Monitore, erwartet Vollbild auf B: $(lage)"
import -window root $W/bild1.png 2>/dev/null || xwd -root -silent > $W/bild1.xwd
"$B" 2>>$W/err1; sleep 1; echo "2 zweiter Start: Rueckgabe $?, Fenster: $(anz)"
# Seit 5.15.0 schaltet der Eintrag „Netzmodus“ im Menü nur noch aus und öffnet sonst „Tablet verbinden“ mit der Warnung.
# Eingeschaltet wird hier deshalb über die Schnittstelle, mit Bestätigung. Der Schlüssel steht nicht mehr lesbar in der Datei.
echo menu >&9; echo tap >&9; post /api/einstellungen '{"netz":true,"bestaetigt":true}' >/dev/null; sleep 1.5; echo menu >&9; sleep .5
echo "3 Netzmodus: $(curl -s --noproxy '*' 127.0.0.1:8961/api/info | grep -o '"netz":[a-z]*\|"monitore":\[[^]]*\]' | tr '\n' ' ') "
KEY=$(curl -s --noproxy '*' 127.0.0.1:8961/api/info | grep -o '?k=[0-9a-f]*' | head -1 | cut -c4-)
post /api/einstellungen '{"vollbild":false}' >/dev/null
{ xdotool windowactivate --sync $(fen) key alt+F4; sleep 1; echo "zu: $(lage)"; }; sleep 1; echo tap >&9; warte; echo "4 Fenster statt Vollbild auf B: $(lage)"
xdotool windowsize $(fen) 800 900 windowmove $(fen) 300 80; sleep 9; L1=$(lage); echo "5 verschoben: $L1  gemerkt: $(tr -d '\n ' < "$W/SC Cockpit/sc-cockpit.json" | grep -o '"fenster":[^]]*]')"
"$B" -beenden; wait $PR; echo "6 -beenden: Code $?, Fenster danach: $(sleep .7; lage)"
"$B" 2>>$W/err1 & PR=$!; warte; echo "7 Neustart am alten Platz: $(lage)"
post /api/einstellungen '{"monitor":"1"}' >/dev/null; { xdotool windowactivate --sync $(fen) key alt+F4; sleep 1; echo "zu: $(lage)"; }; sleep 5; "$B" 2>/dev/null; warte; echo "8 Monitor 1 gewaehlt: $(lage)"
"$B" -menueeintrag; cat $HOME/.local/share/applications/sc-cockpit.desktop | grep Exec; command -v desktop-file-validate && desktop-file-validate $HOME/.local/share/applications/sc-cockpit.desktop && echo gueltig
"$B" -menueeintrag-entfernen; ls $HOME/.local/share/applications
echo "klick Beenden" >&9; for i in 1 2 3 4 5 6; do kill -0 $PR 2>/dev/null || break; sleep .5; done; kill -0 $PR 2>/dev/null && { echo "LAEUFT NOCH"; kill $PR; }; wait $PR; echo "9 Beenden im Menue: Code $?"
echo "--- watcher"; cat $W/watch.log; echo "--- log"; cat "$W/SC Cockpit/sc-cockpit.log"; echo "--- err"; grep -v "^20" $W/err1 | head
# ohne D-Bus und ohne X
env -u DBUS_SESSION_BUS_ADDRESS -u DISPLAY DBUS_SESSION_BUS_ADDRESS=unix:path=/nix "$B" -kein-fenster 2>$W/err2 & PR=$!; sleep 1.5; post /api/beenden '{}'; wait $PR; echo "10 ohne D-Bus/X: Code $?"; tail -3 $W/err2
kill $MK $WA $OB $XV 2>/dev/null
