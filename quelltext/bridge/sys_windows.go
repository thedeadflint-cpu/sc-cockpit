//go:build windows

package main

// Windows-Teile: Meldungsfenster, Laufwerke, Monitore, Browserfenster öffnen und platzieren.

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"

	"fyne.io/systray"
	"golang.org/x/sys/windows"
)

var (
	user32   = windows.NewLazySystemDLL("user32.dll")
	kernel32 = windows.NewLazySystemDLL("kernel32.dll")
	shell32  = windows.NewLazySystemDLL("shell32.dll")
	shcore   = windows.NewLazySystemDLL("shcore.dll")

	pMessageBox          = user32.NewProc("MessageBoxW")
	pEnumDisplayMonitors = user32.NewProc("EnumDisplayMonitors")
	pGetMonitorInfo      = user32.NewProc("GetMonitorInfoW")
	pEnumWindows         = user32.NewProc("EnumWindows")
	pGetWindowText       = user32.NewProc("GetWindowTextW")
	pGetClassName        = user32.NewProc("GetClassNameW")
	pIsWindowVisible     = user32.NewProc("IsWindowVisible")
	pMonitorFromWindow   = user32.NewProc("MonitorFromWindow")
	pSetWindowPos        = user32.NewProc("SetWindowPos")
	pSetForeground       = user32.NewProc("SetForegroundWindow")
	pShowWindow          = user32.NewProc("ShowWindow")
	pIsIconic            = user32.NewProc("IsIconic")
	pPostMessage         = user32.NewProc("PostMessageW")
	pGetLogicalDrives    = kernel32.NewProc("GetLogicalDrives")
	pGetDriveType        = kernel32.NewProc("GetDriveTypeW")
	pShellExecute        = shell32.NewProc("ShellExecuteW")
	pGetDpiForMonitor    = shcore.NewProc("GetDpiForMonitor")
	pGetWindowRect       = user32.NewProc("GetWindowRect")
	pIsZoomed            = user32.NewProc("IsZoomed")
	pGetUILanguage       = kernel32.NewProc("GetUserDefaultUILanguage")
	pGetForeground       = user32.NewProc("GetForegroundWindow")
	pGetWindowPID        = user32.NewProc("GetWindowThreadProcessId")
)

var vornMerk struct {
	sync.Mutex
	h       uintptr
	cockpit bool
}

// vordergrund sagt fürs Messprotokoll, welches Fenster vorn ist: das Spiel ("spiel"), das eigene App-Fenster ("cockpit") oder
// etwas anderes ("anderes"). Verglichen wird die Prozessnummer mit der des Spiels, beim eigenen Fenster Klasse und Titel.
// Was sonst vorn ist, wird weder gemerkt noch aufgeschrieben. Läuft das Cockpit als Reiter eines normalen Browsers, zählt
// es als "anderes": Dann sagt die Meldung der Anzeige selbst, ob sie den Fokus hat.
func vordergrund() string {
	h, _, _ := pGetForeground.Call()
	if h == 0 { // während eines Fensterwechsels oder am Sperrbildschirm ist kurz gar nichts vorn
		return "anderes"
	}
	var pid uint32
	pGetWindowPID.Call(h, uintptr(unsafe.Pointer(&pid)))
	if s := spielPIDKurz(); s != 0 && int(pid) == s {
		return "spiel"
	}
	vornMerk.Lock()
	defer vornMerk.Unlock()
	if h != vornMerk.h {
		vornMerk.h = h
		vornMerk.cockpit = strings.HasPrefix(windowText(pGetClassName, h), "Chrome_WidgetWin") && windowText(pGetWindowText, h) == "SC Cockpit"
	}
	if vornMerk.cockpit {
		return "cockpit"
	}
	return "anderes"
}

// systemLang nennt die Sprache der Windows-Oberfläche: Deutsch oder, für alles andere, Englisch.
func systemLang() string {
	if id, _, _ := pGetUILanguage.Call(); id&0x3ff == 0x07 {
		return "de"
	}
	return "en"
}

const trayIcon = "assets/icon.ico"

// zeigeLaufendes: das Programm läuft schon, der zweite Start zeigt nur das Dashboard.
func zeigeLaufendes(a *App) { openDashboard(a) }

// extraRoots nennt weitere Spielordner. Unter Windows reichen Laufwerke und Launcher-Protokoll.
func extraRoots(custom string) []string { return nil }

// beendeSelbst gibt es nur unter Linux (nicht jeder Desktop zeigt ein Symbol mit Menü).
var beendeSelbst func()

// programmEnde beendet das Programm so, wie es „Beenden“ am Symbol tut.
func programmEnde() { systray.Quit() }

// systemFlags meldet zusätzliche Startoptionen an. Hier gibt es keine.
func systemFlags() func(*App, int) bool { return func(*App, int) bool { return false } }

func consoleAttached() bool { return false }

func fatal(msg string) {
	log.Printf("Abbruch: %s", msg)
	t, _ := syscall.UTF16PtrFromString("SC Cockpit")
	m, _ := syscall.UTF16PtrFromString(msg)
	pMessageBox.Call(0, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(t)), 0x10)
	os.Exit(1)
}

func driveRoots() []string {
	mask, _, _ := pGetLogicalDrives.Call()
	var out []string
	for i := 0; i < 26; i++ {
		if mask&(1<<uint(i)) == 0 {
			continue
		}
		root := string(rune('A'+i)) + `:\`
		p, _ := syscall.UTF16PtrFromString(root)
		kind, _, _ := pGetDriveType.Call(uintptr(unsafe.Pointer(p)))
		if kind == 2 || kind == 3 || kind == 6 { // Wechsel-, Fest-, RAM-Laufwerk; keine Netz- und CD-Laufwerke
			out = append(out, root)
		}
	}
	return out
}

func openURL(target string) {
	verb, _ := syscall.UTF16PtrFromString("open")
	t, _ := syscall.UTF16PtrFromString(target)
	pShellExecute.Call(0, uintptr(unsafe.Pointer(verb)), uintptr(unsafe.Pointer(t)), 0, 0, 1)
}

// ---------------------------------------------------------------- Monitore

type monitorInfo struct {
	Size    uint32
	Monitor winRect
	Work    winRect
	Flags   uint32
}

var (
	enumMu      sync.Mutex
	enumHandles []uintptr
	monCallback = syscall.NewCallback(func(h, hdc, rc, lp uintptr) uintptr {
		enumHandles = append(enumHandles, h)
		return 1
	})
	winCallback = syscall.NewCallback(func(h, lp uintptr) uintptr {
		enumHandles = append(enumHandles, h)
		return 1
	})
)

func monitors() []monitor {
	enumMu.Lock()
	enumHandles = enumHandles[:0]
	pEnumDisplayMonitors.Call(0, 0, monCallback, 0)
	handles := append([]uintptr(nil), enumHandles...)
	enumMu.Unlock()
	var out []monitor
	for _, h := range handles {
		var mi monitorInfo
		mi.Size = uint32(unsafe.Sizeof(mi))
		if ok, _, _ := pGetMonitorInfo.Call(h, uintptr(unsafe.Pointer(&mi))); ok == 0 {
			continue
		}
		m := monitor{handle: h, r: mi.Monitor, work: mi.Work, primary: mi.Flags&1 != 0, scale: 1}
		if pGetDpiForMonitor.Find() == nil {
			var dx, dy uint32
			if hr, _, _ := pGetDpiForMonitor.Call(h, 0, uintptr(unsafe.Pointer(&dx)), uintptr(unsafe.Pointer(&dy))); hr == 0 && dx >= 96 {
				m.scale = float64(dx) / 96
			}
		}
		out = append(out, m)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].r.Left != out[j].r.Left {
			return out[i].r.Left < out[j].r.Left
		}
		return out[i].r.Top < out[j].r.Top
	})
	return out
}

// ---------------------------------------------------------------- Dashboard-Fenster

func findBrowser(custom string) string {
	pf, pf86, local := os.Getenv("ProgramFiles"), os.Getenv("ProgramFiles(x86)"), os.Getenv("LocalAppData")
	cands := []string{custom,
		filepath.Join(pf86, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(pf, `Microsoft\Edge\Application\msedge.exe`),
		filepath.Join(pf, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(pf86, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(local, `Google\Chrome\Application\chrome.exe`),
		filepath.Join(pf, `BraveSoftware\Brave-Browser\Application\brave.exe`),
		filepath.Join(local, `Vivaldi\Application\vivaldi.exe`),
	}
	for _, c := range cands {
		if c == "" || !filepath.IsAbs(c) {
			continue
		}
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			return c
		}
	}
	return ""
}

func windowText(proc *windows.LazyProc, h uintptr) string {
	buf := make([]uint16, 256)
	n, _, _ := proc.Call(h, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	return syscall.UTF16ToString(buf[:n])
}

// findDashWindow sucht das App-Fenster des Dashboards (Chromium-Fenster mit genau dem Titel „SC Cockpit“).
func findDashWindow() uintptr {
	enumMu.Lock()
	enumHandles = enumHandles[:0]
	pEnumWindows.Call(winCallback, 0)
	handles := append([]uintptr(nil), enumHandles...)
	enumMu.Unlock()
	for _, h := range handles {
		if vis, _, _ := pIsWindowVisible.Call(h); vis == 0 {
			continue
		}
		if !strings.HasPrefix(windowText(pGetClassName, h), "Chrome_WidgetWin") {
			continue
		}
		// App-Fenster tragen genau den Seitentitel. Ein normales Browserfenster („SC Cockpit - Chrome“) wird nie angefasst.
		if windowText(pGetWindowText, h) == "SC Cockpit" {
			return h
		}
	}
	return 0
}

// placeWindow rückt das Fenster nur zurecht, wenn es auf dem falschen Monitor gelandet ist.
func placeWindow(target monitor, full bool) {
	for i := 0; i < 40; i++ {
		time.Sleep(250 * time.Millisecond)
		h := findDashWindow()
		if h == 0 {
			continue
		}
		time.Sleep(600 * time.Millisecond)
		cur, _, _ := pMonitorFromWindow.Call(h, 2)
		if cur == target.handle {
			return
		}
		r := target.work
		if full {
			r = target.r
		}
		pSetWindowPos.Call(h, 0, uintptr(r.Left), uintptr(r.Top), uintptr(r.Right-r.Left), uintptr(r.Bottom-r.Top), 0x0004|0x0010)
		log.Printf("Dashboard-Fenster auf den gewählten Monitor verschoben")
		return
	}
}

func openDashboard(a *App) {
	c := a.conf()
	target := a.localURL()
	if c.Oeffnen == "browser" {
		openURL(target)
		return
	}
	if h := findDashWindow(); h != 0 {
		if min, _, _ := pIsIconic.Call(h); min != 0 {
			pShowWindow.Call(h, 9)
		}
		pSetForeground.Call(h)
		return
	}
	exe := findBrowser(c.Browser)
	if exe == "" {
		log.Printf("Kein Edge oder Chrome gefunden, öffne im Standardbrowser")
		openURL(target)
		return
	}
	args := []string{"--app=" + target, "--user-data-dir=" + a.path("browser-profil"), "--no-first-run", "--no-default-browser-check",
		"--disable-sync", "--disable-extensions", "--disable-background-networking", "--disable-component-update", "--no-pings",
		"--disable-features=Translate,msEdgeSidebarV2,msHubApps,CalculateNativeWinOcclusion", "--autoplay-policy=no-user-gesture-required",
		// Das Spiel hat den Fokus, nicht das Dashboard: der Browser soll es trotzdem nicht als Hintergrund drosseln.
		"--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"}
	ms := monitors()
	mon, ok := pickMonitor(ms, c.Monitor)
	full := false
	var saved []int
	if ok {
		ps := 1.0
		for _, m := range ms {
			if m.primary {
				ps = m.scale
			}
		}
		// Chromium rechnet Fensterpositionen in skalierten Einheiten; Bezug ist der Hauptmonitor.
		x, y := int(float64(mon.r.Left)/ps)+60, int(float64(mon.r.Top)/ps)+60
		w, h := int(float64(mon.w())/mon.scale)-120, int(float64(mon.h())/mon.scale)-160
		full = c.Vollbild && len(ms) > 1 // auf einem einzigen Monitor würde Vollbild das Spiel verdecken
		if len(ms) == 1 {
			w, h = min(w, 760), min(h, 1000)
		}
		if !full && savedOK(c.Fenster, ms) { // als Fenster: dort wieder öffnen, wo es zuletzt stand
			saved = c.Fenster
			x, y, w, h = int(float64(saved[0])/ps), int(float64(saved[1])/ps), int(float64(saved[2])/mon.scale), int(float64(saved[3])/mon.scale)
		}
		args = append(args, fmt.Sprintf("--window-position=%d,%d", x, y), fmt.Sprintf("--window-size=%d,%d", max(w, 480), max(h, 480)))
		if full {
			args = append(args, "--start-fullscreen")
		}
	}
	args = append(args, c.BrowserOpts...)
	cmd := exec.Command(exe, args...)
	if err := cmd.Start(); err != nil {
		log.Printf("Browser nicht startbar (%v), öffne im Standardbrowser", err)
		openURL(target)
		return
	}
	log.Printf("Dashboard geöffnet mit %s", filepath.Base(exe))
	a.mu.Lock()
	a.halt = false // neues Fenster: ab jetzt gilt wieder seine Lage
	a.mu.Unlock()
	go cmd.Wait()
	if saved != nil {
		go restoreWindow(saved)
	} else if ok {
		go placeWindow(mon, full)
	}
}

// restoreWindow setzt das frisch geöffnete Fenster genau auf die gemerkte Lage (in echten Bildpunkten, unabhängig von der Skalierung).
func restoreWindow(f []int) {
	for i := 0; i < 40; i++ {
		time.Sleep(250 * time.Millisecond)
		h := findDashWindow()
		if h == 0 {
			continue
		}
		time.Sleep(500 * time.Millisecond)
		pSetWindowPos.Call(h, 0, uintptr(int32(f[0])), uintptr(int32(f[1])), uintptr(int32(f[2])), uintptr(int32(f[3])), 0x0004|0x0010)
		if f[4] != 0 {
			pShowWindow.Call(h, 3) // maximiert
		}
		return
	}
}

// windowState liest Lage und Größe des Dashboard-Fensters. Vollbild und minimierte Fenster zählen nicht.
func windowState() ([]int, bool) {
	h := findDashWindow()
	if h == 0 {
		return nil, false
	}
	if min, _, _ := pIsIconic.Call(h); min != 0 {
		return nil, false
	}
	var r winRect
	if ok, _, _ := pGetWindowRect.Call(h, uintptr(unsafe.Pointer(&r))); ok == 0 {
		return nil, false
	}
	z, _, _ := pIsZoomed.Call(h)
	if z == 0 {
		for _, m := range monitors() { // deckt genau einen Monitor: Vollbild, das regelt die Einstellung „Vollbild“
			if r == m.r {
				return nil, false
			}
		}
	}
	zi := 0
	if z != 0 {
		zi = 1
	}
	return []int{int(r.Left), int(r.Top), int(r.Right - r.Left), int(r.Bottom - r.Top), zi}, true
}

// closeDashboard schließt beim Beenden das Dashboard-Fenster (WM_CLOSE).
func closeDashboard() {
	if h := findDashWindow(); h != 0 {
		pPostMessage.Call(h, 0x0010, 0, 0)
	}
}
