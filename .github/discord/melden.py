#!/usr/bin/env python3
"""Meldet ein GitHub-Release in einem Discord-Kanal. Aufgerufen von .github/workflows/discord.yml.

Umgebung: DISCORD_WEBHOOK (geheim), DISCORD_BOT_TOKEN (geheim, nur zum Anpinnen), GITHUB_REPOSITORY, TAG (leer = neuestes Release), GH_TOKEN.
Das Vorschaubild der Meldung erzeugt bild.py aus dem ausgecheckten Repository, dafür braucht es ein Chrome oder Chromium.

Führt der Text auch frühere Versionen auf, die nie einzeln erschienen sind (quelltext/werkzeug/version.py), bekommt jede davon
hinter der Hauptmeldung ihre eigene Meldung: In eine einzige passen höchstens 6000 Zeichen. Angepinnt wird nur die Hauptmeldung.
"""
import json
import os
import pathlib
import re
import secrets
import tempfile
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

import bild

API = os.environ.get("GITHUB_API_URL", "https://api.github.com")
RX_WEBHOOK = re.compile(r"https://(?:\w+\.)?discord(?:app)?\.com/api/(?:v\d+/)?webhooks/\d+/[\w-]+(?:\?thread_id=\d+)?")
DISCORD = "https://discord.com/api/v10"
TEXT_MAX = 3000  # Discord erlaubt 4096 Zeichen im Text und 6000 in der ganzen Meldung
PAAR_MAX = 4800  # deutscher und englischer Text zusammen: Ihre zwei Karten zählen gemeinsam gegen die 6000
# Steht am Ende jedes Release-Textes (quelltext/werkzeug/version.py), in Discord als Fußzeile, damit Kürzen ihn nicht abschneidet.
HINWEIS = "Inoffizielles, unabhängiges Fan-Projekt, von Roberts Space Industries und Cloud Imperium Games weder gebilligt noch unterstützt. Kostenlos und ohne Gewähr, Nutzung auf eigenes Risiko. / This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or Cloud Imperium Games. Free of charge, provided as is, use at your own risk."
# Überschrift über einer mitgelieferten Version, an der versionen() den Text trennt. Gleicher Wortlaut wie AUCH_KOPF in version.py.
RX_AUCH = re.compile(r"^####[ \t]+(?:Auch in dieser Version|Also in this version):[ \t]+(\d+\.\d+\.\d+)[ \t]+\((\d\d\.\d\d\.\d{4})\)[ \t]*$", re.M)
NEBENDATEI = (".sha256", ".sha512", ".sig", ".asc", ".minisig", ".json", ".txt")
# Vorschaubild der Meldung: der Schriftzug „SC COCKPIT“ mit der Versionsnummer und den drei Ansichten (bild.py). Ein
# einzelnes Bild zeigt Discord in einer Karte ganz, höchstens 400 × 300 Punkte groß; mehrere (bis zu vier) setzt es
# nebeneinander und beschneidet sie nach eigenem Maß.
BILD_MAX = 8 << 20  # Discord nimmt mehr an, das Bild hat rund 1,7 MB
BILDART = {".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".gif": "image/gif"}


class Fehler(Exception):
    def __init__(self, text, code=0):
        super().__init__(text)
        self.code = code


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
    # Die Bildzeilen, die version.py --notizen für die Versionsseite einsetzt: Discord zeigt kein HTML.
    bild = r"""<img\b(?:[^>"']|"[^"]*"|'[^']*')*>"""
    md = re.sub(rf"<p>\s*(?:{bild}\s*)+</p>|{bild}", "", md)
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


def ohne_hinweis(md):
    return re.sub(r"\s*(?:-{3}\s*)?" + re.escape(HINWEIS), "", md or "")


def sprachen(md):
    """Deutscher und englischer Teil eines Release-Textes. quelltext/werkzeug/version.py verlangt dafür die Überschriften
    „### Deutsch“ und „### English“. None, wenn der Text nicht so gegliedert ist, etwa bei einer Version vor 5.14.3."""
    m = re.search(r"^###[ \t]+Deutsch[ \t]*\n(.*?)^###[ \t]+English[ \t]*\n(.*)", (md or "").replace("\r\n", "\n"), re.S | re.M)
    return (m[1].strip(), m[2].strip()) if m and m[1].strip() and m[2].strip() else None


def versionen(md):
    """Der Release-Text nach Versionen: [(Nummer, Datum, deutscher Text, englischer Text), …]. Vorn steht die neue Version, ohne
    Nummer und Datum, dahinter jede mitgelieferte. None, wenn der Text nicht nach Sprachen gegliedert ist. Nennen die beiden
    Sprachen verschiedene Versionen (von Hand geänderter Text), bleibt alles beisammen."""
    paar = sprachen(ohne_hinweis(md))
    if not paar:
        return None
    de, en = (RX_AUCH.split(t) for t in paar)  # Text, Nummer, Datum, Text, Nummer, Datum, Text, …
    if de[1::3] != en[1::3]:
        return [("", "", *paar)]
    return [(v, tag, d.strip(), e.strip()) for v, tag, d, e in zip([""] + de[1::3], [""] + de[2::3], de[0::3], en[0::3])]


def kuerze(t, grenze, url, mehr="… alle Änderungen auf GitHub"):
    if len(t) <= grenze:
        return t
    t = t[:grenze]
    t = t[: max(t.rfind("\n"), 0) or max(t.rfind(" "), 0) or grenze].rstrip()
    while re.match(r"#{1,3}\s", t.split("\n")[-1]) and "\n" in t:  # keine Überschrift ohne Inhalt am Ende
        t = t[: t.rfind("\n")].rstrip()
    if t.count("```") % 2:
        t += "\n```"
    return f"{t}\n\n[{mehr}]({url})"


def zeichen(karten):
    """So zählt Discord die 6000 Zeichen einer Meldung: Titel, Text, Felder und Fußzeile aller Karten zusammen."""
    return sum(len(e.get("title", "")) + len(e.get("description", "")) + len(e.get("footer", {}).get("text", ""))
               + sum(len(f["name"]) + len(f["value"]) for f in e.get("fields", [])) for e in karten)


def groesse(b):
    return f"{b / 1048576:.1f} MB".replace(".", ",") if b >= 104858 else f"{max(1, round(b / 1024))} KB"


def bilder(r):
    """Das Vorschaubild zu einem Release als Liste (Dateiname, Beschreibung, Inhalt): für diese Meldung erzeugt, mit der
    Versionsnummer aus der Marke. Geht das nicht, etwa weil kein Chrome da ist, geht die Meldung ohne Bild raus."""
    version = re.sub(r"[^0-9A-Za-z.+-]", "", re.sub(r"^v(?=\d)", "", r.get("tag_name") or ""))[:24]
    with tempfile.TemporaryDirectory() as tmp:
        ziel = pathlib.Path(tmp) / "vorschau.png"
        fehler = bild.erzeuge(ziel, version)
        if not fehler:
            b = ziel.read_bytes()
            if len(b) <= BILD_MAX:
                return [(f"sc-cockpit-{version or 'vorschau'}.png".replace("+", "-"),
                         f"SC Cockpit {version}: die drei Ansichten Typ-79-C, Leitstand und Klassik / the three views Typ-79-C, Leitstand and Classic", b)]
            fehler = f"das Bild ist größer als {BILD_MAX >> 20} MB"
    print(f"::warning::Kein Vorschaubild, die Meldung geht ohne Bild raus: {fehler}.")
    return []


def meldung(r, bilder=(), auch=None):
    """Die Meldung zu einem Release. Hat der Text einen deutschen und einen englischen Teil, bekommt jeder seine Karte.
    Mit Vorschaubildern steht darüber eine Bildkarte: Sie trägt Titel und Adresse, die Textkarten heißen dann
    „Was neu ist“ und „What's new“. Die Bilder selbst schickt sende als Anhänge mit.
    auch: ein Eintrag aus versionen() zu einer mitgelieferten Version. Dann ist es ihre eigene Meldung, ohne Downloads."""
    name, url = (r.get("name") or r["tag_name"]).strip(), r["html_url"]
    if "cockpit" not in name.lower():
        name = "SC Cockpit " + name
    test, farbe = r.get("prerelease"), 0xE0A030 if r.get("prerelease") else 0x2FB7C6
    titel = (name + (" (Testversion)" if test else " ist da"), name + (" (test version)" if test else " is out"))
    if auch:
        titel = (f"Auch in {name}: {auch[0]} ({auch[1]})", f"Also in {name}: {auch[0]} ({auch[1]})")
    laden = ""
    for a in (() if auch else r.get("assets") or ()):
        if a["name"].lower().endswith(NEBENDATEI):
            continue
        z = f"[{a['name']}]({a['browser_download_url']}) ({groesse(a.get('size', 0))})\n"
        if len(laden) + len(z) > 1024:
            break
        laden += z
    roh = ohne_hinweis(r.get("body"))
    paar = auch or (versionen(roh) or [None])[0]  # nur die neue Version: Die mitgelieferten schickt main hinterher
    # Die Bildkarte. Bei mehreren Bildern bekommt jedes eine Karte mit derselben Adresse: Solche Karten fasst Discord
    # zu einer zusammen und zeigt ihre Bilder (bis zu vier) nebeneinander.
    kopf = [{"url": url, "color": farbe, "image": {"url": "attachment://" + b[0]}} for b in bilder[:4]]
    if kopf:
        kopf[0]["title"] = (name + (" (Testversion · test version)" if test else " ist da · is out"))[:256]

    def karten(platz):
        if not paar:
            k = {"title": titel[0][:256], "url": url, "color": farbe,
                 "description": kuerze(text(roh), min(TEXT_MAX, platz), url) or "Neue Version auf GitHub. / New version on GitHub."}
            return [dict(k, title="Was neu ist / What's new")] if kopf else [k]
        de, en = text(paar[2]), text(paar[3])
        # Passen beide nicht ganz, behält jeder mindestens die Hälfte. Was der kürzere nicht braucht, bekommt der längere.
        # Nur die erste Karte trägt die Adresse im Titel: Karten mit derselben Adresse fasst Discord zu einer zusammen
        # (so entstehen dort Karten mit mehreren Bildern), und der Text der zweiten kann dabei verloren gehen.
        k = [{"title": titel[0][:256], "url": url, "color": farbe,
              "description": kuerze(de, min(TEXT_MAX, max(platz // 2, platz - len(en))), url) or "Neue Version auf GitHub."},
             {"title": titel[1][:256], "color": farbe,
              "description": kuerze(en, min(TEXT_MAX, max(platz // 2, platz - len(de))), url, "… all changes on GitHub") or "New version on GitHub."}]
        return [dict(k[0], title="Was neu ist"), dict(k[1], title="What's new")] if kopf else k

    platz = PAAR_MAX if paar else TEXT_MAX
    while True:
        k = karten(platz)
        if kopf:  # mit Bildkarte trägt nur sie die Adresse, sonst zöge Discord die Textkarte in die Bildkarte hinein
            k[0].pop("url")
        # Fußzeile, Zeit, Downloads und der Weg zur Versionsseite stehen einmal, unter der letzten Karte.
        k[-1]["footer"] = {"text": HINWEIS}
        if r.get("published_at"):
            k[-1]["timestamp"] = r["published_at"]
        felder = [{"name": "Herunterladen / Download", "value": laden.strip()}] if laden else []
        if (paar or kopf) and len(url) <= 900:  # die letzte Karte hat keinen Titel mit Adresse, darum hier der Weg zur Versionsseite
            felder.append({"name": "GitHub", "value": f"[Versionsseite / Release page]({url})"})
        if felder:
            k[-1]["fields"] = felder
        if zeichen(kopf + k) <= 5900 or platz <= 400:  # sehr lange Titel oder Adressen: lieber den Text kürzen, als dass Discord ablehnt
            break
        platz -= 200
    # Ein @everyone im Release-Text soll niemanden anpingen.
    m = {"embeds": kopf + k, "allowed_mentions": {"parse": []}}
    if kopf:  # die Beschreibung liest ein Bildschirmleser vor
        m["attachments"] = [{"id": i, "filename": b[0], "description": b[1]} for i, b in enumerate(bilder[:4])]
    return m


def mehrteilig(inhalt, dateien):
    """Meldung und Bilder als multipart/form-data, wie Discord Anhänge erwartet: payload_json und files[n]."""
    grenze = "sc-cockpit-" + secrets.token_hex(16)
    teile = [f'--{grenze}\r\nContent-Disposition: form-data; name="payload_json"\r\nContent-Type: application/json\r\n\r\n'.encode()
             + json.dumps(inhalt).encode() + b"\r\n"]
    for i, (name, _, b) in enumerate(dateien):
        art = BILDART.get(pathlib.PurePath(name).suffix.lower(), "application/octet-stream")
        teile.append(f'--{grenze}\r\nContent-Disposition: form-data; name="files[{i}]"; filename="{name}"\r\nContent-Type: {art}\r\n\r\n'.encode()
                     + b + b"\r\n")
    return b"".join(teile) + f"--{grenze}--\r\n".encode(), "multipart/form-data; boundary=" + grenze


def anfrage(url, inhalt=None, methode="POST", token=None, versuche=4, dateien=()):
    """Eine Anfrage an Discord. Adresse und Token dürfen in keiner Ausgabe stehen: wer sie kennt, kann in den Kanal schreiben."""
    kopf = {"User-Agent": "DiscordBot (https://github.com/thedeadflint-cpu/sc-cockpit, 1.0)"}
    daten = None
    if dateien:
        daten, kopf["Content-Type"] = mehrteilig(inhalt, dateien)
    elif inhalt is not None:
        daten, kopf["Content-Type"] = json.dumps(inhalt).encode(), "application/json"
    if token:
        kopf["Authorization"] = "Bot " + token
    for n in range(versuche):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=daten, headers=kopf, method=methode), timeout=30) as r:
                b = r.read()
                return json.loads(b) if b.strip() else {}
        except urllib.error.HTTPError as e:
            grund = e.read(600).decode("utf-8", "replace")
            if e.code == 429 and n + 1 < versuche:
                try:
                    warte = float(e.headers.get("Retry-After") or 5)
                except ValueError:
                    warte = 5
                time.sleep(min(max(warte, 0), 60))
                continue
            raise Fehler(f"Discord antwortet mit {e.code}: {grund}", e.code) from None
        except (urllib.error.URLError, OSError) as e:
            # Kein neuer Versuch: die Meldung könnte schon angekommen sein und stünde dann doppelt da.
            raise Fehler(f"Discord nicht erreichbar ({type(e).__name__}).") from None
        except ValueError:
            raise Fehler("Unlesbare Antwort von Discord.") from None


def sende(webhook, inhalt, dateien=()):
    """Schickt die Meldung, mit Bildern als Anhängen, und gibt die Nachricht zurück, wie Discord sie angelegt hat."""
    try:
        return anfrage(webhook + ("&" if "?" in webhook else "?") + "wait=true", inhalt, dateien=dateien)
    except Fehler as f:
        if f.code in (401, 404):
            raise Fehler("Discord kennt den Webhook nicht mehr. Neuen anlegen und DISCORD_WEBHOOK ersetzen.", f.code) from None
        raise


def eigene(n, webhook_id, repo):
    """Ist das eine frühere Versionsmeldung? Angepinntes von Menschen, Bots und anderen Webhooks bleibt unberührt."""
    if not webhook_id or n.get("webhook_id") != webhook_id:
        return False
    # Den Inhalt sieht ein Bot nur mit einem Sonderrecht. Ist er da, muss er auf ein Release zeigen.
    inhalt = n.get("embeds")
    return not inhalt or any(f"github.com/{repo}/releases/".lower() in (e.get("url") or "").lower() for e in inhalt)


def pinne(nachricht, token, repo):
    """Pinnt die neue Meldung an und löst danach die früheren. Ein Webhook darf das nicht, darum der Bot."""
    pins = f"{DISCORD}/channels/{nachricht['channel_id']}/messages/pins"
    try:
        anfrage(f"{pins}/{nachricht['id']}", methode="PUT", token=token)
    except Fehler as f:
        if f.code == 401:
            raise Fehler("Discord lehnt DISCORD_BOT_TOKEN ab.", 401) from None
        if f.code in (403, 404):
            raise Fehler("Der Bot darf in diesem Kanal nicht anpinnen. Er braucht dort „Kanal anzeigen“, „Nachrichtenverlauf anzeigen“ und „Nachrichten anpinnen“.", f.code) from None
        raise
    alte, vor = [], ""
    for _ in range(10):
        seite = anfrage(f"{pins}?limit=50" + (f"&before={urllib.parse.quote(vor)}" if vor else ""), methode="GET", token=token)
        eintraege = seite.get("items") or []
        alte += [e["message"]["id"] for e in eintraege if e["message"]["id"] != nachricht["id"] and eigene(e["message"], nachricht.get("webhook_id"), repo)]
        if not seite.get("has_more") or not eintraege:
            break
        vor = eintraege[-1]["pinned_at"]
    for i in alte:
        anfrage(f"{pins}/{i}", methode="DELETE", token=token)
    return len(alte)


RECHTE = {"Kanal anzeigen": 1 << 10, "Nachrichtenverlauf anzeigen": 1 << 16, "Nachrichten anpinnen": 1 << 51}


def fehlende_rechte(kanal, rollen, mitglied, server):
    """Rechnet die Rechte des Bots im Kanal aus: Rollen, dann Ausnahmen des Kanals für alle, für Rollen, für den Bot."""
    seine = set(mitglied["roles"]) | {server}
    r = 0
    for x in rollen:
        if x["id"] in seine:
            r |= int(x["permissions"])
    if r & 8:  # Administrator
        return []
    aus = {o["id"]: (int(o["allow"]), int(o["deny"])) for o in kanal.get("permission_overwrites") or []}
    eigene_rollen = [aus[i] for i in seine - {server} if i in aus]
    for an, ab in (aus.get(server, (0, 0)), (sum_oder(a for a, _ in eigene_rollen), sum_oder(b for _, b in eigene_rollen)), aus.get(mitglied["user"]["id"], (0, 0))):
        r = r & ~ab | an
    return [n for n, b in RECHTE.items() if not r & b]


def sum_oder(l):
    r = 0
    for x in l:
        r |= x
    return r


def pruefe(webhook, token):
    """Prüft beide Zugänge, ohne etwas in den Kanal zu schreiben."""
    try:
        w = anfrage(webhook.partition("?")[0], methode="GET")
    except Fehler as f:
        raise Fehler(f"Der Webhook geht nicht: {f}", f.code) from None
    print("Webhook in Ordnung.")
    if not token:
        print("::warning::Kein DISCORD_BOT_TOKEN hinterlegt, es wird nicht angepinnt.")
        return
    try:
        ich = anfrage(DISCORD + "/users/@me", methode="GET", token=token)
    except Fehler as f:
        raise Fehler("Discord lehnt DISCORD_BOT_TOKEN ab." if f.code == 401 else str(f), f.code) from None
    print("Bot-Token in Ordnung.")
    server = w["guild_id"]
    def hole(pfad, sonst):
        try:
            return anfrage(DISCORD + pfad, methode="GET", token=token)
        except Fehler as f:
            raise Fehler(sonst, f.code) if f.code in (403, 404) else f from None

    fremd = "Der Bot ist nicht auf dem Server, zu dem der Webhook gehört."
    rollen = hole(f"/guilds/{server}/roles", fremd)
    mitglied = hole(f"/guilds/{server}/members/{ich['id']}", fremd)
    kanal = hole(f"/channels/{w['channel_id']}", "Der Bot ist auf dem Server, sieht aber den Kanal des Webhooks nicht. Füge ihn in den Kanaleinstellungen unter Berechtigungen hinzu.")
    fehlt = fehlende_rechte(kanal, rollen, mitglied, server)
    if fehlt:
        raise Fehler("Dem Bot fehlt in diesem Kanal: " + ", ".join(fehlt) + ".")
    print("Der Bot darf in diesem Kanal anpinnen.")


def main():
    webhook = os.environ.get("DISCORD_WEBHOOK", "").strip()
    if not webhook:
        print("::notice::Kein DISCORD_WEBHOOK hinterlegt, es wird nichts gemeldet.")
        return
    if not RX_WEBHOOK.fullmatch(webhook):
        raise Fehler("DISCORD_WEBHOOK ist keine Webhook-Adresse von Discord (https://discord.com/api/webhooks/…).")
    token = re.sub(r"^Bot\s+", "", os.environ.get("DISCORD_BOT_TOKEN", "").strip())
    if os.environ.get("NUR_PRUEFEN") == "true":
        pruefe(webhook, token)
        return
    r = hole_release(os.environ["GITHUB_REPOSITORY"], os.environ.get("TAG", "").strip(), os.environ.get("GH_TOKEN"))
    if r.get("draft"):
        print("::notice::Das Release ist noch ein Entwurf, es wird nichts gemeldet.")
        return
    b = bilder(r)
    try:
        nachricht = sende(webhook, meldung(r, b), b)
    except Fehler as f:
        # Lehnt Discord die Meldung mit Bildern ab (400 fehlerhaft, 413 zu groß), ist nichts im Kanal angekommen:
        # Die Meldung geht dann ohne Bilder raus, die Version soll nicht an einem Bild hängen.
        if not b or f.code not in (400, 413):
            raise
        print(f"::warning::Discord nimmt die Meldung mit Bild nicht an, sie geht ohne Bild raus. {f}")
        b, nachricht = [], sende(webhook, meldung(r))
    print(f"{r['tag_name']} in Discord gemeldet" + (", mit Vorschaubild." if b else ", ohne Vorschaubild."))
    for v in (versionen(r.get("body")) or [])[1:]:
        try:
            sende(webhook, meldung(r, auch=v))
        except Fehler as f:
            # Nur warnen: Die Hauptmeldung steht schon im Kanal, und der ganze Text steht auf GitHub.
            print(f"::warning::Die Meldungen zu den mitgelieferten Versionen brechen bei {v[0]} ab: {f}")
            break
        print(f"Mitgelieferte Version {v[0]} gemeldet.")
    if not token or r.get("prerelease"):  # eine Testversion verdrängt nicht die angepinnte fertige
        print("Nicht angepinnt: " + ("Testversion." if token else "kein DISCORD_BOT_TOKEN hinterlegt."))
        return
    try:
        print(f"Angepinnt, {pinne(nachricht, token, os.environ['GITHUB_REPOSITORY'])} frühere Meldung(en) gelöst.")
    except (Fehler, KeyError, TypeError) as f:
        # Nur warnen: die Meldung steht schon im Kanal, ein neuer Lauf würde sie verdoppeln.
        print(f"::warning::Gemeldet, aber Anpinnen unvollständig: {f if isinstance(f, Fehler) else 'unerwartete Antwort von Discord.'}")


if __name__ == "__main__":
    try:
        main()
    except Fehler as f:
        print(f"::error::{f}")
        sys.exit(1)
