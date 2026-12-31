package main

// Updates: fragt GitHub nach der neuesten Version, lädt das Paket, prüft es und tauscht das Programm aus.
// Gesucht wird beim Start und alle drei Stunden (abschaltbar), eingebaut nur auf Knopfdruck am PC.
//
// Geprüft wird zweierlei: Größe und Prüfsumme, wie GitHub sie zur Version nennt (ladePaket), und seit 5.16.0 der
// Herkunftsnachweis des Pakets (herkunft.go, herkunft_laden.go). Erst danach wird ausgepackt und zur Probe gestartet.
//
// Der Austausch lässt sich zurücknehmen: Das laufende Programm wird zu „….alt“, das neue tritt an seine Stelle
// und muss sich binnen kurzer Zeit melden. Tut es das nicht, kommt das alte zurück und zeigt den Grund an.

import (
	"archive/tar"
	"archive/zip"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Beides sind Variablen, damit Prüfläufe sie beim Bauen ersetzen können (-ldflags "-X main.updateRepo=…").
var (
	updateRepo = "thedeadflint-cpu/sc-cockpit" // „Besitzer/Name“ auf GitHub; leer: keine Updates, der Abschnitt im Menü fehlt
	updateAPI  = "https://api.github.com"      // Prüfläufe setzen hier einen eigenen Server ein

	updateTaktText = "3h" // Abstand der weiteren Suchen, Schreibweise von Go („3h“, „4s“)
)

const maxPaket = 64 << 20

type updateInfo struct {
	Aktiv    bool   `json:"aktiv"`             // es gibt eine Bezugsquelle für dieses System
	Auto     bool   `json:"auto"`              // beim Start und alle drei Stunden suchen
	Neu      string `json:"neu,omitempty"`     // neuere Version, sonst leer
	Seite    string `json:"seite,omitempty"`   // Seite der Version auf GitHub
	Phase    string `json:"phase,omitempty"`   // suchen | laden | pruefen | neustart
	Prozent  int    `json:"prozent,omitempty"` // Fortschritt beim Laden
	Fehler   string `json:"fehler,omitempty"`
	Geprueft int64  `json:"geprueft,omitempty"` // letzte erfolgreiche Suche, Millisekunden
}

type updatePaket struct {
	version, url, sha string
	size              int64
}

type updater struct {
	app    *App
	exe    string // beim Start gemerkt: nach dem Umbenennen ist auf die Auskunft des Systems kein Verlass
	mu     sync.Mutex
	st     updateInfo
	paket  updatePaket
	bereit string // Version, die schon an ihrem Platz liegt und beim Beenden gestartet wird
}

func newUpdater(a *App) *updater {
	exe, err := programmPfad()
	if err != nil {
		log.Printf("Updates nicht möglich: %v", err)
	}
	return &updater{app: a, exe: exe, st: updateInfo{Aktiv: err == nil && updateRepo != "" && paketName("0") != ""}}
}

// paketName nennt die Datei, die eine Version für dieses System mitbringt.
func paketName(v string) string {
	switch runtime.GOOS + "/" + runtime.GOARCH {
	case "windows/amd64":
		return "SC-Cockpit-" + v + ".zip"
	case "linux/amd64":
		return "SC-Cockpit-" + v + "-Linux.tar.gz"
	}
	return ""
}

func programmName() string {
	if runtime.GOOS == "windows" {
		return "SC-Cockpit.exe"
	}
	return "sc-cockpit"
}

// versionTeile zerlegt „v5.4.0“. Vorabversionen und alles andere gelten nicht.
func versionTeile(s string) ([3]int, bool) {
	var out [3]int
	t := strings.Split(strings.TrimPrefix(s, "v"), ".")
	if len(t) != 3 {
		return out, false
	}
	for i, x := range t {
		n, err := strconv.Atoi(x)
		if err != nil || n < 0 || strconv.Itoa(n) != x {
			return out, false
		}
		out[i] = n
	}
	return out, true
}

func neuer(a, b string) bool {
	x, ok1 := versionTeile(a)
	y, ok2 := versionTeile(b)
	if !ok1 || !ok2 {
		return false
	}
	for i := range x {
		if x[i] != y[i] {
			return x[i] > y[i]
		}
	}
	return false
}

func (u *updater) stand() updateInfo {
	if u == nil { // Prüfläufe ohne Updates
		return updateInfo{}
	}
	auto := u.app.conf().UpdateSuche
	u.mu.Lock()
	defer u.mu.Unlock()
	st := u.st
	st.Auto = auto
	return st
}

func (u *updater) setze(f func(*updateInfo)) {
	u.mu.Lock()
	f(&u.st)
	msg := map[string]any{"neu": u.st.Neu, "fehler": u.st.Fehler}
	u.mu.Unlock()
	u.app.hub.set("u", msg)
}

// beginne lässt immer nur einen Vorgang laufen. Die Suche im Hintergrund lässt eine ältere Fehlermeldung stehen.
func (u *updater) beginne(phase string, still bool) bool {
	u.mu.Lock()
	defer u.mu.Unlock()
	if !u.st.Aktiv || u.st.Phase != "" {
		return false
	}
	u.st.Phase, u.st.Prozent = phase, 0
	if !still {
		u.st.Fehler = ""
	}
	return true
}

// updateErst: so lange nach dem Start beginnt die erste Suche. Prüfläufe kürzen das ab.
var updateErst = 15 * time.Second

// updateTakt: Abstand der weiteren Suchen. Bis 5.21.2 war es ein Tag: Wer das Cockpit abends startete, sah eine Version vom
// selben Abend erst am nächsten.
var updateTakt = func() time.Duration {
	if d, err := time.ParseDuration(updateTaktText); err == nil && d > 0 {
		return d
	}
	return 3 * time.Hour
}()

// schleife sucht kurz nach dem Start und dann alle drei Stunden. Auch wenn schon eine neue Version gemeldet ist: Inzwischen kann
// eine noch neuere da sein und das gemerkte Paket fehlen.
func (u *updater) schleife() {
	if !u.stand().Aktiv {
		return
	}
	warte := updateErst
	for {
		select {
		case <-time.After(warte):
		case <-u.app.quit:
			return
		}
		if u.app.wartetAufEinrichtung() { // neue Installation: erst suchen, wenn die Einrichtung den Schalter dazu gezeigt hat
			warte = updateErst
			continue
		}
		warte = updateTakt
		if u.app.conf().UpdateSuche {
			u.suche(true)
		}
	}
}

var updateHTTP = &http.Client{Transport: &http.Transport{Proxy: http.ProxyFromEnvironment, ResponseHeaderTimeout: 20 * time.Second, TLSHandshakeTimeout: 15 * time.Second}}

func updateGet(ctx context.Context, url, accept string) (*http.Response, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", accept)
	req.Header.Set("User-Agent", "SC-Cockpit")
	return updateHTTP.Do(req)
}

// suche fragt nach der neuesten Version. Still: ein Fehlschlag steht nur im Protokoll, etwa wenn beim Start noch kein Netz da ist.
func (u *updater) suche(still bool) {
	if !u.beginne("suchen", still) {
		return
	}
	pk, seite, err := neuesteVersion()
	u.setze(func(st *updateInfo) {
		st.Phase = ""
		if err != nil {
			log.Printf("Suche nach Updates: %v", err)
			if !still {
				st.Fehler = err.Error()
			}
			return
		}
		st.Geprueft, st.Neu, st.Seite = time.Now().UnixMilli(), "", ""
		if neuer(pk.version, version) {
			if u.paket.version != pk.version {
				log.Printf("Neue Version verfügbar: %s", pk.version)
			}
			u.paket, st.Neu, st.Seite = pk, pk.version, seite
		}
	})
}

func neuesteVersion() (pk updatePaket, seite string, err error) {
	ctx, ende := context.WithTimeout(context.Background(), 30*time.Second)
	defer ende()
	resp, err := updateGet(ctx, updateAPI+"/repos/"+updateRepo+"/releases/latest", "application/vnd.github+json")
	if err != nil {
		log.Printf("GitHub: %v", err)
		return pk, "", errors.New("GitHub ist nicht erreichbar.")
	}
	defer resp.Body.Close()
	switch resp.StatusCode {
	case 200:
	case 404:
		return pk, "", errors.New("Auf GitHub ist noch keine Version veröffentlicht.")
	case 403, 429:
		return pk, "", errors.New("GitHub nimmt gerade keine Anfragen mehr an. Versuche es in einer Stunde noch einmal.")
	default:
		log.Printf("GitHub antwortet mit Status %d", resp.StatusCode)
		return pk, "", errors.New("GitHub ist nicht erreichbar.")
	}
	var j struct {
		Tag    string `json:"tag_name"`
		Seite  string `json:"html_url"`
		Assets []struct {
			Name   string `json:"name"`
			URL    string `json:"browser_download_url"`
			Size   int64  `json:"size"`
			Digest string `json:"digest"`
		} `json:"assets"`
	}
	unlesbar := errors.New("Die Antwort von GitHub ist unlesbar.")
	if json.NewDecoder(io.LimitReader(resp.Body, 4<<20)).Decode(&j) != nil {
		return pk, "", unlesbar
	}
	if _, ok := versionTeile(j.Tag); !ok {
		log.Printf("GitHub nennt die Version „%s“", j.Tag)
		return pk, "", unlesbar
	}
	pk.version = strings.TrimPrefix(j.Tag, "v")
	if strings.HasPrefix(j.Seite, "https://github.com/") {
		seite = j.Seite
	}
	if !neuer(pk.version, version) {
		return pk, seite, nil
	}
	for _, x := range j.Assets {
		if x.Name != paketName(pk.version) {
			continue
		}
		pk.url, pk.size = x.URL, x.Size
		pk.sha, _ = strings.CutPrefix(strings.ToLower(x.Digest), "sha256:")
		if strings.HasPrefix(updateAPI, "https://") && !strings.HasPrefix(pk.url, "https://") {
			return pk, "", unlesbar
		}
		return pk, seite, nil
	}
	return pk, "", errors.New("Die neue Version hat noch kein Paket für dieses System. Versuche es später noch einmal.")
}

// ---------------------------------------------------------------- Einbauen

// installiere lädt und prüft das Paket, tauscht das Programm aus und beendet dieses hier. Gestartet wird das neue in uebergeben.
func (u *updater) installiere() {
	u.mu.Lock()
	pk := u.paket
	da := u.st.Neu != ""
	u.mu.Unlock()
	if !da || !u.beginne("laden", false) {
		return
	}
	err := u.einbauen(pk)
	if err != nil {
		log.Printf("Update auf %s nicht eingebaut: %v", pk.version, err)
		u.setze(func(st *updateInfo) { st.Phase, st.Fehler = "", err.Error() })
		return
	}
	log.Printf("Update auf %s liegt bereit, Neustart", pk.version)
	u.mu.Lock()
	u.bereit, u.st.Phase = pk.version, "neustart"
	u.mu.Unlock()
	time.Sleep(1200 * time.Millisecond) // die Seite soll „startet neu“ noch zeigen können
	programmEnde()
}

// programmPfad nennt das laufende Programm, ohne Verknüpfungen.
func programmPfad() (string, error) {
	exe, err := os.Executable()
	if err != nil {
		return "", err
	}
	if p, err := filepath.EvalSymlinks(exe); err == nil {
		exe = p
	}
	return exe, nil
}

func (u *updater) einbauen(pk updatePaket) error {
	exe := u.exe
	if u.app.temp {
		return errors.New("Das Programm läuft aus einem temporären Ordner. Entpacke es erst in einen eigenen Ordner.")
	}
	if !writable(filepath.Dir(exe)) {
		return errors.New("Das Programm darf in seinen Ordner nicht schreiben. Lade die neue Version von Hand oder verschiebe den Ordner.")
	}
	b, err := ladePaket(pk, func(p int) {
		u.mu.Lock()
		u.st.Prozent = p
		u.mu.Unlock()
	})
	if err != nil {
		return err
	}
	// Erst die Herkunft, dann alles Weitere: Ein Paket ohne gültigen Nachweis wird weder ausgepackt noch gestartet.
	u.mu.Lock()
	u.st.Phase = "pruefen"
	u.mu.Unlock()
	befund, err := pruefeHerkunft(paketName(pk.version), b)
	if err != nil {
		return err
	}
	log.Printf("Herkunft von %s bestätigt: gebaut von %s am Stand %s, signiert %s", paketName(pk.version), befund.Lauf, befund.Commit, befund.Zeit.Format(time.RFC3339))
	prog, beilagen, err := auspacken(b, paketName(pk.version))
	if err != nil {
		log.Printf("Paket: %v", err)
		return errors.New("Das geladene Paket ist beschädigt.")
	}
	neu := exe + ".neu"
	defer os.Remove(neu) // nach dem Tausch gibt es sie nicht mehr
	if err := os.WriteFile(neu, prog, 0o755); err != nil {
		log.Printf("Update schreiben: %v", err)
		return errors.New("Die neue Version ließ sich nicht speichern.")
	}
	os.Chmod(neu, 0o755)
	if v, err := frageVersion(neu); err != nil || v != pk.version {
		log.Printf("Probelauf der neuen Version: „%s“, %v", v, err)
		return errors.New("Die neue Version startet auf diesem PC nicht. Vielleicht hat ein Virenschutz sie blockiert.")
	}
	if err := tausche(exe, neu); err != nil {
		log.Printf("Update tauschen: %v", err)
		return errors.New("Das Programm ließ sich nicht austauschen.")
	}
	for name, inhalt := range beilagen { // Anleitungen und Lizenzen; das Programm selbst braucht sie nicht
		ziel := filepath.Join(filepath.Dir(exe), filepath.FromSlash(name))
		os.MkdirAll(filepath.Dir(ziel), 0o755)
		if err := os.WriteFile(ziel, inhalt, 0o644); err != nil {
			log.Printf("%s nicht erneuert: %v", name, err)
		}
	}
	return nil
}

func ladePaket(pk updatePaket, fortschritt func(int)) ([]byte, error) {
	if len(pk.sha) != 64 || pk.size <= 0 || pk.size > maxPaket {
		return nil, errors.New("GitHub nennt keine Prüfsumme zu dieser Version. Lade sie von Hand.")
	}
	ctx, ende := context.WithTimeout(context.Background(), 15*time.Minute)
	defer ende()
	abbruch := errors.New("Das Laden ist abgebrochen. Versuche es noch einmal.")
	resp, err := updateGet(ctx, pk.url, "application/octet-stream")
	if err != nil {
		log.Printf("Update laden: %v", err)
		return nil, abbruch
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		log.Printf("Update laden: Status %d", resp.StatusCode)
		return nil, abbruch
	}
	var buf bytes.Buffer
	r := io.LimitReader(resp.Body, pk.size+1)
	for {
		n, err := io.CopyN(&buf, r, 256<<10)
		fortschritt(int(min(100, int64(buf.Len())*100/pk.size)))
		if err == io.EOF || err == nil && n == 0 {
			break
		}
		if err != nil {
			log.Printf("Update laden: %v", err)
			return nil, abbruch
		}
	}
	if sum := sha256.Sum256(buf.Bytes()); int64(buf.Len()) != pk.size || hex.EncodeToString(sum[:]) != pk.sha {
		log.Printf("Update laden: %d von %d Bytes, Prüfsumme %x", buf.Len(), pk.size, sum)
		return nil, errors.New("Das geladene Paket ist beschädigt.")
	}
	return buf.Bytes(), nil
}

// auspacken holt aus dem Paket das Programm und die Beilagen (Anleitungen, Lizenzen). Alles andere bleibt liegen,
// so kann ein Paket weder Einstellungen überschreiben noch außerhalb des Ordners schreiben.
func auspacken(b []byte, name string) (prog []byte, beilagen map[string][]byte, err error) {
	beilagen = map[string][]byte{}
	nimm := func(pfad string, r io.Reader) error {
		_, rel, ok := strings.Cut(pfad, "/") // der Ordner SC-Cockpit-x.y.z
		dir, datei := path.Split(rel)
		istProg := rel == programmName()
		if !ok || strings.Contains(pfad, "..") || !istProg && !(dir == "" && strings.HasSuffix(datei, ".md")) && !(dir == "lizenzen/" && strings.HasSuffix(datei, ".txt")) || strings.ContainsAny(datei, `\:`) {
			return nil
		}
		inhalt, err := io.ReadAll(io.LimitReader(r, maxPaket+1))
		if err != nil {
			return err
		}
		if len(inhalt) > maxPaket {
			return fmt.Errorf("%s ist zu groß", rel)
		}
		if istProg {
			prog = inhalt
		} else {
			beilagen[rel] = inhalt
		}
		return nil
	}
	if strings.HasSuffix(name, ".zip") {
		z, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
		if err != nil {
			return nil, nil, err
		}
		for _, f := range z.File {
			if !f.Mode().IsRegular() {
				continue
			}
			r, err := f.Open()
			if err != nil {
				return nil, nil, err
			}
			err = nimm(f.Name, r)
			r.Close()
			if err != nil {
				return nil, nil, err
			}
		}
	} else {
		g, err := gzip.NewReader(bytes.NewReader(b))
		if err != nil {
			return nil, nil, err
		}
		t := tar.NewReader(g)
		for {
			h, err := t.Next()
			if err == io.EOF {
				break
			}
			if err != nil {
				return nil, nil, err
			}
			if h.Typeflag == tar.TypeReg {
				if err := nimm(strings.TrimPrefix(h.Name, "./"), t); err != nil {
					return nil, nil, err
				}
			}
		}
	}
	if len(prog) == 0 {
		return nil, nil, errors.New("das Programm fehlt im Paket")
	}
	return prog, beilagen, nil
}

// nochmal wiederholt einen Dateischritt kurz: Virenschutz und Windows halten frische Dateien gern einen Moment fest.
func nochmal(f func() error) (err error) {
	for i := 0; i < 20; i++ {
		if err = f(); err == nil {
			return nil
		}
		time.Sleep(150 * time.Millisecond)
	}
	return err
}

func frageVersion(exe string) (string, error) {
	var out []byte
	err := nochmal(func() (err error) {
		ctx, ende := context.WithTimeout(context.Background(), 30*time.Second)
		defer ende()
		out, err = exec.CommandContext(ctx, exe, "-version").Output()
		return err
	})
	return strings.TrimSpace(string(out)), err
}

// tausche legt das neue Programm an die Stelle des laufenden. Windows erlaubt, eine laufende Datei umzubenennen, nicht sie zu ersetzen.
func tausche(exe, neu string) error {
	alt := exe + ".alt"
	if err := nochmal(func() error {
		if err := os.Remove(alt); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
		return os.Rename(exe, alt)
	}); err != nil {
		return err
	}
	if err := nochmal(func() error { return os.Rename(neu, exe) }); err != nil {
		return errors.Join(err, nochmal(func() error { return os.Rename(alt, exe) }))
	}
	return nil
}

// ---------------------------------------------------------------- Neustart

// startArgumente übernimmt die eigenen Startoptionen, ohne die, die nur für einen Neustart galten.
func startArgumente(args []string, extra ...string) []string {
	var out []string
	for i := 0; i < len(args); i++ {
		n := strings.TrimLeft(args[i], "-")
		if n == "update-fehlgeschlagen" {
			i++
			continue
		}
		if strings.HasPrefix(n, "update-fehlgeschlagen=") || n == "kein-fenster" {
			continue
		}
		out = append(out, args[i])
	}
	return append(out, extra...)
}

// uebergeben startet nach dem Beenden die neue Version und wartet, bis sie sich meldet. Sonst kommt die alte zurück.
func (u *updater) uebergeben(port int, extra []string) {
	exe := u.exe
	cmd := exec.Command(exe, startArgumente(os.Args[1:], extra...)...)
	err := cmd.Start()
	if err == nil {
		weg := make(chan error, 1)
		go func() { weg <- cmd.Wait() }()
		if err = meldetSich(port, u.bereit, weg, 30*time.Second); err == nil {
			log.Printf("Version %s läuft", u.bereit)
			return
		}
		cmd.Process.Kill()
		select {
		case <-weg:
		case <-time.After(3 * time.Second):
		}
	}
	log.Printf("Version %s kam nicht hoch (%v), die alte kommt zurück", u.bereit, err)
	if err := nochmal(func() error {
		if err := os.Remove(exe); err != nil && !errors.Is(err, os.ErrNotExist) {
			return err
		}
		return os.Rename(exe+".alt", exe)
	}); err != nil {
		fatal(tx(u.app.lang(nil), "Das Update ist fehlgeschlagen. Benenne die Datei mit der Endung .alt im Programmordner um: ohne .alt ist sie das bisherige Programm."))
	}
	cmd = exec.Command(exe, startArgumente(os.Args[1:], append(extra, "-update-fehlgeschlagen", u.bereit)...)...)
	if err := cmd.Start(); err != nil {
		log.Printf("Neustart: %v", err)
	}
}

func meldetSich(port int, v string, weg <-chan error, frist time.Duration) error {
	hc := http.Client{Timeout: time.Second, Transport: &http.Transport{DisableKeepAlives: true}} // ohne Proxy: immer dieser PC
	ende := time.After(frist)
	for {
		select {
		case err := <-weg:
			return fmt.Errorf("gleich wieder beendet: %v", err)
		case <-ende:
			return errors.New("keine Antwort")
		case <-time.After(200 * time.Millisecond):
		}
		resp, err := hc.Get(fmt.Sprintf("http://127.0.0.1:%d/api/info", port))
		if err != nil {
			continue
		}
		var j struct{ App, V string }
		err = json.NewDecoder(io.LimitReader(resp.Body, 1<<16)).Decode(&j)
		resp.Body.Close()
		if err == nil && j.App == "sc-cockpit" && j.V == v {
			return nil
		}
	}
}

// ---------------------------------------------------------------- Schnittstelle

func (w *webServer) update(rw http.ResponseWriter, r *http.Request, who caller) {
	if !who.local {
		deny(rw, 403, tx(w.app.lang(r), "Nur am PC möglich."))
		return
	}
	u := w.app.upd
	if r.Method != http.MethodGet {
		var req struct {
			Tu   string `json:"tu"`
			Auto *bool  `json:"auto"`
		}
		if !postOK(r) || json.NewDecoder(io.LimitReader(r.Body, 1024)).Decode(&req) != nil {
			deny(rw, 400, tx(w.app.lang(r), "ungültige Anfrage"))
			return
		}
		if req.Auto != nil {
			w.app.mu.Lock()
			w.app.cfg.UpdateSuche = *req.Auto
			w.app.mu.Unlock()
			w.app.saveConfig()
		}
		switch req.Tu {
		case "suchen":
			u.suche(false)
		case "installieren":
			go u.installiere()
			time.Sleep(50 * time.Millisecond) // damit die Antwort schon „laden“ meldet
		}
	}
	writeJSON(rw, u.stand())
}
