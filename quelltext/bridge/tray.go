//go:build windows || linux

package main

// Symbol im Infobereich der Taskleiste. Das Programm hat kein eigenes Fenster und keine Konsole.

import (
	"fmt"
	"time"

	"fyne.io/systray"
)

var stateText = map[string]string{
	"connected": "verbunden", "game_offline": "wartet auf das Spiel", "need_passphrase": "Passphrase fehlt", "auth_failed": "Passphrase abgelehnt",
	"no_passphrase_yet": "Spiel hat noch keine Passphrase", "schema_mismatch": "Daten passen nicht zur Spielversion", "demo": "Demo", "starting": "startet",
}

func runSymbol(a *App) {
	systray.Run(func() {
		if icon, err := assets.ReadFile(trayIcon); err == nil {
			systray.SetIcon(icon)
		}
		systray.SetTitle("SC Cockpit")
		systray.SetTooltip("SC Cockpit " + version)
		lg := a.lang(nil)
		tt := func(de string) string { return tx(lg, de) }
		mOpen := systray.AddMenuItem(tt("Dashboard öffnen"), "")
		mBrowser := systray.AddMenuItem(tt("Im Standardbrowser öffnen"), "")
		systray.AddSeparator()
		mTablet := systray.AddMenuItem(tt("Tablet verbinden …"), "")
		mNet := systray.AddMenuItemCheckbox(tt("Netzmodus (Tablet, Handy)"), "", a.conf().Netz)
		systray.AddSeparator()
		mLang := systray.AddMenuItem(tt("Sprache: English"), "")
		mLog := systray.AddMenuItem(tt("Protokoll anzeigen"), "")
		mDir := systray.AddMenuItem(tt("Programmordner öffnen"), "")
		systray.AddSeparator()
		mUpd := systray.AddMenuItem("", "") // nur sichtbar, wenn es eine neue Version gibt
		mUpd.Hide()
		mQuit := systray.AddMenuItem(tt("Beenden"), "")
		relabel := func() {
			mOpen.SetTitle(tt("Dashboard öffnen"))
			mBrowser.SetTitle(tt("Im Standardbrowser öffnen"))
			mTablet.SetTitle(tt("Tablet verbinden …"))
			mNet.SetTitle(tt("Netzmodus (Tablet, Handy)"))
			mLang.SetTitle(tt("Sprache: English"))
			mLog.SetTitle(tt("Protokoll anzeigen"))
			mDir.SetTitle(tt("Programmordner öffnen"))
			mQuit.SetTitle(tt("Beenden"))
		}
		systray.SetOnTapped(func() { go openDashboard(a) })
		go func() {
			tick := time.NewTicker(2 * time.Second)
			defer tick.Stop()
			last, neu := "", ""
			for {
				select {
				case <-mOpen.ClickedCh:
					go openDashboard(a)
				case <-mBrowser.ClickedCh:
					openURL(a.localURL())
				case <-mTablet.ClickedCh:
					openURL(a.localURL() + "verbinden")
				case <-mNet.ClickedCh:
					a.mu.Lock()
					a.cfg.Netz = !a.cfg.Netz
					if a.cfg.Netz && a.cfg.Schluessel == "" {
						a.cfg.Schluessel = newKey()
					}
					on := a.cfg.Netz
					a.mu.Unlock()
					a.saveConfig()
					a.srv.rebind()
					if on {
						mNet.Check()
						openURL(a.localURL() + "verbinden")
					} else {
						mNet.Uncheck()
					}
				case <-mLang.ClickedCh: // schaltet zwischen Deutsch und Englisch um; offene Anzeigen laden von selbst neu
					neu := "en"
					if lg == "en" {
						neu = "de"
					}
					a.mu.Lock()
					a.cfg.Sprache = neu
					a.mu.Unlock()
					a.saveConfig()
					a.hub.set("k", map[string]any{"sprache": neu})
				case <-mLog.ClickedCh:
					openURL(a.path("sc-cockpit.log"))
				case <-mDir.ClickedCh:
					openURL(a.dir)
				case <-mUpd.ClickedCh:
					go a.upd.installiere()
				case <-mQuit.ClickedCh:
					systray.Quit()
					return
				case <-tick.C:
					if a.conf().Netz {
						mNet.Check()
					} else {
						mNet.Uncheck()
					}
					a.hub.mu.Lock()
					st := a.hub.state
					a.hub.mu.Unlock()
					if l := a.lang(nil); l != lg {
						lg, last, neu = l, "", ""
						relabel()
					}
					if v := a.upd.stand().Neu; v != neu {
						if neu = v; v != "" {
							mUpd.SetTitle(fmt.Sprintf(tt("Update auf %s installieren"), v))
							mUpd.Show()
						} else {
							mUpd.Hide()
						}
					}
					if st != last {
						last = st
						text := stateText[st]
						if text == "" {
							text = st
						}
						systray.SetTooltip(fmt.Sprintf("SC Cockpit %s – %s", version, tt(text)))
					}
				}
			}
		}()
	}, func() {})
}
