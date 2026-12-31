# Stabilität prüfen

English: [`README.md`](README.md) (kürzer gefasst)

Seit 5.4 sichert SC Cockpit für lange Sitzungen einiges zu. `stabil.py` prüft das an jeder Ansicht, ohne ihren Aufbau
zu kennen. Gedacht für jede Änderung am Datenstrom, am Trading und für jede neue Ansicht.

    python3 pruefwerkzeug/stabil/stabil.py

Der Aufruf baut das Programm aus `quelltext/bridge`, startet das nachgebaute Spiel und SC Cockpit in einem eigenen
Ordner mit freien Ports und räumt danach auf. Mehrere Läufe können nebeneinander laufen, feste Pfade gibt es nicht.
Ein Lauf dauert gut drei Minuten. Am Ende steht `… bestanden, … fehlgeschlagen`, der Rückgabewert ist dann 0 oder 1.

| Schalter | Wirkung |
|---|---|
| `--teil sprung,handel,last,geraete` | nur einzelne Teile |
| `--ansicht NAME` oder `NAME=/adresse` | nur diese Ansichten, mehrfach möglich. Ohne Angabe: `klassik` und `leitstand` (die MFD-Ansicht gibt es seit 5.9.1 nicht mehr). Eine Adresse, die das Programm nicht kennt, wird übersprungen |
| `--programm PFAD` | ein fertiges Programm prüfen, etwa eine ältere Version zum Vergleich |
| `--bilder ORDNER` | Bildschirmfotos jeder Station ablegen |

Gebraucht werden Go, Python 3 mit `playwright`, `grpcio`, `grpcio-tools`, `protobuf` und `Pillow`, dazu Google Chrome
(`/usr/bin/google-chrome`, sonst die Umgebungsvariable `CHROME`). Für den Teil Trading holt das Programm einmal Preise
von UEX und wartet darauf bis zu 150 Sekunden. Ohne Internet, oder wenn UEX länger braucht, meldet die Prüfung das und
prüft die Routen nicht mit.

Daneben liegt seit 5.15.2 `warnung.py` für Raketenwarnung, Waffensumme und alte Daten, auf demselben Unterbau:

    python3 pruefwerkzeug/stabil/warnung.py [--programm PFAD] [--bilder ORDNER] [--sprache de,en]

Es prüft in Klassik, Leitstand und Typ-79-C, je Sprache mit einem eigenen Stand: Die Summe im Fenster „Waffen“ zählt
alle gemeldeten Waffen, bei einer Aufschaltung heißt der Rat „bereithalten“ und erst im Anflug „auswerfen“, und
schweigt das Spiel mitten in einer Warnung, endet der Warnton nach drei Sekunden und die Warnung nach zehn, der
Hinweis nennt das Alter der letzten Daten, und danach beginnt die Warnung von vorn. Seit 5.17.0 dazu: Solange das
Spiel schweigt, sagt der Raketenwarner von Typ-79-C „Keine Daten“, und „Keine Bedrohung“ steht erst wieder da, wenn
das Spiel keine Rakete mehr meldet. 27 Punkte je Sprache, ein Lauf dauert rund zwei Minuten.

Seit 5.21.3 prüft `update.py` in allen drei Ansichten den Knopf „Update 5.x.y“ und den Knopf „Messprotokoll speichern“:

    python3 pruefwerkzeug/stabil/update.py [--bilder ORDNER] [--sprache de,en] [--ansicht klassik,leitstand,typ79c]

Es baut das Programm mit einem nachgebauten GitHub als Bezugsquelle, das echte fragt es nie. 51 Punkte je Sprache, je
Sprache gut anderthalb Minuten. Typ-79-C malt sein Feld auf den Schirm: Dort sucht die Prüfung es mit dem Zeiger. Wie es
aussieht, zeigen die Bilder (`--bilder`).

## Was geprüft wird

**Sprung.** Das Schiff ist im Quantumsprung.

- Das Messprotokoll lässt sich im Menü jeder Ansicht einschalten, und jede Ansicht meldet sich dort unter eigenem Namen.
- Das Spiel antwortet 18 Sekunden auf nichts. Die Anzeige bleibt stehen und wird nicht abgedunkelt, die Ankunftszeit
  zählt weiter, die Ansicht sagt, dass das Spiel schweigt, und das Programm meldet durchgehend „verbunden“.
  Danach ist die Anzeige sofort wieder aktuell und der Hinweis wieder weg.
- Die Seite selbst hängt 12 Sekunden. Danach wertet sie nur den neuesten Stand aus und holt nichts Altes nach.
  Das Messprotokoll hat den Hänger bemerkt.
- Das Messprotokoll zählt, wie lange die Seite sichtbar war: Gilt sie drei Sekunden lang als verdeckt, meldet sie
  drei Sekunden weniger. Der Test-Browser verdeckt keine Seite, darum gibt die Prüfung `document.hidden` vor.
- Eine verdeckte Seite, die fünf Sekunden stillsteht und sichtbar ist, bevor ihr nächster Messschritt läuft, hat
  geschlafen und nicht gehangen (seit 5.14.1): So wacht ein Fenster auf, das der Browser eingefroren hatte. Die
  Meldung nennt keinen Hänger und fünf Sekunden Schlaf.
- In der Datei des Messprotokolls stehen Takt, Schweigen und Anzeigen, aber weder Name, Passphrase, Ort, Server
  noch Kontostand. Jede Zeile einer Anzeige nennt Fenstergröße, Sichtbarkeit, Fokus und die Güte-Einstellungen der
  Ansicht (seit 5.14.0), eine Ansicht der Version 2 dazu die gerechneten Bilder. Das Fenster im Vordergrund steht nur
  als „spiel“, „cockpit“ oder „anderes“ darin, oder gar nicht.

**Trading.** Standort, Routen, Schiff und Kassenbuch bleiben im Hauptmenü, nach der Rückkehr ohne gemeldeten Ort, nach
einem Absturz des Spiels und nach einem Neustart des Programms ohne Spiel. Der Reiter Trading bleibt dabei lesbar und
nennt den Ort als „Zuletzt“. Vor dem ersten Schreiben entsteht `handel.json.sicherung`, und ein beschädigtes Kassenbuch
wird aus ihr gelesen.

**Last.** Im Quantumsprung braucht keine Ansicht mehr als das 1,5-Fache der klassischen Ansicht im Flug. In 5.3 lag die
klassische Ansicht im Sprung beim 2,5-Fachen, das war dort die größte Last.

**Mehrere Geräte.** Mehrere Geräte im selben Profil öffnen je eine andere Ansicht über deren feste Adresse (`/klassik`,
`/leitstand`). Dass eine Seite einmal neu lädt, wenn ein anderes Gerät ihr Profil ändert, ist gewollt. Danach
darf 10 Sekunden lang keine Seite mehr neu laden und niemand das Profil schreiben, und alle zeigen laufend Daten.
Schreibt jede feste Adresse ihre Ansicht beim Laden ins Profil, laden sich die Seiten sonst gegenseitig endlos neu.

Seit 5.14.1 sind es 65 Punkte (5.14.0: fünf zum Messprotokoll kamen dazu, 5.14.1: der Schlaf einer verdeckten Seite je Ansicht). Gegenprobe vom 23.12.2026: 5.4.0 besteht alle 58 Punkte, 5.3 fällt in den Teilen Sprung, Trading und Last durch
(20, 11 und 1 Fehler).

## Wie gemessen wird

Die Prüfung setzt vor den Code jeder Seite eine Sonde. Sie zählt die Datenpakete, die die Seite auswertet, und merkt
sich Alter und Ankunftszeit des letzten. Dazu liest die Prüfung den sichtbaren Text und misst die Helligkeit des Bildes.

- **Ankunftszeit:** Im sichtbaren Text muss eine Zeit wie `2:54` stehen, die auf 2,5 Sekunden zur erwarteten passt.
- **Nichts nachgeholt:** In den zwei Sekunden nach dem Hänger wertet die Seite nicht mehr Pakete aus als sonst und
  höchstens zwei, die älter als zwei Sekunden sind. Eines kann beim Beginn des Hängers schon zum Zeichnen vorgemerkt
  gewesen sein. 5.3 holte über hundert nach.
- **Abgedunkelt:** Das Bild ist dunkler als 75 % des Bildes davor, oder die Schrift der Routen ist es.
- **Die Ansicht sagt es:** Nach 6 Sekunden Schweigen steht im sichtbaren Text ein Hinweis wie „Spiel stumm“ oder
  „Keine Daten“ (Muster `SAGT_ES` in `stabil.py`), der vorher nicht dastand.
- **Knöpfe:** Menü und Reiter findet die Prüfung über ihren Text („Menü“, „Optionen“, „Einstellungen“, „Trading“,
  „Messprotokoll“).

Passt das bei einer Ansicht nicht, steht in `stabil.py` die Tabelle `EIGENHEITEN`: je Ansicht ein Selektor für `menue`
und `trading`, ein JS-Ausdruck für `eta` und einer für `start`, der nach jedem Laden einmal läuft (etwa um eine Auswahl
beim ersten Start zu schließen). Jede Ansicht läuft mit einem eigenen Profil (Cookie `scp`), damit sie einander nicht
umstellen. Mehr als drei Ansichten zugleich teilen sich deshalb Profile.

Die klassische Ansicht muss sich im Messprotokoll als `klassik` melden. So fällt auf, wenn eine
Adresse einmal eine andere Ansicht zeigt als gedacht.

## Eine neue Ansicht

Sie besteht die Prüfung, wenn sie sich an das hält, was die beiden vorhandenen tun (`ui/src/core.js` und
`ui/klassik/klassik.html`, jeweils bei `STROM.oeffne`):

1. Datenstrom nur über `STROM.oeffne(adresse, {s, a, g, e, u, d, f, weg})` aus `ui/gemeinsam.js`, kein eigenes
   `EventSource`. Alle Handler angeben.
2. Im Handler `f` zuerst `RESTZEIT.neu(f)`. Im Sekundentakt: Steht der Zustand auf „connected“ und ist
   `RESTZEIT.stumm()` größer als 2,5, schweigt das Spiel. Dann `RESTZEIT.weiter(letztesPaket)`, neu zeichnen und es
   sagen. Nichts abdunkeln.
3. `MESS.ansicht` setzen und Fehler beim Zeichnen an `MESS.fehler(e)` geben.
4. Im Menü am PC den Schalter „Messprotokoll“ (`/api/einstellungen`, Feld `messen`) und den Download `/api/messung`.
5. Trading ohne laufendes Spiel sichtbar lassen.
6. Im Quantumsprung nichts dauernd bewegen, solange der Nutzer es nicht ausdrücklich einschaltet.

Dass keine Ansicht einen eigenen Datenstrom öffnet und jede `RESTZEIT.neu`, `RESTZEIT.weiter` und `MESS.ansicht`
benutzt, prüft zusätzlich `TestAnsichtenNutzenGemeinsamenStrom` in `quelltext/bridge/stabil_test.go` bei jedem Push.
Ob es auch wirkt, zeigt nur `stabil.py`.

## Dateien

| Datei | Zweck |
|---|---|
| `stabil.py` | die Prüfung |
| `aufbau.py` | startet Spiel und Programm in einem eigenen Ordner, auch für eigene Skripte: `with Stand() as s: s.spiel_start(); s.programm_start(); s.spiel(qt="TRAVELING")`. Die drei Profile sind dabei leer wie nach einer neuen Installation; `Stand(profil=GEWOHNT)` beginnt mit ausgeschalteter reduzierter Kampfansicht (seit 5.19.0 ab Werk an), für Werkzeuge, die in Kampf oder Turret die gewohnte Fassung prüfen |
| `../home/claude/testing/mock_game3.py` | das nachgebaute Spiel. Für diese Prüfung neu: `stall` (Sekunden ohne Daten), `ganz` (das Spiel antwortet solange auf nichts), `gs` (Zustand des Spiels, etwa `FRONT_END`), `loc: []` (kein Ort), dazu `MOCK_PORT` und `MOCK_CTL` in der Umgebung |

Nicht geprüft wird hier: echtes Windows, echtes Spiel, eine Grafikkarte und ein Lauf über Stunden. Dafür gibt es das
Messprotokoll.
