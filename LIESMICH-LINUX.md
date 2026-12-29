# SC Cockpit 5.4 für Linux

Dieses Projekt ist inoffiziell und unabhängig. Es wird von Roberts Space Industries und Cloud Imperium Games
weder gebilligt noch unterstützt.
Umgang mit Daten und Kontakt: siehe „Datenschutz und Kontakt“ in `LIESMICH.md`. Ohne Gewähr: siehe dort „Haftung und Gewähr“.

Läuft auf dem Rechner, auf dem du Star Citizen spielst, und zeigt das Cockpit dort und auf jedem Gerät im
Heimnetz: zweiter PC, Tablet, Handy. Dort genügt ein Browser. Bedienung, Profile und Trading stehen in `LIESMICH.md`.

## Start

1. Archiv in einen festen Ordner entpacken, zum Beispiel `~/SC-Cockpit`.
2. Im Spiel unter Optionen (Comms, FOIP, VR & Head Tracking): Game Telemetry, Game Telemetry Actions und
   Game Telemetry Debug Info auf Yes, Local Services Access auf Local Only.
3. `sc-cockpit` doppelklicken oder im Terminal `./sc-cockpit` starten.
4. Eintrag im Startmenü anlegen: `./sc-cockpit -menueeintrag`. Verschiebst du den Ordner, rufe das noch einmal auf.
5. Beim ersten Start zeigt das Dashboard die Einrichtung (seit 5.15.0): sieben kurze Schritte durch die Schalter, die
   Spielregeln, Sicherheit oder deine Daten berühren. Die Auswertung der `Game.log` ist ab Werk aus, du schaltest sie
   dort oder später in den Optionen ein.

Ein zweiter Start holt nur das Fenster nach vorn.

## Anderer PC, Tablet, Handy

1. Rechtsklick auf das Symbol, „Tablet verbinden“. Ohne Symbol: Rechtsklick auf SC Cockpit im Startmenü,
   „Tablet verbinden“, oder `./sc-cockpit -tablet`.
2. „Netzmodus einschalten“, die Warnung lesen und mit „Verstanden, einschalten“ bestätigen (seit 5.15.0). Der
   Netzmodus überträgt unverschlüsselt: siehe „Tablet und Handy“ in `LIESMICH.md`. Der Eintrag „Netzmodus“ im Menü am
   Symbol schaltet nur noch aus.
3. Die Adresse am anderen PC im Browser öffnen oder den QR-Code scannen.

Ist eine Firewall aktiv, gib den Port 8942 frei (Beispiel für ein Heimnetz mit 192.168…):

    # ufw (Ubuntu, Mint)
    sudo ufw allow from 192.168.0.0/16 to any port 8942 proto tcp

    # firewalld (Fedora, Bazzite, openSUSE)
    sudo firewall-cmd --permanent --add-port=8942/tcp
    sudo firewall-cmd --reload

Soll auf dem Spielrechner kein Fenster aufgehen: `"oeffnen": "nein"` in `sc-cockpit.json` oder Start mit `-kein-fenster`.

## Was unter Linux anders ist

| Thema | Verhalten |
|---|---|
| Eigenes Fenster | mit Chrome, Edge, Brave, Vivaldi oder Chromium, auch als Flatpak; Chromium auch als Snap. Sonst, etwa nur mit Firefox, öffnet sich der Standardbrowser |
| Symbol im Infobereich | KDE zeigt es von sich aus. GNOME braucht die Erweiterung „AppIndicator“ (bei Ubuntu dabei) |
| Beenden ohne Symbol | Rechtsklick im Startmenü, Knopf unten auf „Tablet verbinden“ oder `./sc-cockpit -beenden` |
| Wayland | Das Fenster läuft über XWayland, nur so lassen sich Monitor und Platz festlegen. Wirkt es unscharf: `"browser_optionen": ["--ozone-platform=wayland"]` in `sc-cockpit.json`, dann bestimmt der Desktop den Platz |

## Zugangsdaten

Seit 5.15.0 liegen Netzschlüssel, eine von Hand eingetragene Passphrase und der Zugang zu Discord verschlüsselt in
`sc-cockpit.json` und `discord-token.json` (AES-256-GCM). Den Schlüssel dafür speichert SC Cockpit nicht: Es leitet ihn
bei jedem Gebrauch aus der Kennung des Geräts (`/etc/machine-id`) und deinem Benutzerkonto ab. Beide Dateien sind nur
für dein Konto lesbar.

- **Was das bringt:** Gerät eine der Dateien in andere Hände, etwa über eine Sicherung, einen Cloud-Ordner oder einen
  weitergegebenen Programmordner, sind die Werte dort nicht lesbar.
- **Was es nicht bringt:** Die Kennung des Geräts darf jedes Programm lesen. Vor Programmen, die unter deinem Konto
  laufen, und vor root schützt es deshalb nicht.
- **Warum nicht der Schlüsselbund des Desktops** (GNOME Keyring, KWallet): Er wäre stärker, weil er an deinem
  Anmeldekennwort hängt. Er fehlt aber auf manchen Systemen, und bei automatischer Anmeldung fragt er beim Start nach
  einem Kennwort. SC Cockpit soll ohne Rückfrage starten.
- **Nach einem Umzug:** Auf einem anderen Gerät, unter einem anderen Konto oder nach einer Neuinstallation des Systems
  sind die Werte nicht lesbar. Was dann zu tun ist, steht in `LIESMICH.md` unter „Wenn etwas nicht geht“.
- Findet SC Cockpit keine Kennung des Geräts, bleiben die Werte wie früher im Klartext. Die Optionen sagen es unter
  „Programm“.

## Spiel nicht gefunden

Gesucht wird in den Ordnern von LUG-Helfer, Lutris (`~/Games`), Steam, Bottles und Heroic, in `~/.wine` und auf
eingehängten Platten. Liegt es woanders, trage in `sc-cockpit.json` unter `sc_ordner` den Ordner `StarCitizen` oder den
Wine-Prefix ein. Ohne Spielordner läuft die Anzeige trotzdem, wenn du die Passphrase in den Optionen einträgst; Handelslog und
Rüstung fehlen dann. Sie fehlen auch, solange „Game.log des Spiels auswerten“ ausgeschaltet ist (Optionen, „Programm“).

Hilft das nicht: Mit laufendem Spiel zeigt `ss -ltn | grep 2942`, ob es Telemetrie anbietet. Was SC Cockpit tut, steht
in `sc-cockpit.log`.

## Entfernen

`./sc-cockpit -menueeintrag-entfernen`, dann den Ordner löschen. Mit Chromium als Snap oder Flatpak liegt das Browserprofil
in `~/snap/chromium/common/sc-cockpit` oder `~/.var/app/<Name>/sc-cockpit`.

## Stand der Prüfung

Geprüft mit nachgebautem Spiel auf einem Test-Desktop (X11, Openbox, Chrome, zwei gedachte Monitore). Nicht geprüft: das
echte Spiel unter Wine, KDE, GNOME, Wayland, Flatpak- und Snap-Browser.
