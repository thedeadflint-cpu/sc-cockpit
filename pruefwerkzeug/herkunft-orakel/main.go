// Orakel für die Gegenprobe: prüft ein Sigstore-Bündel mit der offiziellen Bibliothek sigstore-go, ohne Netz.
//
// SC Cockpit prüft den Herkunftsnachweis seiner Updates mit eigenem Quelltext (quelltext/bridge/herkunft.go), damit die
// Bibliothek mit ihren rund 65 Modulen nicht ins Programm muss. Dieses Werkzeug ist die Bibliothek daneben: Der Test
// TestHerkunftOrakel legt beiden dieselben Bündel vor, gültige wie gefälschte, und vergleicht die Urteile.
// Es gehört nicht zum Programm und steht in keinem Paket.
//
// Bauen:  go build -o /tmp/herkunft-orakel .
// Aufruf: herkunft-orakel <trusted_root.json> <bundle.json> <sha256 des Pakets, hexadezimal> <Inhaber des Zertifikats> <Aussteller der Kennung>
// Ende 0: angenommen, 1: abgelehnt, 2: Aufruf oder Vertrauensdaten unbrauchbar.
//
// Geprüft wird wie bei „gh attestation verify“: Zertifikat von Sigstore, im Zertifikatsprotokoll eingetragen, Eintrag
// im Transparenzprotokoll mit dessen Zeit, Signatur, Inhaber und Aussteller, Prüfsumme des Pakets in der Bescheinigung.
package main

import (
	"encoding/hex"
	"fmt"
	"os"

	"github.com/sigstore/sigstore-go/pkg/bundle"
	"github.com/sigstore/sigstore-go/pkg/root"
	"github.com/sigstore/sigstore-go/pkg/verify"
)

func main() {
	if len(os.Args) != 6 {
		fmt.Println("Aufruf: herkunft-orakel <trusted_root.json> <bundle.json> <sha256> <Inhaber> <Aussteller>")
		os.Exit(2)
	}
	tr, err := root.NewTrustedRootFromPath(os.Args[1])
	if err != nil {
		fmt.Println("Vertrauensdaten:", err)
		os.Exit(2)
	}
	b, err := bundle.LoadJSONFromPath(os.Args[2])
	if err != nil {
		fmt.Println("abgelehnt (Bündel):", err)
		os.Exit(1)
	}
	v, err := verify.NewVerifier(tr, verify.WithSignedCertificateTimestamps(1), verify.WithTransparencyLog(1), verify.WithObserverTimestamps(1))
	if err != nil {
		fmt.Println("Prüfer:", err)
		os.Exit(2)
	}
	sum, err := hex.DecodeString(os.Args[3])
	if err != nil {
		fmt.Println("Prüfsumme:", err)
		os.Exit(2)
	}
	id, err := verify.NewShortCertificateIdentity(os.Args[5], "", os.Args[4], "")
	if err != nil {
		fmt.Println("Inhaber und Aussteller:", err)
		os.Exit(2)
	}
	res, err := v.Verify(b, verify.NewPolicy(verify.WithArtifactDigest("sha256", sum), verify.WithCertificateIdentity(id)))
	if err != nil {
		fmt.Println("abgelehnt:", err)
		os.Exit(1)
	}
	fmt.Println("angenommen:", res.Statement.PredicateType, res.VerifiedTimestamps[0].Timestamp.UTC())
}
