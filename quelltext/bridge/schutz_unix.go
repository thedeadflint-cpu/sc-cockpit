//go:build !windows

package main

// Schutz der Zugangsdaten unter Linux: AES-256-GCM. Der Schlüssel wird nicht gespeichert, sondern bei jedem Gebrauch
// aus der Kennung des Geräts (/etc/machine-id) und der Nummer des Benutzerkontos abgeleitet (HKDF-SHA256).
//
// Was das leistet: Eine kopierte sc-cockpit.json ist auf einem anderen Gerät oder unter einem anderen Konto wertlos
// (Sicherung, Cloud-Ordner, weitergegebener Programmordner, hochgeladene Datei). Was es nicht leistet: Die Kennung
// des Geräts darf jedes Programm auf dem Gerät lesen. Gegen ein Programm, das unter demselben Konto läuft, und gegen
// root schützt deshalb allein das Dateirecht 0600. Das ist dieselbe Grenze wie unter Windows.
//
// Der Schlüsselbund des Desktops (Secret Service: GNOME Keyring, KWallet) wäre stärker, weil er am Anmeldekennwort
// hängt. Er fehlt aber auf manchen Systemen, und bei automatischer Anmeldung fragt er beim Start nach einem Kennwort.
// Das Programm soll ohne Rückfrage starten, darum nutzt es ihn nicht.

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"os"
	"strconv"
	"strings"
)

const schutzArt = "geraet"

const schutzMarke = "SC Cockpit Zugangsdaten v1" // kein Geheimnis: trennt diese Schlüssel von denen anderer Programme

// geraeteDateien nennen die Kennung des Geräts. Die erste lesbare gilt. Ohne Kennung gibt es keinen Schutz,
// die Zugangsdaten bleiben dann wie bisher im Klartext in der Datei (lesbar nur für das eigene Konto).
var geraeteDateien = []string{"/etc/machine-id", "/var/lib/dbus/machine-id"}

var kontoNummer = os.Getuid // Nummer des Benutzerkontos (Tests stellen hier ein anderes Konto nach)

func geraeteSchluessel() ([]byte, error) {
	for _, p := range geraeteDateien {
		b, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		if id := strings.TrimSpace(string(b)); len(id) >= 16 {
			return hkdf.Key(sha256.New, []byte(id), []byte(schutzMarke), "uid:"+strconv.Itoa(kontoNummer()), 32)
		}
	}
	return nil, errors.New("keine Gerätekennung gefunden")
}

func geraeteSiegel() (cipher.AEAD, error) {
	k, err := geraeteSchluessel()
	if err != nil {
		return nil, err
	}
	block, err := aes.NewCipher(k)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(block)
}

// Aufbau des geschützten Werts: 12 zufällige Bytes (Nonce), dahinter der verschlüsselte Text samt Prüfsumme.
var schutzRoh = func(klar []byte) ([]byte, error) {
	siegel, err := geraeteSiegel()
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, siegel.NonceSize())
	if _, err := rand.Read(nonce); err != nil {
		return nil, err
	}
	return siegel.Seal(nonce, nonce, klar, []byte(schutzMarke)), nil
}

var oeffneRoh = func(zu []byte) ([]byte, error) {
	siegel, err := geraeteSiegel()
	if err != nil {
		return nil, err
	}
	if len(zu) < siegel.NonceSize()+siegel.Overhead() {
		return nil, errors.New("zu kurz")
	}
	n := siegel.NonceSize()
	return siegel.Open(nil, zu[:n], zu[n:], []byte(schutzMarke))
}
