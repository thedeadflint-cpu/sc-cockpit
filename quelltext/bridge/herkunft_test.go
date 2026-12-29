package main

// Tests zur Prüfung des Herkunftsnachweises. Sie stützen sich auf drei Dinge:
//
//   - die echte Bescheinigung von Version 5.15.1, wie GitHub sie ausliefert (testdata/herkunft/v5.15.1.json)
//   - Veränderungen daran: Jede muss auffallen, und zwar an der Stelle, die dafür da ist
//   - eine eigene kleine Sigstore-Welt (testWelt) für alles, was sich an der echten Bescheinigung nicht herstellen
//     lässt: ein gültig signiertes Zertifikat ohne Umgebung, eines, das zur Zeit der Signatur abgelaufen war, ein
//     Eintrag im Protokoll, der zu einem anderen Bündel gehört
//
// Dieselben Fälle gehen mit TestHerkunftOrakel auch durch die offizielle Bibliothek sigstore-go
// (pruefwerkzeug/herkunft-orakel). Die Regel dort: Was dieses Programm annimmt, nimmt auch die Bibliothek an.

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/sha512"
	"crypto/x509"
	"crypto/x509/pkix"
	_ "embed"
	"encoding/asn1"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"math/big"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"sort"
	"strconv"
	"strings"
	"testing"
	"time"
)

//go:embed testdata/herkunft/v5.15.1.json
var echteAntwort []byte

const (
	echtZip    = "SC-Cockpit-5.15.1.zip"
	echtTar    = "SC-Cockpit-5.15.1-Linux.tar.gz"
	echtLauf   = "https://github.com/thedeadflint-cpu/sc-cockpit/actions/runs/52575963925/attempts/1"
	echtCommit = "9be762c6e7629170a37abf069ce9febe65020b5b251147f6cc94768e734cf2b5"
	// SHA-256 der beigelegten Vertrauensdaten von Sigstore. Wer sie auffrischt, trägt hier die neue Prüfsumme ein
	// (ENTWICKLUNG.md, „Das Programm prüft den Herkunftsnachweis“).
	wurzelSumme = "6494e21ea73fa7ee769f85f57d5a3e6a08725eae1e38c755fc3517c9e6bc0b66"
)

var (
	echtZipSum = sumAus("24cbc78a55ae1145116d136b7106eb2c438490014549661038da17df484d9fd6")
	echtTarSum = sumAus("d6009068deb97f3c1df6b53da5a8cef2f8f6572d29d4e42bbcc46d7a4e30cdec")
	echtZeit   = time.Date(2026, 12, 29, 17, 37, 53, 0, time.UTC)
	b64        = base64.StdEncoding.EncodeToString
)

func sumAus(s string) (out [sha256.Size]byte) {
	b, err := hex.DecodeString(s)
	if err != nil || len(b) != len(out) {
		panic("keine Prüfsumme: " + s)
	}
	copy(out[:], b)
	return out
}

// echteBuendel: [0] GitHubs eigene Bescheinigung zur Version, [1] die Herkunftsangabe aus „Version veröffentlichen“.
func echteBuendel(t *testing.T) [][]byte {
	t.Helper()
	var j struct {
		Attestations []struct {
			Bundle json.RawMessage `json:"bundle"`
		} `json:"attestations"`
	}
	if err := json.Unmarshal(echteAntwort, &j); err != nil || len(j.Attestations) != 2 {
		t.Fatalf("echte Antwort: %v, %d Bescheinigungen", err, len(j.Attestations))
	}
	return [][]byte{j.Attestations[0].Bundle, j.Attestations[1].Bundle}
}

func TestHerkunftEcht(t *testing.T) {
	v, err := leseVertrauen(herkunftWurzel)
	if err != nil {
		t.Fatal(err)
	}
	b := echteBuendel(t)
	for _, x := range []struct {
		name string
		sum  [sha256.Size]byte
	}{{echtZip, echtZipSum}, {echtTar, echtTarSum}} {
		bef, err := v.pruefe(b[1], herkunftVorgabe, x.name, x.sum)
		if err != nil {
			t.Fatalf("%s: %v", x.name, err)
		}
		if bef.Lauf != echtLauf || bef.Commit != echtCommit || !bef.Zeit.Equal(echtZeit) {
			t.Errorf("%s: %+v", x.name, bef)
		}
	}
	// Name und Prüfsumme gehören zusammen: Ein echtes Paket unter anderem Namen gilt nicht
	falsch := echtZipSum
	falsch[31] ^= 1
	for _, x := range []struct {
		name string
		sum  [sha256.Size]byte
	}{{echtZip, echtTarSum}, {echtTar, echtZipSum}, {"SC-Cockpit-5.16.0.zip", echtZipSum}, {"", echtZipSum}, {"dist/" + echtZip, echtZipSum}, {echtZip, falsch}, {echtZip, [sha256.Size]byte{}}} {
		if _, err := v.pruefe(b[1], herkunftVorgabe, x.name, x.sum); err == nil || !strings.Contains(err.Error(), "nicht mit dieser Prüfsumme") {
			t.Errorf("„%s“ mit %x: %v", x.name, x.sum[:4], err)
		}
	}
}

// Die beigelegten Vertrauensdaten sind die, die geprüft wurden, und die Prüfung kann sie lesen.
func TestHerkunftWurzel(t *testing.T) {
	if sum := sha256.Sum256(herkunftWurzel); hex.EncodeToString(sum[:]) != wurzelSumme {
		t.Errorf("herkunft/trusted_root.json hat die Prüfsumme %x. Nach dem Auffrischen wurzelSumme anpassen, sonst ist die Datei beschädigt.", sum)
	}
	v, err := leseVertrauen(herkunftWurzel)
	if err != nil {
		t.Fatal(err)
	}
	// ein Rekor-Protokoll mit ECDSA (das zweite, Rekor v2, kann die Prüfung nicht lesen), zwei Zertifikatsprotokolle, zwei Stellen
	if len(v.rekor) != 1 || len(v.ct) != 2 || len(v.stellen) != 2 {
		t.Errorf("%d Rekor-Protokolle, %d Zertifikatsprotokolle, %d Stellen", len(v.rekor), len(v.ct), len(v.stellen))
	}
	if v.rekor["c0d23d6ad406973f9559f3ba2d1ca01f84147d8ffc5b8445c224f98b9591801d"] == nil {
		t.Error("das Protokoll rekor.sigstore.dev fehlt")
	}
	for _, kaputt := range []string{``, `{}`, `[]`, `{"tlogs":[],"ctlogs":[],"certificateAuthorities":[]}`} {
		if _, err := leseVertrauen([]byte(kaputt)); err == nil {
			t.Errorf("Vertrauensdaten „%s“ wurden angenommen", kaputt)
		}
	}
	for name, f := range map[string]func(m map[string]any){
		"Kennung passt nicht zum Schlüssel": func(m map[string]any) { obj(m, "tlogs", 0, "logId")["keyId"] = b64(make([]byte, 32)) },
		"Schlüssel unlesbar":                func(m map[string]any) { obj(m, "ctlogs", 1, "publicKey")["rawBytes"] = b64([]byte("kein Schlüssel")) },
		"Schlüssel ohne Beginn":             func(m map[string]any) { delete(obj(m, "ctlogs", 1, "publicKey"), "validFor") },
		"Zertifikat unlesbar": func(m map[string]any) {
			obj(m, "certificateAuthorities", 1, "certChain", "certificates", 0)["rawBytes"] = b64([]byte("kein Zertifikat"))
		},
		"Stelle ohne Zertifikat":    func(m map[string]any) { obj(m, "certificateAuthorities", 1, "certChain")["certificates"] = []any{} },
		"ohne Zertifikatsprotokoll": func(m map[string]any) { m["ctlogs"] = []any{} },
		"nur Rekor v2":              func(m map[string]any) { m["tlogs"] = m["tlogs"].([]any)[1:] },
	} {
		if _, err := leseVertrauen(umbau(t, herkunftWurzel, f)); err == nil {
			t.Errorf("%s: Vertrauensdaten wurden angenommen", name)
		}
	}
}

// Was in jedem ausgelieferten Programm steht, darf sich nicht unbemerkt ändern, und der Ablauf muss dazu passen.
func TestHerkunftFestgelegt(t *testing.T) {
	want := herkunftSoll{
		Aussteller: "https://token.actions.githubusercontent.com",
		Ablauf:     "https://github.com/thedeadflint-cpu/sc-cockpit/.github/workflows/version.yml@refs/heads/main",
		Repo:       "https://github.com/thedeadflint-cpu/sc-cockpit",
		RepoID:     "1507864780",
		Zweig:      "refs/heads/main",
		Rechner:    "github-hosted",
		Umgebung:   "freigabe",
	}
	if herkunftVorgabe != want {
		t.Errorf("Die Vorgabe hat sich geändert: %+v.\nÄltere Programme nehmen nur Pakete an, die zur bisherigen passen. Wer das will, liest erst ENTWICKLUNG.md, „Das Programm prüft den Herkunftsnachweis“.", herkunftVorgabe)
	}
	if updateRepo != herkunftRepo {
		t.Errorf("Updates kommen aus %s, die Vorgabe nennt %s", updateRepo, herkunftRepo)
	}
	b, err := os.ReadFile(filepath.Join("..", "..", filepath.FromSlash(herkunftAblauf)))
	if err != nil {
		// Im Quelltext aus einem Paket gibt es den Ordner .github nicht, dort ist nichts zu vergleichen. Im Repository
		// heißt ein fehlender Ablauf: umbenannt oder gelöscht, und genau das soll dieser Test melden.
		if _, keinRepo := os.Stat(filepath.Join("..", "..", ".github")); keinRepo != nil {
			t.Skipf("der Ablauf liegt nicht neben dem Quelltext: %v", err)
		}
		t.Fatalf("%s fehlt: %v.\nDas Programm nimmt nur Pakete an, die dieser Ablauf bescheinigt. Wer ihn umbenennt, sperrt ältere Programme vom Update aus (ENTWICKLUNG.md, „Das Programm prüft den Herkunftsnachweis“).", herkunftAblauf, err)
	}
	ablauf := string(b)
	for _, s := range []string{"environment:\n      name: " + herkunftUmgebung + "\n", "runs-on: ubuntu-latest\n", "if: github.ref == '" + herkunftZweig + "'\n", "uses: actions/attest@", "subject-path: dist/*\n"} {
		if !strings.Contains(ablauf, s) {
			t.Errorf("%s: „%s“ fehlt. Das Programm nimmt nur Pakete an, die dieser Ablauf so bescheinigt.", herkunftAblauf, strings.TrimSpace(s))
		}
	}
	if strings.Contains(ablauf, "runs-on: self-hosted") || strings.Count(ablauf, "uses: actions/attest@") != 1 {
		t.Errorf("%s: genau ein Schritt bescheinigt, und zwar auf einem Rechner von GitHub", herkunftAblauf)
	}
}

// ---------------------------------------------------------------- Fälle

// herkunftFall ist ein Bündel samt dem, was die Prüfung dazu sagen soll.
type herkunftFall struct {
	name    string
	wurzel  []byte // Vertrauensdaten
	buendel []byte
	paket   string
	sum     [sha256.Size]byte
	soll    herkunftSoll
	wegen   string // leer: wird angenommen. Sonst ein Stück der Begründung, mit der es abgelehnt werden soll
	orakel  string // was die offizielle Bibliothek sagt: „ja“ nimmt an, „nein“ lehnt ab, „egal“ nicht festgelegt, „-“ nicht fragen
}

// umbau liest ein JSON-Dokument, lässt f daran ändern und schreibt es wieder.
func umbau(t *testing.T, roh []byte, f func(m map[string]any)) []byte {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal(roh, &m); err != nil {
		t.Fatal(err)
	}
	f(m)
	out, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	return out
}

// obj geht in einem JSON-Dokument einen Weg aus Feldnamen und Listenplätzen entlang.
func obj(v any, weg ...any) map[string]any {
	for _, k := range weg {
		switch k := k.(type) {
		case string:
			v = v.(map[string]any)[k]
		case int:
			v = v.([]any)[k]
		}
	}
	return v.(map[string]any)
}

// kipp ändert ein Bit in Bytes, die als Base64 dastehen. wo zählt von vorn, negativ vom Ende.
func kipp(b64Text any, wo int) string {
	roh, err := base64.StdEncoding.DecodeString(b64Text.(string))
	if err != nil {
		panic(err)
	}
	if wo < 0 {
		wo += len(roh)
	}
	roh[wo] ^= 1
	return b64(roh)
}

func echteFaelle(t *testing.T) []herkunftFall {
	t.Helper()
	b := echteBuendel(t)
	var out []herkunftFall
	fall := func(name, wegen, orakel string, buendel []byte, soll herkunftSoll) {
		out = append(out, herkunftFall{name: "echt: " + name, wurzel: herkunftWurzel, buendel: buendel, paket: echtZip, sum: echtZipSum, soll: soll, wegen: wegen, orakel: orakel})
	}
	fall("unverändert", "", "ja", b[1], herkunftVorgabe)
	out = append(out, herkunftFall{name: "echt: Linux-Paket", wurzel: herkunftWurzel, buendel: b[1], paket: echtTar, sum: echtTarSum, soll: herkunftVorgabe, orakel: "ja"})
	fall("GitHubs Bescheinigung zur Version", "0 Einträge im Transparenzprotokoll", "nein", b[0], herkunftVorgabe)
	fall("neu geschrieben, Zahlen als Zahlen", "", "ja", umbau(t, b[1], func(m map[string]any) {
		e := obj(m, "verificationMaterial", "tlogEntries", 0)
		for _, x := range []map[string]any{e, obj(e, "inclusionProof")} {
			for _, k := range []string{"logIndex", "integratedTime", "treeSize"} {
				if s, ok := x[k].(string); ok {
					x[k] = json.Number(s)
				}
			}
		}
	}), herkunftVorgabe)

	// Veränderungen am Bündel
	eintrag := func(m map[string]any) map[string]any { return obj(m, "verificationMaterial", "tlogEntries", 0) }
	beweis := func(m map[string]any) map[string]any { return obj(eintrag(m), "inclusionProof") }
	stand := func(m map[string]any, f func(note, unterschriften string) string) {
		cp := obj(beweis(m), "checkpoint")
		note, unterschriften, _ := strings.Cut(cp["envelope"].(string), "\n\n")
		cp["envelope"] = f(note+"\n", unterschriften)
	}
	plus := func(x map[string]any, k string, d int64) {
		n, err := strconv.ParseInt(x[k].(string), 10, 64)
		if err != nil {
			t.Fatal(err)
		}
		x[k] = strconv.FormatInt(n+d, 10)
	}
	for _, x := range []struct {
		name, wegen string
		f           func(m map[string]any)
	}{
		{"Format 0.2", "unbekanntes Format", func(m map[string]any) { m["mediaType"] = "application/vnd.dev.sigstore.bundle+json;version=0.2" }},
		{"ohne Umschlag", "ohne Umschlag", func(m map[string]any) { delete(m, "dsseEnvelope") }},
		{"ohne Zertifikat", "ohne Zertifikat", func(m map[string]any) { delete(obj(m, "verificationMaterial"), "certificate") }},
		{"anderer Inhaltstyp", "unbekannter Inhalt des Umschlags", func(m map[string]any) { obj(m, "dsseEnvelope")["payloadType"] = "application/json" }},
		{"zwei Signaturen", "genau eine Signatur", func(m map[string]any) {
			u := obj(m, "dsseEnvelope")
			u["signatures"] = append(u["signatures"].([]any), u["signatures"].([]any)[0])
		}},
		{"ohne Signatur", "genau eine Signatur", func(m map[string]any) { obj(m, "dsseEnvelope")["signatures"] = []any{} }},
		{"Zertifikat unlesbar", "Zertifikat unlesbar", func(m map[string]any) {
			obj(m, "verificationMaterial", "certificate")["rawBytes"] = b64([]byte("kein Zertifikat"))
		}},
		{"Zertifikat geändert", "nennt ein anderes Zertifikat", func(m map[string]any) {
			c := obj(m, "verificationMaterial", "certificate")
			c["rawBytes"] = kipp(c["rawBytes"], -1)
		}},
		{"Inhalt geändert", "nennt einen anderen Inhalt", func(m map[string]any) { u := obj(m, "dsseEnvelope"); u["payload"] = kipp(u["payload"], 100) }},
		{"Signatur geändert", "nennt eine andere Signatur", func(m map[string]any) {
			s := obj(m, "dsseEnvelope", "signatures", 0)
			s["sig"] = kipp(s["sig"], -1)
		}},
		{"ohne Einträge im Protokoll", "0 Einträge", func(m map[string]any) { obj(m, "verificationMaterial")["tlogEntries"] = []any{} }},
		{"Eintrag aus fremdem Protokoll", "kein Eintrag aus einem bekannten", func(m map[string]any) { obj(eintrag(m), "logId")["keyId"] = b64(make([]byte, 32)) }},
		{"Eintrag doppelt", "doppelt", func(m map[string]any) {
			vm := obj(m, "verificationMaterial")
			vm["tlogEntries"] = append(vm["tlogEntries"].([]any), vm["tlogEntries"].([]any)[0])
		}},
		{"Eintrag anderer Art", "unbekannte Art", func(m map[string]any) { obj(eintrag(m), "kindVersion")["kind"] = "hashedrekord" }},
		{"ohne Zusage", "ohne Zusage", func(m map[string]any) { delete(eintrag(m), "inclusionPromise") }},
		{"ohne Einschlussbeweis", "ohne Einschlussbeweis", func(m map[string]any) { delete(eintrag(m), "inclusionProof") }},
		{"Zusage geändert", "Zusage des Protokolls stimmt nicht", func(m map[string]any) {
			z := obj(eintrag(m), "inclusionPromise")
			z["signedEntryTimestamp"] = kipp(z["signedEntryTimestamp"], -1)
		}},
		{"Zeit um eine Sekunde verschoben", "Zusage des Protokolls stimmt nicht", func(m map[string]any) { plus(eintrag(m), "integratedTime", 1) }},
		{"Nummer des Eintrags geändert", "Zusage des Protokolls stimmt nicht", func(m map[string]any) { plus(eintrag(m), "logIndex", 1) }},
		{"Eintrag geändert", "Zusage des Protokolls stimmt nicht", func(m map[string]any) {
			e := eintrag(m)
			body, _ := base64.StdEncoding.DecodeString(e["canonicalizedBody"].(string))
			e["canonicalizedBody"] = b64(bytes.Replace(body, []byte(`"envelopeHash":{"algorithm":"sha256","value":"b`), []byte(`"envelopeHash":{"algorithm":"sha256","value":"c`), 1))
		}},
		{"Pfad geändert", "führt nicht zur genannten Wurzel", func(m map[string]any) { h := beweis(m)["hashes"].([]any); h[3] = kipp(h[3], 0) }},
		{"Pfad gekürzt", "Pfad hat die falsche Länge", func(m map[string]any) { p := beweis(m); p["hashes"] = p["hashes"].([]any)[1:] }},
		{"Wurzel geändert", "führt nicht zur genannten Wurzel", func(m map[string]any) { p := beweis(m); p["rootHash"] = kipp(p["rootHash"], 0) }},
		{"Größe des Baums geändert", "Einschlussbeweis", func(m map[string]any) { plus(beweis(m), "treeSize", 1) }},
		{"Platz im Baum geändert", "Einschlussbeweis", func(m map[string]any) { plus(beweis(m), "logIndex", 1) }},
		{"Platz hinter dem Ende", "hinter dem Ende", func(m map[string]any) { plus(beweis(m), "logIndex", 8) }},
		{"Stand nennt andere Größe", "andere Wurzel oder Größe", func(m map[string]any) {
			stand(m, func(note, u string) string {
				return strings.Replace(note, "\n285381208\n", "\n285381209\n", 1) + "\n" + u
			})
		}},
		{"Stand mit Zusatzzeile", "Unterschrift des Protokolls unter seinem Stand stimmt nicht", func(m map[string]any) {
			stand(m, func(note, u string) string { return note + "Timestamp: 1\n\n" + u })
		}},
		{"Unterschrift unter dem Stand geändert", "Unterschrift des Protokolls unter seinem Stand stimmt nicht", func(m map[string]any) {
			stand(m, func(note, u string) string {
				wer, sig, _ := strings.Cut(strings.TrimSuffix(strings.TrimPrefix(u, "\u2014 "), "\n"), " ")
				return note + "\n\u2014 " + wer + " " + kipp(sig, -1) + "\n"
			})
		}},
		{"Stand von einem Fremden unterschrieben", "nicht vom Protokoll", func(m map[string]any) {
			stand(m, func(note, u string) string {
				wer, sig, _ := strings.Cut(strings.TrimSuffix(strings.TrimPrefix(u, "\u2014 "), "\n"), " ")
				return note + "\n\u2014 " + wer + " " + kipp(sig, 0) + "\n"
			})
		}},
		{"Stand ohne Unterschrift", "unlesbar", func(m map[string]any) { stand(m, func(note, u string) string { return note + "\n" }) }},
		// Wer Pfad, Wurzel und Stand zueinander passend umbaut, scheitert an der Unterschrift des Protokolls
		{"Pfad, Wurzel und Stand passend umgebaut", "Unterschrift des Protokolls unter seinem Stand stimmt nicht", func(m map[string]any) {
			e, p := eintrag(m), beweis(m)
			h := p["hashes"].([]any)
			h[len(h)-1] = kipp(h[len(h)-1], 0)
			var pfad [][]byte
			for _, x := range h {
				roh, _ := base64.StdEncoding.DecodeString(x.(string))
				pfad = append(pfad, roh)
			}
			body, _ := base64.StdEncoding.DecodeString(e["canonicalizedBody"].(string))
			index, _ := strconv.ParseUint(p["logIndex"].(string), 10, 64)
			groesse, _ := strconv.ParseUint(p["treeSize"].(string), 10, 64)
			wurzel, err := merkleWurzel(index, groesse, merkleBlatt(body), pfad)
			if err != nil {
				t.Fatal(err)
			}
			alt := p["rootHash"].(string)
			p["rootHash"] = b64(wurzel)
			stand(m, func(note, u string) string { return strings.Replace(note, alt, b64(wurzel), 1) + "\n" + u })
		}},
	} {
		orakel := "nein"
		if x.name == "Format 0.2" || x.name == "Eintrag anderer Art" {
			orakel = "egal" // die Bibliothek liest darüber hinweg (Stand sigstore-go 1.4.2), dieses Programm nicht
		}
		fall(x.name, x.wegen, orakel, umbau(t, b[1], x.f), herkunftVorgabe)
	}

	// Jede Angabe der Vorgabe wird verglichen: Weicht eine ab oder fehlt sie, gilt die Bescheinigung nicht.
	// Die Bibliothek bekommt vom Orakel nur Inhaber und Aussteller genannt, die übrigen Angaben prüft sie nicht.
	typ := reflect.TypeOf(herkunftVorgabe)
	for i := 0; i < typ.NumField(); i++ {
		for _, wert := range []string{"", "x"} {
			soll := herkunftVorgabe
			f := reflect.ValueOf(&soll).Elem().Field(i)
			if wert != "" {
				wert = f.String() + wert
			}
			f.SetString(wert)
			orakel := "ja"
			if n := typ.Field(i).Name; n == "Ablauf" || n == "Aussteller" {
				orakel = "nein"
				if wert == "" {
					orakel = "-" // ohne Inhaber oder Aussteller lässt sich die Bibliothek nicht fragen
				}
			}
			fall(fmt.Sprintf("verlangt ist %s „%s“", typ.Field(i).Name, wert), "verlangt ist", orakel, b[1], soll)
		}
	}

	// Veränderungen an den Vertrauensdaten
	vorher, nachher := "2026-12-29T17:00:00Z", "2026-12-29T18:00:00Z"
	for _, x := range []struct {
		name, wegen string
		f           func(m map[string]any)
	}{
		{"Zertifikatsprotokoll unbekannt", "kein gültiger Zeitstempel", func(m map[string]any) { m["ctlogs"] = m["ctlogs"].([]any)[:1] }},
		{"Zertifikatsprotokoll endete vorher", "kein gültiger Zeitstempel", func(m map[string]any) {
			obj(m, "ctlogs", 1, "publicKey", "validFor")["end"] = vorher
		}},
		{"Stelle unbekannt", "stammt nicht von Sigstore", func(m map[string]any) { m["certificateAuthorities"] = m["certificateAuthorities"].([]any)[:1] }},
		{"Stelle endete vorher", "stammt nicht von Sigstore", func(m map[string]any) { obj(m, "certificateAuthorities", 1, "validFor")["end"] = vorher }},
		{"Stelle begann später", "stammt nicht von Sigstore", func(m map[string]any) { obj(m, "certificateAuthorities", 1, "validFor")["start"] = nachher }},
		{"Schlüssel des Protokolls endete vorher", "Schlüssel des Protokolls galt", func(m map[string]any) { obj(m, "tlogs", 0, "publicKey", "validFor")["end"] = vorher }},
		{"Schlüssel des Protokolls begann später", "Schlüssel des Protokolls galt", func(m map[string]any) { obj(m, "tlogs", 0, "publicKey", "validFor")["start"] = nachher }},
	} {
		out = append(out, herkunftFall{name: "echt, Vertrauensdaten: " + x.name, wurzel: umbau(t, herkunftWurzel, x.f), buendel: b[1], paket: echtZip, sum: echtZipSum, soll: herkunftVorgabe, wegen: x.wegen, orakel: "nein"})
	}
	return out
}

// ---------------------------------------------------------------- eigene Welt

var testZeit = time.Date(2027, 3, 1, 12, 0, 0, 0, time.UTC)

// testWelt ist ein Sigstore im Kleinen: Wurzel und Zwischenstelle, ein Transparenzprotokoll und ein Zertifikatsprotokoll.
type testWelt struct {
	t                    *testing.T
	wurzelKey, stelleKey *ecdsa.PrivateKey
	wurzel, stelle       *x509.Certificate
	rekor, ct            *ecdsa.PrivateKey
	wurzelJSON           []byte
	nr                   int64
}

func testKey(t *testing.T, kurve elliptic.Curve) *ecdsa.PrivateKey {
	t.Helper()
	k, err := ecdsa.GenerateKey(kurve, rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	return k
}

// keyID nennt die Kennung eines Protokolls: SHA-256 über seinen öffentlichen Schlüssel.
func keyID(pub *ecdsa.PublicKey) (spki, id []byte) {
	spki, err := x509.MarshalPKIXPublicKey(pub)
	if err != nil {
		panic(err)
	}
	sum := sha256.Sum256(spki)
	return spki, sum[:]
}

func testSig(t *testing.T, key *ecdsa.PrivateKey, daten []byte) []byte {
	t.Helper()
	h := sha256.Sum256(daten)
	hash := h[:]
	if key.Curve == elliptic.P384() {
		g := sha512.Sum384(daten)
		hash = g[:]
	}
	sig, err := ecdsa.SignASN1(rand.Reader, key, hash)
	if err != nil {
		t.Fatal(err)
	}
	return sig
}

func neueWelt(t *testing.T) *testWelt {
	t.Helper()
	w := &testWelt{t: t, nr: 100}
	w.wurzelKey, w.stelleKey = testKey(t, elliptic.P256()), testKey(t, elliptic.P256())
	w.rekor, w.ct = testKey(t, elliptic.P256()), testKey(t, elliptic.P256())
	w.wurzel = w.neueStelle("Testwurzel", w.wurzelKey, nil, nil)
	w.stelle = w.neueStelle("Teststelle", w.stelleKey, w.wurzel, w.wurzelKey)
	w.wurzelJSON = w.vertrauensdaten(nil)
	return w
}

func (w *testWelt) neueStelle(name string, key *ecdsa.PrivateKey, eltern *x509.Certificate, elternKey *ecdsa.PrivateKey) *x509.Certificate {
	w.t.Helper()
	w.nr++
	vorlage := &x509.Certificate{SerialNumber: big.NewInt(w.nr), Subject: pkix.Name{Organization: []string{"SC Cockpit Test"}, CommonName: name},
		NotBefore: testZeit.AddDate(-2, 0, 0), NotAfter: testZeit.AddDate(5, 0, 0), IsCA: true, BasicConstraintsValid: true, KeyUsage: x509.KeyUsageCertSign | x509.KeyUsageCRLSign}
	if eltern == nil {
		eltern, elternKey = vorlage, key
	} else {
		vorlage.ExtKeyUsage, vorlage.MaxPathLenZero = []x509.ExtKeyUsage{x509.ExtKeyUsageCodeSigning}, true
	}
	der, err := x509.CreateCertificate(rand.Reader, vorlage, eltern, &key.PublicKey, elternKey)
	if err != nil {
		w.t.Fatal(err)
	}
	c, err := x509.ParseCertificate(der)
	if err != nil {
		w.t.Fatal(err)
	}
	return c
}

// vertrauensdaten schreibt die Welt so auf wie Sigstore seine eigene (trusted_root.json).
func (w *testWelt) vertrauensdaten(aendern func(m map[string]any)) []byte {
	beginn := testZeit.AddDate(-1, 0, 0).Format(time.RFC3339)
	protokoll := func(adresse string, pub *ecdsa.PublicKey) map[string]any {
		spki, id := keyID(pub)
		return map[string]any{"baseUrl": adresse, "hashAlgorithm": "SHA2_256", "logId": map[string]any{"keyId": b64(id)},
			"publicKey": map[string]any{"rawBytes": b64(spki), "keyDetails": "PKIX_ECDSA_P256_SHA_256", "validFor": map[string]any{"start": beginn}}}
	}
	m := map[string]any{
		"mediaType": "application/vnd.dev.sigstore.trustedroot+json;version=0.1",
		"tlogs":     []any{protokoll("https://rekor.test", &w.rekor.PublicKey)},
		"ctlogs":    []any{protokoll("https://ct.test", &w.ct.PublicKey)},
		"certificateAuthorities": []any{map[string]any{"subject": map[string]any{"organization": "SC Cockpit Test", "commonName": "Teststelle"}, "uri": "https://fulcio.test",
			"certChain": map[string]any{"certificates": []any{map[string]any{"rawBytes": b64(w.stelle.Raw)}, map[string]any{"rawBytes": b64(w.wurzel.Raw)}}},
			"validFor":  map[string]any{"start": beginn}}},
		"timestampAuthorities": []any{},
	}
	if aendern != nil {
		aendern(m)
	}
	out, err := json.Marshal(m)
	if err != nil {
		w.t.Fatal(err)
	}
	return out
}

// nachweisPlan beschreibt eine Bescheinigung. plan() liefert eine, die gilt; die Fälle ändern daran je eine Sache.
type nachweisPlan struct {
	felder             map[int]string // Angaben von Fulcio im Zertifikat, nach ihrer Nummer
	rohFelder          map[int][]byte // Angaben von Fulcio, deren Wert schon fertig in DER dasteht (für Werte, die keine Zeichenkette sind)
	inhaber, mail      []string
	von, bis           time.Time // Gültigkeit des Zertifikats
	eku                []x509.ExtKeyUsage
	kurve              elliptic.Curve
	stelle             *x509.Certificate // wer das Zertifikat ausstellt
	stelleKey          *ecdsa.PrivateKey
	sct                string            // Zeitstempel des Zertifikatsprotokolls: "" gültig, sonst fehlt, unbekannt, falsch, vorBeginn, andererAussteller
	zeit               time.Time         // Zeit laut Transparenzprotokoll
	nummer             int64             // Nummer des Eintrags
	index, groesse     int               // Platz im Baum und Größe des Baums
	standGroesse       int               // Größe, die der Stand nennt (0: dieselbe)
	setKey, standKey   *ecdsa.PrivateKey // wer Zusage und Stand unterschreibt (leer: das Protokoll)
	zeuge              bool              // unter dem Stand steht noch die Unterschrift eines Fremden
	name               string            // Paket, das die Bescheinigung nennt
	sum                [sha256.Size]byte
	aussageTyp, artTyp string
}

func (w *testWelt) plan() nachweisPlan {
	s := herkunftVorgabe
	return nachweisPlan{
		felder: map[int]string{8: s.Aussteller, 9: s.Ablauf, 11: s.Rechner, 12: s.Repo, 13: "c0ffee", 14: s.Zweig, 15: s.RepoID, 18: s.Ablauf,
			20: "workflow_dispatch", 21: s.Repo + "/actions/runs/1/attempts/1", 22: "public", 23: s.Umgebung},
		inhaber: []string{s.Ablauf}, von: testZeit.Add(-time.Minute), bis: testZeit.Add(9 * time.Minute),
		eku: []x509.ExtKeyUsage{x509.ExtKeyUsageCodeSigning}, kurve: elliptic.P256(), stelle: w.stelle, stelleKey: w.stelleKey,
		zeit: testZeit, nummer: 4711, index: 5, groesse: 11,
		name: "SC-Cockpit-9.9.9.zip", sum: sha256.Sum256([]byte("Paket")), aussageTyp: aussageTyp, artTyp: herkunftsTyp,
	}
}

// zertifikat stellt aus, wie Fulcio es tut: erst ohne Zeitstempel, den unterschriebenen Teil davon bekommt das
// Zertifikatsprotokoll, und dessen Zeitstempel steht dann im fertigen Zertifikat.
func (w *testWelt) zertifikat(p nachweisPlan) (*x509.Certificate, *ecdsa.PrivateKey) {
	t := w.t
	t.Helper()
	key := testKey(t, p.kurve)
	w.nr++
	vorlage := &x509.Certificate{SerialNumber: big.NewInt(w.nr), NotBefore: p.von, NotAfter: p.bis, KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: p.eku, EmailAddresses: p.mail}
	for _, s := range p.inhaber {
		u, err := url.Parse(s)
		if err != nil {
			t.Fatal(err)
		}
		vorlage.URIs = append(vorlage.URIs, u)
	}
	var nrn []int
	for nr := range p.felder {
		nrn = append(nrn, nr)
	}
	sort.Ints(nrn)
	for _, nr := range nrn {
		der, err := asn1.MarshalWithParams(p.felder[nr], "utf8")
		if err != nil {
			t.Fatal(err)
		}
		vorlage.ExtraExtensions = append(vorlage.ExtraExtensions, pkix.Extension{Id: append(append(asn1.ObjectIdentifier{}, oidFulcio...), nr), Value: der})
	}
	nrn = nil
	for nr := range p.rohFelder {
		nrn = append(nrn, nr)
	}
	sort.Ints(nrn)
	for _, nr := range nrn {
		vorlage.ExtraExtensions = append(vorlage.ExtraExtensions, pkix.Extension{Id: append(append(asn1.ObjectIdentifier{}, oidFulcio...), nr), Value: p.rohFelder[nr]})
	}
	stelle := func() *x509.Certificate {
		der, err := x509.CreateCertificate(rand.Reader, vorlage, p.stelle, &key.PublicKey, p.stelleKey)
		if err != nil {
			t.Fatal(err)
		}
		c, err := x509.ParseCertificate(der)
		if err != nil {
			t.Fatal(err)
		}
		return c
	}
	vor := stelle()
	if p.sct == "fehlt" {
		return vor, key
	}
	vorlage.ExtraExtensions = append(vorlage.ExtraExtensions, pkix.Extension{Id: oidSCT, Value: w.zeitstempel(p, vor.RawTBSCertificate)})
	fertig := stelle()
	// Gegenrechnung zu ohneSCT: Aus dem fertigen Zertifikat muss wieder genau das werden, was das Protokoll unterschrieben hat
	if tbs, err := ohneSCT(fertig.RawTBSCertificate); err != nil || !bytes.Equal(tbs, vor.RawTBSCertificate) {
		t.Fatalf("ohneSCT stellt den unterschriebenen Teil nicht wieder her: %v", err)
	}
	return fertig, key
}

// zeitstempel baut die Liste mit einem Zeitstempel des Zertifikatsprotokolls (RFC 6962, 3.2 und 3.3).
func (w *testWelt) zeitstempel(p nachweisPlan, tbs []byte) []byte {
	t := w.t
	key, sigKey, aussteller := w.ct, w.ct, p.stelle
	ms := uint64(p.von.UnixMilli())
	switch p.sct {
	case "unbekannt":
		key = testKey(t, elliptic.P256())
		sigKey = key
	case "falsch":
		sigKey = testKey(t, elliptic.P256())
	case "vorBeginn":
		ms = uint64(testZeit.AddDate(-1, -1, 0).UnixMilli())
	case "andererAussteller":
		aussteller = w.wurzel
	}
	_, id := keyID(&key.PublicKey)
	hash := sha256.Sum256(aussteller.RawSubjectPublicKeyInfo)
	var d bytes.Buffer
	d.Write([]byte{0, 0})
	binary.Write(&d, binary.BigEndian, ms)
	d.Write([]byte{0, 1})
	d.Write(hash[:])
	d.Write([]byte{byte(len(tbs) >> 16), byte(len(tbs) >> 8), byte(len(tbs))})
	d.Write(tbs)
	d.Write([]byte{0, 0})
	sig := testSig(t, sigKey, d.Bytes())
	var s bytes.Buffer
	s.WriteByte(0)
	s.Write(id)
	binary.Write(&s, binary.BigEndian, ms)
	s.Write([]byte{0, 0, 4, 3, byte(len(sig) >> 8), byte(len(sig))})
	s.Write(sig)
	liste := append([]byte{byte(s.Len() >> 8), byte(s.Len())}, s.Bytes()...)
	der, err := asn1.Marshal(append([]byte{byte(len(liste) >> 8), byte(len(liste))}, liste...))
	if err != nil {
		t.Fatal(err)
	}
	return der
}

func (p nachweisPlan) aussage() []byte {
	b, _ := json.Marshal(map[string]any{"_type": p.aussageTyp, "predicateType": p.artTyp, "predicate": map[string]any{"buildDefinition": map[string]any{"buildType": "test"}},
		"subject": []any{map[string]any{"name": "anderes.txt", "digest": map[string]string{"sha256": strings.Repeat("00", sha256.Size)}},
			map[string]any{"name": p.name, "digest": map[string]string{"sha256": hex.EncodeToString(p.sum[:])}}}})
	return b
}

// MTH und PATH aus RFC 6962, 2.1, wörtlich und mit eigener Rechnung: die Gegenprobe zu merkleWurzel.
func rfcBlatt(inhalt []byte) []byte {
	h := sha256.Sum256(append([]byte{0}, inhalt...))
	return h[:]
}

func rfcTeilung(n int) int { // größte Zweierpotenz kleiner als n
	k := 1
	for k*2 < n {
		k *= 2
	}
	return k
}

func rfcBaum(blaetter [][]byte) []byte {
	if len(blaetter) == 1 {
		return blaetter[0]
	}
	k := rfcTeilung(len(blaetter))
	h := sha256.Sum256(append(append([]byte{1}, rfcBaum(blaetter[:k])...), rfcBaum(blaetter[k:])...))
	return h[:]
}

func rfcPfad(m int, blaetter [][]byte) [][]byte {
	if len(blaetter) == 1 {
		return nil
	}
	k := rfcTeilung(len(blaetter))
	if m < k {
		return append(rfcPfad(m, blaetter[:k]), rfcBaum(blaetter[k:]))
	}
	return append(rfcPfad(m-k, blaetter[k:]), rfcBaum(blaetter[:k]))
}

func testBaum(n int) [][]byte {
	blaetter := make([][]byte, n)
	for i := range blaetter {
		blaetter[i] = rfcBlatt([]byte(fmt.Sprint("Nachbar ", i)))
	}
	return blaetter
}

// eintrag trägt eine Signatur in das Transparenzprotokoll ein: Inhalt des Eintrags, Zusage, Platz im Baum, Stand.
func (w *testWelt) eintrag(p nachweisPlan, inhalt, sig []byte, blatt *x509.Certificate) map[string]any {
	t := w.t
	t.Helper()
	_, logID := keyID(&w.rekor.PublicKey)
	ih, uh := sha256.Sum256(inhalt), sha256.Sum256(append([]byte("Umschlag "), inhalt...))
	body, err := json.Marshal(map[string]any{"apiVersion": "0.0.1", "kind": "dsse", "spec": map[string]any{
		"envelopeHash": map[string]any{"algorithm": "sha256", "value": hex.EncodeToString(uh[:])},
		"payloadHash":  map[string]any{"algorithm": "sha256", "value": hex.EncodeToString(ih[:])},
		"signatures":   []any{map[string]any{"signature": b64(sig), "verifier": b64(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: blatt.Raw}))}}}})
	if err != nil {
		t.Fatal(err)
	}
	zusage, err := json.Marshal(map[string]any{"body": b64(body), "integratedTime": p.zeit.Unix(), "logID": hex.EncodeToString(logID), "logIndex": p.nummer})
	if err != nil {
		t.Fatal(err)
	}
	setKey, standKey := w.rekor, w.rekor
	if p.setKey != nil {
		setKey = p.setKey
	}
	if p.standKey != nil {
		standKey = p.standKey
	}
	blaetter := testBaum(p.groesse)
	blaetter[p.index] = rfcBlatt(body)
	wurzel := rfcBaum(blaetter)
	groesse := p.groesse
	if p.standGroesse != 0 {
		groesse = p.standGroesse
	}
	note := fmt.Sprintf("rekor.test - 1\n%d\n%s\n", groesse, b64(wurzel))
	text := note + "\n\u2014 rekor.test " + b64(append(bytes.Clone(logID[:4]), testSig(t, standKey, []byte(note))...)) + "\n"
	if p.zeuge {
		zk := testKey(t, elliptic.P256())
		_, zid := keyID(&zk.PublicKey)
		text += "\u2014 zeuge.test " + b64(append(bytes.Clone(zid[:4]), testSig(t, zk, []byte(note))...)) + "\n"
	}
	pfad := []any{}
	for _, h := range rfcPfad(p.index, blaetter) {
		pfad = append(pfad, b64(h))
	}
	return map[string]any{
		"logIndex": fmt.Sprint(p.nummer), "logId": map[string]any{"keyId": b64(logID)}, "kindVersion": map[string]any{"kind": "dsse", "version": "0.0.1"},
		"integratedTime": fmt.Sprint(p.zeit.Unix()), "inclusionPromise": map[string]any{"signedEntryTimestamp": b64(testSig(t, setKey, zusage))},
		"inclusionProof": map[string]any{"logIndex": fmt.Sprint(p.index), "rootHash": b64(wurzel), "treeSize": fmt.Sprint(p.groesse), "hashes": pfad,
			"checkpoint": map[string]any{"envelope": text}},
		"canonicalizedBody": b64(body),
	}
}

func testBuendel(t *testing.T, blatt *x509.Certificate, inhalt, sig []byte, eintraege ...map[string]any) []byte {
	t.Helper()
	liste := []any{}
	for _, e := range eintraege {
		liste = append(liste, e)
	}
	b, err := json.Marshal(map[string]any{"mediaType": buendelTypV03,
		"verificationMaterial": map[string]any{"certificate": map[string]any{"rawBytes": b64(blatt.Raw)}, "tlogEntries": liste, "timestampVerificationData": map[string]any{}},
		"dsseEnvelope":         map[string]any{"payload": b64(inhalt), "payloadType": inTotoTyp, "signatures": []any{map[string]any{"sig": b64(sig)}}}})
	if err != nil {
		t.Fatal(err)
	}
	return b
}

// buendel baut nach Plan eine ganze Bescheinigung.
func (w *testWelt) buendel(p nachweisPlan) []byte {
	w.t.Helper()
	blatt, key := w.zertifikat(p)
	inhalt := p.aussage()
	sig := testSig(w.t, key, dssePAE(inTotoTyp, inhalt))
	return testBuendel(w.t, blatt, inhalt, sig, w.eintrag(p, inhalt, sig, blatt))
}

func (w *testWelt) faelle() []herkunftFall {
	t := w.t
	t.Helper()
	gut := w.plan()
	var out []herkunftFall
	fall := func(name, wegen, orakel string, buendel []byte) {
		out = append(out, herkunftFall{name: "eigene Welt: " + name, wurzel: w.wurzelJSON, buendel: buendel, paket: gut.name, sum: gut.sum, soll: herkunftVorgabe, wegen: wegen, orakel: orakel})
	}
	mit := func(f func(p *nachweisPlan)) []byte {
		p := w.plan()
		f(&p)
		return w.buendel(p)
	}
	// teile baut die Stücke einzeln, damit ein Fall sie falsch zusammensetzen kann
	teile := func() (nachweisPlan, *x509.Certificate, *ecdsa.PrivateKey, []byte, []byte) {
		p := w.plan()
		blatt, key := w.zertifikat(p)
		inhalt := p.aussage()
		return p, blatt, key, inhalt, testSig(t, key, dssePAE(inTotoTyp, inhalt))
	}
	fremd := neueWelt(t) // eine zweite Welt, der diese nicht traut

	// --- wird angenommen
	fall("gültig", "", "ja", w.buendel(gut))
	fall("einziger Eintrag im Baum", "", "ja", mit(func(p *nachweisPlan) { p.index, p.groesse = 0, 1 }))
	fall("letzter Eintrag im Baum", "", "ja", mit(func(p *nachweisPlan) { p.index = p.groesse - 1 }))
	fall("großer Baum", "", "ja", mit(func(p *nachweisPlan) { p.index, p.groesse = 600, 1000 }))
	fall("weitere Angaben im Zertifikat", "", "ja", mit(func(p *nachweisPlan) {
		p.felder[10], p.felder[19], p.felder[24] = "abc", "def", "repo:thedeadflint-cpu/sc-cockpit:environment:freigabe"
	}))
	// Eine Angabe, die Fulcio erst künftig einführt, darf jede Form haben (hier eine Zahl statt einer Zeichenkette).
	fall("künftige Angabe im Zertifikat, die keine Zeichenkette ist", "", "ja", mit(func(p *nachweisPlan) {
		p.rohFelder = map[int][]byte{fulcioBekannt + 1: {2, 1, 5}}
	}))
	{
		p, blatt, _, inhalt, sig := teile()
		fall("dazu ein Eintrag aus einem fremden Protokoll", "", "ja", testBuendel(t, blatt, inhalt, sig, fremd.eintrag(p, inhalt, sig, blatt), w.eintrag(p, inhalt, sig, blatt)))
		q := p
		q.nummer, q.index = p.nummer+1, 2
		fall("zwei Einträge im selben Protokoll", "", "ja", testBuendel(t, blatt, inhalt, sig, w.eintrag(p, inhalt, sig, blatt), w.eintrag(q, inhalt, sig, blatt)))
	}

	// --- wer hat signiert: Jede Angabe im Zertifikat zählt. Die Bibliothek vergleicht nur Inhaber und Aussteller.
	fall("ohne Umgebung", "nennt als Umgebung „“", "ja", mit(func(p *nachweisPlan) { delete(p.felder, 23) }))
	fall("andere Umgebung", "nennt als Umgebung „test“", "ja", mit(func(p *nachweisPlan) { p.felder[23] = "test" }))
	fall("gleichnamiges, neu angelegtes Repository", "Kennung des Repositorys", "ja", mit(func(p *nachweisPlan) { p.felder[15] = "1507864781" }))
	fall("anderes Repository", "nennt als Repository", "ja", mit(func(p *nachweisPlan) { p.felder[12] = "https://github.com/jemand/sc-cockpit" }))
	fall("anderer Zweig", "nennt als Zweig", "ja", mit(func(p *nachweisPlan) { p.felder[14] = "refs/heads/umbau" }))
	fall("Ablauf vom Stand eines anderen Zweigs", "nennt als Inhaber", "nein", mit(func(p *nachweisPlan) {
		ab := strings.Replace(herkunftVorgabe.Ablauf, "@refs/heads/main", "@refs/heads/umbau", 1)
		p.inhaber, p.felder[9], p.felder[18], p.felder[14] = []string{ab}, ab, ab, "refs/heads/umbau"
	}))
	fall("anderer Ablauf desselben Repositorys", "nennt als Inhaber", "nein", mit(func(p *nachweisPlan) {
		ab := strings.Replace(herkunftVorgabe.Ablauf, "version.yml", "pruefen.yml", 1)
		p.inhaber, p.felder[9], p.felder[18] = []string{ab}, ab, ab
	}))
	fall("von einem anderen Ablauf aus gestartet", "nennt als gestarteter Ablauf", "ja", mit(func(p *nachweisPlan) {
		p.felder[18] = strings.Replace(herkunftVorgabe.Ablauf, "version.yml", "pruefen.yml", 1)
	}))
	fall("signierender Ablauf weicht ab", "nennt als signierender Ablauf", "ja", mit(func(p *nachweisPlan) {
		p.felder[9] = "https://github.com/jemand/anderes/.github/workflows/bauen.yml@refs/heads/main"
	}))
	fall("selbst betriebener Rechner", "nennt als Rechner „self-hosted“", "ja", mit(func(p *nachweisPlan) { p.felder[11] = "self-hosted" }))
	fall("Kennung nicht von GitHub Actions", "Aussteller der Kennung", "nein", mit(func(p *nachweisPlan) { p.felder[8] = "https://accounts.google.com" }))
	fall("ohne Angaben von Fulcio", "Aussteller der Kennung", "nein", mit(func(p *nachweisPlan) { p.felder = nil }))
	fall("heutige Angabe im Zertifikat, die keine Zeichenkette ist", "Angabe im Zertifikat unlesbar", "nein", mit(func(p *nachweisPlan) {
		p.rohFelder = map[int][]byte{10: {2, 1, 5}}
	}))
	fall("zwei Inhaber", "nicht genau einen Ablauf", "egal", mit(func(p *nachweisPlan) { p.inhaber = append(p.inhaber, "https://github.com/jemand/anderes") }))
	fall("Inhaber dazu mit E-Mail", "nicht genau einen Ablauf", "egal", mit(func(p *nachweisPlan) { p.mail = []string{"jemand@example.com"} }))
	fall("Inhaber nur mit E-Mail", "nicht genau einen Ablauf", "nein", mit(func(p *nachweisPlan) { p.inhaber, p.mail = nil, []string{"jemand@example.com"} }))

	// --- Zertifikat
	fall("Zertifikat war zur Zeit der Signatur abgelaufen", "galt zur Zeit der Signatur nicht", "nein", mit(func(p *nachweisPlan) { p.zeit = p.bis.Add(time.Minute) }))
	fall("Zertifikat galt zur Zeit der Signatur noch nicht", "galt zur Zeit der Signatur nicht", "nein", mit(func(p *nachweisPlan) { p.zeit = p.von.Add(-time.Minute) }))
	fall("Zertifikat nicht zum Signieren von Code", "stammt nicht von Sigstore", "nein", mit(func(p *nachweisPlan) { p.eku = []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth} }))
	fall("Zertifikat von fremder Stelle", "stammt nicht von Sigstore", "nein", mit(func(p *nachweisPlan) { p.stelle, p.stelleKey = fremd.stelle, fremd.stelleKey }))
	fall("Zertifikat unmittelbar von der Wurzel", "", "ja", mit(func(p *nachweisPlan) { p.stelle, p.stelleKey = w.wurzel, w.wurzelKey }))
	fall("Schlüssel auf anderer Kurve", "keinen Schlüssel ECDSA P-256", "egal", mit(func(p *nachweisPlan) { p.kurve = elliptic.P384() }))
	{
		p, blatt, _, inhalt, sig := teile()
		q := p
		q.nummer, q.zeit = p.nummer+1, p.bis.Add(time.Hour)
		fall("zweiter Eintrag nach Ablauf des Zertifikats", "galt zur Zeit der Signatur nicht", "nein", testBuendel(t, blatt, inhalt, sig, w.eintrag(p, inhalt, sig, blatt), w.eintrag(q, inhalt, sig, blatt)))
	}

	// --- Zertifikatsprotokoll
	fall("ohne Zeitstempel des Zertifikatsprotokolls", "trägt keinen Zeitstempel", "nein", mit(func(p *nachweisPlan) { p.sct = "fehlt" }))
	fall("Zeitstempel eines unbekannten Protokolls", "kein gültiger Zeitstempel", "nein", mit(func(p *nachweisPlan) { p.sct = "unbekannt" }))
	fall("Zeitstempel falsch unterschrieben", "kein gültiger Zeitstempel", "nein", mit(func(p *nachweisPlan) { p.sct = "falsch" }))
	fall("Zeitstempel aus der Zeit vor dem Protokoll", "kein gültiger Zeitstempel", "nein", mit(func(p *nachweisPlan) { p.sct = "vorBeginn" }))
	fall("Zeitstempel für einen anderen Aussteller", "kein gültiger Zeitstempel", "nein", mit(func(p *nachweisPlan) { p.sct = "andererAussteller" }))

	// --- Transparenzprotokoll
	fall("Zusage von fremdem Schlüssel", "Zusage des Protokolls stimmt nicht", "nein", mit(func(p *nachweisPlan) { p.setKey = fremd.rekor }))
	fall("Stand von fremdem Schlüssel", "Unterschrift des Protokolls unter seinem Stand stimmt nicht", "nein", mit(func(p *nachweisPlan) { p.standKey = fremd.rekor }))
	fall("Stand trägt dazu eine fremde Unterschrift", "nicht vom Protokoll", "nein", mit(func(p *nachweisPlan) { p.zeuge = true }))
	fall("Stand nennt eine andere Größe als der Beweis", "andere Wurzel oder Größe", "ja", mit(func(p *nachweisPlan) { p.standGroesse = p.groesse + 1 }))
	{
		p, blatt, key, inhalt, sig := teile()
		q := p
		q.name = "anderes-Paket.zip"
		anders := q.aussage()
		fall("Eintrag gehört zu anderem Inhalt", "nennt einen anderen Inhalt", "nein", testBuendel(t, blatt, inhalt, sig, w.eintrag(p, anders, sig, blatt)))
		fall("Eintrag gehört zu anderer Signatur", "nennt eine andere Signatur", "nein", testBuendel(t, blatt, inhalt, sig, w.eintrag(p, inhalt, testSig(t, key, dssePAE(inTotoTyp, inhalt)), blatt)))
		zweites, _ := w.zertifikat(p)
		fall("Eintrag gehört zu anderem Zertifikat", "nennt ein anderes Zertifikat", "nein", testBuendel(t, blatt, inhalt, sig, w.eintrag(p, inhalt, sig, zweites)))
		// Signatur und Eintrag passen zueinander, aber nicht zum Inhalt: Hier fällt erst die Signatur selbst auf
		falsch := testSig(t, key, dssePAE(inTotoTyp, anders))
		fall("Signatur über anderen Inhalt", "Signatur passt nicht zum Inhalt", "nein", testBuendel(t, blatt, inhalt, falsch, w.eintrag(p, inhalt, falsch, blatt)))
		fall("Signatur über anderen Inhaltstyp", "Signatur passt nicht zum Inhalt", "nein", func() []byte {
			s := testSig(t, key, dssePAE("application/json", inhalt))
			return testBuendel(t, blatt, inhalt, s, w.eintrag(p, inhalt, s, blatt))
		}())
		fall("nur ein Eintrag aus einem fremden Protokoll", "kein Eintrag aus einem bekannten", "nein", testBuendel(t, blatt, inhalt, sig, fremd.eintrag(p, inhalt, sig, blatt)))
	}

	// --- was ist bescheinigt
	fall("Bescheinigung nennt die Datei unter anderem Namen", "nicht mit dieser Prüfsumme", "ja", mit(func(p *nachweisPlan) { p.name = "SC-Cockpit-9.9.8.zip" }))
	fall("Bescheinigung nennt eine andere Prüfsumme", "nicht mit dieser Prüfsumme", "nein", mit(func(p *nachweisPlan) { p.sum = sha256.Sum256([]byte("anderes Paket")) }))
	fall("Bescheinigung anderer Art", "keine Herkunftsangabe", "ja", mit(func(p *nachweisPlan) { p.artTyp = "https://in-toto.io/attestation/release/v0.2" }))
	fall("Aussage in anderem Format", "keine Herkunftsangabe", "egal", mit(func(p *nachweisPlan) { p.aussageTyp = "https://in-toto.io/Statement/v0.1" }))

	// --- Vertrauensdaten dieser Welt
	spaeter, frueher := testZeit.Add(time.Hour).Format(time.RFC3339), testZeit.Add(-time.Hour).Format(time.RFC3339)
	for _, x := range []struct {
		name, wegen string
		f           func(m map[string]any)
	}{
		{"Schlüssel des Protokolls galt noch nicht", "Schlüssel des Protokolls galt", func(m map[string]any) { obj(m, "tlogs", 0, "publicKey", "validFor")["start"] = spaeter }},
		{"Schlüssel des Protokolls galt nicht mehr", "Schlüssel des Protokolls galt", func(m map[string]any) { obj(m, "tlogs", 0, "publicKey", "validFor")["end"] = frueher }},
		{"Stelle galt noch nicht", "stammt nicht von Sigstore", func(m map[string]any) { obj(m, "certificateAuthorities", 0, "validFor")["start"] = spaeter }},
		{"Stelle galt nicht mehr", "stammt nicht von Sigstore", func(m map[string]any) { obj(m, "certificateAuthorities", 0, "validFor")["end"] = frueher }},
		{"Zertifikatsprotokoll galt nicht mehr", "kein gültiger Zeitstempel", func(m map[string]any) { obj(m, "ctlogs", 0, "publicKey", "validFor")["end"] = frueher }},
	} {
		out = append(out, herkunftFall{name: "eigene Welt, Vertrauensdaten: " + x.name, wurzel: w.vertrauensdaten(x.f), buendel: w.buendel(gut), paket: gut.name, sum: gut.sum, soll: herkunftVorgabe, wegen: x.wegen, orakel: "nein"})
	}
	// der echten Welt ist die eigene fremd, und umgekehrt
	out = append(out, herkunftFall{name: "eigene Welt gegen Sigstores Vertrauensdaten", wurzel: herkunftWurzel, buendel: w.buendel(gut), paket: gut.name, sum: gut.sum, soll: herkunftVorgabe, wegen: "kein Eintrag aus einem bekannten", orakel: "nein"})
	out = append(out, herkunftFall{name: "echte Bescheinigung gegen die eigene Welt", wurzel: w.wurzelJSON, buendel: echteBuendel(t)[1], paket: echtZip, sum: echtZipSum, soll: herkunftVorgabe, wegen: "kein Eintrag aus einem bekannten", orakel: "nein"})
	return out
}

func alleFaelle(t *testing.T) []herkunftFall {
	t.Helper()
	return append(echteFaelle(t), neueWelt(t).faelle()...)
}

func TestHerkunftFaelle(t *testing.T) {
	faelle := alleFaelle(t)
	gut := 0
	for _, f := range faelle {
		v, err := leseVertrauen(f.wurzel)
		if err != nil {
			t.Errorf("%s: %v", f.name, err)
			continue
		}
		_, err = v.pruefe(f.buendel, f.soll, f.paket, f.sum)
		switch {
		case f.wegen == "" && err != nil:
			t.Errorf("%s: abgelehnt: %v", f.name, err)
		case f.wegen != "" && err == nil:
			t.Errorf("%s: angenommen", f.name)
		case f.wegen != "" && !strings.Contains(err.Error(), f.wegen):
			t.Errorf("%s: abgelehnt, aber nicht wegen „%s“: %v", f.name, f.wegen, err)
		}
		if f.wegen == "" {
			gut++
		}
	}
	t.Logf("%d Fälle, %d davon gültig", len(faelle), gut)
}

// Gegenprobe mit der offiziellen Bibliothek sigstore-go. SCC_ORAKEL nennt das gebaute Programm aus
// pruefwerkzeug/herkunft-orakel. Regel: Was dieses Programm annimmt, nimmt auch die Bibliothek an. Strenger sein darf
// es, und wo es das ist, steht es im Fall (orakel „ja“ bei einem Fall, den dieses Programm ablehnt).
func TestHerkunftOrakel(t *testing.T) {
	orakel := os.Getenv("SCC_ORAKEL")
	if orakel == "" {
		t.Skip("SCC_ORAKEL nennt kein Orakel (pruefwerkzeug/herkunft-orakel)")
	}
	dir := t.TempDir()
	gefragt, strenger := 0, 0
	for i, f := range alleFaelle(t) {
		if f.orakel == "-" {
			continue
		}
		wd, bd := filepath.Join(dir, fmt.Sprintf("%03d-wurzel.json", i)), filepath.Join(dir, fmt.Sprintf("%03d-buendel.json", i))
		if err := os.WriteFile(wd, f.wurzel, 0o644); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(bd, f.buendel, 0o644); err != nil {
			t.Fatal(err)
		}
		out, err := exec.Command(orakel, wd, bd, hex.EncodeToString(f.sum[:]), f.soll.Ablauf, f.soll.Aussteller).CombinedOutput()
		code := 0
		if err != nil {
			ee, ok := err.(*exec.ExitError)
			if !ok {
				t.Fatalf("Orakel startet nicht: %v", err)
			}
			code = ee.ExitCode()
		}
		if code != 0 && code != 1 {
			t.Errorf("%s: Das Orakel konnte nicht prüfen (Ende %d): %s", f.name, code, out)
			continue
		}
		gefragt++
		bibliothek, wir := code == 0, false
		if v, err := leseVertrauen(f.wurzel); err == nil {
			_, err = v.pruefe(f.buendel, f.soll, f.paket, f.sum)
			wir = err == nil
		}
		antwort := strings.TrimSpace(string(out))
		switch {
		case wir && !bibliothek:
			t.Errorf("%s: Dieses Programm nimmt an, was die Bibliothek ablehnt: %s", f.name, antwort)
		case f.orakel == "ja" && !bibliothek:
			t.Errorf("%s: Die Bibliothek lehnt ab, erwartet war die Annahme: %s", f.name, antwort)
		case f.orakel == "nein" && bibliothek:
			t.Errorf("%s: Die Bibliothek nimmt an, erwartet war die Ablehnung", f.name)
		}
		if !wir && bibliothek {
			strenger++
		}
		if testing.Verbose() {
			t.Logf("%-70s wir %-5v Bibliothek %-5v %s", f.name, wir, bibliothek, antwort)
		}
	}
	t.Logf("%d Fälle mit der Bibliothek verglichen, in %d davon ist dieses Programm strenger", gefragt, strenger)
}

// merkleWurzel gegen die Rechnung aus dem RFC: jeder Platz in jedem Baum bis 70 Blätter.
func TestMerkleWurzel(t *testing.T) {
	for n := 1; n <= 70; n++ {
		blaetter := testBaum(n)
		wurzel := rfcBaum(blaetter)
		for m := 0; m < n; m++ {
			pfad := rfcPfad(m, blaetter)
			got, err := merkleWurzel(uint64(m), uint64(n), blaetter[m], pfad)
			if err != nil || !bytes.Equal(got, wurzel) {
				t.Fatalf("Blatt %d von %d: %v", m, n, err)
			}
			// Derselbe Pfad für einen anderen Platz führt nie zur Wurzel. Die Größe legt der Pfad allein nicht fest
			// (Blatt 0 von 3 rechnet wie Blatt 0 von 4): Sie steht im unterschriebenen Stand, den pruefeStand vergleicht.
			for x := 0; x < n; x++ {
				if got, err := merkleWurzel(uint64(x), uint64(n), blaetter[m], pfad); x != m && err == nil && bytes.Equal(got, wurzel) {
					t.Fatalf("Blatt %d von %d gilt auch als Blatt %d", m, n, x)
				}
			}
			if _, err := merkleWurzel(uint64(n), uint64(n), blaetter[m], pfad); err == nil {
				t.Fatalf("Platz %d liegt hinter dem Ende eines Baums mit %d Blättern", n, n)
			}
			if len(pfad) > 0 {
				if got, err := merkleWurzel(uint64(m), uint64(n), blaetter[m], pfad[1:]); err == nil && bytes.Equal(got, wurzel) {
					t.Fatalf("Blatt %d von %d: gekürzter Pfad gilt", m, n)
				}
				if _, err := merkleWurzel(uint64(m), uint64(n), blaetter[m], append([][]byte{{1, 2, 3}}, pfad[1:]...)); err == nil {
					t.Fatalf("Blatt %d von %d: Prüfsumme mit falscher Länge gilt", m, n)
				}
			}
		}
	}
	if _, err := merkleWurzel(0, 0, make([]byte, 32), nil); err == nil {
		t.Error("ein leerer Baum hat kein Blatt")
	}
}

// ohneSCT lässt alles stehen außer der einen Erweiterung, und kommt mit Unsinn zurecht.
func TestOhneSCT(t *testing.T) {
	w := neueWelt(t)
	p := w.plan()
	p.sct = "fehlt"
	ohne, _ := w.zertifikat(p)
	if _, err := ohneSCT(ohne.RawTBSCertificate); err == nil {
		t.Error("ein Zertifikat ohne Zeitstempel wurde zerlegt")
	}
	mit, _ := w.zertifikat(w.plan()) // dort vergleicht zertifikat das Ergebnis mit dem, was das Protokoll unterschrieben hat
	for i := 0; i < len(mit.RawTBSCertificate); i++ {
		ohneSCT(mit.RawTBSCertificate[:i]) // darf nur scheitern, nie abstürzen
		kaputt := bytes.Clone(mit.RawTBSCertificate)
		kaputt[i] ^= 0xff
		ohneSCT(kaputt)
	}
	for _, unsinn := range [][]byte{nil, {}, {0x30}, {0x30, 0x00}, {0x30, 0x84, 0xff, 0xff, 0xff, 0xff}, []byte("kein Zertifikat")} {
		if _, err := ohneSCT(unsinn); err == nil {
			t.Errorf("%x wurde zerlegt", unsinn)
		}
	}
}

// Unsinn als Bündel wird abgelehnt und bringt die Prüfung nicht zum Absturz.
func TestHerkunftUnsinn(t *testing.T) {
	v, err := leseVertrauen(herkunftWurzel)
	if err != nil {
		t.Fatal(err)
	}
	echt := echteBuendel(t)[1]
	for _, b := range [][]byte{nil, {}, []byte("null"), []byte("{}"), []byte("[]"), []byte(`"x"`), []byte(`{"mediaType":"` + buendelTypV03 + `"}`),
		[]byte(`{"mediaType":"` + buendelTypV03 + `","dsseEnvelope":{},"verificationMaterial":{"certificate":{}}}`), bytes.Repeat([]byte("x"), buendelMax+1), echt[:len(echt)/2]} {
		if _, err := v.pruefe(b, herkunftVorgabe, echtZip, echtZipSum); err == nil {
			t.Errorf("Unsinn wurde angenommen: %.60s", b)
		}
	}
	// jedes Feld einzeln gelöscht oder durch Unsinn ersetzt: Die echte Bescheinigung gilt dann nie
	var gehe func(v any, weg []any)
	n := 0
	gehe = func(x any, weg []any) {
		switch x := x.(type) {
		case map[string]any:
			for k, kind := range x {
				gehe(kind, append(append([]any{}, weg...), k))
			}
		case []any:
			for i, kind := range x {
				gehe(kind, append(append([]any{}, weg...), i))
			}
		}
		if len(weg) == 0 {
			return
		}
		for _, ersatz := range []any{nil, "", "x", 0, []any{}, map[string]any{}, "####"} {
			kaputt := umbau(t, echt, func(m map[string]any) {
				var eltern any = m
				for _, k := range weg[:len(weg)-1] {
					switch k := k.(type) {
					case string:
						eltern = eltern.(map[string]any)[k]
					case int:
						eltern = eltern.([]any)[k]
					}
				}
				switch k := weg[len(weg)-1].(type) {
				case string:
					if ersatz == "####" {
						delete(eltern.(map[string]any), k)
					} else {
						eltern.(map[string]any)[k] = ersatz
					}
				case int:
					eltern.([]any)[k] = ersatz
				}
			})
			n++
			if _, err := v.pruefe(kaputt, herkunftVorgabe, echtZip, echtZipSum); err == nil {
				// was die Prüfung gar nicht liest, darf fehlen: Zeitstempel nach RFC 3161 (leer) und die Art des Schlüssels im Umschlag
				if s := fmt.Sprint(weg); strings.Contains(s, "timestampVerificationData") {
					continue
				}
				t.Errorf("Feld %v durch %v ersetzt: angenommen", weg, ersatz)
			}
		}
	}
	var m map[string]any
	if err := json.Unmarshal(echt, &m); err != nil {
		t.Fatal(err)
	}
	gehe(m, nil)
	t.Logf("%d Verstümmelungen der echten Bescheinigung", n)
}
