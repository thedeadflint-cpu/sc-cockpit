# SC Cockpit weiterentwickeln

English: [`DEVELOPMENT.md`](DEVELOPMENT.md)

| Ordner | Inhalt |
|---|---|
| `quelltext/bridge` | Programm (Go), für Windows und Linux |
| `quelltext/ui` | Version 1 der Oberfläche (Klassik, Leitstand) und die Auswahl beim Start, Wörterbuch `i18n`, Bauskript `build.py` |
| `quelltext/v2` | Version 2 der Oberfläche: das Gerät Typ-79-C auf eigener Grafik-Engine, siehe `quelltext/v2/LIESMICH.md` |
| `quelltext/werkzeug` | Spieldaten erzeugen, fehlende Übersetzungen finden |
| `pruefwerkzeug` | nachgebautes Spiel und Testskripte, siehe `pruefwerkzeug/LIESMICH.md` |
| `lizenzen`, Anleitungen, `CHANGELOG.md` | gehören ins fertige Paket (`paket.sh`) |
| `bilder`, `SECURITY.md` | nur für GitHub: Bilder im Einstieg der Anleitungen und im Text jeder Version, Bild der Link-Vorschau, Sicherheitshinweise und Meldeweg. Nicht im Paket |

## Ändern

1. Nach Änderungen in `quelltext/ui` oder `quelltext/v2` immer `python3 quelltext/ui/build.py`. Die fünf erzeugten
   Seiten in `quelltext/bridge/assets/ui` und die Module in `quelltext/bridge/assets/v2` werden mit eingecheckt; bei
   einem Konflikt dort einfach neu bauen.
2. In `quelltext/bridge`: `go vet ./... && go test ./...` (Go 1.26 oder neuer)
3. Neue deutsche Texte brauchen einen Eintrag in `quelltext/ui/i18n`. Zwei Fallen: Einen Eintrag mit `{0#}` (nur
   Zahlen) findet `T` am fertig zusammengesetzten Text, `Tf` an der Vorlage mit `{0}` findet ihn nicht. Und GROSS
   geschriebene Texte erst übersetzen, dann groß schreiben: `T(text).toUpperCase()`.
4. Nach Änderungen am Datenstrom, am Trading oder an einer Ansicht: `python3 pruefwerkzeug/stabil/stabil.py`.
   Es prüft an Klassik und Leitstand, was seit 5.4 für lange Sitzungen gilt, siehe
   `pruefwerkzeug/stabil/LIESMICH.md`. Typ-79-C kennt es noch nicht; dafür gibt es `pruefwerkzeug/typ79`.
   Nach Änderungen an der Raketenwarnung, am Fenster „Waffen“ oder am Hinweis zur Verbindung dazu
   `python3 pruefwerkzeug/stabil/warnung.py` (alle drei Ansichten, Deutsch und Englisch). Nach Änderungen am Hinweis
   auf Updates, am Kopf einer Ansicht oder am Knopf „Messprotokoll speichern“ `python3 pruefwerkzeug/stabil/update.py`.
5. Nach Änderungen an `herkunft.go`, `herkunft_laden.go`, an `version.yml` oder an der Umgebung `freigabe`: erst
   „Das Programm prüft den Herkunftsnachweis“ lesen. Dort steht, was alle Programme ab 5.16.0 von Updates aussperrt.
6. Nach Änderungen am Handelspotenzial, an seinen Filtern oder an den Fenstern des Trading-Reiters zusätzlich
   `python3 pruefwerkzeug/handel/rundreise.py` (alle drei Ansichten, Deutsch und Englisch, ohne Spiel und ohne Internet).

Patches gegen ein Paket passen im Hauptordner mit `git apply -p1`.

## Deutsch und Englisch

Alles, was Nutzer und Besucher lesen, steht in beiden Sprachen da (Basti am 29.12.2026: „mach gern immer alles auf
deutsch und englisch“). Wer die eine Fassung ändert, ändert die andere im selben Commit.

| Was | Deutsch | Englisch |
|---|---|---|
| Anleitungen | `LIESMICH.md`, `LIESMICH-LINUX.md` | `README.md`, `README-LINUX.md` |
| Entwickler-Notizen | `ENTWICKLUNG.md` | `DEVELOPMENT.md` |
| Anleitungen der Werkzeuge | `LIESMICH.md` im Ordner | `README.md` daneben, kürzer gefasst |
| Änderungsliste | `CHANGELOG.md`, je Version der Teil `### Deutsch` | derselbe Abschnitt, Teil `### English` |
| Eigene Vermerke in `lizenzen` | oben in der Datei | darunter, nach der Zeile „English“ |
| Sicherheitshinweise | `SECURITY.md`, Teil „Deutsch“ | dieselbe Datei, Teil „English“ |
| Bilder im Einstieg der Anleitungen | `bilder/*-de.webp` | `bilder/*-en.webp` |
| Oberfläche | Text im Quelltext | Wörterbuch `quelltext/ui/i18n` |
| Texte des Programms außerhalb der Seiten | Text im Quelltext | Tabelle `txEN` in `bridge/profile.go` |
| Hinweis unter jeder Version | `HINWEIS` in `werkzeug/version.py` und `.github/discord/melden.py` | im selben Satz |
| Pull Requests | Text | englische Kurzfassung darunter |

Die deutsche Fassung ist die ausführlichere. Deutsch bleiben Kommentare und Namen im Quelltext, Commit-Nachrichten, das
Protokoll des Programms, die Namen von Dateien, Feldern und Schaltern und die Abläufe unter Actions.

## Die Ansichten

| Ansicht | Quelle | Seite |
|---|---|---|
| Klassik | `ui/klassik/klassik.html` | `klassik.html` |
| Leitstand | `ui/klassik/klassik.html` und `ui/leitstand` | `leitstand.html` |
| Typ-79-C | `v2` | `typ79.html`, dazu die Module in `bridge/assets/v2` |
| Auswahl beim Start | `ui/start/start.html` | `start.html` |
| Einrichtung beim ersten Start | `ui/einrichtung/einrichtung.html` | `einrichtung.html` |

### Version 2: Typ 79

- Seit 5.9 gibt es neben Klassik und Leitstand (Version 1) die Version 2 mit dem Namen Typ 79, seit 5.10 als ein
  Gerät: Typ-79-C, quer und hochkant. Es läuft im selben Programm, ist aber getrennt gebaut: eigene Seite, eigene
  Module ohne Bündler, eigene Grafik-Engine auf three.js (WebGL 2). Aufbau, Regeln, Leistung, Prüfwerkzeuge und was
  Version 2 noch nicht kann, stehen in `quelltext/v2/LIESMICH.md`.
- Beide Fassungen teilen sich den gemeinsamen Teil der Seite (`ui/gemeinsam.js`, `ui/umrisse.js`, Trading, Inventar,
  Discord). Regeln, die dort stehen (`PLATZ`, `LEUCHTEN`, `GERAET`, `UHR`, `QWARN`, `ENTWARNUNG`, `REISE`, `RISS`, `FLUGSCHREIBER`), gelten damit auch für Typ 79.
  Eine neue Regel dieser Art gehört weiter dorthin und nicht in eine einzelne Ansicht.
- Ein neuer Wert, eine neue Taste oder ein neuer Reiter muss in Version 2 eigens eingetragen werden
  (`v2/daten/modell.js`, `v2/blatt/blaetter.js`). Von selbst erscheint dort nichts aus der klassischen Quelle.
- Die Auswahl beim Start zeigt drei Karten in einer Reihe, seit 5.14.4 in der Reihenfolge Typ-79-C, Leitstand,
  Klassisch. Die Reihenfolge ist die der Karten in `ui/start/start.html`; die Tasten 1 bis 3 zählen danach, und die
  Optionen nennen die Ansichten in derselben Reihenfolge (`ANSICHTEN` in `ui/optionen.js`). Wer sie ändert, ändert
  beide Stellen und `ANSICHTEN` in `pruefwerkzeug/typ79/start.cjs`. Die Vorgabe ab Werk hängt nicht an der
  Reihenfolge: Ohne Angabe im Profil gilt die klassische Ansicht (`look` in `profile.go`, `vorgabe` in `start.html`).
- Das Programm kennt die Ansichten `klassik`, `leitstand` und `typ79c` (`profile.go`, `web.go`); eine neue Ansicht
  braucht dort, in der Auswahl und in den Optionen aller Ansichten einen Eintrag. Brechen die Texte öfter um als gedacht und fehlen ein paar Punkte Höhe, zeigt `passe()` in
  `start.html` von den Bildern unten bis zu einem Viertel weniger. Als hochkant gilt ein Fenster ab 4:5: Dort zeigen
  die Karten die hohen Vorschaubilder, auf dem Handy wird aus der Reihe eine Liste.
- Die MFD-Ansicht und Typ-79-B gibt es seit 5.9.1 nicht mehr, Typ-79-A seit 5.10.0. Ihre Adressen `/mfd`, `/typ79b`
  und `/typ79a` leiten zur Auswahl beim Start (`/start?weg=mfd`), und ein Profil, das eine von ihnen gewählt hatte,
  wird beim nächsten Start neu gefragt, auch mit „Nicht mehr fragen“ (`ansicht` in `profile.go`). Die Auswahl nennt in
  beiden Fällen den Grund (`FORT` in `start.html`). Einstellungen der MFD-Ansicht bleiben ungenutzt im Profil stehen
  (`mfd`). Die GROSS geschriebenen Einträge in `i18n/en.json` stammen aus der MFD-Ansicht und bleiben: Typ 79 greift
  auf sie zurück (`U` in `v2/kern/zeichner.js`).
- Was in allen Ansichten auf jedem Schirm steht, braucht in jeder einen festen Platz. Seit 5.10 gilt das für
  Temperatur und Atemluft am Platz der Figur: in Klassik im Kopf, rechts in der Zeile unter dem Schiffsnamen
  (`#envMini`, `renderEnvMini`), im Leitstand im Schriftfeld unten rechts (`#lsTemp`, `#lsLuft`), in Typ-79-C im
  Fenster „Umgebung“. Die Schwellen sind überall dieselben wie in der Umgebungskachel von Klassik: gelb unter −20 und
  über 40 °C und bei nicht atembarer Luft, kein Rot, ohne Daten ein Strich. In Klassik darf so eine Angabe dem
  Schiffsnamen keinen Platz nehmen: Neben Statusmarke und Uhr kürzte sie ihn auf einem hochkant stehenden Monitor.
  Wird es eng, kürzt sich jetzt die Zeile links von ihr, auf dem Handy steht sie in einer eigenen Zeile.

### Version 1: Klassik und Leitstand

- Der Leitstand entsteht aus der klassischen Quelle. `build.py` setzt dort `LOOK` auf `"leitstand"`, tauscht die Farben
  nach `ui/leitstand/farben.json` und hängt `leitstand.css` und `leitstand.js` an.
- Seit 5.6 ist im Leitstand jeder Reiter ein festes Blatt (`leitstand.js`, Tabelle `SEITEN`). Ein Blatt hat links die
  Hauptanzeige (Kopf, Reiterleiste, Meldungen, Anlagenschema) und rechts Zeilen von Feldern. Ein Feld ist entweder
  gezeichnet (`riss`, `lage`, `polar`, `inst`, `quant`, `zust`, `konto`, `auf`, `schrift`) oder ein Fenster der klassischen
  Ansicht (`f:<Kennung>`). Fenster hängen in einer Hülle `.gw`, die so skaliert ist, dass ein rem des Fensters zehn Pixel
  des Blatts misst (`REM`, `passe`). Die klassischen Zeichenroutinen füllen sie unverändert, sie stehen in `MOUNTED`.
- Ein neues Fenster oder ein neuer Reiter der klassischen Ansicht (`VIEWS`, `TPL_H`, `TPL_Q`) erscheint im Leitstand nur
  auf schmalen Geräten von selbst (unter 640 Punkten zeigt er die Fenster untereinander). Für das Blatt trägst du das
  Fenster in `SEITEN` ein und prüfst, ob es in sein Feld passt (`leitstand55.py`, `pruefen_en.py`) und ob die
  Reiterleiste noch reicht. Ohne Eintrag in `SEITEN` zeigt der Reiter auch auf breiten Geräten die Fenster.
- Die Fenster „Fluginstrumente“, „Schilde und Schäden“, „Warnpanel und Energie“, „Ort und Gesetz“ und „Auftrag“ stehen
  auf keinem Blatt: Ihre Werte und Tasten zeigen Kopf, Meldungen, Anlagenschema, Instrumente, Zustand, Konto, Auftrag und
  die Tastenreihe. Die Karten „Gelandet. Wartung?“ und der Abwehrhinweis liegen über dem Blatt (`KARTEN`).
- Regeln des Blatts in `leitstand.css` gelten nicht in den Fenstern: allgemeine Selektoren wie `#ls button` tragen
  deshalb `:where(:not(.gw *))`. Was ein Fenster auf dem Blatt anders braucht, steht unter „Fenster als Felder des Blatts“.
- Raketen gehören seit 5.6 zu Kampf. Klassik und Leitstand zeigen das Fenster „Raketen“ in der Ansicht Kampf. Die alte
  Angabe `?view=missile` führt zu Kampf.
- Was nur eine der beiden betrifft, hängt in der klassischen Quelle an `LOOK` oder am Objekt `LS`.
- Gemeinsames gehört nach `ui/gemeinsam.js` (Profile, Sprache, Datenstrom, Warnung ohne Energie), damit Typ 79 es
  mitbekommt.
- Seit 5.6.1 stehen dort auch Regeln, die alle Ansichten teilen. `PLATZ.arbeit` sagt, ob ein Platz Bergbau
  oder Bergung ist: Der Modus des Platzes geht vor der Rolle Schütze, und ein Turm auf einem Schiff mit `caps`
  „mining“ zählt als Bergbau. `LEUCHTEN` gibt die Warnleuchten so zurück, wie die Ansichten sie zeigen: Hinweise und
  Störungen der Triebwerke gelten im NAV-Modus und im Quantensprung als unauffällig, dazu drei Sekunden danach.
  `LEUCHTEN.neu` läuft einmal je Datenpaket, `LEUCHTEN.meld` gibt die Warnleuchten zurück. Wer die Warnleuchten liest,
  nimmt `LEUCHTEN.meld` und nicht `annunciators` direkt. Eine weitere Regel dieser Art gehört ebenfalls dorthin. Den
  gelben Hinweis der Waffen schaltet das echte Spiel auch bei bereiten Waffen. Er bleibt trotzdem stehen, wie das
  Spiel ihn meldet: So hat es Basti am 24.12.2026 entschieden.
- Seit 5.22.0 kennt `LEUCHTEN` den Anlauf (`anlauf()`): Im echten Spiel geht eine Leuchte beim Einschalten von „aus“ erst
  auf Rot und dann auf unauffällig, am Schild 4,9 bis 6,7 Sekunden lang (fünf Anläufe im Messprotokoll vom 31.12.2026
  und 01.01.2027). Solange geben `meld` und `bau` „aus“ zurück. Rot zählt nach `ANLAUF` (15 Sekunden), nach einem Treffer
  oder Rumpfverlust in den letzten zehn Sekunden und immer, wenn „aus“ vorher nicht zu sehen war. Gelb bleibt unberührt.
- Die Leuchte `radr` heißt seit 5.21.2 „Radar erfasst uns“ und ist kein Zustand des eigenen Radars. Das Schema des
  Spiels sagt nur „Radar / sensors“. Für die Lesart sprechen eine Runde, in der die Leuchte immer wieder kam und am
  Schiff alles ging, und zwei fremde Projekte, die sie unabhängig davon so gedeutet haben (ScMon, Pull Request 18, und
  Wingman AI, Pull Request 603). Am eigenen Spiel belegt ist sie nicht: Das zeigt erst ein Messprotokoll aus einem
  Kampf. Ein wirklich defektes Radar erschiene derzeit auch als „Radar erfasst uns“. `LEUCHTEN.meld` gibt die Leuchte
  für Lampenreihen und Meldungen unverändert weiter, `LEUCHTEN.erfasst` sagt, ob sie leuchtet, und wer nach dem
  Zustand der Anlagen fragt, nimmt `LEUCHTEN.bau`: Dort sagt `radr` allein, ob das Radar aus ist.
- Eine verdeckte Seite zeichnet nichts und hebt das letzte Paket auf (`STROM`). Seit 5.21.2 gibt `STROM` ihr trotzdem
  jedes Paket an `FLUG.verdeckt(f)`, damit der Flugschreiber keine Lücke hat, gleich im Ereignis und ohne Zeitgeber:
  Den bremst der Browser auf einer verdeckten Seite auf einmal je Sekunde. Nur nach einer Pause von zwei Sekunden
  wartet es einen Zeitgeber ab, damit von aufgelaufenen Paketen das neueste zählt.
  Dazu hält die Seite dauernd eine geteilte Sperre (`navigator.locks`, Name `sc-cockpit-wach`): Edge legt solche Seiten
  laut Microsoft nicht schlafen, Chrome nur dann nicht, wenn die Sperre andere aufhält. Ob es wirkt, zeigt
  `geschlafen_s` im Messprotokoll. Ohne sicheren Ursprung (Heimnetz ohne https) gibt es `navigator.locks` nicht.
  Wird die Seite sichtbar, zeichnet sie das aufgehobene Paket. Hat der Flugschreiber es schon, sagt `STROM` ihm das seit
  5.21.3 mit `FLUG.kennt(f)`: `FLUG.neu` zeichnet es dann nicht ein zweites Mal auf. Das Paket kann beliebig alt sein.
- Bergbau zeigt seit 5.6.1 nur Tasten, weil das Spiel weder Laser noch Gestein, Ladung oder Module meldet. Die Angaben
  `laser` und `lasers` in `schiffe.json` liest keine Ansicht mehr. Werte ab Werk gehören dort nicht wieder hin: Sie
  stimmen nicht, sobald der Spieler etwas anderes einbaut.
- Seit 5.7 zeigen die Schiffsansichten das geflogene Fahrzeug von oben. Das Spiel meldet nur den Klassennamen
  (`vehicle.state.className`), die Form kommt aus `ui/umrisse.json`. `build.py` prüft die Tabelle und setzt sie in
  `ui/umrisse.js` ein (Baustein `RISS`), der in allen Ansichten steckt. Wer ein Fahrzeug zeichnet, fragt
  `RISS.form(klasse)` und `RISS.zeichnung(form, cx, cy, lang, breit, kreis)`: Ohne Eintrag kommt `null` zurück, dann
  zeichnet jede Ansicht ihren allgemeinen Umriss wie bisher. Es zeichnen: `umriss`, `rissZeichne` und `lageZeichne` in
  `leitstand.js` (Felder `riss` und `lage`), `defV4` und `renderDoors` in `klassik.html`, in Version 2
  `v2/blatt/grafik.js` und `v2/kern/draht.js`.
- Die Tabelle hat einen Eintrag je Baureihe. Schlüssel ist der Anfang des Klassennamens, klein geschrieben und bis zu
  einem Unterstrich (`drak_cutlass` gilt für `DRAK_Cutlass_Black`, nicht für `drak_cutlassx`); der längste passende
  gewinnt. Ein Text als Wert verweist auf einen anderen Schlüssel (`"orig_350r": "orig_300i"`), ein leerer Text nimmt
  eine Variante aus, deren Form nicht zur Baureihe passt. Die Maße stehen im Kopf von `umrisse.js`: y von 0 (Bug) bis
  1000 (Heck), x ab der Mittellinie; `r` rechte Hälfte, `l` linke nur bei ungleichen Hälften, `t` abgesetzte Teile,
  `d` und `m` Linien. Die Zeichnung behält ihre eigenen Verhältnisse: Länge und Breite aus `schiffe.json` zählen teils
  anders (eingeklappte Flügel, Fahrwerk) und verzerrten sie nur.
- Ein neuer Umriss: eine Zeile in `umrisse.json`, dann `python3 quelltext/werkzeug/umrisse.py` (zählt, und meldet
  Schlüssel, die kein Fahrzeug der Schiffsdaten erreichen), `python3 quelltext/werkzeug/umrisse.py blatt.svg` (alle
  Zeichnungen auf einem Blatt zum Ansehen) und `pruefwerkzeug/home/claude/testing/umriss57.py`. Die Zeichnungen sind
  eigene Arbeit nach Augenmaß. Bilder, Renderings oder Modelle aus dem Spiel oder von Dritten kommen nicht ins
  Repository, auch nicht als Vorlage oder Zwischenstand, und nichts wird maschinell abgepaust (`lizenzen/UMRISSE.txt`).
- Seit 5.11 zeigen alle Ansichten unter „Zu Fuß“ dieselbe Figur als Hologramm: ein flaches Bild von vorn, kein
  3D-Körper, nichts dreht sich (Bastis Vorgabe vom 28.12.2026). Die Zeichnung steht in `ui/figur.json` (Linien, Flächen
  der sechs Körperteile, Bezugspunkte der Beschriftung, ein kleines Graubild der Helligkeit). `build.py` prüft die
  Tabelle und setzt sie in `ui/figur.js` ein (Baustein `FIGUR`), der in allen Ansichten steckt. `FIGUR` kennt keine
  Farbe: Jede Ansicht reicht ihre Farben herein und bestimmt Größe und Ort. `FIGUR.bild` malt die Figur einmal in ein
  eigenes Bild (Zeilen, Linien, Schein), `FIGUR.sockel` den Leuchtsockel, `FIGUR.band` legt das wandernde Lichtband
  darüber, `FIGUR.punkt(name)` gibt die Bezugspunkte der Beschriftung. Es malen: `holoBaue` und `holoMale` in
  `klassik.html` (Fläche `#dollHolo`, das schwer verletzte Körperteil blinkt in `#dollPuls`, die Beschriftung liegt als
  SVG darüber), in Version 2 `hologramm` und `koerper` in `v2/blatt/grafik.js`. Das stehende Bild entsteht nur neu,
  wenn sich Größe, Farbe, Verletzungen oder Rüstung ändern. In Klassik und Leitstand bewegt sich nur in der Stufe
  „Voll“ etwas (das Lichtband), in Typ-79-C nichts mit „Bewegung reduzieren“. Das Lichtband rechnet und malt nur
  den Streifen, in dem es gerade steht, und `holoMale` setzt beim nächsten Bild nur diesen Streifen zurück (in 4K
  ohne Grafikkarte 1,7 statt 9,8 ms je Bild). Die Farbe einer Verletzung ist eine Aussage und bleibt rein: Ein
  verletztes Körperteil bekommt keine Aufhellung von unten (`rein` in `FIGUR.bild`), und `holoBaue` nimmt das Licht
  des Sockels hinter ihm weg (`FIGUR.form`). Ohne das stand ein rot verletztes Bein in Klassik unten blassrosa da.
- Die Figur neu erzeugen: `quelltext/werkzeug/figur` (Ablauf und Adressen in der `LIESMICH.md` dort). Die Körperform
  stammt aus dem gemeinfreien Grundkörper von MakeHuman (CC0 1.0), der Kampfanzug ist ein eigener Entwurf. Ins
  Repository kommt nur die Zeichnung, nicht der Grundkörper (`lizenzen/FIGUR.txt`).
- `RISS.zonen` legt die Bereiche der Anlagen für „Schilde und Schäden“ in den Umriss. Sie werden an der Kontur
  beschnitten, deshalb richten sie sich nach der Strecke, auf der der Rumpf die Mittellinie deckt, und zwei von ihnen
  (Radar, Waffen) nach der Fläche, die nach dem Beschneiden bleibt. `umriss57.py` misst das für jede Zeichnung nach.
- Schaden am Schiffsbild (seit 5.14.0): Die Regel steht einmal in `ui/gemeinsam.js` (`SCHADEN`) und gilt für alle drei
  Ansichten. Jede ruft `SCHADEN.neu(fahrzeug, demo)` einmal je Datenpaket, gleich nach `LEUCHTEN.neu`, und zeichnet,
  was `SCHADEN.bild(stufe)` zurückgibt: die sieben Anlagen mit Stufe, „aus“ und „blinkt“ (aus `LEUCHTEN.meld` und
  `power`), den Rumpf, und in der Stufe `voll` je Seite den verlorenen Anteil mit Stufe. `kenn` ändert sich genau dann,
  wenn neu gezeichnet werden muss. Das Spiel meldet für den Rumpf nur `health` für das ganze Schiff. Die Seite ist
  deshalb eine Schätzung aus den Schildflächen, und jede Ansicht schreibt „Trefferseite geschätzt“ dazu, solange eine
  Seite schraffiert ist. Wie geschätzt wird, steht im Kopf des Bausteins; die Schwellen sind dort Konstanten
  (`SPANNE`, `WARTE`, `FALL`, `LEER`, `HINWEIS`, `ROT`). Gemeldetes ist gefüllt, Geschätztes schraffiert: Diese
  Trennung gilt auch für eine weitere Ansicht. Die Seiten stehen im Sitzungsspeicher des Browsers (`sccSchaden`, je
  Klasse, nichts im Profil, nichts aus der Demo). `RISS.seiten(Z, n)` gibt die Keile für vier oder zwei Flächen zu
  einer Zeichnung, `RISS.keile` dasselbe für ein Rechteck (allgemeiner Umriss der Klassik). Beschnitten wird an der
  Kontur. Die Option heißt in allen Profilen `schaden` (`aus`, `anlagen`, `voll`; ohne Eintrag `voll`). Die Demo
  führt unter „Treffer von der Seite“ einen Ablauf vor (Klassik und Leitstand: `demoZeige('treffer')` springt in die
  Trefferszene der Demo; Typ-79-C: `DEMO.treffer`, für Prüfbilder `DEMO.trefferFest`). Geprüft wird die Regel ohne
  Browser mit `pruefwerkzeug/schaden/schaden.cjs`, der Weg vom Spiel bis ins Bild mit `schaden/ansichten.py`.
- Reduzierte Kampfansicht (seit 5.17.0, eine Testfunktion; seit 5.19.0 ab Werk an): Schalter, Warnschwellen und die
  Veränderung des Rumpfs stehen einmal in `ui/gemeinsam.js` (`GEFECHT`) und gelten für alle drei Ansichten. Im Profil
  steht `gefecht = {an: 0|1, s: {kennung: [gelb, rot]}}`; fehlt eine Grenze oder ist sie unsinnig, gilt die Vorgabe
  aus `GEFECHT.SCHWELLEN`. An ist die Ansicht, solange im Profil nicht ausdrücklich `an: 0` steht (`GEFECHT.an()`).
  Das schreibt nur der Schalter in den Optionen: Ein Profil ohne Eintrag zeigt die reduzierte Fassung, und wer den
  Schalter in 5.17 oder 5.18 benutzt hat, behält seine Wahl. Prüfwerkzeuge, die die gewohnte Fassung von Kampf oder
  Turret meinen, schalten deshalb ausdrücklich aus (`Stand(profil=GEWOHNT)` in `pruefwerkzeug/stabil/aufbau.py`, in
  der Seite `GEFECHT.schalte(false)`) und stellen am Ende den Zustand ab Werk wieder her, indem sie den Eintrag
  löschen. Jede Ansicht ruft `GEFECHT.neu(fahrzeug)` einmal je Datenpaket und fragt beim Zeichnen
  `GEFECHT.stufe(kennung, wert)` (0 unauffällig, 1 gelb, 2 rot; verglichen wird die gerundete Zahl, die auf dem Schirm
  steht) und `GEFECHT.rumpfGang()` (Prozentpunkte über die letzten zehn Sekunden). Die Schwellen färben nur die
  reduzierte Ansicht, alle anderen Fenster behalten ihre festen Grenzen. „Waffen bereit“ färbt keine Schwelle: Was
  `readyToFire` bei Hitze oder leerem Kondensator meldet, ist am echten Spiel nicht beobachtet. Kein Zustand hängt
  allein an der Farbe: Ein auffälliges Feld bekommt eine Marke, die bei Rot höchstens einmal je Sekunde blinkt, in
  Typ-79-C auch jede Schildseite (unter einer Raketenwarnung ist dort der ganze Schirm rot). Wo die Ansichten sie
  zeigen: Die Klassik hat für Kampf und Turret eigene Vorlagen (`TPL_H` und `TPL_Q`, `combatG` und `turretG`;
  `vk(view)` nennt den Schlüssel, unter dem auch Auswahl und Anordnung im Profil stehen), das Fenster `gef`
  („Kampfwerte“, `renderGef`) und die große Fassung von „Schilde und Schäden“ (`#def.gross`, gesetzt von `gefOrt()`,
  solange das Fenster dafür groß genug ist; dann stehen auch die Meldungen in seiner freien Ecke). Der Leitstand zeigt
  statt der Blätter Kampf und Turret das Blatt `GEF` (`blattVon`, Felder `rklage`, `rkwerte`, `rkboost`). Typ-79-C hat
  das Blatt `gefecht` („Übersicht“, in Turret `gefechtTurm`) vor dem gewohnten, gezeichnet von `GRAFIK.gefecht`; in
  Turret zeigen die zwei unteren Felder seit 5.19.0 die Reise statt Decoys und Noise („Ankunft in“ mit dem Ziel,
  „Reststrecke“ mit dem Zustand des Antriebs, ohne Schwellen; Klassik und Leitstand unterscheiden dafür in `renderGef`
  und `rkZeige` nach dem Reiter, Typ-79-C nach dem Blatt `gefechtTurm`). Ein großer Wert wird dort nie gekürzt,
  sondern kleiner gesetzt; solange es gezeigt wird, steht im Fenster „Schiff“ der kleine Raketenwarner (`tausch()` in
  `typ/c.js`), und der große Banner liegt über der Kopfzeile des Blatts (`GEFECHT_KOPF`). Schweigt das Spiel länger
  als zehn Sekunden (`LEUCHTEN.alt()`, seit 5.15.2), gibt keine Anzeige Entwarnung: Wo sonst „Keine Bedrohung“ oder
  „Keine Warnleuchte an“ stünde, steht „Keine Daten“ (Klassik und Leitstand in `renderThreat` und `renderGef`,
  Typ-79-C über `datenAlt()` in `daten/modell.js`, auch im Raketenwarner des gewohnten Blatts). Die Optionen
  (`ui/optionen.js`, Abschnitt „Testfunktionen“) setzen Schalter und Schwellen selbst und rufen danach
  `gefecht.neu('an')` oder `gefecht.neu('schwelle')` der Ansicht. Die englischen Texte stehen in
  `ui/i18n/en_gefecht.json`. In den Prüfwerkzeugen (`window.PROBE`) steht `rumpfGang()` fest, auf `PROBE.gang` oder
  auf null, damit jedes Bild wiederholbar bleibt. Geprüft wird die Regel ohne Browser mit
  `pruefwerkzeug/gefecht/gefecht.cjs`, der Weg vom Spiel bis ins Bild mit `gefecht/ansichten.py`. Eine weitere
  Testfunktion bekommt ihren Schalter im selben Abschnitt.
- Vorflugcheck (seit 5.20.0, ab Werk an): Die Regel steht einmal in `ui/gemeinsam.js` (`VORFLUG`) und gilt für alle
  drei Ansichten. Sie zeigt nur an. Im Profil steht `vorflug = {an: 0|1, ab: 0|1, z: {kennung: 0}, s: {kennung:
  [gelb, rot]}, soll: {schlüssel: {t, name, w, d, n}}}` und davon nur, was der Spieler geändert hat. Lesen schreibt
  nie ins Profil, sonst laden sich zwei Geräte gegenseitig neu. `VORFLUG.pruefe(paket, werksdaten)` hat kein
  Gedächtnis und liefert `{zeilen: [{k, n, w, s}], zahl, offen, rot, soll, sollTag, kann, gleich}`: Kennung, Name und
  Wert auf Deutsch (die Ansicht übersetzt beim Zeigen), Stufe 0 in Ordnung, 1 gelb, 2 rot, -1 ohne Wertung. Der
  Schlüssel eines Solls ist die Klasse des Schiffs in Kleinbuchstaben und der Sitz (`anvl_hornet_f7a_mk2|PILOT`,
  `|GUNNER`, `|CREW`). Die Waffen stehen im Soll als sortierte Liste `[Klasse, Anzahl]`; die laufende Nummer am Ende
  des gemeldeten Namens (`BEHR_LaserCannon_S4_834300373301`) fällt weg, sie wechselt von Schiff zu Schiff. Ein
  gemerktes Soll von null Decoys oder Noise gilt nicht als Soll, dann gilt der Bestand ab Werk (`cm` in
  `schiffe.json`). `VORFLUG.neu(paket, werksdaten)` ruft jede Ansicht einmal je Datenpaket. Es antwortet im Augenblick
  des Abhebens mit den roten Zeilen des letzten Stands am Boden: nur im Pilotensitz, nach fünf Sekunden Stand,
  höchstens einmal je Minute und nicht nach zehn Sekunden ohne Daten. Wo die Ansichten den Check zeigen: Die Klassik
  malt ihn in `renderChk` ins Fenster `chk` (Zeilen `.ck.vf` mit den Klassen `ok`, `warn`, `bad` und `nv`). Hat das
  Fenster drei Spalten, bekommen „Anlagen“ und „Warnleuchten“ je zwei, und die Türen rücken hinter die Anlagen: So
  passen zehn Zeilen in vier Reihen, und kein Wert wird abgeschnitten. Den Knopf „Soll merken“ stellt `chkKnopf`, das
  Feld `cVf` bei den Fluginstrumenten `renderChips`; ein Tipp darauf blendet das Fenster ein und aus. Der Leitstand
  zeigt dasselbe Fenster als Feld `f:chk` im Blatt „Flug“ und, solange das Schiff am Boden steht, im Blatt
  „Leitstand“ an der Stelle des Felds „Quantum“ (`BODEN` und `boden()` in `leitstand.js`; `decideView` in
  `klassik.html` schaltet um, sobald „gelandet“ eine Sekunde gilt). Typ-79-C stellt ihn als erste Seite vor die
  Schiffsdaten (`listeSchiff` und `zeilenVorflug` in `v2/blatt/blaetter.js`, Zeilen mit `marke`, die Zeile „Soll
  merken“ trägt `klick`); der Hinweis beim Abheben kommt in `regie.js` als Banner und Fernschreiber. Die Optionen
  (`ui/optionen.js`, Abschnitt „Vorflugcheck“) setzen alles selbst und rufen danach `vorflug.neu(was)` der Ansicht.
  Ihre Zahlenfelder heißen `optZ_vf_<kennung>_gelb` und `_rot`, damit sie sich nicht mit denen der reduzierten
  Kampfansicht überschneiden: Das Menü baut alle Abschnitte zugleich. Kein Zustand hängt allein an der Farbe: gefüllte
  Raute, leere Raute, Kreuz und Strich, in Typ-79-C „+“, „!“, „X“ und „?“. Die englischen Texte stehen in
  `ui/i18n/en_vorflug.json`. Im Wert einer Zeile heißt „kein Soll“ dort kurz „no ref.“, weil die schmalen Felder die
  lange Fassung abschneiden. Aufzählungen kürzt `VORFLUG.namen` auf höchstens 32 Zeichen (`BREIT`): so viele Namen,
  wie passen, der Rest als Zahl, die ganze Liste steht in `voll`. Geprüft wird die Regel ohne Browser mit
  `pruefwerkzeug/vorflug/vorflug.cjs`, der Weg vom Spiel bis ins Bild mit `vorflug/ansichten.py`.
- Flugschreiber (seit 5.21.0): `ui/flugschreiber.js`, im gemeinsamen Teil aller drei Ansichten (`build.py` hängt die
  Datei an das Bündel mit Trading, Inventar und Optionen). Zwei Bausteine: `FLUGSCHREIBER` ist die Regel ohne Fenster
  und ohne Profil (ein Messpunkt je Sekunde in der Reihenfolge von `FELDER`, Ereignisse als `{t, k, a, p}`, die
  Aufnahme bis zum Tod, der Sitzungsspeicher `sccFlug`), `FLUG` ist das Fenster über der Ansicht (`dialog#flug`),
  das Einblenden nach dem Tod und das Speichern. Die Regeln für Ereignisse stehen in `pruefe()` und sind im Kopf der
  Datei beschrieben: Das erste Paket und das erste nach einer Lücke merken nur den Stand, von den Warnleuchten zählen
  nur rote Störungen, was flattern kann, hat eine Sperrzeit, und was in Salven kommt, wächst zu einer Zeile zusammen.
  Der Text eines Ereignisses entsteht erst beim Zeigen (`TEXT`), in der Sprache der Ansicht.
  - Ein- und Ausschalten des Schiffs ist kein Ereignis der Anlagen (seit 5.21.1, nach Aufnahmen vom echten Spiel). Eine
    Störung wartet in `z.rot`, bis sie `STEHT` (fünf Sekunden) steht, und kommt dann mit der Zeit ihres Beginns in die
    Liste; `melde()` fügt darum nach der Zeit sortiert ein. Liegt ein Treffer oder Rumpfverlust höchstens `SCHLAG`
    (zehn Sekunden) zurück, kommt sie sofort. Der Wasserstoff zählt nur, solange `laeuft()` gilt und er `TIEF` (drei
    Sekunden) unten bleibt. Nicht bereite Waffen zählen im NAV-Modus nicht (seit 5.22.0). `cmVoll` ruht bis `z.cmBis` (`SETZT`, fünf Sekunden nach dem Einsteigen).
  - Ohne Daten keine Entwarnung, wie in den Ansichten selbst (`LEUCHTEN.alt`, `datenAlt()`): `FLUGSCHREIBER.still(jetzt)`
    nennt, wie lange das Spiel schon schweigt (Menü und Ladebild zählen nicht als Daten). Über `STILLE` (zehn
    Sekunden, dieselbe Frist wie `LEUCHTEN.STILL`) zeigt das Fenster statt des Warnbands „Rakete im Anflug“ das Band
    „Keine Daten“ (`.f-m.f-alt`), und die Unterzeile nennt, seit wann. Bei der Aufnahme bis zum Tod gehört die
    Unterzeile dem Tod: Dort nennt das Band die Dauer selbst („Keine Daten seit 12 s“), damit niemand „Keine Daten“
    auf die Aufnahme bezieht.
  - Neben den Kurven steht der letzte Messpunkt, bei der Aufnahme bis zum Tod aber `tod.w`: der Stand aus dem letzten
    Datenpaket vor dem Tod in der Form eines Messpunkts (`todwerte()`). Der letzte Messpunkt kann eine Sekunde alt
    sein und widerspräche dann der Liste, die den letzten Treffer schon nennt. Endeten die Schiffsdaten in den zehn
    Sekunden vor dem Tod, gelten die letzten Werte dieses Schiffs, das die Aufnahme auch nennt. `w[0]` ist die Zeit
    des Standes. In die Kurven geht er nicht ein, dort bleibt es bei einem Messpunkt je Sekunde.
  - Der Browser meldet das Schließen des Fensters (`close`) verzögert. Wird es im selben Augenblick wieder geöffnet
    (der Wecker nach der Todesszene trifft den Tipp auf „Schließen“), kommt die Meldung erst danach: Das Aufräumen
    in diesem Ereignis prüft darum zuerst `dlg.open` und lässt ein schon wieder offenes Fenster unberührt. Wer dort
    etwas ergänzt, hält sich daran.
  - Eine Ansicht schließt sich so an: je Datenpaket `FLUG.neu(f, demo)` nach `LEUCHTEN.neu` und `QWARN.neu`, je
    Ereignis des Spiels `FLUG.ereignis(art, demo)` (nur live, nicht für nachgereichte), ihr Knopf ruft `FLUG.um()`, und
    einmal `FLUG.start({verzug, knopf, selbst})`: `verzug()` nennt die Dauer ihrer Todesszene in Millisekunden,
    `knopf(wartet)` setzt die Marke am Knopf. Der Knopf steht in jeder Ansicht als erster bei Sperre und Optionen
    (Klassik `#recBtn`, Leitstand `#lsRec`, Typ-79-C die Stelle `knopf-flug` im Fenster „Konto und Netz“). Er zeigt nur
    an und geht darum auch mit Sperre. In Klassik trägt er in den Anordnungen `L-mquer` und `L-hoch` nur sein Symbol
    (`#recBtn span` ist dort ausgeblendet): Dort teilt sich die Kopfzeile die Breite mit dem Schiffsnamen und der Zeile
    darunter, und beschriftet nahm der Knopf dieser Zeile den Platz (gemessen gegen 5.15.1 in 33 Fenstergrößen).
  - Was der Flugschreiber nie tut: etwas an das Spiel senden, etwas ins Netz oder ins Profil schreiben (dort stehen
    nur `flugschreiber.dauer` und `flugschreiber.tod`), Beispieldaten der Demo im Sitzungsspeicher ablegen, den Namen
    der Figur in eine gespeicherte Datei schreiben, eine gespeicherte Datei wieder einlesen. Das Letzte ist Absicht:
    Die Datei eines anderen Spielers zeigte fremde Telemetrie, und die Bedingungen von CIG erlauben nur die Anzeige
    der eigenen Daten (`lizenzen/Telemetrie-SDK-LICENSE-CIG.txt`, Abschnitte 4 und 5). Gelesen wird der
    Sitzungsspeicher streng (`lade`): Was nicht genau die erwartete Form hat, bleibt draußen. Namen aus dem Spiel
    (Schiff, Ort, Ziel) laufen überall durch `esc`, im Fenster wie im Bericht.
  - Aussehen: Das Gerüst und die Maße bringt `flugschreiber.js` mit, Farben und Schrift setzt das Stylesheet der
    Ansicht über `--f-bg`, `--f-fg`, `--f-ak`, `--f-dm`, `--f-ln`, `--f-rt` und `--f-ge` (`body #flug{…}` in
    `klassik.html`, `leitstand.css`, `typ79.css`). Die Klassen des Fensters beginnen mit `f-`, weil die Ansichten
    eigene kurze Klassen ohne Vorsilbe haben. Eine Farbe, die Klassik für das Fenster neu einführt, braucht einen
    Eintrag in `leitstand/farben.json`, sonst warnt `build.py`.
  - Der kleine Flugschreiber von Klassik (Fenster `rec`) und Leitstand (Feld `f:rec`) liest seine vier Kurven aus
    `FLUGSCHREIBER.reihe(feld, 120)`. `QWARN.abZahl` zählt jeden erkannten Abbruch, auch bei abgeschalteter Warnung:
    Daraus macht der Flugschreiber „Quantensprung abgebrochen“.
  - Prüfstände: In den Prüfwerkzeugen von Typ-79-C (`window.PROBE`) blendet sich das Fenster nach dem Tod nicht von
    selbst ein, damit jedes Bild wiederholbar bleibt (`selbst` in `v2/haupt.js`, `PROBE.flug = true` lässt es zu). Ein
    Prüfwerkzeug für Klassik oder Leitstand, das einen Tod vorführt und danach weiterarbeitet, stellt vorher
    `FLUG.c.tod = false`. Geprüft wird die Regel ohne Browser mit `pruefwerkzeug/flugschreiber/flugschreiber.cjs`, der
    Weg vom Spiel bis ins Fenster mit `pruefwerkzeug/flugschreiber/fenster.py`.
- Seit 5.8 haben Schiffe mit Quantum-Störgerät (Snare, Dampener) oder EMP eine eigene Anzeige. Welche das sind und was
  ihre Geräte ab Werk leisten, steht in `schiffe.json` (Felder `qig` und `emp`). `werkzeug/daten_bauen.py` liest beides
  aus den Spieldaten; mit `--geraete` trägt es nur diese zwei Felder in die vorhandene Tabelle ein und lässt alles andere
  stehen. Werte ab Werk sind hier vertretbar, anders als beim Bergbau: Die Plätze sind fest verbaut. Nur die zwei EMP der
  Sabre Raven lassen sich umrüsten (`fest: false`), die Anzeige sagt das dazu. Das Spiel meldet für diese Geräte nichts
  und lässt sie nicht schalten: kein Feld der Telemetrie, keine auslösbare Aktion.
- Die Logik steht in `ui/gemeinsam.js` und gilt für alle Ansichten. `GERAET.von(schiff)` gibt die Geräte des
  besetzten Schiffs zurück oder `null`, dazu Namen, Werte ab Werk (`werte`), die Reichweiten für die Zeichnung, was das
  Spiel rundherum meldet (`live`: Flugmodus, Quantumantrieb, Waffen-Energie, Waffenruhezone) und die Liste „Vor dem
  Auslösen“ (`vorher`). `UHR` ist die eigene Uhr je Gerät: Der Spieler tippt an, wenn er im Spiel lädt, auslöst oder
  abschaltet, die Uhr zählt Ladezeit, Entladen und Abklingen ab Werk herunter. Sie sendet nichts an das Spiel und
  schreibt nichts ins Profil; ihr Stand liegt in `sessionStorage` und gilt für dieses Schiff und diese Sitzung des
  Browsers. Was das Spiel nicht meldet, steht als „Selbst prüfen“ da und wird nicht geraten.
- `QWARN` (ebenfalls `gemeinsam.js`) erkennt zwei Dinge am eigenen Quantumantrieb, für die das Spiel kein Signal hat.
  Abbruch: Der Zustand verlässt `TRAVELING`, obwohl nach der letzten Meldung noch mindestens fünf Sekunden und 50 km
  offen waren. Die Ursache ist nicht unterscheidbar (Snare, Hindernis, eigener Abbruch im Spiel), darum heißt der Banner
  „Quantensprung abgebrochen“ mit dem Zusatz „Mögliche Interdiction“. NAV hängt: Der Flugmodus steht auf NAV, der
  Antrieb ist an und frei, `masterMode.spooled` wird aber deutlich länger nicht wahr, als der Antrieb zum Spulen braucht
  (`qspool` aus den Schiffsdaten); oder der Spieler hat von hier aus NAV gewählt und der Modus ändert sich nicht. Dass ein
  Dampener den Modus so festhält, ist eine Annahme und am echten Spiel nicht geprüft. Jede Ansicht ruft `QWARN.neu`
  einmal je echtem Datenpaket (nicht für fortgerechnete), meldet eigene Tasten mit `QWARN.gesendet` und `QWARN.wirkte`
  (ein Abbruch kurz nach einer eigenen Taste bleibt ohne Warnung) und zeigt nur, was `QWARN` zurückgibt. Beide Warnungen
  haben in allen Ansichten einen Schalter im Abschnitt „Hinweise“ und sind ab Werk an. Der Ton zum Banner
  (`ALARMTON.sprung`) folgt dem Schalter für die Warntöne.
- `ENTWARNUNG` (ebenfalls `gemeinsam.js`, seit 5.22.0) sagt, wann eine gemeldete Störung vorbei ist. Jede Ansicht ruft
  `ENTWARNUNG.neu(vs)` einmal je Datenpaket nach `LEUCHTEN.neu` und `ENTWARNUNG.melde(k)`, wenn sie eine rote Störung
  wirklich gemeldet hat. Die Antwort nennt die Anlagen, für die jetzt Entwarnung gilt. Fristen und Ausnahmen stehen am
  Baustein. Typ-79-C hebt danach die Sperre von 20 Sekunden für diese Anlage auf, damit ein Rückfall sofort wieder
  gemeldet wird und nie eine überholte Entwarnung stehen bleibt. Schalter `behoben` in allen Ansichten, ab Werk an.
- `REISE` (ebenfalls `gemeinsam.js`, seit 5.23.0) erkennt Reisen zwischen Sternsystemen. Den Wechsel sagt der erste
  Eintrag von `actor.state.location.hierarchy`, er muss eine Sekunde stehen. Tod bis zu zwei Minuten davor, Hauptmenü und
  Lücken über 30 Sekunden melden keinen. Für den Sprungtunnel hat das Spiel kein Signal (`quantumTravel` bleibt IDLE):
  Erkannt wird er an über 150 G, stehendem Tempo und sinkendem `quantumFuel`, ohne gesehenen Stoß nur an den beiden
  letzten. War auch der Beginn des Stillstands nicht zu sehen, gibt es keine Restzeit (`genau: false`). Die Zahlen (204 G, rund 92 s, 0,28 % Treibstoff je Sekunde, Auswurf nach
  31 s) stammen aus Messungen fremder Projekte und sind am eigenen Spiel nicht geprüft.
  Jede Ansicht ruft `REISE.neu(f)` einmal je Datenpaket, vor `QWARN.neu` und vor allem, was G-Last oder Antrieb liest.
  Die Antwort ist `null` oder ein Ereignis (`ein`, `an`, `ab`), fertige Sätze gibt `REISE.text(e)`. Solange der Tunnel
  dauert, steht er in `REISE.tunnel`. G-Werte laufen durch `REISE.g()` und `REISE.spitze()`. Schalter `reise` in allen
  Ansichten, ab Werk an. Er betrifft nur den Hinweis. Die Drehung: in `v2/kern/draht.js` (`Sprungsterne`, `wirbel` und
  `dreh`), in Klassik `sternWirbel`. Vorführen: `REISE.demo(f, s)` macht aus Demo-Paketen den Flug von Nyx nach Pyro.
- Wo die Anzeige steht. Klassik: Fenster `idev` in Kampf. In den Vorlagen steht dafür statt der 0 ein `"g"` (Fenster
  nur auf Geräteschiffen, dort anfangs an) und bei den Raketen ein `"ng"` (anfangs an, nur auf Geräteschiffen anfangs
  aus); `isVis` und `visWahl` werten das aus, eine eigene Wahl des Spielers geht vor. Leitstand: Reiter `inter` hinter
  Kampf (`SEITEN.inter` mit den Feldern `geraet`, `ringe`, `uhr`, `check`). `LS.leiste` blendet ihn nur ein, solange man
  in einem solchen Schiff sitzt, und benennt ihn nach dem Gerät („Interdiction“ oder „EMP“). „Auto“ wechselt nie
  dorthin, weil das Spiel keinen Modus dafür meldet; eine gespeicherte Wahl gilt ohne Gerät als „Auto“ (`modus()`) und
  wird dabei nicht überschrieben. Im Anlagenschema trägt der Abgang Q9 (`res`) das Gerät mit dem Stand der eigenen Uhr,
  auf anderen Schiffen bleibt er Reserve.
- Zum Ansehen ohne Spiel kennt die Demo von Klassik und Leitstand `?schiff=<Klassenname>` (etwa `rsi_mantis`),
  `?abbruch` (der Sprung endet vorzeitig) und `?navsperre` (NAV wird nicht bereit). Der Leitstand öffnet den Reiter mit
  `?view=inter`. Geprüft wird das mit `pruefwerkzeug/home/claude/testing/geraete58.py`.
- Die Optionen sind seit 5.13.0 ein gemeinsames Menü für alle drei Ansichten: der Baustein `OPT` in `ui/optionen.js`
  (Leiste am rechten Rand, Sprungleiste, Abschnitte in fester Reihenfolge: Profil, Sprache, Ansicht, Fenster,
  Anordnung, Automatischer Wechsel, Darstellung, Animationen, Bedienung, Hinweise, Vorflugcheck, Flugschreiber,
  Testfunktionen, Verbindung und Demo, Programm, Discord, Updates, Info). Jede Ansicht meldet sich mit `OPT.start` an
  und liefert nur, was sie selbst hat, und wie
  ihre Werte gelesen und gesetzt werden: Klassik und Leitstand in `ui/klassik/klassik.html` (`optEigen`), Typ-79-C in
  `v2/optionen.js` (dort fehlen Fenster, Anordnung und Automatischer Wechsel). Ein Schalter, den alle haben sollen,
  kommt in `ui/optionen.js`, seine englischen Texte in `ui/i18n/en_optionen.json`. Was „Sparsam einstellen“ setzt,
  sagt jede Ansicht selbst (`sparsam`). Die Regeln für den Abwehrhinweis und für „Gelandet. Wartung?“ stehen einmal in
  `ui/gemeinsam.js` (`ABWEHR`, `WARTUNG`) und gelten für alle drei.
  Den Wasserstoff liest niemand für eine Wertung direkt aus dem Paket, sondern über `WARTUNG.h2(vs, ins)` (seit
  5.21.1): `undefined`, solange das Schiff aus ist oder ein niedriger Wert noch keine drei Sekunden steht.
- Die Vorschaubilder der Auswahl (`bridge/assets/ui/v`) zeigen die Demo jeder Ansicht. Ändert sich das Aussehen einer
  Ansicht oder die Versionsnummer, erzeugt `pruefwerkzeug/home/claude/testing/vorschau.py` sie neu, die beiden von
  Typ-79-C (quer und hochkant) `pruefwerkzeug/typ79/vorschau.py`.
- Die Bilder im Einstieg von `LIESMICH.md` und `README.md` liegen im Ordner `bilder`, je Ansicht eines auf Deutsch und
  eines auf Englisch. `pruefwerkzeug/anleitungsbilder.cjs` erzeugt alle sechs aus der Demo; es bricht ab, wenn der
  Name des Demo-Piloten im Bild stünde. Neu erzeugen, wenn sich das Aussehen einer Ansicht sichtbar ändert. Die
  Versionsnummer in den Bildern darf zurückliegen: Jede neue Fassung legt rund ein Megabyte in den Verlauf. Der Ordner
  gehört nicht ins Paket, die Bilder sieht man auf GitHub. Der Einstieg der beiden Anleitungen bleibt kurz: was es
  ist, Bilder, Download, die drei Ansichten, die Hinweise, dann gleich der Schnellstart.
- Dieselben sechs Bilder stehen an zwei weiteren Stellen, immer in der Reihenfolge der Startauswahl (Typ-79-C,
  Leitstand, Klassik). Im Text jeder Version auf GitHub setzt `version.py --notizen` sie klein nebeneinander unter
  `### Deutsch` und unter `### English`; die Adressen zeigen auf die Marke der Version. Aus den drei englischen setzt
  `.github/discord/bild.py` ein Bild mit dem Schriftzug „SC COCKPIT“ zusammen, mit einem Chrome ohne Fenster und ohne
  Netz (englisch, weil ein Bild nur eine Sprache haben kann). Es dient zweimal. Für die Meldung in Discord erzeugt
  `melden.py` es bei jeder Version neu, mit der Versionsnummer hinter dem Schriftzug; diese Datei wird nicht
  eingecheckt, und `pruefen.yml` probiert bei jedem Push, ob das Erzeugen geht. Ohne Versionsnummer ist es
  `bilder/link-vorschau.png`, die Link-Vorschau des Repositorys: `python3 .github/discord/bild.py --link` schreibt die
  Datei, GitHub nimmt sie nur von Hand an (Settings, General, „Social preview“, Edit, „Upload an image“). Discord,
  Reddit und andere zeigen sie, wenn jemand die Adresse des Repositorys teilt; Discord merkt sich eine Vorschau etwa
  eine halbe Stunde. Ändern sich die Bilder der Ansichten, `--link` neu laufen lassen und neu hochladen.
- Die festen Adressen `/klassik`, `/leitstand` und `/typ79c` merken ihre Ansicht im
  Profil über `PROF.merkeAnsicht`, und nur wenn die Seite geöffnet wurde, nicht wenn sie neu lädt. Schriebe eine Seite
  bei jedem Laden ins Profil, lüden sich zwei Geräte desselben Profils mit verschiedenen Ansichten endlos gegenseitig
  neu (`pruefwerkzeug/stabil/stabil.py`, Teil `geraete`). Dasselbe gilt für alles andere, was eine Seite beim Laden von
  sich aus ins Profil schreibt.
- Keine Ansicht sendet von selbst einen Befehl an das Spiel: eine Aktion je Tipp, Gefährliches nur mit Halten.
- Bedienprüfungen: `pruefwerkzeug/tmp/t52/leitstand55.py` (Leitstand), dazu die älteren für Klassik. Die Auswahl beim
  Start und den Wechsel zwischen allen drei Ansichten prüft `pruefwerkzeug/typ79/start.cjs`, das Gerät Typ-79-C
  `pruefwerkzeug/typ79/bedienung.cjs`. Welche es gibt, was sie brauchen und welche älteren Skripte noch Schritte für
  die entfernte MFD-Ansicht enthalten, steht in `pruefwerkzeug/LIESMICH.md`.

### Game.log: nur der eigene Spieler

Die `Game.log` kann Zeilen über andere Spieler enthalten. Das Programm merkt, zeigt und schreibt davon nichts
(Telemetrie-Lizenz, Abschnitt 4: keine Daten anderer Spieler). Für die Ausrüstung heißt das seit 5.14.3
(`bridge/gamelog.go`): `handle` übergeht jede Ausrüstungszeile, die nicht den eigenen Namen trägt. Den Namen nennt die
Telemetrie (`hub.playerName`). Solange er fehlt, merkt sich das Programm gar keine Ausrüstung und hält nur fest, dass
Zeilen offen sind. Sobald er feststeht oder wechselt, geht `nachlesen` die schon gelesenen Zeilen der offenen Datei
noch einmal durch, nur für Ausrüstung und Verletzungen; Handel und Inventar lesen dabei nicht mit. `Report` („Diagnose
speichern“) nennt ebenfalls nur eigene Zeilen und nimmt den Namen ohne laufendes Spiel aus der Anmeldezeile der Datei.
Wer eine weitere Zeilenart auswertet, hält sich daran. Tests: `TestFremdeAusruestungBleibtDraussen` und
`TestAusruestungErstMitEigenemNamen` in `stabil_test.go`.

### Game.log: der Schalter (seit 5.15.0)

Die `Game.log` liest das Programm nur, solange `gamelog` in `sc-cockpit.json` an ist. Ab Werk ist der Wert aus
(`loadConfig` in `bridge/main.go`). Wer von einer älteren Version kommt, behält an: Jede Version schreibt beim Start
alle Werte in die Datei, dort steht also `"gamelog": true`.

- `gamelogLauf` (`bridge/gamelog.go`) hält das Mitlesen am Schalter. Es beginnt und endet sofort, wenn der Schalter
  umgelegt wird (`gamelogWecken`), ohne Neustart. Beim Ausschalten wartet es, bis der laufende Leser wirklich zu Ende
  ist, und sagt dann Handel und Inventar Bescheid (`logAus`).
- Aus heißt aus: Auch „Diagnose speichern“ (`/api/diagnose`), der Start mit `-gamelog-test` und das Nachlesen der
  älteren Protokolle für das Inventar öffnen dann keine Datei. Wer eine neue Stelle baut, die die `Game.log` oder die
  älteren Protokolle öffnet, fragt vorher `conf().GameLog` (so wie `logAn` in `handel.go` und `inventar.go`).
- Davon ausgenommen bleibt nur `find.go`: Es sieht nach, wann die `Game.log` zuletzt geändert wurde, um zwischen LIVE
  und PTU den zuletzt gespielten Kanal zu wählen. Es öffnet die Datei nicht. So steht es auch in den Anleitungen.
- Die Ansichten erfahren den Zustand im Datenstrom (`g.aus`) und zeigen unter „Zu Fuß“ einen Hinweis statt leerer
  Felder (`GL.aus` in `ui/klassik/klassik.html`, `ohneLog` in `v2/blatt/blaetter.js`). Die Optionen am PC lesen
  `gamelog` aus `/api/info`.
- Tests in `einrichtung_test.go`: `TestGameLogAbWerkAus`, `TestGameLogSchalterWirktSofort`, `TestDiagnoseOhneGameLog`.

### Einrichtung beim ersten Start (seit 5.15.0)

Die Seite `ui/einrichtung/einrichtung.html` führt am PC einmal durch die Schalter, die Spielregeln, Sicherheit oder
Daten berühren: Tasten für Spielaktionen, `Game.log`, Netzmodus, Preise von UEX, Suche nach Updates. Reine
Anzeige-Optionen gehören nicht hinein.

- **Wann sie kommt:** `einrichtungFaellig` (`bridge/main.go`). Die Startadresse zeigt sie am PC vor der Auswahl der
  Ansicht, solange `eingerichtet` in `sc-cockpit.json` kleiner ist als `einrichtungStand`. Nicht mit `-demo`, nicht
  mit `/?ansicht` oder `/?demo`, nicht unter den festen Adressen `/klassik`, `/leitstand`, `/typ79c`, und nie für
  Tablets und Handys (`/einrichtung` meldet ihnen 404). „Fertig“ im letzten Schritt setzt `eingerichtet`.
- **Für wen:** `einrichtungArt` nennt `neu` (keine Einstellungsdatei gefunden), `bestand` (Einstellungen einer
  früheren Version) oder `fertig` (aus den Optionen wieder geöffnet). Die Seite zeigt immer die heutigen Werte, und
  jeder Schalter wirkt sofort über dieselben Aufrufe wie die Optionen. Sie ändert nichts von sich aus.
- **Neuer Schalter, den jeder einmal sehen soll:** Schritt in der Seite ergänzen und `einrichtungStand` erhöhen. Dann
  erscheint die Einrichtung nach dem Update bei allen noch einmal.
- **Internet:** Eine neue Installation fragt GitHub erst nach Updates, wenn die Einrichtung abgeschlossen ist
  (`wartetAufEinrichtung`, benutzt in `update.go`). Bestehende Installationen suchen wie bisher.
- **Verweise:** Die Seite verlinkt die Bedingungen von RSI, die das Programm selbst mitliefert (`/lizenz-cig.txt`),
  die Seiten der Anbieter und Abschnitte der Anleitungen auf GitHub (`data-anl="<deutscher Abschnitt>|<englischer>"`).
  `TestEinrichtungVerweise` verlangt, dass es diese Abschnitte in `LIESMICH.md` und `README.md` gibt. Wer dort eine
  Überschrift umbenennt, auf die die Einrichtung zeigt, ändert den Verweis mit.
- **Von Hand:** Wer `"eingerichtet": 1` in die Datei schreibt, überspringt die Einrichtung. So machen es die
  Prüfwerkzeuge (`pruefwerkzeug/stabil/aufbau.py`), die sonst an der Startadresse die Einrichtung statt der Ansicht
  bekämen.
- Tests: `TestEinrichtungZuerst`, `TestEinrichtungNachUpdate`, `TestEinrichtungVerweise`,
  `TestUpdateSucheWartetAufEinrichtung`. Im Test-Browser: `pruefwerkzeug/einrichtung/einrichtung.cjs`.

### Netzmodus: Warnung mit Bestätigung (seit 5.15.0)

Der Netzmodus überträgt unverschlüsselt. Einschalten geht nur mit bestätigter Warnung, und das prüft das Programm,
nicht die Seite: `/api/einstellungen` lehnt `"netz": true` ohne `"bestaetigt": true` mit 409 ab (`netzOhneJa` in
`bridge/web.go`). Ist der Netzmodus schon an, braucht es keine zweite Bestätigung. Ausschalten geht immer.

- Die Warnung steht an drei Stellen: in den Optionen aller Ansichten (`ui/optionen.js`, `#optNetzWarn`), in der
  Einrichtung und auf der Seite „Tablet verbinden“ (`connectPage` in `web.go`, erzeugt vom Programm). Das Menü am
  Symbol schaltet nur aus (`netzAus`) und öffnet sonst „Tablet verbinden“.
- Den Wortlaut gibt es zweimal, weil die Seite „Tablet verbinden“ ohne die Oberfläche auskommt: `netzWarnung` in
  `web.go` (englisch in `txEN`, `bridge/profile.go`) und `NETZWARNUNG` in `ui/gemeinsam.js` (englisch in
  `ui/i18n/en_einrichtung.json`). `TestNetzWarnungGleich` verlangt, dass die beiden deutschen und die beiden
  englischen Fassungen übereinstimmen. Wer den Text ändert, ändert alle vier und baut die Oberfläche neu.
- Von Hand: Wer `"netzmodus": true` in die Datei schreibt, schaltet ohne Warnung ein. Das ist hingenommen, die Datei
  gehört dem Nutzer.
- Tests: `TestNetzNurMitBestaetigung`, `TestNetzAusOhneFrage`, `TestVerbindenSeiteWarnt`, `TestNetzWarnungGleich`.

### Zugangsdaten: geschützte Ablage (seit 5.15.0)

Vier Werte sind Zugangsdaten: der Netzschlüssel, eine von Hand eingetragene Telemetrie-Passphrase, das Client Secret
der eigenen Discord-Anwendung (alle in `sc-cockpit.json`) und die Anmeldung bei Discord (`discord-token.json`). Sie
stehen verschlüsselt in der Datei, im Speicher bleiben sie, wie sie sind. Umgewandelt wird nur beim Lesen und
Schreiben (`bridge/schutz.go`, oben in der Datei steht der ganze Aufbau).

| System | Datei | Verfahren |
|---|---|---|
| Windows | `schutz_windows.go` | Datenschutz-Schnittstelle des Systems (DPAPI), gebunden an das Windows-Konto, ohne Rückfrage |
| Linux | `schutz_unix.go` | AES-256-GCM, Schlüssel aus `/etc/machine-id` und der Nummer des Benutzerkontos (HKDF-SHA256), Dateirecht 0600 |

- **In der Datei:** Die bisherigen Felder `schluessel`, `passphrase` und `discord_geheim` bleiben leer, die Werte
  stehen unter `geschuetzt`, je mit dem Namen des Verfahrens davor (`dpapi:…` oder `geraet:…`). Steht in einem der
  bisherigen Felder ein Klartext (ältere Version oder von Hand eingetragen), gilt er und wird geschützt abgelegt.
- **Niemand sperrt sich aus:** Ein Wert, der sich nicht öffnen lässt, gilt als nicht vorhanden und bleibt in der
  Datei, bis ein neuer ihn ersetzt (`verwahrt`). Lässt sich ein Wert nicht schützen, wird er wie bisher im Klartext
  geschrieben. Und Klartext aus einer älteren Version bleibt nach dem Start `schutzFrist` lang (40 Sekunden)
  Klartext: So lange wartet nach einem Update die bisherige Version, ob die neue hochkommt (`update.go`, 30
  Sekunden), und sie könnte die geschützten Werte nicht lesen. Wer eine der beiden Zeiten ändert, hält die Frist
  länger als das Warten.
- **Neuer geheimer Wert:** in `geheimFelder` eintragen (`schutz.go`), dann läuft er durch dieselbe Ablage. Dateien mit
  Zugangsdaten schreibt nur `schreibeVertraulich` (erst daneben, dann umbenennen, 0600).
- **Für die Oberfläche:** `schutz` in `/api/info` (nur am PC) nennt `art`, `stand` (`geschuetzt`, `frist`, `offen`) und
  `unlesbar`. Den Satz dazu bildet `SCHUTZTEXT` in `ui/gemeinsam.js`.
- **Für Prüfwerkzeuge:** Der Netzschlüssel steht nicht mehr lesbar in der Datei. Am PC nennt ihn `adressen` in
  `/api/info`. Eine Testdatei darf die Werte weiter im Klartext tragen; nach der Frist schreibt das Programm sie um.
- **Grenzen** stehen in `SECURITY.md`: Der Schutz hilft, wenn die Dateien den PC verlassen, nicht gegen Programme
  unter demselben Konto. Der Schlüsselbund des Desktops (Secret Service) und `systemd-creds` wären unter Linux
  stärker, taugen aber nicht für jeden Rechner: Der Schlüsselbund fehlt auf manchen Systemen und fragt bei
  automatischer Anmeldung nach einem Kennwort, `systemd-creds` kann für einzelne Konten erst ab systemd 256
  verschlüsseln.
- Tests: `schutz_test.go` (beide Systeme, mit nachgestelltem fremdem Konto), `schutz_unix_test.go`,
  `schutz_windows_test.go` (läuft nur unter Windows oder Wine). Im Test-Browser spielt
  `pruefwerkzeug/einrichtung/einrichtung.cjs` das Update von 5.14.4, das zurückgenommene Update und den Ordner auf
  einem anderen PC durch.

### Trading: Rundreise, Rückfracht, eigene Routen (seit 5.18.0)

Das Handelspotenzial rechnet `routen` in `bridge/handel_uex.go`, die gemessenen Durchgänge `fahrten` und `strecken` in
`bridge/handel.go`. Die Fenster dazu liegen für alle drei Ansichten in `ui/handel.js` (`H.filter`, `H.route`,
`H.strecken`). Was beim Ändern gilt:

- **Rundreise.** Jede Route ist A nach B und zurück nach A. Beladen dauert eine Strecke so lange, wie der Spieler sie
  mit dem gewählten Schiff gemessen hat (ab `fahrtAb` Durchgängen, Median der letzten `fahrtFenster`), sonst Weg plus
  Ladezeit. Der Weg ohne Laden ist der Quantumflug, oder die Messung ohne die Ladezeit, wenn die Strecke oder ihre
  Gegenrichtung gemessen ist (mindestens der Flug). Leer zurück zählt nur der Weg. So unterscheiden sich beladene und
  leere Strecke nie um mehr als die Ladezeit; wer das ändert, prüft `TestRueckfracht` und `TestEigeneRouten`.
- **Rückfracht** zählt nur, wenn die Rundreise damit je Stunde mehr bringt (oder die Dauer unbekannt ist). Sie wird
  am Ort des Ziels gekauft und am Ort des Einkaufs verkauft, nicht zwingend am selben Terminal. Der Systemfilter gilt
  für sie nicht, alle anderen Filter schon. Geld für ihren Einkauf: Kontostand plus Gewinn der Hinfracht minus
  Reserve; ein festes Budget gilt je Einkauf.
- **Filter am Ort** (automatisches Beladen, nicht auf Planeten und Monden, ausgeschlossene Orte) und das Höchstalter
  gelten für Einkauf, Verkauf, Rückfracht und für Fracht an Bord. Ein Ort ist `Name|System` (`uexTerminal.ort`).
- **Kisten.** `gemeinsam` nennt die Größen, die Einkauf und Verkauf handeln, `packen` die größte Menge, die sich
  daraus zusammensetzen lässt. `kiste` in der Antwort ist die größte gemeinsame Größe, unabhängig von der Menge. Nennt
  UEX die Größen nur für einen der beiden Orte, gelten sie für beide. Ohne jede Angabe bleibt die Menge unverändert;
  nur der Filter „Nur Kisten ab“ lässt solche Routen aus.
- **Ein neues Feld von UEX** im Zwischenspeicher: `uexFassung` erhöhen. Ein Zwischenspeicher mit kleinerer Fassung
  gilt weiter, bis der neue da ist, und wird dann einmal ganz neu geladen (`TestUEXFassung`). Prüfwerkzeuge, die
  einen eigenen Zwischenspeicher schreiben, tragen `"V"` mit der aktuellen Fassung ein, sonst lädt das Programm echte
  Preise darüber.
- **Ein neuer Filter** braucht: Feld in `routenFilter`, Vorgabe in `VORGABE`, Feld in der Anfrage (`laden`), Zeile im
  Fenster (`H.filter`), Zählung in `H.aktiv` (wenn er Routen ausblendet oder Mengen begrenzt), englischen Text.
  `VORGABE` gilt auch für Profile aus älteren Versionen: Was dort an ist, ist nach dem Update für alle an.
- **Eigene Routen.** Es zählt nur, was die `Game.log` gemeldet hat (nicht `Hand`), ganz und an einem einzigen anderen
  Ort verkauft wurde, ohne verlorene Fracht, zwischen `fahrtMin` und `fahrtMax`. Einkäufe, die vor dem Verkauf der
  ersten Ladung derselben Strecke liegen, gehören zum selben Durchgang. Für das Handelspotenzial muss der Ort aus dem
  Kassenbuch genau einem Handelsort von UEX entsprechen (`terminalsAn`), sonst bleibt es bei der Schätzung.
- **Prüfen:** `pruefwerkzeug/handel/rundreise.py` legt Preise (als Zwischenspeicher) und Kassenbuch selbst an und
  prüft Liste, Fenster, jeden Filter einzeln, den Plan mit Rückfracht, die Handybreite und die englischen Texte.
  Tests im Programm: `handel_routen_test.go`.

### Messprotokoll

Das Messprotokoll (`bridge/messung.go`, Baustein `MESS` in `ui/gemeinsam.js`) schreibt Zeilen im Format JSONL in den
Ordner `messung`. Zeiten sind Ortszeit des PCs ohne Zone.

- `start`: Version, System, Kerne, seit 5.14.0 `monitore` (Breite `b`, Höhe `h`, `haupt`), soweit das System sie nennt.
- `takt`, alle fünf Sekunden vom Programm: Pakete des Spiels, größte Lücke, Rechenzeit, verbundene Anzeigen, Lage des
  Spiels (`spiel_fps`, `gpu_ms` und weitere aus `game.debug`; das sind die zuletzt gemeldeten Werte, kein Mittel über
  die Spanne, und seit 5.14.1 stehen sie nur da, wenn das Spiel sie in dieser Spanne gemeldet hat). Seit 5.14.0 `vorn` (`spiel`, `cockpit`, `anderes`) und
  `spiel_vorn_s`, die Sekunden dieser Zeile mit dem Spiel im Vordergrund. Beides fehlt, wo es sich nicht feststellen
  lässt (Wayland ohne X, andere Systeme). `cockpit` heißt nur das eigene App-Fenster; als Reiter eines normalen
  Browsers zählt das Cockpit als `anderes`, dann sagt `fokus` der Anzeige, ob sie vorn war. Die Funktion `vordergrund`
  steht je System in `sys_windows.go`, `x11_linux.go` und `sys_other.go`. Sie vergleicht nur und schreibt nie auf,
  welches andere Programm vorn ist.
- `strom_ende`: Die Verbindung zum Spiel endete oder kam nicht zustande, mit `grund`. Fehlt das Spiel, geschieht das
  alle zwei Sekunden. Seit 5.14.1 steht derselbe Grund einmal da und erst wieder, wenn er sich ändert
  (`messung.stromEnde`). Wie oft es geschah, zählt `versuche`: in jeder Zeile im Takt für ihre Spanne, in
  `spiel_wieder_da` seit dem letzten Paket des Spiels.
- `spiel_stumm` (eine Sekunde ohne Paket, mit der letzten Lage des Spiels) und `spiel_wieder_da` (`pause_s`,
  `versuche`; seit 5.14.1 ohne die Lage, die noch die von vor der Pause wäre).
- `leuchten` (seit 5.21.2): Eine Warnleuchte des Schiffs hat gewechselt. `neu` nennt nur die geänderten Leuchten mit
  ihrem neuen Stand (`{"radr":"MINOR_ON"}`), dazu `modus` (Flugmodus) und `qt` (Quantumantrieb). Nach dem Einsteigen
  und nach dem Einschalten des Protokolls stehen einmal alle da. Geschrieben wird mit dem Paket, das das Programm
  auswertet: Schaut keine Anzeige zu, ist das eines je Sekunde.
- `anzeige`, alle zehn Sekunden je Browser: `pakete`, `bilder` (gezeichnete Pakete), `haenger`, `max_hang_ms`. Seit
  5.14.0 `sek` (Länge der Spanne; viel mehr als 10 heißt, der Browser hatte die Seite eingefroren), `sichtbar_s`,
  `fokus_s`, `fokus`, `breite`, `hoehe`, `dpr`, `schirm_b`, `schirm_h`, `vollbild` und `guete`.
- `guete` kommt von der Ansicht: Sie setzt `MESS.lage` auf eine Funktion, die wenige kurze Werte zurückgibt. Klassik
  und Leitstand: `anim`, `hz`, `ruhig`, `puls`, `schleife`, `takte`. Typ-79-C: `guete` (die laufende Stufe),
  `guete_wahl`, `aufl`, `glatt`, `bildrate`, `ruhig`, `krissel`, `puls`, `bild_b`, `bild_h` (gerechnete Bildpunkte),
  `takte` (Durchläufe der Bildschleife seit der letzten Meldung) und `bilder_3d` (davon gerechnete Bilder). Zähler
  setzt die Funktion bei jedem Aufruf zurück. Das Programm siebt (`messGüte`): höchstens 16 Einträge, Namen aus
  Kleinbuchstaben, Ziffern und Unterstrich, Werte nur Zahl, Ja/Nein oder ein Wort bis 16 Zeichen. Freier Text kommt so
  nicht in die Datei. Eine neue Ansicht setzt `MESS.ansicht` und `MESS.lage`.
- Hänger und Schlaf (seit 5.14.1): `MESS.tick` läuft alle 250 ms und misst, wie viel später als geplant. Als Hänger
  zählt eine Verspätung nur, wenn die Seite seit dem vorigen Schritt durchgehend sichtbar war. War sie verdeckt oder
  ist sie eben erst wieder sichtbar (`weg`), hat der Browser sie gebremst oder eingefroren: Verspätungen über zwei
  Sekunden zählen dann zu `geschlafen_s`. Bis 5.14.0 stand die ganze Pause eines aufwachenden Fensters als Hänger in
  der Datei; solche Zeilen erkennt man dort an `sek` weit über 10 und kleinem `sichtbar_s`.

## Neue Version veröffentlichen

1. In `CHANGELOG.md` oben einen Abschnitt für die neue Version anlegen, etwa `## 5.5 (TT.MM.JJJJ), gegenüber 5.4`, und
   abschließen. Er hat zwei Teile: `### Deutsch` mit dem deutschen Text, danach `### English` mit dem englischen.
   Zwischenüberschriften tragen vier Rauten (`#### Neu`, `#### New`). `version.py --notizen` bricht ab, wenn ein Teil
   fehlt. Der Abschnitt wird zum Text der Version auf GitHub und zur Meldung in Discord. Dort bekommt jede Sprache ihre
   Karte. Zusammen stehen beide bis 4800 Zeichen ganz da (`PAAR_MAX` in `.github/discord/melden.py`), sonst wird
   gekürzt: Jeder Teil behält mindestens die Hälfte und verweist auf GitHub. Nur die erste Karte trägt die Adresse der
   Version im Titel, die zweite nennt sie in einem eigenen Feld: Karten mit derselben Adresse fasst Discord zu einer
   zusammen, und der Text der zweiten kann dabei verloren gehen. Mit Vorschaubild (der Schriftzug mit Versionsnummer
   und den drei Ansichten, `bild.py`) steht über beiden eine Bildkarte: Sie trägt Titel und Adresse, die Textkarten
   heißen dann „Was neu ist“ und „What's new“. Das Bild geht als Anhang mit, Discord hebt es selbst auf. Lässt es
   sich nicht erzeugen oder lehnt Discord die Meldung mit Bild ab, geht sie ohne Bild raus wie bis 5.14.3. Im Text der
   Version auf GitHub stehen je Sprache die drei Ansichten; diese Zeilen nimmt `melden.py` für Discord wieder heraus.
   So lang werden die beiden Texte, zuerst die der neuen Version, dann die jeder mitgelieferten:

   ```
   python3 quelltext/werkzeug/version.py --notizen --seit 5.18.0 | python3 -c "import sys; sys.path.insert(0, '.github/discord'); import melden; print([(v[0] or 'neu', len(melden.text(v[2])), len(melden.text(v[3]))) for v in melden.versionen(sys.stdin.read())])"
   ```

   Mitgelieferte Versionen (seit 5.19.0): Der Text einer Version führt jede Version vollständig auf, die seit der
   letzten Veröffentlichung dazugekommen und nie einzeln erschienen ist. `version.py --notizen --seit 5.18.0` setzt
   ihre Abschnitte unter den eigenen, je Sprache unter `#### Auch in dieser Version: 5.17.0 (29.12.2026)` und
   `#### Also in this version: …`, die neueste zuerst und ihre Zwischenüberschriften eine Stufe tiefer. Der Ablauf
   „Version veröffentlichen“ fragt GitHub dafür selbst nach der letzten veröffentlichten Version. Einen Absatz „Auch
   in dieser Version“ schreibt deshalb niemand mehr von Hand. Soll eine Version aufgeführt werden, obwohl sie schon
   in einer veröffentlichten steckte (wie 5.17.0, 5.16.0 und 5.15.2 bei 5.19.0), steht zwischen der Überschrift des
   Abschnitts und `### Deutsch` die Zeile `Im Versionstext auch / Also in the release text: 5.17.0, 5.16.0, 5.15.2`.
   In Discord bekommt jede mitgelieferte Version nach der Hauptmeldung eine eigene Meldung mit zwei Karten („Auch in
   SC Cockpit 5.19.0: 5.17.0 (29.12.2026)“), angepinnt wird nur die Hauptmeldung. Die 4800 Zeichen gelten damit je
   Abschnitt, und ein alter Abschnitt wird nicht mehr angefasst.

   In `LIESMICH.md` und `README.md` kommt je ein Abschnitt „Neu in …“ und „New in …“ dazu: direkt über dem bisher
   neuesten. Diese Abschnitte stehen nicht mehr am Anfang, sondern hinter „Wenn etwas nicht geht“ und “Troubleshooting”,
   vor „Stand der Prüfung“ und “State of testing”. Am Anfang stehen Einstieg und Schnellstart.
2. `python3 quelltext/werkzeug/version.py 5.5.0` setzt die Nummer an allen Stellen, seit 5.14.3 auch in der Überschrift
   von `LIESMICH.md` und `README.md`. Wird die Nummer dabei länger oder kürzer (5.9.1 zu 5.10.0), erzeugt das Skript die
   Windows-Ressource neu und braucht dafür das Werkzeug `rsrc`, siehe Kopf des Skripts. Einchecken, nach `main` bringen.
3. Auf GitHub unter Actions „Version veröffentlichen“ starten. Der Lauf hält an und wartet auf die Freigabe: auf der
   Seite des Laufs „Review deployments“, Haken bei `freigabe`, „Approve and deploy“. Danach prüft er, baut beide
   Pakete, bescheinigt ihre Herkunft, lässt das neue Programm und das der bisher neuesten Version die Pakete prüfen
   und legt Marke und Release an (siehe „Freigabe und Herkunftsnachweis“ und „Das Programm prüft den
   Herkunftsnachweis“).

Ab dann bietet jedes SC Cockpit ab 5.4 die Version an. `./paket.sh` baut dieselben Pakete zum Ausprobieren nach `dist/`.

Paketnamen, Ordnername darin und die Marke `v5.4.0` sind mit `quelltext/bridge/update.go` verabredet. Eine Version, die den
Schalter `-version` oder `/api/info` verliert, ließe sich nicht mehr per Update einspielen.

Gesucht wird 15 Sekunden nach dem Start und dann alle drei Stunden (`updateTakt`, seit 5.21.3), auch wenn schon eine neue
Version gemeldet ist. Jede Ansicht zeigt den Hinweis in ihrem eigenen Stil: Klassik mit `#updBtn` (`UPD.knopf`), der
Leitstand mit `#lsUpd` in der Leiste der Reiter (`lsUpdate`), Typ-79-C malt ein Feld ins Kopfband (`V.neu`, `maleKopf`). Prüfläufe setzen beim Bauen `updateAPI` und `updateTaktText` (`-ldflags -X`).

Das Skript für die Meldung in Discord wird ohne Netz an einem nachgebauten Discord erprobt:
`python3 .github/discord/test_melden.py`. Die Probe prüft auch, ob der Abschnitt der laufenden Version in
`CHANGELOG.md` beide Sprachen hat, und läuft seit 5.14.3 bei jedem Push mit (`pruefen.yml`). Den Text der Version
erprobt seit 5.19.0 `python3 quelltext/werkzeug/test_version.py`: welche Versionen ein Abschnitt mitbringt, die
Überschriften, die Fehlerfälle und den Schritt „Version prüfen“ aus `version.yml` an einem nachgestellten `gh`. Auch
sie läuft bei jedem Push mit.

### Freigabe und Herkunftsnachweis

Seit 5.15.1 (29.12.2026) gibt „Version veröffentlichen“ nichts mehr heraus, ohne dass der Betreuer den Lauf
auf GitHub freigibt, und bescheinigt die Herkunft beider Pakete.

**Freigabe.** Der Job hängt an der Umgebung `freigabe` (`environment:` in `version.yml`). GitHub hält ihn an, bis ein
dort eingetragener Prüfer ihn mit seinem Konto auf der Seite des Laufs freigibt. Über die Schnittstelle lässt sich
ein Lauf weiter starten (`workflow_dispatch`), er wartet dann genauso. Auch „Alte
Versionen verbergen“ hängt an der Umgebung, selbst mit „Nur nachsehen“: Sonst ließen sich verborgene Versionen ohne
Freigabe zurückholen. „Marke umsetzen“ hängt ebenfalls daran, obwohl die Regel für Marken im Repository das Umsetzen
seit dem 29.12.2026 ohnehin nicht mehr zulässt. So gilt: Schreibrechte hat nur ein Job, der hinter der Freigabe liegt.
In jedem Ablauf stehen die Rechte am Job, über den Jobs steht `permissions: {}` oder nur Lesen. „Prüfen“ und
„Discord-Meldung“ dürfen auf GitHub nur lesen.

Die Umgebung richtet der Besitzer des Repositorys einmal ein, unter Settings, Environments
(`https://github.com/thedeadflint-cpu/sc-cockpit/settings/environments`):

1. „New environment“, Name `freigabe` (genau so, klein), „Configure environment“.
2. Haken bei „Required reviewers“, das eigene Konto eintragen. „Prevent self-review“ bleibt aus: Sonst kann niemand
   einen Lauf freigeben, den er selbst gestartet hat, und bei einem einzigen Betreuer wäre das jeder Lauf.
3. Haken bei „Allow administrators to bypass configured protection rules“ entfernen. Sonst bietet GitHub neben der
   Freigabe den Knopf „Start all waiting jobs“ an.
4. Unter „Deployment branches and tags“ „Selected branches and tags“ wählen und eine Regel für den Zweig `main`
   anlegen.
5. „Save protection rules“.

Beruft sich ein Ablauf auf eine Umgebung, die es nicht gibt, legt GitHub sie von selbst an, ohne jeden Schutz, und der
Lauf liefe ohne Freigabe durch. Darum ist der erste Schritt aller drei Abläufe `.github/freigabe/pruefen.sh`: Es fragt die
Umgebung ab und bricht ab, wenn unter „Required reviewers“ niemand steht oder die Abfrage scheitert. Im Protokoll
nennt es die Prüfer und, wer den Lauf freigegeben hat. Das Skript wird ohne Netz an einem nachgebauten `gh` erprobt:
`bash .github/freigabe/test_pruefen.sh`. Die Probe sieht auch in den Abläufen nach: Jeder Job mit einem Schreibrecht
hängt an der Umgebung, läuft nur auf `main` und ruft die Prüfung als ersten Befehl auf, über den Jobs steht kein
Schreibrecht, und `version.yml` bescheinigt und prüft, bevor es veröffentlicht. Sie läuft bei jedem Push mit
(`pruefen.yml`). Ein neuer Ablauf mit Schreibrecht ohne Freigabe macht sie rot.

Die Grenze: Wer in das Repository schreiben darf, kann einen Ablauf ändern oder einen eigenen anlegen, der nicht an
der Umgebung hängt. Das Token eines Ablaufs darf Releases anlegen, sobald der Ablauf es verlangt, auch auf einem
anderen Zweig. Die Freigabe verhindert also versehentliche und nicht freigegebene Läufe des vorgesehenen Wegs. Eine
Sperre gegen jeden, der schreiben darf, ist sie nicht. So steht es auch in `SECURITY.md`.

**Herkunftsnachweis.** Nach dem Bau erzeugt `actions/attest` eine Bescheinigung für beide Dateien in `dist/`
(Build Provenance nach SLSA, signiert über Sigstore, abgelegt im Repository unter Actions, „Attestations“). Der Job
braucht dafür die Rechte `id-token: write` und `attestations: write`. Danach prüft der Lauf beide Pakete mit
`gh attestation verify` in der strengen Form aus `SECURITY.md` (nur dieser Ablauf, nur vom Stand `main`), bis zu
viermal im Abstand von 15 Sekunden. Scheitert die Bescheinigung oder die Prüfung, wird nichts veröffentlicht. Wer die
Datei `version.yml` umbenennt, passt den Aufruf im Lauf und in `SECURITY.md` an und sperrt alle Programme ab 5.16.0
von Updates aus (nächster Abschnitt).

Nutzer prüfen ein geladenes Paket so (steht in `SECURITY.md`, `LIESMICH.md` und `README.md`):

```
gh attestation verify SC-Cockpit-<Version>.zip --repo thedeadflint-cpu/sc-cockpit
```

Seit 5.16.0 prüft auch die Update-Funktion die Bescheinigung, mit eigenem Quelltext (nächster Abschnitt). Zu
unveränderlichen Versionen legt GitHub außerdem selbst eine Bescheinigung ab (zu sehen über die Schnittstelle unter
`attestations/sha256:<Prüfsumme>`; das Programm fragt nur nach Herkunftsangaben und sieht sie nicht). Der zugehörige Aufruf `gh release verify-asset` fand sie am 29.12.2026 für
v5.15.0 nicht („no attestations found for tag“, gh 2.89.0): Er sucht nach der Kennung des Commits als SHA-1, und
dieses Repository zählt mit SHA-256. Darum nennt die Anleitung ihn nicht.

Stand 29.12.2026: Die Probe des Skripts und die Prüfung der Abläufe mit `actionlint` sind bestanden. Die Freigabe ist
am echten GitHub erprobt („Alte Versionen verbergen“ mit „Nur nachsehen“: Der Lauf wartete, und das Protokoll nennt
Prüfer und Freigabe). Der Schritt zur Bescheinigung und ihre Nachprüfung laufen mit 5.15.1 zum ersten Mal auf GitHub.

### Prüflauf, feste Commits, Pflichtprüfung

**JavaScript-Prüfungen.** Seit dem 30.12.2026 laufen die Prüfungen, die weder Browser noch Spiel brauchen, bei jedem Push
(`pruefen.yml`) und vor dem Bau jeder Version (`version.yml`) mit: reduzierte Kampfansicht, Schaden am Schiffsbild,
Vorflugcheck, Entwarnung, Reisen zwischen Sternsystemen, Flugschreiber und seine Gegenprobe. Beide Abläufe rufen `bash pruefwerkzeug/regeln.sh` auf, es braucht nur
Node und rund 20 Sekunden. Ein neues Werkzeug ohne Browser gehört dort in die Liste, sonst wird der Lauf rot. Die
Prüfungen mit Browser und nachgebautem Spiel laufen weiter von Hand.

**Feste Commits.** Die Abläufe rufen fremde Bausteine (`actions/checkout`, `actions/setup-go`, `actions/attest`) über die
volle Kennung eines Commits auf, die Version steht als Kommentar dahinter. Eine Marke wie `v7` ließe sich umsetzen, ein
Commit nicht. `.github/dependabot.yml` lässt Dependabot einmal in der Woche nach neuen Versionen sehen und einen Pull
Request öffnen. Zu Bausteinen mit fester Kennung meldet GitHub keine Sicherheitslücken, darum sind diese Pull Requests der
einzige Hinweis auf einen neuen Stand. Der Ablauf für Discord bekommt nur die zwei Geheimnisse, die er nutzt.
`.github/freigabe/test_pruefen.sh` wird rot, wenn ein Baustein an einer Marke hängt oder ein Ablauf alle Geheimnisse
weiterreicht.

**Pflichtprüfung auf `main`.** Ist in der Regel für `main` „Require status checks to pass“ mit der Prüfung `pruefen`
eingeschaltet, nimmt GitHub dort nur noch einen Commit an, dessen Prüflauf schon grün ist. Beim lokalen Zusammenführen
kommt der Merge-Commit deshalb zuerst auf den Arbeitszweig und nach dem grünen Lauf auf `main`:

```
git checkout <Zweig> && git fetch origin main
git checkout -B zusammen origin/main && git merge --no-ff <Zweig>
git push origin zusammen:<Zweig>     # der Prüflauf startet
git push origin zusammen:main        # erst, wenn er grün ist
```

Die Prüfung hängt auch an GitHub und Sigstore (Herkunftsnachweis der neuesten Version, Vertrauensdaten). Fällt einer der
beiden aus, bleibt `main` so lange zu. „Require a pull request“ bleibt aus, sonst ginge dieser Weg nicht.

### Das Programm prüft den Herkunftsnachweis (seit 5.16.0)

Seit 5.16.0 baut die Update-Funktion ein Paket nur ein, wenn sein Herkunftsnachweis gilt (`einbauen` in `update.go`):
nach dem Laden, vor dem Auspacken und vor dem Probelauf. Was Nutzer davon sehen, steht in `LIESMICH.md` unter
„Updates“, was geprüft wird und wo die Grenzen liegen, in `SECURITY.md`.

**Bauweise.**

- `herkunft_laden.go` fragt GitHub nach den Bescheinigungen zur Prüfsumme des geladenen Pakets
  (`/repos/<Repository>/attestations/sha256:<Prüfsumme>?per_page=30&predicate_type=provenance`), ohne Anmeldung und
  ohne Angabe einer Schnittstellenversion: Ohne Angabe antwortet GitHub mit der ältesten Version, die es noch führt,
  eine fest genannte lehnt es nach ihrem Ende ab (410). Bis zur Version 2022-11-28 steht die Bescheinigung in der
  Antwort (`bundle`), ab 2026-03-10 nur noch eine Adresse (`bundle_url`), unter der sie mit Snappy gepackt liegt. Das
  Programm kann beides und bringt dafür einen eigenen Auspacker mit.
- `herkunft.go` prüft ohne Netz und nur mit der Standardbibliothek von Go. Der Kopf der Datei beschreibt jeden
  Schritt und wo die Prüfung strenger ist als die Bibliothek von Sigstore: Form der Bescheinigung (Sigstore-Bündel
  0.3, DSSE, in-toto Statement v1, SLSA Provenance v1), Zertifikat gegen die Ausgabestelle, Eintrag im
  Zertifikatsprotokoll, Eintrag im Transparenzprotokoll (Rekor v1: signierte Zeit und Beleg gegen einen signierten
  Stand des Protokolls), Signatur, Angaben im Zertifikat, Name und Prüfsumme des Pakets.
- `herkunft/trusted_root.json` ist die Kopie der Vertrauensdaten von Sigstore. Sie ist ins Programm eingebettet
  (`lizenzen/SIGSTORE.txt`).
- Die vier Meldungen für Nutzer stehen oben in `herkunft_laden.go`, ihre Übersetzung in
  `quelltext/ui/i18n/en_update.json`. Sie nennen den Grund mit Absicht nicht genauer. Der steht im Protokoll.
- Keine Bibliothek im Programm: `sigstore-go` brächte rund 65 Module und etwa 11 MB mit. Sie steckt nur im
  Prüfwerkzeug `pruefwerkzeug/herkunft-orakel`.

**Was festliegt.** Das Programm nimmt nur an, was genau so signiert ist (`herkunftVorgabe` in `herkunft.go`):

| Angabe im Zertifikat | Wert | folgt aus |
|---|---|---|
| Aussteller der Kennung | `https://token.actions.githubusercontent.com` | GitHub Actions |
| Ablauf, der signiert, und Ablauf, der gestartet wurde | `.github/workflows/version.yml` dieses Repositorys am Stand `refs/heads/main` | Name und Ort der Datei |
| Repository | `https://github.com/thedeadflint-cpu/sc-cockpit`, Nummer `1507864780` | Name und feste Nummer bei GitHub |
| Zweig | `refs/heads/main` | `if:` am Job |
| Rechner | `github-hosted` | `runs-on: ubuntu-latest` |
| Umgebung | `freigabe` | `environment:` am Job |

Andere Angaben im Zertifikat zählen nicht. Lesbar sein müssen die Angaben, die die Ausgabestelle (Fulcio) am
29.12.2026 kannte (Nummern 8 bis 24, `fulcioBekannt` in `herkunft.go`). Was sie später dazuschreibt, übergeht das
Programm, gleich in welcher Form: So sperrt eine neue Angabe ältere Programme nicht aus.

Diese Angaben stecken in jedem Programm ab 5.16.0 und lassen sich dort nicht mehr ändern. Wer den Ablauf umbenennt,
das Bescheinigen in einen anderen Ablauf oder einen Job ohne die Umgebung verlegt, die Umgebung umbenennt, auf
eigene Rechner wechselt oder das Repository umbenennt, überträgt oder neu anlegt, sperrt alle diese Programme vom
Update per Klick aus: Sie melden „ließ sich nicht bestätigen“ und brauchen einmal den Weg von Hand. Der Test
`TestHerkunftFestgelegt` hält die Vorgabe und `version.yml` zusammen und wird sonst rot. Wer das Repository unter
eigenem Namen weiterführt und eigene Versionen herausgibt, setzt `updateRepo` (`update.go`) und die Vorgabe auf sich.

**Vertrauensdaten auffrischen.** Der Schritt „Vertrauensdaten für den Herkunftsnachweis sind auf dem Stand von
Sigstore“ in `pruefen.yml` wird rot, sobald Sigstore seine Daten ändert, und nennt, was neu ist oder wegfällt
(`.github/herkunft/wurzel_pruefen.py`). Dann:

1. Die neue Datei holen: `targets/trusted_root.json` aus https://github.com/sigstore/root-signing. Mit einer zweiten
   Quelle vergleichen, die die Signaturen von Sigstore prüft: Die erste Zeile von `gh attestation trusted-root` muss
   denselben Inhalt haben.
2. Ansehen, was sich geändert hat. Ein Schlüssel mit Enddatum oder ein neuer Eintrag ist der übliche Fall. Fehlt
   plötzlich der Schlüssel von `rekor.sigstore.dev` oder die Ausgabestelle, erst klären, warum.
3. `quelltext/bridge/herkunft/trusted_root.json` unverändert ersetzen. Die Prüfsumme in `wurzelSumme`
   (`herkunft_test.go`) und in `lizenzen/SIGSTORE.txt` eintragen, dort auch das Datum. Zählt `TestHerkunftWurzel`
   andere Protokolle oder Stellen als bisher, die Zahlen dort anpassen.
4. `go test ./...` und die Gegenprobe (unten). `TestHerkunftEcht` muss weiter bestehen: Dann gilt der echte Nachweis
   von 5.15.1 auch mit den neuen Daten.
5. Bald veröffentlichen. Die neue Kopie hilft nur Programmen, die sie schon haben, wenn die erste Bescheinigung mit
   einem neuen Schlüssel entsteht. Wie viel Zeit dazwischen liegt, bestimmt Sigstore.

**Tests.** In `quelltext/bridge`: `herkunft_test.go` (der echte Nachweis von 5.15.1 und seine Verfälschungen, dazu
eine nachgebaute Ausgabestelle mit eigenen Protokollen für alles, was sich am echten Nachweis nicht stellen lässt)
und `herkunft_laden_test.go` (Antworten von GitHub, Auspacker, Aufruf `-herkunft`, Einbau in das Update). Die
Testdaten liegen in `testdata/herkunft`. Die Gegenprobe legt dieselben Fälle der Bibliothek `sigstore-go` vor und
scheitert, wenn das Programm etwas annimmt, das sie ablehnt:

```
(cd pruefwerkzeug/herkunft-orakel && go build -o /tmp/herkunft-orakel .)
cd quelltext/bridge && SCC_ORAKEL=/tmp/herkunft-orakel go test -count=1 -run '^TestHerkunftOrakel$' -v .
```

Ohne `SCC_ORAKEL` überspringt sich der Test. Das Orakel ist ein eigenes Go-Modul und lädt beim Bauen die Bibliothek
(rund 65 Module). Es gehört nicht zum Programm und steht in keinem Paket.

**Von Hand prüfen.** `sc-cockpit -herkunft <Paketdatei>` prüft eine Datei, wie es das Update täte, und endet mit 0
(bestätigt), 1 (nicht bestätigt) oder 2 (nicht prüfbar, etwa weil sich etwas nicht laden ließ). Mit
`-nachweis <Datei>` kommt die Antwort von GitHub aus einer Datei. Unter Windows zeigt das Programm dabei nichts an
(es hat keine Konsole), nur das Ende zählt.

**Abläufe.** `pruefen.yml` hat dafür vier Schritte: die Proben der drei Skripte in `.github/herkunft`, die
Gegenprobe mit der Bibliothek, das Programm von diesem Stand gegen die Pakete der neuesten veröffentlichten Version
am echten GitHub (`programm_prueft.sh --neueste`: mit der Bescheinigung in der Antwort, von der genannten Adresse und
ohne Anmeldung, dazu ein verändertes Paket, das abgelehnt werden muss) und der Vergleich der Vertrauensdaten.
`version.yml` ruft nach dem Bescheinigen und vor dem Veröffentlichen zwei Skripte auf:

- `programm_prueft.sh --mild`: Das Programm aus dem neuen Paket prüft beide neuen Pakete.
- `vorversion_prueft.sh`: Das Programm aus der bisher neuesten Version prüft sie auch. Vorher bestätigt das neue
  Programm deren Herkunft, sonst wird ihr Programm nicht ausgeführt. Eine veröffentlichte Version vor 5.16.0
  prüft noch nichts, dann entfällt die Frage.

Lehnt eines der beiden Programme ab, wird nichts veröffentlicht. So fällt vor dem Veröffentlichen auf, was sonst
erst die Nutzer merken: eine Version, die sich nicht per Klick einbauen lässt.

**Wenn „Update-Funktion erkennt den Nachweis an“ scheitert.** Es ist dann nichts veröffentlicht, und ein neuer Lauf
braucht eine neue Freigabe. Das Protokoll des Schritts nennt den Grund, den das Programm gefunden hat.

- Der Ablauf oder die Umgebung wurde geändert: zurücknehmen (siehe „Was festliegt“).
- `actions/attest` stellt in einer neuen Fassung etwas aus, das das Programm nicht kennt, etwa einen Eintrag im
  Nachfolger des Transparenzprotokolls (Rekor v2). Dann den Schritt in `version.yml` auf den Stand festlegen, der
  5.15.1 bescheinigt hat: `uses: actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6`. Die Prüfung in einer
  späteren Version erweitern, und die Festlegung erst lösen, wenn diese Version verbreitet ist.
- Sigstore signiert mit einem Schlüssel, den die Kopie nicht kennt: Vertrauensdaten auffrischen. Das hilft dem neuen
  Programm, nicht den Programmen bei den Nutzern.
- Nur die bisher neueste Version lehnt ab, und es geht nicht anders: die Nummer der neuen Version in
  `.github/herkunft/bruch` eintragen. Dann veröffentlicht der Lauf trotzdem und warnt. In die Änderungsliste und
  nach „Updates“ in den Anleitungen gehört, dass ältere Versionen die neue einmal von Hand laden müssen. Der Eintrag
  gilt nur für diese eine Nummer, und die Probe duldet dort keine andere.

**Offen.** Das Programm kennt nur Rekor v1 und liest keine Zeitstempel eines Zeitstempeldienstes. Die
Vertrauensdaten nennen den Nachfolger (Rekor v2) schon, GitHub nutzte ihn am 29.12.2026 für seine Bescheinigungen
noch nicht. Bevor GitHub umstellt, braucht die Prüfung beides, und die Version damit muss vorher verbreitet sein.
Die Vertrauensdaten selbst über TUF nachzuladen, wie es `gh` tut, wäre der Weg, alte Programme gegen neue Schlüssel
zu wappnen. Das ist nicht gebaut: Es bräuchte weiteren Quelltext für TUF und eine Verbindung zu einem weiteren
Server.

Stand 29.12.2026: Tests und Gegenprobe bestehen (114 Fälle, 112 davon gingen auch an die Bibliothek, in 27 ist das
Programm strenger, in keinem nachgiebiger). Ein echtes Update von einem Programm dieses Stands auf die veröffentlichte
5.15.1 lief unter Linux und mit dem Windows-Programm unter Wine, dazu gefälschte Pakete und gestörte Dienste an einem
nachgebauten GitHub. Was offen blieb, steht in `LIESMICH.md` unter „Stand der Prüfung“.

### Marke umsetzen

Pull Requests werden lokal mit git zusammengeführt, nicht über den Knopf auf GitHub: Der Knopf trägt die echte
E-Mail-Adresse des Kontos in den Merge ein, solange dort „Keep my email addresses private“ aus ist. Passiert es doch und
wird `main` danach durch einen inhaltsgleichen Commit ersetzt, zeigt die Marke einer inzwischen veröffentlichten Version
weiter auf den ersetzten Commit. So war es bei `v5.9.0`.

Dafür gibt es unter Actions „Marke umsetzen“ (`.github/workflows/marke-umsetzen.yml`, Skript
`.github/marke/umsetzen.sh`), von Hand auf `main` zu starten. Der Lauf wartet auf die Freigabe („Review deployments“,
„Approve and deploy“). Ohne Angabe sieht es alle Versionsmarken durch; mit „Nur
nachsehen“ ändert es nichts und sagt, was geschähe. Eine Marke, deren Commit auf `main` liegt, bleibt. Sonst sucht es auf
`main` den Commit mit genau demselben Inhalt, bei mehreren den mit denselben Eltern, und setzt die Marke dorthin. Findet
es keinen oder bleibt es mehrdeutig, ändert es nichts und endet mit einem Fehler. Das Release und seine Pakete bleiben,
wie sie sind: Sie hängen am Namen der Marke, und die Update-Funktion fragt nur nach dem neuesten Release.

Das Skript wird ohne Netz an einem nachgebauten Repository erprobt: `bash .github/marke/test_umsetzen.sh`. Die Probe
läuft bei jedem Push mit (`pruefen.yml`).

### Alte Versionen verbergen

Unter Actions gibt es „Alte Versionen verbergen“ (`.github/workflows/versionen-verbergen.yml`, Skript
`.github/versionen/verbergen.sh`), von Hand auf `main` zu starten. Wie „Version veröffentlichen“ wartet der Lauf auf
die Freigabe („Review deployments“, „Approve and deploy“). Es stellt alle veröffentlichten Versionen außer der
neuesten auf Entwurf zurück. Ihre Texte und Pakete sieht dann nur noch, wer ins Repository schreiben darf. Wer einem
alten Link folgt, etwa aus einer Meldung in Discord, sieht dort nur noch die Marke mit den zwei Quelltext-Archiven; die
Pakete melden „nicht gefunden“. Öffentlich bleiben die Marken mit ihrem Quelltext und der ganze Verlauf. Die neueste
Version bleibt immer stehen, denn nur nach ihr fragt die Update-Funktion.

Mit „Nur nachsehen“ ändert es nichts und sagt, was geschähe. Die Aktion „zurueckholen“ macht verborgene Versionen
wieder öffentlich, alle oder die eine im Feld „version“. Sie erklärt dabei keine zur neuesten und löst keine Meldung in
Discord aus. Von Hand über „Publish release“ zurückgeholt, schlüge GitHub die alte Version als neueste vor und Discord
meldete sie noch einmal.

Verbergen lassen sich nur die Versionen bis 5.14.1. Seit im Repository „Immutable releases“ eingeschaltet ist, also ab
5.14.2, ist jede neue Version unveränderlich: Pakete und Marke sind gegen Austausch geschützt, darauf stützt sich die
Update-Funktion, und GitHub lehnt es ab, eine solche Version auf Entwurf zurückzustellen (Antwort 422). Das Skript
übergeht diese Versionen und nennt sie. Verlangt man eine ausdrücklich, endet es mit einem Fehler. Unzugänglich macht sie
nur das Löschen von Hand unter Releases, und das ist endgültig. Auch „zurueckholen“ ist seitdem endgültig: Eine
zurückgeholte Version wird beim Veröffentlichen unveränderlich und lässt sich nicht wieder verbergen. Das Skript warnt
davor. Wer den Schutz in den Einstellungen wieder abschaltet, ändert daran nichts: Was unveränderlich ist, bleibt es.

Das Skript wird ohne Netz an einem nachgebauten `gh` erprobt: `bash .github/versionen/test_verbergen.sh`. Die Probe
läuft bei jedem Push mit (`pruefen.yml`).

## Frühere Stände

| Version | Commit |
|---|---|
| 5.2.0 | cf900e0 |
| 5.2.1 | 9da4ca9 |
| 5.3.0 Windows | 1946c96 |
| 5.3.0 Linux | 2ae30d8 |

## Nie einchecken

`sc-cockpit.json` (Passphrase, Netzschlüssel, Discord-Zugang), `discord-token.json`, `profile.json`, `handel.json`, `inventar.json`, Protokolle und echte `Game.log`-Dateien.
Das gilt auch seit 5.15.0, obwohl die Zugangsdaten darin verschlüsselt stehen: Der Schutz hat Grenzen, siehe `SECURITY.md`.
Die üblichen Namen sperrt `.gitignore`, auch die Zwischendateien `sc-cockpit.json.neu` und `discord-token.json.neu`.
Die Passphrase im Prüfwerkzeug gehört zum nachgebauten Spiel.
