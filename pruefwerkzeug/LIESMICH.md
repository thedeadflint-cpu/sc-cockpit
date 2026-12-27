# SC Cockpit 5.2.1: Prüfwerkzeug

Skripte und Testdaten, mit denen Version 5.2.1 geprüft wurde. Nicht nötig, um SC Cockpit zu benutzen.
Gedacht für die Weiterarbeit an der nächsten Version, zusammen mit `SC-Cockpit-5.2.1.zip`.

## Einrichten (Linux)

Die Skripte enthalten feste Pfade. Der Inhalt dieses Ordners ist deshalb so abgelegt, wie er liegen muss:
`home/claude/...` gehört nach `/home/claude/...`, `tmp/...` nach `/tmp/...`.

Zusätzlich:

- Quelltext aus `SC-Cockpit-5.2.1.zip` (Ordner `quelltext`) nach `/home/claude/sc5` (also `/home/claude/sc5/bridge`, `/ui`, `/werkzeug`).
- Go 1.24 unter `/usr/local/go/bin`, Python 3 mit `playwright`, `grpcio`, `grpcio-tools`, `protobuf`, `Pillow`, Node, Google Chrome unter `/usr/bin/google-chrome`.
- Die Einstellungen des Testlaufs legt `up52.sh` in `/tmp/sc5run` an (Port 8942, Spielordner `/tmp/fakesc4/StarCitizen`).

## Ablauf

`FRISCH=1 MOCK=1 /home/claude/testing/up52.sh` baut alle Oberflächen und das Programm, startet das nachgebaute Spiel und das Programm.
`FRISCH=1` leert die Profile, `MOCK=1` startet das Test-Spiel neu, `SPRACHE=en` stellt Englisch ein.
Seit 5.4 ist die klassische Ansicht die Vorgabe. `LOOK=leitstand` stellt alle Profile auf den Leitstand.
Seit 5.5 fragt ein Profil beim Start nach der Ansicht. `up52.sh` stellt die Frage in den Profilen ab (`"wahl": 0`), damit die
Skripte unter `/` gleich die Ansicht bekommen; `WAHL=1` lässt sie an (nötig für `start55.py`).
Vor jedem Prüfskript mit `FRISCH=1` starten: die Skripte setzen leere Profile voraus und hinterlassen Einstellungen.

Seit 5.9.1 gibt es die MFD-Ansicht nicht mehr (`/mfd` leitet zur Auswahl beim Start). Die Skripte, die nur sie prüften, sind
gelöscht. Diese hier enthalten noch Schritte für die MFD-Ansicht, sind dafür nicht angepasst und melden an diesen Schritten
Fehler: `ansichten.py`, `bergbau561.py`, `umriss57.py`, `geraete58.py`, `k52.py`, `profil521.py`, `lang.py`, `pruefen_en.py`
(Aufrufe `mfd`, `beide` und `alle`), `sammeln.py`, `datei.py` und `start55.py`. Wer eines davon wieder braucht, nimmt zuerst
die MFD-Schritte heraus; die Schrittzahlen in der Tabelle stammen aus der Zeit mit MFD. `shot5.py` machte Bilder der
MFD-Ansicht und bleibt nur, weil `pruefen_en.py` und `geraete58.py` seinen Block `CHECK` lesen. Für 5.9.1 und 5.10.0 lief
keines der Skripte mit festen Pfaden: Geprüft wurde mit den Werkzeugen in `typ79/` und mit den Tests im Programm.

| Datei | Zweck |
|---|---|
| `stabil/stabil.py` | Stabilität je Ansicht: Spiel schweigt im Quantumsprung, Seite hängt, Messprotokoll, Trading nach Neustart, Last, mehrere Geräte im selben Profil. Braucht keine festen Pfade, siehe `stabil/LIESMICH.md` |
| `home/claude/testing/mock_game3.py` | nachgebautes Spiel (Telemetrie auf Port 2942). Steuerung über `/tmp/mock_ctl.json`, Schlüssel: foot, op, cls, name, landed, gear, space, misl, qt, ctr, doors, lock, arm, loc, jur, hull, role, mm (`SCM`, `STEALTH`, sonst NAV; leer: Fahrzeug ohne Flugmodus), spool (`false`: der Flugmodus wird nicht bereit), mmfest (`true`: das Spiel nimmt einen Wechsel des Flugmodus an, führt ihn aber nicht aus), qeta und qweg (feste Restzeit in Sekunden und Reststrecke in Metern eines Sprungs; negativ lässt das Feld weg, `null` stellt den Ablauf über 184 s wieder her), ann (einzelne Warnleuchten, etwa `{"thr": "MAJOR_ON", "cool": "NOMINAL"}`; ohne Angabe melden die Triebwerke einen Hinweis und die Kühlung eine Störung), pwr, pwr_wpn, pwr_shd, pwr_eng, gs, stall, ganz, mode (Spielmodus, etwa `EA_FreeFlight` für Arena Commander), vtyp (Art des Fahrzeugs: `SPACESHIP`, `GROUND`, `GRAVLEV`, `BOAT`; ohne Angabe Raumschiff). Das Test-Spiel merkt sich jeden Schlüssel, bis er neu gesetzt wird: Ein Skript führt die Schlüssel, die es ändert, in seiner Ausgangslage. Port und Steuerdatei lassen sich mit `MOCK_PORT` und `MOCK_CTL` umlegen |
| `home/claude/testing/ansichten.py` | beide Ansichten, 47 Schritte (Vorgabe Klassik, Turret, Panzerung, AFK-Erinnerung) |
| `home/claude/testing/inventar55.py` | Reiter Inventar (5.5): `inventar55.py klassik` oder `leitstand` (je 69 Schritte). Legt alte Protokolle, Sprachdatei und `handel.json` selbst an, beendet am Ende das Test-Spiel |
| `home/claude/testing/inventar551.py` | Inventar (5.5.1), 10 Schritte in der klassischen Ansicht: „An Bord“ und „Du bist hier“ zu Fuß, bei 36 s stummem Spiel und nach dem Ende des Spiels. Dauert rund anderthalb Minuten, beendet am Ende das Test-Spiel |
| `home/claude/testing/bergbau561.py` | 5.6.1, 37 Schritte in allen drei Ansichten zugleich: Im Turm eines Bergbauschiffs zeigt „Auto“ Bergbau, Bergbau- und Bergungsmodus gehen vor der Rolle Schütze, sonst bleibt es bei Turret; Bergbau hat nur noch Tasten, ein Tipp sendet einen Befehl, der Frachtabwurf verlangt Halten; Hinweise und Störungen der Triebwerke stehen nur im SCM-Modus da, nicht im NAV-Modus, nicht im Quantensprung und drei Sekunden danach; der gelbe Hinweis der Waffen steht dabei da, wie das Spiel ihn meldet; im englischen Leitstand passt der Text am Kühlkreis in seinen Platz, und die letzte Meldung im Feld „Zustand“ ist übersetzt. Dauert knapp drei Minuten |
| `home/claude/testing/umriss57.py` | 5.7, 24 Schritte in allen drei Ansichten zugleich: Die Schiffsansichten zeigen das geflogene Fahrzeug von oben. Zuordnung aller Klassen der Schiffsdaten (gegen `werkzeug/umrisse.py`), jede Zeichnung einmal geflogen und in allen fünf Feldern gemessen (Leitstand: Riss und Feld „Schild, Draufsicht“; Klassik: „Schilde und Schäden“ und „Türen und Luken“; MFD: Seite SCHILD), sichtbare Fläche jedes Anlagenbereichs, Verweis, ausgenommene Variante, unbekanntes Schiff, ungleiche Hälften, Bodenfahrzeug, Farben, zu Fuß, Leitstand auf dem Handy, keine Befehle. Vorher `FRISCH=1 MOCK=1 up52.sh`. Dauert rund fünf Minuten, `KURZ=1` fliegt nur zehn Zeichnungen |
| `home/claude/testing/geraete58.py` | 5.8, 71 Schritte in allen drei Ansichten zugleich, jede in ihrem eigenen Profil: Interdiction und EMP (ohne Gerät verborgen, „Auto“ wechselt nie dorthin, alle elf Schiffe mit Gerätenamen und Reichweiten quer und hoch, Einzelheiten, Waffenruhezone, gespeicherte Wahl ohne Gerät, Abgang Q9 im Anlagenschema, Reiterleiste des Leitstands mit Discord-Knopf), die eigene Uhr (Tippen, Neuladen, Sitz verlassen, Sperre, „Auf null“, anderes Schiff, Ablauf von selbst, kein Befehl ans Spiel, nichts im Profil), der abgebrochene Quantensprung (großer Hinweis für drei Sekunden, Ton nur mit Warntönen, Protokoll; kein Hinweis bei regulärer Ankunft, beim Verlassen des Sitzes, auf einem anderen Schiff, nach einer eigenen Taste und mit abgeschalteter Warnung), „NAV-Modus nicht bereit“ (nach 15 s, je Ansicht an seinem Platz, aus und an, über `mmfest` auch „nicht erreicht“), die Raketenliste in Kampf (Klassik und Leitstand: Antares, Polaris und jede Rakete der Schiffstabelle mit ihrer größten Stückzahl, keine Zelle abgeschnitten; die Seite bekommt die Liste dafür als Bestückung untergeschoben und zeichnet sie selbst), Handy und Englisch (Gerät, Uhr, beide Hinweise, Sammelzeile der Meldeliste im Leitstand). Aufruf `geraete58.py [geraete] [uhr] [abbruch] [nav] [raketen] [schmal] [englisch]`, ohne Angabe alle Teile. `GRENZE=<Zeichen>` zeigt die Befunde ungekürzt, Bilder liegen danach unter `/tmp/shots/g58_*.png`. Vorher `FRISCH=1 MOCK=1 up52.sh`. Dauert sechs bis sieben Minuten |
| `home/claude/testing/qwarn58.js` | 5.8: die Auswertung des Sprungendes und des Flugmodus (`QWARN` in `ui/gemeinsam.js`) mit gestellter Uhr, ohne Browser und ohne Test-Spiel, 31 Fälle: reguläre Ankunft, Abbruch, zurückgenommene oder fehlende Restzeit, Stille des Spiels, eigene Taste, Sitz verlassen, anderes Schiff, abgeschaltete Warnung, „NAV wird nicht bereit“, Wechsel ohne Wirkung. Aufruf `node qwarn58.js`, dauert keine Sekunde |
| `tmp/t52/klive52.py` | Klassik, 20 Schritte |
| `tmp/t52/k52.py` | Klassik 5.2, 28 Schritte (Profile, Ruckeln, Nachfrage, zwei Geräte) |
| `tmp/t52/profil521.py` | 5.2.1: zwei Geräte im selben Profil, eines verpasst eine Änderung, 14 Schritte (beide Ansichten) |
| `tmp/t52/lang.py` | Sprache und Übernahme aus 5.1, 21 Schritte (seit 5.5 über die Auswahl beim Start) |
| `tmp/t52/pruefen_en.py` | alle Seiten und Ansichten deutsch gegen englisch: unübersetzte Texte, Überläufe, im Leitstand auch frei stehende Beschriftungen, die breiter sind als ihr Platz, und Texte über einem fremden Kasten. Seit 5.8 mit drei Schiffen mit Interdiction- oder EMP-Gerät (Mantis, Scorpius Antares, Sabre Raven), dem abgebrochenen Sprung und „NAV-Modus nicht bereit“ (dafür wartet jeder Durchgang einmal 17 s), im Leitstand dazu das Blatt „Interdiction“; die Wörter der eigenen Uhr und die Texte der beiden Hinweise gehen einmal durch die Übersetzung (`GERAETE`). Aufruf mit `klassik`, `leitstand` oder `start` (`mfd`, `beide` und `alle` schließen die entfernte MFD-Ansicht ein), Klassik rund sechseinhalb Minuten, der Leitstand rund zehn. Legt im Arbeitsordner `en_rest_<Ansicht>.json` (Texte ohne Eintrag) und `en_ueberlauf_<Aufruf>.json` (alle Fundstellen beider Sprachen) ab: aus einem Ordner außerhalb des Repositorys starten |
| `tmp/t52/start55.py` | 5.5 bis 5.8: Auswahl beim Start, 49 Schritte (drei Karten, „Nicht mehr fragen“, Tastatur, feste Adressen, Optionen aller Ansichten, zweites Gerät, Programm weg). Vorher `FRISCH=1 WAHL=1 up52.sh`. Seit 5.9 hat die Auswahl andere Karten (seit 5.10: Klassisch, Leitstand, Typ-79-C): Das Skript ist dafür nicht angepasst und meldet an den Karten Fehler. Die Auswahl prüft seitdem `typ79/start.cjs`; „zweites Gerät“ und „Programm weg“ stehen nur hier |
| `tmp/t52/leitstand55.py` | Leitstand, seit 5.6 mit 70 Schritten (jeder Reiter als festes Blatt mit seinen Feldern in `BLATT`, kein Feld läuft über, der Reiter „Interdiction“ bleibt ohne Gerät verborgen, Raketenmodus und alte Adresse `?view=missile` zeigen Kampf, Karten für Wartung und Abwehrhinweis, Tasten Flugmodus und VTOL, schmales Fenster zurück zu den Fenstern; dazu Blatt, Turret, Panzerung, Sprung, Warnung ohne Energie, Tasten und Hauptschalter, Sperre, AFK-Erinnerung, Trading mit kaUEC/h, Hoch- und Querformat, Tablet, Handy, Wechsel der Ansicht). Vorher `FRISCH=1 MOCK=1 up52.sh` |
| `tmp/t52/trade53.py` | Trading vom Plan über Kauf, Teilverkauf und Bug bis zur Finanzübersicht, 24 Schritte. Aufruf mit `klassik` oder `leitstand`. Legt `handel.json` und `uex-cache.json` selbst an und beendet am Ende das Test-Spiel |
| `home/claude/testing/vorschau.py` | erzeugt die vier Vorschaubilder der Auswahl aus der Demo von Klassik und Leitstand (je quer und hoch): `vorschau.py ZIELORDNER`. Die beiden von Typ-79-C erzeugt `typ79/vorschau.py`. Für 5.10.0 sind die vier mit denselben Schritten über Node aufgenommen, weil Python-Playwright fehlte |
| `typ79/bild.cjs` | Version 2 (Typ-79-C): Standbilder mit von Hand gestellter Uhr, einzeln oder als Folge. `blaetter.json` führt durch alle Blätter (17 Bilder), `ereignisse.json` durch Raketenalarm, Sprungabbruch, Sperre, gesendeten Befehl, Blatt ohne Fahrzeug, Laufschrift eines neuen Auftrags, Tod und Optionen (13 Bilder). Schalter für Bildschirmgröße (`--b`, `--h`, auch hochkant), Sprache, Gütestufe und „Bewegung reduzieren“, `--texte` schreibt mit, was übersetzt und gezeichnet wurde |
| `typ79/englisch.py` | englische Fassung von Typ-79-C über alle 30 Bilder. Meldet, was unübersetzt blieb, was halb übersetzt ist und was im Englischen verkleinert oder gekürzt werden musste. `--bilder=<ordner>` legt dabei die Bilder in voller Größe ab |
| `typ79/bedienung.cjs` | 5.10: Bedienprobe von Typ-79-C mit echtem Zeiger, quer und hochkant je 212 Prüfpunkte: Alle Stellen sind zu treffen (sechzehn Schnellbefehle, zwölf Reiter, vierzehn Felder der Assistenten, Blattmarken), ein Tipp sendet genau eine Aktion, Notausstieg und Schleudersitz nur nach dem Halten, mit Sperre sendet nichts, eine Taste, unter der das Blatt oder das Format des Fensters wechselt, löst nichts aus, die Tastatur sendet nie, Reiter mit der Option „Reiter schalten auch das Schiff um“. Mit dem Banner „Rakete im Anflug“ auf jedem Blatt jedes Reiters: Es steht im Fenster des Blatts, nichts Berührbares liegt darunter, Listenzeilen rücken mit und öffnen ihren Eintrag, ein liegender Finger löst nichts aus. Unter dem Todesbild ist nichts zu treffen. Dauert rund acht Minuten je Format und meldet sich erst am Ende. Überschreibt das Profil 3 |
| `typ79/aufloesung.cjs` | 5.10, 40 Prüfpunkte: die Auswahl „Auflösung“ und „Grafik“ in den Optionen von Typ-79-C auf einem Bildschirm mit 2560 × 1440 Punkten und auf einem 4K-Bildschirm. „Automatisch“ folgt dem Bildschirm und der Stufe der Grafik, die festen Stufen begrenzen das Bild, Knopf, Profil und die Zeile mit der Größe folgen der Wahl. `--bilder=<ordner>` legt Bilder der Optionen ab. Überschreibt die Darstellung im Profil 3 |
| `typ79/start.cjs` | 5.10, 605 Prüfpunkte: Auswahl beim Start mit drei Karten in 15 Bildschirmgrößen auf Deutsch und Englisch (eine Reihe, auf dem Handy hochkant eine Liste), Tasten 1 bis 3, „Nicht mehr fragen“, Wechsel der Ansicht aus den Optionen jeder Ansicht in beide Richtungen, feste Adressen, die alten Adressen `/mfd`, `/typ79b` und `/typ79a` und Profile mit einer entfernten Ansicht (Auswahl mit Hinweis, auf Deutsch und Englisch), Hinweis ohne WebGL 2, Typ-79-C auf einem gedrehten Monitor und sein Hinweis auf kleinen Bildschirmen. Überschreibt das Profil 3 |
| `typ79/vorschau.py` | erzeugt die beiden Vorschaubilder von Typ-79-C für die Auswahl beim Start, quer und hochkant |
| `typ79/ton.cjs` | 5.9.1: rechnet jeden Ton der Version 2 stumm aus und misst ihn (Spitze, mittlere Lautstärke, Dauer, Schwerpunkt der Tonhöhe, Anteil über 2000 Hz). Meldet, was stumm ist, übersteuert, in der Lautstärke aus der Reihe fällt, über dem Dauerton liegt oder klickt, und prüft, dass die Laufschrift dem Ton jedes Wort mit seiner Dauer meldet und so tief klingt wie der Schlag. `--wav=datei.wav` schreibt alle Töne als Hörprobe |
| `tmp/t52/sammeln.py` | sammelt Texte, die durch die Übersetzung laufen und keinen Eintrag haben |
| `tmp/t52/datei.py` | Seiten ohne Programm als Datei öffnen |
| `home/claude/testing/perf51.py` | Lastmessung: `perf51.py NAME ADRESSE [Start-JS]`, Umgebung `WARM`, `WIN` (Sekunden) |
| `tmp/t52/clip.py`, `q.py` | Bildschirmfotos, Kurzabfragen |
| `tmp/t52/ctx.py`, `home/claude/testing/k/rep.py` | Textstellen im Quelltext finden, klassische Ansicht gezielt ändern |
| `tmp/fakesc4` | nachgebauter Spielordner mit Passphrase `pilot-vanguard-missile` und einer Game.log |

Die Werkzeuge in `typ79/` brauchen weder feste Pfade noch das nachgebaute Spiel: Node mit Playwright
(`NODE_PATH=$(npm root -g)`) und das laufende Programm mit Beispieldaten, zum Beispiel
`sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc`. Aktionen gehen dabei nicht an ein Spiel. Mehr dazu in
`quelltext/v2/LIESMICH.md`.

Unter Wine braucht der Aufruf ein vorhandenes `/run/user/<Nutzernummer>`, sonst bricht der wineserver ab.

Die Tests im Programm selbst laufen mit `go vet ./... && go test ./...` in `/home/claude/sc5/bridge`.

## Fremde Dateien

- `home/claude/sc-cockpit/proto`: Telemetrie-Schnittstelle des Spiels (Cloud Imperium, SDK-Lizenz, siehe `lizenzen` im Hauptpaket).
- `home/claude/untrusted/repos/Sokren_sc-telemetry-deck/schema/actions.json`: Liste der Spielaktionen aus dem Projekt sc-telemetry-deck von Sokren, Mozilla Public License 2.0 (Lizenztext liegt daneben). Unverändert.

Nicht enthalten: die Wine-Umgebung für den Probelauf des Windows-Programms und die Rohdaten für die Datentabellen (StarCitizenWiki/scunpacked-data).
