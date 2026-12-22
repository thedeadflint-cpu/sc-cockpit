// SC Cockpit 5 – Brücke zwischen der Star-Citizen-Telemetrie und dem MFD-Dashboard.
// Inoffizielles Community-Werkzeug, nicht von CIG/RSI unterstützt.
package main

import (
	"context"
	"embed"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"
)

const version = "5.3.0"

//go:embed assets
var assets embed.FS

// ---------------------------------------------------------------- Einstellungen

type Config struct {
	Port          int      `json:"port"`
	Netz          bool     `json:"netzmodus"`
	Schluessel    string   `json:"schluessel"`
	Passphrase    string   `json:"passphrase"`
	SCOrdner      string   `json:"sc_ordner"`
	Kanal         string   `json:"kanal"`
	Oeffnen       string   `json:"oeffnen"` // app | browser | nein
	Monitor       string   `json:"monitor"` // auto | X,Y
	Aktionen      bool     `json:"aktionen"`
	GameLog       bool     `json:"gamelog"`
	SpielHost     string   `json:"spiel_host"`
	SpielPort     int      `json:"spiel_port"`
	Browser       string   `json:"browser"`
	Vollbild      bool     `json:"vollbild"`
	BrowserOpts   []string `json:"browser_optionen"`
	Sprache       string   `json:"sprache"` // auto | de | en
	Discord       bool     `json:"discord"` // Discord-App auf diesem PC bedienen
	DiscordID     string   `json:"discord_id,omitempty"`
	DiscordGeheim string   `json:"discord_geheim,omitempty"`
	DiscordTeilen bool     `json:"discord_teilen"`    // auch Bildschirm teilen (undokumentierter Befehl)
	UpdateSuche   bool     `json:"update_suche"`      // beim Start und täglich nach einer neuen Version fragen
	Fenster       []int    `json:"fenster,omitempty"` // zuletzt gesehene Lage des Dashboard-Fensters: x, y, Breite, Höhe, maximiert
}

type App struct {
	dir    string
	mu     sync.Mutex
	cfg    Config
	hub    *Hub
	schema *Schema
	game   *gameClient
	glog   *GameLog
	srv    *webServer
	demo   bool
	wake   chan struct{} // weckt die Telemetrie-Schleife (neue Passphrase)
	quit   chan struct{}
	items  map[string][2]string
	meta   string
	prof   *profilStore
	handel *handel
	upd    *updater
	dc     *discord
	pass   string // Passphrase, mit der der Datenstrom zuletzt lief; auch die Tasten nehmen sie
	halt   bool   // neuer Monitor gewählt: die Lage des noch offenen Fensters nicht mehr merken
	temp   bool   // Programm liegt in einem temporären Ordner (meist: direkt aus der ZIP gestartet)
}

func (a *App) path(name string) string { return filepath.Join(a.dir, name) }

func (a *App) loadConfig() {
	a.cfg = Config{Port: 8942, Oeffnen: "app", Monitor: "auto", Vollbild: true, Aktionen: true, GameLog: true, SpielHost: "127.0.0.1", SpielPort: 2942, BrowserOpts: []string{}, Sprache: "auto", UpdateSuche: true, DiscordTeilen: true}
	if b, err := os.ReadFile(a.path("sc-cockpit.json")); err == nil {
		if err := json.Unmarshal(b, &a.cfg); err != nil {
			log.Printf("Einstellungen unlesbar, nutze Standardwerte: %v", err)
		}
	}
	if a.cfg.Port < 1024 || a.cfg.Port > 65535 {
		a.cfg.Port = 8942
	}
	if a.cfg.SpielPort == 0 {
		a.cfg.SpielPort = 2942
	}
	if a.cfg.SpielHost == "" {
		a.cfg.SpielHost = "127.0.0.1"
	}
	a.cfg.Sprache = normLang(a.cfg.Sprache)
	if len(a.cfg.Fenster) != 5 {
		a.cfg.Fenster = nil
	}
}

func (a *App) saveConfig() {
	a.mu.Lock()
	b, _ := json.MarshalIndent(a.cfg, "", "  ")
	a.mu.Unlock()
	if err := os.WriteFile(a.path("sc-cockpit.json"), b, 0o600); err != nil {
		log.Printf("Einstellungen nicht gespeichert: %v", err)
	}
}

func (a *App) conf() Config { a.mu.Lock(); defer a.mu.Unlock(); return a.cfg }

// ---------------------------------------------------------------- Verteiler (SSE)

type client struct {
	ch       chan []byte
	interval time.Duration
	last     time.Time
	ip       string
	lastAct  time.Time
}

type Hub struct {
	mu       sync.Mutex
	clients  map[*client]struct{}
	status   []byte
	state    string
	actions  []byte
	names    map[string]bool // Aktionen, die das Spiel anbietet
	holdable map[string]bool
	gamelog  []byte
	update   []byte // neue Version des Programms verfügbar
	discord  []byte // Sprachkanal und Schalter von Discord
	konf     []byte // Sprache des Programms: Anzeigen laden neu, wenn sie sich ändert
	frame    []byte
	events   [][]byte
	player   string
	ctrRev   any
	ctrDet   any
	frames   uint64
}

func sse(ev string, v any) []byte {
	b, err := json.Marshal(v)
	if err != nil {
		b = []byte("null")
	}
	out := make([]byte, 0, len(b)+len(ev)+16)
	out = append(out, "event: "...)
	out = append(out, ev...)
	out = append(out, "\ndata: "...)
	out = append(out, b...)
	return append(out, '\n', '\n')
}

func newHub() *Hub {
	h := &Hub{clients: map[*client]struct{}{}, names: map[string]bool{}, holdable: map[string]bool{}}
	h.status = sse("s", map[string]any{"state": "starting", "detail": "", "v": version})
	h.actions = sse("a", map[string]any{"list": []any{}, "on": false, "why": "noch nicht geladen"})
	h.gamelog = sse("g", map[string]any{"ok": false})
	h.konf = sse("k", map[string]any{"sprache": "auto"})
	h.update = sse("u", map[string]any{"neu": ""})
	h.discord = sse("d", dcStand{Phase: "aus"})
	return h
}

func (h *Hub) broadcast(msg []byte) {
	for c := range h.clients {
		select {
		case c.ch <- msg:
		default: // Empfänger hängt: diese Nachricht auslassen
		}
	}
}

func (h *Hub) setStatus(state, detail string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.state == state && detail == "" {
		return
	}
	if h.state != state {
		log.Printf("Status: %s %s", state, detail)
	}
	h.state = state
	if state != "connected" {
		h.frame = nil
	}
	h.status = sse("s", map[string]any{"state": state, "detail": detail, "v": version})
	h.broadcast(h.status)
}

func (h *Hub) set(kind string, payload any) {
	h.mu.Lock()
	defer h.mu.Unlock()
	msg := sse(kind, payload)
	switch kind {
	case "a":
		h.actions = msg
	case "g":
		h.gamelog = msg
	case "k":
		h.konf = msg
	case "u":
		h.update = msg
	case "d":
		h.discord = msg
	}
	h.broadcast(msg)
}

func (h *Hub) clientCount() int { h.mu.Lock(); defer h.mu.Unlock(); return len(h.clients) }

// due meldet, ob gerade ein Empfänger einen neuen Frame braucht.
func (h *Hub) due(now time.Time) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.clients {
		if now.Sub(c.last) >= c.interval-4*time.Millisecond {
			return true
		}
	}
	return false
}

func dig(m map[string]any, keys ...string) map[string]any {
	for _, k := range keys {
		next, _ := m[k].(map[string]any)
		if next == nil {
			return nil
		}
		m = next
	}
	return m
}

func (h *Hub) publishFrame(m map[string]any) {
	now := time.Now()
	h.mu.Lock()
	defer h.mu.Unlock()
	h.frames++
	if ev := dig(m, "events"); ev != nil {
		if list, _ := ev["events"].([]any); len(list) > 0 {
			kinds := make([]string, 0, len(list))
			for _, e := range list {
				if em, _ := e.(map[string]any); em != nil {
					if t, _ := em["type"].(string); t != "" {
						kinds = append(kinds, strings.TrimPrefix(t, "GAME_EVENT_TYPE_"))
					}
				}
			}
			msg := sse("e", map[string]any{"k": kinds, "t": now.UnixMilli()})
			h.events = append(h.events, msg)
			if len(h.events) > 8 {
				h.events = h.events[len(h.events)-8:]
			}
			h.broadcast(msg)
		}
	}
	delete(m, "events")
	if ff := dig(m, "forceFeedback"); ff != nil { // nur die zwei Werte behalten, die eine Anzeige nutzt
		m["forceFeedback"] = map[string]any{"gunfire": ff["gunfire"], "stickShaker": ff["stickShaker"]}
	}
	if st := dig(m, "actor", "state"); st != nil {
		if n, _ := st["playerName"].(string); n != "" {
			h.player = n
		}
		if tc := dig(st, "trackedContract"); tc != nil { // Details kommen nur einmal je Revision
			if det, ok := tc["details"]; ok && det != nil {
				h.ctrRev, h.ctrDet = tc["revision"], det
			} else if h.ctrDet != nil && fmt.Sprint(tc["revision"]) == fmt.Sprint(h.ctrRev) {
				tc["details"] = h.ctrDet
			}
		}
	}
	h.frame = sse("f", m)
	for c := range h.clients {
		if now.Sub(c.last) >= c.interval-4*time.Millisecond {
			c.last = now
			select {
			case c.ch <- h.frame:
			default:
			}
		}
	}
}

func (h *Hub) playerName() string { h.mu.Lock(); defer h.mu.Unlock(); return h.player }

// ---------------------------------------------------------------- Telemetrie

// topHas prüft ohne volles Dekodieren, ob ein Feld der obersten Ebene belegt ist.
func topHas(b []byte, field int) bool {
	for len(b) > 0 {
		tag, n := readVarint(b)
		if n == 0 {
			return false
		}
		b = b[n:]
		switch tag & 7 {
		case 0:
			_, n := readVarint(b)
			if n == 0 {
				return false
			}
			b = b[n:]
		case 1:
			if len(b) < 8 {
				return false
			}
			b = b[8:]
		case 5:
			if len(b) < 4 {
				return false
			}
			b = b[4:]
		case 2:
			l, n := readVarint(b)
			if n == 0 || uint64(len(b)-n) < l {
				return false
			}
			if int(tag>>3) == field && l > 0 {
				return true
			}
			b = b[n+int(l):]
		default:
			return false
		}
	}
	return false
}

func (a *App) passphrases() []string {
	c := a.conf()
	var out []string
	add := func(p string) {
		p = strings.TrimSpace(p)
		if p == "" || len(p) > 128 {
			return
		}
		for _, r := range p {
			if r < 0x20 || r > 0x7e {
				return
			}
		}
		for _, o := range out {
			if o == p {
				return
			}
		}
		out = append(out, p)
	}
	add(os.Getenv("SC_TELEMETRY_PASSPHRASE"))
	add(c.Passphrase)
	for _, p := range profilePassphrases(c.SCOrdner, c.Kanal) {
		add(p)
	}
	return out
}

// activePass nennt die Passphrase für einzelne Aufrufe: die, mit der die Anzeige läuft, sonst die erste bekannte.
func (a *App) activePass() string {
	a.mu.Lock()
	p := a.pass
	a.mu.Unlock()
	if p != "" {
		return p
	}
	if ps := a.passphrases(); len(ps) > 0 {
		return ps[0]
	}
	return ""
}

func (a *App) setPass(p string) { a.mu.Lock(); a.pass = p; a.mu.Unlock() }

func (a *App) sleep(d time.Duration) {
	select {
	case <-time.After(d):
	case <-a.wake:
	case <-a.quit:
	}
}

func (a *App) telemetryLoop() {
	resp := a.schema.Msgs["sc.game.telemetry.v1.TelemetryStreamResponse"]
	rejected := map[string]time.Time{}
	var lastIdle time.Time
	for {
		select {
		case <-a.quit:
			return
		default:
		}
		var pass string
		for _, p := range a.passphrases() {
			if t, bad := rejected[p]; !bad || time.Since(t) > 20*time.Second {
				pass = p
				break
			}
		}
		if pass == "" {
			if len(rejected) > 0 {
				a.hub.setStatus("auth_failed", "Das Spiel hat die Passphrase abgelehnt. Trage die aktuelle im Menü unter Verbindung ein.")
			} else {
				a.hub.setStatus("need_passphrase", "Keine Passphrase gefunden. Trage sie im Menü unter Verbindung ein.")
			}
			a.sleep(4 * time.Second)
			if len(a.passphrases()) > len(rejected) {
				continue
			}
			for k := range rejected {
				delete(rejected, k)
			}
			continue
		}
		first := true
		err := a.game.Stream(context.Background(), "TelemetryStream", pass, nil, 10*time.Second, func(b []byte) {
			now := time.Now()
			if first {
				first = false
				a.setPass(pass)
				a.hub.setStatus("connected", "")
				go a.refreshActions(pass)
			}
			if !a.hub.due(now) && !topHas(b, 5) {
				if now.Sub(lastIdle) < time.Second { // niemand wartet: höchstens ein Frame pro Sekunde auswerten
					return
				}
			}
			lastIdle = now
			m, err := resp.Decode(b)
			if err != nil {
				a.hub.setStatus("schema_mismatch", "Die Daten des Spiels passen nicht zu den .proto-Dateien: "+err.Error())
				return
			}
			a.handel.frame(m)
			a.hub.publishFrame(m)
		})
		var ge *grpcErr
		var ne net.Error
		switch {
		case errors.As(err, &ge) && ge.Code == codeUnauthenticated:
			rejected[pass] = time.Now()
			a.setPass("")
			a.sleep(1200 * time.Millisecond)
		case errors.As(err, &ge) && ge.Code == codeUnavailable:
			a.hub.setStatus("no_passphrase_yet", "Das Spiel hat noch keine Telemetrie-Passphrase. Öffne im Spiel die Optionen unter Comms, FOIP, VR & Head Tracking.")
			a.sleep(3 * time.Second)
		case errors.As(err, &ge) && ge.Code == codeResourceExhaust:
			a.sleep(1500 * time.Millisecond)
		case errors.As(err, &ge) && ge.Code == codeUnimplemented:
			a.hub.setStatus("schema_mismatch", "Das Spiel kennt den Telemetrie-Dienst nicht. Passt die Spielversion?")
			a.sleep(5 * time.Second)
		case errors.Is(err, syscall.ECONNREFUSED) || errors.As(err, &ne) || errors.Is(err, io.EOF) || err != nil:
			detail := "Starte Star Citizen und stelle in den Optionen „Game Telemetry“ auf Ja."
			if !first {
				detail = "Die Verbindung zum Spiel wurde beendet."
			}
			a.hub.setStatus("game_offline", detail)
			a.sleep(2 * time.Second)
		}
	}
}

// ---------------------------------------------------------------- Aktionen

var blockedActions = map[string]bool{"v_self_destruct": true}
var confirmActions = map[string]bool{"v_eject": true, "v_emergency_exit": true, "v_jettison_volatile_cargo": true}

func (a *App) refreshActions(pass string) {
	for i := 0; ; i++ {
		if !a.conf().Aktionen {
			a.hub.set("a", map[string]any{"list": []any{}, "on": false, "why": "aus"})
			return
		}
		raw, err := a.game.Unary(context.Background(), "ListTriggerableActions", pass, nil)
		if err != nil {
			var ge *grpcErr
			if errors.As(err, &ge) && ge.Code == codeUnauthenticated {
				return
			}
			if i == 0 {
				a.hub.set("a", map[string]any{"list": []any{}, "on": false, "why": "Liste nicht abrufbar"})
			}
		} else if m, err := a.schema.Msgs["sc.game.telemetry.v1.ListTriggerableActionsResponse"].Decode(raw); err == nil {
			list, _ := m["actions"].([]any)
			out := make([][2]any, 0, len(list))
			names, hold := map[string]bool{}, map[string]bool{}
			for _, e := range list {
				em, _ := e.(map[string]any)
				n, _ := em["actionName"].(string)
				if n == "" || blockedActions[n] {
					continue
				}
				h, _ := em["holdable"].(bool)
				names[n], hold[n] = true, h
				out = append(out, [2]any{n, h})
			}
			a.hub.mu.Lock()
			changed := len(names) != len(a.hub.names)
			a.hub.names, a.hub.holdable = names, hold
			a.hub.mu.Unlock()
			if changed || i == 0 {
				log.Printf("%d Spielaktionen verfügbar", len(out))
				a.hub.set("a", map[string]any{"list": out, "on": true, "why": ""})
			}
		}
		select {
		case <-time.After(30 * time.Second):
		case <-a.quit:
			return
		}
		a.hub.mu.Lock()
		st := a.hub.state
		a.hub.mu.Unlock()
		if st != "connected" {
			return
		}
	}
}

func (a *App) trigger(name string, holdMs int, confirm bool, from string) (string, string) {
	if a.demo {
		return "ok", ""
	}
	if !a.conf().Aktionen {
		return "disabled", ""
	}
	if blockedActions[name] {
		return "blocked", ""
	}
	if confirmActions[name] && !confirm {
		return "confirm_required", ""
	}
	a.hub.mu.Lock()
	known, canHold := a.hub.names[name], a.hub.holdable[name]
	a.hub.mu.Unlock()
	if !known {
		return "unknown_action", ""
	}
	req := pbString(1, name)
	if holdMs > 0 && canHold {
		req = append(req, pbVarint(2, uint64(min(holdMs, 10000)))...)
	}
	raw, err := a.game.Unary(context.Background(), "TriggerGameAction", a.activePass(), req)
	if err != nil {
		log.Printf("Aktion %s von %s: %v", name, from, err)
		return "rpc_error", err.Error()
	}
	m, err := a.schema.Msgs["sc.game.telemetry.v1.TriggerGameActionResponse"].Decode(raw)
	if err != nil {
		return "rpc_error", err.Error()
	}
	st, _ := m["status"].(string)
	st = strings.ToLower(strings.TrimPrefix(st, "TRIGGER_GAME_ACTION_STATUS_"))
	msg, _ := m["message"].(string)
	log.Printf("Aktion %s von %s: %s", name, from, st)
	return st, msg
}

// ---------------------------------------------------------------- Start

func loadSchema(dir string) (*Schema, error) {
	s := NewSchema()
	var parsers []*protoParser
	for _, name := range []string{"types.proto", "api.proto"} {
		rel := "sc/game/telemetry/v1/" + name
		b, err := os.ReadFile(filepath.Join(dir, "proto", filepath.FromSlash(rel))) // eigene Dateien gehen vor (nach Spiel-Patch)
		if err != nil {
			if b, err = assets.ReadFile("assets/proto/" + rel); err != nil {
				return nil, err
			}
		}
		p, err := s.AddFile(string(b))
		if err != nil {
			return nil, err
		}
		parsers = append(parsers, p)
	}
	if err := s.Resolve(parsers...); err != nil {
		return nil, err
	}
	for _, need := range []string{"TelemetryStreamResponse", "ListTriggerableActionsResponse", "TriggerGameActionResponse"} {
		if s.Msgs["sc.game.telemetry.v1."+need] == nil {
			return nil, fmt.Errorf("Nachricht %s fehlt in den .proto-Dateien", need)
		}
	}
	return s, nil
}

func main() {
	dirFlag := flag.String("ordner", "", "Ordner für Einstellungen und Protokoll (Standard: neben dem Programm)")
	portFlag := flag.Int("port", 0, "Port des Dashboards")
	demoFlag := flag.Bool("demo", false, "ohne Spiel starten, das Dashboard zeigt Demodaten")
	noWin := flag.Bool("kein-fenster", false, "Dashboard beim Start nicht öffnen")
	decode := flag.String("dekodiere", "", "Testhilfe: eine Telemetrie-Nachricht aus einer Datei als JSON ausgeben")
	diag := flag.Bool("gamelog-test", false, "Game.log einmal auswerten und das Ergebnis in gamelog-test.txt schreiben")
	nurVersion := flag.Bool("version", false, "Version ausgeben und beenden")
	updFehler := flag.String("update-fehlgeschlagen", "", "intern: das Update auf diese Version kam nicht hoch")
	befehl := systemFlags()
	flag.Parse()
	if *nurVersion {
		fmt.Println(version)
		return
	}

	app := &App{hub: newHub(), wake: make(chan struct{}, 1), quit: make(chan struct{}), demo: *demoFlag}
	app.dir = *dirFlag
	adopted := ""
	if app.dir == "" {
		app.dir = "."
		if exe, err := os.Executable(); err == nil {
			app.dir = filepath.Dir(exe)
		}
		// Direkt aus der ZIP gestartet liegt das Programm in einem temporären Ordner, den Windows wieder leert.
		// Einstellungen und Profile gehören dann in den Benutzerordner, sonst wären sie nach dem Neustart weg.
		app.temp = underTemp(app.dir)
		base, berr := os.UserConfigDir()
		alt := filepath.Join(base, "SC Cockpit")
		if app.temp || !writable(app.dir) { // auch unter „Programme“: in den Benutzerordner ausweichen
			if berr == nil && os.MkdirAll(alt, 0o755) == nil {
				app.dir = alt
			}
		} else if berr == nil && adoptFrom(alt, app.dir) {
			adopted = alt
		}
	}
	setupLog(app.path("sc-cockpit.log"))
	log.Printf("SC Cockpit %s startet (inoffiziell, nicht von CIG/RSI)", version)
	if adopted != "" {
		log.Printf("Einstellungen und Profile aus %s übernommen (dort lagen sie, solange das Programm aus der ZIP lief)", adopted)
	}
	if app.temp {
		log.Printf("Das Programm läuft aus einem temporären Ordner (vermutlich direkt aus der ZIP). Einstellungen liegen deshalb in %s. Besser: ZIP entpacken.", app.dir)
	}
	app.loadConfig()
	if befehl(app, *portFlag) { // Menüeintrag anlegen, laufendes Programm beenden (nur Linux)
		return
	}
	app.prof = newProfilStore(app.path("profile.json"))
	if *portFlag != 0 {
		app.cfg.Port = *portFlag
	}
	schema, err := loadSchema(app.dir)
	if err != nil {
		fatal(tx(app.lang(nil), "Die .proto-Dateien sind nicht lesbar: ") + err.Error())
	}
	app.schema = schema
	if *decode != "" {
		b, _ := os.ReadFile(*decode)
		m, err := schema.Msgs["sc.game.telemetry.v1.TelemetryStreamResponse"].Decode(b)
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		out, _ := json.Marshal(m)
		os.Stdout.Write(out)
		return
	}
	app.loadItems()
	app.upd = newUpdater(app)
	app.dc = newDiscord(app)
	if *updFehler != "" {
		app.upd.setze(func(st *updateInfo) {
			st.Fehler = "Die neue Version ist nicht gestartet. Es läuft wieder die bisherige."
		})
	}
	app.handel = newHandel(app, app.path("handel.json"))
	app.handel.uex.fertig = app.handel.preiseNeu
	app.glog = newGameLog(app)
	if *diag {
		rep := app.glog.Report(app.lang(nil))
		os.WriteFile(app.path("gamelog-test.txt"), []byte(rep), 0o644)
		fmt.Println(rep)
		return
	}
	app.game = newGameClient(app.cfg.SpielHost, app.cfg.SpielPort)
	app.srv = newWebServer(app)
	if err := app.srv.listen(); err != nil {
		if alreadyRunning(app.cfg.Port) { // läuft schon: nur das Dashboard zeigen
			zeigeLaufendes(app)
			return
		}
		fatal(fmt.Sprintf(tx(app.lang(nil), "Port %d ist belegt. Ändere „port“ in sc-cockpit.json.\n%v"), app.cfg.Port, err))
	}
	app.saveConfig()
	app.hub.set("k", map[string]any{"sprache": app.cfg.Sprache})
	go watchWindow(app)
	go app.upd.schleife()
	go app.dc.schleife()
	if app.demo {
		app.hub.setStatus("demo", "")
	} else {
		go app.telemetryLoop()
		if app.cfg.GameLog {
			go app.glog.Run()
		}
	}
	if !*noWin && app.cfg.Oeffnen != "nein" {
		go func() { time.Sleep(300 * time.Millisecond); openDashboard(app) }()
	}
	runTray(app) // blockiert bis „Beenden“
	close(app.quit)
	rememberWindow(app)
	neustart := app.upd.bereit != ""
	offen := app.hub.clientCount() > 0
	if !neustart {
		closeDashboard()
	}
	app.srv.close() // vor dem Sichern: danach kommt keine Änderung mehr herein
	app.prof.flush()
	app.handel.flush()
	log.Printf("beendet")
	if neustart {
		app.prof.stilllegen() // die Dateien gehören jetzt der neuen Version
		app.handel.stilllegen()
		var extra []string
		if offen || *noWin { // offene Anzeigen verbinden sich von selbst neu und laden die neue Fassung
			extra = append(extra, "-kein-fenster")
		}
		app.upd.uebergeben(app.cfg.Port, extra)
	}
}

// adoptFrom holt Einstellungen und Profile aus dem Benutzerordner in einen Programmordner, der noch keine hat.
// Im Benutzerordner landen sie, solange das Programm direkt aus der ZIP gestartet wurde. Wer danach richtig
// entpackt, soll nicht von vorn anfangen. Die Vorlage bleibt liegen.
func adoptFrom(alt, dir string) bool {
	names := []string{"sc-cockpit.json", "profile.json"}
	for _, n := range names {
		if _, err := os.Stat(filepath.Join(dir, n)); err == nil {
			return false // der Ordner ist schon eingerichtet
		}
	}
	got := false
	for _, n := range names {
		b, err := os.ReadFile(filepath.Join(alt, n))
		if err != nil || len(b) == 0 || len(b) > 4<<20 {
			continue
		}
		if os.WriteFile(filepath.Join(dir, n), b, 0o644) == nil {
			got = true
		}
	}
	return got
}

// underTemp meldet, ob ein Ordner im temporären Verzeichnis des Systems liegt.
func underTemp(dir string) bool {
	t, err := filepath.Abs(os.TempDir())
	d, err2 := filepath.Abs(dir)
	if err != nil || err2 != nil || len(t) < 4 {
		return false
	}
	t, d = strings.ToLower(filepath.Clean(t)), strings.ToLower(filepath.Clean(d))
	return d == t || strings.HasPrefix(d, t+string(filepath.Separator))
}

func writable(dir string) bool {
	f, err := os.CreateTemp(dir, ".sc-cockpit-*")
	if err != nil {
		return false
	}
	f.Close()
	os.Remove(f.Name())
	return true
}

func (a *App) localURL() string { return fmt.Sprintf("http://127.0.0.1:%d/", a.conf().Port) }

func setupLog(path string) {
	if st, err := os.Stat(path); err == nil && st.Size() > 1<<20 {
		os.Rename(path, path+".alt")
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	if consoleAttached() {
		log.SetOutput(io.MultiWriter(f, os.Stderr))
	} else {
		log.SetOutput(f)
	}
	log.SetFlags(log.Ldate | log.Ltime)
}
