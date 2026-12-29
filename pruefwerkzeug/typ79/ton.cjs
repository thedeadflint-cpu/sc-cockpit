// Töne der Version 2 (Typ 79) ausmessen und als Hörprobe speichern, im Test-Browser (Node mit Playwright).
//
//   node ton.cjs [--adresse=http://127.0.0.1:8942/typ79c] [--wav=hoerprobe.wav] [--json=werte.json]
//
// Der Test-Browser hat keinen Lautsprecher. Darum rechnet er jeden Ton stumm aus (OfflineAudioContext) und misst ihn:
// Spitze in dBFS (0 = Vollausschlag), mittlere Lautstärke, solange der Ton klingt, Dauer bis zum Abklingen, Schwerpunkt der
// Tonhöhe und den Anteil der Leistung oberhalb von 2000 Hz (dort liegt, was klickt, zischt und klappert).
// Geprüft wird, was sich messen lässt: Jeder Ton ist da, keiner übersteuert, keiner ist viel lauter oder leiser als die anderen,
// keiner liegt höher als der Dauerton, keiner klickt. Dazu: Der Fernschreiber meldet dem Ton jedes Wort mit seiner Dauer,
// und die Laufschrift liegt so tief wie der Schlag (Bastis Wahl vom 27.12.2026: ein dumpfer Schlag je Wort).
// Ob es gut klingt, entscheidet nur das Ohr: Dafür schreibt --wav alle Töne hintereinander in eine Datei (Reihenfolge wie in
// der Tabelle, dazwischen eine halbe Sekunde Pause). Die Tabelle nennt, von wann bis wann jeder Ton in der Datei steht.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const fs = require('fs');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const RATE = 48000, PAUSE = 0.5;
// Was die Laufschrift bei einem neuen Auftrag schreibt (Demo), mit den Pausen des Fernschreibers
const ZEILEN = [['NEUER AUFTRAG', 200], ['AUFTRAGGEBER COVALEX SHIPPING', 140], ['MEDIZINISCHE FRACHT NACH PORT TRESSLER.', 140]];
// Name, Aufruf in der Seite, Dauer des Stücks in Sekunden
const TOENE = [
  ['Laufschrift', 'schrift', 3.6],
  ['Neuer Auftrag', 'auftrag', 1.1],
  ['Taste, angenommen', 'druckGut', 0.4],
  ['Taste, abgelehnt', 'druckSchlecht', 0.6],
  ['Reiter oder Blatt', 'blatt', 0.3],
  ['Hinweis', 'hinweis', 0.6],
  ['Röhre schaltet, Treffer', 'klack', 0.6],
  ['Alarm', 'alarm', 0.8],
  ['Abgebrochener Sprung', 'abbruch', 1.4],
  ['Hörprobe beim Einschalten', 'probe', 1.2],
  ['Dauerton beim Tod', 'dauerton', 3.8],
];
// Grenzen für alle Töne: Die Spitze bleibt unter -6 dBFS (nichts übersteuert), die mittlere Lautstärke im Klang liegt zwischen
// -46 und -22 dBFS, der Schwerpunkt der Tonhöhe höchstens bei 1000 Hz (der Dauerton hat 980), oberhalb von 2000 Hz liegt
// höchstens ein halbes Prozent der Leistung
const SPITZE_MAX = -6, MITTEL_MIN = -46, MITTEL_MAX = -22, SCHWERPUNKT_MAX = 1000, HELL_MAX = 0.005;
(async () => {
  const adresse = arg.adresse || 'http://127.0.0.1:8942/typ79c';
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {});
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const fehler = []; p.on('pageerror', e => fehler.push('uncaught: ' + String(e.stack || e).slice(0, 600)));
  await p.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; });
  await p.goto(adresse);
  await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
  const aus = await p.evaluate(async ({ TOENE, ZEILEN, RATE }) => {
    // dieselben Module, die die Seite geladen hat
    const geladen = performance.getEntriesByType('resource').map(e => e.name), adr = geladen.find(n => /\/v2\/[^/]+\/ton\.js$/.test(n));
    if (!adr) return { fehler: 'ton.js wurde von der Seite nicht geladen' };
    const { TON } = await import(adr), { Fernschreiber } = await import(adr.replace(/ton\.js$/, 'kern/zeichner.js'));
    // Der Fernschreiber meldet jedes Wort mit seinem ersten Zeichen: den Abstand zu jetzt und die Dauer, beides hier in Zeichen
    // gezählt. Ein Bild von 0,2 Sekunden schreibt sechs Zeichen auf einmal.
    const rufe = [], fs = new Fernschreiber({ cps: 30, wort: (ab, dauer) => rufe.push([Math.round(ab * 30), Math.round(dauer * 30)]) });
    const schnell = window.SCHNELL; window.SCHNELL = false; fs.schreibe([' AB CDE F']); for (let i = 0; i < 4; i++) fs.schritt(0.2); window.SCHNELL = schnell;
    const schreiber = JSON.stringify(rufe);
    const spiele = {
      schrift: () => { let t = 0.05; for (const [text, halt] of ZEILEN) { TON.zeile(text, t); t += [...text].length / 30 + halt / 1000; } },
      auftrag: () => TON.auftrag(0.05), druckGut: () => TON.druck(true, 0.05), druckSchlecht: () => TON.druck(false, 0.05), blatt: () => TON.blatt(0.05),
      hinweis: () => TON.hinweis(0.05), klack: () => TON.klack(0.05), alarm: () => TON.alarm(0.05), abbruch: () => TON.abbruch(0.05), dauerton: () => TON.dauerton(3.4, 0.05),
      probe: () => { TON.druck(true, 0.05); TON.zeile('xxx xxx xx xxxxxxx', 0.3); }
    };
    // Leistung je Frequenz (FFT über das ganze Stück)
    const spektrum = d => {
      let n = 1; while (n < d.length) n *= 2;
      const re = new Float64Array(n), im = new Float64Array(n); re.set(d);
      for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const x = re[i]; re[i] = re[j]; re[j] = x; } }
      for (let len = 2; len <= n; len *= 2) {
        const w = -2 * Math.PI / len, wr = Math.cos(w), wi = Math.sin(w);
        for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, e = a + len / 2, xr = re[e] * cr - im[e] * ci, xi = re[e] * ci + im[e] * cr; re[e] = re[a] - xr; im[e] = im[a] - xi; re[a] += xr; im[a] += xi; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
      }
      const lei = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) lei[i] = re[i] * re[i] + im[i] * im[i];
      return { lei, schritt: RATE / n };
    };
    const stuecke = [], werte = [];
    for (const [name, ruf, dauer] of TOENE) {
      const c = new OfflineAudioContext(1, Math.round(RATE * dauer), RATE);
      TON.an = true; TON.ctx = c; TON.aus = null; TON.bereit = () => true; TON.baue();
      spiele[ruf]();
      const d = (await c.startRendering()).getChannelData(0);
      let spitze = 0, q = 0, anfang = -1, ende = 0, nd = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > spitze) spitze = a; q += a * a; if (a > 0.001) { ende = i; if (anfang < 0) anfang = i; } if (!(a <= 1)) nd++; }
      const { lei, schritt } = spektrum(d); let summe = 0, moment = 0, hell = 0;
      for (let i = 1; i < lei.length; i++) { const f = i * schritt; summe += lei[i]; moment += lei[i] * f; if (f > 2000) hell += lei[i]; }
      werte.push({ name, spitze, mittel: Math.sqrt(q / Math.max(1, ende - Math.max(0, anfang) + 1)), dauer: anfang < 0 ? 0 : (ende - anfang) / RATE, schwerpunkt: summe ? moment / summe : 0, hell: summe ? hell / summe : 0, nd });
      stuecke.push(Array.from(d, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767)));
    }
    return { werte, stuecke, schreiber };
  }, { TOENE, ZEILEN, RATE });
  await b.close();
  if (aus.fehler) { console.error(aus.fehler); process.exit(1); }
  const db = x => x > 0 ? (20 * Math.log10(x)).toFixed(1) : '-inf';
  console.log('Ton'.padEnd(34) + 'in der Datei s  Spitze dBFS  Mittel im Klang dBFS  Dauer s  Schwerpunkt Hz  über 2000 Hz');
  let ab = 0;
  aus.werte.forEach((w, i) => {
    const sp = 20 * Math.log10(w.spitze || 1e-9), mi = 20 * Math.log10(w.mittel || 1e-9), bis = ab + TOENE[i][2];
    console.log(w.name.padEnd(34) + (ab.toFixed(1) + ' bis ' + bis.toFixed(1)).padStart(14) + db(w.spitze).padStart(13) + db(w.mittel).padStart(22) + w.dauer.toFixed(2).padStart(9) + String(Math.round(w.schwerpunkt)).padStart(16) + ((w.hell * 100).toFixed(3) + ' %').padStart(14));
    w.von = ab; w.bis = bis; ab = bis + PAUSE;
    if (w.nd) fehler.push(w.name + ': ' + w.nd + ' Werte außerhalb des Bereichs');
    if (!(w.spitze > 0)) { fehler.push(w.name + ': stumm'); return; }
    if (sp > SPITZE_MAX) fehler.push(w.name + ': Spitze ' + sp.toFixed(1) + ' dBFS, höchstens ' + SPITZE_MAX);
    if (mi > MITTEL_MAX) fehler.push(w.name + ': zu laut (Mittel ' + mi.toFixed(1) + ' dBFS, höchstens ' + MITTEL_MAX + ')');
    if (mi < MITTEL_MIN) fehler.push(w.name + ': zu leise (Mittel ' + mi.toFixed(1) + ' dBFS, mindestens ' + MITTEL_MIN + ')');
    if (w.schwerpunkt > SCHWERPUNKT_MAX) fehler.push(w.name + ': zu hell (Schwerpunkt ' + Math.round(w.schwerpunkt) + ' Hz, höchstens ' + SCHWERPUNKT_MAX + ')');
    if (w.hell > HELL_MAX) fehler.push(w.name + ': klickt oder zischt (' + (w.hell * 100).toFixed(2) + ' % der Leistung über 2000 Hz, höchstens ' + HELL_MAX * 100 + ')');
  });
  // Die Laufschrift ist der dumpfe Schlag, einmal je Wort: Ihr Schwerpunkt liegt dort, wo der von „Röhre schaltet“ liegt
  const lauf = aus.werte.find(w => w.name === 'Laufschrift'), schlag = aus.werte.find(w => w.name === 'Röhre schaltet, Treffer');
  if (Math.abs(lauf.schwerpunkt - schlag.schwerpunkt) > 15) fehler.push('Laufschrift klingt nicht wie der Schlag: Schwerpunkt ' + Math.round(lauf.schwerpunkt) + ' Hz, der Schlag hat ' + Math.round(schlag.schwerpunkt));
  // ' AB CDE F' (das Leerzeichen vorn fällt beim Umbrechen weg). Das erste Bild schreibt „AB CDE“: AB beginnt sofort und dauert
  // 2 Zeichen, CDE beginnt 3 Zeichen später und dauert 3. Das zweite Bild schreibt „ F“: F beginnt 1 Zeichen später und dauert 1.
  const soll = JSON.stringify([[0, 2], [3, 3], [1, 1]]);
  if (aus.schreiber !== soll) fehler.push('Fernschreiber meldet ' + aus.schreiber + ', erwartet ' + soll);
  if (arg.json) fs.writeFileSync(arg.json, JSON.stringify(aus.werte, null, 1));
  if (arg.wav) {
    const pause = new Array(Math.round(RATE * PAUSE)).fill(0), alle = aus.stuecke.flatMap(s => [...s, ...pause]);
    const kopf = Buffer.alloc(44); kopf.write('RIFF', 0); kopf.writeUInt32LE(36 + alle.length * 2, 4); kopf.write('WAVEfmt ', 8); kopf.writeUInt32LE(16, 16); kopf.writeUInt16LE(1, 20); kopf.writeUInt16LE(1, 22);
    kopf.writeUInt32LE(RATE, 24); kopf.writeUInt32LE(RATE * 2, 28); kopf.writeUInt16LE(2, 32); kopf.writeUInt16LE(16, 34); kopf.write('data', 36); kopf.writeUInt32LE(alle.length * 2, 40);
    const daten = Buffer.alloc(alle.length * 2); alle.forEach((x, i) => daten.writeInt16LE(x, i * 2));
    fs.writeFileSync(arg.wav, Buffer.concat([kopf, daten]));
    console.log('Hörprobe:', arg.wav, '·', (alle.length / RATE).toFixed(1), 's');
  }
  console.log(fehler.length ? 'MELDUNGEN:\n' + [...new Set(fehler)].join('\n') : 'Töne: ' + aus.werte.length + ' · keine Meldungen');
  process.exit(fehler.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
