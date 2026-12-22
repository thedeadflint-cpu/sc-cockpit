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
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"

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
)

// systemLang nennt die Sprache der Windows-Oberfläche: Deutsch oder, für alles andere, Englisch.
func systemLang() string {
	if id, _, _ := pGetUILanguage.Call(); id&0x3ff == 0x07 {
		return "de"
	}
	return "en"
}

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

type winRect struct{ Left, Top, Right, Bottom int32 }

type monitorInfo struct {
	Size    uint32
	Monitor winRect
	Work    winRect
	Flags   uint32
}

type monitor struct {
	handle  uintptr
	r, work winRect
	primary bool
	scale   float64
}

func (m monitor) w() int { return int(m.r.Right - m.r.Left) }
func (m monitor) h() int { return int(m.r.Bottom - m.r.Top) }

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

func monitorList() []map[string]any {
	var out []map[string]any
	for i, m := range monitors() {
		out = append(out, map[string]any{"i": i + 1, "w": m.w(), "h": m.h(), "x": m.r.Left, "y": m.r.Top, "haupt": m.primary})
	}
	return out
}

// pickMonitor wählt den Monitor fürs Dashboard: Wunsch aus den Einstellungen, sonst ein
// hochkant stehender, sonst ein Zweitmonitor (jeweils der am weitesten rechts).
func pickMonitor(ms []monitor, want string) (monitor, bool) {
	if len(ms) == 0 {
		return monitor{}, false
	}
	if n, err := strconv.Atoi(strings.TrimSpace(want)); err == nil && n >= 1 && n <= len(ms) {
		return ms[n-1], true
	}
	best := -1
	for i, m := range ms {
		if m.h() > m.w() {
			best = i
		}
	}
	if best < 0 {
		for i, m := range ms {
			if !m.primary {
				best = i
			}
		}
	}
	if best < 0 {
		best = 0
	}
	return ms[best], true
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
		"--disable-features=Translate,msEdgeSidebarV2,msHubApps", "--autoplay-policy=no-user-gesture-required"}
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
	go cmd.Wait()
	if saved != nil {
		go restoreWindow(saved)
	} else if ok {
		go placeWindow(mon, full)
	}
}

// savedOK prüft, ob eine gemerkte Fensterlage noch auf einen angeschlossenen Monitor fällt.
func savedOK(f []int, ms []monitor) bool {
	works := make([][4]int, 0, len(ms))
	for _, m := range ms {
		works = append(works, [4]int{int(m.work.Left), int(m.work.Top), int(m.work.Right), int(m.work.Bottom)})
	}
	return rectVisible(f, works)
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

func sameInts(a, b []int) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

// rememberWindow hält die Fensterlage in den Einstellungen fest, damit das Dashboard beim nächsten Start dort wieder aufgeht.
func rememberWindow(a *App) {
	st, ok := windowState()
	if !ok {
		return
	}
	a.mu.Lock()
	if st[4] == 1 && len(a.cfg.Fenster) == 5 { // maximiert: die Größe des normalen Fensters behalten
		st = []int{a.cfg.Fenster[0], a.cfg.Fenster[1], a.cfg.Fenster[2], a.cfg.Fenster[3], 1}
	}
	changed := !sameInts(st, a.cfg.Fenster)
	if changed {
		a.cfg.Fenster = st
	}
	a.mu.Unlock()
	if changed {
		a.saveConfig()
	}
}

// watchWindow sieht alle paar Sekunden nach dem Fenster. Gespeichert wird erst, wenn die Lage zweimal gleich war.
func watchWindow(a *App) {
	var cand []int
	for {
		select {
		case <-a.quit:
			return
		case <-time.After(4 * time.Second):
		}
		st, ok := windowState()
		if !ok {
			continue
		}
		if sameInts(st, cand) {
			rememberWindow(a)
		}
		cand = st
	}
}

// closeDashboard schließt beim Beenden das Dashboard-Fenster (WM_CLOSE).
func closeDashboard() {
	if h := findDashWindow(); h != 0 {
		pPostMessage.Call(h, 0x0010, 0, 0)
	}
}
