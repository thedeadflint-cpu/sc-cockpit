package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	qrcode "github.com/skip2/go-qrcode"
)

func testApp(t *testing.T, netz bool) *App {
	t.Helper()
	a := &App{hub: newHub(), wake: make(chan struct{}, 1), quit: make(chan struct{}), dir: t.TempDir()}
	a.loadConfig()
	a.cfg.Netz, a.cfg.Schluessel, a.cfg.SCOrdner = netz, "geheim123", t.TempDir()
	a.cfg.Eingerichtet = einrichtungStand // die Einrichtung beim ersten Start hat ihre eigenen Tests
	a.loadItems()
	a.prof = newProfilStore(a.path("profile.json"))
	a.mess = newMessung(a.path("messung"))
	a.srv = newWebServer(a)
	return a
}

func call(a *App, method, target, remote, host string, hdr map[string]string, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, target, strings.NewReader(body))
	r.RemoteAddr, r.Host = remote, host
	for k, v := range hdr {
		r.Header.Set(k, v)
	}
	w := httptest.NewRecorder()
	a.srv.serve(w, r)
	return w
}

func TestZugriff(t *testing.T) {
	const tablet, pc, host = "192.168.1.50:50000", "127.0.0.1:50000", "192.168.1.10:8942"
	cookie := map[string]string{"Cookie": "sck=geheim123"}
	json := map[string]string{"Content-Type": "application/json", "Cookie": "sck=geheim123"}
	aus, an := testApp(t, false), testApp(t, true)
	cases := []struct {
		name   string
		a      *App
		method string
		target string
		remote string
		host   string
		hdr    map[string]string
		body   string
		want   int
	}{
		{"PC lokal", aus, "GET", "/", pc, "127.0.0.1:8942", nil, "", 200},
		{"Tablet ohne Netzmodus", aus, "GET", "/", tablet, host, cookie, "", 403},
		{"Tablet ohne Schlüssel", an, "GET", "/", tablet, host, nil, "", 403},
		{"Tablet falscher Schlüssel", an, "GET", "/?k=falsch", tablet, host, nil, "", 403},
		{"Tablet richtiger Schlüssel", an, "GET", "/?k=geheim123", tablet, host, nil, "", 303},
		{"Tablet mit Cookie", an, "GET", "/", tablet, host, cookie, "", 200},
		{"Klassik-Ansicht am PC", aus, "GET", "/klassik", pc, "127.0.0.1:8942", nil, "", 200},
		{"Klassik-Ansicht: Tablet ohne Schlüssel", an, "GET", "/klassik", tablet, host, nil, "", 403},
		{"Klassik-Ansicht: Tablet mit Cookie", an, "GET", "/klassik", tablet, host, cookie, "", 200},
		{"Klassik-Ansicht: Tablet ohne Netzmodus", aus, "GET", "/klassik", tablet, host, cookie, "", 403},
		{"Klassik-Schrift", an, "GET", "/f/orbitron.woff2", tablet, host, cookie, "", 200},
		{"Leitstand am PC", aus, "GET", "/leitstand", pc, "127.0.0.1:8942", nil, "", 200},
		{"Leitstand: Tablet ohne Schlüssel", an, "GET", "/leitstand", tablet, host, nil, "", 403},
		{"Leitstand: Tablet mit Cookie", an, "GET", "/leitstand", tablet, host, cookie, "", 200},
		{"Leitstand: Tablet ohne Netzmodus", aus, "GET", "/leitstand", tablet, host, cookie, "", 403},
		{"Alte MFD-Adresse: Tablet ohne Schlüssel", an, "GET", "/mfd", tablet, host, nil, "", 403},
		{"Alte MFD-Adresse: Tablet mit Cookie wird zur Auswahl geleitet", an, "GET", "/mfd", tablet, host, cookie, "", 303},
		{"Alte Adresse von Typ-79-B: Tablet ohne Schlüssel", an, "GET", "/typ79b", tablet, host, nil, "", 403},
		{"Alte Adresse von Typ-79-B: Tablet mit Cookie wird zur Auswahl geleitet", an, "GET", "/typ79b", tablet, host, cookie, "", 303},
		{"Alte Adresse von Typ-79-A: Tablet ohne Schlüssel", an, "GET", "/typ79a", tablet, host, nil, "", 403},
		{"Alte Adresse von Typ-79-A: Tablet mit Cookie wird zur Auswahl geleitet", an, "GET", "/typ79a", tablet, host, cookie, "", 303},
		{"Auswahl der Ansicht: Tablet ohne Schlüssel", an, "GET", "/start", tablet, host, nil, "", 403},
		{"Auswahl der Ansicht: Tablet mit Cookie", an, "GET", "/start", tablet, host, cookie, "", 200},
		{"Vorschaubild: Tablet ohne Schlüssel", an, "GET", "/v/leitstand.webp", tablet, host, nil, "", 403},
		{"Vorschaubild: Tablet mit Cookie", an, "GET", "/v/leitstand.webp", tablet, host, cookie, "", 200},
		{"Vorschaubild: Tablet ohne Netzmodus", aus, "GET", "/v/leitstand.webp", tablet, host, cookie, "", 403},
		{"Leitstand-Schrift", an, "GET", "/f/b612-latin-700-normal.woff2", tablet, host, cookie, "", 200},
		{"Tablet lädt Daten", an, "GET", "/daten/waffen.json", tablet, host, cookie, "", 200},
		{"Tablet lädt Schrift", an, "GET", "/f/b612-mono-latin-400-normal.woff2", tablet, host, cookie, "", 200},
		{"fremde Adresse aus dem Internet", an, "GET", "/?k=geheim123", "8.8.8.8:4000", host, nil, "", 403},
		{"Hostname statt IP (DNS-Rebinding)", an, "GET", "/", tablet, "boese.example:8942", cookie, "", 403},
		{"Hostname auch lokal abgelehnt", an, "GET", "/", pc, "boese.example:8942", nil, "", 403},
		{"Tablet setzt keine Passphrase", an, "POST", "/api/passphrase", tablet, host, json, `{"p":"x"}`, 403},
		{"Tablet ändert keine Einstellungen", an, "POST", "/api/einstellungen", tablet, host, json, `{"netz":false}`, 403},
		{"Tablet sieht keine QR-Seite", an, "GET", "/verbinden", tablet, host, cookie, "", 404},
		{"Tablet bekommt keine Diagnose", an, "GET", "/api/diagnose", tablet, host, cookie, "", 404},
		{"Aktion von fremder Webseite", an, "POST", "/api/aktion", pc, "127.0.0.1:8942", map[string]string{"Content-Type": "application/json", "Origin": "http://boese.example"}, `{"name":"v_lights"}`, 400},
		{"Aktion als Formular", an, "POST", "/api/aktion", pc, "127.0.0.1:8942", map[string]string{"Content-Type": "text/plain"}, `{"name":"v_lights"}`, 400},
		{"Pfad außerhalb", an, "GET", "/f/../../main.go", pc, "127.0.0.1:8942", nil, "", 404},
		{"Pfad außerhalb über die Vorschaubilder", an, "GET", "/v/../../main.go", pc, "127.0.0.1:8942", nil, "", 404},
	}
	for _, c := range cases {
		if got := call(c.a, c.method, c.target, c.remote, c.host, c.hdr, c.body).Code; got != c.want {
			t.Errorf("%s: Status %d, erwartet %d", c.name, got, c.want)
		}
	}
	if k := call(aus, "GET", "/klassik", pc, "127.0.0.1:8942", nil, ""); !strings.Contains(k.Body.String(), "<title>SC Cockpit</title>") || !strings.Contains(k.Header().Get("Content-Security-Policy"), "frame-ancestors 'none'") {
		t.Errorf("Klassik-Ansicht: falscher Inhalt oder Schutzkopf fehlt")
	}
	w := call(an, "GET", "/?k=geheim123", tablet, host, nil, "")
	if ck := w.Header().Get("Set-Cookie"); !strings.Contains(ck, "sck=geheim123") || !strings.Contains(ck, "HttpOnly") || !strings.Contains(ck, "SameSite=Strict") {
		t.Errorf("Cookie fehlt oder ist unsicher: %q", ck)
	}
	if body := call(an, "GET", "/api/info", tablet, host, cookie, "").Body.String(); strings.Contains(body, "geheim123") || strings.Contains(body, "adressen") || !strings.Contains(body, `"lokal":false`) {
		t.Errorf("Info für das Tablet verrät zu viel: %s", body)
	}
}

func TestAktionsregeln(t *testing.T) {
	a := testApp(t, false)
	a.hub.names = map[string]bool{"v_self_destruct": true, "v_eject": true, "v_lights": true}
	if st, _ := a.trigger("v_self_destruct", 0, true, "test"); st != "blocked" {
		t.Errorf("Selbstzerstörung: %s", st)
	}
	if st, _ := a.trigger("v_eject", 0, false, "test"); st != "confirm_required" {
		t.Errorf("Schleudersitz ohne Bestätigung: %s", st)
	}
	if st, _ := a.trigger("gibt_es_nicht", 0, false, "test"); st != "unknown_action" {
		t.Errorf("unbekannte Aktion: %s", st)
	}
	a.cfg.Aktionen = false
	if st, _ := a.trigger("v_lights", 0, false, "test"); st != "disabled" {
		t.Errorf("Aktionen aus: %s", st)
	}
}

func TestPassphraseEingabe(t *testing.T) {
	a := testApp(t, false)
	hdr := map[string]string{"Content-Type": "application/json"}
	if body := call(a, "POST", "/api/passphrase", "127.0.0.1:5", "127.0.0.1:8942", hdr, `{"p":"wört-mit-umlaut"}`).Body.String(); !strings.Contains(body, `"ok":false`) {
		t.Errorf("Umlaute müssen abgelehnt werden: %s", body)
	}
	if body := call(a, "POST", "/api/passphrase", "127.0.0.1:5", "127.0.0.1:8942", hdr, `{"p":" pilot-vanguard-missile "}`).Body.String(); !strings.Contains(body, `"ok":true`) || a.conf().Passphrase != "pilot-vanguard-missile" {
		t.Errorf("Passphrase nicht übernommen: %s", body)
	}
	// gespeichert ist sie, aber nicht im Klartext (schutz.go); ein Neustart im selben Ordner liest sie wieder
	if b, _ := os.ReadFile(a.path("sc-cockpit.json")); schutzGeht() && strings.Contains(string(b), "pilot-vanguard-missile") {
		t.Error("Passphrase steht im Klartext in der Datei")
	}
	neu := &App{dir: a.dir}
	neu.loadConfig()
	if neu.cfg.Passphrase != "pilot-vanguard-missile" {
		t.Errorf("Passphrase nicht gespeichert: nach dem Neustart %q", neu.cfg.Passphrase)
	}
}

func TestQR(t *testing.T) {
	png, err := qrcode.Encode("http://192.168.1.10:8942/?k=geheim123", qrcode.Medium, 560)
	if err != nil || len(png) < 500 || string(png[1:4]) != "PNG" {
		t.Fatalf("QR-Code: %v, %d Bytes", err, len(png))
	}
}

// Rüstung, die das Spiel kurz VOR der Spawn-Zeile schreibt, darf nicht verloren gehen.
func TestGameLogRuestungVorSpawn(t *testing.T) {
	a := testApp(t, false)
	g := newGameLog(a)
	g.lastName = "Tester"
	att := func(sec, cls, port string) string {
		id := "2019900" + sec
		return "<2026-12-21T20:00:" + sec + ".000Z> [Notice] <AttachmentReceived> Player[Tester] Attachment[" + cls + "_" + id + ", " + cls + ", " + id + "] Status[persistent] Port[" + port + "] Elapsed[0.5]"
	}
	lines := []string{
		"<2026-12-21T19:40:00.000Z> [Notice] <AttachmentReceived> Player[Tester] Attachment[behr_rifle_ballistic_01_555, behr_rifle_ballistic_01, 555] Status[persistent] Port[wep_stocked_2] Elapsed[0.5]",
		att("01", "cds_legacy_armor_medium_core_01_01_18", "Armor_Torso"),
		att("02", "cds_combat_medium_arms_04_01_xenothreat", "Irgendein_Neuer_Portname"),
		att("03", "rsi_odyssey_undersuit_01_01_18", "Armor_Undersuit"),
		"<2026-12-21T20:00:30.000Z> [CSessionManager::OnClientSpawned] Spawned!",
		"<2026-12-21T20:05:00.000Z> [Notice] <AttachmentReceived> Player[Tester] Attachment[klwe_pistol_energy_01_777, klwe_pistol_energy_01, 777] Status[persistent] Port[wep_sidearm] Elapsed[0.5]",
		`<2026-12-21T20:06:00.000Z> [Notice] <SHUDEvent_OnNotification> Added notification "Minor Injury Detected - Left arm - Tier 3 Treatment Required"`,
	}
	for _, l := range lines {
		g.handle(l)
	}
	snap := g.snapshot("Tester")
	slots := snap["slots"].(map[string]any)
	for _, k := range []string{"torso", "arme", "unter"} {
		if slots[k] == nil {
			t.Errorf("Rüstungsteil %s fehlt nach der Spawn-Zeile: %v", k, slots)
		}
	}
	w := snap["waffen"].([]map[string]any)
	if len(w) != 1 || w[0]["ort"] != "Holster" {
		t.Errorf("Waffen: erwartet nur die Pistole, die alte Waffe von vor 20 Minuten muss weg sein: %v", w)
	}
	if len(g.injuries) != 1 {
		t.Errorf("Verletzung nicht erkannt: %v", g.injuries)
	}
}

func TestPassphraseAusProfil(t *testing.T) {
	root := t.TempDir()
	dir := filepath.Join(root, "StarCitizen", "LIVE", "USER", "Client", "0", "profiles", "default")
	os.MkdirAll(dir, 0o755)
	os.WriteFile(filepath.Join(dir, "attributes.xml"), []byte(`<Attributes Version="1"><Attr name="Foo" value="1"/>`+"\n"+`<Attr value="alpha-bravo&amp;charlie" name="gametelemetrypassphrase"/></Attributes>`), 0o644)
	got := profilePassphrases(filepath.Join(root, "StarCitizen"), "")
	if len(got) != 1 || got[0] != "alpha-bravo&charlie" {
		t.Errorf("Passphrase aus dem Profil: %v", got)
	}
}

func TestSchema(t *testing.T) {
	s, err := loadSchema(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	m := s.Msgs["sc.game.telemetry.v1.TelemetryStreamResponse"]
	// Feld 3 (vehicle) -> Feld 2 (state) -> Feld 1 (name) = "Test", Feld 11 (health) = 0.5
	inner := append(pbString(1, "Test"), 0x5d, 0, 0, 0, 0x3f)
	state := append([]byte{0x12, byte(len(inner))}, inner...)
	msg := append([]byte{0x1a, byte(len(state))}, state...)
	out, err := m.Decode(msg)
	if err != nil {
		t.Fatal(err)
	}
	vs := dig(out, "vehicle", "state")
	if vs == nil || vs["name"] != "Test" || vs["health"] != f32(0.5) || vs["type"] != "VEHICLE_TYPE_UNSPECIFIED" {
		t.Errorf("dekodiert: %v", out)
	}
	// Radarhöhe = größte Gleitkommazahl heißt „kein Wert“ und darf nicht als Zahl ankommen
	ins := []byte{0x3d, 0xff, 0xff, 0x7f, 0x7f, 0x0d, 0, 0, 0x20, 0x41} // Feld 7 radar_altitude = FLT_MAX, Feld 1 speed = 10
	fl := append([]byte{0x1a, byte(len(ins))}, ins...)
	st := append([]byte{0x42, byte(len(fl))}, fl...)
	veh := append([]byte{0x12, byte(len(st))}, st...)
	out2, err := m.Decode(append([]byte{0x1a, byte(len(veh))}, veh...))
	if err != nil {
		t.Fatal(err)
	}
	in2 := dig(out2, "vehicle", "state", "flight", "instruments")
	if in2 == nil || in2["radarAltitude"] != nil || in2["speed"] != f32(10) {
		t.Errorf("Radarhöhe ohne Wert: %v", in2)
	}
	if _, err := m.Decode([]byte{0x1a, 0x7f, 1}); err == nil {
		t.Error("abgeschnittene Nachricht muss einen Fehler geben")
	}
}

var _ = http.MethodGet
