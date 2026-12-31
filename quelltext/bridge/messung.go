package main

// Messprotokoll (ab Werk aus): sammelt, wie flüssig alles läuft, damit sich Hänger nachträglich zuordnen lassen.
// Es bleibt auf diesem PC. Es enthält weder Namen noch Passphrase, Kontostand, Ort oder Server.

import (
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const (
	messTakt    = 5 * time.Second
	messDatei   = 4 << 20 // Bytes je Datei, danach beginnt eine neue
	messDateien = 5       // so viele Dateien bleiben liegen
	messLuecke  = time.Second
)

type messung struct {
	an  atomic.Bool
	mu  sync.Mutex
	dir string
	f   *os.File
	n   int64

	// seit der letzten Zeile
	seit     time.Time
	letztes  time.Time // letztes Paket vom Spiel
	stumm    bool      // die laufende Lücke ist schon vermerkt
	pakete   int
	luecke   time.Duration
	rechnen  time.Duration
	langsam  time.Duration
	lage     map[string]any
	lageNeu  bool              // seit der letzten Zeile hat das Spiel seine Lage gemeldet
	lampen   map[string]string // zuletzt gemeldeter Stand der Warnleuchten, nil ohne Fahrzeug
	clientsN func() (int, uint64)
	jetzt    func() time.Time

	// Welches Fenster am PC vorn ist (vordergrund): "spiel", "cockpit", "anderes" oder leer, wenn es sich nicht feststellen lässt.
	vorn      func() string
	monitore  func() []map[string]any
	vornArt   string
	vornZeit  time.Time
	vornSpiel time.Duration // so lange war das Spiel seit der letzten Zeile vorn

	// Verbindung zum Spiel: Solange es fehlt, klopft das Programm alle zwei Sekunden an. Derselbe Grund steht nur einmal in der Datei.
	endeGrund    string
	versuche     int // so oft endete die Verbindung oder kam nicht zustande, seit das Spiel zuletzt Daten schickte
	versucheTakt int // davon seit der letzten Zeile
}

func newMessung(dir string) *messung {
	return &messung{dir: dir, jetzt: time.Now, clientsN: func() (int, uint64) { return 0, 0 }}
}

func (m *messung) dateien() []string { // die älteste zuerst
	l, _ := filepath.Glob(filepath.Join(m.dir, "messung-*.jsonl"))
	sort.Strings(l)
	return l
}

// letzte nennt den Zeitpunkt der letzten Zeile in Millisekunden, 0 ohne Aufzeichnung. Danach richtet sich der Knopf „Messprotokoll
// speichern“ in den Optionen: Aufzeichnungen bleiben nach dem Ausschalten liegen und lassen sich weiter speichern.
func (m *messung) letzte() int64 {
	var t int64
	for _, p := range m.dateien() {
		if st, err := os.Stat(p); err == nil && st.Size() > 0 {
			t = max(t, st.ModTime().UnixMilli())
		}
	}
	return t
}

func (m *messung) schalte(an bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.an.Load() == an {
		return
	}
	now := m.jetzt()
	if an {
		m.seit, m.letztes, m.stumm, m.pakete, m.luecke, m.rechnen, m.langsam = now, time.Time{}, false, 0, 0, 0, 0
		m.vornArt, m.vornZeit, m.vornSpiel = "", now, 0
		m.lageNeu, m.endeGrund, m.versuche, m.versucheTakt = false, "", 0, 0
		m.lampen = nil
		m.an.Store(true)
		v := map[string]any{"v": version, "os": runtime.GOOS, "kerne": runtime.NumCPU()}
		if m.monitore != nil { // Größe der Bildschirme: daran lässt sich die Fenstergröße der Anzeigen messen
			var l []map[string]any
			for _, x := range m.monitore() {
				l = append(l, map[string]any{"b": x["w"], "h": x["h"], "haupt": x["haupt"]})
			}
			if l != nil {
				v["monitore"] = l
			}
		}
		m.zeile("start", v)
		return
	}
	m.zeile("ende", nil)
	m.an.Store(false)
	if m.f != nil {
		m.f.Close()
		m.f = nil
	}
}

// zeile schreibt eine Zeile. Aufruf mit Sperre.
func (m *messung) zeile(art string, v map[string]any) {
	if !m.an.Load() {
		return
	}
	now := m.jetzt()
	if m.f == nil || m.n > messDatei {
		if m.f != nil {
			m.f.Close()
			m.f = nil
		}
		if err := os.MkdirAll(m.dir, 0o755); err != nil {
			log.Printf("Messprotokoll nicht möglich: %v", err)
			m.an.Store(false)
			return
		}
		f, err := os.OpenFile(filepath.Join(m.dir, "messung-"+now.Format("2006-01-02-150405")+".jsonl"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
		if err != nil {
			log.Printf("Messprotokoll nicht möglich: %v", err)
			m.an.Store(false)
			return
		}
		m.f, m.n = f, 0
		if l := m.dateien(); len(l) > messDateien {
			for _, alt := range l[:len(l)-messDateien] {
				os.Remove(alt)
			}
		}
	}
	out := map[string]any{"t": now.Format("2006-01-02T15:04:05.000"), "art": art}
	for k, x := range v {
		out[k] = x
	}
	b, err := json.Marshal(out)
	if err != nil {
		return
	}
	n, _ := m.f.Write(append(b, '\n'))
	m.n += int64(n)
}

func (m *messung) ereignis(art string, v map[string]any) {
	if m == nil || !m.an.Load() {
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	m.zeile(art, v)
}

// spielNr merkt sich die Prozessnummer des Spiels für einige Sekunden: Die Suche geht alle laufenden Programme durch.
var spielNr struct {
	sync.Mutex
	pid  int
	zeit time.Time
}

func spielPIDKurz() int {
	spielNr.Lock()
	defer spielNr.Unlock()
	if spielNr.zeit.IsZero() || time.Since(spielNr.zeit) > 5*time.Second {
		spielNr.pid, spielNr.zeit = spielPID(), time.Now()
	}
	return spielNr.pid
}

func ms(d time.Duration) float64 { return float64(d.Microseconds()/100) / 10 }

// paket zählt jedes Paket des Spiels, auch die nicht ausgewerteten.
func (m *messung) paket() {
	if m == nil || !m.an.Load() {
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	now := m.jetzt()
	// Das Spiel ist wieder da: wie lange es fehlte und wie oft das Programm vergeblich anklopfte. Die Lage steht nicht dabei:
	// Sie wäre die von vor der Pause (die nennt spiel_stumm), die neue folgt mit der nächsten Zeile im Takt.
	var da map[string]any
	if !m.letztes.IsZero() {
		d := now.Sub(m.letztes)
		m.luecke = max(m.luecke, d)
		if d >= messLuecke {
			da = map[string]any{"pause_s": d.Round(100 * time.Millisecond).Seconds()}
		}
	}
	if m.versuche > 0 {
		if da == nil {
			da = map[string]any{}
		}
		da["versuche"] = m.versuche
	}
	if da != nil {
		m.zeile("spiel_wieder_da", da)
	}
	m.letztes, m.stumm = now, false
	m.endeGrund, m.versuche = "", 0
	m.pakete++
}

// stromEnde vermerkt, dass die Verbindung zum Spiel endete oder nicht zustande kam. Läuft das Spiel nicht, geschieht das alle
// zwei Sekunden mit demselben Grund: Er steht dann einmal in der Datei, und erst wieder, wenn er sich ändert. Wie oft es
// geschah, zählen die Zeilen im Takt (versuche) und am Ende spiel_wieder_da.
func (m *messung) stromEnde(grund string) {
	if m == nil || !m.an.Load() {
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	m.versuche++
	m.versucheTakt++
	if grund == m.endeGrund {
		return
	}
	m.endeGrund = grund
	m.zeile("strom_ende", map[string]any{"grund": grund})
}

func mit(lage map[string]any, k string, v any) map[string]any {
	out := map[string]any{k: v}
	for a, b := range lage {
		out[a] = b
	}
	return out
}

// ausgewertet merkt Rechenzeit und Lage des Spiels: Flug oder Sprung, Bildrate, Speicher. Nichts über den Spieler.
func (m *messung) ausgewertet(f map[string]any, dauer time.Duration) {
	if m == nil || !m.an.Load() {
		return
	}
	lage := map[string]any{}
	kurz := func(k string, v any, weg string) {
		if s, _ := v.(string); s != "" {
			lage[k] = strings.TrimPrefix(s, weg)
		}
	}
	kurz("spiel", dig(f, "game")["state"], "GAME_STATE_")
	kurz("qt", dig(f, "vehicle", "state", "quantumTravel")["state"], "QUANTUM_TRAVEL_STATE_")
	d := dig(f, "game", "debug")
	for k, feld := range map[string]string{"spiel_fps": "fps", "haupt_ms": "mainThreadMs", "render_ms": "renderThreadMs", "gpu_ms": "gpuMs"} {
		if v, ok := d[feld]; ok && v != nil {
			lage[k] = v
		}
	}
	if v := dig(d, "vram"); v != nil {
		lage["vram_mb"], lage["vram_max_mb"] = v["usedMb"], v["budgetMb"]
	}
	if v := dig(d, "server"); v != nil {
		lage["server_fps"] = v["fps"]
	}
	if v := dig(d, "network"); v != nil {
		lage["ping_ms"] = v["pingMs"]
	}
	m.mu.Lock()
	m.rechnen += dauer
	m.langsam = max(m.langsam, dauer)
	m.lage, m.lageNeu = lage, true
	m.warnleuchten(dig(f, "vehicle", "state"))
	m.mu.Unlock()
}

// warnleuchten schreibt eine Zeile, sobald eine Warnleuchte des Schiffs wechselt: nur die Leuchten, die sich geändert haben, mit
// ihrem neuen Stand, dazu Flugmodus und Quantumantrieb. Nach dem Einsteigen stehen einmal alle da. So lässt sich nach einem Flug
// nachsehen, was eine Leuchte bedeutet, etwa ob „radr“ mit Treffern und Raketen zusammenfällt. Aufruf mit Sperre.
func (m *messung) warnleuchten(schiff map[string]any) {
	a := dig(schiff, "annunciators")
	if len(a) == 0 {
		m.lampen = nil
		return
	}
	if m.lampen == nil {
		m.lampen = map[string]string{}
	}
	neu := map[string]string{}
	for k, x := range a {
		if s, _ := x.(string); s != "" && m.lampen[k] != s {
			m.lampen[k], neu[k] = s, strings.TrimPrefix(s, "ANNUNCIATOR_STATE_")
		}
	}
	if len(neu) == 0 {
		return
	}
	v := map[string]any{"neu": neu}
	if s, _ := dig(schiff, "masterMode")["mode"].(string); s != "" {
		v["modus"] = strings.TrimPrefix(s, "VEHICLE_MASTER_MODE_")
	}
	if s, _ := dig(schiff, "quantumTravel")["state"].(string); s != "" {
		v["qt"] = strings.TrimPrefix(s, "QUANTUM_TRAVEL_STATE_")
	}
	m.zeile("leuchten", v)
}

// takt schreibt regelmäßig eine Zeile und vermerkt, wenn das Spiel verstummt.
func (m *messung) takt(quit chan struct{}) {
	tick := time.NewTicker(500 * time.Millisecond)
	defer tick.Stop()
	for {
		select {
		case <-quit:
			m.schalte(false)
			return
		case <-tick.C:
			if m.an.Load() {
				m.schritt()
			}
		}
	}
}

func (m *messung) schritt() {
	n, ersetzt := m.clientsN() // vor der eigenen Sperre: der Verteiler hat eine eigene
	vorn := ""
	if m.vorn != nil {
		vorn = m.vorn()
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	now := m.jetzt()
	if m.vornArt == "spiel" { // die Spanne seit dem letzten Schritt zählt zu dem, was bis dahin vorn war
		m.vornSpiel += now.Sub(m.vornZeit)
	}
	m.vornArt, m.vornZeit = vorn, now
	if !m.letztes.IsZero() && !m.stumm && now.Sub(m.letztes) >= messLuecke {
		m.stumm = true
		m.zeile("spiel_stumm", m.lage)
	}
	if now.Sub(m.seit) < messTakt {
		return
	}
	var mem runtime.MemStats
	runtime.ReadMemStats(&mem)
	// Die Lage des Spiels (Bildrate, Grafikkarte, Server) steht nur in der Zeile, wenn das Spiel sie in dieser Spanne gemeldet hat.
	// Sonst stünden hier die Werte von früher, als liefe das Spiel noch.
	v := map[string]any{"pakete": m.pakete}
	if m.lageNeu {
		v = mit(m.lage, "pakete", m.pakete)
	}
	if m.versucheTakt > 0 {
		v["versuche"] = m.versucheTakt
	}
	v["sek"] = now.Sub(m.seit).Round(100 * time.Millisecond).Seconds()
	v["luecke_ms"], v["rechnen_ms"], v["langsam_ms"] = ms(m.luecke), ms(m.rechnen), ms(m.langsam)
	v["anzeigen"], v["ueberholt"], v["speicher_mb"], v["routinen"] = n, ersetzt, mem.Alloc>>20, runtime.NumGoroutine()
	if vorn != "" {
		v["vorn"], v["spiel_vorn_s"] = vorn, m.vornSpiel.Round(100*time.Millisecond).Seconds()
	}
	m.zeile("takt", v)
	m.seit, m.pakete, m.luecke, m.rechnen, m.langsam, m.vornSpiel = now, 0, 0, 0, 0, 0
	m.lageNeu, m.versucheTakt = false, 0
}

// Was eine Anzeige über sich meldet. Feste Felder, damit nichts anderes in die Datei gelangt.
type messAnzeige struct {
	Ansicht  string  `json:"ansicht"`
	Pakete   int     `json:"pakete"`
	Bilder   int     `json:"bilder"`
	Hänger   int     `json:"haenger"`
	MaxHang  float64 `json:"max_hang_ms"`
	MaxBild  float64 `json:"max_bild_ms"`
	Verdeckt bool    `json:"verdeckt"`
	Neu      int     `json:"neu_verbunden"`
	Speicher int     `json:"speicher_mb"`
	Knoten   int     `json:"knoten"`
	Fehler   string  `json:"fehler"`
	// seit 5.14.0: unter welchen Umständen gemessen wurde
	Sek      float64        `json:"sek"`
	Fokus    bool           `json:"fokus"`
	Sichtbar float64        `json:"sichtbar_s"`
	FokusS   float64        `json:"fokus_s"`
	Breite   float64        `json:"breite"`
	Höhe     float64        `json:"hoehe"`
	Dpr      float64        `json:"dpr"`
	SchirmB  float64        `json:"schirm_b"`
	SchirmH  float64        `json:"schirm_h"`
	Vollbild bool           `json:"vollbild"`
	Güte     map[string]any `json:"guete"`
	// seit 5.14.1: so lange hielt der Browser die verdeckte Seite an (gebremst oder eingefroren). Das ist kein Hänger.
	Geschlafen float64 `json:"geschlafen_s"`
}

var (
	rxGüteName = regexp.MustCompile(`^[a-z0-9_]{1,16}$`)
	rxGüteWert = regexp.MustCompile(`^[A-Za-z0-9_.-]{0,16}$`)
)

// messGüte lässt von dem, was eine Ansicht über ihre Einstellungen meldet, nur Harmloses durch: höchstens 16 Einträge mit
// kurzem Namen, als Wert eine Zahl, Ja oder Nein oder ein kurzes Wort. So gelangt auf diesem Weg kein freier Text in die Datei.
func messGüte(g map[string]any) map[string]any {
	namen := make([]string, 0, len(g))
	for k := range g {
		namen = append(namen, k)
	}
	sort.Strings(namen)
	out := map[string]any{}
	for _, k := range namen {
		if len(out) >= 16 {
			break
		}
		if !rxGüteName.MatchString(k) {
			continue
		}
		switch x := g[k].(type) {
		case bool, float64:
			out[k] = x
		case string:
			if rxGüteWert.MatchString(x) {
				out[k] = x
			}
		}
	}
	return out
}

// messen beantwortet /api/messung: GET am PC liefert alles bisher Gesammelte, POST nimmt Messwerte einer Anzeige an.
func (w *webServer) messen(rw http.ResponseWriter, r *http.Request, who caller) {
	m := w.app.mess
	if r.Method == http.MethodGet && who.local {
		rw.Header().Set("Content-Type", "text/plain; charset=utf-8")
		rw.Header().Set("Content-Disposition", `attachment; filename="sc-cockpit-messung.jsonl"`)
		rw.Header().Set("Cache-Control", "no-store")
		l := m.dateien()
		if len(l) == 0 {
			io.WriteString(rw, tx(w.app.lang(r), "Noch keine Messwerte. Schalte zuerst das Messprotokoll ein."))
		}
		for _, p := range l {
			if f, err := os.Open(p); err == nil {
				io.Copy(rw, f)
				f.Close()
			}
		}
		return
	}
	var q messAnzeige
	if !postOK(r) || json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&q) != nil {
		deny(rw, 400, tx(w.app.lang(r), "ungültige Anfrage"))
		return
	}
	v := map[string]any{"ansicht": kurzText(q.Ansicht, 12), "pc": who.local, "pakete": q.Pakete, "bilder": q.Bilder, "haenger": q.Hänger, "max_hang_ms": q.MaxHang, "max_bild_ms": q.MaxBild,
		"verdeckt": q.Verdeckt, "neu_verbunden": q.Neu, "speicher_mb": q.Speicher, "knoten": q.Knoten,
		"sek": q.Sek, "fokus": q.Fokus, "sichtbar_s": q.Sichtbar, "fokus_s": q.FokusS, "breite": q.Breite, "hoehe": q.Höhe, "dpr": q.Dpr, "schirm_b": q.SchirmB, "schirm_h": q.SchirmH, "vollbild": q.Vollbild, "geschlafen_s": q.Geschlafen}
	if g := messGüte(q.Güte); len(g) > 0 {
		v["guete"] = g
	}
	if q.Fehler != "" {
		v["fehler"] = kurzText(q.Fehler, 300)
	}
	m.ereignis("anzeige", v)
	writeJSON(rw, map[string]any{"ok": true})
}
