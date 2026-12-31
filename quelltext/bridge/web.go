package main

// Webserver für das Dashboard: Seite, Datenstrom (Server-Sent Events), Aktionen, Einstellungen.
// Ohne Netzmodus ist er nur auf diesem PC erreichbar (127.0.0.1).

import (
	"bytes"
	"compress/gzip"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	qrcode "github.com/skip2/go-qrcode"
)

type webServer struct {
	app *App
	mu  sync.Mutex
	srv *http.Server
	gz  map[string][]byte
	act map[string]time.Time
}

func newWebServer(a *App) *webServer {
	return &webServer{app: a, gz: map[string][]byte{}, act: map[string]time.Time{}}
}

func (w *webServer) listen() error {
	c := w.app.conf()
	host := "127.0.0.1"
	if c.Netz {
		host = "0.0.0.0"
	}
	ln, err := net.Listen("tcp4", net.JoinHostPort(host, strconv.Itoa(c.Port)))
	if err != nil {
		return err
	}
	srv := &http.Server{Handler: http.HandlerFunc(w.serve), ReadHeaderTimeout: 5 * time.Second, ErrorLog: log.New(io.Discard, "", 0), ConnContext: kleinerSendepuffer}
	w.mu.Lock()
	w.srv = srv
	w.mu.Unlock()
	go srv.Serve(ln)
	log.Printf("Dashboard auf http://%s:%d/ (Netzmodus %v)", host, c.Port, c.Netz)
	return nil
}

func (w *webServer) rebind() {
	w.mu.Lock()
	old := w.srv
	w.mu.Unlock()
	if old == nil {
		return // nie geöffnet (Prüfläufe): Dann gibt es auch nichts neu zu öffnen
	}
	old.Close()
	for i := 0; i < 30; i++ {
		if err := w.listen(); err == nil {
			return
		}
		time.Sleep(150 * time.Millisecond)
	}
	log.Printf("Der Port konnte nicht neu geöffnet werden")
}

func (w *webServer) close() {
	w.mu.Lock()
	defer w.mu.Unlock()
	if w.srv != nil {
		w.srv.Close()
	}
}

func newKey() string {
	b := make([]byte, 12)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func alreadyRunning(port int) bool {
	hc := http.Client{Timeout: 800 * time.Millisecond}
	resp, err := hc.Get(fmt.Sprintf("http://127.0.0.1:%d/api/info", port))
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	return bytes.Contains(b, []byte(`"app":"sc-cockpit"`))
}

// lanURLs liefert die Adressen fürs Tablet, die wahrscheinlichste zuerst.
func (a *App) lanURLs() []string {
	c := a.conf()
	var ips []string
	if conn, err := net.Dial("udp4", "192.0.2.1:9"); err == nil { // sendet nichts, zeigt nur die bevorzugte Netzkarte
		if ua, ok := conn.LocalAddr().(*net.UDPAddr); ok && ua.IP.IsPrivate() {
			ips = append(ips, ua.IP.String())
		}
		conn.Close()
	}
	if addrs, err := net.InterfaceAddrs(); err == nil {
		for _, ad := range addrs {
			if ipn, ok := ad.(*net.IPNet); ok {
				if ip := ipn.IP.To4(); ip != nil && ip.IsPrivate() && (len(ips) == 0 || ips[0] != ip.String()) {
					ips = append(ips, ip.String())
				}
			}
		}
	}
	out := make([]string, 0, len(ips))
	for _, ip := range ips {
		out = append(out, fmt.Sprintf("http://%s:%d/?k=%s", ip, c.Port, c.Schluessel))
	}
	return out
}

const linuxFirewall = "Ist auf diesem PC eine Firewall aktiv (ufw, firewalld), gib den Port %d/TCP für dein Heimnetz frei. Wie das geht, steht in LIESMICH-LINUX.md."

type caller struct {
	local bool
	ip    string
}

func deny(rw http.ResponseWriter, code int, msg string) {
	rw.Header().Set("Content-Type", "text/plain; charset=utf-8")
	rw.WriteHeader(code)
	io.WriteString(rw, msg)
}

// guard lässt nur diesen PC zu, im Netzmodus auch Geräte aus dem Heimnetz mit Schlüssel.
func (w *webServer) guard(rw http.ResponseWriter, r *http.Request) (caller, bool) {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	ip := net.ParseIP(host)
	if err != nil || ip == nil {
		deny(rw, 403, "abgelehnt")
		return caller{}, false
	}
	hh := r.Host
	if h, _, err := net.SplitHostPort(hh); err == nil {
		hh = h
	}
	if hh != "localhost" && net.ParseIP(strings.Trim(hh, "[]")) == nil { // nur IP-Adressen: schützt vor DNS-Rebinding
		deny(rw, 403, "abgelehnt")
		return caller{}, false
	}
	if ip.IsLoopback() {
		return caller{true, host}, true
	}
	c := w.app.conf()
	if !c.Netz || !(ip.IsPrivate() || ip.IsLinkLocalUnicast()) || c.Schluessel == "" {
		deny(rw, 403, tx(w.app.lang(r), "Nur im Heimnetz und nur mit eingeschaltetem Netzmodus."))
		return caller{}, false
	}
	same := func(s string) bool { return subtle.ConstantTimeCompare([]byte(s), []byte(c.Schluessel)) == 1 }
	if k := r.URL.Query().Get("k"); k != "" {
		if !same(k) {
			time.Sleep(400 * time.Millisecond)
			deny(rw, 403, tx(w.app.lang(r), "Der Schlüssel stimmt nicht. Öffne am PC „Tablet verbinden“ und scanne den Code neu."))
			return caller{}, false
		}
		http.SetCookie(rw, &http.Cookie{Name: "sck", Value: c.Schluessel, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: 365 * 86400})
		if r.Method == http.MethodGet && r.URL.Path == "/" {
			http.Redirect(rw, r, "/", http.StatusSeeOther) // Schlüssel aus der Adresszeile nehmen
			return caller{}, false
		}
		return caller{false, host}, true
	}
	if ck, err := r.Cookie("sck"); err == nil && same(ck.Value) {
		return caller{false, host}, true
	}
	deny(rw, 403, tx(w.app.lang(r), "Schlüssel fehlt. Öffne am PC „Tablet verbinden“ und scanne den Code."))
	return caller{}, false
}

func postOK(r *http.Request) bool {
	if r.Method != http.MethodPost || !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
		return false
	}
	if o := r.Header.Get("Origin"); o != "" {
		if u, err := url.Parse(o); err != nil || u.Host != r.Host {
			return false
		}
	}
	if s := r.Header.Get("Sec-Fetch-Site"); s != "" && s != "same-origin" && s != "none" {
		return false
	}
	return true
}

func writeJSON(rw http.ResponseWriter, v any) {
	rw.Header().Set("Content-Type", "application/json; charset=utf-8")
	rw.Header().Set("Cache-Control", "no-store")
	json.NewEncoder(rw).Encode(v)
}

func (w *webServer) asset(rw http.ResponseWriter, r *http.Request, override, embedded, ctype, cache string) {
	var data []byte
	var err error
	if override != "" {
		data, err = os.ReadFile(w.app.path(override))
	}
	fromFile := override != "" && err == nil
	if !fromFile {
		if data, err = assets.ReadFile(embedded); err != nil {
			deny(rw, 404, "nicht gefunden")
			return
		}
	}
	rw.Header().Set("Content-Type", ctype)
	rw.Header().Set("Cache-Control", cache)
	rw.Header().Set("X-Content-Type-Options", "nosniff")
	// Schriften (woff2) und Vorschaubilder (webp) sind schon gepackt
	if !fromFile && strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") && !strings.HasPrefix(ctype, "font/") && ctype != "image/webp" {
		w.mu.Lock()
		z, ok := w.gz[embedded]
		if !ok {
			var buf bytes.Buffer
			zw, _ := gzip.NewWriterLevel(&buf, gzip.BestCompression)
			zw.Write(data)
			zw.Close()
			z = buf.Bytes()
			w.gz[embedded] = z
		}
		w.mu.Unlock()
		rw.Header().Set("Content-Encoding", "gzip")
		rw.Write(z)
		return
	}
	rw.Write(data)
}

// v2Pfad: /v2/<Stand>/<Pfad zu einem Modul>. Erlaubt sind nur kleine Buchstaben, Ziffern, Punkt, Binde- und Unterstrich.
var v2Pfad = regexp.MustCompile(`^[A-Za-z0-9._-]+/((?:[a-z0-9_-]+/)*[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.js)$`)

// v2 liefert die Module der Version 2 (Typ 79, quelltext/v2). Der erste Teil des Pfads nennt den Stand. Ist das die
// Version des Programms, darf der Browser die Datei behalten: Nach einem Update fragt die Seite unter der neuen
// Version, und alle Module kommen frisch. Jeder andere Stand (etwa beim Entwickeln) wird nicht aufgehoben.
func (w *webServer) v2(rw http.ResponseWriter, r *http.Request, rest string) {
	m := v2Pfad.FindStringSubmatch(rest)
	if m == nil {
		deny(rw, 404, "nicht gefunden")
		return
	}
	cache := "no-cache"
	if strings.HasPrefix(rest, version+"/") {
		cache = "public, max-age=31536000, immutable"
	}
	w.asset(rw, r, "", "assets/v2/"+m[1], "text/javascript; charset=utf-8", cache)
}

const csp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"

// seite liefert eine der Seiten: die Ansichten und die Auswahl beim Start. Typ-79-C ist das Gerät der Version 2.
func (w *webServer) seite(rw http.ResponseWriter, r *http.Request, who caller, name string) {
	datei := map[string]string{"leitstand": "leitstand.html", "start": "start.html", "typ79c": "typ79.html", "einrichtung": "einrichtung.html"}[name]
	if datei == "" {
		datei = "klassik.html"
	}
	w.page(rw, r, who, filepath.Join("ui", datei), "assets/ui/"+datei)
}

func (w *webServer) serve(rw http.ResponseWriter, r *http.Request) {
	who, ok := w.guard(rw, r)
	if !ok {
		return
	}
	p := r.URL.Path
	switch {
	case p == "/" || p == "/index.html":
		// Die Startadresse zeigt die Ansicht, die im Profil des Geräts steht. Solange das Profil es nicht abstellt,
		// kommt davor die Auswahl mit allen Ansichten. Mit ?ansicht (so wechseln die Seiten untereinander)
		// und ?demo entfällt die Frage.
		// Am PC kommt vor allem anderen einmal die Einrichtung (einrichtungFaellig), bis sie abgeschlossen ist.
		q := r.URL.Query()
		look, fragt := w.app.prof.ansicht(w.app.prof.active(r, who.local))
		_, direkt := q["ansicht"]
		_, demo := q["demo"]
		switch {
		case who.local && !direkt && !demo && w.app.einrichtungFaellig():
			w.seite(rw, r, who, "einrichtung")
		case fragt && !direkt && !demo:
			w.seite(rw, r, who, "start")
		default:
			w.seite(rw, r, who, look)
		}
	case p == "/einrichtung" && who.local: // aus den Optionen jederzeit wieder aufrufbar
		w.seite(rw, r, who, "einrichtung")
	case p == "/lizenz-cig.txt": // die Bedingungen von CIG für Telemetrie-Werkzeuge, auf die Einrichtung und Optionen verweisen
		w.asset(rw, r, "", "assets/proto/LICENSE-CIG.txt", "text/plain; charset=utf-8", "no-cache")
	case p == "/klassik" || p == "/leitstand" || p == "/start" || p == "/typ79c":
		w.seite(rw, r, who, p[1:])
	case p == "/mfd" || p == "/typ79b" || p == "/typ79a":
		// Diese Ansichten gibt es nicht mehr (MFD und Typ-79-B seit 5.9.1, Typ-79-A seit 5.10.0). Ein altes Lesezeichen
		// landet bei der Auswahl, die das dazusagt.
		rw.Header().Set("Cache-Control", "no-store")
		http.Redirect(rw, r, "/start?weg="+p[1:], http.StatusSeeOther)
	case strings.HasPrefix(p, "/v2/"):
		w.v2(rw, r, p[len("/v2/"):])
	case strings.HasPrefix(p, "/v/") && !strings.Contains(p[3:], "/") && strings.HasSuffix(p, ".webp"):
		w.asset(rw, r, "", "assets/ui/v/"+p[3:], "image/webp", "no-cache") // nach einem Update gleich die neuen Bilder
	case p == "/api/profil":
		w.profil(rw, r, who)
	case p == "/api/handel" || p == "/api/handel/routen":
		w.handel(rw, r, who)
	case p == "/api/inventar":
		w.inventar(rw, r, who)
	case p == "/api/update":
		w.update(rw, r, who)
	case p == "/api/messung":
		w.messen(rw, r, who)
	case p == "/api/discord":
		w.discord(rw, r, who)
	case p == "/api/sprache":
		w.sprache(rw, r, who)
	case strings.HasPrefix(p, "/f/") && !strings.Contains(p[3:], "/") && strings.HasSuffix(p, ".woff2"):
		w.asset(rw, r, "", "assets/ui/f/"+p[3:], "font/woff2", "public, max-age=31536000, immutable")
	case p == "/daten/waffen.json" || p == "/daten/schiffe.json":
		name := p[len("/daten/"):]
		w.asset(rw, r, filepath.Join("daten", name), "assets/daten/"+name, "application/json; charset=utf-8", "no-cache")
	case p == "/icon.png":
		w.asset(rw, r, "", "assets/icon.png", "image/png", "public, max-age=86400")
	case p == "/events":
		w.events(rw, r, who)
	case p == "/api/aktion":
		w.action(rw, r, who)
	case p == "/api/info":
		w.info(rw, who)
	case p == "/api/passphrase":
		w.passphrase(rw, r, who)
	case p == "/api/einstellungen":
		w.settings(rw, r, who)
	case p == "/api/beenden" && who.local && beendeSelbst != nil:
		if !postOK(r) {
			deny(rw, 400, "ungültige Anfrage")
			return
		}
		writeJSON(rw, map[string]any{"ok": true})
		time.AfterFunc(200*time.Millisecond, beendeSelbst)
	case p == "/api/diagnose" && who.local:
		rw.Header().Set("Content-Type", "text/plain; charset=utf-8")
		rw.Header().Set("Content-Disposition", `attachment; filename="sc-cockpit-diagnose.txt"`)
		hub := w.app.hub
		hub.mu.Lock()
		state, frames := hub.state, hub.frames
		hub.mu.Unlock()
		lg := w.app.lang(r)
		fmt.Fprintf(rw, tx(lg, "Status: %s, ausgewertete Datenpakete: %d, Kanäle: %s\n\n"), state, frames, strings.Join(channelNames(w.app.conf().SCOrdner), ", "))
		if !w.app.conf().GameLog { // aus heißt aus: Auch die Diagnose öffnet die Datei dann nicht
			io.WriteString(rw, tx(lg, gamelogAusText))
			return
		}
		io.WriteString(rw, newGameLog(w.app).Report(lg))
	case p == "/verbinden" && who.local:
		w.connectPage(rw, r)
	case p == "/qr.png" && who.local:
		urls := w.app.lanURLs()
		i, _ := strconv.Atoi(r.URL.Query().Get("i"))
		if i < 0 || i >= len(urls) {
			deny(rw, 404, "keine Adresse")
			return
		}
		png, err := qrcode.Encode(urls[i], qrcode.Medium, 560)
		if err != nil {
			deny(rw, 500, "QR-Code nicht erzeugbar")
			return
		}
		rw.Header().Set("Content-Type", "image/png")
		rw.Header().Set("Cache-Control", "no-store")
		rw.Write(png)
	default:
		deny(rw, 404, "nicht gefunden")
	}
}

func (w *webServer) events(rw http.ResponseWriter, r *http.Request, who caller) {
	fl, ok := rw.(http.Flusher)
	if !ok {
		deny(rw, 500, "Datenstrom nicht möglich")
		return
	}
	hz, _ := strconv.Atoi(r.URL.Query().Get("hz"))
	if hz < 1 || hz > 20 {
		hz = 10
	}
	c := newClient(time.Second/time.Duration(hz), who.ip)
	h := w.app.hub
	rw.Header().Set("Content-Type", "text/event-stream")
	rw.Header().Set("Cache-Control", "no-store")
	rw.Header().Set("X-Accel-Buffering", "no")
	rc := http.NewResponseController(rw)
	send := func(parts ...[]byte) bool {
		rc.SetWriteDeadline(time.Now().Add(30 * time.Second)) // eine Anzeige darf eine Weile hängen, ohne die Verbindung zu verlieren
		for _, p := range parts {
			if _, err := rw.Write(p); err != nil {
				return false
			}
		}
		fl.Flush()
		return true
	}
	h.mu.Lock()
	first := [][]byte{[]byte("retry: 1500\n\n"), h.status, h.konf, h.mess, h.actions, h.gamelog, h.update, h.discord}
	if h.frame != nil {
		first = append(first, h.frame)
	}
	h.clients[c] = struct{}{}
	n := len(h.clients)
	h.mu.Unlock()
	first = append(first, w.app.prof.stand()) // erst nach dem Eintragen gelesen, damit keine Änderung dazwischen verloren geht
	log.Printf("Anzeige verbunden (%s, %d Hz), jetzt %d", who.ip, hz, n)
	defer func() {
		h.mu.Lock()
		delete(h.clients, c)
		h.mu.Unlock()
	}()
	if !send(first...) {
		return
	}
	tick := time.NewTicker(10 * time.Second)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case <-c.neu:
			if !send(h.nimm(c)...) {
				return
			}
		case <-tick.C:
			if !send(sse("z", 1)) { // Lebenszeichen: bleibt es aus, verbindet die Anzeige neu
				return
			}
		}
	}
}

func (w *webServer) action(rw http.ResponseWriter, r *http.Request, who caller) {
	if !postOK(r) {
		deny(rw, 400, "ungültige Anfrage")
		return
	}
	var req struct {
		Name    string `json:"name"`
		Hold    int    `json:"hold"`
		Confirm bool   `json:"confirm"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil || req.Name == "" || len(req.Name) > 96 {
		deny(rw, 400, "ungültige Anfrage")
		return
	}
	w.mu.Lock()
	fast := time.Since(w.act[who.ip]) < 30*time.Millisecond
	w.act[who.ip] = time.Now()
	w.mu.Unlock()
	if fast {
		writeJSON(rw, map[string]string{"status": "rate_limited"})
		return
	}
	st, msg := w.app.trigger(req.Name, req.Hold, req.Confirm, who.ip)
	writeJSON(rw, map[string]string{"status": st, "message": msg})
}

func (w *webServer) info(rw http.ResponseWriter, who caller) {
	c := w.app.conf()
	out := map[string]any{"app": "sc-cockpit", "v": version, "lokal": who.local, "netz": c.Netz, "aktionen": c.Aktionen, "demo": w.app.demo, "stand": w.app.meta, "sprache": normLang(c.Sprache), "temp": w.app.temp}
	if who.local {
		src := "keine"
		if len(profilePassphrases(c.SCOrdner, c.Kanal)) > 0 {
			src = "profil"
		} else if c.Passphrase != "" {
			src = "eingabe"
		}
		out["passphrase"] = src
		out["kanaele"] = channelNames(c.SCOrdner)
		out["monitore"] = monitorList()
		out["monitor"] = c.Monitor
		out["oeffnen"] = c.Oeffnen
		out["vollbild"] = c.Vollbild
		out["messen"] = c.Messen
		out["messung"] = w.app.mess.letzte() // Zeitpunkt der letzten Aufzeichnung, 0: keine
		out["gamelog"] = c.GameLog
		out["einrichtung"] = w.app.einrichtungArt() // neu | bestand | fertig
		out["uex"] = w.app.handel.uexAn()
		out["schutz"] = w.app.schutzInfo()
		out["anzeigen"] = w.app.hub.clientCount()
		out["update"] = w.app.upd.stand()
		if c.Netz {
			out["adressen"] = w.app.lanURLs()
		}
	}
	writeJSON(rw, out)
}

func (w *webServer) passphrase(rw http.ResponseWriter, r *http.Request, who caller) {
	if !who.local || !postOK(r) {
		deny(rw, 403, tx(w.app.lang(r), "Nur am PC möglich."))
		return
	}
	var req struct {
		P string `json:"p"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 2048)).Decode(&req); err != nil {
		deny(rw, 400, "ungültige Anfrage")
		return
	}
	p := strings.TrimSpace(req.P)
	if len(p) > 128 {
		writeJSON(rw, map[string]any{"ok": false, "grund": "Die Passphrase darf höchstens 128 Zeichen haben."})
		return
	}
	for _, ch := range p {
		if ch < 0x20 || ch > 0x7e {
			writeJSON(rw, map[string]any{"ok": false, "grund": "Nur Buchstaben, Ziffern und Zeichen ohne Umlaute sind erlaubt."})
			return
		}
	}
	w.app.mu.Lock()
	w.app.cfg.Passphrase = p
	w.app.schutzVergiss(gsPassphrase) // auch ein gespeicherter Wert, der hier nicht lesbar war, ist damit ersetzt oder gelöscht
	w.app.mu.Unlock()
	w.app.saveConfig()
	select {
	case w.app.wake <- struct{}{}:
	default:
	}
	writeJSON(rw, map[string]any{"ok": true})
}

func (w *webServer) settings(rw http.ResponseWriter, r *http.Request, who caller) {
	if !who.local || !postOK(r) {
		deny(rw, 403, tx(w.app.lang(r), "Nur am PC möglich."))
		return
	}
	var req struct {
		Netz       *bool   `json:"netz"`
		Aktionen   *bool   `json:"aktionen"`
		Messen     *bool   `json:"messen"`
		Monitor    *string `json:"monitor"`
		Oeffnen    *string `json:"oeffnen"`
		Vollbild   *bool   `json:"vollbild"`
		NeuerKey   bool    `json:"neuerSchluessel"`
		ZeigeJetzt bool    `json:"oeffneJetzt"`
		GameLog    *bool   `json:"gamelog"`
		Fertig     *bool   `json:"eingerichtet"` // die Einrichtung ist abgeschlossen (false: beim nächsten Start wieder zeigen)
		Best       bool    `json:"bestaetigt"`   // die Warnung zum Netzmodus ist bestätigt
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&req); err != nil {
		deny(rw, 400, "ungültige Anfrage")
		return
	}
	a := w.app
	a.mu.Lock()
	// Der Netzmodus überträgt unverschlüsselt. Einschalten geht nur mit bestätigter Warnung, gleich von wo
	// (Optionen, Einrichtung, Seite „Tablet verbinden“). Ist er schon an, braucht es keine zweite Bestätigung.
	if req.Netz != nil && *req.Netz && !a.cfg.Netz && !req.Best {
		a.mu.Unlock()
		rw.Header().Set("Content-Type", "application/json; charset=utf-8")
		rw.Header().Set("Cache-Control", "no-store")
		rw.WriteHeader(http.StatusConflict)
		json.NewEncoder(rw).Encode(map[string]any{"ok": false, "grund": netzOhneJa})
		return
	}
	rebind := false
	if req.Netz != nil && *req.Netz != a.cfg.Netz {
		a.cfg.Netz, rebind = *req.Netz, true
	}
	if a.cfg.Netz && (a.cfg.Schluessel == "" || req.NeuerKey) {
		a.cfg.Schluessel = newKey()
	}
	if req.Aktionen != nil {
		a.cfg.Aktionen = *req.Aktionen
	}
	if req.Messen != nil {
		a.cfg.Messen = *req.Messen
	}
	if req.Monitor != nil && len(*req.Monitor) < 16 {
		if a.cfg.Monitor != *req.Monitor {
			a.cfg.Fenster, a.halt = nil, true // neuer Monitor: die gemerkte Fensterlage gilt nicht mehr, auch die des offenen Fensters nicht
		}
		a.cfg.Monitor = *req.Monitor
	}
	if req.Oeffnen != nil {
		switch *req.Oeffnen {
		case "app", "browser", "nein":
			a.cfg.Oeffnen = *req.Oeffnen
		}
	}
	if req.Vollbild != nil {
		a.cfg.Vollbild = *req.Vollbild
	}
	if req.GameLog != nil {
		a.cfg.GameLog = *req.GameLog
	}
	if req.Fertig != nil {
		a.cfg.Eingerichtet = 0
		if *req.Fertig {
			a.cfg.Eingerichtet = einrichtungStand
		}
	}
	a.mu.Unlock()
	a.saveConfig()
	if req.GameLog != nil {
		a.gamelogWecken() // das Mitlesen beginnt oder endet sofort
	}
	if req.Messen != nil {
		a.messSchalten(*req.Messen)
	}
	if req.Aktionen != nil {
		if p := a.activePass(); p != "" && !a.demo {
			go a.refreshActions(p)
		}
	}
	w.info(rw, who)
	if rebind {
		time.AfterFunc(250*time.Millisecond, w.rebind)
	}
	if req.ZeigeJetzt {
		go openDashboard(a)
	}
}

// netzWarnung steht überall, wo sich der Netzmodus einschalten lässt: hier auf der Seite „Tablet verbinden“, in den Optionen
// und in der Einrichtung (dort als NETZWARNUNG in ui/gemeinsam.js, derselbe Wortlaut; TestNetzWarnungGleich hält beide zusammen).
const netzWarnung = "Der Netzmodus überträgt unverschlüsselt. Im Heimnetz gehen die Anzeige, deine Tastendrücke und der Schlüssel im Klartext über das Netz. Wer im selben Netz mitlesen kann, kann den Schlüssel abfangen und das Cockpit dann selbst bedienen. Schalte ihn nur in einem Netz ein, dem du vertraust, nicht in einem Gäste- oder öffentlichen WLAN, und leite den Port nie ins Internet weiter."

// netzOhneJa ist die Antwort an alle, die den Netzmodus ohne bestätigte Warnung einschalten wollen.
const netzOhneJa = "Der Netzmodus braucht deine Bestätigung der Warnung."

// netzAus schaltet den Netzmodus aus und meldet, ob er an war. Für das Menü am Symbol: Dort lässt er sich nur ausschalten,
// eingeschaltet wird er allein über /api/einstellungen mit bestätigter Warnung.
func (a *App) netzAus() bool {
	a.mu.Lock()
	war := a.cfg.Netz
	a.cfg.Netz = false
	a.mu.Unlock()
	if war {
		a.saveConfig()
		if a.srv != nil {
			a.srv.rebind()
		}
	}
	return war
}

func (w *webServer) connectPage(rw http.ResponseWriter, r *http.Request) {
	c := w.app.conf()
	lg := w.app.lang(r)
	t := func(de string) string { return html.EscapeString(tx(lg, de)) }
	var b strings.Builder
	b.WriteString(`<!doctype html><html lang="` + lg + `"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>` + t("Tablet verbinden – SC Cockpit") + `</title>
<style>body{margin:0;background:#0b0d0c;color:#cfd8d2;font:17px/1.5 system-ui,sans-serif}main{max-width:44rem;margin:0 auto;padding:2rem 1.25rem}
h1{font-size:1.6rem;font-weight:600;margin:0 0 .5rem}h2{font-size:1.1rem;margin:2rem 0 .5rem}code{font:15px ui-monospace,Consolas,monospace;color:#7ee2a8;word-break:break-all}
img{display:block;width:17.5rem;height:17.5rem;background:#fff;margin:1rem 0;image-rendering:pixelated}button{font:inherit;padding:.6rem 1.1rem;background:#16201b;color:#7ee2a8;border:1px solid #3c5a4a;border-radius:4px;cursor:pointer}
button:focus-visible{outline:2px solid #7ee2a8;outline-offset:2px}button:disabled{opacity:.5;cursor:default}p{margin:.5rem 0}.leise{color:#8b958f}
.warn{margin:1rem 0;padding:.75rem 1rem;border:1px solid #c9973a;border-left-width:.35rem;border-radius:4px;background:#1c170c;color:#f0d9a6}.warn b{color:#ffcf6b}[hidden]{display:none}</style><main><h1>` + t("Tablet oder Handy verbinden") + `</h1>`)
	firewall := t("Beim ersten Mal fragt die Windows-Firewall, ob SC Cockpit im privaten Netz erreichbar sein darf. Erlaube das für private Netze.")
	if runtime.GOOS == "linux" {
		firewall = html.EscapeString(fmt.Sprintf(tx(lg, linuxFirewall), c.Port))
	}
	if !c.Netz {
		// Einschalten in zwei Schritten: Der Knopf zeigt die Warnung, erst „Verstanden, einschalten“ schaltet ein. Wer über das
		// Menü am Symbol kommt (?frage=1), hat den ersten Schritt dort schon getan und sieht die Warnung gleich.
		frage := r.URL.Query().Get("frage") == "1"
		zu, gesperrt := ` hidden`, ``
		if frage {
			zu, gesperrt = ``, ` disabled`
		}
		b.WriteString(`<p>` + t("Der Netzmodus ist aus. Das Dashboard ist nur auf diesem PC erreichbar.") + `</p><p><button id="an"` + gesperrt + `>` + t("Netzmodus einschalten") + `</button></p>
<div id="warn" class="warn" role="alert"` + zu + `><p><b>` + t("Bitte erst lesen") + `</b></p><p>` + t(netzWarnung) + `</p>
<p><button id="ja">` + t("Verstanden, einschalten") + `</button> <button id="nein">` + t("Nicht einschalten") + `</button></p></div>
<p class="leise">` + firewall + `</p>`)
	} else {
		urls := w.app.lanURLs()
		if len(urls) == 0 {
			b.WriteString(`<p>` + t("Keine Adresse im Heimnetz gefunden. Ist der PC mit dem Netz verbunden?") + `</p>`)
		}
		for i, u := range urls {
			if i == 1 {
				b.WriteString(`<h2>` + t("Weitere Netzkarten") + `</h2><p class="leise">` + t("Nur nötig, wenn die erste Adresse nicht funktioniert.") + `</p>`)
			}
			fmt.Fprintf(&b, `<img src="/qr.png?i=%d" alt="%s"><p><code>%s</code></p>`, i, t("QR-Code mit der Adresse"), html.EscapeString(u))
		}
		if runtime.GOOS == "linux" {
			b.WriteString(`<p class="leise">` + firewall + `</p>`)
		}
		b.WriteString(`<h2>` + t("So geht es") + `</h2><p>` + t("1. Tablet ins gleiche WLAN wie den PC bringen.") + `</p><p>` + t("2. Code mit der Kamera scannen oder die Adresse im Browser eintippen.") + `</p>
<p>` + t("3. Im Browser-Menü „Zum Startbildschirm hinzufügen“ wählen, dann startet es wie eine App.") + `</p>
<p class="leise">` + t("Die Adresse enthält einen Schlüssel. Gib sie nur an eigene Geräte. Telemetrie und Tasten bleiben im Heimnetz.") + `</p>
<p><button id="neu">` + t("Neuen Schlüssel erzeugen") + `</button> <button id="aus">` + t("Netzmodus ausschalten") + `</button></p>`)
	}
	if beendeSelbst != nil {
		b.WriteString(`<h2>` + t("Programm") + `</h2><p><button id="ende">` + t("SC Cockpit beenden") + `</button></p>`)
	}
	// Nach dem Speichern lädt die Seite ohne ?frage neu. Lehnt das Programm ab oder ist es nicht erreichbar, steht das da.
	b.WriteString(`<p id="fehl" class="warn" role="alert" hidden>` + t("Das hat nicht geklappt. Läuft SC Cockpit noch?") + `</p>
<script>function g(i){return document.getElementById(i)}
function s(o){fetch("/api/einstellungen",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)}).then(function(r){if(!r.ok)throw 0;setTimeout(function(){location.replace(location.pathname)},900)}).catch(function(){g("fehl").hidden=false})}
var e,w=g("warn");
(e=g("an"))&&(e.onclick=function(){w.hidden=false;e.disabled=true;g("ja").focus()});
g("ja")&&(g("ja").onclick=function(){g("ja").disabled=true;s({netz:true,bestaetigt:true})});
g("nein")&&(g("nein").onclick=function(){w.hidden=true;g("an").disabled=false;g("an").focus()});
g("aus")&&(g("aus").onclick=function(){s({netz:false})});
g("neu")&&(g("neu").onclick=function(){s({neuerSchluessel:true})});
g("ende")&&(g("ende").onclick=function(){g("ende").disabled=true;fetch("/api/beenden",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"})});</script></main></html>`)
	rw.Header().Set("Content-Type", "text/html; charset=utf-8")
	rw.Header().Set("Cache-Control", "no-store")
	rw.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'none'")
	io.WriteString(rw, b.String())
}
