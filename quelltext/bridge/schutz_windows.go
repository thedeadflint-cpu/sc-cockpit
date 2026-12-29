//go:build windows

package main

// Schutz der Zugangsdaten unter Windows: die Datenschutz-Schnittstelle des Systems (DPAPI, CryptProtectData).
// Windows verschlüsselt mit einem Schlüssel, der am Benutzerkonto hängt. Öffnen kann den Wert nur, wer unter
// demselben Konto angemeldet ist, in aller Regel auf demselben PC. Das Programm selbst kennt keinen Schlüssel
// und legt keinen ab.

import (
	"unsafe"

	"golang.org/x/sys/windows"
)

const schutzArt = "dpapi"

// dpapiZusatz geht in die Verschlüsselung ein. Er ist kein Geheimnis: Er sorgt nur dafür, dass ein Wert von
// SC Cockpit nicht versehentlich als Wert eines anderen Programms durchgeht und umgekehrt.
var dpapiZusatz = []byte("SC Cockpit Zugangsdaten v1")

func dpapiBlob(b []byte) *windows.DataBlob {
	if len(b) == 0 {
		return &windows.DataBlob{}
	}
	return &windows.DataBlob{Size: uint32(len(b)), Data: &b[0]}
}

// dpapiNimm kopiert, was Windows geliefert hat, und gibt dessen Speicher zurück.
func dpapiNimm(aus *windows.DataBlob) []byte {
	if aus.Data == nil {
		return nil
	}
	b := append([]byte(nil), unsafe.Slice(aus.Data, aus.Size)...)
	windows.LocalFree(windows.Handle(unsafe.Pointer(aus.Data)))
	return b
}

// CRYPTPROTECT_UI_FORBIDDEN: Windows zeigt nie ein Fenster. Kann es nicht ohne Rückfrage arbeiten, schlägt der Aufruf fehl.
// Ohne CRYPTPROTECT_LOCAL_MACHINE: gebunden an das Konto, nicht an alle Konten dieses PCs.
var schutzRoh = func(klar []byte) ([]byte, error) {
	var aus windows.DataBlob
	if err := windows.CryptProtectData(dpapiBlob(klar), nil, dpapiBlob(dpapiZusatz), 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &aus); err != nil {
		return nil, err
	}
	return dpapiNimm(&aus), nil
}

var oeffneRoh = func(zu []byte) ([]byte, error) {
	var aus windows.DataBlob
	if err := windows.CryptUnprotectData(dpapiBlob(zu), nil, dpapiBlob(dpapiZusatz), 0, nil, windows.CRYPTPROTECT_UI_FORBIDDEN, &aus); err != nil {
		return nil, err
	}
	return dpapiNimm(&aus), nil
}
