package main

// Käufe und Verkäufe aus der Game.log. Das Format ist nicht dokumentiert und kann sich mit jedem Patch ändern.
// Zeilenformat nach StarCargoTracker (TactileBiscuit4, MIT-Lizenz), Stand Oktober 2026.
// Das Spiel schreibt nur den Antrag und einen Fehlschlag. Bleibt der Fehler aus, gilt der Handel als ausgeführt.

import (
	"math"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

type logAntrag struct {
	key, guid, shop string
	kauf            bool
	t               int64
	rx              time.Time
	scu             float64
	preis           int64
	ort, schiff     string
}

var (
	rxFeld   = regexp.MustCompile(`(\w+)\[([^\[\]]*)\]`)
	rxSchiff = regexp.MustCompile(`(?:control token for|ejected from zone) '([^']+)' \[(\d+)\]`)
)

func logFelder(line string) map[string]string { // das erste Vorkommen zählt
	m := map[string]string{}
	for _, f := range rxFeld.FindAllStringSubmatch(line, -1) {
		if _, da := m[f[1]]; !da {
			m[f[1]] = f[2]
		}
	}
	return m
}

func logSCU(s string) (float64, bool) { // „12000.000000 cSCU“ beim Kauf, „120“ beim Verkauf
	p := strings.Fields(s)
	if len(p) == 0 {
		return 0, false
	}
	v, err := strconv.ParseFloat(p[0], 64)
	if err != nil || v <= 0 || v > 1e8 {
		return 0, false
	}
	if len(p) > 1 {
		switch p[1] {
		case "cSCU":
			v /= 100
		case "SCU":
		default:
			return 0, false
		}
	}
	return math.Round(v*100) / 100, true
}

func logGeld(s string) (int64, bool) {
	v, err := strconv.ParseFloat(strings.TrimSpace(s), 64)
	if err != nil || v < 0 || v > 1e15 {
		return 0, false
	}
	return int64(math.Round(v)), true
}

// logDatei nennt die gelesene Datei. Der Ordner darüber ist der Spielkanal.
func (h *handel) logDatei(path string) {
	if h == nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.logPfad != "" && len(h.antraege) > 0 { // Handel kurz vor dem Ende der alten Datei: ein Fehlschlag kommt nicht mehr
		for _, a := range h.antraege {
			a.rx = time.Time{}
		}
		h.bestaetige(time.Time{}, h.jetzt())
	}
	h.logPfad = path
	h.logDa = false
	h.antraege, h.logOrt, h.wahlID, h.schiffID = nil, "", "", map[string]string{}
	k := strings.ToUpper(filepath.Base(filepath.Dir(path)))
	if k == "" || k == "." || k == string(filepath.Separator) {
		k = "LIVE"
	}
	if k != h.kanal {
		h.kanal, h.neuSitz, h.spruenge, h.cls, h.hier = k, true, nil, "", nil
		h.sessSeit = h.jetzt()
		h.touch()
	}
}

// logAus: Das Lesen der Game.log wurde ausgeschaltet. Was noch auf eine Bestätigung aus der Datei wartete, verfällt:
// Ein Fehlschlag käme nicht mehr an. Den Betrag verbucht dann der Kontostand, wie immer ohne Game.log.
func (h *handel) logAus() {
	if h == nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	h.antraege, h.logPfad, h.logDa = nil, "", false
}

// logZeile wertet eine Zeile aus. Die Vorprüfung hält die Kosten klein: fast alle Zeilen fallen sofort heraus.
func (h *handel) logZeile(line string) {
	if h == nil {
		return
	}
	art := ""
	switch {
	case strings.Contains(line, "SendCommodityBuyRequest>"):
		art = "kauf"
	case strings.Contains(line, "SendCommoditySellRequest>"):
		art = "verkauf"
	case strings.Contains(line, "Commodity Transaction Response Error"):
		art = "fehler"
	case strings.Contains(line, "SendShopBuyRequest>"):
		art = "laden"
	case strings.Contains(line, "<RequestLocationInventory>"):
		art = "ort"
	case strings.Contains(line, "Sending VehicleCargoDataRequest"):
		art = "wahl"
	case strings.Contains(line, "<Vehicle Control Flow>") && strings.Contains(line, "Local client node"):
		art = "schiff"
	default:
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	lt := lineTime(line)
	f := logFelder(line)
	now := h.jetzt()
	h.bestaetige(lt, now)
	switch art {
	case "ort":
		h.logOrt, h.wahlID = f["Location"], ""
	case "wahl":
		h.wahlID = f["vehicleEntityId"]
	case "schiff":
		if m := rxSchiff.FindStringSubmatch(line); m != nil {
			h.schiffID[m[2]] = strings.TrimSuffix(m[1], "_"+m[2])
		}
	case "laden":
		p, ok := logGeld(f["client_price"])
		if !ok || p == 0 {
			return
		}
		st, _ := strconv.ParseInt(f["quantity"], 10, 64)
		n := prettyClass(f["itemName"])
		if h.app != nil && h.app.items != nil {
			if it, da := h.app.items[strings.ToLower(f["itemName"])]; da {
				n = it[0]
			}
		}
		h.hinweise = append(h.hinweise, kaufHinweis{t: lt.UnixMilli(), preis: p, stueck: max(1, st), name: n})
		if len(h.hinweise) > 40 {
			h.hinweise = h.hinweise[1:]
		}
	case "fehler":
		kauf := f["type"] == "Buying"
		if !kauf && f["type"] != "Selling" {
			return
		}
		for i, a := range h.antraege {
			if a.kauf == kauf {
				h.buch().Gesehen[a.key] = a.t
				h.antraege = append(h.antraege[:i:i], h.antraege[i+1:]...)
				h.vormerken()
				return
			}
		}
	case "kauf", "verkauf":
		a := &logAntrag{kauf: art == "kauf", guid: strings.ToLower(f["resourceGUID"]), shop: f["shopName"], t: lt.UnixMilli(), rx: now}
		feld := "amount"
		if a.kauf {
			feld = "price"
		}
		var ok1, ok2 bool
		a.scu, ok1 = logSCU(f["quantity"])
		a.preis, ok2 = logGeld(f[feld])
		if !ok1 || !ok2 || a.guid == "" {
			return
		}
		// die volle Uhrzeit steht am Zeilenanfang, zusammen mit Laden, Ware und Menge ist das eindeutig
		kopf := line
		if i := strings.IndexByte(kopf, '>'); i > 0 {
			kopf = kopf[:i]
		}
		a.key = kopf + "|" + f["kioskId"] + "|" + a.guid + "|" + f["quantity"] + "|" + f[feld]
		if _, alt := h.buch().Gesehen[a.key]; alt {
			return
		}
		for _, x := range h.antraege {
			if x.key == a.key {
				return
			}
		}
		frisch := now.Sub(lt) < 2*time.Minute && now.Sub(h.lastFrame) < 30*time.Second
		if frisch && len(h.hier) > 0 { // live: das Spiel nennt den Ort beim Namen
			a.ort = strings.Join(h.hier[max(0, len(h.hier)-1):], "")
		} else {
			a.ort = ladenOrt(h.logOrt, a.shop)
		}
		if c := h.schiffID[h.wahlID]; c != "" && f["autoLoading"] == "1" {
			a.schiff = h.schiffName(c)
		} else if frisch && h.cls != "" {
			a.schiff = h.schiffName(h.cls)
		}
		h.antraege = append(h.antraege, a)
	}
}

func (h *handel) schiffName(cls string) string {
	for _, s := range h.buch().Schiffe {
		if strings.EqualFold(s.Cls, cls) {
			return s.Name
		}
	}
	return prettyClass(cls)
}

// ladenOrt macht aus den internen Kennungen einen lesbaren Namen, wenn der Ortsname fehlt.
func ladenOrt(code, shop string) string {
	if code != "" {
		return prettyClass(code)
	}
	return prettyClass(strings.TrimPrefix(shop, "SCShop_"))
}

// bestaetige verbucht Anträge, auf die fünf Sekunden lang kein Fehler folgte: gemessen an der Uhr der Datei
// oder, wenn nichts mehr geschrieben wird, an der eigenen. Aufruf mit Sperre.
func (h *handel) bestaetige(logZeit, now time.Time) {
	if len(h.antraege) == 0 {
		return
	}
	var warten []*logAntrag
	b := h.buch()
	for _, a := range h.antraege {
		if (logZeit.IsZero() || logZeit.UnixMilli()-a.t < 5000) && now.Sub(a.rx) < 6*time.Second {
			warten = append(warten, a)
			continue
		}
		ware := h.uex.wareName(a.guid)
		if ware == "" {
			ware = "Ware " + strings.ToUpper(a.guid[:min(8, len(a.guid))])
		}
		if a.kauf {
			v := h.kauf(b, a.t, ware, a.guid, a.ort, a.schiff, a.scu, a.preis, false)
			h.bucheHandel(b, a.t, -a.preis, kaufZweck(a.scu, ware), v.ID)
		} else {
			ref := h.verkauf(b, a.t, ware, a.guid, a.ort, a.scu, a.preis, false, 0)
			h.bucheHandel(b, a.t, a.preis, verkaufZweck(a.scu, ware), ref)
		}
		b.Gesehen[a.key] = a.t
		h.touch()
	}
	h.antraege = warten
	if len(b.Gesehen) > 4000 { // alte Zeilen kommen nicht wieder, die Datei beginnt mit jeder Sitzung neu
		grenze := now.Add(-90 * 24 * time.Hour).UnixMilli()
		for k, t := range b.Gesehen {
			if t < grenze {
				delete(b.Gesehen, k)
			}
		}
	}
}

// logPause: am Ende der Datei angekommen.
func (h *handel) logPause() {
	if h == nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	h.logDa = true
	h.bestaetige(time.Time{}, h.jetzt())
	if n := h.uex.namenNachtragen(h.d.Buecher); n > 0 {
		h.touch()
	}
}
