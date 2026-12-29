package main

// Geschützte Ablage der Zugangsdaten.
//
// Vier Werte sind Zugangsdaten: der Netzschlüssel, eine von Hand eingetragene Telemetrie-Passphrase, das Client Secret
// der eigenen Discord-Anwendung (alle drei in sc-cockpit.json) und die Anmeldung bei Discord (discord-token.json).
// Bis 5.14.4 standen sie dort im Klartext. Seit 5.15.0 stehen sie verschlüsselt in der Datei:
//
//   - Windows: mit der Datenschutz-Schnittstelle des Systems (DPAPI), gebunden an das Windows-Konto (schutz_windows.go)
//   - Linux:   mit AES-256-GCM, der Schlüssel entsteht aus der Kennung des Geräts und dem Benutzerkonto (schutz_unix.go)
//
// Im Speicher bleiben die Werte, wie sie sind. Umgewandelt wird nur beim Lesen und Schreiben der Dateien.
//
// So sieht es in sc-cockpit.json aus: Die bisherigen Felder "schluessel", "passphrase" und "discord_geheim" bleiben
// leer, die Werte stehen unter "geschuetzt", je mit dem Namen des Verfahrens davor ("dpapi:…" oder "geraet:…").
// Steht in einem der bisherigen Felder doch ein Klartext (aus einer älteren Version oder von Hand eingetragen),
// gilt er und wird geschützt abgelegt.
//
// Drei Regeln, damit sich niemand aussperrt:
//
//  1. Ein Wert, der sich nicht öffnen lässt (anderes Konto, anderes Gerät, Windows-Kennwort von fremder Hand
//     zurückgesetzt), gilt als nicht vorhanden. Das Programm läuft weiter wie nach einer frischen Einrichtung:
//     Die Passphrase liest es aus dem Spielprofil, den Netzschlüssel erzeugt es neu, Discord wird neu eingerichtet.
//     Der unlesbare Wert bleibt in der Datei stehen, bis ein neuer ihn ersetzt.
//  2. Lässt sich ein Wert nicht schützen, wird er wie bisher im Klartext geschrieben. Verloren geht nichts.
//  3. Klartext aus einer älteren Version bleibt nach dem Start noch kurz Klartext (schutzFrist). So lange wartet
//     nach einem Update die bisherige Version, ob die neue hochkommt, und übernimmt sonst wieder (update.go).
//     Sie könnte die geschützten Werte nicht lesen.

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"log"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// Namen der geschützten Werte, wie sie in sc-cockpit.json unter "geschuetzt" stehen.
const (
	gsSchluessel = "schluessel"
	gsPassphrase = "passphrase"
	gsDiscord    = "discord_geheim"
	gsToken      = "discord_token" // steht für beide Werte in discord-token.json
)

// schutzFrist: so lange nach dem Start bleibt Klartext aus einer älteren Version unangetastet. Die bisherige Version
// wartet nach einem Update höchstens 30 Sekunden auf die neue.
var schutzFrist = 40 * time.Second

const schutzProbe = "SC Cockpit"

type schutzStand struct {
	bereit   bool                 // Schützen und Öffnen gehen auf diesem System (beim Start einmal ausprobiert)
	alt      map[string]bool      // stand beim Laden im Klartext in der Datei: bleibt bis zum Ende der Frist Klartext
	verwahrt map[string]string    // geschützte Werte, die sich hier nicht öffnen ließen: unverändert mitführen
	fertig   map[string][2]string // zuletzt gelesene oder geschriebene Paare (Klartext, geschützt): Gleiches nicht neu verschlüsseln
	neuKey   bool                 // der gespeicherte Netzschlüssel war bei diesem Start nicht lesbar und ist neu erzeugt
	offen    []string             // was beim letzten Schreiben im Klartext blieb, weil es keinen Schutz gab
	zweit    string               // zweiter Ordner mit Einstellungen (Benutzerordner), der mit geschützt wird; leer: keiner
}

type geheimFeld struct {
	name string
	wert *string
}

func geheimFelder(c *Config) []geheimFeld {
	return []geheimFeld{{gsSchluessel, &c.Schluessel}, {gsPassphrase, &c.Passphrase}, {gsDiscord, &c.DiscordGeheim}}
}

// schuetze verschlüsselt einen Wert für die Ablage. Das Ergebnis nennt vorn das Verfahren.
func schuetze(klar string) (string, error) {
	zu, err := schutzRoh([]byte(klar))
	if err != nil {
		return "", err
	}
	return schutzArt + ":" + base64.StdEncoding.EncodeToString(zu), nil
}

// oeffne macht aus einem abgelegten Wert wieder den Klartext. Das geht nur mit dem Verfahren dieses Systems.
func oeffne(wert string) (string, error) {
	art, daten, ok := strings.Cut(wert, ":")
	if !ok || art != schutzArt {
		return "", errors.New("anderes Verfahren")
	}
	zu, err := base64.StdEncoding.DecodeString(daten)
	if err != nil {
		return "", err
	}
	klar, err := oeffneRoh(zu)
	if err != nil {
		return "", err
	}
	return string(klar), nil
}

// schutzGeht probiert einmal aus, ob ein geschützter Wert hier auch wieder aufgeht. Nur dann wird geschützt abgelegt.
func schutzGeht() bool {
	g, err := schuetze(schutzProbe)
	if err != nil {
		return false
	}
	k, err := oeffne(g)
	return err == nil && k == schutzProbe
}

// schutzLaden öffnet nach dem Lesen von sc-cockpit.json die geschützten Werte. Aufruf aus loadConfig, noch ohne Sperre.
func (a *App) schutzLaden() {
	s := &a.schutz
	s.bereit = schutzGeht()
	s.alt, s.verwahrt, s.fertig, s.neuKey, s.offen = map[string]bool{}, map[string]string{}, map[string][2]string{}, false, nil
	for _, f := range geheimFelder(&a.cfg) {
		g := a.cfg.Geschuetzt[f.name]
		switch {
		case *f.wert != "": // Klartext in der Datei: aus einer älteren Version oder von Hand eingetragen. Er gilt.
			s.alt[f.name] = true
		case g != "":
			klar, err := oeffne(g)
			if err != nil || klar == "" {
				s.verwahrt[f.name] = g
				log.Printf("Zugangsdaten: „%s“ ist hier nicht lesbar (anderes Benutzerkonto oder anderes Gerät?). Der Wert bleibt in der Datei, benutzt wird er nicht.", f.name)
				continue
			}
			*f.wert = klar
			s.fertig[f.name] = [2]string{klar, g}
		}
	}
	a.cfg.Geschuetzt = nil
	if !s.bereit {
		log.Printf("Zugangsdaten: Auf diesem System ist kein Schutz verfügbar, sie liegen wie bisher im Klartext in den Einstellungen")
	}
	if a.cfg.Netz && a.cfg.Schluessel == "" { // ohne Schlüssel käme kein Gerät herein: Der Netzmodus braucht immer einen
		a.cfg.Schluessel = newKey()
		if _, war := s.verwahrt[gsSchluessel]; war {
			delete(s.verwahrt, gsSchluessel)
			s.neuKey = true
			log.Printf("Netzmodus: Der gespeicherte Schlüssel war nicht lesbar, es gibt einen neuen. Tablets und Handys müssen neu verbunden werden.")
		}
	}
	if b, err := os.ReadFile(a.path(discordDatei)); err == nil {
		var t dcToken
		if json.Unmarshal(b, &t) == nil && (t.Zugang != "" || t.Neu != "") {
			s.alt[gsToken] = true
		}
	}
}

// schutzKlartext meldet, ob ein Wert gerade noch im Klartext abgelegt wird: in der Frist nach dem Start, oder weil
// es auf diesem System keinen Schutz gibt.
func (a *App) schutzKlartext(name string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	return !a.schutz.bereit || a.schutz.alt[name]
}

// schutzUnlesbar meldet, ob ein gespeicherter Wert hier nicht lesbar war und seither nicht ersetzt wurde.
func (a *App) schutzUnlesbar(name string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	_, ok := a.schutz.verwahrt[name]
	return ok
}

// schutzVergiss gibt einen verwahrten, hier unlesbaren Wert auf: Der Nutzer hat ihn selbst gelöscht oder ersetzt.
// Aufruf mit gehaltener Sperre.
func (a *App) schutzVergiss(name string) { delete(a.schutz.verwahrt, name) }

// schutzInfo beschreibt für die Optionen am PC, wie die Zugangsdaten gerade abgelegt sind. unlesbar nennt, was aus
// einem anderen Benutzerkonto oder von einem anderen Gerät stammt und deshalb hier nicht benutzt wird; der Netzschlüssel
// steht darin, wenn er deshalb bei diesem Start neu erzeugt wurde.
func (a *App) schutzInfo() map[string]any {
	a.mu.Lock()
	defer a.mu.Unlock()
	s := &a.schutz
	art, stand := schutzArt, "geschuetzt"
	switch {
	case !s.bereit:
		art, stand = "", "offen"
	case len(s.offen) > 0:
		stand = "offen"
	case len(s.alt) > 0:
		stand = "frist"
	}
	unlesbar := []string{}
	for _, name := range []string{gsSchluessel, gsPassphrase, gsDiscord} {
		if _, ok := s.verwahrt[name]; ok || (name == gsSchluessel && s.neuKey) {
			unlesbar = append(unlesbar, name)
		}
	}
	return map[string]any{"art": art, "stand": stand, "unlesbar": unlesbar}
}

// packeGeheim bereitet die Einstellungen zum Schreiben vor: Zugangsdaten wandern verschlüsselt unter "geschuetzt",
// ihre bisherigen Felder werden leer. Aufruf mit gehaltener Sperre, c ist eine Kopie der Einstellungen.
func (a *App) packeGeheim(c *Config) {
	s := &a.schutz
	g := map[string]string{}
	s.offen = nil
	for _, f := range geheimFelder(c) {
		klar := *f.wert
		switch {
		case klar == "":
			if v := s.verwahrt[f.name]; v != "" { // hier nicht lesbar, aber nicht ersetzt: stehen lassen
				g[f.name] = v
			}
		case s.alt[f.name]: // Frist nach dem Start: Klartext aus einer älteren Version bleibt noch Klartext
		case !s.bereit: // kein Schutz möglich: Klartext wie bisher
			a.schutzVergiss(f.name)
			s.offen = append(s.offen, f.name)
		default:
			a.schutzVergiss(f.name)
			zu := ""
			if p := s.fertig[f.name]; p[0] == klar {
				zu = p[1]
			} else if neu, err := schuetze(klar); err == nil {
				zu = neu
				s.fertig[f.name] = [2]string{klar, neu}
			} else { // der Wert darf nicht verloren gehen: dann eben im Klartext
				log.Printf("Zugangsdaten: „%s“ ließ sich nicht schützen und steht im Klartext in den Einstellungen: %v", f.name, err)
				s.offen = append(s.offen, f.name)
				continue
			}
			g[f.name], *f.wert = zu, ""
		}
	}
	c.Geschuetzt = nil
	if len(g) > 0 {
		c.Geschuetzt = g
	}
}

// schutzUmstellen beendet die Frist: Klartext aus einer älteren Version wird jetzt geschützt abgelegt, in den
// Einstellungen, in der Anmeldung bei Discord und in einem zweiten Ordner mit Einstellungen.
func (a *App) schutzUmstellen() {
	a.mu.Lock()
	war := len(a.schutz.alt) > 0
	a.schutz.alt = map[string]bool{}
	bereit, zweit := a.schutz.bereit, a.schutz.zweit
	a.mu.Unlock()
	if !bereit {
		return
	}
	if war {
		a.saveConfig()
		if a.dc != nil {
			a.dc.schuetzeToken()
		}
		log.Printf("Zugangsdaten aus der bisherigen Version sind jetzt geschützt abgelegt (%s)", schutzArt)
	}
	if zweit != "" {
		schuetzeOrdner(zweit)
	}
}

// schutzNachStart stellt nach Ablauf der Frist um. Endet das Programm vorher, bleibt es beim Klartext bis zum nächsten Start.
func (a *App) schutzNachStart() {
	select {
	case <-time.After(schutzFrist):
		a.schutzUmstellen()
	case <-a.quit:
	}
}

// schuetzeOrdner schützt Zugangsdaten, die in einem anderen Ordner im Klartext liegen geblieben sind. Wer das Programm
// einmal direkt aus der ZIP gestartet hat, hat im Benutzerordner eine zweite sc-cockpit.json (siehe adoptFrom in main.go).
// Die Dateien bleiben, wo sie sind, und behalten alle übrigen Angaben.
func schuetzeOrdner(ordner string) {
	pfad := filepath.Join(ordner, "sc-cockpit.json")
	if b, err := os.ReadFile(pfad); err == nil && len(b) < 4<<20 {
		var m map[string]json.RawMessage
		if json.Unmarshal(b, &m) == nil {
			g := map[string]string{}
			json.Unmarshal(m["geschuetzt"], &g)
			if g == nil {
				g = map[string]string{}
			}
			neu := false
			for _, name := range []string{gsSchluessel, gsPassphrase, gsDiscord} {
				var klar string
				if json.Unmarshal(m[name], &klar) != nil || klar == "" {
					continue
				}
				zu, err := schuetze(klar)
				if err != nil {
					continue
				}
				g[name], m[name], neu = zu, json.RawMessage(`""`), true
			}
			if neu {
				m["geschuetzt"], _ = json.Marshal(g)
				if aus, err := json.MarshalIndent(m, "", "  "); err == nil && schreibeVertraulich(pfad, aus) == nil {
					log.Printf("Zugangsdaten in %s geschützt abgelegt", pfad)
				}
			}
		}
	}
	pfad = filepath.Join(ordner, discordDatei)
	if t, klar := leseToken(pfad); klar {
		if ok, err := schreibeToken(pfad, t, false); ok && err == nil {
			log.Printf("Zugangsdaten in %s geschützt abgelegt", pfad)
		}
	}
}

// leseToken liest die Anmeldung bei Discord und öffnet die geschützten Werte. klar meldet, ob darin noch Klartext stand.
// Was sich nicht öffnen lässt, fehlt im Ergebnis: Discord fragt dann einmal neu nach der Zustimmung.
func leseToken(pfad string) (t dcToken, klar bool) {
	b, err := os.ReadFile(pfad)
	if err != nil || json.Unmarshal(b, &t) != nil {
		return dcToken{}, false
	}
	klar = t.Zugang != "" || t.Neu != ""
	for name, ziel := range map[string]*string{"access_token": &t.Zugang, "refresh_token": &t.Neu} {
		if g := t.Geschuetzt[name]; *ziel == "" && g != "" {
			if s, err := oeffne(g); err == nil {
				*ziel = s
			}
		}
	}
	t.Geschuetzt = nil
	return t, klar
}

// schreibeToken legt die Anmeldung bei Discord ab: geschützt, wenn es geht und klartext es nicht verbietet (Frist nach
// dem Start). geschuetzt meldet, ob das gelang. Sonst steht sie wie bisher im Klartext in der Datei.
func schreibeToken(pfad string, t dcToken, klartext bool) (geschuetzt bool, err error) {
	if !klartext {
		g := map[string]string{}
		ok := true
		for name, wert := range map[string]string{"access_token": t.Zugang, "refresh_token": t.Neu} {
			if wert == "" {
				continue
			}
			zu, err := schuetze(wert)
			if err != nil {
				ok = false
				break
			}
			g[name] = zu
		}
		if ok && len(g) > 0 {
			t.Zugang, t.Neu, t.Geschuetzt, geschuetzt = "", "", g, true
		}
	}
	b, err := json.Marshal(t)
	if err != nil {
		return false, err
	}
	return geschuetzt, schreibeVertraulich(pfad, b)
}

// schreibeVertraulich schreibt eine Datei, die Zugangsdaten enthalten kann: erst daneben, dann an ihren Platz. So bleibt
// bei einem Absturz mitten im Schreiben die alte Fassung ganz, und die Datei ist nur für das eigene Konto lesbar, auch
// wenn eine ältere Version sie mit weiteren Rechten angelegt hat.
func schreibeVertraulich(pfad string, b []byte) error {
	tmp := pfad + ".neu"
	os.Remove(tmp) // eine liegen gebliebene Fassung könnte weitere Rechte haben
	if err := os.WriteFile(tmp, b, 0o600); err == nil {
		if err = os.Rename(tmp, pfad); err == nil {
			return nil
		}
	}
	os.Remove(tmp)
	// Ausweichweg, wenn sich im Ordner nichts umbenennen lässt: direkt schreiben
	if err := os.WriteFile(pfad, b, 0o600); err != nil {
		return err
	}
	os.Chmod(pfad, 0o600)
	return nil
}
