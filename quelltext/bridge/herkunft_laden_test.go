package main

// Tests zum Holen des Herkunftsnachweises: beide Wege, auf denen GitHub ihn liefert, alle Störungen auf dem Weg,
// der Auspacker für Snappy und der Einbau in das Update.

import (
	"bytes"
	"context"
	"crypto/sha256"
	_ "embed"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"math/rand"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// Zwei Dateien, die ein echter Packer gepackt hat (golang/snappy, Blockformat): die Bescheinigung von 5.15.1, so wie
// GitHub sie unter bundle_url ablegt, und Sigstores Vertrauensdaten, weil sich darin viel wiederholt.
//
//go:embed testdata/herkunft/v5.15.1.sn
var echtGepackt []byte

//go:embed testdata/herkunft/trusted_root.sn
var wurzelGepackt []byte

// snappyNurText packt, ohne zu verkürzen: Der ganze Inhalt steht als Text da. Gültiges Snappy, für die Tests genug.
func snappyNurText(b []byte) []byte {
	out := binary.AppendUvarint(nil, uint64(len(b)))
	for len(b) > 0 {
		n := min(len(b), 60)
		out = append(append(out, byte(n-1)<<2), b[:n]...)
		b = b[n:]
	}
	return out
}

func TestSnappy(t *testing.T) {
	var echt bytes.Buffer
	if err := json.Compact(&echt, echteBuendel(t)[1]); err != nil {
		t.Fatal(err)
	}
	lang := bytes.Repeat([]byte("0123456789"), 7000)
	gut := []struct {
		name    string
		gepackt []byte
		want    []byte
	}{
		{"echte Bescheinigung", echtGepackt, echt.Bytes()},
		{"leer", []byte{0}, nil},
		{"Text", append([]byte{5, 4 << 2}, "hallo"...), []byte("hallo")},
		{"Text, Länge in einem Byte", append([]byte{100, 60 << 2, 99}, lang[:100]...), lang[:100]},
		{"Text, Länge in zwei Bytes", append([]byte{0xac, 0x02, 61 << 2, 0x2b, 0x01}, lang[:300]...), lang[:300]},
		{"Text, Länge in drei Bytes", append([]byte{0xf0, 0xa2, 0x04, 62 << 2, 0x6f, 0x11, 0x01}, lang...), lang},
		{"Text, Länge in vier Bytes", append([]byte{5, 63 << 2, 4, 0, 0, 0}, "hallo"...), []byte("hallo")},
		{"Wiederholung, Abstand in 11 Bit", []byte{8, 3 << 2, 'a', 'b', 'c', 'd', 0x01, 4}, []byte("abcdabcd")},
		{"Wiederholung, Abstand über 255", append(append([]byte{0xb7, 0x02, 61 << 2, 0x2b, 0x01}, lang[:300]...), 1<<5|7<<2|1, 0x2c), append(bytes.Clone(lang[:300]), lang[:11]...)},
		{"Wiederholung reicht in sich selbst", []byte{8, 0, 'a', 3<<2 | 1, 1}, []byte("aaaaaaaa")},
		{"Wiederholung, Abstand in 16 Bit", []byte{72, 7 << 2, 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 63<<2 | 2, 8, 0}, bytes.Repeat([]byte("abcdefgh"), 9)},
		{"Wiederholung, Abstand in 32 Bit", []byte{6, 2 << 2, 'x', 'y', 'z', 2<<2 | 3, 3, 0, 0, 0}, []byte("xyzxyz")},
		{"eigener Packer der Tests", snappyNurText(lang[:1000]), lang[:1000]},
	}
	// Die gepackten Vertrauensdaten sind der Stand vom 29.12.2026 (6787 Bytes, darin wiederholt sich viel). Die Datei
	// bleibt, wie sie ist, auch wenn die Kopie im Programm aufgefrischt wird: Darum zählt hier ihre eigene Prüfsumme.
	alt, err := snappyAuspacken(wurzelGepackt, buendelMax)
	if sum := sha256.Sum256(alt); err != nil || len(alt) != 6787 || hex.EncodeToString(sum[:]) != "6494e21ea73fa7ee769f85f57d5a3e6a08725eae1e38c755fc3517c9e6bc0b66" {
		t.Errorf("Vertrauensdaten, gepackt: %v, %d Bytes, Prüfsumme %x", err, len(alt), sum)
	}
	for _, x := range gut {
		got, err := snappyAuspacken(x.gepackt, buendelMax)
		if err != nil || !bytes.Equal(got, x.want) {
			t.Errorf("%s: %v, %d statt %d Bytes", x.name, err, len(got), len(x.want))
		}
	}
	// Die ausgepackte echte Bescheinigung besteht die Prüfung: Das ist der Weg über bundle_url
	v, err := leseVertrauen(herkunftWurzel)
	if err != nil {
		t.Fatal(err)
	}
	if b, err := snappyAuspacken(echtGepackt, buendelMax); err == nil {
		if _, err := v.pruefe(b, herkunftVorgabe, echtZip, echtZipSum); err != nil {
			t.Errorf("ausgepackte Bescheinigung: %v", err)
		}
	}
	for name, kaputt := range map[string][]byte{
		"nichts":          nil,
		"Länge ohne Ende": bytes.Repeat([]byte{0xff}, 11),
		"mehr angekündigt als das Programm nimmt": binary.AppendUvarint(nil, buendelMax+1),
		"Inhalt kürzer als angekündigt":           {5, 3 << 2, 'a', 'b', 'c', 'd'},
		"Inhalt länger als angekündigt":           {3, 3 << 2, 'a', 'b', 'c', 'd'},
		"Text reicht über das Ende":               {5, 4 << 2, 'h', 'a'},
		"Länge des Texts fehlt":                   {5, 61 << 2, 1},
		"Wiederholung mit Abstand null":           {5, 0, 'a', 0x01, 0},
		"Wiederholung von vor dem Anfang":         {5, 0, 'a', 0x01, 2},
		"Wiederholung ohne Vorgänger":             {4, 0x01, 1},
		"Wiederholung über die Länge hinaus":      {3, 0, 'a', 3<<2 | 1, 1},
		"Wiederholung abgeschnitten, 11 Bit":      {8, 0, 'a', 3<<2 | 1},
		"Wiederholung abgeschnitten, 16 Bit":      {8, 0, 'a', 6<<2 | 2, 1},
		"Wiederholung abgeschnitten, 32 Bit":      {8, 0, 'a', 6<<2 | 3, 1, 0, 0},
		"Wiederholung mit riesigem Abstand":       {8, 0, 'a', 6<<2 | 3, 0xff, 0xff, 0xff, 0xff},
		"Rest hinter dem Ende":                    {1, 0, 'a', 0, 'b'},
		"angekündigt, aber leer":                  {5},
		"gekürzte echte Bescheinigung":            echtGepackt[:len(echtGepackt)/2],
		"ungepackte Bescheinigung":                echt.Bytes(),
	} {
		if got, err := snappyAuspacken(kaputt, buendelMax); err == nil {
			t.Errorf("%s: angenommen, %d Bytes", name, len(got))
		}
	}
	// beschädigte Daten bringen den Auspacker nie zum Absturz und nie über die Grenze
	r := rand.New(rand.NewSource(79))
	for i := 0; i < 20000; i++ {
		kaputt := bytes.Clone(wurzelGepackt)
		for n := 1 + r.Intn(4); n > 0; n-- {
			kaputt[r.Intn(len(kaputt))] = byte(r.Intn(256))
		}
		if r.Intn(4) == 0 {
			kaputt = kaputt[:r.Intn(len(kaputt))]
		}
		if got, err := snappyAuspacken(kaputt, 8000); err == nil && len(got) > 8000 {
			t.Fatalf("%d Bytes trotz Grenze", len(got))
		}
	}
}

// testGitHubNachweise ersetzt GitHub und Sigstore: Updates und Bescheinigungen kommen vom Testserver, vertraut wird
// einer eigenen Welt (testWelt). bedienen darf der Test nachträglich setzen, wenn er die Adresse des Servers braucht.
func testGitHubNachweise(t *testing.T, bedienen *http.HandlerFunc) (*testWelt, *httptest.Server) {
	t.Helper()
	w := neueWelt(t)
	s := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) { (*bedienen)(rw, r) }))
	api, repo, pause, wurzel := updateAPI, updateRepo, nachweisPause, herkunftWurzel
	updateAPI, updateRepo, nachweisPause, herkunftWurzel = s.URL, "a/b", time.Millisecond, w.wurzelJSON
	t.Cleanup(func() { s.Close(); updateAPI, updateRepo, nachweisPause, herkunftWurzel = api, repo, pause, wurzel })
	return w, s
}

func TestHerkunftLaden(t *testing.T) {
	const name = "SC-Cockpit-9.9.9.zip"
	paket := []byte("Inhalt des Pakets")
	sum := sha256.Sum256(paket)
	var bedienen http.HandlerFunc
	var fragen atomic.Int32
	w, s := testGitHubNachweise(t, &bedienen)
	p := w.plan()
	p.name, p.sum = name, sum
	gut := w.buendel(p)
	p.sum = sha256.Sum256([]byte("ein anderes Paket"))
	fremd := w.buendel(p)

	blobs := map[string][]byte{"gut.sn": snappyNurText(gut), "gut.json": gut, "fremd.sn": snappyNurText(fremd), "kaputt.sn": {0xff, 0xff, 0xff},
		"gross.sn": bytes.Repeat([]byte{'x'}, buendelMax+10), "leer.sn": {}}
	liste := func(eintraege ...any) []byte {
		b, err := json.Marshal(map[string]any{"attestations": eintraege})
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	// so antwortet GitHub bis zur Schnittstellenversion 2022-11-28 (Bescheinigung und Adresse) und so danach (nur Adresse)
	beides := func(b []byte) any {
		return map[string]any{"repository_id": 1, "bundle": json.RawMessage(b), "bundle_url": s.URL + "/blob/gibt-es-nicht"}
	}
	adresse := func(datei string) any {
		return map[string]any{"repository_id": 1, "bundle_url": s.URL + "/blob/" + datei}
	}
	github := func(antworten ...func(rw http.ResponseWriter)) http.HandlerFunc {
		return func(rw http.ResponseWriter, r *http.Request) {
			if datei, ok := strings.CutPrefix(r.URL.Path, "/blob/"); ok {
				if b, da := blobs[datei]; da {
					rw.Write(b)
				} else {
					rw.WriteHeader(404)
				}
				return
			}
			n := int(fragen.Add(1))
			if r.URL.Path != "/repos/a/b/attestations/sha256:"+hex.EncodeToString(sum[:]) || r.URL.Query().Get("predicate_type") != "provenance" {
				t.Errorf("Anfrage an %s", r.URL)
			}
			// ohne Schnittstellenversion (sonst sperrt GitHub die Anfrage eines Tages mit 410), ohne Anmeldung
			if r.Header.Get("X-GitHub-Api-Version") != "" || r.Header.Get("Authorization") != "" || r.Header.Get("User-Agent") != "SC-Cockpit" || r.Method != http.MethodGet {
				t.Errorf("Kopf der Anfrage: %v", r.Header)
			}
			antworten[min(n, len(antworten))-1](rw)
		}
	}
	status := func(code int, body []byte) func(rw http.ResponseWriter) {
		return func(rw http.ResponseWriter) { rw.WriteHeader(code); rw.Write(body) }
	}
	for _, x := range []struct {
		name   string
		h      http.HandlerFunc
		want   error
		fragen int32
	}{
		{"Bescheinigung in der Antwort", github(status(200, liste(beides(gut)))), nil, 1},
		{"nur die Adresse, gepackt", github(status(200, liste(adresse("gut.sn")))), nil, 1},
		{"nur die Adresse, ungepackt", github(status(200, liste(adresse("gut.json")))), nil, 1},
		{"bundle ist null", github(status(200, liste(map[string]any{"bundle": nil, "bundle_url": s.URL + "/blob/gut.sn"}))), nil, 1},
		{"erst Unpassendes und Unladbares, dann die richtige", github(status(200, liste(beides(fremd), adresse("fremd.sn"), adresse("fehlt.sn"), adresse("kaputt.sn"), map[string]any{}, beides(gut)))), nil, 1},
		{"erst gestört, dann da", github(status(502, nil), status(200, liste(beides(gut)))), nil, 2},
		{"GitHub kennt die Prüfsumme nicht", github(status(404, []byte(`{"message":"Not Found"}`))), errNachweisFehlt, 1},
		{"leere Liste", github(status(200, liste())), errNachweisFehlt, 1},
		{"GitHub bremst, 403", github(status(403, nil)), errGitHubVoll, 1},
		{"GitHub bremst, 429", github(status(429, nil)), errGitHubVoll, 1},
		{"GitHub gestört", github(status(500, nil)), errNachweisNetz, 2},
		{"Antwort unlesbar", github(status(200, []byte("<html>"))), errNachweisNetz, 1},
		{"Antwort zu groß", github(status(200, bytes.Repeat([]byte(" "), nachweisAntwortMax+1))), errNachweisNetz, 2},
		{"nur Bescheinigungen für ein anderes Paket", github(status(200, liste(beides(fremd), adresse("fremd.sn")))), errNachweisFalsch, 1},
		{"weder Bescheinigung noch Adresse", github(status(200, liste(map[string]any{"repository_id": 1}))), errNachweisFalsch, 1},
		{"Bescheinigung ist Unsinn", github(status(200, liste(map[string]any{"bundle": "x"}))), errNachweisFalsch, 1},
		{"Adresse liefert nichts", github(status(200, liste(adresse("fehlt.sn")))), errNachweisNetz, 1},
		{"Adresse liefert Unsinn", github(status(200, liste(adresse("kaputt.sn")))), errNachweisNetz, 1},
		{"Adresse liefert Leeres", github(status(200, liste(adresse("leer.sn")))), errNachweisNetz, 1},
		{"Adresse liefert zu viel", github(status(200, liste(adresse("gross.sn")))), errNachweisNetz, 1},
		{"Adresse ohne https und http", github(status(200, liste(map[string]any{"bundle_url": "file:///etc/passwd"}))), errNachweisNetz, 1},
	} {
		bedienen = x.h
		fragen.Store(0)
		bef, err := pruefeHerkunft(name, paket)
		if err != x.want || fragen.Load() != x.fragen {
			t.Errorf("%s: %v nach %d Anfragen, erwartet %v nach %d", x.name, err, fragen.Load(), x.want, x.fragen)
		}
		if err == nil && (bef.Commit != "c0ffee" || !bef.Zeit.Equal(testZeit) || !strings.HasSuffix(bef.Lauf, "/actions/runs/1/attempts/1")) {
			t.Errorf("%s: %+v", x.name, bef)
		}
	}
	// ein anderes Paket unter demselben Namen, dasselbe Paket unter anderem Namen
	bedienen = github(status(200, liste(beides(gut))))
	if _, err := pruefeNachweise(context.Background(), liste(beides(gut)), name, sha256.Sum256([]byte("gefälscht"))); err != errNachweisFalsch {
		t.Errorf("anderes Paket: %v", err)
	}
	if _, err := pruefeNachweise(context.Background(), liste(beides(gut)), "SC-Cockpit-9.9.8.zip", sum); err != errNachweisFalsch {
		t.Errorf("anderer Name: %v", err)
	}
	// mehr Bescheinigungen, als das Programm ansieht: Die richtige hinter der Grenze zählt nicht
	viele := make([]any, nachweisAnzahl, nachweisAnzahl+1)
	for i := range viele {
		viele[i] = map[string]any{"bundle": "x"}
	}
	if _, err := pruefeNachweise(context.Background(), liste(append(viele, beides(gut))...), name, sum); err != errNachweisFalsch {
		t.Errorf("richtige Bescheinigung hinter der Grenze: %v", err)
	}
	// Adressen: nur https, und http nur gegen den Testserver
	ctx := context.Background()
	if b, err := holeBuendel(ctx, s.URL+"/blob/gut.sn"); err != nil || !bytes.Equal(b, gut) {
		t.Errorf("Adresse am Testserver: %v", err)
	}
	// Die Adresse trägt bei GitHub eine Unterschrift für den Speicher. Sie steht in keinem Fehlertext und damit in keinem Protokoll.
	if _, err := holeBuendel(ctx, s.URL+"/blob/fehlt.sn?sig=geheim"); err == nil || strings.Contains(err.Error(), "geheim") || !strings.Contains(err.Error(), "Status 404") {
		t.Errorf("Adresse ohne Inhalt: %v", err)
	}
	updateAPI = "https://api.github.com"
	for _, adr := range []string{s.URL + "/blob/gut.sn", "", "file:///etc/passwd", "ftp://x/y", "//x/y", "/blob/gut.sn", "javascript:alert(1)", "HTTP://x/y"} {
		if _, err := holeBuendel(ctx, adr); err == nil {
			t.Errorf("Adresse „%s“ wurde geladen", adr)
		}
	}
	updateAPI = s.URL
	// GitHub nicht erreichbar
	s.Close()
	if _, err := pruefeHerkunft(name, paket); err != errNachweisNetz {
		t.Errorf("Server weg: %v", err)
	}
	if _, err := holeBuendel(ctx, s.URL+"/blob/gut.sn?sig=geheim"); err == nil || strings.Contains(err.Error(), "geheim") || !strings.Contains(err.Error(), strings.TrimPrefix(s.URL, "http://")) {
		t.Errorf("Speicher weg: %v", err)
	}
	// ohne brauchbare Vertrauensdaten gilt nichts
	herkunftWurzel = []byte("{}")
	if _, err := pruefeNachweise(ctx, liste(beides(gut)), name, sum); err != errNachweisFalsch {
		t.Errorf("ohne Vertrauensdaten: %v", err)
	}
}

// stumm leitet die Ausgaben des Programms für die Dauer eines Tests ins Leere.
func stumm(t *testing.T) {
	t.Helper()
	nichts, err := os.OpenFile(os.DevNull, os.O_WRONLY, 0)
	if err != nil {
		t.Fatal(err)
	}
	aus, fehler := os.Stdout, os.Stderr
	os.Stdout, os.Stderr = nichts, nichts
	t.Cleanup(func() { os.Stdout, os.Stderr = aus, fehler; nichts.Close() })
}

// Der Aufruf „-herkunft“, mit dem der Ablauf „Version veröffentlichen“ die neuen Pakete vor dem Veröffentlichen prüft.
func TestHerkunftBefehl(t *testing.T) {
	const name = "SC-Cockpit-9.9.9-Linux.tar.gz"
	paket := []byte("Inhalt des Pakets")
	var bedienen http.HandlerFunc
	w, s := testGitHubNachweise(t, &bedienen)
	p := w.plan()
	p.name, p.sum = name, sha256.Sum256(paket)
	gut := w.buendel(p)
	antwort := func(eintrag any) []byte {
		b, _ := json.Marshal(map[string]any{"attestations": []any{eintrag}})
		return b
	}
	bedienen = func(rw http.ResponseWriter, r *http.Request) {
		switch {
		case r.URL.Path == "/blob/gut.sn":
			rw.Write(snappyNurText(gut))
		case strings.HasPrefix(r.URL.Path, "/blob/"):
			http.NotFound(rw, r)
		default:
			rw.Write(antwort(map[string]any{"bundle": json.RawMessage(gut)}))
		}
	}
	dir := t.TempDir()
	datei := func(ordner, n string, inhalt []byte) string {
		pfad := filepath.Join(dir, ordner, n)
		if err := os.MkdirAll(filepath.Dir(pfad), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(pfad, inhalt, 0o644); err != nil {
			t.Fatal(err)
		}
		return pfad
	}
	echt := datei("dist", name, paket)
	inAntwort := datei("", "nachweis.json", antwort(map[string]any{"bundle": json.RawMessage(gut), "bundle_url": s.URL + "/blob/gibt-es-nicht"}))
	perAdresse := datei("", "nachweis-adresse.json", antwort(map[string]any{"bundle_url": s.URL + "/blob/gut.sn"}))
	stumm(t)
	for _, x := range []struct {
		name            string
		paket, nachweis string
		want            int
	}{
		{"Bescheinigung in der Datei", echt, inAntwort, 0},
		{"Datei nennt nur die Adresse", echt, perAdresse, 0},
		{"aus dem Netz", echt, "", 0},
		{"verändertes Paket", datei("anders", name, []byte("Inhalt des Pakets!")), inAntwort, 1},
		{"Paket unter anderem Namen", datei("dist", "SC-Cockpit-9.9.9.zip", paket), inAntwort, 1},
		{"fremde Bescheinigung", echt, datei("", "fremd.json", antwort(map[string]any{"bundle": json.RawMessage(w.buendel(w.plan()))})), 1},
		{"Antwort ohne Bescheinigung", echt, datei("", "leer.json", []byte(`{"attestations":[]}`)), 1},
		// Nicht prüfbar ist etwas anderes als abgelehnt: Ein Ablauf darf dann warnen, statt rot zu werden.
		{"Paket fehlt", filepath.Join(dir, "fehlt.zip"), inAntwort, 2},
		{"Datei mit der Antwort fehlt", echt, filepath.Join(dir, "fehlt.json"), 2},
		{"Antwort unlesbar", echt, datei("", "unsinn.json", []byte("x")), 2},
		{"Adresse nicht ladbar", echt, datei("", "weg.json", antwort(map[string]any{"bundle_url": s.URL + "/blob/gibt-es-nicht"})), 2},
	} {
		if got := herkunftBefehl(x.paket, x.nachweis); got != x.want {
			t.Errorf("%s: Ergebnis %d, erwartet %d", x.name, got, x.want)
		}
	}
}

// Das Update baut nur ein, was einen gültigen Herkunftsnachweis hat. Ohne ihn bleibt alles, wie es war: nichts
// ausgepackt, nichts gestartet, nichts überschrieben.
func TestEinbauenPrueftHerkunft(t *testing.T) {
	if paketName("9.9.9") == "" {
		t.Skip("für dieses System gibt es keine Pakete")
	}
	paket := testPaket(t, "#!/bin/sh\necho 9.9.9\n")
	sum := sha256.Sum256(paket)
	var bedienen http.HandlerFunc
	w, s := testGitHubNachweise(t, &bedienen)
	p := w.plan()
	p.name, p.sum = paketName("9.9.9"), sum
	gut := w.buendel(p)
	p.name = paketName("9.9.8")
	alt := w.buendel(p) // dieselbe Datei, als ältere Version bescheinigt
	var nachweis func(rw http.ResponseWriter)
	geladen := 0
	bedienen = func(rw http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/paket" {
			geladen++
			rw.Write(paket)
			return
		}
		nachweis(rw)
	}
	mit := func(b []byte) func(rw http.ResponseWriter) {
		return func(rw http.ResponseWriter) {
			json.NewEncoder(rw).Encode(map[string]any{"attestations": []any{map[string]any{"bundle": json.RawMessage(b)}}})
		}
	}
	pk := updatePaket{version: "9.9.9", url: s.URL + "/paket", sha: hex.EncodeToString(sum[:]), size: int64(len(paket))}
	neu := func() (*updater, string) {
		dir := t.TempDir()
		exe := filepath.Join(dir, programmName())
		if err := os.WriteFile(exe, []byte("bisheriges Programm"), 0o755); err != nil {
			t.Fatal(err)
		}
		return &updater{app: &App{hub: newHub()}, exe: exe, st: updateInfo{Aktiv: true}}, dir
	}
	for _, x := range []struct {
		name     string
		nachweis func(rw http.ResponseWriter)
		want     error
	}{
		{"kein Nachweis", func(rw http.ResponseWriter) { rw.WriteHeader(404) }, errNachweisFehlt},
		{"Nachweis nicht ladbar", func(rw http.ResponseWriter) { rw.WriteHeader(500) }, errNachweisNetz},
		{"GitHub bremst", func(rw http.ResponseWriter) { rw.WriteHeader(403) }, errGitHubVoll},
		{"Nachweis für eine ältere Version derselben Datei", mit(alt), errNachweisFalsch},
		{"Nachweis aus Sigstores echter Welt", mit(echteBuendel(t)[1]), errNachweisFalsch},
	} {
		u, dir := neu()
		nachweis, geladen = x.nachweis, 0
		if err := u.einbauen(pk); err != x.want {
			t.Errorf("%s: %v", x.name, err)
		}
		dateien, _ := os.ReadDir(dir)
		if b, _ := os.ReadFile(u.exe); string(b) != "bisheriges Programm" || len(dateien) != 1 || geladen != 1 {
			t.Errorf("%s: Programm „%s“, %d Dateien im Ordner, Paket %d-mal geladen", x.name, b, len(dateien), geladen)
		}
		if ph := u.stand().Phase; ph != "pruefen" {
			t.Errorf("%s: Phase „%s“", x.name, ph)
		}
	}
	// mit gültigem Nachweis geht es weiter: auspacken, zur Probe starten, tauschen
	u, dir := neu()
	nachweis = mit(gut)
	err := u.einbauen(pk)
	if runtime.GOOS == "windows" { // dort ist ein Skript kein Programm: Der Probelauf scheitert, und erst er
		if err == nil || err == errNachweisFehlt || err == errNachweisFalsch || err == errNachweisNetz || !strings.Contains(err.Error(), "startet auf diesem PC nicht") {
			t.Errorf("gültiger Nachweis: %v", err)
		}
		return
	}
	if err != nil {
		t.Fatalf("gültiger Nachweis: %v", err)
	}
	if b, _ := os.ReadFile(u.exe); !strings.Contains(string(b), "echo 9.9.9") {
		t.Errorf("das Programm wurde nicht getauscht: „%s“", b)
	}
	for datei, want := range map[string]string{programmName() + ".alt": "bisheriges Programm", "LIESMICH.md": "neu", filepath.Join("lizenzen", "x.txt"): "Lizenz"} {
		if b, err := os.ReadFile(filepath.Join(dir, datei)); err != nil || string(b) != want {
			t.Errorf("%s: „%s“, %v", datei, b, err)
		}
	}
}
