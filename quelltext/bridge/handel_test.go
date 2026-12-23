package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type uhr struct{ t time.Time }

func testHandel(t *testing.T) (*handel, *uhr) {
	t.Helper()
	h := newHandel(nil, filepath.Join(t.TempDir(), "handel.json"))
	u := &uhr{time.Date(2026, 12, 21, 18, 0, 0, 0, time.UTC)}
	h.jetzt = func() time.Time { return u.t }
	h.begin = u.t
	h.uex.d.Waren = []uexWare{{ID: 1, UUID: "98aa6a70-80e7-41d7-9128-9692053d57a2", Name: "Quartz"}}
	h.uex.index()
	h.logDatei(filepath.Join("x", "StarCitizen", "LIVE", "Game.log"))
	h.logPause()
	t.Cleanup(func() {
		h.mu.Lock()
		if h.timer != nil {
			h.timer.Stop()
		}
		h.mu.Unlock()
	})
	return h, u
}

func paket(bal int64, ort ...string) map[string]any {
	var hier []any
	for _, o := range ort {
		hier = append(hier, map[string]any{"id": o, "displayName": o})
	}
	return map[string]any{"game": map[string]any{"state": "GAME_STATE_IN_GAME", "gameMode": "SC_Default"},
		"actor":   map[string]any{"state": map[string]any{"uecBalance": bal, "location": map[string]any{"hierarchy": hier}}},
		"vehicle": map[string]any{"state": map[string]any{"className": "DRAK_Cutlass_Black", "name": "Drake Cutlass Black"}}}
}

// lauf spielt n Sekunden mit gleichem Kontostand, wie im echten Betrieb: ein Paket je Sekunde, dazwischen Blicke in die Game.log.
func lauf(h *handel, u *uhr, n int, bal int64, ort ...string) {
	for i := 0; i < n; i++ {
		u.t = u.t.Add(time.Second)
		h.frame(paket(bal, ort...))
		h.logPause()
	}
}

const quartz = "98aa6a70-80e7-41d7-9128-9692053d57a2"

func zeileKauf(t time.Time, scu, preis int) string {
	return fmt.Sprintf("<%s> [Notice] <CEntityComponentCommodityUIProvider::SendCommodityBuyRequest> Sending SShopCommodityBuyRequest - playerId[2] shopId[8] shopName[SCShop_Levski_CargoOffice_Commodities] kioskId[83] price[%d.000000] shopPricePerCentiSCU[86.400002] resourceGUID[%s] autoLoading[1] quantity[%d.000000 cSCU] Cargo Box Data: boxSize[8.000000] | unitAmount[15] [Shops][UI]", t.UTC().Format("2006-01-02T15:04:05.000Z"), preis, quartz, scu*100)
}
func zeileVerkauf(t time.Time, scu, preis int) string {
	return fmt.Sprintf("<%s> [Notice] <CEntityComponentCommodityUIProvider::SendCommoditySellRequest> Sending SShopCommoditySellRequest - playerId[2] shopId[9] shopName[SCShop_Admin_lt_base_g] kioskId[84] amount[%d.000000] resourceGUID[%s] autoLoading[1] quantity[%d] transactionMode[ResourceContainer] Cargo Box Data:  [boxSize[8] | unitAmount[15]] [Shops][UI]", t.UTC().Format("2006-01-02T15:04:05.000Z"), preis, quartz, scu)
}
func zeileFehler(t time.Time, art string) string {
	return fmt.Sprintf("<%s> [Error] <CEntityComponentCommodityUIProvider::RmToken_CommodityTransactionResponse> Commodity Transaction Response Error - playerId[2] result[CargoCreationFailed] type[%s] [Shops]", t.UTC().Format("2006-01-02T15:04:05.000Z"), art)
}

func pruefe(t *testing.T, was string, ist, soll any) {
	t.Helper()
	if fmt.Sprint(ist) != fmt.Sprint(soll) {
		t.Errorf("%s: %v statt %v", was, ist, soll)
	}
}

// Der ganze Weg: Einkauf, zwei Teilverkäufe, Kontostand. Jede Bewegung steht genau einmal im Kassenbuch.
func TestHandelGanzerWeg(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 2000000, "Nyx", "Delamar", "Levski")
	b := h.buch()
	pruefe(t, "Kontostand", b.Stand, 2000000)
	kauf := zeileKauf(u.t, 120, 1036801)
	h.logZeile(kauf)
	lauf(h, u, 30, 2000000-1036801, "Nyx", "Delamar", "Levski")
	pruefe(t, "Vorgänge", len(b.Vorgaenge), 1)
	v := b.Vorgaenge[0]
	pruefe(t, "Ware, Ort, Schiff, Status", []any{v.Ware, v.Ort, v.Schiff, v.SCU, v.status()}, []any{"Quartz", "Levski", "Drake Cutlass Black", 120, "offen"})
	pruefe(t, "Buchungen", len(b.Buchungen), 1)
	pruefe(t, "gebunden", b.gebunden(u.t.UnixMilli()), 1036801)
	lauf(h, u, 1800, 963199, "Stanton", "microTech", "Port Tressler")
	h.logZeile(zeileVerkauf(u.t, 50, 600000))
	lauf(h, u, 30, 963199+600000, "Stanton", "microTech", "Port Tressler")
	pruefe(t, "Status", v.status(), "teilweise")
	h.logZeile(zeileVerkauf(u.t, 70, 870960))
	lauf(h, u, 30, 963199+600000+870960, "Stanton", "microTech", "Port Tressler")
	pruefe(t, "Status", v.status(), "abgeschlossen")
	pruefe(t, "Gewinn", v.gewinn(), 600000+870960-1036801)
	pruefe(t, "Buchungen", len(b.Buchungen), 3)
	var s int64
	for _, x := range b.Buchungen {
		s += x.Betrag
		pruefe(t, "Kategorie", x.Kat, "handel")
		pruefe(t, "wiedergefunden", x.Offen, false)
	}
	pruefe(t, "Summe gleich Kontoänderung", s, b.Stand-2000000)
	// Nach dem Neustart liest das Programm dieselbe Datei noch einmal: nichts darf doppelt werden.
	h.flush()
	h2 := newHandel(nil, h.path)
	h2.jetzt = h.jetzt
	h2.logDatei(filepath.Join("LIVE", "Game.log"))
	h2.logZeile(kauf)
	u.t = u.t.Add(time.Minute)
	h2.logPause()
	pruefe(t, "nach Neustart", []int{len(h2.buch().Vorgaenge), len(h2.buch().Buchungen)}, []int{1, 3})
	h2.timer = nil
}

func TestHandelFehlschlagUndVerlust(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 500000, "Stanton", "Hurston", "Lorville")
	b := h.buch()
	h.logZeile(zeileKauf(u.t, 10, 90000))
	h.logZeile(zeileFehler(u.t, "Buying"))
	lauf(h, u, 30, 500000, "Stanton", "Hurston", "Lorville")
	pruefe(t, "fehlgeschlagener Kauf", len(b.Vorgaenge)+len(b.Buchungen), 0)
	h.logZeile(zeileKauf(u.t, 10, 90000))
	lauf(h, u, 30, 410000, "Stanton", "Hurston", "Lorville")
	id := b.Vorgaenge[0].ID
	pruefe(t, "zu viel", h.ausfuehren(handelAuftrag{Op: "verlust", ID: id, SCU: 11}, true) != "", true)
	pruefe(t, "Teilverlust", h.ausfuehren(handelAuftrag{Op: "verlust", ID: id, SCU: 4, Grund: "Bug"}, true), "")
	v := b.Vorgaenge[0]
	pruefe(t, "Verlust", []any{v.status(), v.gewinn(), v.rest()}, []any{"teilweise", -36000, 6})
	pruefe(t, "Rest", h.ausfuehren(handelAuftrag{Op: "verlust", ID: id}, true), "")
	pruefe(t, "alles weg", []any{v.status(), v.gewinn()}, []any{"verloren", -90000})
	z := h.zustand(u.t)
	pruefe(t, "Nettogewinn", z["summe"].(map[string]any)["netto"], -90000)
	pruefe(t, "zurück", h.ausfuehren(handelAuftrag{Op: "verlustZurueck", ID: id}, true), "")
	pruefe(t, "Rest danach", v.rest(), 6)
}

func TestHandelKonto(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 100000, "Stanton")
	b := h.buch()
	lauf(h, u, 5, 0, "Stanton") // kurze Null beim Laden
	pruefe(t, "Null übersehen", b.Stand, 100000)
	lauf(h, u, 30, 97500, "Stanton")
	pruefe(t, "unklar", []any{len(b.Buchungen), b.Buchungen[0].Kat, b.Buchungen[0].Betrag, b.Buchungen[0].Vermutet, h.zustand(u.t)["summe"].(map[string]any)["unklar"]}, []any{1, "sonst", -2500, true, 1})
	pruefe(t, "zuordnen", h.ausfuehren(handelAuftrag{Op: "zuordnen", ID: b.Buchungen[0].ID, Kat: "reparatur", Zweck: "Rumpf"}, false), "")
	pruefe(t, "nicht löschbar", h.ausfuehren(handelAuftrag{Op: "buchungWeg", ID: b.Buchungen[0].ID}, true) != "", true)
	// Kauf mit Ladegebühr in einem Betrag
	h.logZeile(zeileKauf(u.t, 5, 40000))
	lauf(h, u, 30, 97500-41200, "Stanton")
	pruefe(t, "Gebühr", []any{len(b.Buchungen), b.Buchungen[2].Kat, b.Buchungen[2].Betrag, b.Buchungen[2].Vermutet}, []any{3, "gebuehr", -1200, true})
	// Laden
	h.logZeile(fmt.Sprintf("<%s> [Notice] <CEntityComponentShopUIProvider::SendShopBuyRequest> Sending SShopBuyRequest - playerId[2] client_price[1900.000000] itemClassGUID[27] itemName[grin_tractor_01] quantity[1] [Shops]", u.t.Format("2006-01-02T15:04:05.000Z")))
	lauf(h, u, 30, 56300-1900, "Stanton")
	pruefe(t, "Laden", b.Buchungen[3].Kat, "ausruestung")
	// Auftrag verschwindet, Geld kommt
	p := paket(54400, "Stanton")
	dig(p, "actor", "state")["trackedContract"] = map[string]any{"details": map[string]any{"title": "Fracht nach Lorville"}}
	u.t = u.t.Add(time.Second)
	h.frame(p)
	lauf(h, u, 30, 104400, "Stanton")
	x := b.Buchungen[4]
	pruefe(t, "Mission", []any{x.Kat, x.Zweck, x.Betrag, x.Vermutet}, []any{"mission", "Fracht nach Lorville", 50000, true})
	var s int64
	for _, x := range b.Buchungen {
		s += x.Betrag
	}
	pruefe(t, "Summe", s, b.Stand-100000)
}

// Lief das Programm eine Weile nicht, erklärt die Game.log einen Teil der Änderung; der Rest wird einmal verbucht.
func TestHandelPause(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 1000000, "Stanton")
	b := h.buch()
	u.t = u.t.Add(2 * time.Hour)
	h.logZeile(zeileKauf(u.t.Add(-time.Hour), 10, 200000))
	h.logPause()
	lauf(h, u, 60, 750000, "Stanton")
	pruefe(t, "Buchungen", len(b.Buchungen), 2)
	pruefe(t, "Rest", b.Buchungen[1].Betrag, -50000)
	// anderer Kanal, anderes Buch
	h.logDatei(filepath.Join("PTU", "Game.log"))
	h.logPause()
	lauf(h, u, 40, 9, "Stanton")
	pruefe(t, "PTU", []any{h.kanal, h.buch().Stand, len(h.buch().Buchungen)}, []any{"PTU", 9, 0})
	pruefe(t, "LIVE unberührt", b.Stand, 750000)
}

func TestHandelPlanUndHand(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 1000000, "Nyx", "Delamar", "Levski")
	b := h.buch()
	pruefe(t, "Plan", h.ausfuehren(handelAuftrag{Op: "plan", Ware: "Quartz", SCU: 20, Ort: "Levski", Nach: "Port Tressler", Preis: 170000, Erloes: 240000}, true), "")
	pruefe(t, "geplant", b.Vorgaenge[0].status(), "geplant")
	h.logZeile(zeileKauf(u.t, 20, 172800))
	lauf(h, u, 30, 827200, "Nyx", "Delamar", "Levski")
	pruefe(t, "Plan gefüllt", []any{len(b.Vorgaenge), b.Vorgaenge[0].status(), b.Vorgaenge[0].Plan.Nach}, []any{1, "offen", "Port Tressler"})
	pruefe(t, "Kauf von Hand", h.ausfuehren(handelAuftrag{Op: "kauf", Ware: "Gold", SCU: 2, Preis: 12000, Ort: "Hier", Konto: true}, true), "")
	lauf(h, u, 30, 815200, "Nyx", "Delamar", "Levski")
	pruefe(t, "keine doppelte Buchung", []any{len(b.Buchungen), b.Buchungen[1].Offen}, []any{2, false})
	id := b.Vorgaenge[1].ID
	pruefe(t, "Verkauf von Hand", h.ausfuehren(handelAuftrag{Op: "verkauf", ID: id, SCU: 2, Erloes: 15000, Konto: true}, true), "")
	pruefe(t, "Gewinn", b.Vorgaenge[1].gewinn(), 3000)
	pruefe(t, "Löschen", h.ausfuehren(handelAuftrag{Op: "loeschen", ID: id}, true), "")
	pruefe(t, "danach", []int{len(b.Vorgaenge), len(b.Buchungen)}, []int{1, 1})
	pruefe(t, "neu nur am PC", h.ausfuehren(handelAuftrag{Op: "neu"}, false) != "", true)
	pruefe(t, "neu", h.ausfuehren(handelAuftrag{Op: "neu"}, true), "")
	arch, _ := filepath.Glob(filepath.Join(filepath.Dir(h.path), "handel-archiv-LIVE-*.json"))
	pruefe(t, "Archiv", []int{len(arch), len(h.buch().Vorgaenge)}, []int{1, 0})
}

func TestPerioden(t *testing.T) {
	loc, err := time.LoadLocation("Europe/Berlin")
	if err != nil {
		t.Skip("keine Zeitzonen")
	}
	now := time.Date(2026, 12, 23, 1, 0, 0, 0, loc) // Mittwoch
	ms := func(d, h int) int64 { return time.Date(2026, 12, d, h, 0, 0, 0, loc).UnixMilli() }
	b := &buch{Buchungen: []*buchung{{T: ms(22, 23), Betrag: -100, Kat: "handel"}, {T: ms(23, 0), Betrag: 160, Kat: "handel"}, {T: ms(20, 12), Betrag: 50, Kat: "mission"}, {T: ms(23, 0), Betrag: 999, Kat: "transfer"}},
		Vorgaenge: []*vorgang{{T: ms(22, 23), SCU: 1, Kosten: 100, Verkaeufe: []posten{{T: ms(23, 0), SCU: 1, Erloes: 160}}}},
		Verlauf:   [][2]int64{{ms(20, 12), 1050}, {ms(22, 23), 950}, {ms(23, 0), 2109}}}
	d := b.perioden("tag", 14, now)
	pruefe(t, "heute", []int64{d[13].Ein, d[13].Aus, d[13].Netto, d[13].Stand, d[13].Geb}, []int64{160, 0, 60, 2109, 0})
	pruefe(t, "gestern", []int64{d[12].Ein, d[12].Aus, d[12].Netto, d[12].Stand, d[12].Geb}, []int64{0, 100, 0, 950, 100})
	w := b.perioden("woche", 12, now)
	pruefe(t, "Woche", []any{time.UnixMilli(w[11].T).In(loc).Weekday(), w[11].Netto, w[10].Netto}, []any{time.Monday, 60, 50})
	m := b.perioden("monat", 12, now)
	pruefe(t, "Monat", []any{m[11].Netto, time.UnixMilli(m[0].T).In(loc).Format("2006-01-02")}, []any{110, "2026-01-01"})
}

func testUEX(h *handel) {
	z := func(v zahl) *zahl { return &v }
	h.uex.d = uexDaten{PreiseT: h.jetzt().UnixMilli(), StammT: h.jetzt().UnixMilli(), WegeT: h.jetzt().UnixMilli(),
		Waren: []uexWare{{ID: 1, UUID: quartz, Name: "Quartz"}, {ID: 2, Name: "Widow", Illegal: 1}, {ID: 3, Name: "Gold"}},
		Terminals: []uexTerminal{
			{ID: 10, Orbit: 100, SysID: 1, Name: "Admin - Port Tressler", Station: "Port Tressler", System: "Stanton", Planet: "microTech", Da: z(1)},
			{ID: 11, Orbit: 101, SysID: 1, Name: "TDD - Lorville", Stadt: "Lorville", System: "Stanton", Planet: "Hurston", Da: z(1)},
			{ID: 12, Orbit: 200, SysID: 2, Name: "Levski", Stadt: "Levski", System: "Nyx", Planet: "Delamar", Da: z(1)},
			{ID: 13, Orbit: 100, SysID: 1, Name: "Weg", Station: "Alt", System: "Stanton", Da: z(0)}},
		Wege: []uexWeg{{Von: 100, Nach: 101, Gm: 30}, {Von: 100, Nach: 200, Gm: 90}},
		Preise: []uexPreis{
			{Ware: 1, Terminal: 10, Kauf: 1000, Lager: 30, StKauf: 5, T: 5, Name: "Quartz"},
			{Ware: 1, Terminal: 11, Verkauf: 1500, Bedarf: 500, StVerk: 2, T: 3, Name: "Quartz"},
			{Ware: 1, Terminal: 12, Verkauf: 1800, Bedarf: 10, StVerk: 3, T: 3, Name: "Quartz"},
			{Ware: 1, Terminal: 13, Verkauf: 9999, Bedarf: 900, StVerk: 1, T: 3, Name: "Quartz"},
			{Ware: 2, Terminal: 10, Kauf: 10, Lager: 99, StKauf: 5, Name: "Widow"}, {Ware: 2, Terminal: 11, Verkauf: 9000, Bedarf: 99, StVerk: 1, Name: "Widow"},
			{Ware: 3, Terminal: 10, Kauf: 5000, Lager: 0, StKauf: 1, Name: "Gold"}, {Ware: 3, Terminal: 11, Verkauf: 6000, Bedarf: 0, StVerk: 7, Name: "Gold"}}}
	h.uex.index()
}

func TestQuantumzeit(t *testing.T) {
	// Sollwerte: TravelTime10GMSeconds aus dem Datensatz (Bolt, Eos, Allegro: mittel, klein, sehr groß)
	for soll, q := range map[float64]antrieb{79: {231792, 5549.28, 7995.428}, 67: {199272.7, 7685.182, 20041.36}, 88: {1262910, 2404.215, 21945}} {
		if d := q.sekunden(10e6) - soll; d > 0.55 || d < -0.55 {
			t.Errorf("%v: %v statt %v s", q, q.sekunden(10e6), soll)
		}
	}
	pruefe(t, "ohne Strecke, ohne Antrieb, ohne Beschleunigung", []any{antrieb{1, 1, 1}.sekunden(0), antrieb{}.sekunden(5), antrieb{v: 100}.sekunden(500)}, []any{0.0, 0.0, 5.0})
	h, _ := testHandel(t)
	for k, q := range h.antrieb {
		if q.v > 0 && (q.a1 <= 0 || q.a2 < q.a1) {
			t.Errorf("%s: Beschleunigung fehlt: %v", k, q)
		}
	}
}

func TestRouten(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 1000000, "Stanton", "microTech", "Port Tressler")
	testUEX(h)
	f := routenFilter{Schiff: "DRAK_Cutlass_Black"}
	hol := func() []route { return h.routen(f)["routen"].([]route) }
	r := hol()
	if len(r) != 1 {
		t.Fatalf("%d Routen: %+v", len(r), r)
	}
	// 30 SCU Lager nach Lorville: 15.000 Gewinn; nach Levski nimmt nur 10 SCU: 8.000
	pruefe(t, "beste", []any{r[0].Nach, r[0].SCU, r[0].Invest, r[0].Erloes, r[0].Gewinn, r[0].Grenze}, []any{"Lorville", 30, 30000, 45000, 15000, "lager"})
	pruefe(t, "Frachtraum aus der Tabelle", h.fracht["drak_cutlass_black"], 46)
	flug := 2 * h.antrieb["drak_cutlass_black"].sekunden(30e6) / 60   // hin und zurück
	if d := *r[0].Eta - 4.32; d > 0.01 || d < -0.01 || r[0].Schnitt { // wie auf der UEX-Website: 30 Gm = 4m 19s
		t.Errorf("ETA %v, Schnitt %v", *r[0].Eta, r[0].Schnitt)
	}
	soll := 10 + flug
	if d := *r[0].Minuten - soll; d > 0.06 || d < -0.06 {
		t.Errorf("Minuten %v statt %v", *r[0].Minuten, soll)
	}
	if d := *r[0].Flug - flug; d > 0.06 || d < -0.06 {
		t.Errorf("Flug %v statt %v", *r[0].Flug, flug)
	}
	if d := float64(*r[0].Stunde) - 15000 / *r[0].Minuten * 60; d > 1 || d < -1 {
		t.Errorf("je Stunde %v", *r[0].Stunde)
	}
	kurz := *r[0].Minuten
	for lade, soll := range map[float64]float64{25: kurz + 15, 0: kurz, 999: kurz} { // einstellbar; Unsinn fällt auf 10 zurück
		f.Lade = lade
		if d := *hol()[0].Minuten - soll; d > 0.06 || d < -0.06 {
			t.Errorf("Ladezeit %v: %v statt %v", lade, *hol()[0].Minuten, soll)
		}
	}
	f.Lade = 0
	f.Lager, f.Bedarf = true, true
	r = hol()
	pruefe(t, "ohne Lager und Bedarf", []any{len(r), r[0].Ware, r[0].Nach, r[0].SCU, r[0].Gewinn, r[1].Ware, r[1].Leer, r[1].Voll}, []any{2, "Gold", "Lorville", 46, 46000, "Quartz", false, false})
	f.Budget = 5000
	r = hol()
	pruefe(t, "Budget", []any{len(r), r[0].Ware, r[0].Nach, r[0].SCU, r[0].Grenze}, []any{2, "Quartz", "Levski", 5, "geld"})
	f = routenFilter{Schiff: "DRAK_Cutlass_Black", Illegal: true, Systeme: []string{"Nyx"}}
	r = hol()
	pruefe(t, "nur Nyx", []any{len(r), r[0].Nach}, []any{1, "Levski"})
	f.Systeme = nil
	pruefe(t, "Illegales", hol()[0].Ware, "Widow")
	h.logZeile(zeileKauf(u.t, 20, 20000))
	lauf(h, u, 30, 980000, "Stanton", "microTech", "Port Tressler")
	fr := h.routen(f)["fracht"].([]map[string]any)
	z := fr[0]["ziele"].([]route)
	pruefe(t, "Fracht an Bord", []any{z[0].Nach, z[0].Gewinn}, []any{"Lorville", 10000})
}

func TestUEXLaden(t *testing.T) {
	h, u := testHandel(t)
	var wege []string
	h.uex.hol = func(p string, z any) error {
		wege = append(wege, p)
		s := map[string]string{"terminals?type=commodity": `[{"id":"10","id_star_system":1,"id_orbit":5,"name":"A","is_available_live":1,"moon_name":null}]`, "commodities": `[{"id":1,"uuid":"` + strings.ToUpper(quartz) + `","name":"Quartz","is_illegal":false}]`,
			"commodities_prices_all": `[{"id_commodity":1,"id_terminal":10,"price_buy":"12.5","status_buy":null,"scu_buy":3}]`}[p]
		if s == "" {
			return fmt.Errorf("weg")
		}
		return json.Unmarshal([]byte(s), z)
	}
	fertig := make(chan bool, 1)
	h.uex.fertig = func() { fertig <- true }
	h.uex.auffrischen(u.t)
	<-fertig
	pruefe(t, "geladen", []any{len(wege), h.uex.d.Preise[0].Kauf, h.uex.fehler, h.uex.wareName(quartz)}, []any{4, 12.5, "", "Quartz"})
	h.uex.auffrischen(u.t.Add(30 * time.Minute))
	time.Sleep(20 * time.Millisecond)
	pruefe(t, "Zwischenspeicher", len(wege), 4)
	if _, err := os.Stat(h.uex.path); err != nil {
		t.Error(err)
	}
}

// Die Kennung stammt aus einer echten Game.log (StarCargoTracker, Oktober 2026).
func TestWarenNamen(t *testing.T) {
	u := newUEXStore(filepath.Join(t.TempDir(), "x.json"))
	pruefe(t, "aus der Tabelle", u.wareName("98AA6A70-80e7-41d7-9128-9692053d57a2"), "Construction Materials")
	u.d.Waren = []uexWare{{ID: 1, Name: "Construction  materials"}}
	u.index()
	pruefe(t, "Schreibweise von UEX", u.wareName("98aa6a70-80e7-41d7-9128-9692053d57a2"), "Construction  materials")
	pruefe(t, "unbekannt", u.wareName("00000000-0000-0000-0000-000000000000"), "")
}
