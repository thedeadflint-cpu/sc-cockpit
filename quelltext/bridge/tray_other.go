//go:build !windows

package main

import (
	"os"
	"os/signal"
	"syscall"
)

// Ohne Windows gibt es kein Symbol im Infobereich: das Programm läuft bis Strg+C.
func runTray(a *App) {
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
	<-sig
}
