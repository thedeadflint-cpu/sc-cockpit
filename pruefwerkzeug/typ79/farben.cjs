// Farbschemata der Version 2 (Typ-79-C), im Test-Browser (Node mit Playwright).
//
//   node farben.cjs [--adresse=http://127.0.0.1:8942] [--profil=3] [--liste] [--kurz] [--nur=farben|seite]
//
// Teil 1, die Farben selbst (quelltext/v2/farben.js, gelesen aus dem laufenden Programm):
//   - zwölf Schemata (seit 5.22.0 mit Hornet), Türkis zuerst und Farbe für Farbe so wie bis 5.10.1, jede Kennung und jeder Name nur einmal,
//   - jede Rolle so hell wie in Türkis (Kontrast zu Schwarz, höchstens 4 % Abweichung). Nur hell, klar und satt dürfen dunkler
//     sein, bleiben aber über 15, 10 und 8 zu 1. Die Rollen bleiben in jedem Schema in derselben Reihenfolge von hell nach dunkel,
//   - Schrift auf gefüllten Feldern (tinte auf flaeche) bleibt lesbar,
//   - Abstand zu den Warnfarben: Keine Schrift- oder Linienfarbe liegt nah an Gelb (#ffc933) oder Rot (#ff4332). Gemessen wird der
//     Abstand im Farbraum OKLab, in dem gleiche Zahlen etwa gleich große sichtbare Unterschiede sind,
//   - die erfundenen Systemzeilen (Rolle mittel) bleiben deutlich matter als echte Zeilen (Rolle klar).
// Teil 2, das Verhalten in der Seite: Die Optionen zeigen unter „Darstellung“ zwölf Tasten. Ein Tipp stellt sofort um (Palette,
// Restleuchten und Schein des Schirms, Leitfarbe der Seite), das Profil merkt es sich, und nach dem Neuladen und nach dem Drehen
// ins Hochformat gilt das Schema weiter. Mit einem anderen Schema als Türkis darf auf keinem Blatt mehr eine der zehn türkisen
// Farben gemalt werden, und Gelb und Rot bleiben dieselben. Dazu hört die Prüfung mit, welche Farben der Schirm beim Malen setzt.
// Die Figur unter „Zu Fuß“ kommt seit 5.11.0 als fertig eingefärbtes Bild auf den Schirm. Ihre Farben setzt der Schirm also nicht
// selbst, darum liest die Prüfung sie Punkt für Punkt ab: ohne Verletzung nur der Farbton des Schemas, mit Verletzungen dazu das
// Gelb und das Rot der Warnungen.
// --liste druckt jedes Schema mit Kontrasten und Abständen.
//
// Gerechnet wird ohne Grafikkarte: Die Prüfung ruft Bild für Bild, was die Engine vor dem Rendern ruft, und rendert nicht. Sie
// stellt im gewählten Profil das Farbschema um und am Ende zurück. Die reduzierte Kampfansicht (Testfunktion, seit 5.19.0 ab Werk
// an) steht dabei ausdrücklich an, damit auch ihre Übersicht in einem anderen Schema gemalt wird; am Ende steht wieder, was war.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));

const ROLLEN = ['weiss', 'hell', 'klar', 'satt', 'mittel', 'matt', 'dunkel', 'fein', 'flaeche', 'tinte'];
// Türkis, so wie es bis 5.10.1 fest im Gerät stand (typ/c.js)
const TUERKIS = { weiss: '#e9fffb', hell: '#a8ffee', klar: '#56ecd2', satt: '#2cc4ae', mittel: '#1e9486', matt: '#176e64', dunkel: '#0e453f', fein: '#0a2f2b', flaeche: '#1b8779', tinte: '#021412', grund: '#0b3530', licht: '#5ff2d6' };
const ERWARTET = ['tuerkis', 'klassik', 'hornet', 'gruen', 'limette', 'blau', 'indigo', 'violett', 'magenta', 'eis', 'weiss', 'sand'];
const GELB = '#ffc933', ROT = '#ff4332';
// Was der Schirm außer den zehn Rollen malen darf: Schwarz und Weiß, das Gelb und Rot der Warnungen mit ihren Abstufungen
const FEST = new Set(['#000', '#000000', '#fff', '#ffffff', GELB, ROT, '#1c1200', '#1c0400', '#8f2415', '#8f1f12', '#c22a18', '#ff8a7a', '#5a140c', '#ff6a55', '#3a1410', '#2a1512']);

// Leuchtdichte nach WCAG, Kontrast zu Schwarz, Abstand in OKLab
const lin = u => { u /= 255; return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = h => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const kontrast = h => (lum(h) + 0.05) / 0.05;
const oklab = h => { const [r, g, b] = rgb(h).map(lin), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s]; };
const abstand = (a, b) => Math.hypot(...oklab(a).map((v, i) => v - oklab(b)[i]));
const z1 = v => v.toFixed(1).replace('.', ','), z2 = v => v.toFixed(2).replace('.', ','), z3 = v => v.toFixed(3).replace('.', ',');

// Helfer in der Seite. bild() stellt die Uhr und ruft, was die Engine vor jedem Bild ruft (Regie, Gerät, Röhren), ohne zu rendern.
const HELFER = `window.FP = {
  t: 0, log: null,
  bild(n = 1) { const E = TYP79.engine; for (let i = 0; i < n; i++) { const t = this.t = Math.round((this.t + 0.1) * 10) / 10; window.FILM = { t }; const dt = Math.min(0.1, Math.max(0, t - E.letzte)); E.letzte = t; E.zeit = t; E.bildNr++; for (const f of E.vorBild) f(t, dt); for (const r of E.roehren) r.leuchte(dt, t); } },
  // mithören, welche Farben eine Zeichenfläche gesetzt bekommt
  horche(ctx) { if (ctx.__horcht) return; ctx.__horcht = true; for (const n of ['fillStyle', 'strokeStyle']) { const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, n);
    Object.defineProperty(ctx, n, { configurable: true, get() { return d.get.call(this); }, set(v) { if (typeof v === 'string' && window.FP.log) window.FP.log.add(v.toLowerCase()); d.set.call(this, v); } }); } },
  // den Schirm einmal ganz malen (fester Teil und alles andere) und die gesetzten Farben nennen
  male() { const g = TYP79.regie.akt; this.horche(g.r.ctx); this.log = new Set(); g.malFest(); this.horche(g.fest.getContext('2d', { alpha: false })); g.malFest(); g.neuVoll = true; this.bild(2); const aus = [...this.log]; this.log = null; return aus; },
  geh(seite) { const r = TYP79.regie; if (r.E.seite !== seite) r.reiter(seite); r.blatt(0); this.bild(8); },
  // die Farbtöne im Feld der Blattgrafik: je Grad des Farbkreises die Zahl der leuchtenden, bunten Punkte (graue und dunkle zählen nicht)
  toene(verletzt) { const W = TYP79.W.glog, alt = W.verletzt; W.verletzt = verletzt; this.bild(3); const g = TYP79.regie.akt, R = g.r, GF = g.teilung().GF;
    const w = Math.round(GF.w * R.sx), h = Math.round(GF.h * R.sy), d = R.ctx.getImageData(Math.round(GF.x * R.sx), Math.round(GF.y * R.sy), w, h).data, H = new Array(360).fill(0);
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gr = d[i + 1], b = d[i + 2], mx = Math.max(r, gr, b), sp = mx - Math.min(r, gr, b); if (mx < 60 || sp < 0.25 * mx) continue;
      H[Math.floor(60 * (mx === r ? ((gr - b) / sp + 6) % 6 : mx === gr ? (b - r) / sp + 2 : (r - gr) / sp + 4)) % 360]++; }
    W.verletzt = alt; this.bild(1); return H; },
  stand() { const g = TYP79.regie.akt, r = g.r, st = document.documentElement.style; return { farbe: TYP79.regie.E.farbe, profil: PROF.d.t79 && PROF.d.t79.farbe, ink: st.getPropertyValue('--ink').trim(), holo: st.getPropertyValue('--holo').trim(), green: st.getPropertyValue('--green').trim(),
    grund: '#' + r.u.uGrund.value.getHexString(), licht: '#' + r.licht.color.getHexString(), hoch: TYP79.engine.hoch, seite: TYP79.regie.V.seite, blaetter: TYP79.regie.V.blaetter.length }; }
};
(async () => { const adr = performance.getEntriesByType('resource').map(e => e.name).find(n => /\\/v2\\/[^/]+\\/farben\\.js$/.test(n)); if (!adr) { window.FP.fehler = 'farben.js wurde von der Seite nicht geladen'; return; }
  window.FP.F = await import(adr); window.FP.t = TYP79.engine.zeit; window.FP.bereit = true; })();`;

(async () => {
  const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {}); let schlecht = 0, punkte = 0;
  const pruefe = (gut, text) => { punkte++; if (!gut) schlecht++; if (!gut || !arg.kurz) console.log((gut ? 'ok      ' : 'FEHLER  ') + text); };
  const k = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'de-DE' });
  await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
  const p = await k.newPage(); p.fehler = [];
  p.on('pageerror', e => p.fehler.push(String(e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error') p.fehler.push('Konsole: ' + m.text().slice(0, 300)); });
  await p.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; });
  const lade = async () => {
    await p.goto(basis + '/typ79c');
    await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
    await p.addScriptTag({ content: HELFER });
    await p.waitForFunction(() => window.FP.bereit || window.FP.fehler, null, { timeout: 20000 });
    const f = await p.evaluate(() => window.FP.fehler || ''); if (f) throw new Error(f);
    await p.evaluate(async () => { TYP79.DEMO.rakFest = 0; for (let i = 0; i < 80 && !TYP79.regie.bereit; i++) { FP.bild(); await new Promise(r => setTimeout(r, 0)); } });
  };
  await lade();
  const schemata = await p.evaluate(() => FP.F.SCHEMATA.map(s => ({ id: s.id, name: s.name, f: s.f, grund: s.grund, licht: s.licht })));
  const rollen = await p.evaluate(() => FP.F.ROLLEN);
  const von = id => schemata.find(s => s.id === id);

  /* ------------------------------------------------------------ Teil 1: die Farben */
  if (!arg.nur || arg.nur === 'farben') {
    console.log('--- Die Farben: ' + schemata.length + ' Schemata');
    pruefe(JSON.stringify(schemata.map(s => s.id)) === JSON.stringify(ERWARTET), 'Zwölf Schemata in fester Reihenfolge, Türkis zuerst: ' + schemata.map(s => s.id).join(', '));
    pruefe(JSON.stringify(rollen) === JSON.stringify(ROLLEN), 'Zehn Rollen: ' + rollen.join(', '));
    pruefe(new Set(schemata.map(s => s.id)).size === schemata.length && schemata.every(s => /^[a-z]+$/.test(s.id)), 'Jede Kennung kommt einmal vor und besteht aus kleinen Buchstaben');
    pruefe(new Set(schemata.map(s => s.name)).size === schemata.length && schemata.every(s => s.name && s.name.length <= 12), 'Jeder Name kommt einmal vor und ist kurz: ' + schemata.map(s => s.name).join(', '));
    const T = schemata[0], anders = [...ROLLEN, 'grund', 'licht'].filter(r => (T.f[r] || T[r]) !== TUERKIS[r]);
    pruefe(T.id === 'tuerkis' && !anders.length, 'Türkis ist Farbe für Farbe der Stand bis 5.10.1' + (anders.length ? ', anders: ' + anders.join(', ') : ''));
    pruefe(await p.evaluate(() => FP.F.schema().id === 'tuerkis' && FP.F.schema('gibtesnicht').id === 'tuerkis' && FP.F.schema('magenta').id === 'magenta'), 'Ohne Kennung und mit einer unbekannten gilt Türkis');
    const hex = /^#[0-9a-f]{6}$/;
    for (const s of schemata) {
      const f = s.f, name = s.name.padEnd(8), mangel = [];
      if (!(ROLLEN.every(r => hex.test(f[r])) && Object.keys(f).length === ROLLEN.length && hex.test(s.grund) && hex.test(s.licht))) { pruefe(false, name + ' hat nicht für jede Rolle eine Farbe der Form #rrggbb'); continue; }
      // Helligkeit: wie Türkis, hell, klar und satt dürfen dunkler sein
      for (const r of ROLLEN) { const v = kontrast(f[r]), soll = kontrast(TUERKIS[r]), darfDunkler = { hell: 15, klar: 10, satt: 8 }[r];
        if (v > soll * 1.04 || (darfDunkler ? v < darfDunkler : v < soll * 0.96)) mangel.push(r + ' ' + z2(v) + ' statt ' + z2(soll)); }
      const leiter = ['weiss', 'hell', 'klar', 'satt', 'mittel', 'flaeche', 'matt', 'dunkel', 'fein', 'tinte'].map(r => lum(f[r]));
      if (!leiter.every((v, i) => !i || v < leiter[i - 1])) mangel.push('Reihenfolge von hell nach dunkel gestört');
      pruefe(!mangel.length, name + ' Helligkeit je Rolle wie in Türkis (Kontrast zu Schwarz: Werte ' + z1(kontrast(f.hell)) + ', Schrift ' + z1(kontrast(f.klar)) + ', Rahmen ' + z1(kontrast(f.satt)) + ', Beschriftung ' + z1(kontrast(f.mittel)) + ', Mattes ' + z1(kontrast(f.matt)) + ')' + (mangel.length ? ': ' + mangel.join('; ') : ''));
      const feld = (lum(f.flaeche) + 0.05) / (lum(f.tinte) + 0.05);
      pruefe(feld >= 4, name + ' Schrift auf gefüllten Feldern: Kontrast ' + z1(feld) + ' zu 1 (mindestens 4)');
      // Abstand zu Gelb und Rot für alles, was Schrift oder Linie ist
      const nah = []; let kg = 9, kr = 9;
      for (const r of ['weiss', 'hell', 'klar', 'satt', 'mittel', 'matt', 'flaeche']) { const g = abstand(f[r], GELB), ro = abstand(f[r], ROT); kg = Math.min(kg, g); kr = Math.min(kr, ro); if (g < 0.1) nah.push(r + ' an Gelb ' + z3(g)); if (ro < 0.15) nah.push(r + ' an Rot ' + z3(ro)); }
      pruefe(!nah.length, name + ' hält Abstand zu den Warnfarben: zu Gelb mindestens ' + z3(kg) + ' (Grenze 0,100), zu Rot mindestens ' + z3(kr) + ' (Grenze 0,150)' + (nah.length ? ': ' + nah.join('; ') : ''));
      const neben = lum(f.mittel) / lum(f.klar);
      pruefe(neben <= 0.55, name + ' Erfundene Systemzeilen sind matt: ' + Math.round(neben * 100) + ' % der Leuchtdichte echter Zeilen (höchstens 55)');
      pruefe(lum(s.grund) < lum(f.matt) && lum(s.licht) > lum(f.satt), name + ' Restleuchten dunkel (' + s.grund + '), Schein auf dem Gehäuse hell (' + s.licht + ')');
      if (arg.liste) console.log('        ' + s.id.padEnd(8) + ROLLEN.map(r => f[r] + ' ' + z1(kontrast(f[r])).padStart(4)).join('  '));
    }
    // Die Schemata sollen sich voneinander unterscheiden: Schrift und Rahmen zusammen
    let eng = [9, '', ''];
    for (const a of schemata) for (const c of schemata) if (a.id < c.id) { const d = abstand(a.f.klar, c.f.klar) + abstand(a.f.satt, c.f.satt) + abstand(a.f.mittel, c.f.mittel); if (d < eng[0]) eng = [d, a.name, c.name]; }
    pruefe(eng[0] >= 0.09, 'Je zwei Schemata unterscheiden sich sichtbar: am nächsten liegen ' + eng[1] + ' und ' + eng[2] + ' (Abstand von Schrift, Rahmen und Beschriftung zusammen ' + z3(eng[0]) + ', mindestens 0,090)');
  }

  /* ------------------------------------------------------------ Teil 2: das Verhalten in der Seite */
  if (!arg.nur || arg.nur === 'seite') {
    console.log('--- Die Seite, quer');
    const vorher = (await p.evaluate(() => FP.stand())).farbe;
    // Reduzierte Kampfansicht (Testfunktion, seit 5.19.0 ab Werk an): Für diese Prüfung steht sie ausdrücklich an. So malt der Schirm
    // jedes Blatt von Kampf und Turret, die Übersicht und die gewohnte Tabelle. Am Ende steht im Profil wieder, was vorher dort stand.
    const gefechtVorher = await p.evaluate(async () => { const v = PROF.d.gefecht === undefined ? null : JSON.stringify(PROF.d.gefecht); if (!GEFECHT.an()) { GEFECHT.schalte(true); TYP79.regie.stand(); await PROF.flush(); } return v; });
    const stand = () => p.evaluate(() => FP.stand());
    const passt = (s, sch) => s.farbe === sch.id && s.profil === sch.id && s.ink === sch.f.klar && s.holo === sch.f.klar && s.green === sch.f.klar && s.grund === sch.grund && s.licht === sch.licht;
    // Optionen: Abschnitt, Überschrift, zwölf Tasten
    await p.evaluate(() => { TYP79.regie.setze({ farbe: 'tuerkis' }); OPT.auf('darstellung'); }); await p.waitForSelector('#opt.show .ochip[data-o="farbe"]', { timeout: 5000 });
    let o = await p.evaluate(() => { const e = document.querySelector('#optBody .ochip[data-o="farbe"]').parentElement, ab = e.closest('section');
      return { ab: ab.querySelector('h4').textContent, kopf: e.previousElementSibling.textContent, hinweis: e.nextElementSibling.textContent, vor: [...ab.querySelectorAll('h5')].map(h => h.textContent),
        tasten: [...e.children].map(t => ({ id: t.dataset.id, text: t.textContent, an: t.classList.contains('on'), gedrueckt: t.getAttribute('aria-pressed'), probe: t.querySelector('i') ? t.querySelector('i').style.backgroundColor : '', b: Math.round(t.getBoundingClientRect().width), h: Math.round(t.getBoundingClientRect().height) })) }; });
    pruefe(o.ab === 'Darstellung' && o.kopf === 'Farbschema' && o.vor[0] === 'Farbschema' && /Gelb und Rot/.test(o.hinweis), 'Optionen, Abschnitt „' + o.ab + '“: Überschrift „' + o.kopf + '“ steht als erste, darunter der Hinweis zu Gelb und Rot');
    pruefe(JSON.stringify(o.tasten.map(t => [t.id, t.text])) === JSON.stringify(schemata.map(s => [s.id, s.name])), 'Zwölf Tasten in der Reihenfolge der Schemata: ' + o.tasten.map(t => t.text).join(', '));
    const rgbText = h => 'rgb(' + rgb(h).join(', ') + ')';
    pruefe(o.tasten.every((t, i) => t.probe === rgbText(schemata[i].f.klar)), 'Jede Taste zeigt ein Farbfeld in der Schriftfarbe ihres Schemas');
    pruefe(o.tasten.every(t => t.h >= 40 && t.b >= 60), 'Jede Taste ist groß genug für den Finger (kleinste ' + Math.min(...o.tasten.map(t => t.b)) + ' × ' + Math.min(...o.tasten.map(t => t.h)) + ' Punkte)');
    pruefe(o.tasten.filter(t => t.an).map(t => t.id).join() === 'tuerkis' && o.tasten.every(t => t.gedrueckt === String(t.an)), 'Gewählt ist Türkis, und nur diese Taste ist als gedrückt gemeldet');
    // Jedes Schema: ein Klick stellt alles um
    const tuerkisFarben = new Set(Object.values(schemata[0].f)); const gemalt = {};
    for (const sch of schemata) {
      await p.click('#optBody .ochip[data-o="farbe"][data-id="' + sch.id + '"]');
      const s = await stand(), an = await p.evaluate(() => [...document.querySelectorAll('#optBody .ochip[data-o="farbe"].on')].map(t => t.dataset.id).join());
      const farben = gemalt[sch.id] = await p.evaluate(() => FP.male());
      const erlaubt = new Set([...Object.values(sch.f), ...FEST]), fremd = farben.filter(c => /^#/.test(c) && !erlaubt.has(c)), fehlt = ['klar', 'satt', 'mittel', 'matt', 'dunkel', 'hell'].filter(r => !farben.includes(sch.f[r]));
      pruefe(passt(s, sch) && an === sch.id, sch.name.padEnd(8) + ' Ein Klick stellt um: Profil, Leitfarbe der Seite ' + s.ink + ', Restleuchten ' + s.grund + ', Schein ' + s.licht + ', Taste gedrückt');
      pruefe(!fremd.length && !fehlt.length, sch.name.padEnd(8) + ' Der Schirm malt nur mit den Farben des Schemas, Schwarz, Weiß und den Warnfarben (' + farben.filter(c => /^#/.test(c)).length + ' Farben)' + (fremd.length ? ', fremd: ' + fremd.join(' ') : '') + (fehlt.length ? ', nicht gemalt: ' + fehlt.join(' ') : ''));
    }
    await p.evaluate(() => OPT.zu());
    // Ein anderes Schema auf jedem Blatt: keine türkise Farbe mehr, Gelb und Rot wie immer
    const probe = von('magenta'); await p.evaluate(() => TYP79.regie.setze({ farbe: 'magenta' }));
    const alle = new Set(), blaetter = [], erste = {};
    for (const seite of ['flug', 'kampf', 'turret', 'scan', 'bergbau', 'bergung', 'tanken', 'quantum', 'fuss', 'trading', 'inventar']) {
      await p.evaluate(s => FP.geh(s), seite);
      const n = (await stand()).blaetter; erste[seite] = await p.evaluate(() => (TYP79.regie.V.def && TYP79.regie.V.def.id) || '');
      for (let i = 0; i < n; i++) { if (i) await p.evaluate(i => { TYP79.regie.blatt(i); FP.bild(4); }, i); for (const c of await p.evaluate(() => FP.male())) alle.add(c); blaetter.push(seite + ' ' + (i + 1)); }
      if (n > 1) await p.evaluate(() => { TYP79.regie.blatt(0); FP.bild(2); });
    }
    // Die Figur unter „Zu Fuß“: ein fertig eingefärbtes Bild, dessen Farben der Schirm nicht selbst setzt. Abgelesen wird der Farbton.
    const ton = h => { const [r, g, b] = rgb(h), mx = Math.max(r, g, b), sp = mx - Math.min(r, g, b); return 60 * (mx === r ? ((g - b) / sp + 6) % 6 : mx === g ? (b - r) / sp + 2 : (r - g) / sp + 4); };
    const fern = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180), zaehle = (H, f) => H.reduce((s, n, i) => s + (f(i + 0.5) ? n : 0), 0);
    const tonS = ton(probe.f.satt), tonG = ton(GELB), tonR = ton(ROT);
    await p.evaluate(() => FP.geh('fuss'));
    const heil = await p.evaluate(() => FP.toene({})), wund = await p.evaluate(() => FP.toene({ 'Right leg': { sev: 'Severe', tier: 3 }, 'Left arm': { sev: 'Moderate', tier: 2 } }));
    const figEigen = zaehle(heil, t => fern(t, tonS) <= 25), figFremd = zaehle(heil, t => fern(t, tonS) > 25);
    pruefe(figEigen >= 10000 && !figFremd, 'Magenta: Die Figur unter „Zu Fuß“ steht im Farbton des Schemas (' + figEigen + ' bunte Punkte um ' + Math.round(tonS) + '°, ' + figFremd + ' in einem anderen Farbton)');
    const rote = zaehle(wund, t => fern(t, tonR) <= 10), gelbe = zaehle(wund, t => fern(t, tonG) <= 10), kalt = zaehle(wund, t => t > 70 && t < 290);
    pruefe(rote >= 2000 && gelbe >= 2000 && !kalt, 'Magenta: Mit einem schwer verletzten Bein und einem verletzten Arm zeigt die Figur das Rot und das Gelb der Warnungen (' + rote + ' Punkte um ' + Math.round(tonR) + '°, ' + gelbe + ' um ' + Math.round(tonG) + '°), ' + kalt + ' Punkte in einem Farbton zwischen Gelbgrün und Blau');
    // dazu die Warnungen: Rakete im Anflug (Banner), Tod (Todesbild)
    await p.evaluate(() => { FP.geh('kampf'); TYP79.DEMO.rakFest = 2; FP.bild(12); }); for (const c of await p.evaluate(() => FP.male())) alle.add(c);
    await p.evaluate(() => { TYP79.DEMO.rakFest = 1; FP.bild(12); }); for (const c of await p.evaluate(() => FP.male())) alle.add(c);
    await p.evaluate(() => { TYP79.DEMO.rakFest = 0; FP.bild(12); });
    const hexe = [...alle].filter(c => /^#/.test(c)), erlaubt = new Set([...Object.values(probe.f), ...FEST]);
    const tuerkis = hexe.filter(c => tuerkisFarben.has(c)), fremd = hexe.filter(c => !erlaubt.has(c));
    pruefe(erste.kampf === 'gefecht' && erste.turret === 'gefechtTurm', 'Mit der reduzierten Kampfansicht ist das erste Blatt von Kampf und Turret die Übersicht (' + erste.kampf + ', ' + erste.turret + '), die Tabelle folgt als weiteres Blatt');
    pruefe(blaetter.length >= 17 && !tuerkis.length, 'Magenta auf ' + blaetter.length + ' Blättern und mit Raketenwarnung: keine der zehn türkisen Farben wird mehr gemalt' + (tuerkis.length ? ': ' + tuerkis.join(' ') : ''));
    pruefe(!fremd.length, 'Magenta: Gemalt wird nur mit den zehn Farben des Schemas, Schwarz, Weiß und den Warnfarben (' + hexe.length + ' Farben)' + (fremd.length ? ', fremd: ' + fremd.join(' ') : ''));
    pruefe(hexe.includes(GELB) && hexe.includes(ROT), 'Magenta: Gelb ' + GELB + ' und Rot ' + ROT + ' sind die Warnfarben geblieben');
    // abgeleitete Töne (abgedunkelt für die Ferne) stammen aus dem Schema: jeder rgb()-Ton ist eine dunklere Fassung einer Schemafarbe
    const abgel = [...alle].filter(c => /^rgb\(/.test(c)).map(c => c.match(/\d+/g).map(Number)), basisFarben = Object.values(probe.f).map(rgb);
    const ausSchema = t => basisFarben.some(q => { const a = Math.max(...q) ? Math.max(...t) / Math.max(...q) : 0; return a <= 1.001 && q.every((v, i) => Math.abs(v * a - t[i]) <= 1.5); });
    pruefe(abgel.every(ausSchema), 'Magenta: Die ' + abgel.length + ' abgedunkelten Töne sind dunklere Fassungen der Schemafarben' + (abgel.every(ausSchema) ? '' : ', fremd: ' + abgel.filter(t => !ausSchema(t)).map(t => 'rgb(' + t.join(',') + ')').slice(0, 6).join(' ')));
    // Unbekannte Kennung fällt auf Türkis zurück, dann wieder Magenta
    let s = await p.evaluate(() => { TYP79.regie.setze({ farbe: 'gibtesnicht' }); return FP.stand(); });
    pruefe(passt(s, schemata[0]), 'Eine unbekannte Kennung stellt auf Türkis: ' + s.farbe);
    await p.evaluate(async () => { FP.geh('flug'); TYP79.regie.setze({ farbe: 'magenta' }); await PROF.flush(); });
    await p.waitForTimeout(600);
    // Neu laden: Das Profil bringt das Schema mit
    await lade(); s = await stand();
    pruefe(passt(s, probe), 'Nach dem Neuladen gilt das Schema aus dem Profil: ' + s.farbe + ', Leitfarbe ' + s.ink);
    let farben = await p.evaluate(() => FP.male());
    pruefe(!farben.some(c => tuerkisFarben.has(c)) && farben.includes(probe.f.klar), 'Nach dem Neuladen malt der Schirm von Anfang an in Magenta');
    // Hochformat: Das Gerät baut sich neu, das Schema bleibt
    console.log('--- Die Seite, hochkant');
    await p.setViewportSize({ width: 1080, height: 1920 }); await p.waitForTimeout(700); await p.evaluate(() => FP.bild(4)); s = await stand();
    pruefe(s.hoch && passt(s, probe), 'Nach dem Drehen ins Hochformat gilt das Schema weiter: ' + s.farbe + ', Restleuchten ' + s.grund + ', Schein ' + s.licht);
    farben = await p.evaluate(() => FP.male());
    pruefe(!farben.some(c => tuerkisFarben.has(c)) && farben.includes(probe.f.klar), 'Hochkant malt der Schirm in Magenta, ohne türkise Farbe');
    // zurückstellen
    await p.evaluate(async ([v, g]) => { TYP79.regie.setze({ farbe: v }); TYP79.DEMO.rakFest = null; if (JSON.stringify(PROF.d.gefecht) !== (g === null ? undefined : g)) { if (g === null) delete PROF.d.gefecht; else PROF.d.gefecht = JSON.parse(g); PROF.save(); } await PROF.flush(); }, [vorher, gefechtVorher]); await p.waitForTimeout(600);
    s = await stand(); pruefe(s.farbe === vorher, 'Am Ende steht das Profil wieder auf „' + vorher + '“');
    pruefe(await p.evaluate(g => (PROF.d.gefecht === undefined ? null : JSON.stringify(PROF.d.gefecht)) === g, gefechtVorher), 'Am Ende steht zur reduzierten Kampfansicht im Profil wieder, was vorher dort stand (' + (gefechtVorher === null ? 'kein Eintrag' : gefechtVorher) + ')');
  }
  pruefe(!p.fehler.length, 'keine Fehler der Seite' + (p.fehler.length ? ': ' + p.fehler[0] : ''));
  await b.close();
  console.log(punkte + ' Punkte, ' + (schlecht ? schlecht + ' FEHLER' : 'alles in Ordnung'));
  process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
