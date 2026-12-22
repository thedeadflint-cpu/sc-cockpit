package main

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"
	"time"
)

func TestVersionen(t *testing.T) {
	for _, x := range []struct {
		a, b string
		neu  bool
	}{{"v5.4.0", "5.3.0", true}, {"5.3.1", "5.3.0", true}, {"5.10.0", "5.9.9", true}, {"6.0.0", "5.99.99", true},
		{"5.3.0", "5.3.0", false}, {"5.2.9", "5.3.0", false}, {"5.4", "5.3.0", false}, {"5.4.0-beta", "5.3.0", false}, {"05.4.0", "5.3.0", false}, {"", "5.3.0", false}} {
		if got := neuer(x.a, x.b); got != x.neu {
			t.Errorf("neuer(%q, %q) = %v", x.a, x.b, got)
		}
	}
	if _, ok := versionTeile(version); !ok {
		t.Errorf("die eigene Version %q ist nicht vergleichbar, Updates fänden nie statt", version)
	}
}

// testPaket baut ein Paket für dieses System, mit Dateien, die nicht herausdürfen.
func testPaket(t *testing.T, prog string) []byte {
	t.Helper()
	dateien := []struct{ n, s string }{{"SC-Cockpit-9.9.9/" + programmName(), prog}, {"SC-Cockpit-9.9.9/LIESMICH.md", "neu"}, {"SC-Cockpit-9.9.9/lizenzen/x.txt", "Lizenz"},
		{"SC-Cockpit-9.9.9/sc-cockpit.json", "böse"}, {"SC-Cockpit-9.9.9/quelltext/README.md", "Quelle"}, {"../raus.md", "böse"}, {"SC-Cockpit-9.9.9/../raus.md", "böse"}, {"SC-Cockpit-9.9.9/..\\raus.md", "böse"}, {"SC-Cockpit-9.9.9/lizenzen/../../raus.txt", "böse"}}
	var b bytes.Buffer
	if strings.HasSuffix(paketName("9.9.9"), ".zip") {
		z := zip.NewWriter(&b)
		for _, d := range dateien {
			w, _ := z.Create(d.n)
			w.Write([]byte(d.s))
		}
		z.Close()
	} else {
		g := gzip.NewWriter(&b)
		w := tar.NewWriter(g)
		for _, d := range dateien {
			w.WriteHeader(&tar.Header{Name: d.n, Size: int64(len(d.s)), Mode: 0o644, Typeflag: tar.TypeReg})
			w.Write([]byte(d.s))
		}
		w.WriteHeader(&tar.Header{Name: "SC-Cockpit-9.9.9/lizenzen/link.txt", Linkname: "/etc/passwd", Typeflag: tar.TypeSymlink})
		w.Close()
		g.Close()
	}
	return b.Bytes()
}

func TestAuspacken(t *testing.T) {
	if paketName("9.9.9") == "" {
		t.Skip("für dieses System gibt es keine Pakete")
	}
	prog, bei, err := auspacken(testPaket(t, "PROGRAMM"), paketName("9.9.9"))
	if err != nil || string(prog) != "PROGRAMM" {
		t.Fatalf("Programm %q, %v", prog, err)
	}
	if want := map[string][]byte{"LIESMICH.md": []byte("neu"), "lizenzen/x.txt": []byte("Lizenz")}; !reflect.DeepEqual(bei, want) {
		t.Errorf("Beilagen: %q", bei)
	}
	if _, _, err := auspacken(testPaket(t, ""), paketName("9.9.9")); err == nil {
		t.Error("ein Paket ohne Programm wurde angenommen")
	}
	if _, _, err := auspacken([]byte("kein Archiv"), paketName("9.9.9")); err == nil {
		t.Error("Unsinn wurde angenommen")
	}
}

func testGitHub(t *testing.T, status int, antwort any) {
	t.Helper()
	s := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/repos/a/b/releases/latest" {
			t.Errorf("Pfad %s", r.URL.Path)
		}
		rw.WriteHeader(status)
		json.NewEncoder(rw).Encode(antwort)
	}))
	api, repo := updateAPI, updateRepo
	updateAPI, updateRepo = s.URL, "a/b"
	t.Cleanup(func() { s.Close(); updateAPI, updateRepo = api, repo })
}

func TestSuche(t *testing.T) {
	if paketName("9.9.9") == "" {
		t.Skip("für dieses System gibt es keine Pakete")
	}
	sha := strings.Repeat("ab", 32)
	gut := map[string]any{"tag_name": "v9.9.9", "html_url": "https://github.com/a/b/releases/tag/v9.9.9", "assets": []any{
		map[string]any{"name": "anderes.zip"}, map[string]any{"name": paketName("9.9.9"), "browser_download_url": "http://x/y", "size": 7, "digest": "sha256:" + sha}}}
	neuerUpd := func() *updater {
		a := &App{hub: newHub()}
		a.cfg.UpdateSuche = true
		return newUpdater(a)
	}
	testGitHub(t, 200, gut)
	u := neuerUpd()
	u.suche(false)
	if st := u.stand(); st.Neu != "9.9.9" || st.Phase != "" || st.Fehler != "" || st.Geprueft == 0 || u.paket != (updatePaket{"9.9.9", "http://x/y", sha, 7}) {
		t.Errorf("%+v %+v", st, u.paket)
	}
	for _, x := range []struct {
		name   string
		status int
		a      any
		fehler bool
	}{{"gleiche Version", 200, map[string]any{"tag_name": "v" + version}, false}, {"ältere Version", 200, map[string]any{"tag_name": "v1.0.0"}, false},
		{"ohne Paket", 200, map[string]any{"tag_name": "v9.9.9"}, true}, {"Unsinn", 200, "x", true}, {"404", 404, nil, true}, {"gebremst", 403, nil, true}, {"500", 500, nil, true}} {
		testGitHub(t, x.status, x.a)
		u := neuerUpd()
		u.suche(false)
		if st := u.stand(); st.Neu != "" || (st.Fehler != "") != x.fehler || st.Phase != "" {
			t.Errorf("%s: %+v", x.name, st)
		}
		u = neuerUpd()
		u.st.Fehler = "alt"
		u.suche(true)
		if st := u.stand(); st.Fehler != "alt" {
			t.Errorf("%s: die stille Suche hat die Meldung ersetzt: %+v", x.name, st)
		}
	}
}

func TestLaden(t *testing.T) {
	daten := bytes.Repeat([]byte("Paket"), 200000)
	sum := sha256.Sum256(daten)
	sha := hex.EncodeToString(sum[:])
	s := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/ganz":
			rw.Write(daten)
		case "/halb": // Verbindung reißt ab
			rw.Header().Set("Content-Length", "1000000")
			rw.Write(daten[:500000])
		case "/falsch":
			x := bytes.Clone(daten)
			x[77] ^= 1
			rw.Write(x)
		case "/lang":
			rw.Write(append(bytes.Clone(daten), 1))
		default:
			rw.WriteHeader(404)
		}
	}))
	defer s.Close()
	n := int64(len(daten))
	letzter := 0
	if b, err := ladePaket(updatePaket{url: s.URL + "/ganz", sha: sha, size: n}, func(p int) { letzter = p }); err != nil || !bytes.Equal(b, daten) || letzter != 100 {
		t.Errorf("ganz: %v, %d Bytes, %d %%", err, len(b), letzter)
	}
	for _, x := range []updatePaket{{url: "/halb", sha: sha, size: n}, {url: "/falsch", sha: sha, size: n}, {url: "/lang", sha: sha, size: n}, {url: "/fehlt", sha: sha, size: n},
		{url: "/ganz", sha: "", size: n}, {url: "/ganz", sha: sha, size: maxPaket + 1}, {url: "/ganz", sha: sha, size: 0}} {
		x.url = s.URL + x.url
		if _, err := ladePaket(x, func(int) {}); err == nil {
			t.Errorf("%+v wurde angenommen", x)
		}
	}
}

func TestTausche(t *testing.T) {
	d := t.TempDir()
	p := func(n string) string { return filepath.Join(d, n) }
	lies := func(n string) string { b, _ := os.ReadFile(p(n)); return string(b) }
	os.WriteFile(p("x"), []byte("1"), 0o755)
	os.WriteFile(p("x.alt"), []byte("0"), 0o755)
	os.WriteFile(p("x.neu"), []byte("2"), 0o755)
	if err := tausche(p("x"), p("x.neu")); err != nil || lies("x") != "2" || lies("x.alt") != "1" {
		t.Errorf("%v: %q, alt %q", err, lies("x"), lies("x.alt"))
	}
	if err := tausche(p("x"), p("fehlt")); err == nil || lies("x") != "2" {
		t.Errorf("nach einem Fehlschlag muss das Programm stehen bleiben: %v, %q", err, lies("x"))
	}
}

func TestStartArgumente(t *testing.T) {
	got := startArgumente([]string{"-ordner", "/a b", "-kein-fenster", "-update-fehlgeschlagen", "5.4.0", "--update-fehlgeschlagen=5.4.0", "-demo"}, "-kein-fenster")
	if want := []string{"-ordner", "/a b", "-demo", "-kein-fenster"}; !reflect.DeepEqual(got, want) {
		t.Errorf("%q", got)
	}
}

func TestMeldetSich(t *testing.T) {
	s := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		writeJSON(rw, map[string]string{"app": "sc-cockpit", "v": "5.4.0"})
	}))
	defer s.Close()
	port := s.Listener.Addr().(*net.TCPAddr).Port
	if err := meldetSich(port, "5.4.0", nil, 3*time.Second); err != nil {
		t.Error(err)
	}
	if meldetSich(port, "5.5.0", nil, 700*time.Millisecond) == nil {
		t.Error("die falsche Version gilt als gestartet")
	}
	weg := make(chan error, 1)
	weg <- errors.New("exit 1")
	if meldetSich(1, "5.4.0", weg, 5*time.Second) == nil {
		t.Error("ein beendetes Programm gilt als gestartet")
	}
}

func TestUpdateNurAmPC(t *testing.T) {
	a := &App{hub: newHub()}
	a.upd = newUpdater(a)
	w := newWebServer(a)
	ruf := func(lokal bool, methode, ctype string) int {
		rw := httptest.NewRecorder()
		r := httptest.NewRequest(methode, "/api/update", strings.NewReader("{}"))
		r.Header.Set("Content-Type", ctype)
		w.update(rw, r, caller{lokal, "x"})
		return rw.Code
	}
	if c := ruf(false, "POST", "application/json"); c != 403 {
		t.Errorf("Tablet: %d", c)
	}
	if c := ruf(true, "POST", "text/plain"); c != 400 { // so käme eine fremde Webseite
		t.Errorf("fremde Seite: %d", c)
	}
	if c := ruf(true, "GET", ""); c != 200 {
		t.Errorf("PC: %d", c)
	}
}
