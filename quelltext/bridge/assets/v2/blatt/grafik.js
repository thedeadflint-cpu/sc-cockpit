/* Grafiken der Blätter: Listen und Tafeln, Kampf, Scan, Arbeit (Bergbau, Bergung), Tanks, Körper und Gerät (Interdiction, EMP).
   Das Gerät ruft sie mit seinem Zeichner, seinem Feld und seiner Palette auf. Die Blätter „Lage“ (Flug) und „Bahn“ (Quantum)
   zeichnet das Gerät selbst (typ/c.js). Das Schiff steht dort fest in einem eigenen Fenster, darum zeigt es keine Grafik hier
   ein zweites Mal: Kampf und Turm zeigen den Raketenwarner, Scan ein Dreieck als eigene Position, Bergbau und Bergung den Strahlkopf.
   Ein Aufruf bekommt: c (Canvas), Z (Zeichner), R (Feld {x, y, w, h}), P (Palette), W (Werte), t (Zeit in s), blink (1 Hz),
   def (das Blatt oder die Tafel), S (Zustand: Seite der Liste), L (Inhalt der Liste), fl (ist die berührbare Stelle gedrückt?).
   Palette: weiss, hell, klar, mittel, matt, dunkel, fein (Linien von hell nach dunkel), flaeche und tinte (inverse Felder),
   warn, rot, warnTinte, rotTinte, font und gewicht (Schrift der Daten), titel (Schrift der Überschriften), sk (Maßstab der Schrift).
   Was das Spiel nicht meldet, zeigt keine der Grafiken: Schemata sind als „Schema“ beschriftet. */
import { klemme } from '../kern/engine.js';
import { U, UF, G, NF0, NF1, zahl, sauber, dauer, strecke } from '../kern/zeichner.js';
import { schiffsForm } from '../kern/draht.js';
import { standVon } from '../kern/spur.js';
import { STATUS_TEXT, DATEN, LAMPEN, QT_WORT, datenAlt } from '../daten/modell.js';
import { INJ, sitzText, raketenAbWerk, ohneLog } from './blaetter.js';

const D = Math.PI / 180;
export const st = (P, px, o) => Object.assign({ f: P.font, px: px * P.sk, gewicht: P.gewicht }, o);
export const tt = (P, px, o) => Object.assign({ f: P.titel || 'film', px: px * P.sk, gewicht: P.titelGewicht || 400 }, o);
const gross = s => sauber(s).toUpperCase();
const farbeArt = (P, art, sonst) => art === 'rot' ? P.rot : art === 'warn' ? P.warn : art === 'matt' ? P.matt : art === 'hell' ? P.weiss : sonst;
export const stand = (P, v) => !zahl(v) ? P.matt : v < 35 ? P.rot : v < 60 ? P.warn : P.hell;
const pz = v => zahl(v) ? Math.round(v) + ' %' : '--';
const ganz = v => zahl(v) ? NF0.format(v) : '--';
const knapp = v => !zahl(v) ? '--' : v < 100 ? NF1.format(v) : NF0.format(v);   // kleine Werte mit einer Nachkommastelle

// Text nach gemessener Breite umbrechen, höchstens n Zeilen
export function umbruch(Z, text, max, o, n = 3) {
  const aus = []; let z = '';
  for (const w of String(text == null ? '' : text).split(' ')) { const p = z ? z + ' ' + w : w; if (z && Z.breite(p, o) > max) { aus.push(z); z = w; } else z = p; }
  if (z) aus.push(z);
  if (aus.length > n) { aus[n - 1] = Z.kurz(aus.slice(n - 1).join(' '), max, o); aus.length = n; }
  return aus;
}
// Feld in zwei Teile: breit nebeneinander, hoch übereinander
const teile = (R, anteil = 0.5, hoch = 0.5) => R.w >= R.h * 1.25
  ? [{ x: R.x, y: R.y, w: Math.round(R.w * anteil), h: R.h }, { x: R.x + Math.round(R.w * anteil), y: R.y, w: R.w - Math.round(R.w * anteil), h: R.h }]
  : [{ x: R.x, y: R.y, w: R.w, h: Math.round(R.h * hoch) }, { x: R.x, y: R.y + Math.round(R.h * hoch), w: R.w, h: R.h - Math.round(R.h * hoch) }];
// Beschriftung oben links im Feld: kleine Zeile, darunter eine hellere
function marke(k, A, oben, unten, farbe) {
  const { Z, P } = k, sk = P.sk;
  Z.text(A.x + 14 * sk, A.y + 20 * sk, oben, st(P, 10, { farbe: P.mittel, sperr: 1.4, max: A.w - 28 * sk }));
  if (unten) Z.text(A.x + 14 * sk, A.y + 34 * sk, unten, st(P, 11, { farbe: farbe || P.klar, sperr: 0.8, max: A.w - 28 * sk }));
}
const schema = (k, A, text) => k.Z.text(A.x + A.w - 10 * k.P.sk, A.y + A.h - 9 * k.P.sk, text || G('Schema'), st(k.P, 9, { farbe: k.P.matt, aus: 'r', sperr: 0.8, max: A.w - 20 }));
// Zeile aus Name, Führungspunkten und Wert
function paar(k, x, y, w, name, wert, farbe, px = 11.5) {
  const { Z, P } = k, s = st(P, px, { sperr: 1 }), bw = Z.text(x + w, y, wert, { ...s, farbe: farbe || P.hell, aus: 'r', max: w * 0.6 }), bn = Z.text(x, y, name, { ...s, farbe: P.klar, max: w - bw - 14 });
  Z.punkte(x + bn + 6, x + w - bw - 6, y, P.matt, 5);
}
// Hinweise am unteren Rand eines Felds, umbrochen
function hinweise(k, A, texte, farbe) {
  const { Z, P } = k, sk = P.sk, s = st(P, 10, { sperr: 0.4 }), zeilen = texte.flatMap(t => umbruch(Z, gross(t), A.w - 24 * sk, s, 3)); let y = A.y + A.h - 10 * sk - (zeilen.length - 1) * 13 * sk;
  for (const z of zeilen) { Z.text(A.x + 12 * sk, y, z, { ...s, farbe: farbe || P.mittel }); y += 13 * sk; }
  return zeilen.length * 13 * sk + 12 * sk;
}

/* ---------------------------------------------------------------- Ruhebild: kein Spiel, kein Fahrzeug */
export function ruhebild(def, W) {
  if (def.hd || def.inv) return null;
  if (!W.ok) { const s = W.status === 'connected' ? (W.spiel === 'LOADING' ? ['Laden', 'Das Spiel lädt.'] : W.spiel === 'FRONT_END' ? ['Hauptmenü', 'Sobald du im Universum bist, geht es los.'] : ['Warte auf Daten', 'Gerade kommen keine Daten.']) : STATUS_TEXT[W.status] || STATUS_TEXT.starting; return [s[0], s[1]]; }
  if (def.fz && W.zuFuss) return ['Kein Fahrzeug', 'Diese Seite braucht ein Schiff oder Fahrzeug.'];
  return null;
}
export function ruhe(k, info) {
  const { Z, P, R, t } = k, sk = P.sk, cx = R.x + R.w / 2, cy = R.y + R.h / 2, s = st(P, 11.5, { sperr: 1 });
  Z.ecken(cx - 150 * sk, cy - 54 * sk, 300 * sk, 108 * sk, 14 * sk, P.matt, 1);
  Z.text(cx, cy - 12 * sk, G(info[0]), tt(P, 15, { farbe: P.hell, aus: 'm', sperr: 3, max: 280 * sk }));
  umbruch(Z, gross(U(info[1])), Math.min(R.w - 40, 420 * sk), s, 3).forEach((z, i) => Z.text(cx, cy + (14 + i * 15) * sk, z, { ...s, farbe: P.mittel, aus: 'm' }));
  if (k.ruhig || t % 1 < 0.6) Z.flaeche(cx - 5 * sk, cy - 44 * sk, 10 * sk, 3 * sk, P.klar);
}

/* ---------------------------------------------------------------- Schiff, Schildring */
// Fertige Zeichnung des Schiffs (Kontur und Linien als Pfade), für Maße und Bereiche wiederverwendbar
const PFADE = new WeakMap();
/* schaden: was SCHADEN.bild() meldet (gemeinsam.js). Dann liegen unter den Linien des Schiffs, am Rumpf beschnitten, die sieben
   Anlagen in der Farbe ihrer Warnleuchte (Bereiche wie in der klassischen Ansicht: schematisch) und die geschätzte Trefferseite
   als Schraffur. Die Pfade entstehen je Zeichnung einmal: Die Spur erkennt denselben Pfad wieder und malt nur bei Änderung neu. */
function schadenLage(k, Zg, B, sb, blink) {
  const { c, P } = k, als = o => { const aus = {}; for (const key in o) aus[key] = new Path2D(o[key]); return aus; };
  if (!B.zonen) { B.zonen = als(RISS.zonen(Zg)); B.seiten = {}; }
  c.save(); c.clip(B.kontur); c.setLineDash([]); c.lineJoin = 'miter';
  if (sb.seiten.some(q => q.st)) {
    const S = B.seiten[sb.n] || (B.seiten[sb.n] = als(RISS.seiten(Zg, sb.n)));
    if (!B.schraff) { const mx = Zg.X(0), my = Zg.Y(0), r = Math.ceil(560 * Zg.s) + 8, p = B.schraff = new Path2D(); for (let i = -2 * r; i <= 2 * r; i += 6) { p.moveTo(mx + i - r, my + r); p.lineTo(mx + i + r, my - r); } }
    for (const q of sb.seiten) if (q.st) {
      const f = q.st === 2 ? P.rot : P.warn;
      c.save(); c.clip(S[q.k]); c.globalAlpha = 0.16; c.fillStyle = f; c.fill(S[q.k]); c.globalAlpha = 0.85; c.strokeStyle = f; c.lineWidth = q.st === 2 ? 2.2 : 1.6; c.stroke(B.schraff); c.restore();
    }
  }
  for (const key of SCHADEN.ANLAGEN) {
    const a = sb.an[key], z = B.zonen[key], f = a.st === 2 ? P.rot : P.warn;
    if (a.st && (blink || !a.blink)) { c.globalAlpha = a.st === 2 ? 0.5 : 0.4; c.fillStyle = f; c.fill(z); c.globalAlpha = 1; }
    if (!a.st && a.aus) c.setLineDash([3, 3]);
    c.strokeStyle = a.st ? f : a.aus ? P.dunkel : P.matt; c.lineWidth = a.st ? 1.3 : 1; c.stroke(z); c.setLineDash([]);
  }
  c.restore();
}
export function schiffsBild(k, cx, cy, laenge, breit, kreis, farbe, innen, schaden, blink) {
  const { c, P, W } = k, Zg = RISS.zeichnung(schiffsForm(W.klasse), Math.round(cx), Math.round(cy), Math.round(laenge), Math.round(breit || laenge), Math.round(kreis || 0));
  let B = PFADE.get(Zg); if (!B) { B = { kontur: new Path2D(Zg.kontur), linien: new Path2D(Zg.linien) }; PFADE.set(Zg, B); }
  if (schaden) schadenLage(k, Zg, B, schaden, blink);
  c.lineJoin = 'round'; c.setLineDash([]);
  c.strokeStyle = innen || P.mittel; c.lineWidth = 1.1 * P.sk; c.stroke(B.linien);
  c.strokeStyle = farbe || P.hell; c.lineWidth = 1.4 * P.sk; c.stroke(B.kontur);
  return { Zg, B };
}
export function schildRing(k, cx, cy, r, dick) {
  const { Z, P, W } = k, S = W.schild; dick = dick || 5 * P.sk;
  if (!S.da) { Z.kreis(cx, cy, r, P.dunkel, 1, 0, Math.PI * 2, [3, 5]); return; }
  for (const [key, a0, a1] of S.bogen) {
    const v = S[key], a = zahl(v) ? v / 100 : 0, m = (a0 + a1) / 2, hb = (a1 - a0) / 2 * a;
    Z.kreis(cx, cy, r, P.matt, dick, (a0 - 90) * D, (a1 - 90) * D);
    if (a > 0) Z.kreis(cx, cy, r, stand(P, v), Math.max(1.5, dick - 2), (m - hb - 90) * D, (m + hb - 90) * D);
  }
}
// Strichkranz um ein Rundbild; mit Kurs dreht er sich, der Bug zeigt nach oben
function kranz(k, cx, cy, r, kurs) {
  const { c, P } = k, dreh = zahl(kurs) ? kurs : 0;
  c.lineWidth = 1; c.setLineDash([]);
  for (const hell of [0, 1]) { c.strokeStyle = hell ? P.hell : P.matt; c.beginPath(); for (let g = 0; g < 360; g += 5) { const haupt = g % 30 === 0; if ((haupt ? 1 : 0) !== hell) continue; const a = (g - dreh) * D, l = (haupt ? 8 : g % 10 === 0 ? 5 : 3) * P.sk, s = Math.sin(a), q = -Math.cos(a); c.moveTo(cx + r * s, cy + r * q); c.lineTo(cx + (r + l) * s, cy + (r + l) * q); } c.stroke(); }
}

/* ---------------------------------------------------------------- Listen und Tafeln
   Zeilen: {z: [links, rechts], u, ur (zweite Zeile links und rechts), art, an (leuchtet), klick oder a (antippbar),
   marke (ein Zeichen vor der Zeile, etwa „!“: So steht ein Zustand nicht allein in der Farbe)}.
   Die berührbaren Stellen liegen fest (listenFelder), die Liste malt ihre Zeilen genau dorthin.
   Eine Tafel ist eine Liste neben der Grafik (def.tafeln eines Blatts): Sie nennt mit reihen, wie viele Reihen sie zeigt,
   oder teilt sich mit den übrigen den Rest der Spalte. */
export function listenMass(def, R, P) {
  const sk = P.sk, raster = def.raster || 1, kopf = Math.round(23 * sk), fuss = Math.round(22 * sk);
  const zh = Math.round((def.th || (def.raster ? 28 : def.zh === 2 ? 38 : 22)) * sk), reihen = Math.max(1, Math.floor((R.h - kopf - fuss - 8) / zh));
  // Eine Liste aus Zeilen steht in einem breiten Feld in zwei Spalten: erst die linke von oben nach unten, dann die rechte
  const spalten = def.raster ? 1 : def.spalten || (R.w >= 760 * sk ? 2 : 1), lu = Math.round(28 * sk), w = R.w - 16;
  return { sk, raster, spalten, kopf, fuss, zh, reihen, n: reihen * raster * spalten, x: R.x + 8, y: R.y + kopf + 5, w, sw: w / raster, lu, zw: (w - (spalten - 1) * lu) / spalten };
}
// Welche Zeile der gezeigten Seite steht am festen Platz i? S ist der Zustand der Liste nach dem letzten Malen. -1: keine.
export const listenZeile = (S, i) => !S.je ? i : i % S.reihen < S.je ? Math.floor(i / S.reihen) * S.je + i % S.reihen : -1;
// Ort des Platzes i einer Liste aus Zeilen
const zeilenOrt = (M, i) => { const s = Math.floor(i / M.reihen); return { x: M.x + s * (M.zw + M.lu), y: M.y + (i % M.reihen) * M.zh, w: M.zw }; };
export function listenFelder(def, R, P) {
  const M = listenMass(def, R, P), F = [], bw = Math.round(48 * M.sk), by = R.y + R.h - M.fuss - 1;
  for (let i = 0; i < M.n; i++) { if (M.raster > 1) F.push({ id: 'z' + i, x: M.x + (i % M.raster) * M.sw, y: M.y + Math.floor(i / M.raster) * M.zh, w: M.sw - 4, h: M.zh - 4 }); else { const o = zeilenOrt(M, i); F.push({ id: 'z' + i, x: o.x, y: o.y, w: o.w, h: M.zh - 1 }); } }
  F.push({ id: 'seite-', x: R.x + R.w - 8 - 2 * bw - 6, y: by, w: bw, h: M.fuss - 1 }, { id: 'seite+', x: R.x + R.w - 8 - bw, y: by, w: bw, h: M.fuss - 1 });
  return F;
}
// Felder der Tafeln in ihrer Spalte, von oben nach unten
export function tafelFelder(tafeln, Sp, P, luecke = 6) {
  let rest = Sp.h - (tafeln.length - 1) * luecke, frei = 0;
  const hoch = tafeln.map(t => { if (!t.reihen) { frei++; return 0; } const M = listenMass(t, { x: 0, y: 0, w: Sp.w, h: 400 }, P), h = Math.min(rest, M.kopf + M.fuss + 8 + t.reihen * M.zh); rest -= h; return h; });
  let y = Sp.y; return tafeln.map((t, i) => { const h = hoch[i] || Math.floor(rest / frei), F = { x: Sp.x, y, w: Sp.w, h }; y += h + luecke; return F; });
}
function liste(k) {
  const { Z, R, P, S, L, def, fl } = k; if (!L) return;
  const M = listenMass(def, R, P), sk = M.sk, zeilen = L.zeilen || [], seiten = Math.max(1, Math.ceil(zeilen.length / M.n));
  S.n = M.n; S.seiten = seiten; S.ab = klemme(S.ab | 0, 0, seiten - 1);
  // Kopf
  const ky = R.y + Math.round(16 * sk), nb = L.neben ? Z.text(R.x + R.w - 10, ky, gross(L.neben), st(P, 10, { farbe: P.mittel, aus: 'r', sperr: 0.8, max: R.w * 0.58 })) : 0;
  Z.text(R.x + 10, ky, gross(L.kopf || ''), st(P, 11.5, { farbe: P.hell, sperr: 1.2, max: R.w - 34 - nb }));
  Z.linie(R.x + 8, R.y + M.kopf + 0.5, R.x + R.w - 8, R.y + M.kopf + 0.5, P.matt, 1);
  const zeigt = zeilen.slice(S.ab * M.n, S.ab * M.n + M.n), zwei = def.zh === 2;
  // Eine kurze Seite verteilt sich gleichmäßig auf die Spalten, statt die rechte leer zu lassen: je Zeilen stehen in jeder Spalte.
  // Die Regie liest aus S.reihen und S.je, welche Zeile an einer berührten Stelle steht (listenZeile).
  const je = M.spalten > 1 ? Math.min(M.reihen, Math.max(1, Math.ceil(zeigt.length / M.spalten))) : M.reihen;
  S.reihen = M.reihen; S.je = M.raster > 1 ? 0 : je;
  for (let s = 1; s < M.spalten && zeigt.length > je * s; s++) { const tx = M.x + s * (M.zw + M.lu) - M.lu / 2; Z.linie(tx, M.y, tx, M.y + je * M.zh - 3, P.dunkel, 1); }   // Trennlinie zwischen den Spalten
  if (!zeilen.length) { const s = st(P, 11.5, { sperr: 0.8 }), cy = R.y + R.h / 2; umbruch(Z, gross(L.leer || ''), Math.min(R.w - 60, 460 * sk), s, 4).forEach((z, i, a) => Z.text(R.x + R.w / 2, cy + (i - (a.length - 1) / 2) * 16 * sk, z, { ...s, farbe: P.mittel, aus: 'm' })); }
  zeigt.forEach((z, j) => {
    const i = S.je ? Math.floor(j / je) * M.reihen + j % je : j;   // i: der feste Platz, an dem die Zeile steht (listenFelder)
    const tipp = !!(z.klick || z.a), druck = tipp && fl && fl('z' + i), zl = z.z || [], farbe = farbeArt(P, z.art, P.klar);
    if (M.raster > 1) { // Kacheln
      const x = M.x + (i % M.raster) * M.sw, y = M.y + Math.floor(i / M.raster) * M.zh, w = M.sw - 4, h = M.zh - 4, hat2 = zl.length > 1, an = !!z.an, flach = h < 34 * sk;
      if (an) Z.flaeche(x, y, w, h, P.flaeche); else if (druck) Z.flaeche(x, y, w, h, P.fein);
      Z.kasten(x, y, w, h, druck ? P.weiss : an ? P.hell : tipp ? P.mittel : P.dunkel, druck ? 2 : 1);
      const tinte = an ? P.tinte : tipp ? (hat2 ? P.klar : P.hell) : P.matt, fett = an ? 0.5 : 0, wert = an ? P.tinte : tipp ? P.hell : P.matt;
      if (hat2 && flach) { // flache Kachel: Name links, Zustand rechts in einer Zeile
        const by = y + h / 2 + 4 * sk, rb = Z.text(x + w - 7 * sk, by, gross(zl[1]), st(P, 11, { farbe: wert, aus: 'r', sperr: 0.6, max: w * 0.45, fett }));
        Z.text(x + 7 * sk, by, gross(zl[0]), st(P, 10.5, { farbe: tinte, sperr: 0.6, max: w - rb - 20 * sk, fett }));
      } else if (hat2) { Z.text(x + 8 * sk, y + h * 0.4, gross(zl[0]), st(P, 11, { farbe: tinte, sperr: 1, max: w - 14 * sk, fett })); Z.text(x + 8 * sk, y + h * 0.4 + 17 * sk, gross(zl[1]), st(P, 13, { farbe: wert, sperr: 1, max: w - 14 * sk, fett })); }
      else Z.text(x + w / 2, y + h / 2 + 4 * sk, gross(zl[0] || ''), st(P, flach ? 11 : 12, { farbe: tinte, aus: 'm', sperr: flach ? 0.6 : 1, max: w - 8 * sk, fett }));
      return;
    }
    const { x, y, w } = zeilenOrt(M, i), h = M.zh - 1, by = y + (zwei ? Math.round(15.5 * sk) : Math.round(M.zh / 2 + 4 * sk)), ein = tipp || z.marke !== undefined ? 15 * sk : 3 * sk;
    if (druck) Z.flaeche(x, y, w, h, P.fein);
    if (zwei && i % M.reihen) Z.linie(x, y - 0.5, x + w, y - 0.5, P.dunkel, 1);
    if (tipp) Z.text(x + 3 * sk, by, '>', st(P, 12, { farbe: druck ? P.weiss : P.mittel }));
    else if (z.marke) Z.text(x + 3 * sk, by, z.marke, st(P, 12, { farbe: z.art ? farbe : P.mittel }));
    let rb = 0; const rechts = zl.length > 1 ? gross(zl[1]) : '';
    if (rechts) {
      if (z.an !== undefined) { const bw = Math.min(w * 0.42, Z.breite(rechts, st(P, 12, { sperr: 0.8 })) + 16 * sk), bh = Math.min(Math.round(18 * sk), h - 2); rb = bw; if (z.an) Z.invers(x + w - bw, y + 1, bw, bh, rechts, st(P, 12, { flaeche: P.flaeche, tinte: P.tinte, aus: 'm', sperr: 0.8 })); else { Z.kasten(x + w - bw, y + 1, bw, bh, P.matt, 1); Z.text(x + w - bw / 2, by, rechts, st(P, 12, { farbe: P.mittel, aus: 'm', sperr: 0.8, max: bw - 6 })); } }
      else rb = Z.text(x + w - 4 * sk, by, rechts, st(P, 12, { farbe: z.art ? farbe : P.hell, aus: 'r', sperr: 0.6, max: w * (zwei ? 0.45 : 0.62) }));
    }
    const lb = Z.text(x + ein, by, gross(zl[0] || ''), st(P, 12, { farbe: zwei ? (z.art ? farbe : P.hell) : farbe, sperr: 0.8, max: w - ein - rb - 16 * sk }));
    if (!zwei && rechts) Z.punkte(x + ein + lb + 6, x + w - rb - 8 * sk, by, P.matt, 5);
    if (z.u || z.ur) {
      const uy = y + Math.round((zwei ? 31 : 15.5) * sk), ub = z.ur ? Z.text(x + w - 4 * sk, uy, gross(z.ur), st(P, 10.5, { farbe: P.mittel, aus: 'r', sperr: 0.4, max: w * 0.5 })) : 0;
      if (z.u && zwei) Z.text(x + ein, uy, gross(z.u), st(P, 10.5, { farbe: z.art === 'warn' && !z.z[1] ? P.warn : P.mittel, sperr: 0.4, max: w - ein - ub - 14 * sk }));
    }
  });
  // Fuß: Hinweis links, Seiten rechts
  const fy = R.y + R.h - Math.round(8 * sk), bw = Math.round(48 * sk), bx = R.x + R.w - 8 - 2 * bw - 6, by = R.y + R.h - M.fuss - 1, bh = M.fuss - 1;
  Z.linie(R.x + 8, by - 2.5, R.x + R.w - 8, by - 2.5, P.dunkel, 1);
  if (seiten > 1) {
    for (const [id, x, zeichen] of [['seite-', bx, '<'], ['seite+', bx + bw + 6, '>']]) { const d = fl && fl(id); if (d) Z.flaeche(x, by, bw, bh, P.fein); Z.kasten(x, by, bw, bh, d ? P.weiss : P.mittel, 1); Z.text(x + bw / 2, fy, zeichen, st(P, 13, { farbe: P.hell, aus: 'm' })); }
    Z.text(bx - 10 * sk, fy, U('SEITE') + ' ' + (S.ab + 1) + '/' + seiten, st(P, 10.5, { farbe: P.klar, aus: 'r', sperr: 1 }));
  }
  if (L.fuss) { // passt der Hinweis nicht in eine Zeile, bricht er in zwei um, statt unlesbar klein zu werden
    const s = st(P, 10, { farbe: farbeArt(P, L.fussArt, P.mittel), sperr: 0.4 }), max = (seiten > 1 ? bx - 96 * sk : R.x + R.w - 10) - R.x - 10, text = gross(L.fuss);
    if (Z.breite(text, s) <= max * 1.1) Z.text(R.x + 10, fy, text, { ...s, max });
    else { const s2 = { ...s, px: s.px * 0.95 }; umbruch(Z, text, max, s2, 2).forEach((z, i) => Z.text(R.x + 10, fy + (i * 11 - 5.5) * sk, z, { ...s2, max })); }
  }
}

/* ---------------------------------------------------------------- Kampf und Turm auf einem Schirm: links der Raketenwarner und die Täuschkörper,
   rechts die Bordwaffen als Tabelle und darunter die Raketen ab Werk.
   Live meldet das Spiel je Waffe nur den Namen, ob sie Strom hat, bereit ist und zum Waffensatz gehört. Alpha, DPS, Dauer-DPS,
   Reichweite, Projektiltempo, Kadenz und Schadensart stehen in der Waffentabelle der Spieldaten und gelten ab Werk:
   Umbauten am eigenen Schiff kennt das Dashboard nicht. Kennt die Tabelle eine Waffe nicht, stehen dort Striche. */
// Eigene Position als kleines Dreieck, der Bug zeigt nach oben
function eigenMarke(k, cx, cy, g, farbe) {
  const { c, P } = k; c.strokeStyle = farbe || P.hell; c.lineWidth = 1.4 * P.sk; c.setLineDash([]); c.lineJoin = 'miter';
  c.beginPath(); c.moveTo(cx, cy - g); c.lineTo(cx + g * 0.72, cy + g * 0.8); c.lineTo(cx, cy + g * 0.36); c.lineTo(cx - g * 0.72, cy + g * 0.8); c.closePath(); c.stroke();
}
/* Raketenwarner: Rundbild mit Kursring. Das Spiel meldet nur, ob eine Rakete erfasst hat oder anfliegt, keine Richtung und
   keine Entfernung. Darum färbt sich das ganze Rundbild, eine Peilung zeigt es nicht (Schema).
   Ruhe: Der Suchstrahl läuft um. Erfasst: Strahl und Ringe gelb. Im Anflug: Rote Ringe laufen auf die eigene Position zu,
   jede Sekunde einer. Ohne Bewegung stehen die Ringe still, der Strahl fehlt. */
export function warner(k, cx, cy, r, m) {
  const { c, Z, P, W, t } = k, sk = P.sk, farbe = m === 2 ? P.rot : m === 1 ? P.warn : P.mittel;
  c.strokeStyle = P.dunkel; c.lineWidth = 1; c.setLineDash([]); c.beginPath(); // Speichen alle 30 Grad
  for (let g = 30; g < 360; g += 30) { if (g % 90 === 0) continue; const s = Math.sin(g * D), q = -Math.cos(g * D); c.moveTo(cx + r / 3 * s, cy + r / 3 * q); c.lineTo(cx + r * s, cy + r * q); }
  c.stroke();
  Z.linie(cx - r, cy, cx + r, cy, P.matt, 1); Z.linie(cx, cy - r, cx, cy + r, P.matt, 1);
  if (m === 2 && !k.ruhig) for (const versatz of [0, 0.5]) { const u = (t / 2 + versatz) % 1; Z.kreis(cx, cy, r * (1 - u * 0.84), P.rot, (u < 0.5 ? 1.2 : 2) * sk); }
  else for (const f of [1 / 3, 2 / 3]) Z.kreis(cx, cy, r * f, m ? farbe : P.matt, 1, 0, Math.PI * 2, [2, 4]);
  if (m < 2 && !k.ruhig) { // Suchstrahl mit Nachleuchten
    const a0 = (t * 40) % 360; c.strokeStyle = m ? P.warn : P.klar;
    for (let i = 0; i < 9; i++) { const a = (a0 - i * 3.2) * D; c.globalAlpha = (1 - i / 9) ** 1.6; c.lineWidth = i === 0 ? 1.6 : 1; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + r * Math.sin(a), cy - r * Math.cos(a)); c.stroke(); }
    c.globalAlpha = 1;
  }
  Z.kreis(cx, cy, r, farbe, m ? 2 * sk : 1); kranz(k, cx, cy, r + 3 * sk, W.kurs);
  c.fillStyle = '#000'; c.beginPath(); c.arc(cx, cy, r * 0.1, 0, 6.2832); c.fill();
  eigenMarke(k, cx, cy, 9 * sk, m ? farbe : P.hell);
}
/* Feuerkraft nach Entfernung: ein Stufenbild aus den Werkswerten. Bis zu ihrer Reichweite zählt eine Waffe mit ihrem DPS mit,
   dahinter fällt sie weg. Die gestrichelte Linie zeigt dasselbe für den Dauer-DPS. Rechts stehen die Waffen nach Reichweite, mit
   der Flugzeit des Geschosses bis dorthin (Reichweite durch Geschosstempo). y = Grundlinie der Überschrift, h = Platz darunter. */
function feuerkraft(k, x, y, w, h, L) {
  const { c, Z, P } = k, sk = P.sk, M = new Map();
  for (const q of L) {
    const wk = q.werk; if (!wk || !zahl(wk.rng) || !(wk.rng > 0) || !zahl(wk.dps)) continue;
    let g = M.get(q.name); if (!g) M.set(q.name, g = { name: q.name, n: 0, dps: 0, dauer: 0, rng: wk.rng, tempo: wk.tempo });
    g.n++; g.dps += wk.dps; g.dauer += zahl(wk.dauer) ? wk.dauer : 0;
  }
  const gr = [...M.values()].sort((a, b) => a.rng - b.rng), voll = gr.reduce((a, g) => a + g.dps, 0); if (!gr.length || !(voll > 0) || h < 110 * sk) return;
  const hh = Math.min(h, 300 * sk), ks = st(P, 9.5, { farbe: P.mittel, sperr: 0.8 }), ls = st(P, 11, { sperr: 0.4 });
  Z.text(x, y, G('Feuerkraft nach Entfernung'), st(P, 10.5, { farbe: P.mittel, sperr: 1.6, max: w * 0.6 })); Z.text(x + w, y, G('DPS ab Werk'), { ...ks, aus: 'r' });
  Z.linie(x, y + 6 * sk, x + w, y + 6 * sk, P.matt, 1);
  const lw = Math.min(250 * sk, w * 0.36), gx = x + 12 * sk, gw = w - lw - 40 * sk, oy = y + 24 * sk, uy = y + hh - 18 * sk, gh = uy - oy;
  const weit = gr[gr.length - 1].rng, roh = weit / 6, p10 = 10 ** Math.floor(Math.log10(roh)), sch = [1, 2, 2.5, 5, 10].find(f => f * p10 >= roh) * p10, xm = Math.ceil(weit * 1.03 / sch) * sch;
  const X = d => gx + d / xm * gw, Y = v => uy - v / voll * gh * 0.84;
  // Raster und Achsen
  for (let d = 0; d <= xm + 1e-6; d += sch) { const tx = X(d), letzte = d + sch > xm + 1e-6; if (d) Z.linie(tx, oy, tx, uy, P.fein, 1); Z.linie(tx, uy, tx, uy + 4 * sk, P.matt, 1); Z.text(tx, uy + 14 * sk, NF0.format(d) + (letzte ? ' M' : ''), { ...ks, aus: d ? (letzte ? 'r' : 'm') : 'l' }); }
  Z.linie(gx, oy, gx, uy, P.matt, 1); Z.linie(gx, uy, gx + gw, uy, P.matt, 1);
  // Stufen: von der vollen Feuerkraft fällt an jeder Reichweite der Anteil dieser Waffen weg
  const stufen = f => { let rest = gr.reduce((a, g) => a + g[f], 0); const pts = [[gx, Y(rest)]]; for (const g of gr) { pts.push([X(g.rng), Y(rest)]); rest = Math.max(0, rest - g[f]); pts.push([X(g.rng), Y(rest)]); } return pts; };
  const pd = stufen('dps'), pl = stufen('dauer'), zug = (pts, farbe, dicke, strich) => { for (let i = 1; i < pts.length; i++) Z.linie(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], farbe, dicke, strich); };
  c.save(); c.globalAlpha = 0.5; c.fillStyle = P.fein; c.beginPath(); c.moveTo(Z.gx(gx), Z.gy(uy)); for (const q of pd) c.lineTo(Z.gx(q[0]), Z.gy(q[1])); c.closePath(); c.fill(); c.restore();
  zug(pl, P.mittel, 1, [4, 3]); zug(pd, P.klar, 1.5 * sk);
  // Werte über den Stufen, an jeder Kante die Kennziffer der Waffen, die dort enden
  const kenn = (bx, by, n, an) => { Z.flaeche(bx - 7 * sk, by - 7 * sk, 14 * sk, 14 * sk, an ? P.flaeche : '#000'); if (!an) Z.kasten(bx - 7 * sk, by - 7 * sk, 14 * sk, 14 * sk, P.klar, 1); Z.text(bx, by + 4 * sk, String(n), st(P, 10, { farbe: an ? P.tinte : P.hell, aus: 'm', gewicht: 700, fett: an ? 0.4 : 0 })); };
  let rest = voll, vor = 0;
  gr.forEach((g, i) => {
    const x0 = X(vor), x1 = X(g.rng), nach = Math.max(0, rest - g.dps);
    if (x1 - x0 >= 44 * sk) Z.text((x0 + x1) / 2, Y(rest) - 6 * sk, ganz(rest), { ...ls, farbe: P.weiss, aus: 'm' });
    kenn(x1, (Y(rest) + Y(nach)) / 2, i + 1, false); rest = nach; vor = g.rng;
  });
  Z.text(gx + 6 * sk, oy + 9 * sk, 'DPS', { ...ks, farbe: P.klar });
  const bd = Z.breite(G('Dauer-DPS'), ks), sx = gx + gw - 6 * sk; Z.text(sx, oy + 9 * sk, G('Dauer-DPS'), { ...ks, aus: 'r' }); Z.linie(sx - bd - 28 * sk, oy + 6 * sk, sx - bd - 6 * sk, oy + 6 * sk, P.mittel, 1, [4, 3]);
  // Waffen nach Reichweite
  const lx = x + w - lw, zeil = 31 * sk, passt = Math.max(1, Math.floor((hh - 26 * sk) / zeil));
  gr.slice(0, passt).forEach((g, i) => {
    const ly = oy + 10 * sk + i * zeil; kenn(lx + 7 * sk, ly - 4 * sk, i + 1, true);
    Z.text(lx + 22 * sk, ly, (g.n > 1 ? g.n + '× ' : '') + gross(g.name), { ...ls, farbe: P.hell, max: lw - 22 * sk });
    Z.text(lx + 22 * sk, ly + 13 * sk, NF0.format(g.rng) + ' M · ' + ganz(g.dps) + ' DPS' + (zahl(g.tempo) && g.tempo > 0 ? ' · ' + G('Flugzeit') + ' ' + NF1.format(g.rng / g.tempo) + ' S' : ''), st(P, 9.5, { farbe: P.klar, sperr: 0.4, max: lw - 22 * sk }));
  });
  if (gr.length > passt) Z.text(lx + lw, oy + 10 * sk + (passt - 1) * zeil + 13 * sk, '+' + (gr.length - passt), { ...ks, aus: 'r' });
}
const LENK = { IR: 'IR Wärme', EM: 'EM Strahlung', CS: 'CS Querschnitt' };
const SPALTEN = [['Gr.', 30], ['Alpha', 52], ['DPS', 52], ['Dauer-DPS', 66], ['Reichw.', 62], ['Projektil', 72], ['Kadenz', 68], ['Art', 30], ['Status', 90]];
// Breite des linken Felds mit dem Raketenwarner: Die Tabelle rechts bekommt den Platz, den sie braucht
const kampfLinks = (R, P) => Math.round(klemme(R.w - 764 * P.sk, 250 * P.sk, 340 * P.sk));
function kampf(k) {
  const { c, Z, P, W, blink } = k, R = k.R, sk = P.sk, m = W.leuchten.misl;
  // k.oben: Platz für ein großes Warnbanner über den Tabellen. Sie rücken darunter zusammen, der Raketenwarner bleibt, wo er ist.
  const aw = kampfLinks(R, P), bo = k.oben || 0, A = { x: R.x, y: R.y, w: aw, h: R.h }, B = { x: R.x + aw, y: R.y + bo, w: R.w - aw, h: R.h - bo };
  Z.linie(B.x + 0.5, R.y + 8, B.x + 0.5, R.y + R.h - 8, P.dunkel, 1);
  // Raketenwarner: füllt das linke Feld über den Täuschkörpern, die Bedrohung steht als Kasten in seiner unteren Hälfte
  const ty = A.y + A.h - 84 * sk, oben = A.y + 46 * sk, frei = ty - 24 * sk - oben, r = Math.min(A.w / 2 - 30 * sk, frei / 2 - 14 * sk), cx = A.x + A.w / 2, cy = oben + frei / 2;
  warner(k, cx, cy, r, m);
  const still = !m && datenAlt();   // das Spiel schweigt seit über zehn Sekunden: „Keine Daten“ statt Entwarnung, wie im Fenster „Raketenabwehr“ von Klassik und Leitstand
  marke(k, A, G('Raketenwarner'), G(m === 2 ? 'Im Anflug' : m === 1 ? 'Erfasst' : still ? 'Keine Daten' : 'Keine Bedrohung'), m === 2 ? P.rot : m === 1 ? P.warn : still ? P.mittel : P.klar);
  const bw = Math.min(r * 1.5, 250 * sk), bx = cx - bw / 2, by = cy + r * 0.42, bm = cx;
  if (m) { c.fillStyle = '#000'; c.fillRect(bx - 3, by - 3, bw + 6, 20 * sk + 6); }
  if (m === 2) { if (blink) Z.invers(bx, by, bw, 20 * sk, G('Rakete im Anflug'), tt(P, 10.5, { flaeche: P.rot, tinte: P.rotTinte, aus: 'm', sperr: 2 })); else { Z.kasten(bx, by, bw, 20 * sk, P.rot, 2); Z.text(bm, by + 14 * sk, G('Rakete im Anflug'), tt(P, 10.5, { farbe: P.rot, aus: 'm', sperr: 2, max: bw - 10 })); } }
  else if (m === 1) { Z.kasten(bx, by, bw, 20 * sk, P.warn, 1); Z.text(bm, by + 14 * sk, G('Rakete erfasst uns'), tt(P, 10.5, { farbe: P.warn, aus: 'm', sperr: 2, max: bw - 10 })); }
  // Täuschkörper
  const tx0 = A.x + 14 * sk, tw = (A.w - 36 * sk) / 2;
  Z.text(tx0, ty - 8 * sk, G('Täuschkörper an Bord'), st(P, 10, { farbe: P.mittel, sperr: 1.6, max: A.w - 28 * sk }));
  [['Decoy', W.taeusch], ['Noise', W.stoer]].forEach(([n, v], i) => {
    const tx = tx0 + i * (tw + 8 * sk), leer = v === 0;
    Z.kasten(tx, ty, tw, 40 * sk, leer ? P.warn : P.matt, 1); Z.text(tx + 9 * sk, ty + 25 * sk, n.toUpperCase(), st(P, 11, { farbe: leer ? P.warn : P.mittel, sperr: 1.4 }));
    Z.text(tx + tw - 9 * sk, ty + 29 * sk, zahl(v) ? String(v) : '--', st(P, 24, { farbe: leer ? P.warn : zahl(v) ? P.hell : P.matt, aus: 'r' }));
  });
  schema(k, A, G('Schema') + ' · ' + G('Richtung unbekannt'));

  // Bordwaffen als Tabelle
  const x = B.x + 14 * sk, w = B.w - 28 * sk, L = W.waffen, zh = Math.round(19 * sk), bereit = L.filter(q => q.bereit).length, msl = raketenAbWerk(), mz = msl && msl.length ? Math.min(msl.length, 5) : 1;
  let y = B.y + 20 * sk;
  Z.text(x, y, G('Bordwaffen'), st(P, 10.5, { farbe: P.mittel, sperr: 1.6 }));
  Z.text(x + w, y, L.length ? bereit + ' / ' + L.length + ' ' + G('Bereit') : '', st(P, 10.5, { farbe: P.klar, aus: 'r', sperr: 1 }));
  Z.linie(x, y + 6 * sk, x + w, y + 6 * sk, P.matt, 1); y += 21 * sk;
  const nb = w - 12 * sk - SPALTEN.reduce((a, q) => a + q[1], 0) * sk, kante = []; let sx = x + 12 * sk + nb;   // nb: Breite der Spalte für den Namen
  for (const q of SPALTEN) { sx += q[1] * sk; kante.push(sx); }
  const ks = st(P, 9.5, { farbe: P.mittel, sperr: 0.8 }), rs = st(P, 11.5, { sperr: 0.5 }), zs = st(P, 11.5, { sperr: 0.3 });
  Z.text(x + 12 * sk, y, G('Waffe'), ks); SPALTEN.forEach((q, i) => Z.text(kante[i], y, G(q[0]), { ...ks, aus: 'r', max: q[1] * sk - 6 }));
  Z.linie(x, y + 5.5 * sk, x + w, y + 5.5 * sk, P.dunkel, 1); y += zh + 2 * sk;
  // Platz: unten stehen die Summe, die Raketen und der Hinweis
  const rakOben = B.y + B.h - 26 * sk - (mz * zh + 40 * sk), ende = rakOben - 40 * sk, platz = Math.max(1, Math.floor((ende - y) / zh) + 1), zeigt = L.length > platz ? L.slice(0, platz - 1) : L;
  for (const q of zeigt) {
    const wk = q.werk, wort = !q.an ? G('Ohne Strom') : q.bereit ? G('Bereit') : G('Nicht bereit'), farbe = !q.an ? P.matt : q.bereit ? P.hell : P.warn, zf = q.an ? P.klar : P.matt;
    if (q.imSatz) Z.flaeche(x, y - 8 * sk, 6 * sk, 6 * sk, farbe); else Z.kasten(x, y - 8 * sk, 6 * sk, 6 * sk, P.matt, 1);
    Z.text(x + 12 * sk, y, gross(q.name), { ...rs, farbe: q.an ? P.hell : P.matt, max: nb - 8 * sk });
    const zellen = [q.gr || '--', wk ? knapp(wk.alpha) : '--', wk ? ganz(wk.dps) : '--', wk ? ganz(wk.dauer) : '--', wk && zahl(wk.rng) ? NF0.format(wk.rng) + ' M' : '--', wk && zahl(wk.tempo) ? NF0.format(wk.tempo) + ' M/S' : '--', wk && zahl(wk.rpm) ? NF0.format(wk.rpm) + '/MIN' : '--', (wk && wk.art) || '--', wort];
    zellen.forEach((v, i) => Z.text(kante[i], y, v, { ...zs, farbe: i === zellen.length - 1 ? farbe : v === '--' ? P.matt : (i === 1 || i === 2) && q.an ? P.weiss : zf, aus: 'r', max: SPALTEN[i][1] * sk - 6 }));
    y += zh;
  }
  if (!L.length) { Z.text(x + 12 * sk, y, gross(U('Keine Bordwaffen gemeldet.')), st(P, 11, { farbe: P.matt, max: w })); y += zh; }
  else if (L.length > zeigt.length) { Z.text(x + 12 * sk, y, gross(UF('… und {0} weitere', L.length - zeigt.length)), st(P, 11, { farbe: P.mittel })); y += zh; }
  // Summe über die Waffen des Waffensatzes (meldet das Spiel keinen: über alle). Die Reichweite der Gruppe ist die kürzeste.
  const mit = L.filter(q => q.werk), satz = mit.filter(q => q.imSatz), Sm = satz.length ? satz : mit;
  if (Sm.length) {
    const sum = f => Sm.reduce((a, q) => a + (zahl(q.werk[f]) ? q.werk[f] : 0), 0), weit = Math.min(...Sm.map(q => zahl(q.werk.rng) ? q.werk.rng : Infinity));
    Z.linie(x, y - zh + 7.5 * sk, x + w, y - zh + 7.5 * sk, P.matt, 1); y += 6 * sk;
    Z.text(x + 12 * sk, y, G(satz.length ? 'Summe Waffensatz' : 'Summe aller Waffen'), { ...rs, farbe: P.klar, max: nb + SPALTEN[0][1] * sk - 8 * sk });
    [knapp(sum('alpha')), ganz(sum('dps')), ganz(sum('dauer')), isFinite(weit) ? NF0.format(weit) + ' M' : '--'].forEach((v, i) => Z.text(kante[i + 1], y, v, { ...zs, farbe: P.weiss, aus: 'r', max: SPALTEN[i + 1][1] * sk - 6, fett: 0.4 }));
    Z.text(x + w, y, Sm.length + ' ' + G(Sm.length === 1 ? 'Waffe' : 'Waffen'), { ...zs, farbe: P.klar, aus: 'r' });
    // Bleibt zwischen Tabelle und Raketen Platz, steht dort die Feuerkraft dieser Waffen nach Entfernung
    feuerkraft(k, x, y + 32 * sk, w, rakOben - 28 * sk - (y + 32 * sk), Sm);
  }
  // Raketen ab Werk: Größe, Schaden und Reichweite stehen unter den Spalten der Waffen, rechts die Lenkung
  let ry = rakOben; const modus = W.op === 'MISSILE';
  Z.text(x, ry, G('Raketen ab Werk'), st(P, 10.5, { farbe: P.mittel, sperr: 1.6 }));
  if (modus) Z.invers(x + w - 176 * sk, ry - 12 * sk, 176 * sk, 16 * sk, G('Raketenmodus aktiv'), st(P, 10, { flaeche: P.flaeche, tinte: P.tinte, aus: 'm', sperr: 1 }));
  else Z.text(x + w, ry, G('Lenkung'), { ...ks, aus: 'r' });
  Z.linie(x, ry + 6 * sk, x + w, ry + 6 * sk, P.matt, 1); ry += zh + 3 * sk;
  if (!msl || !msl.length) { Z.text(x + 12 * sk, ry, gross(U(!msl ? 'Für dieses Schiff liegen keine Daten vor.' : 'Dieses Schiff trägt ab Werk keine Raketen.')), st(P, 11, { farbe: P.matt, max: w - 12 * sk })); ry += zh; }
  else for (const q of msl.slice(0, mz)) {
    Z.text(x + 12 * sk, ry, q.anz + '× ' + gross(q.name), { ...rs, farbe: P.hell, max: nb - 8 * sk });
    Z.text(kante[0], ry, 'S' + q.gr, { ...zs, farbe: P.klar, aus: 'r' }); Z.text(kante[1], ry, ganz(q.schaden), { ...zs, farbe: P.klar, aus: 'r', max: SPALTEN[1][1] * sk - 6 });
    Z.text(kante[4], ry, zahl(q.weit) ? NF0.format(q.weit) + ' M' : '--', { ...zs, farbe: P.klar, aus: 'r', max: SPALTEN[4][1] * sk - 6 });
    Z.text(x + w, ry, gross(U(LENK[q.lenk] || q.lenk || '--')), { ...zs, farbe: P.klar, aus: 'r', max: 150 * sk }); ry += zh;
  }
  if (msl && msl.length > mz) Z.text(kante[3], ry - zh, '+' + (msl.length - mz), { ...zs, farbe: P.mittel, aus: 'r' });
  Z.text(x, ry - 2 * sk, gross(U('Der geladene Bestand wird nicht erfasst.')), st(P, 9.5, { farbe: P.matt, sperr: 0.4, max: w }));
  // Fußzeile: Herkunft der Werte und die Kürzel der Schadensart
  Z.text(x, B.y + B.h - 9 * sk, gross(U('Werte ab Werk. Umbauten sind nicht erfasst.')) + (DATEN.stand ? ' ' + G('Datenstand') + ' ' + DATEN.stand + '.' : '') + '  E ' + G('Energie') + ' · B ' + G('Ballistik') + ' · D DISTORTION', st(P, 9.5, { farbe: P.mittel, sperr: 0.4, max: w }));
}

/* ---------------------------------------------------------------- Reduzierte Kampfansicht (Testfunktion; Schalter und Warnschwellen: GEFECHT in ui/gemeinsam.js)
   Kampf und Turret mit wenigen großen Werten. Links das Schiff groß im Schildring, an jeder Schildfläche ihr Stand als große
   Zahl. Rechts sechs Felder (Rumpf, Schild, Waffen, Flugmodus, dazu in Kampf Decoy und Noise, in Turret Ankunft und Reststrecke),
   darunter der Boost als Balken und die Anlagen, die das Spiel als gestört meldet. Die Kopfzeile nennt die Bewaffnung ab Werk.
   Ein großes Warnbanner liegt genau über ihr (bannerOrt in typ/c.js): So wechselt kein Wert seinen Platz, und keiner der großen
   wird verdeckt.
   Der Raketenwarner steht solange klein im Fenster „Schiff“ (maleSchiff in typ/c.js), das Schiff also nur einmal auf dem Schirm.
   Hier bewegt sich nichts: Das Bild entsteht nur neu, wenn sich ein Wert ändert. Gelb und Rot folgen den Warnschwellen aus den
   Optionen. Ob Waffen bereit sind, färbt nichts (siehe GEFECHT). */
export const GEFECHT_KOPF = 88;   // Höhe der Kopfzeile: so viel braucht ein großes Warnbanner samt Abstand
const ROT_MATT = '#8f2415';
const stufenFarbe = (P, stufe, sonst) => stufe === 2 ? P.rot : stufe === 1 ? P.warn : sonst;
// Summe der Werkswerte über die Waffen des Waffensatzes (meldet das Spiel keinen: über alle). Die Reichweite der Gruppe ist die kürzeste.
function waffenSumme(L) {
  const mit = L.filter(q => q.werk), satz = mit.filter(q => q.imSatz), Sm = satz.length ? satz : mit; if (!Sm.length) return null;
  const sum = f => Sm.reduce((a, q) => a + (zahl(q.werk[f]) ? q.werk[f] : 0), 0), weit = Math.min(...Sm.map(q => zahl(q.werk.rng) ? q.werk.rng : Infinity));
  return { n: Sm.length, satz: satz.length > 0, alpha: sum('alpha'), dps: sum('dps'), dauer: sum('dauer'), weit: isFinite(weit) ? weit : null };
}
// Schildring der reduzierten Kampfansicht: breiter, in den Farben der Warnschwellen. Eine Fläche im roten Bereich bekommt auch einen roten Grund.
function schildRingGross(k, cx, cy, r, dick) {
  const { Z, P, W } = k, S = W.schild;
  if (!S.da) { Z.kreis(cx, cy, r, P.dunkel, 1, 0, Math.PI * 2, [3, 5]); return; }
  for (const [key, a0, a1] of S.bogen) {
    const v = S[key], a = zahl(v) ? v / 100 : 0, m = (a0 + a1) / 2, hb = (a1 - a0) / 2 * a, stufe = GEFECHT.stufe('schild', v);
    Z.kreis(cx, cy, r, stufe === 2 ? ROT_MATT : P.matt, dick, (a0 - 90) * D, (a1 - 90) * D);
    if (a > 0) Z.kreis(cx, cy, r, stufenFarbe(P, stufe, P.hell), Math.max(1.5, dick - 3), (m - hb - 90) * D, (m + hb - 90) * D);
  }
}
function gefecht(k) {
  const { Z, P, W, blink } = k, R = k.R, sk = P.sk, S = W.schild, L = W.waffen;
  const kopf = Math.round(GEFECHT_KOPF * sk), lw = Math.round(R.w * 0.54), A = { x: R.x, y: R.y + kopf, w: lw, h: R.h - kopf }, B = { x: R.x + lw, y: R.y + kopf, w: R.w - lw, h: R.h - kopf };
  // Kopfzeile: Bewaffnung ab Werk. Sie liegt ganz im Feld des großen Banners.
  const kx = R.x + 14 * sk, kw = R.w - 28 * sk, sum = waffenSumme(L), fw = kw / 5.6, f0 = kw - 4 * fw;
  const kb = Z.text(kx, R.y + 22 * sk, G('Bewaffnung ab Werk'), st(P, 10.5, { farbe: P.mittel, sperr: 1.6, max: kw * 0.4 }));
  Z.text(kx + kw, R.y + 22 * sk, gross(U('Werte ab Werk. Umbauten sind nicht erfasst.')) + (DATEN.stand ? ' ' + G('Datenstand') + ' ' + DATEN.stand + '.' : ''), st(P, 9.5, { farbe: P.matt, aus: 'r', sperr: 0.4, max: kw - kb - 24 * sk }));
  Z.linie(kx, R.y + 30 * sk, kx + kw, R.y + 30 * sk, P.matt, 1);
  [[G(W.satz ? 'Waffensatz' : 'Bordwaffen'), W.satz ? gross(W.satz) : L.length ? L.length + ' ' + G(L.length === 1 ? 'Waffe' : 'Waffen') : '--'], ['ALPHA', sum ? knapp(sum.alpha) : '--'], ['DPS', sum ? ganz(sum.dps) : '--'],
    [G('Dauer-DPS'), sum ? ganz(sum.dauer) : '--'], [G('Reichweite'), sum && sum.weit !== null ? NF0.format(sum.weit) + ' M' : '--']].forEach(([n, v], i) => {
    const fx = kx + (i ? f0 + (i - 1) * fw : 0), b = (i ? fw : f0) - 16 * sk;
    if (i) Z.linie(fx - 9 * sk, R.y + 38 * sk, fx - 9 * sk, R.y + 74 * sk, P.dunkel, 1);
    Z.text(fx, R.y + 48 * sk, n, st(P, 9.5, { farbe: P.mittel, sperr: 1, max: b }));
    Z.text(fx, R.y + 70 * sk, v, st(P, 17, { farbe: v === '--' ? P.matt : i ? P.weiss : P.hell, sperr: 0.4, gewicht: 700, max: b }));
  });
  Z.linie(kx, R.y + kopf - 5.5 * sk, kx + kw, R.y + kopf - 5.5 * sk, P.dunkel, 1);
  Z.linie(B.x + 0.5, A.y + 4 * sk, B.x + 0.5, A.y + A.h - 8 * sk, P.dunkel, 1);

  // Das Schiff im Schildring, an jeder Fläche ihr Stand
  const cx = Math.round(A.x + A.w / 2), cy = Math.round(A.y + A.h / 2 - 2 * sk), Rr = Math.floor(Math.min(A.w / 2 - 100 * sk, A.h / 2 - 66 * sk)), lab = st(P, 10.5, { farbe: P.mittel, sperr: 1.6 });
  Z.text(A.x + 14 * sk, A.y + 16 * sk, G('Schild je Seite') + ' · %', { ...lab, max: A.w / 2 - 60 * sk });
  schildRingGross(k, cx, cy, Rr, 10 * sk);
  if (!S.da) Z.text(cx, cy - Rr - 16 * sk, G('Schild') + ' ' + G('n/v'), { ...lab, farbe: P.matt, aus: 'm' });
  else for (const [key, name] of S.seiten) {
    const v = S[key], stufe = GEFECHT.stufe('schild', v), farbe = zahl(v) ? stufenFarbe(P, stufe, P.weiss) : P.matt, text = zahl(v) ? String(Math.round(v)) : '--', zs = st(P, 40, { farbe, gewicht: 700 }), ls = { ...lab, farbe: stufe ? farbe : P.mittel };
    // Wie bei den Feldern rechts steht neben dem Namen der Seite ein kleines Feld (gelb: steht, rot: blinkt einmal je Sekunde).
    // Unter einer Raketenwarnung ist der ganze Schirm rot: Dort sagt die Farbe allein nichts mehr.
    const marke = (x, y) => { if (stufe === 1 || (stufe === 2 && blink)) Z.flaeche(x, y - 9 * sk, 9 * sk, 9 * sk, farbe); else if (stufe === 2) Z.kasten(x, y - 9 * sk, 9 * sk, 9 * sk, farbe, 1); };
    if (key === 'v') { const b = Z.text(cx, cy - Rr - 48 * sk, G(name), { ...ls, aus: 'm' }); marke(cx + b / 2 + 7 * sk, cy - Rr - 48 * sk); Z.text(cx, cy - Rr - 14 * sk, text, { ...zs, aus: 'm' }); }
    else if (key === 'h') { Z.text(cx, cy + Rr + 43 * sk, text, { ...zs, aus: 'm' }); const b = Z.text(cx, cy + Rr + 58 * sk, G(name), { ...ls, aus: 'm' }); marke(cx + b / 2 + 7 * sk, cy + Rr + 58 * sk); }
    else if (key === 'l') { const b = Z.text(cx - Rr - 16 * sk, cy - 22 * sk, G(name), { ...ls, aus: 'r' }); marke(cx - Rr - 16 * sk - b - 16 * sk, cy - 22 * sk); Z.text(cx - Rr - 16 * sk, cy + 18 * sk, text, { ...zs, aus: 'r' }); }
    else { const b = Z.text(cx + Rr + 16 * sk, cy - 22 * sk, G(name), ls); marke(cx + Rr + 16 * sk + b + 7 * sk, cy - 22 * sk); Z.text(cx + Rr + 16 * sk, cy + 18 * sk, text, zs); }
  }
  // Schaden am Schiffsbild (Optionen, drei Stufen): Rand in der Farbe des Rumpfs nach seinen Warnschwellen, Anlagen nach ihren Warnleuchten, geschätzte Trefferseite schraffiert
  const sb = k.schaden, gr = 2 * (Rr - 40 * sk), { Zg } = schiffsBild(k, cx, cy, gr, gr, Rr - 34 * sk, sb ? stufenFarbe(P, GEFECHT.stufe('rumpf', W.rumpf), P.weiss) : P.weiss, P.satt || P.mittel, sb, blink);
  if (sb && sb.da) Z.text(A.x + 14 * sk, A.y + A.h - 10 * sk, G('Trefferseite') + ' ' + G('geschätzt'), st(P, 9.5, { farbe: P.mittel, sperr: 0.6, max: A.w / 2 - 70 * sk }));
  if (Zg.F.key === 'allgemein') schema(k, A, G('Schema') + ' · ' + G('Umriss allgemein'));

  // Sechs Felder mit großen Zahlen. Störung: Rahmen und Zahl rot, dazu blinkt ein kleines Feld einmal je Sekunde. Die Zahl selbst steht immer.
  const bx = B.x + 14 * sk, bw = B.w - 28 * sk, gap = 8 * sk, tw = (bw - gap) / 2, by0 = B.y + 6 * sk, th = Math.floor(Math.min(132 * sk, (B.h - 146 * sk - 3 * gap) / 3)), NV = G('n/v');
  const kachel = (i, name, wert, einheit, stufe, neben, nebenFarbe) => {
    const x = bx + (i % 2) * (tw + gap), y = by0 + Math.floor(i / 2) * (th + gap), da = wert !== '--' && wert !== NV, farbe = !da ? P.matt : stufenFarbe(P, stufe, P.weiss);
    Z.kasten(x, y, tw, th, stufe ? farbe : da ? P.matt : P.dunkel, stufe === 2 ? 2 : 1);
    Z.text(x + 10 * sk, y + 20 * sk, name, st(P, 10.5, { farbe: stufe ? farbe : P.mittel, sperr: 1.6, max: tw - 44 * sk }));
    if (stufe === 1 || (stufe === 2 && blink)) Z.flaeche(x + tw - 22 * sk, y + 10 * sk, 12 * sk, 12 * sk, farbe); else if (stufe === 2) Z.kasten(x + tw - 22 * sk, y + 10 * sk, 12 * sk, 12 * sk, farbe, 1);
    const es = st(P, 20, { farbe: stufe ? farbe : P.klar }), eb = einheit.length > 1 ? Z.breite(einheit, es) + 7 * sk : einheit ? 34 * sk : 0;   // „%“ hat einen festen Platz, eine Längeneinheit ihren gemessenen
    const platz = tw - 20 * sk - eb, ws = st(P, 54, { farbe, gewicht: 700, sperr: 0.5, max: platz }), eng = Z.breite(wert, { ...ws, sperr: 0, px: ws.px * 0.62 });
    if (eng > platz) { ws.sperr = 0; ws.px *= 0.61 * platz / eng; }   // eine Zahl wird nie gekürzt: Reicht die kleinste Stufe der Schrift nicht, schrumpft sie weiter
    const b = Z.text(x + 10 * sk, y + th - 30 * sk, wert, ws);
    if (einheit && da) Z.text(x + 17 * sk + b, y + th - 30 * sk, einheit, es);
    if (neben) Z.text(x + 10 * sk, y + th - 10 * sk, neben, st(P, 10.5, { farbe: nebenFarbe || P.klar, sperr: 0.8, max: tw - 20 * sk }));
  };
  const rumpf = W.rumpf, gang = zahl(rumpf) ? GEFECHT.rumpfGang() : null, bereit = L.filter(q => q.bereit).length, ohne = L.filter(q => !q.an).length, nav = W.mm === 'NAVIGATION', spult = nav && !W.bereit;
  let schwach = null; if (S.da && S.n > 1) for (const q of S.seiten) if (zahl(S[q[0]]) && (!schwach || S[q[0]] < S[schwach[0]])) schwach = q;
  kachel(0, G('Rumpf'), zahl(rumpf) ? String(Math.round(rumpf)) : '--', '%', GEFECHT.stufe('rumpf', rumpf), gang === null ? '' : gang <= -1 ? '−' + Math.abs(gang) + ' % ' + G('in 10 s') : gang >= 1 ? '+' + gang + ' % ' + G('in 10 s') : G('Stabil'), gang !== null && gang <= -1 ? P.warn : P.klar);
  kachel(1, G('Schild gesamt'), !S.da ? NV : zahl(S.ges) ? String(Math.round(S.ges)) : '--', '%', GEFECHT.stufe('schild', S.da ? S.ges : null), schwach && S[schwach[0]] < 99.5 ? G('Schwächste Seite') + ': ' + G(schwach[1]) : '');
  kachel(2, G('Waffen bereit'), L.length ? bereit + ' / ' + L.length : '--', '', 0, !L.length ? '' : ohne ? ohne + ' ' + G('Ohne Strom') : W.op === 'MISSILE' ? G('Raketenmodus aktiv') : '');
  kachel(3, G('Flugmodus'), W.modus && W.modus !== '--' ? W.modus : '--', '', spult ? 1 : 0, nav ? G(W.bereit ? 'Bereit' : 'Spult') : '');
  // Die zwei unteren Felder: in Kampf die Gegenmaßnahmen, in Turret die Reise, damit am Geschütz jeder sieht, wohin der Sprung geht und wie lange er noch dauert
  if (k.def.id === 'gefechtTurm') {
    const Q = W.sprung, los = Q.zs === 'ALIGNING' || Q.zs === 'TRAVELING' || !!Q.tunnel, [weg, einheit = ''] = strecke(Q.rest).split(/ (.*)/);   // ein Ziel ohne Namen meldet das Spiel nicht
    kachel(4, G('Ankunft in'), zahl(Q.eta) ? dauer(Q.eta) : '--', '', 0, Q.ziel ? gross(Q.ziel) : Q.zs && !los ? G('Kein Ziel') : '');
    kachel(5, G('Reststrecke'), weg, gross(einheit), 0, los ? G(QT_WORT[Q.zs]) : '');
  } else {
    kachel(4, 'DECOY', zahl(W.taeusch) ? String(W.taeusch) : '--', '', GEFECHT.stufe('decoy', W.taeusch), '');
    kachel(5, 'NOISE', zahl(W.stoer) ? String(W.stoer) : '--', '', GEFECHT.stufe('noise', W.stoer), '');
  }
  // Boost: Balken mit den Marken der beiden Warnschwellen
  const oy = by0 + 3 * (th + gap), bo = W.boost, bz = zahl(bo), bst = GEFECHT.stufe('boost', bo), bf = !bz ? P.matt : stufenFarbe(P, bst, W.boostAn ? P.weiss : P.klar), hy = oy + 28 * sk, hh = 18 * sk;
  const bb = Z.text(bx, oy + 18 * sk, 'BOOST', st(P, 10.5, { farbe: bst ? bf : P.mittel, sperr: 1.6 }));
  if (bz && W.boostAn) Z.text(bx + bb + 14 * sk, oy + 18 * sk, G('Aktiv'), st(P, 10.5, { farbe: P.weiss, sperr: 1 }));
  Z.text(bx + bw, oy + 20 * sk, bz ? Math.round(bo) + ' %' : '--', st(P, 22, { farbe: bf, aus: 'r', gewicht: 700 }));
  Z.kasten(bx, hy, bw, hh, bz ? P.matt : P.dunkel, 1);
  if (bz && bo > 0.5) Z.flaeche(bx + 3 * sk, hy + 3 * sk, (bw - 6 * sk) * klemme(bo / 100, 0, 1), hh - 6 * sk, bf);
  GEFECHT.schwelle('boost').forEach((g, i) => { if (g > 0 && g < 100) { const mx = bx + 3 * sk + (bw - 6 * sk) * g / 100; Z.linie(mx, hy + hh + 2 * sk, mx, hy + hh + 8 * sk, i ? P.rot : P.warn, 2); } });
  // Warnleuchten: nur die, die das Spiel gerade als Hinweis oder Störung meldet
  const ly = oy + 66 * sk, an = LAMPEN.filter(q => W.leuchten[q[0]] > 0);
  Z.text(bx, ly + 12 * sk, G('Warnleuchten'), st(P, 10.5, { farbe: P.mittel, sperr: 1.6 }));
  if (!an.length) Z.text(bx, ly + 38 * sk, G(datenAlt() ? 'Keine Daten' : 'Keine Warnleuchte an'), st(P, 12, { farbe: P.matt, sperr: 0.8, max: bw }));   // schweigt das Spiel, weiß niemand, was leuchtet
  else {
    const cw = Math.min(118 * sk, (bw - (an.length - 1) * 6 * sk) / an.length);
    an.forEach(([key, kurz, name], i) => {
      const x = bx + i * (cw + 6 * sk), y = ly + 20 * sk, stufe = W.leuchten[key], farbe = stufe === 2 ? P.rot : P.warn, text = cw >= 100 * sk ? kurz + ' ' + G(name) : kurz;
      if (stufe === 2 ? blink : true) Z.invers(x, y, cw, 26 * sk, text, st(P, 11.5, { flaeche: farbe, tinte: stufe === 2 ? P.rotTinte : P.warnTinte, aus: 'm', sperr: 0.6, gewicht: 700, fett: 0.4 }));
      else { Z.kasten(x, y, cw, 26 * sk, farbe, 1); Z.text(x + cw / 2, y + 17.5 * sk, text, st(P, 11.5, { farbe, aus: 'm', sperr: 0.6, gewicht: 700, max: cw - 8 })); }
    });
  }
}

/* ---------------------------------------------------------------- Scan: Rundsicht mit Suchstrahl (Schema), Zustand des Radars, Bedienhilfe */
const SCAN_HOCH = 0.68;   // im hohen Feld: Anteil der Rundsicht, darunter Zustand und Bedienhilfe
function scan(k) {
  const { c, Z, P, W, t } = k, sk = P.sk, [A, B] = teile(k.R, 0.5, SCAN_HOCH);
  const cx = A.x + A.w / 2, cy = A.y + A.h / 2 + 8 * sk, r = Math.min(A.w * 0.4, (A.h - 56 * sk) * 0.48), zs = W.meld.radr, laeuft = !!zs && zs !== 'OFF' && !k.ruhig;   // Hinweis und Störung heißen: Ein fremdes Radar erfasst uns. Das eigene läuft weiter.
  for (const f of [1 / 3, 2 / 3, 1]) Z.kreis(cx, cy, r * f, f === 1 ? P.mittel : P.dunkel, 1, 0, Math.PI * 2, f === 1 ? null : [2, 4]);
  Z.linie(cx - r, cy, cx + r, cy, P.dunkel, 1); Z.linie(cx, cy - r, cx, cy + r, P.dunkel, 1);
  kranz(k, cx, cy, r + 3 * sk, W.kurs);
  // Scankegel nach vorn
  c.strokeStyle = P.mittel; c.lineWidth = 1; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + r * Math.sin(-18 * D), cy - r * Math.cos(18 * D)); c.moveTo(cx, cy); c.lineTo(cx + r * Math.sin(18 * D), cy - r * Math.cos(18 * D)); c.stroke(); c.setLineDash([]);
  Z.kreis(cx, cy, r * 0.86, P.klar, 1.4, (-18 - 90) * D, (18 - 90) * D);
  Z.text(cx, cy - r * 0.9 - 5 * sk, G('Scankegel'), st(P, 9.5, { farbe: P.mittel, aus: 'm', sperr: 1.2 }));
  // Suchstrahl mit Nachleuchten
  if (laeuft) { const a0 = (t * 70) % 360; for (let i = 0; i < 9; i++) { const a = (a0 - i * 3.2) * D; c.strokeStyle = i === 0 ? P.hell : i < 3 ? P.klar : i < 6 ? P.matt : P.dunkel; c.lineWidth = i === 0 ? 1.6 : 1; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + r * Math.sin(a), cy - r * Math.cos(a)); c.stroke(); } }
  c.fillStyle = '#000'; c.beginPath(); c.arc(cx, cy, r * 0.11, 0, 6.2832); c.fill();
  eigenMarke(k, cx, cy, r * 0.065);
  const wort = zs === 'OFF' ? 'Aus' : zs ? 'Bereit' : '--', farbe = zs && zs !== 'OFF' ? P.hell : P.matt;
  marke(k, A, G('Rundsicht'), G('Radar') + ' ' + G(wort), farbe); schema(k, A);
  // Zustand und Bedienhilfe
  const x = B.x + 12 * sk, w = B.w - 24 * sk; let y = B.y + 22 * sk;
  paar(k, x, y, w, G('Radar'), G(wort), farbe, 12.5); y += 19 * sk;
  paar(k, x, y, w, G('Betriebsart'), G(W.op === 'SCANNING' ? 'Scanmodus aktiv' : 'Scanmodus aus'), W.op === 'SCANNING' ? P.hell : P.mittel); y += 19 * sk;
  paar(k, x, y, w, G('Kurs'), zahl(W.kurs) ? String(Math.round(W.kurs) % 360).padStart(3, '0') + '°' : '--'); y += 12 * sk;
  Z.linie(x, y, x + w, y, P.matt, 1); y += 18 * sk;
  const s = st(P, 10.5, { sperr: 0.4 });
  for (const [n, text] of [['Ping', 'Radarimpuls, zeigt Signaturen ringsum'], ['Ping 2 s', 'Hält die Taste 2 s: der Impuls lädt sich auf'], ['Scan', 'Tastet das anvisierte Ziel ab'], ['Fokus', 'Stellt den Scanwinkel enger oder weiter']]) {
    if (y > B.y + B.h - 16 * sk) break;
    Z.text(x, y, G(n), st(P, 11.5, { farbe: P.hell, sperr: 1 })); const zl = umbruch(Z, gross(U(text)), w - 78 * sk, s, 2); zl.forEach((z, i) => Z.text(x + 78 * sk, y + i * 13 * sk, z, { ...s, farbe: P.mittel })); y += (zl.length * 13 + 9) * sk;
  }
}

/* ---------------------------------------------------------------- Arbeit: Bergbau und Bergung. Das Spiel meldet weder Laser noch Ladung,
   darum zeigt das Feld den Strahlkopf, die Energie und die Warnung, wenn Kraftwerk oder Waffenenergie fehlen. */
// Strahlkopf: steht für den Bug des Schiffs
const ARBEIT_HOCH = 0.6;   // im hohen Feld: Anteil des Strahlbilds, darunter Energie und Warnung
function strahlkopf(k, cx, y, an, m = 1) {
  const { Z, P } = k, sk = P.sk * m, farbe = an ? P.hell : P.klar;
  Z.kasten(cx - 9 * sk, y, 18 * sk, 14 * sk, farbe, 1.4); Z.kasten(cx - 40 * sk, y + 14 * sk, 80 * sk, 26 * sk, farbe, 1.4);   // Mündung und Kopf
  for (const s of [-1, 1]) { Z.linie(cx + s * 40 * sk, y + 27 * sk, cx + s * 64 * sk, y + 27 * sk, P.mittel, 1); Z.linie(cx + s * 64 * sk, y + 20 * sk, cx + s * 64 * sk, y + 34 * sk, P.mittel, 1); } // Halterung
  for (const dx of [-27, -16, -5, 5, 16, 27]) Z.linie(cx + dx * sk, y + 20 * sk, cx + dx * sk, y + 34 * sk, P.matt, 1);            // Kühlrippen
}
function arbeit(k) {
  const { c, Z, P, W, t, blink, def } = k, sk = P.sk, [A, B] = teile(k.R, 0.44, ARBEIT_HOCH), art = def.art === 'salv' ? 'salv' : 'mine';
  const cx = A.x + A.w / 2, aktiv = W.op === (art === 'mine' ? 'MINING' : 'SALVAGE'), strom = aktiv && !W.energie, m = klemme(A.h / (230 * sk), 1, 1.7);   // m: im hohen Feld wächst der Strahlkopf mit
  // Arbeitsstrahl vor dem Bug
  const bug = A.y + A.h * (m > 1 ? 0.74 : 0.78), oben = A.y + (A.h > 300 * sk ? 58 : 44) * sk; // im hohen Feld tiefer, damit der Zielkreis die Zeile der Betriebsart nicht berührt
  for (let i = -2; i <= 2; i++) { const dx = i * (art === 'mine' ? 5 : 16) * sk * m; c.strokeStyle = strom ? (i === 0 ? P.hell : P.klar) : P.dunkel; c.lineWidth = i === 0 && strom ? 1.6 : 1; c.setLineDash(strom ? [6 + (k.ruhig ? 0 : (t * 9 + i) % 3 | 0), 4] : [2, 5]); c.beginPath(); c.moveTo(cx + dx * 0.15, bug - 4 * sk); c.lineTo(cx + dx, oben); c.stroke(); }
  c.setLineDash([]);
  Z.kreis(cx, oben, 10 * sk * m, strom ? P.klar : P.matt, 1, 0, Math.PI * 2, [3, 3]); Z.kreuz(cx, oben, 5 * sk * m, strom ? P.hell : P.matt, 1);
  strahlkopf(k, cx, bug, strom, m);
  marke(k, A, G(art === 'mine' ? 'Bergbau' : 'Bergung'), G(aktiv ? (art === 'mine' ? 'Bergbaumodus aktiv' : 'Bergungsmodus aktiv') : (art === 'mine' ? 'Bergbaumodus aus' : 'Bergungsmodus aus')), aktiv ? P.hell : P.mittel); schema(k, A);
  const x = B.x + 12 * sk, w = B.w - 24 * sk, ein = v => v === null ? '--' : G(v ? 'Ein' : 'Aus'), fe = v => v === null ? P.matt : v ? P.hell : P.rot; let y = B.y + 22 * sk;
  paar(k, x, y, w, G('Kraftwerk'), ein(W.anlagen.kraftwerk), fe(W.anlagen.kraftwerk), 12.5); y += 19 * sk;
  paar(k, x, y, w, G('Waffenenergie'), ein(W.anlagen.waffen), W.anlagen.waffen === 0 ? P.warn : fe(W.anlagen.waffen), 12.5); y += 19 * sk;
  paar(k, x, y, w, G('Schild'), W.schild.da ? pz(W.schild.ges) : G('n/v'), stand(P, W.schild.ges)); y += 19 * sk;
  paar(k, x, y, w, G('Rumpf'), pz(W.rumpf), stand(P, W.rumpf)); y += 19 * sk;
  if (W.sd && zahl(W.sd.cargo)) { paar(k, x, y, w, G('Frachtraum laut Daten'), NF0.format(W.sd.cargo) + ' SCU', P.klar); y += 19 * sk; }
  y += 2 * sk;
  // Energie-Warnung der anderen Ansichten: gleiche Texte, gleiche Regel
  if (W.energie && typeof ENERGIE === 'object') {
    const rot = W.energie === 'pp', farbe = rot ? P.rot : P.warn, tinte = rot ? P.rotTinte : P.warnTinte, s = st(P, 10.5, { sperr: 0.4 }), zl = umbruch(Z, gross(U((ENERGIE.txt[W.energie] || {})[W.arbeit || art] || '')), w - 16 * sk, s, 3), h = (30 + zl.length * 13) * sk;
    Z.kasten(x, y, w, h, farbe, rot && blink ? 2 : 1); Z.invers(x, y, w, 18 * sk, G(ENERGIE.kopf[W.energie]), tt(P, 10, { flaeche: farbe, tinte, aus: 'm', sperr: 2 }));
    zl.forEach((z, i) => Z.text(x + 8 * sk, y + (31 + i * 13) * sk, z, { ...s, farbe })); y += h + 8 * sk;
  }
  hinweise(k, B, art === 'mine' ? [U('Laser, Gestein und Ladung werden nicht erfasst.')] : [U('Das Material an Bord wird nicht erfasst.')]);
}

/* ---------------------------------------------------------------- Tanks: Wasserstoff und Quantum-Treibstoff */
function tank(k) {
  const { c, Z, P, W } = k, R = k.R, sk = P.sk, S = W.sd, fuss = hinweise(k, R, [U('Der Durchfluss beim Betanken wird nicht erfasst.') + ' ' + U('Hier siehst du die eigenen Tanks.')]);
  const oben = R.y + 46 * sk, hoch = R.h - 46 * sk - fuss - 62 * sk, bw = Math.min(110 * sk, R.w * 0.16);
  marke(k, R, G('Eigene Tanks'), S && (S.caps || []).includes('refuel') ? G('Tankschiff') : W.schiff ? gross(W.schiff) : '');
  [['Wasserstoff', 'H2', W.h2, S && S.h2], ['Quantum-Treibstoff', 'QT', W.qt, S && S.qf]].forEach(([name, kurz, v, menge], i) => {
    const mx = R.x + R.w * (i ? 0.72 : 0.28), x = mx - bw / 2, farbe = !zahl(v) ? P.matt : v < 10 ? P.rot : v < 25 ? P.warn : P.klar, a = zahl(v) ? klemme(v / 100, 0, 1) : 0;
    // Behälter mit runden Enden, Füllung aus waagerechten Strichen
    c.strokeStyle = P.mittel; c.lineWidth = 1.3 * sk; c.setLineDash([]); c.beginPath(); c.moveTo(x, oben + bw * 0.3); c.quadraticCurveTo(mx, oben - bw * 0.12, x + bw, oben + bw * 0.3); c.lineTo(x + bw, oben + hoch - bw * 0.3); c.quadraticCurveTo(mx, oben + hoch + bw * 0.12, x, oben + hoch - bw * 0.3); c.closePath(); c.stroke();
    const y0 = oben + bw * 0.3, y1 = oben + hoch - bw * 0.3, n = Math.max(6, Math.floor((y1 - y0) / (5 * sk)));
    for (let j = 0; j < n; j++) { const y = y1 - (j + 0.5) * (y1 - y0) / n, an = (j + 0.5) / n <= a; Z.flaeche(x + 7 * sk, y - 1.2 * sk, bw - 14 * sk, 2.4 * sk, an ? farbe : P.fein); }
    Z.skala(x + bw + 5 * sk, y0, y1 - y0, 20, { senkrecht: true, lang: 7 * sk, kurz: 3 * sk, jede: 5, farbe: P.matt });
    for (const [p, s] of [[1, '100'], [0.5, '50'], [0, '0']]) Z.text(x + bw + 16 * sk, y1 - p * (y1 - y0) + 3.5 * sk, s, st(P, 9.5, { farbe: P.matt }));
    const py = y1 - a * (y1 - y0); c.fillStyle = farbe; c.beginPath(); c.moveTo(x - 4 * sk, py); c.lineTo(x - 13 * sk, py - 5 * sk); c.lineTo(x - 13 * sk, py + 5 * sk); c.closePath(); c.fill();
    Z.text(mx, oben - 12 * sk, kurz, tt(P, 12, { farbe: P.hell, aus: 'm', sperr: 2 }));
    Z.text(mx, oben + hoch + 22 * sk, zahl(v) ? Math.round(v) + ' %' : '--', st(P, 20, { farbe: zahl(v) ? farbe === P.klar ? P.hell : farbe : P.matt, aus: 'm' }));
    Z.text(mx, oben + hoch + 37 * sk, G(name), st(P, 10.5, { farbe: P.klar, aus: 'm', sperr: 1, max: R.w * 0.42 }));
    if (menge) Z.text(mx, oben + hoch + 50 * sk, gross(UF('Laut Daten: {0} Einheiten', NF0.format(menge))), st(P, 9.5, { farbe: P.mittel, aus: 'm', max: R.w * 0.41 }));
  });
  // Verbindung der Tanks zum Antrieb (Schema)
  const my = oben + hoch * 0.5; Z.linie(R.x + R.w * 0.28 + bw / 2 + 34 * sk, my, R.x + R.w * 0.72 - bw / 2 - 16 * sk, my, P.dunkel, 1, [2, 5]);
  Z.text(R.x + R.w / 2, my - 8 * sk, W.modus && W.modus !== '--' ? G('Flugmodus') + ' ' + W.modus : '', st(P, 10, { farbe: P.mittel, aus: 'm', sperr: 1 }));
  Z.text(R.x + R.w / 2, my + 16 * sk, zahl(W.tempo) ? NF0.format(W.tempo) + ' M/S' : '', st(P, 12, { farbe: P.klar, aus: 'm' }));
}

/* ---------------------------------------------------------------- Körper: die Figur als Hologramm, Rüstungsteile, Verletzungen
   Die Figur ist dieselbe Zeichnung wie in den anderen Ansichten (ui/figur.js, im gemeinsamen Teil der Seite als FIGUR): ein flaches
   Bild von vorn, kein 3D-Körper, nichts dreht sich. Hier steht sie in den Farben des Schemas und ohne Schein, denn die Röhre
   leuchtet selbst: Flächen in „satt“, Linien in „klar“, der Umriss in „hell“. Gelb und Rot gehören den Verletzungen, ein Platz
   ohne Rüstung ist matter. Gemalt wird sie einmal in ein eigenes Bild (in Punkten der Zeichenfläche) und von dort übernommen,
   bis sich Größe, Schema, Rüstung oder Verletzungen ändern. Ein schwer verletztes Körperteil blinkt einmal je Sekunde, durch die
   Figur steigt langsam ein Lichtband. Mit „Bewegung reduzieren“ steht beides still. */
// Körperteile der Zeichnung (1 bis 6): [Platz der Rüstung, Schlüssel der Verletzung]. Von vorn gesehen liegt der linke Arm rechts im Bild.
const FIG_TEILE = [null, ['helm', 'Head'], ['torso', 'Torso'], ['arme', 'Left arm'], ['arme', 'Right arm'], ['beine', 'Left leg'], ['beine', 'Right leg']];
// Rüstungsteile: [Platz, Name, Bezugspunkt in der Zeichnung]
const FIG_SLOTS = [['helm', 'Helm', 'helm'], ['ruck', 'Rucksack', 'ruck'], ['torso', 'Torso', 'brust'], ['arme', 'Arme', 'arme'], ['unter', 'Unteranzug', 'unter'], ['beine', 'Beine', 'beine']];
const FIG_SOCKEL = 0.19, FIG_RAND = FIG_SOCKEL * 1.36;   // halbe Breite des Sockels und seiner Teilstriche, als Anteil der Figurhöhe
const HOLO = { sig: '', bild: null, fig: null, puls: null, mx: 0, my: 0, ox: 0 };
// Das stehende Bild: Sockel und Figur, hoehe Punkte hoch. wund und matt je Körperteil (Index 1 bis 6).
function hologramm(P, hoehe, wund, matt) {
  const sig = [hoehe, P.satt, P.klar, P.hell, P.warn, P.rot, wund.join(''), matt.join(''), FIGUR.bereit() ? 1 : 0].join('|');
  if (sig === HOLO.sig) return HOLO;
  const linien = [P.klar, P.klar, P.hell].map(FIGUR.hex), T = [null], schwer = [];
  for (let n = 1; n < FIG_TEILE.length; n++) {
    const v = wund[n], f = FIGUR.hex(v === 3 ? P.rot : v ? P.warn : P.satt); if (v === 3) schwer.push(n);
    T[n] = { f, l: v ? [f, f, f] : linien, deck: matt[n] && !v ? 0.45 : 1 };
  }
  const o = { luecke: 1, unruhe: 0.3 }, fig = FIGUR.bild(hoehe, T, o), r = hoehe * FIG_SOCKEL, rand = Math.ceil(hoehe * FIG_RAND) + 3;
  const b = HOLO.bild || (HOLO.bild = document.createElement('canvas')); b.width = 2 * rand; b.height = Math.ceil(fig.y + fig.boden + r * 0.2 * 1.36) + 3;
  const g = b.getContext('2d'); HOLO.mx = rand; HOLO.my = Math.round(fig.y + fig.boden); HOLO.ox = Math.round(rand - fig.x - FIGUR.breit * hoehe / 2);
  FIGUR.sockel(g, HOLO.mx, HOLO.my, r, FIGUR.hex(P.satt), { art: 'strich', kegel: 0.3, hoehe: hoehe * 0.98, strich: Math.max(1, hoehe / 520) });
  g.globalCompositeOperation = 'lighter'; g.drawImage(fig.c, HOLO.ox, 0);
  HOLO.fig = fig; HOLO.puls = schwer.length ? FIGUR.bild(hoehe, T, { ...o, nur: schwer }) : null; HOLO.sig = sig;
  // Beide Bilder ändern sich nur mit sig: Das Gerät malt das Feld dann nicht neu, solange sonst nichts wechselt (kern/spur.js)
  standVon(b, sig); if (HOLO.puls) standVon(HOLO.puls.c, sig + '|puls');
  return HOLO;
}
function koerper(k) {
  const { c, Z, P, W, blink } = k, R = k.R, sk = P.sk, G0 = W.glog || {}, S = G0.slots || {}, ok = !!G0.ok, inj = G0.verletzt || {};
  // Platz der Figur: unter der Beschriftung, über der Fußzeile, links von den Rüstungsteilen. Der Sockel ragt unter die Standfläche.
  const oben = R.y + 46 * sk, fh = Math.max(40, Math.min((R.h - 78 * sk) / (1 + FIG_RAND * 0.2 + 0.01), (R.w - 190 * sk) / (FIG_RAND + 0.283))), boden = oben + fh;
  const fx = R.x + Math.max(110 * sk, R.w * 0.2, fh * FIG_RAND + 8 * sk);
  if (typeof FIGUR === 'object') {
    const wund = [0], matt = [0];
    for (let n = 1; n < FIG_TEILE.length; n++) { const [slot, name] = FIG_TEILE[n], v = inj[name]; wund[n] = v ? (v.sev === 'Severe' ? 3 : v.sev === 'Moderate' ? 2 : 1) : 0; matt[n] = ok && !S[slot] ? 1 : 0; }
    const m = c.getTransform(), H = hologramm(P, Math.round(fh * m.d), wund, matt), bx = Math.round(fx * m.a + m.e) - H.mx, by = Math.round(boden * m.d + m.f) - H.my;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);   // das fertige Bild liegt Punkt auf Punkt der Zeichenfläche
    c.drawImage(H.bild, bx, by);
    if (H.puls && blink) c.drawImage(H.puls.c, bx + H.ox, by);   // schwer verletzt: im Takt noch einmal darüber, das Teil leuchtet auf
    if (!k.ruhig) FIGUR.band(c, H.fig, bx + H.ox, by, (k.t / 9) % 1 * 1.25, 0.16, 1.2);
    c.restore();
  }
  marke(k, R, G('Kampfanzug von vorn'), W.spieler ? gross(W.spieler) : gross(U(sitzText())));
  // Rüstungsteile mit Bezugslinie
  const lx = fx + 0.283 * fh + 26 * sk, lw = R.x + R.w - 12 * sk - lx, zh = Math.min(64 * sk, fh * 0.135); let n = 0;   // die Zeilen stehen etwa auf der Höhe ihres Rüstungsteils
  FIG_SLOTS.forEach(([slot, name, anker], i) => {
    const it = S[slot], y = R.y + 52 * sk + i * zh, q = typeof FIGUR === 'object' ? FIGUR.punkt(anker) : [0, 0.5], ax = fx + q[0] * fh, ay = boden - q[1] * fh; if (it) n++;
    Z.zug([[lx - 4 * sk, y + 6 * sk], [lx - 14 * sk, y + 6 * sk], [ax, ay]], it ? P.mittel : P.dunkel, 1); Z.punkt(ax, ay, 2 * sk, it ? P.hell : P.matt);
    Z.text(lx, y + 4 * sk, G(name), st(P, 10, { farbe: P.mittel, sperr: 1.4 }));
    Z.text(lx, y + 19 * sk, it ? gross(it.n) : ok ? G('leer') : '--', st(P, 12, { farbe: it ? P.hell : P.matt, sperr: 0.6, max: lw }));
  });
  const fy = R.y + R.h - 12 * sk, il = Object.keys(inj).filter(q => INJ[q]);
  if (ok) Z.text(R.x + R.w - 12 * sk, R.y + 20 * sk, gross(UF('Rüstung {0} von 6', n)), st(P, 10.5, { farbe: n === 6 ? P.mittel : P.warn, aus: 'r', sperr: 1 }));
  Z.linie(R.x + 10, fy - 13 * sk, R.x + R.w - 10, fy - 13 * sk, P.dunkel, 1);
  Z.text(R.x + 12 * sk, fy, gross(!ok ? ohneLog() : il.length ? U('Verletzt:') + ' ' + il.map(q => U(INJ[q])).join(', ') : U('Keine Verletzung gemeldet. Quelle: Game.log.')), st(P, 10, { farbe: !ok || il.length ? P.warn : P.mittel, sperr: 0.4, max: R.w - 24 * sk }));
}

/* ---------------------------------------------------------------- Gerät: Quantum Snare, Dampener, EMP. Werte ab Werk und die eigene Uhr.
   Das Spiel meldet für diese Geräte nichts: Die Uhr läuft nur in der Anzeige, der Spieler tippt mit, wenn er im Spiel auslöst. */
const UHR_FARBE = (P, s) => s === 'lad' ? P.warn : s === 'aktiv' || s === 'bereit' ? P.hell : s === 'ruhe' ? P.matt : P.mittel;
function geraet(k) {
  const { Z, P, W } = k, R = k.R, sk = P.sk, Gr = W.geraet;
  if (!Gr) { ruhe(k, ['Kein Gerät', 'Dieses Fahrzeug hat ab Werk weder Quantum-Störgerät noch EMP.']); return; }
  UHR.fuer(W.klasse || W.schiff, Gr);
  const arten = Gr.arten.slice(0, 2), hoch = R.w < R.h * 1.25, oben = Math.round(R.h * (hoch ? 0.52 : 0.47)), sw = hoch ? R.w : R.w / arten.length, zh = 16 * sk;
  arten.forEach((art, i) => {
    const x = R.x + 12 * sk + (hoch ? 0 : i * sw), w = sw - 24 * sk, w0 = GERAET.werte(Gr, art), gr = GERAET.teile(w0.gross[1]); let y = R.y + (hoch ? i * oben / arten.length : 0) + 20 * sk;
    Z.text(x, y, GERAET.NAME[art].toUpperCase(), tt(P, 11, { farbe: P.hell, sperr: 2, max: w * 0.62 })); Z.text(x + w, y, gross(GERAET.name(Gr, art)), st(P, 10.5, { farbe: P.mittel, aus: 'r', max: w * 0.36 }));
    Z.linie(x, y + 6 * sk, x + w, y + 6 * sk, P.matt, 1); y += 34 * sk;
    const bz = Z.text(x, y, gr[0], st(P, 26, { farbe: P.hell })); Z.text(x + bz + 6 * sk, y, gr[1].toUpperCase(), st(P, 13, { farbe: P.klar })); Z.text(x + w, y, G(w0.gross[0]), st(P, 11, { farbe: P.mittel, aus: 'r', sperr: 1.2 })); y += 20 * sk;
    for (const [n, v] of w0.zeilen.slice(0, 5)) { if (y > R.y + (hoch ? (i + 1) * oben / arten.length : oben) - 4 * sk) break; paar(k, x, y, w, G(n), gross(U(String(v))), P.hell, 11); y += zh; }
  });
  // Eigene Uhr
  const x = R.x + 12 * sk, w = R.w - 24 * sk, a0 = arten[0], a1 = arten[1], s0 = UHR.stand(a0), s1 = a1 ? UHR.stand(a1) : null; let y = R.y + oben + 4 * sk;
  Z.linie(x, y, x + w, y, P.matt, 1); y += 17 * sk;
  const b0 = Z.text(x, y, G('Eigene Uhr'), st(P, 10.5, { farbe: P.mittel, sperr: 1.6 })); Z.text(x + b0 + 12 * sk, y, GERAET.KURZ[a0].toUpperCase(), st(P, 11.5, { farbe: P.hell, sperr: 1 }));
  if (s1) Z.text(x + w, y, GERAET.KURZ[a1].toUpperCase() + '  ' + G(s1.wort) + (s1.s === 'ruhe' ? '' : '  ' + UHR.zeit(s1)), st(P, 11, { farbe: UHR_FARBE(P, s1.s), aus: 'r', sperr: 0.8, max: w * 0.5 }));
  y += 9 * sk;
  const n = s0.stufen.length, pw = (w - (n - 1) * 6 * sk) / n, f0 = UHR_FARBE(P, s0.s);
  s0.stufen.forEach((wort, i) => { const px = x + i * (pw + 6 * sk), an = i === s0.i; if (an) Z.invers(px, y, pw, 19 * sk, G(wort), st(P, 10.5, { flaeche: s0.s === 'ruhe' ? P.matt : f0, tinte: s0.s === 'lad' ? P.warnTinte : P.tinte, aus: 'm', sperr: 0.8 })); else { Z.kasten(px, y, pw, 19 * sk, P.matt, 1); Z.text(px + pw / 2, y + 13.5 * sk, G(wort), st(P, 10.5, { farbe: P.mittel, aus: 'm', sperr: 0.8, max: pw - 6 })); } });
  y += 48 * sk;
  const zeit = s0.s === 'ruhe' ? '--:--' : UHR.zeit(s0), bz = Z.text(x + 60 * sk, y, zeit, st(P, 30, { farbe: s0.s === 'ruhe' ? P.matt : f0 }));
  Z.text(x, y - 3 * sk, G(UHR.dazu(s0) || 'Uhr'), st(P, 11, { farbe: P.mittel, sperr: 1.2 })); if (s0.dauer) Z.text(x + 68 * sk + bz, y - 3 * sk, '/ ' + UHR.von(s0), st(P, 14, { farbe: P.mittel }));
  y += 9 * sk; Z.flaeche(x, y, w, 7 * sk, P.fein); Z.flaeche(x, y, w * klemme(s0.anteil, 0, 1), 7 * sk, f0); y += 21 * sk;
  Z.text(x, y, gross(U('Die Uhr läuft nur hier: Tippe mit, wenn du auslöst.')), st(P, 10, { farbe: P.mittel, sperr: 0.4, max: w })); y += 18 * sk;
  // Was vor dem Auslösen selbst zu prüfen ist
  for (const z of GERAET.vorher(Gr, W.f && W.f.vehicle && W.f.vehicle.state, W.f && W.f.actor && W.f.actor.state).filter(q => q[2] !== 'live')) { if (y > R.y + R.h - 6 * sk) break; paar(k, x, y, w, gross(U(z[0])), G(z[1]), z[2] === 'hinweis' ? P.warn : P.mittel, 10.5); y += 15 * sk; }
}

export const GRAFIK = { liste, kampf, gefecht, scan, arbeit, tank, koerper, geraet };
/* Teil des Felds, in dem sich eine Grafik mit jedem Bild bewegt (Suchstrahl, Ringe, Arbeitsstrahl). Das Gerät malt nur diesen Teil
   mit jedem Bild neu, den Rest zehnmal je Sekunde. Grafiken ohne Eintrag stehen still. */
export const BEWEGT = { kampf: (R, P) => ({ x: R.x, y: R.y, w: kampfLinks(R, P), h: R.h }), scan: R => teile(R, 0.5, SCAN_HOCH)[0], arbeit: R => teile(R, 0.44, ARBEIT_HOCH)[0] };
