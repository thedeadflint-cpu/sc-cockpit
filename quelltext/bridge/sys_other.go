//go:build !windows && !linux

package main

// Ersatz für macOS und andere Systeme (nur zum Testen).

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

// systemFlags meldet zusätzliche Startoptionen an. Hier gibt es keine.
func systemFlags() func(*App, int) bool { return func(*App, int) bool { return false } }

func consoleAttached() bool { return true }

func fatal(msg string) {
	log.Printf("Abbruch: %s", msg)
	fmt.Fprintln(os.Stderr, msg)
	os.Exit(1)
}

func driveRoots() []string {
	out := []string{"/"}
	if home, err := os.UserHomeDir(); err == nil {
		out = append(out, filepath.Join(home, "Games", "star-citizen", "drive_c"), home)
	}
	return out
}

func monitorList() []map[string]any { return nil }

// vordergrund: Welches Fenster vorn ist, lässt sich hier nicht feststellen.
func vordergrund() string { return "" }

func openURL(target string) { exec.Command("xdg-open", target).Start() }

func openDashboard(a *App) { openURL(a.localURL()) }

func closeDashboard() {}

func rememberWindow(a *App) {}

func watchWindow(a *App) {}

func zeigeLaufendes(a *App) { openDashboard(a) }

func extraRoots(custom string) []string { return nil }

var beendeSelbst func()

func programmEnde() {} // für andere Systeme gibt es keine Pakete, also auch keine Updates

// systemLang liest die Sprache aus der Umgebung (LC_ALL, LANG).
func systemLang() string {
	for _, k := range []string{"LC_ALL", "LC_MESSAGES", "LANG"} {
		if v := strings.ToLower(os.Getenv(k)); v != "" {
			if strings.HasPrefix(v, "de") {
				return "de"
			}
			return "en"
		}
	}
	return "de"
}
