# SC Cockpit 5.23.0

Ein Cockpit-Dashboard für Star Citizen 5.0. Es liest die offizielle Telemetrie des Spiels auf
deinem PC und zeigt sie auf einem zweiten Monitor, Tablet oder Handy. Es ist kostenlos, der vollständige Quelltext
liegt bei, und es spricht Deutsch und Englisch.

![Ansicht Typ-79-C: ein Flachschirm im Stil alter Bordrechner mit Fluganzeige, Schiffsdaten und Schnellbefehlen](bilder/typ79c-de.webp)

<p>
  <img src="bilder/leitstand-de.webp" width="49%" alt="Ansicht Leitstand: ein technisches Blatt mit dem Anlagenschema des Schiffs, seiner Draufsicht und den Flugwerten">
  <img src="bilder/klassik-de.webp" width="49%" alt="Ansicht Klassik: Fluginstrumente, Schilde, Tanks, Warnpanel und Auftrag in freien Fenstern">
</p>

Oben: die Ansicht Typ-79-C. Darunter: links der Leitstand, rechts Klassik. Die Bilder zeigen die Beispielwerte der
eingebauten Demo. Ein Klick auf ein Bild zeigt es in voller Größe.

**Download:** Die neueste Version für Windows und Linux liegt unter
https://github.com/thedeadflint-cpu/sc-cockpit/releases/latest. Die `.zip` ist für Windows, die `-Linux.tar.gz` für
Linux. Entpacken, dann geht es mit dem „Schnellstart“ gleich darunter weiter.

**Linux:** Start, Menüeintrag, Firewall und Unterschiede stehen in `LIESMICH-LINUX.md`. Diese Anleitung ist für
Windows geschrieben; Bedienung, Profile, Trading und Tablet sind unter Linux gleich.

Zur Wahl stehen drei Ansichten:

- **Typ-79-C** (seit 5.9, in 5.10 neu gezeichnet): ein Flachschirm im Stil alter Bordrechner mit eigener 3D-Grafik,
  fein und dicht, gedacht für einen großen zweiten Monitor, quer oder hochkant, in zwölf Farbschemata. Siehe
  „Bedienung: Typ 79“.
- **Leitstand**: ein technisches Blatt mit Anlagenschema, dazu dieselben Fenster wie in der klassischen Ansicht.
- **Klassik**: die Optik aus Version 4 mit freien Fenstern. Sie ist die Vorgabe.

Alle zeigen dieselben Daten. Klassik und Leitstand können dasselbe; was Typ-79-C noch fehlt, steht in seinem
Abschnitt. Beim Öffnen fragt das Dashboard, welche Ansicht es sein soll (siehe „Ansicht wählen“). Die MFD-Ansicht
und Typ-79-B gibt es seit 5.9.1 nicht mehr, Typ-79-A seit 5.10.

Dieses Projekt ist inoffiziell und unabhängig. Es wird von Roberts Space Industries und Cloud Imperium Games
weder gebilligt noch unterstützt. Es ist kostenlos und nur für den privaten, nicht kommerziellen Gebrauch.
Star Citizen, Roberts Space Industries und Cloud Imperium sind Marken der Cloud Imperium Rights LLC.
Umgang mit Daten und Kontakt: siehe „Datenschutz und Kontakt“. Ohne Gewähr: siehe „Haftung und Gewähr“.
An English guide is in `README.md`.

**Mit KI gebaut.** Quelltext, Anleitungen und Zeichnungen hat Claude erstellt, ein KI-Modell von Anthropic, nach den
Vorgaben und Rückmeldungen des Autors. Geprüft wird an einem nachgebauten Spiel und vom Autor mit dem echten Spiel.
Was wie geprüft ist, steht unter „Stand der Prüfung“. Wo diese Anleitung „ich“ sagt, spricht in der Regel die KI: Sie
hat das echte Spiel nicht und nennt darum, was sie nicht prüfen konnte.

**Sicherheit.** Ab Werk ist das Dashboard nur an deinem eigenen PC erreichbar. Wie der Netzmodus für Tablets
geschützt ist, wo seine Grenzen liegen, wie du nachprüfst, woher ein Paket stammt, und wie du eine Sicherheitslücke
vertraulich meldest, steht in `SECURITY.md` im Repository:
https://github.com/thedeadflint-cpu/sc-cockpit/security/policy

**Was neu ist**, steht je Version in den Abschnitten „Neu in …“ weiter unten, vor „Stand der Prüfung“, und in
`CHANGELOG.md`.


## Schnellstart

1. Im Spiel unter Optionen (Comms, FOIP, VR & Head Tracking) einschalten:
   - Game Telemetry: Yes
   - Game Telemetry Actions: Yes (nötig, damit Tasten im Dashboard etwas auslösen)
   - Game Telemetry Debug Info: Yes (nötig für Server-FPS, Ping und PC-Werte)
   - Local Services Access: Local Only
2. Falls Version 4 noch läuft: beenden. Beide nutzen denselben Port.
3. `SC-Cockpit.exe` doppelklicken.

Das Programm erscheint als Symbol im Infobereich der Taskleiste (neben der Uhr) und öffnet das
Dashboard als eigenes Fenster. Bei mehreren Monitoren nimmt es den, der hochkant steht, sonst
den Zweitmonitor, und geht dort ins Vollbild. Eine Passphrase musst du nicht eintippen: das
Programm liest sie aus dem Spielprofil.

Beim ersten Start zeigt das Dashboard zuerst die **Einrichtung** (seit 5.15.0): sieben kurze Schritte durch die fünf
Schalter, die die Regeln des Spiels, deine Sicherheit oder deine Daten berühren. Das sind die Tasten für
Spielaktionen, die `Game.log` des Spiels, der Netzmodus, die Preise von UEX und die Suche nach Updates. Zu jedem
steht, was er tut und was du dazu wissen solltest. Mit „Fertig“ ist sie abgeschlossen. Danach wählst du die Ansicht:
Typ-79-C, Leitstand oder Klassik.

Ausrüstung, Verletzungen, Käufe und Verkäufe und neue Blueprints liest SC Cockpit aus der `Game.log` des Spiels. Das
ist ab Werk aus (seit 5.15.0), weil RSI diese Datei nicht ausdrücklich für Werkzeuge freigegeben hat. Du schaltest es
in der Einrichtung ein oder später unter Optionen, „Programm“, „Game.log des Spiels auswerten“.

Beim allerersten Start warnt Windows vermutlich („Der Computer wurde durch Windows geschützt“),
weil das Programm nicht signiert ist. Über „Weitere Informationen“ und „Trotzdem ausführen“
geht es weiter. Der vollständige Quelltext liegt im Ordner `quelltext` bei.

Symbol im Infobereich:

| Klick | Wirkung |
|---|---|
| Linksklick | Dashboard öffnen oder nach vorn holen |
| Rechtsklick | Menü: Dashboard öffnen, Tablet verbinden, Netzmodus, Sprache, Protokoll, Beenden |


## Profile

Es gibt drei Profile. Ab Werk heißen sie „Monitor“, „Tablet“ und „Profil 3“, du kannst sie
umbenennen. Ein Profil merkt sich:

| | Klassische Ansicht und Leitstand |
|---|---|
| Ansicht | eine der drei Ansichten, und ob beim Start gefragt wird |
| Anordnung | eigene Fensteranordnung je Ansicht |
| Inhalt | ein- und ausgeblendete Fenster |
| Aussehen | Farbe (nur Klassik), Animationsstufe, Puls-Animation, Bildstörung bei Treffern |
| Verhalten | Bildrate, Warnton, Töne, Nachfrage nach der Landung, festgehaltene Ansicht, automatischer Wechsel, Sperre |

Klassik und Leitstand merken sich ihre Schalter getrennt. Die Blätter des Leitstands sind fest; eine eigene
Fensteranordnung hat er nur auf schmalen Geräten, wo er die Fenster untereinander zeigt. Typ-79-C merkt sich im Profil
den Reiter, das Farbschema, die Güte der Grafik, die Auflösung, die Bildrate, das Krisseln, die Puls-Animation,
Töne, Sperre und seine Hinweise.

So gehst du damit um:

- **Wählen**: in jeder Ansicht „Optionen“, Abschnitt Profil.
- **Speichern** musst du nicht. Jede Änderung steht sofort im Profil und gilt nach dem Neustart.
- **Jedes Gerät merkt sich sein Profil.** Ein neues Gerät beginnt am PC mit dem dort zuletzt
  gewählten Profil (ab Werk „Monitor“), im Heimnetz mit dem dort zuletzt gewählten (ab Werk
  „Tablet“). Danach bleibt es bei seinem Profil, bis du dort ein anderes wählst.
- **Zwei Geräte im selben Profil** zeigen dasselbe. Änderst du an einem etwas, lädt das andere
  die Seite kurz neu und zieht nach. War ein Gerät im Ruhezustand, holt es den Stand beim Aufwachen.
  Tippst du dort schneller, als es nachzieht, verfällt diese eine Eingabe.
- **Kopieren nach** legt das aktuelle Profil über ein anderes. **Zurücksetzen** leert das
  aktuelle Profil, erst nach einem zweiten Druck zur Bestätigung.

Die Profile liegen in der Datei `profile.json` neben dem Programm. Wer sie sichert oder auf
einen anderen PC kopiert, nimmt seine Anordnungen mit. Der Browser braucht dafür keinen eigenen
Speicher mehr, es ist also gleich, ob er Daten beim Schließen löscht.

### Ansicht wählen

Beim Öffnen zeigt das Dashboard alle drei Ansichten nebeneinander, jede mit einem Vorschaubild: Typ-79-C, Leitstand
und Klassik (seit 5.14.4 in dieser Reihenfolge). Ein Tipp auf eine Karte öffnet die Ansicht und merkt sie im Profil.
Dasselbe tun die Tasten 1 bis 3: 1 für Typ-79-C, 2 für den Leitstand, 3 für die klassische Ansicht. Die zuletzt
gewählte trägt das Schild „Vorgabe“, ab Werk ist das die klassische. Auf einem hochkant stehenden Bildschirm zeigen
die Karten die Ansichten im Hochformat, auf dem Handy stehen sie als Liste untereinander.

- **Nicht mehr fragen**: ankreuzen, dann die Ansicht wählen. Dieses Profil startet künftig gleich damit.
- **Wieder fragen**: Optionen, Abschnitt Ansicht, „Beim Start nach der Ansicht fragen“.
- **Später wechseln**: Optionen, Abschnitt Ansicht. Dort stehen alle drei nebeneinander, in jeder Ansicht an
  derselben Stelle und in derselben Reihenfolge wie die Karten. In Typ-79-C öffnet das Feld „Menü“ im Fenster „Konto und Netz“ die Optionen.
- Die Frage gehört zum Profil. Monitor und Tablet können also verschieden starten, eines mit Frage, eines ohne.
- Nach dem Update von 5.4 fragt jedes Profil, bis du „Nicht mehr fragen“ ankreuzt. Deine bisherige Ansicht ist
  die Vorgabe, Anordnungen und Schalter bleiben.
- Hattest du MFD, Typ-79-A oder Typ-79-B gewählt, fragt das Profil nach dem Update einmal neu, auch mit „Nicht mehr
  fragen“, und sagt dazu, dass es diese Ansicht nicht mehr gibt. Die Vorgabe ist dann die klassische.

Direkte Adressen, falls du sie brauchst:

| Adresse | Wirkung |
|---|---|
| `/klassik`, `/leitstand`, `/typ79c` | öffnet diese Ansicht ohne Frage und merkt sie im Profil |
| `/start` | zeigt die Auswahl, auch wenn die Frage abgestellt ist |
| `/klassik?demo`, `/leitstand?demo`, `/typ79c?demo` | die Ansicht mit Beispieldaten |
| `/mfd`, `/typ79a`, `/typ79b` | alte Adressen der entfernten Ansichten: Sie führen zur Auswahl |

**Zwei Geräte, zwei Ansichten.** Tablets teilen sich ab Werk ein Profil. Sollen sie verschiedene Ansichten zeigen, gib
jedem seine direkte Adresse, etwa dem einen `/leitstand` und dem anderen `/klassik`. Jedes bleibt dann bei seiner
Ansicht. Im Profil steht die zuletzt geöffnete, sie gilt für die Startadresse ohne Zusatz.


## Updates

Gibt es eine neue Version, steht seit 5.21.3 in jeder Ansicht oben ein Knopf mit ihrer Nummer, etwa
„Update 5.22.0“: in Klassik und Leitstand neben „Flugschreiber“ und „Optionen“, in Typ-79-C neben der Uhr. Er bleibt bis zum Update stehen und öffnet die Optionen bei „Updates“. Im Menü des
Symbols steht „Update auf … installieren“. Eingebaut wird nur, wenn du es dort oder im Abschnitt „Updates“ anklickst,
und nur am PC: Auf Tablet und Handy erscheint der Knopf nicht. Das Dashboard ist dabei einige Sekunden weg und lädt sich dann selbst neu.

- **Es bleibt alles erhalten**: Einstellungen, Profile, Kassenbuch. Erneuert werden Programm, Anleitungen und Lizenzen.
- **Startet die neue Version nicht**, läuft nach höchstens einer halben Minute wieder die bisherige.
- **Zurück zur vorigen Version**: Programm beenden, `SC-Cockpit.exe` löschen und `SC-Cockpit.exe.alt` in
  `SC-Cockpit.exe` umbenennen (Linux: `sc-cockpit.alt` in `sc-cockpit`).
- **Zurück von 5.15.0 auf 5.14.4 oder älter**: Seit 5.15.0 liegen Zugangsdaten verschlüsselt in den Einstellungen,
  und ältere Versionen können sie nicht lesen. Gehst du von Hand zurück, liest die alte Version die Passphrase wieder
  aus dem Spielprofil. Tablets kommen im Netzmodus erst wieder herein, wenn du auf der Seite „Tablet verbinden“ einen
  neuen Schlüssel erzeugst und sie neu verbindest. Discord richtest du neu ein. Speichert die alte Version ihre
  Einstellungen, verwirft sie die verschlüsselten Werte. Kommt nach einem Update von selbst die bisherige Version
  zurück, weil die neue nicht startet, passiert das nicht: In den ersten 40 Sekunden lässt die neue Version die
  Zugangsdaten so stehen, wie die alte sie braucht.
- **Internet**: Beim Start und dann alle drei Stunden fragt SC Cockpit bei `api.github.com` nach der neuesten Version. Daten über
  dich sendet es nicht; GitHub sieht wie jede Webseite deine IP-Adresse. Abschalten: „Beim Start und alle
  drei Stunden nach Updates suchen“. Eine neue Installation fragt erst, wenn die Einrichtung abgeschlossen ist (seit 5.15.0): Dort
  steht dieser Schalter zur Wahl. Beim Einbau lädt es das Paket von GitHub und fragt dort seit 5.16.0 auch nach dem
  Herkunftsnachweis des Pakets. Nennt GitHub dafür nur eine Adresse, lädt das Programm die Bescheinigung von dort
  (ein Speicher von GitHub). Die Server von Sigstore fragt es nicht.
- **Sicherheit**: Das geladene Paket muss zur Prüfsumme passen, die GitHub nennt, und seit 5.16.0 zu seinem
  Herkunftsnachweis (nächster Punkt). Das Programm ist nicht signiert.
- **Herkunft der Pakete**: Eine Version erscheint erst, wenn der Betreuer den Bau auf GitHub freigegeben hat. Seit
  5.15.1 gibt es zu jedem Paket einen signierten Herkunftsnachweis von GitHub. Seit 5.16.0 prüft ihn die
  Update-Funktion selbst, bevor sie das Paket auspackt oder etwas daraus startet: Es muss nachweislich aus dem Ablauf
  „Version veröffentlichen“ dieses Repositorys stammen, vom Stand `main`, aus einem freigegebenen Lauf, und den
  Namen der angebotenen Version tragen. Passt etwas nicht, baut sie nichts ein, und die bisherige Version läuft
  weiter. Der Nachweis zeigt, dass ein Paket auf GitHub aus dem öffentlichen Quelltext gebaut wurde, nicht, dass es
  fehlerfrei ist. Einzelheiten und Grenzen: `SECURITY.md` im Repository.
- **Meldet das Update etwas zum Herkunftsnachweis**, wurde nichts eingebaut:
  - „Der Herkunftsnachweis der neuen Version ließ sich nicht laden“: GitHub war gerade nicht erreichbar. Versuche es
    später noch einmal.
  - „Zu diesem Paket gibt es keinen Herkunftsnachweis“ oder „… ließ sich nicht bestätigen“: Sieh auf der Seite der
    Version nach, ob dort ein Hinweis steht. Entweder ist das Paket nicht das echte. Oder dein SC Cockpit ist älter
    als die Schlüssel, mit denen heute signiert wird: Es kennt die vom Tag seiner Veröffentlichung und lädt keine
    nach. Dann kommst du einmal von Hand auf die neue Version (nächster Punkt). Der genaue Grund steht in
    `sc-cockpit.log` neben dem Programm.
- **Von Hand aktualisieren**: neue Version von der Seite der Versionen laden, Programm beenden, `SC-Cockpit.exe`
  (Linux: `sc-cockpit`) durch die Datei aus dem Paket ersetzen. Einstellungen und Profile bleiben. Mit dem
  GitHub-Werkzeug `gh` prüfst du das geladene Paket vorher selbst:
  `gh attestation verify SC-Cockpit-<Version>.zip --repo thedeadflint-cpu/sc-cockpit`. Scheitert auch das, nimm das
  Paket nicht und melde es (siehe „Datenschutz und Kontakt“). Von 5.3 und älter kommst du nur auf diesem Weg hierher.

Alle Versionen: https://github.com/thedeadflint-cpu/sc-cockpit/releases


## Sprache

Umschalten kannst du an zwei Stellen: in den Optionen jeder Ansicht und per Rechtsklick auf das
Symbol im Infobereich.

| Einstellung | Wirkung |
|---|---|
| Automatisch (Vorgabe) | jedes Gerät nach der Sprache seines Browsers: Deutsch, sonst Englisch |
| Deutsch, English | fest für das Programm und alle Geräte |

Die Sprache gilt für das Programm, nicht für ein Profil. Alle offenen Anzeigen stellen sich
sofort um. Übersetzt sind alle Ansichten, die Auswahl beim Start, das Menü am Symbol und die
Seite „Tablet verbinden“. Die Namen „Leitstand“ und „Typ 79“ bleiben auch im Englischen stehen.
Im Englischen stehen Zahlen mit Punkt und Komma wie dort üblich (7,200 HP, 1.0 g), Entfernungen
in Mm und Gm wie im Spiel. Namen von Schiffen, Waffen und Gegenständen kommen aus den
Spieldaten und sind in beiden Sprachen englisch.


## Quantensprung, Raketenwarnung, Landung, Treffer

**Quantensprung.** Beim Ausrichten und im Sprung ziehen Sterne als Streifen vorbei. In der
klassischen Ansicht laufen die Sterne hinter den Fluginstrumenten. Die Blätter des Leitstands zeigen
Ziel, Ankunft und Reststrecke im Feld „Quantum“ (Blatt „Leitstand“), im Feld „Quantumantrieb“ (Blatt Quantum und das
gewohnte Blatt Turret) und unter „Kampfwerte“ (Blatt Turret der reduzierten Kampfansicht). Ist der Sprung vorbei,
steht wieder alles still.

**Abgebrochener Quantensprung.** Endet ein Sprung, obwohl laut der letzten Meldung des Spiels noch mindestens fünf
Sekunden und 50 km offen waren, erscheint in allen Ansichten für drei Sekunden ein großer roter Hinweis in der Mitte:
„Quantensprung abgebrochen. Mögliche Interdiction“, dazu die offene Strecke und das Ziel. Mit eingeschalteten Tönen
kommt ein Warnton, drei fallende Doppeltöne. Der Abbruch steht danach im Protokoll.

- Den Grund meldet das Spiel nicht. Eine Quantum Snare, ein Hindernis auf der Strecke und dein eigener Abbruch im
  Spiel sehen für das Dashboard gleich aus. Darum heißt es „mögliche“ Interdiction.
- Kein Hinweis kommt, wenn du den Sprung vom Dashboard aus beendest (Sprung, Flugmodus, Triebwerke, Hauptschalter),
  wenn du den Sitz verlässt oder wenn das Spiel vorher länger als zehn Sekunden nichts gemeldet hat. Von der Taste
  weiß nur das Gerät, auf dem du sie gedrückt hast: Ein zweites Gerät mit SC Cockpit zeigt den Hinweis dann trotzdem.
- Abschalten: Optionen, Hinweise, „Warnung bei abgebrochenem Quantensprung“.
- Geprüft ist das nur mit dem nachgebauten Spiel. Kommt der Hinweis bei dir nach einem ganz normalen Sprung, schalte
  ihn ab und melde es.

**NAV-Modus wird nicht bereit.** Steht der Flugmodus auf NAV und der Quantumantrieb ist an, der Modus wird aber weit
länger nicht bereit, als der Antrieb zum Spulen braucht (doppelte Spulzeit plus fünf Sekunden, mindestens 15 Sekunden),
zeigt das Dashboard dezent in Rot „NAV-Modus nicht bereit“ mit dem Zusatz „Mögliche Quantum-Sperre“. Als „NAV-Modus
nicht erreicht“ kommt derselbe Hinweis, wenn du im Dashboard NAV wählst und das Schiff sechs Sekunden später noch
nicht im NAV-Modus ist.

| Ansicht | Wo der Hinweis steht |
|---|---|
| Klassik | im Hinweisstreifen der Fluginstrumente, dort, wo sonst der Zustand der Verbindung steht. Ist dieses Fenster ausgeblendet, einmal als Meldung |
| Leitstand | im Streifen über dem Kopf, in der Meldeliste und als Marke am Quantumantrieb im Anlagenschema |

- Das ist eine Annahme. Für das Opfer eines Quantum Dampeners hat die Telemetrie kein eigenes Signal, und ob er den
  Flugmodus im Spulen hält, konnte ich am echten Spiel nicht prüfen.
- Abschalten: Optionen, Hinweise, „Hinweis, wenn der NAV-Modus nicht bereit wird“.

**Interdiction und EMP.** Für Quantum Snare, Quantum Dampener und EMP meldet das Spiel nichts: nicht, ob ein Gerät
lädt oder läuft, und es nimmt dafür auch keine Befehle an. SC Cockpit zeigt deshalb, was die Geräte ab Werk leisten,
was das Spiel rundherum meldet, und eine eigene Uhr. Das alles erscheint nur, wenn du in einem dieser Schiffe sitzt:

| Schiff | Gerät | Reichweite | Zeiten |
|---|---|---|---|
| RSI Mantis | Reynie QED, Snare und Dampener | Snare 20 km, Dampener 12 km | Snare: Laden 90 s, Entladen 30 s, Abklingen 1 s |
| RSI Scorpius Antares | Tidelock QD (Dampener) und Magstrand EMP Generator | Dampener 5 km, EMP 1.100 m | EMP: Laden 22 s, Abklingen 16 s |
| Aegis Sabre Raven EX | Vertine QD (Dampener) | 4,75 km | |
| Mirai Guardian QI, auch Wikelo Special | Captor QD (Dampener) | 4,5 km | |
| Drake Cutlass Blue | Burke QD (Dampener) | 4 km | |
| Aegis Vanguard Sentinel | REP-VS EMP Generator | 900 m | Laden 26 s, Abklingen 40 s |
| Aegis Avenger Warlock | REP-8 EMP Generator | 750 m | Laden 20 s, Abklingen 22 s |
| Anvil Hawk | TroMag Burst Generator | 750 m | Laden 12 s, Abklingen 12 s |
| Aegis Sabre Raven | 2 × TroMag Burst Generator | 600 m | Laden 15 s, Abklingen 12 s |
| Tumbril Cyclone AA | TroMag Burst Generator | 400 m | Laden 12 s, Abklingen 6 s |

Wo es steht:

| Ansicht | Wo |
|---|---|
| Leitstand | eigener Reiter „Interdiction“ (bei Schiffen nur mit EMP heißt er „EMP“) mit vier Feldern: Gerät, Reichweite als Draufsicht, eigene Uhr, „Vor dem Auslösen“. Im Anlagenschema trägt der Abgang Q9 das Gerät |
| Klassik | Fenster „Interdiction und EMP“ in der Ansicht Kampf, an der Stelle der Raketen. Die Raketen blendest du unter Optionen, Fenster wieder ein |

- **Werte ab Werk** stammen aus den Spieldaten 5.0. Die Plätze dieser Geräte sind fest verbaut, nur die zwei EMP der
  Sabre Raven lassen sich umrüsten: Hast du dort etwas anderes eingebaut, stimmen die Werte nicht.
- **Die eigene Uhr** läuft nur im Dashboard. Tippe „Laden gestartet“, wenn du im Spiel lädst, „Ausgelöst“, wenn du
  auslöst, und „Abgeschaltet“, wenn du die Snare abschaltest. Laden, Entladen und Abklingen zählt sie selbst herunter.
  Der Dampener hat keine Ladezeit, seine Uhr zeigt nur, seit wann er läuft. Die Tasten senden nichts ans Spiel.
  Der Stand übersteht das Neuladen der Seite, ein anderes Schiff beginnt bei null.
- **Live vom Spiel** kommen nur Waffen-Energie, Quantumantrieb, Waffenruhezone und Flugmodus. Gewertet wird allein die
  Waffenruhezone: Dort lassen sich die Geräte nicht einsetzen. Ob sie an der Waffen-Energie oder am Flugmodus hängen,
  konnte ich nicht belegen, darum stehen diese Werte ohne Wertung da.
- **„Selbst prüfen“** heißt: Das meldet das Spiel nicht. Die Snare prüft 30 km um sich auf Waffenruhezonen, der
  Dampener 4 km; überschneidet sich das mit einer Zone, startet das Gerät nicht. Ein EMP trifft auch die eigene Staffel.
- **„Auto“ wechselt nicht** auf den Reiter Interdiction, weil das Spiel dafür keinen Modus meldet. Du wählst ihn selbst.
- **Nicht erfasst** sind Schiffe, in die du ein solches Gerät erst einbaust, und Punktverteidigung (PDC).

**Raketenwarnung.** Meldet das Spiel eine Rakete im Anflug, erscheint oben ein roter Balken (im Leitstand
eine Meldung in der Meldeliste), dazu ein roter Schein um den ganzen Bildschirm, mit dem Hinweis zur Abwehr und dem
Bestand an Decoy und Noise. Im Leitstand liegt der Hinweis als Karte unten rechts über dem Blatt. Hat eine Rakete
nur aufgeschaltet, bleibt es bei einem gelben Hinweis ohne Schein. Mit eingeschaltetem Warnton piept es dazu.
Welche Lenkart die Rakete hat, meldet das Spiel nicht, deshalb bleibt der Rat allgemein. Er richtet sich nach den
Täuschkörpern an Bord: Noise und Decoys nennt er nur, solange welche da sind, sonst bleibt das Ausweichen. Hat die
Rakete nur aufgeschaltet, heißt der Rat seit 5.15.2 „Täuschkörper bereithalten“ und „Auf Ausweichen vorbereiten“;
auswerfen nennt er erst im Anflug. Verstummt das Spiel mitten in einer Warnung, endet der Warnton nach drei Sekunden
ohne Daten, und nach zehn Sekunden nehmen alle Ansichten Banner, roten Schein und Warnleuchte zurück: Dann weiß
niemand mehr, ob die Rakete noch kommt. Meldet sich das Spiel wieder und sie kommt noch, beginnt die Warnung von vorn. Typ-79-C
zeigt den Rat im Banner und schreibt die Schritte in die Laufschrift, höchstens alle 20 Sekunden. Balken und Hinweis
blinken einmal je Sekunde. Abschalten: Optionen, Hinweise, „Abwehrhinweis bei Raketenwarnung“. In Typ-79-C nennt das
Banner dann nur noch den Bestand.

**Nachfrage nach der Landung.** Zwei Sekunden nach dem Aufsetzen fragen Klassik und Leitstand mit einer Karte, ob
Wartung ansteht, und nennen den Grund. Typ-79-C zeigt dieselbe Nachfrage seit 5.13 als gelbes Banner für acht Sekunden
und schreibt die Gründe in die Laufschrift, einmal je Landung, höchstens einmal je Minute und ohne Tasten. Die Anlässe
sind überall dieselben:

| Anlass | Schwelle |
|---|---|
| Reparatur | Rumpf unter 99,5 % |
| Tanken | Wasserstoff oder Quantum-Treibstoff unter 90 %, Wasserstoff nur bei laufendem Schiff (seit 5.21.1) |
| Nachladen | Täuschkörper unter dem Bestand ab Werk, ohne Schiffsdaten unter 5 Stück |
| Störungen | eine Warnleuchte steht auf Hinweis oder Störung |

Wo gefragt wird, stellst du ein (Optionen, Hinweise, „Nachfrage“):

| Einstellung | Wirkung |
|---|---|
| Nur in Waffenruhezonen (Vorgabe) | an Stationen, Raumhäfen und in Landezonen |
| Überall nach der Landung | auch in der Wildnis, wie in 5.1 |
| Aus | nie |

Ob ein Landeplatz Wartung anbietet, meldet das Spiel nicht. Es meldet aber, ob du in einer
Waffenruhezone bist, und dort gibt es Wartung fast immer. Das ist eine Näherung: an einem
Außenposten ohne Waffenruhe bleibt die Frage aus, auch wenn er Wartung hätte.

„mobiGlas öffnen“ öffnet das mobiGlas, dort buchst du die Wartung am Landeplatz. „Später“
schließt die Frage bis zur nächsten Landung (mindestens drei Sekunden in der Luft). Sind die
Triebwerke aus, bietet die Karte zusätzlich „Flugbereit“ an. Gefragt
wird im Pilotensitz, nicht als Schütze oder Mitflieger. Reparieren selbst bietet das Spiel
nicht als Aktion an.

**Vorflugcheck.** Seit 5.20 zeigen alle drei Ansichten am Boden Zeile für Zeile, ob das Schiff startklar ist, jede
Zeile mit Ampel. Der Vorflugcheck zeigt nur an: Er sendet nichts an das Spiel und löst nichts aus. Er ist ab Werk an.
Schalter, Grenzen und Soll gehören zum Profil und gelten damit in allen drei Ansichten.

| Zeile | Was dasteht | Gelb | Rot |
|---|---|---|---|
| Schilde | Stand in Prozent | bei 95 % oder weniger | bei 50 % oder weniger, und wenn die Schildgeneratoren aus sind |
| Rumpf | Stand in Prozent | bei 99 % oder weniger | bei 75 % oder weniger |
| Wasserstoff | Füllstand in Prozent, bei abgeschaltetem Schiff „unbekannt“ | bei 90 % oder weniger | bei 25 % oder weniger |
| Quantum | Füllstand in Prozent | bei 90 % oder weniger | bei 20 % oder weniger |
| Waffen | gemeldete Waffen gegen dein Soll, etwa „6 / 6“ | es sind mehr Waffen als im Soll | eine Waffe aus dem Soll fehlt |
| Decoys und Noise | Bestand gegen das Soll, etwa „14 / 48“ | unter dem Soll | bei einem Viertel des Solls oder weniger |
| Türen | „offen“ oder „geschlossen“ | offen | nie |
| Anlagen | „an“, oder was aus ist: Kraftwerk, Triebwerke, Kühlung | eine ist aus | nie |
| Warnleuchten | Störungen und Hinweise an Energie, Kühlung, Triebwerken, Waffen, Schildgeneratoren und Quantum-Antrieb | nie | eine Störung |

- **Wasserstoff** (seit 5.21.1): Sind Kraftwerk oder Triebwerke aus, meldet das Spiel einen fast leeren Tank, gleich
  was darin ist. Die Zeile steht dann ohne Farbe da und zählt nicht mit. Ein Wert unter 25 % muss außerdem drei
  Sekunden stehen, bis er zählt.
- **Soll:** Was an Waffen, Decoys und Noise an Bord sein soll, weiß das Spiel nicht. Du merkst es dir selbst: Steht
  das Schiff so da, wie du starten willst, tippst du „Soll merken“. Gemerkt werden die Waffen nach Art und Zahl und
  die Zahl der Decoys und Noise. Das Soll gilt je Schiff und Sitz, denn ein Turmsitz meldet andere Waffen als der
  Pilotensitz. Entspricht der Zustand dem Soll, steht dort „Soll gemerkt“. Ein vorhandenes Soll ersetzt erst der
  zweite Tipp innerhalb von dreieinhalb Sekunden („Soll ersetzen?“). Ein Profil behält 20 Soll-Zustände, danach
  weicht der älteste.
- **Ohne eigenes Soll** gilt für Decoys und Noise der Bestand ab Werk aus den Schiffsdaten („Soll ab Werk“). Das gilt
  auch, wenn du mit leeren Werfern „Soll merken“ tippst. Die Waffen bleiben ohne Wertung („6, kein Soll“). Kennt SC
  Cockpit zu einem Schiff keinen Bestand ab Werk, bleiben auch Decoys und Noise ohne Wertung.
- **Ohne Wertung** heißt: Die Zeile steht da, zählt aber nicht als offen. So steht es bei allem, was das Spiel nicht
  meldet oder wozu ein Soll fehlt, und bei einem Hinweis der Warnleuchten („Hinweis: Waffen“). Hinweise schaltet das
  Spiel auch ohne erkennbaren Grund, siehe „Meldungen der Waffen“. Eine Störung ist rot. Sind es mehr, als in die
  Zeile passen, steht der Rest als Zahl da: „Störung: Kühlung, Triebwerke, +2“. In Klassik und Leitstand nennt der
  Mauszeiger auf der Zeile alle.
- **Nicht allein die Farbe:** In Klassik und Leitstand ist Grün eine gefüllte Raute, Gelb eine leere Raute, Rot ein
  Kreuz und „ohne Wertung“ ein Strich. In Typ-79-C steht vor der Zeile „+“, „!“, „X“ oder „?“.
- **Klassik:** Das Fenster „Checkliste“ zeigt am Boden den Vorflugcheck statt der festen Liste „Vor dem Start“: oben
  „Vorflugcheck: 2 offen“ oder „Vorflugcheck: alles klar“, darunter die Zeilen, im Kopf des Fensters der Knopf „Soll
  merken“. Daneben steht, wogegen verglichen wird: „Soll vom 29.12.2026“, „Soll ab Werk“ oder „kein Soll gemerkt“.
  In einem schmalen Fenster weicht diese Angabe dem Knopf. Das Fenster ist in der Anordnung ab Werk ausgeblendet.
  Darum steht bei den Fluginstrumenten neben „Boden“ das neue Feld „Vorflugcheck“ mit „alles klar“ oder der Zahl der
  offenen Zeilen und ihren Namen, die roten zuerst. Ein Tipp auf das Feld blendet die Checkliste ein und wieder aus.
  Der Reiter „Turret“ hat das Fenster nicht.
- **Leitstand:** Das Feld „Checkliste“ im Blatt „Flug“ zeigt den Vorflugcheck. Im Blatt „Leitstand“ steht es am Boden
  an der Stelle des Felds „Quantum“. Eine Sekunde nach dem Aufsetzen wechselt das Blatt dorthin, eine Sekunde nach dem
  Abheben zurück. Neben dem Knopf „Soll merken“ hat die Angabe zum Soll dort keinen Platz.
- **Typ-79-C:** Der Vorflugcheck ist am Boden die erste Seite der Tafel mit den Schiffsdaten (Blätter „Lage“,
  „Bergbau“ und „Strahl“), die Schiffsdaten folgen als nächste Seite. Oben steht „Vorflugcheck“ und „2 offen“ oder
  „alles klar“, unten die Angabe zum Soll. Die Zeile „Soll merken, antippen“ merkt das Soll. Mit „Bedienung sperren“
  ist auch diese Zeile gesperrt.
- **Hinweis beim Abheben:** Hebst du im Pilotensitz ab, während eine Zeile rot ist, nennt eine Meldung einmal, welche.
  Klassik und Leitstand zeigen die Meldung „Vorflugcheck offen“, Typ-79-C ein gelbes Banner für sieben Sekunden und
  die Zeilen im Fernschreiber, mit eingeschalteten Tönen dazu den Hinweiston. Gewertet wird der letzte Stand am
  Boden. Der Hinweis kommt nur, wenn das Schiff vorher fünf Sekunden stand, höchstens einmal je Minute, und nicht,
  wenn das Spiel dazwischen länger als zehn Sekunden schwieg. Gelbe Zeilen lösen ihn nicht aus.
- **Einstellen** (Optionen, „Vorflugcheck“): den Vorflugcheck ganz ausschalten, den Hinweis beim Abheben ausschalten,
  jede Zeile einzeln abwählen, je Wert die Grenzen „gelb ab“ und „rot ab“ setzen und einzelne Soll-Zustände wieder
  vergessen. „Ab“ heißt: bei diesem Wert oder darunter, verglichen wird die ganze Zahl auf dem Schirm. Bei Decoys und
  Noise ist der Wert der Anteil am Soll in Prozent, abgerundet: Mit der Vorgabe 99 ist alles unter dem Soll gelb. Rot
  liegt nie über Gelb. „Grenzen zurücksetzen“ stellt die Vorgabe wieder her. Die Grenzen gelten nur für den
  Vorflugcheck. Ausgeschaltet oder ohne gewählte Zeile zeigt die Checkliste wieder „Vor dem Start“, das Feld bei den
  Fluginstrumenten fehlt, der Leitstand behält „Quantum“, und Typ-79-C zeigt gleich die Schiffsdaten.
- **Was der Vorflugcheck nicht weiß:** Raketenvorrat und Munition meldet das Spiel nicht. Waffen, Decoys und Noise
  meldet es nur an einem Platz mit Waffensteuerung. An einem anderen Platz steht dort „nicht gemeldet“, und „Soll
  merken“ fehlt. Die Türen meldet es als einen Zustand für das ganze Fahrzeug. Hinweise und Störungen der Triebwerke
  zählen nur im SCM-Modus, siehe „Meldungen der Triebwerke“. Mit dem echten Spiel ist der Vorflugcheck noch nicht
  geprüft: Ob das Spiel am Boden alle Waffen meldet und ob die Grenzen ab Werk passen, zeigt erst der Flug.

**Bildstörung bei Treffern.** Verliert der Rumpf auf einen Schlag 2 % oder mehr, ruckt das Bild kurz, in Typ-79-C
stört kurz das Bild der Röhre. Der Schalter ist unabhängig von den Animationen und heißt seit 5.13 in allen Ansichten
gleich (in Klassik und Leitstand hieß er „Ruckeln bei Treffern“):

| Ansicht | Schalter | Vorgabe |
|---|---|---|
| Klassik | Optionen, Animationen, „Bildstörung bei Treffern“ | ein. Aus, wenn in 5.1 die Animationen aus waren |
| Leitstand | Optionen, Animationen, „Bildstörung bei Treffern“ | ein |
| Typ-79-C | Optionen, Animationen, „Bildstörung bei Treffern“ | ein |

Verlangt dein System reduzierte Bewegung, ruckelt nichts. Der Schalter steht dann fest auf aus und sagt, warum.

Das Dashboard löst nie von selbst etwas aus, auch nicht bei einer Raketenwarnung oder nach der
Landung. Jede Aktion braucht einen Tastendruck von dir.

**AFK-Erinnerung.** Ab Werk aus. Eingeschaltet (Optionen, Hinweise) erscheint nach
8 Minuten ohne erkannte Eingabe eine Karte, auf Wunsch mit Ton; die Zeit ist einstellbar. „Einmal winken“
(zu Fuß) oder „Einmal pingen“ (im Schiff) sendet genau einen Befehl, und nur, wenn du tippst.

- Warum nicht automatisch: Die Lizenz der Telemetrie-Schnittstelle (`lizenzen/`, Abschnitt 4) erlaubt nur
  Befehle, die der Spieler bewusst auslöst, und verbietet Automatisierung und Bots.
- Lenken und Laufen sieht SC Cockpit nicht als Eingabe. Als Eingabe zählen Sitz, Modus, Fahrwerk, Licht und
  Boost. Die Karte kann also auch kommen, während du fliegst.
- Ob ein Gruß oder Ping aus dem Dashboard den AFK-Kick verhindert, ist nicht geprüft.

**Bergbau und Bergung ohne Energie.** Schaltest du in den Bergbau- oder Bergungsmodus und das Kraftwerk ist
noch aus, warnt das Dashboard rot mit „Energie aus“ und bietet „Energie einschalten“ an. Ist nur die Waffenenergie
aus, steht dort gelb „Waffenenergie aus“.

| Ansicht | Wo die Warnung steht |
|---|---|
| Klassik | oben im Fenster Bergbau oder Bergung, dazu einmal als Meldung |
| Leitstand | oben im Feld Bergbau oder Bergung, auf jedem Blatt im Feld „Modus“, dazu in der Meldeliste |

- Die Warnung zeigt nur an. Eingeschaltet wird erst, wenn du die Taste tippst: ein Tipp, ein Befehl.
- Mit eingeschalteten Tönen kommt beim abgeschalteten Kraftwerk ein Warnton.
- Abschalten: Optionen, Hinweise, „Warnung bei Bergbau und Bergung ohne Energie“.
- Ob Bergbaulaser und Bergungsköpfe im Spiel an der Waffenenergie hängen, konnte ich nicht belegen. Der gelbe
  Hinweis nennt deshalb nur den Zustand und rät zum Prüfen.

**Turret.** Sitzt du als Schütze oder steuerst einen Geschützturm, wechselt „Auto“ zur Ansicht „Turret“. Seit 5.19
zeigt sie von Haus aus die reduzierte Kampfansicht (siehe „Reduzierte Kampfansicht (Testfunktion)“): Schiff und
Schilde groß, daneben Rumpf, Waffen und Flugmodus, darunter die Reise mit „Ankunft in“, Ziel und „Reststrecke“.
Schaltest du die reduzierte Kampfansicht aus, steht dort die gewohnte Turret-Ansicht: die Reise mit Ziel,
Ankunftszeit und Reststrecke groß, dazu Schilde, Rumpf und Waffen. Täuschkörper, Warnpanel und der Zustand der
Komponenten fehlen in der gewohnten Turret-Ansicht bewusst.

Zwei Ausnahmen seit 5.6.1:

- Schaltest du an deinem Platz in den Bergbau- oder Bergungsmodus, zeigt „Auto“ Bergbau oder Bergung, auch wenn du
  als Schütze sitzt.
- Im Turm eines Bergbauschiffs (MOLE, zweiter Sitz der ROC-DS) zeigt „Auto“ immer Bergbau. Welchen Modus das Spiel
  dort meldet, weiß ich nicht sicher, deshalb entscheidet hier das Schiff. Bergungsschiffe wie die Reclaimer haben
  auch Geschütztürme: Dort bleibt es bei Turret, bis du in den Bergungsmodus schaltest.

**Bergbau.** Laser, Gestein, Ladung und eingebaute Module meldet das Spiel nicht. Fenster, Feld und Seite „Bergbau“
zeigen deshalb keine Werte, nur Tasten: Modul 1 bis 3, Laserart wechseln (Brechen oder Abbauen), Tempolimit langsamer
und schneller, „Flüchtige Fracht abwerfen“ mit Halten. Es stehen immer drei Modultasten da: Wie viele Module dein
Laser hat, weiß das Dashboard nicht, eine Taste ohne Modul bewirkt nichts. Ob das Spiel den Frachtabwurf auch von
einem Turm aus annimmt, konnte ich nicht prüfen.

**Meldungen der Triebwerke.** Im Quantensprung meldet das Spiel Störungen an den Triebwerken, obwohl nichts kaputt
ist. So kam es als Rückmeldung aus dem Spiel, den Grund kenne ich nicht. Hinweise und Störungen der Triebwerke zählen
deshalb nur im SCM-Modus. Im NAV-Modus und im Quantensprung bleiben Warnleuchte, Meldung, Protokoll, Checkliste und
die Nachfrage nach der Landung dazu still, auch noch drei Sekunden nach dem Umschalten. Eine Störung, die bleibt,
erscheint also, sobald du in den SCM-Modus schaltest. „Triebwerke aus“ steht immer da. Fahrzeuge ohne Flugmodus
zeigen die Meldungen wie bisher.

**Störung behoben.** Hat eine Ansicht eine rote Störung an Energie, Kühlung, Triebwerken, Waffen, Schildgeneratoren
oder Quantumantrieb gemeldet, sagt sie seit 5.22 auch, wenn sie vorbei ist: „Störung behoben: Schildgeneratoren“.
Klassik und Leitstand zeigen dafür eine Meldung und schreiben eine Zeile in die Liste der Schäden. Typ-79-C zeigt eine
schmale Zeile unter der Grafik, schreibt es in die Laufschrift und gibt bei eingeschalteten Tönen einen kurzen Ton.
- Die Entwarnung kommt, wenn das Spiel drei Sekunden lang keine Störung mehr meldet und die Anlage läuft. Eine
  abgeschaltete Anlage gilt nicht als behoben, die Meldung wartet dann. Triebwerke zählen nur im SCM-Modus.
- Steht die Leuchte noch auf Gelb, heißt es dazu „Ein Hinweis bleibt: Waffen“. Die Waffen meldet das Spiel oft gelb,
  obwohl sie bereit sind.
- Kommt dieselbe Störung binnen einer Minute wieder, muss die Anlage danach zwanzig Sekunden ruhig bleiben. So meldet
  eine flackernde Leuchte nicht im Wechsel. Aussteigen oder ein anderes Schiff löschen offene Entwarnungen.
- Zu gelben Hinweisen gibt es keine Entwarnung. Abschalten: Optionen, Hinweise, „Entwarnung, wenn eine Störung
  behoben ist“.

**Reise in ein anderes Sternsystem.** Fliegst du durch einen Sprungpunkt, etwa von Nyx nach Pyro, melden das seit 5.23
alle drei Ansichten: beim Einflug „Im Sprungtunnel“, nach der Ankunft „Nyx → Pyro“ und wie lange der Durchflug gedauert
hat. Wirft dich der Tunnel wieder hinaus, steht da „Durchflug gescheitert“.
- Im Tunnel zeigen Klassik, Leitstand und das Blatt „Quantum“ in Typ-79-C, wann du etwa herauskommst. In Typ-79-C und in
  Klassik mit der Animationsstufe „Voll“ drehen sich dabei die Sternstreifen. Mit „Bewegung reduzieren“ steht das Bild.
- Den Wechsel des Systems liest SC Cockpit aus dem Ort, den das Spiel meldet. Für den Tunnel gibt es kein Signal: Er
  wird daran erkannt, dass die G-Last auf rund 204 springt, das Tempo stehen bleibt und der Quantentreibstoff sinkt.
- Die Restzeit ist eine Schätzung nach rund 92 Sekunden je Durchflug, auf fünf Sekunden gerundet. Dauert es
  länger, steht da „Austritt steht bevor“. War der Einflug nicht zu sehen, etwa weil du SC Cockpit erst im Tunnel
  geöffnet hast, steht da „Dauer unbekannt“.
- Wachst du nach dem Tod in einem anderen System auf, kommt keine Meldung.
- Die G-Last aus dem Tunnel spürt niemand. Sie zählt nicht für G-Anzeige, Spitzenwert und die Kurve im Flugschreiber.
- Abschalten: Optionen, Hinweise, „Hinweis beim Wechsel des Sternsystems“. Die Anzeige im Tunnel und die Zeilen im
  Flugschreiber bleiben. Ansehen: Demo, Vorführen, „Sprungtunnel“ (dort auf 24 Sekunden gekürzt).

**Radar erfasst uns.** Die Leuchte RADR beschreibt das Spiel nur mit „Radar / sensors“. Bis 5.21.1 galt sie hier als
Zustand deines eigenen Radars, und es erschien „Störung: Radar“, obwohl am Schiff alles ging. Sehr wahrscheinlich heißt
sie etwas anderes: Ein fremdes Radar hat dich erfasst. Seit 5.21.2 steht sie so in allen drei Ansichten: Die Lampe
leuchtet gelb oder rot, wie das Spiel sie meldet, dazu kommt höchstens alle 20 Sekunden der Hinweis „Radar erfasst
uns“. Zum Zustand des Schiffs zählt sie nicht mehr.

- Am eigenen Spiel belegt ist diese Lesart noch nicht. Zwei andere Projekte haben die Leuchte unabhängig davon so
  gedeutet. Nachsehen lässt es sich mit einem Messprotokoll aus einem Kampf: Es schreibt jeden Wechsel der Leuchten mit.
- Eine eigene Meldung für ein defektes Radar kennt das Spiel nicht. Sollte die Leuchte doch auch das bedeuten, steht
  dann ebenfalls „Radar erfasst uns“ da. Hat das Radar keinen Strom, zeigen es die Anlagen weiter als „aus“.

**Meldungen der Waffen.** Das Spiel schaltet seine Warnleuchte WPN auch dann gelb, wenn alle Waffen bereit melden, im
Quantensprung wie im normalen Flug im SCM-Modus. So zeigen es zwei Bilder aus dem Spiel (F8C), den Grund kenne ich
nicht. Das Dashboard zeigt den Hinweis so, wie das Spiel ihn meldet. „Waffen prüfen“ heißt dann nur, dass im Cockpit
des Spiels die gelbe Leuchte an ist. Ob einer Waffe etwas fehlt, sagt die Waffenliste: Sie nennt zu jeder Waffe
„bereit“, „nicht bereit“ oder „ohne Strom“.

**Panzerung.** Neben dem Rumpf steht die Panzerung ab Werk aus den Spieldaten. Das ist nicht ihr aktueller
Zustand, den meldet das Spiel nicht. Auch die Kühlleistung meldet es nicht in Prozent, nur ob die Kühler
an sind und ob es eine Störung gibt.

**Draufsicht des Schiffs.** Das Spiel meldet vom Schiff nur den Namen seiner Klasse, keine Form. SC Cockpit bringt
deshalb seit 5.7 eigene, vereinfachte Umrisse mit: die Kontur von oben, Bug oben, dazu wenige Linien. Sie stehen hier:

| Ansicht | Wo |
|---|---|
| Leitstand | Blatt „Leitstand“: Riss mit Schildseiten und Rumpf. Blatt Kampf: Feld „Schild, Draufsicht“ mit dem Schiff im Ring der Schildflächen. Blatt Flug: „Türen und Luken“ |
| Klassik | „Schilde und Schäden“ mit den Bereichen der Anlagen, „Türen und Luken“ mit den Türmarken |

- **Eigene Umrisse haben** 232 der 343 Schiffe und Fahrzeuge, in 69 Zeichnungen: Aegis Avenger, Eclipse, Gladius,
  Hammerhead, Idris, Reclaimer, Redeemer, Retaliator, Sabre, Vanguard. Anvil Arrow, Asgard, C8 Pisces, Carrack,
  F7 Hornet Mk I und Mk II, F8 Lightning, Paladin, Terrapin, Valkyrie. Argo MOLE, RAFT. C.O. Mustang, Nomad.
  Crusader Ares, Hercules, Intrepid, Mercury Star Runner, Spirit. Drake Buccaneer, Caterpillar, Corsair, Cutlass,
  Cutter, Golem, Herald, Ironclad, Vulture. Gatac Syulen. Greycat ROC. MISC Fortune, Freelancer, Hull A, Hull C,
  Prospector, Reliant, Starfarer, Starlancer. Mirai Fury, Guardian, Razor. Origin 100er und 300er Reihe, 400i, 600i,
  890 Jump. RSI Apollo, Aurora Mk I und Mk II, Constellation Mk IV, Mantis, Meteor, Perseus, Polaris, Scorpius, Ursa,
  Zeus Mk II. Tumbril Cyclone.
- **Eine Zeichnung gilt für die ganze Baureihe**, also für alle Cutlass, alle Constellation Mk IV oder für C2, M2 und
  A2. Wo sich Varianten deutlich unterscheiden, gibt es zwei: Hornet Mk I und Mk II, Sabre und Sabre Firebird (auch
  für Peregrine und Raven), Freelancer und Freelancer MAX. Kleinere Unterschiede zeigt die Zeichnung nicht, etwa die
  Anbauten der Super Hornet oder der Mustang Gamma.
- **Alle anderen** zeigen wie bisher den allgemeinen Umriss. Im Leitstand steht dann „Umriss schematisch“ darunter
  statt „Umriss vereinfacht“. Das gilt auch für fünf Varianten, deren Form zu ihrer Baureihe nicht passt: ROC-DS,
  Golem OX, Fury LX, Fury MX und Constellation Mk V Centaurus.
- **Vereinfacht heißt:** von Hand nach Augenmaß gezeichnet, nicht maßgenau. Länge und Breite daneben stammen weiter
  aus den Schiffsdaten. Die Bereiche der Anlagen in „Schilde und Schäden“ liegen schematisch im Umriss, nicht dort,
  wo die Bauteile im Schiff sitzen.
- Bilder oder Modelle aus dem Spiel sind nicht enthalten. Die Zeichnungen sind eine Fan-Arbeit ohne Freigabe von
  Cloud Imperium, siehe `lizenzen\UMRISSE.txt`.

**Schaden am Schiffsbild.** Seit 5.14 zeigt die Draufsicht in allen drei Ansichten den Zustand des Schiffs, soweit das
Spiel ihn meldet, und eine Schätzung darüber hinaus:

| Was | Woher | Wie es aussieht |
|---|---|---|
| Sieben Anlagen: Radar, Schildgenerator, Kraftwerk, Kühlung, Waffen, Quantum-Antrieb, Triebwerke | Warnleuchten des Spiels | Bereich im Umriss gefüllt: orange bei einem Hinweis, rot bei einer Störung. Er blinkt, wenn die Leuchte im Spiel blinkt. Eine abgeschaltete Anlage hat in Leitstand und Typ-79-C einen gestrichelten Rand. Das Radar kennt seit 5.21.2 nur „ein“ und „aus“, siehe „Radar erfasst uns“ |
| Rumpf als Ganzes | Wert des Spiels für das ganze Schiff | Rand des Umrisses: in Klassik und Leitstand orange unter 50 und rot unter 25 Prozent, in Typ-79-C unter 60 und unter 35 Prozent. In der Klassik dazu Risse |
| Trefferseite: Bug, Heck, links, rechts | geschätzt | Seite schraffiert: orange, wenn sie ein Zehntel ihres Anteils am Rumpf verloren hat, rot ab der Hälfte. Darunter steht „Trefferseite geschätzt“ |

- **Warum geschätzt:** Das Spiel färbt in seinem eigenen Hologramm einzelne Teile wie Flügel oder Bug. Diese Angaben
  gibt es nicht heraus, auch nicht die Richtung eines Treffers oder den Stand der Panzerung. Gemeldet werden der Rumpf
  als eine Zahl und der Schild je Fläche.
- **Die Regel:** Sinkt der Rumpf, zählt der Verlust zu den Schildflächen, die in den letzten anderthalb Sekunden
  gefallen sind (je stärker der Fall, desto mehr) oder leer sind. Meldet das Spiel den Fall des Schilds erst kurz nach
  dem Rumpf, wartet der Verlust eine halbe Sekunde darauf. Gibt es keinen Hinweis, etwa bei einem Zusammenstoß, bei
  unverändertem Schild oder wenn alle Flächen leer sind, bleibt der Verlust ohne Seite: Dann zeigt ihn nur der Rand.
- **Zwei, eine oder vier Flächen:** Ein Schiff mit vier Schildflächen zeigt vier Seiten, eines mit zwei die vordere
  und die hintere Hälfte. Bei einer Fläche rundum gibt es keine Seite.
- **Reparatur:** Steigt der Rumpf wieder, schrumpfen alle Seiten im selben Verhältnis. Bei 100 Prozent ist das Bild
  wieder frei.
- **Was sich das Gerät merkt:** Die Seiten gelten je Gerät und je Schiffsklasse. Sie überstehen das Neuladen der
  Seite, den Wechsel der Ansicht und das Aus- und Einsteigen, solange der Browser offen bleibt. Was in der
  Zwischenzeit am Rumpf geschah, zählt ohne Seite. Ein Tablet, das erst nach dem Treffer dazukommt, zeigt deshalb
  weniger als eines, das dabei war.
- **Wo es danebenliegen kann:** wenn Geschosse den Schild durchschlagen, ohne ihn zu senken, oder wenn das Spiel
  Schild und Rumpf zeitlich weit auseinander meldet. Mit dem echten Spiel ist die Regel noch nicht geprüft.
- **Abschalten:** Optionen, Darstellung, „Schaden am Schiffsbild“. „Nur Anlagen“ zeigt allein, was das Spiel meldet.
  „Aus“ lässt das Schiffsbild neutral; Zahlen, Schildring und die Liste der Anlagen bleiben.
- Die Bereiche der Anlagen liegen schematisch im Umriss, nicht dort, wo die Bauteile im Schiff sitzen.

**Reduzierte Kampfansicht (Testfunktion).** Seit 5.17 gibt es für die Reiter „Kampf“ und „Turret“ eine zweite Fassung
mit wenigen großen Werten, die sich im Gefecht mit einem kurzen Blick lesen lassen. Seit 5.19 ist sie ab Werk an,
auch für bestehende Profile. Zur gewohnten Ansicht schaltest du im Menü zurück: Optionen, „Testfunktionen“,
„Reduzierte Kampfansicht“ ausschalten. Der Schalter gehört zum Profil und gilt damit in allen drei Ansichten.
Ausgeschaltet steht alles wieder wie vor 5.17. Wer den Schalter in 5.17 oder 5.18 schon benutzt hat, behält seine
Wahl.

- **Was sie zeigt:** Das Schiff steht mit seinem Schildring groß in der Mitte, an jeder Schildfläche ihr Stand als
  große Zahl. Daneben stehen wenige große Werte: der Rumpf mit seiner Veränderung über die letzten zehn Sekunden
  („−16 % in 10 s“ oder „Stabil“), der Schild gesamt (in Leitstand und Typ-79-C mit der schwächsten Seite), „Waffen
  bereit“ (wie viele der gemeldeten Waffen bereit melden), Flugmodus, in Kampf Decoys und Noise, in Turret
  stattdessen die Reise, und der Boost als Balken. Dazu kommen die Warnleuchten, die das Spiel gerade als Hinweis
  oder Störung meldet. Im Leitstand stehen sie wie immer links in der Meldung. Der Raketenwarner steht klein
  daneben. Die Raketenwarnung selbst bleibt, wie sie ist.
  Schweigt das Spiel länger als zehn Sekunden, ist eine Raketenwarnung zurückgenommen (seit 5.15.2). Entwarnung gibt
  die Anzeige dann nicht: Der Raketenwarner sagt „Keine Daten“ statt „Keine Bedrohung“, und wo keine Warnleuchte zu
  nennen ist, steht ebenfalls „Keine Daten“.
- **Turret:** Wo Kampf Decoys und Noise zeigt, steht in Turret seit 5.19 die Reise: „Ankunft in“ mit dem Ziel
  darunter und „Reststrecke“, darunter beim Ausrichten und im Sprung der Zustand des Antriebs. So sieht am Geschütz
  jeder wie in der gewohnten Turret-Ansicht, wohin der Sprung geht und wie lange er noch dauert. Ankunft und
  Reststrecke meldet das Spiel nur im Sprung, das Ziel beim Ausrichten und im Sprung und nur, wenn es einen Namen
  hat. Sonst steht dort „—“ und ohne Sprung „kein Ziel“. Diese beiden Felder färbt keine Grenze.
- **Typ-79-C:** Kampf und Turret haben dann ein zusätzliches erstes Blatt „Übersicht“. Das gewohnte Blatt („Waffen“
  oder „Turm“) bleibt als zweites: Ein zweiter Tipp auf den Reiter oder die Blattmarke wechselt dorthin. Solange die
  Übersicht gezeigt wird, steht der kleine Raketenwarner im Fenster „Schiff“, wo sonst das Schiffsbild steht. Das
  Schiff ist so nur einmal auf dem Schirm. Oben am Blatt steht eine Zeile mit der Bewaffnung ab Werk. Auf ihr liegt bei
  einer Raketenwarnung der große Banner, sodass er keinen der großen Werte verdeckt.
- **Leitstand:** Das Anlagenschema bleibt links. Rechts stehen die Felder „Schild“ mit der großen Draufsicht,
  „Kampfwerte“, „Raketenabwehr“ und „Boost“.
- **Klassik:** Kampf und Turret haben dann eine eigene Anordnung: „Schilde und Schäden“ groß, daneben
  „Raketenabwehr“ und das neue Fenster „Kampfwerte“. Alle anderen Fenster sind dort anfangs aus und lassen sich in
  den Optionen unter „Fenster“ einblenden. Auswahl und Anordnung merkt sich das Profil getrennt von der gewohnten, die
  unberührt bleibt. Meldungen erscheinen in der freien Ecke des großen Fensters statt über der Bildmitte. Auf einem
  kleinen Bildschirm wie dem Handy stehen die drei Fenster untereinander, „Schilde und Schäden“ in gewohnter Größe.
- **Warnschwellen:** Eingeschaltet zeigen die Optionen fünf Zeilen mit je zwei Grenzen. Ein Wert wird gelb, sobald er
  auf die erste Grenze fällt, und rot ab der zweiten:

  | Wert | gelb ab | rot ab |
  |---|---|---|
  | Schild je Seite, auch „Schild gesamt“ | 40 % | 15 % |
  | Rumpf | 80 % | 40 % |
  | Decoys | 12 | 5 |
  | Noise | 2 | 0 |
  | Boost | 35 % | 15 % |

  „Ab“ heißt: bei diesem Wert oder darunter. Verglichen wird die ganze Zahl, die auf dem Schirm steht. Rot liegt nie
  über Gelb: Schiebst du eine Grenze über die andere, rückt die andere mit. „Grenzen zurücksetzen“ stellt die Vorgabe
  wieder her. Die Grenzen färben nur die reduzierte Kampfansicht. Alle anderen Fenster und Blätter behalten ihre festen
  Grenzen. Am Balken des Boosts zeigen zwei Marken, wo die Grenzen liegen. Decoys und Noise stehen nur in Kampf: In
  Turret wirken ihre Grenzen deshalb nicht.
- **Nicht allein die Farbe:** Ein gelbes Feld hat zusätzlich ein kleines gefülltes Quadrat in der Ecke, ein rotes
  einen dickeren Rahmen und ein Quadrat, das etwa einmal je Sekunde blinkt. Die Zahl selbst steht still. An den
  Schildflächen ist die Zahl im Leitstand dann farbig hinterlegt, in Typ-79-C steht ein Quadrat neben dem Namen der
  Seite, und in der Klassik zeigt der Ring den Stand wie gewohnt in Segmenten.
- **Was keine Grenze färbt:** „Waffen bereit“. Wie das Spiel „bereit“ bei Hitze oder leerem Kondensator meldet, ist am
  echten Spiel noch nicht beobachtet. Der Flugmodus wird nur gelb, solange der NAV-Modus noch spult.
- **Warum Testfunktion:** Anordnung und Grenzen ab Werk sind am echten Spiel noch nicht erprobt. Das gilt auch,
  seit sie mit 5.19 die Vorgabe ist. Die Funktion kann sich mit einer späteren Version ändern oder wieder entfallen.
  Sie bringt keine neuen Töne mit, und wie jede Ansicht sendet sie von sich aus nichts an das Spiel.


## Flugschreiber

Seit 5.21 hält SC Cockpit die letzten Minuten deiner eigenen Flugdaten fest: je Sekunde einen Messpunkt, dazu eine
Liste der Ereignisse mit Uhrzeit. Nach einem Tod zeigt er, was davor geschah. Er läuft in allen drei Ansichten gleich
und zeichnet immer mit, auch wenn sein Fenster zu ist.

**Öffnen.** Der Knopf steht in jeder Ansicht bei den Knöpfen für Optionen und Sperre:

| Ansicht | Knopf |
|---|---|
| Klassik | „Flugschreiber“ in der Kopfzeile, links neben „Optionen“. Auf einem großen Bildschirm im Hochformat und in kleinen Fenstern im Querformat (Tablet, Handy quer) zeigt der Knopf nur sein Symbol, die Kurve |
| Leitstand | das Symbol mit der Kurve rechts in der Reiterleiste, links neben der Sperre |
| Typ-79-C | das Feld „Flug Schreiber“ im Fenster „Konto und Netz“, links neben „Sperre“ |

Dazu in jeder Ansicht: Optionen, „Flugschreiber“, „Flugschreiber öffnen“. „Schließen“, Esc oder ein Tipp neben das
Fenster schließt es wieder. Der Knopf zeigt nur an und sendet nichts an das Spiel, darum geht er auch mit Sperre.

**Das Fenster.** Links steht die Liste der Ereignisse mit Uhrzeit, das neueste unten: Warnungen gelb, Gefahr rot.
Rechts daneben stehen 13 Kurven über die gewählte Dauer, vor jeder ihr Name und ihr letzter Wert: Tempo, Boost,
G-Last, Höhe, Rumpf, Schild (gestrichelt dazu die schwächste Schildfläche), eigenes Feuer, Waffen bereit,
Gegenmaßnahmen (Decoys, gestrichelt Noise), Anlagen mit Strom, Gesundheit, Server-FPS und Ping. Über den Kurven hat
jedes Ereignis eine Marke an seinem Zeitpunkt: einen Strich für einen Hinweis, ein gelbes Dreieck für eine Warnung,
eine rote Raute für Gefahr. Auf einem schmalen Bildschirm stehen Liste und Kurven untereinander.

- **Zeiger:** Ein Tipp auf ein Ereignis oder in die Kurven hält diesen Augenblick fest. Die Werte vor den Kurven
  zeigen dann den Stand von damals, darüber steht die Uhrzeit. Mit der Maus reicht es, über die Kurven zu fahren.
  „Zeiger lösen“ zeigt wieder den letzten Stand, bei der Aufnahme bis zum Tod den letzten davor.
- **Warnband:** Ist eine Rakete im Anflug, während das Fenster offen ist, steht das oben im Fenster.
- **Keine Daten:** Schweigt das Spiel länger als zehn Sekunden, steht oben im Fenster „Keine Daten“, und die Unterzeile
  nennt, seit wann. Das gilt auch mitten in einer Raketenwarnung: Das Warnband verschwindet dann nicht einfach, denn
  Entwarnung gibt nur das Spiel. Meldet es sich wieder, steht die Lücke in der Liste („Lücke in der Aufzeichnung: 16 s“). Zeigt
  das Fenster gerade die Aufnahme bis zum Tod, nennt das Band die Dauer selbst („Keine Daten seit 12 s“): Gemeint
  ist das Spiel in diesem Augenblick, nicht die Aufnahme.
- **Lücken:** Wo das Spiel einen Wert nicht meldet (zu Fuß, im Menü), hat die Kurve eine Lücke. Im Quantensprung
  bleibt das Tempo aus der Kurve, es würde alles andere flach drücken. G-Last und eigenes Feuer zeigen die Spitze
  jeder Sekunde, alles andere den Stand am Ende der Sekunde.
- **Verdecktes Fenster:** Seit 5.21.2 zeichnet er auch auf, wenn das Spiel oder ein anderes Fenster über dem Cockpit
  liegt. Bis dahin fehlte diese Zeit. Hält der Browser die Seite ganz an (manche tun das nach einigen Minuten, um
  Strom zu sparen), bleibt eine Lücke, und so steht sie in der Liste.

**Was in der Liste steht.** Raketen (erfasst, im Anflug, Entwarnung), „Radar erfasst uns“, Trefferwarnung und Annäherungswarnung,
Rumpftreffer mit Verlust und Rest, Reparatur, Schildflächen unter 30 % und zusammengebrochen, Störungen der Anlagen,
Waffen nicht bereit und wieder bereit, ausgeworfene Decoys und Noise, Kraftwerk und Triebwerke aus und ein, Flugmodus,
Quantensprung mit Ziel, Ende oder Abbruch, Sprungtunnel und Wechsel des Sternsystems (seit 5.23), Landen und Abheben, Wasserstoff unter 20 %, Quantentreibstoff unter 15 %,
Verletzungen, Blutsauerstoff, Server-FPS unter 8, Ping über 250 ms, Einsteigen und Aussteigen, „Kampfunfähig“,
„Gestorben“ und das Erscheinen im Universum. Fehlen die Daten länger als zehn Sekunden, steht auch das da. Was in
Salven kommt, wächst zu einer Zeile zusammen, etwa „Trefferwarnung, 4-mal“.

- Von den Warnleuchten der Anlagen zählen nur die roten Störungen. Die gelben Hinweise setzt das Spiel nach bisheriger
  Beobachtung auch, wenn nichts fehlt, etwa bei den Waffen. Sie stehen darum nicht in der Liste.
- „Radar erfasst uns“ ist keine Störung: So liest SC Cockpit seit 5.21.2 die Leuchte RADR, siehe „Radar erfasst
  uns“. Mehrere Male mit höchstens zwanzig Sekunden dazwischen sind eine Zeile („Radar erfasst uns, 3-mal“).
- Im NAV-Modus zählen nicht bereite Waffen nicht: Dort meldet das Spiel sie so, ohne dass etwas fehlt (seit 5.22).
- Eine Anlage, die gerade einschaltet, leuchtet im Spiel erst rot, das Schild bis zu sieben Sekunden. Sie gilt so lange
  als „aus“, höchstens fünfzehn Sekunden und nicht nach einem Treffer (seit 5.22, in allen Ansichten).
- Beim Umschalten der Energie leuchten Anlagen kurz rot. Eine Störung steht darum erst in der
  Liste, wenn sie fünf Sekunden anhält, dann mit der Uhrzeit ihres Beginns. Nach einem Treffer oder Rumpfverlust in
  den letzten zehn Sekunden steht sie sofort da (seit 5.21.1).
- Der Wasserstoff zählt nur, wenn Kraftwerk und Triebwerke laufen und der Wert drei Sekunden unten bleibt: Mit
  abgeschaltetem Schiff meldet das Spiel einen fast leeren Tank, gleich was darin ist (seit 5.21.1).
- „Gegenmaßnahmen aufgefüllt“ vergleicht mit dem Bestand fünf Sekunden nach dem Einsteigen: So lange zählt das Spiel
  ihn erst hoch (seit 5.21.1).
- In der Liste steht nur, was das Spiel über dein eigenes Schiff und deine eigene Figur meldet. Wer auf dich
  geschossen hat, womit und von wo, meldet das Spiel nicht.

**Nach dem Tod.** Stirbt deine Figur, bleibt der Stand bis zum Tod als eigene Aufnahme liegen. Der Knopf bekommt
sofort eine Marke, und sobald die Todesszene der Ansicht vorbei ist, blendet sich das Fenster von selbst mit dieser
Aufnahme ein: in der Unterzeile „Bis zum Tod um …“ mit Schiff und Ort, in der Liste der Abstand jedes Ereignisses zum
Tod, als letzte Zeile „Gestorben“.

- Abschalten: der Schalter „Nach dem Tod einblenden“ unten im Fenster oder in den Optionen unter „Flugschreiber“. Die
  Marke am Knopf steht dann, bis du die Aufnahme angesehen hast.
- Fasst du das eingeblendete Fenster nicht an, schließt es sich von selbst, sobald deine Figur nach dem Aufwachen
  wieder in einem Fahrzeug sitzt.
- Sind gerade die Optionen oder ein anderes Fenster offen, blendet sich nichts ein. Es bleibt bei der Marke.
- In Typ-79-C bleibt der Schirm nach der Todesszene dunkel, bis das Spiel wieder Leben meldet, und schaltet dann neu
  ein. Das eingeblendete Fenster steht in dieser Zeit über dem dunklen Schirm. Auf dem Schirm selbst ist so lange
  nichts zu treffen, auch der Knopf des Flugschreibers nicht: Über die Optionen (Taste M) geht es trotzdem.
- „Laufend“ und „Letzter Tod“ oben im Fenster wechseln zwischen der laufenden Aufzeichnung und der Aufnahme. Die
  Aufnahme bleibt bis zum nächsten Tod liegen, höchstens eine Stunde.

**Dauer.** Optionen, „Flugschreiber“: 1 Minute, 5 Minuten (ab Werk) oder 10 Minuten. Was älter ist, fällt heraus. Die
Wahl steht im Profil und gilt in allen Ansichten.

**Speichern.** „Bericht speichern“ legt eine HTML-Datei ab: die Kurven als Bild, die Ereignisse und alle Messwerte
als Tabellen. Sie enthält keine Skripte und lädt nichts nach, jeder Browser öffnet sie. „Bild speichern“ legt die
Kurven mit den Ereignissen als PNG ab, 1600 Punkte breit. Beides läuft über den Download deines Browsers und landet
in dessen Download-Ordner, der Dateiname nennt Datum und Uhrzeit. In den Dateien steht dein Schiff, bei einer Aufnahme
bis zum Tod auch der Ort, aber nicht der Name deiner Figur. Gespeicherte Dateien lassen sich im Cockpit nicht wieder
öffnen.

**Wo die Aufzeichnung bleibt.** Im Sitzungsspeicher des Browsers auf dem Gerät, das die Ansicht zeigt. Darum
übersteht sie das Neuladen und den Wechsel der Ansicht. Sie endet, wenn du den Browser-Tab oder das Fenster mit dem
Cockpit schließt, und sofort mit „Aufzeichnung leeren“ in den Optionen. Holt der Browser einen geschlossenen Tab
zurück, kann er auch diesen Speicher zurückbringen: Dann gilt weiter, dass nichts älter wird als die gewählte Dauer
und die Aufnahme bis zum Tod nicht älter als eine Stunde. Das Programm selbst speichert nichts davon, und nichts
davon geht ins Netz. Jedes Gerät zeichnet für sich auf: Ein Tablet, das später dazukommt, beginnt neu. Beispieldaten
der Demo merkt er sich nicht über das Neuladen hinaus.

**Der kleine Flugschreiber** in Klassik (Fenster „Flugschreiber“) und im Leitstand (Blatt Quantum) zeigt weiter vier
Kurven: Tempo, Höhe, G-Last und Rumpf, seit 5.21 über die ganze gewählte Dauer. Ein Tipp darauf öffnet das große
Fenster.

Mit dem echten Spiel lief der Flugschreiber am 30.12.2026 zum ersten Mal: Aufzeichnung und Aufnahme bis zum Tod
stimmen. Treffer im Gefecht sind dort noch nicht vorgekommen: siehe „Stand der Prüfung“.


## Optionen

Seit 5.13 haben alle drei Ansichten dasselbe Menü: eine Leiste am rechten Rand, die Anzeige bleibt daneben sichtbar.
In der klassischen Ansicht öffnet sie der Knopf „Optionen“, im Leitstand der Knopf mit den drei Strichen, in Typ-79-C
das Feld „Menü“ im Fenster „Konto und Netz“ oder die Taste M. Esc schließt sie, in Typ-79-C auch ein zweites M. Oben
steht eine Sprungleiste mit allen Abschnitten: Ein Tipp springt hin. Jede Änderung gilt sofort.

| Abschnitt | Inhalt |
|---|---|
| Profil | wählen, umbenennen, kopieren, „Dieses Profil zurücksetzen“ |
| Sprache | Automatisch, Deutsch oder English |
| Ansicht | Typ-79-C, Leitstand oder Klassik, dazu „Beim Start nach der Ansicht fragen“ |
| Fenster, Anordnung, Automatischer Wechsel | nur Klassik und Leitstand, siehe dort |
| Darstellung | Farbe (Klassik) oder Farbschema, Güte der Grafik, Auflösung und Kantenglättung (Typ-79-C), dann Bildrate, „Sparsam einstellen“, „Schaden am Schiffsbild“ (Aus, Nur Anlagen, Anlagen und Trefferseite), Töne und „Vollbild umschalten“ |
| Animationen | Klassik und Leitstand: Stufe Aus, Dezent oder Voll. Typ-79-C: „Bewegung reduzieren“ und „Krisseln des Bildschirms“. Alle: „Puls-Animation“ und „Bildstörung bei Treffern“ |
| Bedienung | „Reiter schalten auch das Schiff um“, „Bedienung sperren“ |
| Hinweise | Abwehrhinweis bei Raketenwarnung, Warnung bei Bergbau und Bergung ohne Energie, Warnung bei abgebrochenem Quantensprung, Hinweis, wenn der NAV-Modus nicht bereit wird, „Entwarnung, wenn eine Störung behoben ist“ (siehe „Störung behoben“), „Hinweis beim Wechsel des Sternsystems“ (siehe „Reise in ein anderes Sternsystem“), Nachfrage „Gelandet. Wartung?“ (nur in Waffenruhezonen, überall oder aus), AFK-Erinnerung |
| Vorflugcheck | „Vorflugcheck am Boden“ (ab Werk an), „Hinweis beim Abheben mit roter Zeile“, je Zeile ein Schalter, je Wert die Grenzen „gelb ab“ und „rot ab“ mit „Grenzen zurücksetzen“, dazu die Liste „Gemerktes Soll“ mit „Dieses Soll vergessen“. Siehe „Vorflugcheck“ |
| Flugschreiber | „Flugschreiber öffnen“, Dauer der Aufzeichnung (1, 5 oder 10 Minuten), „Nach dem Tod einblenden“, „Aufzeichnung leeren“, siehe „Flugschreiber“ |
| Testfunktionen | neu und am echten Spiel noch nicht erprobt: „Reduzierte Kampfansicht“ (seit 5.19 ab Werk an; ausgeschaltet zeigen Kampf und Turret die gewohnte Ansicht) und, solange sie an ist, ihre Warnschwellen (je Wert „gelb ab“ und „rot ab“, dazu „Grenzen zurücksetzen“). Siehe „Reduzierte Kampfansicht (Testfunktion)“ |
| Verbindung und Demo | Zustand der Verbindung in einem Satz, am PC die Passphrase von Hand, „Demo-Daten zeigen“ und in der Demo das Vorführen von Tod, Raketenwarnung, einem Treffer von der Seite, einem Flug durch den Sprungtunnel und einem Schiff mit Interdiction |
| Programm, Discord, Updates | nur am PC: Netzmodus (mit Warnung, die du bestätigst), Vollbild, Dashboard beim Programmstart öffnen, Aktionen, „Game.log des Spiels auswerten“, Monitor, Tablet verbinden, Diagnose, Messprotokoll, wie die Zugangsdaten abgelegt sind, „Einrichtung öffnen“, dazu „Discord einrichten“ und die Updates |
| Info | Version, Stand der Spieldaten, Schriften und Lizenzen |

Gut zu wissen:

- **Bildrate** heißt in Klassik und Leitstand, wie oft die Ansicht neue Daten holt und zeichnet (5, 10 oder 20-mal je
  Sekunde), in Typ-79-C, wie oft die Grafik ein Bild rechnet (15, 20 oder 30-mal). Darunter steht in der Zeile
  „Gerade: …“, was im Augenblick wirklich entsteht.
- **„Sparsam einstellen“** stellt alles auf die sparsamste Fassung und nennt, was sich geändert hat. Klassik und
  Leitstand: Animationen aus, Bildrate 5. Typ-79-C: Güte „Sparsam“, Auflösung höchstens Full HD, Kantenglättung aus,
  Bildrate 15, „Bewegung reduzieren“ an, Krisseln aus, Puls-Animation aus. „Rückgängig“ stellt den Stand davor wieder
  her, solange die Seite offen ist.
- **„Puls-Animation“** (ab Werk an): In Klassik und Leitstand schlägt das Herz neben dem Puls, und zwar nur in der
  Stufe „Voll“. In Typ-79-C läuft die Herzlinie im Fenster „Pilot“. Ausgeschaltet steht dort „Herzlinie aus“. Der Puls
  als Zahl bleibt in jedem Fall.
- **„Bedienung sperren“**: Tasten senden nichts an das Spiel, die Reiter bleiben frei. Die Knöpfe „Sperre“ im Kopf der
  Seite und auf dem Schirm von Typ-79-C gibt es weiter.
- **„Demo-Daten zeigen“** lädt in Klassik und Leitstand die Seite neu, in Typ-79-C nicht. Läuft das Programm selbst im
  Demo-Modus, steht der Schalter fest auf an.
- **„Netzmodus“** (seit 5.15.0 mit Warnung): Ein Tipp auf den Schalter zeigt zuerst die Warnung, dass der Netzmodus
  unverschlüsselt überträgt. Eingeschaltet wird erst mit „Verstanden, einschalten“. Ausschalten geht ohne Frage.
  Siehe „Tablet und Handy“.
- **„Game.log des Spiels auswerten“** (seit 5.15.0, ab Werk aus): Eingeschaltet liest SC Cockpit das Protokoll des
  Spiels mit, für Ausrüstung und Verletzungen unter „Zu Fuß“, Käufe und Verkäufe im Kassenbuch, neue Blueprints und
  zerstörte Schiffe. Ausgeschaltet öffnet es weder die `Game.log` noch die älteren Protokolle des Spiels, auch nicht
  für „Diagnose speichern“. Der Schalter wirkt sofort, ohne Neustart. Wer von einer älteren Version kommt, behält
  seine Einstellung: Dort war das Mitlesen an.
- **„Einrichtung öffnen“** zeigt die Einrichtung vom ersten Start noch einmal, mit deinen jetzigen Einstellungen.
  „Schließen“ führt zurück in die Ansicht.


## Bedienung: klassische Ansicht

Aufbau und Bedienung sind wie in Version 4: oben die Ansichtsleiste mit „Auto“, darunter die
Fenster der jeweiligen Ansicht. Knöpfe mit „halten“ lösen erst nach dem Halten aus, „Sperre“
oben rechts schaltet alle Knöpfe ab. Doppelklick auf eine freie Stelle schaltet das Vollbild um.

**Die Figur unter „Zu Fuß“** ist seit 5.11 ein Hologramm: ein Mensch im Kampfanzug von vorn, in der gewählten Farbe,
auf einem runden Leuchtsockel. Sie ist ein flaches Bild und dreht sich nicht. Die Beschriftungen zeigen auf Kopf, Torso,
Arme und Beine. Ein verletztes Körperteil färbt sich gelb (leicht), orange (mittel) oder rot (schwer), ein schwer
verletztes blinkt dazu. Ein Körperteil ohne Rüstung ist matter gezeichnet. Verletzungen und Rüstung liest SC Cockpit
aus der `Game.log`, wenn „Game.log des Spiels auswerten“ eingeschaltet ist (Optionen, „Programm“; seit 5.15.0 ab Werk
aus). Sonst sagt das Feld, dass das Mitlesen ausgeschaltet ist. Mit der Animationsstufe „Voll“ wandert ein Lichtband durch die Figur, sonst steht sie still. Der
Leitstand zeigt dieselbe Figur in seinen Farben, Typ-79-C im gewählten Farbschema. Woher die Zeichnung stammt, steht
unter „Lizenzen“.

Die Optionen sind in allen Ansichten dieselben, siehe „Optionen“. Nur die klassische Ansicht und der Leitstand haben:

- **Fenster**: je Ansicht ein- und ausblenden. Ausgeblendete Fenster geben ihren Platz frei.
- **Anordnung**: „Fenster verschieben“ startet den Bearbeiten-Modus. Dort ziehst du ein Fenster an eine andere Stelle
  und änderst an der Ecke unten rechts seine Größe. „Automatisch anordnen“ und „Alles zurücksetzen“ stellen die
  Vorgabe wieder her. Im Leitstand sind die Blätter fest: Dort erklären diese beiden Abschnitte nur, warum.
- **Automatischer Wechsel**: welche Ansichten „Auto“ von selbst wählen darf. Ob ein Tipp auf einen Reiter auch das
  Schiff umschaltet, steht seit 5.13 unter „Bedienung“.
- **Darstellung**: die Farbe (nur Klassik) und „Blatt immer ganz zeigen“ (nur Leitstand). Unter **Animationen** die
  Stufe Aus, Dezent oder Voll, siehe „Animationen und Leistung“.

Vollbild verlassen: F11. Fenster schließen: Alt+F4. Ein neu gewählter Monitor gilt ab dem
nächsten Öffnen: Fenster schließen, dann links auf das Symbol im Infobereich klicken. Läuft das
Dashboard nicht im Vollbild, öffnet es sich dort und so groß, wie du es zuletzt hattest.

Gegenüber Version 4 geändert, nach den Rückmeldungen der Tester:

- Zu Fuß: Charakter, Rüstung und getragene Waffen stehen in einem Fenster. Die Figur ist neu
  gezeichnet. Eine eigene Fensteranordnung für „Zu Fuß“ aus Version 4 wird deshalb einmalig
  verworfen, alle anderen Anordnungen bleiben.
- Waffen: Klarnamen statt `BEHR_LaserCannon_S2_…`. Alpha und DPS stehen nur da, wenn die
  Werte bekannt sind.
- Bergbau: Frachtraum, Tempo, Radarhöhe und Wasserstoff sind weg. Seit 5.6.1 stehen dort nur noch
  Tasten, immer drei für die Module (siehe „Bergbau“ weiter oben).
- Scanner: „Ping“, „Ping geladen (2 s)“ und „Ziel scannen“ statt „Ping halten“.
- Server: `EUW1B-100` statt `pub_euw1b_13459838_100`, „Server-Ruckler“ statt „Hänger“, keine
  Kachel „Spieler“.
- Kompass: nur nahe einem Planeten. Im freien Raum ist er ausgeblendet.


## Bedienung: Leitstand

Der Leitstand hat alles, was die klassische Ansicht hat: dieselben Reiter von Flug bis
Inventar, dieselben Werte, Tasten, Optionen, Karten und Warnungen. Seit 5.6 ist jeder Reiter ein festes Blatt,
gezeichnet wie ein technisches Blatt: Rahmen, Passermarken an jedem Feld, Punktraster und Schriftfeld. Vorn steht der
Reiter „Leitstand“ mit der Übersicht.

**Die Hauptanzeige** steht auf jedem Blatt links, im Hochformat oben. Nur Zu Fuß, Trading und Inventar nutzen das
ganze Blatt und zeigen statt Meldungen und Anlagenschema ihr größtes Feld.

| Teil | Inhalt |
|---|---|
| Kopf | Schiff mit Maßen, Rolle und Sitz; Standort mit Gerichtsbarkeit; Modus mit Zustand der Verbindung |
| Reiterleiste | Auto und alle Blätter; der Strich zeigt, in welchem Modus das Schiff gerade ist |
| Meldung | was gerade Aufmerksamkeit braucht: Raketen, Störungen, fehlende Energie, NAV-Modus nicht bereit |
| Anlagenschema | Kraftwerk, Hauptschalter und Sammelschiene mit den Abgängen: Kühler, Schilde, Lebenserhaltung, Triebwerke, Waffen, Sensoren, Schwerkraft, Quantumantrieb; darunter die Tanks. Der Abgang Q9 ist Reserve und trägt auf Schiffen mit Störgerät oder EMP dieses Gerät |

**Die Felder des Reiters** stehen rechts, im Hochformat unten:

| Blatt | Felder |
|---|---|
| Leitstand | Riss des Schiffs mit Schildseiten und Rumpf, Polardiagramm der Schilde, Instrumente, Quantum mit Antrieb und Ziel. Am Boden steht statt „Quantum“ die Checkliste mit dem Vorflugcheck |
| Flug | Instrumente, Flugsteuerung, Türen und Luken, Pilot, Checkliste (am Boden der Vorflugcheck) |
| Kampf und Turret (seit 5.19 ab Werk: reduzierte Kampfansicht) | Schild mit großer Draufsicht des Schiffs im Ring der Schildflächen, Kampfwerte (in Turret mit Ankunft, Ziel und Reststrecke statt Decoys und Noise), Raketenabwehr, Boost, Zustand |
| Kampf, gewohnte Ansicht (reduzierte Kampfansicht aus) | Waffen, Draufsicht des Schiffs im Ring der Schildflächen, Raketen, Raketenabwehr, Zustand |
| Interdiction oder EMP (nur auf diesen Schiffen) | Gerät mit Werten ab Werk, Reichweite als Draufsicht, eigene Uhr, „Vor dem Auslösen“, Zustand |
| Turret, gewohnte Ansicht (reduzierte Kampfansicht aus) | Waffen, Polardiagramm der Schilde, Quantumantrieb mit großer Ankunftszeit, Zustand |
| Scan, Bergung, Tanken | das Feld des Modus mit Zeichnung und Knöpfen, Instrumente, Zustand |
| Bergbau | das Feld Bergbau mit den Tasten, Polardiagramm der Schilde, Instrumente, Zustand |
| Quantum | Quantumantrieb, Schiffsdaten, Tanks, Flugschreiber, Zustand |
| Zu Fuß | Charakter und Ausrüstung, Aktionen, Umgebung, Leistung, Server, Sitzung, Konto |
| Trading | Handelspotenzial, Trading-Logs, Finanzen, Konto |
| Inventar | Blueprints, Schiffe, Konto |

Unten rechts stehen auf jedem Blatt der verfolgte Auftrag und das Schriftfeld mit Benennung, Stand, Blattnummer,
Server, Ping und Profil. Darunter liegt die Tastenreihe: Fahrwerk, Licht, Türen, Schlösser, Schilde, Waffen,
Triebwerke, Quantum. Das Blatt Flug hat dort statt Schilde und Waffen die Tasten Flugmodus und VTOL; Schilde und
Waffen schaltest du auf jedem Blatt mit Hauptanzeige im Anlagenschema.

- **„Zustand“** fasst zusammen, was auf den Blättern ohne Riss sonst fehlte: Rumpf, Panzerung und Schild ab Werk,
  Schild mit Lade- oder Fallrate, Wasserstoff mit Reichweite, Quantum-Treibstoff, der letzte Schaden.
- **„Konto“** zeigt Kontostand, Änderung seit dem Start, Gerichtsbarkeit, CrimeStat und Waffenruhezone.

Gut zu wissen:

- **Auto** zeigt im Flug das Blatt „Leitstand“ und folgt sonst dem Modus im Spiel. Abstellen: Optionen, Automatischer
  Wechsel, „Im Flug die Übersicht zeigen“. Dann zeigt Auto im Flug das Blatt „Flug“.
- **Schalten im Schema**: Ein Tipp auf einen Abgang schaltet ihn, soweit das Spiel das anbietet. Der Hauptschalter
  schaltet mit einem Tipp ein, zum Ausschalten musst du ihn halten.
- **Die Blätter sind fest.** Jeder Wert hat seinen Platz, nichts lässt sich verschieben oder ausblenden. Bewegliche
  Fenster hat die klassische Ansicht.
- **Karten**: Die Nachfrage „Gelandet. Wartung?“ und der Abwehrhinweis bei einer Rakete liegen unten rechts über
  Auftrag und Schriftfeld. Auf dem Blatt Kampf steht der Abwehrhinweis im Feld „Raketenabwehr“.
- **Hoch- und Querformat** haben je eine eigene Aufteilung. Das Blatt wird als Ganzes passend verkleinert. Würde es
  zu klein, nimmt es die volle Breite und die Seite rollt. Mit „Blatt immer ganz zeigen“ (Optionen, Darstellung) rollt
  nichts, dafür wird die Schrift kleiner.
- **Handy**: Unter 640 Punkten Breite ist nur der Reiter „Leitstand“ ein Blatt. Flug bis Inventar zeigen dort die
  Fenster untereinander, und „Auto“ zeigt im Flug die Fenster der Ansicht Flug.
- **Farben** sind fest: Bernstein heißt Vorsicht, Glutrot heißt Störung. Schildseiten werden unter 60 % gelb und unter
  25 % rot, der Rumpf unter 50 % und 25 %, die Tanks ab 40 % und 15 %.
- **Schrift**: B612, entworfen für Anzeigen im Cockpit. Sie liegt dem Programm bei, es wird nichts aus dem Netz geladen.

Der Entwurf des Blatts „Leitstand“ zeigt zwei Lagen, nahe einem Planeten und im freien Raum. Querformat, Tablet, die Blätter
Flug bis Inventar und alle übrigen
Zustände (gelandet, zu Fuß, Störung, ohne Spiel) habe ich daraus abgeleitet.


## Bedienung: Typ 79 (Version 2)

Typ-79-C ist ein Flachschirm im Stil alter Bordrechner: schmaler Rahmen, türkise Schrift auf Schwarz, feine
Technikgrafik. Statt Türkis stehen elf weitere Farbschemata zur Wahl (Optionen, Darstellung). Er ist Version 2 der Oberfläche und steht neben Klassik und Leitstand. Gezeichnet ist er für einen
großen Bildschirm, also einen zweiten Monitor ab Full HD, quer oder hochkant. Bedient wird auf dem Schirm. Die zwei
anderen Geräte der Reihe, Typ-79-A mit grüner Bildröhre und Typ-79-B mit vier Bildröhren, gibt es nicht mehr.

**Neun Fenster** stehen immer auf dem Schirm, das Blatt in der Mitte wechselt mit dem Reiter:

| Fenster | Was du siehst |
|---|---|
| Schiff | Riss von oben im Schildring, Maße, Masse, Fracht, Rumpf, Schild, Besatzung, Tempo und Quantum-Reichweite ab Werk |
| Anlagen | die neun Anlagengruppen mit Zustand, darunter die zehn Warnleuchten des Spiels |
| Pilot | Herzlinie, Puls, Gesundheit, Sauerstoff, Körpertemperatur, Nahrung, Wasser |
| Umgebung | Temperatur und Atemluft am Platz deiner Figur, dazu Standort, Rechtsraum, CrimeStat, Waffenruhezone, Druck, Schwerkraft, Strahlung |
| Blatt | die große Grafik des Reiters, daneben Tafeln mit Listen und Kacheln, unten die Meldezeile |
| Auftrag | Fernschreiber, Ziele, Restzeit, Auftraggeber und Name des verfolgten Auftrags |
| Messwerte | die Zahlen und Balken, die zum Blatt gehören |
| Schnellbefehle | sechzehn Befehle des Blatts und der Notausstieg |
| Konto und Netz | Kontostand, Server, Bildrate des Spiels, Paketverlust, Sitzung, Zustand des Bildes, dazu Flugschreiber, Sperre, Menü und Ton |

Im Querformat stehen links Schiff, Anlagen, Pilot und Umgebung, in der Mitte Blatt und Auftrag, rechts Messwerte,
Schnellbefehle und Konto. Hochkant steht das Blatt oben über die ganze Breite, darunter die übrigen Fenster in zwei
Spalten. Das Format wechselt von selbst, wenn du den Monitor drehst oder das Fenster umziehst.

**Reiter und Blätter.** Es gibt dieselben zwölf Reiter wie in den anderen Ansichten. Ein Tipp wählt den Reiter. Hat
er mehrere Blätter, blättert ein zweiter Tipp auf denselben Reiter weiter, und die Blattmarken oben am Blatt wählen
direkt.

| Reiter | Blätter |
|---|---|
| Auto | folgt dem Modus im Spiel |
| Flug | Lage: die Fluganzeige mit Kompassring, Tempo, Höhe, Steigrate, G-Last und Boost; daneben Assistenten und Schiffsdaten, am Boden mit dem Vorflugcheck als erster Seite |
| Kampf | Waffen: Raketenwarner, Bordwaffen mit Werten ab Werk, Feuerkraft nach Entfernung, Raketen, Täuschkörper. Auf Schiffen mit Störgerät oder EMP dazu Interdiction oder EMP |
| Turret | Turm: wie Kampf, mit den Befehlen des Turms |
| Scan | Scan |
| Bergbau | Bergbau |
| Bergung | Strahl, mit den Befehlen für Strahl, Aufsätze, Abstand und Traktorstrahl |
| Tanken | Tanks |
| Quantum | Bahn: Sternstreifen, Ziel, Ankunft, Antrieb, Spule und Eichung; daneben Antrieb sowie Reise und Sitzung |
| Zu Fuß | Körper: die Figur als Hologramm mit Rüstung und Verletzungen, daneben Gepäck und Gesten; Umgebung |
| Trading | Routen, Logbuch, Finanzen |
| Inventar | Blueprints, Schiffe |

Seit 5.19 steht in Kampf und Turret von Haus aus das Blatt „Übersicht“ der reduzierten Kampfansicht davor, die
Blätter der Tabelle folgen als zweites. Ausschalten lässt sich das unter Optionen, „Testfunktionen“, siehe
„Reduzierte Kampfansicht (Testfunktion)“.

**Was die Grafik zeigt und was nicht:**

- **Flug**: Das Blatt „Lage“ ist eine Fluganzeige, aufgebaut wie die der klassischen Ansicht und gezeichnet im Stil
  und im Farbschema des Geräts. In der Mitte steht der Kompassring. Seine Windrose dreht mit dem Kurs, die Marke oben
  zeigt, wohin du fliegst. Im Ring stehen der Kurs als Zahl, der Flugmodus, das Tempo groß in m/s und klein in km/h
  und ein Balken des Tempos mit der Marke für SCM. Zwei Bögen im Ring: links die G-Last mit einer Marke für die
  Spitze (gelb ab 4 g, rot ab 7 g), rechts die Reserve des Boosts (gelb unter 35, rot unter 15 Prozent). Links läuft
  das Band der Höhe über Grund, rechts das Band der Steigrate. Unten stehen vier Felder: G-Last mit Spitze, Radarhöhe,
  Luftdichte und Boost. Unter dem Ring steht der Himmelskörper, in dessen Nähe du bist, sonst „Freier Raum“.
- **Flug im freien Raum**: Einen Kurs meldet das Spiel nur in der Nähe eines Himmelskörpers. Im freien Raum steht die
  Windrose still und matt, und statt des Kurses steht ein Strich.
- **Sterne hinter der Fluganzeige**: Sie ziehen mit dem Tempo am Schiff vorbei. Steht das Schiff, stehen die Sterne,
  und auch der umlaufende Zierring der Anzeige steht.
- **Was das Spiel zur Bewegung meldet**: Tempo (ohne Richtung), Kurs, Steigrate, Höhe und Höhe über Grund. Seitwärts,
  rückwärts, Nicken und Rollen meldet es nicht, darum zeigt die Anzeige sie nicht. Das flache Gitter von 5.10 bis
  5.11 gibt es nicht mehr.
- **Waffen**: Live meldet das Spiel je Waffe nur Name, Strom, Bereitschaft und Waffensatz. Größe, Alpha-Schaden, DPS,
  Dauer-DPS, Reichweite, Projektiltempo, Schussfolge und Schadensart sind die Werte ab Werk aus den Spieldaten 5.0.
  Umbauten kennt das Dashboard nicht. Die Summe und das Bild „Feuerkraft nach Entfernung“ gelten für den gewählten
  Waffensatz, ohne Waffensatz für alle Waffen.
- **Kleine Zahlen** am Rand sind echte Werte, etwa Paketfolge, Sitzungsdauer und Datum. Was nur Zeichnung ist, trägt
  die Aufschrift „Schema“. Was das Spiel nicht meldet, steht als Strich da.

**Tafeln neben der Grafik.** Die Kacheln der Assistenten (Kopplung, G-Schutz, Tempolimit, ESP und die anderen) und der
Gesten schalten beim Antippen, je Tipp eine Aktion. Listen blättern mit den Feldern am unteren Rand.

**Schnellbefehle.** Jedes Blatt hat bis zu sechzehn Befehle im Fenster „Schnellbefehle“. Ein Feld zeigt den Zustand,
soweit das Spiel ihn meldet, und „N/V“, wenn der Befehl gerade nicht verfügbar ist.

- Ein Tipp löst genau eine Aktion aus. Von selbst sendet Typ-79-C nichts.
- **Halten**: Notausstieg und Schleudersitz lösen erst aus, wenn du anderthalb Sekunden drückst, „Fracht abwerfen“
  nach einer Sekunde. Lässt du früher los, passiert nichts.
- **Sperre**: Mit „Sperre“ senden Befehle, Kacheln und Listen nichts mehr, bis du sie wieder löst. Reiter, Blätter und
  Optionen bleiben frei. Das hilft gegen versehentliche Tipps auf einem Berührbildschirm.
- **Menü** öffnet und schließt die Optionen, **Ton** schaltet die Töne. Beide stehen mit der Sperre im Fenster „Konto
  und Netz“.
- **Tastatur**: Pfeil links und rechts wechseln den Reiter, hoch und runter das Blatt, M öffnet und schließt die
  Optionen, Esc schließt sie. Befehle ans Spiel liegen auf keiner Taste der Tastatur.

**Was von selbst passiert:**

- **Einschalten**: Das Bild läuft an, der Rechner meldet Version, Datenstand, Profil und Verbindung.
- **Neuer Auftrag**: Er läuft als Laufschrift über den Fernschreiber im Fenster „Auftrag“. Ein Tipp auf den
  Fernschreiber schreibt den verfolgten Auftrag noch einmal.
- **Systemzeilen**: Hat der Fernschreiber nichts zu melden, schreibt er etwa einmal je Minute eine matte Zeile, mit
  einer Kennung davor. Die einen handeln vom Gerät selbst (SYS, MEM, BUS, CLK, TTY, DBG, I/O), die anderen klingen
  nach der Technik von Star Citizen (NAV, IFCS, AVI, MFD, HUD, MOBI, COMM, REG, ATC, SIG, LOG), etwa „NAV · OM-TABELLE
  GELADEN · 6 MARKER“ oder „MOBI · JOURNAL INDIZIERT · 48 EINTRÄGE“. Es gibt 69 verschiedene. Diese Zeilen sind
  erfunden, auch ihre Zahlen. Sie sagen nichts über dein Schiff, deine Figur, deinen Auftrag oder die Verbindung und
  stehen nie in Gelb oder Rot. Über ein Bauteil, das die Anzeige überwacht, steht höchstens, dass eine Messreihe
  abgelegt wurde (Kennung LOG), nie, wie es ihm geht. Zeilen über die Technik eines Schiffs kommen nur, solange du in
  einem Fahrzeug sitzt. Es stehen höchstens drei davon unter den echten Zeilen, die nächste echte Meldung räumt sie
  weg. Beim Einschalten, im Tod, unter einem Banner und mit „Bewegung reduzieren“ kommen keine. Sie machen keinen Ton.
- **Wer meldet**: Auf dem Schirm spricht das Gerät. Eine Störung meldet „das Bordsystem“, eine Aktion lehnt „das
  System“ ab. Gemeint ist in beiden Fällen, was das Spiel meldet. Wo das Spiel etwas nicht meldet, steht „nicht
  erfasst“ oder „unbekannt“.
- **Quantensprung**: Auf dem Blatt „Bahn“ fahren beim Ausrichten feine Sternstreifen aus der Bildmitte an, im Sprung
  werden sie länger und schneller. Ohne Sprung stehen die Sterne als Punkte. In der Mitte steht die Zielmarke, darunter
  Ziel und Reststrecke.
- **Raketenwarner**: Das Schiff steht fest im Fenster links. Die Blätter Kampf und Turret zeigen es deshalb nicht noch
  einmal, sondern einen Raketenwarner mit Suchstrahl und der eigenen Position in der Mitte. Die Richtung einer Rakete
  meldet das Spiel nicht.
- **Banner**: „Rakete im Anflug“ (rot, das ganze Bild wird rot und pulsiert im Sekundentakt), „Rakete erfasst uns“
  (schmale gelbe Zeile), „Quantensprung abgebrochen“, eine Störung an Energie, Waffen, Triebwerken,
  Schildgeneratoren, Kühlung oder Quantumantrieb und die Warnung bei Bergbau oder Bergung ohne Energie. Ist eine
  Störung vorbei, folgt eine schmale Zeile in der Farbe des Schemas (seit 5.22, abschaltbar). Dazu
  leuchten die Warnleuchten im Fenster „Anlagen“. Hinweise, „Radar erfasst uns“ und „NAV-Modus nicht bereit“ laufen als Zeile über den
  Fernschreiber. Gelb heißt Hinweis, Rot heißt Störung. Geblinkt wird höchstens einmal je Sekunde. Ein großes Banner
  verdeckt nichts, was sich antippen lässt: Listen und Tabellen rücken darunter zusammen, in Flug, Quantum, Scan,
  Bergbau, Bergung und Tanken liegt es in der Grafik. Das Bild beim Tod liegt über dem Blatt, was es verdeckt, lässt
  sich so lange nicht antippen.
- **Abwehrhinweis und Wartung** (seit 5.13): Unter „Rakete im Anflug“ und „Rakete erfasst uns“ steht, was zu tun ist,
  je nach Bestand an Decoy und Noise, und was noch an Bord ist. Die einzelnen Schritte schreibt die Laufschrift,
  höchstens alle 20 Sekunden. Nach der Landung zeigt ein gelbes Banner acht Sekunden lang „Gelandet. Wartung?“ mit
  dem, was fehlt, und die Laufschrift nennt die Werte: einmal je Landung und höchstens einmal je Minute. Gewartet wird
  im mobiGlas. Beides stellst du unter Optionen, Hinweise ein.
- **Temperatur und Atemluft**: Im Fenster „Umgebung“ werden die beiden Felder gelb, wenn es am Platz deiner Figur
  kälter als −20 oder wärmer als 40 °C ist oder die Luft nicht atembar ist. Dieselbe Angabe steht klein im Kopf der
  klassischen Ansicht und im Schriftfeld des Leitstands. Ein Feuer an Bord meldet das Spiel nicht: Die Angabe kann
  ein indirektes Zeichen dafür sein. Ungeprüft ist, ob die Temperatur bei einem Brand wirklich steigt und ob das
  Spiel im Sitz die Werte der Kabine meldet.
- **Tod**: Die Herzlinie läuft flach, das Bild flackert rot und fällt zu einem Strich und einem Punkt zusammen. Lebst
  du wieder, schaltet sich das Gerät neu ein. Das Flackern ist mit Absicht langsam, höchstens zwei Einbrüche je
  Sekunde. Wer auf Flackern empfindlich reagiert, schaltet „Bewegung reduzieren“ ein: Dann steht das Bild still.
- **Ohne Spiel** zeigt das Gerät den Zustand der Verbindung, Striche statt Werten und „N/V“ auf den Befehlen. Trading
  und Inventar funktionieren trotzdem.

**Optionen** (Feld „Menü“ oder M): dieselbe Leiste mit denselben Abschnitten wie in den anderen Ansichten, siehe
„Optionen“. Nur Typ-79-C hat unter „Darstellung“ das Farbschema (Türkis und elf weitere), die Güte der Grafik
(Automatisch, Hoch, Mittel, Sparsam), die Auflösung (Automatisch, Full HD, WQHD, 4K), die Kantenglättung und die
Systemzeilen in der Laufschrift, unter „Animationen“ die Schalter „Bewegung reduzieren“ und „Krisseln des
Bildschirms“. Fenster, Anordnung und Automatischer Wechsel gibt es hier nicht.

Gut zu wissen:

- **Farbschema** (ab Werk Türkis): Türkis, Klassik, Hornet, Grün, Limette, Blau, Indigo, Violett, Magenta, Eis, Weiß
  oder Sand. Das Schema färbt alles, was der Schirm zeichnet, dazu das Restleuchten des Schirms, seinen Schein auf dem
  Gehäuse und die Leitfarbe von Optionen und Hinweisen. Jedes Schema ist so abgestimmt, dass Schrift und Linien so
  hell und so gut lesbar sind wie in Türkis. In Blau, Indigo, Violett und Magenta ist die helle Schrift etwas
  dunkler, sonst wäre sie fast weiß. „Klassik“ ist zweifarbig wie die klassische Ansicht: helles Blau für Schrift
  und Rahmen, fast weiße Werte, graublaue Beschriftung. „Hornet“ (seit 5.22) folgt dem Cockpit der F7A Hornet Mk II:
  helles Mint für Werte, Schrift und Rahmen, Stahlblau für Beschriftung und feine Linien. Gelb und Rot gehören den Warnungen und sehen in jedem
  Schema gleich aus, darum gibt es kein gelbes, oranges oder rotes Schema. Das Profil merkt sich die Wahl, sie gilt
  quer und hochkant.
- **Güte der Grafik**: „Automatisch“ beginnt mit der höchsten Stufe und stellt sich sparsamer, wenn das Bild einige
  Sekunden lang zu langsam läuft. Die erreichte Stufe merkt sich das Profil. Ruckelt es trotzdem, wähle „Sparsam“.
  Welche Stufe gerade gilt, steht seit 5.13 unter der Bildrate.
  Teilen sich zwei Bildschirme ein Profil, gilt bei „Automatisch“ für beide die sparsamere Stufe.
- **Auflösung**: Das Schirmbild wird so fein gezeichnet, wie der Bildschirm es zeigen kann, höchstens in der gewählten
  Auflösung. „Automatisch“ richtet sich nach der Stufe der Grafik: Hoch zeichnet bis 4K, Mittel bis WQHD, Sparsam bis
  Full HD. Bis 5.9.1 war das Schirmbild fest 2304 × 1224 Punkte groß. Eine kleinere Auflösung entlastet Rechner und
  Grafikkarte, das Bild wird dafür weicher.
- **Kantenglättung** (ab Werk aus): glättet die Kanten des Gehäuses um den Schirm. Der Schirm selbst braucht sie
  nicht, sein Bild ist so oder so scharf. Seit 5.12 wird die Glättung nur noch gerechnet, wenn sich am Gehäuse etwas
  ändert. Sie kostet darum Grafikspeicher, aber kaum Rechenzeit. Bis 5.11 war sie in den Stufen Hoch und Mittel
  immer an und einer der großen Posten. Schalte sie ein, wenn dir die Kanten des Rahmens zu stufig aussehen.
- **Leistung**: Seit 5.12.0 entsteht ein Fenster nur neu, wenn sich sein Inhalt geändert hat, und nur die geänderten
  Stellen gehen zur Grafikkarte. Die 3D-Kette rechnet 30 statt 60 Bilder je Sekunde (öfter wechselt der Inhalt nie),
  das Gehäuse liegt vorab gerechnet bereit, und die Kantenglättung ist eine Option. Gemessen im Test-Browser ohne
  Grafikkarte, Rechenarbeit je Sekunde Laufzeit auf sieben Blättern in der Stufe „Hoch“: in Full HD 83 bis 87 Prozent
  weniger als 5.10.2, in 4K 82 bis 85 Prozent. Der Test-Browser rechnet die Grafik auf dem Prozessor, darum taugen
  die Zahlen zum Vergleich und nicht als Aussage über eine Grafikkarte: Mit einer echten ist es ungemessen. Läuft es
  auf einem 4K-Bildschirm trotzdem nicht flüssig, wähle WQHD oder Full HD.
- **Ruhe im Bild** (seit 5.13.0): Die Grafik rechnet ein Bild nur noch, wenn es anders aussähe als das letzte,
  mindestens aber eines je Sekunde. Dazwischen zeigt der Bildschirm das letzte Bild weiter. Ab Werk ändert das wenig,
  weil Krisseln, Herzlinie, Nachleuchten und der blinkende Schreibzeiger fast jedes Bild verändern. Mit „Bewegung
  reduzieren“ entsteht dagegen nur noch ein Bild je Datenpaket, also 10 statt 30 je Sekunde, und ohne neue Daten rund
  2. Gemessen wie oben in Full HD: 3,3 bis 5,1 statt 13,3 bis 16,6 Sekunden Rechenarbeit je Sekunde Laufzeit, im
  Mittel 70 Prozent weniger als 5.12.0. Ab Werk kostet ein Bild so viel wie in 5.12.0.
- **Bildrate** (ab Werk 30): 30, 20 oder 15 Bilder je Sekunde. Weniger Bilder entlasten Rechner und Grafikkarte,
  Bewegungen wie die Herzlinie und die Laufschrift laufen dafür weniger flüssig. Neue Daten kommen unabhängig davon
  zehnmal je Sekunde. Darunter steht, welche Stufe der Grafik gerade gilt, wie viele Bilder je Sekunde es sind, wie
  viele davon neu gerechnet wurden und wie groß das Schirmbild ist.
- **Krisseln des Bildschirms** (ab Werk „An“): „An“ zeigt Rauschen, Korn und ein leichtes Flimmern der Helligkeit wie
  bei einer Bildröhre. „Reduziert“ zeigt Rauschen und Korn mit 40 Prozent der Stärke und flimmert nicht. „Aus“ zeigt
  nichts davon. Rechenzeit spart das Abschalten allein kaum, dafür ist „Bewegung reduzieren“ da.
- **Bewegung reduzieren**: kein Flackern, kein Zusammenfallen des Bildes, kein Nachleuchten, das Krisseln steht still,
  die Laufschrift steht sofort und schreibt keine Systemzeilen, Sterne, Sternstreifen und Suchstrahl stehen still,
  ebenso das Lichtband der Figur unter „Zu Fuß“ und die Zier der Fluganzeige. Windrose, Bänder und Zahlen folgen
  weiter den Werten. Ist das im Betriebssystem so eingestellt, gilt es von selbst.
- **„Systemzeilen in der Laufschrift“** (ab Werk an): schaltet die erfundenen Zeilen des Fernschreibers aus und ein.
  Echte Meldungen kommen immer.
- **„Reiter schalten auch das Schiff um“** (ab Werk aus): Ein Tipp auf Flug, Kampf, Scan, Bergbau, Bergung, Tanken
  oder Quantum sendet dann zusätzlich den passenden Modus ans Spiel, eine Aktion je Tipp.
- **Töne** sind ab Werk aus. Es sind ruhige, dunkle Töne, die weich an- und abschwellen; die Laufschrift schreibt mit
  einem dumpfen, tiefen Schlag je Wort. Beim Einschalten spielt eine kurze Hörprobe. Der Browser lässt Ton erst nach
  deinem ersten Tipp auf die Seite zu.
- **Großer Bildschirm und WebGL 2**: Auf kleinen Bildschirmen (Handy, kleines Tablet) wird das Bild als Ganzes
  eingepasst und die Schrift ist kaum lesbar. Dort steht unten ein Hinweis: Klassik und Leitstand sind dann die
  bessere Wahl. Kann der Browser kein WebGL 2, sagt die Seite das und bietet Klassik und Leitstand an.
- **Schriften und Grafik**: Michroma, Share Tech Mono, Oxanium, Saira Stencil One und die Ziffernschrift SCSegment,
  dazu die Grafikbibliothek three.js. Alles liegt dem Programm bei, es wird nichts aus dem Netz geladen.

Was Typ-79-C nicht kann: eine eigene Anordnung der Fenster und die Bedienung mit einem Screenreader. Die Nachfrage
„Gelandet. Wartung?“ kommt hier ohne Tasten. Für Türen und Schlösser gibt es je einen Umschalter; die Einzelbefehle
öffnen, schließen, verriegeln und entriegeln stehen in Klassik und Leitstand.


## Trading

Tippe oben auf „Trading“. Der Reiter kommt nie von selbst und bleibt, bis du einen anderen
wählst. Er funktioniert auch, wenn das Spiel nicht läuft.

**So greift es ineinander:** Route antippen, „Als Plan übernehmen“. Kaufst du die Ware im Spiel,
füllt sich der Plan mit Menge, Preis, Ort und Schiff. Verkaufst du sie, rechnet das Log Gewinn und
kaUEC/h aus, und das Kassenbuch bucht mit. Auch ohne Plan wird jeder Handel erfasst.

**Handelspotenzial.** Standort und zuletzt geflogenes Schiff sind vorgewählt. Je Ware und Einkaufsort
steht nur das beste Ziel in der Liste. Im Filter wählst du
ein anderes bisher geflogenes Schiff, Menge, Budget, Systeme, Sortierung (Gewinn, kaUEC/h, Rendite,
Investition, Weg) und ob Lagerbestand oder Nachfrage ignoriert werden. „An Bord“ zeigt die besten
Verkaufsorte für Fracht, die du schon hast.

**Rundreise und Rückfracht.** Jede Route ist als Rundreise gerechnet: mit der Ware hin und zurück zum Einkaufsort. Mit
„Rückfracht“ (Taste über der Liste, ab Werk an) sucht SC Cockpit am Ziel die Ware, die am Einkaufsort am meisten
einbringt. Oben rechts steht dann der Gewinn hin und zurück, darunter die Rückfracht mit ihrem Anteil. Sie zählt nur
mit, wenn die Rundreise damit je Stunde mehr bringt, denn das zweite Be- und Entladen kostet Zeit. Im Fenster der Route
stehen beide Ladungen einzeln, und „Als Plan übernehmen“ legt auf Wunsch beide Pläne an. Für den Einkauf der
Rückfracht rechnet SC Cockpit mit dem Geld, das nach dem Verkauf der Hinfracht da ist. Der Filter für die Systeme gilt
für das Ziel; der Rückweg führt immer zum Einkaufsort.

kaUEC/h (tausend aUEC je Stunde) ist eine Schätzung für die ganze Rundreise: Gewinn hin und zurück, geteilt durch
Flugzeit hin und zurück plus 10 Minuten zum Be- und Entladen je Ladung, im Filter änderbar. Leer zurück zählt nur der
Flug. Die Flugzeit ist aus der Entfernung laut UEX und aus Tempo und Beschleunigung des
Quantumantriebs gerechnet, den das Schiff ab Werk hat. Die ETA der UEX-Website steht zum Vergleich in den
Einzelheiten einer Route; UEX rechnet sie für jedes Schiff mit demselben Durchschnittstempo. Start, Landung und Sprungpunkte kommen dazu,
und zwischen Orten am selben Planeten zählt UEX keine Strecke, die Schätzung ist dort also zu gut.

**Eigene Routen: gemessene Dauer.** Bei jedem Handel, den SC Cockpit in der `Game.log` erkennt, misst es die Zeit vom
Einkauf bis zum letzten Verkauf. Darin stecken Beladen, Start, Flug, Sprungpunkte, Landung, Wartezeiten und Pausen;
die reine Ladezeit lässt sich daraus nicht ablesen. „Eigene Routen“ (Taste bei den Trading-Logs) zeigt je Route und
Schiff die Zahl der Durchgänge, die typische Dauer, den typischen Gewinn und kaUEC/h. Typisch heißt Median der letzten
20 Durchgänge: Eine einzelne Unterbrechung verfälscht ihn kaum, anders als den Durchschnitt. Ab drei Durchgängen mit
demselben Schiff rechnet das Handelspotenzial auf dieser Strecke mit der gemessenen Dauer statt mit der Schätzung;
hinter kaUEC/h steht dann die Zahl der Durchgänge, etwa „(12×)“. Den leeren Rückweg einer gemessenen Strecke schätzt
SC Cockpit als gemessene Dauer ohne die Ladezeit aus dem Filter. Gemessene Strecken zeigen meist weniger kaUEC/h als
nie geflogene: In der Messung stecken Start, Landung und Wartezeiten, die die Schätzung nicht kennt. Es zählt nur, was
an einem einzigen anderen Ort ganz verkauft wurde. Von Hand Eingetragenes, Durchgänge mit verlorener Fracht und solche
unter einer Minute oder über drei Stunden zählen nicht; zwei Waren auf derselben Fahrt sind ein Durchgang. Abschalten:
Filter, „Gemessene Dauer meiner eigenen Routen nutzen“.

**Filter für Orte, Geld, Preise und Kisten.** Die Taste „Filter“ zeigt, wie viele Filter gerade wirken.

- „Nur Orte mit automatischem Be- und Entladen“: nach den Angaben von UEX. Am 29.12.2026 hatten das alle Städte, die
  meisten Raumstationen und kein Außenposten.
- „Keine Orte auf Planeten und Monden“: Es bleiben Raumstationen und Levski.
- „Ort ausschließen“: nimmt einen Ort als Einkaufs- und als Verkaufsort aus allen Routen, auch für die Rückfracht und
  für Fracht an Bord. Im Fenster einer Route geht das mit einem Tipp, im Filter lässt du ihn wieder zu.
- „Mindestreserve“: So viel bleibt auf dem Konto, eingekauft wird nur mit dem Rest.
- „Preise höchstens so alt“: lässt Preise aus, deren Meldung älter ist als die gewählte Zeit (12 Stunden bis 7 Tage).
- „Nur Kisten ab“ 8, 16, 24 oder 32 SCU: UEX meldet je Ware und Terminal, in welchen Kistengrößen gehandelt wird. Die
  Menge einer Route ist immer so gerechnet, dass sie sich aus Kisten zusammensetzen lässt, die beide Orte handeln;
  bleibt deshalb Frachtraum frei, steht „Begrenzt durch: Kistengröße“ dabei. Mit dem Filter zählen nur Kisten ab der
  gewählten Größe, das verkürzt das Laden von Hand. Routen, zu denen UEX keine Größen meldet, fallen dann heraus.
  Nimmt das Ziel nur kleinere Kisten, als der Einkaufsort anbietet, warnt das Fenster der Route.

Im Trading-Log zählt die gemessene Zeit vom Einkauf bis zum Verkauf, ohne Rückflug.

**Trading-Logs.** Jeder Vorgang ist geplant, offen, teilweise verkauft, abgeschlossen oder verloren.
Bei mehreren Käufen derselben Ware wird der älteste zuerst verkauft. „🐞 Bug“ bucht
verschwundene Fracht aus; der Einkaufswert zählt dann als Verlust. Das lässt sich zurücknehmen.
Was SC Cockpit verpasst, trägst du von Hand nach.

**Ohne `Game.log`.** Welche Ware du wo zu welchem Preis kaufst und verkaufst, steht nur in der `Game.log` des Spiels.
Ist „Game.log des Spiels auswerten“ ausgeschaltet (seit 5.15.0 ab Werk, siehe „Optionen“), erkennt SC Cockpit Käufe
und Verkäufe nicht von selbst: Das Kassenbuch bucht dann nur, was sich an deinem Kontostand ändert, immer im Buch der
offiziellen Version des Spiels, und Vorgänge im Trading-Log trägst du von Hand ein. Routen und Preise von UEX gibt es
weiterhin.

**Finanzen.** Das Spiel meldet nur den Kontostand. SC Cockpit ordnet jede Änderung einem Kauf,
Verkauf oder beendeten Auftrag zu. Unsichere Zuordnungen tragen ein „?“, Missionen nicht. Was übrig bleibt, etwa
eine Reparatur, steht als „Sonstige Ausgaben“ da: antippen, Kategorie wählen. Die offizielle und die Testversion des Spiels
haben getrennte Kassenbücher. Nettogewinn heißt Einnahmen minus Ausgaben, wobei offene Fracht mit
ihrem Einkaufspreis zählt.

**Internet.** Die Preise kommen von [UEX](https://uexcorp.space) (`api.uexcorp.uk`), wo Spieler sie
melden; sie können veraltet sein, das Alter steht dabei. Geladen wird nur, solange du die
Trading-Seiten benutzt, höchstens einmal je Stunde. Es werden keine Daten über dich gesendet.
Abschalten: Filter, „Preise von uexcorp.space laden“.

Das Kassenbuch liegt in `handel.json` neben dem Programm. „Neues Kassenbuch beginnen“ (unter
„Auswertung“, nur am PC) legt das alte als Archivdatei daneben. Der Stand vom letzten Programmstart liegt als
`handel.json.sicherung` daneben und wird gelesen, wenn `handel.json` beschädigt ist.

**Ohne Spiel.** Kassenbuch, Schiffe und letzter Standort sind gespeichert. Nach einer Neuverbindung oder einem Neustart
zeigt der Reiter sie sofort wieder; „Zuletzt“ vor dem Ort heißt, dass das Spiel ihn gerade nicht meldet.



## Inventar

Tippe oben auf „Inventar“. Den Reiter gibt es in allen Ansichten. Er kommt nie von selbst und funktioniert
auch, wenn das Spiel nicht läuft.
Er zeigt zwei Listen: deine Blueprints und deine Schiffe.

**Blueprints.** Das Spiel bietet keine Abfrage, welche Blueprints du besitzt. Es schreibt nur in dem Moment eine
Meldung in die `Game.log`, in dem du einen erhältst. SC Cockpit liest diese Meldungen mit und durchsucht einmal die
alten Protokolle im Ordner `logbackups`, beides nur, solange „Game.log des Spiels auswerten“ eingeschaltet ist (seit
5.15.0 ab Werk aus, siehe „Optionen“). Sonst trägst du Blueprints von Hand ein. Die Liste lässt sich durchsuchen, nach Gruppe filtern (Rüstung, Kleidung,
Handwaffen, Bordwaffen, Zubehör, Sonstiges) und nach Name, Datum oder Gruppe sortieren. Die Gruppe richtet sich nach
dem Namen; was SC Cockpit nicht zuordnen kann, etwa Komponenten, steht unter „Sonstiges“.

Nicht erkannt werden Blueprints, die jeder von Anfang an hat, Blueprints aus Sitzungen an einem anderen PC und
solche, deren Protokoll schon gelöscht ist. Die trägst du über „Eintragen“ von Hand nach. Ein Tipp auf einen
Blueprint zeigt, wann und woher er kam, und entfernt ihn auf Wunsch aus der Liste. „Info“ erklärt die Herkunft; am
PC stehen dort zusätzlich „Neu einlesen“ (durchsucht alle Protokolle noch einmal) und „Liste leeren“ (für die Zeit
nach einem Wipe: ältere Meldungen zählen danach nicht mehr). Die Meldung erkennt SC Cockpit auf Englisch, Deutsch,
Französisch, Italienisch, Portugiesisch und Koreanisch, dazu in der Sprache der Sprachdatei, die bei dir installiert ist.

**Schiffe.** Die Schiffsliste des Spiels lässt sich nicht auslesen. SC Cockpit führt deshalb eine eigene: Jedes
Schiff, das du selbst steuerst, steht dort mit dem Ort, an dem du zuletzt darin gesessen hast, und ob es dabei
gelandet war. Die `Game.log` ergänzt, ob es seither zerstört wurde, wenn SC Cockpit sie auswerten darf. Schiffe, in denen du nur mitfliegst oder am
Geschütz sitzt, zählen nicht, Flüge im Arena Commander auch nicht. Abrufen, Einlagern, Versichern und Verkaufen
meldet das Spiel nicht: Der Ort kann also veraltet sein, und ein ersetztes Schiff bleibt als zerstört vermerkt, bis
du es wieder steuerst oder den Vermerk abhakst.

Ein Tipp auf ein Schiff öffnet Ort und Notiz zum Ändern; „Steht hier“ setzt deinen aktuellen Standort ein. Schiffe,
die du mit laufendem SC Cockpit noch nicht gesteuert hast, trägst du über „Eintragen“ ein. Schiffe, die das
Kassenbuch seit 5.3 als geflogen kennt, stehen von Anfang an in der Liste, ihr Ort ist unbekannt.

Je Schiffstyp gibt es einen Eintrag: Zwei gleiche Schiffe kann SC Cockpit nicht unterscheiden, weil das Spiel nur den
Typ meldet. Ein zweites trägst du bei Bedarf unter eigenem Namen von Hand ein, etwa „Cutlass Black 2“. Sein Ort ändert
sich dann nicht von selbst.

Beide Listen liegen in `inventar.json` neben dem Programm, getrennt für die offizielle und die Testversion des
Spiels. Der Stand vom letzten Programmstart liegt als `inventar.json.sicherung` daneben. SC Cockpit sendet nichts
davon ins Internet.


## Discord

Im Cockpit siehst du, wer im Sprachkanal ist und gerade spricht, schaltest Mikro und Ton, verlässt den Kanal und
teilst den Bildschirm. Das geht auch vom Tablet aus. Nötig ist die Discord-App auf dem Spielrechner, im Browser
reicht Discord nicht. Ab Werk ist das Discord-Feld aus.

**Einrichten, einmalig und nur am PC.** Unter Optionen „Discord einrichten“, dann „Einrichten“:

1. Im [Entwicklerportal von Discord](https://discord.com/developers/applications) mit „New Application“ eine Anwendung anlegen.
2. Unter „OAuth2“ bei „Redirects“ `http://127.0.0.1` eintragen und speichern.
3. „Client ID“ und „Client Secret“ von dort in SC Cockpit eintragen, „Speichern und verbinden“.
4. Die Anfrage im Discord-Fenster bestätigen. Weist Discord sie ab, trage dich in der Anwendung unter „App Testers“ ein.

Discord lässt das ohne eigene Freigabe nur für den Besitzer der Anwendung und eingetragene Tester zu. Darum legt
jeder seine eigene an.

**Deine Anwendung, deine Verantwortung.** Discords Dokumentation sieht diese Schnittstelle für freigegebene Partner
vor. Wer eine Anwendung anlegt, stimmt selbst den
[Bedingungen von Discord für Entwickler](https://support-dev.discord.com/hc/articles/8562894815383) zu und ist Discord
gegenüber für sie verantwortlich. Sieht Discord in einer Anwendung einen Verstoß, kann es sie einschränken oder
sperren. SC Cockpit steuert nur deinen eigenen Discord, und nur auf einen Tipp im Cockpit.

**Bildschirm teilen.** Ab Werk aus (seit 5.14.4). Wer es will, setzt beim Einrichten den Haken „Bildschirm teilen
anbieten“ und bestätigt die Warnung, die dann erscheint. Discord beschreibt diesen Befehl nicht öffentlich, und seine
Bedingungen sehen nur die Nutzung vor, die dokumentiert ist: Du schaltest das Teilen auf eigene Verantwortung ein.
„Spiel teilen“ nimmt das Fenster von Star Citizen, „Auswahl am PC“ überlässt Discord die Wahl. Nach einem
Discord-Update kann das Teilen ausfallen, alles andere läuft dann weiter. Wieder aus geht es, wenn du den Haken
herausnimmst und speicherst, oder mit „Zugang löschen“.

**Mikro.** Endet SC Cockpit, setzt Discord Einstellungen zurück, die ein anderes Programm geändert hat. Ein hier
ausgeschaltetes Mikro kann dann wieder an sein.

**Daten.** An Discord gehen nur Anmeldung und Befehle, nichts aus dem Spiel. Client Secret und Anmeldung liegen in
`sc-cockpit.json` und `discord-token.json` neben dem Programm, seit 5.15.0 verschlüsselt und an dein Benutzerkonto
gebunden (siehe „Datenschutz und Kontakt“). Gib diese Dateien trotzdem nicht weiter. Auf einem anderen PC oder in
einem anderen Konto sind sie nicht lesbar: Dort trägst du das Client Secret neu ein und bestätigst die Anfrage in
Discord noch einmal. „Zugang löschen“ entfernt beides. Die Namen im Sprachkanal sehen auch verbundene Geräte im
Heimnetz.


## Animationen und Leistung

Version 4 hat dauernd animiert und damit den Browser bei 60 Bildern pro Sekunde gehalten. Das
war die Hauptlast. Klassik und Leitstand zeichnen nur, wenn ein Datenpaket kommt, und nur das,
was sich geändert hat. Ist das Fenster verdeckt, zeichnen sie nichts, nur der Flugschreiber läuft weiter.

Stufen der klassischen Ansicht und des Leitstands:

| Stufe | Was sich bewegt |
|---|---|
| Aus | nichts von selbst. Zeiger springen, Sterne stehen, Warnungen blinken im Takt der Daten |
| Dezent (Vorgabe) | nur aus Anlass: Raketenwarnung, Warnblinken, Meldungen, Übergänge beim Umschalten |
| Voll | alles wie in Version 4: Sterne, Suchstrahlen, Schimmer, nachgleitende Zeiger und Balken, dauernd. Kommen die Bilder nicht nach, stehen die Sterne für 30 Sekunden |

Die Bildstörung bei Treffern hat ihren eigenen Schalter. Die Figur unter „Zu Fuß“ steht in „Aus“ und „Dezent“ still,
in „Voll“ wandert ein Lichtband durch sie. Ein schwer verletztes Körperteil blinkt in jeder Stufe.

**Seit 5.13** kostet „Voll“ weniger, und das Bild sieht aus wie bisher:

- Klassik: Sterne und Zeiger entstehen höchstens 60-mal je Sekunde statt mit jedem Bild des Monitors. Ein Monitor mit
  mehr als 80 Hertz zeichnet nur jedes zweite, dritte oder vierte Bild, bei 144 Hertz sind das 48 je Sekunde. Die
  Schleife läuft nur noch auf Blättern mit Fluginstrumenten oder Figur. Kopflinien, Quantum-Route und Tankfluss bewegt
  die Grafikkarte.
- Leitstand: Die Zier-Animationen lösen kein neues Layout mehr aus. Gemessen im Test-Browser, Rechenzeit des
  Hauptthreads je Sekunde, 5.12.0 gegen 5.13.0: Flug 97 gegen 48 ms, Kampf 84 gegen 14, Zu Fuß 61 gegen 42, Quantum
  149 gegen 35, Bergung 119 gegen 37, Tanken 136 gegen 101.
- Warnungen blinken in allen Stufen höchstens einmal je Sekunde. Raketenbalken und Abwehrhinweis blinkten zweimal je
  Sekunde, die Überziehwarnung zweieinhalbmal. Der rote Schein beim Raketenalarm wechselt zwischen zwei festen Stufen.
- Unter der Bildrate steht in den Optionen, wie viele Bilder je Sekunde gerade wirklich entstehen. „Sparsam
  einstellen“ stellt Animationen und Bildrate mit einem Tipp auf die sparsamste Fassung.

**Seit 5.4** steht das Sternbild der Stufe „Dezent“ auch im Quantensprung. Im nachgebauten Sprung fiel die Rechenzeit des
Hauptthreads dadurch von 120 auf 53 ms je Sekunde. Die Tabellen unten sind älter und enthalten das noch nicht.

**Leitstand (5.5).** Gemessen wie unten beschrieben, 1080 × 1920, 10 Datenpakete je Sekunde, je 22 Sekunden, alle am
selben Programm. Wo zwei Werte stehen, sind es der kleinste und der größte aus zwei oder drei Läufen:

| | Rechenzeit Hauptthread je Sekunde | Prozessorlast |
|---|---|---|
| Klassik im Flug | 59 bis 68 ms | 25 bis 29 % |
| Leitstand, Blatt im Flug | 44 bis 50 ms | 18 bis 20 % |
| Leitstand, Fenster der Ansicht Flug | 64 ms | 23 % |
| Klassik im Quantensprung | 55 ms | 23 % |
| Leitstand im Quantensprung (Auto zeigt die Fenster der Ansicht Quantum) | 46 ms | 18 % |
| Leitstand, Blatt festgehalten, im Quantensprung | 35 ms | 16 % |

Das Blatt kostet also weniger als die klassische Ansicht: Es hat mehr Elemente, zeichnet aber weder Verläufe noch
Schimmer. Die Fenster im Stil des Leitstands kosten so viel wie die klassischen.

**Version 5.2 gegen 5.1.** Die neuen Funktionen sollten nichts kosten. Gemessen wie unten
beschrieben, beide Versionen abwechselnd am selben Programm, je zwei Läufe von 22 Sekunden:

| | 5.2 | 5.1 |
|---|---|---|
| Klassik, Stufe Dezent, im Flug | 20,8 und 20,2 % | 21,0 und 19,7 % |
| Klassik, Stufe Dezent, im Quantensprung | 53,0 % | 53,5 und 55,1 % |
| Klassik auf Englisch | 19,5 % | |

Die Unterschiede liegen in der Streuung der Läufe. Im Deutschen läuft die Übersetzung gar
nicht mit, das Wörterbuch wird nur im Englischen gelesen. Die Profile kosten im Betrieb nichts:
geschrieben wird nur, wenn du etwas änderst. Das Programm selbst lag bei 0,9 % und 16 MB.

Die Zahlen dieser Tabelle liegen höher als die der folgenden, obwohl 5.1 in beiden vorkommt.
Den Grund kenne ich nicht sicher: Es war ein anderer Tag am Testrechner, und der Quantensprung
lief diesmal in der Ansicht „Quantum“. Vergleichen lässt sich deshalb nur innerhalb einer
Tabelle.

**Version 4 gegen 5.1** (unverändert aus der Anleitung zu 5.1):

Gemessen in derselben Umgebung, 1080 × 1920, 10 Datenpakete pro Sekunde, je 20 Sekunden.
Prozessorlast des ganzen Browsers, ein Kern entspricht 100 %. Bei den sparsamen Stufen ist es
der mittlere von drei bis fünf Läufen:

| | Rechenzeit Hauptthread je Sekunde | Prozessorlast |
|---|---|---|
| Version 4, wie ausgeliefert | 313 ms | 134 % |
| Klassik, Stufe Voll | 259 ms | 127 % |
| Klassik, Stufe Dezent | 49 ms | 17 % |
| Klassik, Stufe Aus | 53 ms | 17 % |

Während eines Quantensprungs:

| | Rechenzeit Hauptthread je Sekunde | Prozessorlast |
|---|---|---|
| Version 4 | 342 ms | 135 % |
| Klassik, Stufe Voll | 288 ms | 129 % |
| Klassik, Stufe Dezent | 89 ms | 32 % |

Klassik, Stufe Dezent, mit anderer Bildrate: 12 % bei 5 Paketen pro Sekunde, 25 % bei 20.
Das Programm selbst braucht unverändert unter 1 % eines Kerns und 16 MB Arbeitsspeicher.

Was die Zahlen sagen und was nicht:

- „Dezent“ und „Aus“ liegen gleichauf. Einzelne Läufe streuten zwischen 16 und 21 %, das ist
  mehr als der Abstand der beiden Stufen. „Dezent“ kostet nur dann mehr, wenn gerade ein
  Anlass läuft.
- „Voll“ ist fast so teuer wie Version 4. Dauernde Bewegung lässt sich nicht billig machen.
  Wer FPS im Spiel braucht, lässt „Voll“ aus.
- Die Messung lief in einem Testrechner ohne Grafikkarte mit einem nachgebauten Spiel. Dort
  zeichnet der Prozessor, was bei dir die Grafikkarte zeichnet. Die absoluten Zahlen sind auf
  deinem PC andere, das Verhältnis zeigt aber, wie viel weniger gezeichnet wird. Wie viele FPS
  das im Spiel bringt, lässt sich nur bei dir messen.

Wenn es noch sparsamer sein soll: Bildrate „Sparsam“ wählen und Fenster ausblenden.

**Typ-79-C** arbeitet anders. Sein Bild entsteht laufend neu, mit höchstens 30 Bildern je Sekunde (bis 5.11 mit rund
60, seit 5.13 wahlweise 20 oder 15 und nur, wenn sich etwas geändert hat), und die Grafikkarte rechnet Leuchten,
Raster und Überstrahlen dazu. Das kostet mehr als die anderen Ansichten, seit 5.12 aber nur noch einen Bruchteil von
vorher. Mit einer Grafikkarte ist es nicht gemessen: Im Testrechner gibt es keine. Was dort gemessen ist, steht bei
„Leistung“ und „Ruhe im Bild“ unter „Bedienung: Typ 79“. Läuft das Spiel auf demselben PC schon an der Grenze, tippe
in den Optionen auf „Sparsam einstellen“, lass Typ-79-C auf dem zweiten Rechner laufen, oder nimm eine der anderen
Ansichten. Ist das Fenster verdeckt, zeichnet der Browser nichts, nur der Flugschreiber läuft weiter.


## Tablet und Handy

1. Rechtsklick auf das Symbol, „Tablet verbinden“. Dort „Netzmodus einschalten“ wählen, die Warnung lesen und mit
   „Verstanden, einschalten“ bestätigen.
2. Windows fragt einmal, ob SC Cockpit im privaten Netz erreichbar sein darf: erlauben.
3. QR-Code mit dem Tablet scannen.

Die Adresse enthält einen Schlüssel. Ohne ihn kommt niemand hinein, und von außerhalb des
Heimnetzes wird jede Anfrage abgelehnt. Das gilt für alle Ansichten. Passphrase und
Einstellungen des Programms (Netzmodus, Monitor, Aktionen) lassen sich nur am PC ändern. Vom
Tablet aus änderbar sind Profile und Sprache, also nur, was die Anzeige betrifft. Ohne
Netzmodus ist das Programm von anderen Geräten aus gar nicht erreichbar.

Der Netzmodus spricht im Heimnetz unverschlüsseltes HTTP: Die Anzeige, deine Tastendrücke und der Schlüssel gehen im
Klartext über das Netz. Nutze ihn nur in einem Netz, dem du vertraust, nicht in einem Gäste- oder öffentlichen WLAN,
und leite den Port nie ins Internet weiter. „Neuen Schlüssel erzeugen“ auf der Seite „Tablet verbinden“ sperrt alle
bisher verbundenen Geräte aus. Einzelheiten: `SECURITY.md` im Repository.

Seit 5.15.0 sagt SC Cockpit das vor dem Einschalten selbst: Die Warnung erscheint in den Optionen jeder Ansicht, auf
der Seite „Tablet verbinden“ und in der Einrichtung, und ohne „Verstanden, einschalten“ bleibt der Netzmodus aus. Der
Eintrag „Netzmodus“ im Menü des Symbols schaltet nur noch aus. Ist der Netzmodus aus, öffnet er „Tablet verbinden“
mit der Warnung. War der Netzmodus vor dem Update schon an, bleibt er an, ohne Frage.

Ein Tablet beginnt im Profil „Tablet“ und merkt sich danach sein Profil selbst. So behalten
Monitor und Tablet ihre eigene Ansicht und Anordnung, und beide stehen nach dem Neustart
wieder so da. Sollen beide dasselbe zeigen, wähle auf beiden dasselbe Profil.


## Was das Spiel nicht meldet

Diese Dinge fehlen in der Telemetrie 5.0 und lassen sich deshalb nicht anzeigen oder steuern:
Spielerzahlen, einzelne Türen (nur alle gemeinsam), Typ der anfliegenden Rakete, Auslösen von
Täuschkörpern, Raketenbestand, Bergbau- und Scanwerte, Fluglage (Nicken, Rollen), Reparieren, den Zustand einzelner
Rumpfteile, die Panzerung und die Richtung eines Treffers (siehe „Schaden am Schiffsbild“), die Form des
Schiffs (gemeldet wird nur der Name seiner Klasse, siehe „Draufsicht des Schiffs“), Zustand und Auslösen von
Quantum Snare, Quantum Dampener und EMP, Punktverteidigung (PDC), und ob dich jemand aus dem Sprung holt oder
deinen Antrieb sperrt (siehe „Abgebrochener Quantensprung“ und „Interdiction und EMP“).
Rüstung und Waffen zu Fuß stehen ebenfalls nicht in der Telemetrie: sie werden aus der
`Game.log` gelesen, wenn du das einschaltest (siehe „Optionen“). Welche Blueprints und welche Schiffe du besitzt, meldet das Spiel gar nicht; was
SC Cockpit stattdessen zeigt, steht unter „Inventar“. Schiffs-, Waffen- und Gegenstandswerte stammen aus dem Datenstand
5.0 LIVE (Build 13468618) und gelten ab Werk.


## Wenn etwas nicht geht

- **„WARTE AUF SPIEL“ oder „Kein Spiel“**: Spiel läuft nicht oder „Game Telemetry“ ist aus.
- **Passphrase abgelehnt oder fehlt**: unter Optionen, „Verbindung und Demo“ die Passphrase aus
  den Spieloptionen eintragen (nur am PC). Liegt das Spiel in einem ungewöhnlichen
  Ordner, trage ihn in `sc-cockpit.json` unter `sc_ordner` ein, zum Beispiel
  `"D:\\Spiele\\StarCitizen"`.
- **Tasten sind blass**: „Game Telemetry Actions“ im Spiel einschalten.
- **Kampf und Turret sehen seit 5.19 anders aus**: Die reduzierte Kampfansicht ist jetzt ab Werk an. Zur gewohnten
  Ansicht geht es unter Optionen, „Testfunktionen“: „Reduzierte Kampfansicht“ ausschalten. Die Wahl gilt für das
  Profil in allen drei Ansichten. In der Klassik kommt damit auch deine eigene Anordnung der Fenster zurück.
- **Das Update meldet etwas zum Herkunftsnachweis**: Es wurde nichts eingebaut, die bisherige Version läuft weiter.
  Was die Meldungen bedeuten und wie du von Hand aktualisierst, steht unter „Updates“.
- **Hänger oder Aussetzer**: „Messprotokoll“ einschalten (Optionen, Programm, am PC), spielen, danach „Messprotokoll
  speichern“. Der Knopf ist grau, solange es keine Aufzeichnung gibt, und darunter steht, von wann die letzte ist.
  Speichern geht auch noch, wenn das Messprotokoll wieder ausgeschaltet ist. Alle fünf Sekunden kommt eine Zeile dazu: Datenpakete, Lücken, Rechenzeit, Bildfolge der Anzeigen. Seit
  5.14.0 steht dabei, unter welchen Umständen gemessen wurde: je Anzeige, wie lange die Seite sichtbar war und den
  Fokus hatte, die Größe von Fenster und Bildschirm, ihre Güte-Einstellungen (in Typ-79-C etwa Güte, Auflösung,
  Bildrate, Krisseln) und wie viele Bilder sie rechnete. Am PC hält das Programm fest, ob das Spiel, das eigene
  Cockpit-Fenster oder etwas anderes vorn war (unter Windows und unter Linux mit X11, sonst fehlt die Angabe).
  Welches andere Programm vorn war, liest es nicht aus. Als Hänger (`haenger`, `max_hang_ms`) zählt nur, was die
  Seite aufhielt, während sie sichtbar war. Eine verdeckte Seite hält der Browser von sich aus an, nach einigen
  Minuten ganz: Das steht seit 5.14.1 als `geschlafen_s` in der Zeile und ist kein Fehler. Läuft das Spiel nicht,
  nennen die Zeilen keine Spielwerte, und der Grund steht einmal da (`strom_ende`), die Versuche sind gezählt
  (`versuche`). Seit 5.21.2 steht jeder Wechsel einer Warnleuchte des Schiffs da (`leuchten`). Namen, Passphrase, Kontostand, Ort und Server stehen nicht
  darin. Die Dateien liegen im Ordner `messung` neben dem Programm, höchstens fünf zu je 4 MB. Gesendet wird nichts.
- **„Keine Daten“ (Klassik, Leitstand) oder „SPIEL STUMM“ (Typ 79)**: Das Spiel schickt gerade keine Daten, etwa in
  einem langen Quantensprung. Die letzten Werte bleiben stehen, SC Cockpit wartet bis zu drei Minuten. Seit 5.15.2
  nennt der Hinweis in Klassik und Leitstand das Alter der letzten Daten („Letzte Daten vom Spiel vor 12 s.“),
  Typ-79-C zeigt es als „Daten stumm 12 S“.
- **Ausrüstung, Verletzungen, Käufe oder neue Blueprints fehlen**: Ist „Game.log des Spiels auswerten“ eingeschaltet
  (Optionen, „Programm“, am PC)? Seit 5.15.0 ist der Schalter ab Werk aus. Die Ansichten sagen es unter „Zu Fuß“ dazu.
- **Rüstung bleibt leer, obwohl der Schalter an ist**: „Diagnose speichern“ (Optionen, Programm), am besten bei
  laufendem Spiel. Die Datei zeigt die Ausrüstungszeilen deines eigenen Spielers aus der `Game.log` mit Platz und
  Gegenstand, ohne Passphrase und ohne Spielernamen. Schick sie mir, dann passe ich die Erkennung an.
- **Die Einrichtung kommt bei jedem Start**: Sie gilt erst als abgeschlossen, wenn du im letzten Schritt „Fertig“
  drückst. Bis dahin zeigt die Startadresse am PC sie wieder.
- **Der Netzmodus lässt sich im Menü des Symbols nicht einschalten**: Das ist seit 5.15.0 so gewollt. Der Eintrag
  öffnet „Tablet verbinden“, dort bestätigst du die Warnung.
- **Nach einem Umzug kommt das Tablet nicht mehr herein, oder Discord will neu eingerichtet werden**: Die Zugangsdaten
  sind an dein Benutzerkonto und dieses Gerät gebunden (seit 5.15.0). Kopierst du den Ordner auf einen anderen PC,
  wechselst das Konto oder setzt das System neu auf, kann SC Cockpit sie dort nicht lesen. Es erzeugt dann einen neuen
  Netzschlüssel und sagt das in den Optionen unter „Programm“: Verbinde Tablets über „Tablet verbinden“ neu. Die
  Passphrase liest es wieder aus dem Spielprofil, und Discord richtest du neu ein. Nutzen zwei Benutzerkonten
  denselben Ordner, passiert das bei jedem Wechsel: Gib dann jedem Konto einen eigenen Ordner.
- **Wieder eine unsinnige Zahl**: Schick mir ein Foto und, wenn möglich, die Diagnose. Der
  Filter fängt bisher Werte ab, die das Spiel als „kein Wert“ mit einer Riesenzahl meldet.
- **Einstellungen sind nach dem Neustart weg**: Sollte seit 5.2 nicht mehr vorkommen, weil sie
  im Programm liegen. Prüfe, ob neben `SC-Cockpit.exe` eine `profile.json` entsteht. Startest
  du das Programm direkt aus der ZIP, liegt es in einem temporären Ordner, den Windows leert.
  Das Programm merkt das, legt Einstellungen und Profile dann unter
  `%APPDATA%\SC Cockpit` ab und weist in den Optionen darauf hin. Entpackst du die ZIP danach in einen
  eigenen Ordner, übernimmt es sie beim ersten Start von dort.
- **Falsche Sprache**: Optionen, „Sprache“. „Automatisch“ richtet sich nach der
  Sprache des Browsers, nicht nach der von Windows.
- **Die Anordnung ist verstellt**: Klassik und Leitstand: Optionen, „Automatisch anordnen“ oder „Alles
  zurücksetzen“. Oder das Profil zurücksetzen.
- **Typ-79-C zeigt nur einen Hinweis**: Meldet die Seite, dass WebGL 2 fehlt, kann dieser Browser oder diese
  Grafikkarte die 3D-Grafik nicht darstellen: Nimm Klassik oder Leitstand.
- **Typ-79-C ist zu klein zum Lesen**: Die Ansicht ist für einen großen Bildschirm gezeichnet. Auf Handy und kleinem
  Tablet nimm Klassik oder Leitstand.
- **Typ-79-C ruckelt**: Optionen, Darstellung, „Sparsam einstellen“. Der Knopf stellt Güte, Auflösung, Bildrate,
  Bewegung, Krisseln und Puls-Animation auf die sparsamste Fassung und nennt, was er geändert hat. Hilft das nicht,
  nimm eine der anderen Ansichten, sie brauchen viel weniger Rechenleistung.
- **Die Ansicht MFD, Typ-79-A oder Typ-79-B ist weg**: MFD und Typ-79-B gibt es seit 5.9.1 nicht mehr, Typ-79-A seit
  5.10. Die Auswahl beim Start zeigt die drei Ansichten, die es gibt. Deine Einstellungen der anderen Ansichten sind
  unverändert.
- **Die Auswahl der Ansicht kommt bei jedem Start**: dort „Nicht mehr fragen“ ankreuzen und die Ansicht wählen.
- **Die Auswahl kommt nicht mehr, du willst aber wechseln**: Optionen, „Ansicht“, oder die Adresse `/start`.
- **Port belegt**: `port` in `sc-cockpit.json` ändern.
- **Kein Fenster**: Ohne Edge oder Chrome öffnet sich das Dashboard im Standardbrowser.
  Mit `"browser": "C:\\Pfad\\zum\\browser.exe"` in `sc-cockpit.json` wählst du einen anderen.

Neben dem Programm entstehen `sc-cockpit.json` (Einstellungen des Programms), `profile.json`
(die drei Profile), `handel.json` (Kassenbuch), `inventar.json` (Blueprints und Schiffe), `sc-cockpit.log`
(Protokoll) und `browser-profil` (eigenes Browserprofil nur für das Dashboard). Passphrase, Netzschlüssel und
Discord-Zugang stehen in `sc-cockpit.json` seit 5.15.0 verschlüsselt unter `geschuetzt`. Trägst du dort von Hand
eine `passphrase` ein, gilt sie, und das Programm legt sie kurz nach dem Start verschlüsselt ab.

Nach einem Spiel-Patch: die Ordner `sc/game/telemetry/v1` aus der neuen SDK nach
`proto\sc\game\telemetry\v1\` neben das Programm legen, sie haben dann Vorrang.

Zum Ausprobieren ohne Spiel: Optionen, „Verbindung und Demo“, Schalter „Demo-Daten zeigen“. In der klassischen Ansicht
und im Leitstand spielt die Demo in drei Minuten einen Flug mit Raketenwarnung, Quantensprung, Landung und Ausstieg
durch. In Typ-79-C zeigt die Demo zu jedem Reiter passende Werte. Tod, Raketenwarnung und ein Schiff mit Interdiction
führst du in allen Ansichten über die Optionen vor.


## Neu in 5.23.0

- **Reisen zwischen Sternsystemen.** Nach dem Flug durch einen Sprungpunkt melden alle drei Ansichten die Ankunft, etwa
  „Nyx → Pyro“, mit der Dauer im Sprungtunnel. Auch Einflug und gescheiterter Durchflug werden gemeldet und stehen im
  Flugschreiber. Abschalten lässt sich der Hinweis unter Optionen, Hinweise. Siehe „Reise in ein anderes Sternsystem“.
- **Die Animation dreht sich im Tunnel.** In Typ-79-C und in Klassik (Stufe „Voll“) drehen sich die Sternstreifen wie
  in einem Wurmloch. Alle Ansichten zeigen dabei, wann du etwa herauskommst.
- **Keine 204 G mehr.** Die G-Last, die das Spiel im Tunnel meldet, zählt nicht mehr für Anzeige, Spitzenwert und Kurve.


## Neu in 5.22.1

- **Ruhigerer Quantensprung in Typ-79-C.** Feine, kurze Sternstreifen statt langer, heller Strahlen, etwa halb so
  schnell wie bisher. In der Mitte stehen nur noch die Zielmarke, das Ziel und die Reststrecke, und die Streifen enden
  über den vier Kästen mit den Werten des Antriebs.


## Neu in 5.22.0

- **Farbschema „Hornet“ für Typ-79-C.** Die Farbtöne sind am Cockpit der F7A Hornet Mk II gemessen: helles Mint für
  Werte, Schrift und Rahmen, Stahlblau für Beschriftung und feine Linien. Zu finden unter Optionen, Darstellung.
- **„Störung behoben“.** Alle drei Ansichten sagen jetzt auch, wenn eine rote Störung vorbei ist. Abschalten lässt
  sich das unter Optionen, Hinweise. Siehe „Störung behoben“.
- **Kein falscher Alarm beim Einschalten.** Das Schild leuchtet beim Hochfahren fünf bis sieben Sekunden rot, auch
  Triebwerke und Waffen blitzen kurz auf. Das galt als Störung. Jetzt gilt eine Anlage so lange als „aus“. Bleibt sie
  fünfzehn Sekunden rot oder gab es in den letzten zehn Sekunden einen Treffer, kommt die Störung wie gewohnt.
- **Keine Waffenzeile im NAV-Modus.** „Waffen: 6 von 6 nicht bereit“ steht dort nicht mehr in der Liste des
  Flugschreibers.


## Neu in 5.21.3

- **Eine neue Version ist nicht mehr zu übersehen.** Oben steht dann in allen drei Ansichten ein Knopf mit ihrer
  Nummer, bis du aktualisiert hast. Bisher war es ein winziger Punkt, und in Typ-79-C fehlte er ganz. Gesucht wird
  beim Start und alle drei Stunden statt einmal am Tag. Eingebaut wird weiter nur, wenn du es anklickst.
- **„Messprotokoll speichern“ ist grau, solange es nichts zu speichern gibt.** Sonst steht darunter, von wann die
  letzte Aufzeichnung ist.
- **Keine erfundene Lücke im Flugschreiber.** War das Spiel beendet und das Cockpit verdeckt, stand nach dem
  Zurückkehren „Lücke in der Aufzeichnung“ in der Liste. Wirkliche Lücken nennt sie weiter.


## Neu in 5.21.2

- **„Radar erfasst uns“ statt „Störung: Radar“.** Die Leuchte RADR meldet sehr wahrscheinlich nicht, dass dein Radar
  defekt ist, sondern dass dich ein fremdes Radar erfasst hat. So heißt sie jetzt in allen drei Ansichten, und als
  Defekt zählt sie nirgends mehr: nicht am Schiffsbild, nicht bei Wartung und Vorflugcheck, nicht im Flugschreiber.
  Mehr dazu unter „Radar erfasst uns“.
- **Der Flugschreiber läuft bei verdecktem Fenster weiter.** Liegt das Spiel über dem Cockpit, zeichnet er trotzdem
  jede Sekunde auf. Eine Lücke heißt jetzt „Lücke in der Aufzeichnung“ statt „Keine Daten“.
- **Das Messprotokoll schreibt jeden Wechsel der Warnleuchten mit.** Damit lässt sich nach einem Kampf nachsehen, was
  eine Leuchte bedeutet.


## Neu in 5.21.1

- **Keine falschen Zeilen mehr beim Ein- und Ausschalten.** Die ersten Aufnahmen vom echten Spiel zeigten im
  Flugschreiber „Wasserstoff unter 20 %“, rote Störungen und „Gegenmaßnahmen aufgefüllt“, ohne dass etwas war. Der
  Wasserstoff zählt jetzt nur bei laufendem Schiff und nach drei Sekunden, eine Störung nach fünf Sekunden (nach
  einem Treffer sofort), und der Bestand an Gegenmaßnahmen darf sich nach dem Einsteigen fünf Sekunden setzen.
- **Vorflugcheck und Nachfrage nach der Landung:** Bei abgeschaltetem Schiff steht beim Wasserstoff „unbekannt“
  ohne Farbe, und die Nachfrage lässt ihn weg. Auch die Meldung „Wasserstoff knapp“ in Klassik und Leitstand kommt
  nur noch bei laufendem Schiff.
- Die Warnleuchten der drei Ansichten zeigen weiter genau das, was das Spiel meldet.


## Neu in 5.21.0

- **Flugschreiber als eigenes Fenster, in allen drei Ansichten.** Die letzten Minuten deiner eigenen Flugdaten als 13
  Kurven, daneben eine Liste der Ereignisse mit Uhrzeit: Raketen, Treffer, Schilde, Störungen, Quantensprung, Landung
  und mehr. Ein Tipp auf ein Ereignis zeigt die Werte dieses Augenblicks. Alles dazu steht unter „Flugschreiber“.
- **Der Knopf steht überall an derselben Stelle,** bei Optionen und Sperre: in Klassik in der Kopfzeile, im Leitstand
  rechts in der Reiterleiste, in Typ-79-C im Fenster „Konto und Netz“. Er sendet nichts an das Spiel und geht darum
  auch mit Sperre.
- **Nach dem Tod blendet er sich ein** und zeigt die Aufnahme bis zum Tod, sobald die Todesszene vorbei ist.
  Abschalten: „Nach dem Tod einblenden“ im Fenster oder in den Optionen. Dann erinnert eine Marke am Knopf.
- **Dauer wählbar:** Optionen, „Flugschreiber“: 1, 5 oder 10 Minuten. Ab Werk sind es 5.
- **Speichern als Bericht oder Bild.** „Bericht speichern“ legt eine HTML-Datei mit Kurven, Ereignissen und
  Messwerten ab, „Bild speichern“ ein PNG. Der Name deiner Figur steht nicht darin.
- **Der kleine Flugschreiber** in Klassik und im Leitstand zeigt jetzt die ganze gewählte Dauer. Bisher stand „letzte
  5 Minuten“ darüber, gezeichnet waren nur die letzten zwei. Ein Tipp darauf öffnet das große Fenster.
- **Deine Daten:** Aufgezeichnet wird nur, was das Spiel über dein eigenes Schiff und deine eigene Figur meldet. Die
  Aufzeichnung bleibt im Browser auf deinem Gerät, übersteht das Neuladen, endet mit dem Schließen des Tabs und lässt
  sich in den Optionen sofort leeren. Das Programm speichert nichts davon, und nichts davon geht ins Netz.
- **Ohne Daten keine Entwarnung:** Schweigt das Spiel länger als zehn Sekunden, steht im Fenster „Keine Daten“. Eine
  Raketenwarnung verschwindet dann nicht stillschweigend.
- **Geprüft nur mit dem nachgebauten Spiel.** Wie das echte Spiel Treffer, Schilde und den Tod zeitlich meldet, zeigt
  erst ein Flug.

## Neu in 5.20.0

Neu ist der Vorflugcheck: Am Boden zeigen alle drei Ansichten Zeile für Zeile mit Ampel, ob das Schiff startklar
ist. Genauer steht es unter „Vorflugcheck“.

- **Zehn Zeilen mit Ampel:** Schilde, Rumpf, Wasserstoff, Quantum, Waffen, Decoys, Noise, Türen, Anlagen und
  Warnleuchten, jede grün, gelb oder rot. Der Vorflugcheck zeigt nur an und löst nichts aus. Er ist ab Werk an und
  lässt sich in den Optionen unter „Vorflugcheck“ ausschalten.
- **Eigenes Soll je Schiff und Sitz:** „Soll merken“ hält fest, welche Waffen und wie viele Decoys und Noise an Bord
  sein sollen. Danach steht dort etwa „Waffen 6 / 6“, „Decoys 14 / 48“, „Noise 0 / 5“. Ohne eigenes Soll gilt für
  Decoys und Noise der Bestand ab Werk, die Waffen bleiben ohne Wertung.
- **Wo er steht:** in der Klassik im Fenster „Checkliste“ und kurz im neuen Feld „Vorflugcheck“ bei den
  Fluginstrumenten, im Leitstand im Feld „Checkliste“ der Blätter „Leitstand“ und „Flug“, in Typ-79-C als erste Seite
  bei den Schiffsdaten.
- **Einstellbar:** Jede Zeile lässt sich abwählen, und die Grenzen für Gelb und Rot stellst du je Wert selbst ein.
- **Hinweis beim Abheben:** Hebst du mit einer roten Zeile ab, nennt eine Meldung einmal, was rot war. Abschaltbar.
- **Geändert:** Die Checkliste von Klassik und Leitstand zeigt am Boden den Vorflugcheck statt der festen Liste „Vor
  dem Start“. Im Blatt „Leitstand“ steht am Boden das Feld „Checkliste“ an der Stelle des Felds „Quantum“. Mit
  ausgeschaltetem Vorflugcheck ist beides wie zuvor.
- **Was er nicht weiß:** Raketenvorrat und Munition meldet das Spiel nicht. Waffen, Decoys und Noise meldet es nur an
  einem Platz mit Waffensteuerung. Mit dem echten Spiel ist der Vorflugcheck noch nicht geprüft.

## Neu in 5.19.0

Kampf und Turret zeigen von Haus aus die reduzierte Kampfansicht. Wer die gewohnte Ansicht lieber hat, schaltet im
Menü zurück.

- **Reduzierte Kampfansicht ab Werk an**, in allen drei Ansichten und auch für bestehende Profile. Zurück zur
  gewohnten Ansicht: Optionen, „Testfunktionen“, „Reduzierte Kampfansicht“ ausschalten. Der Schalter gilt für das
  Profil und damit in allen drei Ansichten. Wer ihn in 5.17 oder 5.18 schon benutzt hat, behält seine Wahl.
- **Nichts geht verloren.** In der Klassik bleibt deine eigene Anordnung von Kampf und Turret gespeichert und kommt
  mit dem Ausschalten zurück. In Typ-79-C bleibt das gewohnte Blatt als zweites erreichbar.
- **Turret mit Reiseanzeige.** Die reduzierte Ansicht zeigt in Turret „Ankunft in“ mit dem Ziel und „Reststrecke“
  statt Decoys und Noise. So sieht am Geschütz jeder wie in der gewohnten Turret-Ansicht, wohin der Sprung geht und
  wie lange er noch dauert. Kampf zeigt weiter Decoys und Noise.
- **Weiter eine Testfunktion.** Am echten Spiel ist sie nicht erprobt und kann sich noch ändern. Die Warnschwellen und
  ihre Vorgaben bleiben, und die Töne bleiben ab Werk aus. Siehe „Reduzierte Kampfansicht (Testfunktion)“.
- **Text der Version.** Auf GitHub und in Discord führt der Text einer Version jetzt alles auf, was seit der vorigen
  Veröffentlichung dazugekommen ist. Zu 5.19.0 stehen dort deshalb auch 5.17.0, 5.16.0 und 5.15.2 vollständig: Sie
  sind nie einzeln erschienen und stecken seit 5.18.0 im Programm.

## Neu in 5.18.0

Trading rechnet die ganze Rundreise mit Rückfracht, lernt aus deinen eigenen Fahrten, wie lange eine Route dauert, und
hat sechs neue Filter. Alles steht unter „Trading“ genauer.

- **Rückfracht.** Zu jeder Route sucht SC Cockpit am Ziel die Ware, die am Einkaufsort am meisten einbringt. Die Liste
  zeigt den Gewinn hin und zurück und nennt die Rückfracht mit ihrem Anteil; kaUEC/h gilt für die ganze Rundreise.
  Rückfracht zählt nur mit, wenn die Rundreise damit je Stunde mehr bringt. „Als Plan übernehmen“ legt auf Wunsch
  beide Pläne an. Die Taste „Rückfracht“ über der Liste schaltet das ab.
- **Eigene Routen.** SC Cockpit misst bei jedem Handel aus der `Game.log` die Zeit vom Einkauf bis zum Verkauf. Die
  Tabelle „Eigene Routen“ (bei den Trading-Logs) zeigt je Route und Schiff die Durchgänge, die typische Dauer, den
  typischen Gewinn und kaUEC/h. Typisch ist der Median der letzten 20 Durchgänge, damit eine einzelne Unterbrechung
  wenig verfälscht.
- **Gemessene statt geschätzter Dauer.** Ab drei Durchgängen mit demselben Schiff rechnet das Handelspotenzial auf
  dieser Strecke mit deiner gemessenen Dauer. Hinter kaUEC/h steht dann die Zahl der Durchgänge, etwa „(12×)“.
  Gemessene Strecken zeigen meist weniger kaUEC/h als nie geflogene: In der Messung stecken Start, Landung und
  Wartezeiten, die die Schätzung nicht kennt.
- **Sechs Filter:** nur Orte mit automatischem Be- und Entladen, keine Orte auf Planeten und Monden, einzelne Orte
  ausschließen (auch mit einem Tipp im Fenster der Route), Mindestreserve auf dem Konto, Höchstalter der Preise, nur
  Kisten ab 8, 16, 24 oder 32 SCU. Die Taste „Filter“ zeigt, wie viele gerade wirken.
- **Kistengrößen.** Die Menge einer Route lässt sich immer aus Kisten zusammensetzen, die Einkaufs- und Verkaufsort
  laut UEX handeln. Nimmt das Ziel nur kleinere Kisten, als der Einkaufsort anbietet, warnt das Fenster der Route.
- **Geändert:** Die Minuten zum Be- und Entladen (ab Werk 10) zählen je Ladung, bisher einmal je Rundreise. Ohne
  Rückfracht bleibt die Zahl gleich. Nach dem Update lädt SC Cockpit die Preise einmal neu, weil die Kistengrößen
  dazukommen.
- **Grenzen:** Gemessen ist nur, was die `Game.log` meldet; ohne „Game.log des Spiels auswerten“ (Optionen, ab Werk
  aus) kommt kein Durchgang dazu, und die Tabelle sagt das. Automatisches Beladen, Kistengrößen und Preise sind
  Angaben von Spielern an UEX und können falsch oder veraltet sein. Mit dem echten Spiel ist das alles noch nicht
  geprüft.

## Neu in 5.17.0

- **Reduzierte Kampfansicht als Testfunktion, in allen drei Ansichten.** Kampf und Turret gibt es jetzt auch in einer
  Fassung mit wenigen großen Werten: das Schiff mit seinem Schildring groß in der Mitte, daneben Rumpf, Schild, „Waffen
  bereit“, Flugmodus, Decoys, Noise und Boost, der Raketenwarner klein daneben. Sie ist ab Werk aus und steht in den
  Optionen unter „Testfunktionen“. Typ-79-C bekommt dafür ein erstes Blatt „Übersicht“, der Leitstand ein eigenes
  Blatt neben dem Anlagenschema, die Klassik eine eigene Anordnung mit dem neuen Fenster „Kampfwerte“.
- **Einstellbare Warnschwellen.** Ab welchem Wert Schild, Rumpf, Decoys, Noise und Boost gelb und ab welchem sie rot
  werden, stellst du in den Optionen selbst ein. Die Grenzen färben nur die reduzierte Kampfansicht. Alle anderen
  Anzeigen bleiben, wie sie sind.
- **Der Rumpf zeigt, wie schnell er fällt.** Neben der Zahl steht dort die Veränderung über die letzten zehn Sekunden.
- **Schweigt das Spiel, gibt Typ-79-C keine Entwarnung mehr.** Nach zehn Sekunden ohne Daten nehmen alle Ansichten
  eine Raketenwarnung zurück (seit 5.15.2). Der Raketenwarner von Typ-79-C sagte dann „Keine Bedrohung“. Jetzt sagt er
  „Keine Daten“, wie das Fenster „Raketenabwehr“ in Klassik und Leitstand, bis das Spiel sich wieder meldet.
- **Was bleibt:** Ausgeschaltet sieht alles aus wie zuvor. Es gibt keine neuen Töne, und die Töne bleiben ab Werk aus.
  Am echten Spiel ist die Funktion noch nicht erprobt, darum heißt sie Testfunktion. Siehe „Reduzierte Kampfansicht
  (Testfunktion)“.

## Neu in 5.16.0

- **Die Update-Funktion prüft den Herkunftsnachweis selbst.** Bisher verglich sie Größe und Prüfsumme mit dem, was
  GitHub nennt. Jetzt holt sie vor dem Einbau auch die signierte Bescheinigung zum Paket und prüft sie: gebaut vom
  Ablauf „Version veröffentlichen“ dieses Repositorys, vom Stand `main`, in einem freigegebenen Lauf, unter dem Namen
  der angebotenen Version. Erst danach packt sie aus und startet die neue Version zur Probe. Solange sie prüft, steht
  im Abschnitt „Updates“ „Herkunft des Pakets wird geprüft …“.
- **Passt der Nachweis nicht, bleibt alles, wie es ist.** Die Meldung sagt, ob er sich nicht laden ließ, fehlt oder
  nicht bestätigt werden konnte. Was dann zu tun ist, steht unter „Updates“.
- **Keine neue Bibliothek, kein weiterer Server.** Die Prüfung ist eigener Quelltext mit den Bordmitteln von Go.
  Die Schlüssel von Sigstore, gegen die sie prüft, bringt das Programm als feste Kopie mit. Gefragt wird nur GitHub.
  Die offizielle Bibliothek von Sigstore dient als Gegenprobe in den Tests und steckt nicht im Programm.
- **Greift ab dem Update danach.** Auf 5.16.0 bringt dich noch die Update-Funktion deiner bisherigen Version, die
  den Nachweis nicht prüft. Ab 5.16.0 prüft das Programm jedes weitere Update.
- **Vor dem Veröffentlichen** prüfen jetzt zwei Programme die neuen Pakete so, wie es die Update-Funktion tut: das
  eben gebaute und das der bisher neuesten Version. Lehnt eines ab, erscheint keine Version.
- **Was bleibt:** Das Programm ist weiter nicht signiert, die Windows-Warnung beim ersten Start bleibt. Der Nachweis
  sagt, woher ein Paket stammt, nicht, ob es fehlerfrei ist. Ein SC Cockpit, das lange kein Update bekommen hat, kann
  neuere Nachweise irgendwann nicht mehr prüfen und braucht dann einmal den Weg von Hand. Grenzen der Prüfung:
  `SECURITY.md` im Repository.

## Neu in 5.15.2

- **Die Summe im Fenster „Waffen“ zählt alle Waffen.** In Klassik und Leitstand zählten Alpha, DPS und Reichweite nur
  die ersten acht gemeldeten Waffen. Meldet das Spiel mehr als acht, stehen jetzt sieben Zeilen da und „… und n
  weitere“, und die Summe gilt für alle. Neben dem Namen der Gruppe steht neu, wie viele ihrer Waffen bereit sind.
- **Bei einer bloßen Aufschaltung heißt der Rat „bereithalten“.** Bisher nannte die ausführliche Liste dieselben
  Schritte wie bei einer Rakete im Anflug. Ausgeworfen wird jetzt erst im Anflug.
- **Verstummt das Spiel mitten in einer Raketenwarnung,** endet der Warnton nach drei Sekunden, und nach zehn Sekunden
  nehmen alle Ansichten die Warnung zurück. Bisher lief der Ton in Klassik und Leitstand weiter, bis das Spiel sich
  wieder meldete.
- **Der Hinweis „Keine Daten“ nennt das Alter der letzten Daten** (Klassik und Leitstand).
- Töne sind weiter ab Werk aus.

## Neu in 5.15.1

- **Am Programm ändert sich nichts.** Neu ist, wie eine Version entsteht.
- **Herkunftsnachweis für die Pakete.** Zum Windows- und zum Linux-Paket legt der Bau auf GitHub eine signierte
  Bescheinigung ab: Prüfsumme, Repository, Commit und der Lauf, der es gebaut hat. Mit dem GitHub-Werkzeug `gh` prüfst
  du ein geladenes Paket selbst, der Aufruf steht unter „Updates“. Das zeigt, woher ein Paket stammt, nicht, dass es
  fehlerfrei ist.
- **Veröffentlicht wird erst nach einer Freigabe.** Der Ablauf, der eine Version baut, hält an, bis der Betreuer ihn
  auf GitHub mit seinem Konto freigibt. Er prüft den Herkunftsnachweis selbst, bevor er veröffentlicht.
- **Was bleibt:** Die Windows-Warnung beim ersten Start, denn das Programm ist weiter nicht signiert. Die
  Update-Funktion prüft wie bisher Größe und Prüfsumme. Einzelheiten und Grenzen stehen in `SECURITY.md` im Repository.

## Neu in 5.15.0

- **Einrichtung beim ersten Start.** Am PC führt SC Cockpit einmal durch die fünf Schalter, die die Regeln des
  Spiels, deine Sicherheit oder deine Daten berühren: Tasten für Spielaktionen, `Game.log`, Netzmodus, Preise von UEX
  und Suche nach Updates. Zu jedem steht, was er tut, was du dazu wissen solltest und wo es nachzulesen ist, etwa in
  den Bedingungen von RSI für Werkzeuge. Jede Änderung gilt sofort, mit „Fertig“ ist die Einrichtung abgeschlossen,
  danach folgt wie bisher die Auswahl der Ansicht. Wieder öffnen: Optionen, „Programm“, „Einrichtung öffnen“. Tablets
  und Handys sehen sie nicht.
- **Wer schon eine ältere Version nutzt,** sieht die Einrichtung nach dem Update einmal, mit den bisherigen
  Einstellungen. Geändert wird nur, was du selbst umstellst.
- **`Game.log`: sichtbarer Schalter, ab Werk aus.** „Game.log des Spiels auswerten“ steht jetzt in den Optionen unter
  „Programm“ und in der Einrichtung. Bei einer neuen Installation ist er aus: RSI hat die Datei nicht ausdrücklich als
  Schnittstelle für Werkzeuge freigegeben, darum entscheidest du selbst. Ausgeschaltet öffnet SC Cockpit weder die
  `Game.log` noch die älteren Protokolle des Spiels. Ausrüstung und Verletzungen unter „Zu Fuß“ bleiben dann leer,
  Blueprints trägst du von Hand ein, das Kassenbuch kennt nur den Kontostand, und zerstörte Schiffe erkennt es nicht.
  Der Schalter wirkt sofort. Nach einem Update bleibt das Mitlesen an, bis du es ausschaltest.
- **Netzmodus nur noch mit bestätigter Warnung.** Vor dem Einschalten steht da, dass der Netzmodus unverschlüsselt
  überträgt und wer dann mitlesen kann. Erst „Verstanden, einschalten“ schaltet ein: in den Optionen aller drei
  Ansichten, auf der Seite „Tablet verbinden“ und in der Einrichtung. Das Menü am Symbol schaltet nur noch aus und
  öffnet sonst „Tablet verbinden“. Ist der Netzmodus schon an, bleibt er an. An der Übertragung selbst ändert sich
  nichts, sie ist weiter unverschlüsselt.
- **Zugangsdaten liegen verschlüsselt in den Einstellungen.** Das betrifft den Netzschlüssel, eine von Hand
  eingetragene Passphrase, das Client Secret und die Anmeldung bei Discord. Unter Windows schützt sie die
  Datenschutz-Schnittstelle des Systems (DPAPI), gebunden an dein Windows-Konto. Unter Linux verschlüsselt SC Cockpit
  sie mit einem Schlüssel aus der Kennung des Geräts und deinem Benutzerkonto, und die Dateien sind nur für dein Konto
  lesbar. Nach dem Update stellt das Programm die vorhandenen Werte von selbst um, etwa 40 Sekunden nach dem Start. Du
  musst nichts neu eintragen. Die Optionen zeigen unter „Programm“, wie die Zugangsdaten abgelegt sind.
- **Was der Schutz nicht leistet:** Er hilft, wenn die Dateien in fremde Hände geraten, etwa über eine Sicherung, eine
  Cloud oder eine weitergegebene Datei. Vor Programmen, die unter deinem eigenen Konto laufen, schützt er nicht. Und
  auf einem anderen PC oder in einem anderen Konto sind die Werte nicht lesbar: siehe „Wenn etwas nicht geht“. Wer von
  Hand auf 5.14.4 oder älter zurückgeht, liest unter „Updates“ nach, was dann neu einzutragen ist.
- **Neue Installationen fragen GitHub erst nach der Einrichtung nach Updates.** Bestehende suchen wie bisher.

## Neu in 5.14.4

- **Auswahl beim Start in neuer Reihenfolge.** Die Karten stehen jetzt so: Typ-79-C, Leitstand, Klassik. Die Tasten 1
  bis 3 zählen wie die Karten, 1 öffnet also Typ-79-C und 3 die klassische Ansicht. In den Optionen stehen die drei
  Ansichten unter „Ansicht“ in derselben Reihenfolge.
- **Bildschirm teilen über Discord nur noch auf Wunsch.** Ab Werk ist es aus. Wer beim Einrichten den Haken
  „Bildschirm teilen anbieten“ setzt, bekommt eine Warnung und muss sie bestätigen: Discord beschreibt den Befehl nicht
  öffentlich, du schaltest ihn auf eigene Verantwortung ein. Hast du Discord schon eingerichtet, bleibt deine
  Einstellung, wie sie ist. Der Abschnitt „Discord“ sagt jetzt auch, dass jeder mit seiner Discord-Anwendung selbst
  Discords Bedingungen zustimmt.
- **Sonst bleibt alles.** Die Vorgabe ab Werk ist weiter die klassische Ansicht. Hast du schon eine Ansicht gewählt
  oder „Nicht mehr fragen“ angekreuzt, merkst du nichts.

## Neu in 5.14.3

- **Nur noch die eigene Ausrüstung.** Die `Game.log` kann auch Ausrüstungszeilen anderer Spieler enthalten. Gezeigt
  hat SC Cockpit immer nur die eigene, die übrigen hielt es aber vorübergehend im Arbeitsspeicher. Jetzt übergeht es
  solche Zeilen ganz. Die Datei aus „Diagnose speichern“ wertete bisher alle Ausrüstungszeilen aus, ohne Namen zu
  nennen. Auch sie nennt jetzt nur noch, was zum eigenen Spieler gehört.
- **Bibliothek erneuert.** `golang.org/x/sys` ist auf dem Stand 0.51.0. Die bisherige Fassung hatte eine bekannte
  Schwachstelle in einer Windows-Funktion, die SC Cockpit nicht aufruft. Wer selbst baut, braucht jetzt Go 1.26.
- **Deutsch und Englisch.** Ab dieser Version steht die Änderungsliste in beiden Sprachen da: unter jeder Version auf
  GitHub und in der Meldung in Discord. Englisch gibt es jetzt auch für die eigenen Vermerke im Ordner `lizenzen`,
  für die Entwickler-Notizen (`DEVELOPMENT.md`) und für die Anleitungen der Entwicklerwerkzeuge.
- **Mit KI gebaut.** Die Anleitung sagt jetzt gleich am Anfang offen, dass SC Cockpit mit KI gebaut ist.
- **Zwei Kleinigkeiten.** Der Hinweis unter Optionen, „Info“ sagt wie die Anleitung, dass das Projekt unabhängig ist
  und von RSI und CIG weder gebilligt noch unterstützt wird. Und im Formular „Discord einrichten“ ist der Haken
  „Bildschirm teilen anbieten“ nur gesetzt, wenn die Einstellung an ist.

## Neu in 5.14.2

- **Nur Hinweise, am Programm ändert sich nichts.** Die Anleitungen sagen jetzt ausdrücklich, dass Roberts Space
  Industries und Cloud Imperium Games das Projekt weder billigen noch unterstützen. Neu sind die Abschnitte
  „Datenschutz und Kontakt“ und „Haftung und Gewähr“. Derselbe Hinweis steht künftig unter jeder Version auf GitHub
  und in der Meldung in Discord.

## Neu in 5.14.1

- **Das Messprotokoll meldet keinen falschen Hänger mehr.** Eine verdeckte Seite hält der Browser an. Wachte sie
  auf, stand die ganze Schlafzeit als Hänger in der Datei. Jetzt steht sie für sich als `geschlafen_s`.
- **Keine alten Spielwerte, wenn das Spiel nicht läuft.** Die Zeilen im Takt nennen Bildrate, Grafikkarte und Server
  nur, wenn das Spiel sie in den fünf Sekunden gemeldet hat.
- **Ein Eintrag statt vieler, solange das Spiel fehlt.** Derselbe Grund steht einmal in der Datei, die Versuche sind
  gezählt (`versuche`). An den Ansichten ändert sich nichts.

## Neu in 5.14.0

- **Schaden am Schiffsbild, in allen drei Ansichten.** Die Draufsicht deines Schiffs zeigt, welche Anlagen gestört
  sind und auf welcher Seite der Rumpf Schaden nahm: Die Bereiche der sieben Anlagen färben sich nach ihrer
  Warnleuchte im Spiel, die getroffene Seite ist schraffiert. In der Klassik in „Schilde und Schäden“, im Leitstand
  im Riss und im Feld „Schild, Draufsicht“, in Typ-79-C im Fenster „Schiff“.
- **Die Trefferseite ist geschätzt.** Das Spiel meldet nur einen Wert für den ganzen Rumpf, keine Bauteile und keine
  Richtung. SC Cockpit schließt die Seite aus der Schildfläche, die beim Verlust fällt oder leer ist, und schreibt
  „Trefferseite geschätzt“ dazu. Siehe „Schaden am Schiffsbild“.
- **In den Optionen in drei Stufen schaltbar.** „Aus“, „Nur Anlagen“ (nur was das Spiel meldet) und „Anlagen und
  Trefferseite“ (ab Werk). Optionen, Darstellung.
- **Demo: „Treffer von der Seite“.** Unter Vorführen zeigt die Demo den Ablauf in einer halben Minute.
- **Das Messprotokoll sagt, unter welchen Umständen gemessen wurde.** Je Anzeige, wie lange die Seite sichtbar war
  und den Fokus hatte, wie groß Fenster und Bildschirm sind, welche Güte-Einstellungen gelten und wie viele Bilder
  sie rechnete. Am PC dazu, ob das Spiel, das Cockpit-Fenster oder etwas anderes vorn war. Siehe „Wenn etwas nicht
  geht“, Hänger oder Aussetzer.

Was mit dem echten Spiel noch offen ist, steht unter „Stand der Prüfung“.

## Neu in 5.13.0

- **Ein Optionsmenü für alle drei Ansichten.** Klassik, Leitstand und Typ-79-C zeigen dieselbe Leiste am rechten Rand,
  mit denselben Abschnitten in derselben Reihenfolge und einer Sprungleiste oben. Typ-79-C hatte bisher ein Fenster in
  der Mitte, das das Blatt verdeckte. Was bisher nicht jede Ansicht hatte, haben jetzt alle, etwa „Bedienung sperren“,
  „Vollbild umschalten“ und das Vorführen in der Demo. Siehe „Optionen“.
- **Typ-79-C: Krisseln des Bildschirms in drei Stufen.** „An“ wie bisher, „Reduziert“ mit 40 Prozent des Rauschens und
  des Korns und ohne Flimmern, „Aus“ ganz ohne. Optionen, Animationen.
- **Puls-Animation zum Abschalten, in allen drei Ansichten.** In Typ-79-C ist das die Herzlinie im Fenster „Pilot“, in
  Klassik und Leitstand das schlagende Herz. Der Puls steht weiter als Zahl da. Optionen, Animationen.
- **„Sparsam einstellen“ in allen drei Ansichten.** Ein Knopf stellt Darstellung und Animationen auf die sparsamste
  Fassung, nennt, was sich geändert hat, und bietet „Rückgängig“ an. Optionen, Darstellung.
- **Typ-79-C: Bildrate zur Wahl, und gleiche Bilder werden nicht neu gerechnet.** Zur Wahl stehen 30, 20 oder 15
  Bilder je Sekunde. Dazu rechnet das Gerät ein Bild nur noch, wenn es anders aussähe als das letzte: Mit „Bewegung
  reduzieren“ sind das 10 statt 30 je Sekunde und im Test-Browser 70 Prozent weniger Rechenarbeit. Siehe „Gut zu
  wissen“ unter „Bedienung: Typ 79“.
- **Typ-79-C: Abwehrhinweis nach Bestand und die Nachfrage „Gelandet. Wartung?“.** Beides wie in den anderen
  Ansichten, hier als Banner und in der Laufschrift, schaltbar unter Optionen, Hinweise.
- **Klassik und Leitstand: „Voll“ kostet weniger, Warnungen blinken ruhiger.** Sterne und Zeiger entstehen höchstens
  60-mal je Sekunde, die Blätter des Leitstands brauchen in „Voll“ 26 bis 83 Prozent weniger Rechenzeit, und Warnungen
  blinken höchstens einmal je Sekunde. Unter der Bildrate steht, wie viele Bilder gerade wirklich entstehen. Siehe
  „Animationen und Leistung“.
- **Fehler behoben.** Klassik, Kampf: Das Fenster „Schilde und Schäden“ lief bei einem Treffer über seinen Rand.
  Leitstand, Zu Fuß, Trading und Inventar: Die leere Tastenreihe des Schiffs ist ohne Fahrzeug ausgeblendet. Typ-79-C
  hochkant: Unter der letzten Zeile der Laufschrift konnte ein Strich fehlen oder ein Rest stehen bleiben.

## Neu in 5.12.0

- **Typ-79-C braucht viel weniger Leistung, und das Bild sieht aus wie bisher.** Das Gerät rechnet 30 statt 60
  Bilder je Sekunde (öfter wechselte der Inhalt nie), das Gehäuse wird einmal gerechnet und dann nur kopiert, und
  gemalt und zur Grafikkarte geladen wird nur noch, was sich geändert hat. Gemessen im Test-Browser ohne
  Grafikkarte: in Full HD 83 bis 87 Prozent weniger Rechenarbeit als 5.10.2, in 4K 82 bis 85 Prozent. Mit einer
  echten Grafikkarte ist es ungemessen. Siehe „Leistung“ unter „Bedienung: Typ 79“.
- **Typ-79-C, Flug: eine Fluganzeige wie in der klassischen Ansicht.** Statt des Gitters zeigt das Blatt „Lage“ einen
  Kompassring mit Windrose, darin Kurs, Flugmodus und das Tempo groß, dazu G-Last und Boost als Bögen, links das Band
  der Höhe über Grund, rechts das der Steigrate, unten Radarhöhe und Luftdichte. Gezeichnet ist sie im Stil und im
  Farbschema des Geräts. Siehe „Bedienung: Typ 79“.
- **Typ-79-C: Kantenglättung als Option, ab Werk aus.** Sie glättet die Kanten des Gehäuses und kostet jetzt kaum
  noch Rechenzeit, nur Grafikspeicher. Optionen, Darstellung.

## Neu in 5.11.0

- **Zu Fuß: die Figur als Hologramm, in allen drei Ansichten.** Unter „Zu Fuß“ steht eine neue Figur: ein Mensch im
  Kampfanzug von vorn, fein gezeichnet und als Hologramm gemalt, mit Licht in waagerechten Zeilen auf einem runden
  Leuchtsockel. Sie ist flach, es dreht sich nichts. Jede Ansicht malt sie in ihren Farben: Klassik leuchtend in der
  gewählten Farbe, Leitstand nüchtern mit hellen Linien, Typ-79-C im gewählten Farbschema. Verletzungen und Rüstung
  zeigt sie wie bisher: Ein verletztes Körperteil färbt sich, ein schwer verletztes blinkt, ein Platz ohne Rüstung
  ist matter. Siehe „Bedienung: klassische Ansicht“.
- **Typ-79-C: Systemzeilen nur noch etwa einmal je Minute, dafür mehr Star Citizen.** Die erfundenen Zeilen des
  Fernschreibers kommen etwa einmal je Minute statt rund viermal, und jedes Mal steht nur eine Meldung da. Dazu gibt
  es 33 neue, die nach der Technik von Star Citizen klingen, etwa „NAV · OM-TABELLE GELADEN · 6 MARKER“, „IFCS ·
  TRÄGHEITSPLATTFORM ABGEGLICHEN“ oder „COMM · NORMZEIT SET · VERSATZ 3 MS“. Auch sie sind erfunden und reine Kulisse.
  Siehe „Bedienung: Typ 79“.

## Neu in 5.10.2

- **Typ-79-C: elf Farbschemata.** Unter Optionen, Darstellung, „Farbschema“ stehen neben Türkis zehn weitere Farben
  zur Wahl: Klassik, Grün, Limette, Blau, Indigo, Violett, Magenta, Eis, Weiß und Sand. Türkis bleibt die Farbe ab
  Werk: Wer nichts umstellt, sieht das Gerät wie bisher. „Klassik“ lehnt sich an die klassische Ansicht an, mit
  hellem Blau für Schrift und Rahmen, fast weißen Werten und graublauer Beschriftung. Gelb und Rot bleiben in jedem
  Schema die Farben der Warnungen, darum gibt es kein gelbes, oranges oder rotes Schema. Das Profil merkt sich die
  Wahl. Siehe „Bedienung: Typ 79“.
- **Typ-79-C: Systemzeilen halb so oft, ohne die Zeilen zur Bildröhre.** Die erfundenen Zeilen des Fernschreibers
  kommen nur noch halb so oft, rund vier statt acht je Minute. Die Zeilen mit der Kennung CRT sind gestrichen.

## Neu in 5.10.1

- **Typ-79-C: Es meldet das Bordsystem, nicht „das Spiel“.** Meldungen und Beschriftungen im Betrieb sprechen jetzt
  aus der Sicht des Geräts. Eine Störung lautet „Das Bordsystem meldet eine Störung an diesem Bauteil.“, eine
  abgelehnte Aktion „Das System hat die Aktion abgelehnt“, und was nicht gemeldet wird, heißt „nicht erfasst“ oder
  „unbekannt“. Texte zum Einrichten und zur Verbindung nennen das Spiel weiter, weil du dort im Spiel etwas tun
  musst. Klassik und Leitstand bleiben, wie sie sind.
- **Typ-79-C: Systemzeilen in der Laufschrift.** Zwischen den echten Meldungen schreibt der Fernschreiber matte
  Zeilen wie „MEM · BANK 3 GEPRÜFT · 8192 WORTE · OK“ oder „DBG · PC 4F2A · OPCODE 3C“. Sie sind erfunden und reine
  Kulisse: Sie handeln nur vom erdachten Gerät, nie vom Schiff, und gehen immer gut aus. Echte Meldungen räumen sie
  weg. Abschalten lässt sich das unter Optionen, Darstellung, „Systemzeilen in der Laufschrift“. Siehe „Bedienung:
  Typ 79“.

## Neu in 5.10

- **Typ-79-C ist neu gezeichnet: feiner und dichter.** Kleinere Schrift, dünnere Linien, neun Fenster statt acht.
  Flug, Kampf, Quantum und die Arbeitsblätter stehen je auf einem Schirm: Neben der Grafik stehen die Assistenten
  zum Antippen und die Daten des Schiffs, im Fenster „Schnellbefehle“ sechzehn Befehle statt acht.
- **Flug mit flachem Gitter.** Unter dem Schiff liegt eine Ebene aus Gitterlinien. Sie zieht mit dem Tempo durch,
  dreht mit dem Kurs und wird mit der Höhe über Grund feiner; die Maschenweite steht dabei. Im freien Raum ziehen
  Sterne vorbei, und sie stehen, wenn das Schiff steht. Das Spiel meldet Tempo, Kurs, Steigrate und Höhe. Seitwärts,
  rückwärts, Nicken und Rollen meldet es nicht, darum zeigt das Bild sie nicht.
- **Kampf mit Waffenwerten.** Je Bordwaffe Größe, Alpha-Schaden, DPS, Dauer-DPS, Reichweite, Projektiltempo,
  Schussfolge und Schadensart ab Werk, darunter die Summe und das Bild „Feuerkraft nach Entfernung“. Auf demselben
  Schirm stehen der Raketenwarner, die Raketen ab Werk und die Täuschkörper.
- **Quantum auf einem Schirm.** Bahn und Antrieb stehen zusammen. Im Sprung laufen Sternstreifen aus der Bildmitte
  auf dich zu, statt des Tunnels aus Quadraten.
- **Hochkant.** Typ-79-C läuft auch auf einem gedrehten Monitor: oben das Blatt, darunter die Fenster in zwei Spalten.
- **Auflösung wählbar.** Das Bild wird so fein gezeichnet, wie der Bildschirm es zeigen kann, bis 4K. Unter
  Optionen, Darstellung wählst du Automatisch, Full HD, WQHD oder 4K. Zur Leistung siehe „Bedienung: Typ 79“.
- **Temperatur und Atemluft auf jedem Schirm**, klein und ständig sichtbar, in allen drei Ansichten: im Kopf der
  klassischen Ansicht, im Schriftfeld des Leitstands, im Fenster „Umgebung“ von Typ-79-C. Die Angabe wird gelb,
  wenn es am Platz deiner Figur kälter als −20 oder wärmer als 40 °C ist oder die Luft nicht atembar ist. Ein Feuer
  an Bord meldet das Spiel nicht: Die Angabe kann ein indirektes Zeichen dafür sein. Ob die Temperatur bei einem
  Brand wirklich steigt, ist ungeprüft.
- **Typ-79-A gibt es nicht mehr.** Es bleiben drei Ansichten: Klassik, Leitstand und Typ-79-C. Hattest du Typ-79-A
  gewählt oder öffnest du das alte Lesezeichen (`/typ79a`), kommt die Auswahl beim Start und sagt das dazu. Alles
  andere im Profil bleibt.
- **Auswahl beim Start.** Drei Karten in einer Reihe, Tasten 1 bis 3.
- **Geprüft nur im Test-Browser**, mit Beispieldaten und ohne Grafikkarte. Gemessen ist dort, wie lange das Malen
  des Schirmbilds dauert: In Full HD braucht Typ-79-C 40 bis 70 Prozent weniger Zeit als 5.9.1, in WQHD 20 bis 60
  Prozent weniger, in 4K je nach Blatt 40 Prozent weniger bis 40 Prozent mehr. Wie flüssig es auf deinem Rechner
  läuft, zeigt sich erst dort.

## Neu in 5.9.1

- **MFD und Typ-79-B gibt es nicht mehr.** Es bleiben vier Ansichten: Klassik, Leitstand, Typ-79-A und Typ-79-C.
  Hattest du eine der beiden gewählt oder öffnest du ein altes Lesezeichen (`/mfd`, `/typ79b`), kommt die Auswahl beim
  Start und sagt das dazu. Alles andere im Profil bleibt.
- **Quantum (Typ 79).** Der Tunnel aus Quadraten erscheint erst, wenn der Sprung kommt: Beim Ausrichten fährt er auf,
  im Sprung läuft er. In Ruhe bleibt das Feld frei.
- **Typ-79-C zeigt das Schiff nicht mehr doppelt.** Links steht das Schiff ohnehin fest. Kampf und Turret zeigen
  daneben jetzt einen Raketenwarner mit Suchstrahl. Auch Scan, Bergbau und Bergung zeigen kein zweites Schiff mehr.
- **Neue Töne (Typ 79).** Ruhige, dunkle Töne, die weich an- und abschwellen, statt Klicken und Piepsen. Die
  Laufschrift schreibt mit einem dumpfen, tiefen Schlag je Wort. Töne sind weiter ab Werk aus.
- **Das Bild steht fest (Typ 79).** Es kippt und neigt sich nicht mehr mit dem Mauszeiger.
- **Auswahl beim Start.** Vier Karten, Tasten 1 bis 4. Auf niedrigen Bildschirmen (kleiner Laptop, Tablet quer)
  stehen sie in einer Reihe, damit nichts rollt.

## Neu in 5.9

- **Typ 79, Version 2 der Oberfläche.** Drei neue Ansichten im Stil alter Bordrechner, neben Klassik, MFD und
  Leitstand: Typ-79-A (eine grüne Bildröhre mit Bedienfeld), Typ-79-B (Brückenpult mit vier Bildröhren) und Typ-79-C
  (Flachschirm mit Fenstern in Türkis). Alle zwölf Reiter, dieselben Daten, eigene 3D-Grafik mit nachleuchtenden
  Schirmen. Siehe „Bedienung: Typ 79“.
- **Laufschrift, Banner, Todeslinie.** Ein neuer Auftrag läuft als Laufschrift ein. Rakete, abgebrochener Sprung und
  Störungen kommen als Banner. Stirbst du, läuft die Herzlinie flach, das Bild flackert rot und fällt zusammen.
- **Auswahl beim Start mit sechs Karten** in zwei Gruppen: Version 1 (Klassik, MFD, Leitstand) und Version 2 (Typ 79).
- **Geprüft nur im Test-Browser**, mit Beispieldaten und ohne Grafikkarte. Wie flüssig Typ 79 auf deinem Rechner
  läuft, zeigt sich erst dort. Die Güte der Grafik stellst du unter Optionen, Darstellung ein.


## Neu in 5.8

- **Interdiction und EMP.** Sitzt du in einem Schiff mit Quantum Snare, Quantum Dampener oder EMP, zeigt das Dashboard,
  was die Geräte ab Werk leisten: Reichweite, Lade-, Entlade- und Abklingzeit, Abstand zur Waffenruhezone. Im Leitstand
  ist das ein eigener Reiter, der nur auf diesen Schiffen erscheint, in der klassischen Ansicht ein Fenster in Kampf, im
  MFD eine Seite in Kampf. Elf Schiffe sind erfasst, von der Mantis bis zur Cyclone AA. Siehe „Interdiction und EMP“.
- **Eigene Uhr.** Ob ein Gerät lädt oder läuft, meldet das Spiel nicht. Dafür gibt es eine Uhr, die du mittippst, wenn
  du im Spiel auslöst. Sie zählt Laden, Entladen und Abklingen herunter und sendet nichts ans Spiel.
- **Warnung „Quantensprung abgebrochen“.** Endet ein Sprung vorzeitig, steht drei Sekunden ein großer roter Hinweis in
  der Mitte, mit Warnton, wenn die Töne an sind. Das kann eine Interdiction sein, den Grund meldet das Spiel nicht.
- **Hinweis „NAV-Modus nicht bereit“.** Wird der NAV-Modus weit länger nicht bereit, als der Antrieb zum Spulen
  braucht, steht dezent ein roter Hinweis da. Das kann ein Quantum Dampener sein. Am echten Spiel ist das ungeprüft.
- **Leitstand, Anlagenschema:** Der Abgang Q9 („Reserve“) trägt auf diesen Schiffen das Gerät mit seinen Reichweiten.


## Neu in 5.7

- **Draufsicht des geflogenen Schiffs.** Die Schiffsansichten zeigen dein Schiff von oben statt eines allgemeinen
  Umrisses: im Leitstand im Riss und neu auf dem Blatt Kampf, in der klassischen Ansicht in „Schilde und Schäden“ und
  „Türen und Luken“, im MFD auf der Seite SCHILD. 69 eigene Zeichnungen decken 232 der 343 Schiffe und Fahrzeuge ab,
  alle übrigen zeigen weiter den allgemeinen Umriss. Siehe „Draufsicht des Schiffs“.
- **Leitstand, Blatt Kampf:** Statt des Polardiagramms steht das Schiff im Ring seiner Schildflächen.
- **Leitstand auf dem Handy:** Die Reiter Flug bis Inventar zeigen wieder ihre Fenster. Seit 5.6 blieb die Seite dort
  unter der Reiterleiste leer.


## Neu in 5.6.1

- **Bergbau zeigt nur noch Tasten.** Laser, Gestein und Ladung meldet das Spiel nicht. Die Werte „Laser ab Werk“
  stimmten deshalb nicht, sobald ein anderer Laser eingebaut war, und sind in allen drei Ansichten weg. Geblieben sind
  die Tasten: Modul 1 bis 3, Laserart wechseln, Tempolimit und „Flüchtige Fracht abwerfen“ (mit Halten).
- **Im Turm eines Bergbauschiffs** zeigt „Auto“ jetzt Bergbau statt Turret, etwa in der MOLE. Siehe „Turret“.
- **Meldungen der Triebwerke nur im SCM-Modus.** Im NAV-Modus und im Quantensprung blendet das Dashboard Hinweise und
  Störungen der Triebwerke aus. Siehe „Meldungen der Triebwerke“.
- **Leitstand, englisch:** Der Text am Kühlkreis ragt nicht mehr in das Feld des Kraftwerks, und die letzte Meldung im
  Feld „Zustand“ ist übersetzt.


## Neu in 5.6

- **Leitstand: Jeder Reiter ist ein Blatt.** Flug bis Inventar sind jetzt gezeichnet wie das Blatt „Leitstand“, mit
  Rahmen, Passermarken, Punktraster und Schriftfeld. Links steht immer die Hauptanzeige mit Kopf, Meldungen und
  Anlagenschema, rechts stehen die Felder des Reiters. Zu Fuß, Trading und Inventar nutzen das ganze Blatt. Siehe
  „Bedienung: Leitstand“.
- **Raketen gehören zu Kampf**, in allen drei Ansichten. Den Reiter „Raketen“ gibt es nicht mehr. Schaltest du im
  Spiel in den Raketenmodus, zeigt „Auto“ die Ansicht Kampf. In der klassischen Ansicht steht das Fenster „Raketen“
  dort neben „Waffen“; das Fenster „Leistung“ ist in Kampf ab Werk ausgeblendet (Optionen, „Fenster“).


## Neu in 5.5

- **Leitstand**, die dritte Ansicht: Schiff, Schilde, Energie, Flugwerte, Tanks, Meldungen und Tasten auf einem Blatt,
  dazu alle Ansichten von Flug bis Inventar. Siehe „Bedienung: Leitstand“.
- **Auswahl beim Start**: alle drei Ansichten mit Vorschaubild. „Nicht mehr fragen“ legt die Ansicht fest.
- **Optionen in allen Ansichten gleich aufgebaut.** In der MFD-Ansicht heißt das Menü jetzt „Optionen“.
- **Warnung bei Bergbau und Bergung ohne Energie** in allen drei Ansichten. Sie zeigt nur an und schaltet nichts.
- **Reiter „Inventar“** in allen drei Ansichten: deine Blueprints, soweit das Spiel sie meldet, und eine eigene
  Schiffsliste mit dem letzten bekannten Ort jedes Schiffs. Siehe „Inventar“.

Von 5.4 kommst du per Klick hierher: Optionen, „Updates“. Alle Einzelheiten in `CHANGELOG.md`.


## Neu in 5.4

- **Updates per Klick.** Künftige Versionen bietet SC Cockpit selbst an, siehe „Updates“. Von 5.3 kommst du noch einmal
  von Hand hierher: Programm beenden, `SC-Cockpit.exe` im bisherigen Ordner ersetzen, starten.
- **Klassik ist die Vorgabe**, dazu die neue Ansicht **Turret** für Schützen und die Panzerung ab Werk.
- **Trading:** kaUEC/h für die ganze Rundreise mit Flugzeit hin und zurück und einstellbarer Ladezeit. Routen und Kassenbuch
  bleiben nach Neuverbindung und Neustart sichtbar.
- **Lange Sitzungen:** Schweigt das Spiel in langen Quantensprüngen, bleibt die Anzeige stehen und zählt weiter, statt zu
  hängen. Ein Messprotokoll zum Einschalten hilft, Hänger nachträglich zuzuordnen.
- **AFK-Erinnerung** nach 8 Minuten ohne Eingabe, ab Werk aus. Sie erinnert nur und sendet nichts von selbst.
- **Discord** im Cockpit: Sprachkanal sehen, Mikro und Ton schalten, Bildschirm teilen. Ab Werk aus, siehe „Discord“.

Alle Einzelheiten in `CHANGELOG.md`.


## Neu in 5.3

Der Reiter **Trading** in beiden Ansichten: Handelsrouten mit Preisen von UEX, ein Handelslog, das
sich aus dem Spiel selbst füllt, und ein Kassenbuch. Beschreibung unter „Trading“. Umstieg:
Programm beenden, `SC-Cockpit.exe` im bisherigen Ordner ersetzen, starten.


## Neu in 5.2.1

Drei Fehler behoben: Tasten ohne Wirkung bei mehreren Passphrasen, verlorene Änderungen bei zwei
Geräten im selben Profil, neuer Monitor ohne Wirkung im Fenstermodus. Einzelheiten in `CHANGELOG.md`.
Umstieg von 5.2: Programm beenden, `SC-Cockpit.exe` im bisherigen Ordner ersetzen, starten.


## Neu in 5.2

- **Drei Profile**, die den Neustart überstehen. Ein Profil merkt sich die Ansicht (MFD oder
  Klassik), die Anordnung, die Seitenwahl oder die Fenster, Farbe und alle Schalter. Gespeichert
  wird im Programm, nicht mehr im Browser, und zwar sofort bei jeder Änderung.
- **Englische Fassung** mit Umschalter (Automatisch, Deutsch, English).
- **Ruckeln bei Treffern** als eigener Schalter neben den Animationen, in beiden Ansichten.
- MFD-Ansicht:
  - **Anzeigen frei anordnen**: verschieben, Größe ändern, hinzufügen, entfernen. Die festen
    Aufteilungen bleiben die Vorgabe.
  - Seite SCHILD: Schiff neu gezeichnet und mittig im Schildring.
  - Seite NAV: die Reise als Strahl von Start zu Ziel, wie in der klassischen Ansicht.
  - Nachfrage „Gelandet. Wartung?“ als Karte, wie in der klassischen Ansicht.
- Die Nachfrage nach der Landung kommt ab Werk nur noch in Waffenruhezonen (siehe „Quantensprung, Raketenwarnung, Landung, Treffer“).

Die vollständige Liste der Änderungen steht in `CHANGELOG.md`.

**Umstieg von 5.1:** Programm beenden (Rechtsklick auf das Symbol, Beenden), `SC-Cockpit.exe`
im bisherigen Ordner ersetzen, starten. Deine Einstellungen aus 5.1 lagen im Browser und werden
beim ersten Start einmalig in das Profil des Geräts übernommen. Das gelingt nur im bisherigen
Ordner, weil dort das Browserprofil des Dashboards liegt (`browser-profil`). Wer 5.2 in einen
neuen Ordner entpackt, fängt mit den Vorgaben an. Tablets und Handys bringen ihre Einstellungen
selbst mit.


## Stand der Prüfung

Die Liste ist mit den Versionen gewachsen. Die MFD-Ansicht und Typ-79-B gibt es seit 5.9.1 nicht mehr: Was hier zu
ihnen steht, gilt für die Versionen bis 5.9.0. Typ-79-A gibt es seit 5.10 nicht mehr: Was hier zu diesem Gerät
steht, gilt bis 5.9.1.

Geprüft gegen ein nachgebautes Spiel, mit echten Maus- und Berührungseingaben im Browser:

- **Profile**: Änderungen stehen im Programm und sind in einem frischen Browser ohne eigenen
  Speicher und nach einem Neustart des Programms wieder da, in beiden Ansichten. Zwei Geräte
  mit verschiedenen Profilen bleiben getrennt, zwei im selben Profil ziehen nach. Umbenennen,
  Kopieren, Zurücksetzen. Übernahme der Einstellungen aus 5.1.
- **Updates**: mit nachgebautem GitHub unter Linux und unter Wine: Einbau, beschädigter Download, neue Version stürzt ab
  oder antwortet nicht (beide Male kommt die alte zurück), Daten bleiben erhalten. Nicht unter echtem Windows geprüft.
- **MFD** (43 Schritte, seit 5.6 mit den Raketen in Kampf): Seitenwahl für alle Ansichten und nur für eine, auch nach einem
  Wechsel der Fenstergröße; festgehaltene Ansicht nach dem Neuladen; Wartungskarte in und
  außerhalb einer Waffenruhezone und in allen drei Einstellungen, „Später“, „mobiGlas öffnen“
  sendet genau diese eine Aktion; Ruckeln aus und ein, kleine Schäden und Reparatur lösen
  nichts aus.
- **Freie Anordnung** (21 Schritte mit der Maus, dazu mit dem Finger im Tablet-Format):
  Größe ändern, verschieben, tauschen, hinzufügen, entfernen, keine Überdeckung, alles im
  Fenster auch bei kleinerem Fenster, Querformat getrennt, „Standard“.
- **Klassik** (28 Schritte): Wechsel der Ansicht über das Profil, Ruckeln unabhängig von den
  Animationen, Nachfrage je nach Ort und Einstellung, Fenster, Farbe, feste Ansicht und eigene
  Anordnung nach dem Neustart.
- **Sprache** (21 Schritte): automatische Erkennung, Umschalten in beiden Ansichten, zweites
  Gerät zieht nach, Zahlenformat. Dazu ein Durchlauf aller 24 MFD-Seiten und aller neun
  klassischen Ansichten in 13 Datenlagen, hochkant und quer, mit Menü, Optionen und Demo, auf
  Deutsch und Englisch: kein deutscher Text mehr im Englischen, kein Überlauf, den es nur im
  Englischen gibt.
- **Bisheriges**: die 25 Bedienschritte und 21 Schritte der MFD-Ansicht aus 5.0 und 5.1 und
  die 20 Schritte der klassischen Ansicht laufen unverändert durch.
- **Programm**: Zugriffsregeln für Profile und Sprache (nur am PC oder mit Schlüssel im
  Heimnetz, keine fremde Herkunft, Größen- und Formgrenzen), Sprachwahl, Start aus einem
  temporären Ordner, Übernahme der Einstellungen. Das Windows-Programm lief unter Wine:
  verbinden, beide Ansichten in beiden Sprachen ausliefern, Profile speichern, Ausweichen in
  den Benutzerordner beim Start aus einem temporären Ordner und Übernahme danach,
  Aktionsregeln (Selbstzerstörung gesperrt, Schleudersitz nur mit Halten).

- **Trading** (5.3, 24 Schritte je Ansicht): vom Plan über Kauf, Teilverkauf und Bug-Knopf bis zur
  Kategorie im Kassenbuch, Eingaben von Hand, Filter nach dem Neuladen, Betrieb ohne Spiel. Mit
  echten UEX-Preisen vom 22.12.2026: 60 Routen unabhängig nachgerechnet, keine Abweichung.
- **Leitstand und Auswahl beim Start** (5.5):
  - Leitstand, seit 5.6 mit 70 Schritten: jeder Reiter als festes Blatt mit seinen Feldern, Raketenmodus auf dem Blatt
    Kampf, Karten für Wartung und Abwehrhinweis, Tasten Flugmodus und VTOL, schmales Fenster zurück zu den Fenstern;
    dazu das Blatt im Hoch- und Querformat, auf Tablet und Handy. Turret, Panzerung, Quantensprung,
    AFK-Erinnerung und Trading mit kaUEC/h und Flugzeiten wie in den anderen Ansichten. Die Warnung ohne Energie sendet
    nichts von selbst, ihre Taste genau einen Befehl. Der Hauptschalter schaltet nur mit Halten aus. Sperre, Raketenwarnung,
    getrennte Einstellungen von Leitstand und klassischer Ansicht.
  - Auswahl beim Start, 49 Schritte: drei Karten, „Nicht mehr fragen“, Tasten 1 bis 3, feste Adressen, die Optionen aller
    drei Ansichten, zweites Gerät, Programm nicht erreichbar.
  - Stabilität wie in 5.4, an allen drei Ansichten, 80 Punkte: Spiel schweigt im Quantensprung, Seite hängt,
    Messprotokoll, Trading nach Neuverbindung und Neustart, Last. Dazu mehrere Geräte im selben Profil, die über die
    festen Adressen verschiedene Ansichten zeigen.
  - Trading in 24 Schritten auch im Leitstand. Alle älteren Prüfungen oben laufen weiter durch. Wo sie die Optionen
    bedienen oder ein Profil zurücksetzen, sind sie an den neuen Aufbau und die Auswahl angepasst.
  - Englisch: alle drei Ansichten und die Auswahl ohne deutschen Rest und ohne Überlauf, den es nur im Englischen gibt.
- **Inventar** (5.5, 69 Schritte in Klassik und im Leitstand, 67 im MFD): Blueprints aus der laufenden `Game.log` und
  aus alten Protokollen, auf Englisch, Deutsch und mit dem Text aus der Sprachdatei; Wiederholungen der Meldung zählen
  nicht; Suche, Gruppen, Sortierung, Einträge von Hand, Leeren und neu Einlesen. Schiffe mit Ort aus der Telemetrie;
  am Geschütz und im Arena Commander entsteht kein Eintrag; zerstört laut `Game.log`, auch über einen Neustart des
  Programms hinweg; Einträge von Hand, Übernahme aus dem Kassenbuch, Englisch, Betrieb ohne Spiel. Der Durchlauf
  auf Deutsch und Englisch schließt den Reiter in allen drei Ansichten ein.

- **Bergbau, Turm und Triebwerke** (5.6.1, 37 Schritte in allen drei Ansichten zugleich): Im Turm der MOLE und auf dem
  zweiten Sitz der ROC-DS zeigt „Auto“ Bergbau, egal welchen Modus das Spiel dort meldet; der Bergungsmodus geht vor der
  Rolle Schütze; im Geschützturm von Cutlass und Reclaimer bleibt es bei Turret. Bergbau hat in jeder Ansicht genau die
  Tasten und keine Werte mehr, ein Tipp sendet einen Befehl, der Frachtabwurf nur mit Halten. Eine Störung der
  Triebwerke steht im SCM-Modus da, im NAV-Modus und im Quantensprung nicht, drei Sekunden nach dem Umschalten wieder,
  und kommt dabei nicht zweimal ins Protokoll. Der gelbe Hinweis der Waffen steht in jeder Ansicht da, wie das Spiel
  ihn meldet, auch im NAV-Modus. Im englischen Leitstand endet der Text am Kühlkreis vor dem Feld des Kraftwerks,
  und die letzte Meldung im Feld „Zustand“ ist englisch. Dazu liefen die Prüfungen von Klassik, MFD und Leitstand, die
  Stabilität (80 Punkte) und der Durchlauf auf Deutsch und Englisch für alle drei Ansichten. Der Durchlauf misst im
  Leitstand jetzt auch Texte ohne eigenen Kasten und Texte, die über einem fremden Kasten liegen.
- **Draufsicht des Schiffs** (5.7, 24 Schritte in allen drei Ansichten zugleich): die Zuordnung aller 343 Klassen der
  Schiffsdaten, in jeder Ansicht gleich; jede der 69 Zeichnungen einmal geflogen und in allen fünf Feldern gemessen,
  ob sie im Feld und im Ring der Schilde bleibt; in „Schilde und Schäden“ bleibt von jedem Bereich einer Anlage genug
  im Umriss zu sehen; Baureihe, Verweis, ausgenommene Variante, unbekanntes Schiff und der Wechsel zurück; ungleiche
  Hälften (Caterpillar); Bodenfahrzeug; Farben von Rumpf und Schildflächen; zu Fuß; Leitstand auf dem Handy; keine
  Ansicht sendet dabei einen Befehl. Die Zeichnungen selbst habe ich über ihre Vorlage gelegt und gemessen: Sie decken
  sich zu 88 bis 99 %. Von 146 Varianten mit eigener Vorlage decken sich 124 zu mindestens 90 % mit der Zeichnung
  ihrer Baureihe, 11 liegen unter 85 %, am niedrigsten die Super Hornet Mk I mit 70 %. Dazu liefen die Prüfungen von
  Klassik, MFD und Leitstand, Bergbau, die Auswahl beim Start, die Stabilität (80 Punkte) und der Durchlauf auf Deutsch
  und Englisch für alle drei Ansichten. Die Prüfung des Leitstands verlangt jetzt, dass auf schmalen Geräten jedes
  Fenster auch wirklich dasteht: Den leeren Leitstand auf dem Handy aus 5.6 hatte sie nicht bemerkt.
- **Interdiction, EMP und die zwei Warnungen** (5.8, 71 Schritte in allen drei Ansichten zugleich, jede in ihrem
  eigenen Profil): Ohne Gerät bleibt die Anzeige verborgen, „Auto“ wechselt nie dorthin. Alle elf Schiffe mit
  Gerätenamen und Reichweiten, quer und hoch; das Gerät am Abgang Q9 des Anlagenschemas; die Reiterleiste des
  Leitstands mit 14 Reitern und Discord-Knopf. Die eigene Uhr: Tippen, Neuladen, Sitz verlassen, Sperre, „Auf null“,
  anderes Schiff, Ablauf von selbst; sie sendet nichts ans Spiel und schreibt nichts ins Profil. Abgebrochener
  Quantensprung: großer Hinweis für drei Sekunden in der Mitte, Ton nur mit eingeschalteten Tönen, Eintrag im
  Protokoll; kein Hinweis bei regulärer Ankunft, beim Verlassen des Sitzes, auf einem anderen Schiff, nach einer
  eigenen Taste und mit abgeschalteter Warnung. „NAV-Modus nicht bereit“: nach 15 Sekunden in jeder Ansicht an seinem
  Platz, aus- und einschaltbar, weg, sobald der Modus bereit wird, nichts bei ausgeschaltetem Antrieb; „nicht
  erreicht“ nach einer Taste ohne Wirkung. Dazu Handy und Englisch, und die Raketenliste in Kampf mit jeder Rakete
  der Schiffstabelle in ihrer größten Stückzahl. Die Auswertung des Sprungendes läuft zusätzlich ohne Browser durch
  31 Fälle mit gestellter Uhr (Stille des Spiels, zurückgenommene Restzeit, knappe Sprünge). Dazu
  liefen die Prüfungen von Klassik, MFD und Leitstand, Bergbau, Draufsicht, die Auswahl beim Start, die Stabilität
  (80 Punkte) und der Durchlauf auf Deutsch und Englisch für alle drei Ansichten, jetzt auch mit Mantis, Scorpius
  Antares und Sabre Raven, dem abgebrochenen Sprung und dem NAV-Hinweis. Sechs Fehler kamen dabei heraus und sind
  behoben. Vier in der neuen Anzeige: Am Abgang Q9 war ein langer Gerätename abgeschnitten, auf dem Handy war das
  Fenster zu niedrig, im englischen Leitstand lief die Reiterleiste mit Discord-Knopf über, und die englische
  MFD-Seite NAV zeigte den Hinweis halb deutsch. Zwei ältere: Die Raketenliste schnitt zweistellige Stückzahlen ab
  („1…“ statt „16×“, 78 Schiffe) und den Schaden der schwersten Torpedos und Raketen, und der englische Leitstand
  schrieb bei mehr als vier Meldungen „3 weitere“.
- **Typ 79, Version 2 der Oberfläche** (5.9): geprüft im Test-Browser ohne Grafikkarte und mit den Beispieldaten der
  Demo. Das nachgebaute Spiel lief diesmal nicht mit.
  - Am Bild durchgesehen: alle 24 Blätter und 13 Bilder zu den Ereignissen (Raketenwarnung, abgebrochener Sprung,
    Sperre, Laufschrift, Tod, Optionen) je Gerät, auf Deutsch und auf Englisch. Dazu der Zustand ohne Spiel,
    „Bewegung reduzieren“ und die drei Gütestufen.
  - Bedienprobe mit echtem Zeiger, 72 Punkte je Gerät: Jede Stelle ist zu treffen, ein Tipp sendet genau eine Aktion,
    Notausstieg und Schleudersitz erst nach dem Halten, mit Sperre sendet nichts, eine Taste, unter der das Blatt
    wechselt, löst nichts aus, die Tastatur sendet nie, und ein Reiter schaltet das Schiff nur mit der Option dafür um.
  - Auswahl beim Start und Wechsel der Ansicht, 678 Punkte: sechs Karten in elf Bildschirmgrößen auf Deutsch und
    Englisch, Tasten 1 bis 6, „Nicht mehr fragen“, Wechsel aus den Optionen jeder Ansicht in beide Richtungen, feste
    Adressen, der Hinweis ohne WebGL 2 und im Hochformat. Dazu die Optionen von Klassik, MFD und Leitstand mit sechs
    Ansichten, breit und auf dem Handy.
  - Englisch: kein unübersetzter und kein halb übersetzter Text, nichts gekürzt. Die Schriften enthalten alle
    verwendeten Zeichen.
  - Im Programm: die drei Adressen, die Auslieferung aller Module samt ihrer Importe, Schriften, Vorschaubilder,
    Profile, nichts wird von außen geladen.

  Dabei kamen unter anderem diese Fehler heraus und sind behoben: Auf kleinen Laptop-Bildschirmen passte die Auswahl
  mit sechs Karten nicht ohne Rollen. Ohne Daten stand im Kopf „Zu Fuß“. Im Englischen stieß „Heart rate“ an die
  Einheit. Am Pult von Typ-79-B waren lange Tastennamen gekürzt. Mit der Option „Reiter schalten auch das Schiff um“
  hätte auch die Pfeiltaste den Modus gesendet. Mit „Bewegung reduzieren“ kam die Laufschrift noch Zeile für Zeile
  statt sofort. Das rote Flackern beim Tod wechselte rund zehnmal je Sekunde und damit schneller, als für
  lichtempfindliche Menschen als sicher gilt: Es bricht jetzt höchstens zweimal je Sekunde ein (nachgemessen an allen
  drei Geräten, der Raketenalarm pulsiert einmal je Sekunde, mit „Bewegung reduzieren“ steht beides still).
  Die älteren Prüfungen von Klassik, MFD und Leitstand mit dem nachgebauten Spiel liefen diesmal nicht. An diesen
  Ansichten hat sich nur geändert, was die Optionen zur Ansicht sagen und anbieten; das ist oben mitgeprüft.
- **5.9.1** (MFD und Typ-79-B entfernt, Tunnel nur im Sprung, Raketenwarner in Typ-79-C, neue Töne, festes Bild):
  geprüft im Test-Browser ohne Grafikkarte und mit den Beispieldaten der Demo. Das nachgebaute Spiel lief nicht mit.
  - Am Bild durchgesehen: Quantum in Ruhe, beim Ausrichten und im Sprung an beiden Geräten; in Typ-79-C Kampf mit
    Rakete im Anflug, Turret, Scan, Bergbau, Bergung und das Blatt Anlagen, dazu Englisch und „Bewegung reduzieren“.
  - Bedienprobe mit echtem Zeiger wie bei 5.9, 72 Punkte je Gerät.
  - Auswahl beim Start und Wechsel der Ansicht, 744 Punkte: vier Karten in 15 Bildschirmgrößen auf Deutsch und
    Englisch, Tasten 1 bis 4, „Nicht mehr fragen“, Wechsel aus den Optionen jeder Ansicht, feste Adressen. Alte
    Lesezeichen (`/mfd`, `/typ79b`) und Profile mit einer entfernten Ansicht landen bei der Auswahl, und die sagt,
    warum.
  - Englisch: alle 24 Blätter und 13 Ereignisse je Gerät ohne unübersetzten, halb übersetzten oder gekürzten Text.
  - Töne: alle elf stumm ausgerechnet und gemessen. Keiner übersteuert, keiner liegt höher als der Dauerton, keiner
    hat Anteile über 2000 Hz, wo das Klicken läge. Die Laufschrift schlägt einmal je Wort: zehn Wörter, zehn
    getrennte Schläge. Gehört habe ich sie nicht: Wie sie klingen, zeigt erst das Ohr.
  - Klassik und Leitstand, Deutsch und Englisch: alle Reiter durchgeschaltet, ohne dass die Seite einen Fehler
    meldet. Die Optionen bieten die vier Ansichten an. Einstellungen aus 5.1 kommen in ein leeres Profil, Reste der
    MFD-Ansicht in einem Profil stören nicht.
  - Im Programm: Die alten Adressen leiten zur Auswahl um, ein Profil mit einer entfernten Ansicht fragt neu.

  Ein Fehler kam dabei heraus und ist behoben: Mit vier Karten passte die Auswahl auf kleinen Laptop-Bildschirmen
  (1366 × 768) nicht ohne Rollen. Auf niedrigen Bildschirmen stehen die vier Karten jetzt in einer Reihe. Die
  älteren Prüfungen von Klassik und Leitstand mit dem nachgebauten Spiel liefen wieder nicht: An beiden hat sich nur
  geändert, was die Optionen zur Ansicht sagen und anbieten, und aus 5.1 kommen nur noch die Einstellungen der
  klassischen Ansicht.
- **5.10.0** (Typ-79-C dichter, hochkant und mit wählbarer Auflösung, Typ-79-A entfernt, Temperatur und Atemluft in
  allen Ansichten): geprüft im Test-Browser ohne Grafikkarte und mit den Beispieldaten der Demo. Das nachgebaute
  Spiel lief nicht mit.
  - Am Bild durchgesehen: alle 17 Blätter und 13 Ereignisse von Typ-79-C quer (1920 × 1080) und hochkant
    (1080 × 1920), einzelne Blätter in 4K, der Flug über einem Himmelskörper und im freien Raum, Quantum in Ruhe
    und im Sprung, die Waffentabelle mit vier und mit achtzehn Waffen und das große Banner auf jeder Art von Blatt
    in beiden Formaten. „Bewegung reduzieren“ an Bildfolgen nachgemessen: Sternstreifen und Gitter stehen, das
    Gitter folgt der Höhe nur in Stufen.
  - Bedienprobe mit echtem Zeiger, quer und hochkant je 212 Punkte: Alle Stellen sind zu treffen, ein Tipp sendet
    genau eine Aktion, Notausstieg und Schleudersitz nur nach dem Halten, mit Sperre sendet nichts, eine Taste,
    unter der das Blatt oder das Format des Fensters wechselt, löst nichts aus, die Tastatur sendet nie. Mit dem
    Banner „Rakete im Anflug“ auf jedem Blatt jedes Reiters: Es steht im Fenster des Blatts, und nichts Berührbares
    liegt darunter. Listenzeilen rücken mit und öffnen an ihrem neuen Platz ihren Eintrag, ein Finger, der beim
    Erscheinen des Banners auf einer Zeile liegt, löst nichts aus. Unter dem Bild beim Tod ist nichts zu treffen.
  - Auflösung und Grafik in den Optionen, 38 Punkte auf einem Bildschirm mit 2560 × 1440 Punkten und auf einem
    4K-Bildschirm: „Automatisch“ folgt dem Bildschirm und der Stufe der Grafik, die festen Stufen begrenzen das
    Bild, die Zeile darunter nennt seine Größe, das Profil merkt sich die Wahl.
  - Auswahl beim Start und Wechsel der Ansicht, 605 Punkte: drei Karten in 15 Bildschirmgrößen auf Deutsch und
    Englisch, Tasten 1 bis 3, „Nicht mehr fragen“, Wechsel aus den Optionen jeder Ansicht, feste Adressen. Das alte
    Lesezeichen `/typ79a` und Profile mit der entfernten Ansicht landen bei der Auswahl, und die sagt, warum. Dazu
    Typ-79-C auf einem gedrehten Monitor und sein Hinweis auf kleinen Bildschirmen.
  - Englisch: alle 30 Bilder von Typ-79-C ohne unübersetzten, halb übersetzten oder gekürzten Text.
  - Malzeit des Schirmbilds gegen 5.9.1 gemessen, auf fünf Blättern in Full HD, WQHD und 4K. Die Zahlen stehen
    bei den Optionen von Typ 79 unter „Leistung“.
  - Klassik und Leitstand: die kleine Angabe zu Temperatur und Atemluft am Bild durchgesehen, quer und hochkant.
  - Im Programm: Die alte Adresse `/typ79a` leitet zur Auswahl um, ein Profil mit der entfernten Ansicht fragt neu.

  Diese Fehler kamen dabei heraus und sind behoben: Eine Taste löste aus, wenn unter dem liegenden Finger das
  Format des Fensters wechselte. Das große Banner schnitt Tabellen und Listen mitten in der Zeile ab und lag über
  Feldern, die sich trotzdem antippen ließen. Mit „Bewegung reduzieren“ drehte das Gitter im Flug weiter mit dem
  Kurs. Im Englischen fehlten 27 Texte. In der klassischen Ansicht kürzte die neue Angabe zur Temperatur auf einem
  gedrehten Monitor den Schiffsnamen. Die älteren Prüfungen von Klassik und Leitstand mit dem nachgebauten Spiel
  liefen wieder nicht: An beiden ist die kleine Angabe zu Temperatur und Atemluft neu, dazu das, was die Optionen
  zur Ansicht anbieten.
- **5.10.1** (Typ-79-C: Es meldet das Bordsystem, erfundene Systemzeilen in der Laufschrift): geprüft wie 5.10.0 im
  Test-Browser ohne Grafikkarte und mit den Beispieldaten der Demo.
  - Die erfundenen Zeilen, 176 Punkte: Jede der 44 Zeilen ist in beiden Sprachen mit kleinsten, größten und
    gezogenen Werten ausgeschrieben (2502 Fassungen). Jede trägt ihre Kennung, keine enthält ein Wort, das nach
    Störung klingt oder das man für eine Angabe über Schiff, Figur, Auftrag, Verbindung oder Programm halten könnte,
    und die breiteste passt hochkant in eine Zeile (451 von 466 Punkten). Am laufenden Gerät, quer und hochkant: Die
    Zeilen stehen matt und nur unter den echten, höchstens vier Reihen hoch, und lösen keinen Ton aus. Eine echte
    Meldung räumt sie sofort weg, auch eine halb geschriebene, danach bleibt es mindestens neun Sekunden still. Keine
    kommt beim Einschalten, im Todesbild, unter einem Banner, mit „Bewegung reduzieren“ oder mit ausgeschaltetem
    Schalter, und das Profil merkt sich den Schalter.
  - Der neue Wortlaut: die Störung an einem Bauteil in Banner und Laufschrift, quer und hochkant, deutsch und
    englisch am Bild durchgesehen. Alle 17 neuen Texte haben ihre englische Fassung. Englisch: alle 32 Bilder von
    Typ-79-C ohne unübersetzten, halb übersetzten oder gekürzten Text.
  - Bedienprobe mit echtem Zeiger wie in 5.10.0, quer und hochkant je 212 Punkte. Auflösung und Grafik in den
    Optionen, 38 Punkte. Die Töne sind ausgemessen wie in 5.9.1.

  Nicht gelaufen ist die Probe der Auswahl beim Start (605 Punkte): An ihr hat sich nichts geändert. Die Antworten
  auf eine abgelehnte oder gesperrte Aktion („Das System hat die Aktion abgelehnt“ und drei weitere) kommen in der
  Demo nicht vor: Bei ihnen ist nur geprüft, dass Text und englische Fassung stimmen. Dieser Fehler kam dabei
  heraus und ist behoben: Eine erfundene Zeile („Leitung in Ruhe“) hätte man für eine Angabe zur Verbindung halten
  können, sie ist ersetzt.
- **5.10.2** (Typ-79-C: elf Farbschemata, Systemzeilen halb so oft und ohne die Zeilen zur Bildröhre): geprüft wie
  5.10.1 im Test-Browser ohne Grafikkarte und mit den Beispieldaten der Demo.
  - Die Farbschemata, 100 Punkte: Türkis ist Farbe für Farbe so wie bis 5.10.1. Jedes der zehn neuen Schemata ist in
    jeder Rolle so hell wie Türkis (Kontrast zu Schwarz, höchstens 4 Prozent Abweichung). Nur die drei hellen
    Schriftfarben sind in Blau, Indigo, Violett und Magenta dunkler und bleiben über 15, 10 und 8 zu 1. Keine
    Schrift- oder Linienfarbe liegt nah an Warngelb oder Warnrot (am nächsten kommt Sand dem Gelb), die erfundenen
    Zeilen bleiben matter als echte, und je zwei Schemata unterscheiden sich. Am laufenden Gerät, quer und hochkant:
    elf Tasten unter „Darstellung“, ein Tipp stellt Schirm, Restleuchten, Schein und Optionen um und steht im Profil.
    Der Schirm malt in jedem Schema nur dessen Farben, Schwarz, Weiß, Gelb und Rot (die Prüfung hört mit, welche
    Farben beim Malen gesetzt werden). In Magenta ist das auf allen 15 Blättern und mit Raketenwarnung geprüft. Eine
    unbekannte Kennung im Profil fällt auf Türkis zurück, Neuladen und Hochformat behalten das Schema.
  - Die erfundenen Zeilen, 161 Punkte: Jede der 36 Zeilen ist in beiden Sprachen ausgeschrieben (2434 Fassungen),
    keine trägt mehr die Kennung CRT, und die breiteste passt hochkant in eine Zeile (451 von 466 Punkten). Zwischen
    zwei Auftritten liegen 9,5 bis 48 Sekunden, im Mittel 21,5. Am laufenden Gerät gezählt: 77 Zeilen in 20 Minuten,
    das sind 3,9 je Minute (5.10.1: rund 8). Das übrige Verhalten ist geprüft wie in 5.10.1, quer und hochkant.
  - Englisch: alle 32 Bilder von Typ-79-C ohne unübersetzten, halb übersetzten oder gekürzten Text, die Auswahl der
    Farbschemata am Bild durchgesehen. Bedienprobe mit echtem Zeiger wie in 5.10.0, quer und hochkant je 212
    Punkte. Auflösung und Grafik in den Optionen, 38 Punkte (die Notizen zu 5.10.0 und 5.10.1 nannten 40, das war
    verzählt und ist berichtigt). Am Bild durchgesehen: alle elf Schemata auf dem Blatt „Flug“, dazu Kampf mit
    Raketenwarnung, Zu Fuß, die Optionen und das Hochformat.

  Nicht gelaufen sind die Probe der Auswahl beim Start (605 Punkte) und die Messung der Töne: An beiden hat sich
  nichts geändert. Eine winzige Abweichung in Türkis: Der Leuchtpunkt „Daten“ am Gehäuse ist in Ruhe jetzt in der
  dunklen Farbe des Schemas gezeichnet (#0e453f statt #0e3a34).
- **5.11.0** (die Figur unter „Zu Fuß“ als Hologramm in allen drei Ansichten; Typ-79-C: Systemzeilen etwa einmal je
  Minute und 33 neue): geprüft im Test-Browser ohne Grafikkarte und mit den Beispieldaten der Demo.
  - Die Figur, 123 Punkte (neues Werkzeug `figur/figur.cjs`). Klassik und Leitstand je in acht Fenstergrößen von 4K
    bis zum Handy, auch hochkant und mit doppelter und dreifacher Punktdichte: Die Zeichenfläche deckt ihr Feld
    Punkt für Punkt, die Figur steht ganz im Feld, die sechs Beschriftungen liegen im Fenster und überdecken einander
    nicht, und ihre Punkte sitzen auf dem Körperteil (größte Abweichung 0,6 Punkte). Auf Full HD: Ein verletztes
    Körperteil steht in der Farbe seiner Schwere, so wie der Punkt seiner Beschriftung, ein Bein bis hinunter zum
    Fuß. Das schwer verletzte blinkt einmal je Sekunde, in „Aus“ im Takt der Seite. Ein Platz ohne Rüstung ist
    matter, Klassik folgt der gewählten Farbe. In „Aus“ und „Dezent“ steht das Bild, in „Voll“ wandert das
    Lichtband und hellt nur auf. Verlangt das Betriebssystem weniger Bewegung, steht es auch dann. Typ-79-C quer
    und hochkant: Die Figur steht ganz im Feld der Grafik, Rot gibt es nur für ein schwer verletztes Körperteil, es
    leuchtet einmal je Sekunde auf, das Lichtband bewegt nur die Figur, und mit „Bewegung reduzieren“ steht alles
    still.
  - Was die Figur kostet: Das stehende Bild entsteht einmal und wird nur neu gemalt, wenn sich Größe, Farbe,
    Verletzungen oder Rüstung ändern. In „Voll“ kostet ein Bild ohne Grafikkarte 0,3 ms auf Full HD und 1,4 ms in
    4K (Klassik; Leitstand 0,1 und 0,5 ms), gemalt wird zwanzigmal je Sekunde.
  - Die Zeichnung: Das Werkzeug `quelltext/werkzeug/figur` erzeugt aus dem Grundkörper von MakeHuman Byte für Byte
    die eingecheckte Tabelle.
  - Die erfundenen Zeilen, 236 Punkte: Jeder der 69 Einträge ist in beiden Sprachen mit kleinsten, größten und
    gezogenen Werten ausgeschrieben. Jede Zeile trägt ihre Kennung, keine enthält ein Wort, das nach Störung klingt
    oder das man für eine Angabe über Pilot, Auftrag, Ort oder Verbindung halten könnte. Ein überwachtes Bauteil
    kommt nur als abgelegte Messreihe unter LOG vor, und die breiteste Zeile passt hochkant in eine Reihe (463 von
    466 Punkten). Über 400 Auftritte je Sprache: je Auftritt ein Eintrag, keiner wiederholt sich binnen zwanzig
    Auftritten, zu Fuß kommt keine Zeile über die Technik eines Schiffs. Am laufenden Gerät gezählt: 21 Auftritte in
    20 Minuten, das ist 1,05 je Minute (5.10.2: rund vier Zeilen je Minute), dazwischen 52 bis 65 Sekunden. Nach
    einer echten Meldung kommt die nächste Zeile nicht früher als ohne sie. Das übrige Verhalten ist geprüft wie in
    5.10.1, quer und hochkant.
  - Die Farbschemata, 102 Punkte: wie in 5.10.2, dazu die Figur in Magenta. Sie kommt als fertig eingefärbtes Bild
    auf den Schirm, darum liest die Prüfung ihre Farben vom Schirm ab: ohne Verletzung nur der Farbton des Schemas,
    mit Verletzungen dazu das Rot und das Gelb der Warnungen.
  - Englisch: alle 32 Bilder von Typ-79-C ohne unübersetzten, halb übersetzten oder gekürzten Text. Bedienprobe mit
    echtem Zeiger wie in 5.10.0, quer und hochkant je 212 Punkte. Auflösung und Grafik in den Optionen, 38 Punkte.
    Am Bild durchgesehen: „Zu Fuß“ in allen drei Ansichten mit und ohne Verletzungen, dazu der Fernschreiber mit
    den neuen Zeilen.

  Nicht gelaufen sind die Probe der Auswahl beim Start (605 Punkte) und die Messung der Töne: An beiden hat sich
  nichts geändert. Die älteren Prüfskripte für Klassik und Leitstand liefen nicht, ihnen fehlten auf diesem Prüfstand
  Bausteine (Playwright für Python, gRPC). Geändert ist in beiden Ansichten nur die Figur, und die prüft das neue
  Werkzeug. Diese Fehler kamen bei der Prüfung heraus und sind behoben: Das Licht des Sockels verwusch in Klassik die
  Farbe eines verletzten Beins (ein rotes Bein stand unten blassrosa da), jetzt bleibt die Farbe bis zum Fuß rein.
  Und das Lichtband kostete in 4K 9,8 ms je Bild, weil es jedes Mal die ganze Figur neu rechnete. Jetzt rechnet es
  nur seinen Streifen.
- **5.12.0** (Typ-79-C: neue Fluganzeige, rund ein Sechstel der Rechenarbeit, Kantenglättung als Option): geprüft im
  Test-Browser ohne Grafikkarte und mit den Beispieldaten der Demo.
  - Teilbild gleich Vollbild (neues Werkzeug `typ79/teilbild.cjs`): Das Gerät malt und lädt wie im Betrieb, und nach
    jedem Bild vergleicht die Prüfung Punkt für Punkt, ob die Zeichnung einem ganz neu gemalten Bild gleicht und ob
    auf der Grafikkarte dasselbe liegt. 19 Szenen mit Eingriffen (Tippen und Halten, Laufschrift, kurze Meldung,
    neuer Auftrag, Farbwechsel, Bewegung reduzieren an und aus, Figur mit Verletzungen), quer, hochkant und in
    doppelter Punktdichte: je 613 Prüfungen, 607 Zwischenbilder und 1824 Vergleiche der Textur, kein Befund.
  - Alt gegen neu: 24 Blätter und Szenen von 5.10.2 und vom neuen Stand nebeneinander, Zeichnung gegen Zeichnung.
    Außerhalb der Fluganzeige steht alles wie bisher, bis auf Stellen, die kein Auge sieht: Geglättete Randpunkte
    des Warnrings weichen um höchstens 7 von 255 Stufen ab und einzelne weitere Punkte ähnlich wenig, weil der
    Browser einen Strich in einem Feld mit geraden Grenzen etwas anders rastert. Anders mit Absicht: die
    Fluganzeige, die Zeile zur Bildrate, und die Sterne im Quantum kommen ohne Sprung jetzt ganz zur Ruhe, statt
    endlos auszulaufen. Das fertige Bild mit Röhre, Gehäuse und
    Überstrahlen weicht im Mittel um eine von 255 Stufen ab und ist 0,6 Prozent dunkler (das Überstrahlen beginnt
    kleiner). Ein- und Ausschalten an neun Stellen der Bewegung nebeneinander angesehen: gleich.
  - Der direkte Leseweg des Schirms (neues Werkzeug `typ79/schirmbild.cjs`): dasselbe Bild auf beiden Wegen, quer,
    hochkant und in Full HD auf je vier Blättern. Kein einziger Wert weicht ab, die Kontrolle mit einem verstellten
    Wert schlägt auf jedem Blatt an (200.000 bis 500.000 Werte).
  - Leistung (neues Werkzeug `typ79/messen.cjs`), Rechenarbeit je Sekunde Laufzeit in der Stufe „Hoch“ auf sieben
    Blättern: in Full HD 10 bis 13 Sekunden statt 78 bis 83 bei 5.10.2, in 4K 47 bis 56 statt 306 bis 325. Zur
    Grafikkarte gehen in Full HD 6 bis 32 Millionen Bildpunkte je Sekunde statt 54, in 4K 28 bis 128 statt 214. Mit
    Kantenglättung kostet ein Bild dasselbe, außer wenn das Gehäuse neu entsteht. Die Tabellen stehen in
    `quelltext/v2/LIESMICH.md`.
  - Kantenglättung, Auflösung und Grafik in den Optionen, 48 Punkte, davon fünf neu: ab Werk aus, das Häkchen
    glättet nur das Bild des Gehäuses, es entsteht dabei genau einmal neu, und die Wahl steht im Profil.
  - Bedienprobe mit echtem Zeiger wie in 5.10.0, quer und hochkant je 212 Punkte. Die Farbschemata, 102 Punkte. Die
    Figur, 123 Punkte. Die erfundenen Zeilen, 236 Punkte. Englisch: alle 34 Bilder von Typ-79-C ohne unübersetzten,
    halb übersetzten oder gekürzten Text, neu dabei die Fluganzeige im freien Raum und im NAV-Modus. Die Tests im
    Programm laufen durch.
  - Am Bild durchgesehen: die Fluganzeige quer und hochkant über Grund, im freien Raum und im NAV-Modus. Die beiden
    Vorschaubilder der Auswahl beim Start sind neu aufgenommen.

  Nicht gelaufen sind die Probe der Auswahl beim Start (605 Punkte) und die Messung der Töne: An beiden hat sich
  nichts geändert. Diese Fehler kamen bei der Prüfung des Umbaus heraus und sind behoben: Die Reiter vor dem
  gewählten hatten zunächst spitze statt runde Ecken, weil bis 5.11 eine Einstellung der Zeichenfläche von Fenster
  zu Fenster stehen blieb und der Umbau damit aufräumt. Ein Strich von einem Punkt Breite an der Grenze eines Felds
  hinterließ im Nachbarfeld eine Spur, und eine Grenze mitten durch eine schräge Kante oder einen Text ließ zwei
  Punkte abweichen: Daraus sind die Regeln für Felder geworden. Der Schirm las sein Bild auch im Betrieb über den
  Weg für die verkleinerten Kopien, das war ohne Grafikkarte der größte Posten. Und zwei Beschriftungen der
  Fluganzeige („Freier Raum“, „Radarhöhe“) hatten keine englische Fassung.

- **5.13.0** (ein Optionsmenü für alle drei Ansichten, Krisseln in drei Stufen, Puls-Animation, „Sparsam einstellen“,
  Typ-79-C rechnet gleiche Bilder nicht neu): geprüft im Test-Browser ohne Grafikkarte und mit den Beispieldaten der
  Demo.
  - Das Menü in allen drei Ansichten: jeder Schalter und jede Wahl, Profil, Sprache, Wechsel der Ansicht, Demo und
    Vorführen, „Sparsam einstellen“ samt „Rückgängig“, dazu vom Tablet aus und in zehn Fenstergrößen auf Deutsch und
    auf Englisch. Ohne Befund.
  - Ruhe im Bild (neues Werkzeug `typ79/ruhe.cjs`): Das Gerät läuft im Takt wie im Betrieb, und die Prüfung rechnet
    jedes übersprungene Bild trotzdem und vergleicht es Farbwert für Farbwert mit dem gezeigten. 41 Fälle (Krisseln in
    drei Stufen, dann jedes Blatt ohne Krisseln und Puls-Animation und mit „Bewegung reduzieren“, darunter
    Raketenalarm, Tod, Verletzung, Aus- und Einschalten und Eingriffe mitten im Lauf), quer und hochkant: 7700 Bilder,
    2614 davon übersprungen und verglichen, keines sähe anders aus. Die Kontrolle mit einem kleinen echten Unterschied
    schlägt in jedem Fall an. Mit „Bewegung reduzieren“ entstehen auf Blättern mit Daten 31 von 90 Bildern, ohne Daten
    5 bis 6. Die gewählte Bildrate stimmt an Bildschirmen mit 60 und 144 Hertz.
  - Teilbild gleich Vollbild (`typ79/teilbild.cjs`) mit den neuen Stücken: quer, hochkant und beides in doppelter
    Punktdichte, zusammen 2504 Prüfungen, 2398 Zwischenbilder und 7296 Vergleiche der Textur. Ein Befund hochkant,
    behoben (siehe unten), danach keiner. Der direkte Leseweg des Schirms (`typ79/schirmbild.cjs`): 12 Vergleiche,
    kein Wert weicht ab.
  - Typ-79-C im Bild nachgemessen: Krisseln in drei Stufen, Herzlinie an und aus, das Feld mit Paketen und Bildrate im
    Fenster „Konto und Netz“ einmal je Sekunde, der Abwehrhinweis in allen Fällen des Bestands, „Gelandet. Wartung?“
    in allen Einstellungen.
  - Leistung von Typ-79-C (`typ79/messen.cjs`, Full HD, Stufe „Hoch“, sieben Blätter, Rechenarbeit je Sekunde
    Laufzeit, 5.12.0 und 5.13.0 nacheinander gemessen): mit „Bewegung reduzieren“ 3,3 bis 5,1 statt 13,3 bis 16,6
    Sekunden, im Mittel 70 Prozent weniger. Ab Werk 13,3 bis 19,0 gegen 14,1 bis 18,1 Sekunden, im Mittel 3 Prozent
    mehr und damit weniger als die Schwankung zwischen zwei Läufen. Der Testrechner lief dabei langsamer als bei der
    Messung für 5.12.0: Vergleichbar sind nur die Zahlen eines Durchgangs.
  - Klassik: Puls-Animation, Blinken (keine Warnung öfter als einmal je Sekunde), Wartungskarte und Abwehrrat in 54
    Fällen wie in 5.12.0, die Zeile mit der Bildrate, die Grenze in „Voll“ an neun Bildschirmraten von 60 bis 360
    Hertz (60 bleibt 60, 144 wird 48, 240 wird 60), das Fenster „Schilde und Schäden“ in 1536 Fällen ohne Überlauf.
  - Leitstand: 49 Prüfungen (Puls, Blinken, Tastenreihe ohne Fahrzeug, Bilder der Zier-Animationen ohne sichtbaren
    Unterschied). Die Rechenzeiten stehen unter „Animationen und Leistung“.
  - Wie in 5.12.0 und ohne Befund: Auflösung und Grafik 48 Punkte, Bedienprobe mit echtem Zeiger quer und hochkant je
    213 Punkte (neu: Ein zweites M schließt die Optionen), Auswahl beim Start 606 Punkte, Farbschemata 102, Figur 123,
    erfundene Zeilen 236, Stabilität 58 Punkte. Englisch: alle 34 Bilder von Typ-79-C ohne unübersetzten, halb
    übersetzten oder gekürzten Text. Die Tests im Programm laufen durch.

  Nicht gelaufen ist die Messung der Töne: An ihnen hat sich nichts geändert. Diese Fehler kamen bei der Prüfung
  heraus und sind behoben: Hochkant lag der Unterstrich der letzten Zeile der Laufschrift genau auf der Grenze ihres
  Felds, er fehlte oder blieb als Rest stehen (seit 5.12.0). Das Messen einer Textbreite verstellte die Schrift der
  Zeichenfläche, darum entstand jedes Fenster nach neuem Text zweimal. Und die Fenster folgten einem Datenpaket über
  mehrere Bilder verteilt statt im selben Bild.

- **5.14.1** (drei Korrekturen am Messprotokoll): Anlass waren drei Protokolle von echtem Windows mit dem echten
  Spiel (5.13.0 und 5.14.0, zwei Rechner, zusammen knapp vier Stunden). Sie zeigten sonst keinen Mangel: kein
  Aussetzer des Spiels über 0,2 Sekunden, kein echter Hänger einer Anzeige, jede sichtbare Anzeige zeichnete alle Datenpakete, Typ-79-C
  auf dem zweiten Gerät gleichmäßig mit 30 Bildern je Sekunde, und nach einem Neustart des Spiels verband sich das
  Programm von selbst wieder. Die Erkennung des Fensters im Vordergrund aus 5.14.0 arbeitet unter echtem Windows.
  Geprüft sind die Korrekturen am nachgebauten Spiel und im Test-Browser:
  - Stabilität von Klassik und Leitstand jetzt 65 Punkte, alle bestanden. Neu darin: Eine verdeckte Seite steht fünf
    Sekunden still und ist sichtbar, bevor ihr nächster Messschritt läuft. Die Meldung nennt keinen Hänger und rund
    fünf Sekunden Schlaf. Ein echter Hänger von zwölf Sekunden bei sichtbarer Seite steht weiter als Hänger da.
  - Typ-79-C am laufenden Programm: dieselbe Probe mit demselben Ergebnis (5,1 Sekunden Schlaf, kein Hänger). Eine
    verdeckte Seite, die der Browser nur auf einen Schritt je Sekunde bremst, meldet weder Schlaf noch Hänger.
  - Neuer Test im Programm (`TestMessOhneSpiel`): Das Spiel bricht ab, ist 40 Sekunden nicht erreichbar, verbindet
    und schweigt, kommt wieder. Vier Gründe stehen je einmal da, die 23 Versuche sind gezählt, keine Zeile ohne Pakete
    nennt Spielwerte, die Pause stimmt auf die Zehntelsekunde. Dazu das Programm ohne Spiel gestartet: eine Zeile
    `strom_ende`, danach nur Zeilen im Takt mit `versuche`.
  - Die Tests im Programm laufen durch, das Windows-Programm lässt sich bauen. Die Vorschaubilder von Typ-79-C sind
    neu aufgenommen (sie zeigen die Versionsnummer).

  Nicht gelaufen sind die Prüfungen der Ansichten selbst: An ihnen hat sich nichts geändert. Unter echtem Windows
  sind die drei Korrekturen noch nicht gelaufen.

- **5.14.0** (Schaden am Schiffsbild in allen drei Ansichten, Option in drei Stufen): geprüft im Test-Browser ohne
  Grafikkarte, mit den Beispieldaten der Demo und am nachgebauten Spiel.
  - Die Regel ohne Browser (neues Werkzeug `schaden/schaden.cjs`, 72 Punkte, mit gestellter Uhr): Eine Fläche fällt und
    der Rumpf verliert, der Schild wird kurz nach dem Rumpf gemeldet, leere Flächen, alle Flächen leer, Zusammenstoß,
    zwei Flächen, eine, keine, Reparatur, Aus- und Einsteigen, anderes Schiff, die drei Stufen, die Anlagen, der
    Sitzungsspeicher. Über 4000 zufällige Pakete ist die Summe aller Seiten immer der gemeldete Verlust.
  - Der Weg vom Spiel bis ins Bild (neues Werkzeug `schaden/ansichten.py`, 228 Punkte): Klassik, Leitstand mit Riss
    und mit Lagefeld und Typ-79-C zugleich am nachgebauten Spiel. Jede Ansicht zeigt dieselbe Seite in derselben
    Stufe, mit vier, zwei und einer Schildfläche, mit eigenem und allgemeinem Umriss, nach dem Neuladen der Seite,
    nach dem Aus- und Einsteigen, nach einer Reparatur und am Platz des Schützen. Die Option ist mit echten Klicks im
    Menü geschaltet. Keine Seite meldet einen Fehler.
  - Am Bild angesehen: die drei Stufen in jeder Ansicht, Deutsch und Englisch, Typ-79-C quer und hochkant, das Fenster
    „Schilde und Schäden“ der Klassik in sechs Fenstergrößen von 4K bis zum Handy, und alle 69 Zeichnungen mit ihren
    Bereichen und den Keilen für vier und für zwei Flächen: Die Keile decken jeden Umriss ganz.
  - Typ-79-C mit der neuen Szene „Treffer“: Teilbild gleich Vollbild quer und hochkant, 1316 Prüfungen, 1263
    Zwischenbilder und 3840 Vergleiche der Textur ohne Befund. Ruhe im Bild, 43 Fälle quer und hochkant: 8060 Bilder,
    2760 davon übersprungen und verglichen, keines sähe anders aus; mit „Bewegung reduzieren“ entstehen im Kampf mit
    Schaden 18 von 90 Bildern, das Fenster „Schiff“ malt also nicht dauernd neu.
  - Wie in 5.13.0 und ohne Befund: Bedienprobe mit echtem Zeiger quer und hochkant je 213 Punkte, Auswahl beim Start
    606 Punkte, Farbschemata 102. Englisch: alle 35 Bilder von Typ-79-C (neu: Treffer von der Seite) ohne
    unübersetzten, halb übersetzten oder gekürzten Text. Die Tests im Programm laufen durch, das Windows-Programm
    lässt sich bauen.
  - Messprotokoll: Stabilität von Klassik und Leitstand jetzt 63 Punkte, alle bestanden. Neu darin: Jede Ansicht
    meldet Fenstergröße, Sichtbarkeit und Güte-Einstellungen, und eine Seite, die drei Sekunden verdeckt war, meldet
    drei Sekunden weniger Sichtbarkeit. Typ-79-C und die Stufe „Voll“ der Klassik am laufenden Programm angesehen:
    Einstellungen und Bildzähler stimmen. Welches Fenster vorn ist, ist unter Linux an einem Test-Bildschirm mit
    gestellten Fenstern geprüft (Spiel, Cockpit-Fenster, Browser, anderes Programm, keines).

  Nicht gelaufen sind Auflösung und Grafik, der direkte Leseweg des Schirms, Figur, erfundene Zeilen, Töne und die
  Leistungsmessung: An ihnen hat sich nichts geändert. Dieser Mangel kam bei der Prüfung heraus und ist behoben: Die
  Seiten gingen verloren, sobald die Seite neu lud, etwa weil ein zweites Gerät im selben Profil eine Option
  änderte. Jetzt merkt sie sich der Browser für die Sitzung.

- **5.14.3** (Ausrüstung anderer Spieler wird nicht mehr gemerkt, Bibliothek für Windows angehoben, Änderungsliste
  und Entwickler-Texte auf Deutsch und Englisch): geprüft am nachgebauten Spiel und im Test-Browser.
  - Drei neue Tests im Programm: 900 Zeilen eines anderen Spielers hinterlassen nichts
    (`TestFremdeAusruestungBleibtDraussen`). Der ganze Weg durch das Lesen der Datei
    (`TestAusruestungErstMitEigenemNamen`): ohne eigenen Namen keine Ausrüstung, mit ihm ist die Datei nachgelesen,
    eine angefangene Zeile zählt erst vollständig, ein anderer Charakter bekommt seine eigene Ausrüstung. Die
    Diagnose nennt nie einen Spielernamen und zählt nur eigene Zeilen (`TestDiagnoseNurEigeneZeilen`). Gegenprobe:
    Ohne den Filter und ohne das Nachlesen schlagen die Tests fehl.
  - Probelauf am nachgebauten Spiel, 18 Punkte: In der Game.log stehen Zeilen des eigenen und eines anderen
    Spielers. Ohne Spiel zeigt die Seite keine Ausrüstung. Sobald das Spiel den Namen meldet, stehen die eigene
    Rüstung und die eigenen Waffen da und nichts vom anderen Spieler. Im Betrieb ändert eine fremde Zeile nichts,
    eine eigene erscheint. Die Diagnose zählt 17 von 21 Zeilen als eigene. Der Datenstrom der Ausrüstung, die
    Diagnose und das Protokoll des Programms nennen keinen Spielernamen. Die Klassik zeigt unter „Zu Fuß“ die
    eigene Ausrüstung.
  - Bibliothek `golang.org/x/sys` 0.51.0: Die Schwachstellenprüfung (`govulncheck`) meldet für Linux und Windows
    nichts, `go mod verify` bestätigt alle Module, und das Programm lässt sich mit unveränderter `go.mod` bauen, so
    wie es die Prüfung auf GitHub tut.
  - Discord-Meldung: 15 Tests des Skripts, neu darunter zwei Karten für Deutsch und Englisch, die Grenze von 6000
    Zeichen je Meldung auch mit langen Texten und Adressen, und der Text dieser Version aus der Änderungsliste (beide
    Sprachen ungekürzt). Diese Probe läuft jetzt bei jeder Prüfung auf GitHub mit.
  - Der neue Hinweis unter „Info“ im Optionsmenü: in Klassik, Leitstand und Typ-79-C (quer und hochkant) und auf
    Handygröße, Deutsch und Englisch, vollständig und ohne Überlauf.
  - Die Tests im Programm laufen durch, das Windows-Programm lässt sich bauen, die Proben der Skripte „Marke
    umsetzen“ (27 Punkte) und „Alte Versionen verbergen“ (38 Punkte) bestehen. Die Vorschaubilder von Typ-79-C sind
    neu aufgenommen (sie zeigen die Versionsnummer).

  Nicht gelaufen sind die Prüfungen der Ansichten selbst: An ihnen hat sich nichts geändert. Der Haken „Bildschirm
  teilen anbieten“ ist nur am Quelltext geprüft. Mit dem echten Spiel und einer echten Game.log ist die neue Regel
  noch nicht gelaufen. In Discord selbst ist die Meldung nicht erprobt: Zwei Karten in einer Meldung sendet erst die
  Veröffentlichung dieser Version.

- **5.14.4** (Auswahl beim Start in der Reihenfolge Typ-79-C, Leitstand, Klassik; Bildschirm teilen über Discord nur
  auf Wunsch): geprüft im Test-Browser mit der Demo.
  - Auswahl beim Start und Wechsel der Ansicht, 696 Punkte (bisher 606), alle bestanden: drei Karten in 15
    Bildschirmgrößen auf Deutsch und Englisch. Neu darin, je Größe und Sprache: Die Karten heißen und stehen in der
    neuen Reihenfolge, nebeneinander von links nach rechts und auf dem Handy von oben nach unten, und bei einem
    leeren Profil liegen Schild „Vorgabe“ und Fokus auf der klassischen Ansicht. Die Tasten 1 bis 3 öffnen Typ-79-C,
    Leitstand und Klassik. Die Optionen jeder der drei Ansichten nennen sie in derselben Reihenfolge, der Wechsel
    geht in beide Richtungen. Wie bisher: „Nicht mehr fragen“, feste Adressen, entfernte Ansichten, Hinweis ohne
    WebGL 2, gedrehter Monitor, kleine Bildschirme.
  - Die Auswahl angesehen: quer und hochkant auf Deutsch, auf Handygröße auf Englisch.
  - Die Tests im Programm laufen durch (der Test der Auswahl kennt die neue Reihenfolge), das Windows-Programm lässt
    sich bauen, die Probe der Discord-Meldung besteht. Die Vorschaubilder von Typ-79-C sind neu aufgenommen (sie
    zeigen die Versionsnummer).
  - Bildschirm teilen über Discord, 72 Punkte, alle bestanden: das Formular „Discord einrichten“ in Klassik, Leitstand
    und Typ-79-C und auf Handygröße, auf Deutsch und Englisch. Bei einem frischen Profil ist der Haken nicht gesetzt.
    Wer ihn setzt, sieht die Warnung, und „Speichern und verbinden“ ruht, bis er bestätigt oder ablehnt; nichts ragt
    über den Rand. Ohne Bestätigung lehnt auch das Programm das Einschalten ab und nennt den Grund in der Sprache der
    Seite. Ein schon eingeschaltetes Teilen fragt nicht noch einmal, „Zugang löschen“ schaltet es aus. Dazu zwei neue
    Tests im Programm: Vorgabe und frühere Einstellungen, Bestätigung.
  - Die Warnung angesehen: Klassik auf Deutsch, Handygröße auf Englisch.

  Nicht gelaufen sind die Prüfungen der Ansichten selbst: An ihnen hat sich bis auf das Formular „Discord einrichten“
  nichts geändert. Nicht geprüft unter echtem Windows und nicht mit dem echten Discord.
- **5.15.0** (Zugangsdaten verschlüsselt, Netzmodus nur mit bestätigter Warnung, Schalter für die `Game.log` ab Werk
  aus, Einrichtung beim ersten Start): geprüft im Test-Browser am laufenden Programm, mit den Tests im Programm und
  als Windows-Programm unter Wine.
  - Neues Prüfwerkzeug `pruefwerkzeug/einrichtung/einrichtung.cjs`, 480 Punkte, alle bestanden. Es startet das
    Programm selbst in leeren Ordnern.
    - Neue Installation: Die Startadresse zeigt die Einrichtung mit sieben Schritten, auf Deutsch und Englisch, in
      sechs Fenstergrößen ohne Rollen zur Seite. Die Schalter stehen wie ab Werk (`Game.log` und Netzmodus aus), und
      jeder wirkt sofort im Programm. Der Netzmodus geht nur über „Verstanden, einschalten“ an, „Nicht einschalten“
      lässt ihn aus. Solange er aus ist, kommt aus dem Heimnetz niemand herein, danach nur mit Schlüssel. „Fertig“
      führt zur Auswahl der Ansicht.
    - Optionen in Klassik, Leitstand und Typ-79-C, je auf Deutsch und Englisch: die Warnung im Wortlaut mit beiden
      Knöpfen, Ausschalten ohne Frage, der Schalter „Game.log des Spiels auswerten“ (wirkt sofort, die Ansicht sagt
      unter „Zu Fuß“, dass das Mitlesen aus ist), die Zeile zu den Zugangsdaten, „Einrichtung öffnen“ und der Weg
      zurück.
    - Seite „Tablet verbinden“: Warnung in zwei Schritten, auch unter der Adresse, die das Menü am Symbol öffnet.
    - Update von 5.14.4 mit erfundenen Zugangsdaten: Die Einrichtung erscheint einmal mit den bisherigen Werten und
      ändert nichts. Tablets kommen mit dem bisherigen Schlüssel herein und sehen keine Einrichtung. In den ersten 40
      Sekunden stehen die Zugangsdaten weiter im Klartext, und ein Update, das in dieser Zeit zurückgenommen wird,
      lässt der Version 5.14.4 alles (mit dem Programm 5.14.4 durchgespielt). Danach stehen sie verschlüsselt in der
      Datei, die nur das eigene Konto lesen darf, und nach einem Neustart kennt das Programm sie weiter. Die Version
      5.14.4 startet auch mit der neuen Datei, kennt die Zugangsdaten dann aber nicht mehr.
    - Ordner auf einem anderen PC, gestellt durch Werte, die sich hier nicht öffnen lassen: Das Programm startet,
      erzeugt einen neuen Netzschlüssel, sagt es in den Optionen und behält die unlesbaren Werte, bis neue sie
      ersetzen.
  - 28 neue Tests im Programm: Ablage, Umstieg, Frist, fremdes Konto, System ohne Schutz, zweiter Ordner und
    Dateirechte; Bestätigung und derselbe Wortlaut der Warnung an allen Stellen; Vorgabe und Schalter der `Game.log`
    samt Diagnose; Einrichtung zuerst, nach einem Update, ihre Verweise, Suche nach Updates erst danach. Alle Tests
    des Programms laufen durch. Ein älterer Test des Inventars erwartete das Mitlesen ab Werk an und ist angepasst.
  - Gegenprobe: 17 absichtlich eingebaute Fehler haben die Tests und das Prüfwerkzeug alle gefunden, zum Beispiel
    Einschalten ohne Bestätigung, `Game.log` ab Werk an, Klartext neben dem verschlüsselten Wert, missachtete Frist,
    verworfene unlesbare Werte, Einrichtung für Tablets.
  - Als Windows-Programm unter Wine: 28 Tests bestanden, darunter Ablage und Umstieg mit der Datenschutz-Schnittstelle
    (DPAPI). Wine bildet sie nur nach: Dass Windows die Werte wirklich an dein Konto bindet, zeigt das nicht.
  - Lange Sitzungen (`stabil.py`, Klassik und Leitstand) mit den neuen Vorgaben: 65 von 65 bestanden, gelaufen vor
    den letzten Textänderungen an der Einrichtung.
  - Das Windows-Programm lässt sich bauen, die Probe der Discord-Meldung besteht. Die Meldung kürzt den langen Text
    dieser Version und verweist auf GitHub.
  - Angesehen: Schritte der Einrichtung auf Deutsch und Englisch, auch in Handybreite, die Warnung in den Optionen von
    Typ-79-C, der Abschnitt „Programm“ im Leitstand, die Seite „Tablet verbinden“, die Hinweise nach einem Umzug.

  Nicht gelaufen sind die übrigen Prüfungen der Ansichten (Typ-79-C, Auswahl beim Start, Figur, Schaden): An den
  Ansichten selbst hat sich nur der Hinweis unter „Zu Fuß“ geändert, und die Optionen haben neue Zeilen unter
  „Programm“. Drei ältere Prüfskripte mit festen Pfaden sind nur im Text angepasst.
- **5.15.1** (Freigabe vor dem Veröffentlichen, Herkunftsnachweis für beide Pakete; am Programm nichts geändert):
  - Probe `.github/freigabe/test_pruefen.sh`, 90 Prüfpunkte, alle bestanden: das Skript, das die Freigabe nachprüft, an
    einem nachgebauten GitHub (eingerichtet, ohne Regeln, ohne Prüfer, nicht abfragbar, unlesbare Antwort), und die
    Abläufe selbst, Job für Job (Schreibrecht nur hinter der Freigabe, Prüfung als erster Befehl, Reihenfolge bauen,
    bescheinigen, nachprüfen, veröffentlichen). 24 absichtlich eingebaute Fehler hat die Probe alle erkannt.
  - Die Freigabe am echten GitHub, vom Autor am 29.12.2026 erprobt: Ein Lauf von „Alte Versionen verbergen“ mit „Nur
    nachsehen“ wartete, bis er ihn freigab, und das Protokoll nennt den Prüfer und die Freigabe.
  - Die Abläufe mit `actionlint` durchgesehen, ohne Befund. Die Tests im Programm laufen unverändert durch.

  Der Schritt, der die Pakete bescheinigt, und seine Nachprüfung liefen vor dieser Version nie auf GitHub. Der Ablauf
  veröffentlicht nur, wenn beides gelingt: Dass es diese Version gibt, heißt, dass es gelungen ist. Den Aufruf
  `gh attestation verify` konnte ich von hier nicht selbst ausführen. Nicht gelaufen sind die Prüfungen der
  Ansichten: Am Programm hat sich nur die Versionsnummer geändert.
- **5.15.2** (Waffensumme, Rat bei Aufschaltung, Schweigen während einer Raketenwarnung, Alter der letzten Daten):
  - Neue Probe `pruefwerkzeug/stabil/warnung.py` mit dem nachgebauten Spiel, auf Deutsch und Englisch, 50 von 50
    Punkten bestanden: Zwölf gemeldete Waffen ergeben das Dreifache der Summe von vier, sieben Zeilen und „… und 5
    weitere“, „12 / 12 bereit“ und ohne Waffenenergie „0 / 12“. Bei einer Aufschaltung sagen Klassik, Leitstand und
    Typ-79-C „bereithalten“, im Anflug „auswerfen“. Danach schweigt das Spiel 22 Sekunden: Nach sechs Sekunden ist
    der Ton aus und der Hinweis nennt das Alter, nach 13 Sekunden sind Banner, roter Schein, Karte und Meldung in
    allen drei Ansichten weg, und meldet sich das Spiel wieder, beginnt die Warnung von vorn.
  - Lange Sitzungen (`stabil.py`, Klassik und Leitstand): 65 von 65 bestanden. Die Tests im Programm laufen durch.
  - Angesehen: das Waffenfenster mit zwölf Waffen, der Hinweis mit dem Alter in Klassik und Leitstand in beiden
    Sprachen, Typ-79-C bei einer Aufschaltung.

  Nicht gelaufen ist die englische Überlaufprüfung der Fenster (`pruefen_en.py`): Die zwei neuen Texte stehen an
  Stellen, die schon längere fassen. Nicht mit dem echten Spiel geprüft: ob es eine Aufschaltung als gelbe und eine
  Rakete im Anflug als rote Warnleuchte meldet wie das nachgebaute Spiel, und wie viele Waffen ein Sitz wirklich meldet.
- **5.16.0** (die Update-Funktion prüft den Herkunftsnachweis selbst):
  - Tests im Programm (`herkunft_test.go`, `herkunft_laden_test.go`), alle bestanden, unter Linux und als
    Windows-Programm unter Wine: der echte Nachweis von 5.15.1 für beide Pakete; 114 selbst erzeugte Bescheinigungen,
    von denen genau die 12 gültigen angenommen werden (abgelehnt unter anderem: anderes Repository, gleichnamiges neu
    angelegtes Repository, anderer Ablauf, anderer Zweig, andere oder keine Umgebung, selbst betriebener Rechner,
    fremde Ausgabestelle, abgelaufenes Zertifikat, fehlender oder falscher Eintrag in einem der Protokolle, falsche
    Signatur, andere Prüfsumme, dieselbe Datei unter anderem Namen); 287 Verstümmelungen des echten Nachweises, keine
    wird angenommen; 21 Lagen des Dienstes (Nachweis in der Antwort, nur als gepackte Datei unter einer Adresse, fehlend,
    gestört, gebremst, unlesbar, zu groß); der Aufruf `-herkunft` in 13 Fällen; und der Einbau: Ein Paket mit
    passender Größe und Prüfsumme, aber ohne gültigen Nachweis, wird weder ausgepackt noch gestartet.
  - Gegenprobe mit der offiziellen Bibliothek von Sigstore (`sigstore-go` 1.4.2, `pruefwerkzeug/herkunft-orakel`):
    112 Fälle gingen an beide. In keinem nimmt das Programm etwas an, das die Bibliothek ablehnt, in 27 ist es
    strenger.
  - Echtes Update am echten GitHub, von einem Programm dieses Stands mit der Nummer 5.15.0 auf die veröffentlichte
    5.15.1. Unter Linux: Nachweis bestätigt (das Protokoll nennt Lauf, Stand des Quelltexts und Zeit der Signatur),
    Programm getauscht, die neue Version läuft und ist Byte für Byte das Programm aus dem Paket. Mit dem
    Windows-Programm unter Wine: Nachweis bestätigt, Programm getauscht und ebenfalls gleich dem aus dem Paket. Den
    Neustart danach gibt es unter Wine nicht, weil dort das Symbol im Infobereich fehlt, über das sich das Programm
    beendet; von Hand gestartet meldet sich das getauschte Programm als 5.15.1.
  - Mit nachgebautem GitHub, unter Linux und mit dem Windows-Programm unter Wine: ein lauffähiges gefälschtes Paket
    mit passender Größe und Prüfsumme (ohne Nachweis: „Zu diesem Paket gibt es keinen Herkunftsnachweis“, mit dem
    echten Nachweis des echten Pakets: „ließ sich nicht bestätigen“), nur eine fremde Bescheinigung, ein gestörter
    Dienst (zwei Versuche, dann „ließ sich nicht laden“), dazu unter Linux ein gebremstes GitHub und eine Adresse,
    die nichts liefert. Nach jedem dieser Läufe war die Programmdatei unverändert, im Ordner lag nichts Neues, und
    das gefälschte Programm war nie gestartet worden (es hätte eine Spur hinterlassen). Dazu ein gelungenes Update,
    bei dem der Nachweis nur als gepackte Datei unter einer Adresse liegt, so wie GitHub ihn künftig liefert. Die
    Adresse steht nie mit ihrer Unterschrift im Protokoll.
  - Angesehen in Klassik, Leitstand und Typ-79-C, auf Deutsch und Englisch: „Herkunft des Pakets wird geprüft …“
    und die lange Ablehnung stehen vollständig im Abschnitt „Updates“ und im Hinweis der Ansicht, die Knöpfe sind
    währenddessen gesperrt.
  - Proben der Skripte für die Abläufe, alle bestanden: `test_programm_prueft.sh` (98 Prüfpunkte),
    `test_vorversion_prueft.sh` (79), `test_wurzel_pruefen.py` (14 Tests), `.github/freigabe/test_pruefen.sh` (jetzt
    94). Von 20 absichtlich eingebauten Fehlern erkannten die Proben 19; der zwanzigste zeigte eine überflüssige
    Zeile, die entfernt ist. Beide Skripte liefen einmal am echten GitHub: Das neue Programm bestätigt beide Pakete
    von 5.15.1 und lehnt eine um ein Byte verlängerte Kopie ab, und die Frage an die Vorversion endet richtig mit
    „Niemand zu fragen“, weil 5.15.1 noch nichts prüft. Die Abläufe mit `actionlint` durchgesehen, ohne Befund.
  - Auf GitHub, erster Lauf von „Prüfen“ am 29.12.2026, auf einem Rechner von GitHub und ohne meinen Zugang: Das
    Programm bestätigt beide Pakete von 5.15.1 auf allen drei Wegen (Nachweis in der Antwort, vom echten Speicher
    geladen und ausgepackt, ohne Anmeldung aus dem Netz) und lehnt das veränderte Paket ab. Die Gegenprobe mit der
    Bibliothek besteht dort ebenso, und die eingebauten Vertrauensdaten sind auf dem Stand von Sigstore.
  - Alle Tests des Programms laufen durch, das Windows-Programm baut. Paketbau zur Probe: Beide Pakete tragen die
    neuen Lizenzhinweise, und die Programme daraus (das für Windows unter Wine) bestätigen ein echtes Paket von 5.15.1
    und lehnen ein verändertes ab. Die Vorschaubilder von Typ-79-C sind mit der neuen Nummer neu erzeugt.
  - Am gemeinsamen Stand mit 5.15.2, einmal nach dem Zusammenführen: alle Tests des Programms, der Bau für Windows
    und die Probe `pruefwerkzeug/stabil/warnung.py` aus 5.15.2 (50 von 50 in beiden Sprachen, in allen drei Ansichten
    keine Fehler in der Seite).

  Die übrigen Prüfungen der Ansichten sind nicht gelaufen: Dort kam im Abschnitt „Updates“ ein Satz und eine Zeile
  für den Zustand dazu, beides ist angesehen. Was sich von hier nicht prüfen ließ, steht unten im Punkt zum
  Herkunftsnachweis.
- **5.17.0** (reduzierte Kampfansicht als Testfunktion in allen drei Ansichten, einstellbare Warnschwellen): geprüft
  im Test-Browser ohne Grafikkarte, mit den Beispieldaten der Demo und am nachgebauten Spiel.
  - Die Regel ohne Browser (neues Werkzeug `gefecht/gefecht.cjs`, 134 Punkte, mit gestellter Uhr): ab Werk aus, der
    Schalter, die Vorgaben der fünf Warnschwellen, jede Grenze genau auf dem Wert, knapp darüber und darunter samt
    Rundung, Eingaben (leer, Text, negativ, zu groß, Rot über Gelb), unbrauchbare Profile, „Grenzen zurücksetzen“, die
    Veränderung des Rumpfs über zehn Sekunden, anderes Schiff, kein Rumpfwert. Elf absichtlich eingebaute Fehler hat
    die Prüfung alle erkannt.
  - Der Weg vom Spiel bis ins Bild (neues Werkzeug `gefecht/ansichten.py`, 132 Punkte): Klassik, Leitstand und
    Typ-79-C zugleich am nachgebauten Spiel, jede in ihrem Profil. Ab Werk aus, der Schalter mit echten Klicks in den
    Optionen, Werte genau auf den Grenzen (gelb und rot an denselben Stellen in allen drei Ansichten, samt Rahmen und
    kleinem Feld), eigene Grenzen aus den Eingabefeldern, „Grenzen zurücksetzen“, die Veränderung des Rumpfs und ihr
    Rückweg zu „Stabil“, Turret, Neuladen der Seite, Aus- und Einsteigen, ein Schiff mit zwei Schildflächen,
    Ausschalten. Dazu die Raketenwarnung in der reduzierten Ansicht: erfasst, im Anflug (Zustand und Rat stehen ganz
    im flachen Fenster), das Spiel verstummt mitten in der Warnung, meldet sich wieder, Entwarnung. Keine Seite meldet
    einen Fehler.
  - Am Bild angesehen: Ruhe, Rakete im Anflug und Treffer in jeder Ansicht, quer und hochkant, Klassik und Leitstand
    auch auf Englisch. Dazu in Klassik und Leitstand: kein Fahrzeug, kein Schild, eine und zwei Schildflächen, ein
    Schiff ohne eigene Zeichnung, Stealth, fehlende Werte, Turret; in der Klassik ein Schiff mit Störgerät und
    Fenstergrößen von Full HD bis zum Handy. Die Optionen mit allen Eingaben in jeder Ansicht.
  - Typ-79-C mit den drei neuen Szenen: Teilbild gleich Vollbild quer und hochkant, 1506 Prüfungen, 1456
    Zwischenbilder und 4416 Vergleiche der Textur ohne Befund. Ruhe im Bild, 47 Fälle quer und hochkant, vier davon
    neu: 8780 Bilder, 3017 davon übersprungen und verglichen, keines sähe anders aus. Mit „Bewegung reduzieren“
    entstehen auf dem neuen Blatt 31 von 90 Bildern wie auf dem gewohnten Kampfblatt, unter einer Raketenwarnung 22
    (hochkant 20).
  - Bedienprobe mit echtem Zeiger quer und hochkant je 246 Punkte, 33 davon neu: Schalter mit echtem Klick in den
    Optionen, zwei Blattmarken, sechzehn Tasten, ein Tipp eine Aktion, das Banner über der Kopfzeile, Turret und die
    Eingabefelder der Grenzen. Englisch: alle 38 Bilder von Typ-79-C ohne unübersetzten, halb übersetzten oder
    gekürzten Text. Die Prüfung meldete zuerst „IN 10 S“ als unübersetzt: Der Text lautet in beiden Sprachen gleich
    und steht jetzt in ihrer Liste solcher Texte. Wie bisher und ohne Befund: Auswahl beim Start 696 Punkte,
    Farbschemata 102, Schaden am Schiffsbild 72 und 228 Punkte, Stabilität von Klassik und Leitstand 65 Punkte. Die
    Tests im Programm laufen durch, das Windows-Programm lässt sich bauen.
  - Last in Typ-79-C (`typ79/messen.cjs`, Full HD, Stufe „Hoch“, Rechenarbeit je Sekunde Laufzeit, gemessen über zwei
    Sekunden, ohne Grafikkarte): Das neue Blatt „Übersicht“ braucht fürs Malen 114 ms statt 172 ms auf dem gewohnten
    Blatt „Waffen“ und lädt 16,0 statt 25,8 Millionen Bildpunkte zur Grafik (35 statt 53 ms), unter einer
    Raketenwarnung 175 statt 239 ms und 23,8 statt 46,6 Millionen (53 statt 109 ms). Die 3D-Kette ist auf beiden
    Blättern gleich (11,2 und 11,4 Sekunden, unter der Warnung 15,4 und 15,8) und ohne Grafikkarte der weitaus größte
    Teil: In der Summe liegen beide Blätter innerhalb der Schwankung zweier Läufe. Das Werkzeug misst dafür auf Wunsch
    länger (`--dauer`): Unter einem Alarm entsteht das Gehäuse elfmal je Sekunde neu, in Schüben im Sekundentakt und
    auf beiden Blättern gleich; der Auslöser, der pulsierende Schein des Schirms und die Leuchte am Rahmen, ist von
    dieser Version unberührt. Die üblichen 0,3 Sekunden trafen davon je nach Zufall keinen oder zwei.
  - Am gemeinsamen Stand mit 5.15.2 und 5.16.0, einmal nach dem Zusammenführen: alle Tests des Programms, der Bau für
    Windows, die Regel (`gefecht/gefecht.cjs`), der Weg vom Spiel bis ins Bild (`gefecht/ansichten.py`), die Probe
    `pruefwerkzeug/stabil/warnung.py` aus 5.15.2 (jetzt 54 von 54 in beiden Sprachen) und die Stabilität von Klassik
    und Leitstand (65 Punkte), alles ohne Befund. Dabei kam ein Mangel heraus, der behoben ist: Verstummte das Spiel
    mitten in einer Raketenwarnung, nahm Typ-79-C sie nach zehn Sekunden zurück (so seit 5.15.2), und sein
    Raketenwarner sagte dann „Keine Bedrohung“, im gewohnten Blatt wie in der reduzierten Ansicht; dort hieß es in
    Typ-79-C und Klassik außerdem „Keine Warnleuchte an“. Jetzt steht in dieser Zeit „Keine Daten“ da. Beide Proben
    prüfen das mit (darum 132 und 54 Punkte) und liefen danach noch einmal; die neue Stelle in `warnung.py` schlägt am
    Stand davor an. Regel und Stabilität liefen vor der Behebung: Sie ändert drei Beschriftungen, die beide nicht
    lesen. Die Bildprüfungen von Typ-79-C (Teilbild, Ruhe, Bedienprobe, Englisch), Start, Farbschemata und Schaden
    liefen vor dem Zusammenführen und sind danach nicht wiederholt. 5.15.2 ändert, was die Ansichten zeigen, wenn das
    Spiel schweigt (das kommt in ihnen nicht vor), die Summe im Waffenfenster der Klassik und den Rat bei einer
    Aufschaltung; dessen englische Fassung steht im Wörterbuch der Seite von Typ-79-C, das ist nachgesehen. 5.16.0
    fügt den Optionen einen Satz und eine Zeile unter „Updates“ hinzu.

  Nicht gelaufen sind Auflösung und Grafik, der direkte Leseweg des Schirms, Figur, erfundene Zeilen, Töne und die
  Einrichtung: An ihnen hat sich nichts geändert. Diese Mängel kamen bei der Prüfung heraus und sind behoben: In
  Typ-79-C hing der Zustand einer Schildseite unter einer Raketenwarnung allein an der Farbe, weil dort der ganze
  Schirm rot ist; jetzt steht ein kleines Feld neben dem Namen der Seite. In der Klassik verlor die große Fassung von
  „Schilde und Schäden“ in Turret gegen die Regeln dieses Reiters, und Werte wie „12 / 12“ wurden unnötig klein. Die
  Regel nahm einen fehlenden Wert als Grenze 0 an (über die Eingabefelder nicht erreichbar).
- **5.18.0** (Trading: Rundreise mit Rückfracht, gemessene Dauer der eigenen Routen, sechs Filter): geprüft im
  Test-Browser am laufenden Programm, mit den Tests im Programm und einmal gegen die echten Preise von UEX.
  - Neues Prüfwerkzeug `pruefwerkzeug/handel/rundreise.py`, 152 Punkte, alle bestanden. Es startet das Programm
    selbst, mit erfundenen Preisen und einem erfundenen Kassenbuch, ohne Spiel und ohne Internet, und prüft Klassik,
    Leitstand und Typ-79-C, je auf Deutsch und Englisch.
    - Liste: der Gewinn der Rundreise, die Zeile der Rückfracht mit ihrem Anteil, hinter kaUEC/h die Zahl der eigenen
      Durchgänge. Die Taste „Rückfracht“ schaltet sie für alle Routen ab und wieder an, „Filter“ zählt die aktiven.
    - Fenster der Route: Hin- und Rückfracht mit Preisen, Mengen und Kisten, die Dauer der Rundreise, bei einer
      gemessenen Strecke die Zahl der Durchgänge und der Satz zum geschätzten leeren Rückweg, die Warnung, wenn das
      Ziel nur kleinere Kisten nimmt, und „Verkaufsort ausschließen“.
    - Fenster „Filter“: alle neuen Zeilen, Orte ausschließen und wieder zulassen. Von Hand gesetzte Filter wirken und
      stehen im Profil, „Vorgaben“ stellt alles zurück. Dazu jeder Filter einzeln über die Seite: Rückfracht aus, nur
      automatisches Be- und Entladen, keine Orte auf Planeten und Monden, Ort ausgeschlossen, Preise höchstens 24
      Stunden alt, nur Kisten ab 16 SCU, Mindestreserve, verbotene Ware auch als Rückfracht, gemessene Dauer aus.
    - „Als Plan übernehmen“ legt mit dem Haken zwei Pläne an (hin und zurück), ohne ihn einen.
    - Fenster „Eigene Routen“: die Tabelle mit dem Median von Dauer und Gewinn je Route und Schiff und der Hinweis,
      wenn die `Game.log` nicht mitgelesen wird. Auf 390 und 320 Punkten Breite passen alle drei Fenster, und die
      Werte der Tabelle stehen mit ihrem Namen unter der Route.
    - Typ-79-C: die Zeilen des Blatts, die Tasten „Rückfracht“, „Filter“ und „Eigene Routen“, beide Fenster.
    - Im Englischen bleibt in Liste und Fenstern kein deutsches Wort stehen. Das Programm lädt während der Prüfung
      nichts nach.
  - Sechs neue Tests im Programm mit 100 Prüfpunkten (`handel_routen_test.go`): Kistengrößen lesen und packen, jeder
    Filter, Reserve und Budget, Rückfracht (wann sie zählt, ihr Geld, verbotene Ware, Systemfilter), die Dauer der
    Rundreise (gemessen, geschätzt, nur die Gegenrichtung gemessen), welche Durchgänge zählen, Median und die Grenze
    von 20 Durchgängen, der ganze Weg aus Zeilen der `Game.log`, der Zwischenspeicher älterer Versionen. Alle Tests
    des Programms laufen durch.
  - Gegenprobe: 42 absichtlich eingebaute Fehler in der Rechnung und 24 in der Oberfläche. Sechs davon fielen
    zunächst nicht auf: unbekannte Kistengrößen mit dem Kistenfilter, die Grenze der letzten 20 Durchgänge, der Satz
    zum leeren Rückweg, die Kistenzeile im Fenster der Route, der Schalter für die gemessene Dauer im Filterfenster
    und die Taste „Rückfracht“ in Klassik und Leitstand. Tests und Prüfwerkzeug sind dafür ergänzt und erkennen
    jetzt alle 66.
  - Einmal gegen das echte UEX (29.12.2026): Das Programm lud 114 Terminals und 2.597 Preise in den neuen
    Zwischenspeicher. Fast jeder Preis nennt Kistengrößen, 51 Terminals laden automatisch. Die Rechnung brauchte je
    Anfrage 2 bis 14 Millisekunden, auch mit „Ab überall“ und einem großen Frachter, und die Filter verringerten die
    Treffer nachvollziehbar.
  - Dabei gefunden und behoben: Bei kleinen Mengen warnte das Fenster der Route fälschlich vor zu kleinen Kisten, und
    die Tabelle „Eigene Routen“ ragte auf Handys über den Rand.
  - Lange Sitzungen (`stabil.py`, Klassik und Leitstand): 65 von 65 bestanden, gelaufen vor den letzten
    Kleinigkeiten (Versionsnummer, ein Eintrag im Wörterbuch, Beispieldaten der Demo). Bedienprobe von Typ-79-C
    (`typ79/bedienung.cjs`), quer und hochkant je 213 von 213: Auch die neuen Tasten sind zu treffen.
  - Das Windows-Programm lässt sich bauen. Angesehen: Liste, Fenster der Route, Filter und „Eigene Routen“ in allen
    drei Ansichten, dazu die Handybreite.
  - Am gemeinsamen Stand mit 5.15.2, 5.16.0 und 5.17.0, einmal nach dem Zusammenführen: alle Tests des Programms, der
    Bau für Windows, `handel/rundreise.py` (152 von 152), die Bedienprobe von Typ-79-C (quer und hochkant je 246 von
    246, seit 5.17.0 mit der reduzierten Kampfansicht) und die Stabilität von Klassik und Leitstand (65 von 65), alles
    ohne Befund. Die Proben der drei anderen Versionen (`gefecht/gefecht.cjs`, `gefecht/ansichten.py`,
    `stabil/warnung.py`, die Proben zum Herkunftsnachweis außerhalb des Programms) liefen an deren Stand und sind
    danach nicht wiederholt: Im Quelltext der Ansichten treffen sich Trading und die drei Versionen nur in der Zeile
    mit der Versionsnummer, und neue Namen, Stilregeln und Einträge der Wörterbücher überschneiden sich nicht. Das ist
    nachgesehen. Die Vorschaubilder von Typ-79-C sind mit der neuen Nummer neu erzeugt.

  Nicht gelaufen sind die übrigen Prüfungen der Ansichten (Malen in Stücken und Ruhe von Typ-79-C, Auswahl beim
  Start, Figur, Schaden, Einrichtung): Geändert haben sich nur der Reiter „Trading“ und seine Fenster.
- **5.19.0** (reduzierte Kampfansicht ab Werk an, Reiseanzeige im reduzierten Turret, Versionstext mit den
  mitgelieferten Versionen): geprüft im Test-Browser ohne Grafikkarte, mit den Beispieldaten der Demo und am
  nachgebauten Spiel.
  - Die Regel ohne Browser (`gefecht/gefecht.cjs`, 141 Punkte, bis dahin 134): Ein leeres Profil ist an. Aus ist nur
    ein Profil, in dem das ausdrücklich steht, und das schreibt allein der Schalter: Grenzen setzen und zurücksetzen
    fügen es nie hinzu, und wer ausgeschaltet hat, bleibt dabei. Gegenprobe: Mit der Regel bis 5.18.0 schlägt die
    Prüfung an 15 Stellen an.
  - Der Weg vom Spiel bis ins Bild (`gefecht/ansichten.py`, 156 Punkte, bis dahin 132, alle bestanden; Klassik,
    Leitstand und Typ-79-C zugleich am nachgebauten Spiel, jede in ihrem Profil): Mit leerem Profil zeigen Kampf und
    Turret die reduzierte Fassung, und im Profil steht dazu nichts. Mit echten Klicks in den Optionen ausgeschaltet
    sieht Kampf aus wie gewohnt und bleibt nach dem Neuladen so. Die Reiseanzeige im Turret: ohne Sprung ein Strich
    und „kein Ziel“, beim Ausrichten das Ziel, im Sprung „3:04“, „ArcCorp“ und „38,47 Gm“ (Typ-79-C: „03:04“ und „38,5
    Mio. km“), ein Ziel ohne Namen mit über einer Stunde Restzeit, nach der Ankunft wieder der Strich. Jeder große
    Wert steht ganz in seinem Feld, und Kampf zeigt weiter Decoys und Noise.
  - Nachgemessen, weil diese Schritte nur eine Bildschirmgröße sehen: das reduzierte Turret im Sprung auf elf
    Bildschirmgrößen (Klassik fünf von Full HD bis zum Handy hochkant, Leitstand drei, Typ-79-C drei), auf Deutsch und
    Englisch, je mit sechs Wertepaaren von 59 Sekunden und 999,9 km bis zu 100 Stunden und über 12.000 Gm, zusammen
    132 Messungen. Dabei kamen drei Mängel heraus, die behoben sind: Der Leitstand setzte Zeit und Strecke mit breiten
    Lücken („3: 04“, „38, 47“), und die Einheit stieß an den Rand des Felds. In der Klassik ragte eine sehr lange
    Strecke („1.234,56 Gm“) in mehreren Größen 3 bis 6 Punkte aus dem Feld. Typ-79-C kürzte im Hochformat eine lange
    Strecke mit drei Punkten ab; jetzt wird ein Wert dort nie gekürzt, die Schrift wird kleiner. Danach passt alles.
    Einzig eine Strecke, die es im Spiel nicht gibt (12.345,67 Gm), endet im Leitstand 3 bis 4 Punkte vor dem Rand des
    Felds statt mit dem üblichen Abstand.
  - Werkzeuge, die die gewohnte Fassung prüfen, schalten jetzt ausdrücklich aus und liefen so: Raketenwarnung,
    Waffensumme und alte Daten (`stabil/warnung.py`, 54 von 54 in beiden Sprachen) und der Schaden am Schiffsbild
    (`schaden/ansichten.py`, 228 von 228).
  - Typ-79-C: Bedienprobe quer und hochkant je 246 von 246 (gelaufen vor der Reiseanzeige, die keine berührbare Stelle
    hat). Farbschemata 104 Punkte, zwei davon neu: Das erste Blatt von Kampf und Turret ist die Übersicht, und das
    Profil steht am Ende wie vorher. Malen in Stücken mit der neuen Szene `gefecht-turret-sprung`, in der ein Sprung
    mitten im Lauf beginnt und endet: alle 24 Szenen quer (791 Prüfungen, 2.304 Texturvergleiche), sechs Szenen zu
    Kampf und Turret hochkant (192 und 576) und zwei in doppelter Punktdichte (68 und 192), ohne Befund. Ruhe quer:
    alle 47 Fälle und die Bildraten ohne Befund. Die englische Fassung über alle 38 Bilder: nichts unübersetzt, nichts
    halb übersetzt, nichts gekürzt. Alle neuen sichtbaren Texte stehen im englischen Wörterbuch (`texte_sammeln.py
    --fehlend`, verglichen mit dem Stand von 5.18.0).
  - Versionstext: neuer Test `quelltext/werkzeug/test_version.py` (fünf Tests: welche Versionen ein Abschnitt
    mitbringt, die Überschriften, die Fehlerfälle, der Aufruf und der Schritt „Version prüfen“ gegen ein
    nachgestelltes `gh`), dazu `test_melden.py` mit jetzt 22 Tests (drei neue zu den Folgemeldungen und ihrer
    Reihenfolge). Gegenprobe: 16 absichtlich eingebaute Fehler auf diesem Weg wurden alle bemerkt. Der Text für 5.19.0
    nennt 5.17.0, 5.16.0 und 5.15.2 vollständig. In Discord sind es vier Meldungen (Text 2.910, 4.800, 3.193 und 3.787
    Zeichen), alle ungekürzt und jede insgesamt unter den 6.000 Zeichen, die Discord je Meldung zulässt. Die Probe der
    Freigabe (`.github/freigabe/test_pruefen.sh`, 94 Prüfpunkte) besteht weiter.
  - Alle Tests des Programms laufen durch, und das Windows-Programm lässt sich bauen. Die Vorschaubilder von Typ-79-C
    sind mit der neuen Nummer neu erzeugt. Angesehen: das Turret im Sprung in allen drei Ansichten in Full HD, auf dem
    Tablet hochkant und auf dem Handy, auf Deutsch und Englisch, auch mit sehr langen Werten.

  Nicht gelaufen sind die Ruhe von Typ-79-C hochkant, der direkte Leseweg des Schirms (er liest in Kampf jetzt die
  Übersicht statt der Tabelle), die Stabilität von Klassik und Leitstand, Trading, die Auswahl beim Start, Auflösung
  und Grafik, Figur, erfundene Zeilen, Töne und die Einrichtung: Sie berühren Kampf und Turret nicht oder nur über das
  Blatt, das gerade gezeigt wird. Die älteren Skripte mit festen Pfaden sind für die neue Vorgabe nur im Text
  angepasst (`up52.sh` stellt die reduzierte Fassung in den Profilen ab) und nicht gelaufen.
- **5.20.0** (Vorflugcheck am Boden in allen drei Ansichten, eigenes Soll je Schiff und Sitz): geprüft im Test-Browser
  ohne Grafikkarte, mit den Beispieldaten der Demo und am nachgebauten Spiel.
  - Die Regel ohne Browser (neues Werkzeug `vorflug/vorflug.cjs`, 313 Punkte, mit gestellter Uhr): ab Werk an, beim
    Lesen wird nichts gespeichert, jede Grenze genau auf dem Wert, knapp darüber und darunter, unbrauchbare Eingaben
    und Profile, das Soll je Schiff und Sitz, jede der zehn Zeilen, abgewählte Zeilen und der Hinweis beim Abheben
    (nur Pilotensitz, nur rote Zeilen, erst nach fünf Sekunden am Boden, höchstens einmal je Minute). Von 29 absichtlich
    eingebauten Fehlern fiel einer zunächst nicht auf (ein Noise weniger als im Soll galt noch als „Soll gemerkt“);
    die Prüfung ist dafür ergänzt und erkennt jetzt alle.
  - Der Weg vom Spiel bis ins Bild (neues Werkzeug `vorflug/ansichten.py`, auf Deutsch und auf Englisch je 172
    Punkte): Klassik, Leitstand und Typ-79-C zugleich am nachgebauten Spiel, jede in ihrem Profil. Eine F7A Mk II mit
    Soll 6 Waffen, 48 Decoys und 5 Noise zeigt mit 14 Decoys und ohne Noise überall „14 / 48“ gelb und „0 / 5“ rot.
    Dazu „Soll merken“ mit echtem Klick, die Nachfrage vor dem Ersetzen und ihr Verfallen, eigene Grenzen aus den
    Eingabefeldern, einzelne Zeilen abwählen, Waffe fehlt, Tür offen, Triebwerke aus, Störungen, Abheben mit roter
    Zeile (genau ein Hinweis) und Landen, ein eigenes Soll am Schützensitz, ein Platz ohne Waffensteuerung, Aus- und
    Einschalten, Neuladen. In jedem Schritt ist kein Name und kein Wert abgeschnitten, und keine Seite meldet einen
    Fehler. Acht absichtlich eingebaute Fehler hat die Prüfung alle erkannt, und am Stand vor den Korrekturen unten
    schlägt sie an.
  - Typ-79-C mit den neuen Szenen am Boden: Teilbild gleich Vollbild quer, hochkant und fein, 2367 Prüfungen, 2274
    Zwischenbilder und 6912 Vergleiche der Textur ohne Befund. Ruhe im Bild, 49 Fälle quer und hochkant, zwei davon
    neu: 9140 Bilder, 3139 davon übersprungen und verglichen, keines sähe anders aus. Bedienprobe mit echtem Zeiger
    quer und hochkant je 252 Punkte, sechs davon neu: Die Zeile „Soll merken“ ist zu treffen, mit Sperre merkt ein
    Tipp nichts, ohne Sperre genau ein Soll, und ans Spiel geht dabei nichts.
  - Dabei gefunden und behoben: In der Klassik schnitt das Fenster ab Werk lange Werte in „Anlagen“ ab, und neben dem
    Knopf fehlte die Angabe zum Soll. Rot und Grün waren beide eine gefüllte Raute, unterschieden also nur an der
    Farbe; Rot ist jetzt ein Kreuz. Im Englischen war „no reference“ für die schmalen Zeilen zu lang („no ref.“), und
    ab drei Störungen zugleich passte die Zeile „Warnleuchten“ nicht. Der Rest steht jetzt als Zahl da; alle 254
    möglichen Aufzählungen sind in den drei Ansichten und beiden Sprachen nachgemessen. Die Bildprüfungen von Typ-79-C
    liefen vor dieser letzten Änderung: Sie ändert dort nur Texte.
  - Angesehen in allen drei Ansichten, auf Deutsch und Englisch, Klassik auch auf einem hochkant gestellten Bildschirm.
  - Am gemeinsamen Stand mit 5.19.0, alles ohne Befund: die Programmtests, der Bau für Windows, beide Prüfungen der
    Ansichten (Vorflugcheck je Sprache 172 Punkte, reduzierte Kampfansicht 156), die Stabilität (65 Punkte), die
    Bedienprobe quer und sechs der 25 Szenen des Teilbilds quer. An diesem Stand nicht wiederholt: die übrigen Szenen,
    hochkant, fein und die Ruhe im Bild.
- **5.21.0** (Flugschreiber als eigenes Fenster in allen drei Ansichten: Ereignisliste, Kurven, Aufnahme bis zum Tod,
  Speichern als Bericht und Bild): geprüft im Test-Browser ohne Grafikkarte, mit den Beispieldaten der Demo und am
  nachgebauten Spiel.
  - Die Regel ohne Browser (neues Werkzeug `flugschreiber/flugschreiber.cjs`, 355 Punkte, mit gestellter Uhr): Das
    erste Paket und das erste nach einer Lücke merken nur den Stand, ein Messpunkt je Sekunde auch über ein Neuladen
    hinweg, jede Art von Ereignis mit ihrer Sperrzeit, Treffer einer Salve als eine Zeile, Wechsel des Fahrzeugs,
    Ereignis des Spiels und Gesundheit null als ein Tod, die Aufnahme bis zum Tod mit dem letzten Stand davor, der
    Sitzungsspeicher mit strenger Prüfung (Beispieldaten kommen nie hinein), wie lange das Spiel schon schweigt, und
    für jeden Text ein Eintrag im englischen Wörterbuch.
  - Die Gegenprobe dazu (neues Werkzeug `flugschreiber/gegenprobe.cjs`): 83 absichtlich eingebaute Fehler in der
    Regel, einer nach dem anderen, die Prüfung erkennt jeden. Ihre erste Fassung ließ 14 von 72 durch, darunter die
    Haltezeit der Waffenmeldung, die Obergrenze der Liste, die Reihenfolge im Sitzungsspeicher und eine angesehene
    Aufnahme, die erst später gemerkt wurde. Dafür kamen 19 Prüfpunkte dazu.
  - Der Weg vom Spiel bis ins Fenster (neues Werkzeug `flugschreiber/fenster.py`, 267 Punkte: je Ansicht 82, dazu 21
    auf Englisch): Klassik, Leitstand und Typ-79-C nebeneinander, jede mit eigenem nachgebautem Spiel und eigenem
    Programm. Der Knopf der Ansicht mit echter Maus (in Typ-79-C die gezeichnete Stelle), 13 Kurven mit den Werten
    des Spiels, Schließen mit Esc und mit einem Tipp daneben, Schließen und sofort wieder Öffnen, Raketenwarnung mit
    Warnband, das Spiel verstummt mitten in der Warnung und bei offener Aufnahme bis zum Tod, Ereignisse eines nach
    dem anderen, der kleine Flugschreiber, Neuladen und Wechsel der Ansicht, die Optionen, der Tod mit Einblenden
    nach der Todesszene (nicht früher und nicht viel später), Speichern als Bericht und Bild, Schalter aus, Optionen
    offen, schon angesehen, Leeren, Beispieldaten und ein Handy hochkant. Nichts ging ans Spiel, keine Seite meldet
    einen Fehler, der Name der Figur steht weder im Fenster noch im Bericht.
  - Am Bild angesehen: Fenster, Optionen, Aufnahme bis zum Tod und Handy hochkant in jeder Ansicht, das Fenster auch
    auf Englisch, ein gespeichertes Bild, und die Messwerte eines gespeicherten Berichts Zeile für Zeile gegen seine
    Kurven.
  - Klassik, Kopfzeile: in 33 Fenstergrößen und beiden Sprachen gegen 5.15.1 vermessen (Breite der Seite, Platz für
    den Schiffsnamen und die Zeile darunter, Lage der Knöpfe). Die Seite wird nirgends breiter, kein Knopf ragt
    hinaus. Auf großen Bildschirmen, quer wie hochkant, und in kleinen Fenstern im Hochformat verliert nichts Platz,
    in kleinen Fenstern im Querformat die Zeile unter dem Schiffsnamen höchstens 39 Punkte (englisch weniger). Ein
    Rest: In einem Fenster von 700 × 600 Punkten ist der Schiffsname in beiden Sprachen um rund 20 Punkte
    abgeschnitten. Fenster unter rund 720 Punkten Breite und über rund 520 Punkten Höhe scrollen schon in 5.15.1
    seitwärts.
  - Typ-79-C: Bedienprobe mit echtem Zeiger quer und hochkant je 259 Punkte, sieben davon neu (der Knopf
    „Flugschreiber“ öffnet sein Fenster, auch mit Sperre, und sendet nichts; unter dem offenen Fenster ist der Schirm
    nicht zu treffen).
  - Am gemeinsamen Stand mit 5.19.0 und 5.20.0, einmal nach dem Zusammenführen, alles ohne Befund:
    - Flugschreiber: Regel, Gegenprobe und der Weg vom Spiel bis ins Fenster (die Zahlen oben), dazu die Tests des
      Programms und der Bau für Windows. Am Bild angesehen: das Fenster, die Optionen mit den zwei neuen Abschnitten
      „Vorflugcheck“ und „Flugschreiber“, die Aufnahme bis zum Tod und das Handy hochkant, alles in jeder Ansicht.
    - Typ-79-C: die Bedienprobe (oben), Teilbild gleich Vollbild über alle 25 Szenen quer, hochkant und fein (2467
      Prüfungen, 2368 Zwischenbilder, 7200 Vergleiche der Textur), Ruhe im Bild über alle 49 Fälle quer und hochkant
      (9140 Bilder, 3075 davon übersprungen und verglichen, dazu die Obergrenze der Bildrate), der direkte Leseweg
      des Schirms (zwölf Vergleiche; er war seit 5.19.0 nicht mehr gelaufen) und Englisch über alle 39 Bilder.
    - Die Nachbarn im selben Menü und im selben Bündel: der Vorflugcheck (Regel 313 Punkte, alle drei Ansichten je
      Sprache 172), die reduzierte Kampfansicht (Regel 141, Ansichten 156), verstummtes Spiel und Waffensumme
      (`stabil/warnung.py`, 54 in beiden Sprachen), die Stabilität von Klassik und Leitstand (65 Punkte) und Trading
      (`handel/rundreise.py`, 152 Punkte).
    - Vor dem Zusammenführen lief und ist danach nicht wiederholt: die Kulisse (236 Punkte).

  Nicht gelaufen sind Auswahl beim Start, Einrichtung, Auflösung und Grafik, Farbschemata, Töne, Figur und Schaden am
  Schiffsbild: An ihnen hat sich nichts geändert. Diese Mängel kamen bei der Prüfung heraus und sind behoben:
  - Wurde das Fenster geschlossen und im selben Augenblick wieder geöffnet, stand es leer da und lief nicht weiter:
    Der Browser meldet das Schließen verzögert, und das Aufräumen traf das neue Fenster. Gezeigt hat sich das an
    einem einzigen Lauf der Browser-Prüfung unter Last, danach ließ es sich gezielt nachstellen. Die Prüfung stellt
    den Fall jetzt in jeder Ansicht.
  - Das Warnband „Rakete im Anflug“ verschwand drei Sekunden nach dem letzten Datenpaket. Das las sich wie eine
    Entwarnung. Jetzt steht nach zehn Sekunden „Keine Daten“ da (Regel seit 5.15.2).
  - Nach dem Neuladen der Seite kam sofort ein zweiter Messpunkt in derselben Sekunde.
  - Neben den Kurven der Aufnahme bis zum Tod stand der letzte Messpunkt, also ein bis zu eine Sekunde alter Stand:
    Die Liste nannte den letzten Treffer schon, die Zahl daneben noch nicht. Jetzt steht dort der Stand aus dem
    letzten Datenpaket vor dem Tod.
  - Wer die Aufnahme bis zum Tod schon selbst angesehen hatte, bekam sie nach der Todesszene noch einmal eingeblendet.
  - Klassik: Der beschriftete Knopf nahm im Hochformat dem Namen der Figur den Platz und in kleinen Fenstern im
    Querformat der Zeile unter dem Schiffsnamen bis zu 165 Punkte. Dort zeigt er jetzt nur sein Symbol.
  - Leitstand: Mit Interdiction-Reiter, Discord-Knopf und dem neuen Knopf zugleich lief die Reiterleiste auf Englisch
    über. Sie passt sich jetzt in zwei weiteren Stufen ein.
  - Die Klassen des Fensters hießen zuerst so kurz wie eigene Klassen der Ansichten und kamen sich mit ihnen ins
    Gehege. Sie beginnen jetzt mit `f-`.

- 5.21.1, falsche Zeilen beim Ein- und Ausschalten:
  - Anlass: zwei Berichte des Flugschreibers und zwei Messprotokolle vom echten Spiel (30.12.2026, zusammen rund zehn
    Minuten Flug, ein Schiff). Ohne Befund: ein Messpunkt je Sekunde ohne Lücke, die Aufnahme bis zum Tod, zwei
    abgebrochene Quantensprünge, Daten auch nach dem Tod, das Update von 5.19.0 unter echtem Windows. Falsch waren
    drei Zeilen zum Wasserstoff, sieben Störungen und einmal „Gegenmaßnahmen aufgefüllt“.
  - Die Regel des Flugschreibers (`flugschreiber/flugschreiber.cjs`, jetzt 380 Punkte), darunter die nachgestellte
    Folge aus den Berichten: Die falschen Zeilen bleiben weg, die echten stehen da. Ihre Gegenprobe
    (`flugschreiber/gegenprobe.cjs`): 97 eingebaute Fehler, jeder erkannt.
  - Vorflugcheck und Nachfrage nach der Landung (`vorflug/vorflug.cjs`, jetzt 332 Punkte).
  - Vom Spiel bis ins Bild: Flugschreiber (`flugschreiber/fenster.py`, jetzt 273 Punkte, je Ansicht zwei neue: Aus- und
    Einschalten mit fallendem Wasserstoff und kurzem Rot bleibt ohne Zeile, eine stehende Störung kommt nach fünf
    Sekunden) und Vorflugcheck (`vorflug/ansichten.py`, jetzt 176 Punkte je Sprache, neu mit abgeschaltetem Schiff).
    Dabei kamen zwei Mängel heraus und sind behoben. Klassik und Leitstand meldeten bei abgeschaltetem Schiff auch
    „Wasserstoff knapp“. Und neben „nicht gemeldet“ war das Wort „Wasserstoff“ in Klassik und Leitstand abgeschnitten.
    Dort steht jetzt „unbekannt“. Dazu verstummtes Spiel und Waffensumme (`stabil/warnung.py`, 54 Punkte).
  - Die Tests des Programms und der Bau für Windows. Nicht gelaufen sind die Prüfungen der übrigen Teile: An ihnen
    hat sich nichts geändert.
  - Geschätzt sind die fünf Sekunden für eine Störung: Die Berichte nennen nur ihren Beginn, nicht ihre Dauer.

- 5.21.2, die Radarleuchte und das verdeckte Fenster:
  - Anlass: Meldungen „Störung: Radar“ auf einem Flug, bei dem das Radar arbeitete, dazu zwei Berichte des
    Flugschreibers und ein Messprotokoll vom echten Spiel (30.12.2026, rund 28 Minuten Flug). Ohne Befund blieben dort
    die Daten des Spiels, das zweite Gerät und die Korrektur zu den Gegenmaßnahmen aus 5.21.1. Falsch benannt war eine
    Lücke von 1728 Sekunden: Das Spiel hatte durchgehend gesendet, nur das Fenster war verdeckt.
  - Die Regeln ohne Browser: Flugschreiber (`flugschreiber/flugschreiber.cjs`, jetzt 404 Punkte), seine Gegenprobe
    (`flugschreiber/gegenprobe.cjs`, 100 eingebaute Fehler, jeder erkannt), Schaden am Schiffsbild
    (`schaden/schaden.cjs`, jetzt 75 Punkte), Vorflugcheck (`vorflug/vorflug.cjs`, 332 Punkte).
  - Vom Spiel bis ins Bild: Flugschreiber (`flugschreiber/fenster.py`, jetzt 282 Punkte, je Ansicht drei neue: Die rote
    Radarleuchte heißt „Radar erfasst uns“ und färbt keine Anlage, bei verdecktem Fenster läuft die Aufzeichnung ohne
    Lücke weiter), Vorflugcheck (`vorflug/ansichten.py`, 176 Punkte je Sprache), Schaden am Schiffsbild
    (`schaden/ansichten.py`, 228 Punkte), Sprünge, Dauerlast und verdeckte Seite (`stabil/stabil.py`, 65 Punkte),
    verstummtes Spiel und Waffensumme (`stabil/warnung.py`, 54 Punkte).
  - Ein Prüfschritt wartete zu kurz: Ohne Grafikkarte braucht Typ-79-C fast eine Sekunde je Bild, und ein Treffer kurz
    vor dem Tod kam erst danach auf die Seite. Mit 5.21.1 war das genauso. Die Prüfung wartet jetzt auf den Treffer.
  - Die Tests des Programms, darunter ein neuer für die Warnleuchten im Messprotokoll, und der Bau für Windows.

- 5.21.3, Hinweis auf Updates, Messprotokoll und Lücke im Flugschreiber:
  - Anlass: Rückmeldungen eines Spielers und ein Bericht des Flugschreibers vom echten Spiel (31.12.2026). Darin stand
    eine Lücke von 38 Sekunden, obwohl das Spiel vorher beendet war.
  - Neu ist `stabil/update.py` (108 Punkte, Deutsch und Englisch) mit einem nachgebauten GitHub: Knopf in allen drei
    Ansichten erst mit einer neuen Version, dann bleibend, in acht Fenstergrößen von 800 × 1280 bis 3840 × 2160, ein
    Klick zeigt „Updates“ und baut nichts ein, nach dem Neuladen der Seite ist er wieder da, eine noch neuere Version
    ändert die Nummer. Dazu „Messprotokoll speichern“ ohne, während und nach einer Aufzeichnung.
  - Flugschreiber: die Regeln (`flugschreiber/flugschreiber.cjs`, jetzt 408 Punkte) und vom Spiel bis ins Bild
    (`flugschreiber/fenster.py`, jetzt 288 Punkte, je Ansicht zwei neue: Aufdecken bei verstummtem Spiel ergibt keine
    Lücke und keinen Messpunkt, die wirkliche Lücke danach steht da). Sprünge, Dauerlast und verdeckte Seite
    (`stabil/stabil.py`, 65 Punkte), Einrichtung (`einrichtung/einrichtung.cjs`).
  - Die Tests des Programms, darunter neue für die wiederholte Suche und die letzte Aufzeichnung, und der Bau für
    Windows.

- 5.22.0, Farbschema „Hornet“ und Entwarnung nach einer Störung:
  - Farbschemata (`typ79/farben.cjs`, jetzt 111 Punkte): „Hornet“ ist je Rolle so hell wie Türkis, hält Abstand zu
    Warngelb und Warnrot und unterscheidet sich sichtbar von allen anderen, am nächsten liegt Türkis.
  - Entwarnung: die Regel mit gestellter Uhr (`entwarnung/entwarnung.cjs`, 21 Punkte: Frist, Flackern, Anlauf, abgeschaltete
    Anlage, fehlende Leuchten, NAV-Modus, Datenpause, Aussteigen, anderes Schiff) und die drei Ansichten in der Demo
    auf Deutsch und Englisch (`entwarnung/ansichten.cjs`, 58 Punkte, dazu der Schalter mit echtem Klick).
  - Falsche Alarme: Anlauf des Schilds mit den Zeiten aus einer echten Aufzeichnung (4,9 bis 6,7 Sekunden) und die
    Waffen im NAV-Modus (`flugschreiber/flugschreiber.cjs`, jetzt 429 Punkte; Gegenprobe mit 107 eingebauten Fehlern,
    alle erkannt). Im Browser bleibt in jeder Ansicht bei 6,7 Sekunden Rot jede Meldung aus.
  - Die erfundenen Systemzeilen neben einer Störung und ihrer Entwarnung (`typ79/kulisse.cjs`, nur dieser Teil), die
    Tests des Programms und der Bau für Windows.

- 5.22.1, ruhigerer Quantensprung in Typ-79-C: Bilder vom Ausrichten, vom Sprung und ohne Sprung. Das teilweise neu
  gemalte Bild gleicht dem ganz neu gemalten, quer, hochkant und fein (`typ79/teilbild.cjs`, nur die Szenen mit
  Quantum), und kein übersprungenes Bild fehlt (`typ79/ruhe.cjs`, nur dieser Teil).

- 5.23.0, Reisen zwischen Sternsystemen und das Bild im Sprungtunnel:
  - Die Regel mit gestellter Uhr und Verläufen nach den Messungen anderer Projekte (`reise/reise.cjs`, 58 Punkte: Einflug,
    Ankunft, gescheiterter Durchflug, Einflug nicht gesehen, Tod, Datenpause, Aufstehen, Aufprall, Quantensprung).
  - Die drei Ansichten in der Demo auf Deutsch und Englisch (`reise/ansichten.cjs`, 73 Punkte: Einflug, Drehung, Restzeit,
    Ankunft, Flugschreiber, G-Last, Schalter).
  - Flugschreiber (`flugschreiber/flugschreiber.cjs`, jetzt 445 Punkte; Gegenprobe mit 110 eingebauten Fehlern, alle erkannt)
    und sein Fenster am nachgebauten Spiel (`flugschreiber/fenster.py`, auf Deutsch).
  - Typ-79-C: Das teilweise neu gemalte Bild gleicht im Tunnel dem ganz neu gemalten, quer, hochkant und fein
    (`typ79/teilbild.cjs`), kein übersprungenes Bild fehlt (`typ79/ruhe.cjs`, nur dieser Teil), dazu die Bedienung quer und
    hochkant (`typ79/bedienung.cjs`). Die Entwarnung in allen Ansichten, die Tests des Programms und der Bau für Windows.

Was ich nicht prüfen konnte, ohne echtes Windows und echtes Spiel:

- der Sprungtunnel (5.23): ob das Spiel bei dir dieselben Werte meldet wie in den fremden Messungen (rund 204 G, stehendes
  Tempo, sinkender Quantentreibstoff, rund 92 Sekunden) und ob der Durchflug auf jeder Strecke gleich lang ist,
- der Anlauf (5.22): ob fünfzehn Sekunden auch für große Schiffe reichen. Gemessen sind bisher fünf Anläufe,
- die Entwarnung (5.22): ob drei Sekunden für jedes Schiff passen und wie oft die Leuchten im echten Kampf wechseln,
- die Radarleuchte (5.21.2): Dass sie „ein fremdes Radar hat uns erfasst“ bedeutet, stützt sich auf zwei fremde
  Projekte, die das unabhängig voneinander so festgestellt haben. Am eigenen Spiel ist es nicht belegt. Das
  Messprotokoll schreibt darum jetzt jeden Wechsel der Leuchten mit,
- das verdeckte Fenster (5.21.2) in einem echten Browser hinter dem echten Spiel: Die Prüfung sagt der Seite nur, sie
  sei verdeckt. Friert ein Browser die Seite ganz ein, bleibt eine Lücke, und die Liste nennt sie so. Am Abend des
  30.12.2026 (noch mit 5.21.1) fror er sie auf dem Spiel-PC einmal nach 28 Minuten und einmal nach drei Minuten ein,
  dann für mehr als zwei Stunden. Die Seite hält seit 5.21.2 eine Sperre (Web Lock), die Edge laut Microsoft wach hält.
  Geprüft ist nur, dass sie die Sperre hält, nicht, dass der Browser sich danach richtet,
- den Flugschreiber (5.21) mit dem echten Spiel im Gefecht: wie es Treffer und Schilde zeitlich meldet und ob die
  Ereignisliste dabei stimmt (gesehen ist bisher nur ein Tod durch Selbstzerstörung, danach kamen weiter Daten); ob
  die Fristen aus 5.21.1 für jedes Schiff reichen; was es für „Waffen bereit“ bei Hitze oder leerem
  Kondensator meldet (daraus entsteht die Zeile
  „Waffen: x von y nicht bereit“); ob das Einblenden zur rechten Zeit nach der Todesszene kommt und wie lange der
  Schirm von Typ-79-C danach dunkel bleibt. Dazu echte Tablets und Handys (geprüft sind Fenstergrößen im
  Test-Browser) und das Speichern in anderen Browsern als Chrome,
- den Vorflugcheck (5.20) mit dem echten Spiel: ob es am Boden alle Waffen meldet und in jeder Lage gleich, was es an
  einem Platz ohne Waffensteuerung wirklich weglässt, ob „gelandet“ in Hangars und auf Landeplätzen verlässlich kommt
  und ob die Grenzen ab Werk passen (Schilde 95 und 50 Prozent, Rumpf 99 und 75, Wasserstoff 90 und 25, Quantum 90 und
  20, Decoys und Noise 99 und 25 Prozent vom Soll),
- Trading ab 5.18 mit dem echten Spiel: ob die gemessene Dauer aus einer echten `Game.log` stimmt (die Zeilen für
  Einkauf und Verkauf habe ich gestellt, gelesen werden sie wie bisher), ob das Spiel und UEX die Orte so schreiben,
  dass eine gemessene Strecke ihrem Handelsort zugeordnet wird (sonst bleibt es dort bei der Schätzung), und ob die
  Angaben von UEX zu automatischem Beladen und Kistengrößen zu dem passen, was die Terminals im Spiel wirklich
  anbieten. Wie gut der geschätzte leere Rückweg einer gemessenen Strecke trifft, zeigt erst die Praxis,
- die reduzierte Kampfansicht (5.17, seit 5.19 ab Werk an) mit dem echten Spiel: ob die Anordnung im Gefecht hält, was
  sie verspricht, und ob die Grenzen ab Werk passen (Schild je Seite 40 und 15 Prozent, Rumpf 80 und 40, Decoys 12 und
  5, Noise 2 und 0, Boost 35 und 15). Seit 5.19 gehört dazu die Reiseanzeige im Turret: Laut Schnittstelle meldet das
  Spiel das Ziel nur beim Ausrichten und im Sprung, Restzeit und Reststrecke nur im Sprung. Ob es das dem Schützen so
  meldet wie dem Piloten, ist offen. Offen ist auch, was das Spiel für „Waffen bereit“ bei Hitze oder leerem
  Kondensator meldet: Darum färbt dort keine Grenze. Wie viel Bildrate das neue Blatt von Typ-79-C auf dem Spiel-PC
  kostet oder spart, ist nicht mit einer echten Grafikkarte gemessen (ohne Grafikkarte spart es beim Malen und
  Hochladen, nicht an der 3D-Kette),
- den Versionstext mit den mitgelieferten Versionen im echten Ablauf (5.19): Der Schritt „Version prüfen“ fragt GitHub
  dann zum ersten Mal nach der zuletzt veröffentlichten Version, und Discord bekommt zum ersten Mal Folgemeldungen.
  Beides ist nachgestellt geprüft, nicht echt,
- den Herkunftsnachweis beim Update (5.16) unter echtem Windows und so, wie er bei dir läuft. Das erste Update, das
  wirklich geprüft wird, ist das von 5.16.0 auf die Version danach: Versionen vor 5.16.0 prüfen noch nichts.
  Drei Dinge gingen von meinem Testrechner aus nicht, weil mein Zugang jede Anfrage an GitHub anmeldet und zwei
  Server sperrt: eine Anfrage ohne Anmeldung, der echte Speicher, auf den GitHub künftig verweist, und der Vergleich
  der eingebauten Vertrauensdaten mit dem Stand von Sigstore. Sie laufen stattdessen im Ablauf „Prüfen“ auf GitHub
  (siehe oben). Bescheinigungen im Nachfolger des Transparenzprotokolls (Rekor v2) lehnt das Programm ab; für dieses
  Repository gibt es noch keine, an der sich das zeigen ließe. Der neue Schritt in „Version veröffentlichen“ läuft
  zum ersten Mal mit dieser Version: Dass es sie gibt, heißt, dass er bestanden ist,
- die Neuerungen von 5.15 unter echtem Windows: ob die Datenschutz-Schnittstelle (DPAPI) dort wie erwartet schützt
  und öffnet (unter Wine ist sie nur nachgebildet), das Update aus einer echten 5.14.4 mit echten Zugangsdaten und
  verbundenem Tablet, der Eintrag „Netzmodus“ im Menü am Symbol, und die Übernahme einer echten Anmeldung bei Discord.
  Mit dem echten Spiel: ob ohne Mitlesen der `Game.log` alles Übrige wie gewohnt läuft und ob das Einschalten
  mitten in einer Sitzung Ausrüstung und Handel sofort bringt (am nachgebauten Spiel tut es das),
- die Neuerungen von 5.13 mit einer echten Grafikkarte und dem echten Spiel: wie viel die Ruhe im Bild dort spart, wie
  „Reduziert“ auf einem echten Bildschirm wirkt, und ob Abwehrhinweis und „Gelandet. Wartung?“ in Typ-79-C mit echten
  Werten zur rechten Zeit kommen (die Regeln sind dieselben wie in Klassik und Leitstand),
- den Umbau von Typ-79-C (5.12) mit einer echten Grafikkarte: Wie viel flüssiger das Bild dort läuft, ist nicht
  gemessen, alle Zahlen stammen aus dem Test-Browser, der die Grafik auf dem Prozessor rechnet. Die neue Fluganzeige
  hat das echte Spiel noch nicht gesehen: ob die Windrose nahe einem Himmelskörper ruhig dem Kurs folgt und ob das
  Spiel im freien Raum wirklich keinen Kurs meldet (dann steht dort ein Strich),
- die Figur unter „Zu Fuß“ (5.11) mit dem echten Spiel: Verletzungen und Rüstung habe ich gestellt, nicht aus einer
  echten `Game.log` gelesen (wie sie gelesen werden, ist unverändert). Wie das Hologramm auf einem echten Tablet oder
  Handy und mit einer Grafikkarte aussieht und läuft, zeigt erst dein Blick darauf,
- Typ 79 mit dem echten Spiel, unter Windows und mit einer echten Grafikkarte. Bekannt ist bisher nur, was Bilder
  eines Testers vom 27.12.2026 zeigen: Typ-79-C läuft mit dem echten Spiel, Anzeige und Reiter stimmen. Offen bleibt,
  wie flüssig das Bild läuft und wie viel Leistung es dem Spiel nimmt. Die Befehle gehen denselben Weg wie in den
  anderen Ansichten, ausgelöst habe ich sie aus Typ 79 aber nur gegen die Demo. Die neuen Töne sind nur ausgemessen,
  nicht gehört,
- die neue Fassung von Typ-79-C (5.10) mit dem echten Spiel und einer echten Grafikkarte: wie flüssig das Bild in 4K
  läuft (gemessen ist nur die Malzeit ohne Grafikkarte), ob das Spiel im freien Raum brauchbare Werte für Kurs und
  Steigrate liefert (fehlen sie, ziehen die Sterne nur geradeaus), ob die Temperatur bei einem Brand an Bord steigt
  und ob das Spiel im Sitz die Werte der Kabine meldet,
- Interdiction, EMP und die zwei Warnungen mit dem echten Spiel: ob ein ganz normaler Sprung ohne den großen Hinweis
  endet (wie genau das Spiel Restzeit und Reststrecke am Ende meldet, weiß ich nicht), ob ein Dampener den Flugmodus
  wirklich im Spulen hält (das ist eine Annahme), ob das Spiel die elf Schiffe unter den Klassennamen der Spieldaten
  meldet, und ob die Werte ab Werk im Spiel so gelten,
- das Messprotokoll (5.14) unter echtem Windows: ob es das Spiel im Vordergrund richtig erkennt. Dieser Teil ist für
  Windows nur übersetzt, und unter Linux ist das echte Spiel unter Wine nicht probiert,
- den Schaden am Schiffsbild (5.14) mit dem echten Spiel: ob die geschätzte Seite zu dem passt, was das Hologramm im
  Spiel zeigt. Offen ist, wie das Spiel Schild und Rumpf bei einem Treffer zeitlich meldet, ob Ballistik den Rumpf
  trifft, ohne den Schild zu senken (dann bleibt der Verlust ohne Seite), in welcher Reihenfolge es zwei und vier
  Schildflächen meldet (angenommen: vorn, hinten, links, rechts, wie der Schildring sie seit jeher zeigt) und wie viele
  Flächen welches Schiff hat,
- die Draufsicht mit dem echten Spiel: ob es jede Schiffsklasse unter dem Namen meldet, der in den Spieldaten steht.
  Bei einem anderen Namen bleibt der allgemeine Umriss. Gezeichnet sind die Umrisse nach Bildern, nicht nach dem
  Spiel: Ob du dein Schiff darin wiedererkennst, zeigt erst dein Blick darauf,
- die Änderungen von 5.6.1 mit dem echten Spiel: welchen Modus es im Turm der MOLE meldet, ob es die Modultasten und
  „Flüchtige Fracht abwerfen“ von einem Turm aus annimmt, ob es die Triebwerke nur im Quantensprung oder im ganzen
  NAV-Modus als gestört meldet, und was der gelbe Hinweis der Waffen im Spiel bedeutet,
- den Leitstand, die Auswahl beim Start und die Warnung ohne Energie mit dem echten Spiel. Ob Bergbaulaser und
  Bergungsköpfe im Spiel an der Waffenenergie hängen, weiß ich nicht: Die gelbe Warnung nennt deshalb nur den Zustand,
- das Handelslog mit deiner echten `Game.log`. Das Format der Zeilen stammt aus Beispielen des
  Projekts StarCargoTracker vom Oktober 2026. Ändert das Spiel sie, fehlen Käufe und Verkäufe im
  Log; der Kontostand läuft trotzdem mit,
- ob die Ortsnamen des Spiels überall zu denen von UEX passen. Wenn nicht: „Ab diesem System“,
- das Inventar mit deiner echten `Game.log`. Die Zeilen für erhaltene Blueprints und zerstörte Schiffe stammen aus
  Beispielen anderer Projekte vom Dezember 2026, nicht aus einem eigenen Spiel. Ändert das Spiel sie, kommt nichts
  Neues mehr in die Listen, und du trägst von Hand nach. Ungeprüft ist auch, wie lange das erste Durchsuchen dauert,
  wenn im Ordner `logbackups` mehrere hundert Protokolle liegen,

- das Symbol im Infobereich mit seinem Menü, auch den neuen Eintrag für die Sprache,
- das Merken von Fensterplatz und -größe. Das ist neu und nur unter Wine gebaut, nie mit
  einem echten Edge-Fenster gelaufen, schon gar nicht bei mehreren Monitoren mit
  unterschiedlicher Skalierung,
- den Zugriff vom Tablet über das Heimnetz als Ganzes. Die Regeln dafür sind einzeln geprüft,
  im Testrechner gibt es aber kein Heimnetz. Zwei Geräte habe ich als zwei getrennte Browser
  am selben Rechner nachgestellt,
- warum genau bei deinem Tester die Einstellungen verloren gingen. Ich habe zwei mögliche
  Ursachen beseitigt (Start aus der ZIP, Seitenwahl hing an der Aufteilung) und die
  Speicherung vom Browser ins Programm verlegt. Ob es bei ihm eine dritte gab, zeigt erst
  sein Test,
- die Last mit Grafikkarte, die Erkennung der Rüstung mit einer echten `Game.log`, und ob die
  Waffenruhezone im echten Spiel so gemeldet wird, wie die Schnittstelle es beschreibt.

Die englischen Texte habe ich selbst übersetzt, mit den Begriffen des Spiels (Hull, Shields,
Quantum, Armistice, Decoy, Noise). Ein Muttersprachler hat sie nicht gegengelesen.


## Selbst bauen und Daten erneuern

Im Ordner `quelltext`:

- `bridge` ist das Programm (Go 1.26 oder neuer). `bauen.bat` baut `SC-Cockpit.exe`.
- `ui\klassik\klassik.html` ist die klassische Ansicht (eine Datei),
  `ui\gemeinsam.js` der gemeinsame Teil (Profile, Sprache, Warnung ohne Energie), `ui\start\start.html`
  die Auswahl beim Start. Der Leitstand entsteht beim Bauen aus der klassischen Ansicht: `ui\leitstand`
  enthält nur, was ihn unterscheidet (Blatt, Stil, Farbtabelle). Ein neues Fenster in der klassischen Ansicht
  erscheint damit von selbst auch im Leitstand. `python ui\build.py` setzt alles für das Programm zusammen.
- `v2` ist Version 2 der Oberfläche, das Gerät Typ-79-C: eigene Module ohne Bündler auf three.js (WebGL 2).
  `v2\LIESMICH.md` erklärt Aufbau, Regeln und Prüfwerkzeuge. Auch sie setzt `python ui\build.py` für das Programm
  zusammen.
- `ui\i18n\en.json` und die Dateien `en_*.json` daneben sind das Wörterbuch Deutsch → Englisch, Schlüssel ist der deutsche Text.
  Wer einen Begriff ändern will, ändert ihn dort und baut neu. `ui\i18n\LIESMICH.md` erklärt
  den Aufbau, `python werkzeug\texte_sammeln.py --fehlend` zeigt Texte ohne Eintrag.
- `werkzeug\daten_bauen.py` erzeugt die Tabellen aus
  Rohdaten im Format von [StarCitizenWiki/scunpacked-data](https://github.com/StarCitizenWiki/scunpacked-data).
  Der Stand 5.0 stammt aus [Azharran/sc-unpacked-data](https://github.com/Azharran/sc-unpacked-data), Anpassungen siehe `lizenzen\DATEN.txt`.
  Die drei Dateien kannst du auch als Ordner `daten` neben das Programm legen.


## Datenschutz und Kontakt

SC Cockpit hat keinen eigenen Server, keine Werbung und keine Nutzungsstatistik. Der Autor bekommt keine Daten von dir.

- **Spieldaten** (Telemetrie, `Game.log`) bleiben auf deinem PC. Im Netzmodus erscheinen sie auch auf den Geräten, die du
  im Heimnetz verbindest, und gehen dorthin unverschlüsselt (siehe „Tablet und Handy“).
- **Was SC Cockpit auf deinem PC liest:** die Telemetrie, die das Spiel selbst anbietet. Um sie zu finden, sucht es
  den Spielordner, unter Windows auch im Protokoll des RSI-Launchers, und liest die Telemetrie-Passphrase aus deinem
  Spielprofil (`attributes.xml`). Die `Game.log` und die älteren Protokolle des Spiels liest es nur, wenn „Game.log
  des Spiels auswerten“ eingeschaltet ist (seit 5.15.0 ab Werk aus). Unabhängig davon sieht es nach, wann die
  `Game.log` zuletzt geändert wurde, um zwischen LIVE und PTU den zuletzt gespielten Kanal zu wählen. Geöffnet wird
  sie dafür nicht.
- **Andere Spieler:** Aus der `Game.log` wertet SC Cockpit nur aus, was dich selbst betrifft. Zeilen über die Ausrüstung
  anderer Spieler übergeht es, ohne sich etwas zu merken (seit 5.14.3).
- **Flugschreiber** (seit 5.21): Die Aufzeichnung der letzten Minuten enthält nur deine eigenen Flugdaten und die
  Ereignisse daraus. Sie dient dazu, dir zu zeigen, was vor einem Treffer oder einem Tod geschah. Sie liegt im
  Sitzungsspeicher des Browsers auf dem Gerät, das die Ansicht zeigt, nicht im Programm und nicht im Profil. Was älter
  ist als die gewählte Dauer (1, 5 oder 10 Minuten), fällt laufend heraus, die Aufnahme bis zum letzten Tod bleibt
  höchstens eine Stunde. Alles endet mit dem Schließen des Browser-Tabs und sofort mit „Aufzeichnung leeren“. Auf die
  Festplatte kommt nur, was du selbst als Bericht oder Bild speicherst. Diese Dateien bleiben, bis du sie löschst, und
  nennen den Namen deiner Figur nicht. Gesendet wird nichts davon, an niemanden.
- **Dateien:** Einstellungen, Profile, Kassenbuch, Inventar, letzter Standort und Protokolle liegen neben dem Programm, beim Start
  direkt aus dem ZIP unter `%APPDATA%\SC Cockpit`. Sie bleiben, bis du sie löschst. Das Protokoll kann Adressen von Geräten im Heimnetz enthalten.
- **Zugangsdaten:** Netzschlüssel, eine von Hand eingetragene Passphrase, Client Secret und Anmeldung bei Discord
  liegen seit 5.15.0 verschlüsselt in `sc-cockpit.json` und `discord-token.json`: unter Windows über die
  Datenschutz-Schnittstelle des Systems (DPAPI) an dein Windows-Konto gebunden, unter Linux an die Kennung des Geräts
  und dein Benutzerkonto. Das schützt, wenn die Dateien in fremde Hände geraten, nicht vor Programmen unter deinem
  eigenen Konto. Gibt es auf einem System keinen Schutz, stehen sie wie früher im Klartext dort, und die Optionen
  sagen es unter „Programm“.
- **Internet:** GitHub wird nach Updates gefragt, UEX nach Preisen. Beide sehen wie jede Webseite deine IP-Adresse, beides
  ist abschaltbar, auch schon in der Einrichtung beim ersten Start. Spieldaten werden nicht gesendet. Baust du ein
  Update ein, fragt das Programm GitHub auch nach dem Herkunftsnachweis des Pakets (seit 5.16.0) und nennt dabei nur
  dessen Prüfsumme.
- **Discord** wird nur angesprochen, wenn du es einrichtest. Namen aus dem Sprachkanal werden angezeigt, nicht gespeichert.

Fragen, Probleme und Datenschutz: https://github.com/thedeadflint-cpu/sc-cockpit/issues. Dort ist alles öffentlich, also
bitte keine Protokolle, Passphrasen oder andere private Daten hineinstellen.

Eine Sicherheitslücke gehört nicht dorthin. Melde sie vertraulich unter
https://github.com/thedeadflint-cpu/sc-cockpit/security/advisories/new (siehe `SECURITY.md` im Repository).


## Haftung und Gewähr

SC Cockpit ist ein kostenloses Hobbyprojekt. Du bekommst es so, wie es ist, und nutzt es auf eigenes Risiko.

- **Keine Gewähr.** Niemand sichert zu, dass das Programm fehlerfrei läuft, auf deinem Rechner funktioniert oder zu
  einem bestimmten Zweck taugt. Es ist nicht signiert und nur zum Teil mit dem echten Spiel geprüft, siehe „Stand der
  Prüfung“.
- **Werte können falsch sein.** Handelspreise melden Spieler bei UEX, Flugzeiten und Stundenverdienst sind gerechnet,
  die Daten zu Schiffen, Waffen und Gegenständen sind Werte ab Werk aus Community-Daten, und manches schätzt das
  Programm, etwa die Trefferseite. Verlass dich im Spiel nicht allein darauf.
- **Das Spiel kann sich ändern.** Mit jedem Patch können Telemetrie und `Game.log` anders aussehen, dann fallen
  Funktionen aus. Einen Anspruch auf Updates, Hilfe oder den Fortbestand des Projekts gibt es nicht.
- **Dein Spielkonto.** Für dein Konto gelten die Bedingungen von Cloud Imperium. Ob du Zusatzprogramme wie dieses
  nutzt, entscheidest du selbst.
- **Haftung.** Der Autor haftet nur für Vorsatz und grobe Fahrlässigkeit, für Mängel nur, wenn er sie arglistig
  verschwiegen hat. So sieht es das deutsche Recht für Geschenke vor (§§ 521, 523 und 524 BGB). Eine Haftung, die
  sich gesetzlich nicht ausschließen lässt, bleibt bestehen.


## Lizenzen

Siehe Ordner `lizenzen`: Telemetrie-Schnittstelle (Cloud Imperium, SDK-Lizenz), Schriften
B612, B612 Mono, Orbitron und Saira, für Typ 79 dazu Michroma, Oxanium, Saira Stencil One, Share Tech Mono und die
Ziffernschrift SCSegment aus DSEG7 (alle SIL Open Font License), three.js für die Grafik von Typ 79 (MIT),
systray (Apache 2.0), go-qrcode (MIT), golang.org/x/sys und Go (BSD), die Vertrauensdaten von Sigstore für den
Herkunftsnachweis (Apache 2.0, `SIGSTORE.txt`). Das Lesen der Handelszeilen folgt StarCargoTracker (MIT). Preise: UEX. Das Programmsymbol ist selbst gezeichnet. Es werden keine
Grafiken, Logos oder Symbole aus dem Spiel verwendet. Die Draufsichten der Schiffe sind eigene, vereinfachte Zeichnungen
ohne Freigabe von Cloud Imperium (`UMRISSE.txt`). Die Figur unter „Zu Fuß“ ist eine eigene Zeichnung: Der Kampfanzug ist
selbst entworfen, die Körperform stammt aus dem gemeinfreien Grundkörper des Projekts MakeHuman (CC0 1.0, `FIGUR.txt`).
