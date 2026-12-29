package main

// Trading: Handelsvorgänge, Kassenbuch und Auswertung. Die Daten liegen in handel.json neben dem Programm,
// je Spielkanal (LIVE, PTU …) ein eigenes Buch. Geändert wird nur hier; die Anzeigen schicken einzelne Aufträge
// und überschreiben nie das ganze Buch. So kann ein Gerät, das eine Meldung verpasst hat, nichts zurückdrehen.

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
)

type posten struct { // ein Verkauf oder ein Verlust
	T      int64   `json:"t"`
	Ort    string  `json:"ort,omitempty"`
	SCU    float64 `json:"scu"`
	Erloes int64   `json:"erloes,omitempty"`
	Grund  string  `json:"grund,omitempty"`
	Hand   bool    `json:"hand,omitempty"`
}

type handelPlan struct {
	Von    string  `json:"von"`
	Nach   string  `json:"nach"`
	SCU    float64 `json:"scu"`
	Kauf   int64   `json:"kauf"`   // erwartete Investition
	Erloes int64   `json:"erloes"` // erwarteter Erlös
}

type vorgang struct {
	ID        int64       `json:"id"`
	T         int64       `json:"t"` // Einkauf (bei Plänen: Zeitpunkt der Planung)
	Ware      string      `json:"ware"`
	GUID      string      `json:"guid,omitempty"`
	Ort       string      `json:"ort,omitempty"`
	SCU       float64     `json:"scu"`
	Kosten    int64       `json:"kosten"`
	Schiff    string      `json:"schiff,omitempty"`
	Ohne      bool        `json:"ohne,omitempty"` // verkauft, ohne dass ein Einkauf bekannt ist
	Hand      bool        `json:"hand,omitempty"`
	Notiz     string      `json:"notiz,omitempty"`
	Verkaeufe []posten    `json:"verkaeufe,omitempty"`
	Verluste  []posten    `json:"verluste,omitempty"`
	Plan      *handelPlan `json:"plan,omitempty"`
}

type buchung struct {
	ID       int64  `json:"id"`
	T        int64  `json:"t"`
	Betrag   int64  `json:"betrag"`
	Kat      string `json:"kat"`
	Zweck    string `json:"zweck,omitempty"`
	Ref      int64  `json:"ref,omitempty"`      // zugehöriger Handelsvorgang
	Quelle   string `json:"quelle"`             // log (Game.log), konto (Kontostand), hand
	Offen    bool   `json:"offen,omitempty"`    // noch nicht im Kontostand wiedergefunden
	Vermutet bool   `json:"vermutet,omitempty"` // Zuordnung geraten, nicht gemeldet
}

type schiffNutzung struct {
	Cls  string `json:"cls"`
	Name string `json:"name"`
	SCU  int    `json:"scu"`
	T    int64  `json:"t"`
}

type buch struct {
	Start     int64            `json:"start"`  // seit wann der Kontostand bekannt ist
	Stand     int64            `json:"stand"`  // letzter Kontostand
	StandT    int64            `json:"standT"` // wann er zuletzt gesehen wurde
	Nr        int64            `json:"nr"`
	Vorgaenge []*vorgang       `json:"vorgaenge"`
	Buchungen []*buchung       `json:"buchungen"`
	Verlauf   [][2]int64       `json:"verlauf"` // Zeitpunkt, Kontostand
	Schiffe   []*schiffNutzung `json:"schiffe"`
	Gesehen   map[string]int64 `json:"gesehen"`       // schon verbuchte Zeilen der Game.log
	Ort       []string         `json:"ort,omitempty"` // letzter bekannter Standort, gilt bis das Spiel einen neuen meldet
}

type handelDatei struct {
	V       int              `json:"v"`
	UEXAus  bool             `json:"uexAus"`
	Buecher map[string]*buch `json:"buecher"`
}

type kontoSprung struct {
	t, delta, seit int64
	offline        bool
	rx             time.Time
}

type kaufHinweis struct { // Einkauf im Laden laut Game.log, wird erst durch den Kontostand bestätigt
	t, preis, stueck int64
	name             string
}

type handel struct {
	app    *App
	mu     sync.Mutex
	platte sync.Mutex // nur einer schreibt die Datei
	kopie  bool       // Sicherung in dieser Sitzung schon angelegt
	path   string
	d      handelDatei
	kanal  string
	rev    int64
	timer  *time.Timer
	uex    *uexStore

	// Zustand der laufenden Sitzung
	begin      time.Time
	lastFrame  time.Time
	sessSeit   time.Time
	nullSeit   time.Time
	logDa      bool
	logPfad    string
	neuSitz    bool
	spruenge   []kontoSprung
	antraege   []*logAntrag
	hinweise   []kaufHinweis
	schiffID   map[string]string // Kennung im Spiel -> Klassenname
	wahlID     string
	logOrt     string
	hier       []string
	cls, name  string
	auftrag    string
	auftragWeg time.Time
	auftragAlt string
	fracht     map[string]int
	antrieb    map[string]antrieb // Quantumantrieb je Schiffsklasse
	jetzt      func() time.Time
}

var handelKats = map[string]bool{"handel": true, "mission": true, "schiff": true, "ausruestung": true, "reparatur": true, "gebuehr": true, "strafe": true, "transfer": true, "sonst": true}

const maxAUEC = int64(1) << 50

func newHandel(a *App, path string) *handel {
	h := &handel{app: a, path: path, kanal: "LIVE", jetzt: time.Now, schiffID: map[string]string{}, neuSitz: true}
	h.begin = h.jetzt()
	h.d = handelDatei{V: 1, Buecher: map[string]*buch{}}
	h.d = ladeHandel(path)
	h.d.V = 1
	if h.d.Buecher == nil {
		h.d.Buecher = map[string]*buch{}
	}
	for k, b := range h.d.Buecher {
		if b == nil {
			delete(h.d.Buecher, k)
		}
	}
	h.uex = newUEXStore(filepath.Join(filepath.Dir(path), "uex-cache.json"))
	h.loadFracht()
	return h
}

// ladeHandel liest das Kassenbuch. Ist die Datei beschädigt, gilt die Sicherung vom letzten Programmstart. Lässt sie sich
// nur gerade nicht öffnen (Virenscanner, Cloud-Abgleich), wird gewartet: sonst würde ein leeres Buch sie überschreiben.
func ladeHandel(path string) handelDatei {
	leer := handelDatei{V: 1, Buecher: map[string]*buch{}}
	lies := func(p string) (d handelDatei, err error) {
		var b []byte
		for i := 0; i < 10; i++ {
			if b, err = os.ReadFile(p); err == nil || errors.Is(err, os.ErrNotExist) {
				break
			}
			time.Sleep(200 * time.Millisecond)
		}
		if err == nil {
			err = json.Unmarshal(b, &d)
		}
		return
	}
	if path == "" {
		return leer
	}
	d, err := lies(path)
	if err == nil {
		return d
	}
	if errors.Is(err, os.ErrNotExist) { // erster Start, oder jemand hat das Buch gelöscht
		return leer
	}
	log.Printf("Handelsdaten unlesbar (die alte Datei bleibt als .defekt liegen): %v", err)
	os.Rename(path, path+".defekt")
	if d, err2 := lies(path + ".sicherung"); err2 == nil {
		log.Printf("Handelsdaten aus der Sicherung geladen")
		return d
	}
	return leer
}

// loadFracht liest die Frachträume aus der Schiffstabelle.
func (h *handel) loadFracht() {
	h.fracht, h.antrieb = map[string]int{}, map[string]antrieb{}
	var raw struct {
		D map[string]struct {
			N     string     `json:"n"`
			Cargo float64    `json:"cargo"`
			Q     float64    `json:"qspeed"`
			QAcc  [2]float64 `json:"qacc"`
		} `json:"d"`
	}
	var b []byte
	var err error
	if h.app != nil {
		b, err = os.ReadFile(h.app.path(filepath.Join("daten", "schiffe.json")))
	}
	if h.app == nil || err != nil {
		b, err = assets.ReadFile("assets/daten/schiffe.json")
	}
	if err != nil || json.Unmarshal(b, &raw) != nil {
		return
	}
	for k, s := range raw.D {
		h.fracht[strings.ToLower(k)] = int(s.Cargo)
		h.antrieb[strings.ToLower(k)] = antrieb{s.Q, s.QAcc[0], s.QAcc[1]}
	}
}

// schiffKlasse findet die Klasse in der Tabelle; Sonderlackierungen hängen etwas an den Namen an.
func (h *handel) schiffKlasse(cls string) string {
	c := strings.ToLower(cls)
	for c != "" {
		if _, ok := h.fracht[c]; ok {
			return c
		}
		i := strings.LastIndex(c, "_")
		if i < 0 {
			return ""
		}
		c = c[:i]
	}
	return ""
}

func (h *handel) buch() *buch { // Aufruf mit gehaltener Sperre
	b := h.d.Buecher[h.kanal]
	if b == nil {
		b = &buch{}
		h.d.Buecher[h.kanal] = b
	}
	if b.Gesehen == nil {
		b.Gesehen = map[string]int64{}
	}
	return b
}

func (b *buch) neueNr() int64 { b.Nr++; return b.Nr }

// touch merkt eine Änderung vor: Anzeigen erfahren davon, die Datei wird kurz darauf geschrieben. Aufruf mit Sperre.
func (h *handel) touch() {
	h.rev++
	if h.app != nil && h.app.hub != nil {
		rev := h.rev
		go h.app.hub.set("h", map[string]any{"rev": rev})
	}
	h.vormerken()
}

func (h *handel) vormerken() {
	if h.timer == nil && h.path != "" {
		h.timer = time.AfterFunc(900*time.Millisecond, h.flush)
	}
}

// stilllegen verhindert jedes weitere Schreiben, siehe profilStore.stilllegen.
// Läuft gerade noch ein Schreibvorgang, wartet es ihn ab.
func (h *handel) stilllegen() {
	h.platte.Lock()
	defer h.platte.Unlock()
	h.mu.Lock()
	h.path = ""
	h.mu.Unlock()
}

func (h *handel) flush() {
	h.platte.Lock()
	defer h.platte.Unlock()
	h.mu.Lock()
	if h.timer != nil {
		h.timer.Stop()
		h.timer = nil
	}
	if h.path == "" || len(h.d.Buecher) == 0 && !h.d.UEXAus {
		h.mu.Unlock()
		return
	}
	b, err := json.Marshal(h.d)
	h.mu.Unlock() // die Platte kann langsam sein, darauf dürfen die Datenpakete des Spiels nicht warten
	if err == nil {
		if !h.kopie { // der Stand beim Programmstart bleibt als Sicherung liegen
			if alt, e := os.ReadFile(h.path); e == nil && json.Valid(alt) {
				os.WriteFile(h.path+".sicherung", alt, 0o600)
			}
			h.kopie = true
		}
		err = schreibeSicher(h.path, b)
	}
	if err != nil {
		log.Printf("Handelsdaten nicht gespeichert, neuer Versuch folgt: %v", err)
		h.mu.Lock()
		if h.timer == nil {
			h.timer = time.AfterFunc(10*time.Second, h.flush)
		}
		h.mu.Unlock()
	}
}

// schreibeSicher ersetzt eine Datei erst, wenn die neue vollständig auf der Platte liegt.
func schreibeSicher(path string, b []byte) error {
	tmp := path + ".neu"
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	if e := f.Sync(); err == nil {
		err = e
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err == nil {
		err = os.Rename(tmp, path)
	}
	return err
}

// ---------------------------------------------------------------- Rechnen

func (v *vorgang) verkauft() (scu float64, erloes int64) {
	for _, p := range v.Verkaeufe {
		scu += p.SCU
		erloes += p.Erloes
	}
	return
}
func (v *vorgang) verloren() (scu float64) {
	for _, p := range v.Verluste {
		scu += p.SCU
	}
	return
}
func (v *vorgang) rest() float64 {
	s, _ := v.verkauft()
	r := v.SCU - s - v.verloren()
	if r < 0.005 {
		return 0
	}
	return math.Round(r*100) / 100
}

// anteil rechnet den Einkaufspreis auf eine Teilmenge um.
func (v *vorgang) anteil(scu float64) int64 {
	if v.SCU <= 0 {
		return 0
	}
	return int64(math.Round(float64(v.Kosten) * math.Min(1, scu/v.SCU)))
}

func (v *vorgang) istPlan() bool { return v.Plan != nil && v.SCU == 0 }

func (v *vorgang) status() string {
	if v.istPlan() {
		return "geplant"
	}
	s, _ := v.verkauft()
	l := v.verloren()
	switch {
	case v.rest() > 0 && s == 0 && l == 0:
		return "offen"
	case v.rest() > 0:
		return "teilweise"
	case s == 0 && l > 0:
		return "verloren"
	}
	return "abgeschlossen"
}

// gebunden ist der Einkaufswert der Fracht, die noch da ist, zu einem Zeitpunkt.
func (v *vorgang) gebunden(t int64) int64 {
	if v.istPlan() || v.T > t {
		return 0
	}
	weg := 0.0
	for _, l := range [][]posten{v.Verkaeufe, v.Verluste} {
		for _, p := range l {
			if p.T <= t {
				weg += p.SCU
			}
		}
	}
	if v.SCU-weg < 0.005 {
		return 0
	}
	return v.Kosten - v.anteil(weg)
}

// gewinn zählt nur, was entschieden ist: Erlöse abzüglich Einkaufswert der verkauften und der verlorenen Menge.
func (v *vorgang) gewinn() int64 {
	s, e := v.verkauft()
	return e - v.anteil(s+v.verloren())
}

func (v *vorgang) ende() int64 {
	var t int64
	for _, l := range [][]posten{v.Verkaeufe, v.Verluste} {
		for _, p := range l {
			t = max(t, p.T)
		}
	}
	return t
}

type vorgangAnsicht struct {
	*vorgang
	Status  string   `json:"status"`
	Rest    float64  `json:"rest"`
	Erloes  int64    `json:"erloes"`
	Weg     float64  `json:"weg"`
	Verlust int64    `json:"verlust"`
	Gewinn  int64    `json:"gewinn"`
	Rendite *float64 `json:"rendite"` // Prozent
	Dauer   int64    `json:"dauer"`   // Sekunden
	Stunde  *int64   `json:"stunde"`  // aUEC/h
}

func (v *vorgang) ansicht(now int64) vorgangAnsicht {
	a := vorgangAnsicht{vorgang: v, Status: v.status(), Rest: v.rest(), Weg: v.verloren(), Gewinn: v.gewinn()}
	_, a.Erloes = v.verkauft()
	a.Verlust = v.anteil(a.Weg)
	if v.istPlan() || v.Ohne {
		return a
	}
	end := now
	if a.Rest == 0 {
		end = v.ende()
	}
	a.Dauer = max(0, (end-v.T)/1000)
	s, _ := v.verkauft()
	if weg := s + a.Weg; weg > 0 {
		if k := v.anteil(weg); k > 0 {
			r := math.Round(float64(a.Gewinn)/float64(k)*1000) / 10
			a.Rendite = &r
		}
		if a.Dauer >= 60 {
			st := int64(math.Round(float64(a.Gewinn) / float64(a.Dauer) * 3600))
			a.Stunde = &st
		}
	}
	return a
}

// ---------------------------------------------------------------- Buchen

func (h *handel) einbuchen(b *buch, x *buchung) *buchung {
	x.ID = b.neueNr()
	b.Buchungen = append(b.Buchungen, x)
	return x
}

// bucheHandel verbucht Geld aus einem Handel laut Game.log. Hat der Kontostand die Bewegung schon gemeldet,
// wird jene Buchung zugeordnet, statt eine zweite anzulegen.
func (h *handel) bucheHandel(b *buch, t, betrag int64, zweck string, ref int64) {
	for i := len(b.Buchungen) - 1; i >= 0; i-- {
		x := b.Buchungen[i]
		if x.Quelle == "konto" && x.Ref == 0 && x.Vermutet && abs64(x.Betrag-betrag) <= 1 && abs64(x.T-t) < 10*60000 {
			x.Kat, x.Zweck, x.Ref, x.Vermutet, x.Quelle = "handel", zweck, ref, false, "log"
			return
		}
	}
	h.einbuchen(b, &buchung{T: t, Betrag: betrag, Kat: "handel", Zweck: zweck, Ref: ref, Quelle: "log", Offen: b.Start > 0 && t >= b.Start})
}

func abs64(v int64) int64 {
	if v < 0 {
		return -v
	}
	return v
}

func gleicheWare(v *vorgang, ware, guid string) bool {
	if v.GUID != "" && guid != "" {
		return strings.EqualFold(v.GUID, guid)
	}
	return norm(v.Ware) == norm(ware)
}

func norm(s string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsDigit(r) {
			return unicode.ToLower(r)
		}
		return -1
	}, s)
}

// kauf legt einen Vorgang an oder füllt den passenden Plan.
func (h *handel) kauf(b *buch, t int64, ware, guid, ort, schiff string, scu float64, preis int64, hand bool) *vorgang {
	var v *vorgang
	for _, x := range b.Vorgaenge {
		if x.istPlan() && gleicheWare(x, ware, guid) && (v == nil || ortGleich(x.Plan.Von, ort)) {
			v = x
		}
	}
	if v == nil {
		v = &vorgang{ID: b.neueNr()}
		b.Vorgaenge = append(b.Vorgaenge, v)
	}
	v.T, v.Ware, v.GUID, v.Ort, v.Schiff, v.SCU, v.Kosten, v.Hand = t, ware, guid, ort, schiff, scu, preis, hand
	return v
}

func ortGleich(a, b string) bool {
	x, y := norm(a), norm(b)
	return x != "" && y != "" && (strings.Contains(x, y) || strings.Contains(y, x))
}

// verkauf verteilt einen Verkauf auf offene Vorgänge derselben Ware, den ältesten zuerst. Bleibt etwas übrig,
// ist der Einkauf unbekannt (Fundstück, Bergung, vor dem ersten Start gekauft).
func (h *handel) verkauf(b *buch, t int64, ware, guid, ort string, scu float64, erloes int64, hand bool, nur int64) int64 {
	var liste []*vorgang
	for _, v := range b.Vorgaenge {
		if !v.istPlan() && v.rest() > 0 && v.T <= t && (nur == v.ID || nur == 0 && gleicheWare(v, ware, guid)) {
			liste = append(liste, v)
		}
	}
	sort.SliceStable(liste, func(i, j int) bool { return liste[i].T < liste[j].T })
	restS, restE := scu, erloes
	var ref int64
	for _, v := range liste {
		if restS < 0.005 {
			break
		}
		n := math.Min(v.rest(), restS)
		e := restE
		if restS-n >= 0.005 {
			e = int64(math.Round(float64(restE) * n / restS))
		}
		v.Verkaeufe = append(v.Verkaeufe, posten{T: t, Ort: ort, SCU: n, Erloes: e, Hand: hand})
		restS, restE = restS-n, restE-e
		if ref == 0 {
			ref = v.ID
		}
	}
	if restS >= 0.005 && nur == 0 {
		v := &vorgang{ID: b.neueNr(), T: t, Ware: ware, GUID: guid, SCU: restS, Ohne: true, Hand: hand, Verkaeufe: []posten{{T: t, Ort: ort, SCU: restS, Erloes: restE, Hand: hand}}}
		b.Vorgaenge = append(b.Vorgaenge, v)
		if ref == 0 {
			ref = v.ID
		}
	}
	return ref
}

// ---------------------------------------------------------------- Telemetrie: Kontostand, Ort, Schiff

func anyInt(v any) (int64, bool) {
	switch x := v.(type) {
	case int64:
		return x, true
	case uint64:
		return int64(x), true
	case float64:
		return int64(x), true
	case json.Number:
		n, err := x.Int64()
		return n, err == nil
	}
	return 0, false
}

// frame wertet ein Datenpaket aus. Läuft bei jedem Paket mit und tut fast immer nichts.
func (h *handel) frame(m map[string]any) {
	if h == nil {
		return
	}
	g := dig(m, "game")
	if s, _ := g["state"].(string); s != "GAME_STATE_IN_GAME" {
		return
	}
	if gm, _ := g["gameMode"].(string); strings.HasPrefix(gm, "EA_") { // Arena Commander: anderes Guthaben, kein Handel
		return
	}
	st := dig(m, "actor", "state")
	if st == nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	now := h.jetzt()
	if now.Sub(h.lastFrame) > 30*time.Second { // neue Sitzung
		h.sessSeit, h.neuSitz = now, true
	}
	h.lastFrame = now

	var hier []string
	if loc := dig(st, "location"); loc != nil {
		list, _ := loc["hierarchy"].([]any)
		for _, e := range list {
			em, _ := e.(map[string]any)
			n, _ := em["displayName"].(string)
			if n == "" {
				n, _ = em["id"].(string)
			}
			if n != "" {
				hier = append(hier, n)
			}
		}
	}
	if strings.Join(hier, "|") != strings.Join(h.hier, "|") {
		h.hier = hier
		h.rev++
		if h.app != nil && h.app.hub != nil {
			rev := h.rev
			go h.app.hub.set("h", map[string]any{"rev": rev})
		}
	}
	ti := ""
	if d := dig(st, "trackedContract", "details"); d != nil {
		ti, _ = d["title"].(string)
	} else if dig(st, "trackedContract") != nil {
		ti = h.auftrag // unveränderter Auftrag: Einzelheiten kommen nur einmal je Stand
	}
	if ti != h.auftrag {
		if h.auftrag != "" {
			h.auftragAlt, h.auftragWeg = h.auftrag, now
		}
		h.auftrag = ti
	}

	// Erst wenn der Kanal feststeht: die Game.log nennt ihn. Kurz nach dem Start könnte sie noch die alte sein.
	if now.Sub(h.sessSeit) < 20*time.Second || (!h.logDa && h.logAn() && now.Sub(h.begin) < 60*time.Second) {
		return
	}
	b := h.buch()
	if len(hier) > 0 && !slices.Equal(hier, b.Ort) { // für die Zeit ohne Spiel merken
		b.Ort = hier
		h.vormerken()
	}
	if vs := dig(m, "vehicle", "state"); vs != nil {
		cls, _ := vs["className"].(string)
		name, _ := vs["name"].(string)
		if cls != "" && cls != h.cls {
			h.cls, h.name = cls, name
			h.schiffGenutzt(b, cls, name, now.UnixMilli())
			h.touch()
		}
	}
	if bal, ok := anyInt(st["uecBalance"]); ok && bal >= 0 && bal < maxAUEC {
		h.konto(b, bal, now)
	}
	h.abgleich(b, now)
}

// standort nennt den Ort laut Spiel. Meldet es gerade keinen (Hauptmenü, Laden, Spiel aus), gilt der letzte bekannte.
func (h *handel) standort(b *buch, now time.Time) (ort []string, alt bool) { // mit Sperre
	if len(h.hier) > 0 {
		return h.hier, now.Sub(h.lastFrame) > 30*time.Second
	}
	return b.Ort, len(b.Ort) > 0
}

func (h *handel) logAn() bool { return h.app == nil || h.app.conf().GameLog }

// uexAn meldet, ob SC Cockpit Preise von uexcorp.space laden darf (Schalter im Reiter „Trading“ und in der Einrichtung).
func (h *handel) uexAn() bool {
	if h == nil {
		return true
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	return !h.d.UEXAus
}

func (h *handel) schiffGenutzt(b *buch, cls, name string, t int64) {
	k := h.schiffKlasse(cls)
	for _, s := range b.Schiffe {
		if strings.EqualFold(s.Cls, cls) {
			s.T = t
			if name != "" {
				s.Name = name
			}
			return
		}
	}
	if name == "" {
		name = prettyClass(cls)
	}
	b.Schiffe = append(b.Schiffe, &schiffNutzung{Cls: cls, Name: name, SCU: h.fracht[k], T: t})
}

func (h *handel) konto(b *buch, bal int64, now time.Time) {
	t := now.UnixMilli()
	if bal == 0 && b.Stand > 0 { // beim Laden meldet das Spiel kurz null
		if h.nullSeit.IsZero() {
			h.nullSeit = now
		}
		if now.Sub(h.nullSeit) < time.Minute {
			return
		}
	} else {
		h.nullSeit = time.Time{}
	}
	if b.Start == 0 {
		if bal == 0 && now.Sub(h.sessSeit) < time.Minute {
			return
		}
		b.Start, b.Stand, b.StandT = t, bal, t
		b.Verlauf = append(b.Verlauf, [2]int64{t, bal})
		h.neuSitz = false
		h.touch()
		return
	}
	if bal != b.Stand {
		h.spruenge = append(h.spruenge, kontoSprung{t: t, delta: bal - b.Stand, seit: b.StandT, offline: h.neuSitz, rx: now})
		b.Stand = bal
		b.Verlauf = append(b.Verlauf, [2]int64{t, bal})
		if len(b.Verlauf) > 6000 {
			b.Verlauf = duenne(b.Verlauf)
		}
		h.touch()
	}
	if h.neuSitz || t-b.StandT > 60000 {
		h.vormerken()
	}
	b.StandT, h.neuSitz = t, false
}

// duenne behält aus der älteren Hälfte des Verlaufs nur den letzten Wert je Stunde.
func duenne(v [][2]int64) [][2]int64 {
	h := len(v) / 2
	out := make([][2]int64, 0, len(v))
	for i := 0; i < h; i++ {
		if v[i][0]/3600000 != v[i+1][0]/3600000 {
			out = append(out, v[i])
		}
	}
	return append(out, v[h:]...)
}

// abgleich ordnet Sprünge des Kontostands den Buchungen zu. Was übrig bleibt, wird als eigene Buchung festgehalten.
func (h *handel) abgleich(b *buch, now time.Time) {
	if len(h.spruenge) == 0 {
		return
	}
	var warten []kontoSprung
	for _, s := range h.spruenge {
		if !h.sprung(b, s, now) {
			warten = append(warten, s)
		}
	}
	if len(warten) != len(h.spruenge) {
		h.touch()
	}
	h.spruenge = warten
}

func (h *handel) sprung(b *buch, s kontoSprung, now time.Time) bool {
	var offen []*buchung
	var summe int64
	for _, x := range b.Buchungen {
		if x.Offen && x.T <= s.t+20000 && x.T > s.t-12*3600000 {
			offen = append(offen, x)
			summe += x.Betrag
		}
	}
	for _, x := range offen {
		if abs64(x.Betrag-s.delta) <= 1 {
			x.Offen = false
			return true
		}
	}
	if len(offen) > 1 && abs64(summe-s.delta) <= int64(len(offen)) {
		for _, x := range offen {
			x.Offen = false
		}
		return true
	}
	if now.Sub(s.rx) < 12*time.Second || len(h.antraege) > 0 && now.Sub(s.rx) < 30*time.Second {
		return false // die Game.log kommt oft etwas später
	}
	if s.offline {
		rest := s.delta
		for _, x := range offen {
			if x.T > s.seit-30000 {
				x.Offen = false
				rest -= x.Betrag
			}
		}
		if rest != 0 {
			h.einbuchen(b, &buchung{T: s.t, Betrag: rest, Kat: "sonst", Zweck: "Änderung, während SC Cockpit nicht lief", Quelle: "konto", Vermutet: true})
		}
		return true
	}
	for _, x := range offen { // Kaufpreis plus Ladegebühr in einem Betrag
		mehr := x.Betrag - s.delta
		if x.Kat == "handel" && x.Betrag < 0 && mehr > 0 && mehr*10 <= -x.Betrag && s.t-x.T < 60000 {
			x.Offen = false
			h.einbuchen(b, &buchung{T: s.t, Betrag: -mehr, Kat: "gebuehr", Zweck: "Ladegebühr", Ref: x.Ref, Quelle: "konto", Vermutet: true})
			return true
		}
	}
	for i, k := range h.hinweise {
		if abs64(k.t-s.t) < 120000 && (abs64(k.preis+s.delta) <= 1 || abs64(k.preis*k.stueck+s.delta) <= 1) {
			h.hinweise = append(h.hinweise[:i:i], h.hinweise[i+1:]...)
			h.einbuchen(b, &buchung{T: s.t, Betrag: s.delta, Kat: "ausruestung", Zweck: k.name, Quelle: "log"})
			return true
		}
	}
	x := &buchung{T: s.t, Betrag: s.delta, Kat: "sonst", Quelle: "konto", Vermutet: true} // Vorgabe: Sonstige Ausgaben, bis jemand die Kategorie wählt
	if s.delta > 0 && h.auftragAlt != "" && abs64(h.auftragWeg.UnixMilli()-s.t) < 60000 {
		x.Kat, x.Zweck, x.Vermutet = "mission", h.auftragAlt, true
	}
	h.einbuchen(b, x)
	return true
}

// ---------------------------------------------------------------- Auswertung

type periode struct {
	T       int64 `json:"t"` // Beginn
	Ein     int64 `json:"ein"`
	Aus     int64 `json:"aus"`
	Netto   int64 `json:"netto"` // Einnahmen minus Ausgaben, offene Fracht zum Einkaufspreis gerechnet
	Stand   int64 `json:"stand"` // Kontostand am Ende
	Geb     int64 `json:"geb"`   // gebundenes Kapital am Ende
	Bekannt bool  `json:"bekannt"`
}

func (b *buch) gebunden(t int64) (s int64) {
	for _, v := range b.Vorgaenge {
		s += v.gebunden(t)
	}
	return
}

// perioden rechnet die letzten n Tage, Wochen oder Monate aus, die älteste zuerst.
func (b *buch) perioden(art string, n int, now time.Time) []periode {
	anfang := func(i int) time.Time { // i Perioden zurück, Grenzen in Ortszeit
		y, m, d := now.Date()
		switch art {
		case "woche":
			wd := (int(now.Weekday()) + 6) % 7 // Montag ist der erste Tag
			return time.Date(y, m, d-wd-7*i, 0, 0, 0, 0, now.Location())
		case "monat":
			return time.Date(y, m-time.Month(i), 1, 0, 0, 0, 0, now.Location())
		}
		return time.Date(y, m, d-i, 0, 0, 0, 0, now.Location())
	}
	out := make([]periode, n)
	for i := range out {
		k := n - 1 - i
		von, bis := anfang(k).UnixMilli(), anfang(k-1).UnixMilli()
		p := periode{T: von}
		for _, x := range b.Buchungen {
			if x.T < von || x.T >= bis || x.Kat == "transfer" {
				continue
			}
			if x.Betrag > 0 {
				p.Ein += x.Betrag
			} else {
				p.Aus -= x.Betrag
			}
		}
		p.Geb = b.gebunden(bis - 1)
		p.Netto = p.Ein - p.Aus + p.Geb - b.gebunden(von-1)
		for _, s := range b.Verlauf {
			if s[0] < bis {
				p.Stand, p.Bekannt = s[1], true
			}
		}
		out[i] = p
	}
	return out
}

// ---------------------------------------------------------------- Eigene Routen: gemessene Dauer

// fahrt ist ein abgeschlossener Durchgang: an einem Ort gekauft, an einem anderen alles verkauft.
type fahrt struct {
	von, nach, schiff string
	t0, t1            int64 // erster Einkauf, letzter Verkauf
	gewinn            int64
}

const (
	fahrtMin     = 60 * 1000       // kürzer dauert kein Weg von einem Ort zum anderen
	fahrtMax     = 3 * 3600 * 1000 // länger: unterbrochen oder am nächsten Tag verkauft, zählt nicht
	fahrtFenster = 20              // so viele der letzten Durchgänge bestimmen die typische Dauer
	fahrtAb      = 3               // ab so vielen Durchgängen rechnet das Handelspotenzial mit der gemessenen Dauer
)

// fahrten liest aus dem Kassenbuch die Durchgänge, deren Dauer sich messen lässt, die ältesten zuerst. Gemessen wird vom
// Einkauf bis zum letzten Verkauf: Beladen, Start, Flug, Sprungpunkte, Landung, Entladen, Warten und Pausen stecken alle
// darin, eine reine Ladezeit lässt sich daraus nicht ablesen. Es zählt nur, was die Game.log gemeldet hat (von Hand
// Eingetragenes trägt die Zeit der Eingabe), was an einem einzigen anderen Ort ganz verkauft wurde und wobei nichts
// verloren ging. Mehrere Einkäufe derselben Fahrt (zwei Waren, oder eine Ware in zwei Käufen) sind ein Durchgang.
func (b *buch) fahrten() []fahrt {
	var l []fahrt
	for _, v := range b.Vorgaenge {
		if v.istPlan() || v.Ohne || v.Hand || len(v.Verkaeufe) == 0 || len(v.Verluste) > 0 || v.rest() > 0 {
			continue
		}
		von, nach := norm(v.Ort), norm(v.Verkaeufe[0].Ort)
		ok := von != "" && nach != "" && von != nach
		for _, p := range v.Verkaeufe {
			ok = ok && !p.Hand && norm(p.Ort) == nach
		}
		if ok {
			l = append(l, fahrt{v.Ort, v.Verkaeufe[0].Ort, v.Schiff, v.T, v.ende(), v.gewinn()})
		}
	}
	sort.SliceStable(l, func(i, j int) bool { return l[i].t0 < l[j].t0 })
	var out []fahrt
	letzte := map[string]int{}
	for _, f := range l {
		k := norm(f.von) + "|" + norm(f.nach) + "|" + norm(f.schiff)
		if i, da := letzte[k]; da && f.t0 <= out[i].t1 { // gekauft, bevor die erste Ladung verkauft war: dieselbe Fahrt
			out[i].t1, out[i].gewinn = max(out[i].t1, f.t1), out[i].gewinn+f.gewinn
			continue
		}
		letzte[k] = len(out)
		out = append(out, f)
	}
	n := 0
	for _, f := range out {
		if d := f.t1 - f.t0; d >= fahrtMin && d <= fahrtMax {
			out[n] = f
			n++
		}
	}
	return out[:n]
}

// strecke fasst die Durchgänge einer Route mit einem Schiff zusammen.
type strecke struct {
	Von    string `json:"von"`
	Nach   string `json:"nach"`
	Schiff string `json:"schiff"`
	N      int    `json:"n"`      // Durchgänge insgesamt
	Dauer  int64  `json:"dauer"`  // typische Dauer in Sekunden
	Gewinn int64  `json:"gewinn"` // typischer Gewinn je Durchgang
	Stunde int64  `json:"stunde"` // typischer Gewinn je Stunde typischer Dauer
	T      int64  `json:"t"`      // letzter Durchgang
}

// strecken rechnet die Tabelle „Eigene Routen“. Typisch heißt Median der letzten Durchgänge: Eine einzelne Unterbrechung
// verschiebt ihn kaum, anders als den Durchschnitt.
func strecken(l []fahrt) []strecke {
	type gruppe struct {
		strecke
		d, g []float64
	}
	var gr []*gruppe
	nr := map[string]*gruppe{}
	for _, f := range l {
		k := norm(f.von) + "|" + norm(f.nach) + "|" + norm(f.schiff)
		x := nr[k]
		if x == nil {
			x = &gruppe{}
			nr[k] = x
			gr = append(gr, x)
		}
		x.Von, x.Nach, x.Schiff, x.T = f.von, f.nach, f.schiff, f.t1 // Schreibweise des jüngsten Durchgangs
		x.N++
		x.d, x.g = append(x.d, float64(f.t1-f.t0)/1000), append(x.g, float64(f.gewinn))
	}
	out := make([]strecke, 0, len(gr))
	for _, x := range gr {
		ab := max(0, len(x.d)-fahrtFenster)
		d, g := median(x.d[ab:]), median(x.g[ab:])
		x.Dauer, x.Gewinn, x.Stunde = int64(math.Round(d)), int64(math.Round(g)), int64(math.Round(g/d*3600))
		out = append(out, x.strecke)
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].N != out[j].N {
			return out[i].N > out[j].N
		}
		return out[i].T > out[j].T
	})
	if len(out) > 200 {
		out = out[:200]
	}
	return out
}

func (h *handel) zustand(now time.Time) map[string]any { // mit Sperre
	b := h.buch()
	t := now.UnixMilli()
	vs := make([]vorgangAnsicht, 0, len(b.Vorgaenge))
	var hg, zeit int64
	fertig := 0
	var spannen [][2]int64
	for i := len(b.Vorgaenge) - 1; i >= 0; i-- {
		v := b.Vorgaenge[i]
		a := v.ansicht(t)
		hg += a.Gewinn
		if a.Rest == 0 && !v.istPlan() {
			fertig++
		}
		if len(v.Verkaeufe)+len(v.Verluste) > 0 && !v.Ohne {
			spannen = append(spannen, [2]int64{v.T, v.ende()})
		}
		vs = append(vs, a)
	}
	// Gleichzeitig laufende Vorgänge zählen für die Handelszeit nur einmal.
	sort.Slice(spannen, func(i, j int) bool { return spannen[i][0] < spannen[j][0] })
	var bis int64
	for _, s := range spannen {
		if von := max(s[0], bis); s[1] > von {
			zeit += s[1] - von
			bis = s[1]
		}
	}
	sort.SliceStable(vs, func(i, j int) bool { return vs[i].T > vs[j].T })
	if len(vs) > 200 { // offene Vorgänge bleiben immer dabei
		kurz := vs[:0:0]
		for i, a := range vs {
			if i < 200 || a.Rest > 0 || a.istPlan() {
				kurz = append(kurz, a)
			}
		}
		vs = kurz
	}
	bu := append([]*buchung(nil), b.Buchungen...)
	sort.SliceStable(bu, func(i, j int) bool { return bu[i].T > bu[j].T })
	var ein, aus int64
	kat := map[string]int64{}
	unklar := 0
	for _, x := range bu {
		kat[x.Kat] += x.Betrag
		if x.Kat == "sonst" && x.Vermutet {
			unklar++
		}
		if x.Kat == "transfer" {
			continue
		}
		if x.Betrag > 0 {
			ein += x.Betrag
		} else {
			aus -= x.Betrag
		}
	}
	nBu := len(bu)
	if len(bu) > 300 {
		bu = bu[:300]
	}
	geb := b.gebunden(t)
	schiffe := append([]*schiffNutzung{}, b.Schiffe...)
	sort.SliceStable(schiffe, func(i, j int) bool { return schiffe[i].T > schiffe[j].T })
	kan := make([]string, 0, len(h.d.Buecher))
	for k := range h.d.Buecher {
		kan = append(kan, k)
	}
	sort.Strings(kan)
	sum := map[string]any{"ein": ein, "aus": aus, "geb": geb, "netto": ein - aus + geb, "handel": hg, "fertig": fertig, "zeit": zeit / 1000, "kat": kat, "unklar": unklar, "buchungen": nBu}
	if zeit >= 60000 {
		sum["stunde"] = int64(math.Round(float64(hg) / float64(zeit) * 3600000))
	}
	ort, ortAlt := h.standort(b, now)
	out := map[string]any{"rev": h.rev, "ortAlt": ortAlt, "kanal": h.kanal, "kanaele": kan, "start": b.Start, "vorgaenge": vs, "buchungen": bu, "schiffe": schiffe, "ort": ort, "summe": sum,
		"statistik": map[string]any{"tag": b.perioden("tag", 14, now), "woche": b.perioden("woche", 12, now), "monat": b.perioden("monat", 12, now)},
		"strecken":  strecken(b.fahrten()), "streckenAb": fahrtAb, "logAn": h.logAn(), // ohne Mitlesen der Game.log kommt kein Durchgang dazu
		"uexAn": !h.d.UEXAus}
	if b.Start > 0 {
		out["stand"], out["standT"] = b.Stand, b.StandT
	}
	return out
}

// ---------------------------------------------------------------- Schnittstelle für die Anzeigen

type handelAuftrag struct {
	Op     string  `json:"op"`
	ID     int64   `json:"id"`
	Ware   string  `json:"ware"`
	SCU    float64 `json:"scu"`
	Preis  int64   `json:"preis"`
	Ort    string  `json:"ort"`
	Nach   string  `json:"nach"`
	Schiff string  `json:"schiff"`
	Erloes int64   `json:"erloes"`
	Betrag int64   `json:"betrag"`
	Kat    string  `json:"kat"`
	Zweck  string  `json:"zweck"`
	Grund  string  `json:"grund"`
	An     bool    `json:"an"`
	Konto  bool    `json:"konto"` // Buchung im Kassenbuch gleich mit anlegen
}

func kurzText(s string, n int) string {
	s = strings.TrimSpace(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return -1
		}
		return r
	}, s))
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

func (h *handel) ausfuehren(q handelAuftrag, local bool) string {
	h.mu.Lock()
	defer h.mu.Unlock()
	b, t := h.buch(), h.jetzt().UnixMilli()
	q.Ware, q.Ort, q.Nach, q.Schiff, q.Zweck, q.Grund = kurzText(q.Ware, 60), kurzText(q.Ort, 80), kurzText(q.Nach, 80), kurzText(q.Schiff, 60), kurzText(q.Zweck, 120), kurzText(q.Grund, 120)
	if math.IsNaN(q.SCU) || q.SCU < 0 || q.SCU > 1e6 || q.Preis < 0 || q.Preis > maxAUEC || q.Erloes < 0 || q.Erloes > maxAUEC || abs64(q.Betrag) > maxAUEC {
		return "Die Zahlen passen nicht."
	}
	q.SCU = math.Round(q.SCU*100) / 100
	var v *vorgang
	var x *buchung
	for _, e := range b.Vorgaenge {
		if e.ID == q.ID {
			v = e
		}
	}
	for _, e := range b.Buchungen {
		if e.ID == q.ID {
			x = e
		}
	}
	const fehlt = "Diesen Eintrag gibt es nicht mehr."
	// Eine Eingabe von Hand kann vom Kontostand noch bestätigt werden, solange das Spiel ihn meldet.
	geld := func(betrag int64, ref int64, zweck string) {
		if q.Konto && betrag != 0 {
			h.bucheHandel(b, t, betrag, zweck, ref)
			if n := b.Buchungen[len(b.Buchungen)-1]; n.Ref == ref && n.T == t && n.Quelle == "log" {
				n.Quelle = "hand"
			}
		}
	}
	switch q.Op {
	case "plan":
		if q.Ware == "" || q.SCU <= 0 {
			return "Ware und Menge fehlen."
		}
		b.Vorgaenge = append(b.Vorgaenge, &vorgang{ID: b.neueNr(), T: t, Ware: q.Ware, Schiff: q.Schiff, Plan: &handelPlan{Von: q.Ort, Nach: q.Nach, SCU: q.SCU, Kauf: q.Preis, Erloes: q.Erloes}})
	case "kauf":
		if v != nil && v.istPlan() && q.Ware == "" {
			q.Ware = v.Ware
		}
		if q.Ware == "" || q.SCU <= 0 {
			return "Ware und Menge fehlen."
		}
		if v != nil && v.istPlan() {
			v.T, v.Ware, v.Ort, v.SCU, v.Kosten, v.Hand = t, q.Ware, q.Ort, q.SCU, q.Preis, true
			if q.Schiff != "" {
				v.Schiff = q.Schiff
			}
		} else {
			v = &vorgang{ID: b.neueNr(), T: t, Ware: q.Ware, Ort: q.Ort, Schiff: q.Schiff, SCU: q.SCU, Kosten: q.Preis, Hand: true}
			b.Vorgaenge = append(b.Vorgaenge, v)
		}
		geld(-q.Preis, v.ID, kaufZweck(q.SCU, q.Ware))
	case "verkauf":
		if v == nil || v.istPlan() {
			return fehlt
		}
		if q.SCU <= 0 || q.SCU > v.rest()+0.005 {
			return "So viel Fracht ist nicht mehr offen."
		}
		h.verkauf(b, t, v.Ware, v.GUID, q.Ort, q.SCU, q.Erloes, true, v.ID)
		geld(q.Erloes, v.ID, verkaufZweck(q.SCU, v.Ware))
	case "verlust":
		if v == nil || v.istPlan() || v.rest() <= 0 {
			return fehlt
		}
		if q.SCU <= 0 {
			q.SCU = v.rest()
		}
		if q.SCU > v.rest()+0.005 {
			return "So viel Fracht ist nicht mehr offen."
		}
		if q.Grund == "" {
			q.Grund = "Bug"
		}
		v.Verluste = append(v.Verluste, posten{T: t, Ort: q.Ort, SCU: q.SCU, Grund: q.Grund, Hand: true})
	case "verlustZurueck":
		if v == nil || len(v.Verluste) == 0 {
			return fehlt
		}
		v.Verluste = v.Verluste[:len(v.Verluste)-1]
	case "loeschen":
		if v == nil {
			return fehlt
		}
		for i, e := range b.Vorgaenge {
			if e == v {
				b.Vorgaenge = append(b.Vorgaenge[:i:i], b.Vorgaenge[i+1:]...)
				break
			}
		}
		neu := b.Buchungen[:0:0]
		for _, e := range b.Buchungen {
			if e.Ref == v.ID {
				if e.Quelle == "hand" {
					continue // gehörte nur zu diesem Eintrag
				}
				e.Ref = 0
			}
			neu = append(neu, e)
		}
		b.Buchungen = neu
	case "buchung":
		if q.Betrag == 0 || !handelKats[q.Kat] {
			return "Betrag und Kategorie fehlen."
		}
		h.einbuchen(b, &buchung{T: t, Betrag: q.Betrag, Kat: q.Kat, Zweck: q.Zweck, Quelle: "hand", Offen: b.Start > 0})
	case "zuordnen":
		if x == nil {
			return fehlt
		}
		if !handelKats[q.Kat] {
			return "Betrag und Kategorie fehlen."
		}
		x.Kat, x.Zweck, x.Vermutet = q.Kat, q.Zweck, false
	case "buchungWeg":
		if x == nil {
			return fehlt
		}
		if x.Quelle != "hand" {
			return "Nur Einträge von Hand lassen sich löschen. Der Kontostand hat diese Bewegung gemeldet."
		}
		for i, e := range b.Buchungen {
			if e == x {
				b.Buchungen = append(b.Buchungen[:i:i], b.Buchungen[i+1:]...)
				break
			}
		}
	case "uex":
		if !local {
			return "Nur am PC möglich."
		}
		h.d.UEXAus = !q.An
	case "neu":
		if !local {
			return "Nur am PC möglich."
		}
		alt, _ := json.MarshalIndent(b, "", " ")
		name := filepath.Join(filepath.Dir(h.path), fmt.Sprintf("handel-archiv-%s-%s.json", dateiName(h.kanal), h.jetzt().Format("2006-01-02-150405")))
		if err := os.WriteFile(name, alt, 0o600); err != nil {
			return "Das alte Kassenbuch ließ sich nicht sichern. Es bleibt unverändert."
		}
		h.d.Buecher[h.kanal] = &buch{Gesehen: b.Gesehen, Schiffe: b.Schiffe, Ort: b.Ort}
		h.spruenge = nil
	default:
		return "ungültige Anfrage"
	}
	h.touch()
	return ""
}

func dateiName(s string) string {
	return strings.Map(func(r rune) rune {
		if r < 128 && (unicode.IsLetter(r) || unicode.IsDigit(r) || r == '-') {
			return r
		}
		return '_'
	}, s)
}

func mengeText(scu float64) string {
	return strings.TrimSuffix(strings.TrimRight(fmt.Sprintf("%.2f", scu), "0"), ".")
}
func kaufZweck(scu float64, ware string) string { return "Einkauf " + mengeText(scu) + " SCU " + ware }
func verkaufZweck(scu float64, ware string) string {
	return "Verkauf " + mengeText(scu) + " SCU " + ware
}

// handel beantwortet /api/handel: GET liefert den Zustand, POST führt einen Auftrag aus.
// Erlaubt am PC und für angemeldete Geräte im Heimnetz, wie bei den Profilen.
func (w *webServer) handel(rw http.ResponseWriter, r *http.Request, who caller) {
	h := w.app.handel
	if h == nil {
		deny(rw, 404, "nicht gefunden")
		return
	}
	if r.URL.Path == "/api/handel/routen" {
		var f routenFilter
		if !postOK(r) || json.NewDecoder(io.LimitReader(r.Body, 32768)).Decode(&f) != nil { // die Liste ausgeschlossener Orte braucht Platz
			deny(rw, 400, tx(w.app.lang(r), "ungültige Anfrage"))
			return
		}
		writeJSON(rw, h.routen(f))
		return
	}
	if r.Method == http.MethodGet {
		h.mu.Lock()
		out, err := json.Marshal(h.zustand(h.jetzt()))
		h.mu.Unlock()
		if err != nil {
			deny(rw, 500, "Fehler")
			return
		}
		writeJSON(rw, json.RawMessage(out))
		return
	}
	var q handelAuftrag
	if !postOK(r) || json.NewDecoder(io.LimitReader(r.Body, 8192)).Decode(&q) != nil {
		deny(rw, 400, tx(w.app.lang(r), "ungültige Anfrage"))
		return
	}
	if grund := h.ausfuehren(q, who.local); grund != "" {
		writeJSON(rw, map[string]any{"ok": false, "grund": grund})
		return
	}
	writeJSON(rw, map[string]any{"ok": true})
}
