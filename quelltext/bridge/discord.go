package main

// Discord: Sprachkanal zeigen, Mikrofon und Ton schalten, auflegen, Bildschirm teilen.
// Gesprochen wird mit der Discord-App auf diesem PC über ihre lokale Schnittstelle (RPC). An Discord gehen nur diese
// Befehle und die Anmeldung, nie Daten aus dem Spiel: die Telemetrie-Lizenz verlangt, dass sie auf dem Gerät bleiben.
// Dokumentiert: https://docs.discord.com/developers/topics/rpc. Das Teilen des Bildschirms (TOGGLE_SCREENSHARE) ist es
// nicht und kann mit jedem Discord-Update ausfallen. Alles andere läuft dann weiter.
// Darum ist das Teilen ab Werk aus und lässt sich nur mit bestätigter Warnung einschalten.

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

var discordAPI = "https://discord.com/api" // Prüfläufe setzen hier einen eigenen Server ein

const (
	discordZiel  = "http://127.0.0.1" // muss in der Discord-Anwendung als „Redirect“ eingetragen sein
	discordDatei = "discord-token.json"
)

var discordHTTP = &http.Client{Timeout: 20 * time.Second}
var rxDiscordID = regexp.MustCompile(`^\d{15,22}$`)
var rxDiscordGeheim = regexp.MustCompile(`^[\w-]{16,128}$`)

type dcMensch struct {
	Name   string `json:"n"`
	Stumm  bool   `json:"s,omitempty"`
	Taub   bool   `json:"t,omitempty"`
	Redet  bool   `json:"r,omitempty"`
	Selbst bool   `json:"ich,omitempty"`
}

// dcStand ist das, was die Anzeigen sehen, auch die im Heimnetz.
type dcStand struct {
	An      bool       `json:"an"`
	Phase   string     `json:"phase"` // aus | einrichten | keine_app | anmelden | wartet | verbindet | bereit | fehler
	Grund   string     `json:"grund,omitempty"`
	Kanal   string     `json:"kanal,omitempty"`
	Leute   []dcMensch `json:"leute,omitempty"`
	Stumm   bool       `json:"stumm"`
	Taub    bool       `json:"taub"`
	Teilen  bool       `json:"teilen"`          // Knöpfe zum Teilen zeigen
	Geteilt *bool      `json:"geteilt"`         // null: Discord verrät es nicht
	Hinweis string     `json:"teilt,omitempty"` // Name des geteilten Programms, falls Discord ihn nennt
}

type dcToken struct {
	ID      string    `json:"id"`
	Zugang  string    `json:"access_token"`
	Neu     string    `json:"refresh_token"`
	Ablauf  time.Time `json:"ablauf"`
	Teilen  bool      `json:"teilen"`                // Anmeldung umfasst das Bildschirmteilen
	OhneTei bool      `json:"ohne_teilen,omitempty"` // Discord hat das Recht zum Teilen verweigert: nicht jedes Mal neu fragen
	// Zugang und Neu in geschützter Form (schutz.go). Nur in der Datei: Dort sind die beiden Felder oben dann leer.
	Geschuetzt map[string]string `json:"geschuetzt,omitempty"`
}

type dcNachricht struct {
	Cmd   string          `json:"cmd"`
	Evt   string          `json:"evt"`
	Nonce string          `json:"nonce"`
	Data  json.RawMessage `json:"data"`
}

type dcFehler struct {
	Code int
	Text string
}

func (e *dcFehler) Error() string { return fmt.Sprintf("Discord meldet %d: %s", e.Code, e.Text) }

var errDCWeg = errors.New("Discord hat die Verbindung beendet")

type discord struct {
	app    *App
	weck   chan struct{}
	senden sync.Mutex

	mu     sync.Mutex
	st     dcStand
	leute  map[string]*dcMensch
	kanal  string // Kennung des Sprachkanals
	ich    string
	v      *dcVerbindung
	fragen bool // der Nutzer hat „Anmelden“ gedrückt: Discord darf sein Fenster zeigen
	neu    int  // zählt Änderungen an den Einstellungen

	tokMu sync.Mutex // Lesen und Schreiben von discord-token.json
}

func newDiscord(a *App) *discord {
	return &discord{app: a, weck: make(chan struct{}, 1), leute: map[string]*dcMensch{}, st: dcStand{Phase: "aus"}}
}

// ---------------------------------------------------------------- Verbindung

type dcVerbindung struct {
	rw       io.ReadWriteCloser
	schreib  sync.Mutex
	mu       sync.Mutex
	nr       int
	warten   map[string]chan dcNachricht
	ereignis chan dcNachricht
	weg      chan struct{}
	einmal   sync.Once
	grund    error
}

func newDCVerbindung(rw io.ReadWriteCloser) *dcVerbindung {
	return &dcVerbindung{rw: rw, warten: map[string]chan dcNachricht{}, ereignis: make(chan dcNachricht, 256), weg: make(chan struct{})}
}

func (v *dcVerbindung) zu(grund error) {
	v.einmal.Do(func() {
		v.grund = grund
		close(v.weg)
		v.rw.Close()
	})
}

func (v *dcVerbindung) rahmen(op uint32, b []byte) error {
	buf := make([]byte, 8, 8+len(b))
	binary.LittleEndian.PutUint32(buf, op)
	binary.LittleEndian.PutUint32(buf[4:], uint32(len(b)))
	v.schreib.Lock()
	defer v.schreib.Unlock()
	_, err := v.rw.Write(append(buf, b...))
	return err
}

func (v *dcVerbindung) lesen() {
	var kopf [8]byte
	for {
		if _, err := io.ReadFull(v.rw, kopf[:]); err != nil {
			v.zu(errDCWeg)
			return
		}
		op, n := binary.LittleEndian.Uint32(kopf[:]), binary.LittleEndian.Uint32(kopf[4:])
		if n > 16<<20 {
			v.zu(errors.New("unlesbare Antwort von Discord"))
			return
		}
		b := make([]byte, n)
		if _, err := io.ReadFull(v.rw, b); err != nil {
			v.zu(errDCWeg)
			return
		}
		switch op {
		case 1:
			var m dcNachricht
			if json.Unmarshal(b, &m) != nil {
				continue
			}
			v.mu.Lock()
			ch := v.warten[m.Nonce]
			delete(v.warten, m.Nonce)
			v.mu.Unlock()
			if m.Nonce != "" {
				if ch != nil {
					ch <- m
				}
				continue
			}
			select {
			case v.ereignis <- m:
			default: // zu viel aufgelaufen: neu verbinden statt mit falschem Stand weitermachen
				v.zu(errDCWeg)
				return
			}
		case 2:
			var e struct {
				Code    int    `json:"code"`
				Message string `json:"message"`
			}
			json.Unmarshal(b, &e)
			v.zu(&dcFehler{e.Code, e.Message})
			return
		case 3:
			if v.rahmen(4, b) != nil {
				v.zu(errDCWeg)
				return
			}
		}
	}
}

func (v *dcVerbindung) ruf(cmd, evt string, args any, frist time.Duration, ziel any) error {
	ch := make(chan dcNachricht, 1)
	v.mu.Lock()
	v.nr++
	nonce := "sc" + strconv.Itoa(v.nr)
	v.warten[nonce] = ch
	v.mu.Unlock()
	defer func() { v.mu.Lock(); delete(v.warten, nonce); v.mu.Unlock() }()
	if args == nil {
		args = struct{}{}
	}
	m := map[string]any{"cmd": cmd, "args": args, "nonce": nonce}
	if evt != "" {
		m["evt"] = evt
	}
	b, err := json.Marshal(m)
	if err != nil {
		return err
	}
	if v.rahmen(1, b) != nil {
		v.zu(errDCWeg)
		return errDCWeg
	}
	t := time.NewTimer(frist)
	defer t.Stop()
	select {
	case a := <-ch:
		if a.Evt == "ERROR" {
			e := &dcFehler{}
			var d struct {
				Code    int    `json:"code"`
				Message string `json:"message"`
			}
			json.Unmarshal(a.Data, &d)
			e.Code, e.Text = d.Code, d.Message
			return e
		}
		if ziel != nil {
			return json.Unmarshal(a.Data, ziel)
		}
		return nil
	case <-v.weg:
		return v.grund
	case <-t.C:
		return errors.New("Discord antwortet nicht")
	}
}

// ---------------------------------------------------------------- Zustand

func (d *discord) aendere(f func()) {
	d.senden.Lock() // Reihenfolge der Meldungen gleich der Reihenfolge der Änderungen
	defer d.senden.Unlock()
	d.mu.Lock()
	f()
	d.st.Leute = make([]dcMensch, 0, len(d.leute))
	for _, m := range d.leute {
		d.st.Leute = append(d.st.Leute, *m)
	}
	sort.Slice(d.st.Leute, func(i, j int) bool {
		a, b := d.st.Leute[i], d.st.Leute[j]
		if a.Selbst != b.Selbst {
			return a.Selbst
		}
		return strings.ToLower(a.Name) < strings.ToLower(b.Name)
	})
	st := d.st
	d.mu.Unlock()
	d.app.hub.set("d", st)
}

func (d *discord) phase(p, grund string) {
	c := d.app.conf()
	d.aendere(func() {
		if d.st.Phase != p {
			log.Printf("Discord: %s %s", p, grund)
		}
		d.st.An, d.st.Phase, d.st.Grund = c.Discord, p, grund
		if p != "bereit" {
			d.leute, d.kanal, d.ich = map[string]*dcMensch{}, "", ""
			d.st.Kanal, d.st.Geteilt, d.st.Hinweis, d.st.Teilen, d.st.Stumm, d.st.Taub = "", nil, "", false, false, false
		}
	})
}

func (d *discord) stoss() {
	select {
	case d.weck <- struct{}{}:
	default:
	}
}

// neustart übernimmt geänderte Einstellungen: laufende Verbindung schließen, Schleife wecken.
func (d *discord) neustart(fragen bool) {
	d.mu.Lock()
	d.fragen = fragen
	d.neu++
	v := d.v
	d.v = nil
	d.stoss() // noch mit Sperre, siehe schleife
	d.mu.Unlock()
	if v != nil {
		v.zu(errDCWeg)
	}
}

// Die Anmeldung liegt verschlüsselt in der Datei (schutz.go). Lässt sie sich hier nicht öffnen, fehlt sie,
// und Discord fragt einmal neu nach der Zustimmung.
func (d *discord) ladeToken() (t dcToken) {
	d.tokMu.Lock()
	defer d.tokMu.Unlock()
	t, _ = leseToken(d.app.path(discordDatei))
	return
}

func (d *discord) merkeToken(t dcToken) {
	d.tokMu.Lock()
	defer d.tokMu.Unlock()
	if _, err := schreibeToken(d.app.path(discordDatei), t, d.app.schutzKlartext(gsToken)); err != nil {
		log.Printf("Discord-Anmeldung nicht gespeichert: %v", err)
	}
}

// schuetzeToken legt eine Anmeldung, die noch im Klartext in der Datei steht, geschützt ab (Ende der Frist nach dem Start).
func (d *discord) schuetzeToken() {
	d.tokMu.Lock()
	defer d.tokMu.Unlock()
	pfad := d.app.path(discordDatei)
	if t, klar := leseToken(pfad); klar {
		if _, err := schreibeToken(pfad, t, false); err != nil {
			log.Printf("Discord-Anmeldung nicht gespeichert: %v", err)
		}
	}
}

// ruhe wartet, bis sich etwas ändert oder die Zeit um ist (0: nur auf eine Änderung). false: Programmende.
func (d *discord) ruhe(t time.Duration) bool {
	var ch <-chan time.Time
	if t > 0 {
		ch = time.After(t)
	}
	select {
	case <-d.weck:
	case <-ch:
	case <-d.app.quit:
		return false
	}
	return true
}

// dcHalt ist ein Grund, bei dem nur der Nutzer weiterhelfen kann: nicht von selbst neu versuchen.
type dcHalt struct{ phase, grund string }

func (h *dcHalt) Error() string { return h.phase + ": " + h.grund }

func (d *discord) schleife() {
	for {
		// Weckruf und Zähler zusammen abholen: ein übrig gebliebener Weckruf würde sonst gleich noch einmal verbinden
		// und dabei die Meldung löschen, die der Nutzer lesen soll.
		d.mu.Lock()
		select {
		case <-d.weck:
		default:
		}
		stand := d.neu
		d.mu.Unlock()
		c := d.app.conf() // erst danach: was bis hier geändert wurde, ist gleich berücksichtigt
		pause := time.Duration(0)
		switch {
		case !c.Discord:
			d.phase("aus", "")
		case c.DiscordID == "" || c.DiscordGeheim == "":
			grund := ""
			if c.DiscordID != "" && d.app.schutzUnlesbar(gsDiscord) {
				grund = "Das gespeicherte Client Secret ist an ein anderes Benutzerkonto oder Gerät gebunden und hier nicht lesbar. Trage es neu ein."
			}
			d.phase("einrichten", grund)
		default:
			rw, err := discordRohr()
			if err != nil {
				d.phase("keine_app", "")
				pause = 5 * time.Second
				break
			}
			v := newDCVerbindung(rw)
			d.mu.Lock()
			alt := d.neu != stand
			d.v = v
			d.mu.Unlock()
			if !alt {
				err = d.sitzung(v, c)
			}
			v.zu(errDCWeg)
			d.mu.Lock()
			d.v = nil
			alt = d.neu != stand
			d.mu.Unlock()
			select {
			case <-d.app.quit:
				return
			default:
			}
			var h *dcHalt
			var f *dcFehler
			switch {
			case alt: // die Einstellungen haben sich geändert: gleich noch einmal
				continue
			case errors.As(err, &h):
				d.phase(h.phase, h.grund)
			case errors.As(err, &f) && f.Code == 4000:
				d.phase("fehler", "Discord kennt diese Anwendungs-ID nicht.")
			case err == nil || errors.Is(err, errDCWeg):
				d.phase("keine_app", "")
				pause = 5 * time.Second
			default:
				d.phase("fehler", err.Error())
				pause = 30 * time.Second
			}
		}
		if !d.ruhe(pause) {
			return
		}
	}
}

// ---------------------------------------------------------------- Anmeldung

func (d *discord) token(c Config, felder url.Values) (dcToken, error) {
	felder.Set("client_id", c.DiscordID)
	felder.Set("client_secret", c.DiscordGeheim)
	ctx, stop := context.WithTimeout(context.Background(), 20*time.Second)
	defer stop()
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, discordAPI+"/oauth2/token", strings.NewReader(felder.Encode()))
	if err != nil {
		return dcToken{}, err
	}
	r.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	r.Header.Set("User-Agent", "SC-Cockpit/"+version)
	resp, err := discordHTTP.Do(r)
	if err != nil {
		log.Printf("Discord-Anmeldung: %v", err)
		return dcToken{}, errors.New("Die Anmeldung bei Discord braucht Internet. Neuer Versuch folgt.")
	}
	defer resp.Body.Close()
	var a struct {
		Zugang string `json:"access_token"`
		Neu    string `json:"refresh_token"`
		Dauer  int64  `json:"expires_in"`
		Fehler string `json:"error"`
	}
	json.NewDecoder(io.LimitReader(resp.Body, 64<<10)).Decode(&a)
	switch {
	case resp.StatusCode == 200 && a.Zugang != "":
		return dcToken{ID: c.DiscordID, Zugang: a.Zugang, Neu: a.Neu, Ablauf: time.Now().Add(time.Duration(a.Dauer) * time.Second)}, nil
	case a.Fehler == "invalid_client":
		return dcToken{}, &dcHalt{"fehler", "Discord lehnt das Client Secret ab. Trage es neu ein."}
	case a.Fehler == "invalid_grant" && felder.Get("grant_type") == "refresh_token":
		return dcToken{}, &dcHalt{"anmelden", ""}
	case resp.StatusCode >= 400 && resp.StatusCode < 500 && resp.StatusCode != 429:
		return dcToken{}, &dcHalt{"fehler", "Discord lehnt die Anmeldung ab. Ist http://127.0.0.1 als Redirect eingetragen?"}
	}
	return dcToken{}, fmt.Errorf("Discord ist gerade nicht erreichbar (%d). Neuer Versuch folgt.", resp.StatusCode)
}

func (d *discord) erlaubnis(v *dcVerbindung, c Config, teilen bool) (dcToken, error) {
	rechte := []string{"identify", "rpc", "rpc.voice.read", "rpc.voice.write"}
	if teilen {
		rechte = append(rechte, "rpc.screenshare.read", "rpc.screenshare.write")
	}
	var a struct {
		Code string `json:"code"`
	}
	if err := v.ruf("AUTHORIZE", "", map[string]any{"client_id": c.DiscordID, "scopes": rechte}, 5*time.Minute, &a); err != nil {
		return dcToken{}, err
	}
	t, err := d.token(c, url.Values{"grant_type": {"authorization_code"}, "code": {a.Code}, "redirect_uri": {discordZiel}})
	t.Teilen = teilen
	return t, err
}

func (d *discord) anmelden(v *dcVerbindung, c Config) (t dcToken, err error) {
	d.mu.Lock()
	fragen := d.fragen
	if d.v != v { // inzwischen abgelöst: den Klick der nächsten Verbindung überlassen
		d.mu.Unlock()
		return t, errDCWeg
	}
	d.fragen = false
	d.mu.Unlock()
	t = d.ladeToken()
	brauchbar := t.ID == c.DiscordID && t.Zugang != "" && !(c.DiscordTeilen && !t.Teilen && !t.OhneTei) && !(fragen && c.DiscordTeilen && t.OhneTei)
	if brauchbar && time.Until(t.Ablauf) < 24*time.Hour {
		if n, e := d.token(c, url.Values{"grant_type": {"refresh_token"}, "refresh_token": {t.Neu}}); e == nil {
			if n.Neu == "" {
				n.Neu = t.Neu
			}
			n.Teilen, n.OhneTei = t.Teilen, t.OhneTei
			t = n
			d.merkeToken(t)
		} else if time.Until(t.Ablauf) < time.Minute {
			var h *dcHalt
			if !errors.As(e, &h) || h.phase != "anmelden" {
				return t, e
			}
			brauchbar = false
		}
	}
	if brauchbar {
		if err = d.ausweisen(v, t); err == nil {
			return t, nil
		}
		var f *dcFehler
		if !errors.As(err, &f) {
			return t, err
		}
		log.Printf("Discord: gespeicherte Anmeldung gilt nicht mehr (%v)", err)
	}
	if !fragen { // Discord nie ungefragt sein Fenster über das Spiel legen lassen
		return t, &dcHalt{"anmelden", ""}
	}
	d.phase("wartet", "")
	t, err = d.erlaubnis(v, c, c.DiscordTeilen)
	if c.DiscordTeilen && dcText(err, "invalid_scope") { // Recht zum Teilen verweigert: ohne versuchen
		log.Printf("Discord verweigert das Recht zum Bildschirmteilen: %v", err)
		t, err = d.erlaubnis(v, c, false)
		t.OhneTei = true
	}
	var f *dcFehler
	switch {
	case dcText(err, "invalid_scope"):
		return t, &dcHalt{"fehler", "Discord erlaubt das nur eingetragenen Testern. Trage dich in deiner Discord-Anwendung unter App Testers ein."}
	case dcText(err, "access_denied"):
		return t, &dcHalt{"anmelden", "Du hast die Anfrage in Discord abgelehnt."}
	case errors.As(err, &f):
		return t, &dcHalt{"fehler", f.Error()}
	case err != nil:
		return t, err
	}
	d.merkeToken(t)
	return t, d.ausweisen(v, t)
}

func dcText(err error, was string) bool {
	var f *dcFehler
	return errors.As(err, &f) && strings.Contains(strings.ReplaceAll(strings.ToLower(f.Text), " ", "_"), was)
}

func (d *discord) ausweisen(v *dcVerbindung, t dcToken) error {
	var a struct {
		User struct {
			ID string `json:"id"`
		} `json:"user"`
	}
	if err := v.ruf("AUTHENTICATE", "", map[string]any{"access_token": t.Zugang}, 15*time.Second, &a); err != nil {
		return err
	}
	d.mu.Lock()
	d.ich = a.User.ID
	d.mu.Unlock()
	return nil
}

// ---------------------------------------------------------------- Sitzung

type dcStimme struct {
	Nick  string `json:"nick"`
	State struct {
		Mute     bool `json:"mute"`
		Deaf     bool `json:"deaf"`
		SelfMute bool `json:"self_mute"`
		SelfDeaf bool `json:"self_deaf"`
		Suppress bool `json:"suppress"`
	} `json:"voice_state"`
	User struct {
		ID     string `json:"id"`
		Name   string `json:"username"`
		Global string `json:"global_name"`
	} `json:"user"`
}

type dcKanal struct {
	ID     string     `json:"id"`
	Name   string     `json:"name"`
	States []dcStimme `json:"voice_states"`
}

var dcKanalEvents = []string{"VOICE_STATE_CREATE", "VOICE_STATE_UPDATE", "VOICE_STATE_DELETE", "SPEAKING_START", "SPEAKING_STOP"}

const dcFrist = 10 * time.Second

func (d *discord) sitzung(v *dcVerbindung, c Config) error {
	d.phase("verbindet", "")
	go v.lesen()
	b, _ := json.Marshal(map[string]any{"v": 1, "client_id": c.DiscordID})
	if v.rahmen(0, b) != nil {
		return errDCWeg
	}
	select {
	case m := <-v.ereignis:
		if m.Evt != "READY" {
			return errors.New("Discord hat die Verbindung nicht angenommen")
		}
	case <-v.weg:
		return v.grund
	case <-time.After(dcFrist):
		return errors.New("Discord antwortet nicht")
	}
	t, err := d.anmelden(v, c)
	if err != nil {
		return err
	}

	for _, e := range []string{"VOICE_CHANNEL_SELECT", "VOICE_SETTINGS_UPDATE"} {
		if err := v.ruf("SUBSCRIBE", e, nil, dcFrist, nil); err != nil {
			return err
		}
	}
	teilen := c.DiscordTeilen && t.Teilen
	var geteilt *bool
	if teilen {
		if err := v.ruf("SUBSCRIBE", "SCREENSHARE_STATE_UPDATE", nil, dcFrist, nil); err != nil {
			log.Printf("Discord meldet nicht, ob geteilt wird: %v", err)
		} else {
			geteilt = new(bool)
		}
	}
	var s struct{ Mute, Deaf bool }
	if err := v.ruf("GET_VOICE_SETTINGS", "", nil, dcFrist, &s); err != nil {
		return err
	}
	d.aendere(func() {
		d.st.Stumm, d.st.Taub, d.st.Teilen, d.st.Geteilt = s.Mute, s.Deaf, teilen, geteilt
	})
	if err := d.kanalWechsel(v); err != nil {
		return err
	}
	d.phase("bereit", "")
	for {
		select {
		case m := <-v.ereignis:
			if err := d.meldung(v, m); err != nil {
				return err
			}
		case <-v.weg:
			return v.grund
		case <-d.app.quit:
			return nil
		}
	}
}

// kanalWechsel fragt nach dem aktuellen Kanal, abonniert ihn und liest dann, wer da ist.
func (d *discord) kanalWechsel(v *dcVerbindung) error {
	lies := func() (k *dcKanal, err error) {
		err = v.ruf("GET_SELECTED_VOICE_CHANNEL", "", nil, dcFrist, &k)
		return
	}
	k, err := lies()
	if err != nil {
		return err
	}
	neu := ""
	if k != nil {
		neu = k.ID
	}
	d.mu.Lock()
	alt := d.kanal
	d.mu.Unlock()
	if alt != neu {
		for _, e := range dcKanalEvents {
			if alt != "" {
				v.ruf("UNSUBSCRIBE", e, map[string]any{"channel_id": alt}, dcFrist, nil) // Kanal ist verlassen, ein Fehler stört nicht
			}
		}
		d.mu.Lock()
		d.kanal = neu
		d.mu.Unlock()
		if neu != "" {
			for _, e := range dcKanalEvents {
				if err := v.ruf("SUBSCRIBE", e, map[string]any{"channel_id": neu}, dcFrist, nil); err != nil {
					return err
				}
			}
			// Noch einmal lesen: zwischen Frage und Abonnement kann jemand gekommen oder gegangen sein.
			if k, err = lies(); err != nil {
				return err
			}
		}
	}
	d.aendere(func() {
		d.leute, d.st.Kanal = map[string]*dcMensch{}, ""
		if k == nil || k.ID != neu {
			return // schon wieder gewechselt: die Meldung dazu ist unterwegs
		}
		if d.st.Kanal = k.Name; k.Name == "" {
			d.st.Kanal = "Anruf"
		}
		for _, s := range k.States {
			d.stimme(s)
		}
	})
	return nil
}

func (d *discord) stimme(s dcStimme) { // mit Sperre
	if s.User.ID == "" {
		return
	}
	m := d.leute[s.User.ID]
	if m == nil {
		m = &dcMensch{}
		d.leute[s.User.ID] = m
	}
	for _, n := range []string{s.Nick, s.User.Global, s.User.Name} {
		if n != "" {
			m.Name = n
			break
		}
	}
	m.Selbst = s.User.ID == d.ich
	m.Taub = s.State.Deaf || s.State.SelfDeaf
	m.Stumm = m.Taub || s.State.Mute || s.State.SelfMute || s.State.Suppress
	if m.Stumm {
		m.Redet = false
	}
}

func (d *discord) meldung(v *dcVerbindung, m dcNachricht) error {
	switch m.Evt {
	case "VOICE_CHANNEL_SELECT":
		return d.kanalWechsel(v)
	case "VOICE_SETTINGS_UPDATE":
		var s struct{ Mute, Deaf bool }
		if json.Unmarshal(m.Data, &s) == nil {
			d.aendere(func() { d.st.Stumm, d.st.Taub = s.Mute, s.Deaf })
		}
	case "VOICE_STATE_CREATE", "VOICE_STATE_UPDATE", "VOICE_STATE_DELETE":
		var s dcStimme
		if json.Unmarshal(m.Data, &s) == nil {
			d.aendere(func() {
				if m.Evt == "VOICE_STATE_DELETE" {
					delete(d.leute, s.User.ID)
				} else {
					d.stimme(s)
				}
			})
		}
	case "SPEAKING_START", "SPEAKING_STOP":
		var s struct {
			User string `json:"user_id"`
		}
		if json.Unmarshal(m.Data, &s) == nil {
			d.aendere(func() {
				if p := d.leute[s.User]; p != nil {
					p.Redet = m.Evt == "SPEAKING_START"
				}
			})
		}
	case "SCREENSHARE_STATE_UPDATE":
		var s struct {
			Active      bool            `json:"active"`
			Application json.RawMessage `json:"application"`
		}
		if json.Unmarshal(m.Data, &s) == nil {
			var app struct {
				Name string `json:"name"`
			}
			json.Unmarshal(s.Application, &app) // fehlt oder leer: dann eben ohne Namen
			d.aendere(func() {
				an := s.Active
				d.st.Geteilt, d.st.Hinweis = &an, ""
				if an {
					d.st.Hinweis = app.Name
				}
			})
		}
	}
	return nil
}

// ---------------------------------------------------------------- Bedienung

// tu führt einen Knopfdruck aus. Zurück kommt eine Meldung für den Nutzer oder nichts.
func (d *discord) tu(was string) string {
	d.mu.Lock()
	v, st := d.v, d.st
	d.mu.Unlock()
	if v == nil || st.Phase != "bereit" {
		return "Discord ist nicht verbunden"
	}
	var err error
	setze := func(stumm, taub bool) {
		args := map[string]any{}
		if stumm != st.Stumm {
			args["mute"] = stumm
		}
		if taub != st.Taub {
			args["deaf"] = taub
		}
		var s struct{ Mute, Deaf bool }
		if err = v.ruf("SET_VOICE_SETTINGS", "", args, dcFrist, &s); err == nil {
			d.aendere(func() { d.st.Stumm, d.st.Taub = s.Mute, s.Deaf })
		}
	}
	switch was {
	case "stumm":
		if st.Taub { // wie in Discord: wer das Mikrofon öffnet, hört auch wieder
			setze(false, false)
		} else {
			setze(!st.Stumm, false)
		}
	case "taub":
		setze(st.Stumm, !st.Taub)
	case "auflegen":
		err = v.ruf("SELECT_VOICE_CHANNEL", "", map[string]any{"channel_id": nil}, dcFrist, nil)
	case "teilen", "auswahl":
		if !st.Teilen {
			return "Bildschirm teilen ist ausgeschaltet"
		}
		laeuft := st.Geteilt != nil && *st.Geteilt
		if !laeuft && st.Kanal == "" {
			return "Zum Teilen musst du in einem Sprachkanal sein"
		}
		args := map[string]any{}
		if !laeuft && was == "teilen" {
			pid := spielPID()
			if pid == 0 {
				return "Star Citizen läuft nicht. Nimm „Auswahl am PC“."
			}
			args["pid"] = pid
		}
		err = v.ruf("TOGGLE_SCREENSHARE", "", args, dcFrist, nil)
	default:
		return "ungültige Anfrage"
	}
	if err != nil {
		log.Printf("Discord, %s: %v", was, err)
		var f *dcFehler
		if errors.As(err, &f) {
			return "Discord hat den Befehl abgelehnt"
		}
		return "Discord antwortet nicht"
	}
	return ""
}

func (w *webServer) discord(rw http.ResponseWriter, r *http.Request, who caller) {
	d, a := w.app.dc, w.app
	einst := func() map[string]any {
		c := a.conf()
		return map[string]any{"ok": true, "an": c.Discord, "id": c.DiscordID, "geheim": c.DiscordGeheim != "", "teilen": c.DiscordTeilen}
	}
	if r.Method == http.MethodGet {
		if !who.local {
			deny(rw, 403, tx(a.lang(r), "Nur am PC möglich."))
			return
		}
		writeJSON(rw, einst())
		return
	}
	var req struct {
		Tu     string  `json:"tu"`
		An     *bool   `json:"an"`
		ID     *string `json:"id"`
		Geheim string  `json:"geheim"`
		Teilen *bool   `json:"teilen"`
		Best   bool    `json:"bestaetigt"` // die Warnung zum Bildschirm teilen ist bestätigt
	}
	if !postOK(r) || json.NewDecoder(io.LimitReader(r.Body, 2048)).Decode(&req) != nil {
		deny(rw, 400, tx(a.lang(r), "ungültige Anfrage"))
		return
	}
	schlecht := func(s string) { writeJSON(rw, map[string]any{"ok": false, "grund": s}) }
	switch req.Tu {
	case "stumm", "taub", "auflegen", "teilen", "auswahl":
		if s := d.tu(req.Tu); s != "" {
			schlecht(s)
			return
		}
		writeJSON(rw, map[string]any{"ok": true})
		return
	}
	if !who.local { // Einrichten geht nur am PC
		deny(rw, 403, tx(a.lang(r), "Nur am PC möglich."))
		return
	}
	switch req.Tu {
	case "anmelden":
		d.neustart(true)
	case "speichern":
		id, geheim := "", strings.TrimSpace(req.Geheim)
		if req.ID != nil {
			id = strings.TrimSpace(*req.ID)
		}
		c := a.conf()
		if !rxDiscordID.MatchString(id) {
			schlecht("Die Anwendungs-ID besteht nur aus Ziffern.")
			return
		}
		if geheim == "" && id == c.DiscordID {
			geheim = c.DiscordGeheim // leer gelassen: das gespeicherte bleibt
		}
		if !rxDiscordGeheim.MatchString(geheim) {
			schlecht("Das Client Secret fehlt oder ist unvollständig.")
			return
		}
		if req.Teilen != nil && *req.Teilen && !c.DiscordTeilen && !req.Best { // einschalten nur mit bestätigter Warnung, siehe ui/discord.js
			schlecht("Bildschirm teilen braucht deine Bestätigung der Warnung.")
			return
		}
		a.mu.Lock()
		a.cfg.Discord, a.cfg.DiscordID, a.cfg.DiscordGeheim = true, id, geheim
		if req.Teilen != nil {
			a.cfg.DiscordTeilen = *req.Teilen
		}
		a.mu.Unlock()
		a.saveConfig()
		d.neustart(true)
	case "schalten":
		if req.An == nil {
			deny(rw, 400, tx(a.lang(r), "ungültige Anfrage"))
			return
		}
		a.mu.Lock()
		a.cfg.Discord = *req.An
		a.mu.Unlock()
		a.saveConfig()
		d.neustart(false)
	case "vergessen":
		a.mu.Lock()
		a.cfg.Discord, a.cfg.DiscordID, a.cfg.DiscordGeheim, a.cfg.DiscordTeilen = false, "", "", false
		a.schutzVergiss(gsDiscord) // auch ein Client Secret, das hier nicht lesbar war, ist damit gelöscht
		a.mu.Unlock()
		a.saveConfig()
		d.tokMu.Lock()
		os.Remove(a.path(discordDatei))
		d.tokMu.Unlock()
		d.neustart(false)
	default:
		deny(rw, 400, tx(a.lang(r), "ungültige Anfrage"))
		return
	}
	writeJSON(rw, einst())
}
