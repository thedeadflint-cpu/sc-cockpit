package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestProfile(t *testing.T) {
	an, aus := testApp(t, true), testApp(t, false)
	pc, tablet, host, lh := "127.0.0.1:50000", "192.168.1.50:50000", "192.168.1.10:8942", "127.0.0.1:8942"
	js := map[string]string{"Content-Type": "application/json"}
	key := map[string]string{"Cookie": "sck=geheim123", "Content-Type": "application/json"}
	get := func(a *App, remote, h string, hdr map[string]string, q string) map[string]any {
		t.Helper()
		w := call(a, "GET", "/api/profil"+q, remote, h, hdr, "")
		var m map[string]any
		if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &m) != nil {
			t.Fatalf("GET /api/profil%s: %d %s", q, w.Code, w.Body.String())
		}
		return m
	}
	if m := get(an, pc, lh, nil, ""); m["profil"].(float64) != 1 || m["lokal"] != true {
		t.Errorf("PC beginnt nicht mit Profil 1: %v", m)
	}
	if m := get(an, tablet, host, key, ""); m["profil"].(float64) != 2 || m["lokal"] != false {
		t.Errorf("Tablet beginnt nicht mit Profil 2: %v", m)
	}
	cases := []struct {
		name, remote, host string
		a                  *App
		hdr                map[string]string
		body               string
		want               int
	}{
		{"PC speichert", pc, lh, an, js, `{"n":1,"daten":{"look":"leitstand","x":"</script><b>"},"von":"a1"}`, 200},
		{"Tablet ohne Schlüssel", tablet, host, an, js, `{"n":1,"daten":{}}`, 403},
		{"Tablet ohne Netzmodus", tablet, host, aus, key, `{"n":1,"daten":{}}`, 403},
		{"Tablet mit Schlüssel speichert", tablet, host, an, key, `{"n":2,"daten":{"look":"klassik"}}`, 200},
		{"Formular statt JSON", pc, lh, an, map[string]string{"Content-Type": "text/plain"}, `{"n":1,"daten":{}}`, 403},
		{"fremde Herkunft", pc, lh, an, map[string]string{"Content-Type": "application/json", "Origin": "http://boese.example"}, `{"n":1,"daten":{}}`, 403},
		{"Liste statt Objekt", pc, lh, an, js, `{"n":1,"daten":[1,2]}`, 400},
		{"Profil 4 gibt es nicht", pc, lh, an, js, `{"n":4,"daten":{}}`, 400},
		{"zu groß", pc, lh, an, js, `{"n":1,"daten":{"x":"` + strings.Repeat("a", maxProfil) + `"}}`, 400},
		{"leere Anfrage", pc, lh, an, js, `{}`, 400},
		{"Name mit Steuerzeichen und Überlänge", pc, lh, an, js, `{"n":3,"name":"  Kampf\u0007<b> und ein viel zu langer Name hier  "}`, 200},
		{"Kopieren 1 nach 3", pc, lh, an, js, `{"kopiere":[1,3]}`, 200},
		{"Kopieren auf sich selbst", pc, lh, an, js, `{"kopiere":[2,2]}`, 400},
	}
	for _, c := range cases {
		if got := call(c.a, "POST", "/api/profil", c.remote, c.host, c.hdr, c.body).Code; got != c.want {
			t.Errorf("%s: Code %d, erwartet %d", c.name, got, c.want)
		}
	}
	m := get(an, pc, lh, nil, "?n=1")
	if d := m["daten"].(map[string]any); d["look"] != "leitstand" || m["rev"].(float64) != 1 {
		t.Errorf("Profil 1 nicht gespeichert: %v", m)
	}
	if n := m["namen"].([]any)[2].(string); n != "Kampfb und ein viel zu la" && len([]rune(n)) > 24 || strings.ContainsAny(n, "<>\a") {
		t.Errorf("Name nicht bereinigt: %q", n)
	}
	if d := get(an, pc, lh, nil, "?n=3")["daten"].(map[string]any); d["look"] != "leitstand" {
		t.Errorf("Kopie fehlt in Profil 3: %v", d)
	}
	// Ein neuer Name ändert die Daten nicht: ihr Stand zählt nur beim Kopieren hoch (1), nicht beim Umbenennen
	if m3 := get(an, pc, lh, nil, "?n=3"); m3["rev"].(float64) != 1 {
		t.Errorf("Umbenennen hat den Datenstand verändert: rev %v", m3["rev"])
	}
	var ren map[string]any
	json.Unmarshal(call(an, "POST", "/api/profil", pc, lh, js, `{"n":2,"name":"Tablet Küche","von":"abc"}`).Body.Bytes(), &ren)
	if l, _ := ren["namen"].([]any); len(l) != 3 || l[1] != "Tablet Küche" || ren["n"].(float64) != 0 {
		t.Errorf("Antwort auf Umbenennen ohne Namensliste: %v", ren)
	}
	// Ein neues Gerät bekommt sein Profil gleich beim ersten Seitenaufruf mit: PC Profil 1, Tablet im Heimnetz Profil 2
	if ck := call(an, "GET", "/", pc, lh, nil, "").Header().Get("Set-Cookie"); !strings.Contains(ck, "scp=1") {
		t.Errorf("PC bekommt sein Profil nicht mit: %q", ck)
	}
	if ck := call(an, "GET", "/", tablet, host, key, "").Header().Get("Set-Cookie"); !strings.Contains(ck, "scp=2") {
		t.Errorf("Tablet bekommt sein Profil nicht mit: %q", ck)
	}
	// Die Vorgabe für neue Geräte ändert nichts an einem Gerät, das sein Profil schon hat
	if ck := call(an, "GET", "/", tablet, host, map[string]string{"Cookie": "sck=geheim123; scp=1"}, "").Header().Get("Set-Cookie"); !strings.Contains(ck, "scp=1") {
		t.Errorf("Tablet mit eigenem Profil 1 verliert es: %q", ck)
	}
	// Das Tablet wählt Profil 3: Cookie für das Gerät, Vorgabe für das Heimnetz
	w := call(an, "POST", "/api/profil", tablet, host, key, `{"waehle":3}`)
	if w.Code != 200 || !strings.Contains(w.Header().Get("Set-Cookie"), "scp=3") {
		t.Fatalf("Profilwahl: %d %q", w.Code, w.Header().Get("Set-Cookie"))
	}
	if m := get(an, tablet, host, map[string]string{"Cookie": "sck=geheim123; scp=3"}, ""); m["profil"].(float64) != 3 {
		t.Errorf("Tablet nutzt nach der Wahl nicht Profil 3: %v", m["profil"])
	}
	if m := get(an, tablet, host, key, ""); m["profil"].(float64) != 3 {
		t.Errorf("Vorgabe fürs Heimnetz nicht auf 3: %v", m["profil"])
	}
	if m := get(an, pc, lh, nil, ""); m["profil"].(float64) != 1 {
		t.Errorf("Wahl des Tablets hat den PC verstellt: %v", m["profil"])
	}
	if m := get(an, pc, lh, map[string]string{"Cookie": "scp=9"}, ""); m["profil"].(float64) != 1 {
		t.Errorf("ungültiges Cookie nicht ignoriert: %v", m["profil"])
	}
	// Leeren, dann Neustart: alles steht in der Datei
	if got := call(an, "POST", "/api/profil", pc, lh, js, `{"leere":3}`).Code; got != 200 {
		t.Errorf("Leeren: %d", got)
	}
	an.prof.flush()
	neu := newProfilStore(an.path("profile.json"))
	var p1 map[string]any
	if json.Unmarshal(neu.d.Profile[0].Daten, &p1) != nil || p1["look"] != "leitstand" || p1["x"] != "</script><b>" {
		t.Errorf("nach Neustart fehlt Profil 1: %s", neu.d.Profile[0].Daten)
	}
	if neu.look(1) != "leitstand" || neu.look(2) != "klassik" || neu.look(3) != "klassik" || neu.look(7) != "klassik" {
		t.Errorf("Ansicht aus dem Profil falsch gelesen")
	}
	// Die Startadresse fragt zuerst nach der Ansicht, solange das Profil das nicht abstellt. Mit ?ansicht kommt die Ansicht
	// des Profils: Profil 2 (Tablet) steht auf klassisch. Alles Weitere dazu prüft TestAnsichtUndAuswahl.
	if b := call(an, "GET", "/", tablet, host, map[string]string{"Cookie": "sck=geheim123; scp=2"}, "").Body.String(); !strings.Contains(b, `id="wahl"`) {
		t.Errorf("Profil ohne feste Vorgabe bekommt nicht die Auswahl der Ansicht")
	}
	if b := call(an, "GET", "/?ansicht", tablet, host, map[string]string{"Cookie": "sck=geheim123; scp=2"}, "").Body.String(); !strings.Contains(b, `id="canvas"`) {
		t.Errorf("Profil mit klassischer Ansicht bekommt nicht die klassische Seite")
	}
	// Die MFD-Ansicht gibt es seit 5.9.1 nicht mehr: ?mfd zählt nicht mehr, die Startadresse fragt wie sonst
	if b := call(an, "GET", "/?mfd", tablet, host, map[string]string{"Cookie": "sck=geheim123; scp=2"}, "").Body.String(); !strings.Contains(b, `id="wahl"`) {
		t.Errorf("?mfd zeigt nicht die Auswahl der Ansicht")
	}
	if string(neu.d.Profile[2].Daten) != "{}" || neu.d.Netz != 3 || neu.d.PC != 1 || !strings.Contains(string(neu.d.Profile[1].Daten), "klassik") {
		t.Errorf("nach Neustart falscher Stand: netz=%d pc=%d p2=%s p3=%s", neu.d.Netz, neu.d.PC, neu.d.Profile[1].Daten, neu.d.Profile[2].Daten)
	}
	// Die Seite bekommt ihre Startdaten eingebettet, und Profildaten können das Skript-Element nicht verlassen
	body := call(an, "GET", "/", pc, lh, nil, "").Body.String()
	i := strings.Index(body, `<script id="scc" type="application/json">`)
	if i < 0 || strings.Contains(body, "<!--SCC-->") {
		t.Fatalf("Startdaten nicht eingebettet")
	}
	blk := body[i+len(`<script id="scc" type="application/json">`):]
	blk = blk[:strings.Index(blk, "</script>")]
	var boot map[string]any
	if err := json.Unmarshal([]byte(blk), &boot); err != nil || boot["profil"].(float64) != 1 || boot["v"] != version {
		t.Fatalf("Startdaten unlesbar: %v %.200s", err, blk)
	}
	if boot["daten"].(map[string]any)["x"] != "</script><b>" || strings.Contains(blk, "<b>") {
		t.Errorf("Profildaten nicht maskiert: %.200s", blk)
	}
	// defekte Datei: wird beiseitegelegt, das Programm startet mit leeren Profilen
	p := filepath.Join(t.TempDir(), "profile.json")
	os.WriteFile(p, []byte("{kaputt"), 0o600)
	if s := newProfilStore(p); s.d.PC != 1 || s.d.Netz != 2 || string(s.d.Profile[0].Daten) != "{}" {
		t.Errorf("defekte Datei nicht abgefangen: %+v", s.d)
	}
	if _, err := os.Stat(p + ".defekt"); err != nil {
		t.Errorf("defekte Datei nicht aufbewahrt")
	}
}

// Die Ansichten der Version 1, die Auswahl beim Start und die festen Adressen (Version 2: typ79_test.go).
func TestAnsichtUndAuswahl(t *testing.T) {
	a := testApp(t, true)
	pc, lh := "127.0.0.1:50000", "127.0.0.1:8942"
	js := map[string]string{"Content-Type": "application/json"}
	// Woran man die drei Seiten erkennt
	art := func(body string) string {
		switch {
		case strings.Contains(body, `id="wahl"`):
			return "start"
		case strings.Contains(body, `const LOOK = "leitstand";`) && strings.Contains(body, `id="canvas"`):
			return "leitstand"
		case strings.Contains(body, `const LOOK = "klassik";`) && strings.Contains(body, `id="canvas"`):
			return "klassik"
		}
		return "?"
	}
	seite := func(target string) string {
		t.Helper()
		w := call(a, "GET", target, pc, lh, nil, "")
		if w.Code != 200 || !strings.Contains(w.Header().Get("Content-Type"), "text/html") || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s: Status %d, Typ %q, Cache %q", target, w.Code, w.Header().Get("Content-Type"), w.Header().Get("Cache-Control"))
		}
		if !strings.Contains(w.Header().Get("Content-Security-Policy"), "frame-ancestors 'none'") || !strings.Contains(w.Header().Get("Set-Cookie"), "scp=1") {
			t.Errorf("%s: Schutzkopf oder Profil-Cookie fehlt", target)
		}
		b := w.Body.String()
		if strings.Contains(b, "<!--SCC-->") || !strings.Contains(b, `<script id="scc" type="application/json">`) {
			t.Errorf("%s: Startdaten nicht eingebettet", target)
		}
		return art(b)
	}
	setze := func(daten string) {
		t.Helper()
		if w := call(a, "POST", "/api/profil", pc, lh, js, `{"n":1,"daten":`+daten+`}`); w.Code != 200 {
			t.Fatalf("Profil speichern (%s): %d %s", daten, w.Code, w.Body.String())
		}
	}
	// Feste Adressen zeigen immer ihre Seite, gleich was im Profil steht
	for target, want := range map[string]string{"/klassik": "klassik", "/leitstand": "leitstand", "/start": "start"} {
		if got := seite(target); got != want {
			t.Errorf("%s liefert %q, erwartet %q", target, got, want)
		}
	}
	// Die Ansichten MFD und Typ-79-B gibt es seit 5.9.1 nicht mehr, Typ-79-A seit 5.10.0: Ihre alten Adressen führen zur
	// Auswahl, die das dazusagt
	for _, alt := range []string{"mfd", "typ79b", "typ79a"} {
		w := call(a, "GET", "/"+alt, pc, lh, nil, "")
		if w.Code != 303 || w.Header().Get("Location") != "/start?weg="+alt || w.Header().Get("Cache-Control") != "no-store" {
			t.Errorf("/%s: Status %d, Ziel %q, Cache %q", alt, w.Code, w.Header().Get("Location"), w.Header().Get("Cache-Control"))
		}
		if got := seite("/start?weg=" + alt); got != "start" {
			t.Errorf("/start?weg=%s liefert %q", alt, got)
		}
	}
	cases := []struct {
		name, daten, target, want string
	}{
		{"leeres Profil fragt", `{}`, "/", "start"},
		{"leeres Profil, /index.html", `{}`, "/index.html", "start"},
		{"leeres Profil, Wechsel aus einer Ansicht", `{}`, "/?ansicht", "klassik"},
		{"leeres Profil, Demo", `{}`, "/?demo=6", "klassik"},
		{"leeres Profil, ?mfd zählt nicht mehr", `{}`, "/?mfd", "start"},
		{"Leitstand, fragt noch", `{"look":"leitstand"}`, "/", "start"},
		{"Leitstand, fragt noch, Wechsel", `{"look":"leitstand"}`, "/?ansicht", "leitstand"},
		{"Leitstand, Frage ausdrücklich an", `{"look":"leitstand","wahl":1}`, "/", "start"},
		{"Leitstand als feste Vorgabe", `{"look":"leitstand","wahl":0}`, "/", "leitstand"},
		{"Leitstand als feste Vorgabe, /index.html", `{"look":"leitstand","wahl":0}`, "/index.html", "leitstand"},
		{"entfernte Ansicht MFD als feste Vorgabe: fragt neu", `{"look":"mfd","wahl":0}`, "/", "start"},
		{"entfernte Ansicht MFD, Wechsel aus einer Ansicht: klassisch", `{"look":"mfd","wahl":0}`, "/?ansicht", "klassik"},
		{"entferntes Gerät Typ-79-B als feste Vorgabe: fragt neu", `{"look":"typ79b","wahl":0}`, "/", "start"},
		{"entferntes Gerät Typ-79-B, Demo: klassisch", `{"look":"typ79b","wahl":0}`, "/?demo", "klassik"},
		{"entferntes Gerät Typ-79-A als feste Vorgabe: fragt neu", `{"look":"typ79a","wahl":0}`, "/", "start"},
		{"entferntes Gerät Typ-79-A, Wechsel aus einer Ansicht: klassisch", `{"look":"typ79a","wahl":0}`, "/?ansicht", "klassik"},
		{"klassisch als feste Vorgabe", `{"look":"klassik","wahl":0}`, "/", "klassik"},
		{"feste Vorgabe ohne Ansicht: klassisch", `{"wahl":0}`, "/", "klassik"},
		{"unbekannte Ansicht: klassisch", `{"look":"bordrechner","wahl":0}`, "/", "klassik"},
		{"feste Vorgabe, ?mfd zählt nicht mehr", `{"look":"leitstand","wahl":0}`, "/?mfd", "leitstand"},
		{"feste Vorgabe, Demo", `{"look":"leitstand","wahl":0}`, "/?demo", "leitstand"},
		{"wahl als Text zählt nicht: fragt", `{"look":"leitstand","wahl":"0"}`, "/", "start"},
		{"wahl als Text, Wechsel: die Ansicht bleibt lesbar", `{"look":"leitstand","wahl":"0"}`, "/?ansicht", "leitstand"},
		{"wahl mit falschem Typ zählt nicht: fragt", `{"look":"leitstand","wahl":false}`, "/", "start"},
		{"wahl leer zählt nicht: fragt", `{"look":"leitstand","wahl":null}`, "/", "start"},
		{"look mit falschem Typ: klassisch, die Frage bleibt abgestellt", `{"look":7,"wahl":0}`, "/", "klassik"},
	}
	for _, c := range cases {
		setze(c.daten)
		if got := seite(c.target); got != c.want {
			t.Errorf("%s: %s liefert %q, erwartet %q", c.name, c.target, got, c.want)
		}
	}
	// ansicht(): Profilnummern außerhalb von 1 bis 3 und ein zurückgesetztes Profil
	setze(`{"look":"leitstand","wahl":0}`)
	if l, fragt := a.prof.ansicht(1); l != "leitstand" || fragt {
		t.Errorf("ansicht(1) = %q, %v", l, fragt)
	}
	if l, fragt := a.prof.ansicht(2); l != "klassik" || !fragt {
		t.Errorf("leeres Profil 2: ansicht = %q, %v", l, fragt)
	}
	for _, n := range []int{0, 4, -1} {
		if l, fragt := a.prof.ansicht(n); l != "klassik" || !fragt {
			t.Errorf("ansicht(%d) = %q, %v", n, l, fragt)
		}
	}
	if a.prof.look(1) != "leitstand" {
		t.Errorf("look(1) = %q", a.prof.look(1))
	}
	if w := call(a, "POST", "/api/profil", pc, lh, js, `{"leere":1}`); w.Code != 200 {
		t.Fatalf("Leeren: %d", w.Code)
	}
	if got := seite("/"); got != "start" {
		t.Errorf("nach dem Zurücksetzen des Profils fragt der Start nicht wieder: %q", got)
	}
	// ansicht(): Wer eine entfernte Ansicht gewählt hatte, wird neu gefragt, auch wenn die Frage abgestellt war
	for _, alt := range []string{"mfd", "typ79b", "typ79a"} {
		setze(`{"look":"` + alt + `","wahl":0}`)
		if l, fragt := a.prof.ansicht(1); l != "klassik" || !fragt {
			t.Errorf("entfernte Ansicht %s: ansicht = %q, %v", alt, l, fragt)
		}
	}
	// Die Auswahl zeigt die beiden Ansichten der Version 1, je mit einem Bild quer und einem hochkant; die Bilder liefert das Programm selbst
	start := call(a, "GET", "/start", pc, lh, nil, "").Body.String()
	for _, weg := range []string{`data-l="mfd"`, `data-l="typ79b"`, `data-l="typ79a"`, `/v/mfd`, `/v/typ79b`, `/v/typ79a`} {
		if strings.Contains(start, weg) {
			t.Errorf("Auswahl nennt noch eine entfernte Ansicht: %s", weg)
		}
	}
	for _, n := range []string{"mfd.webp", "mfd-hoch.webp", "typ79b.webp", "typ79a.webp"} {
		if w := call(a, "GET", "/v/"+n, pc, lh, nil, ""); w.Code != 404 {
			t.Errorf("/v/%s: Status %d, das Bild einer entfernten Ansicht liegt noch im Programm", n, w.Code)
		}
	}
	for _, n := range []string{"klassik", "leitstand"} {
		if !strings.Contains(start, `data-l="`+n+`"`) {
			t.Errorf("Auswahl ohne Karte für %s", n)
		}
		for _, f := range []string{n + ".webp", n + "-hoch.webp"} {
			if !strings.Contains(start, `"/v/`+f+`"`) {
				t.Errorf("Auswahl verweist nicht auf /v/%s", f)
			}
			w := call(a, "GET", "/v/"+f, pc, lh, nil, "")
			if b := w.Body.Bytes(); w.Code != 200 || w.Header().Get("Content-Type") != "image/webp" || len(b) < 1000 || string(b[:4]) != "RIFF" || string(b[8:12]) != "WEBP" || w.Header().Get("Content-Encoding") != "" {
				t.Errorf("/v/%s: Status %d, Typ %q, %d Bytes", f, w.Code, w.Header().Get("Content-Type"), w.Body.Len())
			}
		}
	}
	for _, fremd := range []string{`src="http`, `srcset="http`, `href="http`, `url(http`, `src="//`, `href="//`} {
		if strings.Contains(start, fremd) {
			t.Errorf("Auswahl lädt etwas von außen: %s", fremd)
		}
	}
	for _, target := range []string{"/v/gibtsnicht.webp", "/v/../ui/klassik.html", "/v/a/b.webp", "/v/klassik.png", "/v/", "/starten", "/leitstand/"} {
		if w := call(a, "GET", target, pc, lh, nil, ""); w.Code != 404 {
			t.Errorf("%s: Status %d, erwartet 404", target, w.Code)
		}
	}
	// Der Leitstand bringt seine Schrift mit
	for _, f := range []string{"b612-latin-400-normal.woff2", "b612-latin-700-normal.woff2"} {
		if w := call(a, "GET", "/f/"+f, pc, lh, nil, ""); w.Code != 200 || w.Header().Get("Content-Type") != "font/woff2" || string(w.Body.Bytes()[:4]) != "wOF2" {
			t.Errorf("/f/%s: Status %d, Typ %q", f, w.Code, w.Header().Get("Content-Type"))
		}
	}
	leit := call(a, "GET", "/leitstand", pc, lh, nil, "").Body.String()
	if !strings.Contains(leit, "/f/b612-latin-400-normal.woff2") || !strings.Contains(leit, `id="ls"`) && !strings.Contains(leit, `root.id = "ls"`) {
		t.Errorf("Leitstand ohne seine Schrift oder ohne das Blatt")
	}
}

func TestSprache(t *testing.T) {
	a := testApp(t, true)
	pc, tablet, host, lh := "127.0.0.1:50000", "192.168.1.50:50000", "192.168.1.10:8942", "127.0.0.1:8942"
	page := func(al string) string {
		return call(a, "GET", "/", pc, lh, map[string]string{"Accept-Language": al}, "").Body.String()
	}
	for al, want := range map[string]string{"de-DE,de;q=0.9,en;q=0.8": `"lang":"de"`, "en-US,en;q=0.9,de;q=0.8": `"lang":"en"`, "fr-FR": `"lang":"en"`, "de": `"lang":"de"`} {
		if b := page(al); !strings.Contains(b, want) {
			t.Errorf("Accept-Language %q: %s fehlt", al, want)
		}
	}
	if b := page("en-US"); !strings.Contains(b, `<html lang="en"`) {
		t.Errorf("englische Seite ohne lang=en")
	}
	if b := page("de-DE"); !strings.Contains(b, `<html lang="de"`) {
		t.Errorf("deutsche Seite ohne lang=de")
	}
	js := map[string]string{"Content-Type": "application/json", "Cookie": "sck=geheim123"}
	if c := call(a, "POST", "/api/sprache", tablet, host, map[string]string{"Content-Type": "application/json"}, `{"s":"en"}`).Code; c != 403 {
		t.Errorf("Sprache ohne Schlüssel: %d", c)
	}
	if c := call(a, "POST", "/api/sprache", tablet, host, js, `{"s":"en"}`).Code; c != 200 || a.conf().Sprache != "en" {
		t.Errorf("Sprache umstellen: %d %q", c, a.conf().Sprache)
	}
	if b := page("de-DE"); !strings.Contains(b, `"lang":"en"`) || !strings.Contains(b, `"sprache":"en"`) {
		t.Errorf("fest eingestelltes Englisch gilt nicht")
	}
	if b := call(a, "GET", "/verbinden", pc, lh, nil, "").Body.String(); !strings.Contains(b, "Connect a tablet or phone") || strings.Contains(b, "Tablet oder Handy") {
		t.Errorf("Verbinden-Seite nicht englisch")
	}
	if b := call(a, "GET", "/api/info", tablet, host, nil, "").Body.String(); !strings.Contains(b, "Key missing") {
		t.Errorf("Ablehnung nicht englisch: %s", b)
	}
	call(a, "POST", "/api/sprache", pc, lh, map[string]string{"Content-Type": "application/json"}, `{"s":"quatsch"}`)
	if a.conf().Sprache != "auto" {
		t.Errorf("unbekannte Sprache nicht auf auto: %q", a.conf().Sprache)
	}
	for de := range txEN {
		if strings.TrimSpace(txEN[de]) == "" {
			t.Errorf("leere Übersetzung für %q", de)
		}
	}
}

func TestUebernahme(t *testing.T) {
	alt, neu := t.TempDir(), t.TempDir()
	if adoptFrom(alt, neu) {
		t.Errorf("ohne Vorlage darf nichts übernommen werden")
	}
	os.WriteFile(filepath.Join(alt, "sc-cockpit.json"), []byte(`{"port":8950}`), 0o644)
	os.WriteFile(filepath.Join(alt, "profile.json"), []byte(`{"v":1}`), 0o644)
	if !adoptFrom(alt, neu) {
		t.Fatalf("Einstellungen aus dem Benutzerordner nicht übernommen")
	}
	if b, _ := os.ReadFile(filepath.Join(neu, "profile.json")); string(b) != `{"v":1}` {
		t.Errorf("profile.json fehlt oder ist verändert: %q", b)
	}
	if _, err := os.Stat(filepath.Join(alt, "profile.json")); err != nil {
		t.Errorf("die Vorlage muss liegen bleiben")
	}
	// ein schon eingerichteter Ordner wird nie überschrieben
	os.WriteFile(filepath.Join(alt, "sc-cockpit.json"), []byte(`{"port":1}`), 0o644)
	if adoptFrom(alt, neu) {
		t.Errorf("eingerichteter Ordner wurde überschrieben")
	}
	if b, _ := os.ReadFile(filepath.Join(neu, "sc-cockpit.json")); string(b) != `{"port":8950}` {
		t.Errorf("bestehende Einstellungen verändert: %q", b)
	}
}

func TestOrdnerUndFenster(t *testing.T) {
	if !underTemp(filepath.Join(os.TempDir(), "Temp1_SC-Cockpit.zip", "SC-Cockpit-5.2")) || !underTemp(os.TempDir()) {
		t.Errorf("temporärer Ordner nicht erkannt")
	}
	if home, err := os.UserHomeDir(); err == nil && underTemp(filepath.Join(home, "Spiele", "SC-Cockpit")) && !strings.HasPrefix(strings.ToLower(home), strings.ToLower(os.TempDir())) {
		t.Errorf("gewöhnlicher Ordner gilt als temporär")
	}
	if underTemp(os.TempDir() + "anders") {
		t.Errorf("Namensanfang verwechselt")
	}
	works := [][4]int{{0, 0, 1920, 1040}, {1920, 0, 4080, 3840}}
	for _, c := range []struct {
		f    []int
		want bool
	}{
		{[]int{100, 100, 800, 1000, 0}, true},
		{[]int{2000, 200, 2000, 3000, 1}, true},
		{[]int{-5000, 100, 800, 1000, 0}, false}, // Monitor abgezogen
		{[]int{1900, 1000, 800, 600, 0}, true},   // ragt noch 20 px in den ersten, aber weit in den zweiten
		{[]int{0, 1030, 800, 600, 0}, false},     // fast ganz unter dem Rand
		{[]int{100, 100, 200, 100, 0}, false},    // unbrauchbar klein
		{[]int{1, 2, 3}, false},
		{nil, false},
	} {
		if got := rectVisible(c.f, works); got != c.want {
			t.Errorf("rectVisible(%v) = %v, erwartet %v", c.f, got, c.want)
		}
	}
}
