package main

import (
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"testing"
	"time"
)

// Filter, Rückfracht und gemessene Routendauer (5.18.0). Alle Orte, Preise und Zeiten sind erfunden.

func TestKisten(t *testing.T) {
	lies := func(s string) kisten {
		var k kisten
		if err := json.Unmarshal([]byte(s), &k); err != nil {
			t.Fatal(err)
		}
		return k
	}
	pruefe(t, "Text von UEX", lies(`"1,2,4,8"`), []int{1, 2, 4, 8})
	pruefe(t, "ungeordnet und doppelt", lies(`"16, 8,8"`), []int{8, 16})
	pruefe(t, "Liste aus dem Zwischenspeicher", lies(`[8,16]`), []int{8, 16})
	pruefe(t, "eine Zahl", lies(`32`), []int{32})
	pruefe(t, "nichts", []any{len(lies(`null`)), len(lies(`""`)), len(lies(`false`))}, []any{0, 0, 0})
	b, _ := json.Marshal(uexPreis{Kisten: kisten{1, 2, 4}})
	var p uexPreis
	json.Unmarshal(b, &p)
	pruefe(t, "hin und zurück durch den Zwischenspeicher", p.Kisten, []int{1, 2, 4})

	alle := kisten{1, 2, 4, 8, 16, 24, 32}
	g := func(a, b kisten, ab int) string { k, da := gemeinsam(a, b, ab); return fmt.Sprint([]int(k), da) }
	pruefe(t, "Ziel nimmt nur kleine", g(alle, kisten{1, 2, 4, 8}, 0), "[1 2 4 8] true")
	pruefe(t, "ab 16", g(kisten{1, 2, 4, 8, 16, 24}, kisten{8, 16, 24, 32}, 16), "[16 24] true")
	pruefe(t, "nur eine Seite bekannt", g(nil, kisten{8, 16}, 0), "[8 16] true")
	pruefe(t, "nichts bekannt", g(nil, nil, 8), "[] false")
	pruefe(t, "nichts gemeinsam", g(kisten{16, 24, 32}, kisten{1, 2, 4, 8}, 0), "[] true")

	for _, x := range []struct {
		n    float64
		k    kisten
		soll float64
	}{{46, kisten{1, 2, 4, 8}, 46}, {46.9, alle, 46}, {46, kisten{8, 16, 24, 32}, 40}, {46, kisten{16, 24}, 40}, {47.5, kisten{16, 24}, 40}, {48, kisten{16, 24}, 48},
		{15, kisten{16, 24}, 0}, {30, kisten{24, 32}, 24}, {55, kisten{24, 32}, 48}, {46, kisten{24, 32}, 32}, {4608.9, kisten{24, 32}, 4608}, {5000, kisten{24, 32}, 5000},
		{1e6, kisten{16, 24}, 1e6}, {1e6 + 7, kisten{16, 24}, 1e6}, {7, kisten{3, 5}, 6}, {7, kisten{8}, 0}, {0.5, alle, 0}, {46, nil, 0}} {
		pruefe(t, fmt.Sprintf("packen %v in %v", x.n, x.k), packen(x.n, x.k), x.soll)
	}
	pruefe(t, "Median", []any{median(nil), median([]float64{5}), median([]float64{30, 20}), median([]float64{60, 20, 22})}, []any{0, 5, 25, 22})
}

// Vier Orte ab Port Tressler: eine Stadt auf einem Planeten, eine Stadt auf einem Asteroiden, ein Außenposten auf einem Mond.
func testUEXFilter(h *handel) {
	z := func(v zahl) *zahl { return &v }
	now := h.jetzt().Unix()
	std := func(n float64) zahl { return zahl(float64(now) - n*3600) } // Meldung vor n Stunden
	alle, klein := kisten{1, 2, 4, 8, 16, 24, 32}, kisten{1, 2, 4, 8}
	h.uex.d = uexDaten{V: uexFassung, PreiseT: h.jetzt().UnixMilli(), StammT: h.jetzt().UnixMilli(), WegeT: h.jetzt().UnixMilli(),
		Waren: []uexWare{{ID: 1, Name: "Quartz"}, {ID: 2, Name: "Gold"}, {ID: 3, Name: "Titanium"}, {ID: 4, Name: "Medical Supplies"}, {ID: 5, Name: "Widow", Illegal: 1}},
		Terminals: []uexTerminal{
			{ID: 10, Orbit: 100, SysID: 1, Name: "Admin - Port Tressler", Station: "Port Tressler", System: "Stanton", Planet: "microTech", Da: z(1), Lade: 1},
			{ID: 11, Orbit: 101, SysID: 1, Name: "TDD - Lorville", Stadt: "Lorville", System: "Stanton", Planet: "Hurston", Da: z(1), Lade: 1},
			{ID: 12, Orbit: 200, SysID: 2, Name: "Levski", Stadt: "Levski", System: "Nyx", Da: z(1), Lade: 1},
			{ID: 15, Orbit: 102, SysID: 1, Name: "Shubin SAL-2", Aussen: "Shubin Mining Facility SAL-2", System: "Stanton", Planet: "microTech", Mond: "Calliope", Da: z(1)}},
		Wege: []uexWeg{{Von: 100, Nach: 101, Gm: 30}, {Von: 100, Nach: 200, Gm: 90}, {Von: 100, Nach: 102, Gm: 5}},
		Preise: []uexPreis{
			{Ware: 1, Terminal: 10, Kauf: 1000, Lager: 100, StKauf: 5, T: std(2), Name: "Quartz", Kisten: alle},
			{Ware: 1, Terminal: 11, Verkauf: 1500, Bedarf: 500, StVerk: 2, T: std(30), Name: "Quartz", Kisten: klein},
			{Ware: 1, Terminal: 12, Verkauf: 1400, Bedarf: 500, StVerk: 2, T: std(1), Name: "Quartz", Kisten: alle},
			{Ware: 1, Terminal: 15, Verkauf: 1600, Bedarf: 500, StVerk: 2, T: std(1), Name: "Quartz", Kisten: kisten{8, 16}},
			// Rückfracht: Gold lohnt ab Lorville, Medical Supplies ab Levski, Titanium ab dem Außenposten bringt fast nichts
			{Ware: 2, Terminal: 11, Kauf: 5000, Lager: 100, StKauf: 5, T: std(1), Name: "Gold", Kisten: alle},
			{Ware: 2, Terminal: 10, Verkauf: 5500, Bedarf: 500, StVerk: 2, T: std(1), Name: "Gold", Kisten: alle},
			{Ware: 4, Terminal: 12, Kauf: 1000, Lager: 100, StKauf: 5, T: std(1), Name: "Medical Supplies", Kisten: alle},
			{Ware: 4, Terminal: 10, Verkauf: 2000, Bedarf: 500, StVerk: 2, T: std(1), Name: "Medical Supplies", Kisten: alle},
			{Ware: 3, Terminal: 15, Kauf: 100, Lager: 100, StKauf: 5, T: std(1), Name: "Titanium", Kisten: alle},
			{Ware: 3, Terminal: 10, Verkauf: 110, Bedarf: 500, StVerk: 2, T: std(1), Name: "Titanium", Kisten: alle},
			{Ware: 5, Terminal: 11, Kauf: 10, Lager: 100, StKauf: 5, T: std(1), Name: "Widow", Kisten: alle},
			{Ware: 5, Terminal: 10, Verkauf: 9000, Bedarf: 500, StVerk: 2, T: std(1), Name: "Widow", Kisten: alle}}}
	h.uex.index()
}

func TestRoutenFilter(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 1000000, "Stanton", "microTech", "Port Tressler")
	testUEXFilter(h)
	const sal, lor, pt = "Shubin Mining Facility SAL-2|Stanton", "Lorville|Stanton", "Port Tressler|Stanton"
	beste := func(f routenFilter) string { // Ziel, Menge, Gewinn, Grenze, größte Kiste
		f.Schiff = "DRAK_Cutlass_Black"
		r := h.routen(f)["routen"].([]route)
		if len(r) == 0 {
			return "keine"
		}
		if len(r) != 1 {
			t.Errorf("%d Routen statt einer: %+v", len(r), r)
		}
		return fmt.Sprint(r[0].Nach, " ", r[0].SCU, " ", r[0].Gewinn, " ", r[0].Grenze, " ", r[0].Kiste)
	}
	// Der Außenposten zahlt am meisten, nimmt aber nur Kisten zu 8 und 16 SCU: 40 statt 46 SCU
	pruefe(t, "ohne Filter", beste(routenFilter{}), "Shubin Mining Facility SAL-2 40 24000 kiste 16")
	pruefe(t, "nur automatisches Beladen", beste(routenFilter{Auto: true}), "Lorville 46 23000 raum 8")
	pruefe(t, "nicht auf Planeten und Monden: der Asteroid bleibt", beste(routenFilter{Frei: true}), "Levski 46 18400 raum 32")
	pruefe(t, "Ort ausgeschlossen", beste(routenFilter{Ohne: []string{sal}}), "Lorville 46 23000 raum 8")
	pruefe(t, "zwei Orte ausgeschlossen", beste(routenFilter{Ohne: []string{sal, lor}}), "Levski 46 18400 raum 32")
	pruefe(t, "nur der Name, andere Schreibweise", beste(routenFilter{Ohne: []string{"shubin mining facility sal 2", "LORVILLE"}}), "Levski 46 18400 raum 32")
	pruefe(t, "Einkaufsort ausgeschlossen", beste(routenFilter{Ohne: []string{pt}}), "keine")
	pruefe(t, "Preise höchstens 24 Stunden alt", beste(routenFilter{Alter: 24, Ohne: []string{sal}}), "Levski 46 18400 raum 32")
	pruefe(t, "Preise höchstens 48 Stunden alt", beste(routenFilter{Alter: 48, Ohne: []string{sal}}), "Lorville 46 23000 raum 8")
	pruefe(t, "Preise höchstens 1,5 Stunden alt: der Einkauf ist älter", beste(routenFilter{Alter: 1.5}), "keine")
	pruefe(t, "Kisten ab 16 SCU", beste(routenFilter{Kiste: 16}), "Shubin Mining Facility SAL-2 32 19200 kiste 16")
	pruefe(t, "Kisten ab 24 SCU", beste(routenFilter{Kiste: 24}), "Levski 32 12800 kiste 32")
	pruefe(t, "Kisten ab 64 SCU gibt es nicht", beste(routenFilter{Kiste: 64}), "keine")
	// UEX nennt die Kistengrößen nicht bei jedem Preis. Kennt sie nur einer der beiden Orte, gelten seine für beide. Kennt
	// sie keiner, bleibt die Menge ungerundet, und eine Mindestgröße lässt sich nicht zusagen.
	pr, nurLevski := h.uex.d.Preise, []string{sal, lor}
	pr[0].Kisten = nil // Quartz kaufen in Port Tressler
	pruefe(t, "Kisten nur am Ziel bekannt: 16 und 24 SCU", beste(routenFilter{Kiste: 16, Ohne: nurLevski}), "Levski 40 16000 kiste 32")
	pr[2].Kisten = nil // Quartz verkaufen in Levski
	pruefe(t, "Kisten unbekannt, ohne Filter", beste(routenFilter{Ohne: nurLevski}), "Levski 46 18400 raum 0")
	pruefe(t, "Kisten unbekannt, Kisten ab 2 SCU", beste(routenFilter{Kiste: 2, Ohne: nurLevski}), "keine")
	pr[0].Kisten, pr[2].Kisten = kisten{1, 2, 4, 8, 16, 24, 32}, kisten{1, 2, 4, 8, 16, 24, 32}
	// Mindestreserve: Vom Kontostand von 1.000.000 bleiben 980.000 liegen, 20.000 kaufen 20 SCU.
	pruefe(t, "Mindestreserve", beste(routenFilter{Reserve: 980000}), "Lorville 20 10000 geld 8")
	pruefe(t, "kleine Menge: genannt wird die größte Kiste, die beide Orte handeln", beste(routenFilter{Reserve: 995000, Ohne: []string{sal, lor}}), "Levski 5 2000 geld 32")
	pruefe(t, "Reserve über dem Kontostand", beste(routenFilter{Reserve: 2000000}), "keine")
	pruefe(t, "Budget und Reserve: das kleinere gilt", beste(routenFilter{Budget: 50000, Reserve: 980000}), "Lorville 20 10000 geld 8")
	pruefe(t, "Budget allein gilt wie bisher", beste(routenFilter{Budget: 30000}), "Lorville 30 15000 geld 8")
	pruefe(t, "ohne Budget zählt die Reserve nicht", beste(routenFilter{Reserve: 2000000, OhneGeld: true}), "Shubin Mining Facility SAL-2 40 24000 kiste 16")
	out := h.routen(routenFilter{Schiff: "DRAK_Cutlass_Black", Reserve: 980000})
	pruefe(t, "Budget und Reserve in der Antwort", []any{out["budget"], out["reserve"], out["mitGeld"]}, []any{20000, 980000, true})
	orte, _ := json.Marshal(out["orte"])
	pruefe(t, "Orte zur Auswahl, nach System und Name", string(orte), `[{"n":"Levski","s":"Nyx"},{"n":"Lorville","s":"Stanton"},{"n":"Port Tressler","s":"Stanton"},{"n":"Shubin Mining Facility SAL-2","s":"Stanton"}]`)
	r := h.routen(routenFilter{Schiff: "DRAK_Cutlass_Black", Ohne: []string{sal}})["routen"].([]route)[0]
	pruefe(t, "Kisten und Beladen in der Route", []any{r.Kiste, r.KisteVon, r.VonAuto, r.NachAuto, r.Summe, r.Rueck == nil}, []any{8, 32, true, true, 23000, true})

	// Fracht an Bord: die Ortsfilter gelten auch für die Verkaufsorte
	h.logZeile(zeileKauf(u.t, 20, 20000))
	lauf(h, u, 30, 980000, "Stanton", "microTech", "Port Tressler")
	bord := func(f routenFilter) string {
		z := h.routen(f)["fracht"].([]map[string]any)[0]["ziele"].([]route)
		s := ""
		for _, x := range z {
			s += x.Nach + " "
		}
		return s
	}
	h.buch().Vorgaenge[0].Ware, h.buch().Vorgaenge[0].GUID = "Quartz", ""
	pruefe(t, "an Bord, ohne Filter", bord(routenFilter{}), "Shubin Mining Facility SAL-2 Lorville Levski ")
	pruefe(t, "an Bord, nur automatisches Beladen, Preise höchstens 24 Stunden", bord(routenFilter{Auto: true, Alter: 24}), "Levski ")
}

func TestRueckfracht(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 1000000, "Stanton", "microTech", "Port Tressler")
	testUEXFilter(h)
	const sal, lor = "Shubin Mining Facility SAL-2|Stanton", "Lorville|Stanton"
	hol := func(f routenFilter) route {
		f.Schiff = "DRAK_Cutlass_Black"
		r := h.routen(f)["routen"].([]route)
		if len(r) != 1 {
			t.Fatalf("%d Routen statt einer: %+v", len(r), r)
		}
		return r[0]
	}
	nah := func(was string, ist *float64, soll float64) {
		t.Helper()
		if ist == nil {
			t.Errorf("%s: unbekannt statt %v", was, soll)
		} else if math.Abs(*ist-soll) > 0.06 {
			t.Errorf("%s: %v statt %v", was, *ist, soll)
		}
	}
	qt := h.antrieb["drak_cutlass_black"]
	f30, f90, f5 := qt.sekunden(30e6)/60, qt.sekunden(90e6)/60, qt.sekunden(5e6)/60

	// Ohne den Schalter bleibt alles wie bisher: Der Außenposten ist das beste Ziel.
	r := hol(routenFilter{})
	pruefe(t, "aus", []any{r.Nach, r.Summe, r.Rueck == nil}, []any{"Shubin Mining Facility SAL-2", 24000, true})
	nah("aus: Rundreise", r.Minuten, 10+2*f5)
	nah("aus: hin", r.Hin, 10+f5)
	nah("aus: zurück leer", r.Zurueck, f5)

	// Mit Rückfracht gewinnt in Stanton Lorville: 23.000 hin, 23.000 mit Gold zurück. Das Laden für den Rückweg kostet zehn Minuten mehr.
	stanton := []string{"Stanton"}
	r = hol(routenFilter{Rueck: true, Systeme: stanton})
	pruefe(t, "an: Ziel, Hinfracht, Summe", []any{r.Nach, r.Gewinn, r.Summe, r.Rendite}, []any{"Lorville", 23000, 46000, 50})
	if r.Rueck == nil {
		t.Fatal("keine Rückfracht")
	}
	pruefe(t, "an: Rückfracht", []any{r.Rueck.Ware, r.Rueck.SCU, r.Rueck.Invest, r.Rueck.Erloes, r.Rueck.Gewinn, r.Rueck.Grenze, r.Rueck.VonTerm, r.Rueck.NachTerm, r.Rueck.Kiste},
		[]any{"Gold", 46, 230000, 253000, 23000, "raum", "TDD - Lorville", "Admin - Port Tressler", 32})
	nah("an: Rundreise", r.Minuten, 20+2*f30)
	nah("an: zurück beladen", r.Zurueck, 10+f30)
	nah("an: Quantumflug hin und zurück", r.Flug, 2*f30)
	pruefe(t, "an: je Stunde aus der Summe", *r.Stunde, int64(math.Round(46000 / *r.Minuten * 60)))
	pruefe(t, "an: nichts gemessen", []any{r.HinN, r.ZurueckN}, []any{0, 0})

	// Am Außenposten gibt es nur Titanium für 400 Gewinn: Das lohnt die zehn Minuten nicht, die Rundreise bleibt leer zurück.
	r = hol(routenFilter{Rueck: true, Ohne: []string{lor}, Systeme: stanton})
	pruefe(t, "lohnt nicht", []any{r.Nach, r.Summe, r.Rueck == nil}, []any{"Shubin Mining Facility SAL-2", 24000, true})
	nah("lohnt nicht: Rundreise", r.Minuten, 10+2*f5)

	// Der Systemfilter gilt für das Ziel, nicht für den Verkauf der Rückfracht am Startort.
	r = hol(routenFilter{Rueck: true, Systeme: []string{"Nyx"}})
	pruefe(t, "Ziel in Nyx, Rückfracht nach Stanton", []any{r.Nach, r.Gewinn, r.Rueck != nil && r.Rueck.Ware == "Medical Supplies", r.Summe}, []any{"Levski", 18400, true, 18400 + 46000})
	nah("Nyx: Rundreise", r.Minuten, 20+2*f90)
	// Ohne Systemfilter ist das auch die beste Rundreise nach Gewinn: 64.400 gegen 46.000 über Lorville.
	pruefe(t, "beste Rundreise nach Gewinn", hol(routenFilter{Rueck: true}).Nach, "Levski")

	// Verbotene Ware kommt auch als Rückfracht nur mit dem Schalter.
	r = hol(routenFilter{Rueck: true, Illegal: true, Systeme: stanton})
	pruefe(t, "verbotene Rückfracht", []any{r.Nach, r.Rueck != nil && r.Rueck.Ware == "Widow" && r.Rueck.Illegal}, []any{"Lorville", true})

	// Das Geld für die Rückfracht: was nach dem Verkauf der Hinfracht da ist, abzüglich der Reserve.
	// 23.000 kaufen 23 SCU Quartz (11.500 Gewinn), danach kaufen 34.500 sechs SCU Gold. Bei zehn Minuten Ladezeit lohnen die
	// 3.000 Gewinn den Aufwand nicht, bei einer Minute schon.
	r = hol(routenFilter{Rueck: true, Reserve: 977000, Ohne: []string{sal}, Systeme: stanton})
	pruefe(t, "kleine Rückfracht lohnt die Ladezeit nicht", []any{r.SCU, r.Gewinn, r.Rueck == nil, r.Summe}, []any{23, 11500, true, 11500})
	r = hol(routenFilter{Rueck: true, Reserve: 977000, Ohne: []string{sal}, Systeme: stanton, Lade: 1})
	pruefe(t, "Geld für die Rückfracht", []any{r.SCU, r.Gewinn, r.Rueck != nil && r.Rueck.SCU == 6 && r.Rueck.Grenze == "geld", r.Summe}, []any{23, 11500, true, 14500})
	nah("kurze Ladezeit: Rundreise", r.Minuten, 2+2*f30)
	// Ein festes Budget gilt je Einkauf.
	r = hol(routenFilter{Rueck: true, Budget: 10000, Ohne: []string{sal}, Systeme: stanton, Lade: 1})
	pruefe(t, "festes Budget", []any{r.SCU, r.Rueck != nil && r.Rueck.SCU == 2}, []any{10, true})

	// Die Filter gelten auch für die Rückfracht. Gold ab Lorville nach Port Tressler: zurück ginge Quartz. Dessen Preise sind
	// 2 und 30 Stunden alt, Lorville nimmt es nur in Kisten bis 8 SCU, und Lorville liegt auf einem Planeten.
	gold := func(f routenFilter) string {
		f.Schiff, f.Ab, f.Rueck = "DRAK_Cutlass_Black", "alle", true
		for _, x := range h.routen(f)["routen"].([]route) {
			if x.Ware == "Gold" {
				if x.Rueck == nil {
					return "leer zurück"
				}
				return fmt.Sprint(x.Rueck.Ware, " ", x.Rueck.SCU, " ", x.Rueck.Gewinn, " ", x.Rueck.Kiste, "/", x.Rueck.KisteVon)
			}
		}
		return "keine Route"
	}
	pruefe(t, "Gegenrichtung ohne Filter", gold(routenFilter{}), "Quartz 46 23000 8/32")
	pruefe(t, "Gegenrichtung: Preise höchstens 48 Stunden alt", gold(routenFilter{Alter: 48}), "Quartz 46 23000 8/32")
	pruefe(t, "Gegenrichtung: Preise höchstens 24 Stunden alt", gold(routenFilter{Alter: 24}), "leer zurück")
	pruefe(t, "Gegenrichtung: Kisten ab 16 SCU", gold(routenFilter{Kiste: 16}), "leer zurück")
	pruefe(t, "Gegenrichtung: Lorville ausgeschlossen", gold(routenFilter{Ohne: []string{lor}}), "keine Route")
	pruefe(t, "Gegenrichtung: nicht auf Planeten", gold(routenFilter{Frei: true}), "keine Route")

	// Sortiert nach Verdienst je Stunde zählt die ganze Rundreise.
	r = hol(routenFilter{Rueck: true, Sort: "stunde"})
	soll, hoch := "", 0.0
	for ziel, v := range map[string]float64{"Lorville": 46000 / (20 + 2*f30), "Shubin Mining Facility SAL-2": 24000 / (10 + 2*f5), "Levski": 64400 / (20 + 2*f90)} {
		if v > hoch {
			soll, hoch = ziel, v
		}
	}
	pruefe(t, "nach Stunde", r.Nach, soll)
	pruefe(t, "nach Stunde: Wert", *r.Stunde, int64(math.Round(float64(r.Summe) / *r.Minuten * 60)))
}

// fahre bucht einen Durchgang, wie ihn die Game.log meldet: Einkauf und Verkauf mit festen Zeiten.
func fahre(h *handel, t0 time.Time, min float64, ware, von, nach, schiff string, scu float64, kauf, erloes int64) *vorgang {
	b := h.buch()
	v := h.kauf(b, t0.UnixMilli(), ware, "", von, schiff, scu, kauf, false)
	h.verkauf(b, t0.Add(time.Duration(min*float64(time.Minute))).UnixMilli(), ware, "", nach, scu, erloes, false, v.ID)
	return v
}

func TestEigeneRouten(t *testing.T) {
	h, u := testHandel(t)
	lauf(h, u, 30, 1000000, "Stanton", "microTech", "Port Tressler")
	b := h.buch()
	const cut, max = "Drake Cutlass Black", "MISC Freelancer MAX"
	t0 := u.t.Add(-100 * time.Hour)
	// Drei Durchgänge, einer davon unterbrochen: Der Median bleibt bei 22 Minuten, der Durchschnitt läge bei 34.
	fahre(h, t0, 20, "Quartz", "Port Tressler", "Lorville", cut, 30, 30000, 45000)
	fahre(h, t0.Add(2*time.Hour), 60, "Quartz", "Port Tressler", "Lorville", cut, 30, 30000, 41000)
	fahre(h, t0.Add(4*time.Hour), 22, "Quartz", "Port Tressler", "Lorville", cut, 30, 30000, 52000)
	// Zurück: zwei Durchgänge (gerade Anzahl: Mittel der beiden mittleren)
	fahre(h, t0.Add(1*time.Hour), 30, "Gold", "Lorville", "Port Tressler", cut, 10, 50000, 60000)
	fahre(h, t0.Add(3*time.Hour), 20, "Gold", "Lorville", "Port Tressler", cut, 10, 50000, 70000)
	// Mit einem anderen Schiff: eigene Zeile
	fahre(h, t0.Add(6*time.Hour), 40, "Quartz", "Port Tressler", "Lorville", max, 100, 100000, 150000)
	// Eine Fahrt, zwei Waren, eine davon in zwei Käufen: ein Durchgang mit dem Gewinn aller drei
	a := t0.Add(10 * time.Hour)
	v1 := h.kauf(b, a.UnixMilli(), "Quartz", "", "Port Tressler", cut, 20, 20000, false)
	v2 := h.kauf(b, a.Add(time.Minute).UnixMilli(), "Quartz", "", "Port Tressler", cut, 10, 10000, false)
	v3 := h.kauf(b, a.Add(2*time.Minute).UnixMilli(), "Gold", "", "Port Tressler", cut, 5, 25000, false)
	h.verkauf(b, a.Add(25*time.Minute).UnixMilli(), "Quartz", "", "Levski", 30, 45000, false, 0) // verteilt sich auf beide Käufe
	h.verkauf(b, a.Add(26*time.Minute).UnixMilli(), "Gold", "", "Levski", 5, 30000, false, 0)
	pruefe(t, "Verkauf auf beide Käufe verteilt", []any{v1.rest(), v2.rest(), v3.rest()}, []any{0, 0, 0})
	// Was nicht zählt
	fahre(h, t0.Add(20*time.Hour), 200, "Quartz", "Port Tressler", "Area18", cut, 5, 5000, 9000) // über drei Stunden: unterbrochen
	fahre(h, t0.Add(30*time.Hour), 0.5, "Quartz", "Port Tressler", "Area18", cut, 5, 5000, 9000) // unter einer Minute
	fahre(h, t0.Add(31*time.Hour), 20, "Quartz", "Area18", "Area 18", cut, 5, 5000, 9000)        // derselbe Ort
	fahre(h, t0.Add(32*time.Hour), 20, "Quartz", "", "Area18", cut, 5, 5000, 9000)               // Einkaufsort unbekannt
	hand := h.kauf(b, t0.Add(33*time.Hour).UnixMilli(), "Quartz", "", "Port Tressler", cut, 5, 5000, true)
	h.verkauf(b, t0.Add(33*time.Hour+20*time.Minute).UnixMilli(), "Quartz", "", "Area18", 5, 9000, false, hand.ID) // Einkauf von Hand
	vh := h.kauf(b, t0.Add(34*time.Hour).UnixMilli(), "Quartz", "", "Port Tressler", cut, 5, 5000, false)
	h.verkauf(b, t0.Add(34*time.Hour+20*time.Minute).UnixMilli(), "Quartz", "", "Area18", 5, 9000, true, vh.ID) // Verkauf von Hand
	teil := h.kauf(b, t0.Add(35*time.Hour).UnixMilli(), "Quartz", "", "Port Tressler", cut, 5, 5000, false)
	h.verkauf(b, t0.Add(35*time.Hour+20*time.Minute).UnixMilli(), "Quartz", "", "Area18", 3, 5000, false, teil.ID) // noch Fracht offen
	weg := h.kauf(b, t0.Add(36*time.Hour).UnixMilli(), "Quartz", "", "Port Tressler", cut, 5, 5000, false)
	h.verkauf(b, t0.Add(36*time.Hour+20*time.Minute).UnixMilli(), "Quartz", "", "Area18", 3, 5000, false, weg.ID)
	weg.Verluste = append(weg.Verluste, posten{T: t0.Add(36*time.Hour + 21*time.Minute).UnixMilli(), SCU: 2, Grund: "Bug"}) // Verlust
	zwei := h.kauf(b, t0.Add(37*time.Hour).UnixMilli(), "Quartz", "", "Port Tressler", cut, 5, 5000, false)
	h.verkauf(b, t0.Add(37*time.Hour+20*time.Minute).UnixMilli(), "Quartz", "", "Area18", 3, 5000, false, zwei.ID)
	h.verkauf(b, t0.Add(37*time.Hour+40*time.Minute).UnixMilli(), "Quartz", "", "Lorville", 2, 4000, false, zwei.ID) // an zwei Orten verkauft
	h.verkauf(b, t0.Add(38*time.Hour).UnixMilli(), "Gold", "", "Area18", 2, 4000, false, 0)                          // Einkauf unbekannt
	b.Vorgaenge = append(b.Vorgaenge, &vorgang{ID: b.neueNr(), T: t0.UnixMilli(), Ware: "Quartz", Plan: &handelPlan{Von: "Port Tressler", Nach: "Area18", SCU: 5}})

	z := h.zustand(u.t)
	var s []string
	for _, x := range z["strecken"].([]strecke) {
		s = append(s, fmt.Sprint(x.Von, ">", x.Nach, " ", x.Schiff, " ", x.N, "x ", x.Dauer/60, "min ", x.Gewinn, " ", x.Stunde))
	}
	pruefe(t, "Tabelle", s, []string{
		"Port Tressler>Lorville " + cut + " 3x 22min 15000 " + fmt.Sprint(int64(math.Round(15000.0/22*60))),
		"Lorville>Port Tressler " + cut + " 2x 25min 15000 36000",
		"Port Tressler>Levski " + cut + " 1x 26min 20000 " + fmt.Sprint(int64(math.Round(20000.0/26*60))),
		"Port Tressler>Lorville " + max + " 1x 40min 50000 75000"})
	pruefe(t, "Schwelle in der Antwort", z["streckenAb"], 3)

	// Das Handelspotenzial rechnet erst ab drei Durchgängen mit der gemessenen Dauer, und nur mit dem gewählten Schiff.
	testUEXFilter(h)
	const sal = "Shubin Mining Facility SAL-2|Stanton"
	hol := func(f routenFilter) route {
		f.Ohne = []string{sal}
		r := h.routen(f)["routen"].([]route)
		if len(r) != 1 {
			t.Fatalf("%d Routen statt einer: %+v", len(r), r)
		}
		return r[0]
	}
	nah := func(was string, ist *float64, soll float64) {
		t.Helper()
		if ist == nil {
			t.Errorf("%s: unbekannt statt %v", was, soll)
		} else if math.Abs(*ist-soll) > 0.06 {
			t.Errorf("%s: %v statt %v", was, *ist, soll)
		}
	}
	cls := "DRAK_Cutlass_Black"
	f30 := h.antrieb["drak_cutlass_black"].sekunden(30e6) / 60
	r := hol(routenFilter{Schiff: cls, Lern: true})
	pruefe(t, "gemessen: Ziel und Durchgänge", []any{r.Nach, r.HinN, r.ZurueckN}, []any{"Lorville", 3, 0})
	nah("gemessen: hin", r.Hin, 22)
	// Leer zurück: In den 22 Minuten stecken zehn Minuten Laden, der Weg selbst dauert also zwölf, nicht nur den Quantumflug.
	nah("gemessen: leer zurück", r.Zurueck, 12)
	nah("gemessen: Rundreise mit leerem Rückflug", r.Minuten, 34)
	lang := hol(routenFilter{Schiff: cls, Lern: true, Lade: 21})
	nah("lange Ladezeit: der Weg ist nie kürzer als der Quantumflug", lang.Zurueck, f30)
	pruefe(t, "gemessen: je Stunde", *r.Stunde, int64(math.Round(23000 / *r.Minuten * 60)))
	r = hol(routenFilter{Schiff: cls})
	pruefe(t, "Schalter aus", r.HinN, 0)
	nah("Schalter aus: geschätzt", r.Hin, 10+f30)
	r = hol(routenFilter{Schiff: "MISC_Freelancer_MAX", Lern: true})
	pruefe(t, "anderes Schiff: ein Durchgang reicht nicht", r.HinN, 0)
	// Zurück mit Gold: erst zwei Durchgänge, also geschätzt. Mit dem dritten gilt die Messung auch dort.
	r = hol(routenFilter{Schiff: cls, Lern: true, Rueck: true, Systeme: []string{"Stanton"}})
	pruefe(t, "Rückweg mit zwei Durchgängen", []any{r.Rueck != nil, r.HinN, r.ZurueckN}, []any{true, 3, 0})
	nah("Rückweg geschätzt wie der Hinweg: zwölf Minuten Weg, zehn Minuten Laden", r.Zurueck, 22)
	fahre(h, t0.Add(40*time.Hour), 28, "Gold", "Lorville", "Port Tressler", cut, 10, 50000, 60000)
	r = hol(routenFilter{Schiff: cls, Lern: true, Rueck: true, Systeme: []string{"Stanton"}})
	pruefe(t, "Rückweg mit drei Durchgängen", []any{r.Rueck != nil, r.HinN, r.ZurueckN}, []any{true, 3, 3})
	nah("Rückweg gemessen", r.Zurueck, 28)
	nah("Rundreise gemessen", r.Minuten, 22+28)
	pruefe(t, "Rundreise: je Stunde", *r.Stunde, int64(math.Round(46000.0/50*60)))
	// Nur die Gegenrichtung ist gemessen (Gold ab Lorville mit dem Rückweg aus der Hinrichtung und umgekehrt)
	h.buch().Ort = []string{"Stanton", "Hurston", "Lorville"}
	h.hier = nil
	r = hol(routenFilter{Schiff: cls, Lern: true, Ab: "hier"})
	pruefe(t, "ab Lorville", []any{r.Ware, r.Von, r.Nach, r.HinN}, []any{"Gold", "Lorville", "Port Tressler", 3})
	nah("ab Lorville: hin gemessen", r.Hin, 28)
	nah("ab Lorville: leer zurück aus der Messung des Rückwegs", r.Zurueck, 12)

	// Nur die letzten 20 Durchgänge bestimmen die typische Dauer und den typischen Gewinn: Wer schneller wird, sieht es,
	// auch wenn die alten Durchgänge in der Überzahl sind. Gezählt werden alle.
	h2, u2 := testHandel(t)
	lauf(h2, u2, 30, 1000000, "Stanton", "microTech", "Port Tressler")
	for i := 0; i < 50; i++ {
		min, erloes := 20.0, int64(45000)
		if i < 30 {
			min, erloes = 100, 31000
		}
		fahre(h2, u2.t.Add(time.Duration(3*i-400)*time.Hour), min, "Quartz", "Port Tressler", "Lorville", cut, 30, 30000, erloes)
	}
	st := h2.zustand(u2.t)["strecken"].([]strecke)
	pruefe(t, "Fenster: Tabelle", []any{len(st), st[0].N, st[0].Dauer, st[0].Gewinn, st[0].Stunde}, []any{1, 50, 1200, 15000, 45000})
	testUEXFilter(h2)
	r2 := h2.routen(routenFilter{Schiff: cls, Lern: true, Ohne: []string{sal}})["routen"].([]route)
	if len(r2) != 1 {
		t.Fatalf("%d Routen statt einer: %+v", len(r2), r2)
	}
	pruefe(t, "Fenster: das Handelspotenzial zählt alle Durchgänge", r2[0].HinN, 50)
	nah("Fenster: das Handelspotenzial rechnet mit den letzten 20", r2[0].Hin, 20)
}

func TestUEXFassung(t *testing.T) {
	now := time.Date(2026, 12, 21, 18, 0, 0, 0, time.UTC)
	pfad := filepath.Join(t.TempDir(), "uex-cache.json")
	// Zwischenspeicher einer älteren Version: frisch genug, aber ohne Kistengrößen und ohne Fassung
	alt := fmt.Sprintf(`{"PreiseT":%d,"StammT":%d,"WegeT":%d,"Preise":[{"id_commodity":1,"id_terminal":10,"price_buy":12}],"Terminals":[{"id":10,"name":"A"}],"Waren":[{"id":1,"name":"Quartz"}],"Wege":[{"id_orbit_origin":1,"id_orbit_destination":2,"distance":3}]}`,
		now.UnixMilli(), now.UnixMilli(), now.UnixMilli())
	if err := os.WriteFile(pfad, []byte(alt), 0o644); err != nil {
		t.Fatal(err)
	}
	starte := func() (*uexStore, *[]string, chan bool) {
		u := newUEXStore(pfad)
		var wege []string
		u.hol = func(p string, z any) error {
			wege = append(wege, p)
			return json.Unmarshal([]byte(map[string]string{"terminals?type=commodity": `[{"id":10,"id_star_system":1,"id_orbit":5,"name":"A","is_available_live":1,"is_auto_load":1}]`, "commodities": `[{"id":1,"name":"Quartz"}]`,
				"commodities_prices_all": `[{"id_commodity":1,"id_terminal":10,"price_buy":12,"container_sizes":"1,2,4,8"}]`}[p]), z)
		}
		fertig := make(chan bool, 1)
		u.fertig = func() { fertig <- true }
		return u, &wege, fertig
	}
	warte := func(c chan bool, was string) { // ohne Grenze hinge der Test, statt zu sagen, was fehlt
		t.Helper()
		select {
		case <-c:
		case <-time.After(5 * time.Second):
			t.Fatalf("%s: es wurde nichts geladen", was)
		}
	}
	u, wege, fertig := starte()
	pruefe(t, "alter Zwischenspeicher gilt weiter, bis der neue da ist", []any{u.alt, len(u.d.Preise), len(u.d.Preise[0].Kisten)}, []any{true, 1, 0})
	u.auffrischen(now.Add(time.Minute))
	warte(fertig, "alter Zwischenspeicher")
	u.mu.Lock()
	pruefe(t, "einmal ganz neu geladen, Entfernungen bleiben", []any{*wege, u.alt, u.d.V, u.d.Preise[0].Kisten, u.d.Terminals[0].Lade, len(u.d.Wege)},
		[]any{[]string{"terminals?type=commodity", "commodities", "commodities_prices_all"}, false, uexFassung, []int{1, 2, 4, 8}, 1, 1})
	u.mu.Unlock()
	// Beim nächsten Start ist die Fassung gespeichert: nichts wird geladen
	u, wege, _ = starte()
	u.auffrischen(now.Add(2 * time.Minute))
	time.Sleep(20 * time.Millisecond)
	pruefe(t, "neuer Zwischenspeicher", []any{u.alt, len(*wege), u.d.Preise[0].Kisten}, []any{false, 0, []int{1, 2, 4, 8}})
	// Schlägt das Laden fehl, bleibt der alte Stand samt Vermerk
	os.WriteFile(pfad, []byte(alt), 0o644)
	u, _, fertig = starte()
	u.hol = func(string, any) error { return fmt.Errorf("weg") }
	u.auffrischen(now.Add(time.Minute))
	warte(fertig, "Fehlschlag")
	u.mu.Lock()
	pruefe(t, "Fehlschlag", []any{u.alt, u.d.V, len(u.d.Preise), u.fehler}, []any{true, 0, 1, "weg"})
	u.mu.Unlock()
}

// Der ganze Weg: Einkauf und Verkauf kommen aus der Game.log, Ort und Schiff aus der Telemetrie. Drei Durchgänge, einer
// davon mit einer Stunde Pause, ergeben eine Zeile mit dem Median.
func TestEigeneRoutenAusDerGameLog(t *testing.T) {
	h, u := testHandel(t)
	bal := int64(2000000)
	lauf(h, u, 30, bal, "Nyx", "Delamar", "Levski")
	for i, min := range []int{30, 90, 32} {
		h.logZeile(zeileKauf(u.t, 100, 100000))
		bal -= 100000
		lauf(h, u, min*60, bal, "Stanton", "microTech", "Port Tressler")
		h.logZeile(zeileVerkauf(u.t, 100, 150000+i*1000))
		bal += int64(150000 + i*1000)
		lauf(h, u, 600, bal, "Nyx", "Delamar", "Levski")
	}
	z := h.zustand(u.t)
	l := z["strecken"].([]strecke)
	if len(l) != 1 {
		t.Fatalf("%d Zeilen statt einer: %+v", len(l), l)
	}
	pruefe(t, "Zeile aus der Game.log", []any{l[0].Von, l[0].Nach, l[0].Schiff, l[0].N, l[0].Dauer, l[0].Gewinn, l[0].Stunde}, []any{"Levski", "Port Tressler", "Drake Cutlass Black", 3, 32 * 60, 51000, 95625})
	pruefe(t, "ab so vielen Durchgängen zählt die Messung", z["streckenAb"], fahrtAb)
	pruefe(t, "die Anzeige erfährt, ob die Game.log mitgelesen wird", z["logAn"], true)
}
