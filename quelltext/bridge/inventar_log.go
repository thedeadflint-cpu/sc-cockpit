package main

// Inventar: was die Game.log beisteuert. Das Format ist nicht dokumentiert und kann sich mit jedem Patch ändern.
// Zeilen, Stand Dezember 2026 (Star Citizen 5.0):
//
//	<…> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: NAME: " [n] to queue. …
//	<…> [Notice] <Vehicle Control Flow> CVehicleMovementBase::SetDriver: Local client node [..] requesting control token for 'KLASSE_ID' [ID] …
//	<…> [Notice] <Vehicle Destroyed> Vehicle 'KLASSE_ID' [ID] class 'KLASSE' (owner player [PID], driver [PID]) destroyed: reason [R] level [a] -> [b] …
//	<…> [VEHICLE SPAWN] Vehicle Destroyed (KLASSE_ID). Killed by (NAME). Reason: R
//	<…> [Notice] <Player Inventory Request Complete> Request[n] for 'NAME' [PID] …
//	… gamerules="SC_Default" …
//
// Die Meldung zum Blueprint schreibt das Spiel in der eingestellten Sprache. Deshalb kennt das Programm die Texte
// der verbreiteten Sprachdateien und liest zusätzlich den aus der Sprachdatei, die beim Spieler installiert ist.

import (
	"bufio"
	"bytes"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

type planPhrase struct{ vor, nach string } // Text vor und nach dem Namen

const planSchluessel = "crafting_hud_notification_received_blueprint" // Schlüssel in der Sprachdatei global.ini

// planPhrasenFest: Englisch (Spiel), Deutsch, Französisch, Italienisch, Portugiesisch, Koreanisch (Community-Dateien).
func planPhrasenFest() []planPhrase {
	var out []planPhrase
	for _, v := range []string{"Received Blueprint: %s", "Bauplan erhalten: %s", "Plan Reçu : %s", "Progetto Ricevuto: %s", "Blueprint Recebido: %s", "획득한 설계도: %s"} {
		if p, ok := phraseAus(v); ok {
			out = append(out, p)
		}
	}
	return out
}

// phraseAus zerlegt eine Vorlage wie „Bauplan erhalten: %s“. Zu kurze Vorlagen gelten nicht: sie träfen jede Meldung.
func phraseAus(vorlage string) (planPhrase, bool) {
	i := strings.Index(vorlage, "%s")
	if i < 0 {
		return planPhrase{}, false
	}
	p := planPhrase{strings.TrimSpace(vorlage[:i]), strings.TrimSpace(vorlage[i+2:])}
	p.nach = strings.TrimSpace(strings.TrimSuffix(p.nach, ":"))
	if utf8.RuneCountInString(p.vor)+utf8.RuneCountInString(p.nach) < 4 || strings.Contains(p.vor+p.nach, "%") {
		return planPhrase{}, false
	}
	return p, true
}

// sprachPhrasen liest den Meldungstext aus den Sprachdateien, die im Kanalordner installiert sind
// (data/Localization/<Sprache>/global.ini). Ohne solche Dateien schreibt das Spiel englisch.
func sprachPhrasen(kanalDir string) []planPhrase {
	loc := ciPath(kanalDir, "data", "Localization")
	if loc == "" {
		return nil
	}
	entries, err := os.ReadDir(loc)
	if err != nil {
		return nil
	}
	var out []planPhrase
	for _, e := range entries {
		if p := ciPath(filepath.Join(loc, e.Name()), "global.ini"); p != "" && len(out) < 8 {
			if ph, ok := phraseAusDatei(p); ok {
				out = append(out, ph)
			}
		}
	}
	return out
}

func phraseAusDatei(path string) (planPhrase, bool) {
	f, err := os.Open(path)
	if err != nil {
		return planPhrase{}, false
	}
	defer f.Close()
	if st, err := f.Stat(); err != nil || !st.Mode().IsRegular() || st.Size() > 64<<20 {
		return planPhrase{}, false
	}
	key := []byte(planSchluessel)
	r := bufio.NewReaderSize(f, 256<<10)
	for {
		line, err := r.ReadSlice('\n')
		for err == bufio.ErrBufferFull {
			line = nil
			_, err = r.ReadSlice('\n')
		}
		line = bytes.TrimPrefix(line, []byte("\xef\xbb\xbf"))
		if len(line) > len(key) && bytes.EqualFold(line[:len(key)], key) {
			rest := line[len(key):] // „,P=Text“ oder „=Text“
			if i := bytes.IndexByte(rest, '='); i >= 0 && (i == 0 || rest[0] == ',') && utf8.Valid(rest) {
				return phraseAus(strings.TrimSpace(string(rest[i+1:])))
			}
		}
		if err != nil {
			return planPhrase{}, false
		}
	}
}

var rxMeldung = regexp.MustCompile(`<SHUDEvent_OnNotification> Added notification "(.*)" \[\d+\] to queue`)

const meldungAnfang = `Added notification "`

// planName liest den Namen aus einer Zeile der Game.log. Leer, wenn die Zeile keinen Blueprint meldet.
// Nur die Zeile „Added notification … to queue“ zählt: weitere Zeilen wiederholen dieselbe Meldung.
func planName(line string, phrasen []planPhrase) string {
	if !strings.Contains(line, meldungAnfang) {
		return ""
	}
	m := rxMeldung.FindStringSubmatch(line)
	if m == nil {
		return ""
	}
	// Die Meldung hat die Form „Titel: Text“, der Text ist hier leer. Der Name kann selbst Anführungszeichen enthalten.
	text := strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(m[1]), ":"))
	for _, p := range phrasen {
		if len(text) <= len(p.vor)+len(p.nach) || !strings.HasPrefix(text, p.vor) || !strings.HasSuffix(text, p.nach) {
			continue
		}
		name := strings.TrimSpace(text[len(p.vor) : len(text)-len(p.nach)])
		if name = strings.TrimSpace(strings.TrimSuffix(name, ":")); name != "" {
			return kurzText(strings.Join(strings.Fields(name), " "), 120)
		}
	}
	return ""
}

// zeilenZeit nennt die Uhrzeit einer Zeile; fehlt sie, gilt der Ersatz.
func zeilenZeit(line string, sonst time.Time) time.Time {
	if m := rxTime.FindStringSubmatch(line); m != nil {
		if t, err := time.Parse("2006-01-02T15:04:05", m[1]); err == nil {
			return t
		}
	}
	return sonst
}

// logDatei nennt die gelesene Datei. Der Ordner darüber ist der Spielkanal, daneben liegen die alten Protokolle.
func (iv *inventar) logDatei(path string) {
	if iv == nil {
		return
	}
	dir := filepath.Dir(path)
	k := strings.ToUpper(filepath.Base(dir))
	if k == "" || k == "." || k == string(filepath.Separator) {
		k = "LIVE"
	}
	phrasen := append(planPhrasenFest(), sprachPhrasen(dir)...)
	iv.mu.Lock()
	iv.logDir, iv.logDa, iv.phrasen = dir, false, phrasen
	iv.schiffID, iv.ich, iv.logName, iv.regeln, iv.griff = map[string]string{}, "", "", "", steuerGriff{}
	iv.leseT, iv.leseN = 0, 0
	if k != iv.kanal {
		iv.kanal, iv.sitz = k, 0
		iv.sessSeit = iv.jetzt()
		iv.melde()
	}
	iv.erbe(iv.buch()) // vor der ersten Zeile: was die Datei über diese Schiffe weiß, soll ankommen
	iv.mu.Unlock()
	iv.leseAlte()
}

// logAus: Das Lesen der Game.log wurde ausgeschaltet. Die Anzeigen erfahren es sofort, und ein laufendes Lesen der alten
// Protokolle hört von selbst auf (lesenAus).
func (iv *inventar) logAus() {
	if iv == nil {
		return
	}
	iv.mu.Lock()
	iv.logDa = false
	iv.melde()
	iv.mu.Unlock()
}

// lesenAus meldet, dass keine Protokolldatei mehr gelesen werden darf: Das Programm endet, oder der Schalter ist aus.
func (iv *inventar) lesenAus() bool { return iv.ende() || !iv.logAn() }

// logPause: am Ende der Datei angekommen.
func (iv *inventar) logPause() {
	if iv == nil {
		return
	}
	iv.mu.Lock()
	iv.logDa = true
	iv.mu.Unlock()
}

var (
	rxKaputt     = regexp.MustCompile(`<Vehicle Destroyed> Vehicle '[^']*' \[(\d+)\] class '([^']+)' \(owner player \[(\d*)\], driver \[\d*\]\) destroyed: reason \[([^\]]*)\] level \[\d+\] -> \[(\d+)\]`)
	rxKaputtKurz = regexp.MustCompile(`\[VEHICLE SPAWN\] Vehicle Destroyed \(([^)]+)_(\d+)\)\. Killed by \([^)]*\)\. Reason: (\w+)`)
	rxIch        = regexp.MustCompile(`<Player Inventory Request Complete> Request\[\d+\] for '([^']+)' \[(\d+)\]`)
	rxLoginName  = regexp.MustCompile(`<AccountLoginCharacterStatus_Character> Character: .*? name (\S+) - state`)
	rxRegeln     = regexp.MustCompile(`gamerules="([^"]*)"`)
)

// schonGelesen meldet, ob eine Fahrzeug-Zeile schon in einem früheren Lauf ausgewertet wurde, und merkt sie sonst
// als ausgewertet vor. Mehrere Zeilen tragen oft dieselbe Zeit, darum zählt auch die Reihenfolge. Aufruf mit Sperre.
func (iv *inventar) schonGelesen(b *invBuch, t int64) bool {
	if b.Log.T > iv.jetzt().Add(24*time.Hour).UnixMilli() { // die Uhr des PCs ging einmal vor: sonst zählte lange keine Zeile mehr
		b.Log = logMarke{}
	}
	if t != iv.leseT {
		iv.leseT, iv.leseN = t, 0
	}
	iv.leseN++
	if t < b.Log.T || t == b.Log.T && iv.leseN <= b.Log.N {
		return true
	}
	b.Log = logMarke{t, iv.leseN}
	iv.vormerken()
	return false
}

// logZeile wertet eine Zeile aus. Die Vorprüfung hält die Kosten klein: fast alle Zeilen fallen sofort heraus.
func (iv *inventar) logZeile(line string) {
	if iv == nil {
		return
	}
	art := ""
	switch {
	case strings.Contains(line, meldungAnfang):
		art = "plan"
	case strings.Contains(line, "<Vehicle Control Flow>") && strings.Contains(line, "Local client node"):
		art = "sitz"
	case strings.Contains(line, "Vehicle Destroyed"):
		art = "kaputt"
	case strings.Contains(line, `gamerules="`):
		art = "regeln"
	case strings.Contains(line, "<Player Inventory Request Complete>"):
		art = "ich"
	case strings.Contains(line, "<AccountLoginCharacterStatus_Character>"):
		art = "name"
	default:
		return
	}
	spieler := ""
	if art == "ich" && iv.app != nil && iv.app.hub != nil {
		spieler = iv.app.hub.playerName() // vor der eigenen Sperre geholt
	}
	iv.mu.Lock()
	defer iv.mu.Unlock()
	now := iv.jetzt()
	lt := zeilenZeit(line, now.UTC())
	t := lt.UnixMilli()
	arena := strings.HasPrefix(iv.regeln, "EA_") // Arena Commander: dort zerstörte Schiffe fehlen im Universum nicht
	switch art {
	case "plan":
		if name := planName(line, iv.phrasen); name != "" && iv.planGemeldet(iv.buch(), name, t) {
			iv.touch()
		}
	case "regeln":
		if m := rxRegeln.FindStringSubmatch(line); m != nil {
			iv.regeln = m[1]
		}
	case "name":
		if m := rxLoginName.FindStringSubmatch(line); m != nil {
			iv.logName = m[1]
		}
	case "ich":
		if m := rxIch.FindStringSubmatch(line); m != nil {
			if iv.logName != "" {
				spieler = iv.logName
			}
			if spieler == "" || strings.EqualFold(spieler, m[1]) {
				iv.ich = m[2]
			}
		}
	case "sitz":
		m := rxSchiff.FindStringSubmatch(line)
		if m == nil {
			return
		}
		id, cls := m[2], strings.TrimSuffix(m[1], "_"+m[2])
		iv.schiffID[id] = cls
		if arena || strings.Contains(line, "ClearDriver") || strings.Contains(line, "releasing") {
			return
		}
		iv.griff = steuerGriff{cls, id, t}
		b := iv.buch()
		if iv.schonGelesen(b, t) {
			return
		}
		// Neue Einträge legt nur die Telemetrie an. Hier geht es darum, ob ein gemerkter Ort noch stimmt.
		s := b.schiffKlasse(cls)
		if s == nil {
			return
		}
		live := now.Sub(iv.lastFrame) < 30*time.Second && now.Sub(lt) < 2*time.Minute
		switch {
		case !live && t > s.T+60000 && t > s.Seit+60000:
			// Dieser Flug lief ohne das Programm oder ohne Telemetrie: wo das Schiff danach blieb, ist unbekannt.
			s.Seit, s.T, s.Ort, s.Stand, s.EID = t, t, nil, "", id
			s.Kaputt, s.Stufe, s.Grund = 0, 0, ""
			iv.touch()
		case s.EID != id && abs64(t-s.Seit) < 60000:
			s.EID = id
			iv.vormerken()
		}
	case "kaputt":
		if arena {
			return
		}
		var id, cls, eigner, grund string
		stufe := 2
		if m := rxKaputt.FindStringSubmatch(line); m != nil {
			id, cls, eigner, grund = m[1], m[2], m[3], m[4]
			if n, _ := strconv.Atoi(m[5]); n < 2 {
				stufe = 1
			}
		} else if m := rxKaputtKurz.FindStringSubmatch(line); m != nil {
			cls, id, grund = m[1], m[2], m[3]
		} else {
			return
		}
		if grund == "GameRules" { // der Server räumt ein verlassenes Schiff weg: kein Verlust
			return
		}
		b := iv.buch()
		if iv.schonGelesen(b, t) {
			return
		}
		var s *flottenSchiff
		for _, x := range b.Schiffe {
			if x.EID != "" && x.EID == id {
				s = x
				break
			}
		}
		meins := iv.ich != "" && eigner == iv.ich
		if s == nil && (meins || iv.schiffID[id] != "") {
			s = b.schiffKlasse(cls)
			// Ein eigenes Schiff, das nie mit laufendem Programm geflogen wurde: aufnehmen, sein Ort ist unbekannt.
			if s == nil && meins && iv.regeln == "SC_Default" && t > b.SchiffWeg[strings.ToLower(cls)] {
				s = b.neuesSchiff(cls, iv.nameFuer(cls))
				s.T = t
			}
		}
		if s == nil || t < s.Seit-5000 || t < s.Kaputt || t == s.Kaputt && stufe <= s.Stufe {
			return // unbekannt, danach wieder geflogen oder schon vermerkt
		}
		s.Kaputt, s.Stufe, s.Grund = t, stufe, kurzText(grund, 40)
		iv.touch()
	}
}

// ---------------------------------------------------------------- Alte Protokolle (logbackups)

// leseAlte stößt das Lesen der alten Protokolle an. Jede Datei wird nur einmal gelesen, gemerkt mit Größe und Datum.
func (iv *inventar) leseAlte() {
	iv.mu.Lock()
	if iv.logDir == "" || !iv.logAn() {
		iv.mu.Unlock()
		return
	}
	if iv.scanLauf {
		iv.scanWieder = true // etwa nach einem Kanalwechsel: danach noch einmal nachsehen
		iv.mu.Unlock()
		return
	}
	iv.scanLauf = true
	iv.mu.Unlock()
	lauf := func() {
		for {
			iv.scanne()
			iv.mu.Lock()
			if !iv.scanWieder || iv.lesenAus() {
				iv.scanLauf, iv.scanWieder = false, false
				iv.mu.Unlock()
				return
			}
			iv.scanWieder = false
			iv.mu.Unlock()
		}
	}
	if iv.gleich {
		lauf()
	} else {
		go lauf()
	}
}

type altDatei struct {
	name, path string
	groesse    int64
	zeit       time.Time
	laufend    bool
}

func (iv *inventar) scanne() {
	iv.mu.Lock()
	kanal, dir, phrasen, voll := iv.kanal, iv.logDir, iv.phrasen, iv.scanVoll
	iv.scanVoll = false
	iv.mu.Unlock()
	// Das Verzeichnis kann Hunderte Dateien enthalten: ohne Sperre lesen, damit die Datenpakete des Spiels nicht warten.
	var alle []altDatei
	gelistet := false
	if lb := ciPath(dir, "logbackups"); lb != "" {
		if entries, err := os.ReadDir(lb); err == nil {
			gelistet = true
			for _, e := range entries {
				st, err := e.Info()
				if err != nil || !st.Mode().IsRegular() || !strings.EqualFold(filepath.Ext(e.Name()), ".log") {
					continue
				}
				alle = append(alle, altDatei{name: e.Name(), path: filepath.Join(lb, e.Name()), groesse: st.Size(), zeit: st.ModTime()})
			}
		}
	}
	sort.Slice(alle, func(i, j int) bool { return alle[i].zeit.Before(alle[j].zeit) }) // die ältesten zuerst
	iv.mu.Lock()
	b := iv.buchVon(kanal)
	var offen []altDatei
	da := map[string]bool{}
	for _, f := range alle {
		da[f.name] = true
		if b.Gelesen[f.name] != [2]int64{f.groesse, f.zeit.UnixMilli()} {
			offen = append(offen, f)
		}
	}
	if gelistet {
		for n := range b.Gelesen { // gelöschte Dateien vergessen
			if !da[n] {
				delete(b.Gelesen, n)
				iv.vormerken()
			}
		}
	}
	if voll {
		if p := ciPath(dir, "Game.log"); p != "" {
			offen = append(offen, altDatei{name: "Game.log", path: p, laufend: true})
		}
	}
	if len(offen) == 0 {
		iv.mu.Unlock()
		return
	}
	iv.scan = scanStand{Laeuft: true, Gesamt: len(offen)}
	iv.melde()
	iv.mu.Unlock()

	gemeldet := time.Now()
	for i, f := range offen {
		if iv.lesenAus() {
			break
		}
		neu, ok := iv.leseDatei(f, kanal, phrasen)
		iv.mu.Lock()
		if ok && !f.laufend {
			iv.buchVon(kanal).Gelesen[f.name] = [2]int64{f.groesse, f.zeit.UnixMilli()}
			iv.vormerken()
		}
		iv.scan.Fertig, iv.scan.Neu = i+1, iv.scan.Neu+neu
		if time.Since(gemeldet) > 400*time.Millisecond {
			gemeldet = time.Now()
			iv.melde()
		}
		iv.mu.Unlock()
		if !iv.gleich {
			time.Sleep(5 * time.Millisecond) // der Platte und dem Spiel Luft lassen
		}
	}
	iv.mu.Lock()
	iv.scan.Laeuft = false
	iv.melde()
	iv.mu.Unlock()
}

// leseDatei sucht in einem Protokoll nach gemeldeten Blueprints. ok heißt: bis zum Ende gelesen.
func (iv *inventar) leseDatei(f altDatei, kanal string, phrasen []planPhrase) (neu int, ok bool) {
	d, err := os.Open(f.path)
	if err != nil {
		return 0, false
	}
	defer d.Close()
	sonst := f.zeit
	if sonst.IsZero() {
		sonst = time.Now()
	}
	nadel := []byte(meldungAnfang)
	r := bufio.NewReaderSize(d, 256<<10)
	gelesen := 0
	for n := 0; ; n++ {
		line, err := r.ReadSlice('\n')
		gelesen += len(line)
		for err == bufio.ErrBufferFull { // überlange Zeile: eine Meldung ist das nicht, den Rest überspringen
			line = nil
			var rest []byte
			rest, err = r.ReadSlice('\n')
			gelesen += len(rest)
		}
		// Hunderte alte Protokolle sind zusammen leicht mehrere Gigabyte: gemächlich lesen, die Platte gehört dem Spiel
		if gelesen >= 4<<20 && !iv.gleich {
			gelesen = 0
			time.Sleep(25 * time.Millisecond)
		}
		if len(line) > 0 && bytes.Contains(line, nadel) {
			s := string(line)
			if name := planName(s, phrasen); name != "" {
				iv.mu.Lock()
				if iv.planGemeldet(iv.buchVon(kanal), name, zeilenZeit(s, sonst.UTC()).UnixMilli()) {
					neu++
					iv.vormerken()
				}
				iv.mu.Unlock()
			}
		}
		if err != nil {
			return neu, err == io.EOF
		}
		if n&4095 == 4095 && iv.lesenAus() {
			return neu, false
		}
	}
}
