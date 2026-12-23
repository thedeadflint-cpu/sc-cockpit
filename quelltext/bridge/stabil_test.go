package main

import (
	"bytes"
	"context"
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

func TestMessprotokoll(t *testing.T) {
	m := newMessung(filepath.Join(t.TempDir(), "messung"))
	now := time.Date(2026, 12, 22, 20, 0, 0, 0, time.UTC)
	m.jetzt = func() time.Time { return now }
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

func TestFremdeAusruestungWaechstNicht(t *testing.T) {
	a := &App{items: map[string][2]string{}}
	g := newGameLog(a)
	g.lastName = "Ich"
	zeile := "<2026-12-22T20:%02d:%02d.000Z> <AttachmentReceived> Player[%s] Attachment[a, klasse_x, %d] Status[x] Port[wep_stocked_2]"
	g.handle(fmt.Sprintf(zeile, 0, 0, "Ich", 1))
	g.dirty = false
	for i := 0; i < 900; i++ {
		g.handle(fmt.Sprintf(zeile, i/60, i%60, fmt.Sprint("P", i), i))
	}
	pruefe(t, "Spieler", len(g.equip), 200)
	pruefe(t, "eigene bleibt", len(g.equip["Ich"]), 1)
	pruefe(t, "Anzeige unberührt", g.dirty, false)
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
