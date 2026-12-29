# Sicherheit · Security

Deutsch zuerst, [English below](#english).


## Deutsch

SC Cockpit ist ein kostenloses Hobbyprojekt einer einzelnen Person. Hier steht, wie du eine Sicherheitslücke meldest,
welche Version Korrekturen bekommt, wie das Programm geschützt ist und wo seine Grenzen liegen.

### Eine Sicherheitslücke melden

Bitte **nicht** als öffentliches Issue. Melde sie vertraulich über GitHub:

https://github.com/thedeadflint-cpu/sc-cockpit/security/advisories/new

Im Repository ist das der Reiter „Security“ und dort „Report a vulnerability“. Du brauchst dafür ein GitHub-Konto. Die
Meldung sehen nur du und der Betreuer des Repositorys.

Hilfreich sind:

- die Version (Optionen, „Info“) und ob Windows oder Linux,
- ob der Netzmodus eingeschaltet war,
- die Schritte, mit denen sich das Problem nachstellen lässt,
- was ein Angreifer damit erreichen könnte.

Schicke keine Passphrase, keinen Netzschlüssel und weder `sc-cockpit.json` noch `discord-token.json` mit. Das Protokoll
`sc-cockpit.log` kann Adressen von Geräten in deinem Heimnetz enthalten: Kürze es auf die Zeilen, die nötig sind.

Eine zugesagte Antwortzeit und Belohnungen gibt es nicht. Eine Behebung erscheint als neue Version, und das Programm
bietet sie über seine Update-Funktion an. Bitte gib dem Projekt Zeit dafür, bevor du Einzelheiten veröffentlichst.

Fehler ohne Bezug zur Sicherheit (falsche Werte, Abstürze, Darstellung) gehören in die öffentlichen Issues:
https://github.com/thedeadflint-cpu/sc-cockpit/issues

### Welche Version Korrekturen bekommt

Nur die jeweils neueste veröffentlichte Version: https://github.com/thedeadflint-cpu/sc-cockpit/releases/latest.
Ältere Versionen werden nicht nachgebessert.

### Wie das Programm geschützt ist

- **Ab Werk nur am eigenen PC.** Das Programm nimmt Verbindungen nur von dem PC an, auf dem es läuft (`127.0.0.1`).
  Andere Geräte erreichen es dann nicht.
- **Netzmodus nur auf Wunsch.** Erst wenn du den Netzmodus einschaltest („Tablet verbinden“), ist das Dashboard im
  Heimnetz erreichbar. Angenommen werden nur Anfragen von privaten Netzadressen und nur mit dem Schlüssel aus dem
  QR-Code. Anfragen, die an einen Rechnernamen statt an eine IP-Adresse gerichtet sind, lehnt das Programm ab (Schutz
  vor DNS-Rebinding), ebenso ändernde Anfragen, die von einer fremden Webseite ausgehen.
- **Was ein verbundenes Gerät darf.** Es sieht die Anzeige und bedient das Dashboard: Es kann die Tasten drücken und
  damit Aktionen im Spiel auslösen, und es kann Einträge in Kassenbuch und Inventar ändern. Nur am PC gehen:
  Passphrase, Netzmodus und die übrigen Einstellungen des Programms, Discord einrichten, Updates, Diagnose und Beenden.
  Die Aktionen lassen sich am PC unter Optionen ganz abschalten.
- **Updates.** Das Programm fragt nur GitHub nach der neuesten Version dieses Repositorys und lädt das Paket über
  HTTPS. Es installiert erst auf deinen Klick und nur, wenn Größe und SHA-256-Prüfsumme zu dem passen, was GitHub für
  die Version nennt. Seit 5.14.2 sind veröffentlichte Versionen auf GitHub unveränderlich (Immutable Releases): Ihre
  Dateien und ihre Marke lassen sich nachträglich nicht austauschen.
- **Pakete entstehen auf GitHub.** Den Bau übernimmt der Ablauf „Version veröffentlichen“ (GitHub Actions) aus dem
  öffentlichen Quelltext. Der vollständige Quelltext liegt jedem Paket im Ordner `quelltext` bei.
- **Kein eigener Server.** SC Cockpit hat keinen eigenen Server und keine Nutzungsstatistik. Wohin das Programm sich
  verbindet, steht in `LIESMICH.md` unter „Datenschutz und Kontakt“.

### Bekannte Grenzen

- **Der Netzmodus ist nicht verschlüsselt.** Im Heimnetz spricht das Programm unverschlüsseltes HTTP. Der Schlüssel
  und die Anzeige gehen im Klartext über das Netz. Wer im selben Netz mitlesen kann, kann den Schlüssel abfangen und
  das Dashboard dann selbst bedienen. HTTPS bräuchte auf jedem Tablet ein Zertifikat, dem das Gerät vertraut, und das
  gibt es für Adressen im Heimnetz nicht ohne Handarbeit. Darum:
  - Netzmodus nur in einem Netz nutzen, dem du vertraust, nicht in einem Gäste- oder öffentlichen WLAN.
  - Den Port nie ins Internet weiterleiten.
  - Netzmodus ausschalten, wenn du ihn nicht brauchst.
  - „Neuen Schlüssel erzeugen“ auf der Seite „Tablet verbinden“ sperrt alle bisher verbundenen Geräte aus.
- **Das Programm ist nicht signiert.** Windows warnt beim ersten Start („Der Computer wurde durch Windows
  geschützt“). Wer sichergehen will, vergleicht die SHA-256-Prüfsumme des geladenen Pakets mit der, die GitHub auf der
  Seite der Version neben der Datei anzeigt:
  - Windows: `certutil -hashfile SC-Cockpit-<Version>.zip SHA256`
  - Linux: `sha256sum SC-Cockpit-<Version>-Linux.tar.gz`
- **Die Update-Funktion vertraut GitHub.** Die Prüfsumme schützt vor beschädigten oder unterwegs veränderten Dateien,
  nicht vor einem übernommenen GitHub-Konto.
- **Dateien neben dem Programm.** `sc-cockpit.json` (Passphrase der Telemetrie, Netzschlüssel, Zugang zu Discord) und
  `discord-token.json` liegen unverschlüsselt bei den Einstellungen: neben dem Programm oder unter
  `%APPDATA%\SC Cockpit`. Gib sie nicht weiter und stelle sie nirgends ein.
- **Nur zum Teil mit dem echten Spiel geprüft.** Was wie geprüft ist, steht in `LIESMICH.md` unter „Stand der
  Prüfung“.


## English

SC Cockpit is a free hobby project run by a single person. This page explains how to report a vulnerability, which
version receives fixes, how the program is protected and where its limits are.

### Reporting a vulnerability

Please do **not** open a public issue. Report it privately through GitHub:

https://github.com/thedeadflint-cpu/sc-cockpit/security/advisories/new

In the repository this is the “Security” tab, then “Report a vulnerability”. You need a GitHub account. Only you and
the maintainer of the repository can see the report.

It helps to include:

- the version (Options, “Info”) and whether it is Windows or Linux,
- whether network mode was switched on,
- the steps that reproduce the problem,
- what an attacker could achieve with it.

Do not send a passphrase, a network key, or the files `sc-cockpit.json` and `discord-token.json`. The log
`sc-cockpit.log` can contain addresses of devices in your home network: cut it down to the lines that are needed.

There is no guaranteed response time and there are no bounties. A fix is published as a new version, and the program
offers it through its update function. Please give the project time for that before you publish details.

Bugs that have nothing to do with security (wrong values, crashes, display) belong in the public issues:
https://github.com/thedeadflint-cpu/sc-cockpit/issues

### Which version receives fixes

Only the latest published version: https://github.com/thedeadflint-cpu/sc-cockpit/releases/latest. Older versions are
not patched.

### How the program is protected

- **Your own PC only, by default.** The program accepts connections only from the PC it runs on (`127.0.0.1`). Other
  devices cannot reach it then.
- **Network mode only if you want it.** Only when you switch network mode on (“Connect tablet”) can the dashboard be
  reached in your home network. The program accepts only requests from private network addresses, and only with the
  key from the QR code. It rejects requests addressed to a host name instead of an IP address (protection against DNS
  rebinding), and likewise changing requests that come from another website.
- **What a connected device may do.** It sees the display and operates the dashboard: it can press the keys and so
  trigger actions in the game, and it can change entries in the ledger and the inventory. On the PC only: passphrase,
  network mode and the other program settings, setting up Discord, updates, diagnostics and quitting. Actions can be
  switched off completely on the PC under Options.
- **Updates.** The program asks only GitHub for the latest version of this repository and downloads the package over
  HTTPS. It installs only when you click, and only if size and SHA-256 checksum match what GitHub states for the
  version. Since 5.14.2, published versions are immutable on GitHub (immutable releases): their files and their tag
  cannot be replaced afterwards.
- **Packages are built on GitHub.** The workflow “Version veröffentlichen” (GitHub Actions) builds them from the
  public source code. Every package contains the complete source code in the `quelltext` folder.
- **No server of its own.** SC Cockpit has no server of its own and no usage statistics. Where the program connects to
  is listed in `README.md` under “Privacy and contact”.

### Known limits

- **Network mode is not encrypted.** Inside your home network the program speaks plain HTTP. The key and the display
  travel over the network in clear text. Anyone who can listen in on the same network can capture the key and then
  operate the dashboard. HTTPS would need a certificate on every tablet that the device trusts, and for addresses in
  a home network that does not exist without manual work. Therefore:
  - Use network mode only in a network you trust, not in a guest or public Wi-Fi.
  - Never forward the port to the internet.
  - Switch network mode off when you do not need it.
  - “Create a new key” on the “Connect tablet” page locks out every device connected so far.
- **The program is not signed.** Windows warns on the first start (“Windows protected your PC”). If you want to be
  sure, compare the SHA-256 checksum of the downloaded package with the one GitHub shows next to the file on the page
  of the version:
  - Windows: `certutil -hashfile SC-Cockpit-<version>.zip SHA256`
  - Linux: `sha256sum SC-Cockpit-<version>-Linux.tar.gz`
- **The update function trusts GitHub.** The checksum protects against damaged files and files changed in transit,
  not against a GitHub account that has been taken over.
- **Files next to the program.** `sc-cockpit.json` (telemetry passphrase, network key, access to Discord) and
  `discord-token.json` are stored unencrypted with the settings: next to the program or under
  `%APPDATA%\SC Cockpit`. Do not pass them on and do not post them anywhere.
- **Only partly tested with the real game.** What has been tested how is listed in `README.md` under “State of
  testing”.
