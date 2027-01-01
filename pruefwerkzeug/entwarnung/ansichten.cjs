/* Entwarnung nach einer Störung in allen drei Ansichten, deutsch und englisch, im Test-Browser (Node mit Playwright):
   node pruefwerkzeug/entwarnung/ansichten.cjs [--adresse=http://127.0.0.1:8942] [--bilder=ORDNER]
   Die Regel selbst prüft entwarnung.cjs. Hier geht es darum, was die Ansicht zeigt: Die Demo läuft, die Prüfung setzt darin die
   Warnleuchten. Je Ansicht: Störung gemeldet, Entwarnung nach drei Sekunden, mit bleibendem Hinweis, mehrere zugleich, kein Alarm beim Einschalten, und mit dem
   Schalter „Entwarnung, wenn eine Störung behoben ist“ (echter Klick in den Optionen) keine.
   Das Programm muss laufen: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc. Benutzt Profil 4 und stellt es zurück. */
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2]]; }));
const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
const TEXT = { de: { f: 'Störung: Schildgeneratoren', b: 'Störung behoben: ', s: 'Schildgeneratoren', w: 'Waffen', h: 'Ein Hinweis bleibt: Waffen', g: 'keine Störung mehr', k: 'Kühlung' },
  en: { f: 'Fault: Shield generators', b: 'Fault cleared: ', s: 'Shield generators', w: 'Weapons', h: 'A notice remains: Weapons', g: 'no longer reports a fault', k: 'Cooling' } };
let punkte = 0, schlecht = 0;
const pruefe = (gut, t) => { punkte++; if (!gut) schlecht++; console.log((gut ? 'ok      ' : 'FEHLER  ') + t); };
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  for (const sprache of ['de', 'en']) for (const ansicht of ['klassik', 'leitstand', 'typ79c']) {
    const c79 = ansicht === 'typ79c', X = TEXT[sprache], name = ansicht + ' ' + sprache;
    const k = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: sprache === 'en' ? 'en-US' : 'de-DE' });
    await k.addCookies([{ name: 'scp', value: '4', url: basis }]);
    const p = await k.newPage(), fehler = []; p.on('pageerror', e => fehler.push(String(e).slice(0, 300)));
    await p.addInitScript(() => { window.SCHNELL = true; window.PROBE = { guete: 'sparsam' }; });
    await p.goto(basis + '/' + ansicht + '?demo');
    if (c79) await p.waitForFunction(() => window.TYP79 && TYP79.bereit === true && TYP79.regie.bereit, null, { timeout: 90000 }); else await p.waitForFunction(() => typeof F !== 'undefined' && F && F.vehicle, null, { timeout: 30000 });
    // Was die Ansicht meldet, sammelt MELD: Klassik und Leitstand die Kärtchen, Typ-79-C Laufschrift und Banner
    await p.evaluate(c79 => {
      window.MELD = []; window.LAMPEN_AN = {};
      const setze = f => { const a = f && f.vehicle && f.vehicle.state && f.vehicle.state.annunciators; if (a) for (const x of ['pwr', 'cool', 'thr', 'wpn', 'shld', 'qdrv', 'misl', 'radr']) a[x] = 'ANNUNCIATOR_STATE_' + (LAMPEN_AN[x] || 'NOMINAL'); return f; };
      if (c79) {
        const R = TYP79.regie; TYP79.DEMO.rakFest = 0; const alt = TYP79.DEMO.paket; TYP79.DEMO.paket = function () { return setze(alt.call(this)); };
        const m = R.melde; R.melde = function (z, a) { MELD.push((Array.isArray(z) ? z : [z]).map(x => x.t || x).join(' | ')); return m.call(this, z, a); };
        const q = R.banner; R.banner = function (...a) { MELD.push('BANNER ' + a[2] + (a[4] ? ' klein' : '') + ' ' + a[0] + ' | ' + a[1]); return q.apply(this, a); };
      } else { clearInterval(demoTimer); const f0 = structuredClone(F); pickView('flight'); setInterval(() => onFrame(setze(f0)), 100);
        new MutationObserver(l => { for (const e of l) for (const n of e.addedNodes) MELD.push(n.className.trim() + ' ' + n.firstChild.textContent + ' | ' + (n.querySelector('small') || {}).textContent); }).observe(document.getElementById('toasts'), { childList: true }); }
    }, c79);
    const lauf = async (an, ms) => { await p.evaluate(a => { LAMPEN_AN = a; }, an); await p.waitForTimeout(ms); return p.evaluate(() => MELD.splice(0)); };
    const bild = async was => { if (arg.bilder) await p.screenshot({ path: `${arg.bilder}/${ansicht}-${sprache}-${was}.png` }); };
    const ent = l => l.filter(x => x.includes(X.b));
    await lauf({}, 1500);
    let l = await lauf({ shld: 'MAJOR_ON' }, 1000);
    pruefe(l.some(x => x.includes(X.f)) && !ent(l).length, name + ': Störung gemeldet: ' + l.filter(x => x.includes(X.f))[0]);
    l = await lauf({}, 2000); pruefe(!ent(l).length, name + ': zwei Sekunden danach noch keine Entwarnung');
    l = await lauf({}, 2500); await bild('behoben');
    pruefe(ent(l).length === (c79 ? 2 : 1) && ent(l).every(x => x.includes(X.b + X.s) && x.includes(X.g)) && ent(l).some(x => x.startsWith(c79 ? 'BANNER gut klein' : 'toast good')), name + ': Entwarnung: ' + ent(l).join(' // '));
    await lauf({ wpn: 'MAJOR_ON', cool: 'MAJOR_ON' }, 800); l = await lauf({ wpn: 'MINOR_ON' }, 4500);
    pruefe(ent(l).length === (c79 ? 2 : 1) && ent(l).every(x => x.includes(X.w) && x.includes(X.k) && x.includes(X.h)), name + ': zwei zusammen, ein Hinweis bleibt: ' + ent(l).join(' // '));
    if (!c79) pruefe(await p.evaluate(t => sess.dmg.some(d => T(d.text) === t), sprache === 'en' ? 'Cooling: fault cleared' : 'Kühlung: Störung behoben'), name + ': steht auch in der Schadensliste');
    // Anlauf: Nach dem Einschalten ist das Schild rot, ohne dass etwas fehlt. Keine Störung, keine Entwarnung, weder als Meldung noch am Schiffsbild
    await lauf({ shld: 'OFF' }, 800); l = await lauf({ shld: 'MAJOR_ON' }, 6700); const sb = await p.evaluate(() => SCHADEN.an ? SCHADEN.an.shld.st : -1); l.push(...await lauf({}, 4000));
    pruefe(!l.some(x => x.includes(X.s)) && !sb, name + ': Schild läuft 6,7 Sekunden rot an: keine Meldung' + (l.length ? ', sonst: ' + l.join(' // ') : ''));
    // Schalter in den Optionen
    const zeile = '#optBody .orow[data-o="cfg"][data-id="behoben"]';
    const klick = async () => { await p.evaluate(() => OPT.auf('hinweise')); await p.waitForSelector(zeile); const vor = await p.evaluate(z => document.querySelector(z).classList.contains('on'), zeile); await bild('optionen'); await p.click(zeile); await p.waitForTimeout(300);
      const r = await p.evaluate(z => [document.querySelector(z).classList.contains('on'), document.querySelector(z).textContent], zeile); await p.evaluate(() => OPT.zu()); return [vor, ...r]; };
    let s = await klick(); pruefe(s[0] === true && s[1] === false, name + ': Schalter ab Werk an, nach dem Klick aus: ' + s[2]);
    l = await lauf({ qdrv: 'MAJOR_ON' }, 800); const gemeldet = l.length > 0; l = await lauf({}, 4500);
    pruefe(gemeldet && !ent(l).length, name + ': ausgeschaltet bleibt die Entwarnung weg, die Störung wird weiter gemeldet');
    s = await klick(); pruefe(s[0] === false && s[1] === true, name + ': wieder eingeschaltet');
    await p.evaluate(async () => { const d = PROF.d; if (d.t79) delete d.t79.behoben; await PROF.flush(); });
    pruefe(!fehler.length, name + ': keine Fehler der Seite' + (fehler.length ? ': ' + fehler[0] : ''));
    await k.close();
  }
  await b.close(); console.log(punkte + ' Punkte, ' + (schlecht ? schlecht + ' FEHLER' : 'alles in Ordnung')); process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
