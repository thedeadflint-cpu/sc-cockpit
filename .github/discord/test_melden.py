#!/usr/bin/env python3
"""Prüft melden.py gegen einen nachgebauten Discord-Empfänger: python3 .github/discord/test_melden.py"""
import contextlib
import email
import email.policy
import io
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import threading
import unittest
import stat
import urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

import bild
import melden

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "quelltext/werkzeug"))
import version  # noqa: E402  schreibt den Text einer Veröffentlichung, den melden.py hier wieder zerlegt

GEHEIM = "geheimesToken123"
# Drei kleine Bilder mit beliebigem Inhalt. Die echte Meldung trägt eines (melden.bilder), die Probe nimmt drei, damit
# auch der Weg mit mehreren Bildern erprobt ist.
BILDER = [(f"{n}-de.webp", f"Ansicht {n} / {n} view", b"RIFF\x10\x00\x00\x00WEBP" + n.encode() * 50) for n in ("typ79c", "leitstand", "klassik")]
# Ein Programm, das sich wie Chrome aufrufen lässt und ein leeres PNG der verlangten Größe schreibt: Die Probe braucht so
# keinen Browser. Ob ein echtes Chrome das Bild erzeugt, probiert pruefen.yml in einem eigenen Schritt.
CHROME = """#!/usr/bin/env python3
import pathlib, struct, sys
a = dict(x[2:].split("=", 1) for x in sys.argv[1:] if x.startswith("--") and "=" in x)
b, h = (int(x) * int(a["force-device-scale-factor"]) for x in a["window-size"].split(","))
seite = pathlib.Path(sys.argv[-1][7:]).read_text(encoding="utf-8")
if "MODUS" != "stumm":
    pathlib.Path(a["screenshot"]).write_bytes(b"\\x89PNG\\r\\n\\x1a\\n\\x00\\x00\\x00\\rIHDR" + struct.pack(">II", b // (2 if "MODUS" == "klein" else 1), h)
                                              + seite.encode()[:400000].ljust(400000, b"."))
"""


class Empfaenger(BaseHTTPRequestHandler):
    antworten, post, dateien = [], [], []

    def do_POST(self):
        roh = self.rfile.read(int(self.headers["Content-Length"]))
        if self.headers["Content-Type"].startswith("multipart/form-data"):
            # Eine Meldung mit Bildern: payload_json und files[n], zerlegt wie von einem fremden Empfänger
            teile = {t.get_param("name", header="content-disposition"): t for t in email.message_from_bytes(
                b"Content-Type: " + self.headers["Content-Type"].encode() + b"\r\n\r\n" + roh, policy=email.policy.HTTP).iter_parts()}
            self.dateien.append({n: (t.get_filename(), t.get_content_type(), t.get_payload(decode=True)) for n, t in teile.items() if n != "payload_json"})
            roh = teile["payload_json"].get_payload(decode=True)
        self.post.append((self.path, self.headers, json.loads(roh)))
        code, kopf = self.antworten.pop(0) if self.antworten else (200, {})
        self.send_response(code)
        for k, v in kopf.items():
            self.send_header(k, v)
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"{}")

    def log_message(self, *a):
        pass


def release(**k):
    r = {"tag_name": "v5.4.0", "name": "", "html_url": "https://github.com/x/y/releases/tag/v5.4.0", "body": "- Neu", "draft": False,
         "prerelease": False, "published_at": "2026-12-23T10:00:00Z", "assets": []}
    r.update(k)
    return r


class Kanal(BaseHTTPRequestHandler):
    """Nachgebauter Kanal mit angepinnten Nachrichten, das neueste zuerst wie bei Discord."""
    pins, log, verbot = [], [], 0

    def antwort(self, code, inhalt=None):
        b = json.dumps(inhalt).encode() if inhalt is not None else b""
        self.send_response(code)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def tu(self):
        k = type(self)
        k.log.append((self.command, self.path, self.headers["Authorization"]))
        pfad, _, frage = self.path.partition("?")
        if k.verbot:
            return self.antwort(k.verbot, {"message": "Missing Permissions"})
        if self.command == "GET":
            vor = urllib.parse.parse_qs(frage).get("before", [""])[0]
            l = [p for p in k.pins if not vor or p["pinned_at"] < vor]
            return self.antwort(200, {"items": l[:50], "has_more": len(l) > 50})
        nr = pfad.rsplit("/", 1)[1]
        if self.command == "PUT":
            k.pins.insert(0, {"pinned_at": "2026-12-31T00:00:00+00:00", "message": {"id": nr, "webhook_id": "1"}})
        else:
            k.pins[:] = [p for p in k.pins if p["message"]["id"] != nr]
        self.antwort(204)

    do_GET = do_PUT = do_DELETE = tu

    def log_message(self, *a):
        pass


class Pinnen(unittest.TestCase):
    NEU = {"id": "900", "channel_id": "5", "webhook_id": "1"}

    def setUp(self):
        srv = HTTPServer(("127.0.0.1", 0), Kanal)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        p = mock.patch.object(melden, "DISCORD", f"http://127.0.0.1:{srv.server_port}/api/v10")
        p.start()
        self.addCleanup(p.stop)
        Kanal.log.clear()
        Kanal.verbot = 0
        Kanal.pins[:] = []

    def pin(self, nr, **k):
        Kanal.pins.append({"pinned_at": f"2026-11-01T00:{59 - len(Kanal.pins) // 60:02}:{59 - len(Kanal.pins) % 60:02}+00:00", "message": dict({"id": nr}, **k)})

    def test_loest_nur_eigene(self):
        self.pin("1", webhook_id="1", embeds=[])                                                          # frühere Meldung, Inhalt verborgen
        self.pin("2")                                                                                     # von einem Menschen
        self.pin("3", webhook_id="2")                                                                     # anderer Webhook
        self.pin("4", webhook_id="1", embeds=[{"url": "https://github.com/X/y/releases/tag/v5.3.0"}])     # frühere Meldung
        self.pin("5", webhook_id="1", embeds=[{"url": "https://example.com"}])                            # gleicher Webhook, anderer Zweck
        self.assertEqual(melden.pinne(self.NEU, "tok", "x/y"), 2)
        self.assertEqual([p["message"]["id"] for p in Kanal.pins], ["900", "2", "3", "5"])
        self.assertEqual(Kanal.log[0], ("PUT", "/api/v10/channels/5/messages/pins/900", "Bot tok"))       # erst anpinnen, dann lösen

    def test_viele(self):
        for i in range(120):
            self.pin(str(i), **({"webhook_id": "1"} if i == 110 else {}))
        self.assertEqual(melden.pinne(self.NEU, "tok", "x/y"), 1)
        self.assertEqual(len(Kanal.pins), 120)

    def test_verboten(self):
        self.pin("1", webhook_id="1")
        for code, wort in ((403, "darf"), (401, "DISCORD_BOT_TOKEN")):
            Kanal.verbot = code
            with self.assertRaisesRegex(melden.Fehler, wort) as f:
                melden.pinne(self.NEU, "geheimerBot", "x/y")
            self.assertNotIn("geheimerBot", str(f.exception))
        self.assertEqual(len(Kanal.pins), 1)  # die alte bleibt, wenn die neue nicht angepinnt werden kann

    def test_main(self):
        def lauf(token, **k):
            aus = io.StringIO()
            with mock.patch.dict(os.environ, {"DISCORD_WEBHOOK": "https://discord.com/api/webhooks/1/a", "GITHUB_REPOSITORY": "x/y", "TAG": "", "DISCORD_BOT_TOKEN": token}), \
                    mock.patch.object(melden, "hole_release", return_value=release(**k)), mock.patch.object(melden, "sende", return_value=self.NEU), \
                    mock.patch.object(melden, "bilder", return_value=[]), \
                    contextlib.redirect_stdout(aus):
                melden.main()
            return aus.getvalue()
        self.assertIn("Nicht angepinnt", lauf(""))
        self.assertIn("Testversion", lauf("tok", prerelease=True))
        self.assertEqual(Kanal.log, [])
        self.assertIn("Angepinnt, 0", lauf(" Bot tok\n"))
        self.assertEqual(Kanal.log[0][2], "Bot tok")
        Kanal.verbot = 403
        aus = lauf("tok")  # nur eine Warnung, kein Abbruch
        self.assertIn("::warning::", aus)
        self.assertNotIn("tok", aus)


class Rechte(unittest.TestCase):
    def test_rechnung(self):
        alle, S = sum(melden.RECHTE.values()), "10"
        m = {"user": {"id": "7"}, "roles": ["20"]}
        rollen = [{"id": S, "permissions": str(1 << 10)}, {"id": "20", "permissions": str(alle)}, {"id": "30", "permissions": "8"}]
        o = lambda i, an=0, ab=0: {"id": i, "allow": str(an), "deny": str(ab)}
        f = lambda *a: melden.fehlende_rechte({"permission_overwrites": list(a)}, rollen, m, S)
        self.assertEqual(f(), [])
        self.assertEqual(f(o(S, ab=1 << 10)), ["Kanal anzeigen"])                       # privater Kanal
        self.assertEqual(f(o(S, ab=1 << 10), o("20", an=1 << 10)), [])                  # Rolle zugelassen
        self.assertEqual(f(o(S, ab=1 << 10), o("7", an=1 << 10)), [])                   # Bot zugelassen
        self.assertEqual(f(o("20", ab=1 << 51)), ["Nachrichten anpinnen"])
        self.assertEqual(f(o("30", ab=alle)), [])                                       # fremde Rolle zählt nicht
        self.assertEqual(len(melden.fehlende_rechte({}, rollen[:1], m, S)), 2)
        self.assertEqual(melden.fehlende_rechte({"permission_overwrites": [o(S, ab=alle)]}, rollen, {"user": {"id": "7"}, "roles": ["30"]}, S), [])


    def test_pruefe(self):
        def lauf(sperre):
            def a(url, methode, token=None):
                self.assertEqual(methode, "GET")
                if sperre and sperre in url:
                    raise melden.Fehler("x", 403)
                if "/webhooks/" in url:
                    return {"guild_id": "10", "channel_id": "5"}
                return {"@me": {"id": "7"}, "roles": [{"id": "10", "permissions": str(sum(melden.RECHTE.values()))}], "7": {"user": {"id": "7"}, "roles": []}, "5": {}}[url.rsplit("/", 1)[1]]
            with mock.patch.object(melden, "anfrage", a), contextlib.redirect_stdout(io.StringIO()) as aus:
                melden.pruefe("https://discord.com/api/webhooks/1/a?thread_id=3", "tok")
            return aus.getvalue()
        self.assertIn("darf in diesem Kanal anpinnen", lauf(""))
        for sperre, wort in (("/guilds/", "nicht auf dem Server"), ("/channels/", "sieht aber den Kanal")):
            with self.assertRaisesRegex(melden.Fehler, wort):
                lauf(sperre)


class Mitgeliefert(unittest.TestCase):
    """Versionen, die der Text einer Veröffentlichung mit aufführt (version.py, AUCH_KOPF), bekommen je eine eigene Meldung."""

    def body(self, seit, lang=1):
        teil = lambda v, tag: (f"## {v} ({tag}), gegenüber davor\n\n### Deutsch\n\nKurz zu {v}.\n\n#### Neu\n\n" + f"- Punkt aus {v}\n" * lang
                               + f"\n### English\n\n{v} in short.\n\n#### New\n\n" + f"- Item of {v}\n" * lang + "\n")
        liste = teil("9.3.0", "05.01.2027") + teil("9.2.1", "04.01.2027") + teil("9.2.0", "03.01.2027") + teil("9.1.0", "02.01.2027")
        return version.notizen("9.3.0", seit, liste).replace("\n", "\r\n")  # so liefert GitHub den Text

    def test_zerlegen(self):
        vs = melden.versionen(self.body("v9.1.0"))
        self.assertEqual([v[:2] for v in vs], [("", ""), ("9.2.1", "04.01.2027"), ("9.2.0", "03.01.2027")])
        for n, v in zip(("9.3.0", "9.2.1", "9.2.0"), vs):
            self.assertEqual([melden.text(t) for t in v[2:]], [f"Kurz zu {n}.\n\n**Neu**\n\n- Punkt aus {n}", f"{n} in short.\n\n**New**\n\n- Item of {n}"])
        self.assertEqual(len(melden.versionen(self.body("v9.2.1"))), 1)
        self.assertIsNone(melden.versionen("- Neu"))
        # Fehlt einer Sprache eine der Überschriften, bleibt alles in einer Meldung. Eine ohne Nummer (Text von 5.18.0) trennt nichts.
        schief = self.body("v9.1.0").replace("#### Also in this version: 9.2.0", "#### Older: 9.2.0")
        self.assertEqual([v[0] for v in melden.versionen(schief)], [""])
        self.assertIn("Punkt aus 9.2.0", melden.meldung(release(body=schief))["embeds"][0]["description"])
        self.assertEqual(len(melden.versionen("### Deutsch\nA\n#### Auch in dieser Version\nB\n### English\nA\n#### Also in this version\nB")), 1)

    def test_meldungen(self):
        assets = [{"name": "SC-Cockpit.zip", "browser_download_url": "https://e/z", "size": 5242880}]
        r = release(body=self.body("v9.1.0"), name="SC Cockpit 9.3.0", assets=assets)
        for b in ((), BILDER[:1]):  # die Hauptmeldung bleibt, wie sie ohne mitgelieferte Versionen wäre
            self.assertEqual(melden.meldung(r, b), melden.meldung(dict(r, body=self.body("v9.2.1")), b))
        m = melden.meldung(r, auch=melden.versionen(r["body"])[1])
        de, en = m["embeds"]
        self.assertEqual((de["title"], de["description"]), ("Auch in SC Cockpit 9.3.0: 9.2.1 (04.01.2027)", "Kurz zu 9.2.1.\n\n**Neu**\n\n- Punkt aus 9.2.1"))
        self.assertEqual((en["title"], en["description"]), ("Also in SC Cockpit 9.3.0: 9.2.1 (04.01.2027)", "9.2.1 in short.\n\n**New**\n\n- Item of 9.2.1"))
        self.assertEqual((de["url"], "url" in en, "fields" in de, [f["name"] for f in en["fields"]]), (r["html_url"], False, False, ["GitHub"]))
        self.assertEqual((en["footer"]["text"], m["allowed_mentions"], "attachments" in m), (melden.HINWEIS, {"parse": []}, False))
        # Zu Langes wird gekürzt wie in der Hauptmeldung, jede Meldung für sich
        r = dict(r, body=self.body("v9.1.0", 900))
        for m in [melden.meldung(r)] + [melden.meldung(r, auch=v) for v in melden.versionen(r["body"])[1:]]:
            self.assertLessEqual(melden.zeichen(m["embeds"]), 6000)
            self.assertEqual([e["description"].endswith(f"]({r['html_url']})") for e in m["embeds"]], [True, True])

    def test_reihenfolge(self):
        """Erst die Hauptmeldung, dann die mitgelieferten Versionen, die neueste zuerst, dann anpinnen. Kommt eine nicht an, ist das nur eine Warnung."""
        def lauf(scheitert=None, code=500):
            taten, aus = [], io.StringIO()
            def sende(webhook, inhalt, dateien=()):
                titel = inhalt["embeds"][0]["title"]
                taten.append(titel)
                if scheitert and scheitert in titel:
                    raise melden.Fehler("Discord antwortet mit " + str(code), code)
                return {"id": titel}
            with mock.patch.dict(os.environ, {"DISCORD_WEBHOOK": "https://discord.com/api/webhooks/1/" + GEHEIM, "GITHUB_REPOSITORY": "x/y", "TAG": "", "DISCORD_BOT_TOKEN": "tok"}), \
                    mock.patch.object(melden, "hole_release", return_value=release(body=self.body("v9.1.0"), tag_name="v9.3.0")), mock.patch.object(melden, "sende", sende), \
                    mock.patch.object(melden, "bilder", return_value=[]), mock.patch.object(melden, "pinne", lambda n, token, repo: taten.append("Pin " + n["id"]) or 1), \
                    contextlib.redirect_stdout(aus):
                melden.main()
            self.assertNotIn(GEHEIM, aus.getvalue())
            return taten, aus.getvalue()
        haupt, a, b = "SC Cockpit v9.3.0 ist da", "Auch in SC Cockpit v9.3.0: 9.2.1 (04.01.2027)", "Auch in SC Cockpit v9.3.0: 9.2.0 (03.01.2027)"
        taten, aus = lauf()
        self.assertEqual(taten, [haupt, a, b, "Pin " + haupt])
        self.assertNotIn("::warning::", aus)
        self.assertTrue("Mitgelieferte Version 9.2.1 gemeldet." in aus and "Angepinnt, 1" in aus)
        taten, aus = lauf("9.2.1")
        self.assertEqual(taten, [haupt, a, "Pin " + haupt])
        self.assertIn("::warning::Die Meldungen zu den mitgelieferten Versionen brechen bei 9.2.1 ab", aus)
        with self.assertRaises(melden.Fehler):  # ohne Hauptmeldung geht auch von den anderen keine raus
            lauf("ist da")


class Test(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), Empfaenger)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.srv.server_port}/api/webhooks/1/{GEHEIM}"

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def setUp(self):
        Empfaenger.antworten.clear()
        Empfaenger.post.clear()
        Empfaenger.dateien.clear()

    def test_umbrueche(self):
        self.assertEqual(melden.text("### Neu\r\n\r\n- Eins geht\r\n  weiter\r\n- Zwei\r\n  - Unter\r\n\r\nAbsatz\r\nzwei"),
                         "### Neu\n\n- Eins geht weiter\n- Zwei\n  - Unter\n\nAbsatz zwei")
        self.assertEqual(melden.text("#### Klein\nText<!-- weg -->\n```\na\nb\n```\nEnde"), "**Klein**\nText\n```\na\nb\n```\nEnde")
        # Bilder der Versionsseite stehen in Discord als Anhänge, nicht als HTML im Text
        self.assertEqual(melden.text('<p>\n  <img src="https://e/a.webp" width="32%" alt="Eins: a > b">\n  <img src="https://e/b.webp">\n</p>\n\nText\n\n![x](y.png)'), "Text")

    def test_grenzen(self):
        assets = [{"name": f"Datei-{i}.zip", "browser_download_url": "https://github.com/" + "x" * 80, "size": 5000000} for i in range(40)]
        lang = "- Zeile mit Text\n" * 900
        beide = lambda de, en: f"### Deutsch\n\n{de}\n### English\n\n{en}"
        for body in (lang, "x" * 9000, "wort " * 3000, "```\n" + "a\n" * 5000, "", None,
                     beide(lang, lang), beide(lang, "- kurz\n"), beide("- kurz\n", lang), beide("```\n" + "a\n" * 5000 + "```\n", "x" * 9000)):
            for url in ("https://github.com/x/y/releases/tag/v5.4.0", "https://github.com/" + "x" * 700):
                karten = melden.meldung(release(body=body, assets=assets, name="N" * 400, html_url=url))["embeds"]
                self.assertEqual(len(karten), 2 if body and body.startswith("### Deutsch") else 1)
                for e in karten:
                    self.assertLessEqual(len(e["title"]), 256)
                    self.assertTrue(0 < len(e["description"]) <= 4096)
                    self.assertEqual(e["description"].count("```") % 2, 0)
                self.assertEqual(sum("url" in e for e in karten), 1)
                for f in karten[-1]["fields"]:
                    self.assertTrue(0 < len(f["value"]) <= 1024 and 0 < len(f["name"]) <= 256)
                self.assertLessEqual(melden.zeichen(karten), 6000)
                # Mit Bildkarte gelten dieselben Grenzen, der Text bleibt derselbe oder wird um den längeren Titel kürzer
                mit = melden.meldung(release(body=body, assets=assets, name="N" * 400, html_url=url), BILDER)["embeds"]
                self.assertEqual(len(mit), len(karten) + 3)
                self.assertLessEqual(melden.zeichen(mit), 6000)
                self.assertLessEqual(len(mit[0]["title"]), 256)
                for e in mit[3:]:
                    self.assertTrue(0 < len(e["description"]) <= 4096 and 0 < len(e["title"]) <= 256)

    def test_inhalt(self):
        m = melden.meldung(release(body="@everyone neu", assets=[
            {"name": "SC-Cockpit.zip", "browser_download_url": "https://e/z", "size": 5242880},
            {"name": "SC-Cockpit.zip.sha256", "browser_download_url": "https://e/s", "size": 64}]))
        self.assertEqual(m["embeds"][0]["title"], "SC Cockpit v5.4.0 ist da")
        self.assertEqual(m["embeds"][0]["fields"][0]["value"], "[SC-Cockpit.zip](https://e/z) (5,0 MB)")
        self.assertEqual(m["allowed_mentions"], {"parse": []})
        self.assertIn("Testversion", melden.meldung(release(prerelease=True))["embeds"][0]["title"])

    def test_zweisprachig(self):
        body = ("### Deutsch\r\n\r\nKurz gesagt.\r\n\r\n#### Behoben\r\n\r\n- Eins geht\r\n  weiter\r\n\r\n### English\r\n\r\nIn short.\r\n\r\n"
                "#### Fixed\r\n\r\n- One goes\r\n  on\r\n\r\n---\r\n\r\n" + melden.HINWEIS)
        m = melden.meldung(release(body=body, assets=[{"name": "SC-Cockpit.zip", "browser_download_url": "https://e/z", "size": 5242880}]))
        de, en = m["embeds"]
        self.assertEqual((de["title"], de["description"]), ("SC Cockpit v5.4.0 ist da", "Kurz gesagt.\n\n**Behoben**\n\n- Eins geht weiter"))
        self.assertEqual((en["title"], en["description"]), ("SC Cockpit v5.4.0 is out", "In short.\n\n**Fixed**\n\n- One goes on"))
        # Nur die deutsche Karte trägt die Adresse: Karten mit derselben Adresse fasst Discord zu einer zusammen
        self.assertEqual(de["url"], "https://github.com/x/y/releases/tag/v5.4.0")
        self.assertNotIn("url", en)
        # Fußzeile, Downloads und der Weg zur Versionsseite stehen einmal, unter der englischen Karte
        self.assertEqual((en["footer"]["text"], en["fields"][0]["name"]), (melden.HINWEIS, "Herunterladen / Download"))
        self.assertEqual(en["fields"][1], {"name": "GitHub", "value": "[Versionsseite / Release page](https://github.com/x/y/releases/tag/v5.4.0)"})
        self.assertFalse("footer" in de or "fields" in de)
        self.assertIn("test version", melden.meldung(release(body=body, prerelease=True))["embeds"][1]["title"])
        ohne = melden.meldung(release(body=body))["embeds"]  # ohne Pakete bleibt der Weg zur Versionsseite
        self.assertEqual([f["name"] for f in ohne[1]["fields"]], ["GitHub"])
        # Passt nicht alles, behält jeder Teil mindestens die Hälfte, und jeder verweist in seiner Sprache auf GitHub
        lang = "- Zeile mit Text\n" * 900
        de, en = melden.meldung(release(body=f"### Deutsch\n{lang}\n### English\n{lang}"))["embeds"]
        self.assertTrue(de["description"].endswith("[… alle Änderungen auf GitHub](https://github.com/x/y/releases/tag/v5.4.0)"))
        self.assertTrue(en["description"].endswith("[… all changes on GitHub](https://github.com/x/y/releases/tag/v5.4.0)"))
        self.assertTrue(2200 < len(de["description"]) < 2600 and 2200 < len(en["description"]) < 2600)
        de, en = melden.meldung(release(body=f"### Deutsch\n{lang}\n### English\n- short"))["embeds"]
        self.assertTrue(len(de["description"]) > 2900 and en["description"] == "- short")
        # Ohne englischen Teil bleibt es bei einer Karte, die Überschrift steht dann einfach im Text
        self.assertEqual(len(melden.meldung(release(body="### Deutsch\n- Neu"))["embeds"]), 1)
        self.assertIsNone(melden.sprachen("### English\n- New\n### Deutsch\n- Neu"))

    def test_bildkarte(self):
        body = "### Deutsch\n\nKurz gesagt.\n\n### English\n\nIn short."
        m = melden.meldung(release(body=body, assets=[{"name": "SC-Cockpit.zip", "browser_download_url": "https://e/z", "size": 5242880}]), BILDER)
        adresse = "https://github.com/x/y/releases/tag/v5.4.0"
        b1, b2, b3, de, en = m["embeds"]
        # Mehrere Bildkarten tragen dieselbe Adresse, so fasst Discord sie zu einer Karte mit mehreren Bildern zusammen
        self.assertEqual([(e.get("title"), e["url"], e["image"]["url"]) for e in (b1, b2, b3)],
                         [("SC Cockpit v5.4.0 ist da · is out", adresse, "attachment://typ79c-de.webp"), (None, adresse, "attachment://leitstand-de.webp"),
                          (None, adresse, "attachment://klassik-de.webp")])
        self.assertFalse(any("description" in e or "fields" in e or "footer" in e for e in (b1, b2, b3)))
        # Die Textkarten tragen sie nicht, sonst zöge Discord sie in die Bildkarte hinein und ihr Text ginge verloren
        self.assertEqual([(e["title"], e["description"], "url" in e, "image" in e) for e in (de, en)],
                         [("Was neu ist", "Kurz gesagt.", False, False), ("What's new", "In short.", False, False)])
        self.assertEqual([f["name"] for f in en["fields"]], ["Herunterladen / Download", "GitHub"])
        self.assertEqual(en["footer"]["text"], melden.HINWEIS)
        self.assertEqual(m["attachments"], [{"id": 0, "filename": "typ79c-de.webp", "description": "Ansicht typ79c / typ79c view"},
                                            {"id": 1, "filename": "leitstand-de.webp", "description": "Ansicht leitstand / leitstand view"},
                                            {"id": 2, "filename": "klassik-de.webp", "description": "Ansicht klassik / klassik view"}])
        self.assertTrue(melden.eigene({"webhook_id": "1", "embeds": m["embeds"]}, "1", "x/y"))  # die nächste Version löst diese Meldung wieder
        # Testversion, und ein Text ohne zwei Sprachen: eine Textkarte, der Weg zur Versionsseite bleibt
        self.assertEqual(melden.meldung(release(body=body, prerelease=True), BILDER)["embeds"][0]["title"], "SC Cockpit v5.4.0 (Testversion · test version)")
        alt = melden.meldung(release(body="- Neu"), BILDER[:1])
        self.assertEqual([(e.get("title"), "url" in e) for e in alt["embeds"]], [("SC Cockpit v5.4.0 ist da · is out", True), ("Was neu ist / What's new", False)])
        self.assertEqual([f["name"] for f in alt["embeds"][1]["fields"]], ["GitHub"])
        self.assertEqual(len(alt["attachments"]), 1)
        # Ohne Bilder bleibt die Meldung, wie sie war
        ohne = melden.meldung(release(body=body))
        self.assertEqual(([e["title"] for e in ohne["embeds"]], "attachments" in ohne), (["SC Cockpit v5.4.0 ist da", "SC Cockpit v5.4.0 is out"], False))

    def test_bilder(self):
        """Das Bild der Meldung erzeugt bild.py für jede Version neu: Schriftzug, Versionsnummer aus der Marke, drei Ansichten."""
        seite = bild.seite("5.14.4")
        self.assertIn("COCKPIT<i>5.14.4</i></h1>", seite)
        self.assertEqual(seite.count("<figure><img src=\"data:image/webp;base64,"), 3)
        self.assertTrue(seite.index("Typ-79-C</figcaption>") < seite.index("Leitstand</figcaption>") < seite.index("Classic</figcaption>"))  # wie die Startauswahl
        self.assertNotIn("http", seite)  # nichts wird aus dem Netz geladen
        self.assertIn("COCKPIT</h1>", bild.seite())  # ohne Versionsnummer: die Link-Vorschau des Repositorys
        self.assertTrue("<i>5.15.0-beta1ionloadx</i>" in bild.seite('5.15.0-beta1<i onload="x">'))  # nur Ziffern, Buchstaben, Punkt, Plus, Strich
        # Die eingecheckte Link-Vorschau hat die Größe und das Format, die GitHub annimmt
        link = (pathlib.Path(__file__).parents[2] / "bilder/link-vorschau.png").read_bytes()
        self.assertTrue(bild.masse(link) == (1280, 640) and 150000 < len(link) < 1000 * 1024)
        with tempfile.TemporaryDirectory() as ordner:
            def chrome(modus):
                p = pathlib.Path(ordner) / modus
                p.write_text(CHROME.replace("MODUS", modus), encoding="utf-8")
                p.chmod(p.stat().st_mode | stat.S_IXUSR)
                return str(p)
            ziel = pathlib.Path(ordner) / "bild.png"
            self.assertIsNone(bild.erzeuge(ziel, "5.14.4", programm=chrome("gut")))
            self.assertEqual(bild.masse(ziel.read_bytes()), (2560, 1280))
            self.assertIn(b"<i>5.14.4</i>", ziel.read_bytes())  # Chrome bekam die Seite mit der Versionsnummer
            self.assertIsNone(bild.erzeuge(ziel, faktor=1, programm=chrome("gut")))
            self.assertEqual(bild.masse(ziel.read_bytes()), (1280, 640))
            # Bleibt das Bild aus oder hat es die falsche Größe, sagt erzeuge warum, und melden.bilder liefert keines
            self.assertIn("unvollständig", bild.erzeuge(ziel, "5.14.4", programm=chrome("klein")))
            ziel.unlink()
            self.assertIn("kein Bild geschrieben", bild.erzeuge(ziel, "5.14.4", programm=chrome("stumm")))
            self.assertIn("lief nicht", bild.erzeuge(ziel, "5.14.4", programm=str(pathlib.Path(ordner) / "fehlt")))
            self.assertIsNone(bild.chrome({"CHROME": str(pathlib.Path(ordner) / "fehlt")}))
            self.assertEqual(bild.chrome({"CHROME": chrome("gut")}), chrome("gut"))
            with mock.patch.object(bild, "chrome", return_value=None):
                self.assertIn("kein Chrome", bild.erzeuge(ziel, "5.14.4"))
                with contextlib.redirect_stdout(io.StringIO()) as aus:
                    self.assertEqual(melden.bilder(release()), [])
                self.assertIn("::warning::Kein Vorschaubild, die Meldung geht ohne Bild raus: kein Chrome", aus.getvalue())
            with mock.patch.object(bild, "chrome", return_value=chrome("gut")):
                (name, was, inhalt), = melden.bilder(release(tag_name="v5.14.4"))
        self.assertEqual((name, bild.masse(inhalt)), ("sc-cockpit-5.14.4.png", (2560, 1280)))
        self.assertTrue(was.startswith("SC Cockpit 5.14.4: ") and " / " in was)
        self.assertEqual(melden.meldung(release(), [(name, was, inhalt)])["embeds"][0]["image"], {"url": "attachment://sc-cockpit-5.14.4.png"})

    def test_senden_mit_bildern(self):
        m = melden.meldung(release(body="### Deutsch\n\nÄnderung „eins“\n\n### English\n\nChange"), BILDER)
        melden.sende(self.url, m, BILDER)
        self.assertEqual(Empfaenger.post[0][2], m)  # payload_json kommt unverändert an
        self.assertTrue(Empfaenger.post[0][0].endswith("?wait=true"))
        self.assertEqual(Empfaenger.dateien[0], {f"files[{i}]": (b[0], "image/webp", b[2]) for i, b in enumerate(BILDER)})
        # Ein Bild, das wie eine Trennzeile aussieht oder mit Zeilenende aufhört, kommt Byte für Byte an
        heikel = [("a.webp", "x", b"RIFF\r\n--sc-cockpit-\r\n\x00\xff\r\n")]
        melden.sende(self.url, {"embeds": []}, heikel)
        self.assertEqual(Empfaenger.dateien[1]["files[0]"][2], heikel[0][2])
        melden.sende(self.url, {"embeds": []}, [("sc-cockpit-5.14.4.png", "x", b"\x89PNG")])
        self.assertEqual(Empfaenger.dateien[2]["files[0]"][:2], ("sc-cockpit-5.14.4.png", "image/png"))

    def test_ohne_bilder_weiter(self):
        """Lehnt Discord die Meldung mit Bildern ab, geht sie ohne Bilder raus. Bei anderen Fehlern bleibt es beim Abbruch."""
        def lauf(*antworten):
            Empfaenger.antworten[:] = antworten
            Empfaenger.post.clear()
            aus = io.StringIO()
            with mock.patch.dict(os.environ, {"DISCORD_WEBHOOK": "https://discord.com/api/webhooks/1/" + GEHEIM, "GITHUB_REPOSITORY": "x/y", "TAG": "", "DISCORD_BOT_TOKEN": ""}), \
                    mock.patch.object(melden, "hole_release", return_value=release()), mock.patch.object(melden, "RX_WEBHOOK", melden.re.compile(".*")), \
                    mock.patch.object(melden, "bilder", return_value=BILDER), contextlib.redirect_stdout(aus):
                os.environ["DISCORD_WEBHOOK"] = self.url
                melden.main()
            return aus.getvalue()
        aus = lauf()
        self.assertIn("mit Vorschaubild.", aus)
        self.assertEqual(len(Empfaenger.post[0][2]["embeds"]), 4)
        for code in (400, 413):
            aus = lauf((code, {}))
            self.assertIn("::warning::Discord nimmt die Meldung mit Bild nicht an", aus)
            self.assertIn("ohne Vorschaubild.", aus)
            self.assertNotIn(GEHEIM, aus)
            self.assertEqual([len(p[2]["embeds"]) for p in Empfaenger.post], [4, 1])
            self.assertEqual(Empfaenger.post[1][2]["embeds"][0]["title"], "SC Cockpit v5.4.0 ist da")
            self.assertNotIn("attachments", Empfaenger.post[1][2])
        for code in (403, 500):
            with self.assertRaises(melden.Fehler):
                lauf((code, {}))
            self.assertEqual(len(Empfaenger.post), 1)

    def test_changelog(self):
        """Der Abschnitt der laufenden Version in CHANGELOG.md hat beide Sprachen, und die Meldung trennt sie in zwei Karten."""
        wurzel = pathlib.Path(__file__).parents[2]
        aus = subprocess.run([sys.executable, str(wurzel / "quelltext/werkzeug/version.py"), "--notizen"], capture_output=True, text=True, encoding="utf-8",
                             env=dict(os.environ, GITHUB_REPOSITORY="wer/was"))
        self.assertEqual(aus.returncode, 0, aus.stderr)
        self.assertTrue(aus.stdout.rstrip().endswith(melden.HINWEIS))
        karten = melden.meldung(release(body=aus.stdout))["embeds"]
        self.assertEqual(len(karten), 2)
        self.assertNotIn("### ", karten[0]["description"] + karten[1]["description"])
        # Der Text der Version zeigt je Sprache die drei Ansichten, von der Marke der Version geladen; in Discord stehen sie nicht im Text
        v = subprocess.run([sys.executable, str(wurzel / "quelltext/werkzeug/version.py")], capture_output=True, text=True).stdout.strip()
        de, en = melden.sprachen(melden.ohne_hinweis(aus.stdout))
        for teil, sprache in ((de, "de"), (en, "en")):
            self.assertEqual(melden.re.findall(r'<img src="([^"]+)" width="32%" alt="[^"<>]{20,}">', teil),
                             [f"https://raw.githubusercontent.com/wer/was/v{v}/bilder/{n}-{sprache}.webp" for n in ("typ79c", "leitstand", "klassik")])
        self.assertNotIn("<", karten[0]["description"] + karten[1]["description"])
        # Führt er weitere Versionen auf, bekommt jede ihre eigene Meldung mit zwei Karten
        weitere = melden.versionen(aus.stdout)[1:]
        self.assertEqual([v[0] for v in weitere], melden.re.findall(r"^#### Auch in dieser Version: (\S+) \(", aus.stdout, melden.re.M))
        for w in weitere:
            m = melden.meldung(release(body=aus.stdout), auch=w)["embeds"]
            self.assertTrue(len(m) == 2 and not melden.re.search(r"<|### |Auch in dieser Version:|Also in this version:", m[0]["description"] + m[1]["description"]), w[0])

    def test_hinweis(self):
        version = (pathlib.Path(__file__).parents[2] / "quelltext/werkzeug/version.py").read_text(encoding="utf-8")
        self.assertIn(f'HINWEIS = "{melden.HINWEIS}"', version)
        e = melden.meldung(release(body="- Neu\r\n\r\n---\r\n\r\n" + melden.HINWEIS))["embeds"][0]
        self.assertEqual((e["description"], e["footer"]["text"]), ("- Neu", melden.HINWEIS))

    def test_senden(self):
        melden.sende(self.url, melden.meldung(release()))
        melden.sende(self.url + "?thread_id=7", melden.meldung(release()))
        self.assertTrue(Empfaenger.post[0][0].endswith("?wait=true"))
        self.assertTrue(Empfaenger.post[1][0].endswith("?thread_id=7&wait=true"))
        self.assertTrue(Empfaenger.post[0][1]["User-Agent"].startswith("DiscordBot"))

    def test_warten_und_fehler(self):
        Empfaenger.antworten[:] = [(429, {"Retry-After": "0.1"}), (200, {})]
        melden.sende(self.url, {})
        self.assertEqual(len(Empfaenger.post), 2)
        for code in (400, 404, 500):
            Empfaenger.post.clear()
            Empfaenger.antworten[:] = [(code, {})]
            with self.assertRaises(melden.Fehler) as f:
                melden.sende(self.url, {})
            self.assertNotIn(GEHEIM, str(f.exception))
            self.assertEqual(len(Empfaenger.post), 1)
        with self.assertRaises(melden.Fehler) as f:
            melden.sende(f"http://127.0.0.1:1/{GEHEIM}", {})
        self.assertNotIn(GEHEIM, str(f.exception))

    def lauf(self, adresse, r=None):
        aus = io.StringIO()
        with mock.patch.dict(os.environ, {"DISCORD_WEBHOOK": adresse, "GITHUB_REPOSITORY": "x/y", "TAG": ""}), \
                mock.patch.object(melden, "hole_release", return_value=r) as hole, mock.patch.object(melden, "sende") as sende, \
                mock.patch.object(melden, "bilder", return_value=[]), \
                contextlib.redirect_stdout(aus):
            melden.main()
        return aus.getvalue(), hole.called, sende.called

    def test_main(self):
        gut = "https://discord.com/api/webhooks/123/" + GEHEIM
        aus, hole, sende = self.lauf("")
        self.assertIn("Kein DISCORD_WEBHOOK", aus)
        self.assertFalse(hole or sende)
        self.assertFalse(self.lauf(gut, release(draft=True))[2])
        aus, _, sende = self.lauf(gut, release())
        self.assertTrue(sende)
        self.assertNotIn(GEHEIM, aus)
        for schlecht in ("https://example.com/api/webhooks/1/a", "http://discord.com/api/webhooks/1/a", gut + "/github", "https://evil-discord.com/api/webhooks/1/a"):
            with self.assertRaises(melden.Fehler):
                self.lauf(schlecht, release())


if __name__ == "__main__":
    unittest.main()
