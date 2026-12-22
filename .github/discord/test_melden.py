#!/usr/bin/env python3
"""Prüft melden.py gegen einen nachgebauten Discord-Empfänger: python3 .github/discord/test_melden.py"""
import contextlib
import io
import json
import os
import threading
import unittest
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
