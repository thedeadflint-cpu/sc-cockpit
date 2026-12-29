//go:build !windows

package main

// Der Schutz unter Linux (schutz_unix.go): Schlüssel aus der Kennung des Geräts und dem Benutzerkonto, Dateirechte.

import (
	"encoding/base64"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// geraet stellt bis zum Ende des Tests ein Gerät mit dieser Kennung nach ("": ein Gerät ohne Kennung).
func geraet(t *testing.T, kennung string) {
	t.Helper()
	alt := geraeteDateien
	t.Cleanup(func() { geraeteDateien = alt })
	datei := filepath.Join(t.TempDir(), "machine-id")
	if kennung != "" {
		if err := os.WriteFile(datei, []byte(kennung+"\n"), 0o444); err != nil {
			t.Fatal(err)
		}
	}
	geraeteDateien = []string{filepath.Join(t.TempDir(), "gibt-es-nicht"), datei}
}

func TestSchutzGeraet(t *testing.T) {
	const eins, zwei = "0123456789abcdef0123456789abcdef", "fedcba9876543210fedcba9876543210"
	geraet(t, eins)
	zu, err := schuetze(testPass)
	if err != nil {
		t.Fatal(err)
	}
	roh, _ := base64.StdEncoding.DecodeString(strings.TrimPrefix(zu, "geraet:"))
	if len(roh) != 12+len(testPass)+16 { // Nonce, Text, Prüfsumme von AES-GCM
		t.Errorf("geschützter Wert hat %d Bytes, erwartet %d", len(roh), 12+len(testPass)+16)
	}
	if auf, err := oeffne(zu); err != nil || auf != testPass {
		t.Fatalf("auf demselben Gerät: %q, %v", auf, err)
	}
	// jedes veränderte Byte fällt auf: Der Wert geht nicht mehr auf, und nichts Falsches kommt heraus
	for i := range roh {
		kopie := append([]byte(nil), roh...)
		kopie[i] ^= 0x01
		if auf, err := oeffne("geraet:" + base64.StdEncoding.EncodeToString(kopie)); err == nil {
			t.Fatalf("Byte %d verändert, der Wert geht trotzdem auf: %q", i, auf)
		}
	}
	if auf, err := oeffne("geraet:" + base64.StdEncoding.EncodeToString(roh[:len(roh)-1])); err == nil {
		t.Errorf("gekürzter Wert geht auf: %q", auf)
	}
	// anderes Gerät: derselbe Wert geht nicht auf
	geraet(t, zwei)
	if auf, err := oeffne(zu); err == nil {
		t.Errorf("auf einem anderen Gerät geht der Wert auf: %q", auf)
	}
	if !schutzGeht() {
		t.Errorf("auf dem anderen Gerät muss der Schutz für dessen eigene Werte gehen")
	}
	// Gerät ohne Kennung, mit leerer oder zu kurzer Kennung: kein Schutz, und das Programm merkt es
	for _, kennung := range []string{"", " ", "kurz"} {
		geraet(t, kennung)
		if _, err := schuetze(testPass); err == nil || schutzGeht() {
			t.Errorf("Kennung %q: Schutz ohne brauchbare Gerätekennung", kennung)
		}
	}
}

// Der Schlüssel hängt auch am Benutzerkonto: Auf demselben Gerät leitet ein anderes Konto einen anderen ab.
func TestSchutzGeraetKonto(t *testing.T) {
	geraet(t, "0123456789abcdef0123456789abcdef")
	eigener, err := geraeteSchluessel()
	if err != nil || len(eigener) != 32 {
		t.Fatalf("Schlüssel: %d Bytes, %v", len(eigener), err)
	}
	if noch, _ := geraeteSchluessel(); string(noch) != string(eigener) {
		t.Errorf("derselbe Aufruf liefert zwei verschiedene Schlüssel")
	}
	if strings.Contains(string(eigener), "0123456789abcdef") {
		t.Errorf("die Gerätekennung steht unverändert im Schlüssel")
	}
	zu, err := schuetze(testPass)
	if err != nil {
		t.Fatal(err)
	}
	alt := kontoNummer
	t.Cleanup(func() { kontoNummer = alt })
	kontoNummer = func() int { return alt() + 1 }
	if fremder, _ := geraeteSchluessel(); string(fremder) == string(eigener) {
		t.Errorf("ein anderes Konto leitet denselben Schlüssel ab")
	}
	if auf, err := oeffne(zu); err == nil {
		t.Errorf("unter einem anderen Konto geht der Wert auf: %q", auf)
	}
	kontoNummer = alt
	if auf, err := oeffne(zu); err != nil || auf != testPass {
		t.Errorf("zurück im eigenen Konto: %q, %v", auf, err)
	}
}

// Die Einstellungen sind nur für das eigene Konto lesbar, auch wenn eine ältere Version sie offener angelegt hat.
func TestSchutzDateirechte(t *testing.T) {
	dir := t.TempDir()
	for _, name := range []string{"sc-cockpit.json", discordDatei} {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(map[string]string{"sc-cockpit.json": stand5144(false), discordDatei: token5144}[name]), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	a := appIn(t, dir)
	a.saveConfig()
	a.dc.merkeToken(a.dc.ladeToken())
	for _, name := range []string{"sc-cockpit.json", discordDatei} {
		st, err := os.Stat(filepath.Join(dir, name))
		if err != nil || st.Mode().Perm() != 0o600 {
			t.Errorf("%s: Rechte %v, erwartet 0600 (%v)", name, st.Mode().Perm(), err)
		}
	}
	// aus dem Benutzerordner übernommene Einstellungen ebenso
	alt, neu := t.TempDir(), t.TempDir()
	os.WriteFile(filepath.Join(alt, "sc-cockpit.json"), []byte(stand5144(false)), 0o644)
	if !adoptFrom(alt, neu) {
		t.Fatal("Einstellungen nicht übernommen")
	}
	if st, err := os.Stat(filepath.Join(neu, "sc-cockpit.json")); err != nil || st.Mode().Perm() != 0o600 {
		t.Errorf("übernommene Einstellungen: Rechte %v (%v)", st.Mode().Perm(), err)
	}
}
