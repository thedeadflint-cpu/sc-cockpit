package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// Zeilen nach echten Protokollen vom Dezember 2026, Namen und Kennungen ersetzt.
func zeilePlan(t time.Time, text string, nr int) string {
	return fmt.Sprintf(`<%s> [Notice] <SHUDEvent_OnNotification> Added notification "%s: " [%d] to queue. New queue size: 2, MissionId: [00000000-0000-0000-0000-000000000000], ObjectiveId: [] [Team_CoreGameplayFeatures][Missions][Comms]`, t.UTC().Format("2006-01-02T15:04:05.000Z"), text, nr)
}
func zeileGriff(t time.Time, cls, id string) string {
	return fmt.Sprintf("<%s> [Notice] <Vehicle Control Flow> CVehicleMovementBase::SetDriver: Local client node [200000000001] requesting control token for '%s_%s' [%s] [Team_VehicleFeatures][Vehicle]", t.UTC().Format("2006-01-02T15:04:05.000Z"), cls, id, id)
}
func zeileKaputt(t time.Time, cls, id, eigner, grund string, stufe int) string {
	return fmt.Sprintf("<%s> [Notice] <Vehicle Destroyed> Vehicle '%s_%s' [%s] class '%s' (owner player [%s], driver [0]) destroyed: reason [%s] level [0] -> [%d] flags [2022] killer 'Jemand' [200000000022] authority [0] [Team_CGP4][Vehicle]", t.UTC().Format("2006-01-02T15:04:05.000Z"), cls, id, id, cls, eigner, grund, stufe)
}
func zeileIch(t time.Time, name, id string) string {
	return fmt.Sprintf("<%s> [Notice] <Player Inventory Request Complete> Request[4] for '%s' [%s] Type[QueryInventory] Result[Succeed] Item[0] CanLockQueue[No]. [Team_CoreGameplayFeatures][Inventory]", t.UTC().Format("2006-01-02T15:04:05.000Z"), name, id)
}
func zeileRegeln(t time.Time, regeln string) string {
	return fmt.Sprintf(`<%s> [Notice] <ContextEstablisherTaskFinished> establisher="Network" message="CET completed" taskname="InitializeSpawnData" state=eCVS_ReadyToStream(11) status="Finished" runningTime=0.000001 numRuns=1 map="megamap" gamerules="%s" sessionId="1"`, t.UTC().Format("2006-01-02T15:04:05.000Z"), regeln)
}

func testInventar(t *testing.T) (*inventar, *uhr, string) {
	t.Helper()
	dir := t.TempDir()
	iv := newInventar(nil, filepath.Join(dir, "inventar.json"))
	u := &uhr{time.Date(2026, 12, 23, 18, 0, 0, 0, time.UTC)}
	iv.jetzt = func() time.Time { return u.t }
	iv.begin = u.t
	iv.gleich = true
	kanal := filepath.Join(dir, "StarCitizen", "LIVE")
	if err := os.MkdirAll(filepath.Join(kanal, "logbackups"), 0o755); err != nil {
		t.Fatal(err)
	}
	iv.logDatei(filepath.Join(kanal, "Game.log"))
	iv.logPause()
	t.Cleanup(func() {
		iv.mu.Lock()
		if iv.timer != nil {
			iv.timer.Stop()
		}
		iv.mu.Unlock()
	})
	return iv, u, kanal
}

// werte reiht Werte mit Leerzeichen aneinander (fmt.Sprint lässt sie zwischen Zeichenketten weg).
func werte(a ...any) string { return strings.TrimSuffix(fmt.Sprintln(a...), "\n") }

func namen(b *invBuch) string {
	var l []string
	for _, p := range b.Plaene {
		l = append(l, p.Name)
	}
	return strings.Join(l, "|")
}

func TestPlanName(t *testing.T) {
	ph := planPhrasenFest()
	t0 := time.Date(2026, 12, 20, 21, 40, 35, 0, time.UTC)
	for _, c := range [][2]string{
		{zeilePlan(t0, "Received Blueprint: [P-S4] Deadbolt IV Cannon", 50), "[P-S4] Deadbolt IV Cannon"},
		{zeilePlan(t0, `Received Blueprint: Pulse "Rouge" Pistol`, 7), `Pulse "Rouge" Pistol`},
		{zeilePlan(t0, "Bauplan erhalten: Defiance Helmet Tactical", 23), "Defiance Helmet Tactical"},
		{zeilePlan(t0, "Plan Reçu : Coda Pistol", 23), "Coda Pistol"},
		{zeilePlan(t0, "Progetto Ricevuto: Spectre", 69), "Spectre"},
		{zeilePlan(t0, "Blueprint Recebido: Marlin", 110), "Marlin"},
		{zeilePlan(t0, "획득한 설계도: P4-AR Rifle", 3), "P4-AR Rifle"},
		{zeilePlan(t0, "Received Blueprint: QDRV_STL_2A_Spicule", 3), "QDRV_STL_2A_Spicule"},
		{zeilePlan(t0, "Received Blueprint:   Doppelte   Leerzeichen ", 3), "Doppelte Leerzeichen"},
		// andere Meldungen und die Wiederholungen derselben Meldung zählen nicht
		{zeilePlan(t0, "Minor Injury Detected - Left arm - Tier 3 Treatment Required ", 1), ""},
		{zeilePlan(t0, "Received Blueprint: ", 1), ""},
		{zeilePlan(t0, "Contract Accepted: Received Blueprint: Falle", 1), ""},
		{`<2026-12-20T21:40:36.000Z> [Notice] <SHUDEvent_OnNotification> Next notification "Received Blueprint: Spectre: " [69], Action: Next [Team_CoreGameplayFeatures][Missions][Comms]`, ""},
		{`<2026-12-20T21:40:36.000Z> [Notice] <UpdateNotificationItem> Notification "Received Blueprint: Spectre: " [69] starting`, ""},
	} {
		if got := planName(c[0], ph); got != c[1] {
			t.Errorf("planName: %q statt %q bei %.150s", got, c[1], c[0])
		}
	}
}

func TestPhrasen(t *testing.T) {
	for _, c := range []struct {
		vorlage, vor, nach string
		ok                 bool
	}{
		{"Received Blueprint: %s", "Received Blueprint:", "", true},
		{"Plan Reçu : %s", "Plan Reçu :", "", true},
		{"%s als Bauplan erhalten", "", "als Bauplan erhalten", true},
		{"Bauplan %s erhalten:", "Bauplan", "erhalten", true},
		{"%s", "", "", false},   // träfe jede Meldung
		{"%s: ", "", "", false}, // ebenso
		{"Kein Platzhalter", "", "", false},
		{"Zwei %s und %s", "", "", false},
		{"Zahl %d: %s", "", "", false},
	} {
		p, ok := phraseAus(c.vorlage)
		if ok != c.ok || ok && (p.vor != c.vor || p.nach != c.nach) {
			t.Errorf("phraseAus(%q) = %+v %v", c.vorlage, p, ok)
		}
	}
	// Name vor dem festen Text
	p, _ := phraseAus("%s als Bauplan erhalten")
	z := zeilePlan(time.Now(), "Coda Pistol als Bauplan erhalten", 5)
	if got := planName(z, []planPhrase{p}); got != "Coda Pistol" {
		t.Errorf("nachgestellter Text: %q", got)
	}
}

// Die Sprachdatei des Spielers liefert den Meldungstext für Sprachen, die das Programm nicht kennt.
func TestSprachdatei(t *testing.T) {
	iv, u, kanal := testInventar(t)
	loc := filepath.Join(kanal, "data", "Localization", "spanish_(spain)")
	os.MkdirAll(loc, 0o755)
	ini := "\xef\xbb\xbfAbout=Acerca de\r\ncrafting_hud_notification_received_blueprint_x,P=Falsch: %s\r\n" + strings.Repeat("fuellzeile=x\r\n", 2000) +
		"crafting_hud_notification_received_blueprint,P=Plano recibido: %s\r\nzzz=ende\r\n"
	if err := os.WriteFile(filepath.Join(loc, "global.ini"), []byte(ini), 0o644); err != nil {
		t.Fatal(err)
	}
	os.MkdirAll(filepath.Join(kanal, "data", "Localization", "leer"), 0o755) // Ordner ohne Datei stört nicht
	if p, ok := phraseAusDatei(filepath.Join(loc, "global.ini")); !ok || p.vor != "Plano recibido:" {
		t.Fatalf("Sprachdatei: %+v %v", p, ok)
	}
	iv.logZeile(zeilePlan(u.t, "Plano recibido: Coda Pistol", 5))
	pruefe(t, "vor dem Einlesen unbekannt", namen(iv.buch()), "")
	iv.logDatei(filepath.Join(kanal, "Game.log"))
	iv.logZeile(zeilePlan(u.t, "Plano recibido: Coda Pistol", 5))
	iv.logZeile(zeilePlan(u.t, "Received Blueprint: Spectre", 6))
	pruefe(t, "mit Sprachdatei", namen(iv.buch()), "Coda Pistol|Spectre")
}

// Meldungen aus der laufenden Game.log: jede nur einmal, auch wenn die Datei wieder von vorn gelesen wird.
func TestPlaeneLive(t *testing.T) {
	iv, u, _ := testInventar(t)
	t1, t2 := u.t.Add(-2*time.Hour), u.t.Add(-time.Hour)
	zeilen := []string{zeilePlan(t1, "Received Blueprint: Coda Pistol", 1), zeilePlan(t2, "Received Blueprint: [P-S4] Deadbolt IV Cannon", 2), zeilePlan(t2, "Received Blueprint: Spectre", 3)}
	for i := 0; i < 3; i++ { // dreimal dieselbe Datei
		for _, z := range zeilen {
			iv.logZeile(z)
		}
	}
	b := iv.buch()
	pruefe(t, "Liste", namen(b), "Coda Pistol|[P-S4] Deadbolt IV Cannon|Spectre")
	pruefe(t, "Zeit der Meldung", b.Plaene[0].T, t1.UnixMilli())
	z := iv.zustand(u.t)
	arten := ""
	for _, p := range z["plaene"].([]map[string]any) {
		arten += fmt.Sprint(p["art"]) + "|"
	}
	pruefe(t, "Gruppen", arten, "waffe|bordwaffe|<nil>|")

	// von Hand entfernt: die alte Meldung holt ihn nicht zurück, eine neue schon
	pruefe(t, "entfernen", iv.ausfuehren(invAuftrag{Op: "planWeg", Name: "coda pistol"}, false), "")
	for _, z := range zeilen {
		iv.logZeile(z)
	}
	pruefe(t, "bleibt entfernt", namen(b), "[P-S4] Deadbolt IV Cannon|Spectre")
	u.t = u.t.Add(time.Hour)
	iv.logZeile(zeilePlan(u.t, "Received Blueprint: Coda Pistol", 9))
	pruefe(t, "neu gemeldet", namen(b), "[P-S4] Deadbolt IV Cannon|Spectre|Coda Pistol")

	// von Hand eingetragen, später vom Spiel bestätigt
	pruefe(t, "eintragen", iv.ausfuehren(invAuftrag{Op: "planNeu", Name: "  Defiance   Helmet Tactical "}, false), "")
	pruefe(t, "doppelt", iv.ausfuehren(invAuftrag{Op: "planNeu", Name: "defiance helmet tactical"}, false), "Dieser Blueprint steht schon in der Liste.")
	pruefe(t, "leer", iv.ausfuehren(invAuftrag{Op: "planNeu", Name: " "}, false), "Bitte einen Namen eintragen.")
	p := b.plan("Defiance Helmet Tactical")
	if p == nil || !p.Hand {
		t.Fatalf("Handeintrag fehlt: %+v", p)
	}
	iv.logZeile(zeilePlan(u.t.Add(time.Minute), "Received Blueprint: Defiance Helmet Tactical", 10))
	if p.Hand || p.T != u.t.Add(time.Minute).UnixMilli() {
		t.Errorf("Bestätigung durch das Spiel fehlt: %+v", p)
	}

	// Liste leeren (etwa nach einem Wipe): nur am PC, alles Alte zählt nicht mehr
	pruefe(t, "leeren vom Tablet", iv.ausfuehren(invAuftrag{Op: "planLeer"}, false), "Das geht nur am PC, auf dem SC Cockpit läuft.")
	u.t = u.t.Add(time.Hour)
	pruefe(t, "leeren", iv.ausfuehren(invAuftrag{Op: "planLeer"}, true), "")
	for _, z := range zeilen {
		iv.logZeile(z)
	}
	pruefe(t, "nach dem Leeren", namen(b), "")
	iv.logZeile(zeilePlan(u.t.Add(time.Minute), "Received Blueprint: Marlin", 11))
	pruefe(t, "neue Meldung nach dem Leeren", namen(b), "Marlin")
}

// Alte Protokolle: jede Datei einmal, die Liste entsteht aus allen zusammen, die früheste Meldung zählt.
func TestAlteProtokolle(t *testing.T) {
	iv, u, kanal := testInventar(t)
	lb := filepath.Join(kanal, "logbackups")
	t1, t2 := u.t.Add(-240*time.Hour), u.t.Add(-100*time.Hour)
	schreibe := func(name string, wann time.Time, zeilen ...string) {
		t.Helper()
		p := filepath.Join(lb, name)
		if err := os.WriteFile(p, []byte(strings.Join(zeilen, "\r\n")+"\r\n"), 0o644); err != nil {
			t.Fatal(err)
		}
		os.Chtimes(p, wann, wann)
	}
	lang := strings.Repeat("x", 600<<10) // eine Zeile, die länger ist als der Lesepuffer
	schreibe("Game Build(100) 14 Dec 26 (20 00 00).log", t2, "<2026-12-14T19:00:00.000Z> Kopfzeile", zeilePlan(t2, "Received Blueprint: Coda Pistol", 1), lang, zeilePlan(t2.Add(time.Minute), "Bauplan erhalten: Spectre", 2))
	schreibe("Game Build(90) 08 Dec 26 (18 00 00).log", t1, zeilePlan(t1, "Received Blueprint: Coda Pistol", 1), zeilePlan(t1, "Received Blueprint: Marlin", 2)+"ohne Zeilenende am Schluss")
	schreibe("notizen.txt", t1, zeilePlan(t1, "Received Blueprint: Keine Protokolldatei", 1))
	iv.leseAlte()
	b := iv.buch()
	pruefe(t, "aus alten Protokollen", namen(b), "Coda Pistol|Marlin|Spectre")
	pruefe(t, "früheste Meldung zählt", b.plan("Coda Pistol").T, t1.UnixMilli())
	pruefe(t, "gemerkte Dateien", len(b.Gelesen), 2)
	pruefe(t, "Fortschritt", fmt.Sprint(iv.scan), werte(scanStand{false, 2, 2, 3}))

	// zweiter Lauf: nichts wird noch einmal gelesen. Zum Beweis ändert sich der Inhalt, nicht aber Größe und Datum.
	p := filepath.Join(lb, "Game Build(90) 08 Dec 26 (18 00 00).log")
	alt, _ := os.ReadFile(p)
	os.WriteFile(p, []byte(strings.Replace(string(alt), "Marlin", "Merlin", 1)), 0o644)
	os.Chtimes(p, t1, t1)
	iv.scan = scanStand{}
	iv.leseAlte()
	pruefe(t, "nicht doppelt gelesen", namen(b), "Coda Pistol|Marlin|Spectre")
	pruefe(t, "kein neuer Lauf", iv.scan.Gesamt, 0)

	// eine neue Datei kommt dazu, eine alte verschwindet
	schreibe("Game Build(101) 22 Dec 26 (21 00 00).log", u.t.Add(-time.Hour), zeilePlan(u.t.Add(-time.Hour), "Received Blueprint: P4-AR Rifle", 4))
	os.Remove(filepath.Join(lb, "Game Build(100) 14 Dec 26 (20 00 00).log"))
	iv.leseAlte()
	pruefe(t, "neue Datei gelesen", namen(b), "Coda Pistol|Marlin|Spectre|P4-AR Rifle")
	pruefe(t, "nur die neue", iv.scan.Gesamt, 1)
	pruefe(t, "gelöschte vergessen", len(b.Gelesen), 2)

	// „Neu einlesen“ vergisst alles Gemerkte und liest auch die laufende Game.log von vorn
	iv.ausfuehren(invAuftrag{Op: "planWeg", Name: "Marlin"}, true)
	os.WriteFile(filepath.Join(kanal, "Game.log"), []byte(zeilePlan(u.t, "Received Blueprint: Defiance Helmet Tactical", 5)+"\n"), 0o644)
	pruefe(t, "neu einlesen vom Tablet", iv.ausfuehren(invAuftrag{Op: "planLesen"}, false), "Das geht nur am PC, auf dem SC Cockpit läuft.")
	pruefe(t, "neu einlesen", iv.ausfuehren(invAuftrag{Op: "planLesen"}, true), "")
	pruefe(t, "nach dem Neueinlesen", namen(b), "Coda Pistol|Spectre|P4-AR Rifle|Merlin|Defiance Helmet Tactical")
	pruefe(t, "laufende Datei nicht gemerkt", len(b.Gelesen), 2)

	// gespeichert und wieder geladen
	iv.flush()
	neu := newInventar(nil, iv.path)
	neu.kanal = "LIVE"
	pruefe(t, "nach dem Laden", namen(neu.buch()), namen(b))
	pruefe(t, "gemerkte Dateien nach dem Laden", len(neu.buch().Gelesen), 2)
}

func paketSchiff(cls, name string, gelandet bool, rolle string, ort ...string) map[string]any {
	var hier []any
	for _, o := range ort {
		hier = append(hier, map[string]any{"id": o, "displayName": o})
	}
	m := map[string]any{"game": map[string]any{"state": "GAME_STATE_IN_GAME", "gameMode": "SC_Default"},
		"actor": map[string]any{"state": map[string]any{"location": map[string]any{"hierarchy": hier}}}}
	if rolle != "" {
		m["actor"].(map[string]any)["state"].(map[string]any)["crewRole"] = rolle
	}
	if cls != "" {
		m["vehicle"] = map[string]any{"state": map[string]any{"className": cls, "name": name, "flight": map[string]any{"state": map[string]any{"isLanded": gelandet}}}}
	}
	return m
}

func flug(iv *inventar, u *uhr, n int, m map[string]any) {
	for i := 0; i < n; i++ {
		u.t = u.t.Add(time.Second)
		iv.frame(m)
	}
}

const pilot = "ACTOR_CREW_ROLE_PILOT"

// Die eigene Schiffsliste: was der Spieler steuert, steht mit dem Ort, an dem er zuletzt darin saß.
func TestSchiffsliste(t *testing.T) {
	iv, u, _ := testInventar(t)
	zuFuss := paketSchiff("", "", false, "", "Stanton", "microTech", "New Babbage")
	flug(iv, u, 30, zuFuss)
	b := iv.buch()
	pruefe(t, "zu Fuß entsteht kein Eintrag", len(b.Schiffe), 0)

	flug(iv, u, 5, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", true, pilot, "Stanton", "microTech", "New Babbage"))
	if len(b.Schiffe) != 1 {
		t.Fatalf("Schiff fehlt: %+v", b.Schiffe)
	}
	s := b.Schiffe[0]
	pruefe(t, "Name", s.Name, "Drake Cutlass Black")
	pruefe(t, "gelandet", s.Stand, "gelandet")
	pruefe(t, "Ort", strings.Join(s.Ort, ">"), "Stanton>microTech>New Babbage")
	if z := iv.zustand(u.t)["schiffe"].([]map[string]any)[0]; z["anBord"] != true {
		t.Errorf("an Bord fehlt: %v", z)
	}
	flug(iv, u, 5, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot, "Stanton", "microTech"))
	pruefe(t, "im Flug", s.Stand+" "+strings.Join(s.Ort, ">"), "flug Stanton>microTech")
	flug(iv, u, 5, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot)) // kurz ohne Ort: der letzte bleibt
	pruefe(t, "Ort bleibt ohne Meldung", strings.Join(s.Ort, ">"), "Stanton>microTech")
	flug(iv, u, 5, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", true, pilot, "Stanton", "Hurston", "Lorville"))
	flug(iv, u, 400, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", true, pilot, "Stanton", "Hurston", "Lorville"))
	if u.t.UnixMilli()-s.T > 61000 {
		t.Errorf("Zeitstempel läuft nicht mit: %d s alt", (u.t.UnixMilli()-s.T)/1000)
	}
	rev := iv.rev
	flug(iv, u, 100, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", true, pilot, "Stanton", "Hurston", "Lorville"))
	pruefe(t, "ohne Änderung keine Meldung an die Anzeigen", iv.rev, rev)

	// aussteigen: Ort und Zustand bleiben, „an Bord“ endet
	flug(iv, u, 3, paketSchiff("", "", false, "", "Stanton", "Hurston", "Lorville", "Teasa Spaceport"))
	pruefe(t, "nach dem Aussteigen", s.Stand+" "+strings.Join(s.Ort, ">"), "gelandet Stanton>Hurston>Lorville")
	pruefe(t, "Zeit des Aussteigens", s.T, u.t.Add(-2*time.Second).UnixMilli())
	if z := iv.zustand(u.t)["schiffe"].([]map[string]any)[0]; z["anBord"] != nil {
		t.Errorf("an Bord trotz Aussteigen: %v", z)
	}

	// am Geschütz oder als Mitflieger in einem fremden Schiff: kein Eintrag
	flug(iv, u, 5, paketSchiff("ANVL_Carrack", "Anvil Carrack", false, "ACTOR_CREW_ROLE_GUNNER", "Stanton"))
	flug(iv, u, 5, paketSchiff("ANVL_Carrack", "Anvil Carrack", false, "ACTOR_CREW_ROLE_CREW", "Stanton"))
	pruefe(t, "fremdes Schiff", len(b.Schiffe), 1)
	// Arena Commander: geliehene Schiffe zählen nicht
	ac := paketSchiff("AEGS_Gladius", "Aegis Gladius", false, pilot, "Stanton")
	ac["game"].(map[string]any)["gameMode"] = "EA_Duel"
	flug(iv, u, 40, ac)
	pruefe(t, "Arena Commander", len(b.Schiffe), 1)
	// ein Fahrzeug ohne gemeldete Rolle und ohne Namen
	flug(iv, u, 30, paketSchiff("GRIN_STV", "", true, "", "Stanton", "Hurston", "Lorville")) // nach der Arena beginnt eine neue Sitzung
	pruefe(t, "Bodenfahrzeug", len(b.Schiffe), 2)
	pruefe(t, "Name aus der Tabelle", b.Schiffe[1].Name, iv.nameFuer("GRIN_STV"))
	if b.Schiffe[1].Name == "" || b.Schiffe[1].Name == "GRIN_STV" {
		t.Errorf("Name nicht aus der Tabelle: %q", b.Schiffe[1].Name)
	}
}

// Was die Game.log zu Schiffen beiträgt: zerstört, wieder geflogen, ohne das Programm geflogen.
func TestSchiffeGameLog(t *testing.T) {
	iv, u, _ := testInventar(t)
	ich, cutty := "200000000001", "DRAK_Cutlass_Black"
	iv.logZeile(zeileRegeln(u.t, "SC_Default"))
	iv.logZeile(zeileIch(u.t, "Basti_Test", ich))
	pruefe(t, "eigene Kennung", iv.ich, ich)
	flug(iv, u, 30, paketSchiff("", "", false, "", "Stanton", "microTech", "New Babbage"))
	iv.logZeile(zeileGriff(u.t, cutty, "9001"))
	flug(iv, u, 5, paketSchiff(cutty, "Drake Cutlass Black", false, pilot, "Stanton", "microTech"))
	b := iv.buch()
	s := b.Schiffe[0]
	pruefe(t, "Kennung aus der Game.log", s.EID, "9001")

	// ein fremdes Schiff derselben Klasse wird zerstört: geht uns nichts an
	iv.logZeile(zeileKaputt(u.t, cutty, "7777", "200000000003", "Combat", 2))
	pruefe(t, "fremdes Schiff", s.Kaputt, 0)
	// der Server räumt auf: kein Verlust
	iv.logZeile(zeileKaputt(u.t, cutty, "9001", ich, "GameRules", 2))
	pruefe(t, "Aufräumen des Servers", s.Kaputt, 0)
	// erst kampfunfähig, dann zerstört
	t1 := u.t.Add(10 * time.Second)
	iv.logZeile(zeileKaputt(t1, cutty, "9001", ich, "Combat", 1))
	pruefe(t, "kampfunfähig", werte(s.Kaputt, s.Stufe, s.Grund), werte(t1.UnixMilli(), 1, "Combat"))
	t2 := t1.Add(5 * time.Second)
	kaputt := zeileKaputt(t2, cutty, "9001", ich, "Collision", 2)
	iv.logZeile(kaputt)
	pruefe(t, "zerstört", werte(s.Kaputt, s.Stufe, s.Grund), werte(t2.UnixMilli(), 2, "Collision"))
	u.t = t2.Add(time.Second)
	flug(iv, u, 3, paketSchiff("", "", false, "", "Stanton", "microTech"))
	rev := iv.rev
	iv.logZeile(zeileKaputt(t1, cutty, "9001", ich, "Combat", 1)) // dieselben Zeilen noch einmal (Programm neu gestartet)
	iv.logZeile(kaputt)
	pruefe(t, "Wiederholung ändert nichts", werte(s.Kaputt, s.Stufe, iv.rev), werte(t2.UnixMilli(), 2, rev))
	if z := iv.zustand(u.t)["schiffe"].([]map[string]any)[0]; z["kaputt"] != t2.UnixMilli() || z["stufe"] != 2 {
		t.Errorf("Anzeige ohne Zerstörung: %v", z)
	}

	// neu angefordert und wieder geflogen: der Vermerk ist weg, die alte Zeile holt ihn nicht zurück
	flug(iv, u, 600, paketSchiff("", "", false, "", "Stanton", "microTech", "New Babbage"))
	iv.logZeile(zeileGriff(u.t, cutty, "9002"))
	flug(iv, u, 3, paketSchiff(cutty, "Drake Cutlass Black", true, pilot, "Stanton", "microTech", "New Babbage"))
	pruefe(t, "wieder geflogen", werte(s.Kaputt, s.Stufe, s.Grund, s.EID), werte(0, 0, "", "9002"))
	iv.logZeile(kaputt)
	pruefe(t, "alte Zeile nach dem Wiedereinstieg", s.Kaputt, 0)

	// Kurzform der Zeile, Schiff in dieser Sitzung geflogen
	t3 := u.t.Add(time.Minute)
	iv.logZeile(fmt.Sprintf("<%s> [VEHICLE SPAWN] Vehicle Destroyed (%s_9002). Killed by (Jemand). Reason: Collision", t3.UTC().Format("2006-01-02T15:04:05.000Z"), cutty))
	pruefe(t, "Kurzform", werte(s.Kaputt, s.Stufe, s.Grund), werte(t3.UnixMilli(), 2, "Collision"))

	// ein eigenes Schiff, das nie mit laufendem Programm geflogen wurde, wird zerstört: Eintrag entsteht, Ort unbekannt
	iv.logZeile(zeileKaputt(t3, "RSI_Aurora_MR", "5555", ich, "Combat", 2))
	if len(b.Schiffe) != 2 || b.Schiffe[1].Kaputt != t3.UnixMilli() || len(b.Schiffe[1].Ort) != 0 || b.Schiffe[1].Name == "" {
		t.Fatalf("eigenes Schiff nicht aufgenommen: %+v", b.Schiffe)
	}
	// von Hand entfernt: dieselbe Zeile holt es nicht zurück
	flug(iv, u, 120, paketSchiff(cutty, "Drake Cutlass Black", true, pilot, "Stanton", "microTech", "New Babbage"))
	pruefe(t, "entfernen", iv.ausfuehren(invAuftrag{Op: "schiffWeg", ID: b.Schiffe[1].ID}, false), "")
	iv.logZeile(zeileKaputt(t3, "RSI_Aurora_MR", "5555", ich, "Combat", 2))
	pruefe(t, "bleibt entfernt", len(b.Schiffe), 1)

	// Arena Commander: dort zerstörte Schiffe zählen nicht
	iv.logZeile(zeileRegeln(u.t, "EA_Duel"))
	s.Kaputt, s.Stufe, s.Grund = 0, 0, ""
	iv.logZeile(zeileKaputt(u.t.Add(time.Second), cutty, "9002", ich, "Combat", 2))
	iv.logZeile(zeileKaputt(u.t.Add(time.Second), "AEGS_Gladius", "4444", ich, "Combat", 2))
	pruefe(t, "Arena Commander", werte(s.Kaputt, len(b.Schiffe)), "0 1")
	iv.logZeile(zeileRegeln(u.t, "SC_Default"))

	// Flug ohne das Programm: die Game.log zeigt später, dass das Schiff bewegt wurde. Der gemerkte Ort gilt nicht mehr.
	flug(iv, u, 3, paketSchiff("", "", false, "", "Stanton", "microTech", "New Babbage"))
	pruefe(t, "Ort vor dem unbemerkten Flug", strings.Join(s.Ort, ">"), "Stanton>microTech>New Babbage")
	spaeter := u.t.Add(3 * time.Hour)
	u.t = spaeter.Add(2 * time.Hour) // das Programm startet erst danach wieder und liest die Datei nach
	iv.logZeile(zeileGriff(spaeter, cutty, "9003"))
	pruefe(t, "unbemerkter Flug", werte(len(s.Ort), s.Stand, s.T, s.EID), werte(0, "", spaeter.UnixMilli(), "9003"))
	// dieselbe Zeile noch einmal, und eine ältere: nichts ändert sich
	rev = iv.rev
	iv.logZeile(zeileGriff(spaeter, cutty, "9003"))
	iv.logZeile(zeileGriff(spaeter.Add(-time.Hour), cutty, "9001"))
	pruefe(t, "Wiederholung", werte(iv.rev, s.EID), werte(rev, "9003"))
	// ein Schiff, das die Liste nicht kennt, legt die Game.log allein nicht an (der Spielmodus wäre unklar)
	iv.logZeile(zeileGriff(u.t, "MISC_Freelancer", "8000"))
	pruefe(t, "kein Eintrag nur aus der Game.log", len(b.Schiffe), 1)
}

func TestSchiffeVonHand(t *testing.T) {
	iv, u, _ := testInventar(t)
	b := iv.buch()
	pruefe(t, "ohne Namen", iv.ausfuehren(invAuftrag{Op: "schiffNeu"}, false), "Bitte einen Namen eintragen.")
	pruefe(t, "eintragen", iv.ausfuehren(invAuftrag{Op: "schiffNeu", Name: "Drake Cutlass Black", Ort: "Stanton › ArcCorp > Area18", Notiz: "Frachtmodul"}, false), "")
	pruefe(t, "doppelt", iv.ausfuehren(invAuftrag{Op: "schiffNeu", Name: "drake cutlass black"}, false), "Dieses Schiff steht schon in der Liste.")
	pruefe(t, "freier Eintrag", iv.ausfuehren(invAuftrag{Op: "schiffNeu", Name: "Leihschiff"}, false), "")
	pruefe(t, "freier Eintrag doppelt", iv.ausfuehren(invAuftrag{Op: "schiffNeu", Name: "leihschiff"}, false), "Dieses Schiff steht schon in der Liste.")
	s := b.Schiffe[0]
	pruefe(t, "Handeintrag", werte(s.Hand, s.Stand, strings.Join(s.Ort, ">"), s.Notiz), "true hand Stanton>ArcCorp>Area18 Frachtmodul")
	// die Klasse kommt aus der Schiffstabelle; was dort nicht steht, bleibt ein freier Eintrag
	pruefe(t, "Klasse aus dem Namen", werte(s.Cls, b.Schiffe[1].Cls == ""), "drak_cutlass_black true")

	// „Hier“ braucht einen Standort vom Spiel
	pruefe(t, "hier ohne Spiel", iv.ausfuehren(invAuftrag{Op: "schiffAendern", ID: s.ID, Hier: true}, false), "Das Spiel meldet gerade keinen Standort.")
	flug(iv, u, 30, paketSchiff("", "", false, "", "Pyro", "Ruin Station"))
	pruefe(t, "hier", iv.ausfuehren(invAuftrag{Op: "schiffAendern", ID: s.ID, Hier: true, Notiz: "Frachtmodul"}, false), "")
	pruefe(t, "Ort übernommen", strings.Join(s.Ort, ">"), "Pyro>Ruin Station")
	// unveränderter Ort: nur die Notiz ändert sich, die Zeit bleibt
	alt := s.T
	flug(iv, u, 3600, paketSchiff("", "", false, "", "Pyro", "Ruin Station"))
	pruefe(t, "Notiz", iv.ausfuehren(invAuftrag{Op: "schiffAendern", ID: s.ID, Ort: strings.Join(s.Ort, ortTrenner), Notiz: "ohne Modul"}, false), "")
	pruefe(t, "nur Notiz geändert", werte(s.T, s.Notiz), werte(alt, "ohne Modul"))
	pruefe(t, "Ort leeren", iv.ausfuehren(invAuftrag{Op: "schiffAendern", ID: s.ID, Ort: " ", Notiz: "ohne Modul"}, false), "")
	pruefe(t, "Ort unbekannt", werte(len(s.Ort), s.Stand), "0 ")
	pruefe(t, "unbekannter Eintrag", iv.ausfuehren(invAuftrag{Op: "schiffAendern", ID: 99}, false), "Eintrag nicht gefunden.")

	// der Handeintrag wird zum echten, sobald das Schiff geflogen wird
	flug(iv, u, 3, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", true, pilot, "Pyro", "Ruin Station"))
	pruefe(t, "geflogen", werte(len(b.Schiffe), s.Stand, strings.Join(s.Ort, ">"), s.Hand, s.Notiz), "2 gelandet Pyro>Ruin Station false ohne Modul")
	// Varianten tragen denselben Namen, aber eine andere Klasse: der Handeintrag wird trotzdem übernommen
	flug(iv, u, 3, paketSchiff("", "", false, "", "Pyro", "Ruin Station"))
	pruefe(t, "Variante eintragen", iv.ausfuehren(invAuftrag{Op: "schiffNeu", Name: "Drake Caterpillar"}, false), "")
	pruefe(t, "kürzeste Klasse", b.Schiffe[2].Cls, "drak_caterpillar")
	flug(iv, u, 3, paketSchiff("DRAK_Caterpillar_Pirate", "Drake Caterpillar", true, pilot, "Pyro", "Ruin Station"))
	pruefe(t, "Variante übernommen", werte(len(b.Schiffe), b.Schiffe[2].Cls, b.Schiffe[2].Hand), "3 DRAK_Caterpillar_Pirate false")
	// ebenso der freie Eintrag, wenn das Spiel später genau diesen Namen meldet
	flug(iv, u, 3, paketSchiff("", "", false, "", "Pyro", "Ruin Station"))
	flug(iv, u, 3, paketSchiff("XYZ_Leihgabe", "Leihschiff", true, pilot, "Pyro", "Ruin Station"))
	pruefe(t, "freier Eintrag übernommen", werte(len(b.Schiffe), b.Schiffe[1].Cls), "3 XYZ_Leihgabe")
	// ein schon geflogenes Schiff gleichen Namens bleibt für sich: zwei Varianten, zwei Einträge
	flug(iv, u, 3, paketSchiff("", "", false, "", "Pyro", "Ruin Station"))
	flug(iv, u, 3, paketSchiff("DRAK_Caterpillar", "Drake Caterpillar", true, pilot, "Pyro", "Ruin Station"))
	pruefe(t, "zweite Variante", len(b.Schiffe), 4)

	// entfernen; wird es wieder geflogen, steht es wieder da
	flug(iv, u, 3, paketSchiff("", "", false, "", "Pyro", "Ruin Station"))
	pruefe(t, "entfernen", iv.ausfuehren(invAuftrag{Op: "schiffWeg", ID: s.ID}, false), "")
	pruefe(t, "entfernt", len(b.Schiffe), 3)
	flug(iv, u, 3, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", true, pilot, "Pyro", "Ruin Station"))
	pruefe(t, "wieder da", len(b.Schiffe), 4)
	pruefe(t, "unbekannter Auftrag", iv.ausfuehren(invAuftrag{Op: "gibtEsNicht"}, true), "ungültige Anfrage")

	// gespeichert und wieder geladen, auch als JSON für die Anzeigen brauchbar
	iv.flush()
	neu := newInventar(nil, iv.path)
	pruefe(t, "nach dem Laden", len(neu.buch().Schiffe), 4)
	if _, err := json.Marshal(neu.zustand(u.t)); err != nil {
		t.Errorf("Zustand nicht als JSON darstellbar: %v", err)
	}
}

// Schweigt das Spiel, etwa in einem langen Quantensprung, sitzt der Spieler weiter in seinem Schiff. Die Liste hält sich
// dabei an dieselbe Frist wie das übrige Programm (maxStumm) und weckt die Anzeigen, wenn sich daran etwas ändert.
func TestSchiffeStummesSpiel(t *testing.T) {
	iv, u, _ := testInventar(t)
	cutlass := paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot, "Stanton", "Crusader")
	flug(iv, u, 30, cutlass)
	lage := func() string { // an Bord, Standort
		z := iv.zustand(u.t)
		return werte(z["schiffe"].([]map[string]any)[0]["anBord"] == true, strings.Join(z["hier"].([]string), ">"))
	}
	pruefe(t, "im Flug", lage(), "true Stanton>Crusader")

	// 100 Sekunden Stille mitten im Sprung: weiter an Bord, und die Aktion „Steht hier“ kennt den letzten Standort
	rev := iv.rev
	u.t = u.t.Add(100 * time.Second)
	pruefe(t, "stumm im Sprung", lage(), "true Stanton>Crusader")
	pruefe(t, "Stille allein meldet nichts", iv.rev, rev)
	pruefe(t, "hier bei stummem Spiel", iv.ausfuehren(invAuftrag{Op: "schiffNeu", Name: "Leihschiff", Hier: true}, false), "")
	pruefe(t, "Ort des Handeintrags", strings.Join(iv.buch().Schiffe[1].Ort, ">"), "Stanton>Crusader")
	// die Pakete kommen wieder, der Ort ist ein anderer: die Anzeigen erfahren es
	rev = iv.rev
	flug(iv, u, 1, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot, "Stanton", "Hurston"))
	pruefe(t, "neuer Standort nach der Stille", lage(), "true Stanton>Hurston")
	if iv.rev == rev {
		t.Errorf("neuer Standort weckt die Anzeigen nicht")
	}

	// länger still als maxStumm: Das Programm hält das Spiel für getrennt, die Liste auch
	u.t = u.t.Add(maxStumm + time.Second)
	pruefe(t, "zu lange stumm", lage(), "false ")
	pruefe(t, "hier ohne Verbindung", iv.ausfuehren(invAuftrag{Op: "schiffAendern", ID: iv.buch().Schiffe[0].ID, Hier: true}, false), "Das Spiel meldet gerade keinen Standort.")
	// das erste Paket danach weckt die Anzeigen, auch wenn sich am Ort nichts geändert hat
	rev = iv.rev
	flug(iv, u, 1, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot, "Stanton", "Hurston"))
	pruefe(t, "wieder da", lage(), "true Stanton>Hurston")
	if iv.rev == rev {
		t.Errorf("die Rückkehr des Spiels weckt die Anzeigen nicht")
	}
	flug(iv, u, 30, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot, "Stanton", "Hurston")) // nach 20 s gilt der neue Ort auch für das Schiff
	pruefe(t, "Ort des Schiffs nach der Stille", strings.Join(iv.buch().Schiffe[0].Ort, ">"), "Stanton>Hurston")
	rev = iv.rev
	flug(iv, u, 50, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot, "Stanton", "Hurston"))
	pruefe(t, "danach ohne Änderung keine Meldung", iv.rev, rev)

	// der Datenstrom endet wirklich (Spiel beendet): sofort nicht mehr an Bord, genau eine Meldung
	iv.getrennt()
	pruefe(t, "Strom zu Ende", lage(), "false ")
	pruefe(t, "eine Meldung", iv.rev, rev+1)
	iv.getrennt()
	iv.getrennt()
	pruefe(t, "Wiederholung meldet nichts", iv.rev, rev+1)
	// Menü und Arena Commander zählen wie getrennt, auch wenn dort Pakete kommen
	flug(iv, u, 40, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot, "Stanton", "Hurston"))
	pruefe(t, "neue Sitzung", lage(), "true Stanton>Hurston")
	menue := paketSchiff("", "", false, "", "Stanton")
	menue["game"].(map[string]any)["state"] = "GAME_STATE_MAIN_MENU"
	rev = iv.rev
	flug(iv, u, 5, menue)
	pruefe(t, "im Menü", lage(), "false ")
	pruefe(t, "Menü meldet einmal", iv.rev, rev+1)
	flug(iv, u, 40, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", false, pilot, "Stanton", "Hurston"))
	ac := paketSchiff("AEGS_Gladius", "Aegis Gladius", false, pilot, "Stanton")
	ac["game"].(map[string]any)["gameMode"] = "EA_Duel"
	flug(iv, u, 5, ac)
	pruefe(t, "im Arena Commander", lage(), "false ")
	pruefe(t, "kein Eintrag aus dem Arena Commander", len(iv.buch().Schiffe), 2)

	// zu Fuß unterwegs: ein neuer Standort weckt die Anzeigen
	flug(iv, u, 40, paketSchiff("", "", false, "", "Stanton", "Hurston", "Lorville"))
	rev = iv.rev
	flug(iv, u, 3, paketSchiff("", "", false, "", "Stanton", "Hurston", "Lorville", "Teasa Spaceport"))
	pruefe(t, "Standort zu Fuß", strings.Join(iv.zustand(u.t)["hier"].([]string), ">"), "Stanton>Hurston>Lorville>Teasa Spaceport")
	pruefe(t, "eine Meldung je Wechsel", iv.rev, rev+1)
}

// LIVE und PTU führen getrennte Listen. Kurz nach dem Start gilt noch nichts: die Game.log könnte die alte sein.
// Die Game.log wird bei jedem Programmstart von vorn gelesen. Was der Spieler inzwischen berichtigt hat, bleibt stehen.
func TestSchiffeNeustart(t *testing.T) {
	iv, u, kanal := testInventar(t)
	ich, cutty := "200000000001", "DRAK_Cutlass_Black"
	var datei []string // was in dieser Sitzung in der Game.log steht
	schreibe := func(x *inventar, z string) {
		datei = append(datei, z)
		x.logZeile(z)
	}
	schreibe(iv, zeileRegeln(u.t, "SC_Default"))
	schreibe(iv, zeileIch(u.t, "Basti_Test", ich))
	flug(iv, u, 30, paketSchiff("", "", false, "", "Stanton", "microTech", "New Babbage"))
	schreibe(iv, zeileGriff(u.t, cutty, "9001"))
	flug(iv, u, 5, paketSchiff(cutty, "Drake Cutlass Black", true, pilot, "Stanton", "microTech", "New Babbage"))
	flug(iv, u, 3, paketSchiff("", "", false, "", "Stanton", "microTech", "New Babbage"))
	// zwei Zeilen in derselben Sekunde: erst kampfunfähig, dann zerstört
	t1 := u.t.Add(5 * time.Second)
	schreibe(iv, zeileKaputt(t1, cutty, "9001", ich, "Combat", 1))
	schreibe(iv, zeileKaputt(t1, cutty, "9001", ich, "Combat", 2))
	b := iv.buch()
	s := b.Schiffe[0]
	pruefe(t, "zerstört", werte(s.Kaputt, s.Stufe, b.Log), werte(t1.UnixMilli(), 2, logMarke{t1.UnixMilli(), 2}))

	// der Spieler hat es ersetzen lassen und hakt das ab: Ort und Stand bleiben, wie sie waren
	u.t = u.t.Add(time.Minute)
	stand := s.T
	pruefe(t, "abhaken", iv.ausfuehren(invAuftrag{Op: "schiffAendern", ID: s.ID, Ort: strings.Join(s.Ort, ortTrenner), Heil: true}, false), "")
	pruefe(t, "abgehakt", werte(s.Kaputt, s.Stufe, s.Grund, strings.Join(s.Ort, ">"), s.Stand, s.T), werte(0, 0, "", "Stanton>microTech>New Babbage", "gelandet", stand))
	iv.flush()

	// Programm neu gestartet: dieselbe Datei kommt noch einmal von vorn
	starte := func() *inventar {
		x := newInventar(nil, iv.path)
		x.jetzt = func() time.Time { return u.t }
		x.begin, x.gleich = u.t, true
		x.logDatei(filepath.Join(kanal, "Game.log"))
		for _, z := range datei {
			x.logZeile(z)
		}
		x.logPause()
		t.Cleanup(func() {
			x.mu.Lock()
			if x.timer != nil {
				x.timer.Stop()
			}
			x.mu.Unlock()
		})
		return x
	}
	u.t = u.t.Add(time.Hour)
	zwei := starte()
	s = zwei.buch().Schiffe[0]
	pruefe(t, "nach dem Neustart", werte(s.Kaputt, strings.Join(s.Ort, ">"), s.Stand), "0 Stanton>microTech>New Babbage gelandet")
	// was die Datei sonst verrät, ist trotzdem wieder da
	pruefe(t, "Kennungen nach dem Neustart", werte(zwei.ich, zwei.schiffID["9001"], zwei.regeln), werte(ich, cutty, "SC_Default"))

	// eine dritte Zeile in derselben Sekunde ist neu und zählt
	schreibe(zwei, zeileKaputt(t1, cutty, "9001", ich, "Collision", 2))
	pruefe(t, "neue Zeile gleicher Zeit", werte(s.Kaputt, s.Grund), werte(t1.UnixMilli(), "Collision"))
	// von Hand an einen anderen Ort gesetzt: auch das räumt den Vermerk ab, und der nächste Neustart lässt es so
	pruefe(t, "Ort von Hand", zwei.ausfuehren(invAuftrag{Op: "schiffAendern", ID: s.ID, Ort: "Stanton > ArcCorp > Area18"}, false), "")
	pruefe(t, "Ort eingetragen", werte(s.Kaputt, s.Stand), "0 hand")
	zwei.flush()
	u.t = u.t.Add(time.Hour)
	drei := starte()
	s = drei.buch().Schiffe[0]
	pruefe(t, "zweiter Neustart", werte(s.Kaputt, strings.Join(s.Ort, ">"), s.Stand), "0 Stanton>ArcCorp>Area18 hand")

	// das Spiel beginnt eine neue Datei: ihre Zeilen sind neuer und zählen von der ersten an
	drei.logDatei(filepath.Join(kanal, "Game.log"))
	t2 := u.t.Add(-time.Minute)
	drei.logZeile(zeileRegeln(t2, "SC_Default"))
	drei.logZeile(zeileIch(t2, "Basti_Test", ich))
	drei.logZeile(zeileKaputt(t2, cutty, "9005", ich, "Combat", 2))
	pruefe(t, "neue Datei", werte(s.Kaputt, s.Stufe), werte(t2.UnixMilli(), 2))

	// die Uhr des PCs ging einmal weit vor: die Marke aus der Zukunft sperrt nicht alles
	s.Kaputt, s.Stufe = 0, 0
	drei.buch().Log = logMarke{u.t.Add(72 * time.Hour).UnixMilli(), 4}
	t3 := u.t
	drei.logZeile(zeileKaputt(t3, cutty, "9005", ich, "Combat", 2))
	pruefe(t, "Marke aus der Zukunft", werte(s.Kaputt, drei.buch().Log.T), werte(t3.UnixMilli(), t3.UnixMilli()))
}

// Schiffe, die das Kassenbuch seit 5.3 als geflogen kennt, stehen von Anfang an in der Liste, und zwar bevor die
// Game.log gelesen wird: was sie über diese Schiffe weiß, soll ankommen.
func TestSchiffeErbe(t *testing.T) {
	a := testApp(t, true)
	a.handel = newHandel(a, a.path("handel.json"))
	t.Cleanup(a.handel.stilllegen)
	alt := time.Date(2026, 12, 20, 20, 0, 0, 0, time.UTC)
	a.handel.d.Buecher["LIVE"] = &buch{Schiffe: []*schiffNutzung{{Cls: "DRAK_Cutlass_Black", Name: "Drake Cutlass Black", SCU: 46, T: alt.UnixMilli()}, {Cls: "", Name: "ohne Klasse"}, nil}}
	a.handel.d.Buecher["PTU"] = &buch{Schiffe: []*schiffNutzung{{Cls: "MISC_Freelancer", Name: "MISC Freelancer", T: alt.UnixMilli()}}}
	iv := newInventar(a, a.path("inventar.json"))
	t.Cleanup(iv.stilllegen)
	u := &uhr{time.Date(2026, 12, 23, 18, 0, 0, 0, time.UTC)}
	iv.jetzt = func() time.Time { return u.t }
	iv.begin, iv.gleich = u.t, true
	kanal := filepath.Join(t.TempDir(), "StarCitizen", "LIVE")
	iv.logDatei(filepath.Join(kanal, "Game.log"))
	b := iv.buch()
	if len(b.Schiffe) != 1 || b.Schiffe[0].Cls != "DRAK_Cutlass_Black" || b.Schiffe[0].Seit != alt.UnixMilli() || len(b.Schiffe[0].Ort) != 0 || !b.Geerbt {
		t.Fatalf("nicht übernommen: %+v", b.Schiffe)
	}
	s := b.Schiffe[0]
	// die Datei der letzten Sitzung: danach ohne das Programm geflogen und zerstört
	ich := "200000000001"
	t1 := u.t.Add(-3 * time.Hour)
	iv.logZeile(zeileRegeln(t1, "SC_Default"))
	iv.logZeile(zeileIch(t1, "Basti_Test", ich))
	iv.logZeile(zeileGriff(t1, "DRAK_Cutlass_Black", "9001"))
	iv.logZeile(zeileKaputt(t1.Add(time.Minute), "DRAK_Cutlass_Black", "9001", ich, "Combat", 2))
	iv.logPause()
	pruefe(t, "Zeilen gelten für das übernommene Schiff", werte(s.Seit, s.Kaputt, s.Stufe, s.EID), werte(t1.UnixMilli(), t1.Add(time.Minute).UnixMilli(), 2, "9001"))
	// entfernt der Spieler es, holt weder das Kassenbuch noch die Datei es zurück
	pruefe(t, "entfernen", iv.ausfuehren(invAuftrag{Op: "schiffWeg", ID: s.ID}, false), "")
	iv.logDatei(filepath.Join(kanal, "Game.log"))
	iv.logZeile(zeileIch(t1, "Basti_Test", ich))
	iv.logZeile(zeileRegeln(t1, "SC_Default"))
	iv.logZeile(zeileKaputt(t1.Add(time.Minute), "DRAK_Cutlass_Black", "9001", ich, "Combat", 2))
	iv.mu.Lock()
	iv.zustand(u.t)
	iv.mu.Unlock()
	pruefe(t, "bleibt entfernt", len(b.Schiffe), 0)
	// der andere Kanal hat sein eigenes Kassenbuch
	iv.logDatei(filepath.Join(filepath.Dir(kanal), "PTU", "Game.log"))
	pruefe(t, "PTU", werte(len(iv.buch().Schiffe), iv.buch().Schiffe[0].Name), "1 MISC Freelancer")
}

func TestInventarKanaele(t *testing.T) {
	iv, u, kanal := testInventar(t)
	iv.logZeile(zeilePlan(u.t, "Received Blueprint: Coda Pistol", 1))
	flug(iv, u, 10, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", true, pilot, "Stanton"))
	pruefe(t, "in den ersten Sekunden kein Eintrag", len(iv.buch().Schiffe), 0)
	flug(iv, u, 15, paketSchiff("DRAK_Cutlass_Black", "Drake Cutlass Black", true, pilot, "Stanton"))
	pruefe(t, "danach schon", len(iv.buch().Schiffe), 1)
	ptu := filepath.Join(filepath.Dir(kanal), "PTU")
	os.MkdirAll(ptu, 0o755)
	iv.logDatei(filepath.Join(ptu, "Game.log"))
	iv.logPause()
	pruefe(t, "PTU beginnt leer", werte(iv.kanal, len(iv.buch().Plaene), len(iv.buch().Schiffe)), "PTU 0 0")
	iv.logZeile(zeilePlan(u.t, "Received Blueprint: Spectre", 1))
	iv.logDatei(filepath.Join(kanal, "Game.log"))
	pruefe(t, "LIVE unverändert", namen(iv.buch()), "Coda Pistol")
	z := iv.zustand(u.t)
	pruefe(t, "Kanäle", fmt.Sprint(z["kanaele"]), "[LIVE PTU]")
}

// Ohne Änderung entsteht keine Datei, und eine beschädigte Datei kostet höchstens den letzten Stand.
func TestInventarDatei(t *testing.T) {
	iv, u, _ := testInventar(t)
	iv.mu.Lock()
	iv.zustand(u.t)
	iv.mu.Unlock()
	iv.flush()
	if _, err := os.Stat(iv.path); err == nil {
		t.Errorf("Datei geschrieben, obwohl nichts geändert wurde")
	}
	iv.ausfuehren(invAuftrag{Op: "planNeu", Name: "Coda Pistol"}, true)
	iv.flush()
	zwei := newInventar(nil, iv.path) // Programm neu gestartet: beim ersten Schreiben bleibt der alte Stand als Sicherung liegen
	zwei.ausfuehren(invAuftrag{Op: "planNeu", Name: "Spectre"}, true)
	zwei.flush()
	os.WriteFile(iv.path, []byte(`{"v":1,"buecher":{"LIVE":{"plaene":[{"n":"Coda`), 0o600)
	neu := newInventar(nil, iv.path)
	pruefe(t, "aus der Sicherung", namen(neu.buch()), "Coda Pistol")
	if _, err := os.Stat(iv.path + ".defekt"); err != nil {
		t.Errorf("beschädigte Datei nicht aufgehoben: %v", err)
	}
	iv.stilllegen()
	iv.ausfuehren(invAuftrag{Op: "planNeu", Name: "Marlin"}, true)
	iv.flush()
	if b, _ := os.ReadFile(iv.path + ".defekt"); strings.Contains(string(b), "Marlin") {
		t.Errorf("nach dem Stilllegen geschrieben")
	}
}

func TestInventarWeb(t *testing.T) {
	a := testApp(t, true)
	const tablet, pc, host = "192.168.1.50:50000", "127.0.0.1:50000", "192.168.1.10:8942"
	hdr := map[string]string{"Content-Type": "application/json", "Cookie": "sck=geheim123"}
	if got := call(a, "GET", "/api/inventar", pc, "127.0.0.1:8942", nil, "").Code; got != 404 {
		t.Errorf("ohne Inventar: %d", got)
	}
	a.inv = newInventar(a, a.path("inventar.json"))
	t.Cleanup(a.inv.stilllegen)
	if got := call(a, "GET", "/api/inventar", tablet, host, nil, "").Code; got != 403 {
		t.Errorf("Tablet ohne Schlüssel: %d", got)
	}
	if w := call(a, "POST", "/api/inventar", tablet, host, hdr, `{"op":"planNeu","name":"Coda Pistol"}`); !strings.Contains(w.Body.String(), `"ok":true`) {
		t.Errorf("Tablet trägt ein: %d %s", w.Code, w.Body.String())
	}
	if w := call(a, "POST", "/api/inventar", tablet, host, hdr, `{"op":"planLeer"}`); !strings.Contains(w.Body.String(), `"ok":false`) {
		t.Errorf("Tablet leert die Liste: %s", w.Body.String())
	}
	if got := call(a, "POST", "/api/inventar", pc, "127.0.0.1:8942", map[string]string{"Content-Type": "application/json", "Origin": "http://boese.example"}, `{"op":"planLeer"}`).Code; got != 400 {
		t.Errorf("fremde Webseite: %d", got)
	}
	if got := call(a, "POST", "/api/inventar", pc, "127.0.0.1:8942", map[string]string{"Content-Type": "application/json"}, `kein json`).Code; got != 400 {
		t.Errorf("kaputte Anfrage: %d", got)
	}
	w := call(a, "GET", "/api/inventar", tablet, host, hdr, "")
	var z struct {
		Kanal  string
		Plaene []struct {
			N, Art string
			Hand   bool
		}
		Schiffe []any
		LogAn   bool
	}
	// seit 5.15.0 ist das Mitlesen der Game.log ab Werk aus: Der Zustand sagt es der Anzeige (logAn) und folgt dem Schalter
	if err := json.Unmarshal(w.Body.Bytes(), &z); err != nil || z.Kanal != "LIVE" || len(z.Plaene) != 1 || z.Plaene[0].N != "Coda Pistol" || z.Plaene[0].Art != "waffe" || !z.Plaene[0].Hand || z.Schiffe == nil || z.LogAn {
		t.Errorf("Zustand ab Werk: %v %s", err, w.Body.String())
	}
	a.mu.Lock()
	a.cfg.GameLog = true
	a.mu.Unlock()
	z.LogAn = false
	w = call(a, "GET", "/api/inventar", tablet, host, hdr, "")
	if err := json.Unmarshal(w.Body.Bytes(), &z); err != nil || !z.LogAn {
		t.Errorf("Zustand mit eingeschaltetem Mitlesen: %v %s", err, w.Body.String())
	}
}
