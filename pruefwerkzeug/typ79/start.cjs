// Auswahl beim Start und Wechsel zwischen den drei Ansichten, im Test-Browser (Node mit Playwright).
//
//   node start.cjs [--adresse=http://127.0.0.1:8942] [--profil=3] [--bilder=<ordner>]
//
// Geprüft wird: die Auswahl mit drei Karten in allen üblichen Bildschirmgrößen (nichts abgeschnitten, kein Rollen zur Seite),
// ihre Reihenfolge (seit 5.14.4: Typ-79-C, Leitstand, Klassisch; dieselbe in den Optionen jeder Ansicht), die Vorgabe ab Werk,
// die Tasten 1 bis 3 und der Tipp auf eine Karte, „Nicht mehr fragen“ samt Rückweg über die Optionen, der Wechsel der Ansicht
// aus den Optionen jeder Ansicht in beide Richtungen (Version 1 und Version 2), die englische Fassung der Auswahl,
// der Hinweis ohne WebGL 2 mit dem Weg zu den anderen Ansichten, Typ-79-C auf einem gedrehten Monitor und sein Hinweis auf
// kleinen Bildschirmen. Dazu die entfernten Ansichten MFD und Typ-79-B (bis 5.9.0) und Typ-79-A (bis 5.9.1): Ihre alten
// Adressen und Profile, die sie nennen, landen bei der Auswahl, und die sagt, warum.
// Das Profil (--profil, Vorgabe 3) wird dabei überschrieben. --bilder legt Bildschirmfotos der Auswahl ab.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
// In der Reihenfolge der Karten und der Knöpfe in den Optionen. Die Vorgabe ab Werk bleibt die klassische Ansicht, also die dritte Karte.
const ANSICHTEN = ['typ79c', 'leitstand', 'klassik'], NAMEN = { de: ['Typ-79-C', 'Leitstand', 'Klassisch'], en: ['Typ-79-C', 'Leitstand', 'Classic'] };
// Breite, Höhe und wie viele Karten nebeneinander stehen: 3 heißt eine Reihe, 1 die Liste auf dem Handy hochkant.
// Als hochkant gilt ein Fenster ab 4:5, ein fast quadratisches (960 × 1010) noch nicht.
const GROESSEN = [[1600, 900, 3], [1920, 1080, 3], [2560, 1440, 3], [3440, 1440, 3], [1536, 864, 3], [1366, 768, 3], [1280, 800, 3], [1280, 720, 3], [1024, 768, 3],
  [960, 1010, 3], [844, 390, 3], [768, 1024, 3], [820, 1180, 3], [1080, 1920, 3], [390, 844, 1]];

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
      return { rollB: de.scrollWidth - innerWidth, rollH: de.scrollHeight - innerHeight, neben: karten.filter(k => Math.abs(r(k).top - r(karten[0]).top) < 2).length, gruppen: document.querySelectorAll('#wahl .gr').length, fort: !document.getElementById('fort').hidden, vorgabe: [...document.querySelectorAll('.kv')].filter(e => !e.hidden).length,
        ab: (document.querySelector('.karte[aria-current]') || { dataset: {} }).dataset.l, fokus: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.l : '',
        namen: karten.map(k => k.querySelector('b').firstChild.nodeValue),
        karten: karten.map(k => { const q = r(k), t = r(k.querySelector('.kt')), b = r(k.querySelector('picture')), i = k.querySelector('img'), kb = k.querySelector('.kb');
          return { l: k.dataset.l, x: q.left, y: q.top, w: q.width, h: q.height, textUnten: t.bottom - q.bottom, textRechts: t.right - q.right, textBreit: kb.scrollWidth - kb.clientWidth, bild: i.complete && i.naturalWidth > 0, quelle: i.currentSrc.replace(/^.*\//, ''), seite: b.width / b.height, rechts: q.right - innerWidth }; }) };
    });
    const wo = w + '×' + h + (sprache === 'en' ? ' englisch: ' : ': ');
    pruefe(m.karten.map(x => x.l).join() === ANSICHTEN.join(), wo + 'Karten ' + m.karten.map(x => x.l).join());
    pruefe(m.namen.join() === NAMEN[sprache].join(), wo + 'Namen der Karten ' + m.namen.join());
    // Auch auf dem Bildschirm in dieser Reihenfolge: nebeneinander von links nach rechts, in der Liste von oben nach unten
    pruefe(m.karten.every((x, i) => i === 0 || (m.neben > 1 ? x.x > m.karten[i - 1].x + 1 : x.y > m.karten[i - 1].y + 1)), wo + 'Lage der Karten ' + JSON.stringify(m.karten.map(x => [x.l, Math.round(x.x), Math.round(x.y)])));
    // Ein leeres Profil: Vorgabe und Fokus liegen auf der klassischen Ansicht, auch wenn sie nicht mehr vorn steht
    pruefe(m.ab === 'klassik' && m.fokus === 'klassik', wo + 'Vorgabe ab Werk „' + m.ab + '“, Fokus auf „' + m.fokus + '“');
    pruefe(m.gruppen === 0 && m.vorgabe === 1, wo + m.gruppen + ' Gruppenüberschriften, ' + m.vorgabe + ' Karten als Vorgabe markiert');
    pruefe(m.rollB <= 0, wo + 'Die Seite rollt zur Seite (' + m.rollB + ' px)');
    pruefe(m.neben === neben, wo + m.neben + ' Karten nebeneinander statt ' + neben);
    pruefe(m.fort === false, wo + 'Der Hinweis auf eine entfernte Ansicht steht ohne Anlass da');
    // Stehen Karten nebeneinander und ist der Bildschirm nicht gerade ein Handy im Querformat, passt alles ohne Rollen
    if (m.neben >= 2 && h >= 700) pruefe(m.rollH <= 1, wo + 'Die Auswahl passt nicht ohne Rollen auf den Bildschirm (' + m.rollH + ' px)');
    for (const x of m.karten) {
      pruefe(x.bild, wo + 'Bild der Karte ' + x.l + ' fehlt');
      pruefe(x.textUnten <= 1 && x.textRechts <= 1 && x.textBreit <= 1 && x.rechts <= 0.5, wo + 'Text der Karte ' + x.l + ' ist abgeschnitten (unten ' + x.textUnten.toFixed(1) + ', rechts ' + x.textRechts.toFixed(1) + ', Breite ' + x.textBreit + ')');
      // Jede Ansicht zeigt im Hochformat ihr Hochformat
      const hoch = w / h <= 0.8, soll = hoch ? 9 / 16 : 16 / 9;
      // Fehlen ein paar Pixel Höhe, zeigt die Auswahl von den Bildern unten etwas weniger (höchstens ein Viertel)
      pruefe(x.seite / soll > 0.98 && x.seite / soll < 1.34, wo + 'Bild der Karte ' + x.l + ' hat das Seitenverhältnis ' + x.seite.toFixed(3));
      pruefe(x.quelle === x.l + (hoch ? '-hoch' : '') + '.webp', wo + 'Karte ' + x.l + ' zeigt ' + x.quelle);
    }
    if (arg.bilder) await p.screenshot({ path: path.join(arg.bilder, 'start-' + (sprache === 'en' ? 'en-' : '') + w + 'x' + h + '.jpg'), type: 'jpeg', quality: 88, fullPage: true });
  } };
  await groessen('de', p); await groessen('en', en.p);
  await p.setViewportSize({ width: 1600, height: 900 });

  // ---------------------------------------------------------------- 2 Tasten 1 bis 3, Tipp auf die Karte
  for (let i = 0; i < ANSICHTEN.length; i++) {
    await p.goto(basis + '/start'); await p.waitForSelector('#wahl .karte');
    const da = await nachWechsel(p, () => p.keyboard.press(String(i + 1)));
    pruefe(da === ANSICHTEN[i], 'Taste ' + (i + 1) + ' führt zu „' + da + '“ statt ' + ANSICHTEN[i]);
    const d = await profilDaten(p); pruefe(d && d.look === ANSICHTEN[i] && d.wahl !== 0, 'Nach Taste ' + (i + 1) + ' steht im Profil ' + JSON.stringify(d && { look: d.look, wahl: d.wahl }));
  }
  await p.goto(basis + '/'); pruefe(await welche(p) === 'start', 'Ohne „Nicht mehr fragen“ fragt der nächste Start nicht');
  pruefe(await p.evaluate(() => { const k = document.querySelector('.karte[aria-current]'); return k && k.dataset.l; }) === ANSICHTEN[2], 'Die zuletzt gewählte Ansicht ist in der Auswahl nicht als Vorgabe markiert');
  await p.keyboard.press('4'); await p.keyboard.press('5'); await p.waitForTimeout(300);
  pruefe(await welche(p) === 'start', 'Die Tasten 4 und 5 wählen noch etwas, obwohl es nur drei Karten gibt');
  let da = await nachWechsel(p, () => p.click('.karte[data-l="leitstand"]'));
  pruefe(da === 'leitstand', 'Tipp auf die Karte Leitstand führt zu „' + da + '“');
  await p.goto(basis + '/start'); await p.waitForSelector('#wahl .karte');
  da = await nachWechsel(p, () => p.click('.karte[data-l="typ79c"]'));
  pruefe(da === 'typ79c', 'Tipp auf die Karte Typ-79-C führt zu „' + da + '“');
  pruefe(await p.evaluate(() => getComputedStyle(document.getElementById('hinweis')).display) === 'none', 'Der Hinweis liegt über dem laufenden Gerät');
  pruefe(await p.evaluate(() => getComputedStyle(document.getElementById('klein')).display) === 'none', 'Auf einem großen Bildschirm steht der Hinweis für kleine Bildschirme');

  // ---------------------------------------------------------------- 3 „Nicht mehr fragen“ und der Rückweg über die Optionen
  await p.goto(basis + '/start'); await p.waitForSelector('#wahl .karte'); await p.check('#merken');
  da = await nachWechsel(p, () => p.click('.karte[data-l="typ79c"]'));
  let d = await profilDaten(p); pruefe(da === 'typ79c' && d && d.wahl === 0, '„Nicht mehr fragen“ mit Typ-79-C: Seite „' + da + '“, Profil ' + JSON.stringify(d && { look: d.look, wahl: d.wahl }));
  await p.goto(basis + '/'); pruefe(await welche(p) === 'typ79c', 'Mit „Nicht mehr fragen“ startet Typ-79-C nicht direkt');
  await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
  const FRAGE = '#optBody .orow[data-o="wahl"]';   // Schalter „Beim Start nach der Ansicht fragen“ in der Leiste der Optionen
  await p.keyboard.press('m'); await p.waitForSelector('#opt.show ' + FRAGE);
  pruefe(await p.evaluate(q => document.querySelector(q).classList.contains('on'), FRAGE) === false, 'Die Optionen von Typ 79 zeigen die Frage beim Start als eingeschaltet');
  await Promise.all([p.waitForResponse(r => r.url().endsWith('/api/profil') && r.request().method() === 'POST', { timeout: 10000 }), p.click(FRAGE)]);
  pruefe(await p.evaluate(q => document.querySelector(q).classList.contains('on'), FRAGE) === true, 'Der Schalter für die Frage beim Start steht nach dem Tipp nicht auf an');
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
    await p.keyboard.press('m'); await p.waitForSelector('#opt.show .ochip[data-o="look"]');
    const c = await chips(p, '#optBody .ochip[data-o="look"]'); pruefe(c.map(x => x[0]).join() === ANSICHTEN.join() && c.filter(x => x[1]).map(x => x[0]).join() === von, 'Optionen von ' + von + ': Ansichten ' + JSON.stringify(c));
    const da = await nachWechsel(p, () => p.click('#optBody .ochip[data-o="look"][data-id="' + ziel + '"]')); pruefe(da === ziel, 'Von ' + von + ' zu ' + ziel + ' führt zu „' + da + '“');
  };
  da = await nachWechsel(p, () => p.keyboard.press('3')); pruefe(da === 'klassik', 'Taste 3 führt zu „' + da + '“');
  await v1('klassik', '#optBtn', '.ochip[data-o="look"]', '.ochip[data-o="look"][data-id="typ79c"]', 'typ79c');
  await v2('typ79c', 'leitstand');
  await v1('leitstand', '#lsMenu', '.ochip[data-o="look"]', '.ochip[data-o="look"][data-id="typ79c"]', 'typ79c');
  await v2('typ79c', 'klassik');
  d = await profilDaten(p); pruefe(d && d.look === 'klassik', 'Am Ende steht im Profil ' + JSON.stringify(d && d.look));
  // Die festen Adressen zeigen ihr Gerät, was auch im Profil steht, und merken es dort
  await p.goto(basis + '/typ79c'); pruefe(await welche(p) === 'typ79c', 'Die Adresse /typ79c zeigt nicht Typ-79-C');

  // ---------------------------------------------------------------- 5 Entfernte Ansichten (MFD und Typ-79-B bis 5.9.0, Typ-79-A bis 5.9.1)
  const hinweisFort = q => q.evaluate(() => { const e = document.getElementById('fort'); return e && !e.hidden && e.getBoundingClientRect().height > 8 ? e.textContent : ''; });
  for (const [alt, name] of [['mfd', 'MFD'], ['typ79b', 'Typ-79-B'], ['typ79a', 'Typ-79-A']]) {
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
  pruefe(!/[äöüÄÖÜß]/.test(et.text + et.alt) && !/\b(Ansicht|Ansichten|Wähle|Geräte|Gerät|Vorschau|fragen|Vorgabe|Flachschirm|Bildschirme|Fenstern|Braucht|eigener|und|mit|der|die|das)\b/.test(et.text + ' ' + et.alt), 'Die Auswahl ist auf Englisch nicht ganz übersetzt: ' + (et.text + ' | ' + et.alt).replace(/\s+/g, ' ').slice(0, 900));
  await en.k.close();

  // ---------------------------------------------------------------- 7 Typ-79-C auf einem gedrehten Monitor und auf kleinen Bildschirmen
  const format = async (w, h) => {
    const q = await neu(b, { viewport: { width: w, height: h } });
    await q.p.goto(basis + '/typ79c'); await q.p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 }).catch(() => {});
    const m = await q.p.evaluate(() => { const e = document.getElementById('klein'), r = e.getBoundingClientRect(), E = window.TYP79 && window.TYP79.engine; return { hinweis: getComputedStyle(e).display !== 'none' && r.width > 100 && r.height > 10, text: e.textContent, hoch: !!(E && E.hoch), laeuft: !!(window.TYP79 && window.TYP79.bereit) }; });
    await q.k.close(); return m;
  };
  let f = await format(1080, 1920);
  pruefe(f.laeuft && f.hoch && !f.hinweis, 'Gedrehter Monitor (1080 × 1920): ' + JSON.stringify(f));
  f = await format(1920, 1080);
  pruefe(f.laeuft && !f.hoch && !f.hinweis, 'Monitor quer (1920 × 1080): ' + JSON.stringify(f));
  for (const [w, h] of [[390, 844], [844, 390], [900, 600]]) { f = await format(w, h); pruefe(f.laeuft && f.hinweis && f.text.length > 10, 'Kleiner Bildschirm (' + w + ' × ' + h + '): Der Hinweis auf die anderen Ansichten fehlt: ' + JSON.stringify(f)); }
  await b.close();

  // ---------------------------------------------------------------- 8 Ohne WebGL 2: Hinweis mit dem Weg zu den anderen Ansichten
  const ohne = await chromium.launch({ ...start, args: [...(start.args || []), '--disable-3d-apis'] });
  ({ k, p } = await neu(ohne));
  await p.goto(basis + '/typ79c');
  da = await welche(p);
  if (pruefe(da === 'hinweis', 'Ohne WebGL zeigt Typ 79 keinen Hinweis, sondern „' + da + '“')) {
    const hin = await p.evaluate(() => { const e = document.getElementById('hinweis'), r = e.getBoundingClientRect(); return { text: document.getElementById('hinweisT').textContent, knopf: [...e.querySelectorAll('[data-l]')].map(x => x.dataset.l).join(), sicht: r.width > 200 && r.height > 80 }; });
    pruefe(/WebGL 2/.test(hin.text) && hin.knopf === 'klassik,leitstand' && hin.sicht, 'Hinweis ohne WebGL: ' + JSON.stringify(hin));
    da = await nachWechsel(p, () => p.click('#hinweis [data-l="leitstand"]')); pruefe(da === 'leitstand', 'Vom Hinweis zum Leitstand führt zu „' + da + '“');
    if (arg.bilder) { await p.goto(basis + '/typ79c'); await welche(p); await p.screenshot({ path: path.join(arg.bilder, 'hinweis-ohne-webgl.jpg'), type: 'jpeg', quality: 88 }); }
  }
  await setzeProfil(p, {});
  await k.close(); await ohne.close();

  console.log('Startauswahl und Wechsel der Ansicht: ' + punkte + ' Prüfpunkte, ' + (fehler.length ? fehler.length + ' Fehler\n  ' + fehler.join('\n  ') : 'alles in Ordnung'));
  process.exit(fehler.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
