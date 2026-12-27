// Auswahl beim Start und Wechsel zwischen den vier Ansichten, im Test-Browser (Node mit Playwright).
//
//   node start.cjs [--adresse=http://127.0.0.1:8942] [--profil=3] [--bilder=<ordner>]
//
// Geprüft wird: die Auswahl mit vier Karten in allen üblichen Bildschirmgrößen (nichts abgeschnitten, kein Rollen zur Seite),
// die Tasten 1 bis 4 und der Tipp auf eine Karte, „Nicht mehr fragen“ samt Rückweg über die Optionen, der Wechsel der Ansicht
// aus den Optionen jeder Ansicht in beide Richtungen (Version 1 und Version 2), die englische Fassung der Auswahl,
// der Hinweis ohne WebGL 2 mit dem Weg zu den anderen Ansichten und der Hinweis im Hochformat. Dazu die entfernten Ansichten
// MFD und Typ-79-B (bis 5.9.0): Ihre alten Adressen und Profile, die sie nennen, landen bei der Auswahl, und die sagt, warum.
// Das Profil (--profil, Vorgabe 3) wird dabei überschrieben. --bilder legt Bildschirmfotos der Auswahl ab.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const ANSICHTEN = ['klassik', 'leitstand', 'typ79a', 'typ79c'];
// Breite, Höhe und wie viele Karten nebeneinander stehen: 2 heißt zwei Reihen, 4 eine Reihe (niedriger Bildschirm im Querformat),
// 1 die Liste auf dem Handy hochkant. Als hochkant gilt ein Fenster ab 4:5, ein fast quadratisches (960 × 1010) noch nicht.
const GROESSEN = [[1600, 900, 2], [1920, 1080, 2], [2560, 1440, 2], [3440, 1440, 2], [1536, 864, 2], [1366, 768, 4], [1280, 800, 4], [1280, 720, 4], [1024, 768, 4],
  [960, 1010, 2], [844, 390, 2], [768, 1024, 2], [820, 1180, 2], [1080, 1920, 2], [390, 844, 1]];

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
  // Welche Seite ist das? Die Auswahl, eine der beiden Ansichten der Version 1 oder ein Gerät der Version 2
  const welche = async p => {
    await p.waitForFunction(() => document.getElementById('wahl') || document.getElementById('modes') || document.documentElement.dataset.typ || (document.getElementById('hinweis') && !document.getElementById('hinweis').hidden), null, { timeout: 60000 }).catch(() => {});
    // Erst weiter, wenn die Seite ihr Profil nicht mehr schreibt: Ein Wechsel mitten in einen Schreibvorgang hinein lädt die nächste Seite
    // noch einmal neu (so gleichen sich zwei Geräte desselben Profils ab), und kein Mensch tippt so schnell.
    const still = () => p.waitForFunction(() => typeof PROF === 'undefined' || (!PROF.timer && !PROF.busy), null, { timeout: 10000 }).catch(() => {});
    await still(); await p.waitForTimeout(450); await still();
    return p.evaluate(() => document.getElementById('wahl') ? 'start' : document.getElementById('bild') ? (document.getElementById('hinweis').hidden ? 'typ79' + (document.documentElement.dataset.typ || '?') : 'hinweis') : document.getElementById('canvas') ? (typeof LOOK !== 'undefined' ? LOOK : '?') : '?');
  };
  const profilDaten = p => p.evaluate(async n => { const r = await fetch('/api/profil?n=' + n); return r.ok ? (await r.json()).daten || {} : null; }, profil);
  const setzeProfil = (p, daten) => p.evaluate(async ({ n, daten }) => { const alt = await (await fetch('/api/profil?n=' + n)).json(); return (await fetch('/api/profil', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n: +n, rev: alt.rev, daten }) })).status; }, { n: profil, daten });
  const nachWechsel = async (p, tu) => { await Promise.all([p.waitForURL(u => u.pathname === '/' && u.search === '?ansicht', { timeout: 30000, waitUntil: 'domcontentloaded' }), tu()]); return welche(p); };

  // ---------------------------------------------------------------- 1 Die Auswahl in allen Größen
  let { k, p } = await neu(b);
  await p.goto(basis + '/start');
  pruefe(await setzeProfil(p, {}) === 200, 'Das Profil ließ sich nicht zurücksetzen');
  const en = await neu(b, { locale: 'en-US' });
  const groessen = async (sprache, p) => { for (const [w, h, neben] of GROESSEN) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(basis + '/start');
    await p.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
    const m = await p.evaluate(() => {
      const r = e => e.getBoundingClientRect(), de = document.documentElement, karten = [...document.querySelectorAll('#wahl .karte')];
      return { rollB: de.scrollWidth - innerWidth, rollH: de.scrollHeight - innerHeight, neben: karten.filter(k => Math.abs(r(k).top - r(karten[0]).top) < 2).length, gr: [...document.querySelectorAll('#wahl .gr')].map(e => { const q = r(e); return { x: q.left, y: q.top, unten: q.bottom }; }), gruppen: document.querySelectorAll('#wahl .gr').length, fort: !document.getElementById('fort').hidden, vorgabe: [...document.querySelectorAll('.kv')].filter(e => !e.hidden).length,
        karten: karten.map(k => { const q = r(k), t = r(k.querySelector('.kt')), b = r(k.querySelector('picture')), i = k.querySelector('img'), kb = k.querySelector('.kb');
          return { l: k.dataset.l, x: q.left, y: q.top, w: q.width, h: q.height, textUnten: t.bottom - q.bottom, textRechts: t.right - q.right, textBreit: kb.scrollWidth - kb.clientWidth, bild: i.complete && i.naturalWidth > 0, quelle: i.currentSrc.replace(/^.*\//, ''), seite: b.width / b.height, rechts: q.right - innerWidth }; }) };
    });
    const wo = w + '×' + h + (sprache === 'en' ? ' englisch: ' : ': ');
    pruefe(m.karten.map(x => x.l).join() === ANSICHTEN.join(), wo + 'Karten ' + m.karten.map(x => x.l).join());
    pruefe(m.gruppen === 2 && m.vorgabe === 1, wo + m.gruppen + ' Gruppen, ' + m.vorgabe + ' Karten als Vorgabe markiert');
    pruefe(m.rollB <= 0, wo + 'Die Seite rollt zur Seite (' + m.rollB + ' px)');
    pruefe(m.neben === neben, wo + m.neben + ' Karten nebeneinander statt ' + neben);
    // Jede Gruppe steht über ihren Karten: bei zwei Reihen die zweite zwischen den Reihen, bei einer Reihe über der dritten Karte
    if (m.gr.length === 2 && m.karten.length === 4) { const [a, , c] = m.karten, [g1, g2] = m.gr;
      pruefe(Math.abs(g1.x - a.x) < 2 && g1.unten <= a.y + 1 && Math.abs(g2.x - c.x) < 2 && g2.unten <= c.y + 1 && (m.neben === 4 ? c.x > a.x + a.w * 2 : g2.y >= a.y + a.h - 1), wo + 'Die Gruppen stehen nicht über ihren Karten'); }
    pruefe(m.fort === false, wo + 'Der Hinweis auf eine entfernte Ansicht steht ohne Anlass da');
    // Stehen Karten nebeneinander und ist der Bildschirm nicht gerade ein Handy im Querformat, passt alles ohne Rollen
    if (m.neben >= 2 && h >= 700) pruefe(m.rollH <= 1, wo + 'Die Auswahl passt nicht ohne Rollen auf den Bildschirm (' + m.rollH + ' px)');
    for (const x of m.karten) {
      pruefe(x.bild, wo + 'Bild der Karte ' + x.l + ' fehlt');
      pruefe(x.textUnten <= 1 && x.textRechts <= 1 && x.textBreit <= 1 && x.rechts <= 0.5, wo + 'Text der Karte ' + x.l + ' ist abgeschnitten (unten ' + x.textUnten.toFixed(1) + ', rechts ' + x.textRechts.toFixed(1) + ', Breite ' + x.textBreit + ')');
      // Typ 79 gibt es nur quer: Bild immer 16:9. Die Ansichten der Version 1 zeigen im Hochformat ihr Hochformat.
      const hoch = w / h <= 0.8, soll = /^typ79/.test(x.l) || !hoch ? 16 / 9 : 9 / 16;
      // Fehlen ein paar Pixel Höhe, zeigt die Auswahl von den Bildern unten etwas weniger (höchstens ein Viertel)
      pruefe(x.seite / soll > 0.98 && x.seite / soll < 1.34, wo + 'Bild der Karte ' + x.l + ' hat das Seitenverhältnis ' + x.seite.toFixed(3));
      pruefe(x.quelle === x.l + (hoch && !/^typ79/.test(x.l) ? '-hoch' : '') + '.webp', wo + 'Karte ' + x.l + ' zeigt ' + x.quelle);
    }
    if (arg.bilder) await p.screenshot({ path: path.join(arg.bilder, 'start-' + (sprache === 'en' ? 'en-' : '') + w + 'x' + h + '.jpg'), type: 'jpeg', quality: 88, fullPage: true });
  } };
  await groessen('de', p); await groessen('en', en.p);
  await p.setViewportSize({ width: 1600, height: 900 });

  // ---------------------------------------------------------------- 2 Tasten 1 bis 4, Tipp auf die Karte
  for (let i = 0; i < ANSICHTEN.length; i++) {
    await p.goto(basis + '/start'); await p.waitForSelector('#wahl .karte');
    const da = await nachWechsel(p, () => p.keyboard.press(String(i + 1)));
    pruefe(da === ANSICHTEN[i], 'Taste ' + (i + 1) + ' führt zu „' + da + '“ statt ' + ANSICHTEN[i]);
    const d = await profilDaten(p); pruefe(d && d.look === ANSICHTEN[i] && d.wahl !== 0, 'Nach Taste ' + (i + 1) + ' steht im Profil ' + JSON.stringify(d && { look: d.look, wahl: d.wahl }));
  }
  await p.goto(basis + '/'); pruefe(await welche(p) === 'start', 'Ohne „Nicht mehr fragen“ fragt der nächste Start nicht');
  pruefe(await p.evaluate(() => { const k = document.querySelector('.karte[aria-current]'); return k && k.dataset.l; }) === 'typ79c', 'Die zuletzt gewählte Ansicht ist in der Auswahl nicht als Vorgabe markiert');
  await p.keyboard.press('5'); await p.keyboard.press('6'); await p.waitForTimeout(300);
  pruefe(await welche(p) === 'start', 'Die Tasten 5 und 6 wählen noch etwas, obwohl es nur vier Karten gibt');
  let da = await nachWechsel(p, () => p.click('.karte[data-l="typ79a"]'));
  pruefe(da === 'typ79a', 'Tipp auf die Karte Typ-79-A führt zu „' + da + '“');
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
  await v2('typ79a', 'leitstand');
  await v1('leitstand', '#lsMenu', '.ochip[data-o="look"]', '.ochip[data-o="look"][data-id="typ79c"]', 'typ79c');
  await v2('typ79c', 'typ79a');
  await v2('typ79a', 'klassik');
  d = await profilDaten(p); pruefe(d && d.look === 'klassik', 'Am Ende steht im Profil ' + JSON.stringify(d && d.look));
  // Die festen Adressen zeigen ihr Gerät, was auch im Profil steht, und merken es dort
  await p.goto(basis + '/typ79c'); pruefe(await welche(p) === 'typ79c', 'Die Adresse /typ79c zeigt nicht Typ-79-C');

  // ---------------------------------------------------------------- 5 Entfernte Ansichten (MFD und Typ-79-B, bis 5.9.0)
  const hinweisFort = q => q.evaluate(() => { const e = document.getElementById('fort'); return e && !e.hidden && e.getBoundingClientRect().height > 8 ? e.textContent : ''; });
  for (const [alt, name] of [['mfd', 'MFD'], ['typ79b', 'Typ-79-B']]) {
    // ein altes Lesezeichen: Das Programm leitet zur Auswahl um, und die nennt die Ansicht beim Namen
    await p.goto(basis + '/' + alt); da = await welche(p); let h = await hinweisFort(p);
    pruefe(da === 'start' && new URL(p.url()).pathname + new URL(p.url()).search === '/start?weg=' + alt, 'Die alte Adresse /' + alt + ' führt zu „' + da + '“ unter ' + p.url());
    pruefe(h.includes(name) && /nicht mehr/.test(h), 'Auswahl nach /' + alt + ': Hinweis „' + h + '“');
    pruefe(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Auswahl nach /' + alt + ': Die Seite rollt zur Seite');
    if (arg.bilder) await p.screenshot({ path: path.join(arg.bilder, 'start-entfernt-' + alt + '.jpg'), type: 'jpeg', quality: 88, fullPage: true });
    await en.p.goto(basis + '/' + alt); await welche(en.p); h = await hinweisFort(en.p);
    pruefe(h.includes(name) && /no longer/.test(h) && !/[äöüß]|Ansicht/.test(h), 'Auswahl nach /' + alt + ' auf Englisch: Hinweis „' + h + '“');
    // ein Profil, das die Ansicht nennt und die Frage abgestellt hatte: Der Start fragt trotzdem und sagt warum
    pruefe(await setzeProfil(p, { look: alt, wahl: 0 }) === 200, 'Das Profil ließ sich nicht auf ' + alt + ' setzen');
    await p.goto(basis + '/'); da = await welche(p); h = await hinweisFort(p);
    pruefe(da === 'start' && h.includes(name), 'Profil mit ' + alt + ': Start zeigt „' + da + '“, Hinweis „' + h + '“');
    pruefe(await p.evaluate(() => { const k = document.querySelector('.karte[aria-current]'); return k && k.dataset.l; }) === 'klassik', 'Profil mit ' + alt + ': Als Vorgabe ist nicht die klassische Ansicht markiert');
    da = await nachWechsel(p, () => p.keyboard.press('2')); d = await profilDaten(p);
    pruefe(da === 'leitstand' && d && d.look === 'leitstand' && d.wahl === 0, 'Profil mit ' + alt + ', Taste 2: Seite „' + da + '“, Profil ' + JSON.stringify(d && { look: d.look, wahl: d.wahl }));
    await p.goto(basis + '/'); pruefe(await welche(p) === 'leitstand', 'Profil mit ' + alt + ': Nach der neuen Wahl startet der Leitstand nicht direkt');
    await p.goto(basis + '/start'); await welche(p); pruefe(await hinweisFort(p) === '', 'Profil mit ' + alt + ': Nach der neuen Wahl steht der Hinweis noch da');
  }
  pruefe(await setzeProfil(p, {}) === 200, 'Das Profil ließ sich nicht zurücksetzen');
  await k.close();

  // ---------------------------------------------------------------- 6 Englisch
  await en.p.setViewportSize({ width: 1600, height: 900 }); await en.p.goto(basis + '/start'); await en.p.waitForSelector('#wahl .karte');
  const et = await en.p.evaluate(() => ({ text: document.querySelector('main').innerText, alt: [...document.images].map(i => i.alt).join(' | ') }));
  pruefe(!/[äöüÄÖÜß]/.test(et.text + et.alt) && !/\b(Ansicht|Ansichten|Wähle|Geräte|Gerät|Vorschau|fragen|Vorgabe|Bildröhre|Pult|Flachschirm|Querformat|und|mit|der|die|das)\b/.test(et.text + ' ' + et.alt), 'Die Auswahl ist auf Englisch nicht ganz übersetzt: ' + (et.text + ' | ' + et.alt).replace(/\s+/g, ' ').slice(0, 900));
  await en.k.close();

  // ---------------------------------------------------------------- 7 Hochformat: Typ 79 bittet ums Drehen
  ({ k, p } = await neu(b, { viewport: { width: 768, height: 1024 } }));
  await p.goto(basis + '/typ79a'); await p.waitForSelector('#hoch', { state: 'attached' });
  const hoch = await p.evaluate(() => { const e = document.getElementById('hoch'), r = e.getBoundingClientRect(); return { zeigt: getComputedStyle(e).display !== 'none' && r.width > 100 && r.height > 10, text: e.textContent }; });
  pruefe(hoch.zeigt && hoch.text.length > 10, 'Im Hochformat fehlt der Hinweis, das Gerät zu drehen');
  await k.close(); await b.close();

  // ---------------------------------------------------------------- 8 Ohne WebGL 2: Hinweis mit dem Weg zu den anderen Ansichten
  const ohne = await chromium.launch({ ...start, args: [...(start.args || []), '--disable-3d-apis'] });
  ({ k, p } = await neu(ohne));
  await p.goto(basis + '/typ79a');
  da = await welche(p);
  if (pruefe(da === 'hinweis', 'Ohne WebGL zeigt Typ 79 keinen Hinweis, sondern „' + da + '“')) {
    const hin = await p.evaluate(() => { const e = document.getElementById('hinweis'), r = e.getBoundingClientRect(); return { text: document.getElementById('hinweisT').textContent, knopf: [...e.querySelectorAll('[data-l]')].map(x => x.dataset.l).join(), sicht: r.width > 200 && r.height > 80 }; });
    pruefe(/WebGL 2/.test(hin.text) && hin.knopf === 'klassik,leitstand' && hin.sicht, 'Hinweis ohne WebGL: ' + JSON.stringify(hin));
    da = await nachWechsel(p, () => p.click('#hinweis [data-l="leitstand"]')); pruefe(da === 'leitstand', 'Vom Hinweis zum Leitstand führt zu „' + da + '“');
    if (arg.bilder) { await p.goto(basis + '/typ79a'); await welche(p); await p.screenshot({ path: path.join(arg.bilder, 'hinweis-ohne-webgl.jpg'), type: 'jpeg', quality: 88 }); }
  }
  await setzeProfil(p, {});
  await k.close(); await ohne.close();

  console.log('Startauswahl und Wechsel der Ansicht: ' + punkte + ' Prüfpunkte, ' + (fehler.length ? fehler.length + ' Fehler\n  ' + fehler.join('\n  ') : 'alles in Ordnung'));
  process.exit(fehler.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
