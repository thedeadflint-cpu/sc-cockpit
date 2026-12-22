//go:build !windows

package main

// Ersatz für Linux und macOS (zum Testen und für Spieler mit Wine/Proton).

import (
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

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

func openURL(target string) { exec.Command("xdg-open", target).Start() }

func openDashboard(a *App) { openURL(a.localURL()) }

func closeDashboard() {}

func rememberWindow(a *App) {}

func watchWindow(a *App) {}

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
