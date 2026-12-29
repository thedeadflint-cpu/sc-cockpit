#!/usr/bin/env python3
"""Prüft wurzel_pruefen.py ohne Netz: python3 .github/herkunft/test_wurzel_pruefen.py"""
import contextlib
import copy
import io
import json
import os
import pathlib
import stat
import sys
import tempfile
import unittest

import wurzel_pruefen

KOPIE = json.loads(wurzel_pruefen.KOPIE.read_text(encoding="utf-8"))
# So ähnlich sehen die Daten von GitHubs eigener Ausgabestelle aus, die gh als zweite Zeile nennt: nichts davon steht in der Kopie.
GITHUB = {
    "mediaType": KOPIE["mediaType"],
    "certificateAuthorities": [{"subject": {"organization": "GitHub, Inc.", "commonName": "Internal Services Root"}, "uri": "fulcio.githubapp.com",
                                "certChain": {"certificates": [{"rawBytes": "AAAA"}]}, "validFor": {"start": "2023-04-14T00:00:00Z"}}],
    "timestampAuthorities": [{"subject": {"organization": "GitHub, Inc.", "commonName": "Internal Services Root"}, "uri": "timestamp.githubapp.com",
                              "certChain": {"certificates": [{"rawBytes": "BBBB"}]}, "validFor": {"start": "2023-04-14T00:00:00Z"}}],
}


def zeilen(*staende):
    return "".join(json.dumps(s, separators=(",", ":")) + "\n" for s in staende)


def lauf(text):
    """Ruft das Skript mit einer Datei als Stand auf. Gibt (Ende, Ausgabe) zurück."""
    with tempfile.TemporaryDirectory() as d:
        datei = pathlib.Path(d, "stand.jsonl")
        datei.write_text(text, encoding="utf-8")
        aus = io.StringIO()
        with contextlib.redirect_stdout(aus):
            ende = wurzel_pruefen.main(["--stand", str(datei)])
    return ende, aus.getvalue()


class Vergleich(unittest.TestCase):
    def test_gleich(self):
        for name, text in [
            ("wie gh es ausgibt", zeilen(KOPIE, GITHUB)),
            ("andere Reihenfolge der Zeilen", zeilen(GITHUB, KOPIE)),
            ("nur Sigstore", zeilen(KOPIE)),
            ("mit Leerraum und Leerzeile", json.dumps(KOPIE, separators=(", ", ": ")) + "\n\n" + zeilen(GITHUB)),
            ("Felder in anderer Reihenfolge", zeilen(dict(reversed(list(KOPIE.items()))), GITHUB)),
            ("Text vor den Daten", "Hinweis von gh\n" + zeilen(KOPIE, GITHUB)),
        ]:
            with self.subTest(name):
                ende, aus = lauf(text)
                self.assertEqual(ende, 0, aus)
                self.assertIn("Die eingebauten Vertrauensdaten sind auf dem Stand von Sigstore.", aus)
                self.assertNotIn("::", aus)

    def test_die_kopie_ist_die_datei_des_programms(self):
        self.assertEqual(wurzel_pruefen.KOPIE.name, "trusted_root.json")
        self.assertEqual(wurzel_pruefen.KOPIE.parent.name, "herkunft")
        self.assertTrue((wurzel_pruefen.KOPIE.parent.parent / "herkunft.go").is_file())
        for feld, _ in wurzel_pruefen.GRUPPEN:
            self.assertTrue(KOPIE.get(feld), feld)
        self.assertEqual(set(KOPIE) - {f for f, _ in wurzel_pruefen.GRUPPEN}, {"mediaType"})

    def test_neuer_eintrag(self):
        for feld, name in wurzel_pruefen.GRUPPEN:
            with self.subTest(feld):
                stand = copy.deepcopy(KOPIE)
                neu = copy.deepcopy(stand[feld][-1])
                neu["baseUrl" if "baseUrl" in neu else "uri"] = "https://neu.example"
                stand[feld].append(neu)
                ende, aus = lauf(zeilen(stand, GITHUB))
                self.assertEqual(ende, 1, aus)
                self.assertIn("::error::Sigstore hat seine Vertrauensdaten geändert.", aus)
                self.assertIn("ENTWICKLUNG.md", aus)
                self.assertIn(f"neu bei Sigstore, {name}: https://neu.example", aus)
                self.assertNotIn("nur noch im Programm", aus)
                self.assertEqual(len(aus.strip().splitlines()), 2, aus)

    def test_eintrag_entfernt(self):
        stand = copy.deepcopy(KOPIE)
        weg = stand["ctlogs"].pop(0)
        ende, aus = lauf(zeilen(stand, GITHUB))
        self.assertEqual(ende, 1, aus)
        self.assertIn("nur noch im Programm, Zertifikatsprotokoll: " + weg["baseUrl"], aus)
        self.assertNotIn("neu bei Sigstore", aus)

    def test_schluessel_laeuft_ab(self):
        # Sigstore setzt einem Schlüssel ein Ende: Der Eintrag ist derselbe, nur mit Enddatum. Beide Fassungen stehen in der Meldung.
        stand = copy.deepcopy(KOPIE)
        rekor = next(t for t in stand["tlogs"] if t["baseUrl"] == "https://rekor.sigstore.dev")
        rekor["publicKey"]["validFor"]["end"] = "2027-06-30T00:00:00Z"
        ende, aus = lauf(zeilen(stand, GITHUB))
        self.assertEqual(ende, 1, aus)
        self.assertIn("neu bei Sigstore, Transparenzprotokoll: https://rekor.sigstore.dev", aus)
        self.assertIn("bis 2027-06-30T00:00:00Z", aus)
        self.assertIn("nur noch im Programm, Transparenzprotokoll: https://rekor.sigstore.dev", aus)

    def test_anderes_format(self):
        stand = copy.deepcopy(KOPIE)
        stand["mediaType"] = "application/vnd.dev.sigstore.trustedroot.v0.2+json"
        ende, aus = lauf(zeilen(stand, GITHUB))
        self.assertEqual(ende, 1, aus)
        self.assertIn("übrige Felder", aus)
        self.assertIn("v0.2", aus)

    def test_es_zaehlt_der_stand_von_sigstore(self):
        # Die Zeile von GitHubs Ausgabestelle teilt nichts mit der Kopie. Verglichen wird trotzdem mit der von Sigstore,
        # auch wenn sie als zweite kommt und sich stark geändert hat.
        stand = copy.deepcopy(KOPIE)
        stand["ctlogs"] = []
        stand["timestampAuthorities"] = []
        stand["certificateAuthorities"].pop(0)
        ende, aus = lauf(zeilen(GITHUB, stand))
        self.assertEqual(ende, 1, aus)
        self.assertNotIn("githubapp", aus)
        self.assertEqual(aus.count("nur noch im Programm"), 4, aus)

    def test_nur_github(self):
        ende, aus = lauf(zeilen(GITHUB))
        self.assertEqual(ende, 1, aus)
        self.assertIn("neu bei Sigstore, Ausgabestelle für Zertifikate: fulcio.githubapp.com", aus)

    def test_nicht_vergleichbar(self):
        for name, text in [("leer", ""), ("kein JSON", "Fehler: keine Verbindung\n"), ("keine Objekte", "[]\n42\n\"x\"\n")]:
            with self.subTest(name):
                ende, aus = lauf(text)
                self.assertEqual(ende, 0, aus)
                self.assertIn("::warning::Vertrauensdaten für den Herkunftsnachweis nicht vergleichbar", aus)
                self.assertNotIn("::error::", aus)


class Abfrage(unittest.TestCase):
    def befehl(self, inhalt):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        pfad = pathlib.Path(d.name, "gh")
        pfad.write_text("#!/bin/sh\n" + inhalt, encoding="utf-8")
        pfad.chmod(pfad.stat().st_mode | stat.S_IXUSR)
        return [str(pfad), "attestation", "trusted-root"]

    def test_antwort(self):
        text, grund = wurzel_pruefen.abfragen(self.befehl('[ "$1 $2" = "attestation trusted-root" ] && echo \'{"a":1}\'\n'))
        self.assertEqual((text, grund), ('{"a":1}\n', ""))

    def test_gh_fehlt(self):
        text, grund = wurzel_pruefen.abfragen(["/gibt/es/nicht/gh"])
        self.assertIsNone(text)
        self.assertIn("nicht installiert", grund)

    def test_gh_scheitert(self):
        text, grund = wurzel_pruefen.abfragen(self.befehl("echo 'Failed to verify the TUF repository' >&2\nexit 1\n"))
        self.assertIsNone(text)
        self.assertIn("gh endete mit 1", grund)
        self.assertIn("Failed to verify the TUF repository", grund)

    def test_gh_haengt(self):
        text, grund = wurzel_pruefen.abfragen(self.befehl("sleep 5\n"), frist=0.2)
        self.assertIsNone(text)
        self.assertIn("nicht geantwortet", grund)

    def test_ohne_stand_fragt_gh_und_warnt_nur(self):
        # Der ganze Weg ohne --stand: gh aus dem Suchpfad. Scheitert es, bleibt es bei einer Warnung.
        def mit(inhalt):
            pfad = pathlib.Path(self.befehl(inhalt)[0])
            alt = os.environ["PATH"]
            os.environ["PATH"] = str(pfad.parent) + os.pathsep + alt  # der Nachbau zuerst, dahinter das Übliche
            self.addCleanup(os.environ.__setitem__, "PATH", alt)
            aus = io.StringIO()
            with contextlib.redirect_stdout(aus):
                ende = wurzel_pruefen.main([])
            os.environ["PATH"] = alt
            return ende, aus.getvalue()

        ende, aus = mit("exit 3\n")
        self.assertEqual(ende, 0, aus)
        self.assertIn("::warning::Vertrauensdaten für den Herkunftsnachweis nicht vergleichbar: gh endete mit 3", aus)
        ende, aus = mit(f"cat <<'ENDE'\n{zeilen(KOPIE, GITHUB)}ENDE\n")
        self.assertEqual(ende, 0, aus)
        self.assertIn("auf dem Stand von Sigstore", aus)
        anders = copy.deepcopy(KOPIE)
        anders["tlogs"].pop()
        ende, aus = mit(f"cat <<'ENDE'\n{zeilen(anders, GITHUB)}ENDE\n")
        self.assertEqual(ende, 1, aus)
        self.assertIn("nur noch im Programm, Transparenzprotokoll", aus)


if __name__ == "__main__":
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
    unittest.main()
