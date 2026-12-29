package main

// Inventar: Blueprints und die eigene Schiffsliste. Die Telemetrie liefert beides nicht.
//
// Blueprints nennt das Spiel nur einmal, als Meldung in der Game.log („Received Blueprint: …“). Das Programm liest
// deshalb die laufende Datei mit (inventar_log.go) und einmalig die alten Protokolle im Ordner logbackups.
// Was nie gemeldet wurde (Blueprints ab Werk, Sitzungen an einem anderen PC), lässt sich von Hand nachtragen.
//
// Die Schiffsliste des Spiels ist nicht auslesbar. Das Programm führt deshalb eine eigene: jedes Fahrzeug, das der
// Spieler selbst gesteuert hat, mit dem Ort, an dem er zuletzt darin saß. Die Game.log steuert bei, ob es seither
// zerstört wurde. Was fehlt oder nicht stimmt, lässt sich von Hand eintragen und ändern.
//
// Die Daten liegen in inventar.json neben dem Programm, je Spielkanal (LIVE, PTU …) getrennt. Geändert wird nur
// hier; die Anzeigen schicken einzelne Aufträge, wie beim Kassenbuch.

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
)

type bauplan struct {
	Name string `json:"n"`
	T    int64  `json:"t,omitempty"`    // wann das Spiel ihn gemeldet hat (früheste bekannte Meldung)
	Hand bool   `json:"hand,omitempty"` // von Hand eingetragen
}

type flottenSchiff struct {
	ID     int64    `json:"id"`
	Cls    string   `json:"cls,omitempty"` // Klasse laut Spiel; leer bei freien Handeinträgen
	Name   string   `json:"name"`
	Ort    []string `json:"ort,omitempty"`    // letzter bekannter Ort, außen zuerst
	T      int64    `json:"t,omitempty"`      // wann der Ort zuletzt gesehen oder eingetragen wurde
	Seit   int64    `json:"seit,omitempty"`   // wann der Spieler zuletzt eingestiegen ist
	Stand  string   `json:"stand,omitempty"`  // gelandet, flug (zuletzt im Flug gesehen), hand; leer: Ort unbekannt
	Kaputt int64    `json:"kaputt,omitempty"` // laut Game.log zerstört oder kampfunfähig: Zeitpunkt
	Stufe  int      `json:"stufe,omitempty"`  // 1 kampfunfähig, 2 zerstört
	Grund  string   `json:"grund,omitempty"`  // Combat, Collision, SelfDestruct …
	EID    string   `json:"eid,omitempty"`    // Kennung im Spiel, soweit die Game.log sie genannt hat
	Hand   bool     `json:"hand,omitempty"`   // von Hand eingetragen
	Notiz  string   `json:"notiz,omitempty"`
}

// logMarke: bis hierhin sind die Fahrzeug-Zeilen der Game.log ausgewertet. Die Datei wird bei jedem Programmstart
// von vorn gelesen; ohne die Marke kämen alte Zeilen erneut zum Zug und machten Korrekturen von Hand rückgängig.
type logMarke struct {
	T int64 `json:"t"` // Zeit der letzten ausgewerteten Zeile
	N int   `json:"n"` // die wievielte mit genau dieser Zeit
}

type invBuch struct {
	Plaene    []*bauplan          `json:"plaene"`
	PlanWeg   map[string]int64    `json:"planWeg,omitempty"` // von Hand entfernt: Name -> wann. Ältere Meldungen bringen ihn nicht zurück
	Ab        int64               `json:"ab,omitempty"`      // Liste geleert: Meldungen bis zu diesem Zeitpunkt zählen nicht mehr
	Gelesen   map[string][2]int64 `json:"gelesen,omitempty"` // alte Protokolle, die schon ausgewertet sind: Name -> Größe, Änderungszeit
	Schiffe   []*flottenSchiff    `json:"schiffe"`
	SchiffWeg map[string]int64    `json:"schiffWeg,omitempty"` // von Hand entfernt: Klasse -> wann
	Log       logMarke            `json:"log"`
	Nr        int64               `json:"nr"`
	Geerbt    bool                `json:"geerbt,omitempty"` // bisher geflogene Schiffe aus dem Kassenbuch übernommen
}

type inventarDatei struct {
	V       int                 `json:"v"`
	Buecher map[string]*invBuch `json:"buecher"`
}

type steuerGriff struct {
	cls, id string
	t       int64
}

type scanStand struct {
	Laeuft bool `json:"laeuft"`
	Fertig int  `json:"fertig"`
	Gesamt int  `json:"gesamt"`
	Neu    int  `json:"neu"` // dabei gefundene Blueprints
}

type inventar struct {
	app    *App
	mu     sync.Mutex
	platte sync.Mutex // nur einer schreibt die Datei
	kopie  bool       // Sicherung in dieser Sitzung schon angelegt
	offen  bool       // es gibt Ungespeichertes
	path   string
	d      inventarDatei
	kanal  string
	rev    int64
	timer  *time.Timer
	jetzt  func() time.Time
	gleich bool // Prüfungen: alte Protokolle sofort lesen statt im Hintergrund

	// Tabellen des Programms, nur zum Einordnen und Benennen
	itemGruppe map[string]string // Name eines Gegenstands (klein) -> Gruppe
	bordwaffe  map[string]bool   // Name einer Bordwaffe, nur Buchstaben und Ziffern
	schiffName map[string]string // Klasse (klein) -> Name
	klasseVon  map[string]string // Name (klein) -> Klasse; bei Varianten mit gleichem Namen die kürzeste

	// Zustand der laufenden Sitzung
	begin      time.Time
	lastFrame  time.Time
	weg        bool // nicht mehr im Universum: Datenstrom zu Ende, Menü oder Arena Commander (nicht bloß stumm)
	sessSeit   time.Time
	logDa      bool
	logDir     string       // Kanalordner der gelesenen Game.log
	phrasen    []planPhrase // Meldungstexte: eingebaute und der aus der Sprachdatei des Spielers
	scan       scanStand
	scanLauf   bool
	scanWieder bool
	scanVoll   bool // beim nächsten Lauf auch die laufende Game.log von vorn lesen
	hier       []string
	sitz       int64             // Eintrag des Fahrzeugs, das der Spieler gerade steuert
	sitzT      time.Time         // wann dessen Zeitstempel zuletzt fortgeschrieben wurde
	schiffID   map[string]string // Kennung im Spiel -> Klasse, aus der laufenden Game.log
	griff      steuerGriff       // zuletzt laut Game.log übernommenes Fahrzeug
	leseT      int64             // Zeit der zuletzt gelesenen Fahrzeug-Zeile dieser Datei
	leseN      int               // wie viele mit genau dieser Zeit schon vorbeikamen
	ich        string            // eigene Spielerkennung laut Game.log
	logName    string            // eigener Name laut Game.log
	regeln     string            // Spielmodus laut Game.log (SC_Default, EA_…)
}

func newInventar(a *App, path string) *inventar {
	iv := &inventar{app: a, path: path, kanal: "LIVE", jetzt: time.Now, schiffID: map[string]string{}, phrasen: planPhrasenFest()}
	iv.begin = iv.jetzt()
	iv.d = ladeInventar(path)
	iv.d.V = 1
	if iv.d.Buecher == nil {
		iv.d.Buecher = map[string]*invBuch{}
	}
	for k, b := range iv.d.Buecher {
		if b == nil {
			delete(iv.d.Buecher, k)
			continue
		}
		b.Plaene = slices.DeleteFunc(b.Plaene, func(p *bauplan) bool { return p == nil || p.Name == "" })
		b.Schiffe = slices.DeleteFunc(b.Schiffe, func(s *flottenSchiff) bool { return s == nil })
	}
	iv.ladeTabellen()
	return iv
}

// ladeInventar liest die Datei. Ist sie beschädigt, gilt die Sicherung vom letzten Programmstart. Lässt sie sich nur
// gerade nicht öffnen (Virenscanner, Cloud-Abgleich), wird gewartet: sonst würde eine leere Liste sie überschreiben.
func ladeInventar(path string) inventarDatei {
	leer := inventarDatei{V: 1, Buecher: map[string]*invBuch{}}
	lies := func(p string) (d inventarDatei, err error) {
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
	if errors.Is(err, os.ErrNotExist) {
		return leer
	}
	log.Printf("Inventar unlesbar (die alte Datei bleibt als .defekt liegen): %v", err)
	os.Rename(path, path+".defekt")
	if d, err2 := lies(path + ".sicherung"); err2 == nil {
		log.Printf("Inventar aus der Sicherung geladen")
		return d
	}
	return leer
}

// ladeTabellen liest Namen aus den Tabellen des Programms: Gegenstände und Bordwaffen ordnen Blueprints einer Gruppe
// zu, die Schiffstabelle liefert Namen für Fahrzeuge, die nur die Game.log genannt hat.
func (iv *inventar) ladeTabellen() {
	iv.itemGruppe, iv.bordwaffe, iv.schiffName, iv.klasseVon = map[string]string{}, map[string]bool{}, map[string]string{}, map[string]string{}
	lies := func(name string, ziel any) {
		var b []byte
		var err error
		if iv.app != nil {
			b, err = os.ReadFile(iv.app.path(filepath.Join("daten", name)))
		}
		if iv.app == nil || err != nil {
			b, err = assets.ReadFile("assets/daten/" + name)
		}
		if err == nil {
			json.Unmarshal(b, ziel)
		}
	}
	var items struct {
		D map[string][2]string `json:"d"`
	}
	lies("items.json", &items)
	for _, it := range items.D {
		g := ""
		switch art := it[1]; {
		case art == "helm" || art == "torso" || art == "arme" || art == "beine" || art == "unter" || art == "ruck":
			g = "ruestung"
		case strings.HasPrefix(art, "k_"):
			g = "kleidung"
		case art == "waffe":
			g = "waffe"
		case art == "anbau" || art == "verb":
			g = "zubehoer"
		}
		if n := strings.ToLower(strings.TrimSpace(it[0])); g != "" && n != "" {
			if alt, da := iv.itemGruppe[n]; !da || g < alt { // gleicher Name in zwei Gruppen: immer dieselbe wählen
				iv.itemGruppe[n] = g
			}
		}
	}
	var waffen struct {
		N map[string]string `json:"n"`
	}
	lies("waffen.json", &waffen)
	for n := range waffen.N {
		iv.bordwaffe[n] = true
	}
	var schiffe struct {
		D map[string]struct {
			N string `json:"n"`
		} `json:"d"`
	}
	lies("schiffe.json", &schiffe)
	for k, s := range schiffe.D {
		if s.N == "" {
			continue
		}
		k = strings.ToLower(k)
		iv.schiffName[k] = s.N
		n := strings.ToLower(s.N)
		if alt, da := iv.klasseVon[n]; !da || len(k) < len(alt) || len(k) == len(alt) && k < alt {
			iv.klasseVon[n] = k
		}
	}
}

var rxPlanVorsatz = regexp.MustCompile(`^\[[^\]]*\]\s*`) // „[P-S4] Deadbolt IV Cannon“

// gruppe ordnet einen Blueprint ein, soweit sein Name in den Tabellen steht: ruestung, kleidung, waffe, bordwaffe,
// zubehoer. Leer heißt: nicht zuzuordnen (Komponenten, Munition, übersetzte Namen).
func (iv *inventar) gruppe(name string) string {
	n := strings.ToLower(strings.TrimSpace(name))
	n = strings.TrimSpace(n[len(rxPlanVorsatz.FindString(n)):])
	if g, ok := iv.itemGruppe[n]; ok {
		return g
	}
	kurz := strings.Map(func(r rune) rune {
		if r < 128 && (unicode.IsLetter(r) || unicode.IsDigit(r)) {
			return r
		}
		return -1
	}, n)
	if kurz != "" && iv.bordwaffe[kurz] {
		return "bordwaffe"
	}
	return ""
}

// nameFuer nennt ein Fahrzeug, von dem nur die Klasse bekannt ist. Sonderlackierungen hängen etwas an die Klasse an.
func (iv *inventar) nameFuer(cls string) string {
	c := strings.ToLower(cls)
	for c != "" {
		if n, ok := iv.schiffName[c]; ok {
			return n
		}
		i := strings.LastIndex(c, "_")
		if i < 0 {
			break
		}
		c = c[:i]
	}
	return prettyClass(cls)
}

func (iv *inventar) buch() *invBuch { // Aufruf mit gehaltener Sperre
	return iv.buchVon(iv.kanal)
}

func (iv *inventar) buchVon(kanal string) *invBuch { // Aufruf mit gehaltener Sperre
	b := iv.d.Buecher[kanal]
	if b == nil {
		b = &invBuch{}
		iv.d.Buecher[kanal] = b
	}
	if b.PlanWeg == nil {
		b.PlanWeg = map[string]int64{}
	}
	if b.SchiffWeg == nil {
		b.SchiffWeg = map[string]int64{}
	}
	if b.Gelesen == nil {
		b.Gelesen = map[string][2]int64{}
	}
	return b
}

func (b *invBuch) schiff(id int64) *flottenSchiff {
	for _, s := range b.Schiffe {
		if s.ID == id {
			return s
		}
	}
	return nil
}

func (b *invBuch) schiffKlasse(cls string) *flottenSchiff {
	if cls == "" {
		return nil
	}
	for _, s := range b.Schiffe {
		if strings.EqualFold(s.Cls, cls) {
			return s
		}
	}
	return nil
}

func (b *invBuch) neuesSchiff(cls, name string) *flottenSchiff {
	b.Nr++
	s := &flottenSchiff{ID: b.Nr, Cls: cls, Name: name}
	b.Schiffe = append(b.Schiffe, s)
	delete(b.SchiffWeg, strings.ToLower(cls))
	return s
}

func planKey(name string) string { return strings.ToLower(strings.Join(strings.Fields(name), " ")) }

func (b *invBuch) plan(name string) *bauplan {
	k := planKey(name)
	for _, p := range b.Plaene {
		if planKey(p.Name) == k {
			return p
		}
	}
	return nil
}

// touch merkt eine Änderung vor: Anzeigen erfahren davon, die Datei wird kurz darauf geschrieben. Aufruf mit Sperre.
func (iv *inventar) touch() {
	iv.melde()
	iv.vormerken()
}

// melde sagt den Anzeigen, dass es Neues gibt, ohne dass etwas zu speichern wäre. Aufruf mit Sperre.
func (iv *inventar) melde() {
	iv.rev++
	if iv.app != nil && iv.app.hub != nil {
		rev := iv.rev
		go iv.app.hub.set("i", map[string]any{"rev": rev})
	}
}

// live sagt, ob das Spiel als verbunden gilt. Wie im übrigen Programm zählt es auch dann noch, wenn es bis zu maxStumm lang
// nichts schickt: In langen Quantensprüngen schweigt es, und der Spieler sitzt weiter in seinem Schiff. Aufruf mit Sperre.
func (iv *inventar) live(now time.Time) bool {
	return !iv.weg && !iv.lastFrame.IsZero() && now.Sub(iv.lastFrame) < maxStumm
}

// getrennt vermerkt, dass der Spieler nicht mehr im Universum ist: Der Datenstrom ist zu Ende, oder das Spiel meldet Menü,
// Ladebildschirm oder Arena Commander. „An Bord“ und „Du bist hier“ gelten dann sofort nicht mehr.
func (iv *inventar) getrennt() {
	if iv == nil {
		return
	}
	iv.mu.Lock()
	defer iv.mu.Unlock()
	if iv.weg || !iv.live(iv.jetzt()) {
		iv.weg = true
		return // für die Anzeigen ändert sich nichts
	}
	iv.weg = true
	iv.melde()
}

func (iv *inventar) vormerken() {
	iv.offen = true
	if iv.timer == nil && iv.path != "" {
		iv.timer = time.AfterFunc(900*time.Millisecond, iv.flush)
	}
}

// stilllegen verhindert jedes weitere Schreiben, siehe profilStore.stilllegen.
func (iv *inventar) stilllegen() {
	iv.platte.Lock()
	defer iv.platte.Unlock()
	iv.mu.Lock()
	iv.path = ""
	iv.mu.Unlock()
}

func (iv *inventar) flush() {
	iv.platte.Lock()
	defer iv.platte.Unlock()
	iv.mu.Lock()
	if iv.timer != nil {
		iv.timer.Stop()
		iv.timer = nil
	}
	if iv.path == "" || !iv.offen {
		iv.mu.Unlock()
		return
	}
	iv.offen = false
	b, err := json.Marshal(iv.d)
	iv.mu.Unlock() // die Platte kann langsam sein, darauf dürfen die Datenpakete des Spiels nicht warten
	if err == nil {
		if !iv.kopie { // der Stand beim Programmstart bleibt als Sicherung liegen
			if alt, e := os.ReadFile(iv.path); e == nil && json.Valid(alt) {
				os.WriteFile(iv.path+".sicherung", alt, 0o600)
			}
			iv.kopie = true
		}
		err = schreibeSicher(iv.path, b)
	}
	if err != nil {
		log.Printf("Inventar nicht gespeichert, neuer Versuch folgt: %v", err)
		iv.mu.Lock()
		iv.offen = true
		if iv.timer == nil && iv.path != "" {
			iv.timer = time.AfterFunc(10*time.Second, iv.flush)
		}
		iv.mu.Unlock()
	}
}

func (iv *inventar) logAn() bool { return iv.app == nil || iv.app.conf().GameLog }

func (iv *inventar) ende() bool { // das Programm wird beendet
	if iv.app == nil || iv.app.quit == nil {
		return false
	}
	select {
	case <-iv.app.quit:
		return true
	default:
		return false
	}
}

// ---------------------------------------------------------------- Blueprints

// planGemeldet trägt einen Blueprint ein, den das Spiel gemeldet hat. Dieselbe Meldung kommt mehrfach vorbei
// (die Game.log wird bei jedem Start von vorn gelesen und liegt später noch einmal bei den alten Protokollen),
// darum zählt nur der Name. Aufruf mit Sperre; meldet, ob sich etwas geändert hat.
func (iv *inventar) planGemeldet(b *invBuch, name string, t int64) bool {
	if name == "" || t <= b.Ab || t <= b.PlanWeg[planKey(name)] {
		return false
	}
	if p := b.plan(name); p != nil {
		if p.Hand || p.T == 0 || t < p.T { // von Hand eingetragen und jetzt vom Spiel bestätigt, oder eine frühere Meldung gefunden
			p.Hand, p.T = false, t
			return true
		}
		return false
	}
	b.Plaene = append(b.Plaene, &bauplan{Name: name, T: t})
	delete(b.PlanWeg, planKey(name))
	return true
}

// ---------------------------------------------------------------- Telemetrie: gesteuertes Fahrzeug und Ort

func ortAus(st map[string]any) []string {
	loc := dig(st, "location")
	if loc == nil {
		return nil
	}
	var hier []string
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
	return hier
}

// frame wertet ein Datenpaket aus. Läuft bei jedem Paket mit und tut fast immer nichts.
func (iv *inventar) frame(m map[string]any) {
	if iv == nil {
		return
	}
	g := dig(m, "game")
	if s, _ := g["state"].(string); s != "GAME_STATE_IN_GAME" {
		iv.getrennt() // im Menü oder beim Laden sitzt niemand in seinem Schiff
		return
	}
	if gm, _ := g["gameMode"].(string); strings.HasPrefix(gm, "EA_") { // Arena Commander: geliehene Schiffe, kein Ort im Universum
		iv.getrennt()
		return
	}
	st := dig(m, "actor", "state")
	if st == nil {
		return
	}
	iv.mu.Lock()
	defer iv.mu.Unlock()
	now := iv.jetzt()
	war := iv.live(now)
	if now.Sub(iv.lastFrame) > 30*time.Second { // neue Sitzung
		iv.sessSeit = now
	}
	iv.lastFrame, iv.weg = now, false
	hier := ortAus(st)
	if !war || !slices.Equal(hier, iv.hier) { // das Spiel ist wieder da oder der Standort ist ein anderer: Die Anzeigen holen „An Bord“ und „Du bist hier“ neu
		iv.hier = hier
		iv.melde()
	}
	// Erst wenn der Kanal feststeht: die Game.log nennt ihn. Kurz nach dem Start könnte sie noch die alte sein.
	if now.Sub(iv.sessSeit) < 20*time.Second || (!iv.logDa && iv.logAn() && now.Sub(iv.begin) < 60*time.Second) {
		return
	}
	b := iv.buch()
	iv.erbe(b)
	cls, name, gelandet := "", "", false
	if vs := dig(m, "vehicle", "state"); vs != nil {
		cls, _ = vs["className"].(string)
		name, _ = vs["name"].(string)
		if fs := dig(vs, "flight", "state"); fs != nil {
			gelandet, _ = fs["isLanded"].(bool)
		}
	}
	// Nur wer steuert, hat das Fahrzeug vermutlich selbst geholt. Am Geschütz oder als Mitflieger sitzt man meist in einem fremden.
	if rolle, _ := st["crewRole"].(string); cls == "" || rolle == "ACTOR_CREW_ROLE_GUNNER" || rolle == "ACTOR_CREW_ROLE_CREW" {
		if iv.sitz != 0 { // ausgestiegen: Ort und Zeit bleiben stehen
			if s := b.schiff(iv.sitz); s != nil {
				s.T = now.UnixMilli()
			}
			iv.sitz = 0
			iv.touch()
		}
		return
	}
	t := now.UnixMilli()
	s := b.schiffKlasse(cls)
	neu := s == nil
	if neu {
		if name == "" {
			name = iv.nameFuer(cls)
		}
		// Ein Handeintrag mit diesem Namen, der noch nie geflogen wurde, ist dieses Schiff (Varianten tragen denselben Namen).
		for _, x := range b.Schiffe {
			if x.Hand && x.Seit == 0 && strings.EqualFold(strings.TrimSpace(x.Name), name) {
				s, x.Cls = x, cls
				break
			}
		}
		if s == nil {
			s = b.neuesSchiff(cls, name)
		}
	}
	if iv.sitz != s.ID { // eingestiegen: was die Game.log über ein früheres Ende wusste, gilt nicht mehr
		iv.sitz, s.Seit, neu = s.ID, t, true
		s.Kaputt, s.Stufe, s.Grund, s.EID, s.Hand = 0, 0, "", "", false
		if strings.EqualFold(iv.griff.cls, cls) && abs64(t-iv.griff.t) < 60000 { // die Game.log hat die Kennung schon genannt
			s.EID = iv.griff.id
		}
	}
	if name != "" && name != s.Name {
		s.Name, neu = name, true
	}
	stand := "flug"
	if gelandet {
		stand = "gelandet"
	}
	if s.Stand != stand {
		s.Stand, neu = stand, true
	}
	if len(hier) > 0 && !slices.Equal(hier, s.Ort) {
		s.Ort, neu = hier, true
	}
	if neu {
		s.T, iv.sitzT = t, now
		iv.touch()
	} else if now.Sub(iv.sitzT) > time.Minute { // die Zeit läuft mit, ohne die Anzeigen jedes Mal zu wecken
		s.T, iv.sitzT = t, now
		iv.vormerken()
	}
}

// erbe übernimmt einmalig die Schiffe, die das Kassenbuch seit Version 5.3 als geflogen kennt. Ihr Ort ist unbekannt.
func (iv *inventar) erbe(b *invBuch) { // Aufruf mit Sperre
	if b.Geerbt {
		return
	}
	b.Geerbt = true
	if iv.app == nil || iv.app.handel == nil {
		return
	}
	for _, alt := range iv.app.handel.geflogen(iv.kanal) {
		if alt.Cls == "" || b.schiffKlasse(alt.Cls) != nil {
			continue
		}
		s := b.neuesSchiff(alt.Cls, alt.Name)
		s.Seit = alt.T
	}
	iv.vormerken()
}

// geflogen nennt die Schiffe, die das Kassenbuch eines Kanals als geflogen kennt.
func (h *handel) geflogen(kanal string) []schiffNutzung {
	h.mu.Lock()
	defer h.mu.Unlock()
	var out []schiffNutzung
	if b := h.d.Buecher[kanal]; b != nil {
		for _, s := range b.Schiffe {
			if s != nil {
				out = append(out, *s)
			}
		}
	}
	return out
}

// ---------------------------------------------------------------- Zustand für die Anzeigen

func (iv *inventar) zustand(now time.Time) map[string]any { // mit Sperre
	b := iv.buch()
	iv.erbe(b)
	plaene := make([]map[string]any, 0, len(b.Plaene))
	for _, p := range b.Plaene {
		e := map[string]any{"n": p.Name, "t": p.T}
		if p.Hand {
			e["hand"] = true
		}
		if g := iv.gruppe(p.Name); g != "" {
			e["art"] = g
		}
		plaene = append(plaene, e)
	}
	live := iv.live(now)
	schiffe := make([]map[string]any, 0, len(b.Schiffe))
	for _, s := range b.Schiffe {
		e := map[string]any{"id": s.ID, "name": s.Name, "ort": s.Ort, "t": s.T, "seit": s.Seit, "stand": s.Stand}
		if s.Ort == nil {
			e["ort"] = []string{}
		}
		if s.Cls != "" {
			e["cls"] = s.Cls
		}
		if s.Kaputt != 0 {
			e["kaputt"], e["stufe"], e["grund"] = s.Kaputt, s.Stufe, s.Grund
		}
		if s.Hand {
			e["hand"] = true
		}
		if s.Notiz != "" {
			e["notiz"] = s.Notiz
		}
		if live && iv.sitz == s.ID {
			e["anBord"] = true
		}
		schiffe = append(schiffe, e)
	}
	kanaele := make([]string, 0, len(iv.d.Buecher))
	for k := range iv.d.Buecher {
		kanaele = append(kanaele, k)
	}
	sort.Strings(kanaele)
	hier := []string{}
	if live && len(iv.hier) > 0 {
		hier = iv.hier
	}
	return map[string]any{"rev": iv.rev, "kanal": iv.kanal, "kanaele": kanaele, "plaene": plaene, "schiffe": schiffe, "ab": b.Ab,
		"logAn": iv.logAn(), "logDa": iv.logDir != "", "scan": iv.scan, "gelesen": len(b.Gelesen), "hier": hier}
}

// ---------------------------------------------------------------- Aufträge der Anzeigen

type invAuftrag struct {
	Op    string `json:"op"`
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Ort   string `json:"ort"`
	Hier  bool   `json:"hier"` // als Ort den Standort nehmen, den das Spiel gerade meldet
	Heil  bool   `json:"heil"` // den Vermerk „zerstört“ entfernen
	Notiz string `json:"notiz"`
}

const ortTrenner = " › "

// ortTeile zerlegt einen eingetippten Ort („Stanton › microTech › New Babbage“, auch mit > oder /) in seine Teile.
func ortTeile(s string) []string {
	var out []string
	for _, p := range strings.FieldsFunc(s, func(r rune) bool { return r == '›' || r == '>' || r == '/' }) {
		if p = kurzText(p, 60); p != "" && len(out) < 6 {
			out = append(out, p)
		}
	}
	return out
}

const maxInvEintraege = 5000 // Schutz vor einer Liste, die durch einen Fehler endlos wächst

func (iv *inventar) ausfuehren(q invAuftrag, local bool) string {
	grund, lesen := iv.auftrag(q, local)
	if lesen { // erst ohne Sperre: das Lesen holt sie sich selbst
		iv.leseAlte()
	}
	return grund
}

func (iv *inventar) auftrag(q invAuftrag, local bool) (grund string, lesen bool) {
	iv.mu.Lock()
	defer iv.mu.Unlock()
	b, now := iv.buch(), iv.jetzt()
	t := now.UnixMilli()
	q.Name, q.Notiz = kurzText(q.Name, 120), kurzText(q.Notiz, 200)
	switch q.Op {
	case "planNeu":
		if q.Name == "" {
			return "Bitte einen Namen eintragen.", false
		}
		if b.plan(q.Name) != nil {
			return "Dieser Blueprint steht schon in der Liste.", false
		}
		if len(b.Plaene) >= maxInvEintraege {
			return "Die Liste ist voll.", false
		}
		b.Plaene = append(b.Plaene, &bauplan{Name: q.Name, T: t, Hand: true})
		delete(b.PlanWeg, planKey(q.Name))
	case "planWeg":
		k := planKey(q.Name)
		n := len(b.Plaene)
		b.Plaene = slices.DeleteFunc(b.Plaene, func(p *bauplan) bool { return planKey(p.Name) == k })
		if len(b.Plaene) == n {
			return "Eintrag nicht gefunden.", false
		}
		b.PlanWeg[k] = t // die alte Meldung in der Game.log soll ihn nicht zurückholen
	case "planLeer":
		if !local {
			return "Das geht nur am PC, auf dem SC Cockpit läuft.", false
		}
		b.Plaene, b.PlanWeg, b.Ab = nil, map[string]int64{}, t
	case "planLesen":
		if !local {
			return "Das geht nur am PC, auf dem SC Cockpit läuft.", false
		}
		if !iv.logAn() {
			return "Das Lesen der Game.log ist ausgeschaltet.", false
		}
		if iv.logDir == "" {
			return "Game.log nicht gefunden.", false
		}
		// alles vergessen, was das Lesen bremst: geleerte Liste, entfernte Einträge, schon gelesene Dateien
		b.Ab, b.PlanWeg, b.Gelesen = 0, map[string]int64{}, map[string][2]int64{}
		iv.scanVoll = true
		iv.touch()
		return "", true
	case "schiffNeu":
		if q.Name == "" {
			return "Bitte einen Namen eintragen.", false
		}
		if len(b.Schiffe) >= maxInvEintraege {
			return "Die Liste ist voll.", false
		}
		// Steht der Name in der Schiffstabelle, gehört die Klasse dazu: so passt der Eintrag, wenn das Schiff später geflogen wird.
		cls := iv.klasseVon[strings.ToLower(q.Name)]
		for _, s := range b.Schiffe {
			if cls != "" && strings.EqualFold(s.Cls, cls) || strings.EqualFold(s.Name, q.Name) {
				return "Dieses Schiff steht schon in der Liste.", false
			}
		}
		s := b.neuesSchiff(cls, q.Name)
		s.Hand, s.Notiz, s.T = true, q.Notiz, t
		if q.Hier && len(iv.hier) > 0 && iv.live(now) {
			s.Ort = slices.Clone(iv.hier)
		} else {
			s.Ort = ortTeile(q.Ort)
		}
		if len(s.Ort) > 0 {
			s.Stand = "hand"
		}
	case "schiffAendern":
		s := b.schiff(q.ID)
		if s == nil {
			return "Eintrag nicht gefunden.", false
		}
		s.Notiz = q.Notiz
		neu := ortTeile(q.Ort)
		if q.Hier {
			if len(iv.hier) == 0 || !iv.live(now) {
				return "Das Spiel meldet gerade keinen Standort.", false
			}
			neu = slices.Clone(iv.hier)
		}
		if q.Heil || !slices.Equal(neu, s.Ort) { // wer einen Ort einträgt, sagt damit auch: das Schiff gibt es wieder
			s.Kaputt, s.Stufe, s.Grund = 0, 0, ""
		}
		if !slices.Equal(neu, s.Ort) { // der Ort von Hand gilt, bis das Schiff wieder geflogen wird
			s.Ort, s.T, s.Stand = neu, t, "hand"
			if len(neu) == 0 {
				s.Stand = ""
			}
		}
	case "schiffWeg":
		s := b.schiff(q.ID)
		if s == nil {
			return "Eintrag nicht gefunden.", false
		}
		b.Schiffe = slices.DeleteFunc(b.Schiffe, func(x *flottenSchiff) bool { return x.ID == q.ID })
		if s.Cls != "" {
			b.SchiffWeg[strings.ToLower(s.Cls)] = t // ältere Zeilen der Game.log sollen es nicht zurückholen
		}
		if iv.sitz == q.ID {
			iv.sitz = 0
		}
	default:
		return "ungültige Anfrage", false
	}
	iv.touch()
	return "", false
}

// inventar beantwortet /api/inventar: GET liefert den Zustand, POST führt einen Auftrag aus.
// Erlaubt am PC und für angemeldete Geräte im Heimnetz, wie beim Kassenbuch.
func (w *webServer) inventar(rw http.ResponseWriter, r *http.Request, who caller) {
	iv := w.app.inv
	if iv == nil {
		deny(rw, 404, "nicht gefunden")
		return
	}
	if r.Method == http.MethodGet {
		iv.mu.Lock()
		out, err := json.Marshal(iv.zustand(iv.jetzt()))
		iv.mu.Unlock()
		if err != nil {
			deny(rw, 500, "Fehler")
			return
		}
		writeJSON(rw, json.RawMessage(out))
		return
	}
	var q invAuftrag
	if !postOK(r) || json.NewDecoder(io.LimitReader(r.Body, 8192)).Decode(&q) != nil {
		deny(rw, 400, tx(w.app.lang(r), "ungültige Anfrage"))
		return
	}
	if grund := iv.ausfuehren(q, who.local); grund != "" {
		writeJSON(rw, map[string]any{"ok": false, "grund": grund})
		return
	}
	writeJSON(rw, map[string]any{"ok": true})
}
