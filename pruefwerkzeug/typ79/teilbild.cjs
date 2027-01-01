// Teilbild gleich Vollbild: Typ-79-C malt seit 5.12.0 nur die Fenster neu, die sich geändert haben, und lädt nur diese Stellen zur
// Grafik. Diese Prüfung lässt das Gerät so laufen wie im Betrieb und vergleicht nach jedem Bild Punkt für Punkt (teilbild-seite.js):
//   - T: Was auf der Grafikkarte liegt (Textur des Schirms), ist die Zeichnung,
//   - V: nach jeder Prüfung aller Fenster (zehnmal je Sekunde) ist die Zeichnung dieselbe wie ein ganz neu gemaltes Bild,
//   - S: zwischen zwei Prüfungen gilt das für die Felder, die mit jedem Bild weiterlaufen (Grafik des Blatts, Herzlinie, Laufschrift).
// 26 Szenen mit Eingriffen: Tippen und Halten, Laufschrift, kurze Meldung, neuer Auftrag, Farbwechsel, Bewegung reduzieren an und aus,
// eine Warnschwelle der reduzierten Kampfansicht (Testfunktion) mitten im Lauf verstellt, der Vorflugcheck am Boden mit „Soll merken“
// und einer verstellten Grenze.
//
//   node teilbild.cjs [--adresse=http://127.0.0.1:8942] [--b=1600 --h=900 --dpr=1] [--szenen=a,b] [--guete=] [--profil=3]
//
// Einmal quer, einmal hochkant (--b=900 --h=1600) und einmal fein (--dpr=2) laufen lassen. Ende mit 1, wenn es einen Befund gibt.
const { chromium } = require('playwright');
const path = require('path');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
// Szenen: Name, Vorbereitung in der Seite, und was während des Laufs geschieht (nach = Bildnummer: Aktion)
const SZENEN = {
  'flug-boden': `GLEICH.zeige('flug', 'lage'); GLEICH.D.D.raum = false;`,
  'flug-raum': `GLEICH.zeige('flug', 'lage'); GLEICH.D.D.raum = true;`,
  'flug-werte': `GLEICH.zeige('flug', 'lage'); GLEICH.D.D.raum = false; GLEICH.R.blatt(1);`,
  // Vorflugcheck (seit 5.20.0): Am Boden steht er als erste Seite bei den Schiffsdaten. Soll und Grenzen stellt jede Szene vor ihrem Lauf zurück.
  'flug-gelandet': `GLEICH.zeige('flug', 'lage'); GLEICH.D.D.raum = false; GLEICH.D.D.gelandet = true;`,
  'quantum-sprung': `GLEICH.zeige('quantum', 'bahn'); GLEICH.D.D.qt = 'TRAVELING';`,
  'quantum-ruhe': `GLEICH.zeige('quantum', 'bahn'); GLEICH.D.D.qt = 'IDLE';`,
  // Sprungtunnel zwischen zwei Sternsystemen (seit 5.23.0), mitten in der Vorführung: Der Einflug braucht echte Sekunden und ist darum gesetzt
  'quantum-tunnel': `GLEICH.zeige('quantum', 'bahn'); GLEICH.D.D.qt = 'IDLE'; GLEICH.D.reise = Date.now() - 6000; REISE.leer(); REISE.tunnel = { t: performance.now() - 20000, genau: true, v: 312.5, qf: 0.64, sinkt: performance.now(), frei: 0, leicht: 0, von: 'Nyx', nach: '', nachT: 0, ziel: 'Pyro' };`,
  'kampf-ruhig': `GLEICH.zeige('kampf', 'waffen'); GLEICH.D.rakFest = 0;`,
  'kampf-erfasst': `GLEICH.zeige('kampf', 'waffen'); GLEICH.D.rakFest = 1;`,
  'kampf-alarm': `GLEICH.zeige('kampf', 'waffen'); GLEICH.D.rakFest = 2;`,
  'kampf-treffer': `GLEICH.zeige('kampf', 'waffen'); GLEICH.D.rakFest = 0; GLEICH.D.trefferFest = 12; SCHADEN.d = { v: 0.06, h: 0, l: 0.19, r: 0, o: 0.03 }; SCHADEN.hp = 0.72;`,   // Schaden am Schiffsbild: zwei Seiten schraffiert, Waffen gestört
  // Reduzierte Kampfansicht (Testfunktion, seit 5.17.0). Den Schalter stellt jede Szene vor ihrem Lauf zurück (siehe unten), hier geht er an.
  'gefecht-ruhig': `GEFECHT.schalte(true); GLEICH.zeige('kampf', 'gefecht'); GLEICH.D.rakFest = 0;`,
  'gefecht-alarm': `GEFECHT.schalte(true); GLEICH.zeige('kampf', 'gefecht'); GLEICH.D.rakFest = 2; GLEICH.D.trefferFest = 12; SCHADEN.d = { v: 0.06, h: 0, l: 0.19, r: 0, o: 0.03 }; SCHADEN.hp = 0.72;`,   // großes Banner über der Kopfzeile, rote Felder, schraffierte Seiten
  'gefecht-turret': `GEFECHT.schalte(true); GLEICH.zeige('turret', 'gefechtTurm');`,
  'gefecht-turret-sprung': `GEFECHT.schalte(true); GLEICH.zeige('turret', 'gefechtTurm');`,   // Turret zeigt Ankunft und Reststrecke: Der Sprung beginnt und endet mitten im Lauf (siehe EINGRIFF)
  'turret': `GLEICH.zeige('turret', 'turm');`, 'scan': `GLEICH.zeige('scan', 'scan');`, 'bergbau': `GLEICH.zeige('bergbau', 'bergbau');`, 'bergung': `GLEICH.zeige('bergung', 'strahl');`,
  'tanken': `GLEICH.zeige('tanken', 'tanks');`, 'fuss': `TYP79.W.glog.verletzt = {}; GLEICH.zeige('fuss', 'koerper');`,
  'fuss-verletzt': `GLEICH.zeige('fuss', 'koerper'); TYP79.W.glog.verletzt = { 'Left leg': { sev: 'Severe', tier: 3 }, Torso: { sev: 'Moderate', tier: 2 } };`, 'trading': `GLEICH.zeige('trading', 'routen');`, 'inventar': `GLEICH.zeige('inventar', 'plaene');`,
  'tod': `GLEICH.zeige('flug', 'lage'); GLEICH.D.D.raum = false; GLEICH.D.sterbe();`,
  'auto': `GLEICH.R.reiter('auto');`,
};
// Eingriffe mitten im Lauf: Bildnummer -> JavaScript
const EINGRIFF = {
  'trading': { 8: `GLEICH.g().r.flaechen.find(f => f.id === 'knopf-ton').runter()`, 14: `GLEICH.g().r.flaechen.find(f => f.id === 'knopf-ton').hoch(false)`, 20: `GLEICH.g().r.flaechen.find(f => f.id === 'not').runter()`, 40: `GLEICH.g().r.flaechen.find(f => f.id === 'not').hoch(false)` },
  'inventar': { 6: `GLEICH.R.melde(['Prüfzeile eins der Laufschrift.', 'Prüfzeile zwei, etwas länger als die erste.'])`, 30: `GLEICH.R.kurz('Kurze Rückmeldung')` },
  'fuss': { 10: `GLEICH.g().r.flaechen.find(f => f.id === 'reiter-flug').runter()`, 13: `GLEICH.g().r.flaechen.find(f => f.id === 'reiter-flug').hoch(false)` },
  'flug-boden': { 12: `GLEICH.g().aufmerken()`, 25: `GLEICH.R.setze({ farbe: 'magenta' })`, 34: `GLEICH.R.setze({ farbe: 'tuerkis' })` },
  'scan': { 15: `GLEICH.R.setze({ ruhig: true })`, 32: `GLEICH.R.setze({ ruhig: false })` },
  'gefecht-ruhig': { 10: `GEFECHT.setze('rumpf', 0, 100); GEFECHT.setze('decoy', 1, 999)`, 30: `GEFECHT.zurueck()` },   // Rumpf wird gelb, Decoy rot (das kleine Feld blinkt), dann zurück
  // Sprung an, vor dem Ende des Laufs wieder aus: So trägt keine spätere Szene den Sprung weiter. QWARN.leer(): Das Ende ist kein abgebrochener Sprung.
  'gefecht-turret-sprung': { 0: `GLEICH.D.D.qt = 'TRAVELING'; GLEICH.D.sz = Date.now()`, 40: `GLEICH.D.D.qt = 'IDLE'; QWARN.leer()` },
  // die Zeile „Soll merken“ antippen (aus ihr wird „Soll gemerkt“), dann wird der Wasserstoff gelb und wieder unauffällig
  'flug-gelandet': { 10: `const t = GLEICH.R.V.T.schiff, j = t ? t.L.zeilen.findIndex(z => z.klick) : -1; if (j >= 0) GLEICH.R.feld('schiff:z' + j)`, 24: `VORFLUG.setze('h2', 0, 100); GLEICH.R.tafelSig = ''; GLEICH.R.stand()`, 36: `VORFLUG.zurueck(); GLEICH.R.tafelSig = ''; GLEICH.R.stand()` },
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const k = await b.newContext({ viewport: { width: +(arg.b || 1600), height: +(arg.h || 900) }, deviceScaleFactor: +(arg.dpr || 1), locale: 'de-DE' });
  await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
  const p = await k.newPage(); const fehler = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall due to ReadPixels|willReadFrequently/.test(m.text())) fehler.push(m.type() + ': ' + m.text().slice(0, 400)); }); p.on('pageerror', e => fehler.push('uncaught: ' + String(e.stack || e).slice(0, 600)));
  await p.addInitScript(a => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: a || '' }; window.SCHNELL = true; }, arg.guete || '');
  await p.goto(basis + '/typ79c');
  await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
  await p.addScriptTag({ path: path.join(__dirname, 'teilbild-seite.js') });
  await p.evaluate(() => { GLEICH.R.setze({ ruhig: false, farbe: 'tuerkis' }); GLEICH.lauf(120); window.SCHNELL = false; GLEICH.lauf(30); });
  console.log(JSON.stringify(await p.evaluate(() => GLEICH.info())));
  const namen = arg.szenen ? String(arg.szenen).split(',') : Object.keys(SZENEN); let befunde = 0, pr = 0, zw = 0, tex = 0;
  for (const name of namen) {
    const VOR = 'if (GLEICH.D.reise) { GLEICH.D.reise = 0; REISE.leer(); } GLEICH.D.rakFest = 0; GLEICH.D.trefferFest = null; GLEICH.D.lebe(); GLEICH.R.kul.an = false; GLEICH.g().fs.raeumeNeben(); if (GEFECHT.an() || !GEFECHT.istVorgabe()) { GEFECHT.zurueck(); GEFECHT.schalte(false); GLEICH.R.stand(); } '
      + 'GLEICH.D.D.gelandet = false; if (VORFLUG.liste().length || !VORFLUG.istVorgabe()) { VORFLUG.zurueck(); for (const e of VORFLUG.liste()) VORFLUG.vergiss(e.key); GLEICH.R.stand(); } ';
    await p.evaluate(js => { (0, eval)(js); }, VOR + SZENEN[name]).catch(async () => { await p.evaluate(new Function(VOR + SZENEN[name])); });
    await p.evaluate(n => GLEICH.lauf(n), name === 'tod' ? 150 : 45);
    const E = EINGRIFF[name] || {}, schnitte = [0, ...Object.keys(E).map(Number).sort((a, b) => a - b), 48];
    for (const art of ['v', 's']) {
      const sum = { befunde: [], pruefungen: 0, zwischen: 0, tex: 0, ganz: 0, teile: 0, anteil: 0 };
      for (let i = 0; i + 1 < schnitte.length; i++) {
        if (E[schnitte[i]]) await p.evaluate(new Function(E[schnitte[i]]));
        const n = schnitte[i + 1] - schnitte[i]; if (n <= 0) continue;
        const e = await p.evaluate(([n, art, wo]) => GLEICH.lauf(n, art, wo), [n, art, name + '/' + art + '@' + schnitte[i]]);
        sum.befunde.push(...e.befunde); sum.pruefungen += e.pruefungen; sum.zwischen += e.zwischen; sum.tex += e.tex; if (e.geladen) { sum.ganz += e.geladen.ganz; sum.teile += e.geladen.teile; sum.anteil += e.geladen.anteil * n / 48; }
      }
      befunde += sum.befunde.length; pr += sum.pruefungen; zw += sum.zwischen; tex += sum.tex;
      console.log((sum.befunde.length ? 'FEHLER  ' : 'ok      ') + (name + ' ' + art).padEnd(20) + ' Prüfungen ' + String(sum.pruefungen).padStart(3) + ' · Zwischenbilder ' + String(sum.zwischen).padStart(3) + ' · Texturvergleiche ' + String(sum.tex).padStart(3) + ' · geladen: ganz ' + sum.ganz + ', Teile ' + sum.teile + ', ' + (sum.anteil * 100).toFixed(1) + ' % der Fläche je Bild');
      for (const f of sum.befunde.slice(0, 6)) console.log('        ' + JSON.stringify(f));
    }
  }
  { const u = await p.evaluate(() => window.GLEICH_BILD || ''); if (u) { const ziel = path.join(require('os').tmpdir(), 'teilbild-befund.png'); require('fs').writeFileSync(ziel, Buffer.from(u.split(',')[1], 'base64')); console.log('Bild des ersten größeren Befunds: ' + ziel + ' (oben Teilbild, unten neu gemalt)'); } }
  console.log('Summe: ' + pr + ' Prüfungen, ' + zw + ' Zwischenbilder, ' + tex + ' Texturvergleiche, ' + befunde + ' Befunde');
  if (fehler.length) console.log('Meldungen der Seite:\n' + [...new Set(fehler)].slice(0, 12).join('\n'));
  await p.evaluate(() => { GLEICH.R.setze({ ruhig: false, farbe: 'tuerkis' }); if (PROF.d.gefecht !== undefined) { delete PROF.d.gefecht; PROF.save(); }
    if (VORFLUG.liste().length || !VORFLUG.istVorgabe()) { VORFLUG.zurueck(); for (const e of VORFLUG.liste()) VORFLUG.vergiss(e.key); } }); await p.waitForTimeout(2600);   // das Profil des Prüfstands steht wieder wie ab Werk (reduzierte Kampfansicht seit 5.19.0: an, also ohne Eintrag)
  await b.close(); process.exit(befunde || fehler.length ? 1 : 0);
})();
