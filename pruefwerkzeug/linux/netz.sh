ip link set lo up; ip addr add 192.168.77.1/24 dev lo; ip addr add 192.168.77.2/24 dev lo
P=/tmp/bau/pw/SC-Cockpit-5.2.1-Pruefwerkzeug; N=/tmp/lx/netz; rm -rf $N; mkdir -p $N
PYTHONPATH=/tmp/pyg python3 /tmp/ltest/mock.py $P/home/claude/sc-cockpit/proto pilot-vanguard-missile $P/home/claude/untrusted/repos/Sokren_sc-telemetry-deck/schema/actions.json 1 >$N/mock.log 2>&1 & M=$!; sleep 2
echo '{"sc_ordner":"'$P'/tmp/fakesc4/StarCitizen","oeffnen":"nein","eingerichtet":1,"gamelog":true}' > $N/sc-cockpit.json
/tmp/lx/sc-cockpit -ordner $N 2>/dev/null & B=$!; sleep 1.5
C="curl -s -m 4 --noproxy * --interface 192.168.77.2 -c $N/c -b $N/c"; U=http://192.168.77.1:8942
$C -o /dev/null $U/; echo "Netzmodus aus: curl-Code $?"
curl -s --noproxy '*' -H 'Content-Type: application/json' -d '{"netz":true,"bestaetigt":true}' 127.0.0.1:8942/api/einstellungen >/dev/null; sleep 1
echo "ohne Schluessel: $($C -o /dev/null -w %{http_code} $U/)"
A=$(curl -s --noproxy '*' 127.0.0.1:8942/verbinden | grep -o 'http://192.168.77.1:8942/?k=[0-9a-f]*' | head -1)
curl -s -H 'Accept-Language: de' --noproxy '*' 127.0.0.1:8942/verbinden | grep -o 'Ist auf diesem PC eine Firewall[^<]*\|SC Cockpit beenden'
echo "Adresse von der Seite: $($C -L -o $N/s.html -w %{http_code} "$A") $(grep -o '<title>[^<]*' $N/s.html) Klassik: $($C -o /dev/null -w %{http_code} $U/klassik)"
timeout 3 $C -N "$U/events?hz=5" > $N/ev; echo "Datenpakete in 3 s: $(grep -c '^event: f' $N/ev), Status: $(grep -A1 'event: s' $N/ev | grep -o '"state":"[a-z]*"')"
echo "Taste: $($C -H 'Content-Type: application/json' -d '{"name":"v_lights"}' $U/api/aktion) Spiel: $(grep -c 'ACTION v_lights' $N/mock.log)"
echo "Beenden von aussen: $($C -o /dev/null -w %{http_code} -H 'Content-Type: application/json' -d '{}' $U/api/beenden)"
/tmp/lx/sc-cockpit -ordner $N -beenden 2>/dev/null; wait $B; echo "Ende: $?"; kill $M
