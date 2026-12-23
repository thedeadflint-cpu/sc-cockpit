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

type uexDaten struct {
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
	fehler string
	sperre time.Time // nach einem Fehlschlag nicht sofort wieder fragen
	hol    func(string, any) error
	fertig func()
	wegMap map[[2]int]float64
}

func newUEXStore(path string) *uexStore {
	u := &uexStore{path: path, guid: map[string]string{}}
	u.hol = u.get
	if b, err := os.ReadFile(path); err == nil && json.Unmarshal(b, &u.d) != nil {
		u.d = uexDaten{}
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
	pr, st, we := t-u.d.PreiseT > std, t-u.d.StammT > 24*std, t-u.d.WegeT > 7*24*std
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
			u.fehler = ""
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
	Ab       string   `json:"ab"`       // hier | system | alle
	Systeme  []string `json:"systeme"`  // erlaubte Systeme am Ziel, leer = alle
	Lager    bool     `json:"lager"`    // Lagerbestand ignorieren
	Bedarf   bool     `json:"bedarf"`   // Nachfrage ignorieren
	Illegal  bool     `json:"illegal"`  // auch verbotene Ware
	Sort     string   `json:"sort"`     // gewinn | stunde | rendite | invest | weg
	Lade     float64  `json:"lade"`     // Be- und Entladen in Minuten, zusammen für die ganze Rundreise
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
	Ware     string   `json:"ware"`
	Von      string   `json:"von"`
	VonSys   string   `json:"vonSys"`
	VonTerm  string   `json:"vonTerm"`
	Nach     string   `json:"nach"`
	NachSys  string   `json:"nachSys"`
	NachTerm string   `json:"nachTerm"`
	Kauf     float64  `json:"kauf"`    // je SCU
	Verkauf  float64  `json:"verkauf"` // je SCU
	SCU      float64  `json:"scu"`
	Invest   int64    `json:"invest"`
	Erloes   int64    `json:"erloes"`
	Gewinn   int64    `json:"gewinn"`
	Rendite  float64  `json:"rendite"`
	Gm       *float64 `json:"gm"`
	Flug     *float64 `json:"flug"`    // Quantumflug in Minuten, hin und zurück
	Minuten  *float64 `json:"minuten"` // Flug und Ladezeit zusammen
	Eta      *float64 `json:"eta"`     // die ETA der UEX-Website in Minuten, einfache Strecke
	Schnitt  bool     `json:"schnitt"` // Schiff unbekannt: Flug mit dem Durchschnittstempo von UEX gerechnet
	Stunde   *int64   `json:"stunde"`
	Lager    float64  `json:"lager"`
	Bedarf   float64  `json:"bedarf"`
	Voll     bool     `json:"voll"` // Ziel nimmt laut letzter Meldung nichts mehr an
	Leer     bool     `json:"leer"` // Start hat laut letzter Meldung nichts mehr
	Illegal  bool     `json:"illegal"`
	Grenze   string   `json:"grenze"` // was die Menge begrenzt: raum | geld | lager | bedarf
	T        int64    `json:"t"`      // die ältere der beiden Meldungen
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
	budget := float64(f.Budget)
	if budget <= 0 {
		budget = float64(stand)
	}
	mitGeld := !f.OhneGeld && (f.Budget > 0 || bekannt)
	out["raum"], out["budget"], out["mitGeld"] = raum, int64(budget), mitGeld
	term := make(map[int]*uexTerminal, len(u.d.Terminals))
	for i := range u.d.Terminals {
		if t := &u.d.Terminals[i]; t.da() {
			term[int(t.ID)] = t
		}
	}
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
	hierIDs, genau := u.d.terminalsAn(hier)
	out["amOrt"], out["genau"] = len(hierIDs), genau
	meter := func(a, z *uexTerminal) (float64, bool) {
		if a.Orbit != 0 && a.Orbit == z.Orbit {
			return 0, true
		}
		g, ok := u.wegMap[[2]int{int(a.Orbit), int(z.Orbit)}]
		return g, ok
	}
	ziele := map[int][]*uexPreis{}
	for i := range u.d.Preise {
		p := &u.d.Preise[i]
		if t := term[int(p.Terminal)]; t != nil && p.Verkauf > 0 && (len(erlaubt) == 0 || erlaubt[norm(t.System)]) {
			ziele[int(p.Ware)] = append(ziele[int(p.Ware)], p)
		}
	}
	// besser vergleicht zwei Routen nach der gewählten Sortierung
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
		return float64(r.Gewinn)
	}
	besser := func(a, b *route) bool {
		if x, y := wert(a), wert(b); x != y {
			return x > y
		}
		return a.Gewinn > b.Gewinn
	}
	var liste []route
	if raum > 0 {
		for i := range u.d.Preise {
			p := &u.d.Preise[i]
			von := term[int(p.Terminal)]
			if von == nil || p.Kauf <= 0 || verboten[int(p.Ware)] && !f.Illegal {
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
				n, grenze := raum, "raum"
				if !f.Lager && p.Lager > 0 && float64(p.Lager) < n {
					n, grenze = float64(p.Lager), "lager"
				}
				if !f.Bedarf && z.Bedarf > 0 && float64(z.Bedarf) < n {
					n, grenze = float64(z.Bedarf), "bedarf"
				}
				if mitGeld && budget/float64(p.Kauf) < n {
					n, grenze = budget/float64(p.Kauf), "geld"
				}
				n = math.Floor(n)
				if n < 1 {
					continue
				}
				nach := term[int(z.Terminal)]
				r := route{Ware: p.Name, Von: von.titel(), VonSys: von.System, VonTerm: von.Name, Nach: nach.titel(), NachSys: nach.System, NachTerm: nach.Name, Kauf: float64(p.Kauf), Verkauf: float64(z.Verkauf), SCU: n,
					Invest: int64(math.Ceil(n * float64(p.Kauf))), Erloes: int64(math.Floor(n * float64(z.Verkauf))), Lager: float64(p.Lager), Bedarf: float64(z.Bedarf), Voll: voll, Leer: leer,
					Illegal: verboten[int(p.Ware)], Grenze: grenze, T: int64(min(p.T, z.T)) * 1000}
				r.Gewinn = r.Erloes - r.Invest
				if r.Gewinn <= 0 {
					continue
				}
				r.Rendite = math.Round(float64(r.Gewinn)/float64(r.Invest)*1000) / 10
				if g, ok := meter(von, nach); ok {
					r.Gm = &g
					eta := math.Round(g*1e6/uexTempo/60*100) / 100
					r.Eta = &eta
					fl := 0.0 // hin und zurück
					switch {
					case qt.v > 0:
						fl = 2 * qt.sekunden(g*1e6) / 60
					case klasse == "":
						fl, r.Schnitt = 2*g*1e6/uexTempo/60, true
					}
					if qt.v > 0 || r.Schnitt {
						m := math.Round((f.Lade+fl)*10) / 10
						fl = math.Round(fl*10) / 10
						st := int64(math.Round(float64(r.Gewinn) / m * 60))
						r.Flug, r.Minuten, r.Stunde = &fl, &m, &st
					}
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
				r := route{Ware: o.ware, Nach: t.titel(), NachSys: t.System, NachTerm: t.Name, Verkauf: float64(z.Verkauf), SCU: n, Bedarf: float64(z.Bedarf), Voll: voll, T: int64(z.T) * 1000}
				r.Erloes = int64(math.Floor(n * r.Verkauf))
				r.Invest = int64(math.Round(float64(o.k) * n / o.scu))
				r.Gewinn = r.Erloes - r.Invest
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
