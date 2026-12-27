/* Kulisse: erfundene Zeilen für die Laufschrift. Zwischen den echten Meldungen schreibt das Gerät Prüfungen und
   Debug-Zeilen über sich selbst, damit das Fenster lebt (Wunsch vom 27.12.2026: „nichts Echtes, Kram, der passt und
   atmosphärisch ist“).

   Das ist die einzige Stelle der Anzeige, an der etwas Erfundenes steht. Damit es nie mit echten Angaben verwechselt wird:
   - Die Zeilen handeln nur vom erdachten Gerät selbst: Speicher, Röhre, interner Bus, Taktgeber, Schreibwerk, Lochstreifen.
     Nie vom Schiff, vom Piloten, vom Auftrag, von der Verbindung oder von etwas, das das Spiel meldet oder das Programm
     wirklich tut (senden, speichern, mitschreiben, Befehle).
   - Sie gehen immer gut aus. Die Wörter Störung, Fehler, Warnung, Alarm und Ausfall kommen nicht vor, auch nicht verneint.
   - Jede Zeile beginnt mit einer Kennung (SYS, MEM, CRT, BUS, CLK, TTY, DBG, I/O) und passt auch hochkant in eine Zeile.
   - Das Gerät zeichnet sie matt und stumm, und jede echte Meldung räumt sie weg (kern/zeichner.js, regie.js).
   pruefwerkzeug/typ79/kulisse.cjs prüft das für jede Zeile in beiden Sprachen.

   Deutsch und Englisch stehen hier nebeneinander und nicht im Wörterbuch: Die Zeilen gibt es nur hier, und Muster mit
   Platzhaltern gälten im Wörterbuch für alle Ansichten. Das Modul braucht nichts aus der Seite, so kann die Prüfung es
   allein laden. */

// Werte für die Platzhalter {0}, {1} …: ganze Zahl, Hexzahl mit fester Stellenzahl, Dezimalzahl, eine aus einer Liste
const Z = (von, bis) => ['z', von, bis];
const H = stellen => ['h', stellen];
const D = (von, bis, stellen) => ['d', von, bis, stellen];
const W = (...liste) => ['w', liste];

/* Jeder Eintrag: z = eine Zeile [deutsch, englisch] oder mehrere, die nacheinander geschrieben werden (sie teilen sich die Werte),
   w = die Werte der Platzhalter. */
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
  // Bildröhre
  { z: [['CRT · Kathodenstrom stabil · {0} mA', 'CRT · Cathode current stable · {0} mA']], w: [Z(298, 302)] },
  { z: [['CRT · Ablenkung H/V abgeglichen', 'CRT · Deflection H/V aligned']], w: [] },
  { z: [['CRT · Anodenspannung {0} kV · im Soll', 'CRT · Anode voltage {0} kV · nominal']], w: [D(11.8, 12.2, 1)] },
  { z: [['CRT · Strahlfokus nachgeführt', 'CRT · Beam focus trimmed']], w: [] },
  { z: [['CRT · Nachleuchten gemessen · {0} ms', 'CRT · Persistence measured · {0} ms']], w: [Z(38, 52)] },
  { z: [['CRT · Raster geprüft · ohne Befund', 'CRT · Raster checked · no findings']], w: [] },
  { z: [['CRT · Zeilenzähler zurückgesetzt', 'CRT · Line counter reset']], w: [] },
  { z: [['CRT · Helligkeit nachgeführt · Stufe {0}', 'CRT · Brightness trimmed · step {0}']], w: [Z(5, 11)] },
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
  { z: [['DBG · Flags Z{0} C{1} N{2} V{3}', 'DBG · Flags Z{0} C{1} N{2} V{3}']], w: [Z(0, 1), Z(0, 1), Z(0, 1), Z(0, 1)] }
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
/* Ein Auftritt der Kulisse: meist eine Zeile, manchmal zwei oder drei kurz hintereinander, wie bei einem Prüfdurchgang.
   Ergebnis: [{ t: Text, halt: Pause danach in ms }]. Die Großschreibung macht die Regie. zuletzt merkt sich die Nummern der
   letzten Einträge, damit sich keiner bald wiederholt (die Liste gehört dem Aufrufer und wird hier fortgeschrieben). */
export function auftritt(zufall = Math.random, englisch = false, zuletzt = []) {
  const q = zufall(), zahl = q < 0.62 ? 1 : q < 0.87 ? 2 : 3, aus = [];
  while (aus.length < zahl) {
    let i, versuche = 0;
    do i = Math.min(KULISSE.length - 1, Math.floor(zufall() * KULISSE.length)); while (zuletzt.includes(i) && ++versuche < 12);
    zuletzt.push(i); while (zuletzt.length > 8) zuletzt.shift();
    const z = zeilenVon(KULISSE[i], zufall, englisch);
    z.forEach((t, i) => aus.push({ t, halt: i < z.length - 1 ? 700 + Math.round(zufall() * 900) : 160 + Math.round(zufall() * 320) }));
  }
  return aus;
}
// Sekunden Ruhe nach einem Auftritt: meist vier bis elf, ab und zu deutlich länger
export const ruhe = (zufall = Math.random) => zufall() < 0.22 ? 12 + zufall() * 10 : 4 + zufall() * 7;
// Sekunden Ruhe nach einer echten Meldung oder einem Banner, bevor die Kulisse wieder schreibt (dazu kommen bis zu fünf zufällige)
export const RUHE_NACH_MELDUNG = 9;
// Wiederholbarer Zufall für Prüfungen und Bilder (mulberry32): dieselbe Saat gibt dieselben Zeilen
export function zufallAus(saat) {
  let a = (saat | 0) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
