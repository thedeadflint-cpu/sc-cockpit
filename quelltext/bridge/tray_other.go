//go:build !windows && !linux

package main

import (
	"os"
	"os/signal"
	"syscall"
)

// Außerhalb von Windows und Linux gibt es kein Symbol im Infobereich: das Programm läuft bis Strg+C.
func runTray(a *App) {
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
	<-sig
}
