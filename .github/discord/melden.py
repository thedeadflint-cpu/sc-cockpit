#!/usr/bin/env python3
"""Meldet ein GitHub-Release in einem Discord-Kanal. Aufgerufen von .github/workflows/discord.yml.

Umgebung: DISCORD_WEBHOOK (geheim), GITHUB_REPOSITORY, TAG (leer = neuestes Release), GH_TOKEN.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

API = os.environ.get("GITHUB_API_URL", "https://api.github.com")
RX_WEBHOOK = re.compile(r"https://(?:\w+\.)?discord(?:app)?\.com/api/(?:v\d+/)?webhooks/\d+/[\w-]+(?:\?thread_id=\d+)?")
TEXT_MAX = 3000  # Discord erlaubt 4096 Zeichen im Text und 6000 in der ganzen Meldung
NEBENDATEI = (".sha256", ".sha512", ".sig", ".asc", ".minisig", ".json", ".txt")


class Fehler(Exception):
    pass


def hole_release(repo, tag, token):
    pfad = "tags/" + urllib.parse.quote(tag, safe="") if tag else "latest"
    kopf = {"Accept": "application/vnd.github+json", "User-Agent": "sc-cockpit-discord"}
    if token:
        kopf["Authorization"] = "Bearer " + token
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{API}/repos/{repo}/releases/{pfad}", headers=kopf), timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise Fehler(f"Release {tag or '(neuestes)'} nicht abrufbar: GitHub antwortet mit {e.code}.") from None


def text(md):
    """Release-Text für Discord: Umbrüche mitten im Satz zusammenziehen, Unbekanntes weglassen."""
    md = re.sub(r"<!--.*?-->", "", (md or "").replace("\r\n", "\n"), flags=re.S)
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md)
    aus, code = [], False
    for z in md.split("\n"):
        z = z.rstrip()
        if z.lstrip().startswith("```"):
            code = not code
            aus.append(z)
            continue
        if code:
            aus.append(z)
            continue
        z = re.sub(r"^#{4,}\s+(.*)$", r"**\1**", z)
        neu = not z or re.match(r"\s*([-*+]\s|\d+[.)]\s|#{1,3}\s|>|\||\*\*.*\*\*$)", z)
        fest = not aus or not aus[-1] or re.match(r"#{1,3}\s|\s*```|\||\*\*.*\*\*$", aus[-1])
        if neu or fest:
            aus.append(z)
        else:
            aus[-1] += " " + z.strip()
    return re.sub(r"\n{3,}", "\n\n", "\n".join(aus)).strip()


def kuerze(t, grenze, url):
    if len(t) <= grenze:
        return t
    t = t[:grenze]
    t = t[: max(t.rfind("\n"), 0) or max(t.rfind(" "), 0) or grenze].rstrip()
    while re.match(r"#{1,3}\s", t.split("\n")[-1]) and "\n" in t:  # keine Überschrift ohne Inhalt am Ende
        t = t[: t.rfind("\n")].rstrip()
    if t.count("```") % 2:
        t += "\n```"
    return f"{t}\n\n[… alle Änderungen auf GitHub]({url})"


def groesse(b):
    return f"{b / 1048576:.1f} MB".replace(".", ",") if b >= 104858 else f"{max(1, round(b / 1024))} KB"


def meldung(r):
    name, url = (r.get("name") or r["tag_name"]).strip(), r["html_url"]
    if "cockpit" not in name.lower():
        name = "SC Cockpit " + name
    titel = name + (" (Testversion)" if r.get("prerelease") else " ist da")
    e = {"title": titel[:256], "url": url, "description": kuerze(text(r.get("body")), TEXT_MAX, url) or "Neue Version auf GitHub.",
         "color": 0xE0A030 if r.get("prerelease") else 0x2FB7C6}
    if r.get("published_at"):
        e["timestamp"] = r["published_at"]
    laden = ""
    for a in r.get("assets") or []:
        if a["name"].lower().endswith(NEBENDATEI):
            continue
        z = f"[{a['name']}]({a['browser_download_url']}) ({groesse(a.get('size', 0))})\n"
        if len(laden) + len(z) > 1024:
            break
        laden += z
    if laden:
        e["fields"] = [{"name": "Herunterladen", "value": laden.strip()}]
    # Ein @everyone im Release-Text soll niemanden anpingen.
    return {"embeds": [e], "allowed_mentions": {"parse": []}}


def sende(webhook, inhalt, versuche=4):
    """Schickt die Meldung. Die Adresse darf in keiner Ausgabe stehen: wer sie kennt, kann in den Kanal schreiben."""
    url = webhook + ("&" if "?" in webhook else "?") + "wait=true"
    daten = json.dumps(inhalt).encode()
    for n in range(versuche):
        req = urllib.request.Request(url, data=daten, headers={
            "Content-Type": "application/json", "User-Agent": "DiscordBot (https://github.com/thedeadflint-cpu/sc-cockpit, 1.0)"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                r.read()
                return
        except urllib.error.HTTPError as e:
            grund = e.read(600).decode("utf-8", "replace")
            if e.code == 429 and n + 1 < versuche:
                try:
                    warte = float(e.headers.get("Retry-After") or 5)
                except ValueError:
                    warte = 5
                time.sleep(min(max(warte, 0), 60))
                continue
            if e.code in (401, 404):
                raise Fehler("Discord kennt den Webhook nicht mehr. Neuen anlegen und DISCORD_WEBHOOK ersetzen.") from None
            raise Fehler(f"Discord antwortet mit {e.code}: {grund}") from None
        except (urllib.error.URLError, OSError) as e:
            # Kein neuer Versuch: die Meldung könnte schon angekommen sein und stünde dann doppelt da.
            raise Fehler(f"Discord nicht erreichbar ({type(e).__name__}).") from None


def main():
    webhook = os.environ.get("DISCORD_WEBHOOK", "").strip()
    if not webhook:
        print("::notice::Kein DISCORD_WEBHOOK hinterlegt, es wird nichts gemeldet.")
        return
    if not RX_WEBHOOK.fullmatch(webhook):
        raise Fehler("DISCORD_WEBHOOK ist keine Webhook-Adresse von Discord (https://discord.com/api/webhooks/…).")
    r = hole_release(os.environ["GITHUB_REPOSITORY"], os.environ.get("TAG", "").strip(), os.environ.get("GH_TOKEN"))
    if r.get("draft"):
        print("::notice::Das Release ist noch ein Entwurf, es wird nichts gemeldet.")
        return
    sende(webhook, meldung(r))
    print(f"{r['tag_name']} in Discord gemeldet.")


if __name__ == "__main__":
    try:
        main()
    except Fehler as f:
        print(f"::error::{f}")
        sys.exit(1)
