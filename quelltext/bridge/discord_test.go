//go:build !windows

package main

import (
	"encoding/binary"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

// testDiscord spielt die Discord-App: nimmt Befehle an, merkt sie sich und schickt Meldungen.
type testDiscord struct {
	t       *testing.T
	mu      sync.Mutex
	c       net.Conn
	rufe    []map[string]any
	kanal   any
	stumm   bool
	taub    bool
	ohneTei bool   // Recht zum Teilen verweigern
	nein    string // Antwort auf AUTHORIZE
	zugang  string // gültiger Zugang
	tausch  []url.Values
}

func (f *testDiscord) schreib(c net.Conn, op uint32, v any) {
	b, _ := json.Marshal(v)
	k := make([]byte, 8)
	binary.LittleEndian.PutUint32(k, op)
	binary.LittleEndian.PutUint32(k[4:], uint32(len(b)))
	c.Write(append(k, b...))
}

func (f *testDiscord) melde(evt string, data any) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.schreib(f.c, 1, map[string]any{"cmd": "DISPATCH", "evt": evt, "data": data, "nonce": nil})
}

func (f *testDiscord) bediene(c net.Conn) {
	for {
		k := make([]byte, 8)
		if _, err := io.ReadFull(c, k); err != nil {
			return
		}
		b := make([]byte, binary.LittleEndian.Uint32(k[4:]))
		io.ReadFull(c, b)
		var m map[string]any
		json.Unmarshal(b, &m)
		f.mu.Lock()
		if binary.LittleEndian.Uint32(k) == 0 {
			f.schreib(c, 3, map[string]any{"ping": 1})
			f.schreib(c, 1, map[string]any{"cmd": "DISPATCH", "evt": "READY", "data": map[string]any{"v": 1}, "nonce": nil})
			f.mu.Unlock()
			continue
		}
		if binary.LittleEndian.Uint32(k) == 4 {
			f.mu.Unlock()
			continue
		}
		f.rufe = append(f.rufe, m)
		args, _ := m["args"].(map[string]any)
		var data any = map[string]any{}
		evt := any(nil)
		fehler := func(code int, s string) { evt, data = "ERROR", map[string]any{"code": code, "message": s} }
		switch m["cmd"] {
		case "AUTHORIZE":
			sc, _ := json.Marshal(args["scopes"])
			switch {
			case f.nein != "":
				fehler(5000, "OAuth2 Error: "+f.nein)
			case f.ohneTei && strings.Contains(string(sc), "screenshare"):
				fehler(5000, "OAuth2 Error: invalid_scope: unknown scope")
			default:
				data = map[string]any{"code": "c1"}
			}
		case "AUTHENTICATE":
			if args["access_token"] != f.zugang {
				fehler(4009, "Invalid access token")
			} else {
				data = map[string]any{"user": map[string]any{"id": "1", "username": "ich"}}
			}
		case "GET_VOICE_SETTINGS":
			data = map[string]any{"mute": f.stumm, "deaf": f.taub}
		case "SET_VOICE_SETTINGS":
			if v, ok := args["mute"].(bool); ok {
				f.stumm = v
			}
			if v, ok := args["deaf"].(bool); ok {
				f.taub = v
			}
			data = map[string]any{"mute": f.stumm, "deaf": f.taub}
		case "GET_SELECTED_VOICE_CHANNEL":
			data = f.kanal
		case "SELECT_VOICE_CHANNEL":
			f.kanal, data = nil, nil
		}
		f.schreib(c, 1, map[string]any{"cmd": m["cmd"], "evt": evt, "data": data, "nonce": m["nonce"]})
		f.mu.Unlock()
	}
}

func (f *testDiscord) letzter(cmd string) map[string]any {
	f.mu.Lock()
	defer f.mu.Unlock()
	for i := len(f.rufe) - 1; i >= 0; i-- {
		if f.rufe[i]["cmd"] == cmd {
			a, _ := f.rufe[i]["args"].(map[string]any)
			return a
		}
	}
	return nil
}

func (f *testDiscord) zahl(cmd string) (n int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, r := range f.rufe {
		if r["cmd"] == cmd {
			n++
		}
	}
	return
}

func stimme(id, name string, stumm bool) map[string]any {
	return map[string]any{"nick": name, "user": map[string]any{"id": id, "username": "u" + id}, "voice_state": map[string]any{"self_mute": stumm}}
}

const testGeheim = "abcdefghijklmnopqrstuvwxyz123456"

func startDiscord(t *testing.T) (*testDiscord, *App) {
	t.Helper()
	dir, err := os.MkdirTemp("", "dc") // kurz: der Pfad eines Sockets darf nur rund 100 Zeichen haben
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { os.RemoveAll(dir) })
	for _, k := range []string{"TMPDIR", "TMP", "TEMP"} {
		t.Setenv(k, "")
	}
	t.Setenv("XDG_RUNTIME_DIR", dir)
	f := &testDiscord{t: t, zugang: "z1", kanal: map[string]any{"id": "77", "name": "Staffel", "voice_states": []any{stimme("1", "Basti", false), stimme("2", "Anna", true)}}}
	os.MkdirAll(filepath.Join(dir, "app/com.discordapp.Discord"), 0o700)
	l, err := net.Listen("unix", filepath.Join(dir, "app/com.discordapp.Discord/discord-ipc-0")) // wie als Flatpak
	if err != nil {
		t.Fatal(err)
	}
	go func() {
		for {
			c, err := l.Accept()
			if err != nil {
				return
			}
			f.mu.Lock()
			f.c = c // die jüngste Verbindung, auch wenn eine ältere ihre Anmeldung erst später liest
			f.mu.Unlock()
			go f.bediene(c)
		}
	}()
	srv := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		r.ParseForm()
		f.mu.Lock()
		defer f.mu.Unlock()
		f.tausch = append(f.tausch, r.PostForm)
		if r.PostForm.Get("client_secret") != testGeheim {
			rw.WriteHeader(401)
			io.WriteString(rw, `{"error":"invalid_client"}`)
			return
		}
		if r.PostForm.Get("grant_type") == "refresh_token" && r.PostForm.Get("refresh_token") != "r1" {
			rw.WriteHeader(400)
			io.WriteString(rw, `{"error":"invalid_grant"}`)
			return
		}
		io.WriteString(rw, `{"access_token":"`+f.zugang+`","refresh_token":"r1","expires_in":604800}`)
	}))
	alt := discordAPI
	discordAPI = srv.URL
	a := &App{dir: t.TempDir(), hub: newHub(), quit: make(chan struct{}), wake: make(chan struct{}, 1)}
	a.cfg = Config{DiscordTeilen: true, Port: 8942}
	a.dc = newDiscord(a)
	fertig := make(chan struct{})
	go func() { a.dc.schleife(); close(fertig) }()
	t.Cleanup(func() {
		close(a.quit)
		a.dc.neustart(false)
		<-fertig
		l.Close()
		srv.Close()
		discordAPI = alt
	})
	return f, a
}

func (d *discord) lies() dcStand { d.mu.Lock(); defer d.mu.Unlock(); return d.st }

func bis(t *testing.T, was string, f func() bool) {
	t.Helper()
	for i := 0; i < 400; i++ {
		if f() {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("nicht eingetreten: %s", was)
}

func dcPost(t *testing.T, a *App, local bool, body string) (int, map[string]any) {
	t.Helper()
	r := httptest.NewRequest("POST", "/api/discord", strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	rw := httptest.NewRecorder()
	(&webServer{app: a}).discord(rw, r, caller{local, "127.0.0.1"})
	var m map[string]any
	json.Unmarshal(rw.Body.Bytes(), &m)
	return rw.Code, m
}

const einrichten = `{"tu":"speichern","id":"123456789012345678","geheim":"` + testGeheim + `","teilen":true}`

func TestDiscordAblauf(t *testing.T) {
	f, a := startDiscord(t)
	bis(t, "aus", func() bool { return a.dc.lies().Phase == "aus" })
	if code, _ := dcPost(t, a, false, einrichten); code != 403 {
		t.Fatalf("Einrichten aus dem Heimnetz: %d", code)
	}
	if _, m := dcPost(t, a, true, einrichten); m["ok"] != true || m["geheim"] != true {
		t.Fatalf("Speichern: %v", m)
	}
	bis(t, "bereit", func() bool { return a.dc.lies().Phase == "bereit" })
	st := a.dc.lies()
	if st.Kanal != "Staffel" || len(st.Leute) != 2 || !st.Leute[0].Selbst || st.Leute[1].Name != "Anna" || !st.Leute[1].Stumm || !st.Teilen || st.Geteilt == nil || *st.Geteilt {
		t.Fatalf("Stand: %+v", st)
	}
	if v := f.tausch[0]; v.Get("code") != "c1" || v.Get("redirect_uri") != "http://127.0.0.1" {
		t.Errorf("Anmeldung: %v", v)
	}
	if fi, err := os.Stat(a.path(discordDatei)); err != nil || fi.Mode().Perm() != 0o600 {
		t.Errorf("Anmeldung nicht geschützt gespeichert: %v %v", fi, err)
	}
	// Was die Anzeigen bekommen, darf nichts Geheimes enthalten
	a.hub.mu.Lock()
	raus := string(a.hub.discord)
	a.hub.mu.Unlock()
	if strings.Contains(raus, testGeheim) || strings.Contains(raus, "z1") {
		t.Errorf("Geheimes in der Meldung: %s", raus)
	}

	f.melde("SPEAKING_START", map[string]any{"user_id": "1"})
	bis(t, "redet", func() bool { return a.dc.lies().Leute[0].Redet })
	f.melde("SPEAKING_STOP", map[string]any{"user_id": "1"})
	bis(t, "schweigt", func() bool { return !a.dc.lies().Leute[0].Redet })
	f.melde("VOICE_STATE_CREATE", stimme("3", "", false))
	bis(t, "dritter da", func() bool { s := a.dc.lies(); return len(s.Leute) == 3 && s.Leute[2].Name == "u3" })
	f.melde("VOICE_STATE_DELETE", stimme("2", "Anna", true))
	bis(t, "Anna weg", func() bool { return len(a.dc.lies().Leute) == 2 })

	// auch vom Tablet aus
	if code, m := dcPost(t, a, false, `{"tu":"stumm"}`); code != 200 || m["ok"] != true || !a.dc.lies().Stumm {
		t.Errorf("Stumm: %d %v", code, m)
	}
	dcPost(t, a, false, `{"tu":"taub"}`)
	if s := a.dc.lies(); !s.Stumm || !s.Taub {
		t.Errorf("Taub: %+v", s)
	}
	dcPost(t, a, false, `{"tu":"stumm"}`)
	if s := a.dc.lies(); s.Stumm || s.Taub {
		t.Errorf("Mikrofon auf hebt Taub nicht auf: %+v", s)
	}
	f.melde("VOICE_SETTINGS_UPDATE", map[string]any{"mute": true, "deaf": false})
	bis(t, "in Discord stumm geschaltet", func() bool { return a.dc.lies().Stumm })

	if _, m := dcPost(t, a, false, `{"tu":"teilen"}`); m["ok"] != false { // Star Citizen läuft hier nicht
		t.Errorf("Teilen ohne Spiel: %v", m)
	}
	if _, m := dcPost(t, a, false, `{"tu":"auswahl"}`); m["ok"] != true || len(f.letzter("TOGGLE_SCREENSHARE")) != 0 {
		t.Errorf("Auswahl: %v", m)
	}
	f.melde("SCREENSHARE_STATE_UPDATE", map[string]any{"active": true, "application": map[string]any{"name": "Star Citizen"}})
	bis(t, "teilt", func() bool { s := a.dc.lies(); return s.Geteilt != nil && *s.Geteilt && s.Hinweis == "Star Citizen" })
	if _, m := dcPost(t, a, false, `{"tu":"teilen"}`); m["ok"] != true { // beenden braucht das Spiel nicht
		t.Errorf("Teilen beenden: %v", m)
	}
	f.melde("SCREENSHARE_STATE_UPDATE", map[string]any{"active": false, "application": ""})
	bis(t, "teilt nicht mehr", func() bool { s := a.dc.lies(); return !*s.Geteilt && s.Hinweis == "" })

	dcPost(t, a, false, `{"tu":"auflegen"}`)
	f.melde("VOICE_CHANNEL_SELECT", map[string]any{"channel_id": nil})
	bis(t, "aufgelegt", func() bool { s := a.dc.lies(); return s.Kanal == "" && len(s.Leute) == 0 && s.Phase == "bereit" })
	if _, m := dcPost(t, a, false, `{"tu":"auswahl"}`); m["ok"] != false {
		t.Errorf("Teilen ohne Kanal: %v", m)
	}
	f.mu.Lock()
	f.kanal = map[string]any{"id": "88", "name": "Neu", "voice_states": []any{stimme("1", "Basti", false)}}
	f.mu.Unlock()
	f.melde("VOICE_CHANNEL_SELECT", map[string]any{"channel_id": "88"})
	bis(t, "neuer Kanal", func() bool { return a.dc.lies().Kanal == "Neu" })

	// Discord neu gestartet: mit der gespeicherten Anmeldung, ohne neue Frage
	f.mu.Lock()
	f.c.Close()
	f.mu.Unlock()
	bis(t, "Discord weg", func() bool { return a.dc.lies().Phase == "keine_app" })
	a.dc.stoss()
	bis(t, "wieder da", func() bool { return a.dc.lies().Phase == "bereit" })
	if n := f.zahl("AUTHORIZE"); n != 1 {
		t.Errorf("%d Anfragen in Discord statt einer", n)
	}

	dcPost(t, a, true, `{"tu":"vergessen"}`)
	bis(t, "aus", func() bool { return a.dc.lies().Phase == "aus" })
	if _, err := os.Stat(a.path(discordDatei)); err == nil || a.conf().DiscordGeheim != "" {
		t.Error("Anmeldung nicht gelöscht")
	}
}

func TestDiscordAnmeldung(t *testing.T) {
	t.Run("ohne Recht zum Teilen", func(t *testing.T) {
		f, a := startDiscord(t)
		f.ohneTei = true
		dcPost(t, a, true, einrichten)
		bis(t, "bereit", func() bool { return a.dc.lies().Phase == "bereit" })
		if a.dc.lies().Teilen || f.zahl("AUTHORIZE") != 2 {
			t.Error("Teilen angeboten, obwohl Discord es verweigert")
		}
	})
	t.Run("abgelehnt, fragt nicht von selbst wieder", func(t *testing.T) {
		f, a := startDiscord(t)
		f.nein = "access_denied"
		dcPost(t, a, true, einrichten)
		bis(t, "abgelehnt", func() bool { s := a.dc.lies(); return s.Phase == "anmelden" && s.Grund != "" })
		a.dc.stoss()
		time.Sleep(150 * time.Millisecond)
		if n := f.zahl("AUTHORIZE"); n != 1 {
			t.Errorf("%d Anfragen", n)
		}
	})
	t.Run("kein Tester", func(t *testing.T) {
		f, a := startDiscord(t)
		f.nein = "invalid_scope"
		dcPost(t, a, true, einrichten)
		bis(t, "Hinweis", func() bool { return strings.Contains(a.dc.lies().Grund, "App Testers") })
	})
	t.Run("falsches Secret", func(t *testing.T) {
		_, a := startDiscord(t)
		dcPost(t, a, true, strings.Replace(einrichten, "abcdef", "falsch", 1))
		bis(t, "Hinweis", func() bool { return strings.Contains(a.dc.lies().Grund, "Client Secret") })
	})
	t.Run("abgelaufen wird erneuert", func(t *testing.T) {
		f, a := startDiscord(t)
		a.dc.merkeToken(dcToken{ID: "123456789012345678", Zugang: "alt", Neu: "r1", Teilen: true})
		a.mu.Lock()
		a.cfg.Discord, a.cfg.DiscordID, a.cfg.DiscordGeheim = true, "123456789012345678", testGeheim
		a.mu.Unlock()
		a.dc.neustart(false)
		bis(t, "bereit", func() bool { return a.dc.lies().Phase == "bereit" })
		if f.zahl("AUTHORIZE") != 0 {
			t.Error("unnötig gefragt")
		}
	})
	t.Run("ungültige Eingaben", func(t *testing.T) {
		_, a := startDiscord(t)
		for _, b := range []string{`{"tu":"speichern","id":"abc","geheim":"` + testGeheim + `"}`, `{"tu":"speichern","id":"123456789012345678"}`} {
			if _, m := dcPost(t, a, true, b); m["ok"] != false {
				t.Errorf("%s angenommen", b)
			}
		}
	})
}

// Bildschirm teilen ist ab Werk aus. Die frühere Vorgabe „an“ gilt nur weiter, wenn Discord eingerichtet ist.
func TestDiscordTeilenAbWerkAus(t *testing.T) {
	lade := func(inhalt string) Config {
		a := &App{dir: t.TempDir()}
		if inhalt != "" {
			if err := os.WriteFile(a.path("sc-cockpit.json"), []byte(inhalt), 0o600); err != nil {
				t.Fatal(err)
			}
		}
		a.loadConfig()
		return a.cfg
	}
	mit := `{"discord":true,"discord_id":"123456789012345678","discord_geheim":"` + testGeheim + `","discord_teilen":`
	if c := lade(""); c.Discord || c.DiscordTeilen {
		t.Errorf("ohne Einstellungen: Discord %v, Teilen %v, beides soll aus sein", c.Discord, c.DiscordTeilen)
	}
	if c := lade(`{"discord_teilen":true}`); c.DiscordTeilen {
		t.Error("frühere Vorgabe ohne eingerichtetes Discord: Teilen soll aus sein")
	}
	if c := lade(mit + `true}`); !c.DiscordTeilen {
		t.Error("eingerichtetes Discord mit Teilen: die Wahl soll bleiben")
	}
	if c := lade(mit + `false}`); c.DiscordTeilen {
		t.Error("abgewähltes Teilen soll aus bleiben")
	}
}

// Einschalten geht nur mit bestätigter Warnung. Wer das Teilen schon gewählt hat, wird nicht noch einmal gefragt.
func TestDiscordTeilenBrauchtBestaetigung(t *testing.T) {
	_, a := startDiscord(t)
	a.mu.Lock()
	a.cfg.DiscordTeilen = false
	a.mu.Unlock()
	ohne := `{"tu":"speichern","id":"123456789012345678","geheim":"` + testGeheim + `","teilen":true}`
	mit := strings.Replace(ohne, `"teilen":true`, `"teilen":true,"bestaetigt":true`, 1)
	if _, m := dcPost(t, a, true, ohne); m["ok"] != false || a.conf().DiscordTeilen || a.conf().DiscordID != "" {
		t.Errorf("Teilen ohne Bestätigung angenommen: %v", m)
	}
	if _, m := dcPost(t, a, true, mit); m["ok"] != true || m["teilen"] != true || !a.conf().DiscordTeilen {
		t.Errorf("Teilen mit Bestätigung abgelehnt: %v", m)
	}
	if _, m := dcPost(t, a, true, ohne); m["ok"] != true || !a.conf().DiscordTeilen {
		t.Errorf("schon gewähltes Teilen braucht keine zweite Bestätigung: %v", m)
	}
	if _, m := dcPost(t, a, true, strings.Replace(ohne, `"teilen":true`, `"teilen":false`, 1)); m["ok"] != true || a.conf().DiscordTeilen {
		t.Errorf("Abwählen geht ohne Bestätigung: %v", m)
	}
	dcPost(t, a, true, mit)
	dcPost(t, a, true, `{"tu":"vergessen"}`)
	if c := a.conf(); c.DiscordTeilen || c.DiscordID != "" {
		t.Error("„Zugang löschen“ soll auch das Teilen ausschalten")
	}
}
