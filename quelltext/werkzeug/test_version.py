#!/usr/bin/env python3
"""Prüft den Text einer Veröffentlichung (version.py --notizen): python3 quelltext/werkzeug/test_version.py

Welche Versionen er mitnimmt, wie sie darin stehen und woran er sich stößt. Dazu der Schritt „Version prüfen“ aus dem Ablauf
„Version veröffentlichen“ mit einem nachgebauten gh. Wie die Meldung in Discord die Versionen wieder trennt, prüft
.github/discord/test_melden.py."""
import os
import pathlib
import re
import subprocess
import tempfile
import textwrap
import unittest

import version

ABLAUF = version.Q.parent / ".github/workflows/version.yml"


def abschnitt(v, kopf=" (02.01.2027), gegenüber davor / compared with before", auch="", de="", en=""):
    zeile, name = f"{version.AUCH_ZEILE}{auch}\n\n" if auch else "", version.punkte(version.nummer(v))
    return f"## {v}{kopf}\n\n{zeile}### Deutsch\n\n{de or 'Deutsch zu ' + name}\n\n### English\n\n{en or 'English for ' + name}\n\n"


class Text(unittest.TestCase):
    def liste(self, *weitere, **neu):
        return "# Änderungen\n\nVorspann\n\n" + abschnitt("9.3.0", **neu) + "".join(weitere) + "".join(map(abschnitt, ("9.2.1", "9.2.0", "9.1.0", "9.0"))) + "## 8.9 (01.01.2027)\n\nNur Deutsch, wie vor 5.14.3.\n"

    def auch(self, text):
        """Die mitgelieferten Versionen im deutschen Teil. Der englische muss dieselben nennen, an derselben Stelle."""
        de, en = text.split("\n### English\n")
        a, b = (re.findall(rf"^{k}: (.*) \(02\.01\.2027\)$", t, re.M) for k, t in (("#### Auch in dieser Version", de), ("#### Also in this version", en)))
        self.assertEqual((a, 2 * len(a)), (b, text.count("\n#### A")))
        self.assertTrue(de.startswith("### Deutsch\n\n<p>\n") and en.startswith("\n<p>\n") and en.endswith("\n\n---\n\n" + version.HINWEIS))
        for v in a:
            self.assertTrue(f": {v} (02.01.2027)\n\nDeutsch zu {v}\n" in de and f": {v} (02.01.2027)\n\nEnglish for {v}\n" in en)
        return a

    def test_welche(self):
        self.assertEqual(self.auch(version.notizen("9.3.0", text=self.liste())), [])
        self.assertEqual(self.auch(version.notizen("9.3.0", "", self.liste())), [])                                  # noch nichts veröffentlicht
        self.assertEqual(self.auch(version.notizen("9.3.0", "v9.2.1", self.liste())), [])                            # die Vorversion ist veröffentlicht
        self.assertEqual(self.auch(version.notizen("9.3.0", "v9.1.0", self.liste())), ["9.2.1", "9.2.0"])            # von selbst, die neueste zuerst
        self.assertEqual(self.auch(version.notizen("9.3.0", "9.2.1", self.liste(auch="9.1.0, 9.2.0"))), ["9.2.0", "9.1.0"])  # ausdrücklich genannt
        self.assertEqual(self.auch(version.notizen("9.3.0", "9.2.0", self.liste(auch="9.1.0,9.2.1"))), ["9.2.1", "9.1.0"])   # beides, keine doppelt
        self.assertEqual(self.auch(version.notizen("9.3.0", "9.2.1", self.liste(auch="9.0.0"))), ["9.0.0"])          # „## 9.0“ ist 9.0.0
        # Die Zeile einer mitgelieferten Version gilt mit, die einer nicht mitgelieferten nicht
        kette = self.liste(abschnitt("9.2.5", auch="9.1.0"))
        self.assertEqual(self.auch(version.notizen("9.3.0", "9.2.1", kette)), ["9.2.5", "9.1.0"])
        self.assertEqual(self.auch(version.notizen("9.3.0", "9.2.5", kette)), [])
        # 9.10.0 ist neuer als 9.3.0, obwohl es als Text davor käme
        self.assertEqual(self.auch(version.notizen("9.10.0", "9.2.1", self.liste().replace("## 9.3.0", abschnitt("9.10.0") + "## 9.3.0"))), ["9.3.0"])

    def test_ueberschriften(self):
        """Zwischenüberschriften einer mitgelieferten Version rücken eine Stufe tiefer, die der neuen bleiben."""
        code = "```\n#### bleibt\n```"
        lang = {"de": f"Eins\n\n#### Neu\n\n- A\n\n##### Klein\n\n{code}", "en": f"One\n\n#### New\n\n- A\n\n{code}"}
        t = version.notizen("9.3.0", "9.2.1", self.liste(abschnitt("9.2.5", **lang), **lang))
        neu, alt = t.split("\n### English\n")[0].split("#### Auch in dieser Version: 9.2.5 (02.01.2027)\n")
        self.assertIn("\n#### Neu\n\n- A\n\n##### Klein\n\n" + code, neu)
        self.assertEqual(alt.strip(), f"Eins\n\n##### Neu\n\n- A\n\n###### Klein\n\n{code}")
        self.assertEqual([t.count(f"\n{r} New\n") for r in ("####", "#####")], [1, 1])

    def test_fehler(self):
        """Was nicht stimmt, bricht ab und sagt warum. Der Ablauf veröffentlicht dann nichts."""
        faelle = [("keinen Abschnitt „## 9.4.0“", "9.4.0", None, self.liste()),
                  ("ist nicht neuer als die bisher neueste veröffentlichte .9.3.0", "9.3.0", "v9.3.0", self.liste()),
                  ("ist nicht neuer als", "9.3.0", "9.10.0", self.liste()),
                  ("nach --seit muss aus drei Zahlen", "9.3.0", "neueste", self.liste()),
                  ("„## 8.9.0“ braucht beide Sprachen", "9.3.0", "8.8.0", self.liste()),
                  ("nennt die Version 9.2.9, die keinen eigenen Abschnitt hat", "9.3.0", None, self.liste(auch="9.2.9")),
                  ("nennt mit 9.3.0 eine Version, die nicht älter ist", "9.3.0", None, self.liste(auch="9.3.0")),
                  ("Der Abschnitt „## 9.2.5“ nennt mit 9.4.0 eine Version", "9.3.0", "9.2.1", self.liste(abschnitt("9.2.5", auch="9.4.0"))),
                  ("etwas anderes als", "9.3.0", None, self.liste(auch="9.2")),
                  ("etwas anderes als", "9.3.0", None, self.liste().replace("### Deutsch", "Ein Satz\n\n### Deutsch", 1)),
                  ("„## 9.2.5“ nennt kein Datum", "9.3.0", "9.2.1", self.liste(abschnitt("9.2.5", kopf=" (bald)"))),
                  ("braucht beide Sprachen", "9.3.0", None, self.liste().replace("### English", "### Englisch", 1)),
                  ("Zwischenüberschriften mit vier Rauten", "9.3.0", None, self.liste(de="A\n\n### Neu\n\nB")),
                  ("Diese Zeilen setzt version.py selbst", "9.3.0", None, self.liste(en="A\n\n#### Also in this version: 9.2.0 (01.01.2027)\n\nB"))]
        for muster, v, seit, text in faelle:
            with self.subTest(muster), self.assertRaisesRegex(SystemExit, muster):
                version.notizen(v, seit, text)

    def test_aufruf(self):
        """Von der Befehlszeile, mit der echten Änderungsliste."""
        def lauf(*arg):
            return subprocess.run(["python3", str(version.Q / "werkzeug/version.py"), *arg], capture_output=True, text=True, encoding="utf-8")
        v = lauf().stdout.strip()
        self.assertRegex(v, r"^\d+\.\d+\.\d+$")
        ohne = lauf("--notizen")
        self.assertEqual((ohne.returncode, ohne.stdout), (0, version.notizen(v) + "\n"), ohne.stderr)
        self.assertEqual(lauf("--notizen", "--seit", "").stdout, ohne.stdout)
        for arg in (("--seit", "5.18.0"), ("--notizen", "--seit"), ("--notizen", "--seit", v)):
            falsch = lauf(*arg)
            self.assertTrue(falsch.returncode != 0 and falsch.stderr.strip() and not falsch.stdout, arg)
        self.assertEqual(lauf().stdout.strip(), v)  # keiner dieser Aufrufe hat eine Nummer gesetzt


class Ablauf(unittest.TestCase):
    """Der Schritt „Version prüfen“ aus version.yml, so ausgeführt wie von GitHub (bash -e), mit nachgebautem gh und version.py."""
    GH = """
        #!/usr/bin/env bash
        echo "$*" >> "$RUNNER_TEMP/aufrufe"
        case "$1 $2" in
          "release view") [ "$3" = "$SCHON" ] || { echo "release not found" >&2; exit 1; } ;;
          "api repos/x/y/releases/latest")
            case "$NEUESTE" in v*) echo "$NEUESTE" ;; *) echo '{"message":"…"}'; echo "gh: $NEUESTE" >&2; exit 1 ;; esac ;;
          *) echo "gh-Nachbau: unbekannt: $*" >&2; exit 64 ;;
        esac
        """
    VERSION = """
        import sys
        if len(sys.argv) == 1: print("9.3.0")
        elif sys.argv[3] == "v9.9.9": sys.exit("nicht neuer")
        else: print("|".join(sys.argv[1:])); print("#### Auch in dieser Version: 9.2.5 (02.01.2027)" if sys.argv[3] == "v9.2.1" else "")
        """

    def lauf(self, neueste, schon=""):
        yml = ABLAUF.read_text(encoding="utf-8")
        schritt = re.search(r"^      - name: Version prüfen\n        id: pruefen\n        run: \|\n((?:          .*\n)+)", yml, re.M)
        with tempfile.TemporaryDirectory() as tmp:
            o = pathlib.Path(tmp)
            (o / "bin").mkdir(); (o / "quelltext/werkzeug").mkdir(parents=True)
            (o / "bin/gh").write_text(textwrap.dedent(self.GH).lstrip(), encoding="utf-8"); (o / "bin/gh").chmod(0o755)
            (o / "quelltext/werkzeug/version.py").write_text(textwrap.dedent(self.VERSION), encoding="utf-8")
            (o / "schritt.sh").write_text(textwrap.dedent(schritt[1]), encoding="utf-8")
            env = dict(os.environ, PATH=f"{o / 'bin'}:{os.environ['PATH']}", RUNNER_TEMP=tmp, GITHUB_ENV=f"{tmp}/env", GITHUB_OUTPUT=f"{tmp}/aus",
                       GITHUB_REPOSITORY="x/y", GITHUB_SERVER_URL="https://github.com", NEUESTE=neueste, SCHON=schon)
            p = subprocess.run(["bash", "-e", str(o / "schritt.sh")], cwd=tmp, env=env, capture_output=True, text=True, encoding="utf-8")
            lies = lambda n: (o / n).read_text(encoding="utf-8") if (o / n).exists() else ""
            return p.returncode, p.stdout + p.stderr, lies("notizen.md").split("\n")[0], lies("env") + lies("aus"), lies("aufrufe").count("\n")

    def test_schritt(self):
        weiter = "V=9.3.0\ntag=v9.3.0\nseite=https://github.com/x/y/releases/tag/v9.3.0\n"
        ende, aus, notizen, env, _ = self.lauf("v9.2.1")
        self.assertEqual((ende, notizen, env), (0, "--notizen|--seit|v9.2.1", weiter), aus)
        self.assertIn("Bisher veröffentlicht: v9.2.1. Der Text nennt außer 9.3.0 auch:\n#### Auch in dieser Version: 9.2.5", aus)
        ende, aus, notizen, env, _ = self.lauf("v9.2.5")
        self.assertEqual((ende, notizen, env), (0, "--notizen|--seit|v9.2.5", weiter), aus)
        self.assertIn("keine weitere", aus)
        ende, aus, notizen, env, _ = self.lauf("Not Found (HTTP 404)")  # noch keine Version veröffentlicht
        self.assertEqual((ende, notizen, env), (0, "--notizen|--seit|", weiter), aus)
        self.assertIn("noch keine", aus)
        for neueste, schon, grund in (("Bad Gateway (HTTP 502)", "", "ließ sich nicht abfragen"), ("v9.2.1", "v9.3.0", "Version 9.3.0 ist schon veröffentlicht"), ("v9.9.9", "", "nicht neuer")):
            ende, aus, notizen, env, n = self.lauf(neueste, schon)
            self.assertTrue(ende != 0 and not notizen and not env and grund in aus, (ende, aus, notizen, env))
            self.assertEqual(n, 1 if schon else 2)  # ist sie schon veröffentlicht, fragt der Schritt nichts weiter


if __name__ == "__main__":
    unittest.main()
