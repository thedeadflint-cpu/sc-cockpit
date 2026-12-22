package main

import (
	"context"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// testSpiel ist ein kleines gRPC-Gegenstück zum Spiel, das nur eine Passphrase annimmt.
type testSpiel struct {
	mu       sync.Mutex
	pass     string
	aktionen []string // Passphrasen der angenommenen und abgelehnten Aktionsaufrufe
	schluss  chan struct{}
}

func (s *testSpiel) ServeHTTP(rw http.ResponseWriter, r *http.Request) {
	got := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	s.mu.Lock()
	gut, schluss := got == s.pass, s.schluss
	if strings.HasSuffix(r.URL.Path, "/TriggerGameAction") {
		s.aktionen = append(s.aktionen, got)
	}
	s.mu.Unlock()
	rw.Header().Set("Content-Type", "application/grpc")
	if !gut {
		rw.Header().Set("Grpc-Status", "16")
		return
	}
	rw.Header().Set("Trailer", "Grpc-Status")
	io.Copy(io.Discard, r.Body)
	switch {
	case strings.HasSuffix(r.URL.Path, "/TelemetryStream"):
		for {
			rw.Write(frameMsg(nil))
			rw.(http.Flusher).Flush()
			select {
			case <-r.Context().Done():
				return
			case <-schluss: // neue Passphrase im Spiel: offene Ströme enden mit UNAUTHENTICATED
				rw.Header().Set("Grpc-Status", "16")
				return
			case <-time.After(50 * time.Millisecond):
			}
		}
	case strings.HasSuffix(r.URL.Path, "/ListTriggerableActions"):
		rw.Write(frameMsg(pbString(1, string(pbString(1, "v_lights")))))
	default:
		rw.Write(frameMsg(pbVarint(1, 1)))
	}
	rw.Header().Set("Grpc-Status", "0")
}

func (s *testSpiel) neu(pass string) {
	s.mu.Lock()
	s.pass = pass
	close(s.schluss)
	s.schluss = make(chan struct{})
	s.mu.Unlock()
}

func warte(t *testing.T, was string, f func() bool) {
	t.Helper()
	for i := 0; i < 160; i++ {
		if f() {
			return
		}
		time.Sleep(50 * time.Millisecond)
	}
	t.Fatalf("nicht eingetreten: %s", was)
}

// Läuft der Datenstrom mit einer anderen als der ersten Passphrase, müssen auch die Tasten diese nehmen.
func TestTastenNehmenDiePassphraseDesDatenstroms(t *testing.T) {
	spiel := &testSpiel{pass: "neue-passphrase", schluss: make(chan struct{})}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: spiel, Protocols: new(http.Protocols)}
	srv.Protocols.SetUnencryptedHTTP2(true)
	go srv.Serve(ln)
	defer srv.Close()

	t.Setenv("SC_TELEMETRY_PASSPHRASE", "")
	t.Setenv("APPDATA", "")
	a := testApp(t, false)
	root := t.TempDir()
	prof := filepath.Join(root, "LIVE", "user", "client", "0", "Profiles", "default")
	os.MkdirAll(prof, 0o755)
	schreibe := func(p string) {
		os.WriteFile(filepath.Join(prof, "attributes.xml"), []byte(`<Attr name="GameTelemetryPassphrase" value="`+p+`"/>`), 0o644)
	}
	schreibe("neue-passphrase")
	a.cfg.SCOrdner, a.cfg.Passphrase = root, "alte-passphrase" // von Hand eingetragen und inzwischen veraltet
	if a.schema, err = loadSchema(a.dir); err != nil {
		t.Fatal(err)
	}
	a.game = newGameClient("127.0.0.1", ln.Addr().(*net.TCPAddr).Port)
	go a.telemetryLoop()
	defer close(a.quit)
	bereit := func() bool {
		a.hub.mu.Lock()
		defer a.hub.mu.Unlock()
		return a.hub.state == "connected" && a.hub.names["v_lights"]
	}
	warte(t, "verbunden mit der zweiten Passphrase", bereit)
	if st, msg := a.trigger("v_lights", 0, false, "test"); st != "ok" {
		t.Errorf("Anzeige läuft, Taste aber nicht: %s %s", st, msg)
	}
	// Im Spiel wird eine neue Passphrase erzeugt: Anzeige und Tasten ziehen beide nach.
	schreibe("dritte-passphrase")
	spiel.neu("dritte-passphrase")
	warte(t, "Taste mit der dritten Passphrase", func() bool {
		st, _ := a.trigger("v_lights", 0, false, "test")
		return st == "ok"
	})
}

// Ein Gerät mit veraltetem Stand darf die Änderung eines anderen Geräts im selben Profil nicht überschreiben.
func TestVeralteterProfilstand(t *testing.T) {
	a := testApp(t, false)
	pc, lh := "127.0.0.1:50000", "127.0.0.1:8942"
	js := map[string]string{"Content-Type": "application/json"}
	post := func(body string) (int, float64) {
		w := call(a, "POST", "/api/profil", pc, lh, js, body)
		var m map[string]any
		json.Unmarshal(w.Body.Bytes(), &m)
		rev, _ := m["rev"].(float64)
		return w.Code, rev
	}
	if c, rev := post(`{"n":1,"rev":0,"von":"pc","daten":{"farbe":"rot"}}`); c != 200 || rev != 1 {
		t.Fatalf("erste Änderung: %d, Stand %v", c, rev)
	}
	// Dasselbe Gerät schickt die nächste Änderung, bevor die Antwort auf die erste da ist: erlaubt.
	if c, _ := post(`{"n":1,"rev":0,"von":"pc","daten":{"farbe":"blau"}}`); c != 200 {
		t.Errorf("schnelle zweite Änderung desselben Geräts abgelehnt: %d", c)
	}
	// Das Tablet hat beide Meldungen verschlafen und kennt nur Stand 0.
	if c, _ := post(`{"n":1,"rev":0,"von":"tablet","daten":{"ton":true}}`); c != 409 {
		t.Errorf("veralteter Stand: Code %d, erwartet 409", c)
	}
	if d := string(a.prof.d.Profile[0].Daten); d != `{"farbe":"blau"}` {
		t.Errorf("Änderung des PCs ist verloren: %s", d)
	}
	// Mit aktuellem Stand geht es, auch ohne Angabe (ältere Seite aus dem Ordner ui).
	if c, _ := post(`{"n":1,"rev":2,"von":"tablet","daten":{"farbe":"blau","ton":true}}`); c != 200 {
		t.Errorf("aktueller Stand abgelehnt: %d", c)
	}
	if c, _ := post(`{"n":1,"rev":2,"von":"pc","daten":{}}`); c != 409 {
		t.Errorf("PC ist jetzt veraltet: Code %d, erwartet 409", c)
	}
	if c, _ := post(`{"n":1,"daten":{"farbe":"gelb"}}`); c != 200 {
		t.Errorf("Anfrage ohne Stand abgelehnt: %d", c)
	}
	a.prof.flush() // jetzt schreiben, damit der verzögerte Schreibvorgang nicht in das Aufräumen des Testordners fällt
	// Beim Verbinden erfährt jedes Gerät die aktuellen Stände.
	srv := httptest.NewServer(http.HandlerFunc(a.srv.serve))
	defer srv.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 700*time.Millisecond)
	defer cancel()
	req, _ := http.NewRequestWithContext(ctx, "GET", srv.URL+"/events", nil)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(resp.Body)
	if !strings.Contains(string(b), "event: p\n") || !strings.Contains(string(b), `"revs":[4,0,0]`) {
		t.Errorf("Profilstände fehlen beim Verbinden: %.300s", b)
	}
}

// Nach der Wahl eines neuen Monitors darf die Lage des noch offenen Fensters nicht wieder gemerkt werden.
func TestMonitorwechselVergisstFensterlage(t *testing.T) {
	a := testApp(t, false)
	alt := []int{300, 200, 900, 800, 0}
	if !a.merkeFenster(alt) || a.merkeFenster(alt) {
		t.Fatal("Lage wird nicht genau einmal gemerkt")
	}
	stelle := func(body string) {
		if c := call(a, "POST", "/api/einstellungen", "127.0.0.1:5", "127.0.0.1:8942", map[string]string{"Content-Type": "application/json"}, body).Code; c != 200 {
			t.Fatalf("Einstellung %s: %d", body, c)
		}
	}
	stelle(`{"monitor":"auto"}`) // unverändert: nichts vergessen
	if a.cfg.Fenster == nil || a.halt {
		t.Error("Lage ohne Monitorwechsel vergessen")
	}
	stelle(`{"monitor":"2"}`)
	if a.merkeFenster(alt) || a.cfg.Fenster != nil {
		t.Errorf("alte Lage nach dem Monitorwechsel wieder gemerkt: %v", a.cfg.Fenster)
	}
	a.halt = false // so nach dem Neuöffnen
	if !a.merkeFenster([]int{2000, 100, 900, 800, 0}) {
		t.Error("Lage des neuen Fensters wird nicht gemerkt")
	}
	if !a.merkeFenster([]int{1920, 0, 1920, 1040, 1}) || a.cfg.Fenster[0] != 2000 || a.cfg.Fenster[4] != 1 {
		t.Errorf("maximiert: normale Größe nicht behalten: %v", a.cfg.Fenster)
	}
}
