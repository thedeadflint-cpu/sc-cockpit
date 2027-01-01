// SC Cockpit 5 – Brücke zwischen der Star-Citizen-Telemetrie und den Ansichten im Browser.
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
	"sync/atomic"
	"syscall"
	"time"
)

const version = "5.23.0"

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
	GameLog       bool     `json:"gamelog"` // die Game.log des Spiels mitlesen; seit 5.15.0 ab Werk aus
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
	UpdateSuche   bool     `json:"update_suche"`      // beim Start und alle drei Stunden nach einer neuen Version fragen
	Messen        bool     `json:"messprotokoll"`     // Leistung und Aussetzer mitschreiben, siehe messung.go
	Fenster       []int    `json:"fenster,omitempty"` // zuletzt gesehene Lage des Dashboard-Fensters: x, y, Breite, Höhe, maximiert
	// Eingerichtet nennt den Stand der Einrichtung, den der Nutzer am PC abgeschlossen hat (einrichtungStand).
	// 0: noch nie. So lange zeigt die Startadresse am PC die Einrichtung statt der Ansicht.
	Eingerichtet int `json:"eingerichtet"`
	// Zugangsdaten in geschützter Form (schutz.go). Nur in der Datei: Im Speicher stehen Schluessel, Passphrase und
	// DiscordGeheim im Klartext, und dieses Feld ist leer.
	Geschuetzt map[string]string `json:"geschuetzt,omitempty"`
}

type App struct {
	dir    string
	mu     sync.Mutex
	cfg    Config
	schutz schutzStand // wie die Zugangsdaten abgelegt sind (schutz.go), unter mu
	sichMu sync.Mutex  // ein Schreibvorgang der Einstellungen zur Zeit: Der jüngere Stand steht zuletzt in der Datei
	hub    *Hub
	schema *Schema
	game   *gameClient
	glog   *GameLog
	srv    *webServer
	demo   bool
	wake   chan struct{} // weckt die Telemetrie-Schleife (neue Passphrase)
	quit   chan struct{}
	glWeck chan struct{} // weckt gamelogLauf: Der Schalter für die Game.log wurde umgelegt
	frisch bool          // beim Start gab es noch keine Einstellungen: eine neue Installation (loadConfig)
	items  map[string][2]string
	meta   string
	prof   *profilStore
	handel *handel
	inv    *inventar
	upd    *updater
	mess   *messung
	aktNr  int // zählt die Abfragen der Aktionsliste, nur die jüngste läuft weiter
	dc     *discord
	pass   string // Passphrase, mit der der Datenstrom zuletzt lief; auch die Tasten nehmen sie
	halt   bool   // neuer Monitor gewählt: die Lage des noch offenen Fensters nicht mehr merken
	temp   bool   // Programm liegt in einem temporären Ordner (meist: direkt aus der ZIP gestartet)
}

func (a *App) path(name string) string { return filepath.Join(a.dir, name) }

// einrichtungStand zählt die Fassungen der Einrichtung beim ersten Start (ui/einrichtung). Kommt ein Schalter dazu,
// den jeder einmal gesehen haben soll, steigt die Zahl, und die Einrichtung erscheint nach dem Update noch einmal.
const einrichtungStand = 1

// einrichtungFaellig meldet, ob die Startadresse am PC zuerst die Einrichtung zeigt. Mit -demo nie: Die Demo ist
// zum Ansehen da, und sie liest und sendet nichts ans Spiel.
func (a *App) einrichtungFaellig() bool { return !a.demo && a.conf().Eingerichtet < einrichtungStand }

// einrichtungArt sagt der Einrichtung, wen sie vor sich hat: "neu" (neue Installation), "bestand" (Einstellungen aus einer
// früheren Version, die Einrichtung noch nicht gesehen) oder "fertig" (abgeschlossen, aus den Optionen wieder geöffnet).
func (a *App) einrichtungArt() string {
	switch {
	case a.conf().Eingerichtet >= einrichtungStand:
		return "fertig"
	case a.frisch:
		return "neu"
	}
	return "bestand"
}

// wartetAufEinrichtung: Eine neue Installation geht von sich aus nicht ins Internet, bevor die Einrichtung den Schalter
// dazu gezeigt hat (Suche nach Updates). Wer schon Einstellungen hat, hat ihn längst gewählt.
func (a *App) wartetAufEinrichtung() bool { return a.frisch && a.einrichtungFaellig() }

// Vorgaben ab Werk. Die Game.log liest das Programm seit 5.15.0 nur, wenn der Nutzer es einschaltet (Einrichtung oder
// Optionen). Wer schon eine ältere Version benutzt hat, behält seine Einstellung: Jede Version schreibt beim Start
// alle Werte in die Datei, dort steht also "gamelog": true.
func (a *App) loadConfig() {
	a.cfg = Config{Port: 8942, Oeffnen: "app", Monitor: "auto", Vollbild: true, Aktionen: true, SpielHost: "127.0.0.1", SpielPort: 2942, BrowserOpts: []string{}, Sprache: "auto", UpdateSuche: true}
	if b, err := os.ReadFile(a.path("sc-cockpit.json")); err == nil {
		if err := json.Unmarshal(b, &a.cfg); err != nil {
			log.Printf("Einstellungen unlesbar, nutze Standardwerte: %v", err)
		}
	} else {
		a.frisch = true // keine Einstellungen: eine neue Installation
	}
	a.schutzLaden() // Zugangsdaten öffnen; danach stehen sie im Klartext in a.cfg
	if a.cfg.DiscordID == "" {
		a.cfg.DiscordTeilen = false // bis 5.14.3 stand die Vorgabe auf an: Ohne eingerichtetes Discord hat das niemand gewählt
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

// saveConfig schreibt die Einstellungen. Zugangsdaten stehen verschlüsselt in der Datei (schutz.go).
func (a *App) saveConfig() {
	a.sichMu.Lock()
	defer a.sichMu.Unlock()
	a.mu.Lock()
	c := a.cfg
	a.packeGeheim(&c)
	b, _ := json.MarshalIndent(c, "", "  ")
	a.mu.Unlock()
	if err := schreibeVertraulich(a.path("sc-cockpit.json"), b); err != nil {
		log.Printf("Einstellungen nicht gespeichert: %v", err)
	}
}

func (a *App) conf() Config { a.mu.Lock(); defer a.mu.Unlock(); return a.cfg }

// ---------------------------------------------------------------- Verteiler (SSE)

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
	mess     []byte // Messprotokoll an oder aus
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
	h.mess = sse("m", map[string]any{"an": false})
	h.discord = sse("d", dcStand{Phase: "aus"})
	return h
}

func (h *Hub) broadcast(art string, msg []byte) {
	for c := range h.clients {
		c.lege(art, msg)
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
	h.broadcast("s", h.status)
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
	case "m":
		h.mess = msg
	case "d":
		h.discord = msg
	}
	h.broadcast(kind, msg)
}

func (h *Hub) zaehle() (n int, ersetzt uint64) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.clients {
		ersetzt += c.ersetzt
	}
	return len(h.clients), ersetzt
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
			h.broadcast("e", msg)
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
			c.lege("f", h.frame)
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
	var letztes atomic.Int64 // wann zuletzt ein Paket kam (Unix-Millisekunden)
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
				a.hub.setStatus("auth_failed", "Das Spiel hat die Passphrase abgelehnt. Trage die aktuelle in den Optionen unter Verbindung ein.")
			} else {
				a.hub.setStatus("need_passphrase", "Keine Passphrase gefunden. Trage sie in den Optionen unter Verbindung ein.")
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
		first, fehler := true, 0
		err := a.game.Stream(context.Background(), "TelemetryStream", pass, nil, 10*time.Second, func() bool { return a.nochWarten(pass, seit(&letztes)) }, func(b []byte) {
			now := time.Now()
			letztes.Store(now.UnixMilli())
			a.mess.paket()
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
				if fehler++; fehler < 10 { // ein einzelnes kaputtes Paket ist kein Grund, die Anzeige anzuhalten
					return
				}
				a.hub.setStatus("schema_mismatch", "Die Daten des Spiels passen nicht zu den .proto-Dateien: "+err.Error())
				return
			}
			if fehler >= 10 {
				a.hub.setStatus("connected", "")
			}
			fehler = 0
			a.handel.frame(m)
			a.inv.frame(m)
			a.mess.ausgewertet(m, time.Since(now))
			a.hub.publishFrame(m)
		})
		var ge *grpcErr
		var ne net.Error
		a.mess.stromEnde(fmt.Sprint(err))
		if !(errors.Is(err, errStumm) && seit(&letztes) < maxStumm) {
			a.inv.getrennt() // wirklich zu Ende, nicht bloß stumm: Im Inventar sitzt niemand mehr „an Bord“
		}
		switch {
		case errors.Is(err, errStumm) && seit(&letztes) < maxStumm: // das Spiel ist da, schickt aber nichts: Anzeige stehen lassen, neu verbinden
			a.sleep(500 * time.Millisecond)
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

func seit(t *atomic.Int64) time.Duration { return time.Since(time.UnixMilli(t.Load())) }

const maxStumm = 3 * time.Minute // so lange gilt ein Spiel, das nichts schickt, noch als verbunden

// nochWarten entscheidet, wenn der Datenstrom zehn Sekunden schweigt. Bei langen Quantensprüngen und beim Laden ist das
// Spiel manchmal so beschäftigt, dass es gar nicht antwortet. Dann hilft neu Verbinden nichts, es würde nur die Anzeige
// leeren. Antwortet es auf eine kleine Anfrage, ist nur der Strom abgerissen, und eine neue Verbindung lohnt sich.
func (a *App) nochWarten(pass string, stumm time.Duration) bool {
	if stumm > maxStumm {
		return false
	}
	_, err := a.game.Unary(context.Background(), "ListTriggerableActions", pass, nil)
	return errors.Is(err, context.DeadlineExceeded)
}

// ---------------------------------------------------------------- Aktionen

var blockedActions = map[string]bool{"v_self_destruct": true}
var confirmActions = map[string]bool{"v_eject": true, "v_emergency_exit": true, "v_jettison_volatile_cargo": true}

func (a *App) refreshActions(pass string) {
	a.mu.Lock()
	a.aktNr++
	nr := a.aktNr
	a.mu.Unlock()
	for i := 0; ; i++ {
		a.mu.Lock()
		alt := nr != a.aktNr
		a.mu.Unlock()
		if alt { // eine neuere Abfrage hat übernommen
			return
		}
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
			a.hub.mu.Lock()
			leer := len(a.hub.names) == 0 // eine schon bekannte Liste gilt weiter, wenn das Spiel gerade nicht antwortet
			a.hub.mu.Unlock()
			if i == 0 && leer {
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
	herkunft := flag.String("herkunft", "", "Testhilfe: den Herkunftsnachweis einer Paketdatei prüfen, wie es das Update tut, und beenden (Ergebnis 0: bestätigt, 1: nicht bestätigt, 2: nicht prüfbar)")
	nachweis := flag.String("nachweis", "", "zu -herkunft: die Antwort von GitHub aus dieser Datei nehmen statt aus dem Netz")
	updFehler := flag.String("update-fehlgeschlagen", "", "intern: das Update auf diese Version kam nicht hoch")
	befehl := systemFlags()
	flag.Parse()
	if *nurVersion {
		fmt.Println(version)
		return
	}
	if *herkunft != "" {
		os.Exit(herkunftBefehl(*herkunft, *nachweis))
	}

	app := &App{hub: newHub(), wake: make(chan struct{}, 1), quit: make(chan struct{}), glWeck: make(chan struct{}, 1), demo: *demoFlag}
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
		if berr == nil && app.dir != alt {
			app.schutz.zweit = alt // dort können Einstellungen aus der Zeit liegen, als das Programm aus der ZIP lief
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
	app.inv = newInventar(app, app.path("inventar.json"))
	app.glog = newGameLog(app)
	app.mess = newMessung(app.path("messung"))
	app.mess.clientsN = app.hub.zaehle
	app.mess.vorn, app.mess.monitore = vordergrund, monitorList
	if *diag {
		rep := tx(app.lang(nil), gamelogAusText) // aus heißt aus: Auch dieser Test öffnet die Datei dann nicht
		if app.cfg.GameLog {
			rep = app.glog.Report(app.lang(nil))
		}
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
	go app.schutzNachStart()
	app.hub.set("k", map[string]any{"sprache": app.cfg.Sprache})
	app.messSchalten(app.cfg.Messen)
	go app.mess.takt(app.quit)
	go watchWindow(app)
	go app.upd.schleife()
	go app.dc.schleife()
	if app.demo {
		app.hub.setStatus("demo", "")
	} else {
		go app.telemetryLoop()
		go app.gamelogLauf()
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
	app.inv.flush()
	app.mess.schalte(false)
	log.Printf("beendet")
	if neustart {
		app.prof.stilllegen() // die Dateien gehören jetzt der neuen Version
		app.handel.stilllegen()
		app.inv.stilllegen()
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
	// Das Kassenbuch kommt auch dann mit, wenn der Ordner schon Einstellungen hat, aber noch kein eigenes Kassenbuch.
	uebernehmeFehlende(alt, dir, "handel.json", "uex-cache.json", "inventar.json")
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
		if os.WriteFile(filepath.Join(dir, n), b, 0o600) == nil { // die Einstellungen können Zugangsdaten enthalten
			got = true
		}
	}
	return got
}

// uebernehmeFehlende kopiert Dateien, die es im Zielordner noch nicht gibt.
func uebernehmeFehlende(alt, dir string, namen ...string) {
	for _, n := range namen {
		if _, err := os.Stat(filepath.Join(dir, n)); !errors.Is(err, os.ErrNotExist) {
			continue
		}
		if b, err := os.ReadFile(filepath.Join(alt, n)); err == nil && json.Valid(b) {
			os.WriteFile(filepath.Join(dir, n), b, 0o600)
		}
	}
}

// messSchalten schaltet das Messprotokoll und sagt es den Anzeigen, die dann ihren Teil beitragen.
func (a *App) messSchalten(an bool) {
	a.mess.schalte(an)
	a.hub.set("m", map[string]any{"an": an})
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
