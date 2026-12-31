package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// Eine hängende Anzeige bekommt danach nur das neueste Datenpaket, aber jeden Zustand und jedes Ereignis.
func TestPufferJeAnzeige(t *testing.T) {
	h := newHub()
	c := newClient(time.Nanosecond, "x")
	h.clients[c] = struct{}{}
	for i := 0; i < 500; i++ {
		m := map[string]any{"header": map[string]any{"nr": i}}
		if i == 7 {
			m["events"] = map[string]any{"events": []any{map[string]any{"type": "GAME_EVENT_TYPE_ACTOR_DEAD"}}}
		}
		h.publishFrame(m)
	}
	h.setStatus("game_offline", "a")
	h.setStatus("connected", "")
	h.set("p", map[string]any{"n": 1})
	h.set("p", map[string]any{"n": 2})
	got := ""
	for _, b := range h.nimm(c) {
		got += string(b)
	}
	pruefe(t, "Pakete", strings.Count(got, "event: f"), 1)
	pruefe(t, "neuestes", strings.Contains(got, `"nr":499`), true)
	pruefe(t, "Ereignis", strings.Count(got, "ACTOR_DEAD"), 1)
	pruefe(t, "Status nur der letzte", strings.Count(got, "event: s") == 1 && strings.Contains(got, `"connected"`), true)
	pruefe(t, "Profilmeldungen", strings.Count(got, "event: p"), 2)
	pruefe(t, "überholt", c.ersetzt, 499)
	pruefe(t, "danach leer", len(h.nimm(c)), 0)
	h.set("g", 1)
	for i := 0; i < 1000; i++ {
		h.mu.Lock()
		c.lege("e", []byte("x"))
		h.mu.Unlock()
	}
	pruefe(t, "Obergrenze", len(c.wichtig), maxWartend)
	pruefe(t, "Zustand bleibt trotz vieler Ereignisse", c.wichtig[0].art, "g")
}

func h2Server(t *testing.T, f http.HandlerFunc) *gameClient {
	t.Helper()
	ln, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	s := &http.Server{Handler: f, Protocols: new(http.Protocols)}
	s.Protocols.SetUnencryptedHTTP2(true)
	go s.Serve(ln)
	t.Cleanup(func() { s.Close() })
	_, p, _ := net.SplitHostPort(ln.Addr().String())
	port, _ := strconv.Atoi(p)
	return newGameClient("127.0.0.1", port)
}

// Schweigt das Spiel, bleibt der Strom offen, solange warten es erlaubt. Sonst endet er mit errStumm.
func TestStromUeberstehtPause(t *testing.T) {
	c := h2Server(t, func(rw http.ResponseWriter, r *http.Request) {
		rw.Header().Set("Content-Type", "application/grpc")
		rw.Write(frameMsg([]byte("a")))
		rw.(http.Flusher).Flush()
		time.Sleep(450 * time.Millisecond)
		rw.Write(frameMsg([]byte("b")))
		rw.(http.Flusher).Flush()
		<-r.Context().Done()
	})
	var n, gefragt atomic.Int64
	err := c.Stream(context.Background(), "X", "", nil, 100*time.Millisecond, func() bool { gefragt.Add(1); return n.Load() < 2 }, func([]byte) { n.Add(1) })
	pruefe(t, "Pakete trotz Pause", n.Load(), 2)
	pruefe(t, "Ende", errors.Is(err, errStumm), true)
	if gefragt.Load() < 3 {
		t.Errorf("nur %d Nachfragen", gefragt.Load())
	}
	n.Store(0)
	err = c.Stream(context.Background(), "X", "", nil, 100*time.Millisecond, func() bool { return false }, func([]byte) { n.Add(1) })
	pruefe(t, "ohne Geduld", []any{n.Load(), errors.Is(err, errStumm)}, []any{1, true})
}

func TestNochWarten(t *testing.T) {
	var art atomic.Int32
	a := &App{game: h2Server(t, func(rw http.ResponseWriter, r *http.Request) {
		if art.Load() == 0 {
			select {
			case <-r.Context().Done():
			case <-time.After(8 * time.Second):
			}
			return
		}
		rw.Header().Set("Content-Type", "application/grpc")
		rw.Write(frameMsg(nil))
	})}
	pruefe(t, "Spiel antwortet gar nicht: warten", a.nochWarten("p", 12*time.Second), true)
	pruefe(t, "nach drei Minuten nicht mehr", a.nochWarten("p", 4*time.Minute), false)
	art.Store(1)
	pruefe(t, "Spiel antwortet: neu verbinden", a.nochWarten("p", 12*time.Second), false)
}

// Standort, Schiff und Vorgänge sind nach einem Neustart des Programms noch da, auch ohne Spiel.
func TestHandelUeberstehtNeustart(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 2000000, "Nyx", "Delamar", "Levski")
	h.logZeile(zeileKauf(u.t, 120, 1036801))
	lauf(h, u, 5, 963199) // Verbindung weg, wieder da: das Spiel nennt noch keinen Ort
	z := h.zustand(u.t)
	pruefe(t, "Ort bleibt", []any{z["ort"], z["ortAlt"]}, []any{[]string{"Nyx", "Delamar", "Levski"}, true})
	h.logDatei(filepath.Join("x", "StarCitizen", "LIVE", "Game.log")) // neue Datei, der Kauf war noch nicht bestätigt
	pruefe(t, "Kauf zählt", len(h.buch().Vorgaenge), 1)
	h.flush()
	n := newHandel(nil, h.path)
	z = n.zustand(u.t)
	pruefe(t, "nach Neustart", []any{z["ort"], z["ortAlt"], len(n.buch().Vorgaenge), len(n.buch().Schiffe), n.buch().Stand}, []any{[]string{"Nyx", "Delamar", "Levski"}, true, 1, 1, 963199})
	r := n.routen(routenFilter{Ab: "hier"})
	pruefe(t, "Routen ab letztem Ort", r["ort"], []string{"Nyx", "Delamar", "Levski"})
	// anderer Kanal: der Ort des einen gilt nicht im anderen
	h.logDatei(filepath.Join("x", "StarCitizen", "PTU", "Game.log"))
	pruefe(t, "PTU ohne Ort", len(h.zustand(u.t)["ort"].([]string)), 0)
}

func TestHandelSicherung(t *testing.T) {
	p := filepath.Join(t.TempDir(), "handel.json")
	gut := `{"v":1,"buecher":{"LIVE":{"stand":5,"start":1,"nr":3}}}`
	os.WriteFile(p, []byte(gut), 0o600)
	h := newHandel(nil, p)
	h.flush()
	os.WriteFile(p, []byte(`{"v":1,"bue`), 0o600) // Stromausfall mitten im Schreiben
	h = newHandel(nil, p)
	pruefe(t, "aus der Sicherung", h.buch().Stand, 5)
	h.flush()
	h = newHandel(nil, p)
	pruefe(t, "wieder gespeichert", h.buch().Stand, 5)
	os.Remove(p)
	h = newHandel(nil, p)
	pruefe(t, "gelöscht heißt neu", h.buch().Stand, 0)
}

func TestKassenbuchKommtMit(t *testing.T) {
	alt, neu := t.TempDir(), t.TempDir()
	os.WriteFile(filepath.Join(alt, "handel.json"), []byte(`{"v":1}`), 0o600)
	os.WriteFile(filepath.Join(neu, "sc-cockpit.json"), []byte(`{}`), 0o600)
	adoptFrom(alt, neu)
	b, _ := os.ReadFile(filepath.Join(neu, "handel.json"))
	pruefe(t, "übernommen", string(b), `{"v":1}`)
	os.WriteFile(filepath.Join(alt, "handel.json"), []byte(`{"v":2}`), 0o600)
	adoptFrom(alt, neu)
	b, _ = os.ReadFile(filepath.Join(neu, "handel.json"))
	pruefe(t, "nicht überschrieben", string(b), `{"v":1}`)
}

// Was eine Ansicht über ihre Einstellungen meldet, kommt nur gesiebt in die Datei.
func TestMessGüte(t *testing.T) {
	roh := map[string]any{"guete": "hoch", "bildrate": 30.0, "glatt": false, "bild_b": 1920.0, "krissel": "voll",
		"Name": "x", "zu_langer_name_fuer_ein_feld": 1.0, "leer zeichen": 1.0, "text": "Basti fliegt nach Hurston", "pfad": "C:\\Users", "liste": []any{1.0}, "kind": map[string]any{"a": 1.0}, "nichts": nil, "": 1.0}
	g := messGüte(roh)
	pruefe(t, "durchgelassen", fmt.Sprint(g), "map[bild_b:1920 bildrate:30 glatt:false guete:hoch krissel:voll]")
	viele := map[string]any{}
	for i := 0; i < 40; i++ {
		viele[fmt.Sprintf("k%02d", i)] = float64(i)
	}
	pruefe(t, "höchstens 16 Einträge", len(messGüte(viele)), 16)
	pruefe(t, "nichts gemeldet", len(messGüte(nil)), 0)
}

// Jeder Wechsel einer Warnleuchte steht einmal im Messprotokoll: beim Einsteigen alle, danach nur, was sich geändert hat.
func TestMessWarnleuchten(t *testing.T) {
	m := newMessung(filepath.Join(t.TempDir(), "messung"))
	now := time.Date(2026, 12, 30, 20, 0, 0, 0, time.UTC)
	m.jetzt = func() time.Time { return now }
	bild := func(radr, hit string) map[string]any {
		f := paket(4711, "Geheimort")
		st := f["vehicle"].(map[string]any)["state"].(map[string]any)
		st["annunciators"] = map[string]any{"radr": "ANNUNCIATOR_STATE_" + radr, "hit": "ANNUNCIATOR_STATE_" + hit, "misl": "ANNUNCIATOR_STATE_NOMINAL"}
		st["masterMode"] = map[string]any{"mode": "VEHICLE_MASTER_MODE_SCM"}
		st["quantumTravel"] = map[string]any{"state": "QUANTUM_TRAVEL_STATE_IDLE"}
		return f
	}
	zuFuss := paket(4711, "Geheimort")
	delete(zuFuss, "vehicle")
	spiele := func(l ...map[string]any) {
		for _, f := range l {
			now = now.Add(50 * time.Millisecond)
			m.ausgewertet(f, time.Millisecond)
		}
	}
	spiele(bild("MINOR_ON", "NOMINAL")) // ausgeschaltet: nichts
	m.schalte(true)
	ruhe, erfasst, treffer := bild("NOMINAL", "NOMINAL"), bild("MINOR_ON", "NOMINAL"), bild("MINOR_ON", "MAJOR_FLASHING")
	spiele(zuFuss, ruhe, ruhe, erfasst, erfasst, treffer, ruhe, ruhe, zuFuss, ruhe)
	m.schalte(false)
	m.schalte(true) // neu eingeschaltet: Der Stand steht wieder ganz da
	spiele(ruhe)
	m.schalte(false)
	var ist []string
	for _, d := range m.dateien() {
		b, _ := os.ReadFile(d)
		for _, z := range strings.Split(strings.TrimSpace(string(b)), "\n") {
			var v map[string]any
			if json.Unmarshal([]byte(z), &v) != nil {
				t.Fatalf("keine JSON-Zeile: %s", z)
			}
			if v["art"] == "leuchten" {
				ist = append(ist, fmt.Sprint(v["neu"], " ", v["modus"], " ", v["qt"]))
				pruefe(t, "nur die vier Angaben und die Zeit", len(v), 5)
			}
		}
		for _, w := range []string{"4711", "Geheimort", "Cutlass"} {
			pruefe(t, "nichts Privates: "+w, strings.Contains(string(b), w), false)
		}
	}
	alle := "map[hit:NOMINAL misl:NOMINAL radr:NOMINAL] SCM IDLE"
	pruefe(t, "Zeilen", strings.Join(ist, "\n"), strings.Join([]string{alle, "map[radr:MINOR_ON] SCM IDLE", "map[hit:MAJOR_FLASHING] SCM IDLE", "map[hit:NOMINAL radr:NOMINAL] SCM IDLE", alle, alle}, "\n"))
}

func TestMessprotokoll(t *testing.T) {
	m := newMessung(filepath.Join(t.TempDir(), "messung"))
	now := time.Date(2026, 12, 22, 20, 0, 0, 0, time.UTC)
	m.jetzt = func() time.Time { return now }
	// Vordergrund: erst das Spiel, ab Sekunde 4 ein anderes Programm. Zwei Bildschirme.
	start := now
	m.vorn = func() string {
		if now.Sub(start) < 4*time.Second {
			return "spiel"
		}
		return "anderes"
	}
	m.monitore = func() []map[string]any {
		return []map[string]any{{"i": 1, "w": 2560, "h": 1440, "x": 0, "y": 0, "haupt": true}, {"i": 2, "w": 1080, "h": 1920, "x": 2560, "y": 0, "haupt": false}}
	}
	m.paket()
	pruefe(t, "aus: keine Datei", len(m.dateien()), 0)
	m.schalte(true)
	f := paket(4711, "Stanton", "Geheimort")
	f["vehicle"].(map[string]any)["state"].(map[string]any)["quantumTravel"] = map[string]any{"state": "QUANTUM_TRAVEL_STATE_TRAVELING"}
	for i := 0; i < 220; i++ {
		now = now.Add(50 * time.Millisecond)
		m.paket()
		m.ausgewertet(f, time.Millisecond)
		m.schritt()
	}
	for i := 0; i < 14; i++ {
		now = now.Add(500 * time.Millisecond)
		m.schritt()
	}
	m.paket()
	m.schalte(false)
	b, _ := os.ReadFile(m.dateien()[0])
	s := string(b)
	for _, w := range []string{`"art":"start"`, `"art":"takt"`, `"art":"spiel_stumm"`, `"qt":"TRAVELING"`, `"pause_s":7`, `"art":"ende"`} {
		pruefe(t, w, strings.Contains(s, w), true)
	}
	// Was vorn war: erste Zeile ganz das Spiel, danach nichts mehr davon. Die Bildschirme stehen in der Startzeile, ohne ihre Lage.
	var takte []map[string]any
	for _, z := range strings.Split(strings.TrimSpace(s), "\n") {
		var v map[string]any
		if json.Unmarshal([]byte(z), &v) != nil {
			t.Fatalf("keine JSON-Zeile: %s", z)
		}
		if v["art"] == "takt" {
			takte = append(takte, v)
		}
		if v["art"] == "start" {
			pruefe(t, "Bildschirme in der Startzeile", fmt.Sprint(v["monitore"]), "[map[b:2560 h:1440 haupt:true] map[b:1080 h:1920 haupt:false]]")
		}
	}
	pruefe(t, "Zeilen im Takt", len(takte) >= 3, true)
	pruefe(t, "erste Zeile: Spiel vorn", fmt.Sprint(takte[0]["vorn"], " ", takte[0]["spiel_vorn_s"]), "anderes 4")
	pruefe(t, "zweite Zeile: anderes vorn", fmt.Sprint(takte[1]["vorn"], " ", takte[1]["spiel_vorn_s"]), "anderes 0")
	pruefe(t, "Summe je Zeile höchstens ihre Dauer", takte[0]["spiel_vorn_s"].(float64) <= takte[0]["sek"].(float64), true)
	m.vorn = func() string { return "" } // nicht feststellbar: Die Felder fehlen
	m.schalte(true)
	for i := 0; i < 12; i++ {
		now = now.Add(500 * time.Millisecond)
		m.schritt()
	}
	m.schalte(false)
	b, _ = os.ReadFile(m.dateien()[len(m.dateien())-1])
	pruefe(t, "ohne Auskunft kein Feld", strings.Contains(string(b), `"art":"takt"`) && !strings.Contains(string(b), "vorn"), true)
	for _, w := range []string{"4711", "Geheimort", "Cutlass"} {
		pruefe(t, "nichts Privates: "+w, strings.Contains(s, w), false)
	}
	for i := 0; i < 8; i++ { // alte Dateien verschwinden
		now = now.Add(time.Hour)
		m.schalte(true)
		m.schalte(false)
	}
	pruefe(t, "Dateien", len(m.dateien()), messDateien)
}

// Wann zuletzt aufgezeichnet wurde: ohne Datei 0, danach auch bei ausgeschaltetem Messprotokoll (Knopf „Messprotokoll speichern“).
func TestMessLetzte(t *testing.T) {
	m := newMessung(filepath.Join(t.TempDir(), "messung"))
	if x := m.letzte(); x != 0 {
		t.Fatalf("ohne Aufzeichnung: %d", x)
	}
	vor := time.Now().Add(-2 * time.Second).UnixMilli()
	m.schalte(true)
	an := m.letzte()
	m.schalte(false)
	if aus := m.letzte(); an < vor || aus < an {
		t.Errorf("eingeschaltet %d, danach %d, Beginn der Prüfung %d", an, aus, vor)
	}
}

// Fehlt das Spiel, klopft das Programm alle zwei Sekunden an. Im Messprotokoll steht derselbe Grund dann einmal, die Versuche
// sind gezählt, und die Zeilen im Takt nennen keine Spielwerte von früher (seit 5.14.1).
func TestMessOhneSpiel(t *testing.T) {
	m := newMessung(filepath.Join(t.TempDir(), "messung"))
	now := time.Date(2026, 12, 29, 0, 54, 0, 0, time.UTC)
	m.jetzt = func() time.Time { return now }
	m.schalte(true)
	f := paket(4711, "Stanton", "Geheimort")
	f["game"].(map[string]any)["debug"] = map[string]any{"fps": 56.0, "gpuMs": 14.5}
	lauf := func(halbe int, spiel bool) { // halbe Sekunden, mit Spiel 20 Pakete je Sekunde
		for i := 0; i < halbe; i++ {
			for k := 0; k < 10; k++ {
				now = now.Add(50 * time.Millisecond)
				if spiel {
					m.paket()
					m.ausgewertet(f, time.Millisecond)
				}
			}
			m.schritt()
		}
	}
	lauf(12, true)
	m.stromEnde("read tcp 127.0.0.1:64341->127.0.0.1:2942: wsarecv: An existing connection was forcibly closed by the remote host.")
	for i := 0; i < 20; i++ { // 40 Sekunden lang läuft das Spiel nicht
		lauf(4, false)
		m.stromEnde("dial tcp 127.0.0.1:2942: connectex: No connection could be made because the target machine actively refused it.")
	}
	lauf(20, false) // verbunden, aber das Spiel schickt zehn Sekunden nichts
	m.stromEnde(errStumm.Error())
	lauf(1, false)
	lauf(12, true)
	m.stromEnde("read tcp: connection reset") // danach beginnt die Zählung neu
	lauf(4, false)
	lauf(12, true)
	m.schalte(false)
	b, _ := os.ReadFile(m.dateien()[0])
	var enden, stumm, da, mit, ohne []map[string]any
	for _, z := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		var v map[string]any
		if json.Unmarshal([]byte(z), &v) != nil {
			t.Fatalf("keine JSON-Zeile: %s", z)
		}
		switch v["art"] {
		case "strom_ende":
			enden = append(enden, v)
		case "spiel_stumm":
			stumm = append(stumm, v)
		case "spiel_wieder_da":
			da = append(da, v)
		case "takt":
			if v["pakete"].(float64) > 0 {
				mit = append(mit, v)
			} else {
				ohne = append(ohne, v)
			}
		}
	}
	pruefe(t, "jeder Grund einmal", len(enden), 4)
	pruefe(t, "Reihenfolge der Gründe", strings.Contains(fmt.Sprint(enden[0]["grund"]), "forcibly") && strings.Contains(fmt.Sprint(enden[1]["grund"]), "refused") && enden[2]["grund"] == errStumm.Error() && strings.Contains(fmt.Sprint(enden[3]["grund"]), "reset"), true)
	pruefe(t, "Zeilen ohne Spiel", len(ohne) >= 9, true)
	versuche := 0.0
	for _, v := range ohne {
		for _, k := range []string{"spiel", "spiel_fps", "gpu_ms", "qt"} {
			if _, ok := v[k]; ok {
				t.Errorf("Zeile ohne Pakete nennt %s: %v", k, v)
			}
		}
		n, _ := v["versuche"].(float64)
		versuche += n
	}
	for _, v := range mit {
		pruefe(t, "Zeile mit Spiel nennt die Lage", fmt.Sprint(v["spiel"], " ", v["spiel_fps"], " ", v["gpu_ms"]), "IN_GAME 56 14.5")
		n, _ := v["versuche"].(float64)
		versuche += n
	}
	pruefe(t, "Versuche in den Zeilen im Takt", versuche, 23)
	pruefe(t, "Schweigen mit der Lage davor", len(stumm) == 2 && stumm[0]["spiel"] == "IN_GAME", true)
	pruefe(t, "wieder da, zweimal", len(da), 2)
	pruefe(t, "erste Pause", fmt.Sprint(da[0]["pause_s"], " ", da[0]["versuche"]), "50.6 22")
	pruefe(t, "zweite Pause", fmt.Sprint(da[1]["pause_s"], " ", da[1]["versuche"]), "2.1 1")
	if _, ok := da[0]["spiel"]; ok {
		t.Errorf("spiel_wieder_da nennt die Lage von vor der Pause: %v", da[0])
	}
}

// Ausrüstung anderer Spieler merkt sich das Programm nicht, auch nicht vorübergehend. Ohne den eigenen Namen merkt es
// sich gar keine und hält nur fest, dass Zeilen offen sind.
func TestFremdeAusruestungBleibtDraussen(t *testing.T) {
	a := &App{items: map[string][2]string{}}
	g := newGameLog(a)
	zeile := "<2026-12-22T20:%02d:%02d.000Z> <AttachmentReceived> Player[%s] Attachment[a, klasse_x, %d] Status[x] Port[wep_stocked_2]"
	g.handle(fmt.Sprintf(zeile, 0, 0, "Ich", 1))
	pruefe(t, "ohne Namen nichts gemerkt", len(g.equip), 0)
	pruefe(t, "ohne Namen offen", g.offen, true)
	g.lastName = "Ich"
	g.reset()
	g.handle(fmt.Sprintf(zeile, 0, 0, "Ich", 1))
	g.dirty = false
	for i := 0; i < 900; i++ {
		g.handle(fmt.Sprintf(zeile, i/60, i%60, fmt.Sprint("P", i), i))
	}
	pruefe(t, "Spieler", len(g.equip), 1)
	pruefe(t, "eigene bleibt", len(g.equip["Ich"]), 1)
	pruefe(t, "Anzeige unberührt", g.dirty, false)
	pruefe(t, "nichts offen", g.offen, false)
	pruefe(t, "Zeilen gezählt", g.seen, 901)
}

// Der ganze Weg durch Run: Solange die Telemetrie den eigenen Namen nicht genannt hat, zeigt das Programm keine
// Ausrüstung. Nennt sie ihn, liest es die schon gelesenen Zeilen nach und zeigt allein die eigenen. Eine angefangene
// letzte Zeile zählt erst, wenn sie vollständig ist, und nach einem Wechsel des Namens gilt nur noch der neue.
func TestAusruestungErstMitEigenemNamen(t *testing.T) {
	a := testApp(t, false)
	kanal := filepath.Join(a.cfg.SCOrdner, "LIVE")
	if err := os.MkdirAll(kanal, 0o755); err != nil {
		t.Fatal(err)
	}
	zeile := func(sek int, spieler, klasse, port string) string {
		return fmt.Sprintf("<2026-12-29T20:00:%02d.000Z> [Notice] <AttachmentReceived> Player[%s] Attachment[%s_%d, %s, %d] Status[persistent] Port[%s] Elapsed[0.5]",
			sek, spieler, klasse, 7000+sek, klasse, 7000+sek, port)
	}
	letzte := zeile(4, "Ich", "behr_rifle_ballistic_01", "wep_stocked_2")
	datei := filepath.Join(kanal, "Game.log")
	anfang := zeile(1, "Fremd", "behr_rifle_ballistic_01", "wep_stocked_2") + "\r\n" + zeile(2, "Ich", "klwe_pistol_energy_01", "wep_sidearm") + "\r\n" +
		zeile(3, "Fremd", "klwe_pistol_energy_01", "wep_sidearm") + "\r\n" + letzte[:60]
	if err := os.WriteFile(datei, []byte(anfang), 0o644); err != nil {
		t.Fatal(err)
	}
	g := newGameLog(a)
	g.takt = 10 * time.Millisecond
	fertig := make(chan struct{})
	go func() { g.Run(nil); close(fertig) }() // nil: läuft bis zum Programmende
	defer func() { close(a.quit); <-fertig }()
	name := func(n string) { a.hub.mu.Lock(); a.hub.player = n; a.hub.mu.Unlock() }
	warte := func(was string, spieler bool, zeilen int, orte string) {
		t.Helper()
		ist := ""
		for i := 0; i < 500; i++ {
			a.hub.mu.Lock()
			roh := string(a.hub.gamelog)
			a.hub.mu.Unlock()
			var m struct {
				Spieler bool `json:"spieler"`
				Zeilen  int  `json:"zeilen"`
				Waffen  []struct {
					Ort string `json:"ort"`
				} `json:"waffen"`
			}
			json.Unmarshal([]byte(strings.TrimSpace(roh[strings.Index(roh, "data: ")+6:])), &m)
			var o []string
			for _, w := range m.Waffen {
				o = append(o, w.Ort)
			}
			ist = fmt.Sprint(m.Spieler, " ", m.Zeilen, " ", strings.Join(o, "+"))
			if ist == fmt.Sprint(spieler, " ", zeilen, " ", orte) {
				return
			}
			time.Sleep(10 * time.Millisecond)
		}
		t.Fatalf("%s: %s statt %s", was, ist, fmt.Sprint(spieler, " ", zeilen, " ", orte))
	}
	warte("ohne Namen keine Ausrüstung", false, 3, "")
	name("Ich")
	warte("mit Namen nur die eigene, nachgelesen", true, 3, "Holster")
	f, err := os.OpenFile(datei, os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		t.Fatal(err)
	}
	f.WriteString(letzte[60:] + "\r\n" + zeile(5, "Fremd", "behr_rifle_ballistic_01", "wep_stocked_1") + "\r\n")
	f.Close()
	warte("angefangene Zeile zählt, sobald sie vollständig ist", true, 5, "Holster+Rücken 2")
	name("Fremd")
	warte("anderer Name: nur noch dessen Zeilen", true, 5, "Holster+Rücken 1+Rücken 2")
}

// „Diagnose speichern“ nennt nur, was zum eigenen Spieler gehört, und nie einen Namen. Den eigenen Namen kennt die
// Telemetrie, ohne laufendes Spiel die Anmeldezeile der Datei. Ist er nicht zu erfahren, steht keine Ausrüstung da.
func TestDiagnoseNurEigeneZeilen(t *testing.T) {
	a := testApp(t, false)
	kanal := filepath.Join(a.cfg.SCOrdner, "LIVE")
	if err := os.MkdirAll(kanal, 0o755); err != nil {
		t.Fatal(err)
	}
	zeile := func(sek int, spieler, klasse, port string) string {
		return fmt.Sprintf("<2026-12-29T20:00:%02d.000Z> [Notice] <AttachmentReceived> Player[%s] Attachment[%s_%d, %s, %d] Status[persistent] Port[%s] Elapsed[0.5]\n",
			sek, spieler, klasse, 7000+sek, klasse, 7000+sek, port)
	}
	anmeldung := "<2026-12-29T19:59:00.000Z> [Notice] <AccountLoginCharacterStatus_Character> Character: createdAt 1700000000000 - updatedAt 1700000000001 - geid 200146290001 - accountId 1234567 - name Ich_Selbst - state STATE_CURRENT [Team_GameServices][Login]\n"
	rest := zeile(1, "Fremder_Pilot", "behr_rifle_ballistic_01", "wep_stocked_2") + zeile(2, "Ich_Selbst", "klwe_pistol_energy_01", "wep_sidearm") +
		zeile(3, "Fremder_Pilot", "klwe_pistol_energy_01", "fremder_port_9")
	schreibe := func(inhalt string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(kanal, "Game.log"), []byte(inhalt), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	pruefeBericht := func(was, b string, eigene int, mit, ohne []string) {
		t.Helper()
		if !strings.Contains(b, fmt.Sprintf("Ausrüstungszeilen: 3, davon vom eigenen Spieler: %d", eigene)) {
			t.Errorf("%s: Kopfzeile stimmt nicht:\n%s", was, b)
		}
		for _, x := range mit {
			if !strings.Contains(b, x) {
				t.Errorf("%s: %q fehlt:\n%s", was, x, b)
			}
		}
		for _, x := range append(ohne, "Ich_Selbst", "Fremder_Pilot") {
			if strings.Contains(b, x) {
				t.Errorf("%s: %q steht im Bericht:\n%s", was, x, b)
			}
		}
	}
	// Ohne laufendes Spiel: Der Name kommt aus der Anmeldezeile.
	schreibe(anmeldung + rest)
	pruefeBericht("Anmeldezeile", newGameLog(a).Report("de"), 1, []string{"Erkannt für den eigenen Spieler", "wep_sidearm", "(Holster)"}, []string{"wep_stocked_2", "fremder_port_9", "behr_rifle"})
	// Weder Spiel noch Anmeldezeile: keine Ausrüstung, auch nicht die mit den meisten Einträgen.
	schreibe(rest)
	pruefeBericht("ohne Namen", newGameLog(a).Report("de"), 0, []string{"Der eigene Spielername ist nicht bekannt"}, []string{"wep_stocked_2", "wep_sidearm", "fremder_port_9", "Erkannt für"})
	// Mit laufendem Spiel gilt der Name aus der Telemetrie, hier ein anderer als in der Anmeldezeile.
	a.hub.mu.Lock()
	a.hub.player = "Fremder_Pilot"
	a.hub.mu.Unlock()
	schreibe(anmeldung + rest)
	pruefeBericht("Telemetrie", newGameLog(a).Report("de"), 2, []string{"wep_stocked_2", "fremder_port_9", "(Rücken 2)"}, []string{"wep_sidearm", "(Holster)"})
	if en := newGameLog(a).Report("en"); !strings.Contains(en, "of which from your own player: 2") || !strings.Contains(en, "Recognized for your own player") || !strings.Contains(en, "Ports of your own player") {
		t.Errorf("englischer Bericht:\n%s", en)
	}
}

// Jede Ansicht hängt am gemeinsamen Datenstrom STROM (ui/gemeinsam.js). Nur er zeichnet nach einem Hänger allein das
// neueste Paket, erneuert tote Verbindungen und zählt für das Messprotokoll mit. Eine Ansicht mit eigenem EventSource
// verlöre das alles, ohne dass ein anderer Test es merkt. Am Verhalten prüft es pruefwerkzeug/stabil/stabil.py.
func TestAnsichtenNutzenGemeinsamenStrom(t *testing.T) {
	if _, err := os.Stat("../ui/gemeinsam.js"); err != nil {
		t.Skip("der Quelltext der Oberflächen liegt nicht daneben")
	}
	err := filepath.WalkDir("../ui", func(p string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || filepath.Base(p) == "gemeinsam.js" || (filepath.Ext(p) != ".js" && filepath.Ext(p) != ".html") {
			return err
		}
		b, err := os.ReadFile(p)
		if err == nil && bytes.Contains(b, []byte("new EventSource")) {
			t.Errorf("%s öffnet einen eigenen Datenstrom. Nimm STROM.oeffne aus gemeinsam.js", p)
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	seiten, _ := filepath.Glob("assets/ui/*.html")
	if len(seiten) == 0 {
		t.Fatal("keine gebauten Seiten in assets/ui")
	}
	pflicht := [][2]string{
		{"RESTZEIT.neu(", "im Handler für Datenpakete, damit die Ankunftszeit weiterzählt, wenn das Spiel schweigt"},
		{"RESTZEIT.weiter(", "im Sekundentakt, solange das Spiel schweigt"},
		{"MESS.ansicht", "der Name der Ansicht im Messprotokoll"},
	}
	mitStrom := 0
	for _, p := range seiten {
		b, err := os.ReadFile(p)
		if err != nil {
			t.Fatal(err)
		}
		if !bytes.Contains(b, []byte("STROM.oeffne(")) {
			continue // eine Seite ohne Spieldaten
		}
		mitStrom++
		for _, x := range pflicht {
			if !bytes.Contains(b, []byte(x[0])) {
				t.Errorf("%s: %s fehlt (%s)", p, x[0], x[1])
			}
		}
	}
	if mitStrom == 0 {
		t.Error("keine gebaute Seite öffnet den Datenstrom mit STROM.oeffne")
	}
}
