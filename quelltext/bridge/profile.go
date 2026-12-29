package main

// Profile (drei Sätze von Anzeige-Einstellungen), Sprache und die Startdaten, die in die Seiten eingebettet werden.
// Die Profile liegen im Programm und nicht im Browser: so überstehen sie jeden Neustart und gelten für alle Geräte.

import (
	"bytes"
	"compress/gzip"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

const maxProfil = 96 << 10 // Obergrenze für die Daten eines Profils

type Profil struct {
	Name  string          `json:"name"`
	Rev   int             `json:"rev"`
	Daten json.RawMessage `json:"daten"` // vom Dashboard verwaltet, hier nur aufbewahrt
}

type profilDatei struct {
	V       int       `json:"v"`
	PC      int       `json:"pc"`   // Profil des Dashboards an diesem PC
	Netz    int       `json:"netz"` // Vorgabe für Tablet und Handy
	Profile [3]Profil `json:"profile"`
}

type profilStore struct {
	mu    sync.Mutex
	path  string
	d     profilDatei
	timer *time.Timer
	von   [3]string // welches Gerät ein Profil zuletzt geändert hat (nur im Speicher)
}

func isObject(raw []byte) bool {
	t := bytes.TrimSpace(raw)
	return len(t) >= 2 && t[0] == '{' && json.Valid(t)
}

func newProfilStore(path string) *profilStore {
	s := &profilStore{path: path, d: profilDatei{V: 1, PC: 1, Netz: 2}}
	if b, err := os.ReadFile(path); err == nil {
		var d profilDatei
		if err := json.Unmarshal(b, &d); err != nil {
			log.Printf("Profile unlesbar, beginne neu (die alte Datei bleibt als .defekt liegen): %v", err)
			os.Rename(path, path+".defekt")
		} else {
			s.d = d
		}
	}
	if s.d.PC < 1 || s.d.PC > 3 {
		s.d.PC = 1
	}
	if s.d.Netz < 1 || s.d.Netz > 3 {
		s.d.Netz = 2
	}
	s.d.V = 1
	for i := range s.d.Profile {
		if !isObject(s.d.Profile[i].Daten) || len(s.d.Profile[i].Daten) > maxProfil {
			s.d.Profile[i].Daten = json.RawMessage("{}")
		}
		s.d.Profile[i].Name = cleanName(s.d.Profile[i].Name)
	}
	return s
}

// touch plant das Schreiben der Datei; mehrere Änderungen kurz hintereinander ergeben einen Schreibvorgang. Aufruf mit gehaltener Sperre.
func (s *profilStore) touch() {
	if s.timer != nil {
		s.timer.Stop()
	}
	s.timer = time.AfterFunc(700*time.Millisecond, s.flush)
}

func (s *profilStore) flush() {
	s.mu.Lock()
	if s.timer != nil {
		s.timer.Stop()
		s.timer = nil
	}
	b, err := json.MarshalIndent(s.d, "", " ")
	s.mu.Unlock()
	if err != nil || s.path == "" {
		return
	}
	tmp := s.path + ".neu"
	if err := os.WriteFile(tmp, b, 0o600); err != nil {
		log.Printf("Profile nicht gespeichert: %v", err)
		return
	}
	if err := os.Rename(tmp, s.path); err != nil {
		log.Printf("Profile nicht gespeichert: %v", err)
	}
}

// stilllegen verhindert jedes weitere Schreiben: beim Update läuft dieses Programm noch kurz neben seinem Nachfolger.
func (s *profilStore) stilllegen() { s.mu.Lock(); s.path = ""; s.mu.Unlock() }

// stand meldet einer Anzeige beim Verbinden die aktuellen Stände. Hat sie eine Änderung verpasst (Tablet im Ruhezustand), lädt sie neu.
func (s *profilStore) stand() []byte {
	s.mu.Lock()
	defer s.mu.Unlock()
	p := s.d.Profile
	return sse("p", map[string]any{"n": 0, "revs": []int{p[0].Rev, p[1].Rev, p[2].Rev}, "namen": []string{p[0].Name, p[1].Name, p[2].Name}})
}

// merkeFenster übernimmt die Lage des Dashboard-Fensters (x, y, Breite, Höhe, maximiert) in die Einstellungen und meldet, ob sich etwas geändert hat.
// Nach der Wahl eines neuen Monitors ruht das, bis das Fenster neu geöffnet wird. Sonst käme die alte Lage gleich wieder hinein.
func (a *App) merkeFenster(st []int) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.halt || len(st) != 5 {
		return false
	}
	if alt := a.cfg.Fenster; st[4] == 1 && len(alt) == 5 { // maximiert: die Größe des normalen Fensters behalten
		st = []int{alt[0], alt[1], alt[2], alt[3], 1}
	}
	if slices.Equal(st, a.cfg.Fenster) {
		return false
	}
	a.cfg.Fenster = st
	return true
}

func cleanName(n string) string {
	var b strings.Builder
	for _, r := range strings.TrimSpace(n) {
		if unicode.IsControl(r) || r == '<' || r == '>' {
			continue
		}
		if utf8.RuneCountInString(b.String()) >= 24 {
			break
		}
		b.WriteRune(r)
	}
	return strings.TrimSpace(b.String())
}

// look nennt die Ansicht, die in einem Profil steht: "leitstand", "typ79c" oder (auch ohne Angabe) "klassik".
func (s *profilStore) look(n int) string {
	l, _ := s.ansicht(n)
	return l
}

// ansicht nennt die Ansicht eines Profils und ob beim Start danach gefragt wird.
// Gefragt wird, solange im Profil nicht "wahl":0 steht, also auch bei einem leeren Profil.
// Die Ansichten "mfd" und "typ79b" gibt es seit 5.9.1 nicht mehr, "typ79a" seit 5.10.0: Wer eine von ihnen gewählt
// hatte, wird neu gefragt.
func (s *profilStore) ansicht(n int) (string, bool) {
	if n < 1 || n > 3 {
		return "klassik", true
	}
	// wahl bleibt roh: Nur die Zahl 0 stellt die Frage ab. Ein falscher Typ (etwa "0" als Text) zählt nicht,
	// in einen *int gelesen ergäbe er aber eine 0.
	var d struct {
		Look string          `json:"look"`
		Wahl json.RawMessage `json:"wahl"`
	}
	s.mu.Lock()
	json.Unmarshal(s.d.Profile[n-1].Daten, &d)
	s.mu.Unlock()
	fragt := string(bytes.TrimSpace(d.Wahl)) != "0"
	switch d.Look {
	case "leitstand", "typ79c": // typ79c: das Gerät der Version 2
		return d.Look, fragt
	case "mfd", "typ79a", "typ79b":
		return "klassik", true
	}
	return "klassik", fragt
}

// active nennt das Profil dieses Geräts: seine eigene Wahl (Cookie), sonst die Vorgabe für PC oder Heimnetz.
func (s *profilStore) active(r *http.Request, local bool) int {
	if r != nil {
		if ck, err := r.Cookie("scp"); err == nil {
			if n, err := strconv.Atoi(ck.Value); err == nil && n >= 1 && n <= 3 {
				return n
			}
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if local {
		return s.d.PC
	}
	return s.d.Netz
}

// rectVisible prüft, ob eine gemerkte Fensterlage (x, y, Breite, Höhe, maximiert) noch sichtbar auf einen
// der Arbeitsbereiche (links, oben, rechts, unten) fällt. Sonst würde das Fenster außerhalb des Bildes aufgehen.
func rectVisible(f []int, works [][4]int) bool {
	if len(f) != 5 || f[2] < 320 || f[3] < 240 {
		return false
	}
	for _, m := range works {
		ix := min(f[0]+f[2], m[2]) - max(f[0], m[0])
		iy := min(f[1]+f[3], m[3]) - max(f[1], m[1])
		if ix >= 200 && iy >= 150 {
			return true
		}
	}
	return false
}

// ---------------------------------------------------------------- Sprache

func normLang(s string) string {
	switch strings.ToLower(strings.TrimSpace(s)) {
	case "de":
		return "de"
	case "en":
		return "en"
	}
	return "auto"
}

// lang nennt die Sprache für eine Anfrage: die Einstellung, bei „auto“ die Sprache des Browsers, ohne Anfrage die des Systems.
func (a *App) lang(r *http.Request) string {
	if s := normLang(a.conf().Sprache); s != "auto" {
		return s
	}
	if r != nil {
		al := strings.ToLower(strings.TrimSpace(r.Header.Get("Accept-Language")))
		if i := strings.IndexAny(al, ",;"); i >= 0 {
			al = al[:i]
		}
		if al != "" {
			if strings.HasPrefix(al, "de") {
				return "de"
			}
			return "en"
		}
	}
	return systemLang()
}

// Texte, die das Programm selbst ausgibt (Infobereich, Verbinden-Seite, Ablehnungen). Schlüssel ist der deutsche Text.
var txEN = map[string]string{
	"Dashboard öffnen":                    "Open dashboard",
	"Im Standardbrowser öffnen":           "Open in default browser",
	"Tablet verbinden …":                  "Connect tablet…",
	"Netzmodus (Tablet, Handy)":           "Network mode (tablet, phone)",
	"Protokoll anzeigen":                  "Show log",
	"Programmordner öffnen":               "Open program folder",
	"Sprache: English":                    "Language: Deutsch",
	"Beenden":                             "Quit",
	"verbunden":                           "connected",
	"wartet auf das Spiel":                "waiting for the game",
	"Passphrase fehlt":                    "passphrase missing",
	"Passphrase abgelehnt":                "passphrase rejected",
	"Spiel hat noch keine Passphrase":     "game has no passphrase yet",
	"Daten passen nicht zur Spielversion": "data does not match the game version",
	"Demo":                                "demo",
	"startet":                             "starting",
	"abgelehnt":                           "denied",
	"nicht gefunden":                      "not found",
	"Nur am PC möglich.":                  "Only possible on the PC.",
	"ungültige Anfrage":                   "invalid request",
	"Das Profil wurde inzwischen auf einem anderen Gerät geändert.":                       "The profile has meanwhile been changed on another device.",
	"Nur im Heimnetz und nur mit eingeschaltetem Netzmodus.":                              "Only on the home network and only with network mode switched on.",
	"Der Schlüssel stimmt nicht. Öffne am PC „Tablet verbinden“ und scanne den Code neu.": "The key is wrong. Open “Connect tablet” on the PC and scan the code again.",
	"Noch keine Messwerte. Schalte zuerst das Messprotokoll ein.":                         "No measurements yet. Switch the measurement log on first.",
	"Schlüssel fehlt. Öffne am PC „Tablet verbinden“ und scanne den Code.":                "Key missing. Open “Connect tablet” on the PC and scan the code.",
	"Tablet verbinden – SC Cockpit":                                                       "Connect tablet – SC Cockpit",
	"Tablet oder Handy verbinden":                                                         "Connect a tablet or phone",
	"Der Netzmodus ist aus. Das Dashboard ist nur auf diesem PC erreichbar.":              "Network mode is off. The dashboard can only be reached on this PC.",
	"Netzmodus einschalten":                                                               "Switch network mode on",
	linuxFirewall:                                                                         "If this PC runs a firewall (ufw, firewalld), open port %d/TCP for your home network. README-LINUX.md explains how.",
	"Programm":                                                                            "Program",
	"SC Cockpit beenden":                                                                  "Quit SC Cockpit",
	"Beim ersten Mal fragt die Windows-Firewall, ob SC Cockpit im privaten Netz erreichbar sein darf. Erlaube das für private Netze.": "The first time, Windows Firewall asks whether SC Cockpit may be reached on the private network. Allow it for private networks.",
	"Keine Adresse im Heimnetz gefunden. Ist der PC mit dem Netz verbunden?":                                                          "No address found on the home network. Is the PC connected to the network?",
	"Weitere Netzkarten": "Other network adapters",
	"Nur nötig, wenn die erste Adresse nicht funktioniert.":                 "Only needed if the first address does not work.",
	"QR-Code mit der Adresse":                                               "QR code with the address",
	"So geht es":                                                            "How it works",
	"1. Tablet ins gleiche WLAN wie den PC bringen.":                        "1. Put the tablet on the same Wi-Fi as the PC.",
	"2. Code mit der Kamera scannen oder die Adresse im Browser eintippen.": "2. Scan the code with the camera or type the address into the browser.",
	"3. Im Browser-Menü „Zum Startbildschirm hinzufügen“ wählen, dann startet es wie eine App.":                     "3. Choose “Add to Home screen” in the browser menu, then it starts like an app.",
	"Die Adresse enthält einen Schlüssel. Gib sie nur an eigene Geräte. Telemetrie und Tasten bleiben im Heimnetz.": "The address contains a key. Only give it to your own devices. Telemetry and buttons stay on the home network.",
	"Neuen Schlüssel erzeugen": "Create a new key",
	"Netzmodus ausschalten":    "Switch network mode off",
	// Warnung beim Einschalten des Netzmodus; in der Oberfläche steht derselbe Wortlaut (ui/i18n/en_einrichtung.json)
	netzWarnung:               "Network mode is not encrypted. On the home network, the display, your button presses and the key travel in plain text. Anyone who can listen in on the same network can capture the key and then operate the cockpit themselves. Only switch it on in a network you trust, not on a guest or public Wi-Fi, and never forward the port to the internet.",
	"Bitte erst lesen":        "Please read first",
	"Verstanden, einschalten": "Understood, switch on",
	"Nicht einschalten":       "Do not switch on",
	"Das hat nicht geklappt. Läuft SC Cockpit noch?": "That did not work. Is SC Cockpit still running?",
	// Fehlerfenster beim Start
	"Port %d ist belegt. Ändere „port“ in sc-cockpit.json.\n%v": "Port %d is already in use. Change “port” in sc-cockpit.json.\n%v",
	"Die .proto-Dateien sind nicht lesbar: ":                    "The .proto files cannot be read: ",
	// Updates; die übrigen Meldungen übersetzt die Oberfläche (ui/i18n/en_update.json)
	"Update auf %s installieren": "Install update to %s",
	"Das Update ist fehlgeschlagen. Benenne die Datei mit der Endung .alt im Programmordner um: ohne .alt ist sie das bisherige Programm.": "The update failed. Rename the file ending in .alt in the program folder: without .alt it is the previous program.",
	// Diagnosebericht
	gamelogAusText: "Reading the Game.log is switched off. To switch it on: Options, Program, “Evaluate the game's Game.log”.\n",
	"Status: %s, ausgewertete Datenpakete: %d, Kanäle: %s\n\n":                                         "Status: %s, data packets processed: %d, channels: %s\n\n",
	"Game.log nicht gefunden. Trage den Star-Citizen-Ordner in sc-cockpit.json unter „sc_ordner“ ein.": "Game.log not found. Enter the Star Citizen folder in sc-cockpit.json under “sc_ordner”.",
	"Game.log nicht lesbar: ": "Game.log cannot be read: ",
	"SC Cockpit %s – Auswertung der Game.log\nDatei: %s\nZeilen: %d, Ausrüstungszeilen: %d, davon vom eigenen Spieler: %d\nNamenstabelle: %d Einträge, Stand %s\n\n": "SC Cockpit %s – Game.log analysis\nFile: %s\nLines: %d, equipment lines: %d, of which from your own player: %d\nName table: %d entries, as of %s\n\n",
	"Erkannt für den eigenen Spieler:\n": "Recognized for your own player:\n",
	"Der eigene Spielername ist nicht bekannt: Das Spiel ist nicht verbunden, und die Datei nennt ihn nicht. Ausrüstung anderer Spieler wertet SC Cockpit nicht aus.\n": "Your own player name is not known: the game is not connected, and the file does not state it. SC Cockpit does not evaluate other players' equipment.\n",
	"  %-6s leer\n":        "  %-6s empty\n",
	"  Waffe  %v (%v)\n":   "  Weapon %v (%v)\n",
	"  Sonst  %v× %v\n":    "  Other  %v× %v\n",
	"  Verletzungen: %d\n": "  Injuries: %d\n",
	"\nPorts des eigenen Spielers in der Datei (zuletzt gesehene Klasse | Name | Art):\n": "\nPorts of your own player in the file (last seen class | name | type):\n",
	"helm": "helmet", "arme": "arms", "beine": "legs", "unter": "under", "ruck": "back",
	"Rücken": "Back", "Werkzeug": "Tool", "Messer": "Knife", "Granate": "Grenade",
}

func tx(lang, de string) string {
	if lang == "en" {
		if e, ok := txEN[de]; ok {
			return e
		}
	}
	return de
}

// ---------------------------------------------------------------- Startdaten und Seiten

// boot liefert, was eine Seite beim Laden braucht: Sprache, Profil des Geräts und dessen Daten.
func (w *webServer) boot(r *http.Request, who caller, n int) map[string]any {
	a := w.app
	if n < 1 || n > 3 {
		n = a.prof.active(r, who.local)
	}
	a.prof.mu.Lock()
	p := a.prof.d.Profile[n-1]
	names := []string{a.prof.d.Profile[0].Name, a.prof.d.Profile[1].Name, a.prof.d.Profile[2].Name}
	a.prof.mu.Unlock()
	return map[string]any{"v": version, "lang": a.lang(r), "sprache": normLang(a.conf().Sprache), "lokal": who.local,
		"profil": n, "namen": names, "rev": p.Rev, "daten": p.Daten, "temp": a.temp}
}

// page liefert eine der Ansichten oder die Auswahl beim Start aus und bettet die Startdaten ein. So startet die Seite ohne Rückfrage
// mit der richtigen Sprache und Anordnung, und nichts hängt am Speicher des Browsers.
func (w *webServer) page(rw http.ResponseWriter, r *http.Request, who caller, override, embedded string) {
	data, err := os.ReadFile(w.app.path(override))
	if err != nil {
		if data, err = assets.ReadFile(embedded); err != nil {
			deny(rw, 404, "nicht gefunden")
			return
		}
	}
	bj, _ := json.Marshal(w.boot(r, who, 0)) // json.Marshal maskiert <, > und &: der Block kann das Skript-Element nicht verlassen
	tag := make([]byte, 0, len(bj)+64)
	tag = append(tag, `<script id="scc" type="application/json">`...)
	tag = append(tag, bj...)
	tag = append(tag, `</script>`...)
	out := bytes.Replace(data, []byte("<!--SCC-->"), tag, 1)
	if w.app.lang(r) == "en" {
		out = bytes.Replace(out, []byte(`<html lang="de"`), []byte(`<html lang="en"`), 1)
	}
	// Jedes Gerät merkt sich sein Profil vom ersten Aufruf an (und bei jedem Start erneut für ein Jahr).
	// So wechselt es nicht mit, wenn später ein anderes Gerät die Vorgabe für neue Geräte ändert.
	http.SetCookie(rw, &http.Cookie{Name: "scp", Value: strconv.Itoa(w.app.prof.active(r, who.local)), Path: "/", SameSite: http.SameSiteStrictMode, MaxAge: 365 * 86400})
	h := rw.Header()
	h.Set("Content-Security-Policy", csp)
	h.Set("Referrer-Policy", "no-referrer")
	h.Set("Content-Type", "text/html; charset=utf-8")
	h.Set("Cache-Control", "no-store")
	h.Set("X-Content-Type-Options", "nosniff")
	h.Set("Vary", "Accept-Language, Cookie")
	if strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
		h.Set("Content-Encoding", "gzip")
		zw, _ := gzip.NewWriterLevel(rw, gzip.BestSpeed)
		zw.Write(out)
		zw.Close()
		return
	}
	rw.Write(out)
}

// profil liest oder ändert Profile. Erlaubt am PC und für angemeldete Geräte im Heimnetz: es sind nur Anzeige-Einstellungen.
func (w *webServer) profil(rw http.ResponseWriter, r *http.Request, who caller) {
	a := w.app
	if r.Method == http.MethodGet {
		n, _ := strconv.Atoi(r.URL.Query().Get("n"))
		writeJSON(rw, w.boot(r, who, n))
		return
	}
	if !postOK(r) {
		deny(rw, 403, tx(a.lang(r), "abgelehnt"))
		return
	}
	var req struct {
		N       int             `json:"n"`
		Rev     *int            `json:"rev"` // Stand, auf dem die Änderung beruht
		Daten   json.RawMessage `json:"daten"`
		Name    *string         `json:"name"`
		Waehle  int             `json:"waehle"`
		Kopiere []int           `json:"kopiere"`
		Leere   int             `json:"leere"`
		Von     string          `json:"von"`
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, maxProfil+4096))
	if err != nil || json.Unmarshal(body, &req) != nil {
		deny(rw, 400, tx(a.lang(r), "ungültige Anfrage"))
		return
	}
	ok := func(n int) bool { return n >= 1 && n <= 3 }
	if len(req.Von) > 24 {
		req.Von = req.Von[:24]
	}
	s := a.prof
	changed, sel := 0, 0
	s.mu.Lock()
	switch {
	case ok(req.Waehle):
		sel = req.Waehle
		if who.local {
			s.d.PC = sel
		} else {
			s.d.Netz = sel
		}
		s.touch()
	case len(req.Kopiere) == 2 && ok(req.Kopiere[0]) && ok(req.Kopiere[1]) && req.Kopiere[0] != req.Kopiere[1]:
		changed = req.Kopiere[1]
		s.d.Profile[changed-1].Daten = append(json.RawMessage(nil), s.d.Profile[req.Kopiere[0]-1].Daten...)
		s.von[changed-1] = ""
	case ok(req.Leere):
		changed = req.Leere
		s.d.Profile[changed-1].Daten = json.RawMessage("{}")
		s.von[changed-1] = ""
	case ok(req.N) && req.Name != nil:
		// nur der Name: die Daten bleiben, wie sie sind, also auch ihr Stand (rev)
		s.d.Profile[req.N-1].Name = cleanName(*req.Name)
		s.touch()
	case ok(req.N) && isObject(req.Daten) && len(req.Daten) <= maxProfil:
		// Ein Gerät schickt immer das ganze Profil. Beruht es auf einem alten Stand, ginge die Änderung eines anderen Geräts verloren.
		// Eigene schnelle Folgeänderungen sind erlaubt, auch wenn die Antwort auf die vorige noch aussteht.
		if p := s.d.Profile[req.N-1]; req.Rev != nil && *req.Rev != p.Rev && (req.Von == "" || req.Von != s.von[req.N-1]) {
			s.mu.Unlock()
			deny(rw, 409, tx(a.lang(r), "Das Profil wurde inzwischen auf einem anderen Gerät geändert."))
			return
		}
		s.von[req.N-1] = req.Von
		changed = req.N
		var buf bytes.Buffer
		json.Compact(&buf, req.Daten)
		s.d.Profile[changed-1].Daten = buf.Bytes()
	default:
		s.mu.Unlock()
		deny(rw, 400, tx(a.lang(r), "ungültige Anfrage"))
		return
	}
	rev := 0
	if changed > 0 {
		s.d.Profile[changed-1].Rev++
		rev = s.d.Profile[changed-1].Rev
		s.touch()
	}
	namen := []string{s.d.Profile[0].Name, s.d.Profile[1].Name, s.d.Profile[2].Name}
	s.mu.Unlock()
	if sel > 0 {
		http.SetCookie(rw, &http.Cookie{Name: "scp", Value: strconv.Itoa(sel), Path: "/", SameSite: http.SameSiteStrictMode, MaxAge: 365 * 86400})
		writeJSON(rw, w.boot(r, who, sel))
		return
	}
	// Andere Anzeigen mit diesem Profil ziehen nach. Bei einem neuen Namen (n = 0) wird nur die Liste der Namen aufgefrischt.
	a.hub.set("p", map[string]any{"n": changed, "rev": rev, "von": req.Von, "namen": namen})
	writeJSON(rw, map[string]any{"ok": true, "n": changed, "rev": rev, "namen": namen})
}

// sprache stellt die Sprache des ganzen Programms um: de, en oder auto (Sprache des Browsers).
func (w *webServer) sprache(rw http.ResponseWriter, r *http.Request, who caller) {
	a := w.app
	var req struct {
		S string `json:"s"`
	}
	if !postOK(r) || json.NewDecoder(io.LimitReader(r.Body, 256)).Decode(&req) != nil {
		deny(rw, 400, tx(a.lang(r), "ungültige Anfrage"))
		return
	}
	s := normLang(req.S)
	a.mu.Lock()
	a.cfg.Sprache = s
	a.mu.Unlock()
	a.saveConfig()
	a.hub.set("k", map[string]any{"sprache": s})
	writeJSON(rw, map[string]any{"ok": true, "sprache": s, "lang": a.lang(r)})
}
