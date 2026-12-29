package main

import (
	"io/fs"
	"regexp"
	"strings"
	"testing"
)

// Version 2 (Typ 79): die Seite von Typ-79-C, die Module unter dem Stand des Programms, Schriften, das Vorschaubild
// und die Auswahl beim Start mit drei Karten. Typ-79-B und die MFD-Ansicht gibt es seit 5.9.1 nicht mehr, Typ-79-A seit 5.10.0.
func TestTyp79(t *testing.T) {
	a := testApp(t, true)
	pc, lh := "127.0.0.1:50000", "127.0.0.1:8942"
	js := map[string]string{"Content-Type": "application/json"}
	// Woran man die Seite der Version 2 erkennt: ihre Zeichenfläche, der Start der Module, keine Teile der anderen Ansichten
	istTyp79 := func(b string) bool {
		return strings.Contains(b, `<canvas id="bild"`) && strings.Contains(b, `'/haupt.js'`) && !strings.Contains(b, `id="canvas"`) && !strings.Contains(b, `id="modes"`) && !strings.Contains(b, `id="wahl"`)
	}
	seite := func(target string) string {
		t.Helper()
		w := call(a, "GET", target, pc, lh, nil, "")
		if w.Code != 200 || !strings.Contains(w.Header().Get("Content-Type"), "text/html") || w.Header().Get("Cache-Control") != "no-store" {
			t.Fatalf("%s: Status %d, Typ %q, Cache %q", target, w.Code, w.Header().Get("Content-Type"), w.Header().Get("Cache-Control"))
		}
		// Die Module kommen vom Programm selbst ('self'); ausgeführter Text (eval) bleibt verboten
		if csp := w.Header().Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'self' 'unsafe-inline'") || strings.Contains(csp, "unsafe-eval") || !strings.Contains(csp, "frame-ancestors 'none'") {
			t.Errorf("%s: Schutzkopf %q", target, csp)
		}
		b := w.Body.String()
		if strings.Contains(b, "<!--SCC-->") || !strings.Contains(b, `<script id="scc" type="application/json">`) {
			t.Errorf("%s: Startdaten nicht eingebettet", target)
		}
		return b
	}
	typ79 := seite("/typ79c")
	if !istTyp79(typ79) {
		t.Errorf("/typ79c liefert nicht die Seite der Version 2")
	}
	// Geladen wird nichts von außen (ein Link zum Anklicken, etwa zum Entwicklerportal von Discord, ist kein Laden)
	for _, fremd := range []string{`src="http`, `url(http`, `url('http`, `src="//`, `<link rel="stylesheet" href="http`, `import('http`, `from 'http`} {
		if strings.Contains(typ79, fremd) {
			t.Errorf("Typ 79 lädt etwas von außen: %s", fremd)
		}
	}
	// Die Seite bietet ohne WebGL 2 die anderen Ansichten an
	for _, l := range []string{"klassik", "leitstand"} {
		if !strings.Contains(typ79, `data-l="`+l+`"`) {
			t.Errorf("Hinweis ohne Weg zur Ansicht %s", l)
		}
	}
	if strings.Contains(typ79, `data-l="mfd"`) {
		t.Errorf("Hinweis bietet noch die entfernte MFD-Ansicht an")
	}
	// Im Profil: als feste Vorgabe startet das Gerät direkt, sonst fragt die Auswahl; der Wechsel aus einer Ansicht kommt immer an
	setze := func(daten string) {
		t.Helper()
		if w := call(a, "POST", "/api/profil", pc, lh, js, `{"n":1,"daten":`+daten+`}`); w.Code != 200 {
			t.Fatalf("Profil speichern (%s): %d %s", daten, w.Code, w.Body.String())
		}
	}
	for _, l := range []string{"typ79c"} {
		setze(`{"look":"` + l + `","wahl":0}`)
		if !istTyp79(seite("/")) || !istTyp79(seite("/index.html")) || !istTyp79(seite("/?demo")) {
			t.Errorf("%s als feste Vorgabe: / liefert nicht Typ 79", l)
		}
		if got, fragt := a.prof.ansicht(1); got != l || fragt {
			t.Errorf("ansicht(1) = %q, %v, erwartet %q ohne Frage", got, fragt, l)
		}
		if a.prof.look(1) != l {
			t.Errorf("look(1) = %q, erwartet %q", a.prof.look(1), l)
		}
		setze(`{"look":"` + l + `"}`)
		if b := seite("/"); !strings.Contains(b, `id="wahl"`) {
			t.Errorf("%s ohne feste Vorgabe: / fragt nicht", l)
		}
		if !istTyp79(seite("/?ansicht")) {
			t.Errorf("%s: Wechsel mit ?ansicht kommt nicht bei Typ 79 an", l)
		}
	}
	// Unbekannte Geräte gibt es nicht: klassisch
	setze(`{"look":"typ79d","wahl":0}`)
	if b := seite("/"); istTyp79(b) || !strings.Contains(b, `const LOOK = "klassik";`) {
		t.Errorf("unbekanntes Gerät typ79d landet nicht bei der klassischen Ansicht")
	}
	for _, target := range []string{"/typ79", "/typ79d", "/typ79c/", "/typ79C", "/typ79.html"} {
		if w := call(a, "GET", target, pc, lh, nil, ""); w.Code != 404 {
			t.Errorf("%s: Status %d, erwartet 404", target, w.Code)
		}
	}

	// Module: jede eingebaute Datei wird unter dem Stand des Programms ausgeliefert und darf dann im Browser bleiben
	var module []string
	fs.WalkDir(assets, "assets/v2", func(p string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() && strings.HasSuffix(p, ".js") {
			module = append(module, strings.TrimPrefix(p, "assets/v2/"))
		}
		return nil
	})
	if len(module) < 18 {
		t.Fatalf("nur %d Module eingebaut: %v", len(module), module)
	}
	vorhanden := map[string]bool{}
	for _, m := range module {
		vorhanden[m] = true
	}
	for _, muss := range []string{"haupt.js", "regie.js", "optionen.js", "ton.js", "kulisse.js", "farben.js", "kern/engine.js", "kern/roehre.js", "kern/shader.js", "kern/zeichner.js", "kern/bauteile.js", "kern/draht.js",
		"daten/modell.js", "daten/demo.js", "blatt/blaetter.js", "blatt/grafik.js", "typ/basis.js", "typ/c.js", "lib/three.module.js", "lib/three.core.js"} {
		if !vorhanden[muss] {
			t.Errorf("Modul %s fehlt im Programm", muss)
		}
	}
	for _, weg := range []string{"typ/a.js", "typ/b.js"} {
		if vorhanden[weg] {
			t.Errorf("Das Modul eines entfernten Geräts liegt noch im Programm: %s", weg)
		}
	}
	imp := regexp.MustCompile(`(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}/[^'"]+)['"]`)
	for _, m := range module {
		w := call(a, "GET", "/v2/"+version+"/"+m, pc, lh, nil, "")
		if w.Code != 200 || w.Header().Get("Content-Type") != "text/javascript; charset=utf-8" || w.Header().Get("Cache-Control") != "public, max-age=31536000, immutable" || w.Header().Get("X-Content-Type-Options") != "nosniff" || w.Body.Len() < 200 {
			t.Errorf("/v2/%s/%s: Status %d, Typ %q, Cache %q, %d Bytes", version, m, w.Code, w.Header().Get("Content-Type"), w.Header().Get("Cache-Control"), w.Body.Len())
			continue
		}
		if strings.HasPrefix(m, "lib/") {
			continue
		}
		// Was ein eigenes Modul lädt, liegt auch im Programm (nur relative Pfade, nichts von außen)
		body := w.Body.String()
		if strings.Contains(body, `from 'http`) || strings.Contains(body, `from "http`) || strings.Contains(body, `import('http`) {
			t.Errorf("%s lädt etwas von außen", m)
		}
		ordner := ""
		if i := strings.LastIndex(m, "/"); i >= 0 {
			ordner = m[:i+1]
		}
		for _, x := range imp.FindAllStringSubmatch(body, -1) {
			ziel := ordner + x[1]
			for strings.Contains(ziel, "/./") || strings.HasPrefix(ziel, "./") {
				ziel = strings.Replace(strings.TrimPrefix(ziel, "./"), "/./", "/", -1)
			}
			for {
				i := strings.Index(ziel, "../")
				if i < 0 {
					break
				}
				if i == 0 {
					t.Errorf("%s: Import %s verlässt den Ordner der Module", m, x[1])
					break
				}
				j := strings.LastIndex(ziel[:i-1], "/")
				ziel = ziel[:j+1] + ziel[i+3:]
			}
			if !vorhanden[ziel] {
				t.Errorf("%s lädt %s, das Modul %s fehlt", m, x[1], ziel)
			}
		}
	}
	// Ein anderer Stand (beim Entwickeln, nach einem Update mit alter Seite) wird ausgeliefert, aber nicht aufgehoben
	if w := call(a, "GET", "/v2/0.0.0/haupt.js", pc, lh, nil, ""); w.Code != 200 || w.Header().Get("Cache-Control") != "no-cache" {
		t.Errorf("/v2/0.0.0/haupt.js: Status %d, Cache %q", w.Code, w.Header().Get("Cache-Control"))
	}
	// Gepackt, wenn der Browser es annimmt
	if w := call(a, "GET", "/v2/"+version+"/lib/three.core.js", pc, lh, map[string]string{"Accept-Encoding": "gzip"}, ""); w.Code != 200 || w.Header().Get("Content-Encoding") != "gzip" || w.Body.Len() < 50000 {
		t.Errorf("three.core.js gepackt: Status %d, Kodierung %q, %d Bytes", w.Code, w.Header().Get("Content-Encoding"), w.Body.Len())
	}
	// Nur Module, nur unter einem Stand, nichts außerhalb des Ordners
	for _, target := range []string{"/v2/haupt.js", "/v2/", "/v2/" + version + "/", "/v2/" + version + "/gibtsnicht.js", "/v2/" + version + "/lib/LICENSE", "/v2/" + version + "/lib/LIESMICH.md",
		"/v2/" + version + "/Haupt.js", "/v2/" + version + "/kern", "/v2/" + version + "/kern/", "/v2/" + version + "/../ui/klassik.html", "/v2/" + version + "/kern/../../ui/start.html",
		"/v2/" + version + "/..%2Fui%2Fklassik.html", "/v2/" + version + "/kern//engine.js", "/v2/" + version + "/.js", "/v2/a/b/../haupt.js"} {
		if w := call(a, "GET", target, pc, lh, nil, ""); w.Code != 404 {
			t.Errorf("%s: Status %d, erwartet 404", target, w.Code)
		}
	}
	// Ein Tablet ohne Schlüssel bekommt weder die Seite noch die Module
	for _, target := range []string{"/typ79c", "/v2/" + version + "/haupt.js"} {
		if w := call(a, "GET", target, "192.168.1.50:50000", "192.168.1.10:8942", nil, ""); w.Code != 403 {
			t.Errorf("%s vom Tablet ohne Schlüssel: Status %d, erwartet 403", target, w.Code)
		}
	}

	// Schriften: Was die Seite nennt, liefert das Programm
	schrift := regexp.MustCompile(`url\('/f/([a-z0-9-]+\.woff2)'\)`).FindAllStringSubmatch(typ79, -1)
	if len(schrift) < 5 {
		t.Errorf("Typ 79 nennt nur %d Schriften", len(schrift))
	}
	for _, s := range schrift {
		if w := call(a, "GET", "/f/"+s[1], pc, lh, nil, ""); w.Code != 200 || w.Header().Get("Content-Type") != "font/woff2" || string(w.Body.Bytes()[:4]) != "wOF2" {
			t.Errorf("/f/%s: Status %d, Typ %q", s[1], w.Code, w.Header().Get("Content-Type"))
		}
	}

	// Auswahl beim Start: drei Karten in fester Reihenfolge (seit 5.14.4: Typ-79-C, Leitstand, Klassisch),
	// Typ-79-C mit je einem Bild quer und hochkant
	start := seite("/start")
	pos := -1
	for _, n := range []string{"typ79c", "leitstand", "klassik"} {
		i := strings.Index(start, `data-l="`+n+`"`)
		if i < 0 || i < pos {
			t.Errorf("Auswahl: Karte %s fehlt oder steht an falscher Stelle", n)
		}
		pos = i
	}
	if n := strings.Count(start, `class="karte`); n != 3 {
		t.Errorf("Auswahl mit %d Karten, erwartet 3", n)
	}
	for _, n := range []string{"typ79c", "typ79c-hoch"} {
		if !strings.Contains(start, `"/v/`+n+`.webp"`) {
			t.Errorf("Auswahl verweist nicht auf /v/%s.webp", n)
		}
		w := call(a, "GET", "/v/"+n+".webp", pc, lh, nil, "")
		if b := w.Body.Bytes(); w.Code != 200 || w.Header().Get("Content-Type") != "image/webp" || len(b) < 1000 || string(b[:4]) != "RIFF" || string(b[8:12]) != "WEBP" {
			t.Errorf("/v/%s.webp: Status %d, Typ %q, %d Bytes", n, w.Code, w.Header().Get("Content-Type"), w.Body.Len())
		}
	}
}
