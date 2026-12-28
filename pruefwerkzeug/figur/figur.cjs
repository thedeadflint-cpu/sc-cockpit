// Figur unter „Zu Fuß“ als Hologramm, in allen drei Ansichten, im Test-Browser (Node mit Playwright).
//
//   node figur.cjs [--adresse=http://127.0.0.1:8942] [--profil=3] [--nur=klassik|leitstand|typ79] [--teil=groessen|verhalten]
//                  [--kurz] [--bilder=<ordner>]
//
// Klassik und Leitstand (Reiter „Zu Fuß“ der Demo), je in acht Fenstergrößen von 4K bis zum Handy:
//   - die Seite meldet keinen Fehler, die Zeichenfläche deckt ihr Feld und hat Punkt für Punkt die Größe am Bildschirm,
//   - die Figur ist gemalt, steht ganz im Feld (kein Rand ist angeschnitten) und nutzt es aus,
//   - jede der sechs Beschriftungen liegt im Fenster, keine überdeckt eine andere, und ihr Punkt sitzt auf der Figur.
// Dazu auf Full HD:
//   - Verletzungen: Das Körperteil steht in der Farbe seiner Schwere, so wie der Punkt seiner Beschriftung, ein Bein bis
//     hinunter zum Fuß (das Licht des Sockels darf die Farbe nicht verwaschen). Das schwer verletzte liegt als eigenes Bild
//     darüber und blinkt: in „Aus“ im Takt der Seite, sonst einmal je Sekunde,
//   - ein Körperteil ohne Rüstung ist matter, die anderen bleiben,
//   - Klassik: Ein anderes Farbschema färbt Figur und Punkte um,
//   - „Aus“ und „Dezent“: Das Bild steht still. „Voll“: Ein Lichtband wandert. Es hellt nur auf, und nur in einem Streifen.
//     Mit „Bewegung reduzieren“ steht die Figur auch dann still,
//   - ein anderes Fensterformat misst neu,
//   - was das Malen in „Voll“ je Bild kostet (ohne Grafikkarte gemessen, nur als Anhalt).
// Typ-79-C (Blatt „Körper“), quer und hochkant, ohne zu rendern (die Prüfung liest die Zeichnung des Schirms):
//   - die Figur steht ganz im Feld der Grafik, zwischen Beschriftung und Fußzeile, und nutzt die Höhe,
//   - ein schwer verletztes Körperteil steht in Rot und leuchtet einmal je Sekunde auf, sonst ist kein Rot im Blatt,
//   - das Lichtband bewegt das Bild, mit „Bewegung reduzieren“ steht alles still, auch das Rot.
// Die Farben der Figur in einem anderen Farbschema prüft typ79/farben.cjs.
// --teil=groessen läuft bei Klassik und Leitstand nur durch die acht Fenstergrößen, --teil=verhalten nur durch den Rest.
//
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
// Die Prüfung ändert nichts am Profil: Animationsstufe, Farbschema, Verletzungen und „Bewegung reduzieren“ stellt sie nur in
// der geöffneten Seite. Im Profil muss „Bewegung reduzieren“ für Typ-79-C aus sein.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));

const GROESSEN = [['4K', 3840, 2160, 1], ['Full HD', 1920, 1080, 1], ['Laptop', 1280, 720, 1], ['hochkant', 1080, 1920, 1],
  ['Tablet quer', 1024, 768, 2], ['Tablet hochkant', 768, 1024, 2], ['Handy quer', 844, 390, 3], ['Handy hochkant', 390, 844, 3]];
const WUND = { 'Head': { sev: 'Minor', tier: 1 }, 'Left arm': { sev: 'Moderate', tier: 2 }, 'Right leg': { sev: 'Severe', tier: 3 } };
const ANKER = { 'Head': 'kopf', 'Torso': 'torso', 'Right arm': 'armR', 'Left arm': 'armL', 'Right leg': 'beinR', 'Left leg': 'beinL' };

// Farbton in Grad und Abstand zweier Farbtöne
const ton = c => { const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
const tonAbstand = (a, b) => { const d = Math.abs(ton(a) - ton(b)) % 360; return d > 180 ? 360 - d : d; };
const rgbAus = s => (String(s).match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
const hexAus = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

/* Helfer in der Seite von Klassik und Leitstand. Die Seite verbietet eval, darum als Funktion. */
function helferKlassik() {
  window.FG = {
    wund: {}, slots: null, fest: false,
    // Verletzungen und Rüstung festhalten: Die Demo schreibt beides sonst jede Sekunde neu
    halte() { if (this.fest) return; this.fest = true; const s0 = GL.slots; Object.defineProperty(GL, 'injuries', { get: () => window.FG.wund, set() { }, configurable: true });
      Object.defineProperty(GL, 'slots', { get: () => window.FG.slots || s0, set() { }, configurable: true }); },
    stelle(wund, ohne) { this.halte(); this.wund = wund || {}; if (ohne) { const s = Object.assign({}, GL.slots); delete s[ohne]; this.slots = s; } else this.slots = null; render(); },
    // gemalte Punkte einer Zeichenfläche: Anzahl, Rahmen, und wie viele am Rand liegen
    flaeche(cv) { const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data; let n = 0, x0 = w, y0 = h, x1 = -1, y1 = -1, rand = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (d[(y * w + x) * 4 + 3] > 24) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (x === 0 || y === 0 || x === w - 1 || y === h - 1) rand++; } }
      return { n, x0, y0, x1, y1, rand, w, h, d }; },
    // mittlere Farbe und Deckkraft um einen Punkt (nur gemalte Punkte zählen für die Farbe)
    fleck(F, px, py, r) { let R = 0, G = 0, B = 0, A = 0, n = 0, alle = 0;
      for (let y = Math.max(0, Math.round(py - r)); y <= Math.min(F.h - 1, Math.round(py + r)); y++) for (let x = Math.max(0, Math.round(px - r)); x <= Math.min(F.w - 1, Math.round(px + r)); x++) {
        const i = (y * F.w + x) * 4, a = F.d[i + 3]; alle++; A += a; if (a > 40) { R += F.d[i] * a; G += F.d[i + 1] * a; B += F.d[i + 2] * a; n += a; } }
      return { farbe: n ? [R / n, G / n, B / n].map(Math.round) : null, deck: alle ? A / alle / 255 : 0 }; },
    // Ort eines Bezugspunkts in Punkten der Zeichenfläche, aus der Lage der Figur
    // (dx neben der Mitte, dy über dem Boden, beides als Anteil der Höhe der Zeichnung; die Höhe ergibt sich aus der Standfläche)
    platz(dx, dy) { const f = HOLO.fig, hh = f.boden / FIGUR.boden; return [HOLO.x + f.x + FIGUR.breit * hh / 2 + dx * hh, HOLO.y + f.y + f.boden - dy * hh]; },
    ort(anker) { const q = FIGUR.punkt(anker); return this.platz(q[0], q[1]); },
    messe(anker) {
      const cv = document.getElementById('dollHolo'), pc = document.getElementById('dollPuls'), r = cv.getBoundingClientRect(), doll = document.getElementById('doll').getBoundingClientRect();
      const fen = document.getElementById('doll').closest('section').getBoundingClientRect(), dpr = window.devicePixelRatio || 1, F = this.flaeche(cv), f = HOLO.fig, kx = cv.width / r.width, ky = cv.height / r.height;
      const marken = [...document.querySelectorAll('#callouts > g')].map(k => {
        const t = [...k.querySelectorAll('text')].map(e => e.getBoundingClientRect()), c = k.querySelector('circle'), cr = c.getBoundingClientRect();
        const box = { x0: Math.min(...t.map(q => q.left)), y0: Math.min(...t.map(q => q.top)), x1: Math.max(...t.map(q => q.right)), y1: Math.max(...t.map(q => q.bottom)) };
        const teil = k.id.replace('co_', '').replace('_', ' '), px = (cr.left + cr.width / 2 - r.left) * kx, py = (cr.top + cr.height / 2 - r.top) * ky, soll = this.ort(anker[teil]);
        return { teil, klasse: k.getAttribute('class'), text: t.length ? k.lastElementChild.textContent : '', box, weg: Math.hypot(px - soll[0], py - soll[1]) / dpr, auf: this.fleck(F, px, py, 3 * dpr).deck > 0.02,
          punkt: getComputedStyle(c).fill, schrift: Math.min(...[...k.querySelectorAll('text')].map(e => e.getBoundingClientRect().height)) };
      });
      const teile = {}; for (const teil in anker) { const o = this.ort(anker[teil]); teile[teil] = this.fleck(F, o[0], o[1], Math.max(3, f.h * 0.012)); }
      // die Füße: knapp über dem Boden, ein wenig weiter außen als das Knie. Dort ist das Licht des Sockels am stärksten.
      const fuesse = {}; for (const [teil, nach] of [['Right leg', -0.025], ['Left leg', 0.025]]) { const o = this.platz(FIGUR.punkt(anker[teil])[0] + nach, 0.035); fuesse[teil] = this.fleck(F, o[0], o[1], Math.max(3, f.h * 0.012)); }
      let puls = null; if (pc.classList.contains('hat')) { const P = this.flaeche(pc); puls = { n: P.n, auf: {} }; for (const teil in anker) { const o = this.ort(anker[teil]); puls.auf[teil] = this.fleck(P, o[0], o[1], Math.max(3, f.h * 0.012)).deck > 0.02; } }
      delete F.d;
      return { look: LOOK, an: AN, dpr, feld: [r.width, r.height], bild: [cv.width, cv.height], deckt: Math.abs(r.left - doll.left) < 1 && Math.abs(r.top - doll.top) < 1 && Math.abs(r.width - doll.width) < 1 && Math.abs(r.height - doll.height) < 1,
        fenster: { x0: fen.left, y0: fen.top, x1: fen.right, y1: fen.bottom }, F, figur: f ? { w: f.w, h: f.h } : null, marken, teile, fuesse, puls, thema: THEME_HEX,
        pulsAnim: [getComputedStyle(pc).animationName, getComputedStyle(pc).animationDuration, pc.style.opacity] };
    },
    // ein Bild der Stufe „Voll“ mit dem Lichtband an der Stelle lage (0 Boden bis 1 Scheitel), verglichen mit dem stehenden Bild
    band(lage) {
      const cv = document.getElementById('dollHolo'); HOLO.steht = false; holoMale(lage / 1.25 * 9000);
      const w = cv.width, h = cv.height, a = cv.getContext('2d').getImageData(0, 0, w, h).data, b = HOLO.fest.getContext('2d').getImageData(0, 0, w, h).data;
      // verglichen wird das Licht jedes Punkts, also Farbe mal Deckkraft: Kommt Licht dazu, steigt die Deckkraft, und der Farbwert allein kann dabei sinken
      let anders = 0, dunkler = 0, y0 = h, y1 = -1; for (let i = 0; i < a.length; i += 4) { const da = a[i + 3], db = b[i + 3]; let heller = da - db > 2, matter = da - db < -2;
        for (let k = 0; k < 3; k++) { const d = (a[i + k] * da - b[i + k] * db) / 255; if (d > 2) heller = true; else if (d < -2) matter = true; }
        if (matter) dunkler++; if (heller || matter) { anders++; const y = (i / 4 / w) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      return { anders, dunkler, hoch: y1 >= y0 ? (y1 - y0 + 1) / HOLO.fig.h : 0 };
    },
    kosten(n) { HOLO.steht = false; const t0 = performance.now(); for (let i = 0; i < n; i++) holoMale(i * 45); return (performance.now() - t0) / n; },
    abbild() { return document.getElementById('dollHolo').toDataURL(); }
  };
}

/* Helfer in der Seite von Typ-79-C: die Uhr von Hand stellen und die Zeichnung des Schirms lesen, ohne zu rendern. */
const HELFER_79 = `window.FG = {
  t: 0,
  bild(n = 1) { const E = TYP79.engine; for (let i = 0; i < n; i++) { const t = this.t = Math.round((this.t + 0.1) * 10) / 10; window.FILM = { t }; const dt = Math.min(0.1, Math.max(0, t - E.letzte)); E.letzte = t; E.zeit = t; E.bildNr++; for (const f of E.vorBild) f(t, dt); for (const r of E.roehren) r.leuchte(dt, t); } },
  // bis zur Zehntelsekunde z der laufenden Sekunde vorstellen (0 bis 9)
  bis(z) { let n = 0; do { this.bild(1); n++; } while (Math.round(this.t * 10) % 10 !== z && n < 30); },
  zeige() { const r = TYP79.regie; TYP79.DEMO.rakFest = 0; if (r.E.seite !== 'fuss') r.reiter('fuss'); r.blatt(0); this.bild(8); },
  // das Feld der Grafik in Punkten der Zeichnung, und was darin leuchtet: alles, Rot, Gelb
  lies(verletzt) {
    TYP79.W.glog.verletzt = verletzt || {}; this.bild(2);
    const g = TYP79.regie.akt, R = g.r, GF = g.teilung().GF, x0 = Math.round(GF.x * R.sx), y0 = Math.round(GF.y * R.sy), w = Math.round(GF.w * R.sx), h = Math.round(GF.h * R.sy), d = R.ctx.getImageData(x0, y0, w, h).data;
    const leer = () => ({ n: 0, x0: w, y0: h, x1: -1, y1: -1, summe: 0 }), alles = leer(), rot = leer(), gelb = leer(); let pruef = 0;
    const zu = (o, x, y, v) => { o.n++; o.summe += v; if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, r = d[i], gr = d[i + 1], b = d[i + 2], mx = Math.max(r, gr, b); pruef = (pruef * 31 + r * 3 + gr * 5 + b * 7) >>> 0; if (mx < 60) continue;
      zu(alles, x, y, mx); if (r >= 90 && gr < 0.45 * r && b < 0.45 * r) zu(rot, x, y, r); else if (r >= 90 && gr > 0.6 * r && gr < 0.95 * r && b < 0.4 * r) zu(gelb, x, y, r); }
    return { feld: { w, h }, alles, rot, gelb, pruef, t: this.t, hoch: TYP79.engine.hoch, sk: R.sy };
  },
  // das Feld der Grafik merken und später sagen, in welchem Rahmen sich etwas geändert hat
  feld() { const g = TYP79.regie.akt, R = g.r, GF = g.teilung().GF, w = Math.round(GF.w * R.sx), h = Math.round(GF.h * R.sy); return { w, h, d: R.ctx.getImageData(Math.round(GF.x * R.sx), Math.round(GF.y * R.sy), w, h).data }; },
  merke() { this.alt = this.feld(); },
  anders() { const a = this.alt.d, f = this.feld(), b = f.d; let n = 0, x0 = f.w, y0 = f.h, x1 = -1, y1 = -1;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const i = (y * f.w + x) * 4; if (Math.abs(a[i] - b[i]) > 2 || Math.abs(a[i + 1] - b[i + 1]) > 2 || Math.abs(a[i + 2] - b[i + 2]) > 2) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    return { n, x0, y0, x1, y1 }; }
};`;

(async () => {
  const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {}); let schlecht = 0, punkte = 0;
  const pruefe = (gut, text) => { punkte++; if (!gut) schlecht++; if (!gut || !arg.kurz) console.log((gut ? 'ok      ' : 'FEHLER  ') + text); };
  const z1 = v => v.toFixed(1).replace('.', ','), z2 = v => v.toFixed(2).replace('.', ',');
  if (arg.bilder) fs.mkdirSync(arg.bilder, { recursive: true });
  const seite = async (adr, o) => {
    const k = await b.newContext({ viewport: { width: o.w, height: o.h }, deviceScaleFactor: o.dpr || 1, locale: 'de-DE', reducedMotion: o.ruhig ? 'reduce' : 'no-preference' });
    await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
    const p = await k.newPage(); p.fehler = []; p.k = k;
    p.on('pageerror', e => p.fehler.push(String(e.stack || e).slice(0, 300))); p.on('console', m => { if (m.type() === 'error') p.fehler.push('Konsole: ' + m.text().slice(0, 300)); });
    if (o.vorher) await p.addInitScript(o.vorher);
    await p.goto(basis + adr);
    return p;
  };

  /* ------------------------------------------------------------ Klassik und Leitstand */
  for (const look of ['klassik', 'leitstand']) {
    if (arg.nur && arg.nur !== look) continue;
    const name = look === 'klassik' ? 'Klassik' : 'Leitstand';
    const oeffne = async o => {
      const p = await seite('/' + look + '?view=fuss&demo=165', o);
      await p.waitForFunction(() => typeof HOLO === 'object' && HOLO.fig && HOLO.sig && typeof GL === 'object' && GL.ok && GL.slots, null, { timeout: 30000 });
      await p.evaluate(helferKlassik); await p.evaluate(() => FG.stelle({}, null)); await p.waitForTimeout(250);
      return p;
    };
    if (arg.teil !== 'verhalten') console.log('--- ' + name + ': die Figur in acht Fenstergrößen');
    for (const [gn, w, h, dpr] of arg.teil === 'verhalten' ? [] : GROESSEN) {
      const p = await oeffne({ w, h, dpr }), m = await p.evaluate(a => FG.messe(a), ANKER), wo = name + ' ' + gn + ' (' + w + ' × ' + h + (dpr > 1 ? ', ' + dpr + 'fach' : '') + ')';
      const F = m.F, bw = m.feld[0] * dpr, bh = m.feld[1] * dpr;
      pruefe(!p.fehler.length && m.deckt && Math.abs(m.bild[0] - bw) <= 1 && Math.abs(m.bild[1] - bh) <= 1,
        wo + ': keine Fehler der Seite, die Zeichenfläche deckt ihr Feld und hat seine Größe am Bildschirm (' + m.bild.join(' × ') + ' Punkte)' + (p.fehler.length ? ': ' + p.fehler[0] : ''));
      const hoch = (F.y1 - F.y0 + 1) / F.h, breit = (F.x1 - F.x0 + 1) / F.w;
      pruefe(F.n > 2000 && F.rand === 0 && m.figur && (m.figur.h / F.h >= 0.6 || 636 / 284 * m.figur.w / F.w >= 0.9),
        wo + ': Die Figur steht ganz im Feld, ' + Math.round(m.figur.h / dpr) + ' Punkte hoch (' + Math.round(m.figur.h / F.h * 100) + ' % der Feldhöhe, mit Sockel und Schein ' + Math.round(hoch * 100) + ' % hoch und ' + Math.round(breit * 100) + ' % breit)' + (F.rand ? ', am Rand angeschnitten: ' + F.rand + ' Punkte' : ''));
      const M = m.marken, eps = 0.5, drin = M.every(q => q.box.x0 >= m.fenster.x0 - eps && q.box.x1 <= m.fenster.x1 + eps && q.box.y0 >= m.fenster.y0 - eps && q.box.y1 <= m.fenster.y1 + eps);
      let ueber = 0; for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { const a = M[i].box, c = M[j].box; if (a.x0 < c.x1 - eps && c.x0 < a.x1 - eps && a.y0 < c.y1 - eps && c.y0 < a.y1 - eps) ueber++; }
      pruefe(M.length === 6 && drin && !ueber, wo + ': Sechs Beschriftungen liegen im Fenster, keine überdeckt eine andere (kleinste Schrift ' + z1(Math.min(...M.map(q => q.schrift))) + ' Punkte hoch)' + (ueber ? ', überdeckt: ' + ueber : '') + (drin ? '' : ', außerhalb: ' + M.filter(q => !(q.box.x0 >= m.fenster.x0 - eps && q.box.x1 <= m.fenster.x1 + eps && q.box.y0 >= m.fenster.y0 - eps && q.box.y1 <= m.fenster.y1 + eps)).map(q => q.teil).join(', ')));
      pruefe(M.every(q => q.weg <= 1.5 && q.auf), wo + ': Jeder Punkt einer Beschriftung sitzt auf seinem Körperteil (größte Abweichung ' + z1(Math.max(...M.map(q => q.weg))) + ' Punkte)' + (M.every(q => q.auf) ? '' : ', neben der Figur: ' + M.filter(q => !q.auf).map(q => q.teil).join(', ')));
      if (arg.bilder) await p.screenshot({ path: path.join(arg.bilder, look + '-' + gn.toLowerCase().replace(/ /g, '-') + '.png') });
      await p.k.close();
    }

    if (arg.teil === 'groessen') continue;
    console.log('--- ' + name + ': Verletzungen, Rüstung, Farbe, Bewegung (Full HD)');
    const p = await oeffne({ w: 1920, h: 1080 });
    await p.evaluate(() => setAnim(1));
    const ohne = await p.evaluate(a => FG.messe(a), ANKER);
    // Verletzungen
    await p.evaluate(w => FG.stelle(w, null), WUND); await p.waitForTimeout(200);
    let m = await p.evaluate(a => FG.messe(a), ANKER);
    const marke = t => m.marken.find(q => q.teil === t), wundFarben = Object.keys(WUND).map(t => rgbAus(marke(t).punkt));
    for (const teil in WUND) { const soll = rgbAus(marke(teil).punkt), ist = m.teile[teil].farbe;
      pruefe(ist && tonAbstand(ist, soll) <= 12 && marke(teil).klasse === 'co ' + WUND[teil].sev.toLowerCase(), name + ': ' + teil + ' (' + WUND[teil].sev + ') steht in der Farbe seiner Schwere: Figur rgb(' + (ist || []).join(',') + '), Punkt der Beschriftung ' + marke(teil).punkt + ', Farbton ' + Math.round(ist ? tonAbstand(ist, soll) : 999) + ' Grad auseinander'); }
    const fuss = m.fuesse['Right leg'], fussHeil = m.fuesse['Left leg'], rot = rgbAus(marke('Right leg').punkt);
    pruefe(fuss.farbe && fuss.deck > 0.05 && tonAbstand(fuss.farbe, rot) <= 12 && fussHeil.farbe && tonAbstand(fussHeil.farbe, rot) > 25,
      name + ': Das schwer verletzte Bein bleibt bis zum Fuß in seiner Farbe, das Licht des Sockels verwäscht sie nicht (Fuß rgb(' + (fuss.farbe || []).join(',') + '), Farbton ' + Math.round(fuss.farbe ? tonAbstand(fuss.farbe, rot) : 999) + ' Grad neben dem Punkt der Beschriftung; der andere Fuß rgb(' + (fussHeil.farbe || []).join(',') + '))');
    const heil = ['Torso', 'Right arm', 'Left leg'];
    pruefe(heil.every(t => m.teile[t].farbe && wundFarben.every(wf => tonAbstand(m.teile[t].farbe, wf) > 25) && tonAbstand(m.teile[t].farbe, ohne.teile[t].farbe) <= 4),
      name + ': Die unverletzten Körperteile behalten ihre Farbe (' + heil.map(t => 'rgb(' + m.teile[t].farbe.join(',') + ')').join(', ') + ')');
    pruefe(m.puls && m.puls.n > 300 && m.puls.auf['Right leg'] && Object.keys(ANKER).filter(t => m.puls.auf[t]).join() === 'Right leg',
      name + ': Das schwer verletzte Bein liegt als eigenes Bild über der Figur, sonst kein Körperteil (' + (m.puls ? m.puls.n : 0) + ' Punkte)');
    pruefe(m.pulsAnim[0] === 'blinkSoft' && m.pulsAnim[1] === '1s', name + ': In „Dezent“ blinkt es einmal je Sekunde (' + m.pulsAnim.slice(0, 2).join(', ') + ')');
    await p.evaluate(() => setAnim(0)); const stufen = new Set();
    for (let i = 0; i < 14; i++) { stufen.add(await p.evaluate(() => document.getElementById('dollPuls').style.opacity || '1')); await p.waitForTimeout(100); }
    m = await p.evaluate(a => FG.messe(a), ANKER);
    pruefe(stufen.size === 2 && m.pulsAnim[0] === 'none', name + ': In „Aus“ blinkt es ohne Animation, im Takt der Seite (Deckkraft ' + [...stufen].sort().join(' und ') + ')');
    await p.evaluate(() => { setAnim(1); FG.stelle({}, null); }); await p.waitForTimeout(200);
    m = await p.evaluate(a => FG.messe(a), ANKER);
    pruefe(!m.puls && m.marken.every(q => q.klasse === 'co ok'), name + ': Ohne Verletzung ist das Bild darüber wieder leer, alle Beschriftungen stehen auf OK');
    // Rüstung
    await p.evaluate(() => FG.stelle({}, 'torso')); await p.waitForTimeout(200);
    m = await p.evaluate(a => FG.messe(a), ANKER);
    const vt = m.teile.Torso.deck / ohne.teile.Torso.deck, vb = m.teile['Left leg'].deck / ohne.teile['Left leg'].deck;
    pruefe(vt > 0.3 && vt < 0.65 && vb > 0.97 && vb < 1.03 && marke('Torso').text === 'OK' && /gepanzert/.test(ohne.marken.find(q => q.teil === 'Torso').text),
      name + ': Ohne Torso-Rüstung ist der Torso matter (' + Math.round(vt * 100) + ' % der Deckkraft), das Bein bleibt (' + Math.round(vb * 100) + ' %), die Beschriftung nennt ihn nicht mehr gepanzert');
    await p.evaluate(() => FG.stelle({}, null)); await p.waitForTimeout(150);
    // Farbe
    if (look === 'klassik') {
      const soll = hexAus('#ff86dc'), thema = await p.evaluate(() => CFG.theme);
      await p.evaluate(() => { CFG.theme = 'magenta'; applyTheme(); FG.stelle({}, null); }); await p.waitForTimeout(200);
      m = await p.evaluate(a => FG.messe(a), ANKER);
      pruefe(m.thema === '#ff86dc' && Object.keys(ANKER).every(t => tonAbstand(m.teile[t].farbe, soll) <= 12) && m.marken.every(q => tonAbstand(rgbAus(q.punkt), soll) <= 2),
        name + ': Farbschema Magenta färbt die Figur um (Torso rgb(' + m.teile.Torso.farbe.join(',') + ')), die Punkte der Beschriftungen folgen (' + m.marken[0].punkt + ')');
      await p.evaluate(v => { CFG.theme = v; applyTheme(); FG.stelle({}, null); }, thema); await p.waitForTimeout(200);
      m = await p.evaluate(a => FG.messe(a), ANKER);
      pruefe(tonAbstand(m.teile.Torso.farbe, ohne.teile.Torso.farbe) <= 2, name + ': Zurück auf die vorige Farbe steht die Figur wieder wie zuvor');
    } else {
      pruefe(tonAbstand(ohne.teile.Torso.farbe, hexAus('#86BFC1')) <= 14, name + ': Die Figur steht in der Farbe des Leitstands (Torso rgb(' + ohne.teile.Torso.farbe.join(',') + '))');
    }
    // Bewegung
    for (const [st, sn] of [[0, 'Aus'], [1, 'Dezent']]) {
      await p.evaluate(s => setAnim(s), st); await p.waitForTimeout(200);
      const a = await p.evaluate(() => FG.abbild()); await p.waitForTimeout(1300); const c = await p.evaluate(() => FG.abbild());
      pruefe(a === c, name + ': In „' + sn + '“ steht das Bild still');
    }
    await p.evaluate(() => { bremseBis = 0; zaeh = 0; setAnim(2); }); await p.waitForTimeout(300);   // die Bremse der Schleife lösen: Ohne Grafikkarte kommen die Bilder nicht immer nach
    const lauf = new Set(); for (let i = 0; i < 7; i++) { lauf.add(await p.evaluate(() => FG.abbild())); await p.waitForTimeout(500); }
    pruefe(lauf.size >= 3, name + ': In „Voll“ bewegt sich das Bild (' + lauf.size + ' verschiedene Bilder in drei Sekunden)');
    const baender = []; for (const lage of [0.2, 0.5, 0.8]) baender.push(await p.evaluate(l => FG.band(l), lage));
    pruefe(baender.every(q => q.anders > 500 && q.dunkler === 0 && q.hoch > 0.02 && q.hoch <= 0.24),
      name + ': Das Lichtband hellt nur auf, und nur in einem Streifen (an drei Stellen ' + baender.map(q => Math.round(q.hoch * 100) + ' %').join(', ') + ' der Figurhöhe' + (baender.some(q => q.dunkler) ? ', dunkler geworden: ' + baender.map(q => q.dunkler).join(' ') : '') + ')');
    const oben = await p.evaluate(() => FG.band(1.2));
    pruefe(oben.anders === 0, name + ': Ist das Band über dem Scheitel, steht das unveränderte Bild (Pause vor dem nächsten Durchgang)');
    const ms = await p.evaluate(() => FG.kosten(200));
    pruefe(ms < 4, name + ': Ein Bild in „Voll“ kostet ' + z2(ms) + ' ms (Full HD, ohne Grafikkarte; gemalt wird zwanzigmal je Sekunde)');
    // anderes Fensterformat
    await p.evaluate(() => setAnim(1)); await p.setViewportSize({ width: 1500, height: 900 }); await p.waitForTimeout(700);
    m = await p.evaluate(a => FG.messe(a), ANKER);
    pruefe(Math.abs(m.bild[0] - m.feld[0]) <= 1 && Math.abs(m.bild[1] - m.feld[1]) <= 1 && m.F.rand === 0 && m.F.n > 2000 && m.marken.every(q => q.weg <= 1.5 && q.auf) && (m.bild[0] !== ohne.bild[0] || m.bild[1] !== ohne.bild[1]),
      name + ': Nach dem Ändern der Fenstergröße (1500 × 900) ist neu gemessen und gemalt: ' + m.bild.join(' × ') + ' statt ' + ohne.bild.join(' × ') + ' Punkte, die Beschriftungen sitzen');
    pruefe(!p.fehler.length, name + ': keine Fehler der Seite' + (p.fehler.length ? ': ' + p.fehler[0] : ''));
    await p.k.close();
    // „Bewegung reduzieren“ des Betriebssystems
    const r = await oeffne({ w: 1920, h: 1080, ruhig: true });
    await r.evaluate(() => setAnim(2)); await r.waitForTimeout(300);
    const a = await r.evaluate(() => FG.abbild()); await r.waitForTimeout(1300); const c = await r.evaluate(() => FG.abbild()), an = await r.evaluate(() => AN);
    pruefe(an === 0 && a === c && !r.fehler.length, name + ': Mit „Bewegung reduzieren“ bleibt auch „Voll“ still (Stufe ' + an + ')');
    await r.k.close();
    // 4K: Kosten je Bild
    const g = await oeffne({ w: 3840, h: 2160 }); await g.evaluate(() => setAnim(2)); await g.waitForTimeout(300);
    const ms4 = await g.evaluate(() => FG.kosten(100));
    pruefe(ms4 < 12, name + ': Ein Bild in „Voll“ kostet in 4K ' + z2(ms4) + ' ms (ohne Grafikkarte)');
    await g.k.close();
  }

  /* ------------------------------------------------------------ Typ-79-C */
  if (!arg.nur || arg.nur === 'typ79') {
    const ALLE = Object.fromEntries(Object.keys(ANKER).map(t => [t, { sev: 'Severe', tier: 3 }]));
    for (const [gn, w, h] of [['quer', 1920, 1080], ['hochkant', 1080, 1920]]) {
      console.log('--- Typ-79-C, ' + gn);
      const p = await seite('/typ79c', { w, h, vorher: () => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; } });
      await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
      await p.addScriptTag({ content: HELFER_79 });
      const name = 'Typ-79-C ' + gn, vorher = await p.evaluate(() => { FG.t = TYP79.engine.zeit; FG.zeige(); return { ruhig: !!TYP79.regie.E.ruhig, wund: TYP79.W.glog.verletzt }; });
      pruefe(!vorher.ruhig, name + ': Im Profil ist „Bewegung reduzieren“ aus (Voraussetzung der Prüfung)');
      // ohne Verletzung: kein Rot, kein Gelb der Figur; mit sechs schweren Verletzungen ist die ganze Figur rot und zeigt ihren Platz
      const heil = await p.evaluate(() => { FG.bis(2); return FG.lies({}); });
      pruefe(heil.alles.n > 3000 && heil.rot.n === 0, name + ': Das Blatt „Körper“ ist gemalt, ohne Verletzung steht nichts in Rot (' + heil.alles.n + ' leuchtende Punkte)');
      const rot = await p.evaluate(a => { FG.bis(2); return FG.lies(a); }, ALLE), F = rot.rot, fh = F.y1 - F.y0 + 1, fb = F.x1 - F.x0 + 1, sk = rot.sk;
      pruefe(F.n > 3000 && F.x0 > 4 && F.y0 >= 30 * sk && F.y1 <= rot.feld.h - 20 * sk && fh / rot.feld.h >= 0.6 && fb / fh > 0.25 && fb / fh < 0.45,
        name + ': Die Figur steht ganz im Feld, unter der Beschriftung und über der Fußzeile: ' + Math.round(fb) + ' × ' + Math.round(fh) + ' Punkte, ' + Math.round(fh / rot.feld.h * 100) + ' % der Feldhöhe');
      // ein schwer verletztes Bein: Rot nur dort, und es leuchtet im Takt auf
      const BEIN = { 'Right leg': { sev: 'Severe', tier: 3 }, 'Left arm': { sev: 'Moderate', tier: 2 } };
      const an = await p.evaluate(a => { FG.bis(2); return FG.lies(a); }, BEIN), aus = await p.evaluate(a => { FG.bis(7); return FG.lies(a); }, BEIN);
      pruefe(an.rot.n > 300 && an.rot.y0 > F.y0 + fh * 0.4 && an.rot.x1 < F.x0 + fb * 0.62 && an.gelb.n > heil.gelb.n + 200,
        name + ': Schwer verletztes rechtes Bein steht in Rot (' + an.rot.n + ' Punkte, unten links im Bild), der mittel verletzte linke Arm in Gelb');
      pruefe(an.rot.summe > aus.rot.summe * 1.08 && aus.rot.n > 300, name + ': Das Rot leuchtet einmal je Sekunde auf (heller in der ersten halben Sekunde: ' + Math.round(an.rot.summe / aus.rot.summe * 100) + ' %)');
      // Lichtband
      const u = await p.evaluate(() => { FG.bis(2); FG.lies({}); FG.merke(); FG.bild(20); return FG.anders(); }), luft = 3;   // der Rahmen der roten Figur, dazu drei Punkte für ihre matten Ränder
      pruefe(u.n > 200 && u.x0 >= F.x0 - luft && u.x1 <= F.x1 + luft && u.y0 >= F.y0 - luft && u.y1 <= F.y1 + luft,
        name + ': Das Lichtband bewegt die Figur, und nur sie (nach zwei Sekunden sind ' + u.n + ' Punkte anders, im Rahmen ' + u.x0 + ' bis ' + u.x1 + ' und ' + u.y0 + ' bis ' + u.y1 + '; die Figur steht in ' + F.x0 + ' bis ' + F.x1 + ' und ' + F.y0 + ' bis ' + F.y1 + ')');
      // Bewegung reduzieren
      await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => FG.bild(4));
      const r1 = await p.evaluate(a => { FG.bis(2); return FG.lies(a); }, BEIN), r2 = await p.evaluate(a => { FG.bis(7); return FG.lies(a); }, BEIN), r3 = await p.evaluate(a => { FG.bild(23); return FG.lies(a); }, BEIN);
      pruefe(r1.pruef === r2.pruef && r2.pruef === r3.pruef && r1.rot.n > 300, name + ': Mit „Bewegung reduzieren“ steht das Bild still, das Rot leuchtet dauernd');
      await p.evaluate(v => { TYP79.W.glog.verletzt = v.wund; TYP79.DEMO.rakFest = null; }, vorher);
      pruefe(!p.fehler.length, name + ': keine Fehler der Seite' + (p.fehler.length ? ': ' + p.fehler[0] : ''));
      await p.k.close();
    }
  }
  await b.close();
  console.log(punkte + ' Punkte, ' + (schlecht ? schlecht + ' FEHLER' : 'alles in Ordnung'));
  process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
