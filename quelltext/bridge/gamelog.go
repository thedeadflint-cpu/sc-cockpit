package main

// Game.log lesen (inoffiziell): Rüstung, getragene Waffen, Verbrauchsgüter, gemeldete Verletzungen.
// Die Telemetrie liefert das nicht, darum der Umweg über die Protokolldatei des Spiels.

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
)

var (
	rxAttach = regexp.MustCompile(`<AttachmentReceived> Player\[([^\]]+)\] Attachment\[([^\]]+)\](?: Status\[[^\]]*\])? Port\[([^\]]+)\]`)
	rxStore  = regexp.MustCompile(`<StoreItem>.*?Class\[([^\]]+)\]`)
	rxInjury = regexp.MustCompile(`(Minor|Moderate|Severe) Injury Detected - ([A-Za-z ]+?) - Tier (\d) Treatment Required`)
	rxMedBed = regexp.MustCompile(`<MED BED HEAL>.*?head: (\w+) torso: (\w+) leftArm: (\w+) rightArm: (\w+) leftLeg: (\w+) rightLeg: (\w+)`)
	rxTime   = regexp.MustCompile(`^<(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)`)
	rxBody   = regexp.MustCompile(`(?i)(^armor_|backpack|^wep_|utility|medpen|oxypen|gadget|melee|knife|grenade|throwable|hand)`)
	rxSkip   = regexp.MustCompile(`(?i)(magazine|optic|sight|barrel|muzzle|visor|mobiglas|hair|head_|eyes)`)
	rxEmpty  = regexp.MustCompile(`(?i)(^default_|_default(_\d+)*$|^none$|placeholder)`)
	rxDigits = regexp.MustCompile(`^[a-zA-Z]?\d+$`)
)

type gear struct {
	Cls, ID, Name, Art, Port string
	At                       time.Time
}

type injury struct {
	Sev  string `json:"sev"`
	Tier int    `json:"tier"`
	At   int64  `json:"at"`
}

type GameLog struct {
	app      *App
	datei    os.FileInfo
	equip    map[string]map[string]*gear // Spieler -> Port -> Gegenstand
	injuries map[string]injury
	seen     int
	path     string
	dirty    bool
	lastName string
}

func newGameLog(a *App) *GameLog {
	return &GameLog{app: a, equip: map[string]map[string]*gear{}, injuries: map[string]injury{}}
}

func (a *App) loadItems() {
	a.items = map[string][2]string{}
	var raw struct {
		Meta struct{ Stand string } `json:"meta"`
		D    map[string][2]string   `json:"d"`
	}
	b, err := os.ReadFile(a.path(filepath.Join("daten", "items.json")))
	if err != nil {
		b, err = assets.ReadFile("assets/daten/items.json")
	}
	if err == nil && json.Unmarshal(b, &raw) == nil {
		a.items, a.meta = raw.D, raw.Meta.Stand
	}
}

func prettyClass(cls string) string {
	var out []string
	for _, t := range strings.Split(cls, "_") {
		if t == "" || rxDigits.MatchString(t) {
			continue
		}
		if len(t) <= 3 {
			out = append(out, strings.ToUpper(t))
		} else {
			out = append(out, strings.ToUpper(t[:1])+t[1:])
		}
	}
	if len(out) == 0 {
		return cls
	}
	return strings.Join(out, " ")
}

func (g *GameLog) lookup(cls string) (string, string) {
	if it, ok := g.app.items[strings.ToLower(cls)]; ok {
		return it[0], it[1]
	}
	return prettyClass(cls), ""
}

// aufraeumen vergisst in langen Sitzungen die Ausrüstung fremder Spieler, die am längsten nicht mehr vorkam.
func (g *GameLog) aufraeumen() {
	if g.lastName == "" || len(g.equip) <= 200 {
		return
	}
	weg, bis := "", time.Time{}
	for p, slots := range g.equip {
		var zuletzt time.Time
		for _, it := range slots {
			if it.At.After(zuletzt) {
				zuletzt = it.At
			}
		}
		if p != g.lastName && (weg == "" || zuletzt.Before(bis)) {
			weg, bis = p, zuletzt
		}
	}
	delete(g.equip, weg)
}

func lineTime(line string) time.Time {
	if m := rxTime.FindStringSubmatch(line); m != nil {
		if t, err := time.Parse("2006-01-02T15:04:05", m[1]); err == nil {
			return t
		}
	}
	return time.Now().UTC()
}

func (g *GameLog) handle(line string) {
	switch {
	case strings.Contains(line, "<AttachmentReceived>"):
		m := rxAttach.FindStringSubmatch(line)
		if m == nil {
			return
		}
		g.seen++
		player, port := strings.TrimSpace(m[1]), strings.TrimSpace(m[3])
		parts := strings.Split(m[2], ",")
		for i := range parts {
			parts[i] = strings.TrimSpace(parts[i])
		}
		cls, id := parts[0], parts[0]
		if len(parts) > 1 && parts[1] != "" {
			cls = parts[1]
		}
		if len(parts) > 2 {
			id = parts[2]
		}
		name, art := g.lookup(cls)
		if art == "anbau" { // Magazine, Visiere, mobiGlas
			return
		}
		if art == "" && (rxSkip.MatchString(port) || !rxBody.MatchString(port)) {
			return
		}
		slots := g.equip[player]
		if slots == nil {
			slots = map[string]*gear{}
			g.equip[player] = slots
		}
		for p, it := range slots { // derselbe Gegenstand wandert an einen anderen Platz
			if it.ID == id && p != port {
				delete(slots, p)
			}
		}
		if _, known := g.app.items[strings.ToLower(cls)]; !known && rxEmpty.MatchString(cls) {
			delete(slots, port) // Platzhalter des Spiels: der Platz ist leer
		} else {
			slots[port] = &gear{Cls: cls, ID: id, Name: name, Art: art, Port: port, At: lineTime(line)}
		}
		if g.lastName == "" || player == g.lastName { // Ausrüstung anderer Spieler ändert die Anzeige nicht
			g.dirty = true
		}
		g.aufraeumen()
	case strings.Contains(line, "<StoreItem>"):
		if m := rxStore.FindStringSubmatch(line); m != nil {
			cls := strings.TrimSpace(m[1])
			for _, slots := range g.equip {
				for p, it := range slots {
					if it.Cls == cls && !strings.HasPrefix(strings.ToLower(p), "armor_") && !strings.HasPrefix(it.Art, "k_") {
						switch it.Art {
						case "helm", "torso", "arme", "beine", "unter", "ruck":
							continue
						}
						delete(slots, p)
						g.dirty = true
						break
					}
				}
			}
		}
	case strings.Contains(line, "Injury Detected"):
		if m := rxInjury.FindStringSubmatch(line); m != nil {
			tier := int(m[3][0] - '0')
			g.injuries[strings.TrimSpace(m[2])] = injury{Sev: m[1], Tier: tier, At: lineTime(line).UnixMilli()}
			g.dirty = true
		}
	case strings.Contains(line, "<MED BED HEAL>"):
		if m := rxMedBed.FindStringSubmatch(line); m != nil {
			for i, part := range []string{"Head", "Torso", "Left arm", "Right arm", "Left leg", "Right leg"} {
				if strings.EqualFold(m[i+1], "true") {
					delete(g.injuries, part)
				}
			}
			g.dirty = true
		}
	case strings.Contains(line, "OnClientSpawned] Spawned!"):
		// Neu erschienen: Verletzungen sind weg. Die Ausrüstung schreibt das Spiel rund um diese
		// Zeile, teils kurz davor. Darum bleibt alles, was in der letzten Minute angelegt wurde.
		t := lineTime(line)
		for _, slots := range g.equip {
			for p, it := range slots {
				if t.Sub(it.At) > time.Minute {
					delete(slots, p)
				}
			}
		}
		g.injuries = map[string]injury{}
		g.dirty = true
	}
}

var slotOf = [][2]string{{"armor_helmet", "helm"}, {"armor_torso", "torso"}, {"armor_arms", "arme"}, {"armor_legs", "beine"}, {"armor_undersuit", "unter"}, {"backpack", "ruck"}}

func place(port string) string {
	p := strings.ToLower(port)
	num := regexp.MustCompile(`\d+`).FindString(p)
	for _, kv := range [][2]string{{"stocked", "Rücken"}, {"sidearm", "Holster"}, {"utility", "Werkzeug"}, {"medpen", "Medpen"}, {"oxypen", "Oxypen"},
		{"gadget", "Gadget"}, {"melee", "Messer"}, {"knife", "Messer"}, {"grenade", "Granate"}, {"throwable", "Granate"}, {"hand", "Hand"}} {
		if strings.Contains(p, kv[0]) {
			if num != "" && (kv[0] == "stocked" || kv[0] == "utility" || kv[0] == "gadget") {
				return kv[1] + " " + num
			}
			return kv[1]
		}
	}
	return port
}

func (g *GameLog) snapshot(player string) map[string]any {
	slots := g.equip[player]
	list := make([]*gear, 0, len(slots))
	for _, it := range slots {
		list = append(list, it)
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].At.Before(list[j].At) || (list[i].At.Equal(list[j].At) && list[i].Port < list[j].Port)
	})
	body := map[string]any{}
	weapons := []map[string]any{}
	other := map[string]int{}
	for _, it := range list {
		pl := strings.ToLower(it.Port)
		slot := ""
		for _, kv := range slotOf {
			if strings.Contains(pl, kv[0]) {
				slot = kv[1]
			}
		}
		switch {
		case it.Art == "helm" || it.Art == "torso" || it.Art == "arme" || it.Art == "beine" || it.Art == "unter" || it.Art == "ruck":
			body[it.Art] = map[string]any{"n": it.Name}
		case it.Art == "" && slot != "":
			body[slot] = map[string]any{"n": it.Name}
		case it.Art == "waffe" || (it.Art == "" && strings.HasPrefix(pl, "wep_")):
			weapons = append(weapons, map[string]any{"n": it.Name, "ort": place(it.Port)})
		case it.Art == "verb" || (it.Art == "" && rxBody.MatchString(it.Port)):
			other[it.Name]++
		}
	}
	for _, it := range list { // Kleidung füllt nur leere Rüstungsplätze
		if strings.HasPrefix(it.Art, "k_") {
			if slot := it.Art[2:]; slot != "fuss" && body[slot] == nil {
				body[slot] = map[string]any{"n": it.Name, "kl": true}
			}
		}
	}
	sort.Slice(weapons, func(i, j int) bool { return weapons[i]["ort"].(string) < weapons[j]["ort"].(string) })
	names := make([]string, 0, len(other))
	for n := range other {
		names = append(names, n)
	}
	sort.Strings(names)
	extra := make([]map[string]any, 0, len(names))
	for _, n := range names {
		extra = append(extra, map[string]any{"n": n, "anz": other[n]})
	}
	return map[string]any{"ok": true, "spieler": player != "", "slots": body, "waffen": weapons, "sonst": extra, "verletzt": g.injuries,
		"namen": len(g.app.items) > 0, "stand": g.app.meta, "zeilen": g.seen}
}

func (g *GameLog) find() string {
	c := g.app.conf()
	best, bestT := "", time.Time{}
	for _, ch := range channelDirs(c.SCOrdner) {
		p := ciPath(ch, "Game.log")
		if st, err := os.Stat(p); p != "" && err == nil && st.Mode().IsRegular() && st.ModTime().After(bestT) {
			best, bestT = p, st.ModTime()
		}
	}
	return best
}

func (g *GameLog) reset() {
	g.equip, g.injuries, g.seen, g.dirty = map[string]map[string]*gear{}, map[string]injury{}, 0, true
}

func (g *GameLog) publish() {
	name := g.app.hub.playerName()
	if name != g.lastName {
		g.lastName, g.dirty = name, true
	}
	if g.dirty {
		g.dirty = false
		g.app.hub.set("g", g.snapshot(name))
	}
}

// Run folgt der Game.log des zuletzt gespielten Kanals.
func (g *GameLog) Run() {
	for {
		path := g.find()
		if path == "" {
			g.app.hub.set("g", map[string]any{"ok": false, "grund": "Game.log nicht gefunden"})
			g.app.sleep(10 * time.Second)
			continue
		}
		f, err := os.Open(path)
		if err != nil {
			g.app.sleep(5 * time.Second)
			continue
		}
		log.Printf("Lese Ausrüstung aus %s", path)
		g.path = path
		g.datei, _ = f.Stat()
		g.reset()
		g.app.handel.logDatei(path)
		g.app.inv.logDatei(path)
		r := bufio.NewReaderSize(f, 256<<10)
		var pos int64
		var partial string
		checked := time.Now()
	follow:
		for {
			line, err := r.ReadString('\n')
			pos += int64(len(line))
			if err == nil {
				partial += strings.TrimRight(line, "\r\n")
				g.handle(partial)
				g.app.handel.logZeile(partial)
				g.app.inv.logZeile(partial)
				partial = ""
				continue
			}
			partial += line
			if err != io.EOF {
				break
			}
			g.publish()
			g.app.handel.logPause()
			g.app.inv.logPause()
			select {
			case <-time.After(700 * time.Millisecond):
			case <-g.app.quit:
				f.Close()
				return
			}
			if st, err := os.Stat(path); err != nil || st.Size() < pos || g.datei != nil && !os.SameFile(st, g.datei) { // neue Sitzung: Datei wurde neu begonnen
				break follow
			}
			if time.Since(checked) > 15*time.Second {
				checked = time.Now()
				if newer := g.find(); newer != "" && newer != path {
					break follow
				}
			}
		}
		f.Close()
	}
}

// Report wertet die Datei einmal aus und beschreibt, was erkannt wurde (ohne Spielernamen).
func (g *GameLog) Report(lang string) string {
	t := func(de string) string { return tx(lang, de) }
	path := g.find()
	if path == "" {
		return t("Game.log nicht gefunden. Trage den Star-Citizen-Ordner in sc-cockpit.json unter „sc_ordner“ ein.")
	}
	f, err := os.Open(path)
	if err != nil {
		return t("Game.log nicht lesbar: ") + err.Error()
	}
	defer f.Close()
	g.reset()
	ports := map[string]string{}
	total := 0
	sc := bufio.NewScanner(f)
	sc.Buffer(make([]byte, 1<<20), 8<<20)
	for sc.Scan() {
		line := sc.Text()
		total++
		if m := rxAttach.FindStringSubmatch(line); m != nil {
			parts := strings.Split(m[2], ",")
			cls := strings.TrimSpace(parts[0])
			if len(parts) > 1 {
				cls = strings.TrimSpace(parts[1])
			}
			ports[strings.TrimSpace(m[3])] = cls
		}
		g.handle(line)
	}
	var b strings.Builder
	fmt.Fprintf(&b, t("SC Cockpit %s – Auswertung der Game.log\nDatei: %s\nZeilen: %d, Ausrüstungszeilen: %d, Spieler mit Ausrüstung: %d\nNamenstabelle: %d Einträge, Stand %s\n\n"),
		version, filepath.Base(filepath.Dir(path))+"/Game.log", total, g.seen, len(g.equip), len(g.app.items), g.app.meta)
	best := ""
	for p, s := range g.equip {
		if best == "" || len(s) > len(g.equip[best]) {
			best = p
		}
	}
	if best != "" {
		snap := g.snapshot(best)
		b.WriteString(t("Erkannt für den Spieler mit den meisten Einträgen:\n"))
		for _, k := range []string{"helm", "torso", "arme", "beine", "unter", "ruck"} {
			if e, _ := snap["slots"].(map[string]any)[k].(map[string]any); e != nil {
				fmt.Fprintf(&b, "  %-6s %v\n", t(k), e["n"])
			} else {
				fmt.Fprintf(&b, t("  %-6s leer\n"), t(k))
			}
		}
		for _, w := range snap["waffen"].([]map[string]any) {
			ort, nr, _ := strings.Cut(fmt.Sprint(w["ort"]), " ") // „Rücken 2“: nur das Wort übersetzen
			ort = strings.TrimSpace(t(ort) + " " + nr)
			fmt.Fprintf(&b, t("  Waffe  %v (%v)\n"), w["n"], ort)
		}
		for _, x := range snap["sonst"].([]map[string]any) {
			fmt.Fprintf(&b, t("  Sonst  %v× %v\n"), x["anz"], x["n"])
		}
		fmt.Fprintf(&b, t("  Verletzungen: %d\n"), len(g.injuries))
	}
	b.WriteString(t("\nAlle Ports der Datei (zuletzt gesehene Klasse | Name | Art):\n"))
	keys := make([]string, 0, len(ports))
	for p := range ports {
		keys = append(keys, p)
	}
	sort.Strings(keys)
	for _, p := range keys {
		name, art := g.lookup(ports[p])
		if art == "" {
			art = "?"
		}
		fmt.Fprintf(&b, "  %-34s %-46s %s | %s\n", p, ports[p], name, art)
	}
	return b.String()
}
