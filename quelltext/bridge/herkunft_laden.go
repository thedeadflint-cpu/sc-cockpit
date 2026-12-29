package main

// Herkunftsnachweis holen: fragt GitHub nach den Bescheinigungen zu einem Paket und lässt sie prüfen (herkunft.go).
//
// GitHub liefert zu einer Prüfsumme eine Liste. Bis zur Schnittstellenversion 2022-11-28 steht jede Bescheinigung
// gleich in der Antwort (Feld bundle). Ab Version 2026-03-10 steht dort nur noch eine Adresse (bundle_url), unter der
// sie mit Snappy gepackt liegt. Das Programm kann beides.
//
// Die Anfrage nennt mit Absicht keine Schnittstellenversion: Ohne Angabe antwortet GitHub mit der ältesten, die es noch
// führt. Eine fest genannte Version würde nach ihrem Ende mit „410 Gone“ abgelehnt, und Updates wären dann gesperrt.

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const (
	nachweisAntwortMax = 8 << 20 // Antwort der Schnittstelle; eine Bescheinigung hat rund 12 KB
	nachweisAnzahl     = 30      // so viele Bescheinigungen zu einem Paket sieht sich das Programm höchstens an
)

// Meldungen für die Anzeige. Die Gründe im Einzelnen stehen im Protokoll: Wer die Meldung liest, kann mit ihnen
// nichts anfangen, und ein Angreifer soll an ihr nicht ablesen, woran sein Versuch gescheitert ist.
var (
	errNachweisNetz   = errors.New("Der Herkunftsnachweis der neuen Version ließ sich nicht laden. Versuche es später noch einmal.")
	errNachweisFehlt  = errors.New("Zu diesem Paket gibt es keinen Herkunftsnachweis. Es wurde nicht eingebaut. Mehr dazu in der Anleitung unter „Updates“.")
	errNachweisFalsch = errors.New("Der Herkunftsnachweis des Pakets ließ sich nicht bestätigen. Es wurde nicht eingebaut. Mehr dazu in der Anleitung unter „Updates“.")
	errGitHubVoll     = errors.New("GitHub nimmt gerade keine Anfragen mehr an. Versuche es in einer Stunde noch einmal.")
)

// nachweisPause: so lange wartet das Programm vor dem zweiten Versuch. Prüfläufe kürzen das ab.
var nachweisPause = 2 * time.Second

// holeBegrenzt lädt eine Adresse und liest höchstens max Bytes. Der Status steht im Ergebnis, auch wenn er nicht 200 ist.
func holeBegrenzt(ctx context.Context, adresse, accept string, max int) ([]byte, int, error) {
	resp, err := updateGet(ctx, adresse, accept)
	if err != nil {
		return nil, 0, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, resp.StatusCode, nil
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, int64(max)+1))
	if err != nil {
		return nil, 200, err
	}
	if len(b) > max {
		return nil, 200, errors.New("Antwort zu groß")
	}
	return b, 200, nil
}

// holeNachweise fragt GitHub nach den Bescheinigungen zu einer Prüfsumme und gibt die Antwort zurück, wie sie kam.
func holeNachweise(ctx context.Context, sum [sha256.Size]byte) ([]byte, error) {
	// predicate_type grenzt auf Herkunftsangaben ein. GitHubs eigene Bescheinigung zu jeder Version (Art „release“) bleibt so weg.
	adresse := updateAPI + "/repos/" + updateRepo + "/attestations/sha256:" + hex.EncodeToString(sum[:]) + "?per_page=" + fmt.Sprint(nachweisAnzahl) + "&predicate_type=provenance"
	for versuch := 1; ; versuch++ {
		b, status, err := holeBegrenzt(ctx, adresse, "application/vnd.github+json", nachweisAntwortMax)
		switch {
		case err == nil && status == 200:
			return b, nil
		case err == nil && status == 404: // so antwortet GitHub, wenn es zu der Prüfsumme nichts hat
			return nil, errNachweisFehlt
		case err == nil && (status == 403 || status == 429):
			return nil, errGitHubVoll
		}
		if err != nil {
			log.Printf("Herkunftsnachweis laden, Versuch %d: %v", versuch, err)
		} else {
			log.Printf("Herkunftsnachweis laden, Versuch %d: Status %d", versuch, status)
		}
		if versuch >= 2 {
			return nil, errNachweisNetz
		}
		select {
		case <-time.After(nachweisPause):
		case <-ctx.Done():
			return nil, errNachweisNetz
		}
	}
}

// holeBuendel lädt eine Bescheinigung von der Adresse, die GitHub genannt hat. Was dort liegt, ist erst nach der
// Prüfung etwas wert: Die Adresse darf deshalb auf einen beliebigen Speicher zeigen, nur nicht unverschlüsselt.
func holeBuendel(ctx context.Context, adresse string) ([]byte, error) {
	if !strings.HasPrefix(adresse, "https://") && !(strings.HasPrefix(adresse, "http://") && strings.HasPrefix(updateAPI, "http://")) {
		return nil, errors.New("Adresse der Bescheinigung ist keine https-Adresse")
	}
	// Die Adresse trägt eine Unterschrift von GitHub für den Speicher. Im Protokoll steht deshalb nur der Rechner.
	wo := "Speicher"
	if u, err := url.Parse(adresse); err == nil {
		wo = u.Host
	}
	b, status, err := holeBegrenzt(ctx, adresse, "*/*", buendelMax)
	if err != nil {
		var ue *url.Error
		if errors.As(err, &ue) {
			err = ue.Err
		}
		return nil, fmt.Errorf("%s: %w", wo, err)
	}
	if status != 200 {
		return nil, fmt.Errorf("%s: Status %d", wo, status)
	}
	if len(b) > 0 && b[0] == '{' { // ungepackt. Gepackt hieße dieses erste Byte: 123 Bytes Inhalt, so klein ist keine Bescheinigung
		return b, nil
	}
	return snappyAuspacken(b, buendelMax)
}

// snappyAuspacken packt Daten im Blockformat von Snappy aus (ohne Rahmen), höchstens max Bytes.
// Format: github.com/google/snappy, format_description.txt.
func snappyAuspacken(src []byte, max int) ([]byte, error) {
	kaputt := errors.New("gepackte Daten beschädigt")
	soll, k := binary.Uvarint(src) // Länge des Inhalts
	if k <= 0 || soll > uint64(max) {
		return nil, kaputt
	}
	n := int(soll)
	src = src[k:]
	out := make([]byte, 0, n)
	for len(src) > 0 {
		kopf := src[0]
		laenge, versatz := 0, 0
		switch kopf & 3 {
		case 0: // Text, der wörtlich folgt
			laenge = int(kopf >> 2)
			src = src[1:]
			if laenge >= 60 { // die Länge steht in den nächsten 1 bis 4 Bytes
				z := laenge - 59
				if len(src) < z {
					return nil, kaputt
				}
				laenge = 0
				for i := z - 1; i >= 0; i-- {
					laenge = laenge<<8 | int(src[i])
				}
				src = src[z:]
			}
			laenge++
			if laenge <= 0 || laenge > len(src) || laenge > n-len(out) {
				return nil, kaputt
			}
			out = append(out, src[:laenge]...)
			src = src[laenge:]
			continue
		case 1: // Wiederholung, Abstand in 11 Bit
			if len(src) < 2 {
				return nil, kaputt
			}
			laenge, versatz = 4+int(kopf>>2&7), int(kopf>>5)<<8|int(src[1])
			src = src[2:]
		case 2: // Wiederholung, Abstand in 16 Bit
			if len(src) < 3 {
				return nil, kaputt
			}
			laenge, versatz = 1+int(kopf>>2), int(binary.LittleEndian.Uint16(src[1:]))
			src = src[3:]
		case 3: // Wiederholung, Abstand in 32 Bit
			if len(src) < 5 {
				return nil, kaputt
			}
			laenge, versatz = 1+int(kopf>>2), int(binary.LittleEndian.Uint32(src[1:]))
			src = src[5:]
		}
		if versatz <= 0 || versatz > len(out) || laenge > n-len(out) {
			return nil, kaputt
		}
		for ; laenge > 0; laenge-- { // Byte für Byte: Die Wiederholung darf in sich selbst hineinreichen
			out = append(out, out[len(out)-versatz])
		}
	}
	if len(out) != n {
		return nil, kaputt
	}
	return out, nil
}

// pruefeNachweise sucht in einer Antwort von GitHub eine Bescheinigung, die das Paket bestätigt. Eine genügt.
// Der Fehler ist eine Meldung für die Anzeige, die Gründe stehen im Protokoll.
func pruefeNachweise(ctx context.Context, antwort []byte, name string, sum [sha256.Size]byte) (herkunftBefund, error) {
	var kein herkunftBefund
	v, err := leseVertrauen(herkunftWurzel)
	if err != nil {
		log.Printf("Herkunftsnachweis: %v", err)
		return kein, errNachweisFalsch
	}
	var j struct {
		Attestations []struct {
			Bundle    json.RawMessage `json:"bundle"`
			BundleURL string          `json:"bundle_url"`
		} `json:"attestations"`
	}
	if err := json.Unmarshal(antwort, &j); err != nil {
		log.Printf("Herkunftsnachweis: Antwort von GitHub unlesbar: %v", err)
		return kein, errNachweisNetz
	}
	if len(j.Attestations) == 0 {
		return kein, errNachweisFehlt
	}
	if len(j.Attestations) > nachweisAnzahl {
		j.Attestations = j.Attestations[:nachweisAnzahl]
	}
	ungeladen := false
	for i, a := range j.Attestations {
		b := []byte(a.Bundle)
		if len(bytes.TrimSpace(b)) == 0 || bytes.Equal(bytes.TrimSpace(b), []byte("null")) {
			if a.BundleURL == "" {
				log.Printf("Herkunftsnachweis %d: weder Bescheinigung noch Adresse", i+1)
				continue
			}
			if b, err = holeBuendel(ctx, a.BundleURL); err != nil {
				log.Printf("Herkunftsnachweis %d: nicht ladbar: %v", i+1, err)
				ungeladen = true
				continue
			}
		}
		befund, err := v.pruefe(b, herkunftVorgabe, name, sum)
		if err == nil {
			return befund, nil
		}
		log.Printf("Herkunftsnachweis %d bestätigt %s nicht: %v", i+1, name, err)
	}
	if ungeladen {
		return kein, errNachweisNetz
	}
	return kein, errNachweisFalsch
}

// pruefeHerkunft holt und prüft den Herkunftsnachweis für ein geladenes Paket. Erst danach darf es ausgepackt werden.
func pruefeHerkunft(name string, inhalt []byte) (herkunftBefund, error) {
	ctx, ende := context.WithTimeout(context.Background(), 90*time.Second)
	defer ende()
	sum := sha256.Sum256(inhalt)
	antwort, err := holeNachweise(ctx, sum)
	if err != nil {
		return herkunftBefund{}, err
	}
	return pruefeNachweise(ctx, antwort, name, sum)
}

// herkunftBefehl ist der Aufruf „-herkunft <Paketdatei>“: prüft eine Paketdatei, wie es das Update täte, und nennt das
// Ergebnis. Mit „-nachweis <Datei>“ kommt die Antwort von GitHub aus einer Datei statt aus dem Netz. So prüft der
// Ablauf „Version veröffentlichen“ vor dem Veröffentlichen, dass dieses Programm die neuen Pakete annähme.
// Das Ergebnis ist der Rückgabewert des Programms: 0 bestätigt, 1 nicht bestätigt (kein Nachweis, oder er passt nicht),
// 2 nicht prüfbar (Datei nicht lesbar, Nachweis nicht ladbar). Die Gründe im Einzelnen stehen auf der Fehlerausgabe.
func herkunftBefehl(paket, nachweis string) int {
	inhalt, err := os.ReadFile(paket)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 2
	}
	name, sum := filepath.Base(paket), sha256.Sum256(inhalt)
	var befund herkunftBefund
	if nachweis == "" {
		befund, err = pruefeHerkunft(name, inhalt)
	} else {
		var antwort []byte
		if antwort, err = os.ReadFile(nachweis); err == nil {
			ctx, ende := context.WithTimeout(context.Background(), 90*time.Second)
			defer ende()
			befund, err = pruefeNachweise(ctx, antwort, name, sum)
		}
	}
	if err != nil {
		fmt.Fprintf(os.Stderr, "%s (sha256:%x): %v\n", name, sum, err)
		if err == errNachweisFehlt || err == errNachweisFalsch {
			return 1
		}
		return 2
	}
	fmt.Printf("Herkunft bestätigt: %s\n  Prüfsumme: sha256:%x\n  gebaut von: %s\n  Quelltext:  %s\n  signiert:   %s\n",
		name, sum, befund.Lauf, befund.Commit, befund.Zeit.Format("2006-01-02 15:04:05 MST"))
	return 0
}
