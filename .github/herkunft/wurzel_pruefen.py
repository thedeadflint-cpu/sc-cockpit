#!/usr/bin/env python3
"""Vergleicht die eingebauten Vertrauensdaten für den Herkunftsnachweis mit dem Stand von Sigstore.

Das Programm prüft den Herkunftsnachweis seiner Updates gegen eine feste Kopie der Vertrauensdaten von Sigstore
(quelltext/bridge/herkunft/trusted_root.json): die Schlüssel der Ausgabestelle für Zertifikate und der Protokolle.
Ändert Sigstore sie, muss eine neue Version die neue Kopie mitbringen, bevor Bescheinigungen mit einem neuen Schlüssel
entstehen. Sonst lehnen die Programme bei den Nutzern neue Versionen ab und lassen sich nur noch von Hand
aktualisieren. Dieses Skript meldet die Änderung, sobald sie da ist (ENTWICKLUNG.md, „Das Programm prüft den
Herkunftsnachweis“).

Aufruf: python3 .github/herkunft/wurzel_pruefen.py [--stand <Datei>]
Ohne --stand fragt es „gh attestation trusted-root“: Das holt die Daten über TUF bei Sigstore und bei GitHub, prüft
dabei ihre Signaturen und gibt je Quelle eine Zeile JSON aus. Mit --stand kommen diese Zeilen aus einer Datei.
Ende 0: Die Kopie ist auf dem Stand von Sigstore, oder der Stand ließ sich nicht holen (dann eine Warnung).
Ende 1: Sigstore hat andere Daten als das Programm.
Probe ohne Netz: python3 .github/herkunft/test_wurzel_pruefen.py
"""
import argparse
import json
import pathlib
import subprocess
import sys

KOPIE = pathlib.Path(__file__).resolve().parents[2] / "quelltext" / "bridge" / "herkunft" / "trusted_root.json"
BEFEHL = ["gh", "attestation", "trusted-root"]
# Die vier Gruppen der Vertrauensdaten und wie sie in der Meldung heißen.
GRUPPEN = [
    ("certificateAuthorities", "Ausgabestelle für Zertifikate"),
    ("tlogs", "Transparenzprotokoll"),
    ("ctlogs", "Zertifikatsprotokoll"),
    ("timestampAuthorities", "Zeitstempeldienst"),
]


def abfragen(befehl=None, frist=180):
    """Holt den Stand von Sigstore. Gibt (Text, Grund) zurück: Bei einem Fehler ist der Text None und der Grund gesetzt."""
    try:
        lauf = subprocess.run(befehl or BEFEHL, capture_output=True, text=True, timeout=frist)
    except FileNotFoundError:
        return None, "gh ist nicht installiert"
    except subprocess.TimeoutExpired:
        return None, f"gh hat nach {frist} Sekunden nicht geantwortet"
    if lauf.returncode != 0:
        return None, f"gh endete mit {lauf.returncode}: {lauf.stderr.strip()[-400:]}"
    return lauf.stdout, ""


def lesen(text):
    """Liest die Zeilen von „gh attestation trusted-root“. Zeilen, die kein JSON-Objekt sind, bleiben weg."""
    staende = []
    for zeile in text.splitlines():
        try:
            j = json.loads(zeile)
        except ValueError:
            continue
        if isinstance(j, dict):
            staende.append(j)
    return staende


def _fest(eintrag):
    return json.dumps(eintrag, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _kurz(eintrag):
    """Ein Eintrag in einer Zeile: Adresse, Kennung und Geltungszeit."""
    teile = [eintrag.get("baseUrl") or eintrag.get("uri") or "ohne Adresse"]
    kennung = (eintrag.get("logId") or {}).get("keyId")
    if kennung:
        teile.append(f"Kennung {kennung[:16]}…")
    name = (eintrag.get("subject") or {}).get("commonName")
    if name:
        teile.append(f"Name {name}")
    art = (eintrag.get("publicKey") or {}).get("keyDetails")
    if art:
        teile.append(art)
    zeit = eintrag.get("validFor") or (eintrag.get("publicKey") or {}).get("validFor") or {}
    teile.append(f"gilt ab {zeit.get('start', '?')}" + (f" bis {zeit['end']}" if zeit.get("end") else ""))
    return ", ".join(teile)


def unterschiede(kopie, stand):
    """Was Sigstore anders hat als die Kopie: eine Liste von Zeilen. Leer heißt gleich."""
    zeilen = []
    for feld, name in GRUPPEN:
        unsere = {_fest(e): e for e in kopie.get(feld) or []}
        deren = {_fest(e): e for e in stand.get(feld) or []}
        for k in sorted(deren.keys() - unsere.keys()):
            zeilen.append(f"neu bei Sigstore, {name}: {_kurz(deren[k])}")
        for k in sorted(unsere.keys() - deren.keys()):
            zeilen.append(f"nur noch im Programm, {name}: {_kurz(unsere[k])}")
    rest = {k: v for k, v in stand.items() if k not in dict(GRUPPEN)}
    unser_rest = {k: v for k, v in kopie.items() if k not in dict(GRUPPEN)}
    if not zeilen and rest != unser_rest:
        zeilen.append(f"übrige Felder: bei Sigstore {_fest(rest)}, im Programm {_fest(unser_rest)}")
    return zeilen


def gemeinsam(kopie, stand):
    """So viele Einträge der Kopie stehen unverändert auch im Stand."""
    return sum(len({_fest(e) for e in kopie.get(feld) or []} & {_fest(e) for e in stand.get(feld) or []}) for feld, _ in GRUPPEN)


def vergleiche(kopie, staende):
    """Ende und Meldungen für eine Kopie und die gelesenen Stände. gh nennt erst die Daten von Sigstore, dann die von
    GitHubs eigener Ausgabestelle, und nur die ersten sind gemeint: Es zählt der Stand, der mit der Kopie die meisten
    Einträge teilt, bei Gleichstand der erste."""
    if not staende:
        return 0, ["::warning::Vertrauensdaten für den Herkunftsnachweis nicht vergleichbar: Die Antwort von gh enthält keine Daten."]
    stand = max(staende, key=lambda s: gemeinsam(kopie, s))
    anders = unterschiede(kopie, stand)
    if not anders:
        return 0, ["Die eingebauten Vertrauensdaten sind auf dem Stand von Sigstore."]
    return 1, [
        "::error::Sigstore hat seine Vertrauensdaten geändert. Die Kopie im Programm (quelltext/bridge/herkunft/trusted_root.json) "
        "ist nicht mehr aktuell. Auffrischen: ENTWICKLUNG.md, „Das Programm prüft den Herkunftsnachweis“.",
        *anders,
    ]


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--stand", help="Datei mit der Ausgabe von „gh attestation trusted-root“ statt der Abfrage")
    a = p.parse_args(argv)
    try:
        kopie = json.loads(KOPIE.read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        print(f"::error::Die Kopie der Vertrauensdaten ist nicht lesbar: {e}")
        return 1
    if a.stand:
        text, grund = pathlib.Path(a.stand).read_text(encoding="utf-8"), ""
    else:
        text, grund = abfragen()
    if text is None:
        print(f"::warning::Vertrauensdaten für den Herkunftsnachweis nicht vergleichbar: {grund}")
        return 0
    ende, meldungen = vergleiche(kopie, lesen(text))
    print("\n".join(meldungen))
    return ende


if __name__ == "__main__":
    sys.exit(main())
