package main

// Preise von UEX (https://uexcorp.space), einer Datenbank von Spielern für Spieler. Die Schnittstelle ist für die
// genutzten Listen frei und ohne Schlüssel. Geladen wird nur, wenn jemand die Handelsseite benutzt, höchstens einmal
// je Stunde. Gesendet wird nichts über den Spieler, nur die Anfrage nach der Liste.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"slices"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const uexURL = "https://api.uexcorp.uk/2.0/"

type zahl float64 // die Schnittstelle liefert Zahlen, Text, true/false oder null

func (z *zahl) UnmarshalJSON(b []byte) error {
	s := strings.Trim(string(b), `" `)
	switch s {
	case "", "null", "false":
		*z = 0
		return nil
	case "true":
		*z = 1
		return nil
	}
	v, err := strconv.ParseFloat(s, 64)
	if err != nil || math.IsNaN(v) || math.IsInf(v, 0) {
		v = 0
	}
	*z = zahl(v)
	return nil
}

// kisten sind die Kistengrößen in SCU, in denen ein Terminal eine Ware handelt. UEX liefert sie als Text wie „1,2,4,8“,
// der Zwischenspeicher hält sie als Liste. Gelesen wird beides.
type kisten []int

func (k *kisten) UnmarshalJSON(b []byte) error {
	*k = nil
	for _, s := range strings.FieldsFunc(string(b), func(r rune) bool { return r < '0' || r > '9' }) {
		if v, err := strconv.Atoi(s); err == nil && v > 0 && v <= 4096 && !slices.Contains(*k, v) {
			*k = append(*k, v)
		}
	}
	sort.Ints(*k)
	return nil
}

type uexPreis struct {
	Ware     zahl   `json:"id_commodity"`
	Terminal zahl   `json:"id_terminal"`
	Kauf     zahl   `json:"price_buy"`
	Verkauf  zahl   `json:"price_sell"`
	Lager    zahl   `json:"scu_buy"`
	Bedarf   zahl   `json:"scu_sell"`
	StKauf   zahl   `json:"status_buy"`
	StVerk   zahl   `json:"status_sell"`
	T        zahl   `json:"date_modified"`
	Name     string `json:"commodity_name"`
	Kisten   kisten `json:"container_sizes"`
}

type uexTerminal struct {
	ID      zahl   `json:"id"`
	Orbit   zahl   `json:"id_orbit"`
	SysID   zahl   `json:"id_star_system"`
	Typ     string `json:"type"`
	Name    string `json:"name"`
	Kurz    string `json:"nickname"`
	Anzeige string `json:"displayname"`
	System  string `json:"star_system_name"`
	Planet  string `json:"planet_name"`
	Mond    string `json:"moon_name"`
	Station string `json:"space_station_name"`
	Aussen  string `json:"outpost_name"`
	Stadt   string `json:"city_name"`
	Da      *zahl  `json:"is_available_live"`
	Lade    zahl   `json:"is_auto_load"`
}

type uexWare struct {
	ID      zahl   `json:"id"`
	UUID    string `json:"uuid"`
	Name    string `json:"name"`
	Illegal zahl   `json:"is_illegal"`
}

type uexWeg struct {
	Von  zahl `json:"id_orbit_origin"`
	Nach zahl `json:"id_orbit_destination"`
	Gm   zahl `json:"distance"`
}

// uexFassung zählt hoch, wenn das Programm ein Feld der Listen von UEX neu auswertet. Ein Zwischenspeicher mit älterer
// Fassung wird einmal ganz neu geladen, statt bis zu einer Stunde ohne das Feld zu rechnen. Fassung 2: Kistengrößen (5.18.0).
const uexFassung = 2

type uexDaten struct {
	V                      int
	PreiseT, StammT, WegeT int64
	Preise                 []uexPreis
	Terminals              []uexTerminal
	Waren                  []uexWare
	Wege                   []uexWeg
}

type uexStore struct {
	mu     sync.Mutex
	path   string
	d      uexDaten
	guid   map[string]string
	laeuft bool
	alt    bool // Zwischenspeicher einer älteren Fassung: bei der nächsten Gelegenheit ganz neu laden
	fehler string
	sperre time.Time // nach einem Fehlschlag nicht sofort wieder fragen
	hol    func(string, any) error
	fertig func()
	wegMap map[[2]int]float64
}

func newUEXStore(path string) *uexStore {
	u := &uexStore{path: path, guid: map[string]string{}}
	u.hol = u.get
	if b, err := os.ReadFile(path); err == nil {
		if json.Unmarshal(b, &u.d) != nil {
			u.d = uexDaten{}
		}
		u.alt = u.d.V < uexFassung
	}
	u.index()
	return u
}

func (u *uexStore) index() { // mit Sperre oder vor dem Start
	// Den Namen zur Kennung aus dem Spielprotokoll liefert die mitgelieferte Tabelle, denn UEX führt derzeit keine
	// Kennungen. Kennt UEX die Ware, gilt seine Schreibweise, damit Vorgang und Preis zusammenfinden.
	u.guid = map[string]string{}
	namen := map[string]string{}
	for _, w := range u.d.Waren {
		namen[warenSchluessel(w.Name)] = w.Name
	}
	for g, n := range warenTabelle() {
		if x := namen[warenSchluessel(n)]; x != "" {
			n = x
		}
		u.guid[g] = n
	}
	for _, w := range u.d.Waren {
		if w.UUID != "" {
			u.guid[strings.ToLower(w.UUID)] = w.Name
		}
	}
	u.wegMap = make(map[[2]int]float64, 2*len(u.d.Wege))
	for _, w := range u.d.Wege {
		k := [2]int{int(w.Von), int(w.Nach)}
		u.wegMap[k] = float64(w.Gm)
		r := [2]int{k[1], k[0]}
		if _, da := u.wegMap[r]; !da {
			u.wegMap[r] = float64(w.Gm)
		}
	}
}

// warenTabelle liest die Namen der Handelswaren aus den Spieldaten (werkzeug/daten_bauen.py).
var warenTabelle = sync.OnceValue(func() map[string]string {
	var raw struct {
		D map[string]string `json:"d"`
	}
	if b, err := assets.ReadFile("assets/daten/waren.json"); err == nil {
		json.Unmarshal(b, &raw)
	}
	return raw.D
})

func warenSchluessel(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= 'a' && r <= 'z' || r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, strings.ToLower(s))
}

func (u *uexStore) wareName(guid string) string {
	u.mu.Lock()
	defer u.mu.Unlock()
	return u.guid[strings.ToLower(guid)]
}

// namenNachtragen ersetzt Kennungen durch Namen, sobald die Warenliste da ist.
func (u *uexStore) namenNachtragen(buecher map[string]*buch) int {
	n := 0
	for _, b := range buecher {
		for _, v := range b.Vorgaenge {
			if v.GUID == "" || !strings.HasPrefix(v.Ware, "Ware ") {
				continue
			}
			if name := u.wareName(v.GUID); name != "" {
				for _, x := range b.Buchungen {
					if x.Ref == v.ID {
						x.Zweck = strings.Replace(x.Zweck, v.Ware, name, 1)
					}
				}
				v.Ware = name
				n++
			}
		}
	}
	return n
}

var uexHTTP = &http.Client{Timeout: 45 * time.Second}

func (u *uexStore) get(pfad string, ziel any) error {
	req, err := http.NewRequestWithContext(context.Background(), http.MethodGet, uexURL+pfad, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "SC-Cockpit/"+version)
	resp, err := uexHTTP.Do(req)
	if err != nil {
		return errors.New("UEX ist nicht erreichbar.")
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("UEX antwortet mit Fehler %d.", resp.StatusCode)
	}
	var j struct {
		Status string          `json:"status"`
		Data   json.RawMessage `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 64<<20)).Decode(&j); err != nil || j.Status != "ok" || json.Unmarshal(j.Data, ziel) != nil {
		return errors.New("Die Antwort von UEX ist unlesbar.")
	}
	return nil
}

// auffrischen lädt im Hintergrund, was zu alt ist.
func (u *uexStore) auffrischen(now time.Time) {
	u.mu.Lock()
	defer u.mu.Unlock()
	t := now.UnixMilli()
	const std = int64(3600000)
	pr, st, we := t-u.d.PreiseT > std || u.alt, t-u.d.StammT > 24*std || u.alt, t-u.d.WegeT > 7*24*std
	if u.laeuft || now.Before(u.sperre) || !(pr || st || we) {
		return
	}
	u.laeuft = true
	go func() {
		neu, err := u.laden(pr, st, we, t)
		u.mu.Lock()
		u.laeuft = false
		u.d = neu
		u.index()
		if err != nil {
			u.fehler, u.sperre = err.Error(), time.Now().Add(2*time.Minute)
			log.Printf("Handelspreise: %v", err)
		} else {
			u.fehler, u.alt = "", false
		}
		b, _ := json.Marshal(u.d)
		u.mu.Unlock()
		if err := os.WriteFile(u.path+".neu", b, 0o644); err == nil {
			os.Rename(u.path+".neu", u.path)
		}
		if u.fertig != nil {
			u.fertig()
		}
	}()
}

func (u *uexStore) laden(pr, st, we bool, t int64) (uexDaten, error) {
	u.mu.Lock()
	d := u.d
	u.mu.Unlock()
	if st {
		var te []uexTerminal
		var wa []uexWare
		if err := u.hol("terminals?type=commodity", &te); err != nil {
			return d, err
		}
		if err := u.hol("commodities", &wa); err != nil {
			return d, err
		}
		if len(te) > 0 && len(wa) > 0 {
			d.Terminals, d.Waren, d.StammT = te, wa, t
		}
	}
	if pr {
		var p []uexPreis
		if err := u.hol("commodities_prices_all", &p); err != nil {
			return d, err
		}
		if len(p) == 0 {
			return d, errors.New("Die Antwort von UEX ist unlesbar.")
		}
		d.Preise, d.PreiseT = p, t
		if st {
			d.V = uexFassung
		}
	}
	if we {
		sys := map[int]bool{}
		for _, x := range d.Terminals {
			if x.SysID > 0 && x.da() {
				sys[int(x.SysID)] = true
			}
		}
		var alle []uexWeg
		for a := range sys {
			for b := range sys {
				var w []uexWeg
				if err := u.hol(fmt.Sprintf("orbits_distances?id_star_system_origin=%d&id_star_system_destination=%d", a, b), &w); err != nil {
					// Ohne Entfernungen gibt es nur keine Zeitschätzung, die Preise gelten trotzdem.
					log.Printf("Entfernungen von UEX: %v", err)
					continue
				}
				alle = append(alle, w...)
			}
		}
		d.WegeT = t
		if len(alle) > 0 {
			d.Wege = alle
		} else {
			d.WegeT = t - 7*24*3600000 + 3600000 // in einer Stunde noch einmal
		}
	}
	return d, nil
}

func (t *uexTerminal) da() bool { return t.Da == nil || *t.Da != 0 }

func (t *uexTerminal) titel() string {
	for _, s := range []string{t.Station, t.Stadt, t.Aussen, t.Anzeige, t.Kurz, t.Name} {
		if s != "" {
			return s
		}
	}
	return "?"
}

// ---------------------------------------------------------------- Handelspotenzial

type routenFilter struct {
	Schiff   string   `json:"schiff"`
	SCU      float64  `json:"scu"`      // 0 = Frachtraum des Schiffs
	Budget   int64    `json:"budget"`   // 0 = Kontostand
	OhneGeld bool     `json:"ohneGeld"` // Budget nicht beachten
	Reserve  int64    `json:"reserve"`  // so viel bleibt auf dem Konto
	Ab       string   `json:"ab"`       // hier | system | alle
	Systeme  []string `json:"systeme"`  // erlaubte Systeme am Ziel, leer = alle
	Lager    bool     `json:"lager"`    // Lagerbestand ignorieren
	Bedarf   bool     `json:"bedarf"`   // Nachfrage ignorieren
	Illegal  bool     `json:"illegal"`  // auch verbotene Ware
	Sort     string   `json:"sort"`     // gewinn | stunde | rendite | invest | weg
	Lade     float64  `json:"lade"`     // Be- und Entladen in Minuten, je Ladung (ohne Rückfracht also je Rundreise)
	Rueck    bool     `json:"rueck"`    // Rückfracht einrechnen
	Lern     bool     `json:"lern"`     // gemessene Dauer aus dem eigenen Kassenbuch statt der Schätzung
	Auto     bool     `json:"auto"`     // nur Orte, die laut UEX von selbst be- und entladen
	Frei     bool     `json:"frei"`     // keine Orte auf Planeten und Monden
	Ohne     []string `json:"ohne"`     // ausgeschlossene Orte, je „Name|System“
	Alter    float64  `json:"alter"`    // Preise höchstens so viele Stunden alt, 0 = egal
	Kiste    int      `json:"kiste"`    // nur Kisten ab dieser Größe in SCU, 0 = egal
}

// uexTempo ist das Durchschnittstempo in km/s, mit dem die UEX-Website ihre Spalte ETA rechnet, für jedes Schiff gleich
// (Stand 22.12.2026, steht dort im Tooltip). Die UEX-Schnittstelle liefert keine Zeiten, nur Entfernungen.
const uexTempo = 115797

// antrieb beschreibt den Quantumantrieb eines Schiffs ab Werk: Höchsttempo in km/s, Beschleunigung am Anfang und am Ende in km/s².
type antrieb struct{ v, a1, a2 float64 }

// sekunden gibt die Dauer eines Quantumsprungs über km Kilometer an. Die Beschleunigung steigt gleichmäßig von a1 auf a2,
// gebremst wird spiegelbildlich. Bei 10 Gm kommt für alle Antriebe die Zeit heraus, die der Datensatz nennt (TravelTime10GM).
func (q antrieb) sekunden(km float64) float64 {
	if q.v <= 0 || km <= 0 {
		return 0
	}
	if q.a1 <= 0 || q.a2 <= 0 {
		return km / q.v
	}
	voll := 2 * q.v / (q.a1 + q.a2) // so lange dauert es bis zum Höchsttempo
	weg := func(t float64) float64 { return q.a1*t*t/2 + (q.a2-q.a1)/voll*t*t*t/6 }
	if rest := km - 2*weg(voll); rest >= 0 {
		return 2*voll + rest/q.v
	}
	lo, hi := 0.0, voll // zu kurz für das Höchsttempo
	for range 50 {
		if m := (lo + hi) / 2; 2*weg(m) < km {
			lo = m
		} else {
			hi = m
		}
	}
	return 2 * hi
}

type route struct {
	Ware     string       `json:"ware"`
	Von      string       `json:"von"`
	VonSys   string       `json:"vonSys"`
	VonTerm  string       `json:"vonTerm"`
	Nach     string       `json:"nach"`
	NachSys  string       `json:"nachSys"`
	NachTerm string       `json:"nachTerm"`
	Kauf     float64      `json:"kauf"`    // je SCU
	Verkauf  float64      `json:"verkauf"` // je SCU
	SCU      float64      `json:"scu"`
	Invest   int64        `json:"invest"`
	Erloes   int64        `json:"erloes"`
	Gewinn   int64        `json:"gewinn"` // nur die Hinfracht
	Summe    int64        `json:"summe"`  // Gewinn der Rundreise: Hinfracht und Rückfracht
	Rendite  float64      `json:"rendite"`
	Gm       *float64     `json:"gm"`
	Flug     *float64     `json:"flug"`     // Quantumflug in Minuten, hin und zurück
	Minuten  *float64     `json:"minuten"`  // die ganze Rundreise: Hin und Zurueck
	Hin      *float64     `json:"hin"`      // beladen hin, mit Be- und Entladen
	HinN     int          `json:"hinN"`     // so viele eigene Durchgänge stecken in Hin, 0 = geschätzt
	Zurueck  *float64     `json:"zurueck"`  // leer zurück nur der Flug, mit Rückfracht wie Hin
	ZurueckN int          `json:"zurueckN"` // wie HinN
	Eta      *float64     `json:"eta"`      // die ETA der UEX-Website in Minuten, einfache Strecke
	Schnitt  bool         `json:"schnitt"`  // Schiff unbekannt: Flug mit dem Durchschnittstempo von UEX gerechnet
	Stunde   *int64       `json:"stunde"`   // Summe je Stunde Rundreise
	Lager    float64      `json:"lager"`
	Bedarf   float64      `json:"bedarf"`
	Voll     bool         `json:"voll"` // Ziel nimmt laut letzter Meldung nichts mehr an
	Leer     bool         `json:"leer"` // Start hat laut letzter Meldung nichts mehr
	Illegal  bool         `json:"illegal"`
	Grenze   string       `json:"grenze"`   // was die Menge begrenzt: raum | geld | lager | bedarf | kiste
	Kiste    int          `json:"kiste"`    // größte Kiste in SCU, die beide Orte handeln (mit Filter: unter den zugelassenen Größen), 0 = unbekannt
	KisteVon int          `json:"kisteVon"` // größte Kiste, die der Einkaufsort anbietet
	VonAuto  bool         `json:"vonAuto"`  // Einkaufsort belädt laut UEX von selbst
	NachAuto bool         `json:"nachAuto"` // Verkaufsort entlädt laut UEX von selbst
	T        int64        `json:"t"`        // die ältere der beiden Meldungen
	Rueck    *rueckfracht `json:"rueck,omitempty"`
}

// rueckfracht ist die Ladung für den Rückweg einer Route: gekauft am Zielort, verkauft am Startort.
type rueckfracht struct {
	Ware     string  `json:"ware"`
	VonTerm  string  `json:"vonTerm"`
	NachTerm string  `json:"nachTerm"`
	Kauf     float64 `json:"kauf"`
	Verkauf  float64 `json:"verkauf"`
	SCU      float64 `json:"scu"`
	Invest   int64   `json:"invest"`
	Erloes   int64   `json:"erloes"`
	Gewinn   int64   `json:"gewinn"`
	Lager    float64 `json:"lager"`
	Bedarf   float64 `json:"bedarf"`
	Voll     bool    `json:"voll"`
	Leer     bool    `json:"leer"`
	Illegal  bool    `json:"illegal"`
	Grenze   string  `json:"grenze"`
	Kiste    int     `json:"kiste"`
	KisteVon int     `json:"kisteVon"`
	T        int64   `json:"t"`
}

// terminalsAn findet die Handelsterminals am Standort: erst am genauen Ort, sonst auf dem Mond oder Planeten.
func (d *uexDaten) terminalsAn(hier []string) (ids map[int]bool, genau bool) {
	ids = map[int]bool{}
	for i := len(hier) - 1; i >= 1; i-- { // hier[0] ist das System
		n := norm(hier[i])
		if len(n) < 3 {
			continue
		}
		weit := false
		for j := range d.Terminals {
			t := &d.Terminals[j]
			if !t.da() {
				continue
			}
			for _, s := range []string{t.Station, t.Stadt, t.Aussen, t.Anzeige, t.Kurz, t.Name} {
				if m := norm(s); m != "" && (m == n || len(n) >= 6 && strings.Contains(m, n)) {
					ids[int(t.ID)] = true
				}
			}
			if !ids[int(t.ID)] && (norm(t.Mond) == n || norm(t.Planet) == n && t.Mond == "") {
				ids[int(t.ID)] = true
				weit = true
			}
		}
		if len(ids) > 0 {
			return ids, !weit
		}
	}
	return ids, false
}

func (d *uexDaten) systeme() []string {
	m := map[string]bool{}
	for i := range d.Terminals {
		if t := &d.Terminals[i]; t.System != "" && t.da() {
			m[t.System] = true
		}
	}
	out := make([]string, 0, len(m))
	for s := range m {
		out = append(out, s)
	}
	sort.Strings(out)
	return out
}

// ort ist der Schlüssel eines Handelsorts: Name und System. Mehrere Terminals am selben Ort teilen ihn.
func (t *uexTerminal) ort() string { return norm(t.titel()) + "|" + norm(t.System) }

// gemeinsam nennt die Kistengrößen ab der Mindestgröße, die Einkauf und Verkauf beide handeln. Nennt UEX nur zu einer
// Seite Größen, gelten diese. da ist falsch, wenn UEX zu keiner Seite Größen nennt.
func gemeinsam(kauf, verkauf kisten, ab int) (k kisten, da bool) {
	switch {
	case len(kauf) == 0 && len(verkauf) == 0:
		return nil, false
	case len(kauf) == 0:
		kauf = verkauf
	case len(verkauf) == 0:
		verkauf = kauf
	}
	for _, g := range kauf {
		if g >= ab && slices.Contains(verkauf, g) {
			k = append(k, g)
		}
	}
	return k, true
}

// packen rundet eine Menge auf das ab, was sich aus ganzen Kisten dieser Größen (aufsteigend) zusammenstellen lässt.
func packen(n float64, k kisten) float64 {
	m := int(math.Floor(n + 1e-9))
	if m < 1 || len(k) == 0 {
		return 0
	}
	teilt := true // die kleinste Kiste teilt alle anderen: jedes Vielfache von ihr geht
	g := k[0]
	for _, x := range k {
		teilt = teilt && x%k[0] == 0
		for a, b := g, x; ; a, b = b, a%b {
			if b == 0 {
				g = a
				break
			}
		}
	}
	if teilt {
		return float64(m / k[0] * k[0])
	}
	// Sonst (etwa 16 und 24): Vielfache des größten gemeinsamen Teilers, soweit sie sich aus den Größen bilden lassen.
	// Über 1024 Einheiten geht jedes Vielfache, weil keine Kiste mehr als 32 Einheiten des Teilers misst.
	e := m / g
	if e > 1024 && k[len(k)-1]/g <= 32 {
		return float64(e * g)
	}
	e = min(e, 1<<16)
	geht := make([]bool, e+1)
	geht[0] = true
	beste := 0
	for i := 1; i <= e; i++ {
		for _, x := range k {
			if s := x / g; s <= i && geht[i-s] {
				geht[i], beste = true, i
				break
			}
		}
	}
	return float64(beste * g)
}

func median(v []float64) float64 {
	if len(v) == 0 {
		return 0
	}
	s := append([]float64(nil), v...)
	sort.Float64s(s)
	if m := len(s) / 2; len(s)%2 == 0 {
		return (s[m-1] + s[m]) / 2
	} else {
		return s[m]
	}
}

func (h *handel) routen(f routenFilter) map[string]any {
	now := h.jetzt()
	h.mu.Lock()
	an := !h.d.UEXAus
	b := h.buch()
	ort, ortAlt := h.standort(b, now)
	hier := append([]string(nil), ort...)
	stand, bekannt := b.Stand, b.Start > 0
	klasse := h.schiffKlasse(f.Schiff)
	raum, qt := float64(h.fracht[klasse]), h.antrieb[klasse]
	type offen struct {
		id   int64
		ware string
		guid string
		scu  float64
		k    int64
	}
	var fracht []offen
	for _, v := range b.Vorgaenge {
		if r := v.rest(); r > 0 && !v.istPlan() {
			fracht = append(fracht, offen{v.ID, v.Ware, v.GUID, r, v.Kosten - v.anteil(v.SCU-r)})
		}
	}
	// Eigene Durchgänge mit dem gewählten Schiff: Ihre gemessene Dauer ersetzt weiter unten die Schätzung.
	var eigene []fahrt
	if f.Lern {
		namen := map[string]bool{"": f.Schiff == ""}
		if f.Schiff != "" {
			namen[norm(h.schiffName(f.Schiff))], namen[norm(prettyClass(f.Schiff))] = true, true
		}
		for _, x := range b.fahrten() {
			if namen[norm(x.schiff)] {
				eigene = append(eigene, x)
			}
		}
	}
	h.mu.Unlock()
	if an {
		h.uex.auffrischen(now)
	}
	h.uex.mu.Lock()
	defer h.uex.mu.Unlock()
	u := h.uex
	out := map[string]any{"an": an, "stand": u.d.PreiseT, "laedt": u.laeuft, "fehler": u.fehler, "ort": hier, "ortAlt": ortAlt, "routen": []route{}, "systeme": u.d.systeme(), "fracht": []any{}}
	if f.SCU > 0 {
		raum = f.SCU
	}
	if math.IsNaN(f.Lade) || f.Lade < 1 || f.Lade > 240 {
		f.Lade = 10
	}
	if math.IsNaN(f.Alter) || f.Alter < 0 {
		f.Alter = 0
	}
	reserve := float64(min(max(f.Reserve, 0), maxAUEC))
	// geld nennt, was für einen Einkauf bereitsteht. plus ist, was die Rundreise bis dahin schon eingebracht hat.
	// Ein festes Budget gilt je Einkauf; die Mindestreserve bleibt in jedem Fall auf dem Konto, solange der Kontostand bekannt ist.
	geld := func(plus float64) float64 {
		g := float64(stand) - reserve + plus
		if f.Budget > 0 && (!bekannt || reserve == 0 || float64(f.Budget) < g) {
			g = float64(f.Budget)
		}
		return math.Max(0, g)
	}
	budget := geld(0)
	mitGeld := !f.OhneGeld && (f.Budget > 0 || bekannt)
	out["raum"], out["budget"], out["mitGeld"], out["reserve"] = raum, int64(budget), mitGeld, int64(reserve)
	term := make(map[int]*uexTerminal, len(u.d.Terminals))
	platz := make(map[int]string, len(u.d.Terminals)) // Terminal -> Ort
	namen := map[string][2]string{}
	for i := range u.d.Terminals {
		if t := &u.d.Terminals[i]; t.da() {
			term[int(t.ID)], platz[int(t.ID)] = t, t.ort()
			namen[t.ort()] = [2]string{t.titel(), t.System}
		}
	}
	orte := make([]map[string]string, 0, len(namen))
	for _, n := range namen {
		orte = append(orte, map[string]string{"n": n[0], "s": n[1]})
	}
	sort.Slice(orte, func(i, j int) bool {
		if orte[i]["s"] != orte[j]["s"] {
			return orte[i]["s"] < orte[j]["s"]
		}
		return strings.ToLower(orte[i]["n"]) < strings.ToLower(orte[j]["n"])
	})
	out["orte"] = orte
	verboten := map[int]bool{}
	guid := map[int]string{}
	for _, w := range u.d.Waren {
		verboten[int(w.ID)] = w.Illegal != 0
		guid[int(w.ID)] = strings.ToLower(w.UUID)
	}
	erlaubt := map[string]bool{}
	for _, s := range f.Systeme {
		erlaubt[norm(s)] = true
	}
	// Filter, die am Ort hängen, gelten für Einkauf und Verkauf, auch für die Rückfracht und für Fracht an Bord.
	gesperrt := map[string]bool{}
	for i, s := range f.Ohne {
		if i >= 200 {
			break
		}
		name, sys, _ := strings.Cut(s, "|")
		gesperrt[norm(name)+"|"+norm(sys)] = true
	}
	zulaessig := func(t *uexTerminal) bool {
		if f.Auto && t.Lade == 0 || f.Frei && t.Station == "" && (t.Planet != "" || t.Mond != "") {
			return false
		}
		return !gesperrt[platz[int(t.ID)]] && !gesperrt[norm(t.titel())+"|"]
	}
	ab := 0.0 // älteste Meldung, die noch zählt
	if f.Alter > 0 {
		ab = float64(now.Unix()) - f.Alter*3600
	}
	frisch := func(p *uexPreis) bool { return ab == 0 || float64(p.T) >= ab }
	hierIDs, genau := u.d.terminalsAn(hier)
	out["amOrt"], out["genau"] = len(hierIDs), genau
	meter := func(a, z *uexTerminal) (float64, bool) {
		if a.Orbit != 0 && a.Orbit == z.Orbit {
			return 0, true
		}
		g, ok := u.wegMap[[2]int{int(a.Orbit), int(z.Orbit)}]
		return g, ok
	}
	ziele := map[int][]*uexPreis{}               // Ware -> Abnehmer, die zu allen Filtern passen
	abnehmer := map[string]map[int][]*uexPreis{} // Ort -> Ware -> Abnehmer, für die Rückfracht: der Systemfilter gilt dort nicht
	angebote := map[string][]*uexPreis{}         // Ort -> Angebote, für die Rückfracht
	for i := range u.d.Preise {
		p := &u.d.Preise[i]
		t := term[int(p.Terminal)]
		if t == nil || !zulaessig(t) || !frisch(p) {
			continue
		}
		w, o := int(p.Ware), platz[int(p.Terminal)]
		if p.Verkauf > 0 {
			if len(erlaubt) == 0 || erlaubt[norm(t.System)] {
				ziele[w] = append(ziele[w], p)
			}
			if f.Rueck {
				if abnehmer[o] == nil {
					abnehmer[o] = map[int][]*uexPreis{}
				}
				abnehmer[o][w] = append(abnehmer[o][w], p)
			}
		}
		if p.Kauf > 0 && f.Rueck && (!verboten[w] || f.Illegal) {
			angebote[o] = append(angebote[o], p)
		}
	}
	// gepackt merkt sich, was packen schon gerechnet hat: Dieselbe Menge mit denselben Kisten kommt tausendfach vor.
	merk := map[[2]uint64]float64{}
	gepackt := func(n float64, k kisten) float64 {
		key := [2]uint64{0, uint64(math.Floor(n + 1e-9))}
		for _, g := range k {
			if g > 63 {
				return packen(n, k)
			}
			key[0] |= 1 << g
		}
		m, da := merk[key]
		if !da {
			m = packen(n, k)
			merk[key] = m
		}
		return m
	}
	groesste := func(k kisten) int {
		if len(k) == 0 {
			return 0
		}
		return k[len(k)-1]
	}
	// menge rechnet, wie viel sich bei p kaufen und bei z verkaufen lässt, was die Menge begrenzt und welche Kiste die
	// größte ist, die beide Orte handeln. Die Menge ist immer aus ganzen Kisten dieser Größen zusammensetzbar.
	menge := func(p, z *uexPreis, geld float64) (n float64, grenze string, kiste int) {
		n, grenze = raum, "raum"
		if !f.Lager && p.Lager > 0 && float64(p.Lager) < n {
			n, grenze = float64(p.Lager), "lager"
		}
		if !f.Bedarf && z.Bedarf > 0 && float64(z.Bedarf) < n {
			n, grenze = float64(z.Bedarf), "bedarf"
		}
		if mitGeld && geld/float64(p.Kauf) < n {
			n, grenze = geld/float64(p.Kauf), "geld"
		}
		n = math.Floor(n)
		k, da := gemeinsam(p.Kisten, z.Kisten, f.Kiste)
		if !da {
			if f.Kiste > 0 { // ohne Angabe lässt sich die Mindestgröße nicht zusagen
				n = 0
			}
			return n, grenze, 0
		}
		if m := gepackt(n, k); m < n {
			n, grenze = m, "kiste"
		}
		return n, grenze, groesste(k)
	}
	// rueck sucht die Ladung für den Rückweg, die am meisten einbringt: gekauft am Ort von, verkauft am Ort nach.
	rueck := func(von, nach string, geld float64) *rueckfracht {
		var beste *rueckfracht
		for _, p := range angebote[von] {
			leer := p.StKauf == 1 || p.Lager <= 0 && p.StKauf == 0
			if leer && !f.Lager {
				continue
			}
			for _, z := range abnehmer[nach][int(p.Ware)] {
				voll := z.StVerk == 7 || z.Bedarf <= 0 && z.StVerk == 0
				if z.Verkauf <= p.Kauf || voll && !f.Bedarf {
					continue
				}
				n, grenze, kiste := menge(p, z, geld)
				if n < 1 {
					continue
				}
				x := rueckfracht{Ware: p.Name, VonTerm: term[int(p.Terminal)].Name, NachTerm: term[int(z.Terminal)].Name, Kauf: float64(p.Kauf), Verkauf: float64(z.Verkauf), SCU: n,
					Invest: int64(math.Ceil(n * float64(p.Kauf))), Erloes: int64(math.Floor(n * float64(z.Verkauf))), Lager: float64(p.Lager), Bedarf: float64(z.Bedarf), Voll: voll, Leer: leer,
					Illegal: verboten[int(p.Ware)], Grenze: grenze, Kiste: kiste, KisteVon: groesste(p.Kisten), T: int64(min(p.T, z.T)) * 1000}
				x.Gewinn = x.Erloes - x.Invest
				if x.Gewinn > 0 && (beste == nil || x.Gewinn > beste.Gewinn) {
					beste = &x
				}
			}
		}
		return beste
	}
	// Gemessene Dauer je Strecke. Der Ort aus dem Kassenbuch muss genau einem Handelsort von UEX entsprechen.
	ortZu := map[string]string{}
	finde := func(name string) string {
		k, da := ortZu[name]
		if !da {
			if ids, genau := u.d.terminalsAn([]string{"", name}); genau {
				for id := range ids {
					if o := platz[id]; k == "" {
						k = o
					} else if k != o { // der Name passt zu mehreren Orten
						k = ""
						break
					}
				}
			}
			ortZu[name] = k
		}
		return k
	}
	gemessen := map[[2]string][]float64{}
	for _, x := range eigene {
		if a, z := finde(x.von), finde(x.nach); a != "" && z != "" && a != z {
			gemessen[[2]string{a, z}] = append(gemessen[[2]string{a, z}], float64(x.t1-x.t0)/60000)
		}
	}
	dauerVon := func(a, z string) (minuten float64, n int, ok bool) {
		d := gemessen[[2]string{a, z}]
		if len(d) < fahrtAb {
			return 0, 0, false
		}
		return median(d[max(0, len(d)-fahrtFenster):]), len(d), true
	}
	// besser vergleicht zwei Routen nach der gewählten Sortierung. Gewinn und Verdienst je Stunde gelten für die ganze Rundreise.
	wert := func(r *route) float64 {
		switch f.Sort {
		case "stunde":
			if r.Stunde == nil {
				return math.Inf(-1)
			}
			return float64(*r.Stunde)
		case "rendite":
			return r.Rendite
		case "invest":
			return -float64(r.Invest)
		case "weg":
			if r.Gm == nil {
				return math.Inf(-1)
			}
			return -*r.Gm
		}
		return float64(r.Summe)
	}
	besser := func(a, b *route) bool {
		if x, y := wert(a), wert(b); x != y {
			return x > y
		}
		return a.Summe > b.Summe
	}
	zehntel := func(v float64) *float64 { v = math.Round(v*10) / 10; return &v }
	var liste []route
	if raum > 0 {
		for i := range u.d.Preise {
			p := &u.d.Preise[i]
			von := term[int(p.Terminal)]
			if von == nil || p.Kauf <= 0 || verboten[int(p.Ware)] && !f.Illegal || !zulaessig(von) || !frisch(p) {
				continue
			}
			switch f.Ab {
			case "alle":
			case "system":
				if len(hier) > 0 && norm(von.System) != norm(hier[0]) {
					continue
				}
			default:
				if !hierIDs[int(p.Terminal)] {
					continue
				}
			}
			leer := p.StKauf == 1 || p.Lager <= 0 && p.StKauf == 0
			if leer && !f.Lager {
				continue
			}
			var best *route
			for _, z := range ziele[int(p.Ware)] {
				if z.Verkauf <= p.Kauf || z.Terminal == p.Terminal {
					continue
				}
				voll := z.StVerk == 7 || z.Bedarf <= 0 && z.StVerk == 0
				if voll && !f.Bedarf {
					continue
				}
				n, grenze, kiste := menge(p, z, budget)
				if n < 1 {
					continue
				}
				nach := term[int(z.Terminal)]
				r := route{Ware: p.Name, Von: von.titel(), VonSys: von.System, VonTerm: von.Name, Nach: nach.titel(), NachSys: nach.System, NachTerm: nach.Name, Kauf: float64(p.Kauf), Verkauf: float64(z.Verkauf), SCU: n,
					Invest: int64(math.Ceil(n * float64(p.Kauf))), Erloes: int64(math.Floor(n * float64(z.Verkauf))), Lager: float64(p.Lager), Bedarf: float64(z.Bedarf), Voll: voll, Leer: leer,
					Illegal: verboten[int(p.Ware)], Grenze: grenze, T: int64(min(p.T, z.T)) * 1000, Kiste: kiste, KisteVon: groesste(p.Kisten), VonAuto: von.Lade != 0, NachAuto: nach.Lade != 0}
				r.Gewinn = r.Erloes - r.Invest
				if r.Gewinn <= 0 {
					continue
				}
				r.Rendite = math.Round(float64(r.Gewinn)/float64(r.Invest)*1000) / 10
				// Der einfache Quantumflug, soweit Entfernung und Antrieb bekannt sind
				flug, flugDa := 0.0, false
				if g, ok := meter(von, nach); ok {
					r.Gm = &g
					eta := math.Round(g*1e6/uexTempo/60*100) / 100
					r.Eta = &eta
					switch {
					case qt.v > 0:
						flug, flugDa = qt.sekunden(g*1e6)/60, true
					case klasse == "":
						flug, flugDa, r.Schnitt = g*1e6/uexTempo/60, true, true
					}
				}
				// Dauer der Rundreise. Beladen zählt die eigene gemessene Dauer der Strecke, sonst Weg und Ladezeit. Der Weg ohne
				// Laden ist der Quantumflug; ist die Strecke (oder ihre Gegenrichtung) gemessen, dann die Messung abzüglich der
				// Ladezeit, denn in ihr stecken auch Start, Landung und Sprungpunkte. Leer zurück zählt nur der Weg.
				a, e := platz[int(p.Terminal)], platz[int(z.Terminal)]
				hin, hinN, hinDa := dauerVon(a, e)
				mit, mitN, mitDa := dauerVon(e, a) // beladen zurück
				weg, wegDa := flug, flugDa         // hin
				zur, zurDa := flug, flugDa         // leer zurück
				switch {
				case hinDa && mitDa:
					weg, zur, wegDa, zurDa = math.Max(flug, hin-f.Lade), math.Max(flug, mit-f.Lade), true, true
				case hinDa:
					weg, wegDa = math.Max(flug, hin-f.Lade), true
					zur, zurDa = weg, true
				case mitDa:
					zur, zurDa = math.Max(flug, mit-f.Lade), true
					weg, wegDa = zur, true
				}
				if !hinDa && wegDa {
					hin, hinDa = weg+f.Lade, true
				}
				if !mitDa && zurDa {
					mit, mitDa = zur+f.Lade, true
				}
				zurN := 0
				if f.Rueck && a != e {
					// Rückfracht kostet Zeit zum Laden. Sie zählt nur, wenn die Rundreise damit je Stunde mehr bringt.
					if x := rueck(e, a, geld(float64(r.Gewinn))); x != nil && (!(hinDa && zurDa && mitDa) || float64(r.Gewinn+x.Gewinn)/(hin+mit) > float64(r.Gewinn)/(hin+zur)) {
						r.Rueck, zur, zurN, zurDa = x, mit, mitN, mitDa
					}
				}
				r.Summe = r.Gewinn
				if r.Rueck != nil {
					r.Summe += r.Rueck.Gewinn
				}
				if flugDa {
					r.Flug = zehntel(2 * flug)
				}
				if hinDa {
					r.Hin, r.HinN = zehntel(hin), hinN
				}
				if zurDa {
					r.Zurueck, r.ZurueckN = zehntel(zur), zurN
				}
				if hinDa && zurDa {
					r.Minuten = zehntel(hin + zur)
					st := int64(math.Round(float64(r.Summe) / *r.Minuten * 60))
					r.Stunde = &st
				}
				if best == nil || besser(&r, best) {
					best = &r
				}
			}
			if best != nil {
				liste = append(liste, *best)
			}
		}
	}
	sort.SliceStable(liste, func(i, j int) bool { return besser(&liste[i], &liste[j]) })
	out["treffer"] = len(liste)
	if len(liste) > 60 {
		liste = liste[:60]
	}
	if liste != nil {
		out["routen"] = liste
	}
	// Für Fracht, die schon an Bord ist: wo bringt sie am meisten?
	fr := []map[string]any{}
	for _, o := range fracht {
		var ort []route
		for ware, l := range ziele {
			for _, z := range l {
				if o.guid != "" && guid[ware] != "" && o.guid != guid[ware] || (o.guid == "" || guid[ware] == "") && norm(z.Name) != norm(o.ware) {
					continue
				}
				voll := z.StVerk == 7 || z.Bedarf <= 0 && z.StVerk == 0
				if voll && !f.Bedarf {
					continue
				}
				n := o.scu
				if !f.Bedarf && z.Bedarf > 0 {
					n = math.Min(n, float64(z.Bedarf))
				}
				t := term[int(z.Terminal)]
				r := route{Ware: o.ware, Nach: t.titel(), NachSys: t.System, NachTerm: t.Name, Verkauf: float64(z.Verkauf), SCU: n, Bedarf: float64(z.Bedarf), Voll: voll, T: int64(z.T) * 1000, NachAuto: t.Lade != 0}
				r.Erloes = int64(math.Floor(n * r.Verkauf))
				r.Invest = int64(math.Round(float64(o.k) * n / o.scu))
				r.Gewinn = r.Erloes - r.Invest
				r.Summe = r.Gewinn
				ort = append(ort, r)
			}
		}
		sort.SliceStable(ort, func(i, j int) bool { return ort[i].Erloes > ort[j].Erloes })
		if len(ort) > 5 {
			ort = ort[:5]
		}
		fr = append(fr, map[string]any{"id": o.id, "ware": o.ware, "scu": o.scu, "ziele": ort})
	}
	out["fracht"] = fr
	return out
}

// preiseNeu sagt den Anzeigen, dass frische Preise da sind.
func (h *handel) preiseNeu() {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.uex.namenNachtragen(h.d.Buecher)
	h.touch()
}
