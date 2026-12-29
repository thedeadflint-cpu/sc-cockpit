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
- **Einschalten nur mit bestätigter Warnung (seit 5.15.0).** Vor dem Einschalten zeigt das Programm, dass der Netzmodus
  unverschlüsselt überträgt, und schaltet erst nach „Verstanden, einschalten“ ein: in den Optionen, auf der Seite
  „Tablet verbinden“ und in der Einrichtung beim ersten Start. Das Programm selbst lehnt das Einschalten ohne diese
  Bestätigung ab, nicht nur die Oberfläche. Das Menü am Symbol schaltet nur aus.
- **Was ein verbundenes Gerät darf.** Es sieht die Anzeige und bedient das Dashboard: Es kann die Tasten drücken und
  damit Aktionen im Spiel auslösen, und es kann Einträge in Kassenbuch und Inventar ändern. Nur am PC gehen:
  Passphrase, Netzmodus und die übrigen Einstellungen des Programms, darunter der Schalter für die `Game.log` und die
  Einrichtung, außerdem Discord einrichten, Updates, Diagnose und Beenden. Die Aktionen lassen sich am PC unter
  Optionen ganz abschalten.
- **Zugangsdaten liegen verschlüsselt in den Einstellungen (seit 5.15.0).** Das betrifft den Netzschlüssel, eine von
  Hand eingetragene Telemetrie-Passphrase, das Client Secret der eigenen Discord-Anwendung (alle in `sc-cockpit.json`)
  und die Anmeldung bei Discord (`discord-token.json`).
  - Windows: die Datenschutz-Schnittstelle des Systems (DPAPI, `CryptProtectData`), gebunden an dein Windows-Konto.
    Das Programm kennt selbst keinen Schlüssel und legt keinen ab.
  - Linux: AES-256-GCM. Den Schlüssel leitet das Programm bei jedem Gebrauch aus der Kennung des Geräts
    (`/etc/machine-id`) und der Nummer deines Benutzerkontos ab (HKDF-SHA256). Die Dateien sind nur für dein Konto
    lesbar (Dateirecht 0600).
  - Beim Update von 5.14.4 oder älter stellt das Programm die vorhandenen Werte von selbst um, etwa 40 Sekunden nach
    dem Start. So lange bleiben sie im Klartext stehen, damit die bisherige Version weiterlaufen kann, falls die neue
    nicht startet.
  - Ein Wert, der sich nicht öffnen lässt (anderes Konto, anderes Gerät), gilt als nicht vorhanden. Er bleibt in der
    Datei stehen, bis ein neuer ihn ersetzt, benutzt wird er nicht: Bei eingeschaltetem Netzmodus erzeugt das
    Programm einen neuen Netzschlüssel, die Passphrase liest es aus dem Spielprofil, und Discord wird neu eingerichtet.
- **`Game.log` nur auf Wunsch (seit 5.15.0).** Das Protokoll des Spiels liest das Programm nur, wenn der Schalter
  „Game.log des Spiels auswerten“ an ist. Bei einer neuen Installation ist er aus. Ausgeschaltet öffnet das Programm
  die Datei nicht, auch nicht für die Diagnose. Es sieht dann nur nach, wann sie zuletzt geändert wurde, um zwischen
  LIVE und PTU den zuletzt gespielten Kanal zu wählen.
- **Updates.** Das Programm fragt nur GitHub nach der neuesten Version dieses Repositorys und lädt das Paket über
  HTTPS. Es installiert erst auf deinen Klick und nur, wenn Größe und SHA-256-Prüfsumme zu dem passen, was GitHub für
  die Version nennt. Seit 5.14.2 sind veröffentlichte Versionen auf GitHub unveränderlich (Immutable Releases): Ihre
  Dateien und ihre Marke lassen sich nachträglich nicht austauschen.
- **Pakete entstehen auf GitHub, erst nach einer Freigabe (seit 5.15.1).** Den Bau übernimmt der Ablauf „Version veröffentlichen“
  (GitHub Actions) aus dem öffentlichen Quelltext. Nach dem Start hält er an, bis der Betreuer ihn auf GitHub mit
  seinem angemeldeten Konto freigibt (Umgebung `freigabe` mit „Required reviewers“). Ist diese Freigabe im
  Repository nicht eingerichtet, bricht der Ablauf ab, bevor er etwas baut. Der vollständige Quelltext liegt jedem
  Paket im Ordner `quelltext` bei.
- **Herkunftsnachweis für die Pakete (seit 5.15.1).** Für das Windows- und das Linux-Paket erzeugt der
  Ablauf eine signierte Bescheinigung (GitHub Artifact Attestations: Build Provenance nach SLSA, signiert über
  Sigstore). Darin stehen die SHA-256-Prüfsumme des Pakets, das Repository, der Commit und der Lauf, der es gebaut
  hat. Damit lässt sich nachprüfen, dass ein Paket auf GitHub aus diesem Quelltext gebaut und nicht von Hand
  hochgeladen oder ausgetauscht wurde. Du brauchst das GitHub-Werkzeug `gh` (https://cli.github.com) und meldest
  dich darin einmal an (`gh auth login`). Dann im Ordner mit dem geladenen Paket:
  - Windows-Paket: `gh attestation verify SC-Cockpit-<Version>.zip --repo thedeadflint-cpu/sc-cockpit`
  - Linux-Paket: `gh attestation verify SC-Cockpit-<Version>-Linux.tar.gz --repo thedeadflint-cpu/sc-cockpit`
  - Strenger, mit zwei Angaben mehr am Ende:
    `--signer-workflow thedeadflint-cpu/sc-cockpit/.github/workflows/version.yml --source-ref refs/heads/main`.
    Dann gilt nur ein Paket, das der Ablauf „Version veröffentlichen“ vom Stand `main` gebaut hat. In dieser Form
    prüft der Ablauf beide Pakete selbst, bevor er sie veröffentlicht. Scheitert das, erscheint keine Version.

  Stimmt alles, meldet `gh` „Verification succeeded!“. Alle Bescheinigungen des Repositorys:
  https://github.com/thedeadflint-cpu/sc-cockpit/attestations
- **Kein eigener Server.** SC Cockpit hat keinen eigenen Server und keine Nutzungsstatistik. Wohin das Programm sich
  verbindet, steht in `LIESMICH.md` unter „Datenschutz und Kontakt“. Eine neue Installation fragt GitHub erst nach
  Updates, wenn die Einrichtung abgeschlossen ist (seit 5.15.0): Dort lässt sich die Suche abschalten.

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

  Der Herkunftsnachweis (oben) ändert an der Warnung nichts: Er ist keine Code-Signatur, Windows kennt ihn nicht.
- **Der Herkunftsnachweis sagt, woher ein Paket stammt, nicht, ob es fehlerfrei ist.** Er belegt den Bau auf GitHub
  aus einem bestimmten Commit dieses Repositorys. Ob der Quelltext an diesem Commit sicher ist, sagt er nicht.
  Versionen bis 5.15.0 haben keinen. Die Update-Funktion prüft weiterhin Größe und Prüfsumme, nicht die
  Bescheinigung.
- **Die Freigabe schützt den Ablauf, nicht das Konto und nicht das Repository.** Wer das GitHub-Konto des Betreuers
  übernimmt, kann auch freigeben. Und wer in das Repository schreiben darf, kann Abläufe ändern oder eigene anlegen
  und die Freigabe so umgehen. Jede solche Änderung stünde öffentlich im Verlauf, und die Bescheinigung nennt
  Commit, Zweig und Ablauf, aus denen ein Paket stammt: Die strenge Form der Prüfung (oben) lehnt ein Paket ab, das
  ein anderer Ablauf oder ein anderer Zweig gebaut hat.
- **Die Update-Funktion vertraut GitHub.** Die Prüfsumme schützt vor beschädigten oder unterwegs veränderten Dateien,
  nicht vor einem übernommenen GitHub-Konto.
- **Der Schutz der Zugangsdaten hat Grenzen.** Er hilft, wenn `sc-cockpit.json` oder `discord-token.json` den PC
  verlassen: über eine Sicherung, einen Cloud-Ordner, einen weitergegebenen Programmordner oder eine hochgeladene
  Datei. Er hilft nicht gegen Programme, die unter deinem eigenen Konto laufen: Ihnen öffnet Windows die Werte
  ebenso, und unter Linux lässt sich der Schlüssel aus der Kennung des Geräts und der Kontonummer nachrechnen. Vor
  anderen Konten desselben PCs schützt unter Linux allein das Dateirecht, vor einem Administrator nichts. Solange das
  Programm läuft, stehen die Werte unverschlüsselt in seinem Arbeitsspeicher, und der Netzschlüssel geht im Netzmodus
  im Klartext über das Heimnetz. Den Schlüsselbund des Desktops nutzt das Programm unter Linux nicht: Er fehlt auf
  manchen Systemen und fragt bei automatischer Anmeldung beim Start nach einem Kennwort. Findet das Programm unter
  Linux keine Kennung des Geräts, bleiben die Werte wie früher im Klartext, und die Optionen sagen es. Gib die
  Dateien deshalb weiterhin nicht weiter und stelle sie nirgends ein.
- **Ältere Versionen lesen die verschlüsselten Werte nicht.** Wer von Hand auf 5.14.4 oder älter zurückgeht, trägt
  Zugangsdaten neu ein, siehe `LIESMICH.md` unter „Updates“.
- **Die `Game.log` ist keine ausdrücklich freigegebene Schnittstelle.** RSI nennt für Werkzeuge die Telemetrie. Ob
  RSI das Mitlesen der `Game.log` duldet, ist nicht geklärt. Darum ist es ab Werk aus, und wer es einschaltet,
  entscheidet das selbst.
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
- **Switching on only with a confirmed warning (since 5.15.0).** Before network mode is switched on, the program shows
  that it is not encrypted, and only switches it on after “Understood, switch on”: in the options, on the “Connect
  tablet” page and in the setup on the first start. The program itself refuses to switch it on without this
  confirmation, not just the user interface. The tray menu only switches it off.
- **What a connected device may do.** It sees the display and operates the dashboard: it can press the keys and so
  trigger actions in the game, and it can change entries in the ledger and the inventory. On the PC only: passphrase,
  network mode and the other program settings, including the switch for the `Game.log` and the setup, as well as
  setting up Discord, updates, diagnostics and quitting. Actions can be switched off completely on the PC under
  Options.
- **Credentials are stored encrypted in the settings (since 5.15.0).** This covers the network key, a telemetry
  passphrase entered by hand, the client secret of your own Discord application (all in `sc-cockpit.json`) and the
  sign-in for Discord (`discord-token.json`).
  - Windows: the system's data protection interface (DPAPI, `CryptProtectData`), bound to your Windows account. The
    program itself knows no key and stores none.
  - Linux: AES-256-GCM. The program derives the key on every use from the device's ID (`/etc/machine-id`) and the
    number of your user account (HKDF-SHA256). The files are readable for your account only (file mode 0600).
  - When updating from 5.14.4 or older, the program converts the existing values by itself, about 40 seconds after
    startup. Until then they stay in plain text, so that the previous version can carry on if the new one does not
    start.
  - A value that cannot be opened (another account, another device) counts as absent. It stays in the file until a
    new one replaces it, but it is not used: with network mode on, the program creates a new network key, it reads
    the passphrase from the game profile, and Discord is set up again.
- **`Game.log` only if you want it (since 5.15.0).** The program reads the game's log only while the switch “Evaluate
  the game's Game.log” is on. On a new installation it is off. Switched off, the program does not open the file, not
  even for the diagnostics. It then only looks at when the file was last changed, to choose the most recently played
  channel between LIVE and PTU.
- **Updates.** The program asks only GitHub for the latest version of this repository and downloads the package over
  HTTPS. It installs only when you click, and only if size and SHA-256 checksum match what GitHub states for the
  version. Since 5.14.2, published versions are immutable on GitHub (immutable releases): their files and their tag
  cannot be replaced afterwards.
- **Packages are built on GitHub, and only after an approval (since 5.15.1).** The workflow “Version veröffentlichen” (GitHub
  Actions) builds them from the public source code. After it is started it stops and waits until the maintainer
  approves it on GitHub with their signed-in account (environment `freigabe` with “Required reviewers”). If this
  approval is not set up in the repository, the workflow aborts before it builds anything. Every package contains
  the complete source code in the `quelltext` folder.
- **Provenance for the packages (since 5.15.1).** For the Windows and the Linux package the workflow creates
  a signed attestation (GitHub Artifact Attestations: SLSA build provenance, signed through Sigstore). It states the
  SHA-256 checksum of the package, the repository, the commit and the workflow run that built it. This lets you
  verify that a package was built on GitHub from this source code and was not uploaded by hand or replaced. You need
  the GitHub command line tool `gh` (https://cli.github.com) and sign in to it once (`gh auth login`). Then, in the
  folder with the downloaded package:
  - Windows package: `gh attestation verify SC-Cockpit-<version>.zip --repo thedeadflint-cpu/sc-cockpit`
  - Linux package: `gh attestation verify SC-Cockpit-<version>-Linux.tar.gz --repo thedeadflint-cpu/sc-cockpit`
  - Stricter, with two more arguments at the end:
    `--signer-workflow thedeadflint-cpu/sc-cockpit/.github/workflows/version.yml --source-ref refs/heads/main`.
    Then only a package counts that the workflow “Version veröffentlichen” built from `main`. The workflow itself
    verifies both packages in this form before it publishes them. If that fails, no version is published.

  If everything matches, `gh` reports “Verification succeeded!”. All attestations of the repository:
  https://github.com/thedeadflint-cpu/sc-cockpit/attestations
- **No server of its own.** SC Cockpit has no server of its own and no usage statistics. Where the program connects to
  is listed in `README.md` under “Privacy and contact”. A new installation only asks GitHub for updates once the setup
  is finished (since 5.15.0): the check can be switched off there.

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

  The provenance (above) does not change the warning: it is not a code signature, and Windows does not know it.
- **Provenance says where a package comes from, not whether it is free of faults.** It proves the build on GitHub
  from a specific commit of this repository. It does not say whether the source code at that commit is secure.
  Versions up to 5.15.0 have none. The update function still checks size and checksum, not the attestation.
- **The approval protects the workflow, not the account and not the repository.** Whoever takes over the
  maintainer's GitHub account can approve as well. And whoever may write to the repository can change workflows or
  add their own and so get around the approval. Any such change would be public in the history, and the attestation
  names the commit, the branch and the workflow a package comes from: the strict form of the check (above) rejects
  a package built by another workflow or from another branch.
- **The update function trusts GitHub.** The checksum protects against damaged files and files changed in transit,
  not against a GitHub account that has been taken over.
- **The protection of the credentials has limits.** It helps when `sc-cockpit.json` or `discord-token.json` leave the
  PC: through a backup, a cloud folder, a program folder passed on or an uploaded file. It does not help against
  programs running under your own account: Windows opens the values for them just the same, and on Linux the key can
  be recomputed from the device's ID and the account number. Against other accounts on the same PC, only the file
  mode protects on Linux, and nothing protects against an administrator. While the program runs, the values are
  unencrypted in its memory, and in network mode the network key travels over the home network in plain text. On
  Linux the program does not use the desktop keyring: it is missing on some systems and asks for a password at
  startup when you log in automatically. If the program finds no device ID on Linux, the values stay in plain text as
  before, and the options say so. So still do not pass these files on and do not post them anywhere.
- **Older versions cannot read the encrypted values.** If you go back to 5.14.4 or older by hand, you enter
  credentials again, see `README.md` under “Updates”.
- **The `Game.log` is not an expressly designated interface.** For tools, RSI names the telemetry. Whether RSI
  tolerates reading the `Game.log` is not settled. That is why it is off by default, and whoever switches it on
  decides that for themselves.
- **Only partly tested with the real game.** What has been tested how is listed in `README.md` under “State of
  testing”.
