package main

// Geschützte Ablage der Zugangsdaten (schutz.go): Die Tests laufen unter Linux mit dem Schlüssel des Geräts und unter
// Windows mit DPAPI. Ein anderes Benutzerkonto stellt fremdesKonto nach.

import (
	"encoding/json"
	"errors"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const (
	schutzGeheim   = "abcdefghijklmnopqrstuvwxyz123456" // hat die Form eines Client Secrets von Discord
	testSchluessel = "0123456789abcdef01234567"
	testPass       = "pilot-vanguard-missile"
	testZugang     = "zugang-AbC123-geheim"
	testNeu        = "erneuern-XyZ789-geheim"
)

// stand5144 ist sc-cockpit.json, wie Version 5.14.4 sie schreibt: alle Zugangsdaten im Klartext.
func stand5144(netz bool) string {
	n := "false"
	if netz {
		n = "true"
	}
	return `{
  "port": 8942,
  "netzmodus": ` + n + `,
  "schluessel": "` + testSchluessel + `",
  "passphrase": "` + testPass + `",
  "sc_ordner": "",
  "kanal": "",
  "oeffnen": "nein",
  "monitor": "auto",
  "aktionen": true,
  "gamelog": true,
  "spiel_host": "127.0.0.1",
  "spiel_port": 2942,
  "browser": "",
  "vollbild": true,
  "browser_optionen": [],
  "sprache": "de",
  "discord": true,
  "discord_id": "123456789012345678",
  "discord_geheim": "` + schutzGeheim + `",
  "discord_teilen": false,
  "update_suche": false,
  "messprotokoll": false
}`
}

const token5144 = `{"id":"123456789012345678","access_token":"` + testZugang + `","refresh_token":"` + testNeu + `","ablauf":"2027-01-05T10:00:00Z","teilen":false}`

// appIn startet ein Programm auf einem Ordner, wie main es tut, nur ohne Server und Schleifen.
func appIn(t *testing.T, dir string) *App {
	t.Helper()
	a := &App{hub: newHub(), wake: make(chan struct{}, 1), quit: make(chan struct{}), glWeck: make(chan struct{}, 1), dir: dir}
	a.loadConfig()
	a.loadItems()
	a.prof = newProfilStore(a.path("profile.json"))
	a.upd = newUpdater(a)
	a.dc = newDiscord(a)
	a.mess = newMessung(a.path("messung"))
	a.srv = newWebServer(a)
	return a
}

// dcRuf ruft die Discord-Einstellungen wie die Oberfläche am PC (oder aus dem Heimnetz).
func dcRuf(t *testing.T, a *App, local bool, body string) (int, map[string]any) {
	t.Helper()
	r := httptest.NewRequest("POST", "/api/discord", strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	rw := httptest.NewRecorder()
	(&webServer{app: a}).discord(rw, r, caller{local, "127.0.0.1"})
	var m map[string]any
	json.Unmarshal(rw.Body.Bytes(), &m)
	return rw.Code, m
}

func schreibe(t *testing.T, pfad, inhalt string) {
	t.Helper()
	if err := os.WriteFile(pfad, []byte(inhalt), 0o600); err != nil {
		t.Fatal(err)
	}
}

func lies(t *testing.T, pfad string) string {
	t.Helper()
	b, err := os.ReadFile(pfad)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

// ohneSchutz überspringt einen Test, wenn es auf diesem System keinen Schutz gibt (Linux ohne Gerätekennung).
func ohneSchutz(t *testing.T) {
	t.Helper()
	if !schutzGeht() {
		t.Skip("auf diesem System ist kein Schutz verfügbar")
	}
}

// fremdesKonto stellt bis zum Ende des Tests ein anderes Benutzerkonto nach: Was vorher geschützt wurde, geht nicht
// mehr auf. Neues lässt sich schützen und öffnen. zurueck stellt das eigene Konto vorzeitig wieder her.
func fremdesKonto(t *testing.T) (zurueck func()) {
	t.Helper()
	altS, altO := schutzRoh, oeffneRoh
	schutzRoh = func(k []byte) ([]byte, error) {
		b, err := altS(k)
		return append([]byte("F"), b...), err
	}
	oeffneRoh = func(z []byte) ([]byte, error) {
		if len(z) == 0 || z[0] != 'F' {
			return nil, errors.New("gehört einem anderen Konto")
		}
		return altO(z[1:])
	}
	zurueck = func() { schutzRoh, oeffneRoh = altS, altO }
	t.Cleanup(zurueck)
	return zurueck
}

// klartextIn nennt, welche der Zugangsdaten als Klartext in einem Dateiinhalt stehen.
func klartextIn(inhalt string) []string {
	var da []string
	for name, wert := range map[string]string{"schluessel": testSchluessel, "passphrase": testPass, "discord_geheim": schutzGeheim, "access_token": testZugang, "refresh_token": testNeu} {
		if strings.Contains(inhalt, wert) {
			da = append(da, name)
		}
	}
	return da
}

func TestSchutzHinUndZurueck(t *testing.T) {
	ohneSchutz(t)
	for _, klar := range []string{"a", testPass, "ä ö ü € 日本", strings.Repeat("x", 4000)} {
		zu, err := schuetze(klar)
		if err != nil || !strings.HasPrefix(zu, schutzArt+":") || strings.Contains(zu, klar) && len(klar) > 3 {
			t.Fatalf("schuetze(%.20q): %.40q, %v", klar, zu, err)
		}
		if auf, err := oeffne(zu); err != nil || auf != klar {
			t.Errorf("oeffne: %.20q statt %.20q, %v", auf, klar, err)
		}
		if zwei, _ := schuetze(klar); zwei == zu {
			t.Errorf("zweimal derselbe geschützte Wert für %.20q: Jeder Vorgang muss anders aussehen", klar)
		}
	}
	for _, kaputt := range []string{"", "ohne-doppelpunkt", "anderes:AAAA", schutzArt + ":", schutzArt + ":kein base64 !", schutzArt + ":AAAA"} {
		if auf, err := oeffne(kaputt); err == nil {
			t.Errorf("oeffne(%q) liefert %q ohne Fehler", kaputt, auf)
		}
	}
}

// Neue Werte stehen sofort geschützt in der Datei und sind nach dem Neustart wieder da.
func TestSchutzAblage(t *testing.T) {
	ohneSchutz(t)
	dir := t.TempDir()
	a := appIn(t, dir)
	a.cfg.Netz, a.cfg.Schluessel, a.cfg.Passphrase, a.cfg.DiscordID, a.cfg.DiscordGeheim = true, testSchluessel, testPass, "123456789012345678", schutzGeheim
	a.saveConfig()
	inhalt := lies(t, a.path("sc-cockpit.json"))
	if da := klartextIn(inhalt); len(da) > 0 {
		t.Fatalf("im Klartext in der Datei: %v\n%s", da, inhalt)
	}
	var datei struct {
		Schluessel, Passphrase string
		Geheim                 string            `json:"discord_geheim"`
		Geschuetzt             map[string]string `json:"geschuetzt"`
	}
	if err := json.Unmarshal([]byte(inhalt), &datei); err != nil {
		t.Fatal(err)
	}
	if datei.Schluessel != "" || datei.Passphrase != "" || datei.Geheim != "" || len(datei.Geschuetzt) != 3 {
		t.Errorf("Felder nicht leer oder nicht drei geschützte Werte: %+v", datei)
	}
	for name, wert := range datei.Geschuetzt {
		if !strings.HasPrefix(wert, schutzArt+":") {
			t.Errorf("%s: geschützter Wert ohne Verfahren davor: %.30q", name, wert)
		}
	}
	if a.cfg.Schluessel != testSchluessel || a.cfg.Passphrase != testPass || a.cfg.DiscordGeheim != schutzGeheim || a.cfg.Geschuetzt != nil {
		t.Errorf("das Speichern hat die Werte im Speicher verändert")
	}
	// unveränderte Werte werden nicht jedes Mal neu verschlüsselt: Die Datei bleibt gleich
	a.saveConfig()
	if lies(t, a.path("sc-cockpit.json")) != inhalt {
		t.Errorf("zweites Speichern ohne Änderung schreibt eine andere Datei")
	}
	if _, err := os.Stat(a.path("sc-cockpit.json.neu")); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("die Zwischendatei .neu ist liegen geblieben")
	}
	b := appIn(t, dir)
	if b.cfg.Schluessel != testSchluessel || b.cfg.Passphrase != testPass || b.cfg.DiscordGeheim != schutzGeheim || !b.cfg.Netz {
		t.Errorf("nach dem Neustart: Schlüssel %q, Passphrase %q, Secret %q", b.cfg.Schluessel, b.cfg.Passphrase, b.cfg.DiscordGeheim)
	}
	if st := b.schutzInfo(); st["art"] != schutzArt || st["stand"] != "geschuetzt" || len(st["unlesbar"].([]string)) != 0 {
		t.Errorf("Stand für die Optionen: %v", st)
	}
	if got := b.passphrases(); len(got) != 1 || got[0] != testPass {
		t.Errorf("Passphrase für die Telemetrie: %v", got)
	}
	// ein neuer Wert ersetzt nur seinen eigenen Eintrag
	b.cfg.Passphrase = "neue-passphrase-hier"
	b.saveConfig()
	var neu struct {
		Geschuetzt map[string]string `json:"geschuetzt"`
	}
	json.Unmarshal([]byte(lies(t, b.path("sc-cockpit.json"))), &neu)
	if neu.Geschuetzt["schluessel"] != datei.Geschuetzt["schluessel"] || neu.Geschuetzt["passphrase"] == datei.Geschuetzt["passphrase"] {
		t.Errorf("neue Passphrase: Schlüssel neu verschlüsselt oder Passphrase nicht ersetzt")
	}
	// gelöschte Werte verschwinden auch aus der Datei
	b.cfg.Passphrase, b.cfg.DiscordGeheim = "", ""
	b.saveConfig()
	neu.Geschuetzt = nil
	json.Unmarshal([]byte(lies(t, b.path("sc-cockpit.json"))), &neu)
	if len(neu.Geschuetzt) != 1 || neu.Geschuetzt["schluessel"] == "" {
		t.Errorf("nach dem Löschen stehen noch geschützte Werte in der Datei: %v", neu.Geschuetzt)
	}
}

// Umstieg von 5.14.4: Nichts geht verloren, die alte Version kann in der Frist nach dem Start noch alles lesen
// (sie übernimmt wieder, wenn das Update nicht hochkommt), danach liegt alles geschützt.
func TestSchutzUmstiegVon5144(t *testing.T) {
	ohneSchutz(t)
	dir := t.TempDir()
	schreibe(t, filepath.Join(dir, "sc-cockpit.json"), stand5144(true))
	schreibe(t, filepath.Join(dir, discordDatei), token5144)
	a := appIn(t, dir)
	if a.cfg.Schluessel != testSchluessel || a.cfg.Passphrase != testPass || a.cfg.DiscordGeheim != schutzGeheim || !a.cfg.Netz || !a.cfg.GameLog {
		t.Fatalf("Einstellungen aus 5.14.4 nicht übernommen: %+v", a.cfg)
	}
	if st := a.schutzInfo(); st["stand"] != "frist" {
		t.Errorf("Stand gleich nach dem Start: %v, erwartet „frist“", st)
	}
	// So liest 5.14.4 die Datei: nur die Klartext-Felder
	alteVersion := func() (schluessel, pass, geheim, zugang, neu string) {
		var c struct {
			Schluessel string `json:"schluessel"`
			Passphrase string `json:"passphrase"`
			Geheim     string `json:"discord_geheim"`
		}
		var tk struct {
			Zugang string `json:"access_token"`
			Neu    string `json:"refresh_token"`
		}
		json.Unmarshal([]byte(lies(t, a.path("sc-cockpit.json"))), &c)
		json.Unmarshal([]byte(lies(t, a.path(discordDatei))), &tk)
		return c.Schluessel, c.Passphrase, c.Geheim, tk.Zugang, tk.Neu
	}
	// in der Frist: speichern wie beim Start, dazu eine neue Anmeldung bei Discord und eine geänderte Einstellung
	a.saveConfig()
	tk := a.dc.ladeToken()
	if tk.Zugang != testZugang || tk.Neu != testNeu {
		t.Fatalf("Anmeldung aus 5.14.4 nicht gelesen: %+v", tk)
	}
	a.dc.merkeToken(tk)
	a.cfg.Vollbild = false
	a.saveConfig()
	if s, p, g, z, n := alteVersion(); s != testSchluessel || p != testPass || g != schutzGeheim || z != testZugang || n != testNeu {
		t.Fatalf("in der Frist kann die alte Version nicht mehr alles lesen: %q %q %q %q %q", s, p, g, z, n)
	}
	if strings.Contains(lies(t, a.path("sc-cockpit.json")), `"geschuetzt"`) {
		t.Errorf("in der Frist steht schon ein geschützter Wert in der Datei")
	}
	// Ende der Frist
	a.schutzUmstellen()
	if da := klartextIn(lies(t, a.path("sc-cockpit.json")) + lies(t, a.path(discordDatei))); len(da) > 0 {
		t.Fatalf("nach der Frist noch im Klartext: %v", da)
	}
	if st := a.schutzInfo(); st["stand"] != "geschuetzt" {
		t.Errorf("Stand nach der Frist: %v", st)
	}
	if tk := a.dc.ladeToken(); tk.Zugang != testZugang || tk.Neu != testNeu || tk.ID != "123456789012345678" || tk.Ablauf.IsZero() {
		t.Errorf("Anmeldung nach dem Umstellen: %+v", tk)
	}
	// eine neue Anmeldung wird jetzt gleich geschützt geschrieben
	a.dc.merkeToken(dcToken{ID: "1", Zugang: testZugang, Neu: testNeu, Ablauf: time.Now().Add(time.Hour)})
	if da := klartextIn(lies(t, a.path(discordDatei))); len(da) > 0 {
		t.Errorf("neue Anmeldung im Klartext: %v", da)
	}
	b := appIn(t, dir)
	if b.cfg.Schluessel != testSchluessel || b.cfg.Passphrase != testPass || b.cfg.DiscordGeheim != schutzGeheim || b.cfg.Vollbild || !b.cfg.Netz || !b.cfg.GameLog || b.cfg.DiscordID != "123456789012345678" {
		t.Errorf("nach dem Neustart: %+v", b.cfg)
	}
	if st := b.schutzInfo(); st["stand"] != "geschuetzt" {
		t.Errorf("Stand nach dem Neustart: %v", st)
	}
	if tk := b.dc.ladeToken(); tk.Zugang != testZugang || tk.ID != "1" {
		t.Errorf("Anmeldung nach dem Neustart: %+v", tk)
	}
}

// Ohne Zugangsdaten im Klartext gibt es keine Frist: Der erste Wert wird sofort geschützt.
func TestSchutzOhneFrist(t *testing.T) {
	ohneSchutz(t)
	a := appIn(t, t.TempDir())
	if st := a.schutzInfo(); st["stand"] != "geschuetzt" {
		t.Errorf("frischer Ordner: %v", st)
	}
	a.cfg.Passphrase = testPass
	a.saveConfig()
	if da := klartextIn(lies(t, a.path("sc-cockpit.json"))); len(da) > 0 {
		t.Errorf("im Klartext: %v", da)
	}
}

// Ein von Hand in die Datei geschriebener Klartext gilt, auch neben einem geschützten Wert, und wird geschützt.
func TestSchutzHandeintrag(t *testing.T) {
	ohneSchutz(t)
	dir := t.TempDir()
	a := appIn(t, dir)
	a.cfg.Passphrase, a.cfg.Schluessel = "alte-passphrase", testSchluessel
	a.saveConfig()
	var m map[string]any
	json.Unmarshal([]byte(lies(t, a.path("sc-cockpit.json"))), &m)
	m["passphrase"] = testPass
	neu, _ := json.Marshal(m)
	schreibe(t, a.path("sc-cockpit.json"), string(neu))
	b := appIn(t, dir)
	if b.cfg.Passphrase != testPass || b.cfg.Schluessel != testSchluessel {
		t.Fatalf("Handeintrag: Passphrase %q, Schlüssel %q", b.cfg.Passphrase, b.cfg.Schluessel)
	}
	b.saveConfig() // Frist: der Handeintrag bleibt noch stehen, der Schlüssel bleibt geschützt
	if da := klartextIn(lies(t, b.path("sc-cockpit.json"))); len(da) != 1 || da[0] != "passphrase" {
		t.Errorf("in der Frist im Klartext: %v, erwartet nur die Passphrase", da)
	}
	b.schutzUmstellen()
	if da := klartextIn(lies(t, b.path("sc-cockpit.json"))); len(da) > 0 {
		t.Errorf("nach der Frist im Klartext: %v", da)
	}
	if c := appIn(t, dir); c.cfg.Passphrase != testPass || c.cfg.Schluessel != testSchluessel {
		t.Errorf("nach dem Neustart: Passphrase %q, Schlüssel %q", c.cfg.Passphrase, c.cfg.Schluessel)
	}
}

// Anderes Benutzerkonto oder anderes Gerät: Niemand sperrt sich aus. Das Programm läuft wie frisch eingerichtet,
// und was es nicht lesen konnte, bleibt in der Datei stehen, bis es ersetzt wird.
func TestSchutzFremdesKonto(t *testing.T) {
	ohneSchutz(t)
	dir := t.TempDir()
	a := appIn(t, dir)
	a.cfg.Netz, a.cfg.Schluessel, a.cfg.Passphrase = true, testSchluessel, testPass
	a.cfg.Discord, a.cfg.DiscordID, a.cfg.DiscordGeheim = true, "123456789012345678", schutzGeheim
	a.saveConfig()
	a.dc.merkeToken(dcToken{ID: "123456789012345678", Zugang: testZugang, Neu: testNeu, Ablauf: time.Now().Add(time.Hour)})
	vorher := lies(t, a.path("sc-cockpit.json"))
	tokenVorher := lies(t, a.path(discordDatei))

	zurueck := fremdesKonto(t)
	b := appIn(t, dir)
	if b.cfg.Passphrase != "" || b.cfg.DiscordGeheim != "" {
		t.Fatalf("fremdes Konto liest Passphrase %q oder Secret %q", b.cfg.Passphrase, b.cfg.DiscordGeheim)
	}
	if !b.cfg.Netz || len(b.cfg.Schluessel) != 24 || b.cfg.Schluessel == testSchluessel {
		t.Fatalf("Netzmodus an und Schlüssel unlesbar: erwartet ein neuer Schlüssel, ist %q (Netz %v)", b.cfg.Schluessel, b.cfg.Netz)
	}
	if b.cfg.DiscordID != "123456789012345678" || !b.cfg.Discord {
		t.Errorf("was kein Geheimnis ist, muss bleiben: ID %q, Discord %v", b.cfg.DiscordID, b.cfg.Discord)
	}
	st := b.schutzInfo()
	if u := strings.Join(st["unlesbar"].([]string), ","); u != "schluessel,passphrase,discord_geheim" {
		t.Errorf("unlesbar gemeldet: %q", u)
	}
	if !b.schutzUnlesbar(gsDiscord) || !b.schutzUnlesbar(gsPassphrase) || b.schutzUnlesbar(gsSchluessel) {
		t.Errorf("verwahrt: Secret %v, Passphrase %v, Schlüssel %v", b.schutzUnlesbar(gsDiscord), b.schutzUnlesbar(gsPassphrase), b.schutzUnlesbar(gsSchluessel))
	}
	if tk := b.dc.ladeToken(); tk.Zugang != "" || tk.Neu != "" {
		t.Errorf("fremdes Konto liest die Anmeldung bei Discord: %+v", tk)
	}
	if lies(t, b.path(discordDatei)) != tokenVorher {
		t.Errorf("die Anmeldung wurde verändert, obwohl nichts Neues gespeichert wurde")
	}
	b.saveConfig()
	var alt, neu struct {
		Geschuetzt map[string]string `json:"geschuetzt"`
	}
	json.Unmarshal([]byte(vorher), &alt)
	json.Unmarshal([]byte(lies(t, b.path("sc-cockpit.json"))), &neu)
	if neu.Geschuetzt["passphrase"] != alt.Geschuetzt["passphrase"] || neu.Geschuetzt["discord_geheim"] != alt.Geschuetzt["discord_geheim"] {
		t.Errorf("unlesbare Werte wurden nicht unverändert mitgeführt")
	}
	if neu.Geschuetzt["schluessel"] == alt.Geschuetzt["schluessel"] || neu.Geschuetzt["schluessel"] == "" {
		t.Errorf("der neue Netzschlüssel steht nicht in der Datei")
	}
	// Tablet mit dem alten Schlüssel wird abgewiesen und erfährt, was zu tun ist. Mit dem neuen kommt es herein.
	const tablet, host = "192.168.1.50:50000", "192.168.1.10:8942"
	if w := call(b, "GET", "/api/info", tablet, host, map[string]string{"Cookie": "sck=" + testSchluessel, "Accept-Language": "de"}, ""); w.Code != 403 || !strings.Contains(w.Body.String(), "Tablet verbinden") {
		t.Errorf("alter Schlüssel: %d %s", w.Code, w.Body.String())
	}
	if w := call(b, "GET", "/api/info", tablet, host, map[string]string{"Cookie": "sck=" + b.cfg.Schluessel}, ""); w.Code != 200 {
		t.Errorf("neuer Schlüssel: %d", w.Code)
	}
	// Die Passphrase von Hand eintragen ersetzt den unlesbaren Wert, Discord neu einrichten auch
	hdr := map[string]string{"Content-Type": "application/json"}
	if body := call(b, "POST", "/api/passphrase", "127.0.0.1:5", "127.0.0.1:8942", hdr, `{"p":"neu-von-hand"}`).Body.String(); !strings.Contains(body, `"ok":true`) {
		t.Fatalf("Passphrase eintragen: %s", body)
	}
	if code, m := dcRuf(t, b, true, `{"tu":"speichern","id":"123456789012345678","geheim":"`+schutzGeheim+`"}`); code != 200 || m["ok"] != true {
		t.Fatalf("Discord neu einrichten: %d %v", code, m)
	}
	if u := b.schutzInfo()["unlesbar"].([]string); len(u) != 1 || u[0] != "schluessel" {
		t.Errorf("nach dem Ersetzen noch als unlesbar gemeldet: %v (der neu erzeugte Schlüssel bleibt bis zum Neustart genannt)", u)
	}
	c := appIn(t, dir) // dasselbe fremde Konto, zweiter Start
	if c.cfg.Passphrase != "neu-von-hand" || c.cfg.DiscordGeheim != schutzGeheim || c.cfg.Schluessel != b.cfg.Schluessel {
		t.Errorf("zweiter Start im fremden Konto: %q %q %q", c.cfg.Passphrase, c.cfg.DiscordGeheim, c.cfg.Schluessel)
	}
	if u := c.schutzInfo()["unlesbar"].([]string); len(u) != 0 {
		t.Errorf("zweiter Start: noch unlesbar gemeldet: %v", u)
	}

	// Zurück im eigenen Konto, nachdem das fremde nichts ersetzt hat: Mitgeführte Werte sind wieder lesbar.
	schreibe(t, filepath.Join(dir, "sc-cockpit.json"), vorher)
	d := appIn(t, dir) // noch fremd
	d.saveConfig()
	zurueck()
	e := appIn(t, dir)
	if e.cfg.Passphrase != testPass || e.cfg.DiscordGeheim != schutzGeheim {
		t.Errorf("zurück im eigenen Konto: Passphrase %q, Secret %q", e.cfg.Passphrase, e.cfg.DiscordGeheim)
	}
	if tk := e.dc.ladeToken(); tk.Zugang != testZugang {
		t.Errorf("zurück im eigenen Konto: Anmeldung %+v", tk)
	}
}

// Netzmodus aus und Schlüssel unlesbar: nichts erzeugen, den alten Wert stehen lassen. Erst das Einschalten bringt einen neuen.
func TestSchutzFremdesKontoNetzAus(t *testing.T) {
	ohneSchutz(t)
	dir := t.TempDir()
	a := appIn(t, dir)
	a.cfg.Schluessel = testSchluessel
	a.saveConfig()
	fremdesKonto(t)
	b := appIn(t, dir)
	if b.cfg.Schluessel != "" || !b.schutzUnlesbar(gsSchluessel) {
		t.Fatalf("Schlüssel %q, verwahrt %v", b.cfg.Schluessel, b.schutzUnlesbar(gsSchluessel))
	}
	if u := b.schutzInfo()["unlesbar"].([]string); len(u) != 1 || u[0] != "schluessel" {
		t.Errorf("unlesbar: %v", u)
	}
	hdr := map[string]string{"Content-Type": "application/json"}
	if w := call(b, "POST", "/api/einstellungen", "127.0.0.1:5", "127.0.0.1:8942", hdr, `{"netz":true,"bestaetigt":true}`); w.Code != 200 {
		t.Fatalf("Netzmodus einschalten: %d %s", w.Code, w.Body.String())
	}
	if len(b.conf().Schluessel) != 24 || b.schutzUnlesbar(gsSchluessel) {
		t.Errorf("nach dem Einschalten: Schlüssel %q, verwahrt %v", b.conf().Schluessel, b.schutzUnlesbar(gsSchluessel))
	}
}

// „Zugang löschen“ bei Discord nimmt auch ein Secret mit, das hier nicht lesbar war. Eine leere Passphrase ebenso.
func TestSchutzVergessen(t *testing.T) {
	ohneSchutz(t)
	dir := t.TempDir()
	a := appIn(t, dir)
	a.cfg.Passphrase, a.cfg.DiscordID, a.cfg.DiscordGeheim = testPass, "123456789012345678", schutzGeheim
	a.saveConfig()
	a.dc.merkeToken(dcToken{ID: "1", Zugang: testZugang, Neu: testNeu})
	fremdesKonto(t)
	b := appIn(t, dir)
	if code, m := dcRuf(t, b, true, `{"tu":"vergessen"}`); code != 200 || m["ok"] != true {
		t.Fatalf("vergessen: %d %v", code, m)
	}
	hdr := map[string]string{"Content-Type": "application/json"}
	if body := call(b, "POST", "/api/passphrase", "127.0.0.1:5", "127.0.0.1:8942", hdr, `{"p":""}`).Body.String(); !strings.Contains(body, `"ok":true`) {
		t.Fatalf("Passphrase leeren: %s", body)
	}
	if inhalt := lies(t, b.path("sc-cockpit.json")); strings.Contains(inhalt, `"geschuetzt"`) {
		t.Errorf("gelöschte Werte stehen noch geschützt in der Datei:\n%s", inhalt)
	}
	if _, err := os.Stat(b.path(discordDatei)); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("die Anmeldung bei Discord liegt noch da")
	}
}

// Kein Schutz verfügbar: alles wie bis 5.14.4, im Klartext, und nichts geht verloren.
func TestSchutzNichtVerfuegbar(t *testing.T) {
	altS := schutzRoh
	schutzRoh = func([]byte) ([]byte, error) { return nil, errors.New("hier gibt es keinen Schutz") }
	t.Cleanup(func() { schutzRoh = altS })
	dir := t.TempDir()
	a := appIn(t, dir)
	a.cfg.Netz, a.cfg.Schluessel, a.cfg.Passphrase, a.cfg.DiscordGeheim = true, testSchluessel, testPass, schutzGeheim
	a.saveConfig()
	a.dc.merkeToken(dcToken{ID: "1", Zugang: testZugang, Neu: testNeu})
	if da := klartextIn(lies(t, a.path("sc-cockpit.json")) + lies(t, a.path(discordDatei))); len(da) != 5 {
		t.Errorf("ohne Schutz müssen alle fünf Werte im Klartext stehen, es sind: %v", da)
	}
	if st := a.schutzInfo(); st["art"] != "" || st["stand"] != "offen" {
		t.Errorf("Stand ohne Schutz: %v", st)
	}
	a.schutzUmstellen()
	b := appIn(t, dir)
	if b.cfg.Schluessel != testSchluessel || b.cfg.Passphrase != testPass || b.cfg.DiscordGeheim != schutzGeheim {
		t.Errorf("ohne Schutz nach dem Neustart: %+v", b.cfg)
	}
	if tk := b.dc.ladeToken(); tk.Zugang != testZugang || tk.Neu != testNeu {
		t.Errorf("ohne Schutz: Anmeldung %+v", tk)
	}
}

// Der Schutz fällt später aus (war beim Schreiben da): Die geschützten Werte bleiben stehen, neue kommen im Klartext dazu.
func TestSchutzFaelltAus(t *testing.T) {
	ohneSchutz(t)
	dir := t.TempDir()
	a := appIn(t, dir)
	a.cfg.Passphrase, a.cfg.DiscordGeheim = testPass, schutzGeheim
	a.saveConfig()
	vorher := lies(t, a.path("sc-cockpit.json"))
	altS, altO := schutzRoh, oeffneRoh
	schutzRoh = func([]byte) ([]byte, error) { return nil, errors.New("aus") }
	oeffneRoh = func([]byte) ([]byte, error) { return nil, errors.New("aus") }
	b := appIn(t, dir)
	b.cfg.Passphrase = "neu-ohne-schutz"
	b.saveConfig()
	schutzRoh, oeffneRoh = altS, altO
	var alt, neu struct {
		Passphrase string            `json:"passphrase"`
		Geschuetzt map[string]string `json:"geschuetzt"`
	}
	json.Unmarshal([]byte(vorher), &alt)
	json.Unmarshal([]byte(lies(t, b.path("sc-cockpit.json"))), &neu)
	if neu.Passphrase != "neu-ohne-schutz" || neu.Geschuetzt["passphrase"] != "" || neu.Geschuetzt["discord_geheim"] != alt.Geschuetzt["discord_geheim"] {
		t.Errorf("Ausfall des Schutzes: Passphrase %q, geschützt %v", neu.Passphrase, neu.Geschuetzt)
	}
	c := appIn(t, dir) // Schutz wieder da
	if c.cfg.Passphrase != "neu-ohne-schutz" || c.cfg.DiscordGeheim != schutzGeheim {
		t.Errorf("Schutz wieder da: Passphrase %q, Secret %q", c.cfg.Passphrase, c.cfg.DiscordGeheim)
	}
}

// Einstellungen in einem zweiten Ordner (Benutzerordner aus der Zeit, als das Programm aus der ZIP lief): Zugangsdaten
// werden an Ort und Stelle geschützt, alles Übrige bleibt, auch Angaben, die das Programm nicht kennt.
func TestSchutzZweiterOrdner(t *testing.T) {
	ohneSchutz(t)
	zweit, dir := t.TempDir(), t.TempDir()
	var m map[string]any
	json.Unmarshal([]byte(stand5144(true)), &m)
	m["eigene_angabe"] = map[string]any{"bleibt": []any{1.0, "zwei"}}
	alt, _ := json.Marshal(m)
	schreibe(t, filepath.Join(zweit, "sc-cockpit.json"), string(alt))
	schreibe(t, filepath.Join(zweit, discordDatei), token5144)
	a := appIn(t, dir)
	a.schutz.zweit = zweit
	a.schutzUmstellen()
	inhalt := lies(t, filepath.Join(zweit, "sc-cockpit.json"))
	if da := klartextIn(inhalt + lies(t, filepath.Join(zweit, discordDatei))); len(da) > 0 {
		t.Fatalf("im zweiten Ordner noch im Klartext: %v", da)
	}
	var n map[string]any
	if err := json.Unmarshal([]byte(inhalt), &n); err != nil {
		t.Fatal(err)
	}
	g, _ := n["geschuetzt"].(map[string]any)
	delete(n, "geschuetzt")
	for _, name := range []string{"schluessel", "passphrase", "discord_geheim"} {
		if n[name] != "" || g[name] == nil {
			t.Errorf("%s: Feld %q, geschützt %v", name, n[name], g[name] != nil)
		}
		delete(n, name)
		delete(m, name)
	}
	gleich, _ := json.Marshal(n)
	soll, _ := json.Marshal(m)
	if string(gleich) != string(soll) {
		t.Errorf("die übrigen Angaben haben sich geändert:\n%s\n%s", gleich, soll)
	}
	b := appIn(t, zweit) // das Programm, wieder aus der ZIP gestartet, liest dort alles
	if b.cfg.Schluessel != testSchluessel || b.cfg.Passphrase != testPass || b.cfg.DiscordGeheim != schutzGeheim {
		t.Errorf("zweiter Ordner nach dem Schützen: %+v", b.cfg)
	}
	if tk := b.dc.ladeToken(); tk.Zugang != testZugang || tk.Neu != testNeu {
		t.Errorf("zweiter Ordner: Anmeldung %+v", tk)
	}
	// ein zweiter Lauf ändert nichts mehr
	schuetzeOrdner(zweit)
	if lies(t, filepath.Join(zweit, "sc-cockpit.json")) != inhalt {
		t.Errorf("zweiter Lauf hat die Datei noch einmal geändert")
	}
	// ohne Dateien, mit kaputter Datei: kein Absturz, nichts angelegt
	leer := t.TempDir()
	schuetzeOrdner(leer)
	schreibe(t, filepath.Join(leer, "sc-cockpit.json"), `{"schluessel": kaputt`)
	schuetzeOrdner(leer)
	if lies(t, filepath.Join(leer, "sc-cockpit.json")) != `{"schluessel": kaputt` {
		t.Errorf("eine unlesbare Datei wurde verändert")
	}
	if _, err := os.Stat(filepath.Join(leer, discordDatei)); !errors.Is(err, os.ErrNotExist) {
		t.Errorf("im leeren Ordner wurde eine Anmeldung angelegt")
	}
}

// Die Frist läuft von selbst ab. Endet das Programm vorher, bleibt der Klartext bis zum nächsten Start.
func TestSchutzFristLaeuftAb(t *testing.T) {
	ohneSchutz(t)
	alt := schutzFrist
	t.Cleanup(func() { schutzFrist = alt })
	dir := t.TempDir()
	schreibe(t, filepath.Join(dir, "sc-cockpit.json"), stand5144(false))
	schutzFrist = time.Hour
	a := appIn(t, dir)
	a.saveConfig()
	fertig := make(chan struct{})
	go func() { a.schutzNachStart(); close(fertig) }()
	close(a.quit)
	<-fertig
	if da := klartextIn(lies(t, a.path("sc-cockpit.json"))); len(da) != 3 {
		t.Fatalf("Programmende vor Ablauf der Frist: im Klartext %v, erwartet alle drei", da)
	}
	schutzFrist = 30 * time.Millisecond
	b := appIn(t, dir)
	b.saveConfig()
	b.schutzNachStart()
	if da := klartextIn(lies(t, b.path("sc-cockpit.json"))); len(da) != 0 {
		t.Errorf("nach Ablauf der Frist im Klartext: %v", da)
	}
}

// Das Feld im Discord-Fenster sagt, warum neu eingerichtet werden muss.
func TestSchutzDiscordGrund(t *testing.T) {
	ohneSchutz(t)
	dir := t.TempDir()
	a := appIn(t, dir)
	a.cfg.Discord, a.cfg.DiscordID, a.cfg.DiscordGeheim = true, "123456789012345678", schutzGeheim
	a.saveConfig()
	fremdesKonto(t)
	b := appIn(t, dir)
	go b.dc.schleife()
	defer close(b.quit)
	var st dcStand
	for i := 0; i < 200 && st.Phase != "einrichten"; i++ {
		time.Sleep(10 * time.Millisecond)
		b.dc.mu.Lock()
		st = b.dc.st
		b.dc.mu.Unlock()
	}
	if st.Phase != "einrichten" || !strings.Contains(st.Grund, "nicht lesbar") {
		t.Errorf("Phase %q, Grund %q", st.Phase, st.Grund)
	}
}
