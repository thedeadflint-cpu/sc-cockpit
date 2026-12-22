package main

// Linux-Teile: Meldungen, Browserfenster öffnen und platzieren, Menüeintrag, Beenden.

import (
	"bytes"
	"flag"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

const trayIcon = "assets/icon.png"

func consoleAttached() bool {
	st, err := os.Stderr.Stat()
	return err == nil && st.Mode()&os.ModeCharDevice != 0
}

// fatal meldet einen Startfehler auch dann sichtbar, wenn das Programm aus dem Startmenü kommt.
func fatal(msg string) {
	log.Printf("Abbruch: %s", msg)
	fmt.Fprintln(os.Stderr, msg)
	for _, c := range [][]string{{"kdialog", "--title", "SC Cockpit", "--error", msg}, {"zenity", "--error", "--no-markup", "--title=SC Cockpit", "--text=" + msg}, {"notify-send", "SC Cockpit", msg}} {
		if p, err := exec.LookPath(c[0]); err == nil && exec.Command(p, c[1:]...).Run() == nil {
			break
		}
	}
	os.Exit(1)
}

// systemLang liest die Sprache aus der Umgebung.
func systemLang() string {
	for _, k := range []string{"LC_ALL", "LC_MESSAGES", "LANG"} {
		if v := strings.ToLower(os.Getenv(k)); v != "" {
			if strings.HasPrefix(v, "de") {
				return "de"
			}
			return "en"
		}
	}
	return "en"
}

func openURL(target string) {
	cmd := exec.Command("xdg-open", target)
	if err := cmd.Start(); err != nil {
		log.Printf("xdg-open fehlt (%v). Adresse von Hand öffnen: %s", err, target)
		return
	}
	go cmd.Wait()
}

// beendeSelbst fährt das Programm geordnet herunter (Einstellungen, Profile und Kassenbuch werden gesichert).
var beendeSelbst = func() { syscall.Kill(os.Getpid(), syscall.SIGTERM) }

func programmEnde() { beendeSelbst() }

// ---------------------------------------------------------------- Startoptionen

func systemFlags() func(*App, int) bool {
	menue := flag.Bool("menueeintrag", false, "SC Cockpit ins Startmenü des Desktops eintragen")
	weg := flag.Bool("menueeintrag-entfernen", false, "den Eintrag im Startmenü wieder entfernen")
	tablet := flag.Bool("tablet", false, "beim laufenden Programm die Seite „Tablet verbinden“ öffnen")
	ende := flag.Bool("beenden", false, "das laufende Programm beenden")
	return func(a *App, port int) bool {
		if port == 0 {
			port = a.cfg.Port
		}
		switch {
		case *menue:
			melde(a, menueeintrag(a))
		case *weg:
			for _, p := range menuePfade() {
				os.Remove(p)
			}
			fmt.Println("Eintrag entfernt / entry removed")
		case *ende:
			if !alreadyRunning(port) || !rufe(port, "/api/beenden", "{}") {
				fmt.Println("SC Cockpit läuft nicht / is not running")
			}
		case *tablet:
			if !alreadyRunning(port) {
				return false // normal starten
			}
			openURL(fmt.Sprintf("http://127.0.0.1:%d/verbinden", port))
		default:
			return false
		}
		return true
	}
}

func melde(a *App, err error) {
	if err != nil {
		fmt.Println("Fehler / error:", err)
		return
	}
	fmt.Println("SC Cockpit steht jetzt im Startmenü / is now in the application menu")
}

func rufe(port int, pfad, body string) bool {
	hc := http.Client{Timeout: 3 * time.Second, Transport: &http.Transport{}} // ohne Proxy: immer dieser PC
	resp, err := hc.Post(fmt.Sprintf("http://127.0.0.1:%d%s", port, pfad), "application/json", bytes.NewReader([]byte(body)))
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	io.Copy(io.Discard, io.LimitReader(resp.Body, 1<<16))
	return resp.StatusCode == 200
}

// zeigeLaufendes: das Programm läuft schon. Es soll sein Fenster selbst zeigen, denn nur es kennt die Lage.
func zeigeLaufendes(a *App) {
	if !rufe(a.cfg.Port, "/api/einstellungen", `{"oeffneJetzt":true}`) {
		openURL(a.localURL())
	}
}

func menuePfade() []string {
	return []string{filepath.Join(dataDir(), "applications", "sc-cockpit.desktop"), filepath.Join(dataDir(), "icons", "hicolor", "192x192", "apps", "sc-cockpit.png")}
}

// execWert setzt einen Pfad so in eine Exec-Zeile, dass Leer- und Sonderzeichen heil bleiben.
func execWert(p string) string {
	p = strings.NewReplacer(`\`, `\\\\`, `"`, `\\"`, "`", "\\\\`", `$`, `\\$`, `%`, `%%`).Replace(p)
	return `"` + p + `"`
}

func menueeintrag(a *App) error {
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	if a.temp {
		return fmt.Errorf("das Programm liegt in einem temporären Ordner, erst entpacken / unpack it to a permanent folder first")
	}
	pf := menuePfade()
	for _, p := range pf {
		if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
			return err
		}
	}
	icon, _ := assets.ReadFile(trayIcon)
	if err := os.WriteFile(pf[1], icon, 0o644); err != nil {
		return err
	}
	x := execWert(exe)
	s := `[Desktop Entry]
Type=Application
Name=SC Cockpit
Comment=Dashboard for Star Citizen
Comment[de]=Dashboard für Star Citizen
Exec=` + x + `
Icon=` + pf[1] + `
Terminal=false
Categories=Game;Utility;
StartupWMClass=` + fensterKlasse + `
Actions=tablet;ende;

[Desktop Action tablet]
Name=Connect tablet
Name[de]=Tablet verbinden
Exec=` + x + ` -tablet

[Desktop Action ende]
Name=Quit
Name[de]=Beenden
Exec=` + x + ` -beenden
`
	return os.WriteFile(pf[0], []byte(s), 0o755)
}

// ---------------------------------------------------------------- Dashboard-Fenster

type browser struct {
	exe    string
	profil string // Ordner für das eigene Browserprofil; Flatpak und Snap dürfen nur in ihre eigenen Ordner schreiben
}

func findBrowser(a *App, custom string) (browser, bool) {
	eigen := a.path("browser-profil")
	home, _ := os.UserHomeDir()
	snap := filepath.Join(home, "snap", "chromium", "common", "sc-cockpit")
	fuer := func(p string) browser {
		if strings.HasPrefix(p, "/snap/") {
			return browser{p, snap}
		}
		if strings.Contains(p, "/flatpak/exports/bin/") {
			return browser{p, filepath.Join(home, ".var", "app", filepath.Base(p), "sc-cockpit")}
		}
		return browser{p, eigen}
	}
	if custom = heim(custom); custom != "" {
		if p, err := exec.LookPath(custom); err == nil {
			return fuer(p), true
		}
		log.Printf("Eingetragener Browser nicht gefunden: %s", custom)
	}
	for _, n := range []string{"google-chrome-stable", "google-chrome", "microsoft-edge-stable", "microsoft-edge", "brave-browser", "brave", "vivaldi-stable", "vivaldi"} {
		if p, err := exec.LookPath(n); err == nil {
			return fuer(p), true
		}
	}
	// Ubuntus chromium-browser ist nur ein Verweis auf das Snap, darum das Snap zuerst.
	for _, n := range []string{"/snap/bin/chromium", "chromium", "chromium-browser"} {
		if p, err := exec.LookPath(n); err == nil {
			return fuer(p), true
		}
	}
	for _, dir := range []string{filepath.Join(dataDir(), "flatpak/exports/bin"), "/var/lib/flatpak/exports/bin"} {
		for _, id := range []string{"com.google.Chrome", "org.chromium.Chromium", "com.microsoft.Edge", "com.brave.Browser", "com.vivaldi.Vivaldi"} {
			if p, err := exec.LookPath(filepath.Join(dir, id)); err == nil {
				return fuer(p), true
			}
		}
	}
	return browser{}, false
}

func openDashboard(a *App) {
	c := a.conf()
	target := a.localURL()
	if c.Oeffnen == "browser" {
		openURL(target)
		return
	}
	if f, ok := dashFenster(); ok {
		nachVorn(f.id)
		return
	}
	br, ok := findBrowser(a, c.Browser)
	if !ok {
		log.Printf("Weder Chrome, Chromium, Edge, Brave noch Vivaldi gefunden, öffne im Standardbrowser")
		openURL(target)
		return
	}
	args := []string{"--app=" + target, "--user-data-dir=" + br.profil, "--class=" + fensterKlasse, "--password-store=basic", "--no-first-run", "--no-default-browser-check",
		"--disable-sync", "--disable-extensions", "--disable-background-networking", "--disable-component-update", "--no-pings",
		"--disable-features=Translate,msEdgeSidebarV2,msHubApps,CalculateNativeWinOcclusion", "--autoplay-policy=no-user-gesture-required",
		// Das Spiel hat den Fokus, nicht das Dashboard: der Browser soll es trotzdem nicht als Hintergrund drosseln.
		"--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"}
	ms := monitors()
	mon, ok := pickMonitor(ms, c.Monitor)
	full := false
	var saved []int
	if ok {
		args = append(args, "--ozone-platform=x11") // nur als X-Fenster lässt es sich platzieren, auch unter Wayland
		x, y, w, h := int(mon.r.Left)+60, int(mon.r.Top)+60, mon.w()-120, mon.h()-160
		full = c.Vollbild && len(ms) > 1 // auf einem einzigen Monitor würde Vollbild das Spiel verdecken
		if len(ms) == 1 {
			w, h = min(w, 760), min(h, 1000)
		}
		if !full && savedOK(c.Fenster, ms) { // als Fenster: dort wieder öffnen, wo es zuletzt stand
			saved = c.Fenster
			x, y, w, h = saved[0], saved[1], saved[2], saved[3]
		}
		args = append(args, fmt.Sprintf("--window-position=%d,%d", x, y), fmt.Sprintf("--window-size=%d,%d", max(w, 480), max(h, 480)))
	}
	args = append(args, c.BrowserOpts...)
	cmd := exec.Command(br.exe, args...)
	if err := cmd.Start(); err != nil {
		log.Printf("Browser nicht startbar (%v), öffne im Standardbrowser", err)
		openURL(target)
		return
	}
	log.Printf("Dashboard geöffnet mit %s", filepath.Base(br.exe))
	a.mu.Lock()
	a.halt = false // neues Fenster: ab jetzt gilt wieder seine Lage
	a.mu.Unlock()
	go cmd.Wait()
	if ok {
		go platziere(mon, full, saved)
	}
}

// platziere setzt das frisch geöffnete Fenster auf die gemerkte Lage oder auf den gewählten Monitor.
func platziere(ziel monitor, full bool, saved []int) {
	for i := 0; i < 40; i++ {
		time.Sleep(250 * time.Millisecond)
		f, ok := dashFenster()
		if !ok {
			continue
		}
		time.Sleep(500 * time.Millisecond)
		if saved != nil {
			setzeLage(f.id, saved[0], saved[1], saved[2], saved[3])
			if saved[4] != 0 {
				maximiere(f.id)
			}
			return
		}
		if f, ok = dashFenster(); !ok {
			return
		}
		mx, my := (f.r.Left+f.r.Right)/2, (f.r.Top+f.r.Bottom)/2
		if mx < ziel.r.Left || mx >= ziel.r.Right || my < ziel.r.Top || my >= ziel.r.Bottom {
			setzeLage(f.id, int(ziel.r.Left)+60, int(ziel.r.Top)+60, max(ziel.w()-120, 480), max(ziel.h()-160, 480))
			time.Sleep(200 * time.Millisecond)
			log.Printf("Dashboard-Fenster auf den gewählten Monitor verschoben")
		}
		if full {
			vollbild(f.id, true)
		}
		return
	}
}

// windowState liest Lage und Größe des Dashboard-Fensters. Vollbild und minimierte Fenster zählen nicht.
func windowState() ([]int, bool) {
	f, ok := dashFenster()
	if !ok || f.voll || f.versteckt {
		return nil, false
	}
	zi := 0
	if f.max {
		zi = 1
	}
	return []int{int(f.r.Left), int(f.r.Top), int(f.r.Right - f.r.Left), int(f.r.Bottom - f.r.Top), zi}, true
}

// closeDashboard schließt beim Beenden das Dashboard-Fenster.
func closeDashboard() {
	if f, ok := dashFenster(); ok {
		schliesse(f.id)
	}
}
