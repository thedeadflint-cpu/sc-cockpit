// Ruhe: Seit 5.13.0 rechnet Typ-79-C ein Bild nicht neu, das Punkt für Punkt dem vorigen gliche (kern/engine.js und
// kern/roehre.js, jeweils „Ruhe“). Der Bildschirm zeigt dann weiter das letzte. Diese Prüfung weist nach, dass dabei nichts
// verloren geht:
//   Teil 1: Das Gerät läuft im Takt von 1/30 s wie im Betrieb. Jedes Bild, das die Engine überspringt, wird hier trotzdem
//           gerechnet (engine.zeichne) und muss dem zuletzt gerechneten in jedem Farbwert gleichen. Die Fälle: Krisseln in drei
//           Stufen, dann jedes Blatt einmal ohne Krisseln und Puls-Animation („still“) und einmal mit „Bewegung reduzieren“
//           („ruhig“), darunter Raketenalarm, Tod, eine schwere Verletzung, Aus- und Einschalten der Röhre und Eingriffe mitten
//           im Lauf (Reiter, Banner, Farbe, Schalter, Tippen, Laufschrift, Güte). Je Fall eine Kontrolle: Einen kleinen echten
//           Unterschied (Strahl einen Viertelpunkt unschärfer) muss der Vergleich bemerken.
//           Gezählt wird auch, wie viele Bilder gerechnet wurden. Mit Krisseln ist es jedes. Mit „Bewegung reduzieren“ ist es
//           eines je Datenpaket (zehn je Sekunde) und ohne Daten etwa eines je Sekunde. Ohne „Bewegung reduzieren“ halten das
//           Nachleuchten (acht Bilder nach jeder Änderung) und der blinkende Schreibzeiger das Bild länger in Bewegung: Dort
//           wird nur gezählt.
//   Teil 2: die Obergrenze der Bildrate (30, 20 oder 15 aus den Optionen) an Bildschirmen mit 60 und 144 Hz, und dass die Zeile
//           in den Optionen dieselbe Zahl nennt.
//
//   node ruhe.cjs [--adresse=http://127.0.0.1:8942] [--b=1280 --h=720] [--bilder=90] [--faelle=a,b*] [--profil=3]
//   (--faelle nimmt Namen und Anfänge mit Stern, etwa ruhig-*, und lässt Teil 2 aus; --teil=2 lässt Teil 1 aus)
//   --warum nennt je Fall, welche Fenster des Schirms wie oft neu gemalt wurden.
//
// Die Demo schaltet die Prüfung selbst ein. Einmal quer und einmal hochkant (--b=720 --h=1280) laufen lassen. Ende mit 1,
// wenn es einen Befund gibt.
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
const AB_WERK = { krissel: 'voll', puls: true, ruhig: false, bildrate: 30, farbe: 'tuerkis', guete: 'hoch' }, STILL = { krissel: 'aus', puls: false }, RUHIG = { ruhig: true };
// Blätter: Name, Aufruf vor dem Einschwingen, Eingriff danach (er fällt in den gemessenen Lauf), Bilder, und welchen Anteil der
// Bilder das Blatt mit „Bewegung reduzieren“ höchstens rechnen darf (ohne Angabe 40 %: eines je Datenpaket und etwas Luft.
// Ein Alarm blinkt einmal je Sekunde, der Tod hat seinen eigenen Ablauf: Dort sind es mehr)
const BLAETTER = [
  ['flug-boden', `P.zeige('flug', 'lage'); P.D.D.raum = false;`], ['flug-raum', `P.zeige('flug', 'lage'); P.D.D.raum = true;`],
  // Vorflugcheck (seit 5.20.0): Das Schiff steht, bei den Schiffsdaten steht der Check. Jeder Fall hebt vorher wieder ab.
  ['flug-gelandet', `P.zeige('flug', 'lage'); P.D.D.raum = false; P.D.D.gelandet = true;`],
  ['quantum-sprung', `P.zeige('quantum', 'bahn'); P.D.D.qt = 'TRAVELING';`], ['kampf', `P.zeige('kampf', 'waffen');`],
  // Sprungtunnel (seit 5.23.0), mitten in der Vorführung: Der Einflug braucht echte Sekunden und ist darum gesetzt
  ['quantum-tunnel', `P.zeige('quantum', 'bahn'); P.D.D.qt = 'IDLE'; P.D.reise = Date.now() - 6000; REISE.leer(); REISE.tunnel = { t: performance.now() - 20000, genau: true, v: 312.5, qf: 0.64, sinkt: performance.now(), frei: 0, leicht: 0, von: 'Nyx', nach: '', nachT: 0, ziel: 'Pyro' };`],
  ['kampf-alarm', `P.zeige('kampf', 'waffen');`, `P.D.rakFest = 2;`, 0, 0.5], ['kampf-treffer', `P.zeige('kampf', 'waffen'); P.D.trefferFest = 12; SCHADEN.d = { v: 0.06, h: 0, l: 0.19, r: 0, o: 0.03 }; SCHADEN.hp = 0.72;`], ['turret', `P.zeige('turret', 'turm');`], ['scan', `P.zeige('scan', 'scan');`],
  // Reduzierte Kampfansicht (Testfunktion, seit 5.17.0): Der Schalter geht hier an, jeder Fall stellt ihn vorher zurück
  ['gefecht', `GEFECHT.schalte(true); P.zeige('kampf', 'gefecht');`],
  ['gefecht-alarm', `GEFECHT.schalte(true); P.zeige('kampf', 'gefecht'); P.D.trefferFest = 12; SCHADEN.d = { v: 0.06, h: 0, l: 0.19, r: 0, o: 0.03 }; SCHADEN.hp = 0.72;`, `P.D.rakFest = 2;`, 0, 0.5],
  ['bergbau', `P.zeige('bergbau', 'bergbau');`], ['bergung', `P.zeige('bergung', 'strahl');`], ['tanken', `P.zeige('tanken', 'tanks');`],
  ['fuss', `P.zeige('fuss', 'koerper');`], ['fuss-verletzt', `P.zeige('fuss', 'koerper'); TYP79.W.glog.verletzt = { 'Left leg': { sev: 'Severe', tier: 3 }, Torso: { sev: 'Moderate', tier: 2 } };`],
  ['trading', `P.zeige('trading', 'routen');`], ['inventar', `P.zeige('inventar', 'plaene');`],
  ['tod', `P.zeige('flug', 'lage'); P.D.D.raum = false;`, `P.D.sterbe();`, 150, 0.5],
];
const EINGRIFFE = {
  6: `P.R.reiter('kampf')`, 14: `P.R.banner('PRÜFBANNER', 'Text des Banners.', 'warn', 600)`, 22: `P.R.setze({ farbe: 'magenta' })`, 28: `P.R.setze({ krissel: 'halb' })`,
  34: `P.R.setze({ krissel: 'aus' })`, 40: `P.R.setze({ puls: true })`, 48: `P.R.setze({ puls: false })`, 54: `P.R.setze({ ruhig: !P.R.E.ruhig })`, 60: `P.R.setze({ ruhig: !P.R.E.ruhig })`,
  64: `P.g().r.flaechen.find(f => f.id === 'knopf-ton').runter()`, 68: `P.g().r.flaechen.find(f => f.id === 'knopf-ton').hoch(false)`, 72: `P.R.kurz('Kurze Rückmeldung')`,
  76: `P.R.melde(['Prüfzeile eins der Laufschrift.', 'Prüfzeile zwei.'])`, 80: `P.E.setzeGuete('sparsam')`, 84: `P.E.setzeGuete('hoch')`, 86: `P.R.reiter('inventar')`, 88: `P.R.setze({ bildrate: 20 })` };
const AUS_EIN = { 6: `P.g().r.aus()`, 62: `P.g().r.ein()` };
/* Fälle: Name, Einstellungen (über AB_WERK), Aufruf des Blatts, Eingriff nach dem Einschwingen, Daten (zehn Pakete je Sekunde),
   Erwartung an die Zahl der gerechneten Bilder ('alle', 'eins' = eines je Sekunde, eine Zahl = höchstens dieser Anteil,
   '' = nur zählen), Eingriffe mitten im Lauf (Bildnummer: JavaScript), Zahl der Bilder. In jedem Fall gilt: Kein übersprungenes
   Bild darf sich vom letzten gerechneten unterscheiden. */
const FAELLE = [
  ['krisseln-an', {}, `P.zeige('trading', 'routen');`, '', true, 'alle'],
  ['krisseln-reduziert', { krissel: 'halb' }, `P.zeige('trading', 'routen');`, '', true, 'alle'],
  ['krisseln-aus', { krissel: 'aus' }, `P.zeige('trading', 'routen');`, '', true, ''],
  ...BLAETTER.map(([n, szene, vor, lang]) => ['still-' + n, STILL, szene, vor || '', true, '', null, lang]),
  ['still-ohne-daten', STILL, `P.zeige('inventar', 'plaene');`, '', false, ''],
  ['still-uhr-steht', STILL, `P.zeige('inventar', 'plaene');`, 'P.uhrFest = true;', false, 0.7],
  ['still-aus-ein', STILL, `P.zeige('trading', 'routen');`, '', true, '', AUS_EIN],
  ['still-eingriffe', STILL, `P.zeige('trading', 'routen');`, '', true, '', EINGRIFFE, 110],
  ...BLAETTER.map(([n, szene, vor, lang, soll]) => ['ruhig-' + n, RUHIG, szene, vor || '', true, soll || 0.4, null, lang]),
  ['ruhig-ohne-daten', RUHIG, `P.zeige('inventar', 'plaene');`, '', false, 0.15],
  ['ruhig-uhr-steht', RUHIG, `P.zeige('inventar', 'plaene');`, 'P.uhrFest = true;', false, 'eins'],
  ['ruhig-aus-ein', RUHIG, `P.zeige('trading', 'routen');`, '', true, '', AUS_EIN],
  ['ruhig-eingriffe', RUHIG, `P.zeige('trading', 'routen');`, '', true, '', EINGRIFFE, 110],
];
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const k = await b.newContext({ viewport: { width: +(arg.b || 1280), height: +(arg.h || 720) }, deviceScaleFactor: 1, locale: 'de-DE' });
  await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
  const p = await k.newPage(); const fehler = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall due to ReadPixels|willReadFrequently/.test(m.text())) fehler.push(m.type() + ': ' + m.text().slice(0, 400)); }); p.on('pageerror', e => fehler.push('uncaught: ' + String(e.stack || e).slice(0, 600)));
  await p.addInitScript(() => { window.PROBE = { halt: true, guete: 'hoch' }; window.SCHNELL = true; });
  await p.goto(basis + '/typ79c');
  await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 120000 });
  // Der Prüfstand in der Seite: stellt die Uhr, liefert die Daten und vergleicht
  await p.evaluate(async () => {
    const E = TYP79.engine, R = TYP79.regie, D = TYP79.DEMO, gl = E.renderer.getContext(), g = () => R.akt;
    if (!TYP79.W.demo) R.demo(true);
    clearInterval(R.demoUhr); R.demoUhr = 0; E.selbstSparen = null;
    const P = window.P = { E, R, D, g, zeit: E.zeit + 0.5, nr: 0, uhrFest: false, letztes: null };
    /* Die Uhr der Seite folgt der Uhr des Prüfstands, auch die Uhrzeit im Kopf des Schirms (new Date()): Der Prüfstand rechnet
       langsamer, als die Zeit vergeht, und die echte Uhr spränge in drei Sekunden des Laufs zwanzigmal um. */
    const Echt = Date, basis = Echt.now(); let uhr = basis; const jetzt = () => (P.uhrFest ? uhr : (uhr = basis + Math.round(P.zeit * 1000)));
    window.Date = class extends Echt { constructor(...a) { if (a.length) super(...a); else super(jetzt()); } static now() { return jetzt(); } };
    // Aufgaben vor dem Bild ohne Grafik: für das Einschalten und zum Einschwingen
    P.flink = n => { for (let i = 0; i < n; i++) { P.zeit += 1 / 30; if (P.nr++ % 3 === 0) R.paket(D.paket()); const dt = Math.min(0.1, P.zeit - E.letzte); E.letzte = P.zeit; E.zeit = P.zeit; E.bildNr++; for (const f of E.vorBild) f(P.zeit, dt); } };
    P.zeige = (seite, blatt) => { if (R.E.seite !== seite) R.reiter(seite); if (blatt) { R.blattWahl[R.V.seite] = blatt; R.stand(); } };
    // Das Bild, wie es auf dem Bildschirm steht (nach dem Schlussbild ist der Bildschirm das Ziel der Grafik)
    P.lese = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); return buf; };
    P.anders = (a, c) => { let n = 0, max = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - c[i]); if (d) { n++; if (d > max) max = d; } } return n ? { andereWerte: n, groessterUnterschied: max } : null; };
    /* n Bilder im Takt von 1/30 s, so wie die Schleife der Engine sie anstößt. Ein gerechnetes Bild wird gemerkt. Ein übersprungenes
       wird hier trotzdem gerechnet und mit dem gemerkten verglichen. */
    P.lauf = (n, daten, eingriffe, wo) => {
      const aus = { gerechnet: 0, uebersprungen: 0, befunde: [], kontrolle: 0, laengsteRuhe: 0, gelegt: {} }; let ruhe = 0;
      // mitzählen, welche Fenster der Schirm neu malt (für --warum)
      const G = g(), lege = G.lege; G.lege = function (q, namen, ...rest) { for (const nm of namen) aus.gelegt[nm] = (aus.gelegt[nm] || 0) + 1; return lege.call(this, q, namen, ...rest); };
      for (let i = 0; i < n; i++) {
        if (eingriffe && eingriffe[i]) (0, eval)(eingriffe[i]);
        P.zeit = Math.round((P.zeit + 1 / 30) * 1e6) / 1e6; if (daten && P.nr % 3 === 0) R.paket(D.paket()); P.nr++;
        E.bild(P.zeit);
        if (E.neuZeit === P.zeit) { aus.gerechnet++; ruhe = 0; P.letztes = P.lese(); continue; }
        aus.uebersprungen++; ruhe++; if (ruhe > aus.laengsteRuhe) aus.laengsteRuhe = ruhe;
        E.zeichne(P.zeit); const u = P.anders(P.lese(), P.letztes);
        if (u) aus.befunde.push({ wo, bild: i, ...u });
      }
      // Kontrolle: Bemerkt der Vergleich einen kleinen echten Unterschied?
      const r = g().r; E.zeichne(P.zeit); const a = P.lese(); r.u.uStrahl.value += 0.25; E.zeichne(P.zeit); const c = P.lese(); r.u.uStrahl.value -= 0.25;
      const u = P.anders(a, c); aus.kontrolle = u ? u.andereWerte : 0; E.muss = true; delete G.lege;
      return aus;
    };
    /* Einschalten abwarten: Es läuft in Schritten, zwischen denen die Seite zum Zug kommen muss. Vorbei ist es, wenn die Regie
       bereit meldet und die Laufschrift die Begrüßung und den Auftrag geschrieben hat. Sonst tippte sie mitten in die Zählung. */
    for (let i = 0; i < 300 && !(R.bereit && !g().fs.schreibt); i++) { P.flink(10); await new Promise(r => setTimeout(r, 0)); }
    if (!R.bereit || g().fs.schreibt) throw new Error('Das Gerät schaltet nicht ein');
    window.SCHNELL = false; P.flink(30);
  });
  const N = +(arg.bilder || 90), namen = arg.faelle ? String(arg.faelle).split(',') : null; let befunde = 0, bilder = 0, verglichen = 0;
  console.log('Teil 1: übersprungene Bilder gegen das zuletzt gerechnete, ' + JSON.stringify(await p.evaluate(() => ({ bild: [P.E.bw, P.E.bh], zeichnung: [P.g().r.cv.width, P.g().r.cv.height], hoch: P.E.hoch, halbeGenauigkeit: !!P.E.halb }))));
  for (const [name, ein, szene, vor, daten, soll, eingriffe, lang] of FAELLE) {
    if (String(arg.teil || '') === '2') break;
    if (namen && !namen.some(x => x === name || (x.endsWith('*') && name.startsWith(x.slice(0, -1))))) continue;
    const n = lang || N;
    const e = await p.evaluate(([ein, szene, vor, daten, eingriffe, n, name]) => {
      const { R, D, g } = P; P.uhrFest = false; if (D.reise) { D.reise = 0; REISE.leer(); } D.rakFest = 0; D.trefferFest = null; D.D.gelandet = false; D.lebe(); TYP79.W.glog.verletzt = {}; R.kul.an = false; g().fs.raeumeNeben();
      if (GEFECHT.an() || !GEFECHT.istVorgabe()) { GEFECHT.zurueck(); GEFECHT.schalte(false); R.stand(); }   // reduzierte Kampfansicht: nur in ihren eigenen Fällen an
      /* Die Röhre steht an, ohne Bewegung: Ihr Einschalten vom Start der Seite liefe sonst erst mit den ersten gerechneten Bildern
         ab (0,72 s) und fiele in den ersten Fall. Das Aus- und Einschalten selbst prüfen die Fälle „aus-ein“. */
      R.setze(ein); (0, eval)(szene); g().r.ein(true);
      P.flink(45); (0, eval)(vor); P.E.muss = true;
      return P.lauf(n, daten, eingriffe, name);
    }, [{ ...AB_WERK, ...ein }, szene, vor, daten, eingriffe || null, n, name]);
    const sek = n / 30, mangel = [];
    if (e.befunde.length) mangel.push(e.befunde.length + ' übersprungene Bilder sehen anders aus');
    if (!e.kontrolle) mangel.push('die Kontrolle bemerkt keinen Unterschied');
    if (soll === 'alle' && e.uebersprungen) mangel.push('mit Krisseln müsste jedes Bild gerechnet werden');
    if (soll === 'eins' && (e.gerechnet < Math.floor(sek) || e.gerechnet > Math.ceil(sek) + 1)) mangel.push('in Ruhe wird ein Bild je Sekunde erwartet');
    if (typeof soll === 'number' && e.gerechnet > n * soll) mangel.push('höchstens ' + Math.round(soll * 100) + ' % der Bilder erwartet');
    befunde += mangel.length; bilder += n; verglichen += e.uebersprungen;
    console.log((mangel.length ? 'FEHLER  ' : 'ok      ') + name.padEnd(20) + ' gerechnet ' + String(e.gerechnet).padStart(3) + ' von ' + String(n).padStart(3) + ' (' + String(Math.round(e.gerechnet / n * 100)).padStart(3) + ' %) · verglichen ' + String(e.uebersprungen).padStart(3) + ' · längste Ruhe ' + String(e.laengsteRuhe).padStart(2) + ' Bilder · Kontrolle ' + e.kontrolle + ' Werte' + (mangel.length ? ' · ' + mangel.join(', ') : ''));
    if (arg.warum) console.log('        neu gemalte Fenster: ' + (Object.entries(e.gelegt).map(([k, v]) => k + ' ' + v).join(', ') || 'keine'));
    for (const f of e.befunde.slice(0, 6)) console.log('        ' + JSON.stringify(f));
  }
  if (bilder) console.log('Summe Teil 1: ' + bilder + ' Bilder, davon ' + verglichen + ' übersprungen und verglichen');
  if (!namen) {
    // Teil 2: Obergrenze der Bildrate. Die Grafik selbst wird dafür nicht gebraucht: Gezählt wird, wie oft die Engine einen Takt annimmt.
    console.log('Teil 2: Obergrenze der Bildrate');
    const raten = await p.evaluate(() => {
      const { E, R } = P, aus = [], zeichne = E.zeichne; E.zeichne = () => {}; for (const r of E.roehren) r.leuchte = () => false; R.setze({ krissel: 'voll', puls: true, ruhig: false });
      for (const fps of [30, 20, 15]) for (const hz of [60, 144]) {
        R.setze({ bildrate: fps }); let t = E.zeit + 1; E.letzte = t; E.fpsMess.n = E.fpsMess.k = E.fpsMess.t = 0;
        const takt = () => { t += 1 / hz; const nr = E.bildNr; E.bild(t); return E.bildNr - nr; };
        for (let i = 0; i < hz; i++) takt();                                   // einschwingen
        let n = 0; for (let i = 0; i < 3 * hz; i++) n += takt();
        aus.push({ fps, hz, gezaehlt: +(n / 3).toFixed(2), zeile: +E.fpsMess.wert.toFixed(2), engine: E.fps });
      }
      E.zeichne = zeichne; for (const r of E.roehren) delete r.leuchte; R.setze({ bildrate: 30 }); E.muss = true;
      return aus;
    });
    for (const x of raten) {
      const ok = x.engine === x.fps && x.gezaehlt <= x.fps * 1.06 && x.gezaehlt >= x.fps * 0.9 && Math.abs(x.zeile - x.gezaehlt) <= 1; if (!ok) befunde++;
      console.log((ok ? 'ok      ' : 'FEHLER  ') + 'gewählt ' + x.fps + ', Bildschirm ' + String(x.hz).padStart(3) + ' Hz: ' + x.gezaehlt + ' Bilder je Sekunde, die Zeile in den Optionen nennt ' + x.zeile);
    }
  }
  if (fehler.length) console.log('Meldungen der Seite:\n' + [...new Set(fehler)].slice(0, 12).join('\n'));
  console.log(befunde || fehler.length ? (befunde + fehler.length) + ' Befunde' : 'ohne Befund');
  await p.evaluate(() => { P.R.setze({ krissel: 'voll', puls: true, ruhig: false, bildrate: 30, farbe: 'tuerkis' }); if (PROF.d.gefecht !== undefined) { delete PROF.d.gefecht; PROF.save(); } }); await p.waitForTimeout(2600);   // das Profil des Prüfstands steht wieder wie ab Werk (reduzierte Kampfansicht seit 5.19.0: an, also ohne Eintrag)
  await b.close(); process.exit(befunde || fehler.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
