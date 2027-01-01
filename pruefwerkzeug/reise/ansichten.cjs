/* Sprungtunnel und Wechsel des Sternsystems in allen drei Ansichten, deutsch und englisch, im Test-Browser (Node mit Playwright):
   node pruefwerkzeug/reise/ansichten.cjs [--adresse=http://127.0.0.1:8942] [--bilder=ORDNER] [--nur=klassik,leitstand,typ79c] [--sprachen=de,en]
   Die Regel selbst prüft reise.cjs. Hier läuft die Vorführung „Sprungtunnel“ der Demo (24 s Tunnel), und die Prüfung liest ab, was die
   Ansicht zeigt: Tunnel mit Restzeit, drehende Sterne, Ankunft als Hinweis, Zeilen im Flugschreiber, keine 204 G, und mit dem
   Schalter in den Optionen keinen Hinweis. Je Ansicht rund 45 Sekunden, Klassik und Leitstand laufen nebeneinander.
   Das Programm muss laufen: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc. Benutzt die Profile 2 bis 4. */
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2]]; }));
const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, ''), nur = String(arg.nur || 'klassik,leitstand,typ79c').split(','), sprachen = String(arg.sprachen || 'de,en').split(',');
const X = { de: { t: 'Im Tunnel', T: 'Im Sprungtunnel', ein: 'Einflug in den Sprungtunnel', an: 'Sternsystem gewechselt: Nyx → Pyro, 24 s im Tunnel', z: 'Sternsystem gewechselt, 24 s im Sprungtunnel', u: 'Dauer unbekannt' },
  en: { t: 'In tunnel', T: 'In the jump tunnel', ein: 'Entered the jump tunnel', an: 'Star system changed: Nyx → Pyro, 24 s in the tunnel', z: 'Star system changed, 24 s in the jump tunnel', u: 'Duration unknown' } };
let punkte = 0, schlecht = 0;
const pruefe = (gut, t) => { punkte++; if (!gut) schlecht++; console.log((gut ? 'ok      ' : 'FEHLER  ') + t); };
const warte = ms => new Promise(r => setTimeout(r, ms));
async function lauf(b, ansicht, sprache) {
  const c79 = ansicht === 'typ79c', W = X[sprache], name = ansicht + ' ' + sprache, k = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: sprache === 'en' ? 'en-US' : 'de-DE' });
  await k.addCookies([{ name: 'scp', value: { klassik: '2', leitstand: '3', typ79c: '4' }[ansicht], url: basis }]);
  const p = await k.newPage(), fehler = []; p.on('pageerror', e => fehler.push(String(e).slice(0, 300)));
  await p.addInitScript(() => { window.PROBE = { guete: 'sparsam' }; });
  await p.goto(basis + '/' + ansicht + '?demo');
  if (c79) await p.waitForFunction(() => window.TYP79 && TYP79.bereit === true && TYP79.regie.bereit, null, { timeout: 90000 }); else await p.waitForFunction(() => typeof F !== 'undefined' && F && F.vehicle, null, { timeout: 30000 });
  const foto = async n => { if (arg.bilder) await p.screenshot({ path: `${arg.bilder}/${ansicht}-${sprache}-${n}.png` }); };
  const starte = () => p.evaluate(c79 => { window.M = []; if (c79) { const R = TYP79.regie, b = R.banner; if (!R.alt) { R.alt = b; R.banner = function (a, t, x) { M.push(a + ' | ' + t); return b.apply(this, arguments); }; } R.demoZeige('reise'); }
    else { setAnim(2); if (!window.altT) { window.altT = toast; toast = function (a, s) { M.push(T(a) + ' | ' + T(s || '')); return altT.apply(this, arguments); }; } demoZeige('reise'); } }, c79);
  await starte();
  const warteTunnel = an => p.waitForFunction(an => !!REISE.tunnel === an, an, { timeout: 40000, polling: 100 });
  await warteTunnel(true); await warte(9000);
  const S = await p.evaluate(c79 => c79 ? { zs: TYP79.W.sprung.zs, seite: TYP79.regie.V.seite, wirbel: TYP79.regie.akt.wirbel, dreh: TYP79.regie.akt.wirbelLauf, g: TYP79.W.g, gs: TYP79.W.gSpitze, von: TYP79.W.sprung.tunnel && TYP79.W.sprung.tunnel.von + ' ' + TYP79.W.sprung.tunnel.nach, rest: REISE.rest() }
    : { view, st: document.getElementById('qtState').textContent, zeit: document.getElementById('qtEta').textContent, von: document.getElementById('rtFrom').textContent + ' ' + document.getElementById('rtTo').textContent, wirbel: anim.wirbel, dreh: anim.dreh, rest: REISE.rest(), gmax: sess.gmax, text: document.body.innerText }, c79);
  await foto('tunnel');
  if (ansicht === 'leitstand') { // das Feld Quantumantrieb auf dem Blatt „Leitstand“
    await p.evaluate(() => pickView('sheet')); await warte(900); const q = await p.evaluate(() => ['lsQs', 'lsQz', 'lsQzeitn', 'lsQzeit'].map(x => (document.getElementById(x) || {}).textContent)); await foto('blatt');
    pruefe(q[0] === W.t && q[1] === 'Pyro' && /^≈ 0:\d\d$/.test(q[3]), name + ': Blatt Leitstand: ' + q.join(' | ')); await p.evaluate(() => pickView('nav')); }
  if (c79) { pruefe(S.zs === 'TUNNEL' && S.seite === 'quantum', name + ': Blatt Quantum im Tunnel'); pruefe(S.g === null && S.gs < 10, name + ': keine 204 G: ' + S.g + ', ' + S.gs); }
  else { pruefe(S.view === 'nav', name + ': Ansicht ' + S.view); pruefe(S.st === W.t, name + ': Zustand: ' + S.st); pruefe(/^≈ 0:\d\d$/.test(S.zeit), name + ': Restzeit: ' + S.zeit); pruefe(S.gmax < 10 && !/20[34][.,]/.test(S.text), name + ': keine 204 G: ' + S.gmax); }
  pruefe(S.von === 'Nyx Pyro', name + ': Herkunft und Ziel: ' + S.von);
  pruefe(S.rest > 5 && S.rest < 18, name + ': Restzeit geschätzt: ' + S.rest);
  const d = await p.evaluate(c79 => c79 ? TYP79.regie.akt.wirbelLauf : anim.dreh, c79); if (ansicht !== 'leitstand') pruefe(S.wirbel > 0.9 && d !== S.dreh, name + `: die Sterne drehen sich (${S.wirbel.toFixed(2)}, ${S.dreh.toFixed(2)} → ${d.toFixed(2)})`);
  await warteTunnel(false); await warte(700); await foto('ankunft');
  const A = await p.evaluate(c79 => ({ m: M.slice(), e: FLUGSCHREIBER.e.map(x => FLUGSCHREIBER.text(x)), g: Math.max(...FLUGSCHREIBER.m.map(x => Math.abs(x[3] || 0))), banner: c79 ? TYP79.regie.akt.bannerInfo && TYP79.regie.akt.bannerInfo.titel + ' | ' + TYP79.regie.akt.bannerInfo.text : getComputedStyle(document.getElementById('sysw')).display === 'flex' ? [...document.getElementById('sysw').children].map(x => x.textContent).join(' | ') : '' }), c79);
  pruefe(A.banner.replace(/\.$/, '') === (c79 ? 'Nyx > Pyro | ' : 'Nyx → Pyro | ') + W.z, name + ': Hinweis: ' + A.banner); pruefe(A.m.some(x => x.startsWith(W.T + ' | ')), name + ': Einflug gemeldet: ' + A.m.join(' / '));
  pruefe(A.e.includes(W.ein) && A.e.includes(W.an), name + ': Flugschreiber: ' + A.e.slice(-3).join(' / ')); pruefe(A.g < 20, name + ': G-Last im Flugschreiber höchstens ' + A.g);
  if (sprache === 'de') { // Schalter aus: kein Hinweis, der Tunnel bleibt zu sehen
    await p.evaluate(() => OPT.auf('hinweise')); await p.click('#opt [data-o="cfg"][data-id="reise"]'); await p.evaluate(() => OPT.zu()); await warte(300);
    await p.evaluate(() => { REISE.DEMO = 6; }); await starte(); await warteTunnel(true); pruefe(true, name + ': Tunnel auch mit Schalter aus'); await warteTunnel(false); await warte(1500);
    const B = await p.evaluate(c79 => ({ m: M.filter(x => /tunnel|Pyro/i.test(x)), b: c79 ? '' : getComputedStyle(document.getElementById('sysw')).display }), c79); pruefe(!B.m.length && B.b !== 'flex', name + ': Schalter aus, kein Hinweis: ' + B.m.join(' / '));
    await p.evaluate(() => OPT.auf('hinweise')); await p.click('#opt [data-o="cfg"][data-id="reise"]'); await warte(1200);
  }
  pruefe(!fehler.length, name + ': ohne Fehler im Browser ' + fehler.join(' / ')); await k.close();
}
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), eine = a => nur.includes(a) ? sprachen.reduce((v, s) => v.then(() => lauf(b, a, s)), Promise.resolve()) : null;
  const fang = x => Promise.resolve(x).catch(e => pruefe(false, String(e).slice(0, 400)));
  await Promise.all([fang(eine('klassik')), fang(eine('leitstand'))]); await fang(eine('typ79c'));
  await b.close(); console.log(`${punkte} Prüfpunkte, ${schlecht ? schlecht + ' FEHLER' : 'alles in Ordnung'}`); process.exit(schlecht ? 1 : 0);
})();
