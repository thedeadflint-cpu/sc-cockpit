// Leistung von Typ-79-C messen, im Test-Browser (Node mit Playwright). Das Werkzeug kennt keine Interna des Geräts: Es misst um die
// Aufrufe herum (Aufgaben vor dem Bild, texImage2D, texSubImage2D, bild) und läuft darum auch gegen eine ältere Fassung, zum Vergleich.
// Gemessen wird die Arbeit für 0,3 s Laufzeit im Takt des Geräts, hochgerechnet auf eine Sekunde: Malen der Zeichnung, Hochladen zur
// Grafik, der Rest ist die 3D-Kette. Dazu: wie oft gemalt und geladen wurde, wie viele Punkte, wie oft das Gehäuse neu entstand.
//
//   node messen.cjs [--adresse=http://127.0.0.1:8942] [--fps=30] [--b=1920 --h=1080] [--szenen=a,b] [--glatt] [--name=neu] [--profil=3]
//                   [--setze='{"ruhig":true}'] [--dauer=0.3]
//
// --fps: der Takt der Fassung (seit 5.12.0 immer 30, bis 5.11.0 in den Stufen hoch und mittel 60). --glatt: mit Kantenglättung.
// --setze: Einstellungen aus den Optionen für diesen Lauf, als JSON (ruhig, und seit 5.13.0 krissel 'voll' | 'halb' | 'aus', puls,
// bildrate). Seit 5.13.0 rechnet das Gerät ein Bild nicht neu, das dem vorigen gliche: Mit „Bewegung reduzieren“ zeigt sich das hier
// an der Kette. Am Ende stehen die Einstellungen wieder wie vorher.
// --dauer (seit 5.17.0): gemessene Laufzeit in Sekunden, Vorgabe 0,3. Bei einem Alarm blinkt die Leuchte am Rahmen im Sekundentakt und
// der Schein des Schirms pulsiert, das Gehäuse entsteht dabei in Schüben neu: Wer zwei Alarm-Szenen vergleicht, misst ganze Sekunden
// (--dauer=2), sonst entscheidet der Zufall, welchen Teil des Takts das Fenster trifft.
// Ohne Grafikkarte rechnet der Test-Browser die Grafik in Software: Die Zahlen taugen zum Vergleich zweier Fassungen, nicht als
// Aussage über eine echte Grafikkarte. Zwei Läufe schwanken um rund zehn Prozent.
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, ''), fps = +(arg.fps || 30), wer = String(arg.name || 'Stand'), setze = arg.setze ? JSON.parse(String(arg.setze)) : null;
const SEITE = `window.LM = (() => {
  const E = TYP79.engine, R = TYP79.regie, D = TYP79.DEMO, g = () => R.akt, gl = E.renderer.getContext(), px = new Uint8Array(4), FPS = __FPS__;
  clearInterval(R.demoUhr); R.demoUhr = 0; E.selbstSparen = null;
  const echt = Date.now, basis = echt(); let zeit = Math.round((E.zeit + 0.5) * 60) / 60, nr = 0; Date.now = () => basis + Math.round(zeit * 1000);
  const Z = { malen: 0, laden: 0, flaeche: 0, uploads: 0, gemalt: 0, mips: 0, zuege: 0 };
  // Malen: um jede Aufgabe vor dem Bild herum, mit erzwungenem Abschluss der Zeichnung
  E.vorBild = E.vorBild.map(f => (t, dt) => { const a = performance.now(); f(t, dt); const r = g() && g().r; if (r && r.ctx && Z.an) { r.ctx.getImageData(0, 0, 1, 1); } Z.malen += performance.now() - a; });
  for (const name of ['texImage2D', 'texSubImage2D']) { const alt = gl[name]; gl[name] = function (...a) { const q = a[a.length - 1], bild = q && typeof q === 'object' && 'width' in q && !ArrayBuffer.isView(q); if (!bild) return alt.apply(this, a);
    const t0 = performance.now(); const e = alt.apply(this, a); Z.laden += performance.now() - t0; Z.uploads++; Z.flaeche += name === 'texSubImage2D' && a.length === 9 ? a[4] * a[5] : name === 'texImage2D' && a.length === 9 ? a[3] * a[4] : q.width * q.height; return e; }; }
  { const alt = gl.generateMipmap; gl.generateMipmap = function (...a) { Z.mips++; return alt.apply(this, a); }; const d = gl.drawArrays, de = gl.drawElements; gl.drawArrays = function (...a) { Z.zuege++; return d.apply(this, a); }; gl.drawElements = function (...a) { Z.zuege++; return de.apply(this, a); }; }
  const vor = () => { zeit = Math.round((zeit + 1 / FPS) * 1e6) / 1e6; if (nr++ % Math.round(FPS / 10) === 0) R.paket(D.paket()); };
  // einschwingen ohne 3D: nur die Aufgaben vor dem Bild (Regie, Malen)
  const flink = n => { for (let i = 0; i < n; i++) { vor(); const dt = Math.min(0.1, Math.max(0, zeit - E.letzte)); E.letzte = zeit; E.zeit = zeit; E.bildNr++; for (const f of E.vorBild) f(zeit, dt); } };
  const bild = () => { vor(); E.bild(zeit); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const messe = n => { if (g().r.anim) g().r.ein(true); for (let i = 0; i < 4; i++) bild(); for (const k in Z) Z[k] = 0; Z.an = true; const a = performance.now(), m0 = g().letztBild, h0 = E.hausBilder; let gemalt = 0, lb = m0;
    for (let i = 0; i < n; i++) { bild(); if (g().letztBild !== lb) { gemalt++; lb = g().letztBild; } }
    const ges = performance.now() - a; Z.an = false; const f = FPS / n;
    return { gesamt: ges * f, malen: Z.malen * f, laden: Z.laden * f, kette: (ges - Z.malen - Z.laden) * f, jeBild: ges / n, gemalt: gemalt * f, uploads: Z.uploads * f, mpx: Z.flaeche * f / 1e6, haus: h0 === undefined ? null : (E.hausBilder - h0) * f, anim: !!g().r.anim, mips: Z.mips * f, zuege: Z.zuege / n }; };
  const zeige = (seite, blatt) => { if (R.E.seite !== seite) R.reiter(seite); if (blatt) { R.blattWahl[R.V.seite] = blatt; R.stand(); } };
  const info = () => ({ version: SCC.v, bild: [E.bw, E.bh], zeichnung: [g().r.cv.width, g().r.cv.height], guete: E.guete, fps: FPS, glatt: E.glatt });
  return { flink, bild, messe, zeige, info, D, R, g, E };
})();`;
const SZENEN = {
  'flug-boden': `LM.zeige('flug', 'lage'); LM.D.D.raum = false;`, 'flug-raum': `LM.zeige('flug', 'lage'); LM.D.D.raum = true;`,
  'kampf-ruhig': `LM.zeige('kampf', 'waffen'); LM.D.rakFest = 0;`, 'kampf-alarm': `LM.zeige('kampf', 'waffen'); LM.D.rakFest = 2;`,
  // Reduzierte Kampfansicht (Testfunktion, seit 5.17.0): das Blatt „Übersicht“ gegen das gewohnte Blatt „Waffen“. Der Schalter geht hier an,
  // vor jeder Szene und am Ende wieder aus. Gegen eine Fassung ohne die Testfunktion mit --szenen ohne diese beiden aufrufen.
  'gefecht-ruhig': `GEFECHT.schalte(true); LM.zeige('kampf', 'gefecht'); LM.D.rakFest = 0;`, 'gefecht-alarm': `GEFECHT.schalte(true); LM.zeige('kampf', 'gefecht'); LM.D.rakFest = 2;`,
  'quantum-sprung': `LM.zeige('quantum', 'bahn'); LM.D.D.qt = 'TRAVELING';`, 'fuss': `LM.zeige('fuss', 'koerper');`, 'trading': `LM.zeige('trading', 'routen');`,
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] });
  const k = await b.newContext({ viewport: { width: +(arg.b || 1920), height: +(arg.h || 1080) }, locale: 'de-DE', timezoneId: 'UTC' });
  await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
  const p = await k.newPage(); p.on('pageerror', e => console.log(wer, 'uncaught', String(e.stack || e).slice(0, 500)));
  await p.addInitScript(g => { window.PROBE = { halt: true, guete: 'hoch', glatt: g }; window.SCHNELL = true; }, arg.glatt ? true : undefined);
  await p.goto(basis + '/typ79c'); await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 120000 });
  await p.evaluate(SEITE.replace('__FPS__', String(+fps)));
  await p.evaluate(s => { LM.R.setze({ ruhig: false, farbe: 'tuerkis' }); if (s) { LM.vorher = Object.fromEntries(Object.keys(s).map(k => [k, LM.R.E[k]])); LM.R.setze(s); } LM.flink(180); window.SCHNELL = false; LM.flink(60); LM.g().r.ein(true); for (let i = 0; i < 6; i++) LM.bild(); }, setze);
  console.log(wer, JSON.stringify(await p.evaluate(() => LM.info())) + (setze ? ' mit ' + JSON.stringify(setze) : ''));
  const n = Math.max(1, Math.round(+fps * (+arg.dauer > 0 ? +arg.dauer : 0.3))), namen = arg.szenen ? String(arg.szenen).split(',') : Object.keys(SZENEN);
  for (const name of namen) {
    await p.evaluate(new Function(`LM.D.rakFest = 0; LM.D.lebe(); LM.R.kul.an = false; if (typeof GEFECHT === 'object' && GEFECHT.an()) { GEFECHT.schalte(false); LM.R.stand(); } ${SZENEN[name]}`));
    await p.evaluate(f => LM.flink(f * 2), +fps);
    const e = await p.evaluate(n => LM.messe(n), n);
    console.log(`${wer} ${name.padEnd(15)} gesamt ${e.gesamt.toFixed(0).padStart(7)} ms/s · malen ${e.malen.toFixed(0).padStart(5)} · laden ${e.laden.toFixed(0).padStart(5)} · kette ${e.kette.toFixed(0).padStart(7)} · je Bild ${e.jeBild.toFixed(0).padStart(5)} ms · gemalt ${e.gemalt.toFixed(0).padStart(3)}/s · Uploads ${e.uploads.toFixed(0).padStart(4)}/s · ${e.mpx.toFixed(1).padStart(6)} Mio. Punkte/s${e.haus === null ? '' : ' · Gehäuse neu ' + e.haus.toFixed(0) + '/s'} · Mipmaps ${e.mips.toFixed(0)}/s · ${e.zuege.toFixed(1)} Zeichenaufrufe je Bild${e.anim ? ' · ANIMATION LÄUFT' : ''}`);
  }
  await p.evaluate(() => { if (typeof GEFECHT === 'object' && PROF.d.gefecht !== undefined) { delete PROF.d.gefecht; PROF.save(); LM.R.stand(); } LM.R.setze({ ...(LM.vorher || {}), ruhig: false, farbe: 'tuerkis' }); }); await p.waitForTimeout(2600); await b.close();   // reduzierte Kampfansicht: wieder wie ab Werk (ohne Eintrag im Profil)
})().catch(e => { console.error(e); process.exit(1); });
