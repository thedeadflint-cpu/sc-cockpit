package main

// Herkunftsnachweis prüfen.
//
// Seit 5.15.1 legt der Ablauf „Version veröffentlichen“ zu beiden Paketen eine signierte Bescheinigung ab (GitHub
// Artifact Attestations, Build Provenance nach SLSA, signiert über Sigstore). Seit 5.16.0 prüft das Programm sie
// selbst, bevor es ein Update einbaut. Ein Paket gilt nur, wenn die Bescheinigung belegt:
//
//   - gebaut von .github/workflows/version.yml dieses Repositorys, am Stand von main
//   - auf einem Rechner von GitHub (nicht auf einem selbst betriebenen)
//   - in der Umgebung „freigabe“, also in einem Lauf, den der Betreuer freigegeben hat
//   - für genau diese Datei: gleicher Name, gleiche SHA-256-Prüfsumme
//
// Die Prüfung braucht kein Netz und keine fremde Bibliothek, nur die Kryptografie aus Gos Standardbibliothek. Sie
// folgt Schritt für Schritt dem Verfahren der offiziellen Bibliothek sigstore-go (pkg/verify, Stand v1.4.2), ist
// aber auf das eine Format beschränkt, das GitHub für öffentliche Repositorys erzeugt:
//
//  1. Transparenzprotokoll (Rekor): Der Eintrag trägt die Unterschrift des Protokolls über Inhalt, Zeit und Nummer
//     (Zusage, „SET“), sein Einschluss in das Protokoll ist bewiesen (Merkle-Pfad bis zu einem vom Protokoll
//     unterschriebenen Stand), und er nennt genau diese Signatur, dieses Zertifikat und diesen Inhalt.
//  2. Zertifikat: Es führt zur Zertifizierungsstelle von Sigstore (Fulcio) und galt zu der Zeit, die das Protokoll
//     nennt. Signiert wird mit Zertifikaten, die nur zehn Minuten gelten, darum zählt diese Zeit, nicht die Uhr des PCs.
//  3. Zertifikatsprotokoll (CT): Das Zertifikat ist dort eingetragen (eingebetteter Zeitstempel, „SCT“).
//  4. Signatur: Das Zertifikat hat den Inhalt der Bescheinigung unterschrieben (DSSE).
//  5. Wer: Die Angaben im Zertifikat stammen von GitHub und passen zur Vorgabe (herkunftVorgabe).
//  6. Was: Die Bescheinigung nennt Namen und Prüfsumme des Pakets.
//
// Die Schlüssel und Zertifikate von Sigstore liegen bei (herkunft/trusted_root.json, unverändert aus Sigstores
// eigener Veröffentlichung). Wie man sie auffrischt und was sich an Ablauf, Zweig und Umgebung nicht mehr ändern
// darf, ohne ältere Programme auszusperren: ENTWICKLUNG.md, „Das Programm prüft den Herkunftsnachweis“.
//
// Wo die Bibliothek mehr durchgehen lässt, ist diese Prüfung strenger: Jeder Eintrag eines bekannten Protokolls braucht
// Zusage und Einschlussbeweis, und der Stand des Protokolls muss dieselbe Größe nennen wie der Beweis.
//
// Nicht unterstützt und darum abgelehnt: Rekor v2 (GitHub nutzt es für öffentliche Repositorys bisher nicht), andere
// Schlüssel als ECDSA P-256, Bündel älterer Formate. Zeitstempel nach RFC 3161 im Bündel liest die Prüfung nicht:
// Die Zeit der Signatur nimmt sie allein aus dem Transparenzprotokoll, ein Bündel ohne Eintrag dort gilt nicht.

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/sha256"
	"crypto/x509"
	_ "embed"
	"encoding/asn1"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"math/bits"
	"strconv"
	"strings"
	"time"
)

// ---------------------------------------------------------------- Vorgabe

// Diese Werte stehen in jedem ausgelieferten Programm. Wer den Ablauf umbenennt, von einem anderen Zweig
// veröffentlicht, die Umgebung umbenennt oder das Repository neu anlegt, sperrt alle älteren Programme von Updates aus:
// Sie lehnen die neuen Pakete dann ab, und jeder muss einmal von Hand laden.
const (
	herkunftRepo     = "thedeadflint-cpu/sc-cockpit"
	herkunftRepoID   = "1507864780" // unveränderliche Kennung des Repositorys bei GitHub: Ein gleichnamiges, neu angelegtes Repository hat eine andere
	herkunftAblauf   = ".github/workflows/version.yml"
	herkunftZweig    = "refs/heads/main"
	herkunftUmgebung = "freigabe"
)

// herkunftSoll nennt, was das Zertifikat einer Bescheinigung aussagen muss.
type herkunftSoll struct {
	Aussteller string // wer dem Lauf seine Kennung ausgestellt hat: GitHub Actions
	Ablauf     string // der Ablauf samt Stand, der signiert hat und der gestartet wurde
	Repo       string // Adresse des Repositorys
	RepoID     string
	Zweig      string
	Rechner    string // github-hosted: von GitHub betrieben
	Umgebung   string
}

// herkunftVorgabe ist eine Variable, damit Tests eine eigene Vorgabe einsetzen können.
var herkunftVorgabe = herkunftSoll{
	Aussteller: "https://token.actions.githubusercontent.com",
	Ablauf:     "https://github.com/" + herkunftRepo + "/" + herkunftAblauf + "@" + herkunftZweig,
	Repo:       "https://github.com/" + herkunftRepo,
	RepoID:     herkunftRepoID,
	Zweig:      herkunftZweig,
	Rechner:    "github-hosted",
	Umgebung:   herkunftUmgebung,
}

// herkunftWurzel sind die Vertrauensdaten von Sigstore (öffentliche Instanz), fest eingebaut und nie von der Platte
// gelesen. Eine Variable nur, damit Tests eigene einsetzen können.
//
//go:embed herkunft/trusted_root.json
var herkunftWurzel []byte

// herkunftBefund nennt, was eine gültige Bescheinigung über das Paket sagt.
type herkunftBefund struct {
	Lauf   string    // Adresse des Laufs, der gebaut hat
	Commit string    // Stand des Quelltexts
	Zeit   time.Time // Zeit der Signatur laut Transparenzprotokoll
}

// ---------------------------------------------------------------- Vertrauensdaten

type vSchluessel struct {
	key      *ecdsa.PublicKey
	von, bis time.Time // bis ist leer, solange der Schlüssel in Gebrauch ist
}

func (s *vSchluessel) giltAm(t time.Time) bool {
	return !t.Before(s.von) && (s.bis.IsZero() || !t.After(s.bis))
}

type vStelle struct {
	wurzel   *x509.Certificate
	zwischen []*x509.Certificate
	von, bis time.Time
}

// vertrauen: die Schlüssel der Protokolle, nach ihrer Kennung (SHA-256 des Schlüssels, hexadezimal), und die
// Zertifizierungsstellen.
type vertrauen struct {
	rekor   map[string]*vSchluessel
	ct      map[string]*vSchluessel
	stellen []vStelle
}

type vtGilt struct {
	Start *time.Time `json:"start"`
	End   *time.Time `json:"end"`
}

type vtLog struct {
	Hash string `json:"hashAlgorithm"`
	Key  struct {
		Raw  []byte  `json:"rawBytes"`
		Art  string  `json:"keyDetails"`
		Gilt *vtGilt `json:"validFor"`
	} `json:"publicKey"`
	ID struct {
		KeyID []byte `json:"keyId"`
	} `json:"logId"`
}

// leseVertrauen liest Sigstores trusted_root.json. Schlüssel, mit denen diese Prüfung nichts anfangen kann (etwa die
// von Rekor v2), bleiben weg: Ein Eintrag aus einem solchen Protokoll gilt dann als unbekannt.
func leseVertrauen(roh []byte) (*vertrauen, error) {
	var j struct {
		Tlogs  []vtLog `json:"tlogs"`
		Ctlogs []vtLog `json:"ctlogs"`
		CAs    []struct {
			Kette struct {
				Certs []struct {
					Raw []byte `json:"rawBytes"`
				} `json:"certificates"`
			} `json:"certChain"`
			Gilt *vtGilt `json:"validFor"`
		} `json:"certificateAuthorities"`
	}
	if err := json.Unmarshal(roh, &j); err != nil {
		return nil, fmt.Errorf("Vertrauensdaten unlesbar: %w", err)
	}
	logs := func(von []vtLog) (map[string]*vSchluessel, error) {
		out := map[string]*vSchluessel{}
		for _, l := range von {
			if l.Hash != "SHA2_256" || l.Key.Art != "PKIX_ECDSA_P256_SHA_256" {
				continue
			}
			pub, err := x509.ParsePKIXPublicKey(l.Key.Raw)
			if err != nil {
				return nil, fmt.Errorf("Vertrauensdaten: Schlüssel unlesbar: %w", err)
			}
			key, ok := pub.(*ecdsa.PublicKey)
			if !ok || key.Curve != elliptic.P256() {
				return nil, errors.New("Vertrauensdaten: Schlüssel ist nicht ECDSA P-256")
			}
			if sum := sha256.Sum256(l.Key.Raw); !bytes.Equal(sum[:], l.ID.KeyID) {
				return nil, errors.New("Vertrauensdaten: Kennung und Schlüssel eines Protokolls passen nicht zusammen")
			}
			if l.Key.Gilt == nil || l.Key.Gilt.Start == nil {
				return nil, errors.New("Vertrauensdaten: Schlüssel ohne Beginn der Gültigkeit")
			}
			s := &vSchluessel{key: key, von: *l.Key.Gilt.Start}
			if l.Key.Gilt.End != nil {
				s.bis = *l.Key.Gilt.End
			}
			out[hex.EncodeToString(l.ID.KeyID)] = s
		}
		return out, nil
	}
	v := &vertrauen{}
	var err error
	if v.rekor, err = logs(j.Tlogs); err != nil {
		return nil, err
	}
	if v.ct, err = logs(j.Ctlogs); err != nil {
		return nil, err
	}
	for _, ca := range j.CAs {
		n := len(ca.Kette.Certs)
		if n == 0 {
			return nil, errors.New("Vertrauensdaten: Zertifizierungsstelle ohne Zertifikat")
		}
		var s vStelle
		for i, c := range ca.Kette.Certs { // das letzte ist die Wurzel, davor stehen die Zwischenstellen
			cert, err := x509.ParseCertificate(c.Raw)
			if err != nil {
				return nil, fmt.Errorf("Vertrauensdaten: Zertifikat unlesbar: %w", err)
			}
			if i < n-1 {
				s.zwischen = append(s.zwischen, cert)
			} else {
				s.wurzel = cert
			}
		}
		if ca.Gilt != nil {
			if ca.Gilt.Start != nil {
				s.von = *ca.Gilt.Start
			}
			if ca.Gilt.End != nil {
				s.bis = *ca.Gilt.End
			}
		}
		v.stellen = append(v.stellen, s)
	}
	if len(v.rekor) == 0 || len(v.ct) == 0 || len(v.stellen) == 0 {
		return nil, errors.New("Vertrauensdaten unvollständig")
	}
	return v, nil
}

// ---------------------------------------------------------------- Bündel

// ganzzahl liest eine Ganzzahl, die als Zahl oder als Zeichenkette dasteht (so schreibt Protobuf 64-Bit-Zahlen in JSON).
type ganzzahl int64

func (z *ganzzahl) UnmarshalJSON(b []byte) error {
	s := string(b)
	if len(s) >= 2 && s[0] == '"' && s[len(s)-1] == '"' {
		s = s[1 : len(s)-1]
	}
	n, err := strconv.ParseInt(s, 10, 64)
	if err != nil {
		return errors.New("keine Ganzzahl")
	}
	*z = ganzzahl(n)
	return nil
}

type tlogEintrag struct {
	LogIndex ganzzahl `json:"logIndex"` // Nummer über alle Abschnitte des Protokolls
	LogID    struct {
		KeyID []byte `json:"keyId"`
	} `json:"logId"`
	KindVersion struct {
		Kind    string `json:"kind"`
		Version string `json:"version"`
	} `json:"kindVersion"`
	IntegratedTime ganzzahl `json:"integratedTime"`
	Zusage         *struct {
		SET []byte `json:"signedEntryTimestamp"`
	} `json:"inclusionPromise"`
	Beweis *struct {
		LogIndex   ganzzahl `json:"logIndex"` // Nummer im laufenden Abschnitt
		RootHash   []byte   `json:"rootHash"`
		TreeSize   ganzzahl `json:"treeSize"`
		Hashes     [][]byte `json:"hashes"`
		Checkpoint struct {
			Envelope string `json:"envelope"`
		} `json:"checkpoint"`
	} `json:"inclusionProof"`
	Body []byte `json:"canonicalizedBody"`
}

// sigBuendel ist ein Sigstore-Bündel (Version 0.3), soweit die Prüfung es liest. Bytes stehen in JSON als Base64.
type sigBuendel struct {
	MediaType string `json:"mediaType"`
	Material  struct {
		Zertifikat *struct {
			Raw []byte `json:"rawBytes"`
		} `json:"certificate"`
		Tlog []tlogEintrag `json:"tlogEntries"`
	} `json:"verificationMaterial"`
	Umschlag *struct {
		Payload     []byte `json:"payload"`
		PayloadType string `json:"payloadType"`
		Signatures  []struct {
			Sig []byte `json:"sig"`
		} `json:"signatures"`
	} `json:"dsseEnvelope"`
}

const (
	buendelMax    = 1 << 20 // größer ist keine Bescheinigung dieses Repositorys; die echte hat rund 8 KB
	inTotoTyp     = "application/vnd.in-toto+json"
	aussageTyp    = "https://in-toto.io/Statement/v1"
	herkunftsTyp  = "https://slsa.dev/provenance/v1"
	buendelTypV03 = "application/vnd.dev.sigstore.bundle.v0.3+json"
	buendelTypAlt = "application/vnd.dev.sigstore.bundle+json;version=0.3" // dieselbe Version in älterer Schreibweise
)

// pruefe prüft ein Bündel vollständig. name und sum sind Dateiname und SHA-256-Prüfsumme des Pakets.
// Jeder Fehler heißt: nicht einbauen. Der Text ist für das Protokoll gedacht.
func (v *vertrauen) pruefe(roh []byte, soll herkunftSoll, name string, sum [sha256.Size]byte) (herkunftBefund, error) {
	var kein herkunftBefund
	if len(roh) > buendelMax {
		return kein, errors.New("Bündel zu groß")
	}
	var b sigBuendel
	if err := json.Unmarshal(roh, &b); err != nil {
		return kein, fmt.Errorf("Bündel unlesbar: %w", err)
	}
	if b.MediaType != buendelTypV03 && b.MediaType != buendelTypAlt {
		return kein, fmt.Errorf("unbekanntes Format des Bündels: %q", b.MediaType)
	}
	u := b.Umschlag
	if u == nil || b.Material.Zertifikat == nil {
		return kein, errors.New("Bündel ohne Umschlag oder ohne Zertifikat")
	}
	if u.PayloadType != inTotoTyp {
		return kein, fmt.Errorf("unbekannter Inhalt des Umschlags: %q", u.PayloadType)
	}
	if len(u.Signatures) != 1 || len(u.Signatures[0].Sig) == 0 || len(u.Payload) == 0 {
		return kein, errors.New("der Umschlag braucht genau eine Signatur und einen Inhalt")
	}
	sig := u.Signatures[0].Sig
	blatt, err := x509.ParseCertificate(b.Material.Zertifikat.Raw)
	if err != nil {
		return kein, fmt.Errorf("Zertifikat unlesbar: %w", err)
	}

	// 1. Transparenzprotokoll. Einträge fremder Protokolle zählen nicht, einer aus einem bekannten muss stimmen.
	if n := len(b.Material.Tlog); n == 0 || n > 8 {
		return kein, fmt.Errorf("%d Einträge im Transparenzprotokoll", n)
	}
	var zeiten []time.Time
	for i := range b.Material.Tlog {
		e := &b.Material.Tlog[i]
		for _, f := range b.Material.Tlog[:i] {
			if f.LogIndex == e.LogIndex && bytes.Equal(f.LogID.KeyID, e.LogID.KeyID) {
				return kein, errors.New("derselbe Eintrag im Transparenzprotokoll steht doppelt im Bündel")
			}
		}
		log := v.rekor[hex.EncodeToString(e.LogID.KeyID)]
		if log == nil {
			continue
		}
		if err := pruefeEintrag(e, log, u.Payload, sig, blatt); err != nil {
			return kein, fmt.Errorf("Transparenzprotokoll: %w", err)
		}
		zeiten = append(zeiten, time.Unix(int64(e.IntegratedTime), 0).UTC())
	}
	if len(zeiten) == 0 {
		return kein, errors.New("kein Eintrag aus einem bekannten Transparenzprotokoll")
	}

	// 2. Zertifikat, zur Zeit der Signatur. Nennen mehrere Einträge eine Zeit, muss es zu jeder gegolten haben.
	var ketten [][]*x509.Certificate
	for _, zeit := range zeiten {
		if ketten, err = v.pruefeKette(blatt, zeit); err != nil {
			return kein, err
		}
	}
	// 3. Zertifikatsprotokoll
	if err := v.pruefeSCT(ketten); err != nil {
		return kein, fmt.Errorf("Zertifikatsprotokoll: %w", err)
	}
	// 4. Signatur über den Inhalt
	pub, ok := blatt.PublicKey.(*ecdsa.PublicKey)
	if !ok || pub.Curve != elliptic.P256() {
		return kein, errors.New("das Zertifikat trägt keinen Schlüssel ECDSA P-256")
	}
	if h := sha256.Sum256(dssePAE(u.PayloadType, u.Payload)); !ecdsa.VerifyASN1(pub, h[:], sig) {
		return kein, errors.New("die Signatur passt nicht zum Inhalt der Bescheinigung")
	}
	// 5. Wer hat signiert
	befund, err := pruefeIdentitaet(blatt, soll)
	if err != nil {
		return kein, err
	}
	befund.Zeit = zeiten[0]
	// 6. Was ist bescheinigt
	if err := pruefeAussage(u.Payload, name, sum); err != nil {
		return kein, err
	}
	return befund, nil
}

// dssePAE baut, was bei DSSE unterschrieben wird (Pre-Authentication Encoding).
func dssePAE(typ string, inhalt []byte) []byte {
	var b bytes.Buffer
	fmt.Fprintf(&b, "DSSEv1 %d %s %d ", len(typ), typ, len(inhalt))
	b.Write(inhalt)
	return b.Bytes()
}

// ---------------------------------------------------------------- Transparenzprotokoll (Rekor v1)

// pruefeEintrag prüft einen Eintrag der Art dsse 0.0.1: Zusage, Einschluss und dass er zu diesem Bündel gehört.
func pruefeEintrag(e *tlogEintrag, log *vSchluessel, inhalt, sig []byte, blatt *x509.Certificate) error {
	if e.KindVersion.Kind != "dsse" || e.KindVersion.Version != "0.0.1" {
		return fmt.Errorf("unbekannte Art des Eintrags: %s %s", e.KindVersion.Kind, e.KindVersion.Version)
	}
	if e.LogIndex < 0 || e.IntegratedTime <= 0 || len(e.Body) == 0 {
		return errors.New("Eintrag unvollständig")
	}
	if e.Zusage == nil || len(e.Zusage.SET) == 0 {
		return errors.New("Eintrag ohne Zusage des Protokolls: Ohne sie ist die Zeit der Signatur nicht belegt")
	}
	p := e.Beweis
	if p == nil {
		return errors.New("Eintrag ohne Einschlussbeweis")
	}
	if !log.giltAm(time.Unix(int64(e.IntegratedTime), 0)) {
		return errors.New("der Schlüssel des Protokolls galt zu dieser Zeit nicht")
	}

	// Zusage: Das Protokoll unterschreibt Inhalt, Zeit, eigene Kennung und Nummer des Eintrags, als JSON in fester
	// Schreibweise (Schlüssel sortiert, ohne Leerraum). Base64 und Hexadezimal brauchen darin keine Maskierung.
	zusage := `{"body":"` + base64.StdEncoding.EncodeToString(e.Body) + `","integratedTime":` + strconv.FormatInt(int64(e.IntegratedTime), 10) +
		`,"logID":"` + hex.EncodeToString(e.LogID.KeyID) + `","logIndex":` + strconv.FormatInt(int64(e.LogIndex), 10) + `}`
	if h := sha256.Sum256([]byte(zusage)); !ecdsa.VerifyASN1(log.key, h[:], e.Zusage.SET) {
		return errors.New("die Zusage des Protokolls stimmt nicht")
	}

	// Einschluss: vom Eintrag über den Merkle-Pfad zur Wurzel, und die Wurzel steht in einem unterschriebenen Stand.
	if p.LogIndex < 0 || p.TreeSize <= 0 || len(p.RootHash) != sha256.Size {
		return errors.New("Einschlussbeweis unvollständig")
	}
	wurzel, err := merkleWurzel(uint64(p.LogIndex), uint64(p.TreeSize), merkleBlatt(e.Body), p.Hashes)
	if err != nil {
		return err
	}
	if !bytes.Equal(wurzel, p.RootHash) {
		return errors.New("der Einschlussbeweis führt nicht zur genannten Wurzel")
	}
	if err := pruefeStand(p.Checkpoint.Envelope, log.key, e.LogID.KeyID, p.RootHash, uint64(p.TreeSize)); err != nil {
		return err
	}

	// Der Eintrag gehört zu diesem Bündel: gleicher Inhalt, gleiche Signatur, gleiches Zertifikat.
	var body struct {
		APIVersion string `json:"apiVersion"`
		Kind       string `json:"kind"`
		Spec       struct {
			PayloadHash struct {
				Algorithm string `json:"algorithm"`
				Value     string `json:"value"`
			} `json:"payloadHash"`
			Signatures []struct {
				Signature []byte `json:"signature"`
				Verifier  []byte `json:"verifier"` // das Zertifikat als PEM
			} `json:"signatures"`
		} `json:"spec"`
	}
	if err := json.Unmarshal(e.Body, &body); err != nil {
		return fmt.Errorf("Eintrag unlesbar: %w", err)
	}
	if body.Kind != "dsse" || body.APIVersion != "0.0.1" {
		return errors.New("der Eintrag ist von anderer Art, als das Bündel angibt")
	}
	h := sha256.Sum256(inhalt)
	if hash, err := hex.DecodeString(body.Spec.PayloadHash.Value); err != nil || body.Spec.PayloadHash.Algorithm != "sha256" || !bytes.Equal(hash, h[:]) {
		return errors.New("der Eintrag nennt einen anderen Inhalt")
	}
	if len(body.Spec.Signatures) != 1 || !bytes.Equal(body.Spec.Signatures[0].Signature, sig) {
		return errors.New("der Eintrag nennt eine andere Signatur")
	}
	block, rest := pem.Decode(body.Spec.Signatures[0].Verifier)
	if block == nil || block.Type != "CERTIFICATE" || len(bytes.TrimSpace(rest)) != 0 || !bytes.Equal(block.Bytes, blatt.Raw) {
		return errors.New("der Eintrag nennt ein anderes Zertifikat")
	}
	return nil
}

// merkleBlatt und merkleKnoten: die Prüfsummen eines Merkle-Baums nach RFC 6962.
func merkleBlatt(inhalt []byte) []byte {
	h := sha256.New()
	h.Write([]byte{0})
	h.Write(inhalt)
	return h.Sum(nil)
}

func merkleKnoten(l, r []byte) []byte {
	h := sha256.New()
	h.Write([]byte{1})
	h.Write(l)
	h.Write(r)
	return h.Sum(nil)
}

// merkleWurzel rechnet aus einem Blatt und seinem Pfad die Wurzel eines Baums mit groesse Blättern (RFC 6962 und 9162).
func merkleWurzel(index, groesse uint64, blatt []byte, pfad [][]byte) ([]byte, error) {
	if index >= groesse {
		return nil, errors.New("Einschlussbeweis: Nummer liegt hinter dem Ende des Protokolls")
	}
	innen := bits.Len64(index ^ (groesse - 1))
	rand := bits.OnesCount64(index >> uint(innen))
	if len(pfad) != innen+rand {
		return nil, errors.New("Einschlussbeweis: Pfad hat die falsche Länge")
	}
	for _, p := range pfad {
		if len(p) != sha256.Size {
			return nil, errors.New("Einschlussbeweis: Prüfsumme mit falscher Länge")
		}
	}
	h := blatt
	for i, p := range pfad[:innen] {
		if index>>uint(i)&1 == 0 {
			h = merkleKnoten(h, p)
		} else {
			h = merkleKnoten(p, h)
		}
	}
	for _, p := range pfad[innen:] {
		h = merkleKnoten(p, h)
	}
	return h, nil
}

// pruefeStand prüft den unterschriebenen Stand des Protokolls („Checkpoint“): Text aus Name, Größe und Wurzel, dann
// eine Leerzeile, dann Unterschriften der Form „— Name Base64“. Die ersten vier Bytes einer Unterschrift nennen den
// Schlüssel, bei Rekor v1 sind es die ersten vier seiner Kennung. Wie bei Rekor selbst muss jede Unterschrift vom
// Protokoll stammen: Einen Stand mit fremden Unterschriften gibt es bei Rekor v1 nicht.
func pruefeStand(text string, key *ecdsa.PublicKey, kennung, wurzel []byte, groesse uint64) error {
	if len(kennung) < 4 {
		return errors.New("Stand des Protokolls: Kennung fehlt")
	}
	i := strings.LastIndex(text, "\n\n")
	if i < 0 || len(text) > 1<<16 {
		return errors.New("Stand des Protokolls unlesbar")
	}
	note, unterschriften := text[:i+1], text[i+2:]
	zeilen := strings.Split(note, "\n") // Name, Größe, Wurzel, vielleicht Weiteres, und ein leerer Rest nach dem letzten Zeilenende
	if len(zeilen) < 4 || zeilen[0] == "" || len(zeilen[1]) > 20 || unterschriften == "" || !strings.HasSuffix(unterschriften, "\n") {
		return errors.New("Stand des Protokolls unlesbar")
	}
	n, err := strconv.ParseUint(zeilen[1], 10, 64)
	if err != nil {
		return errors.New("Stand des Protokolls: Größe unlesbar")
	}
	hash, err := base64.StdEncoding.DecodeString(zeilen[2])
	if err != nil {
		return errors.New("Stand des Protokolls: Wurzel unlesbar")
	}
	if n != groesse || !bytes.Equal(hash, wurzel) {
		return errors.New("der Stand des Protokolls nennt eine andere Wurzel oder Größe als der Einschlussbeweis")
	}
	h := sha256.Sum256([]byte(note))
	for _, z := range strings.Split(strings.TrimSuffix(unterschriften, "\n"), "\n") {
		rest, ok := strings.CutPrefix(z, "\u2014 ")
		if !ok {
			return errors.New("Stand des Protokolls: Unterschriftszeile unlesbar")
		}
		wer, b64, ok := strings.Cut(rest, " ")
		if !ok || wer == "" {
			return errors.New("Stand des Protokolls: Unterschriftszeile unlesbar")
		}
		roh, err := base64.StdEncoding.DecodeString(b64)
		if err != nil || len(roh) < 5 {
			return errors.New("Stand des Protokolls: Unterschrift unlesbar")
		}
		if !bytes.Equal(roh[:4], kennung[:4]) {
			return errors.New("der Stand des Protokolls trägt eine Unterschrift, die nicht vom Protokoll stammt")
		}
		if !ecdsa.VerifyASN1(key, h[:], roh[4:]) {
			return errors.New("die Unterschrift des Protokolls unter seinem Stand stimmt nicht")
		}
	}
	return nil
}

// ---------------------------------------------------------------- Zertifikat

// pruefeKette führt das Zertifikat auf eine Zertifizierungsstelle von Sigstore zurück, mit der Zeit der Signatur als
// „jetzt“. Die Kette muss zu diesem Zeitpunkt ganz gültig gewesen sein, und das Zertifikat muss zum Signieren von
// Code gedacht sein.
func (v *vertrauen) pruefeKette(blatt *x509.Certificate, zeit time.Time) ([][]*x509.Certificate, error) {
	for _, s := range v.stellen {
		if !s.von.IsZero() && zeit.Before(s.von) || !s.bis.IsZero() && zeit.After(s.bis) {
			continue
		}
		wurzeln, zwischen := x509.NewCertPool(), x509.NewCertPool()
		wurzeln.AddCert(s.wurzel)
		for _, c := range s.zwischen {
			zwischen.AddCert(c)
		}
		ketten, err := blatt.Verify(x509.VerifyOptions{Roots: wurzeln, Intermediates: zwischen, CurrentTime: zeit,
			KeyUsages: []x509.ExtKeyUsage{x509.ExtKeyUsageCodeSigning}})
		if err == nil && len(ketten) > 0 {
			return ketten, nil
		}
	}
	return nil, errors.New("das Zertifikat stammt nicht von Sigstore oder galt zur Zeit der Signatur nicht")
}

var (
	oidSCT    = asn1.ObjectIdentifier{1, 3, 6, 1, 4, 1, 11129, 2, 4, 2} // Liste eingebetteter Zeitstempel (RFC 6962, 3.3)
	oidFulcio = asn1.ObjectIdentifier{1, 3, 6, 1, 4, 1, 57264, 1}       // darunter stehen die Angaben von Fulcio
)

// fulcioBekannt ist die höchste Nummer einer Angabe von Fulcio, die es beim Bau dieser Prüfung gab (Stand 29.12.2026).
const fulcioBekannt = 24

// leser liest die Längen- und Zahlenfelder der TLS-Schreibweise, in der die Zeitstempel im Zertifikat stehen.
type leser struct {
	b      []byte
	kaputt bool
}

func (l *leser) nimm(n int) []byte {
	if l.kaputt || n < 0 || len(l.b) < n {
		l.kaputt = true
		return nil
	}
	x := l.b[:n]
	l.b = l.b[n:]
	return x
}

func (l *leser) u8() uint8 {
	if x := l.nimm(1); x != nil {
		return x[0]
	}
	return 0
}

func (l *leser) u16() int {
	if x := l.nimm(2); x != nil {
		return int(binary.BigEndian.Uint16(x))
	}
	return 0
}

func (l *leser) feld16() []byte { return l.nimm(l.u16()) }

// pruefeSCT prüft, dass ein Zertifikatsprotokoll von Sigstore das Zertifikat aufgenommen hat. Das Protokoll hat dazu
// das Zertifikat ohne die Liste der Zeitstempel unterschrieben, zusammen mit der Prüfsumme des Schlüssels der
// ausstellenden Stelle (RFC 6962, 3.2, Eintrag der Art „precert“).
func (v *vertrauen) pruefeSCT(ketten [][]*x509.Certificate) error {
	blatt := ketten[0][0]
	var wert []byte
	n := 0
	for _, ext := range blatt.Extensions {
		if ext.Id.Equal(oidSCT) {
			wert = ext.Value
			n++
		}
	}
	if n != 1 {
		return errors.New("das Zertifikat trägt keinen Zeitstempel des Protokolls")
	}
	var roh []byte
	if rest, err := asn1.Unmarshal(wert, &roh); err != nil || len(rest) != 0 {
		return errors.New("Liste der Zeitstempel unlesbar")
	}
	aussen := leser{b: roh}
	liste := leser{b: aussen.feld16()}
	if aussen.kaputt || len(aussen.b) != 0 || len(liste.b) == 0 {
		return errors.New("Liste der Zeitstempel unlesbar")
	}
	tbs, err := ohneSCT(blatt.RawTBSCertificate)
	if err != nil {
		return err
	}
	for len(liste.b) > 0 {
		s := leser{b: liste.feld16()}
		if liste.kaputt || len(s.b) == 0 {
			return errors.New("Liste der Zeitstempel unlesbar")
		}
		version := s.u8()
		kennung := s.nimm(sha256.Size)
		zeit := s.nimm(8)
		zusatz := s.feld16()
		hashArt, sigArt := s.u8(), s.u8()
		sig := s.feld16()
		if s.kaputt || len(s.b) != 0 {
			return errors.New("Zeitstempel unlesbar")
		}
		log := v.ct[hex.EncodeToString(kennung)]
		ms := binary.BigEndian.Uint64(zeit)
		// Version 1 heißt 0. Hash 4 ist SHA-256, Signatur 3 ist ECDSA (RFC 5246, 7.4.1.4.1).
		if log == nil || version != 0 || hashArt != 4 || sigArt != 3 || ms > 1<<62 || !log.giltAm(time.UnixMilli(int64(ms))) {
			continue
		}
		for _, kette := range ketten {
			if len(kette) < 2 {
				continue
			}
			aussteller := sha256.Sum256(kette[1].RawSubjectPublicKeyInfo)
			var d bytes.Buffer
			d.Write([]byte{0, 0}) // Version 1, Art „Zeitstempel für ein Zertifikat“
			d.Write(zeit)
			d.Write([]byte{0, 1}) // Eintrag der Art „precert“
			d.Write(aussteller[:])
			d.Write([]byte{byte(len(tbs) >> 16), byte(len(tbs) >> 8), byte(len(tbs))})
			d.Write(tbs)
			d.Write([]byte{byte(len(zusatz) >> 8), byte(len(zusatz))})
			d.Write(zusatz)
			if h := sha256.Sum256(d.Bytes()); ecdsa.VerifyASN1(log.key, h[:], sig) {
				return nil
			}
		}
	}
	return errors.New("kein gültiger Zeitstempel eines bekannten Protokolls")
}

// derTLV schreibt ein DER-Feld mit Kennbyte und Länge.
func derTLV(tag byte, inhalt []byte) []byte {
	out := []byte{tag}
	switch n := len(inhalt); {
	case n < 0x80:
		out = append(out, byte(n))
	case n < 0x100:
		out = append(out, 0x81, byte(n))
	case n < 0x10000:
		out = append(out, 0x82, byte(n>>8), byte(n))
	default:
		out = append(out, 0x83, byte(n>>16), byte(n>>8), byte(n))
	}
	return append(out, inhalt...)
}

func derFolge(b []byte) (asn1.RawValue, []byte, error) {
	var el asn1.RawValue
	rest, err := asn1.Unmarshal(b, &el)
	if err == nil && (el.Class != asn1.ClassUniversal || el.Tag != asn1.TagSequence || !el.IsCompound) {
		err = errors.New("keine Folge")
	}
	return el, rest, err
}

// ohneSCT nimmt aus dem unterschriebenen Teil eines Zertifikats (TBSCertificate) die Erweiterung mit den Zeitstempeln
// heraus. Alles andere bleibt Byte für Byte, nur die Längen der umschließenden Felder werden neu geschrieben.
func ohneSCT(tbs []byte) ([]byte, error) {
	kaputt := errors.New("Zertifikat lässt sich nicht zerlegen")
	if len(tbs) >= 1<<24 {
		return nil, kaputt
	}
	folge, rest, err := derFolge(tbs)
	if err != nil || len(rest) != 0 {
		return nil, kaputt
	}
	var out []byte
	gefunden := false
	for b := folge.Bytes; len(b) > 0; {
		var el asn1.RawValue
		if b, err = asn1.Unmarshal(b, &el); err != nil {
			return nil, kaputt
		}
		if el.Class != asn1.ClassContextSpecific || el.Tag != 3 || !el.IsCompound { // alles außer den Erweiterungen
			out = append(out, el.FullBytes...)
			continue
		}
		liste, rest, err := derFolge(el.Bytes)
		if err != nil || len(rest) != 0 {
			return nil, kaputt
		}
		var bleibt []byte
		for e := liste.Bytes; len(e) > 0; {
			var ext asn1.RawValue
			if ext, e, err = derFolge(e); err != nil {
				return nil, kaputt
			}
			var oid asn1.ObjectIdentifier
			if _, err := asn1.Unmarshal(ext.Bytes, &oid); err != nil {
				return nil, kaputt
			}
			if oid.Equal(oidSCT) {
				if gefunden {
					return nil, kaputt
				}
				gefunden = true
				continue
			}
			bleibt = append(bleibt, ext.FullBytes...)
		}
		if len(bleibt) > 0 { // ohne Erweiterungen entfällt das ganze Feld
			out = append(out, derTLV(0xA3, derTLV(0x30, bleibt))...)
		}
	}
	if !gefunden {
		return nil, kaputt
	}
	return derTLV(0x30, out), nil
}

// pruefeIdentitaet vergleicht, was Fulcio aus der Kennung des Laufs in das Zertifikat geschrieben hat, mit der Vorgabe.
// Die Nummern sind die letzten Stellen unter 1.3.6.1.4.1.57264.1 (Sigstore, Fulcio: docs/oid-info.md).
func pruefeIdentitaet(blatt *x509.Certificate, soll herkunftSoll) (herkunftBefund, error) {
	var kein herkunftBefund
	if len(blatt.URIs) != 1 || len(blatt.EmailAddresses)+len(blatt.DNSNames)+len(blatt.IPAddresses) != 0 {
		return kein, errors.New("das Zertifikat nennt nicht genau einen Ablauf als Inhaber")
	}
	feld := map[int]string{}
	for _, ext := range blatt.Extensions {
		if len(ext.Id) != len(oidFulcio)+1 || !ext.Id[:len(oidFulcio)].Equal(oidFulcio) {
			continue
		}
		// Bis 7: ältere Schreibweise derselben Angaben und ein Sonderfall für den Inhaber. Über fulcioBekannt: Angaben, die
		// Fulcio erst später eingeführt hat. Sie zählen nicht und dürfen jede Form haben, sonst sperrte eine neue Angabe
		// alle älteren Programme von Updates aus.
		nr := ext.Id[len(oidFulcio)]
		if nr < 8 || nr > fulcioBekannt {
			continue
		}
		var s string
		if rest, err := asn1.Unmarshal(ext.Value, &s); err != nil || len(rest) != 0 {
			return kein, errors.New("Angabe im Zertifikat unlesbar")
		}
		if _, doppelt := feld[nr]; doppelt {
			return kein, errors.New("Angabe im Zertifikat doppelt")
		}
		feld[nr] = s
	}
	for _, x := range []struct{ was, ist, soll string }{
		{"Inhaber", blatt.URIs[0].String(), soll.Ablauf},
		{"Aussteller der Kennung", feld[8], soll.Aussteller},
		{"signierender Ablauf", feld[9], soll.Ablauf},
		{"Rechner", feld[11], soll.Rechner},
		{"Repository", feld[12], soll.Repo},
		{"Zweig", feld[14], soll.Zweig},
		{"Kennung des Repositorys", feld[15], soll.RepoID},
		{"gestarteter Ablauf", feld[18], soll.Ablauf},
		{"Umgebung", feld[23], soll.Umgebung},
	} {
		if x.soll == "" || x.ist != x.soll {
			return kein, fmt.Errorf("das Zertifikat nennt als %s „%s“, verlangt ist „%s“", x.was, x.ist, x.soll)
		}
	}
	return herkunftBefund{Lauf: feld[21], Commit: feld[13]}, nil
}

// pruefeAussage liest die Bescheinigung selbst (in-toto Statement): Sie muss eine Herkunftsangabe nach SLSA sein und
// das Paket mit Namen und Prüfsumme nennen. Der Name bindet sie an Version und System: Ein älteres, echtes Paket lässt
// sich so nicht als neues ausgeben.
func pruefeAussage(inhalt []byte, name string, sum [sha256.Size]byte) error {
	var a struct {
		Typ     string `json:"_type"`
		Art     string `json:"predicateType"`
		Subject []struct {
			Name   string            `json:"name"`
			Digest map[string]string `json:"digest"`
		} `json:"subject"`
	}
	if err := json.Unmarshal(inhalt, &a); err != nil {
		return fmt.Errorf("Bescheinigung unlesbar: %w", err)
	}
	if a.Typ != aussageTyp || a.Art != herkunftsTyp {
		return fmt.Errorf("die Bescheinigung ist keine Herkunftsangabe: %q, %q", a.Typ, a.Art)
	}
	if len(a.Subject) > 1024 {
		return errors.New("die Bescheinigung nennt zu viele Dateien")
	}
	for _, s := range a.Subject {
		if d, err := hex.DecodeString(s.Digest["sha256"]); err == nil && s.Name == name && name != "" && bytes.Equal(d, sum[:]) {
			return nil
		}
	}
	return fmt.Errorf("die Bescheinigung nennt %s nicht mit dieser Prüfsumme", name)
}
