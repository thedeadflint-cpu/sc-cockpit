//go:build windows || linux

package main

// Gemeinsamer Teil von Windows und Linux: Monitorwahl und Merken der Fensterlage.
// Was das System dafür können muss (monitors, windowState, saveConfig), steht in sys_windows.go und sys_linux.go.

import (
	"strconv"
	"strings"
	"time"
)

type winRect struct{ Left, Top, Right, Bottom int32 }

type monitor struct {
	handle  uintptr
	r, work winRect
	primary bool
	scale   float64
}

func (m monitor) w() int { return int(m.r.Right - m.r.Left) }
func (m monitor) h() int { return int(m.r.Bottom - m.r.Top) }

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

// savedOK prüft, ob eine gemerkte Fensterlage noch auf einen angeschlossenen Monitor fällt.
func savedOK(f []int, ms []monitor) bool {
	works := make([][4]int, 0, len(ms))
	for _, m := range ms {
		works = append(works, [4]int{int(m.work.Left), int(m.work.Top), int(m.work.Right), int(m.work.Bottom)})
	}
	return rectVisible(f, works)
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
	if a.merkeFenster(st) {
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
