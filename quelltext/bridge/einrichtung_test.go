package main

// Prüft, was 5.15.0 an den Schaltern geändert hat, die Regeln des Spiels, Sicherheit oder Daten berühren:
// Der Netzmodus lässt sich nur mit bestätigter Warnung einschalten, das Lesen der Game.log ist ab Werk aus und folgt
// dem Schalter sofort, und am PC kommt einmal die Einrichtung, bevor irgendetwas anderes erscheint.

import (
	"encoding/json"
	"fmt"
	"html"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const (
	hierPC     = "127.0.0.1:50000"
	hierHost   = "127.0.0.1:8942"
	dortTablet = "192.168.1.50:50000"
	dortHost   = "192.168.1.10:8942"
)

var jsonKopf = map[string]string{"Content-Type": "application/json"}

func stelle(a *App, body string) *httptest.ResponseRecorder {
	return call(a, "POST", "/api/einstellungen", hierPC, hierHost, jsonKopf, body)
}

func auskunft(t *testing.T, a *App, remote, host string, hdr map[string]string) map[string]any {
	t.Helper()
	w := call(a, "GET", "/api/info", remote, host, hdr, "")
	var m map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &m); err != nil || w.Code != 200 {
		t.Fatalf("Auskunft: %d %v %s", w.Code, err, w.Body.String())
	}
	return m
}

// gespeichert liest einen Wert aus der Datei mit den Einstellungen.
func gespeichert(t *testing.T, a *App, feld string) any {
	t.Helper()
	b, err := os.ReadFile(a.path("sc-cockpit.json"))
	if err != nil {
		t.Fatal(err)
	}
	var m map[string]any
	if err := json.Unmarshal(b, &m); err != nil {
		t.Fatal(err)
	}
	return m[feld]
}

// ---------------------------------------------------------------- Netzmodus nur mit bestätigter Warnung

func TestNetzNurMitBestaetigung(t *testing.T) {
	a := testApp(t, false)
	a.cfg.Schluessel = "" // wie ab Werk: noch nie eingeschaltet
	a.saveConfig()

	// ohne Bestätigung: abgelehnt, mit Grund, und nichts ist geschehen
	for _, body := range []string{`{"netz":true}`, `{"netz":true,"bestaetigt":false}`, `{"netz":true,"bestaetigt":null}`, `{"netz":true,"aktionen":false,"gamelog":true,"eingerichtet":false}`} {
		w := stelle(a, body)
		var m map[string]any
		json.Unmarshal(w.Body.Bytes(), &m)
		if w.Code != http.StatusConflict || m["ok"] != false || m["grund"] != netzOhneJa {
			t.Errorf("%s: %d %s", body, w.Code, w.Body.String())
		}
		if ct := w.Header().Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
			t.Errorf("%s: die Ablehnung ist kein JSON (%q), die Oberfläche könnte den Grund nicht zeigen", body, ct)
		}
		c := a.conf()
		if c.Netz || c.Schluessel != "" || !c.Aktionen || c.GameLog || c.Eingerichtet != einrichtungStand {
			t.Errorf("%s: trotz Ablehnung geändert: %+v", body, c)
		}
		if gespeichert(t, a, "netzmodus") != false {
			t.Errorf("%s: trotz Ablehnung gespeichert", body)
		}
	}
	// die Bestätigung allein schaltet nichts ein
	if w := stelle(a, `{"bestaetigt":true}`); w.Code != 200 || a.conf().Netz {
		t.Errorf("Bestätigung ohne Wunsch: %d, Netzmodus %v", w.Code, a.conf().Netz)
	}
	// mit Bestätigung: an, mit neuem Schlüssel, gespeichert
	w := stelle(a, `{"netz":true,"bestaetigt":true}`)
	c := a.conf()
	if w.Code != 200 || !c.Netz || len(c.Schluessel) < 16 || gespeichert(t, a, "netzmodus") != true {
		t.Fatalf("mit Bestätigung: %d, Netzmodus %v, Schlüssel %d Zeichen, gespeichert %v", w.Code, c.Netz, len(c.Schluessel), gespeichert(t, a, "netzmodus"))
	}
	if m := auskunft(t, a, hierPC, hierHost, nil); m["netz"] != true {
		t.Errorf("Auskunft nennt den Netzmodus nicht: %v", m["netz"])
	}
	// schon an: keine zweite Bestätigung, derselbe Schlüssel
	key := c.Schluessel
	if w := stelle(a, `{"netz":true}`); w.Code != 200 || !a.conf().Netz || a.conf().Schluessel != key {
		t.Errorf("schon an: %d, Schlüssel gleich: %v", w.Code, a.conf().Schluessel == key)
	}
	// ausschalten braucht keine Bestätigung
	if w := stelle(a, `{"netz":false}`); w.Code != 200 || a.conf().Netz || gespeichert(t, a, "netzmodus") != false {
		t.Errorf("ausschalten: %d, Netzmodus %v", w.Code, a.conf().Netz)
	}
	// und danach gilt die Regel wieder
	if w := stelle(a, `{"netz":true}`); w.Code != http.StatusConflict || a.conf().Netz {
		t.Errorf("nach dem Ausschalten ging es ohne Bestätigung: %d", w.Code)
	}
}

// Das Menü am Symbol schaltet nur aus. War der Netzmodus aus, tut netzAus nichts: Der Klick öffnet dann die Seite mit der Warnung.
func TestNetzAusOhneFrage(t *testing.T) {
	a := testApp(t, true)
	a.saveConfig()
	if !a.netzAus() || a.conf().Netz || gespeichert(t, a, "netzmodus") != false {
		t.Fatalf("ausschalten: Netzmodus %v, gespeichert %v", a.conf().Netz, gespeichert(t, a, "netzmodus"))
	}
	if a.netzAus() || a.conf().Netz {
		t.Fatalf("war schon aus und meldet trotzdem einen Wechsel, oder ist jetzt an")
	}
	// tray.go darf den Netzmodus an keiner Stelle selbst einschalten
	src, err := os.ReadFile("tray.go")
	if err != nil {
		t.Skipf("der Quelltext liegt nicht neben dem Prüfprogramm: %v", err)
	}
	if regexp.MustCompile(`cfg\.Netz\s*=`).Match(src) || !strings.Contains(string(src), `"verbinden?frage=1"`) {
		t.Errorf("tray.go setzt den Netzmodus selbst oder öffnet die Seite mit der Warnung nicht")
	}
}

func TestVerbindenSeiteWarnt(t *testing.T) {
	a := testApp(t, false)
	seite := func(ziel, sprache string) string {
		t.Helper()
		a.mu.Lock()
		a.cfg.Sprache = sprache
		a.mu.Unlock()
		w := call(a, "GET", ziel, hierPC, hierHost, nil, "")
		if w.Code != 200 {
			t.Fatalf("%s: %d", ziel, w.Code)
		}
		return w.Body.String()
	}
	de := seite("/verbinden", "de")
	if !strings.Contains(de, html.EscapeString(netzWarnung)) {
		t.Errorf("die Warnung fehlt auf der Seite")
	}
	// zwei Schritte: Die Warnung ist erst verborgen, eingeschaltet wird allein mit der Bestätigung
	for _, teil := range []string{`<div id="warn" class="warn" role="alert" hidden>`, `<button id="an">`, `<button id="ja">Verstanden, einschalten</button>`, `<button id="nein">Nicht einschalten</button>`, `s({netz:true,bestaetigt:true})`} {
		if !strings.Contains(de, teil) {
			t.Errorf("auf der Seite fehlt: %s", teil)
		}
	}
	if strings.Contains(de, `s({netz:true})`) {
		t.Errorf("die Seite kann ohne Bestätigung einschalten")
	}
	// aus dem Menü am Symbol: Die Warnung steht gleich da
	frage := seite("/verbinden?frage=1", "de")
	if !strings.Contains(frage, `<div id="warn" class="warn" role="alert">`) || !strings.Contains(frage, `<button id="an" disabled>`) {
		t.Errorf("mit ?frage=1 steht die Warnung nicht offen da")
	}
	en := seite("/verbinden", "en")
	if !strings.Contains(en, html.EscapeString(txEN[netzWarnung])) || !strings.Contains(en, "Understood, switch on") || strings.Contains(en, "unverschlüsselt") {
		t.Errorf("die englische Seite hat die Warnung nicht auf Englisch")
	}
	if txEN[netzWarnung] == "" {
		t.Errorf("die Warnung hat im Programm keine englische Fassung")
	}
	// an: keine Warnung, dafür ausschalten
	stelle(a, `{"netz":true,"bestaetigt":true}`)
	an := seite("/verbinden?frage=1", "de")
	if strings.Contains(an, `id="warn"`) || !strings.Contains(an, `<button id="aus">`) {
		t.Errorf("eingeschaltet zeigt die Seite noch die Warnung oder keinen Knopf zum Ausschalten")
	}
	// das Tablet bekommt die Seite nie
	if w := call(a, "GET", "/verbinden", dortTablet, dortHost, map[string]string{"Cookie": "sck=" + a.conf().Schluessel}, ""); w.Code != 404 {
		t.Errorf("Tablet: %d", w.Code)
	}
}

// Derselbe Wortlaut überall: Die Warnung der Seite „Tablet verbinden“ (netzWarnung) steht wörtlich in jeder Seite der
// Oberfläche (NETZWARNUNG in ui/gemeinsam.js), deutsch im Skript und englisch im Wörterbuch.
func TestNetzWarnungGleich(t *testing.T) {
	for _, datei := range []string{"klassik.html", "leitstand.html", "typ79.html", "einrichtung.html", "start.html"} {
		b, err := assets.ReadFile("assets/ui/" + datei)
		if err != nil {
			t.Fatal(err)
		}
		s := string(b)
		if !strings.Contains(s, "const NETZWARNUNG = '"+netzWarnung+"';") {
			t.Errorf("%s: die deutsche Warnung weicht von netzWarnung ab (ui/gemeinsam.js und web.go müssen denselben Text tragen, dann ui/build.py)", datei)
		}
		// im Wörterbuch stehen Schlüssel und Übersetzung als JSON in einer Zeichenkette: Anführungszeichen sind dort mit \ geschützt
		if !strings.Contains(s, `\"`+netzWarnung+`\":\"`+txEN[netzWarnung]+`\"`) {
			t.Errorf("%s: die englische Warnung weicht von der des Programms ab (ui/i18n/en_einrichtung.json und profile.go)", datei)
		}
		if !strings.Contains(s, `\"`+netzOhneJa+`\":\"`) {
			t.Errorf("%s: der Grund der Ablehnung hat keine englische Fassung", datei)
		}
	}
	// Optionen und Einrichtung schalten nur mit Bestätigung ein
	for _, datei := range []string{"klassik.html", "leitstand.html", "typ79.html", "einrichtung.html"} {
		b, _ := assets.ReadFile("assets/ui/" + datei)
		s := string(b)
		for _, m := range regexp.MustCompile(`\{\s*netz:\s*true[^}]*\}`).FindAllString(s, -1) {
			if !strings.Contains(m, "bestaetigt") {
				t.Errorf("%s: schaltet den Netzmodus ohne Bestätigung ein: %s", datei, m)
			}
		}
		if !strings.Contains(s, "bestaetigt: true") && !strings.Contains(s, "bestaetigt: !!bestaetigt") {
			t.Errorf("%s: sendet die Bestätigung nie", datei)
		}
	}
}

// ---------------------------------------------------------------- Game.log: ab Werk aus, der Schalter wirkt sofort

func ladeMit(t *testing.T, inhalt string) *App {
	t.Helper()
	a := &App{hub: newHub(), wake: make(chan struct{}, 1), quit: make(chan struct{}), glWeck: make(chan struct{}, 1), dir: t.TempDir()}
	if inhalt != "" {
		if err := os.WriteFile(a.path("sc-cockpit.json"), []byte(inhalt), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	a.loadConfig()
	a.loadItems()
	a.prof = newProfilStore(a.path("profile.json"))
	a.mess = newMessung(a.path("messung"))
	a.srv = newWebServer(a)
	return a
}

func TestGameLogAbWerkAus(t *testing.T) {
	neu := ladeMit(t, "")
	if neu.conf().GameLog || !neu.frisch {
		t.Errorf("neue Installation: Game.log %v, frisch %v", neu.conf().GameLog, neu.frisch)
	}
	if m := auskunft(t, neu, hierPC, hierHost, nil); m["gamelog"] != false {
		t.Errorf("Auskunft: %v", m["gamelog"])
	}
	// Wer von 5.14.4 kommt, hat den Wert in der Datei: Er bleibt, wie er ist
	for _, f := range []struct {
		datei string
		an    bool
	}{{`{"port":8942,"gamelog":true,"aktionen":true}`, true}, {`{"port":8942,"gamelog":false}`, false}, {`{"port":8942}`, false}} {
		a := ladeMit(t, f.datei)
		if a.conf().GameLog != f.an || a.frisch {
			t.Errorf("%s: Game.log %v, frisch %v", f.datei, a.conf().GameLog, a.frisch)
		}
		a.saveConfig()
		if gespeichert(t, a, "gamelog") != f.an {
			t.Errorf("%s: nach dem Speichern steht %v in der Datei", f.datei, gespeichert(t, a, "gamelog"))
		}
	}
	// der Schalter: nur am PC, sofort gespeichert
	if w := stelle(neu, `{"gamelog":true}`); w.Code != 200 || !neu.conf().GameLog || gespeichert(t, neu, "gamelog") != true {
		t.Errorf("einschalten: %d %v", w.Code, neu.conf().GameLog)
	}
	if w := stelle(neu, `{"gamelog":false}`); w.Code != 200 || neu.conf().GameLog || gespeichert(t, neu, "gamelog") != false {
		t.Errorf("ausschalten: %d %v", w.Code, neu.conf().GameLog)
	}
}

// glStand liest, was die Anzeigen zuletzt über die Game.log erfahren haben.
func glStand(a *App) map[string]any {
	a.hub.mu.Lock()
	roh := string(a.hub.gamelog)
	a.hub.mu.Unlock()
	var m map[string]any
	if i := strings.Index(roh, "data: "); i >= 0 {
		json.Unmarshal([]byte(strings.TrimSpace(roh[i+6:])), &m)
	}
	return m
}

func warteAuf(t *testing.T, was string, gut func() bool) {
	t.Helper()
	for i := 0; i < 400; i++ {
		if gut() {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("%s: nicht eingetreten", was)
}

// Der ganze Weg: Aus heißt, die Datei wird nicht gelesen, und die Anzeigen erfahren „aus“. Ein Tipp auf den Schalter
// beginnt das Lesen ohne Neustart, der nächste beendet es, und danach kommt kein Stand mehr nach.
func TestGameLogSchalterWirktSofort(t *testing.T) {
	a := ladeMit(t, "")
	a.cfg.SCOrdner = t.TempDir()
	kanal := filepath.Join(a.cfg.SCOrdner, "LIVE")
	if err := os.MkdirAll(kanal, 0o755); err != nil {
		t.Fatal(err)
	}
	zeile := func(sek int, klasse, port string) string {
		return fmt.Sprintf("<2026-12-29T20:00:%02d.000Z> [Notice] <AttachmentReceived> Player[Ich] Attachment[%s_%d, %s, %d] Status[persistent] Port[%s] Elapsed[0.5]\r\n", sek, klasse, 7000+sek, klasse, 7000+sek, port)
	}
	datei := filepath.Join(kanal, "Game.log")
	if err := os.WriteFile(datei, []byte(zeile(1, "klwe_pistol_energy_01", "wep_sidearm")), 0o644); err != nil {
		t.Fatal(err)
	}
	a.hub.mu.Lock()
	a.hub.player = "Ich"
	a.hub.mu.Unlock()
	a.handel = newHandel(a, a.path("handel.json"))
	a.inv = newInventar(a, a.path("inventar.json"))
	a.inv.gleich = true // alte Protokolle gleich lesen, nicht nebenher
	fertig := make(chan struct{})
	go func() { a.gamelogLauf(); close(fertig) }()
	defer func() { close(a.quit); <-fertig; a.handel.stilllegen(); a.inv.stilllegen() }()
	// was Handel und Inventar gerade von der Datei wissen
	handelLiest := func() (string, bool) {
		a.handel.mu.Lock()
		defer a.handel.mu.Unlock()
		return a.handel.logPfad, a.handel.logDa
	}
	invLiest := func() string { a.inv.mu.Lock(); defer a.inv.mu.Unlock(); return a.inv.logDir }

	aus := func() bool {
		m := glStand(a)
		return m["aus"] == true && m["ok"] == false && m["waffen"] == nil && m["slots"] == nil
	}
	liest := func(n float64) func() bool {
		return func() bool { m := glStand(a); return m["ok"] == true && m["aus"] == nil && m["zeilen"] == n }
	}
	warteAuf(t, "ab Werk aus", aus)
	time.Sleep(60 * time.Millisecond)
	if p, _ := handelLiest(); !aus() || p != "" || invLiest() != "" {
		t.Fatalf("ausgeschaltet wurde trotzdem gelesen: %v, Handel %q, Inventar %q", glStand(a), p, invLiest())
	}
	if m := invStand(a); m["logAn"] != false {
		t.Errorf("Inventar meldet das Lesen nicht als ausgeschaltet: %v", m["logAn"])
	}

	if w := stelle(a, `{"gamelog":true}`); w.Code != 200 {
		t.Fatalf("einschalten: %d", w.Code)
	}
	warteAuf(t, "nach dem Einschalten wird gelesen", liest(1))
	if p, _ := handelLiest(); p != datei || invLiest() != kanal {
		t.Errorf("Handel und Inventar lesen nicht mit: %q %q", p, invLiest())
	}
	if m := invStand(a); m["logAn"] != true {
		t.Errorf("Inventar meldet das Lesen nicht als eingeschaltet: %v", m["logAn"])
	}

	if w := stelle(a, `{"gamelog":false}`); w.Code != 200 {
		t.Fatalf("ausschalten: %d", w.Code)
	}
	warteAuf(t, "nach dem Ausschalten erfahren es die Anzeigen", aus)
	// was jetzt noch in die Datei kommt, liest niemand mehr
	f, err := os.OpenFile(datei, os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		t.Fatal(err)
	}
	f.WriteString(zeile(2, "behr_rifle_ballistic_01", "wep_stocked_2"))
	f.Close()
	time.Sleep(900 * time.Millisecond) // länger als der Takt des Lesens (700 ms)
	if p, da := handelLiest(); !aus() || p != "" || da {
		t.Fatalf("nach dem Ausschalten kam noch ein Stand: %v, Handel %q", glStand(a), p)
	}

	// und wieder an: von vorn, mit allem, was inzwischen dazukam
	stelle(a, `{"gamelog":true}`)
	warteAuf(t, "wieder eingeschaltet", liest(2))
}

func invStand(a *App) map[string]any {
	w := call(a, "GET", "/api/inventar", hierPC, hierHost, nil, "")
	var m map[string]any
	json.Unmarshal(w.Body.Bytes(), &m)
	return m
}

// Auch die Diagnose öffnet die Datei nicht, solange der Schalter aus ist.
func TestDiagnoseOhneGameLog(t *testing.T) {
	a := ladeMit(t, "")
	a.cfg.SCOrdner = t.TempDir()
	kanal := filepath.Join(a.cfg.SCOrdner, "LIVE")
	os.MkdirAll(kanal, 0o755)
	os.WriteFile(filepath.Join(kanal, "Game.log"), []byte("<2026-12-29T20:00:01.000Z> [Notice] <AttachmentReceived> Player[Ich] Attachment[klwe_pistol_energy_01_7001, klwe_pistol_energy_01, 7001] Status[persistent] Port[wep_sidearm] Elapsed[0.5]\r\n"), 0o644)
	a.cfg.Sprache = "de"
	bericht := func() string { return call(a, "GET", "/api/diagnose", hierPC, hierHost, nil, "").Body.String() }
	if b := bericht(); !strings.Contains(b, strings.TrimSpace(gamelogAusText)) || strings.Contains(b, "Auswertung der Game.log") || strings.Contains(b, "Zeilen:") {
		t.Errorf("ausgeschaltet wertet die Diagnose die Datei aus:\n%s", b)
	}
	a.cfg.Sprache = "en"
	if b := bericht(); !strings.Contains(b, "Reading the Game.log is switched off") {
		t.Errorf("der Hinweis fehlt auf Englisch:\n%s", b)
	}
	a.cfg.Sprache, a.cfg.GameLog = "de", true
	if b := bericht(); !strings.Contains(b, "Auswertung der Game.log") || !strings.Contains(b, "Zeilen: 1") || strings.Contains(b, "ausgeschaltet") {
		t.Errorf("eingeschaltet fehlt die Auswertung:\n%s", b)
	}
}

// ---------------------------------------------------------------- Einrichtung beim ersten Start

func istEinrichtung(w *httptest.ResponseRecorder) bool {
	return w.Code == 200 && strings.Contains(w.Body.String(), "<title>Einrichtung – SC Cockpit</title>")
}

func TestEinrichtungZuerst(t *testing.T) {
	a := ladeMit(t, "") // neue Installation
	pc := func(ziel string) *httptest.ResponseRecorder { return call(a, "GET", ziel, hierPC, hierHost, nil, "") }
	if !a.einrichtungFaellig() || a.einrichtungArt() != "neu" {
		t.Fatalf("neue Installation: fällig %v, Art %s", a.einrichtungFaellig(), a.einrichtungArt())
	}
	for _, ziel := range []string{"/", "/index.html", "/einrichtung"} {
		if !istEinrichtung(pc(ziel)) {
			t.Errorf("%s zeigt am PC nicht die Einrichtung", ziel)
		}
	}
	// feste Adressen, der Wechsel zwischen den Ansichten und die Demo bleiben frei
	for _, ziel := range []string{"/?ansicht", "/?demo", "/?demo=6", "/klassik", "/leitstand", "/typ79c", "/start"} {
		if w := pc(ziel); w.Code != 200 || istEinrichtung(w) {
			t.Errorf("%s: %d, Einrichtung %v", ziel, w.Code, istEinrichtung(w))
		}
	}
	if w := pc("/einrichtung"); !strings.Contains(w.Header().Get("Content-Security-Policy"), "frame-ancestors 'none'") || !strings.Contains(w.Body.String(), `id="scc"`) {
		t.Errorf("die Einrichtung kommt ohne Schutzkopf oder ohne Startdaten")
	}
	if m := auskunft(t, a, hierPC, hierHost, nil); m["einrichtung"] != "neu" || m["uex"] != true {
		t.Errorf("Auskunft: einrichtung %v, uex %v", m["einrichtung"], m["uex"])
	}
	// die Bedingungen von RSI, auf die die Einrichtung verweist
	if w := pc("/lizenz-cig.txt"); w.Code != 200 || !strings.HasPrefix(w.Header().Get("Content-Type"), "text/plain") || !strings.Contains(w.Body.String(), "Star Citizen Developer Terms and Licence") || !strings.Contains(w.Body.String(), "4. Approved interfaces and player control") {
		t.Errorf("Lizenztext: %d %s", w.Code, w.Header().Get("Content-Type"))
	}

	// abschließen: nur am PC
	if w := stelle(a, `{"eingerichtet":true}`); w.Code != 200 || a.conf().Eingerichtet != einrichtungStand || gespeichert(t, a, "eingerichtet") != float64(einrichtungStand) {
		t.Fatalf("abschließen: %d, Stand %d, gespeichert %v", w.Code, a.conf().Eingerichtet, gespeichert(t, a, "eingerichtet"))
	}
	if a.einrichtungFaellig() || a.einrichtungArt() != "fertig" || istEinrichtung(pc("/")) {
		t.Errorf("nach dem Abschluss kommt die Einrichtung noch von selbst")
	}
	if !istEinrichtung(pc("/einrichtung")) {
		t.Errorf("aus den Optionen lässt sie sich nicht wieder öffnen")
	}
	if m := auskunft(t, a, hierPC, hierHost, nil); m["einrichtung"] != "fertig" {
		t.Errorf("Auskunft nach dem Abschluss: %v", m["einrichtung"])
	}
	// wieder vormerken
	if w := stelle(a, `{"eingerichtet":false}`); w.Code != 200 || !a.einrichtungFaellig() || !istEinrichtung(pc("/")) {
		t.Errorf("zurückstellen: %d, fällig %v", w.Code, a.einrichtungFaellig())
	}

	// Tablet und Handy sehen sie nie, auch wenn sie am PC noch aussteht, und können sie nicht abschließen
	stelle(a, `{"netz":true,"bestaetigt":true}`)
	cookie := map[string]string{"Cookie": "sck=" + a.conf().Schluessel}
	if w := call(a, "GET", "/", dortTablet, dortHost, cookie, ""); w.Code != 200 || istEinrichtung(w) {
		t.Errorf("Tablet an der Startadresse: %d, Einrichtung %v", w.Code, istEinrichtung(w))
	}
	if w := call(a, "GET", "/einrichtung", dortTablet, dortHost, cookie, ""); w.Code != 404 {
		t.Errorf("Tablet öffnet die Einrichtung: %d", w.Code)
	}
	post := map[string]string{"Content-Type": "application/json", "Cookie": cookie["Cookie"]}
	if w := call(a, "POST", "/api/einstellungen", dortTablet, dortHost, post, `{"eingerichtet":true}`); w.Code != 403 || !a.einrichtungFaellig() {
		t.Errorf("Tablet schließt die Einrichtung ab: %d", w.Code)
	}
	if m := auskunft(t, a, dortTablet, dortHost, cookie); m["einrichtung"] != nil || m["gamelog"] != nil || m["schutz"] != nil || m["uex"] != nil {
		t.Errorf("Auskunft für das Tablet nennt Einstellungen des PCs: %v", m)
	}

	// mit -demo kommt sie nie von selbst
	a.demo = true
	if a.einrichtungFaellig() || istEinrichtung(pc("/")) {
		t.Errorf("im Demo-Modus erscheint die Einrichtung")
	}
}

// Wer aktualisiert, sieht die Einrichtung einmal, mit den Einstellungen, die er hatte.
func TestEinrichtungNachUpdate(t *testing.T) {
	a := ladeMit(t, `{"port":8942,"netzmodus":true,"schluessel":"`+testSchluessel+`","aktionen":false,"gamelog":true,"update_suche":false,"oeffnen":"nein"}`)
	if a.frisch || !a.einrichtungFaellig() || a.einrichtungArt() != "bestand" {
		t.Fatalf("Bestand: frisch %v, fällig %v, Art %s", a.frisch, a.einrichtungFaellig(), a.einrichtungArt())
	}
	if !istEinrichtung(call(a, "GET", "/", hierPC, hierHost, nil, "")) {
		t.Errorf("nach dem Update kommt die Einrichtung nicht")
	}
	c := a.conf()
	if !c.Netz || c.Schluessel != testSchluessel || c.Aktionen || !c.GameLog || c.UpdateSuche || c.Oeffnen != "nein" {
		t.Errorf("bisherige Einstellungen haben sich geändert: %+v", c)
	}
	m := auskunft(t, a, hierPC, hierHost, nil)
	if m["einrichtung"] != "bestand" || m["netz"] != true || m["aktionen"] != false || m["gamelog"] != true {
		t.Errorf("Auskunft: %v %v %v %v", m["einrichtung"], m["netz"], m["aktionen"], m["gamelog"])
	}
	// der Abschluss ändert nur den Vermerk
	stelle(a, `{"eingerichtet":true}`)
	c = a.conf()
	if !c.Netz || c.Schluessel != testSchluessel || c.Aktionen || !c.GameLog || c.UpdateSuche || c.Eingerichtet != einrichtungStand {
		t.Errorf("der Abschluss hat Einstellungen geändert: %+v", c)
	}
	// ein neuer Start mit dieser Datei: keine Einrichtung mehr
	b := &App{hub: newHub(), quit: make(chan struct{}), dir: a.dir}
	b.loadConfig()
	if b.einrichtungFaellig() || b.frisch || b.einrichtungArt() != "fertig" {
		t.Errorf("nach dem Neustart: fällig %v, Art %s", b.einrichtungFaellig(), b.einrichtungArt())
	}
}

// Die Verweise der Einrichtung in die Anleitung treffen einen Abschnitt, den es gibt: deutsch in LIESMICH.md, englisch in README.md.
func TestEinrichtungVerweise(t *testing.T) {
	b, err := assets.ReadFile("assets/ui/einrichtung.html")
	if err != nil {
		t.Fatal(err)
	}
	marken := func(datei string) map[string]bool {
		t.Helper()
		text, err := os.ReadFile(filepath.Join("..", "..", datei))
		if err != nil {
			t.Skipf("%s liegt nicht neben dem Quelltext: %v", datei, err)
		}
		aus := map[string]bool{}
		for _, m := range regexp.MustCompile(`(?m)^#{1,6} +(.+?)\s*$`).FindAllStringSubmatch(string(text), -1) {
			// wie GitHub: klein, Leerzeichen zu Bindestrichen, Satzzeichen fallen weg
			s := strings.ToLower(m[1])
			s = regexp.MustCompile(`[^\p{L}\p{N} _-]`).ReplaceAllString(s, "")
			aus[strings.ReplaceAll(s, " ", "-")] = true
		}
		return aus
	}
	de, en := marken("LIESMICH.md"), marken("README.md")
	gefunden := regexp.MustCompile(`data-anl="([^"|]*)\|?([^"]*)"`).FindAllStringSubmatch(string(b), -1)
	if len(gefunden) < 6 {
		t.Fatalf("nur %d Verweise in die Anleitung gefunden", len(gefunden))
	}
	for _, m := range gefunden {
		if m[1] == "" && m[2] == "" {
			continue // die Anleitung als Ganzes
		}
		if !de[m[1]] {
			t.Errorf("LIESMICH.md hat keinen Abschnitt #%s", m[1])
		}
		if !en[m[2]] {
			t.Errorf("README.md hat keinen Abschnitt #%s", m[2])
		}
	}
	// jeder Schalter der Einrichtung hat seinen Schritt, und die Seite nennt alle fünf
	for _, w := range []string{`data-w="aktionen"`, `data-w="gamelog"`, `data-w="netz"`, `data-w="uex"`, `data-w="update"`, `href="/lizenz-cig.txt"`, `https://robertsspaceindustries.com/en/tos`, `/security/policy`} {
		if !strings.Contains(string(b), w) {
			t.Errorf("in der Einrichtung fehlt %s", w)
		}
	}
}

// Eine neue Installation fragt GitHub erst nach Updates, wenn die Einrichtung den Schalter dazu gezeigt hat.
func TestUpdateSucheWartetAufEinrichtung(t *testing.T) {
	if paketName("9.9.9") == "" {
		t.Skip("für dieses System gibt es keine Pakete")
	}
	var fragen atomic.Int32
	s := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		fragen.Add(1)
		json.NewEncoder(rw).Encode(map[string]any{"tag_name": "v" + version})
	}))
	api, repo, erst := updateAPI, updateRepo, updateErst
	updateAPI, updateRepo, updateErst = s.URL, "a/b", 20*time.Millisecond
	defer func() { s.Close(); updateAPI, updateRepo, updateErst = api, repo, erst }()
	lauf := func(a *App) func() {
		a.upd = newUpdater(a)
		a.upd.st.Aktiv = true
		fertig := make(chan struct{})
		go func() { a.upd.schleife(); close(fertig) }()
		return func() { close(a.quit); <-fertig }
	}

	neu := ladeMit(t, "")
	if !neu.wartetAufEinrichtung() || !neu.conf().UpdateSuche {
		t.Fatalf("neue Installation: wartet %v, Suche %v", neu.wartetAufEinrichtung(), neu.conf().UpdateSuche)
	}
	ende := lauf(neu)
	time.Sleep(300 * time.Millisecond)
	if n := fragen.Load(); n != 0 {
		t.Fatalf("vor dem Abschluss der Einrichtung %d Anfragen an GitHub", n)
	}
	stelle(neu, `{"eingerichtet":true}`)
	warteAuf(t, "nach dem Abschluss wird gesucht", func() bool { return fragen.Load() == 1 })
	ende()

	// Wer die Suche in der Einrichtung ausschaltet, wird auch danach nicht gefragt
	fragen.Store(0)
	ohne := ladeMit(t, "")
	ende = lauf(ohne)
	ohne.mu.Lock()
	ohne.cfg.UpdateSuche = false
	ohne.mu.Unlock()
	stelle(ohne, `{"eingerichtet":true}`)
	time.Sleep(300 * time.Millisecond)
	ende()
	if n := fragen.Load(); n != 0 {
		t.Errorf("Suche ausgeschaltet, trotzdem %d Anfragen", n)
	}

	// Bestand: Die Wahl ist längst getroffen, die Suche läuft wie bisher, auch wenn die Einrichtung noch aussteht
	fragen.Store(0)
	alt := ladeMit(t, `{"port":8942,"update_suche":true}`)
	if alt.wartetAufEinrichtung() || !alt.einrichtungFaellig() {
		t.Fatalf("Bestand: wartet %v, fällig %v", alt.wartetAufEinrichtung(), alt.einrichtungFaellig())
	}
	ende = lauf(alt)
	warteAuf(t, "Bestand sucht gleich", func() bool { return fragen.Load() == 1 })
	ende()
}

// Gesucht wird nach dem Start alle drei Stunden (seit 5.21.3), auch wenn schon eine neue Version gemeldet ist: Erscheint inzwischen
// eine noch neuere, zeigt der Knopf in den Ansichten deren Nummer. Ausgeschaltet ruht die Suche.
func TestUpdateSucheWiederholt(t *testing.T) {
	if paketName("9.9.9") == "" {
		t.Skip("für dieses System gibt es keine Pakete")
	}
	if updateTakt != 3*time.Hour {
		t.Fatalf("Abstand der Suchen: %v", updateTakt)
	}
	var fragen atomic.Int32
	s := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		v := fmt.Sprintf("99.0.%d", fragen.Add(1))
		json.NewEncoder(rw).Encode(map[string]any{"tag_name": "v" + v, "assets": []any{map[string]any{"name": paketName(v)}}})
	}))
	api, repo, erst, takt := updateAPI, updateRepo, updateErst, updateTakt
	updateAPI, updateRepo, updateErst, updateTakt = s.URL, "a/b", 10*time.Millisecond, 40*time.Millisecond
	defer func() { s.Close(); updateAPI, updateRepo, updateErst, updateTakt = api, repo, erst, takt }()
	a := ladeMit(t, `{"port":8942,"update_suche":true}`)
	a.upd = newUpdater(a)
	a.upd.st.Aktiv = true
	fertig := make(chan struct{})
	go func() { a.upd.schleife(); close(fertig) }()
	warteAuf(t, "die dritte Suche meldet die dritte Version", func() bool { return neuer(a.upd.stand().Neu, "99.0.2") })
	a.mu.Lock()
	a.cfg.UpdateSuche = false
	a.mu.Unlock()
	time.Sleep(100 * time.Millisecond) // eine laufende Suche geht noch zu Ende
	n := fragen.Load()
	time.Sleep(200 * time.Millisecond)
	if m := fragen.Load(); m != n {
		t.Errorf("Suche ausgeschaltet, trotzdem %d weitere Anfragen", m-n)
	}
	close(a.quit)
	<-fertig
}
