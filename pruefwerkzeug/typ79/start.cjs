// Auswahl beim Start und Wechsel zwischen den sechs Ansichten, im Test-Browser (Node mit Playwright).
//
//   node start.cjs [--adresse=http://127.0.0.1:8942] [--profil=3] [--bilder=<ordner>]
//
// Geprüft wird: die Auswahl mit sechs Karten in allen üblichen Bildschirmgrößen (nichts abgeschnitten, kein Rollen zur Seite),
// die Tasten 1 bis 6 und der Tipp auf eine Karte, „Nicht mehr fragen“ samt Rückweg über die Optionen, der Wechsel der Ansicht
// aus den Optionen jeder Ansicht in beide Richtungen (Version 1 und Version 2), die englische Fassung der Auswahl,
// der Hinweis ohne WebGL 2 mit dem Weg zu den anderen Ansichten und der Hinweis im Hochformat.
// Das Profil (--profil, Vorgabe 3) wird dabei überschrieben. --bilder legt Bildschirmfotos der Auswahl ab.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const ANSICHTEN = ['klassik', 'mfd', 'leitstand', 'typ79a', 'typ79b', 'typ79c'];
const GROESSEN = [[1600, 900], [1920, 1080], [2560, 1440], [3440, 1440], [1366, 768], [1280, 800], [1024, 768], [844, 390], [768, 1024], [1080, 1920], [390, 844]];

(async () => {
  const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, ''), profil = String(arg.profil || 3);
  const start = process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {};
  const b = await chromium.launch(start);
  const fehler = []; let punkte = 0;
  const pruefe = (gut, text) => { punkte++; if (!gut) fehler.push(text); return gut; };
  if (arg.bilder) fs.mkdirSync(arg.bilder, { recursive: true });
  const neu = async (browser, o = {}) => {
    const k = await browser.newContext({ viewport: { width: 1600, height: 900 }, locale: 'de-DE', ...o });
    await k.addCookies([{ name: 'scp', value: profil, url: basis }]);
    // Version 2 zeichnet im Test nur auf Zuruf: Die Probe braucht die Seiten, nicht die Bilder
    await k.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; });
    const p = await k.newPage();
    p.on('pageerror', e => fehler.push('uncaught (' + p.url() + '): ' + String(e.stack || e).slice(0, 500)));
    return { k, p };
  };
  // Welche Seite ist das? Die Auswahl, eine der drei Ansichten der Version 1 oder ein Gerät der Version 2
  const welche = async p => {
    await p.waitForFunction(() => document.getElementById('wahl') || document.getElementById('modes') || document.documentElement.dataset.typ || (document.getElementById('hinweis') && !document.getElementById('hinweis').hidden), null, { timeout: 60000 }).catch(() => {});
    // Erst weiter, wenn die Seite ihr Profil nicht mehr schreibt: Ein Wechsel mitten in einen Schreibvorgang hinein lädt die nächste Seite
    // noch einmal neu (so gleichen sich zwei Geräte desselben Profils ab), und kein Mensch tippt so schnell.
    const still = () => p.waitForFunction(() => typeof PROF === 'undefined' || (!PROF.timer && !PROF.busy), null, { timeout: 10000 }).catch(() => {});
    await still(); await p.waitForTimeout(450); await still();
    return p.evaluate(() => document.getElementById('wahl') ? 'start' : document.getElementById('bild') ? (document.getElementById('hinweis').hidden ? 'typ79' + (document.documentElement.dataset.typ || '?') : 'hinweis') : document.getElementById('canvas') ? (typeof LOOK !== 'undefined' ? LOOK : '?') : document.getElementById('modes') ? 'mfd' : '?');
  };
  const profilDaten = p => p.evaluate(async n => { const r = await fetch('/api/profil?n=' + n); return r.ok ? (await r.json()).daten || {} : null; }, profil);
  const setzeProfil = (p, daten) => p.evaluate(async ({ n, daten }) => { const alt = await (await fetch('/api/profil?n=' + n)).json(); return (await fetch('/api/profil', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n: +n, rev: alt.rev, daten }) })).status; }, { n: profil, daten });
  const nachWechsel = async (p, tu) => { await Promise.all([p.waitForURL(u => u.pathname === '/' && u.search === '?ansicht', { timeout: 30000, waitUntil: 'domcontentloaded' }), tu()]); return welche(p); };

  // ---------------------------------------------------------------- 1 Die Auswahl in allen Größen
  let { k, p } = await neu(b);
  await p.goto(basis + '/start');
  pruefe(await setzeProfil(p, {}) === 200, 'Das Profil ließ sich nicht zurücksetzen');
  const en = await neu(b, { locale: 'en-US' });
  const groessen = async (sprache, p) => { for (const [w, h] of GROESSEN) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(basis + '/start');
    await p.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
    const m = await p.evaluate(() => {
      const r = e => e.getBoundingClientRect(), de = document.documentElement, karten = [...document.querySelectorAll('#wahl .karte')];
      return { rollB: de.scrollWidth - innerWidth, rollH: de.scrollHeight - innerHeight, spalten: getComputedStyle(document.getElementById('wahl')).gridTemplateColumns.split(' ').length, gruppen: document.querySelectorAll('#wahl .gr').length, vorgabe: [...document.querySelectorAll('.kv')].filter(e => !e.hidden).length,
        karten: karten.map(k => { const q = r(k), t = r(k.querySelector('.kt')), b = r(k.querySelector('picture')), i = k.querySelector('img'), kb = k.querySelector('.kb');
          return { l: k.dataset.l, x: q.left, y: q.top, w: q.width, h: q.height, textUnten: t.bottom - q.bottom, textRechts: t.right - q.right, textBreit: kb.scrollWidth - kb.clientWidth, bild: i.complete && i.naturalWidth > 0, quelle: i.currentSrc.replace(/^.*\//, ''), seite: b.width / b.height, rechts: q.right - innerWidth }; }) };
    });
    const wo = w + '×' + h + (sprache === 'en' ? ' englisch: ' : ': ');
    pruefe(m.karten.map(x => x.l).join() === ANSICHTEN.join(), wo + 'Karten ' + m.karten.map(x => x.l).join());
    pruefe(m.gruppen === 2 && m.vorgabe === 1, wo + m.gruppen + ' Gruppen, ' + m.vorgabe + ' Karten als Vorgabe markiert');
    pruefe(m.rollB <= 0, wo + 'Die Seite rollt zur Seite (' + m.rollB + ' px)');
    // Stehen drei Karten nebeneinander und ist der Bildschirm nicht gerade ein Handy im Querformat, passt alles ohne Rollen
    pruefe(m.spalten === (w <= h && w < 720 ? 1 : 3), wo + m.spalten + ' Karten nebeneinander');
    if (m.spalten === 3 && h >= 700) pruefe(m.rollH <= 1, wo + 'Die Auswahl passt nicht ohne Rollen auf den Bildschirm (' + m.rollH + ' px)');
    for (const x of m.karten) {
      pruefe(x.bild, wo + 'Bild der Karte ' + x.l + ' fehlt');
      pruefe(x.textUnten <= 1 && x.textRechts <= 1 && x.textBreit <= 1 && x.rechts <= 0.5, wo + 'Text der Karte ' + x.l + ' ist abgeschnitten (unten ' + x.textUnten.toFixed(1) + ', rechts ' + x.textRechts.toFixed(1) + ', Breite ' + x.textBreit + ')');
      // Typ 79 gibt es nur quer: Bild immer 16:9. Die Ansichten der Version 1 zeigen im Hochformat ihr Hochformat.
      const hoch = w <= h, soll = /^typ79/.test(x.l) || !hoch ? 16 / 9 : 9 / 16;
      // Fehlen ein paar Pixel Höhe, zeigt die Auswahl von den Bildern unten etwas weniger (höchstens ein Viertel)
      pruefe(x.seite / soll > 0.98 && x.seite / soll < 1.34, wo + 'Bild der Karte ' + x.l + ' hat das Seitenverhältnis ' + x.seite.toFixed(3));
      pruefe(x.quelle === x.l + (hoch && !/^typ79/.test(x.l) ? '-hoch' : '') + '.webp', wo + 'Karte ' + x.l + ' zeigt ' + x.quelle);
    }
    if (arg.bilder) await p.screenshot({ path: path.join(arg.bilder, 'start-' + (sprache === 'en' ? 'en-' : '') + w + 'x' + h + '.jpg'), type: 'jpeg', quality: 88, fullPage: true });
  } };
  await groessen('de', p); await groessen('en', en.p);
  await p.setViewportSize({ width: 1600, height: 900 });

  // ---------------------------------------------------------------- 2 Tasten 1 bis 6, Tipp auf die Karte
  for (let i = 0; i < 6; i++) {
    await p.goto(basis + '/start'); await p.waitForSelector('#wahl .karte');
    const da = await nachWechsel(p, () => p.keyboard.press(String(i + 1)));
    pruefe(da === ANSICHTEN[i], 'Taste ' + (i + 1) + ' führt zu „' + da + '“ statt ' + ANSICHTEN[i]);
    const d = await profilDaten(p); pruefe(d && d.look === ANSICHTEN[i] && d.wahl !== 0, 'Nach Taste ' + (i + 1) + ' steht im Profil ' + JSON.stringify(d && { look: d.look, wahl: d.wahl }));
  }
  await p.goto(basis + '/'); pruefe(await welche(p) === 'start', 'Ohne „Nicht mehr fragen“ fragt der nächste Start nicht');
  pruefe(await p.evaluate(() => { const k = document.querySelector('.karte[aria-current]'); return k && k.dataset.l; }) === 'typ79c', 'Die zuletzt gewählte Ansicht ist in der Auswahl nicht als Vorgabe markiert');
  let da = await nachWechsel(p, () => p.click('.karte[data-l="typ79b"]'));
  pruefe(da === 'typ79b', 'Tipp auf die Karte Typ-79-B führt zu „' + da + '“');
  pruefe(await p.evaluate(() => getComputedStyle(document.getElementById('hinweis')).display) === 'none', 'Der Hinweis liegt über dem laufenden Gerät');
  pruefe(await p.evaluate(() => getComputedStyle(document.getElementById('hoch')).display) === 'none', 'Im Querformat steht der Hinweis für das Hochformat');

  // ---------------------------------------------------------------- 3 „Nicht mehr fragen“ und der Rückweg über die Optionen
  await p.goto(basis + '/start'); await p.waitForSelector('#wahl .karte'); await p.check('#merken');
  da = await nachWechsel(p, () => p.click('.karte[data-l="typ79c"]'));
  let d = await profilDaten(p); pruefe(da === 'typ79c' && d && d.wahl === 0, '„Nicht mehr fragen“ mit Typ-79-C: Seite „' + da + '“, Profil ' + JSON.stringify(d && { look: d.look, wahl: d.wahl }));
  await p.goto(basis + '/'); pruefe(await welche(p) === 'typ79c', 'Mit „Nicht mehr fragen“ startet Typ-79-C nicht direkt');
  await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
  await p.keyboard.press('m'); await p.waitForSelector('dialog[open] #o_wahl');
  pruefe(await p.isChecked('#o_wahl') === false, 'Die Optionen von Typ 79 zeigen die Frage beim Start als eingeschaltet');
  await Promise.all([p.waitForResponse(r => r.url().endsWith('/api/profil') && r.request().method() === 'POST', { timeout: 10000 }), p.check('#o_wahl')]);
  await p.goto(basis + '/'); pruefe(await welche(p) === 'start', 'Nach dem Einschalten der Frage in den Optionen fragt der Start nicht');

  // ---------------------------------------------------------------- 4 Wechsel aus den Optionen jeder Ansicht
  const chips = (p, sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].map(e => [e.dataset.l || e.dataset.id, e.classList.contains('on') ? 1 : 0]), sel);
  const klick = async (p, sel) => { try { await p.click(sel, { timeout: 4000 }); } catch (e) { await p.evaluate(sel => document.querySelector(sel).click(), sel); } };
  const v1 = async (von, auf, liste, nach, ziel) => {
    await klick(p, auf); await p.waitForSelector(liste);
    const c = await chips(p, liste); pruefe(c.map(x => x[0]).join() === ANSICHTEN.join() && c.filter(x => x[1]).map(x => x[0]).join() === von, 'Optionen von ' + von + ': Ansichten ' + JSON.stringify(c));
    const da = await nachWechsel(p, () => klick(p, nach)); pruefe(da === ziel, 'Von ' + von + ' zu ' + ziel + ' führt zu „' + da + '“');
  };
  const v2 = async (von, ziel) => {
    await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
    await p.keyboard.press('m'); await p.waitForSelector('dialog[open] #o_llist [data-l]');
    const c = await chips(p, '#o_llist [data-l]'); pruefe(c.map(x => x[0]).join() === ANSICHTEN.join() && c.filter(x => x[1]).map(x => x[0]).join() === von, 'Optionen von ' + von + ': Ansichten ' + JSON.stringify(c));
    const da = await nachWechsel(p, () => p.click('#o_llist [data-l="' + ziel + '"]')); pruefe(da === ziel, 'Von ' + von + ' zu ' + ziel + ' führt zu „' + da + '“');
  };
  da = await nachWechsel(p, () => p.keyboard.press('1')); pruefe(da === 'klassik', 'Taste 1 führt zu „' + da + '“');
  await v1('klassik', '#optBtn', '.ochip[data-o="look"]', '.ochip[data-o="look"][data-id="typ79a"]', 'typ79a');
  await v2('typ79a', 'mfd');
  await v1('mfd', '#bmenu', '#llist [data-l]', '#llist [data-l="typ79b"]', 'typ79b');
  await v2('typ79b', 'leitstand');
  await v1('leitstand', '#lsMenu', '.ochip[data-o="look"]', '.ochip[data-o="look"][data-id="typ79c"]', 'typ79c');
  await v2('typ79c', 'typ79a');
  await v2('typ79a', 'klassik');
  d = await profilDaten(p); pruefe(d && d.look === 'klassik', 'Am Ende steht im Profil ' + JSON.stringify(d && d.look));
  // Die festen Adressen zeigen ihr Gerät, was auch im Profil steht, und merken es dort
  await p.goto(basis + '/typ79b'); pruefe(await welche(p) === 'typ79b', 'Die Adresse /typ79b zeigt nicht Typ-79-B');
  await k.close();

  // ---------------------------------------------------------------- 5 Englisch
  await en.p.setViewportSize({ width: 1600, height: 900 }); await en.p.goto(basis + '/start'); await en.p.waitForSelector('#wahl .karte');
  const et = await en.p.evaluate(() => ({ text: document.querySelector('main').innerText, alt: [...document.images].map(i => i.alt).join(' | ') }));
  pruefe(!/[äöüÄÖÜß]/.test(et.text + et.alt) && !/\b(Ansicht|Ansichten|Wähle|Geräte|Gerät|Vorschau|fragen|Vorgabe|Bildröhre|Pult|Flachschirm|Querformat|und|mit|der|die|das)\b/.test(et.text + ' ' + et.alt), 'Die Auswahl ist auf Englisch nicht ganz übersetzt: ' + (et.text + ' | ' + et.alt).replace(/\s+/g, ' ').slice(0, 900));
  await en.k.close();

  // ---------------------------------------------------------------- 6 Hochformat: Typ 79 bittet ums Drehen
  ({ k, p } = await neu(b, { viewport: { width: 768, height: 1024 } }));
  await p.goto(basis + '/typ79a'); await p.waitForSelector('#hoch', { state: 'attached' });
  const hoch = await p.evaluate(() => { const e = document.getElementById('hoch'), r = e.getBoundingClientRect(); return { zeigt: getComputedStyle(e).display !== 'none' && r.width > 100 && r.height > 10, text: e.textContent }; });
  pruefe(hoch.zeigt && hoch.text.length > 10, 'Im Hochformat fehlt der Hinweis, das Gerät zu drehen');
  await k.close(); await b.close();

  // ---------------------------------------------------------------- 7 Ohne WebGL 2: Hinweis mit dem Weg zu den anderen Ansichten
  const ohne = await chromium.launch({ ...start, args: [...(start.args || []), '--disable-3d-apis'] });
  ({ k, p } = await neu(ohne));
  await p.goto(basis + '/typ79a');
  da = await welche(p);
  if (pruefe(da === 'hinweis', 'Ohne WebGL zeigt Typ 79 keinen Hinweis, sondern „' + da + '“')) {
    const hin = await p.evaluate(() => { const e = document.getElementById('hinweis'), r = e.getBoundingClientRect(); return { text: document.getElementById('hinweisT').textContent, knopf: [...e.querySelectorAll('[data-l]')].map(x => x.dataset.l).join(), sicht: r.width > 200 && r.height > 80 }; });
    pruefe(/WebGL 2/.test(hin.text) && hin.knopf === 'klassik,mfd,leitstand' && hin.sicht, 'Hinweis ohne WebGL: ' + JSON.stringify(hin));
    da = await nachWechsel(p, () => p.click('#hinweis [data-l="mfd"]')); pruefe(da === 'mfd', 'Vom Hinweis zur MFD-Ansicht führt zu „' + da + '“');
    if (arg.bilder) { await p.goto(basis + '/typ79b'); await welche(p); await p.screenshot({ path: path.join(arg.bilder, 'hinweis-ohne-webgl.jpg'), type: 'jpeg', quality: 88 }); }
  }
  await setzeProfil(p, {});
  await k.close(); await ohne.close();

  console.log('Startauswahl und Wechsel der Ansicht: ' + punkte + ' Prüfpunkte, ' + (fehler.length ? fehler.length + ' Fehler\n  ' + fehler.join('\n  ') : 'alles in Ordnung'));
  process.exit(fehler.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
