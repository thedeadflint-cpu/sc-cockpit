// Standbilder der Version 2 (Typ 79) aus dem laufenden Programm, im Test-Browser (Node mit Playwright).
//
//   node bild.cjs <ziel.jpg|png> [--adresse=http://127.0.0.1:8942/typ79c] [--t=7] [--vor="JS"] [--nach=1.2]
//   node bild.cjs <zielordner>   --folge=blaetter.json[,ereignisse.json] [--adresse=…] [--t=7]
//
// Die Uhr der Engine wird von Hand gestellt: Sie läuft in Schritten bis --t (Sekunden seit dem Einschalten, mehrere Werte
// mit Komma ergeben mehrere Bilder). --vor ist JavaScript, das danach in der Seite läuft, dann laufen noch --nach Sekunden,
// damit der Wechsel fertig gezeichnet ist. Mit --folge entsteht aus einer Liste von Schritten je ein Bild auf derselben Seite:
//   [{ "name": "kampf-waffen", "vor": "zeige('kampf', 'waffen')", "nach": 1.2 }, …]
// In --vor und in der Folge gibt es zeige(reiter, blatt), warte(ms) und spule(sek): spule stellt die Uhr des Geräts vor, ohne die Bilder
// dazwischen zu rendern (Regie, Gerät und Röhren arbeiten, als wären sie gezeichnet worden). TYP79.regie, TYP79.engine und TYP79.W sind die Seite selbst.
// Weitere Schalter: --b=1600 --h=900 --dpr=1 --sprache=de|en --profil=1 (Cookie scp) --guete=hoch|mittel|sparsam --ruhig (Bewegung reduzieren)
// --schnell überspringt bis --t die Wartezeiten und die Laufschrift des Einschaltens (das Gerät ist dann sofort bereit)
// --farbe=magenta zeigt ein anderes Farbschema (Kennungen in quelltext/v2/farben.js), ohne es im Profil zu speichern
// --kulisse=7 schaltet die erfundenen Systemzeilen der Laufschrift ein, mit fester Saat für den Zufall. Ohne den Schalter schweigen
// sie in allen Prüfwerkzeugen, damit jedes Bild wiederholbar bleibt.
// --texte=datei.json schreibt mit, was die Seite übersetzen ließ (t: Text, Ergebnis, 1 = eigener Eintrag im Wörterbuch) und was sie auf
// die Bildschirme und Gehäuse zeichnete (z: Text, wie oft, kleinste Verkleinerung, gekürzt). --ohne-bild lässt die Bilddateien weg.
// Ausgewertet wird das von englisch.py.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const arg = Object.fromEntries(process.argv.slice(3).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const ziel = process.argv[2];
if (!ziel) { console.error('Aufruf: node bild.cjs <ziel.jpg> [--adresse=…] [--t=7] [--vor="JS"]  oder  node bild.cjs <ordner> --folge=datei.json'); process.exit(2); }
(async () => {
  const adresse = arg.adresse || 'http://127.0.0.1:8942/typ79c';
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {});
  const k = await b.newContext({ viewport: { width: +(arg.b || 1600), height: +(arg.h || 900) }, deviceScaleFactor: +(arg.dpr || 1), locale: arg.sprache === 'en' ? 'en-US' : 'de-DE', reducedMotion: arg.ruhig ? 'reduce' : 'no-preference' });
  if (arg.profil) await k.addCookies([{ name: 'scp', value: String(arg.profil), url: new URL(adresse).origin }]);
  if (arg.texte) {
    // T() der Seite bekommt einen Mitschreiber, der Zeichner auch. Beides wird in die ausgelieferten Dateien gesetzt, bevor die Seite sie liest.
    const T_ALT = "const T = LANG !== 'en' ? s => s : s => {", T_NEU = "const T = s => { const e = T_(s); if (typeof s === 'string' && s.length > 1) (window.TLOG || (window.TLOG = new Map())).set(s, e); return e; }; const T_ = LANG !== 'en' ? s => s : s => {";
    const HAKEN = `\n;(() => { const P = Zeichner.prototype, alt = P.text, L = window.ZLOG || (window.ZLOG = new Map());
      P.text = function (x, y, s, o = {}) { s = String(s); let q = L.get(s); if (!q) L.set(s, q = { n: 0, eng: 1, kurz: false }); q.n++;
        if (o.max && this.breite(s, o) > o.max) { const e = this.passend(s, o, o.max); q.eng = Math.min(q.eng, Math.round(100 * (e.px || 12) / (o.px || 12)) / 100); if (this.breite(s, e) > o.max) q.kurz = true; }
        return alt.call(this, x, y, s, o); }; })();\n`;
    await k.route(u => u.pathname === '/typ79c', async r => { const a = await r.fetch(); const h = await a.text(); if (!h.includes(T_ALT)) console.error('--texte: T() in der Seite nicht gefunden'); await r.fulfill({ response: a, body: h.replace(T_ALT, () => T_NEU) }); });
    await k.route(u => u.pathname.endsWith('/kern/zeichner.js'), async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: await a.text() + HAKEN }); });
  }
  const p = await k.newPage();
  const fehler = []; p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall due to ReadPixels/.test(m.text())) fehler.push(m.type() + ': ' + m.text().slice(0, 600)); }); p.on('pageerror', e => fehler.push('uncaught: ' + String(e.stack || e).slice(0, 900)));
  await p.addInitScript(a => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: a.guete || '' }; if (a.kulisse !== undefined) window.PROBE.kulisse = +a.kulisse || 0; if (a.schnell) window.SCHNELL = true; }, arg);
  await p.goto(adresse);
  try { await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 }); } catch (e) { fehler.push('Die Seite wurde nicht bereit'); }
  try { await p.waitForFunction(() => window.TYP79.W.status !== 'starting' || window.TYP79.W.demo, null, { timeout: 5000 }); } catch (e) { fehler.push('Kein Status vom Programm'); }
  // Helfer für --vor: ein Blatt gezielt zeigen (der Reiter allein blättert sonst beim zweiten Tipp weiter)
  await p.addScriptTag({ content: `window.warte = ms => new Promise(r => setTimeout(r, ms));
    window.zeige = (seite, blatt) => { const r = TYP79.regie; if (r.E.seite !== seite) r.reiter(seite); if (blatt) { r.blattWahl[r.V.seite] = blatt; r.stand(); } };
    window.spule = async sek => { const E = TYP79.engine; for (let i = 0; i < Math.round(sek * 10); i++) { const t = Math.round((E.zeit + 0.1) * 10) / 10; window.FILM = { t }; E.letzte = t; E.zeit = t; E.bildNr++; for (const f of E.vorBild) f(t, 0.1); for (const r of E.roehren) r.leuchte(0.1, t); await null; } };` });
  if (arg.farbe) await p.evaluate(f => window.TYP79.regie.akt.setzeFarbe(f), String(arg.farbe));
  const schritt = +(arg.schritt || 0.1), t0 = Date.now();
  const lauf = (von, bis) => p.evaluate(async ({ von, bis, schritt }) => { const E = window.TYP79.engine, luft = () => new Promise(r => setTimeout(r, 0)); for (let t = von + schritt; t < bis - 1e-9; t += schritt) { E.einzelbild(t); await luft(); } E.einzelbild(bis); await luft(); }, { von, bis, schritt });
  // Die Seite verbietet eval (Content-Security-Policy), ein eingefügtes Skript ist erlaubt
  const fuehre = async (js, wo) => { await p.addScriptTag({ content: 'window.__vor = 0; (async () => {' + js + '\n})().then(() => { window.__vor = 1; }, e => { window.__vor = String(e && e.stack || e); });' }); await p.waitForFunction(() => window.__vor, null, { timeout: 20000 }); const r = await p.evaluate(() => window.__vor); if (r !== 1) fehler.push(wo + ': ' + r); await p.waitForTimeout(250); };
  const foto = name => p.screenshot({ path: name, type: name.endsWith('.png') ? 'png' : 'jpeg', quality: name.endsWith('.png') ? undefined : 90 });
  const zeiten = String(arg.t || '7').split(',').map(Number);
  await lauf(0, zeiten[0]);
  if (arg.schnell) await p.evaluate(() => { window.SCHNELL = false; });
  let jetzt = zeiten[0], bilder = 0;
  if (arg.folge) {
    fs.mkdirSync(ziel, { recursive: true });
    for (const s of String(arg.folge).split(',').flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')))) {
      if (s.vor) { await fuehre(s.vor, s.name); jetzt = Math.max(jetzt, await p.evaluate(() => window.TYP79.engine.zeit)); } // ein Schritt kann die Uhr selbst vorgestellt haben (spule)
      const bis = jetzt + (s.nach === undefined ? 1.2 : +s.nach); await lauf(jetzt, bis); jetzt = bis;
      if (s.name) { if (!arg['ohne-bild']) await foto(path.join(ziel, s.name + '.jpg')); bilder++; }
    }
  } else {
    if (arg.vor) { await fuehre(arg.vor, '--vor'); jetzt = Math.max(jetzt, await p.evaluate(() => window.TYP79.engine.zeit)); const bis = jetzt + (arg.nach === undefined ? 1.2 : +arg.nach); await lauf(jetzt, bis); jetzt = bis; }
    const versatz = jetzt - zeiten[0];
    for (const t of zeiten) {
      if (bilder) { await lauf(jetzt, t + versatz); jetzt = t + versatz; }
      await foto(zeiten.length > 1 ? ziel.replace(/(\.\w+)$/, '-' + String(bilder + 1).padStart(2, '0') + '$1') : ziel); bilder++;
    }
  }
  if (arg.texte) {
    await p.addScriptTag({ content: `window.__texte = JSON.stringify({ sprache: LANG, t: [...(window.TLOG || new Map())].map(([s, e]) => [s, e, Object.prototype.hasOwnProperty.call(EN, s) ? 1 : 0]), z: [...(window.ZLOG || new Map())].map(([s, q]) => [s, q.n, q.eng, q.kurz ? 1 : 0]), dom: [...document.querySelectorAll('dialog, #hinweis, #opt')].map(d => d.innerText) });` });
    fs.writeFileSync(arg.texte, await p.evaluate(() => window.__texte));
  }
  console.log('Bilder:', bilder, '· Dauer', ((Date.now() - t0) / 1000).toFixed(1) + ' s', fehler.length ? '\nMELDUNGEN:\n' + [...new Set(fehler)].slice(0, 20).join('\n') : '· keine Meldungen');
  await b.close();
  process.exit(fehler.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
