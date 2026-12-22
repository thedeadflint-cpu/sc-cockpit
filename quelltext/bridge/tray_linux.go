package main

// Symbol im Infobereich über D-Bus (StatusNotifierItem). KDE zeigt es von sich aus, GNOME nur mit der
// Erweiterung „AppIndicator“. Ohne Symbol läuft das Programm genauso; beenden geht dann über das
// Startmenü, die Seite „Tablet verbinden“ oder mit -beenden.

import (
	"log"
	"os"
	"os/signal"
	"syscall"

	"fyne.io/systray"
	"github.com/godbus/dbus/v5"
)

func runTray(a *App) {
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM, syscall.SIGHUP)
	if conn, err := dbus.SessionBus(); err != nil || conn == nil { // die Bibliothek käme ohne D-Bus beim Beenden ins Stolpern
		log.Printf("Kein Symbol im Infobereich: D-Bus nicht erreichbar")
		<-sig
		return
	}
	go func() { <-sig; systray.Quit() }()
	defer func() {
		if r := recover(); r != nil { // ein Fehler am Symbol darf das Sichern beim Beenden nicht verhindern
			log.Printf("Symbol im Infobereich: %v", r)
		}
	}()
	// Alles vor dem Start setzen: die Bibliothek liest die Werte beim Anmelden und verliert, was sich damit überschneidet.
	// Ohne SetOnTapped hielte der Desktop das Symbol außerdem für ein reines Menü.
	if icon, err := assets.ReadFile(trayIcon); err == nil {
		systray.SetIcon(icon)
	}
	systray.SetTitle("SC Cockpit")
	systray.SetTooltip("SC Cockpit " + version)
	systray.SetOnTapped(func() { go openDashboard(a) })
	runSymbol(a)
}
