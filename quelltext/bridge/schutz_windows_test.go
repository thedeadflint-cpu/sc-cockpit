package main

// Der Schutz unter Windows (schutz_windows.go, DPAPI). Unter Wine laufen diese Tests gegen dessen Nachbau von DPAPI:
// Der prüft, dass die Aufrufe stimmen, er bindet aber nicht wirklich an ein Konto und bemerkt nicht jede Veränderung.
// Dass ein Wert nur unter demselben Windows-Konto aufgeht, lässt sich nur auf echtem Windows mit zwei Konten zeigen.

import (
	"strings"
	"testing"
)

func TestSchutzDPAPI(t *testing.T) {
	zu, err := schutzRoh([]byte(testPass))
	if err != nil {
		t.Fatalf("CryptProtectData: %v", err)
	}
	if len(zu) <= len(testPass) || strings.Contains(string(zu), testPass) {
		t.Errorf("geschützter Wert: %d Bytes, enthält den Klartext: %v", len(zu), strings.Contains(string(zu), testPass))
	}
	auf, err := oeffneRoh(zu)
	if err != nil || string(auf) != testPass {
		t.Fatalf("CryptUnprotectData: %q, %v", auf, err)
	}
	// der Zusatz gehört zum Wert: Ohne ihn oder mit einem anderen geht er nicht auf
	alt := dpapiZusatz
	defer func() { dpapiZusatz = alt }()
	for _, zusatz := range [][]byte{nil, []byte("ein anderes Programm")} {
		dpapiZusatz = zusatz
		if auf, err := oeffneRoh(zu); err == nil {
			t.Errorf("mit Zusatz %q geht der Wert auf: %q", zusatz, auf)
		}
	}
	dpapiZusatz = alt
	// Unsinn statt eines geschützten Werts: ein Fehler, kein Absturz
	for _, unsinn := range [][]byte{nil, {}, []byte("kein DPAPI-Wert"), zu[:len(zu)/2]} {
		if auf, err := oeffneRoh(unsinn); err == nil {
			t.Errorf("Unsinn (%d Bytes) geht auf: %q", len(unsinn), auf)
		}
	}
	if schutzArt != "dpapi" || !schutzGeht() {
		t.Errorf("Verfahren %q, Schutz geht: %v", schutzArt, schutzGeht())
	}
}
