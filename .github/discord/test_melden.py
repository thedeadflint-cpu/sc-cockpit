#!/usr/bin/env python3
"""Prüft melden.py gegen einen nachgebauten Discord-Empfänger: python3 .github/discord/test_melden.py"""
import contextlib
import io
import json
import os
import pathlib
import threading
import unittest
import urllib.parse
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

import melden

GEHEIM = "geheimesToken123"


class Empfaenger(BaseHTTPRequestHandler):
    antworten, post = [], []

    def do_POST(self):
        self.post.append((self.path, self.headers, json.loads(self.rfile.read(int(self.headers["Content-Length"])))))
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

    def test_umbrueche(self):
        self.assertEqual(melden.text("### Neu\r\n\r\n- Eins geht\r\n  weiter\r\n- Zwei\r\n  - Unter\r\n\r\nAbsatz\r\nzwei"),
                         "### Neu\n\n- Eins geht weiter\n- Zwei\n  - Unter\n\nAbsatz zwei")
        self.assertEqual(melden.text("#### Klein\nText<!-- weg -->\n```\na\nb\n```\nEnde"), "**Klein**\nText\n```\na\nb\n```\nEnde")

    def test_grenzen(self):
        assets = [{"name": f"Datei-{i}.zip", "browser_download_url": "https://github.com/" + "x" * 80, "size": 5000000} for i in range(40)]
        for body in ("- Zeile mit Text\n" * 900, "x" * 9000, "wort " * 3000, "```\n" + "a\n" * 5000, "", None):
            e = melden.meldung(release(body=body, assets=assets, name="N" * 400))["embeds"][0]
            self.assertLessEqual(len(e["title"]), 256)
            self.assertTrue(0 < len(e["description"]) <= 4096)
            self.assertLessEqual(len(e["fields"][0]["value"]), 1024)
            self.assertLessEqual(len(e["title"]) + len(e["description"]) + len(e["fields"][0]["value"]) + 13, 6000)
            self.assertEqual(e["description"].count("```") % 2, 0)

    def test_inhalt(self):
        m = melden.meldung(release(body="@everyone neu", assets=[
            {"name": "SC-Cockpit.zip", "browser_download_url": "https://e/z", "size": 5242880},
            {"name": "SC-Cockpit.zip.sha256", "browser_download_url": "https://e/s", "size": 64}]))
        self.assertEqual(m["embeds"][0]["title"], "SC Cockpit v5.4.0 ist da")
        self.assertEqual(m["embeds"][0]["fields"][0]["value"], "[SC-Cockpit.zip](https://e/z) (5,0 MB)")
        self.assertEqual(m["allowed_mentions"], {"parse": []})
        self.assertIn("Testversion", melden.meldung(release(prerelease=True))["embeds"][0]["title"])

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
