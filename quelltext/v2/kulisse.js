/* Kulisse: erfundene Zeilen für die Laufschrift. Zwischen den echten Meldungen schreibt das Gerät Prüfungen und
   Debug-Zeilen, damit das Fenster lebt (Wunsch vom 27.12.2026: „nichts Echtes, Kram, der passt und atmosphärisch ist“).

   Das ist die einzige Stelle der Anzeige, an der etwas Erfundenes steht. Damit es nie mit echten Angaben verwechselt wird:
   - Die Zeilen handeln vom erdachten Gerät selbst (Speicher, interner Bus, Taktgeber, Schreibwerk, Lochstreifen) und,
     seit 5.11.0, von seiner Buchhaltung rund um die Technik des Star-Citizen-Universums (Wunsch vom 28.12.2026: „noch mehr
     nach der Technik von Star Citizen“): Kataloge und Tabellen der Navigation (OM, QT-Marker, Lagrange-Punkte), IFCS,
     Avionik-Blades, MFD, HUD, mobiGlas, Normzeit SET, RegTag, Signaturtabellen.
   - Nie nennen sie einen Zustand, einen Messwert oder ein Ereignis von etwas, das die Anzeige echt zeigt oder nach dem
     der Pilot handelt: nichts über Ort, Ziel, Auftrag, Konto, Pilot, Waffen, Raketen, Treibstoff, Rumpf oder Türen, nichts
     über die Verbindung zum Spiel und nichts, was das Programm wirklich tut (senden, speichern, mitschreiben, Befehle).
   - Über ein Bauteil, das die Anzeige überwacht (Kraftwerk, Schilde, Kühlung, Quantum-Antrieb, Triebwerke, Radar,
     Sensoren, Lebenserhaltung, Schwerkraft), steht nur Buchhaltung unter der Kennung LOG: Eine Messreihe wurde
     abgelegt, eine Kennlinie archiviert. Nie, wie es dem Bauteil geht. So kann keine Zeile einer echten Meldung
     widersprechen.
   - Zeilen über die Technik eines Schiffs (fz) kommen nur, solange der Pilot in einem Fahrzeug sitzt.
   - Sie gehen immer gut aus. Die Wörter Störung, Fehler, Warnung, Alarm und Ausfall kommen nicht vor, auch nicht verneint.
   - Jede Zeile beginnt mit einer Kennung (KENNUNGEN) und passt auch hochkant in eine Zeile.
   - Das Gerät zeichnet sie matt und stumm, und jede echte Meldung räumt sie weg (kern/zeichner.js, regie.js).
   pruefwerkzeug/typ79/kulisse.cjs prüft das für jede Zeile in beiden Sprachen.

   Wie oft: seit 5.11.0 etwa einmal je Minute, und jedes Mal nur ein Eintrag (Wunsch vom 28.12.2026). In 5.10.2 waren es
   rund vier Zeilen je Minute, in 5.10.1 rund acht. Die Zeilen zur Bildröhre (Kennung CRT) gibt es seit 5.10.2 nicht mehr.

   Deutsch und Englisch stehen hier nebeneinander und nicht im Wörterbuch: Die Zeilen gibt es nur hier, und Muster mit
   Platzhaltern gälten im Wörterbuch für alle Ansichten. Das Modul braucht nichts aus der Seite, so kann die Prüfung es
   allein laden. */

// Die Kennungen, mit denen eine Zeile beginnen darf. LOG steht nur vor der Buchhaltung über ein überwachtes Bauteil.
export const KENNUNGEN = ['SYS', 'MEM', 'BUS', 'CLK', 'TTY', 'DBG', 'I/O', 'NAV', 'IFCS', 'AVI', 'MFD', 'HUD', 'MOBI', 'COMM', 'REG', 'ATC', 'SIG', 'LOG'];

// Werte für die Platzhalter {0}, {1} …: ganze Zahl, Hexzahl mit fester Stellenzahl, Dezimalzahl, eine aus einer Liste
const Z = (von, bis) => ['z', von, bis];
const H = stellen => ['h', stellen];
const D = (von, bis, stellen) => ['d', von, bis, stellen];
const W = (...liste) => ['w', liste];

/* Jeder Eintrag: z = eine Zeile [deutsch, englisch] oder mehrere, die nacheinander geschrieben werden (sie teilen sich die Werte),
   w = die Werte der Platzhalter, fz = nur in einem Fahrzeug (Technik eines Schiffs). */
export const KULISSE = [
  // Selbstprüfung
  { z: [['SYS · Selbsttest {0} gestartet', 'SYS · Self test {0} started'], ['SYS · Selbsttest {0} bestanden', 'SYS · Self test {0} passed']], w: [Z(11, 98)] },
  { z: [['SYS · Prüflauf {0} · ohne Befund', 'SYS · Check run {0} · no findings']], w: [Z(100, 999)] },
  { z: [['SYS · Watchdog bedient', 'SYS · Watchdog serviced']], w: [] },
  { z: [['SYS · Leerlauf · {0} Durchläufe', 'SYS · Idle loop · {0} passes']], w: [Z(1000, 9999)] },
  { z: [['SYS · {0} Prozesse · kein Rückstand', 'SYS · {0} processes · no backlog']], w: [Z(6, 14)] },
  { z: [['SYS · Mikroprogramm geprüft · OK', 'SYS · Microcode verified · OK']], w: [] },
  { z: [['SYS · Rechenwerk Register {0} · OK', 'SYS · Processor register {0} · OK']], w: [Z(0, 7)] },
  // Speicher
  { z: [['MEM · Bank {0} geprüft · {1} Worte · OK', 'MEM · Bank {0} verified · {1} words · OK']], w: [Z(1, 8), W(4096, 8192, 16384)] },
  { z: [['MEM · Prüfsumme {0} · gültig', 'MEM · Checksum {0} · valid']], w: [H(4)] },
  { z: [['MEM · Puffer {0} geleert', 'MEM · Buffer {0} flushed']], w: [Z(1, 16)] },
  { z: [['MEM · {0} Zellen freigegeben', 'MEM · {0} cells released']], w: [Z(64, 960)] },
  { z: [['MEM · Festspeicher Signatur {0} · stimmt', 'MEM · ROM signature {0} · match']], w: [H(4)] },
  { z: [['MEM · Bereich {0} geprüft', 'MEM · Range {0} verified']], w: [W('0000-3FFF', '4000-7FFF', '8000-BFFF', 'C000-FFFF')] },
  { z: [['MEM · Stapel {0} von 256 belegt', 'MEM · Stack {0} of 256 in use']], w: [Z(12, 96)] },
  // interner Bus
  { z: [['BUS · A/B synchron · Versatz {0} ms', 'BUS · A/B in sync · skew {0} ms']], w: [D(0.1, 0.9, 1)] },
  { z: [['BUS · Baugruppe {0} quittiert · {1} ms', 'BUS · Module {0} acknowledged · {1} ms']], w: [Z(1, 12), Z(2, 9)] },
  { z: [['BUS · Abfrage 1 bis {0} · alle antworten', 'BUS · Poll 1 to {0} · all responding']], w: [Z(8, 12)] },
  { z: [['BUS · Parität Leitung {0} · OK', 'BUS · Parity line {0} · OK']], w: [Z(1, 8)] },
  { z: [['BUS · Interrupt {0} bedient · {1} ms', 'BUS · Interrupt {0} serviced · {1} ms']], w: [Z(1, 7), Z(1, 4)] },
  // Taktgeber
  { z: [['CLK · Taktgeber stabil · Drift {0} ppm', 'CLK · Oscillator stable · drift {0} ppm']], w: [Z(1, 9)] },
  { z: [['CLK · Zeitscheibe {0} · im Takt', 'CLK · Time slice {0} · on time']], w: [Z(100, 999)] },
  // Schreibwerk und Bänder
  { z: [['TTY · Lochstreifen {0} · {1} Zeilen', 'TTY · Punched tape {0} · {1} lines']], w: [Z(1, 9), Z(80, 400)] },
  { z: [['TTY · Schreibwerk bereit', 'TTY · Type unit ready']], w: [] },
  { z: [['TTY · Zeichensatz geprüft · {0} Zeichen', 'TTY · Character set verified · {0} glyphs']], w: [W(96, 128)] },
  { z: [['TTY · Magnetband Spur {0} · bereit', 'TTY · Magnetic tape track {0} · ready']], w: [Z(1, 9)] },
  { z: [['TTY · Tastenmatrix geprüft · OK', 'TTY · Key matrix checked · OK']], w: [] },
  // Ein- und Ausgabe des Geräts
  { z: [['I/O · Eingang {0} · Pegel im Soll', 'I/O · Input {0} · level nominal']], w: [Z(1, 8)] },
  { z: [['I/O · Anschluss {0} abgefragt · OK', 'I/O · Port {0} polled · OK']], w: [H(2)] },
  // Debug
  { z: [['DBG · Reg A {0} · X {1} · Y {2}', 'DBG · Reg A {0} · X {1} · Y {2}']], w: [H(2), H(2), H(2)] },
  { z: [['DBG · Unterprogramm {0} beendet · {1} ms', 'DBG · Subroutine {0} returned · {1} ms']], w: [H(4), Z(1, 9)] },
  { z: [['DBG · Haltepunkt {0} übergangen', 'DBG · Breakpoint {0} skipped']], w: [Z(1, 24)] },
  { z: [['DBG · Ablaufspur {0} · {1} Schritte', 'DBG · Trace {0} · {1} steps']], w: [H(2), Z(120, 980)] },
  { z: [['DBG · Stapelzeiger {0} · im Bereich', 'DBG · Stack pointer {0} · in range']], w: [H(4)] },
  { z: [['DBG · PC {0} · Opcode {1}', 'DBG · PC {0} · Opcode {1}']], w: [H(4), H(2)] },
  { z: [['DBG · Zweig {0} genommen', 'DBG · Branch {0} taken']], w: [H(4)] },
  { z: [['DBG · Flags Z{0} C{1} N{2} V{3}', 'DBG · Flags Z{0} C{1} N{2} V{3}']], w: [Z(0, 1), Z(0, 1), Z(0, 1), Z(0, 1)] },
  /* ---- Seit 5.11.0: Technik des Star-Citizen-Universums. Nur Kataloge, Tabellen, Uhren und Protokolle, nie ein Zustand. */
  // Navigation: OM = Orbital Marker um einen Himmelskörper, QT-Marker = Ziele für Quantum Travel
  { z: [['NAV · Sternkatalog {0} geprüft', 'NAV · Star catalog {0} verified']], w: [H(4)] },
  { z: [['NAV · Ephemeriden nachgeführt · {0} Körper', 'NAV · Ephemeris refreshed · {0} bodies']], w: [Z(40, 96)] },
  { z: [['NAV · OM-Tabelle geladen · {0} Marker', 'NAV · OM table loaded · {0} markers']], w: [W(6, 12, 18, 24)] },
  { z: [['NAV · QT-Marker Katalog · {0} Einträge', 'NAV · QT marker catalog · {0} entries']], w: [Z(120, 480)] },
  { z: [['NAV · Lagrange-Punkte berechnet · L1 bis L5', 'NAV · Lagrange points computed · L1 to L5']], w: [] },
  // IFCS, die Flugregelung (Intelligent Flight Control System)
  { fz: true, z: [['IFCS · Regelgesetz {0} geladen', 'IFCS · Control law {0} loaded']], w: [Z(1, 9)] },
  { fz: true, z: [['IFCS · Trägheitsplattform abgeglichen', 'IFCS · Inertial platform aligned']], w: [] },
  { fz: true, z: [['IFCS · Kreiselsatz {0} · Drift {1} mrad/h', 'IFCS · Gyro set {0} · drift {1} mrad/h']], w: [Z(1, 3), D(0.1, 0.9, 1)] },
  { fz: true, z: [['IFCS · Stellglied-Tabelle {0} geprüft', 'IFCS · Actuator table {0} verified']], w: [H(2)] },
  { fz: true, z: [['IFCS · Lagefilter Zyklus {0} · im Takt', 'IFCS · Attitude filter cycle {0} · on time']], w: [Z(100, 999)] },
  // Avionik: Rechner-Blades, MFD und HUD
  { z: [['AVI · Blade {0} quittiert · {1} ms', 'AVI · Blade {0} acknowledged · {1} ms']], w: [Z(1, 6), Z(2, 9)] },
  { z: [['AVI · Kernprogramm {0} · gültig', 'AVI · Core firmware {0} · valid']], w: [H(4)] },
  { z: [['MFD · Seitentabelle geladen · {0} Seiten', 'MFD · Page table loaded · {0} pages']], w: [Z(8, 24)] },
  { z: [['MFD · Bildspeicher {0} abgeglichen', 'MFD · Frame store {0} aligned']], w: [Z(1, 4)] },
  { z: [['HUD · Symbolsatz geladen · {0} Zeichen', 'HUD · Symbol set loaded · {0} glyphs']], w: [W(128, 256)] },
  { z: [['HUD · Projektor justiert · Versatz {0} mrad', 'HUD · Projector aligned · offset {0} mrad']], w: [D(0.1, 0.9, 1)] },
  // mobiGlas
  { z: [['MOBI · mobiGlas-Uhr abgeglichen · {0} ms', 'MOBI · mobiGlas clock aligned · {0} ms']], w: [Z(1, 9)] },
  { z: [['MOBI · Journal indiziert · {0} Einträge', 'MOBI · Journal indexed · {0} entries']], w: [Z(12, 240)] },
  { z: [['MOBI · Kartenkacheln im Speicher · {0}', 'MOBI · Map tiles cached · {0}']], w: [Z(64, 512)] },
  { z: [['MOBI · Schlüsseltausch {0} · gültig', 'MOBI · Key exchange {0} · valid']], w: [H(4)] },
  // Funk: SET = Standard Earth Time, die Normzeit der UEE
  { z: [['COMM · Normzeit SET · Versatz {0} ms', 'COMM · SET time base · skew {0} ms']], w: [Z(1, 9)] },
  { z: [['COMM · Relaistabelle · {0} Stationen', 'COMM · Relay table · {0} stations']], w: [Z(6, 14)] },
  { z: [['COMM · Schlüssel {0} gewechselt', 'COMM · Cipher key {0} rotated']], w: [H(4)] },
  // Kennzeichen des Schiffs und Landeprotokoll
  { fz: true, z: [['REG · RegTag-Prüfsumme {0} · gültig', 'REG · RegTag checksum {0} · valid']], w: [H(4)] },
  { fz: true, z: [['ATC · Landeprotokoll Fassung {0} geladen', 'ATC · Landing protocol version {0} loaded']], w: [D(2, 4.9, 1)] },
  // Signaturen: IR Wärme, EM Strahlung, CS Querschnitt
  { z: [['SIG · Signaturtabelle IR/EM/CS geladen', 'SIG · Signature table IR/EM/CS loaded']], w: [] },
  { z: [['SIG · Rauschmaske {0} berechnet', 'SIG · Noise mask {0} computed']], w: [H(2)] },
  // Buchhaltung über überwachte Bauteile: nur, dass etwas abgelegt wurde, nie wie es dem Bauteil geht
  { fz: true, z: [['LOG · Kraftwerk Lastkurve {0} archiviert', 'LOG · Power plant curve {0} archived']], w: [H(4)] },
  { fz: true, z: [['LOG · Schild Messreihe {0} abgelegt', 'LOG · Shield series {0} filed']], w: [H(4)] },
  { fz: true, z: [['LOG · Kühlkreis Messreihe {0} abgelegt', 'LOG · Coolant loop series {0} filed']], w: [H(4)] },
  { fz: true, z: [['LOG · Quantum Kennlinie {0} abgelegt', 'LOG · Quantum curve {0} filed']], w: [H(4)] },
  { fz: true, z: [['LOG · Triebwerk Schubkurve {0} abgelegt', 'LOG · Thruster curve {0} filed']], w: [H(4)] },
  { fz: true, z: [['LOG · Radar Echo-Katalog {0} verdichtet', 'LOG · Radar echo catalog {0} compacted']], w: [H(2)] }
];

// Ein Wert nach seiner Beschreibung. q ist eine Zufallszahl von 0 bis unter 1: 0 gibt den kleinsten Wert, knapp 1 den größten.
export function wert(art, q, englisch) {
  switch (art[0]) {
    case 'z': return String(art[1] + Math.min(art[2] - art[1], Math.floor(q * (art[2] - art[1] + 1))));
    case 'h': return Math.min(16 ** art[1] - 1, Math.floor(q * 16 ** art[1])).toString(16).toUpperCase().padStart(art[1], '0');
    case 'd': { const s = (art[1] + q * (art[2] - art[1])).toFixed(art[3]); return englisch ? s : s.replace('.', ','); }
    default: return String(art[1][Math.min(art[1].length - 1, Math.floor(q * art[1].length))]);
  }
}
// Die Zeilen eines Eintrags mit gezogenen Werten: [Text, …] in einer Sprache
export function zeilenVon(eintrag, zufall = Math.random, englisch = false) {
  const werte = eintrag.w.map(a => wert(a, zufall(), englisch));
  return eintrag.z.map(z => z[englisch ? 1 : 0].replace(/\{(\d)\}/g, (m, i) => werte[i]));
}
/* Ein Auftritt der Kulisse: ein Eintrag, also meist eine Zeile, selten zwei, die zusammengehören. Ergebnis: [{ t: Text, halt:
   Pause danach in ms }]. Die Großschreibung macht die Regie. zuletzt merkt sich die Nummern der letzten Einträge, damit sich
   keiner bald wiederholt (die Liste gehört dem Aufrufer und wird hier fortgeschrieben). imFahrzeug: Sitzt der Pilot in einem
   Fahrzeug? Zu Fuß und ohne Daten entfallen die Einträge über die Technik eines Schiffs (fz). */
export const MERKE = 20;   // so viele Einträge lang wiederholt sich keiner: bei einem Auftritt je Minute rund zwanzig Minuten
export function auftritt(zufall = Math.random, englisch = false, zuletzt = [], imFahrzeug = true) {
  const wahl = []; KULISSE.forEach((e, i) => { if ((imFahrzeug || !e.fz) && !zuletzt.includes(i)) wahl.push(i); });
  const i = wahl[Math.min(wahl.length - 1, Math.floor(zufall() * wahl.length))];
  zuletzt.push(i); while (zuletzt.length > MERKE) zuletzt.shift();
  const z = zeilenVon(KULISSE[i], zufall, englisch);
  return z.map((t, n) => ({ t, halt: n < z.length - 1 ? 700 + Math.round(zufall() * 900) : 160 + Math.round(zufall() * 320) }));
}
// Sekunden Ruhe nach einem Auftritt: 50 bis 66, im Mittel 58. Mit der Zeit, die ein Auftritt zum Schreiben braucht, kommt so
// etwa einmal je Minute eine Zeile. Öfter schreibt die Kulisse nie, auch nicht nach einer echten Meldung (regie.js).
export const RUHE_VON = 50, RUHE_BIS = 66;
export const ruhe = (zufall = Math.random) => RUHE_VON + zufall() * (RUHE_BIS - RUHE_VON);
// Sekunden Ruhe nach einer echten Meldung oder einem Banner, bevor die Kulisse wieder schreibt (dazu kommen bis zu fünf zufällige)
export const RUHE_NACH_MELDUNG = 9;
// Wiederholbarer Zufall für Prüfungen und Bilder (mulberry32): dieselbe Saat gibt dieselben Zeilen
export function zufallAus(saat) {
  let a = (saat | 0) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
