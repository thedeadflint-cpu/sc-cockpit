# SC Cockpit: Änderungen / Changes

Ab 5.14.3 steht jede Version auf Deutsch und auf Englisch da. Die älteren Abschnitte gibt es nur auf Deutsch.

From 5.14.3 on, every version is described in German and in English. Earlier sections are in German only; `README.md`
summarises them in English under “New in …”.

## 5.23.0 (01.01.2027), gegenüber 5.22.1 / compared with 5.22.1

### Deutsch

SC Cockpit erkennt, wenn du von einem Sternsystem in ein anderes reist, und im Sprungtunnel dreht sich das Bild.

#### Neu

- Nach dem Flug durch einen Sprungpunkt melden alle drei Ansichten die Ankunft, zum Beispiel „Nyx → Pyro“, und wie
  lange du im Sprungtunnel warst. Auch den Einflug und einen gescheiterten Durchflug melden sie.
- Im Tunnel steht dort, wo sonst der Quantensprung steht, „Im Sprungtunnel“ und wann du etwa herauskommst.
- Die Animation dreht sich im Tunnel wie ein Wurmloch: in Typ-79-C auf dem Blatt „Quantum“, in Klassik mit den
  Sternstreifen der Stufe „Voll“. Der Leitstand hat keine Quantum-Animation und zeigt den Tunnel als Text.
- Der Flugschreiber hält Einflug, Systemwechsel und gescheiterten Durchflug fest.
- Der Schalter steht unter Optionen, Hinweise: „Hinweis beim Wechsel des Sternsystems“, ab Werk an. Ansehen kannst du
  alles in der Demo, unter Vorführen mit „Sprungtunnel“.

#### Behoben

- Im Sprungtunnel meldet das Spiel rund 204 G, die niemand spürt. Sie verfälschen nicht mehr G-Anzeige, Spitzenwert
  und G-Kurve des Flugschreibers.

#### Gut zu wissen

- Das Spiel meldet den Tunnel nicht. SC Cockpit erkennt ihn am Sprung der G-Last, am stehenden Tempo und am sinkenden
  Quantentreibstoff. Die Restzeit ist geschätzt, nach rund 92 Sekunden je Durchflug.
- Diese Werte stammen aus Messungen anderer Projekte. Geprüft ist das mit Beispieldaten, noch nicht mit dem echten
  Spiel. Den Wechsel selbst liest SC Cockpit aus dem Ort, den das Spiel meldet.

### English

SC Cockpit notices when you travel from one star system to another, and in the jump tunnel the picture spins.

#### New

- After flying through a jump point all three views report your arrival, for example “Nyx → Pyro”, and how long you
  were in the jump tunnel. They also report entering the tunnel and a failed transit.
- While you are in the tunnel, the place that usually shows quantum travel says “In the jump tunnel” and when you will
  come out, roughly.
- The animation spins in the tunnel like a wormhole: in Typ-79-C on the sheet “Quantum”, in Classic with the star
  streaks of the level “Full”. Leitstand has no quantum animation and shows the tunnel as text.
- The flight recorder notes entering the tunnel, the change of system and a failed transit.
- The switch is under Options, Notices: “Notice when the star system changes”, on by default. To see it all, use “Jump
  tunnel” among the showcases of the demo.

#### Fixed

- In the jump tunnel the game reports about 204 g that nobody feels. This no longer distorts the g display, the peak
  value and the g curve of the flight recorder.

#### Good to know

- The game does not report the tunnel. SC Cockpit recognizes it by the jump in g-load, the frozen speed and the falling
  quantum fuel. The remaining time is estimated, based on about 92 seconds per transit.
- These values come from measurements by other projects. This was tested with sample data, not yet with the real game.
  The change of system itself is read from the location the game reports.

## 5.22.1 (01.01.2027), gegenüber 5.22.0 / compared with 5.22.0

### Deutsch

Der Quantensprung in Typ-79-C ist ruhiger.

#### Geändert

- Auf dem Blatt „Quantum“ ziehen statt langer, heller Strahlen feine, kurze Sternstreifen vorbei. Zur Mitte hin werden
  sie zu Punkten, nur einzelne leuchten hell auf, und alle laufen etwa halb so schnell wie bisher.
- In der Mitte steht nur noch die Zielmarke, darunter Ziel und Reststrecke. Die drei Kreise und das Schild „Im Sprung“
  sind weg, den Zustand des Antriebs nennt weiter das Feld darunter.

#### Behoben

- Die Streifen schauten zwischen und unter den vier Kästen mit Ankunft, Antrieb, Spule und Eichung hervor. Sie enden
  jetzt darüber.

#### Gut zu wissen

- Klassik und Leitstand sind unverändert. Geprüft ist das mit Beispieldaten, noch nicht mit dem echten Spiel.

### English

Quantum travel in Typ-79-C is calmer.

#### Changed

- On the sheet “Quantum” fine, short star streaks now pass by instead of long, bright rays. Toward the center they
  shrink to dots, only a few light up brightly, and all of them move at about half the previous speed.
- The center shows only the target marker, with destination and remaining distance below it. The three circles and the
  sign “In quantum” are gone; the field below still names the state of the drive.

#### Fixed

- The streaks showed between and below the four boxes with arrival, drive, spool and calibration. They now end above
  them.

#### Good to know

- Classic and Leitstand are unchanged. This was tested with sample data, not yet with the real game.

## 5.22.0 (01.01.2027), gegenüber 5.21.3 / compared with 5.21.3

### Deutsch

Ein Farbschema nach dem Cockpit der Hornet, und eine Meldung, wenn eine Störung vorbei ist.

#### Neu

- Typ-79-C hat ein zwölftes Farbschema: „Hornet“. Die Farbtöne sind am Cockpit der F7A Hornet Mk II gemessen: helles
  Mint für Werte, Schrift und Rahmen, Stahlblau für Beschriftung und feine Linien, ein blaugraues Leuchten des
  Schirms. Du findest es unter Optionen, Darstellung. Türkis bleibt die Farbe ab Werk.
- Nach einer roten Störung sagen jetzt alle drei Ansichten, wenn sie vorbei ist: „Störung behoben: Schildgeneratoren“.
  Die Meldung kommt, sobald das Spiel drei Sekunden lang keine Störung mehr meldet und die Anlage läuft. Bleibt ein
  gelber Hinweis stehen, sagt sie das dazu. Der Schalter steht unter Optionen, Hinweise: „Entwarnung, wenn eine
  Störung behoben ist“, ab Werk an.

#### Behoben

- „Störung: Schildgeneratoren“ kam oft beim Einschalten, obwohl nichts fehlte. Das Schild läuft fünf bis sieben Sekunden
  lang rot an, auch Triebwerke und Waffen blitzen kurz rot auf. Eine Anlage, die gerade einschaltet, gilt jetzt als
  „aus“, in allen drei Ansichten und im Flugschreiber. Bleibt sie fünfzehn Sekunden rot oder gab es gerade einen
  Treffer, kommt die Störung wie gewohnt.
- Der Flugschreiber meldet im NAV-Modus nicht mehr „Waffen: 6 von 6 nicht bereit“.

#### Gut zu wissen

- Abgeschaltet heißt nicht behoben: Dann wartet die Meldung, bis die Anlage wieder läuft. Flackert eine Leuchte, muss
  sie beim zweiten Mal zwanzig Sekunden ruhig bleiben.
- Geprüft ist das mit Beispieldaten und Zeiten aus einer echten Aufzeichnung, noch nicht mit dem echten Spiel.

### English

A color scheme modeled on the Hornet's cockpit, and a message when a fault is over.

#### New

- Typ-79-C has a twelfth color scheme: “Hornet”. Its hues were measured in the cockpit of the F7A Hornet Mk II: light
  mint for values, lettering and frames, steel blue for labels and fine lines, a blue-gray glow of the screen. You find
  it under Options, Appearance. Turquoise stays the default.
- After a red fault all three views now tell you when it is over: “Fault cleared: Shield generators”. The message
  comes once the game has reported no fault for three seconds and the system is running. If a yellow notice remains,
  it says so. The switch is under Options, Notices: “All-clear when a fault is fixed”, on by default.

#### Fixed

- “Fault: Shield generators” often appeared when switching on although nothing was wrong. The shield lights up red for
  five to seven seconds while starting, and thrusters and weapons flash red briefly as well. A system that is just
  starting now counts as “off”, in all three views and in the flight recorder. If it stays red for fifteen seconds or
  there was a hit just before, the fault is reported as usual.
- The flight recorder no longer reports “Weapons: 6 of 6 not ready” in NAV mode.

#### Good to know

- Switched off does not mean fixed: the message then waits until the system is running again. If a light flickers, it
  has to stay quiet for twenty seconds the second time.
- This was tested with sample data and timings from a real recording, not yet with the real game.

## 5.21.3 (31.12.2026), gegenüber 5.21.2 / compared with 5.21.2

### Deutsch

Ein kleines Update nach Rückmeldungen aus dem Spiel: Eine neue Version ist jetzt nicht mehr zu übersehen.

#### Geändert

- Gibt es eine neue Version, steht in allen drei Ansichten oben ein Knopf mit ihrer Nummer: in Klassik und Leitstand
  neben „Flugschreiber“ und „Optionen“, in Typ-79-C neben der Uhr. Er bleibt, bis du aktualisiert hast, und öffnet die Optionen bei „Updates“. Eingebaut wird weiter nur, wenn du es dort anklickst. Auf
  Tablet und Handy erscheint er nicht.
- Gesucht wird beim Start und danach alle drei Stunden, bisher einmal am Tag. Der Schalter dafür bleibt.
- „Messprotokoll speichern“ ist grau, solange es keine Aufzeichnung gibt. Sonst steht darunter, ob sie läuft oder von
  wann die letzte ist. Speichern geht auch bei ausgeschaltetem Messprotokoll.

#### Behoben

- In Typ-79-C erschien der Hinweis auf ein Update nie.
- Der Flugschreiber meldete eine „Lücke in der Aufzeichnung“, wenn das Spiel beendet war und du danach zum verdeckten
  Cockpit zurückgekehrt bist. Wirkliche Lücken nennt er weiter.
- Im Leitstand waren bei den Lampen „Kühlung“ und „Nähe“ die Punkte über Ü und Ä abgeschnitten.

### English

A small update after feedback from the game: a new version can no longer be missed.

#### Changed

- When a new version is out, all three views show a button with its number at the top: next to “Flight recorder” and
  “Options” in Classic and Leitstand, next to the clock in Typ-79-C. It stays until you have updated and opens the options at “Updates”. Nothing is installed until you click there. Tablets and phones do not
  show it.
- The program checks at startup and then every three hours, previously once a day. The switch for it stays.
- “Save measurement log” is greyed out while there is no recording. Otherwise the line below says whether it is running
  or when the last one was made. Saving also works while the measurement log is switched off.

#### Fixed

- In Typ-79-C the notice about an update never appeared.
- The flight recorder reported a “Gap in the recording” when the game had been closed and you then came back to the
  covered cockpit. Real gaps are still listed.
- In the German Leitstand, the dots of Ü and Ä were cut off on the lamps “Kühlung” and “Nähe”.

## 5.21.2 (30.12.2026), gegenüber 5.21.1 / compared with 5.21.1

### Deutsch

In einer Runde mit dem echten Spiel kamen immer wieder Meldungen über ein gestörtes Radar, obwohl am Schiff alles
ging. Die Leuchte RADR heißt sehr wahrscheinlich etwas anderes: Ein fremdes Radar hat dich erfasst.

#### Geändert

- Die Leuchte RADR heißt in allen drei Ansichten „Radar erfasst uns“. Sie zählt nicht mehr als Defekt: nicht am
  Schiffsbild, nicht bei den Anlagen, nicht bei Wartung und Vorflugcheck, nicht im Flugschreiber. Der Hinweis kommt
  höchstens alle 20 Sekunden.
- Der Flugschreiber läuft weiter, wenn das Spiel oder ein anderes Fenster über dem Cockpit liegt. Bisher fehlte diese
  Zeit, und in der Liste stand „Keine Daten für … s“, obwohl das Spiel sendete. Eine Lücke heißt jetzt „Lücke in der
  Aufzeichnung“.
- Das Messprotokoll schreibt jeden Wechsel der Warnleuchten deines Schiffs mit.

#### Gut zu wissen

- Die neue Bedeutung der Leuchte ist mit dem echten Spiel noch nicht belegt. Ein Messprotokoll aus einem Kampf zeigt
  es. Sollte die Leuchte auch ein defektes Radar meinen, stünde dann ebenfalls „Radar erfasst uns“ da.
- Hält der Browser ein verdecktes Fenster ganz an, bleibt eine Lücke in der Aufzeichnung. SC Cockpit bittet ihn, das
  Fenster wach zu lassen. Ob er sich daran hält, ist noch nicht am echten Spiel geprüft.

### English

In a session with the real game, messages about a faulty radar kept appearing although everything on the ship worked.
The light RADR very probably means something else: another radar has locked on to you.

#### Changed

- The light RADR is called “Radar lock on us” in all three views. It no longer counts as a defect: not on the ship
  picture, not among the systems, not in maintenance and pre-flight check, not in the flight recorder. The notice
  appears at most every 20 seconds.
- The flight recorder keeps running when the game or another window lies over the cockpit. Until now that time was
  missing, and the list said “No data for … s” although the game was sending. A gap is now called “Gap in the
  recording”.
- The measurement log records every change of your ship's warning lights.

#### Good to know

- The new meaning of the light is not yet confirmed with the real game. A measurement log from a fight will show it.
  Should the light also mean a defective radar, “Radar lock on us” would appear then as well.
- If the browser stops a covered window completely, a gap remains in the recording. SC Cockpit asks it to keep the
  window awake. Whether it complies has not been checked with the real game yet.

## 5.21.1 (30.12.2026), gegenüber 5.21.0 / compared with 5.21.0

### Deutsch

Der Flugschreiber lief zum ersten Mal mit dem echten Spiel. Beim Ein- und Ausschalten des Schiffs standen dabei
Zeilen in der Liste, hinter denen nichts steckte. Die sind jetzt weg.

#### Behoben

- „Wasserstoff unter 20 %“: Ist das Schiff aus, meldet das Spiel einen fast leeren Tank, gleich was darin ist. Der
  Wert zählt jetzt nur noch, wenn Kraftwerk und Triebwerke laufen und er drei Sekunden lang so niedrig bleibt.
- Vorflugcheck und Nachfrage nach der Landung hatten denselben Fehler: Ist das Schiff aus, steht beim Wasserstoff
  jetzt „unbekannt“ ohne Farbe, und die Nachfrage lässt ihn weg. Auch „Wasserstoff knapp“ in Klassik und Leitstand
  kommt nur noch bei laufendem Schiff.
- „Störung: …“: Beim Hochfahren und beim Umschalten der Energie leuchten Anlagen kurz rot. Eine Störung kommt jetzt
  erst in die Liste, wenn sie fünf Sekunden steht, mit der Uhrzeit ihres Beginns. Nach einem Treffer oder
  Rumpfverlust in den letzten zehn Sekunden kommt sie sofort.
- „Gegenmaßnahmen aufgefüllt“ stand gleich nach dem Einsteigen da. Als Anfangsstand gilt jetzt, was fünf Sekunden
  danach an Bord ist.

#### Gut zu wissen

- Die Warnleuchten in den drei Ansichten zeigen weiter genau das, was das Spiel meldet.
- Mit dem echten Spiel bestätigt: lückenlose Aufzeichnung, Aufnahme bis zum Tod, abgebrochene Quantensprünge. Noch
  nicht gesehen: Treffer im Gefecht. Die neuen Regeln selbst sind an der nachgestellten Aufnahme geprüft.

### English

The flight recorder ran with the real game for the first time. When the ship was switched on and off, the list showed
lines with nothing behind them. They are gone now.

#### Fixed

- “Hydrogen below 20%”: with the ship off, the game reports an almost empty tank, whatever is in it. The value now
  only counts while power plant and engines are running and it stays that low for three seconds.
- Pre-flight check and landing prompt had the same fault: with the ship off, the hydrogen line now says
  “unknown” without a color, and the prompt leaves it out. “Hydrogen low” in Classic and in the Leitstand also only
  appears while the ship is running.
- “Fault: …”: systems briefly light up red while the ship powers up or power is switched. A fault now only enters the
  list once it has stood for five seconds, with the time it began. After a hit or hull loss within the last ten
  seconds it is listed at once.
- “Countermeasures restocked” appeared right after boarding. The starting stock is now what is on board five seconds
  later.

#### Good to know

- The warning lights in the three views still show exactly what the game reports.
- Confirmed with the real game: recording without gaps, the recording up to the death, aborted quantum jumps. Not
  seen yet: hits in combat. The new rules themselves were tested against the re-enacted recording.

## 5.21.0 (30.12.2026), gegenüber 5.20.0 / compared with 5.20.0

### Deutsch

Der Flugschreiber ist jetzt ein eigenes Fenster in allen drei Ansichten: die letzten Minuten deiner eigenen Flugdaten
als Kurven, daneben eine Liste der Ereignisse mit Uhrzeit. Nach einem Tod zeigt er, was davor geschah.

#### Neu

- Fenster „Flugschreiber“: 13 Kurven (Tempo, Boost, G-Last, Höhe, Rumpf, Schild, eigenes Feuer, Waffen bereit,
  Gegenmaßnahmen, Anlagen mit Strom, Gesundheit, Server-FPS, Ping) und eine Ereignisliste, etwa „Rakete im Anflug“,
  „Rumpftreffer: −12 %, Rumpf bei 60 %“, „Quantensprung abgebrochen“. Ein Tipp auf ein Ereignis zeigt die Werte
  dieses Augenblicks.
- Der Knopf steht in jeder Ansicht an derselben Stelle, bei Optionen und Sperre: in Klassik in der Kopfzeile, im
  Leitstand rechts in der Reiterleiste, in Typ-79-C im Fenster „Konto und Netz“. Er zeigt nur an und sendet nichts an
  das Spiel, darum geht er auch mit Sperre.
- Nach dem Tod bleibt der Stand bis zum Tod als eigene Aufnahme liegen, und das Fenster blendet sich nach der
  Todesszene von selbst damit ein. Abschalten: „Nach dem Tod einblenden“ im Fenster oder in den Optionen. Dann
  erinnert nur eine Marke am Knopf.
- Dauer wählbar: Optionen, „Flugschreiber“: 1, 5 oder 10 Minuten (ab Werk 5).
- Speichern: „Bericht speichern“ legt eine HTML-Datei mit Kurven, Ereignissen und Messwerten ab, „Bild speichern“
  ein PNG, beides über den Download des Browsers. Der Name deiner Figur steht nicht darin.
- Die Aufzeichnung übersteht das Neuladen und den Wechsel der Ansicht.

#### Geändert

- Der kleine Flugschreiber in Klassik und im Leitstand zeigt jetzt die ganze gewählte Dauer. Bisher stand „letzte 5
  Minuten“ darüber, gezeichnet waren aber nur die letzten zwei. Ein Tipp darauf öffnet das große Fenster.

#### Gut zu wissen

- Aufgezeichnet wird nur, was das Spiel über dein eigenes Schiff und deine eigene Figur meldet. Die Aufzeichnung
  bleibt im Browser auf deinem Gerät, endet mit dem Schließen des Tabs und lässt sich in den Optionen sofort leeren.
  Das Programm speichert nichts davon, und nichts davon geht ins Netz. Gespeicherte Dateien lassen sich im Cockpit
  nicht wieder öffnen.
- Von den Warnleuchten der Anlagen stehen nur rote Störungen in der Liste, keine gelben Hinweise.
- Schweigt das Spiel länger als zehn Sekunden, steht im Fenster „Keine Daten“. Eine Raketenwarnung verschwindet dann
  nicht stillschweigend.
- Geprüft nur mit dem nachgebauten Spiel. Wie das echte Spiel Treffer, Schilde und den Tod zeitlich meldet, zeigt
  erst ein Flug.

### English

The flight recorder is now a window of its own in all three views: the last minutes of your own flight data as
curves, next to a list of events with their time. After a death it shows what happened before.

#### New

- Window “Flight recorder”: 13 curves (speed, boost, G-load, altitude, hull, shield, gunfire, weapons ready,
  countermeasures, powered systems, health, server FPS, ping) and an event list, for example “Missile incoming”,
  “Hull hit: −12%, hull at 60%”, “Quantum travel aborted”. A tap on an event shows the values of that moment.
- The button is in the same place in every view, next to options and lock: in Classic in the header, in the
  Leitstand on the right of the tab bar, in Typ-79-C in the window “Account and network”. It only displays and sends
  nothing to the game, so it also works with the lock on.
- After a death, the state up to the death is kept as a recording of its own, and the window appears with it by
  itself after the death scene. To switch this off: “Show after death” in the window or in the options. Then only a
  mark on the button reminds you.
- Selectable length: options, “Flight recorder”: 1, 5 or 10 minutes (5 by default).
- Saving: “Save report” stores an HTML file with curves, events and readings, “Save image” a PNG, both through the
  browser's download. Your character's name is not in them.
- The recording survives a reload and a change of view.

#### Changed

- The small flight recorder in Classic and in the Leitstand now shows the whole chosen length. Until now it was
  labelled “last 5 minutes” but only drew the last two. A tap on it opens the large window.

#### Good to know

- Only what the game reports about your own ship and your own character is recorded. The recording stays in the
  browser on your device, ends when the tab is closed and can be cleared at once in the options. The program stores
  none of it, and none of it goes to the network. Saved files cannot be opened again in the cockpit.
- Of the systems' warning lights, only red faults are in the list, no yellow notices.
- If the game is silent for more than ten seconds, the window says “No data”. A missile warning does not silently
  vanish then.
- Tested only with the rebuilt game. How the real game times hits, shields and death will only show in a flight.

## 5.20.0 (30.12.2026), gegenüber 5.19.0 / compared with 5.19.0

### Deutsch

Neu ist der Vorflugcheck: Am Boden zeigen alle drei Ansichten Zeile für Zeile mit Ampel, ob das Schiff startklar ist.

#### Neu

- Vorflugcheck am Boden: Schilde, Rumpf, Wasserstoff, Quantum, Waffen, Decoys, Noise, Türen, Anlagen und
  Warnleuchten, jede Zeile grün, gelb oder rot. Er zeigt nur an und löst nichts aus. Ab Werk an, abschaltbar in den
  Optionen unter „Vorflugcheck“.
- Eigenes Soll je Schiff und Sitz: „Soll merken“ hält fest, welche Waffen und wie viele Decoys und Noise an Bord sein
  sollen. Danach steht dort etwa „Waffen 6 / 6“, „Decoys 14 / 48“, „Noise 0 / 5“. Ohne eigenes Soll gilt für Decoys
  und Noise der Bestand ab Werk, die Waffen bleiben ohne Wertung.
- Wo er steht: in der Klassik im Fenster „Checkliste“ und kurz im neuen Feld „Vorflugcheck“ bei den
  Fluginstrumenten, im Leitstand im Feld „Checkliste“ der Blätter „Leitstand“ und „Flug“, in Typ-79-C als erste Seite
  bei den Schiffsdaten.
- Einstellbar: Jede Zeile lässt sich abwählen, und die Grenzen für Gelb und Rot stellst du je Wert selbst ein.
- Hinweis beim Abheben: Hebst du mit einer roten Zeile ab, nennt eine Meldung einmal, was rot war. Abschaltbar.
- Was er nicht weiß: Raketenvorrat und Munition meldet das Spiel nicht. Waffen, Decoys und Noise meldet es nur an
  einem Platz mit Waffensteuerung. Mit dem echten Spiel ist der Vorflugcheck noch nicht geprüft.

#### Geändert

- Klassik und Leitstand: Die Checkliste zeigt am Boden den Vorflugcheck statt der festen Liste „Vor dem Start“. Mit
  ausgeschaltetem Vorflugcheck steht die alte Liste wieder da.
- Leitstand: Im Blatt „Leitstand“ steht am Boden das Feld „Checkliste“ an der Stelle des Felds „Quantum“.

### English

New: the pre-flight check. On the ground, all three views show line by line, each with a traffic light, whether the
ship is ready for takeoff.

#### New

- Pre-flight check on the ground: shields, hull, hydrogen, quantum, weapons, decoys, noise, doors, systems and warning
  lights, every line green, yellow or red. It only displays and triggers nothing. On by default; switch it off in the
  options under “Pre-flight check”.
- Your own reference per ship and seat: “Save reference” records which weapons and how many decoys and noise should
  be on board. After that it reads, for example, “Weapons 6 / 6”, “Decoys 14 / 48”, “Noise 0 / 5”. Without your own
  reference, the stock supply applies to decoys and noise, and the weapons stay unrated.
- Where it is: in Classic in the “Checklist” window and in short in the new “Pre-flight check” field next to the
  flight instruments, in Leitstand in the “Checklist” field of the sheets “Leitstand” and “Flight”, in Typ-79-C as the
  first page of the ship data.
- Adjustable: every line can be deselected, and you set the limits for yellow and red per value yourself.
- Notice on takeoff: if you take off with a red line, a notice names once what was red. Can be switched off.
- What it does not know: the game reports neither missile stock nor ammunition. It reports weapons, decoys and noise
  only at a seat with weapon control. The pre-flight check has not yet been tested with the real game.

#### Changed

- Classic and Leitstand: on the ground the checklist shows the pre-flight check instead of the fixed list “Before
  takeoff”. With the pre-flight check switched off, the old list is back.
- Leitstand: on the ground, the sheet “Leitstand” shows the “Checklist” field in place of the “Quantum” field.

## 5.19.0 (30.12.2026), gegenüber 5.18.0 / compared with 5.18.0

Im Versionstext auch / Also in the release text: 5.17.0, 5.16.0, 5.15.2

### Deutsch

Kampf und Turret zeigen jetzt von Haus aus die reduzierte Kampfansicht. Wer die gewohnte Ansicht lieber hat, schaltet
im Menü zurück.

#### Geändert

- Die reduzierte Kampfansicht ist ab Werk an, in allen drei Ansichten und auch für bestehende Profile. Zurück zur
  gewohnten Ansicht: Optionen, „Testfunktionen“, „Reduzierte Kampfansicht“ ausschalten. Der Schalter gilt für das
  Profil und damit in allen drei Ansichten.
- Wer den Schalter in 5.17 oder 5.18 schon benutzt hat, behält seine Wahl.
- Klassik: Deine eigene Anordnung von Kampf und Turret bleibt gespeichert und kommt mit dem Ausschalten zurück. In
  Typ-79-C bleibt das gewohnte Blatt als zweites erreichbar.
- Turret: Die reduzierte Ansicht zeigt dort „Ankunft in“ mit dem Ziel und „Reststrecke“ statt Decoys und Noise. So
  sieht am Geschütz jeder wie in der gewohnten Turret-Ansicht, wohin der Sprung geht und wie lange er noch dauert.
  Kampf zeigt weiter Decoys und Noise.

#### Unverändert

- Die Funktion heißt weiter Testfunktion: Am echten Spiel ist sie nicht erprobt und kann sich noch ändern. Die
  Warnschwellen und ihre Vorgaben bleiben, und die Töne bleiben ab Werk aus.

#### Zu diesem Text

- Die Versionen 5.17.0, 5.16.0 und 5.15.2 sind nie einzeln erschienen und stecken seit 5.18.0 im Programm. Ihre
  Neuerungen stehen unten vollständig. Wo es dort „ab Werk aus“ heißt, ist das der Stand von 5.17.0.
- Künftig führt der Text jeder Version alles auf, was seit der vorigen Veröffentlichung dazugekommen ist.

### English

Combat and Turret now show the reduced combat view by default. If you prefer the familiar view, switch back in the
menu.

#### Changed

- The reduced combat view is on by default, in all three views and for existing profiles too. Back to the familiar
  view: Options, “Test features”, switch off “Reduced combat view”. The switch belongs to the profile and therefore
  applies in all three views.
- If you already used the switch in 5.17 or 5.18, your choice stays.
- Classic: your own arrangement of Combat and Turret stays stored and comes back when you switch off. In Typ-79-C the
  familiar sheet stays available as the second one.
- Turret: there the reduced view shows “Arrival in” with the destination and “Distance left” instead of decoys and
  noise. As in the familiar Turret view, everyone at a gun sees where the jump goes and how long it still takes.
  Combat still shows decoys and noise.

#### Unchanged

- It is still called a test feature: it has not been tried in the real game and may still change. The warning
  thresholds and their defaults stay, and sounds stay off by default.

#### About this text

- Versions 5.17.0, 5.16.0 and 5.15.2 were never released on their own and have been part of the program since
  5.18.0. Their changes are listed in full below. Where it says “off by default” there, that is the state of 5.17.0.
- From now on, the text of every version lists everything that has been added since the previous release.

## 5.18.0 (29.12.2026), gegenüber 5.17.0 / compared with 5.17.0

### Deutsch

Trading rechnet jetzt die ganze Rundreise mit Rückfracht, lernt aus deinen eigenen Fahrten, wie lange eine Route
dauert, und hat sechs neue Filter.

#### Neu

- Rückfracht: Zu jeder Route sucht SC Cockpit am Ziel die Ware, die am Einkaufsort am meisten einbringt. Die Liste
  zeigt den Gewinn hin und zurück und nennt die Rückfracht mit ihrem Anteil; kaUEC/h gilt für die ganze Rundreise.
  Rückfracht zählt nur mit, wenn die Rundreise damit je Stunde mehr bringt. „Als Plan übernehmen“ legt auf Wunsch
  beide Pläne an. Abschalten: Taste „Rückfracht“ über der Liste.
- Eigene Routen: SC Cockpit misst bei jedem Handel aus der `Game.log` die Zeit vom Einkauf bis zum Verkauf. Die
  Tabelle „Eigene Routen“ (bei den Trading-Logs) zeigt je Route und Schiff die Durchgänge, die typische Dauer, den
  typischen Gewinn und kaUEC/h. Typisch ist der Median der letzten 20 Durchgänge, damit eine einzelne Unterbrechung
  wenig verfälscht. Dazu muss „Game.log des Spiels auswerten“ in den Optionen an sein (ab Werk aus).
- Gemessene statt geschätzter Dauer: Ab drei Durchgängen mit demselben Schiff rechnet das Handelspotenzial auf dieser
  Strecke mit deiner gemessenen Dauer. Hinter kaUEC/h steht dann die Zahl der Durchgänge, etwa „(12×)“.
- Sechs Filter: nur Orte mit automatischem Be- und Entladen, keine Orte auf Planeten und Monden, einzelne Orte
  ausschließen (auch im Fenster der Route), Mindestreserve, Höchstalter der Preise, nur Kisten ab 8, 16, 24 oder 32
  SCU. Die Taste „Filter“ zeigt, wie viele gerade wirken.
- Kistengrößen: Die Menge einer Route lässt sich immer aus Kisten zusammensetzen, die beide Orte laut UEX handeln.
  Nimmt das Ziel nur kleinere Kisten als der Einkaufsort, warnt das Fenster der Route.

#### Geändert

- kaUEC/h: Die Minuten zum Be- und Entladen (ab Werk 10) zählen je Ladung, bisher einmal je Rundreise. Ohne Rückfracht
  bleibt die Zahl gleich.
- Gemessene Strecken zeigen meist weniger kaUEC/h als nie geflogene: In der Messung stecken Start, Landung und
  Wartezeiten, die die Schätzung nicht kennt.
- Nach dem Update lädt SC Cockpit die Preise einmal neu (wegen der Kistengrößen).

#### Auch in dieser Version

Mit dabei, weil nicht einzeln erschienen: 5.17.0 (reduzierte Kampfansicht mit einstellbaren Warnschwellen,
Testfunktion, ab Werk aus), 5.16.0 (das Update prüft den Herkunftsnachweis), 5.15.2 (Korrekturen an Waffensumme und
Raketenwarnung). Siehe `CHANGELOG.md`.

### English

Trading now calculates the whole round trip with return cargo, learns from your own runs how long a route takes, and
has six new filters.

#### New

- Return cargo: for every route, SC Cockpit looks at the destination for the goods that earn most back at the purchase
  place. The list shows the profit there and back and names the return cargo with its share; kaUEC/h applies to the
  whole round trip. Return cargo only counts if it raises the round trip's profit per hour. “Save as plan” can save
  both plans. Switch off: the “Return cargo” button above the list.
- My routes: for every trade, SC Cockpit measures the time from purchase to sale from the `Game.log`. The table “My
  routes” (next to the trade log) shows runs, typical time, typical profit and kaUEC/h per route and ship. Typical
  means the median of the latest 20 runs, so a single interruption distorts little. This needs “Evaluate the game's
  Game.log” switched on in the options (off by default).
- Measured instead of estimated duration: from three runs with the same ship, the trade routes use your measured
  duration on that leg. The number of runs then follows kaUEC/h, for example “(12×)”.
- Six filters: only places with automatic loading and unloading, no places on planets and moons, exclude single places
  (also in a route's window), a minimum reserve, a maximum age of prices, only containers of at least 8, 16, 24 or 32
  SCU. The “Filters” button shows how many are active.
- Container sizes: a route's quantity can always be made up of containers that both places trade according to UEX. If
  the destination only takes smaller containers than the purchase place, the route's window warns.

#### Changed

- kaUEC/h: the minutes for loading and unloading (10 by default) count per cargo run, previously once per round trip.
  Without return cargo the figure stays the same.
- Measured legs usually show less kaUEC/h than legs never flown: the measurement includes takeoff, landing and
  waiting, which the estimate does not know.
- After the update SC Cockpit reloads the prices once (for the container sizes).

#### Also in this version

Included because they were never released on their own: 5.17.0 (reduced combat view with adjustable warning
thresholds, test feature, off by default), 5.16.0 (the update checks the provenance attestation), 5.15.2 (fixes to the
weapon total and the missile warning). See `CHANGELOG.md`.

## 5.17.0 (29.12.2026), gegenüber 5.16.0 / compared with 5.16.0

### Deutsch

Kampf und Turret gibt es jetzt auch in einer reduzierten Fassung mit wenigen großen Werten und einstellbaren
Warnschwellen, in allen drei Ansichten. Sie ist eine Testfunktion: ab Werk aus und am echten Spiel noch nicht erprobt.

#### Neu

- Reduzierte Kampfansicht (Optionen, „Testfunktionen“): Das Schiff steht mit seinem Schildring groß in der Mitte, an
  jeder Schildfläche ihr Stand als große Zahl. Daneben stehen Rumpf, Schild gesamt, „Waffen bereit“, Flugmodus, Decoys,
  Noise und Boost, dazu die Warnleuchten, die das Spiel gerade meldet. Der Raketenwarner steht klein daneben. Der
  Schalter gilt für das Profil und damit in allen drei Ansichten.
- Typ-79-C: zusätzliches erstes Blatt „Übersicht“ in Kampf und Turret, das gewohnte Blatt bleibt als zweites. Der
  Banner einer Raketenwarnung liegt über der Kopfzeile des Blatts und verdeckt keinen der großen Werte.
- Leitstand: Das Anlagenschema bleibt links, rechts stehen „Schild“ mit großer Draufsicht, „Kampfwerte“,
  „Raketenabwehr“ und „Boost“.
- Klassik: eigene Anordnung für Kampf und Turret mit „Schilde und Schäden“ groß, „Raketenabwehr“ und dem neuen Fenster
  „Kampfwerte“. Die gewohnte Anordnung bleibt unberührt.
- Warnschwellen: Für Schild je Seite (ab Werk 40 und 15 %), Rumpf (80 und 40 %), Decoys (12 und 5), Noise (2 und 0)
  und Boost (35 und 15 %) stellst du ein, ab welchem Wert die Anzeige gelb und ab welchem sie rot wird. Die Grenzen
  färben nur die reduzierte Kampfansicht.
- Der Rumpf zeigt dort seine Veränderung über die letzten zehn Sekunden, zum Beispiel „−16 % in 10 s“.

#### Behoben

- Typ-79-C: Schweigt das Spiel länger als zehn Sekunden, sagt der Raketenwarner „Keine Daten“ statt „Keine
  Bedrohung“, wie das Fenster „Raketenabwehr“ in Klassik und Leitstand seit 5.15.2.

#### Unverändert

- Ausgeschaltet sieht alles aus wie zuvor. Es gibt keine neuen Töne, und die Töne bleiben ab Werk aus. Keine Ansicht
  sendet von sich aus etwas an das Spiel.
- Ein auffälliger Wert hängt nie allein an der Farbe: Sein Feld bekommt ein kleines Quadrat in der Ecke, das bei Rot
  etwa einmal je Sekunde blinkt. Die Zahl steht still.

#### Offen

- Am echten Spiel ist die Funktion nicht erprobt: weder die Anordnung noch die Grenzen ab Werk noch ihr Einfluss auf
  die Bildrate. Sie kann sich ändern oder wieder entfallen.
- „Waffen bereit“ färbt keine Schwelle. Wie das Spiel „bereit“ bei Hitze oder leerem Kondensator meldet, ist noch
  nicht beobachtet.

### English

Combat and Turret now also come in a reduced version with a few large values and adjustable warning thresholds, in
all three views. It is a test feature: off by default and not yet tried in the real game.

#### New

- Reduced combat view (Options, “Test features”): the ship stands large in the center inside its shield ring, with
  each shield face's level as a large number. Next to it are hull, total shield, “Weapons ready”, flight mode, decoys,
  noise and boost, plus the warning lights the game currently reports. The missile warner sits small beside it. The
  switch belongs to the profile and therefore applies in all three views.
- Typ-79-C: an additional first sheet “Overview” in Combat and Turret; the familiar sheet stays as the second. The
  banner of a missile warning lies over the sheet's header line and covers none of the large values.
- Leitstand: the system schematic stays on the left; on the right are “Shield” with a large top view, “Combat
  values”, “Missile defense” and “Boost”.
- Classic: an arrangement of its own for Combat and Turret with a large “Shields and damage”, “Missile defense” and
  the new window “Combat values”. The familiar arrangement stays untouched.
- Warning thresholds: for shield per side (default 40 and 15 %), hull (80 and 40 %), decoys (12 and 5), noise (2 and
  0) and boost (35 and 15 %) you set at which value the display turns yellow and at which it turns red. The limits
  only color the reduced combat view.
- The hull shows its change over the last ten seconds there, for example “−16% in 10 s”.

#### Fixed

- Typ-79-C: when the game has been silent for more than ten seconds, the missile warner says “No data” instead of
  “No threat”, like the “Missile defense” window in Classic and Leitstand since 5.15.2.

#### Unchanged

- Switched off, everything looks as before. There are no new sounds, and sounds stay off by default. No view sends
  anything to the game by itself.
- A conspicuous value never depends on color alone: its field gets a small square in the corner, which blinks about
  once a second when red. The number stands still.

#### Open

- The feature has not been tried in the real game: neither the arrangement nor the default limits nor its effect on
  the frame rate. It may change or be removed again.
- No threshold colors “Weapons ready”. How the game reports “ready” with heat or an empty capacitor has not been
  observed yet.

## 5.16.0 (29.12.2026), gegenüber 5.15.2 / compared with 5.15.2

### Deutsch

Die Update-Funktion prüft jetzt selbst, woher ein Paket stammt, bevor sie es einbaut. An den Ansichten ändert sich
nichts.

#### Neu

- Herkunftsnachweis beim Update: Nach dem Laden holt das Programm bei GitHub die signierte Bescheinigung zum Paket und
  prüft sie. Eingebaut wird nur, was der Ablauf „Version veröffentlichen“ dieses Repositorys gebaut hat: vom Stand
  `main`, in einem freigegebenen Lauf, unter dem Namen der angebotenen Version. Erst danach wird ausgepackt und zur
  Probe gestartet.
- Passt der Nachweis nicht oder lässt er sich nicht laden, baut das Programm nichts ein, und die bisherige Version
  läuft weiter. Die Meldung sagt, was los ist, und die Anleitung unter „Updates“, was dann zu tun ist.
- Vor dem Veröffentlichen prüfen zwei Programme die neuen Pakete so, wie es die Update-Funktion tut: das eben gebaute
  und das der bisher neuesten Version. Lehnt eines ab, erscheint keine Version.

#### Geändert

- Die Prüfung ist eigener Quelltext und braucht keine neue Bibliothek. Die Schlüssel von Sigstore bringt das Programm
  als feste Kopie mit, gefragt wird nur GitHub. Die offizielle Bibliothek von Sigstore dient als Gegenprobe in den
  Tests, bei jedem Push.
- Sie greift ab dem Update danach: Auf 5.16.0 bringt dich noch die Update-Funktion deiner bisherigen Version.
- Ein SC Cockpit, das lange kein Update bekommen hat, kann neuere Nachweise irgendwann nicht mehr prüfen. Dann hilft
  einmal der Weg von Hand, er steht unter „Updates“.
- `SECURITY.md` beschreibt, was geprüft wird, und die Grenzen. Die Windows-Warnung beim ersten Start bleibt: Das
  Programm ist weiter nicht signiert.

### English

The update function now checks for itself where a package comes from before installing it. Nothing changes in the
views.

#### New

- Provenance check when updating: after downloading, the program fetches the signed attestation for the package from
  GitHub and checks it. It installs only what the workflow “Version veröffentlichen” of this repository has built:
  from `main`, in an approved run, under the name of the version on offer. Only then does it unpack and start the new
  version for a trial run.
- If the attestation does not match or cannot be loaded, the program installs nothing and the previous version keeps
  running. The message says what happened, and the guide says what to do under “Updates”.
- Before publishing, two programs check the new packages the way the update function does: the one just built and the
  one of the latest version so far. If either rejects them, no version is published.

#### Changed

- The check is the project's own source code and needs no new library. The Sigstore keys come with the program as a
  fixed copy; only GitHub is asked. Sigstore's official library serves as a cross-check in the tests, on every push.
- It takes effect from the update after this one: you get to 5.16.0 through the update function of your current
  version.
- An SC Cockpit that has not been updated for a long time may at some point be unable to check newer attestations.
  Then the manual way helps once; it is described under “Updates”.
- `SECURITY.md` describes what is checked and the limits. The Windows warning on the first start stays: the program is
  still not signed.

## 5.15.2 (29.12.2026), gegenüber 5.15.1 / compared with 5.15.1

### Deutsch

Kleine Korrekturen nach der Durchsicht eines Spielers: die Summe im Waffenfenster, der Rat bei einer bloßen
Aufschaltung, und was die Ansichten tun, wenn das Spiel mitten in einer Raketenwarnung verstummt.

#### Behoben

- Fenster „Waffen“ in Klassik und Leitstand: Alpha, DPS und Reichweite der Gruppe zählten nur die ersten acht
  gemeldeten Waffen. Jetzt zählt die Summe alle Waffen der Gruppe. Meldet das Spiel mehr als acht, stehen sieben Zeilen
  da und darunter „… und n weitere“. Typ-79-C rechnete schon richtig.
- Rat zur Raketenabwehr: Bei einer bloßen Aufschaltung nannte die ausführliche Liste dieselben Schritte wie bei einer
  Rakete im Anflug (Noise setzen, Decoys auswerfen). Jetzt heißt es dort „Täuschkörper bereithalten“ und „Auf
  Ausweichen vorbereiten“; ausgeworfen wird erst im Anflug. Das gilt für Klassik, Leitstand und die Laufschrift von
  Typ-79-C. Das Banner von Typ-79-C unterschied das schon.
- Verstummt das Spiel mitten in einer Raketenwarnung, lief der Warnton in Klassik und Leitstand weiter, bis das nächste
  Datenpaket kam. Jetzt endet er nach drei Sekunden ohne Daten. Nach zehn Sekunden nehmen alle drei Ansichten Banner,
  roten Schein und Warnleuchte zurück, weil niemand mehr weiß, ob die Rakete noch kommt; das Fenster „Raketenabwehr“
  sagt dann „Keine Daten“. Meldet sich das Spiel wieder und die Rakete kommt noch, beginnt die Warnung von vorn.

#### Neu

- Neben dem Namen der Waffengruppe steht in Klassik und Leitstand, wie viele ihrer Waffen bereit sind, etwa
  „4 / 6 bereit“, gelb hervorgehoben, wenn nicht alle bereit sind. Die Summe darunter nennt weiter, was die Waffen ab
  Werk leisten, unabhängig davon.
- Der Hinweis zur Verbindung nennt in Klassik und Leitstand das Alter der letzten Daten, solange alte Werte dastehen:
  „Letzte Daten vom Spiel vor 12 s.“ Typ-79-C zeigt das schon als „Daten stumm 12 S“.

#### Unverändert

- Töne sind ab Werk aus und bleiben es.

### English

Small corrections after a player's review: the total in the weapons window, the advice on a mere missile lock, and
what the views do when the game falls silent in the middle of a missile warning.

#### Fixed

- “Weapons” window in Classic and Leitstand: alpha, DPS and range of the group counted only the first eight reported
  weapons. The total now counts every weapon of the group. If the game reports more than eight, seven rows are shown
  and “… and n more” below them. Typ-79-C already counted correctly.
- Missile defense advice: on a mere lock, the detailed list gave the same steps as for an inbound missile (drop Noise,
  drop Decoys). It now says “keep countermeasures ready” and “prepare to evade”; dropping comes only when the missile
  is inbound. This applies to Classic, Leitstand and the teletype of Typ-79-C. The banner of Typ-79-C already made
  that difference.
- If the game fell silent in the middle of a missile warning, the warning tone in Classic and Leitstand kept sounding
  until the next data packet arrived. It now stops after three seconds without data. After ten seconds all three views
  withdraw banner, red glow and warning light, because nobody knows any more whether the missile is still coming; the
  “Missile defense” window then says “No data”. When the game reports again and the missile is still inbound, the
  warning starts anew.

#### New

- Next to the name of the weapon group, Classic and Leitstand show how many of its weapons are ready, for example
  “4 / 6 ready”, highlighted in amber when not all are ready. The total below still states what the weapons deliver
  as built, independent of that.
- In Classic and Leitstand the connection notice states the age of the last data while old values are on screen:
  “Last data from the game 12 s ago.” Typ-79-C already shows this as “Data silent 12 S”.

#### Unchanged

- Sounds are off by default and stay that way.

## 5.15.1 (29.12.2026), gegenüber 5.15.0 / compared with 5.15.0

### Deutsch

Am Programm selbst ändert sich nichts. Neu ist, wie eine Version entsteht: Sie erscheint erst nach einer Freigabe auf
GitHub, und zu beiden Paketen gibt es einen signierten Herkunftsnachweis. Dies ist die erste Version damit.

#### Neu

- Herkunftsnachweis: Für das Windows- und das Linux-Paket legt der Bau auf GitHub eine signierte Bescheinigung ab
  (GitHub Artifact Attestations). Sie nennt die Prüfsumme des Pakets, das Repository, den Commit und den Lauf, der es
  gebaut hat. Mit dem GitHub-Werkzeug `gh` prüfst du ein geladenes Paket selbst:
  `gh attestation verify SC-Cockpit-5.15.1.zip --repo thedeadflint-cpu/sc-cockpit`. Das zeigt, dass es auf GitHub aus
  dem öffentlichen Quelltext gebaut wurde, nicht, dass es fehlerfrei ist.
- Freigabe: Der Ablauf, der eine Version baut und veröffentlicht, hält an, bis der Betreuer ihn auf GitHub mit seinem
  Konto freigibt. Ist die Freigabe im Repository nicht eingerichtet, bricht er ab, bevor er etwas baut.

#### Geändert

- Der Ablauf prüft den Herkunftsnachweis beider Pakete selbst, bevor er veröffentlicht. Scheitert das, erscheint keine
  Version.
- In den Abläufen des Repositorys darf nur noch schreiben, was hinter der Freigabe liegt. Das prüft bei jeder Änderung
  eine eigene Probe.
- `SECURITY.md` und die Anleitungen beschreiben Freigabe, Prüfung der Herkunft und die Grenzen: Die Windows-Warnung
  beim ersten Start bleibt, und die Update-Funktion prüft weiter die Prüfsumme, nicht die Bescheinigung.

### English

Nothing changes in the program itself. What is new is how a version comes about: it is only published after an
approval on GitHub, and both packages come with a signed provenance attestation. This is the first version with it.

#### New

- Provenance: for the Windows and the Linux package, the build on GitHub stores a signed attestation (GitHub Artifact
  Attestations). It states the checksum of the package, the repository, the commit and the workflow run that built
  it. With the GitHub command line tool `gh` you can check a downloaded package yourself:
  `gh attestation verify SC-Cockpit-5.15.1.zip --repo thedeadflint-cpu/sc-cockpit`. This shows that it was built on
  GitHub from the public source code, not that it is free of faults.
- Approval: the workflow that builds and publishes a version stops until the maintainer approves it on GitHub with
  their account. If the approval is not set up in the repository, it aborts before it builds anything.

#### Changed

- The workflow verifies the provenance of both packages itself before it publishes. If that fails, no version is
  published.
- In the workflows of the repository, only what lies behind the approval may write. A dedicated test checks this on
  every change.
- `SECURITY.md` and the guides describe the approval, how to verify provenance and the limits: the Windows warning on
  the first start stays, and the update function still checks the checksum, not the attestation.

## 5.15.0 (29.12.2026), gegenüber 5.14.4 / compared with 5.14.4

### Deutsch

Zugangsdaten liegen verschlüsselt in den Einstellungen. Der Netzmodus lässt sich nur noch mit bestätigter Warnung
einschalten. Das Mitlesen der `Game.log` hat einen sichtbaren Schalter und ist bei einer neuen Installation aus. Beim
ersten Start führt eine Einrichtung durch die Schalter, die Spielregeln, Sicherheit oder deine Daten berühren. Wer
aktualisiert, behält seine Einstellungen und muss nichts neu eintragen.

#### Neu

- Einrichtung beim ersten Start: Am PC führt SC Cockpit einmal durch fünf Schalter: Tasten für Spielaktionen,
  `Game.log`, Netzmodus, Preise von UEX und Suche nach Updates. Jeder Schritt sagt, was der Schalter tut, was du dazu
  wissen solltest und wo es nachzulesen ist. Jede Änderung gilt sofort, danach folgt wie bisher die Auswahl der
  Ansicht. Wieder aufrufen: Optionen, „Programm“, „Einrichtung öffnen“. Tablets und Handys sehen sie nicht.
- Zugangsdaten verschlüsselt: Netzschlüssel, eine von Hand eingetragene Passphrase, Client Secret und Anmeldung für
  Discord stehen nicht mehr im Klartext in `sc-cockpit.json` und `discord-token.json`. Unter Windows schützt sie die
  Datenschutz-Schnittstelle des Systems (DPAPI), gebunden an dein Windows-Konto. Unter Linux verschlüsselt SC Cockpit
  mit einem Schlüssel aus der Kennung des Geräts und deinem Benutzerkonto, und die Dateien sind nur für dein Konto
  lesbar. Vorhandene Werte stellt das Programm von selbst um, etwa 40 Sekunden nach dem Start. Die Optionen zeigen
  unter „Programm“, wie die Zugangsdaten abgelegt sind.
- Schalter „Game.log des Spiels auswerten“ in den Optionen unter „Programm“. Er wirkt sofort, ohne Neustart.

#### Geändert

- `Game.log`: Bei einer neuen Installation ist das Mitlesen aus. RSI hat die Datei nicht ausdrücklich als
  Schnittstelle für Werkzeuge freigegeben, darum entscheidest du selbst. Ausgeschaltet öffnet SC Cockpit weder die
  `Game.log` noch die älteren Protokolle des Spiels, auch nicht für „Diagnose speichern“. Ausrüstung und Verletzungen
  unter „Zu Fuß“ bleiben dann leer, Blueprints trägst du von Hand ein, das Kassenbuch kennt nur den Kontostand, und
  zerstörte Schiffe werden nicht erkannt. Die Ansichten sagen das an Ort und Stelle.
- Netzmodus: Vor dem Einschalten steht die Warnung, dass er unverschlüsselt überträgt und wer mitlesen kann. Erst
  „Verstanden, einschalten“ schaltet ein: in den Optionen aller drei Ansichten, auf der Seite „Tablet verbinden“ und
  in der Einrichtung. Ohne die Bestätigung schaltet auch das Programm nicht ein. Das Menü am Symbol im Infobereich
  schaltet nur noch aus und öffnet sonst „Tablet verbinden“.
- Eine neue Installation fragt GitHub erst nach Updates, wenn die Einrichtung abgeschlossen ist.
- Anleitungen und `SECURITY.md` beschreiben die neuen Schalter, was das Programm auf dem PC liest und wo die Grenzen
  des Schutzes liegen.

#### Unverändert

- Nach dem Update bleibt alles, wie du es eingestellt hast: Das Mitlesen der `Game.log` bleibt an, ein
  eingeschalteter Netzmodus bleibt an, verbundene Tablets kommen weiter herein, Discord bleibt eingerichtet. Die
  Einrichtung erscheint einmal mit deinen heutigen Werten und ändert nichts von sich aus.
- Die Übertragung im Netzmodus bleibt unverschlüsselt (HTTP im Heimnetz).

#### Zu beachten

- Der Schutz der Zugangsdaten hilft, wenn die Dateien in andere Hände geraten, etwa über eine Sicherung, eine Cloud
  oder eine weitergegebene Datei. Gegen Programme, die unter deinem eigenen Konto laufen, hilft er nicht.
- Auf einem anderen PC oder unter einem anderen Konto sind die Zugangsdaten nicht lesbar. SC Cockpit erzeugt dann
  einen neuen Netzschlüssel und sagt es in den Optionen: Tablets neu verbinden. Die Passphrase liest es wieder aus
  dem Spielprofil, Discord richtest du neu ein.
- Zurück auf 5.14.4 oder älter von Hand: Die ältere Version kann die verschlüsselten Werte nicht lesen. Was dann neu
  einzutragen ist, steht in der Anleitung unter „Updates“. Kommt die bisherige Version von selbst zurück, weil die
  neue nicht startet, geht nichts verloren.

### English

Credentials are stored encrypted in the settings. Network mode can only be switched on after confirming a warning.
Reading the `Game.log` has a visible switch and is off on a new installation. On the first start, a setup takes you
through the switches that touch the rules of the game, your security or your data. If you update, you keep your
settings and do not have to enter anything again.

#### New

- Setup on the first start: on the PC, SC Cockpit takes you once through five switches: keys for game actions,
  `Game.log`, network mode, prices from UEX and checking for updates. Each step says what the switch does, what you
  should know about it and where to read more. Every change applies at once; after that the view chooser follows as
  before. To open it again: Options, “Program”, “Open setup”. Tablets and phones do not see it.
- Credentials encrypted: the network key, a passphrase entered by hand, the client secret and the sign-in for Discord
  are no longer stored in plain text in `sc-cockpit.json` and `discord-token.json`. On Windows they are protected by
  the system's data protection interface (DPAPI), bound to your Windows account. On Linux, SC Cockpit encrypts them
  with a key made from the device's ID and your user account, and the files are readable for your account only. The
  program converts existing values by itself, about 40 seconds after startup. The options show under “Program” how
  the credentials are stored.
- Switch “Evaluate the game's Game.log” in the options under “Program”. It takes effect at once, without a restart.

#### Changed

- `Game.log`: on a new installation, reading it is off. RSI has not expressly designated the file as an interface for
  tools, so you decide for yourself. Switched off, SC Cockpit opens neither the `Game.log` nor the game's older logs,
  not even for “Save diagnostics”. Equipment and injuries under “On foot” then stay empty, you add blueprints by
  hand, the ledger only knows your balance, and destroyed ships are not detected. The views say so where it matters.
- Network mode: before it is switched on, a warning says that it is not encrypted and who can listen in. Only
  “Understood, switch on” switches it on: in the options of all three views, on the “Connect tablet” page and in the
  setup. Without the confirmation the program itself does not switch it on either. The tray menu now only switches it
  off and otherwise opens “Connect tablet”.
- A new installation only asks GitHub for updates once the setup is finished.
- The manuals and `SECURITY.md` describe the new switches, what the program reads on the PC and where the limits of
  the protection are.

#### Unchanged

- After the update everything stays the way you set it: reading the `Game.log` stays on, network mode that is on
  stays on, connected tablets still get in, Discord stays set up. The setup appears once with your current values and
  changes nothing by itself.
- The transmission in network mode is still unencrypted (HTTP in the home network).

#### Good to know

- The protection of the credentials helps when the files fall into other hands, for example through a backup, a cloud
  or a file passed on. It does not help against programs running under your own account.
- On another PC or in another account the credentials cannot be read. SC Cockpit then creates a new network key and
  says so in the options: connect tablets again. It reads the passphrase from the game profile again, and you set up
  Discord again.
- Going back to 5.14.4 or older by hand: the older version cannot read the encrypted values. The manual says under
  “Updates” what has to be entered again. If the previous version comes back by itself because the new one does not
  start, nothing is lost.

## 5.14.4 (29.12.2026), gegenüber 5.14.3 / compared with 5.14.3

### Deutsch

Die Auswahl beim Start hat eine neue Reihenfolge. Das Bildschirm teilen über Discord ist ab Werk aus und lässt sich
nur mit bestätigter Warnung einschalten. Sonst ändert sich nichts.

#### Geändert

- Auswahl beim Start: Die Karten stehen jetzt in der Reihenfolge Typ-79-C, Leitstand, Klassisch. Bisher war es
  umgekehrt. Auf dem Handy hochkant steht Typ-79-C entsprechend oben in der Liste.
- Die Tasten 1 bis 3 zählen wie die Karten: 1 öffnet Typ-79-C, 2 den Leitstand, 3 die klassische Ansicht.
- Optionen, Abschnitt „Ansicht“: Die drei Knöpfe stehen in derselben Reihenfolge.
- Discord, Bildschirm teilen: Ab Werk ist es jetzt aus, bisher war der Haken „Bildschirm teilen anbieten“ beim
  Einrichten schon gesetzt. Wer ihn setzt, bekommt eine Warnung und muss sie bestätigen: Discord beschreibt den Befehl
  nicht öffentlich, und Discords Bedingungen für Entwickler sehen nur die Nutzung vor, die dokumentiert ist. Ohne die
  Bestätigung schaltet auch das Programm das Teilen nicht ein. „Zugang löschen“ schaltet es mit aus.
- Die Anleitung sagt im Abschnitt „Discord“ deutlicher, wer wofür einsteht: Wer eine Discord-Anwendung anlegt, stimmt
  selbst Discords Bedingungen für Entwickler zu und ist für sie verantwortlich.

#### Unverändert

- Wer Discord schon eingerichtet hat, behält seine Einstellung: Ein eingeschaltetes Teilen bleibt an, ohne Nachfrage.
- Die Vorgabe ab Werk bleibt die klassische Ansicht. Sie trägt das Schild „Vorgabe“ jetzt auf der dritten Karte.
- Wer schon eine Ansicht gewählt oder „Nicht mehr fragen“ angekreuzt hat, merkt nichts. Profile, Einstellungen und
  die Adressen `/klassik`, `/leitstand` und `/typ79c` bleiben, wie sie sind.

### English

The chooser at startup has a new order. Screen sharing through Discord is off by default and can only be switched on
after confirming a warning. Nothing else changes.

#### Changed

- Chooser at startup: the cards now come in the order Typ-79-C, Leitstand, Classic. It used to be the other way
  round. On a phone in portrait, Typ-79-C is accordingly at the top of the list.
- Keys 1 to 3 count like the cards: 1 opens Typ-79-C, 2 the Leitstand, 3 the classic view.
- Options, section “View”: the three buttons are in the same order.
- Discord, screen sharing: it is now off by default; until now the box “Offer screen sharing” was already ticked
  during setup. If you tick it, you get a warning and have to confirm it: Discord does not document the command
  publicly, and Discord's developer terms only provide for use as documented. Without the confirmation the program
  itself does not switch screen sharing on either. “Delete access” switches it off as well.
- The guide's “Discord” section says more clearly who answers for what: whoever creates a Discord application accepts
  Discord's developer terms themselves and is responsible for it.

#### Unchanged

- If you have already set up Discord, you keep your setting: screen sharing that is on stays on, without a prompt.
- The default out of the box is still the classic view. It now carries the “Default” label on the third card.
- If you have already chosen a view or ticked “Don’t ask again”, you will not notice anything. Profiles, settings and
  the addresses `/klassik`, `/leitstand` and `/typ79c` stay as they are.

## 5.14.3 (29.12.2026), gegenüber 5.14.2 / compared with 5.14.2

### Deutsch

Behebungen aus einer Prüfung von Lizenzen, Recht und Sicherheit, dazu Englisch an den Stellen, die bisher nur
deutsch waren. An den Ansichten und an der Bedienung ändert sich nichts.

#### Behoben

- Ausrüstung anderer Spieler: Die `Game.log` kann auch Ausrüstungszeilen anderer Spieler enthalten. SC Cockpit zeigte
  immer nur die eigene, hielt die übrigen aber vorübergehend im Arbeitsspeicher. Jetzt übergeht es solche Zeilen
  ganz. Kennt es den eigenen Namen noch nicht, merkt es sich gar keine Ausrüstung und liest die Zeilen nach, sobald
  die Telemetrie ihn nennt.
- „Diagnose speichern“ wertete bisher alle Ausrüstungszeilen aus, ohne Namen zu nennen. Jetzt nennt die Datei nur
  noch, was zum eigenen Spieler gehört. Den Namen kennt sie aus der Telemetrie, ohne laufendes Spiel aus der
  Anmeldezeile der `Game.log`.
- Bibliothek `golang.org/x/sys` von 0.30.0 auf 0.51.0. Die alte Fassung hatte eine bekannte Schwachstelle
  (GO-2026-5024) in einer Windows-Funktion, die SC Cockpit nicht aufruft. Die Bibliotheken stehen jetzt unter ihrem
  eigentlichen Namen in `go.mod`, damit die Schwachstellenprüfung von Go sie erkennt. Wer selbst baut, braucht Go 1.26.
- Im Formular „Discord einrichten“ ist der Haken „Bildschirm teilen anbieten“ nur gesetzt, wenn die Einstellung an
  ist.

#### Geändert

- Der Hinweis unter Optionen, „Info“ sagt wie die Anleitung: unabhängig, von Roberts Space Industries und Cloud
  Imperium Games weder gebilligt noch unterstützt.
- Die Änderungsliste steht ab dieser Version auf Deutsch und Englisch da, unter jeder Version auf GitHub und in der
  Meldung in Discord (dort als zwei Karten).
- Englisch gibt es jetzt auch für `lizenzen/DATEN.txt`, `UMRISSE.txt` und `FIGUR.txt`, für die Entwickler-Notizen
  (`DEVELOPMENT.md`) und für die Anleitungen der Entwicklerwerkzeuge.
- Die Anleitung sagt am Anfang offen, dass SC Cockpit mit KI gebaut ist: Quelltext, Anleitungen und Zeichnungen hat
  Claude erstellt, ein KI-Modell von Anthropic, nach den Vorgaben und Rückmeldungen des Autors.
- Die Überschrift der Anleitungen nennt wieder die laufende Version. Bei 5.14.2 stand dort noch 5.14.1.

### English

Fixes from a review of licences, legal matters and security, plus English in the places that were German only.
Nothing changes in the views or in how you operate the program.

#### Fixed

- Other players' equipment: the `Game.log` can also contain equipment lines of other players. SC Cockpit only ever
  showed your own, but kept the others in memory for a while. It now skips those lines entirely. As long as it does
  not know your own name, it keeps no equipment at all and re-reads the lines once telemetry reports the name.
- “Save diagnostics” used to evaluate all equipment lines, without giving names. The file now only lists what belongs
  to your own player. It knows the name from telemetry or, when the game is not running, from the login line of the
  `Game.log`.
- Library `golang.org/x/sys` from 0.30.0 to 0.51.0. The old version had a known vulnerability (GO-2026-5024) in a
  Windows function that SC Cockpit does not call. The libraries are now listed in `go.mod` under their canonical
  names, so that Go's vulnerability check recognises them. Building from source needs Go 1.26.
- In the “Set up Discord” form, the box “Offer screen sharing” is only ticked when the setting is on.

#### Changed

- The notice under Options, “Info” now says, like the guide: independent, neither endorsed nor supported by Roberts
  Space Industries or Cloud Imperium Games.
- From this version on, the change list is written in German and English, under every version on GitHub and in the
  message in Discord (there as two cards).
- English is now also available for `lizenzen/DATEN.txt`, `UMRISSE.txt` and `FIGUR.txt`, for the developer notes
  (`DEVELOPMENT.md`) and for the guides of the developer tools.
- The guide now says openly at the start that SC Cockpit is built with AI: the source code, the guides and the
  drawings were created by Claude, an AI model made by Anthropic, following the author's specifications and feedback.
- The heading of the guides shows the current version again. For 5.14.2 it still said 5.14.1.

## 5.14.2 (29.12.2026), gegenüber 5.14.1

Nur Hinweise in den Anleitungen und unter den Versionen. Am Programm, an den Ansichten und an der Bedienung ändert
sich nichts.

### Neu

- Unabhängigkeit: Die Anleitungen sagen jetzt ausdrücklich, dass Roberts Space Industries und Cloud Imperium Games
  das Projekt weder billigen noch unterstützen. Derselbe Satz steht in `lizenzen/DATEN.txt`, `UMRISSE.txt` und
  `FIGUR.txt`, ab dieser Version unter jeder Version auf GitHub und als Fußzeile der Meldung in Discord.
- Abschnitt „Datenschutz und Kontakt“ in `LIESMICH.md` und `README.md`: SC Cockpit hat keinen eigenen Server, keine
  Werbung und keine Nutzungsstatistik. Dort steht, welche Dateien es anlegt, wann es ins Internet geht und wohin du
  dich mit Fragen wendest.
- Abschnitt „Haftung und Gewähr“ in `LIESMICH.md` und `README.md`: SC Cockpit ist ein kostenloses Hobbyprojekt ohne
  Gewähr. Angezeigte Werte können falsch sein, das Spiel kann sich mit jedem Patch ändern, und du nutzt das Programm
  auf eigenes Risiko.

### Geändert

- Lizenztext der Schrift Orbitron: Der Vermerk zum vorbehaltenen Namen („Reserved Font Name“) steht jetzt dabei, wie
  beim Original.

## 5.14.1 (29.12.2026), gegenüber 5.14.0

Drei Korrekturen am Messprotokoll, gefunden an Protokollen von echtem Windows mit dem echten Spiel. An den Ansichten
und an der Bedienung ändert sich nichts.

### Behoben

- Messprotokoll, falscher Hänger: Eine verdeckte Seite hält der Browser an, nach einigen Minuten friert er sie ganz
  ein. Wachte sie auf, stand die ganze Schlafzeit als Hänger in der Datei, etwa „16 Minuten“. Jetzt zählt als Hänger
  nur, was die Seite aufhielt, während sie durchgehend sichtbar war. Die Schlafzeit steht für sich im neuen Feld
  `geschlafen_s`.
- Messprotokoll, alte Spielwerte: Lief das Spiel nicht, wiederholte jede Zeile im Takt die letzten Werte von
  Bildrate, Grafikkarte und Server, als liefe es noch. Jetzt stehen diese Werte nur in der Zeile, wenn das Spiel sie
  in den fünf Sekunden gemeldet hat. `spiel_wieder_da` nennt die Länge der Pause und nicht mehr die Lage von davor.
- Messprotokoll, wiederholte Zeilen: Fehlt das Spiel, versucht das Programm alle zwei Sekunden, sich zu verbinden,
  und schrieb jedes Mal dieselbe Zeile `strom_ende`. Jetzt steht ein Grund einmal da und erst wieder, wenn er sich
  ändert. Wie oft es versucht wurde, zählt das neue Feld `versuche` in den Zeilen im Takt und in `spiel_wieder_da`.

### Geprüft

- Die Erkennung des Fensters im Vordergrund aus 5.14.0 (Spiel, Cockpit-Fenster, anderes) ist an einem Protokoll von
  echtem Windows bestätigt.

## 5.14.0 (28.12.2026), gegenüber 5.13.0

### Neu

- Schaden am Schiffsbild, in allen drei Ansichten: Die Draufsicht deines Schiffs zeigt, welche Anlagen gestört sind
  und auf welcher Seite der Rumpf Schaden nahm. Die sieben Anlagen (Radar, Schildgenerator, Kraftwerk, Kühlung,
  Waffen, Quantum-Antrieb, Triebwerke) färben sich nach ihrer Warnleuchte im Spiel: orange bei einem Hinweis, rot bei
  einer Störung, und sie blinken, wenn die Leuchte blinkt. Die Seite ist schraffiert, orange ab einem Zehntel, rot ab
  der Hälfte ihres Anteils am Rumpf. Zu sehen in der Klassik in „Schilde und Schäden“, im Leitstand im Riss und im
  Feld „Schild, Draufsicht“, in Typ-79-C im Fenster „Schiff“.
- Die Trefferseite ist geschätzt, und so steht es dann auch am Bild („Trefferseite geschätzt“): Das Spiel meldet nur
  einen Wert für den ganzen Rumpf, keine Bauteile und keine Richtung. Sinkt der Rumpf, zählt SC Cockpit den Verlust
  zu der Schildfläche, die dabei fällt oder leer ist. Ohne solchen Hinweis (Zusammenstoß, Schild unverändert, alle
  Flächen leer) und bei Schiffen mit nur einer Schildfläche bleibt der Verlust ohne Seite. Schiffe mit zwei Flächen
  zeigen vorn und hinten. Eine Reparatur lässt alle Seiten im selben Verhältnis schrumpfen.
- Option „Schaden am Schiffsbild“ (Optionen, Darstellung) in drei Stufen: „Aus“, „Nur Anlagen“ (nur was das Spiel
  meldet: Anlagen und der Rand in der Farbe des Rumpfs) und „Anlagen und Trefferseite“ (ab Werk).
- Demo: „Treffer von der Seite“ unter Vorführen zeigt den Ablauf in einer halben Minute.
- Messprotokoll: Jede Zeile sagt jetzt, unter welchen Umständen gemessen wurde. Je Anzeige: wie lange die Seite
  sichtbar war und den Fokus hatte, wie groß Fenster und Bildschirm sind, welche Güte-Einstellungen gelten und wie
  viele Bilder sie rechnete. Am PC dazu, ob das Spiel, das Cockpit-Fenster oder etwas anderes vorn war (Windows und
  Linux mit X11). Welches andere Programm vorn war, steht nicht darin.

### Geändert

- Leitstand und Typ-79-C zeigen die Bereiche der Anlagen jetzt wie die Klassik im Schiffsbild. In Typ-79-C färbt sich
  dazu der Umriss, wenn der Rumpf unter 60 und unter 35 Prozent fällt.
- Klassik: Die Farben im Schiffsbild von „Schilde und Schäden“ (Bereiche, Rand, Risse) folgen der neuen Option. Mit
  „Aus“ bleibt das Bild neutral, die Liste der Anlagen daneben nennt den Zustand weiter.
- Die Seiten gelten je Gerät und überstehen das Neuladen der Seite, den Wechsel der Ansicht und das Aus- und
  Einsteigen. Ein Schaden, der dazwischen entstand, zählt ohne Seite.

### Offen

- Mit dem echten Spiel ist die Zuordnung der Seite nicht geprüft. Sie kann danebenliegen, etwa wenn Geschosse den
  Schild durchschlagen, ohne ihn zu senken, oder wenn das Spiel Schild und Rumpf zeitlich weit auseinander meldet.
  Die Bereiche der Anlagen liegen schematisch im Umriss, nicht dort, wo die Bauteile im Schiff sitzen.
- Ob das Messprotokoll das Spiel im Vordergrund richtig erkennt, ist unter echtem Windows nicht geprüft.

## 5.13.0 (28.12.2026), gegenüber 5.12.0

### Neu

- Ein Optionsmenü für alle drei Ansichten: Klassik, Leitstand und Typ-79-C zeigen dieselbe Leiste am rechten Rand,
  mit denselben Abschnitten in derselben Reihenfolge und einer Sprungleiste oben. Was bisher nicht jede Ansicht
  hatte, haben jetzt alle: die Schalter „Bedienung sperren“ und „Demo-Daten zeigen“, das Vorführen in der Demo
  (Tod, Raketenwarnung, Schiff mit Interdiction), den Knopf „Vollbild umschalten“, die Erklärung zur Passphrase und
  eigene Abschnitte für Animationen, Bedienung, Discord und Updates. In Typ-79-C öffnen und schließen die Taste
  „Menü“ und M die Leiste.
- Typ-79-C, „Krisseln des Bildschirms“ in drei Stufen (Optionen, Animationen): „An“ wie bisher, „Reduziert“ mit 40
  Prozent des Rauschens und des Korns und ohne Flimmern, „Aus“ ganz ohne.
- „Puls-Animation“ zum Abschalten (Optionen, Animationen), ab Werk an: in Typ-79-C die Herzlinie im Fenster Pilot,
  in Klassik und Leitstand das schlagende Herz. Der Puls steht weiter als Zahl da.
- Typ-79-C, Bildrate zur Wahl (Optionen, Darstellung): 30 Bilder je Sekunde wie bisher, 20 oder 15.
- Knopf „Sparsam einstellen“ (Optionen, Darstellung) in allen drei Ansichten: stellt Darstellung und Animationen
  auf die sparsamste Fassung, nennt, was sich geändert hat, und bietet „Rückgängig“ an.
- Klassik und Leitstand zeigen unter der Bildrate, wie viele Bilder je Sekunde gerade wirklich entstehen.
- Typ-79-C, Hinweise: Der Abwehrhinweis bei Raketenwarnung rät wie in der Klassik nach den Täuschkörpern an Bord.
  Neu ist die Nachfrage „Gelandet. Wartung?“ als Banner und in der Laufschrift. Beides ist schaltbar.

### Geändert

- Typ-79-C rechnet ein Bild nur noch, wenn es anders aussähe als das letzte. Mit „Bewegung reduzieren“ entstehen so
  10 statt 30 Bilder je Sekunde (im Test-Browser 70 Prozent weniger Rechenarbeit), ohne neue Daten rund 2. Ab Werk
  bleibt es bei 30, weil Krisseln, Herzlinie und Nachleuchten jedes Bild verändern. Paketzähler und Bildrate im
  Konto-Fenster stehen dafür in einem eigenen kleinen Feld, das einmal je Sekunde wechselt.
- Klassik, Animationen „Voll“: Sterne und Zeiger entstehen höchstens 60-mal je Sekunde statt mit jedem Bild des
  Monitors, und nur noch auf Blättern mit Fluginstrumenten oder Figur.
- Leitstand, Animationen „Voll“: im Test-Browser 26 bis 83 Prozent weniger Rechenzeit auf sechs gemessenen
  Blättern, bei gleichem Bild.
- Klassik und Leitstand: Warnungen blinken höchstens einmal je Sekunde, wie schon in Typ-79-C (bisher bis zu
  zweieinhalbmal).
- Klassik, Kampf: Das Fenster „Schilde und Schäden“ lief bei einem Treffer über seinen Rand. Behoben.
- Leitstand, Zu Fuß, Trading und Inventar: Ohne Fahrzeug ist die leere Tastenreihe des Schiffs ausgeblendet.
- Typ-79-C hochkant: Unter der letzten Zeile der Laufschrift konnte ein Strich fehlen oder ein Rest stehen bleiben
  (seit 5.12.0). Behoben.

### Offen

- Geprüft und gemessen ist das im Test-Browser mit Beispieldaten und ohne Grafikkarte, nicht mit dem echten Spiel.

## 5.12.0 (28.12.2026), gegenüber 5.11.0

### Neu

- Typ-79-C, Flug: Das Blatt „Lage“ ist jetzt eine Fluganzeige, aufgebaut wie die der klassischen Ansicht und
  gezeichnet im Stil und im Farbschema des Geräts. In der Mitte der Kompassring mit der Windrose, die mit dem Kurs
  dreht, darin Kurs, Flugmodus, das Tempo groß in m/s und klein in km/h und der Balken mit der Marke für SCM. Im Ring
  zwei Bögen: links die G-Last mit der Marke der Spitze, rechts die Reserve des Boosts. Links das Band der Höhe über
  Grund, rechts das Band der Steigrate, unten vier Felder für G-Last, Radarhöhe, Luftdichte und Boost. Dahinter
  ziehen matt die Sterne, so schnell wie das Schiff. Das flache Gitter gibt es nicht mehr: Es war die teuerste
  Zeichnung des Geräts.
- Typ-79-C, Option „Kantenglättung“ (Optionen, Darstellung), ab Werk aus: glättet die Kanten des Gehäuses. Sie wird
  nur noch gerechnet, wenn sich am Gehäuse etwas ändert, und kostet darum Grafikspeicher, aber kaum Rechenzeit.

### Geändert

- Typ-79-C braucht viel weniger Leistung, und das Bild sieht aus wie bisher. Gemessen im Test-Browser ohne
  Grafikkarte, Rechenarbeit je Sekunde Laufzeit auf sieben Blättern: in Full HD 83 bis 87 Prozent weniger als
  5.10.2, in 4K 82 bis 85 Prozent. Dafür:
  - Das Gerät rechnet 30 statt 60 Bilder je Sekunde. Der Inhalt des Schirms wechselte nie öfter.
  - Das Gehäuse wird einmal gerechnet und dann nur noch kopiert, bis sich sein Licht ändert.
  - Der Schirm liest sein Bild auf dem direkten Weg. Die verkleinerten Kopien des Bilds entstehen nur noch beim
    Ein- und Ausschalten, wo sie gebraucht werden.
  - Gemalt und zur Grafikkarte geladen wird nur noch, was sich geändert hat: einzelne Fenster statt des ganzen
    Schirms.
  - Das Überstrahlen beginnt bei einem Viertel der Auflösung.
  - Die Kantenglättung des ganzen Bilds entfällt (siehe oben).
- Typ-79-C, Flug: Entfallen sind mit dem Gitter die Marke für den Steigwinkel und die Angabe der Maschenweite. Die
  Windrose dreht nur in der Nähe eines Himmelskörpers: Im freien Raum meldet das Spiel keinen Kurs.

### Offen

- Geprüft und gemessen ist das im Test-Browser mit Beispieldaten und ohne Grafikkarte. Wie viel es auf einer echten
  Grafikkarte bringt, ist ungemessen.

## 5.11.0 (28.12.2026), gegenüber 5.10.2

### Neu

- Zu Fuß, die Figur als Hologramm: Unter „Zu Fuß“ steht in allen drei Ansichten eine neue Figur, ein Mensch im
  Kampfanzug von vorn, fein gezeichnet und als Hologramm gemalt: Licht in waagerechten Zeilen, durchscheinend, auf
  einem runden Leuchtsockel. Die Figur ist flach, es dreht sich nichts. Jede Ansicht malt sie in ihren Farben:
  Klassik leuchtend in der gewählten Farbe, Leitstand nüchtern mit hellen Linien, Typ-79-C im gewählten Farbschema.
  Verletzungen und Rüstung zeigt sie wie bisher: Ein verletztes Körperteil färbt sich, ein schwer verletztes blinkt,
  ein Platz ohne Rüstung ist matter. Mit der Animationsstufe „Voll“ (Klassik, Leitstand) wandert ein Lichtband durch
  die Figur, in Typ-79-C immer, außer mit „Bewegung reduzieren“. Der Kampfanzug ist ein eigener Entwurf, die
  Körperform stammt aus dem gemeinfreien Grundkörper von MakeHuman (CC0), siehe `lizenzen/FIGUR.txt`.

### Geändert

- Typ-79-C, Systemzeilen in der Laufschrift: Die erfundenen Zeilen kommen nur noch etwa einmal je Minute statt rund
  viermal, und jedes Mal steht nur eine Meldung da. Dazu kommen 33 neue, die nach der Technik von Star Citizen
  klingen, zusammen sind es 69: etwa „NAV · OM-TABELLE GELADEN · 6 MARKER“, „IFCS · TRÄGHEITSPLATTFORM ABGEGLICHEN“,
  „MOBI · JOURNAL INDIZIERT · 48 EINTRÄGE“ oder „COMM · NORMZEIT SET · VERSATZ 3 MS“. Neue Kennungen: NAV, IFCS, AVI,
  MFD, HUD, MOBI, COMM, REG, ATC, SIG und LOG. Auch die neuen Zeilen sind erfunden und reine Kulisse: Sie nennen nie
  einen Zustand oder Wert von etwas, das die Anzeige echt zeigt. Über Kraftwerk, Schilde, Kühlung, Quantum-Antrieb,
  Triebwerke und Radar steht nur, dass eine Messreihe abgelegt wurde, nie, wie es dem Bauteil geht. Zeilen über die
  Technik eines Schiffs kommen nur, solange du in einem Fahrzeug sitzt.
- Klassik und Leitstand, Zu Fuß: Die Punkte, an denen die Beschriftungen der Figur ansetzen, folgen jetzt der
  gewählten Farbe.

### Offen

- Geprüft ist das im Test-Browser mit Beispieldaten, nicht mit dem echten Spiel.

## 5.10.2 (28.12.2026), gegenüber 5.10.1

### Neu

- Typ-79-C, Farbschemata: Unter Optionen, Darstellung, „Farbschema“ stehen neben Türkis zehn weitere Farben zur
  Wahl: Klassik, Grün, Limette, Blau, Indigo, Violett, Magenta, Eis, Weiß und Sand. Türkis bleibt die Farbe ab Werk:
  Wer nichts umstellt, sieht das Gerät wie bisher. „Klassik“ lehnt sich an die klassische Ansicht an, mit hellem
  Blau für Schrift und Rahmen, fast weißen Werten und graublauer Beschriftung. Das Schema färbt den ganzen Schirm,
  sein Restleuchten, den Schein auf dem Gehäuse und die Optionen. Jedes ist so hell und so gut lesbar abgestimmt wie
  Türkis. Gelb und Rot bleiben in jedem Schema die Farben der Warnungen, darum gibt es kein gelbes, oranges oder
  rotes Schema. Das Profil merkt sich die Wahl.

### Geändert

- Typ-79-C, Systemzeilen in der Laufschrift: Die erfundenen Zeilen kommen nur noch halb so oft, rund vier statt acht
  je Minute. Die Zeilen zur Bildröhre (Kennung CRT) sind gestrichen. Es bleiben 36 verschiedene Zeilen mit den
  Kennungen SYS, MEM, BUS, CLK, TTY, DBG und I/O.

### Offen

- Geprüft ist das im Test-Browser mit Beispieldaten, nicht mit dem echten Spiel.

## 5.10.1 (27.12.2026), gegenüber 5.10

### Neu

- Typ-79-C, Systemzeilen in der Laufschrift: Hat der Fernschreiber nichts zu melden, schreibt er matte Zeilen über
  sich selbst, etwa „MEM · BANK 3 GEPRÜFT · 8192 WORTE · OK“ oder „DBG · PC 4F2A · OPCODE 3C“. Sie sind erfunden und
  reine Kulisse: Sie handeln nur vom erdachten Gerät, nie von Schiff, Figur, Auftrag oder Verbindung, gehen immer gut
  aus und stehen nie in Gelb oder Rot. Echte Meldungen räumen sie weg. Sie machen keinen Ton und kommen nicht beim
  Einschalten, im Tod, unter einem Banner oder mit „Bewegung reduzieren“. Abschalten: Optionen, Darstellung,
  „Systemzeilen in der Laufschrift“.

### Geändert

- Typ-79-C: Im Betrieb meldet das Bordsystem, nicht mehr „das Spiel“. Eine Störung lautet „Das Bordsystem meldet eine
  Störung an diesem Bauteil.“, eine abgelehnte Aktion „Das System hat die Aktion abgelehnt“, und was nicht gemeldet
  wird, heißt „nicht erfasst“ oder „unbekannt“. Texte zum Einrichten und zur Verbindung nennen das Spiel weiter, weil
  du dort im Spiel etwas tun musst. Klassik und Leitstand bleiben, wie sie sind.

### Offen

- Geprüft ist das im Test-Browser mit Beispieldaten, nicht mit dem echten Spiel.

## 5.10 (27.12.2026), gegenüber 5.9.1

### Neu

- Typ-79-C hochkant: Die Ansicht läuft auch auf einem gedrehten Monitor. Wird das Fenster höher als breit, baut sich
  das Gerät von selbst um.
- Typ-79-C, Auflösung wählbar: Das Bild wird so fein gezeichnet, wie der Bildschirm es zeigen kann, bis 4K. Unter
  Optionen, Darstellung stehen Automatisch, Full HD, WQHD und 4K.
- Typ-79-C, Flug: ein flaches Gitter unter dem Schiff. Es zieht mit dem Tempo durch, dreht mit dem Kurs und zeigt die
  Höhe über Grund. Im freien Raum ziehen Sterne vorbei und stehen, wenn das Schiff steht. Seitwärts, rückwärts,
  Nicken und Rollen meldet das Spiel nicht.
- Typ-79-C, Kampf: je Bordwaffe Alpha-Schaden, DPS, Dauer-DPS, Reichweite, Projektiltempo, Schussfolge und
  Schadensart ab Werk, dazu die Summe, „Feuerkraft nach Entfernung“, Raketen und Täuschkörper.
- Typ-79-C, Quantum: Bahn und Antrieb stehen auf einem Schirm. Im Sprung laufen Sternstreifen aus der Bildmitte.
- Temperatur und Atemluft am Platz deiner Figur stehen klein auf jedem Schirm, in Klassik, Leitstand und Typ-79-C.
  Die Angabe wird gelb unter −20 und über 40 °C und bei nicht atembarer Luft. Ein Feuer an Bord meldet das Spiel
  nicht, die Angabe kann ein indirektes Zeichen dafür sein.

### Geändert

- Typ-79-C ist feiner und dichter gezeichnet: kleinere Schrift, neun Fenster statt acht, sechzehn Schnellbefehle
  statt acht. Die Reiter von Flug bis Quantum stehen je auf einem Schirm, neben der Grafik die Assistenten zum
  Antippen und die Daten des Schiffs.
- Typ-79-C, Leistung: Gemessen ohne Grafikkarte braucht das Malen des Schirmbilds in Full HD 40 bis 70 Prozent
  weniger Zeit als in 5.9.1, in WQHD 20 bis 60 Prozent weniger, in 4K je nach Blatt 40 Prozent weniger bis 40 Prozent
  mehr. „Automatisch“ stellt weiter von selbst sparsamer, wenn das Bild zu langsam läuft.
- Typ-79-C: Ein großes Warnbanner verdeckt nichts mehr, was sich antippen lässt. Mit „Bewegung reduzieren“ stehen
  Gitter und Sterne still.
- Auswahl beim Start: drei Karten, Tasten 1 bis 3. Auf kleinen Bildschirmen (Handy) verweist Typ-79-C auf Klassik
  und Leitstand.

### Entfernt

- Typ-79-A gibt es nicht mehr. Es bleiben Klassik, Leitstand und Typ-79-C. Hattest du Typ-79-A gewählt oder öffnest
  du das alte Lesezeichen (`/typ79a`), kommt die Auswahl beim Start und sagt das dazu. Alle anderen Einstellungen
  bleiben.
- Typ-79-C: Die einzelnen Türbefehle (öffnen, schließen, verriegeln, entriegeln) sind entfallen. Es bleiben die
  Umschalter „Türen“ und „Schlösser“.

### Offen

- Geprüft ist das im Test-Browser mit Beispieldaten und ohne Grafikkarte, nicht mit dem echten Spiel. Wie flüssig 4K
  auf einer echten Grafikkarte läuft, ist nicht gemessen: Ruckelt es, hilft WQHD oder Full HD.
- Ungeprüft ist, ob die Temperatur bei einem Brand an Bord steigt, ob das Spiel im Sitz die Werte der Kabine meldet
  und ob es im freien Raum Kurs und Steigrate liefert. Fehlen die, ziehen die Sterne nur geradeaus.
- Die älteren Prüfungen von Klassik und Leitstand mit dem nachgebauten Spiel liefen nicht.

## 5.9.1 (27.12.2026), gegenüber 5.9

### Entfernt

- Die MFD-Ansicht und das Gerät Typ-79-B gibt es nicht mehr. Es bleiben vier Ansichten: Klassik, Leitstand, Typ-79-A
  und Typ-79-C. Hattest du eine der beiden gewählt oder öffnest du ein altes Lesezeichen (`/mfd`, `/typ79b`), kommt
  die Auswahl beim Start und sagt das dazu. Alle anderen Einstellungen bleiben.

### Geändert

- Typ 79, Quantum: Der Tunnel aus Quadraten erscheint erst, wenn der Sprung kommt. Beim Ausrichten fährt er auf, im
  Sprung läuft er, danach schließt er sich. In Ruhe bleibt das Feld frei.
- Typ-79-C: Kampf und Turret zeigen das Schiff nicht mehr ein zweites Mal neben dem festen Schiffsfenster, sondern
  einen Raketenwarner mit Suchstrahl. Auch Scan, Bergbau und Bergung zeigen dort nur noch die eigene Position oder den
  Strahlkopf.
- Typ 79, Töne: neu gebaut, ruhiger und dunkler. Die Töne schwellen weich an und ab, nichts klickt oder piepst mehr.
  Die Laufschrift schreibt mit einem dumpfen, tiefen Schlag je Wort. Beim Einschalten der Töne spielt eine kurze
  Hörprobe. Töne bleiben ab Werk aus.
- Typ 79: Das Bild kippt und neigt sich nicht mehr mit dem Mauszeiger, die Kamera steht fest.
- Auswahl beim Start: vier Karten in zwei Gruppen, Tasten 1 bis 4. Auf niedrigen Bildschirmen (kleiner Laptop,
  Tablet quer) stehen sie in einer Reihe, damit nichts rollt.

### Offen

- Geprüft ist das im Test-Browser mit Beispieldaten, nicht mit dem echten Spiel. Die neuen Töne sind nur ausgemessen
  (Lautstärke, Tonhöhe, nichts klickt): Wie sie klingen, entscheidet das Ohr.
- Die älteren Prüfungen von Klassik und Leitstand mit dem nachgebauten Spiel liefen nicht. An beiden hat sich nur
  geändert, was die Optionen zur Ansicht sagen und anbieten.

## 5.9 (27.12.2026), gegenüber 5.8

### Neu

- Version 2 der Oberfläche: drei neue Ansichten im Stil alter Bordrechner. Klassik, MFD und Leitstand bleiben, wie sie
  sind; alle sechs zeigen dieselben Daten.
  - Typ-79-A: eine grüne Bildröhre mit Ordnern, großer Vektorgrafik und Datenspalte, daneben Meldetafel, Vorrat und
    acht beleuchtete Tasten.
  - Typ-79-B: ein Brückenpult mit vier Bildröhren (Programm, Fernschreiber, Anlagen, Pilot), davor Meldetafel,
    Programmtasten, Uhr und Schnellbefehle.
  - Typ-79-C: ein Flachschirm mit acht Fenstern in Türkis, darunter der Bauplan des Schiffs, Anlagen, Pilot, Auftrag
    und Konto.
- Eigene 3D-Grafik: Die Schirme leuchten nach, haben Zeilenraster, gewölbtes Glas und Störungen, Gehäuse und Tasten sind
  Körper. Drei Gütestufen; „Automatisch“ stellt sich sparsamer, wenn das Bild zu langsam läuft.
- Alle zwölf Reiter von Auto bis Inventar, zusammen 24 Blätter, je Blatt acht Schnellbefehle. Trading und Inventar
  zeigen dieselben Listen und Dialoge wie die anderen Ansichten.
- Ein neuer Auftrag läuft als Laufschrift über den Fernschreiber. Rakete im Anflug, abgebrochener Quantensprung und
  Störungen der Anlagen erscheinen als Banner. Stirbst du, läuft die Herzlinie flach, das Bild flackert rot (langsam,
  höchstens zwei Einbrüche je Sekunde) und fällt zu einem Strich zusammen; lebst du wieder, schaltet sich das Gerät
  neu ein.
- Bedienung: Ein Tipp löst genau eine Aktion aus. Notausstieg, Schleudersitz und „Fracht abwerfen“ brauchen einen
  gehaltenen Druck. Eine Sperre schützt vor versehentlichen Tipps. Töne sind ab Werk aus.
- „Bewegung reduzieren“ (Schalter oder Einstellung des Betriebssystems): kein Flackern, kein Zusammenfallen des Bilds,
  die Laufschrift steht sofort.
- Auswahl beim Start: sechs Karten in zwei Gruppen, Version 1 und Version 2, Tasten 1 bis 6. In den Optionen jeder
  Ansicht stehen alle sechs zur Wahl.
- Alle drei Geräte gibt es auf Deutsch und Englisch.

### Geändert

- Auswahl beim Start: Auf kleinen Laptop-Bildschirmen (etwa 1366 × 768) zeigt die Seite die Vorschaubilder unten etwas
  knapper, damit alle Karten ohne Rollen passen.
- Optionen von Klassik, MFD und Leitstand, Abschnitte Profil und Ansicht: Die Texte zählen die Ansichten nicht mehr auf.

### Offen

- Typ 79 braucht das Querformat und einen Browser mit WebGL 2. Fehlt eines davon, sagt die Seite das und bietet die
  anderen Ansichten an.
- In Typ 79 fehlen noch: die Karte „Gelandet. Wartung?“, eine eigene Anordnung der Fenster und die Bedienung mit
  Screenreader.
- Geprüft im Test-Browser mit den Beispieldaten der Demo und ohne Grafikkarte. Nicht geprüft: das echte Spiel, Windows
  und wie flüssig Typ 79 auf einer echten Grafikkarte läuft.
- Teilen sich zwei Geräte ein Profil, gilt bei „Automatisch“ für beide die sparsamere Gütestufe. Abhilfe: die Stufe
  fest wählen oder jedem Gerät ein eigenes Profil geben.
- Das Programm ist durch die Grafikbibliothek rund 3 MB größer.

## 5.8 (25.12.2026), gegenüber 5.7

### Neu

- Schiffe mit Quantum Snare, Quantum Dampener oder EMP haben eine eigene Anzeige, sobald du darin sitzt: Mantis,
  Scorpius Antares, Cutlass Blue, Guardian QI, Sabre Raven und Raven EX, Avenger Warlock, Hawk, Vanguard Sentinel,
  Cyclone AA. Auf allen anderen Schiffen bleibt sie verborgen. Leitstand: eigener Reiter hinter Kampf. Klassische
  Ansicht: Fenster „Interdiction und EMP“ in Kampf. MFD: Seite INTERDICTION in Kampf.
- Sie zeigt, was das Gerät ab Werk leistet (Reichweite, Laden, Entladen, Abklingen, Distortion-Schaden, Abstand zur
  Waffenruhezone), was das Spiel rundherum meldet, und eine Liste „Vor dem Auslösen“.
- Eigene Uhr: Du tippst an, wenn du im Spiel lädst, auslöst oder abschaltest, das Dashboard zählt Laden und Abklingen
  herunter. Die Uhr sendet nichts ans Spiel.
- Leitstand, Anlagenschema: Der Abgang Q9 („Reserve“) trägt auf diesen Schiffen das Gerät mit dem Stand der Uhr.
- Warnung „Quantensprung abgebrochen“, auf jedem Schiff: Endet ein Sprung, obwohl noch Strecke offen war, steht drei
  Sekunden ein großer roter Hinweis in der Mitte, mit Warnton, wenn die Töne an sind.
- Hinweis „NAV-Modus nicht bereit“: Wird der NAV-Modus weit länger nicht bereit, als der Antrieb zum Spulen braucht,
  steht dezent ein roter Hinweis da.
- Beide Warnungen lassen sich unter Optionen, Hinweise abschalten.

### Geändert

- Klassische Ansicht, Kampf: Auf diesen Schiffen steht „Interdiction und EMP“ an der Stelle der Raketen. Die Raketen
  blendest du unter Optionen, Fenster wieder ein.

### Behoben

- Raketenliste in Kampf (klassische Ansicht und Leitstand): Zweistellige Stückzahlen standen abgeschnitten da, etwa
  „1…“ statt „16×“ bei der Scorpius Antares. Das betraf 78 Schiffe. Auch der Schaden der schwersten Torpedos und
  Raketen (ab 100.000) ist jetzt ganz zu lesen.
- Englischer Leitstand: Bei mehr als vier Meldungen blieb die Sammelzeile der Meldeliste deutsch („3 weitere“).

### Offen

- Für Snare, Dampener und EMP meldet das Spiel nichts und nimmt keine Befehle an. Das Dashboard weiß nicht, ob ein
  Gerät lädt, läuft oder getroffen hat: Die Uhr zeigt nur, was du antippst.
- Die Werte gelten ab Werk. Ein Gerät, das du selbst in ein anderes Schiff einbaust, erkennt das Dashboard nicht.
- Warum ein Sprung endet, meldet das Spiel nicht. Snare, Hindernis und dein eigener Abbruch im Spiel sehen gleich aus,
  darum heißt es „Mögliche Interdiction“.
- Der NAV-Hinweis beruht auf der Annahme, dass ein Dampener den Flugmodus im Spulen festhält. Am echten Spiel ist das
  nicht geprüft.
- Geprüft mit der Demo und dem nachgebauten Spiel, nicht mit dem echten Spiel.

## 5.7 (24.12.2026), gegenüber 5.6.1

### Neu

- Die Schiffsansichten zeigen das Schiff, das du fliegst, von oben: als eigenen, vereinfachten Umriss statt des
  allgemeinen Schiffs. Leitstand: im Riss des Blatts „Leitstand“ und im neuen Feld „Schild, Draufsicht“ auf dem Blatt
  Kampf. Klassische Ansicht: in „Schilde und Schäden“ und in „Türen und Luken“. MFD: auf der Seite SCHILD.
- 69 Zeichnungen decken 232 der 343 Schiffe und Fahrzeuge ab, von Aurora, Avenger und Cutlass über Constellation und
  Hercules bis Idris und Polaris. Eine Zeichnung gilt für die ganze Baureihe, etwa für alle Cutlass. Alle übrigen
  Schiffe zeigen weiter den allgemeinen Umriss. Die Liste steht in der Anleitung unter „Draufsicht des Schiffs“.
- Leitstand, Blatt Kampf: Statt des Polardiagramms steht das Schiff im Ring seiner Schildflächen. Jede Fläche ist ein
  Bogen, der mit ihrer Ladung kürzer wird. Der Rand des Rumpfs wird unter 50 % gelb und unter 25 % rot.

### Geändert

- Klassische Ansicht, „Schilde und Schäden“: Die Bereiche der Anlagen (Radar, Schild, Kraftwerk, Kühler, Waffen,
  Quantumantrieb, Triebwerke) liegen im Umriss des geflogenen Schiffs. Ihre Lage bleibt schematisch.
- Klassische Ansicht, „Türen und Luken“: Die seitlichen Türmarken sitzen an der Bordwand des gezeichneten Schiffs.

### Behoben

- Leitstand auf dem Handy (unter 640 Punkten Breite): Die Reiter Flug bis Inventar zeigten seit 5.6 nur Kopf und
  Reiterleiste. Die Fenster stehen wieder untereinander.

### Offen

- Die Umrisse sind von Hand nach Augenmaß gezeichnet, keine maßgenauen Risse. Varianten mit anderen Anbauten zeigen den
  Umriss ihrer Baureihe, etwa alle Hornet Mk I den der F7C.
- Das Spiel meldet nur den Namen der Schiffsklasse. Geprüft ist die Zuordnung mit dem nachgebauten Spiel und den Namen
  aus den Spieldaten, nicht mit dem echten Spiel. Meldet es einen Namen, den die Tabelle nicht kennt, bleibt der
  allgemeine Umriss.
- Die Zeichnungen sind eine Fan-Arbeit ohne Freigabe von Cloud Imperium. Bilder oder Modelle aus dem Spiel sind nicht
  enthalten, siehe `lizenzen/UMRISSE.txt`.

## 5.6.1 (24.12.2026), gegenüber 5.6

### Geändert

- Bergbau zeigt in allen drei Ansichten nur noch Tasten: Modul 1 bis 3, Laserart wechseln, Tempolimit langsamer und
  schneller, „Flüchtige Fracht abwerfen“ mit Halten. Laser, Gestein, Ladung und Module meldet das Spiel nicht. Die Werte
  „Laser ab Werk“ stimmten deshalb nicht, sobald ein anderer Laser eingebaut war. Sie sind weg, mit ihnen das Bild des
  Lasers und die Einstellung der Modulplätze. Es stehen immer drei Modultasten da.
- Klassische Ansicht, Bergbau: Das Fenster ist kleiner und steht im Querformat unter den Fluginstrumenten. Im Leitstand
  steht neben dem Feld Bergbau das Polardiagramm der Schilde. Die MFD-Seite BERGBAU zeigt die Tasten als Kacheln, neu
  mit LIMIT − und LIMIT +.
- Hinweise und Störungen der Triebwerke zählen nur noch im SCM-Modus. Im NAV-Modus und im Quantensprung bleiben
  Warnleuchte, Meldung, Protokoll, Checkliste und die Nachfrage nach der Landung dazu still, auch noch drei Sekunden
  nach dem Umschalten. „Triebwerke aus“ steht weiter immer da.

### Behoben

- Im Turm der MOLE zeigte „Auto“ die Ansicht Turret statt Bergbau. Der Bergbau- oder Bergungsmodus des Platzes geht
  jetzt vor der Rolle Schütze. Im Turm eines Bergbauschiffs (MOLE, zweiter Sitz der ROC-DS) zeigt „Auto“ immer Bergbau,
  auch wenn das Spiel dort keinen Bergbaumodus meldet.
- Leitstand, englisch: Der Text am Kühlkreis ragte in das Feld des Kraftwerks. Er heißt jetzt „Coolant flowing“ und
  „Coolant stopped“ und endet vor dem Feld.
- Leitstand, englisch: Die letzte Meldung im Feld „Zustand“ stand deutsch da, zum Beispiel „Radar: Hinweis“.

### Offen

- Geprüft ist das mit dem nachgebauten Spiel, nicht mit dem echten. Welchen Modus das Spiel im Turm der MOLE meldet,
  weiß ich nicht, deshalb entscheidet dort das Schiff. Ob das Spiel „Flüchtige Fracht abwerfen“ vom Turm aus annimmt,
  ist offen: Die Taste steht an jedem Platz. Bei den Meldungen der Triebwerke zählt der Stealth-Modus wie SCM.
- „Waffen prüfen“ kann auch im normalen Flug dastehen, obwohl alle Waffen bereit sind: Das Spiel schaltet seine
  Leuchte WPN dann selbst gelb, und SC Cockpit zeigt sie so, wie das Spiel sie meldet. Den Grund meldet das Spiel
  nicht, ebenso wenig für die Störung der Triebwerke im Quantensprung.

## 5.6 (24.12.2026), gegenüber 5.5.1

### Neu

- Leitstand: Jeder Reiter ist jetzt ein festes Blatt im Stil des Blatts „Leitstand“, mit Rahmen, Passermarken an jedem
  Feld, Punktraster und Schriftfeld. Links steht immer die Hauptanzeige mit Kopf, Meldungen und Anlagenschema, rechts
  stehen die Felder des Reiters. Zu Fuß, Trading und Inventar nutzen das ganze Blatt. Im Hochformat steht die
  Hauptanzeige oben.
- Leitstand: neue Felder „Zustand“ (Rumpf, Panzerung, Schild, Tanks, letzter Schaden) und „Konto“ (Kontostand,
  Gerichtsbarkeit, CrimeStat, Waffenruhe). Das Blatt Flug hat die Tasten Flugmodus und VTOL.
- Leitstand: Die Nachfrage „Gelandet. Wartung?“ und der Abwehrhinweis bei einer Rakete liegen als Karten über dem Blatt.

### Geändert

- Raketen gehören zu Kampf, in allen drei Ansichten. Den Reiter „Raketen“ gibt es nicht mehr. Im Raketenmodus zeigt
  „Auto“ die Ansicht Kampf. In der MFD-Ansicht rückt dann die Seite RAKETEN nach vorn.
- Klassische Ansicht, Kampf: „Raketen“ steht neben „Waffen“. Das Fenster „Leistung“ ist dort ab Werk ausgeblendet,
  in den Optionen blendest du es wieder ein.
- Leitstand: Die Blätter sind fest, jeder Wert hat seinen Platz. Fenster verschieben und ausblenden gibt es in der
  klassischen Ansicht. Auf dem Handy zeigt der Leitstand Flug bis Inventar weiter als Fenster untereinander.

## 5.5.1 (23.12.2026), gegenüber 5.5

### Behoben

- Inventar, Schiffe: In langen Quantensprüngen schickt das Spiel eine Weile nichts. Nach 30 Sekunden fehlten dann
  „An Bord“ und „Du bist hier“, bis sich Ort oder Stand änderten. Beide bleiben jetzt bis zu drei Minuten stehen, wie
  die übrigen Anzeigen. Endet das Spiel oder gehst du ins Menü, verschwinden sie sofort.
- Inventar, Schiffe: „Du bist hier“ folgt dem Standort auch zu Fuß sofort. Bisher konnte das bis zu fünf Minuten dauern.

## 5.5 (23.12.2026), gegenüber 5.4

### Neu

- Dritte Ansicht „Leitstand“ neben Klassik und MFD: ein technisches Blatt mit Schiff, Schilden, Energie, Flugwerten,
  Tanks, Meldungen und den wichtigsten Tasten auf einer Seite. Dazu alle Ansichten von Flug bis Inventar mit denselben
  Fenstern und Funktionen wie in der klassischen Ansicht, im Stil des Leitstands. Hoch- und Querformat, auf dem Handy
  als Fenster untereinander.
- Auswahl beim Start: Das Dashboard zeigt die drei Ansichten mit Vorschaubild. Mit „Nicht mehr fragen“ startet künftig
  gleich die gewählte. Die Frage gehört zum Profil und lässt sich in den Optionen unter „Ansicht“ wieder einschalten.
- Warnung bei Bergbau und Bergung ohne Energie, in allen drei Ansichten: Ist im Bergbau- oder Bergungsmodus das
  Kraftwerk oder die Waffenenergie aus, steht das groß da, mit einer Taste zum Einschalten und auf Wunsch mit Ton. Die
  Warnung schaltet nichts von selbst. Abschaltbar unter Optionen, „Hinweise“.
- Feste Adressen `/klassik`, `/mfd`, `/leitstand` und `/start` für die Auswahl. Zwei Geräte im selben Profil können damit
  verschiedene Ansichten zeigen.
- Reiter „Inventar“ in allen drei Ansichten, mit den Listen „Blueprints“ und „Schiffe“. Er kommt nie von selbst und
  läuft auch ohne Spiel. Die Listen liegen in `inventar.json` neben dem Programm, getrennt für LIVE und PTU, und gehen
  nicht ins Internet.
- Blueprints: SC Cockpit liest mit, wenn das Spiel einen erhaltenen Blueprint meldet, und durchsucht einmal die alten
  Protokolle. Eine Abfrage bietet das Spiel nicht, Fehlendes trägst du von Hand nach.
- Schiffe: eine eigene Liste, weil sich die des Spiels nicht auslesen lässt. Was du selbst steuerst, steht dort mit
  dem letzten bekannten Ort und einem Vermerk, wenn es laut `Game.log` zerstört wurde. Je Schiffstyp ein Eintrag,
  Schiffe und Orte lassen sich auch von Hand eintragen.

### Geändert

- Die Optionen sind in allen drei Ansichten gleich aufgebaut, von „Profil“ bis „Info“ in derselben Reihenfolge. Jede
  Ansicht behält ihren Stil und ihre Eigenheiten.
- MFD-Ansicht: Das „Menü“ heißt jetzt „Optionen“ und öffnet sich als Leiste am Rand. Farbe, Bildrate und Nachfrage
  wählst du mit Knöpfen statt aus Listen.
- Klassische Ansicht: neuer Schalter „Dashboard beim Programmstart öffnen“, den es bisher nur im MFD gab.
- Nach dem Update fragt jedes Profil beim Öffnen nach der Ansicht, bis du „Nicht mehr fragen“ ankreuzt. Deine bisherige
  Ansicht ist als Vorgabe markiert, Einstellungen und Anordnungen bleiben.
- Die Schrift B612 für den Leitstand liegt dem Programm bei, ihr Lizenztext im Ordner `lizenzen`.

### Behoben

- MFD, Seite HANDEL: Ein langer Weg läuft nicht mehr in den Stundenverdienst daneben.
- MFD, Seitenwahl: Die unterste Reihe „STANDARD“ liegt nicht mehr über der Beschriftung der Tasten.
- MFD, Seite SCHILD: Der Hinweis „Schildgeneratoren sind aus.“ liegt nicht mehr über dem Heckwert.

## 5.4 (23.12.2026), gegenüber 5.3

### Neu

- Updates per Klick: im Menü (MFD), unter Optionen (Klassik) oder am Symbol im Infobereich. SC Cockpit lädt die neue
  Version von GitHub, prüft sie, tauscht das Programm aus und startet neu. Einstellungen, Profile und Kassenbuch bleiben.
  Startet die neue Version nicht, kommt die bisherige von selbst zurück.
- Ansicht „Turret“ in beiden Ansichten, automatisch für Schützen und im Geschützturm: Reise mit Ankunftszeit
  groß, dazu Schilde, Rumpf und Waffen. Ohne Täuschkörper, Warnpanel und Zustand der Komponenten.
- Panzerung ab Werk neben dem Rumpf und in den Schiffsdaten. Den aktuellen Zustand meldet das Spiel nicht.
- AFK-Erinnerung nach 8 Minuten ohne erkannte Eingabe, ab Werk aus. Sie sendet nichts von selbst.
- Messprotokoll zum Einschalten (Menü oder Optionen): schreibt mit, wie flüssig Spiel, Programm und Anzeigen laufen,
  damit sich Hänger nachträglich zuordnen lassen. Bleibt auf dem PC, ohne Namen, Passphrase, Kontostand und Ort.
- Trading merkt sich deinen letzten Standort. Die Routen bleiben nach einer Neuverbindung, nach einem Neustart und ohne
  laufendes Spiel sichtbar, der alte Ort steht dann als „Zuletzt“ da.
- Vom Kassenbuch bleibt beim Programmstart eine Sicherung liegen (`handel.json.sicherung`). Ist die Datei einmal beschädigt,
  liest SC Cockpit die Sicherung.
- Discord im Cockpit: sehen, wer im Sprachkanal ist und spricht, Mikro und Ton schalten, Kanal verlassen, Bildschirm
  teilen. In beiden Ansichten und auch vom Tablet aus. Ab Werk aus, einmalige Einrichtung im Menü (MFD) oder unter
  Optionen (Klassik). Spieldaten gehen nicht an Discord.

### Geändert

- Das Programm fragt beim Start und einmal am Tag bei GitHub nach einer neuen Version. Abschaltbar im Menü unter
  Updates. Gesendet werden keine Daten über dich.
- Die klassische Ansicht ist die Vorgabe. Wer ausdrücklich zur MFD-Ansicht gewechselt hat, behält sie.
- Handelspotenzial rechnet je Rundreise: Flugzeit hin und zurück plus 10 Minuten Be- und Entladen (einstellbar,
  vorher 15 Minuten je einfacher Fahrt). Der Stundenverdienst steht überall in kaUEC/h.
- Die Flugzeit berücksichtigt jetzt die Beschleunigung des Quantumantriebs, vorher war sie vor allem auf kurzen
  Strecken zu kurz. Die ETA von UEX steht zum Vergleich in den Einzelheiten einer Route.
- Finanzen: Einnahmen aus Missionen tragen kein Fragezeichen mehr.
- Schweigt das Spiel für einige Sekunden, etwa in langen Quantensprüngen, bleiben die letzten Werte stehen, die Ankunftszeit
  zählt weiter und die Verbindung bleibt bis zu drei Minuten offen. Bisher brach sie nach zehn Sekunden ab.
- Hängt eine Anzeige, holt sie keine alten Messwerte mehr nach, sondern zeichnet gleich den neuesten Stand. Ereignisse und
  Einstellungen gehen dabei nicht verloren. Eine tote Verbindung zum Programm wird nach spätestens 40 Sekunden erneuert.
- Klassische Ansicht: Die Stufe „Dezent“ zeigt im Quantensprung ein stehendes Sternbild. Die laufenden Sterne waren dort die
  größte Last. „Voll“ hält die Sterne für 30 Sekunden an, wenn die Bilder nicht nachkommen.
- Der Browser drosselt das Dashboard-Fenster nicht mehr, wenn das Spiel es verdeckt.

## 5.3 für Linux (22.12.2026)

- Eigenes Programm für Linux (64 Bit, x86): Symbol im Infobereich, eigenes Fenster, Monitorwahl,
  Vollbild und gemerkter Fensterplatz, dazu ein Eintrag fürs Startmenü (`-menueeintrag`).
- Findet Star Citizen in den üblichen Wine-Ordnern (LUG-Helfer, Lutris, Steam, Bottles, Heroic).
- Beenden auch ohne Symbol: über das Startmenü, die Seite „Tablet verbinden“ oder mit `-beenden`.
- Firewall-Hinweis und drei Texte passend für beide Systeme. Am Funktionsumfang ändert sich nichts.

## 5.3 (22.12.2026), gegenüber 5.2.1

### Neu

- Reiter „Trading“ in beiden Ansichten, mit drei Teilen, die ineinandergreifen:
  - Handelspotenzial (MFD: Seite HANDEL): lohnende Routen ab deinem Standort mit Preisen von UEX,
    begrenzt durch Frachtraum, Guthaben, Lagerbestand und Nachfrage. Filtern, sortieren, planen.
  - Trading-Logs (MFD: Seite HANDELSLOG): Käufe und Verkäufe am Terminal, aus der `Game.log`
    gelesen, mit Dauer, Gewinn, Rendite, aUEC/h, Status und Bug-Knopf für verlorene Fracht.
  - Finanzen (MFD: Seite FINANZEN): jede Kontobewegung mit Kategorie und Zweck, gebundenes
    Kapital, Nettogewinn, Vermögensverlauf nach Tagen, Wochen und Monaten.
- Neue Dateien neben dem Programm: `handel.json` (Kassenbuch) und `uex-cache.json` (Preise).

### Geändert

- Das Programm lädt jetzt etwas aus dem Internet: die Preise von `api.uexcorp.uk`. Nur solange du
  die Trading-Seiten benutzt, höchstens einmal je Stunde, abschaltbar im Filter. Gesendet
  werden keine Daten über dich.

### Unverändert

- Alles andere. Umstieg: `SC-Cockpit.exe` im alten Ordner ersetzen.
- Enthalten sind auch die beiden folgenden Pakete: überarbeitete englische Texte und Spieldaten 5.0.

## Englische Texte (22.12.2026), Programm weiter 5.2.1

- Englische Fassung überarbeitet: Begriffe wie im Spiel (Quantum travel, Docking collar, Starmap),
  Türnamen, Kompass, „N/V“, Ausrüstung und Meldungen im Protokoll sind jetzt übersetzt, „50%“ ohne Leerzeichen.
- Fehlerfenster beim Start und Diagnosebericht gibt es jetzt auch auf Englisch.
- Menü der MFD-Ansicht: Die Quelle der Spieldaten kommt aus der Datentabelle und stimmt damit immer.
- Die deutsche Fassung ist sonst unverändert. Ein Muttersprachler hat die Texte nicht gegengelesen.

## Spieldaten 5.0 (22.12.2026), Programm unverändert 5.2.1

- Schiffs-, Waffen- und Gegenstandsdaten auf Star Citizen 5.0 LIVE (Build 13468618), bisher 4.10.3.
- Neu dabei sind unter anderem M60, Raptor, Pelican, Auxilia und MFC.
- MPUV Cargo: Tempo und Drehraten fehlen in der Quelle und stehen auf 0.

## 5.2.1 (22.12.2026), gegenüber 5.2

### Behoben

- Tasten ohne Wirkung („Keine Verbindung zum Spiel“), obwohl die Anzeige lief: Bei mehreren bekannten
  Passphrasen nahmen die Tasten immer die erste, zum Beispiel eine veraltete von Hand eingetragene.
  Jetzt nehmen sie dieselbe wie die Anzeige.
- Zwei Geräte im selben Profil: Hatte ein Gerät eine Änderung verpasst (Tablet im Ruhezustand),
  überschrieb seine nächste Eingabe das ganze Profil mit dem alten Stand. Jetzt holt es beim Aufwachen
  den aktuellen Stand. Eine Eingabe auf veraltetem Stand wird verworfen, die Seite lädt neu.
- Neuer Monitor im Fenstermodus: Das Fenster öffnete sich wieder am alten Platz. Jetzt gilt die Wahl
  ab dem nächsten Öffnen.

### Unverändert

- Funktionen, Einstellungen und Profile. Umstieg: `SC-Cockpit.exe` im alten Ordner ersetzen.

## 5.2 (22.12.2026), gegenüber 5.1

### Neu

- Drei Profile („Monitor“, „Tablet“, „Profil 3“, umbenennbar). Ein Profil merkt sich die Ansicht
  (MFD oder Klassik), Anordnung, Seitenwahl oder Fenster, Farbe und alle Schalter.
- Profile liegen im Programm (`profile.json`), nicht mehr im Browser. Jede Änderung wird sofort
  gespeichert und übersteht Neustart, Update und Gerätewechsel.
- Jedes Gerät merkt sich sein Profil. Zwei Geräte im selben Profil ziehen Änderungen sofort nach.
- Profil kopieren und zurücksetzen.
- Englische Fassung beider Ansichten, des Symbol-Menüs und der Seite „Tablet verbinden“.
  Umschalter im Menü, in den Optionen und am Symbol: Automatisch, Deutsch, English.
- Ruckeln bei Treffern als eigener Schalter, getrennt von den Animationen. MFD: neu, ab Werk aus.
- MFD: Anzeigen frei anordnen. Verschieben, Größe ändern, Plätze tauschen, hinzufügen, entfernen.
  Je Format (hoch, quer), auf Wunsch je Ansicht. Die festen Aufteilungen bleiben die Vorgabe.
- MFD: Nachfrage „Gelandet. Wartung?“ als Karte wie in der klassischen Ansicht.
- MFD, Seite NAV: die Reise als Strahl von Start zu Ziel mit Schiffsmarke.
- MFD, Seitenwahl: Schalter „gilt in allen Ansichten“.
- Das Fenster öffnet sich dort, wo es zuletzt stand (wenn es nicht im Vollbild läuft).

### Geändert

- Nachfrage nach der Landung: ab Werk nur noch in Waffenruhezonen (Stationen, Raumhäfen,
  Landezonen). Umstellbar auf „überall“ oder „aus“.
- MFD, Seite SCHILD: Schiff neu gezeichnet und mittig im Schildring. Es färbt sich mit dem Rumpf.
- MFD: Die Seitenwahl gilt je Format und Ansicht, nicht mehr je Aufteilung.
- Die festgehaltene Ansicht (statt „Auto“) gehört zum Profil und gilt nach dem Neustart.
- Die Startadresse zeigt die Ansicht des Profils. `/klassik` und `/?mfd` gehen weiterhin.
- Klassik: Raketentabelle und Schiffsdaten im Querformat ohne abgeschnittene Texte.

### Behoben

- Einstellungen gingen verloren, wenn das Programm direkt aus der ZIP gestartet wurde. Es legt
  sie dann im Benutzerordner ab und übernimmt sie nach dem Entpacken.
- MFD: Eine gewählte Seite schien verloren, wenn sich die Fenstergröße und damit die Aufteilung
  änderte.

### Leistung

Gemessen im Testrechner ohne Grafikkarte, 10 Datenpakete pro Sekunde, 5.2 und 5.1 im Wechsel.

- MFD im Flug: 7,1 und 7,5 % Prozessorlast (5.1: 7,5 und 7,6 %).
- Klassik, Stufe Dezent, im Flug: 20,8 und 20,2 % (5.1: 21,0 und 19,7 %).
- Englisch und eigene Anordnung kosten nichts messbar: 6,9 und 7,0 %.

### Unverändert

- Aktionen nur auf Tastendruck, Selbstzerstörung bleibt gesperrt.
- Umstieg: `SC-Cockpit.exe` im alten Ordner ersetzen. Einstellungen aus 5.1 werden übernommen.

## 5.1 (22.12.2026), gegenüber 5.0

### Neu

- Klassische Ansicht: die Optik aus Version 4 als zweite Ansicht im selben Programm.
- Umschalten über „Menü“ (MFD) oder „Optionen“ (Klassik), Abschnitt Optik. Die Wahl gilt je Gerät.
- Klassik: Animationen in drei Stufen: Aus, Dezent (Vorgabe), Voll.
- Klassik: Bildrate mit 5, 10 oder 20 Datenpaketen pro Sekunde wählbar.
- Klassik: Programm-Einstellungen (Netzmodus, Monitor, Passphrase, Diagnose) und Demo in den Optionen.
- Quantensprung-Animation in beiden Ansichten. MFD: Sprungfenster mit Schiffsmarke auf der Seite NAV.
- Raketenwarnung in beiden Ansichten: rot mit Rahmen bei Anflug, gelb bei bloßer Erfassung, dazu
  Abwehrhinweis und Bestand an Decoy und Noise.
- Nachfrage nach der Landung in beiden Ansichten: Reparatur, Tanken, Nachladen, mit
  „mobiGlas öffnen“ und „Später“.
- MFD: Schalter „Animationen“ für Sternstreifen und Warnblinken.

### Behoben

- Radarhöhe im freien Raum zeigt „--“ statt „3,4028e+29 Mio. km“, das Radarband verschwindet.
- Ursache: Das Spiel meldet dort 3,4 · 10^38 statt „kein Wert“. Solche Riesenzahlen gelten jetzt
  bei allen Werten als nicht vorhanden.
- Luftdichte nahe null zeigt „VAKUUM“ oder „DÜNN“ statt „0,0 kg/m³“.
- Boost-Wert „100 %“ stößt nicht mehr an den Balken.
- Höhenband: Beschriftung gerundet.

### Geändert

- MFD, Seite BODEN: Die Zeile heißt „Wartung möglich“ und nutzt die Schwellen der Landungsnachfrage.
- Schwellen: Rumpf unter 99,5 %, Treibstoff unter 90 %, Täuschkörper unter dem Bestand ab Werk.
- Tester-Rückmeldungen aus 5.0 gelten auch in der klassischen Ansicht:
  - Charakter und Ausrüstung in einem Fenster, neue Figur.
  - Waffen mit Klarnamen, Alpha und DPS nur wenn bekannt.
  - Bergbau ohne Frachtraum, Tempo, Radarhöhe und Wasserstoff, Modultasten passend zum Laser.
  - Scanner: „Ping“, „Ping geladen (2 s)“, „Ziel scannen“.
  - Server ohne „pub_“, „Server-Ruckler“ statt „Hänger“, keine Kachel „Spieler“.
  - Kompass im freien Raum ausgeblendet.
- Klassik: Eine eigene Fensteranordnung für „Zu Fuß“ aus Version 4 wird einmalig zurückgesetzt.
- Datentabellen: Quantum-Tempo, Waffenschaden ab Werk und Raketentempo ergänzt.

### Leistung

Gemessen im Testrechner ohne Grafikkarte, Flugansicht, 10 Datenpakete pro Sekunde.

- Klassik in den Stufen Aus und Dezent: rund 17 % Prozessorlast statt 134 % bei Version 4.
- Klassik in der Stufe Voll: 127 %, also fast wie Version 4.
- MFD unverändert bei rund 7 %.

### Unverändert

- Programm, Symbol im Infobereich, Netzmodus und Einstellungen. Umstieg: `SC-Cockpit.exe` ersetzen.
- Aktionen nur auf Tastendruck, Selbstzerstörung bleibt gesperrt.
