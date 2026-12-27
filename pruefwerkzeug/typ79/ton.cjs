// Töne der Version 2 (Typ 79) ausmessen und als Hörprobe speichern, im Test-Browser (Node mit Playwright).
//
//   node ton.cjs [--adresse=http://127.0.0.1:8942/typ79a] [--wav=hoerprobe.wav] [--json=werte.json]
//
// Der Test-Browser hat keinen Lautsprecher. Darum rechnet er jeden Ton stumm aus (OfflineAudioContext) und misst ihn:
// Spitze in dBFS (0 = Vollausschlag), mittlere Lautstärke, solange der Ton klingt, Dauer bis zum Abklingen, Schwerpunkt der
// Tonhöhe und wie rein der Ton ist (Anteil der Leistung in den fünf stärksten von sechzig Tonhöhen zwischen 150 und 6000 Hz).
// Geprüft wird, was sich messen lässt: Jeder Ton ist da, keiner übersteuert, keiner ist viel lauter oder leiser als die anderen,
// die Laufschrift klingt nach Rauschen und nicht nach einem reinen Ton. Ob es gut klingt, entscheidet nur das Ohr:
// Dafür schreibt --wav alle Töne hintereinander in eine Datei (Reihenfolge wie in der Tabelle, dazwischen eine halbe Sekunde Pause).
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const fs = require('fs');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const RATE = 48000;
// Was die Laufschrift bei einem neuen Auftrag schreibt (Demo), mit den Pausen des Fernschreibers
const ZEILEN = [['NEUER AUFTRAG', 200], ['AUFTRAGGEBER COVALEX SHIPPING', 140], ['MEDIZINISCHE FRACHT NACH PORT TRESSLER.', 140]];
// Name, Aufruf in der Seite, Dauer des Stücks in Sekunden
const TOENE = [
  ['Laufschrift, drei Zeilen', 'laufschrift', 3.6],
  ['Neuer Auftrag', 'auftrag', 1.0],
  ['Taste, angenommen', 'druckGut', 0.6],
  ['Taste, abgelehnt', 'druckSchlecht', 0.8],
  ['Reiter oder Blatt', 'blatt', 0.5],
  ['Hinweis', 'hinweis', 0.7],
  ['Relais', 'klack', 0.6],
  ['Alarm', 'alarm', 1.1],
  ['Abgebrochener Sprung', 'abbruch', 1.7],
  ['Hörprobe beim Einschalten', 'probe', 1.2],
  ['Dauerton beim Tod', 'dauerton', 3.8],
];
// Grenzen für alle Töne: Die Spitze bleibt unter -6 dBFS (nichts übersteuert), die mittlere Lautstärke im Klang liegt zwischen -46 und -24 dBFS
const SPITZE_MAX = -6, MITTEL_MIN = -46, MITTEL_MAX = -24;
(async () => {
  const adresse = arg.adresse || 'http://127.0.0.1:8942/typ79a';
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {});
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const fehler = []; p.on('pageerror', e => fehler.push('uncaught: ' + String(e.stack || e).slice(0, 600)));
  await p.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; });
  await p.goto(adresse);
  await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
  const aus = await p.evaluate(async ({ TOENE, ZEILEN, RATE }) => {
    // dasselbe Modul, das die Seite geladen hat
    const adr = performance.getEntriesByType('resource').map(e => e.name).find(n => /\/v2\/[^/]+\/ton\.js$/.test(n));
    if (!adr) return { fehler: 'ton.js wurde von der Seite nicht geladen' };
    const { TON } = await import(adr);
    const spiele = {
      laufschrift: () => { let t = 0.05; for (const [text, halt] of ZEILEN) { for (const z of text) { TON.zeichen(z, t); t += 1 / 30; } TON.zeichen('\n', t); t += halt / 1000; } },
      auftrag: () => TON.auftrag(0.05), druckGut: () => TON.druck(true, 0.05), druckSchlecht: () => TON.druck(false, 0.05), blatt: () => TON.blatt(0.05),
      hinweis: () => TON.hinweis(0.05), klack: () => TON.klack(0.05), alarm: () => TON.alarm(0.05), abbruch: () => TON.abbruch(0.05), dauerton: () => TON.dauerton(3.4, 0.05),
      probe: () => { TON.druck(true, 0.05); for (let i = 0; i < 12; i++) TON.zeichen(i === 5 ? ' ' : 'x', 0.27 + i / 30); TON.zeichen('\n', 0.27 + 12 / 30); }
    };
    const stuecke = [], werte = [];
    for (const [name, ruf, dauer] of TOENE) {
      const c = new OfflineAudioContext(1, Math.round(RATE * dauer), RATE);
      TON.an = true; TON.ctx = c; TON.aus = null; TON.bereit = () => true; TON.baue();
      spiele[ruf]();
      const d = (await c.startRendering()).getChannelData(0);
      let spitze = 0, q = 0, anfang = -1, ende = 0, nd = 0; for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > spitze) spitze = a; q += a * a; if (a > 0.001) { ende = i; if (anfang < 0) anfang = i; } if (!(a <= 1)) nd++; }
      // Leistung in 60 Tonhöhen von 150 bis 6000 Hz (Goertzel): daraus der Schwerpunkt (jede Tonhöhe steht für ein Band, das mit ihr breiter wird) und wie rein der Ton ist
      const n = Math.min(d.length, ende + 1), lei = [], hz = []; for (let k = 0; k < 60; k++) { const f = 150 * Math.pow(40, k / 59), w = 2 * Math.PI * f / RATE, co = 2 * Math.cos(w); let s1 = 0, s2 = 0; for (let i = 0; i < n; i++) { const s0 = d[i] + co * s1 - s2; s2 = s1; s1 = s0; } lei.push(s1 * s1 + s2 * s2 - co * s1 * s2); hz.push(f); }
      const summe = lei.reduce((a, x) => a + x, 0), sortiert = [...lei].sort((a, x) => x - a), rein = summe ? (sortiert[0] + sortiert[1] + sortiert[2] + sortiert[3] + sortiert[4]) / summe : 0;
      werte.push({ name, spitze, mittel: Math.sqrt(q / Math.max(1, ende - Math.max(0, anfang) + 1)), dauer: anfang < 0 ? 0 : (ende - anfang) / RATE, schwerpunkt: summe ? lei.reduce((a, x, i) => a + x * hz[i] * hz[i], 0) / lei.reduce((a, x, i) => a + x * hz[i], 0) : 0, rein, nd });
      stuecke.push(Array.from(d, x => Math.round(Math.max(-1, Math.min(1, x)) * 32767)));
    }
    return { werte, stuecke };
  }, { TOENE, ZEILEN, RATE });
  await b.close();
  if (aus.fehler) { console.error(aus.fehler); process.exit(1); }
  const db = x => x > 0 ? (20 * Math.log10(x)).toFixed(1) : '-inf';
  console.log('Ton'.padEnd(28) + 'Spitze dBFS  Mittel im Klang dBFS  Dauer s  Schwerpunkt Hz  Anteil stärkste Töne');
  aus.werte.forEach(w => {
    const sp = 20 * Math.log10(w.spitze || 1e-9), mi = 20 * Math.log10(w.mittel || 1e-9);
    console.log(w.name.padEnd(28) + db(w.spitze).padStart(11) + db(w.mittel).padStart(22) + w.dauer.toFixed(2).padStart(9) + String(Math.round(w.schwerpunkt)).padStart(16) + (Math.round(w.rein * 100) + ' %').padStart(22));
    if (w.nd) fehler.push(w.name + ': ' + w.nd + ' Werte außerhalb des Bereichs');
    if (!(w.spitze > 0)) fehler.push(w.name + ': stumm');
    else if (sp > SPITZE_MAX) fehler.push(w.name + ': Spitze ' + sp.toFixed(1) + ' dBFS, höchstens ' + SPITZE_MAX);
    else if (mi > MITTEL_MAX) fehler.push(w.name + ': zu laut (Mittel ' + mi.toFixed(1) + ' dBFS, höchstens ' + MITTEL_MAX + ')');
    else if (mi < MITTEL_MIN) fehler.push(w.name + ': zu leise (Mittel ' + mi.toFixed(1) + ' dBFS, mindestens ' + MITTEL_MIN + ')');
  });
  // Die Laufschrift soll klappern, nicht piepen: Ein reiner Ton hätte fast alle Leistung in wenigen Tonhöhen
  if (aus.werte[0].rein > 0.7) fehler.push('Laufschrift: klingt nach einem reinen Ton (' + Math.round(aus.werte[0].rein * 100) + ' % der Leistung in fünf von sechzig Tonhöhen)');
  if (arg.json) fs.writeFileSync(arg.json, JSON.stringify(aus.werte, null, 1));
  if (arg.wav) {
    const pause = new Array(Math.round(RATE * 0.5)).fill(0), alle = aus.stuecke.flatMap(s => [...s, ...pause]);
    const kopf = Buffer.alloc(44); kopf.write('RIFF', 0); kopf.writeUInt32LE(36 + alle.length * 2, 4); kopf.write('WAVEfmt ', 8); kopf.writeUInt32LE(16, 16); kopf.writeUInt16LE(1, 20); kopf.writeUInt16LE(1, 22);
    kopf.writeUInt32LE(RATE, 24); kopf.writeUInt32LE(RATE * 2, 28); kopf.writeUInt16LE(2, 32); kopf.writeUInt16LE(16, 34); kopf.write('data', 36); kopf.writeUInt32LE(alle.length * 2, 40);
    const daten = Buffer.alloc(alle.length * 2); alle.forEach((x, i) => daten.writeInt16LE(x, i * 2));
    fs.writeFileSync(arg.wav, Buffer.concat([kopf, daten]));
    console.log('Hörprobe:', arg.wav, '·', (alle.length / RATE).toFixed(1), 's');
  }
  console.log(fehler.length ? 'MELDUNGEN:\n' + [...new Set(fehler)].join('\n') : 'Töne: ' + aus.werte.length + ' · keine Meldungen');
  process.exit(fehler.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
