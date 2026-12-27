/* Grafiken der Blätter, die auf allen drei Geräten gleich aufgebaut sind: Listen, Kampf, Scan, Arbeit (Bergbau, Bergung), Tanks,
   Körper, Anlagen und Gerät (Interdiction, EMP). Jedes Gerät ruft sie mit seinem Zeichner, seinem Feld und seiner Palette auf.
   Die Blätter „Lage“ (Flug) und „Bahn“ (Quantum) zeichnet jedes Gerät auf seine eigene Art.
   Ein Aufruf bekommt: c (Canvas), Z (Zeichner), R (Feld {x, y, w, h}), P (Palette), W (Werte), t (Zeit in s), blink (1 Hz),
   def (das Blatt), S (Zustand des Blatts: Seite der Liste), L (Inhalt der Liste), fl (ist die berührbare Stelle gedrückt?).
   Palette: weiss, hell, klar, mittel, matt, dunkel, fein (Linien von hell nach dunkel), flaeche und tinte (inverse Felder),
   warn, rot, warnTinte, rotTinte, font und gewicht (Schrift der Daten), titel (Schrift der Überschriften), sk (Maßstab der Schrift).
   Was das Spiel nicht meldet, zeigt keine der Grafiken: Schemata sind als „Schema“ beschriftet. */
import { klemme } from '../kern/engine.js';
import { U, UF, G, NF0, zahl, sauber } from '../kern/zeichner.js';
import { schiffsForm } from '../kern/draht.js';
import { ANLAGEN, STATUS_TEXT } from '../daten/modell.js';
import { INJ, sitzText } from './blaetter.js';

const D = Math.PI / 180;
export const st = (P, px, o) => Object.assign({ f: P.font, px: px * P.sk, gewicht: P.gewicht }, o);
export const tt = (P, px, o) => Object.assign({ f: P.titel || 'film', px: px * P.sk, gewicht: P.titelGewicht || 400 }, o);
const gross = s => sauber(s).toUpperCase();
const farbeArt = (P, art, sonst) => art === 'rot' ? P.rot : art === 'warn' ? P.warn : art === 'matt' ? P.matt : art === 'hell' ? P.weiss : sonst;
export const stand = (P, v) => !zahl(v) ? P.matt : v < 35 ? P.rot : v < 60 ? P.warn : P.hell;
const pz = v => zahl(v) ? Math.round(v) + ' %' : '--';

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
  if (!W.ok) { const s = W.status === 'connected' ? (W.spiel === 'LOADING' ? ['Laden', 'Das Spiel lädt.'] : W.spiel === 'FRONT_END' ? ['Hauptmenü', 'Sobald du im Universum bist, geht es los.'] : ['Warte auf Daten', 'Das Spiel sendet gerade keine Daten.']) : STATUS_TEXT[W.status] || STATUS_TEXT.starting; return [s[0], s[1]]; }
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
export function schiffsBild(k, cx, cy, laenge, breit, kreis, farbe, innen) {
  const { c, P, W } = k, Zg = RISS.zeichnung(schiffsForm(W.klasse), Math.round(cx), Math.round(cy), Math.round(laenge), Math.round(breit || laenge), Math.round(kreis || 0));
  let B = PFADE.get(Zg); if (!B) { B = { kontur: new Path2D(Zg.kontur), linien: new Path2D(Zg.linien), zonen: null }; PFADE.set(Zg, B); }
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

/* ---------------------------------------------------------------- Listen
   Zeilen: {z: [links, rechts], u, ur (zweite Zeile links und rechts), art, an (leuchtet), klick oder a (antippbar)}.
   Die berührbaren Stellen liegen fest (listenFelder), die Liste malt ihre Zeilen genau dorthin. */
export function listenMass(def, R, P) {
  const sk = P.sk, raster = def.raster || 1, kopf = Math.round(25 * sk), fuss = Math.round(25 * sk);
  const zh = Math.round((def.th || (def.raster ? 28 : def.zh === 2 ? 38 : 22)) * sk), reihen = Math.max(1, Math.floor((R.h - kopf - fuss - 9) / zh));
  return { sk, raster, kopf, fuss, zh, reihen, n: reihen * raster, x: R.x + 8, y: R.y + kopf + 5, w: R.w - 16, sw: (R.w - 16) / raster };
}
export function listenFelder(def, R, P) {
  const M = listenMass(def, R, P), F = [], bw = Math.round(54 * M.sk), by = R.y + R.h - M.fuss - 2;
  for (let i = 0; i < M.n; i++) F.push({ id: 'z' + i, x: M.x + (i % M.raster) * M.sw, y: M.y + Math.floor(i / M.raster) * M.zh, w: M.sw - (M.raster > 1 ? 5 : 0), h: M.zh - (M.raster > 1 ? 5 : 1) });
  F.push({ id: 'seite-', x: R.x + R.w - 8 - 2 * bw - 6, y: by, w: bw, h: M.fuss }, { id: 'seite+', x: R.x + R.w - 8 - bw, y: by, w: bw, h: M.fuss });
  return F;
}
function liste(k) {
  const { Z, R, P, S, L, def, fl } = k; if (!L) return;
  const M = listenMass(def, R, P), sk = M.sk, zeilen = L.zeilen || [], seiten = Math.max(1, Math.ceil(zeilen.length / M.n));
  S.n = M.n; S.seiten = seiten; S.ab = klemme(S.ab | 0, 0, seiten - 1);
  // Kopf
  const ky = R.y + Math.round(17 * sk), nb = L.neben ? Z.text(R.x + R.w - 10, ky, gross(L.neben), st(P, 10.5, { farbe: P.mittel, aus: 'r', sperr: 0.8, max: R.w * 0.58 })) : 0;
  Z.text(R.x + 10, ky, gross(L.kopf || ''), st(P, 12, { farbe: P.hell, sperr: 1.2, max: R.w - 34 - nb }));
  Z.linie(R.x + 8, R.y + M.kopf + 0.5, R.x + R.w - 8, R.y + M.kopf + 0.5, P.matt, 1);
  const zeigt = zeilen.slice(S.ab * M.n, S.ab * M.n + M.n), zwei = def.zh === 2;
  if (!zeilen.length) { const s = st(P, 11.5, { sperr: 0.8 }), cy = R.y + R.h / 2; umbruch(Z, gross(L.leer || ''), Math.min(R.w - 60, 460 * sk), s, 4).forEach((z, i, a) => Z.text(R.x + R.w / 2, cy + (i - (a.length - 1) / 2) * 16 * sk, z, { ...s, farbe: P.mittel, aus: 'm' })); }
  zeigt.forEach((z, i) => {
    const tipp = !!(z.klick || z.a), druck = tipp && fl && fl('z' + i), zl = z.z || [], farbe = farbeArt(P, z.art, P.klar);
    if (M.raster > 1) { // Kacheln
      const x = M.x + (i % M.raster) * M.sw, y = M.y + Math.floor(i / M.raster) * M.zh, w = M.sw - 5, h = M.zh - 5, hat2 = zl.length > 1, an = !!z.an;
      if (an) Z.flaeche(x, y, w, h, P.flaeche); else if (druck) Z.flaeche(x, y, w, h, P.fein);
      Z.kasten(x, y, w, h, druck ? P.weiss : an ? P.hell : tipp ? P.mittel : P.dunkel, druck ? 2 : 1);
      const tinte = an ? P.tinte : tipp ? (hat2 ? P.klar : P.hell) : P.matt, fett = an ? 0.5 : 0;
      if (hat2) { Z.text(x + 8 * sk, y + h * 0.4, gross(zl[0]), st(P, 11, { farbe: tinte, sperr: 1, max: w - 14 * sk, fett })); Z.text(x + 8 * sk, y + h * 0.4 + 17 * sk, gross(zl[1]), st(P, 13, { farbe: an ? P.tinte : tipp ? P.hell : P.matt, sperr: 1, max: w - 14 * sk, fett })); }
      else Z.text(x + w / 2, y + h / 2 + 4.5 * sk, gross(zl[0] || ''), st(P, 12, { farbe: tinte, aus: 'm', sperr: 1, max: w - 10 * sk, fett }));
      return;
    }
    const x = M.x, y = M.y + i * M.zh, w = M.w, h = M.zh - 1, by = y + Math.round(15.5 * sk), ein = tipp ? 15 * sk : 3 * sk;
    if (druck) Z.flaeche(x, y, w, h, P.fein);
    if (zwei && i) Z.linie(x, y - 0.5, x + w, y - 0.5, P.dunkel, 1);
    if (tipp) Z.text(x + 3 * sk, by, '>', st(P, 12, { farbe: druck ? P.weiss : P.mittel }));
    let rb = 0; const rechts = zl.length > 1 ? gross(zl[1]) : '';
    if (rechts) {
      if (z.an !== undefined) { const bw = Math.min(w * 0.42, Z.breite(rechts, st(P, 12, { sperr: 0.8 })) + 16 * sk); rb = bw; if (z.an) Z.invers(x + w - bw, y + 2, bw, Math.round(18 * sk), rechts, st(P, 12, { flaeche: P.flaeche, tinte: P.tinte, aus: 'm', sperr: 0.8 })); else { Z.kasten(x + w - bw, y + 2, bw, Math.round(18 * sk), P.matt, 1); Z.text(x + w - bw / 2, by, rechts, st(P, 12, { farbe: P.mittel, aus: 'm', sperr: 0.8, max: bw - 6 })); } }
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
  const fy = R.y + R.h - Math.round(9 * sk), bw = Math.round(54 * sk), bx = R.x + R.w - 8 - 2 * bw - 6, by = R.y + R.h - M.fuss - 2;
  Z.linie(R.x + 8, by - 3.5, R.x + R.w - 8, by - 3.5, P.dunkel, 1);
  if (seiten > 1) {
    for (const [id, x, zeichen] of [['seite-', bx, '<'], ['seite+', bx + bw + 6, '>']]) { const d = fl && fl(id); if (d) Z.flaeche(x, by, bw, M.fuss, P.fein); Z.kasten(x, by, bw, M.fuss, d ? P.weiss : P.mittel, 1); Z.text(x + bw / 2, fy, zeichen, st(P, 13, { farbe: P.hell, aus: 'm' })); }
    Z.text(bx - 10 * sk, fy, U('SEITE') + ' ' + (S.ab + 1) + '/' + seiten, st(P, 10.5, { farbe: P.klar, aus: 'r', sperr: 1 }));
  }
  if (L.fuss) { // passt der Hinweis nicht in eine Zeile, bricht er in zwei um, statt unlesbar klein zu werden
    const s = st(P, 10, { farbe: farbeArt(P, L.fussArt, P.mittel), sperr: 0.4 }), max = (seiten > 1 ? bx - 96 * sk : R.x + R.w - 10) - R.x - 10, text = gross(L.fuss);
    if (Z.breite(text, s) <= max * 1.1) Z.text(R.x + 10, fy, text, { ...s, max });
    else { const s2 = { ...s, px: s.px * 0.95 }; umbruch(Z, text, max, s2, 2).forEach((z, i) => Z.text(R.x + 10, fy + (i * 11 - 5.5) * sk, z, { ...s2, max })); }
  }
}

/* ---------------------------------------------------------------- Kampf und Turm: Schiff im Schildring, Bordwaffen, Abwehr.
   Zeigt ein Gerät das Schiff schon in einem festen Fenster (k.schiffFest), steht es in keiner Grafik ein zweites Mal:
   Kampf und Turm zeigen dann den Raketenwarner, Scan ein Dreieck als eigene Position, Bergbau und Bergung den Strahlkopf. */
// Eigene Position als kleines Dreieck, der Bug zeigt nach oben
function eigenMarke(k, cx, cy, g, farbe) {
  const { c, P } = k; c.strokeStyle = farbe || P.hell; c.lineWidth = 1.4 * P.sk; c.setLineDash([]); c.lineJoin = 'miter';
  c.beginPath(); c.moveTo(cx, cy - g); c.lineTo(cx + g * 0.72, cy + g * 0.8); c.lineTo(cx, cy + g * 0.36); c.lineTo(cx - g * 0.72, cy + g * 0.8); c.closePath(); c.stroke();
}
/* Raketenwarner: Rundbild mit Kursring. Das Spiel meldet nur, ob eine Rakete erfasst hat oder anfliegt, keine Richtung und
   keine Entfernung. Darum färbt sich das ganze Rundbild, eine Peilung zeigt es nicht (Schema).
   Ruhe: Der Suchstrahl läuft um. Erfasst: Strahl und Ringe gelb. Im Anflug: Rote Ringe laufen auf die eigene Position zu,
   jede Sekunde einer. Ohne Bewegung stehen die Ringe still, der Strahl fehlt. */
function warner(k, cx, cy, r, m) {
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
function kampf(k) {
  const { c, Z, P, W, blink } = k, sk = P.sk, [A, B] = teile(k.R, 0.46, 0.5), eng = B.y > A.y, fest = k.schiffFest, m = W.leuchten.misl;
  // Nebeneinander steht der Ring mittig und die Bedrohung darunter. Übereinander (schmales Feld) steht der Ring links, daneben Angaben, Bedrohung und Täuschkörper.
  const T = eng ? { x: A.x + Math.round(A.w * 0.5), y: A.y, w: A.w - Math.round(A.w * 0.5), h: A.h } : A;
  const cx = eng ? A.x + A.w * 0.25 : A.x + A.w / 2, cy = A.y + A.h / 2 + (eng ? 2 : 6) * sk;
  const r = fest ? (eng ? Math.min(A.w * 0.25 - 22 * sk, (A.h - 50 * sk) / 2) : Math.min(A.w / 2 - 34 * sk, A.h / 2 - 58 * sk)) // der Raketenwarner füllt das Feld, die Bedrohung steht in ihm
    : eng ? Math.min(A.w * 0.25 - 46 * sk, (A.h - 96 * sk) / 2) : Math.min(A.w / 2 - 52 * sk, A.h / 2 - 84 * sk); // die Zahlen der Schildseiten stehen außen am Ring, darunter bleibt Platz für die Bedrohung
  if (fest) warner(k, cx, cy, r, m);
  else {
    kranz(k, cx, cy, r + 12 * sk, W.kurs); schildRing(k, cx, cy, r);
    schiffsBild(k, cx, cy, r * 1.5, r * 1.5, r * 0.8);
    for (const [key, a0, a1] of W.schild.bogen) { const mi = (a0 + a1) / 2 * D, v = W.schild[key], rt = r + 34 * sk; Z.text(cx + rt * Math.sin(mi), cy - rt * Math.cos(mi) + 5 * sk, zahl(v) ? String(Math.round(v)) : '--', st(P, 15, { farbe: stand(P, v), aus: 'm' })); }
  }
  if (fest) { marke(k, T, G('Raketenwarner'), G(m === 2 ? 'Im Anflug' : m === 1 ? 'Erfasst' : 'Keine Bedrohung'), m === 2 ? P.rot : m === 1 ? P.warn : P.klar); schema(k, A, G('Schema') + ' · ' + G('Die Richtung meldet das Spiel nicht')); }
  else marke(k, T, G('Schild und Rumpf'), W.schild.da ? G('Schild') + ' ' + pz(W.schild.ges) + ' · ' + G('Rumpf') + ' ' + pz(W.rumpf) : G('Rumpf') + ' ' + pz(W.rumpf), stand(P, Math.min(zahl(W.schild.ges) ? W.schild.ges : 100, zahl(W.rumpf) ? W.rumpf : 100)));
  // Bedrohung: unter dem Ring oder neben ihm, im Raketenwarner als Kasten in dessen unterer Hälfte
  const bw = fest ? Math.min(r * 1.5, 250 * sk) : Math.min(T.w - 28 * sk, 250 * sk), mittig = fest || !eng, bx = mittig ? cx - bw / 2 : T.x + 14 * sk, by = fest ? cy + r * 0.42 : eng ? T.y + 54 * sk : A.y + A.h - 30 * sk, bm = bx + bw / 2;
  if (fest && m) { c.fillStyle = '#000'; c.fillRect(bx - 3, by - 3, bw + 6, 20 * sk + 6); }
  if (m === 2) { if (blink) Z.invers(bx, by, bw, 20 * sk, G('Rakete im Anflug'), tt(P, 10.5, { flaeche: P.rot, tinte: P.rotTinte, aus: 'm', sperr: 2 })); else { Z.kasten(bx, by, bw, 20 * sk, P.rot, 2); Z.text(bm, by + 14 * sk, G('Rakete im Anflug'), tt(P, 10.5, { farbe: P.rot, aus: 'm', sperr: 2, max: bw - 10 })); } }
  else if (m === 1) { Z.kasten(bx, by, bw, 20 * sk, P.warn, 1); Z.text(bm, by + 14 * sk, G('Rakete erfasst uns'), tt(P, 10.5, { farbe: P.warn, aus: 'm', sperr: 2, max: bw - 10 })); }
  else if (!fest) Z.text(mittig ? bm : bx, by + 14 * sk, G('Keine Bedrohung'), st(P, 10.5, { farbe: P.matt, aus: mittig ? 'm' : 'l', sperr: 1.6, max: bw })); // der Raketenwarner nennt die Ruhe in seiner Beschriftung
  // Bordwaffen
  const x = B.x + 12 * sk, w = B.w - 24 * sk, L = W.waffen, zh = 18 * sk; let y = B.y + 20 * sk;
  const bereit = L.filter(q => q.bereit).length;
  Z.text(x, y, G('Bordwaffen'), st(P, 10.5, { farbe: P.mittel, sperr: 1.6 })); Z.text(x + w, y, L.length ? bereit + ' / ' + L.length + ' ' + G('Bereit') : '', st(P, 10.5, { farbe: P.klar, aus: 'r', sperr: 1 }));
  Z.linie(x, y + 6 * sk, x + w, y + 6 * sk, P.matt, 1); y += 24 * sk;
  const platz = Math.max(1, Math.floor((B.y + B.h - (eng ? 16 : 62) * sk - y) / zh) + 1), zeigt = L.length > platz ? L.slice(0, platz - 1) : L;
  for (const q of zeigt) {
    const wort = !q.an ? G('Ohne Strom') : q.bereit ? G('Bereit') : G('Nicht bereit'), farbe = !q.an ? P.matt : q.bereit ? P.hell : P.warn, s = st(P, 11.5, { sperr: 0.6 });
    if (q.imSatz) Z.flaeche(x, y - 8 * sk, 6 * sk, 6 * sk, farbe); else Z.kasten(x, y - 8 * sk, 6 * sk, 6 * sk, P.matt, 1);
    const bw2 = Z.text(x + w, y, wort, { ...s, farbe, aus: 'r' }), bg = q.gr ? Z.text(x + w - bw2 - 10 * sk, y, q.gr, { ...s, farbe: P.mittel, aus: 'r' }) + 10 * sk : 0;
    Z.text(x + 12 * sk, y, gross(q.name), { ...s, farbe: q.an ? P.klar : P.matt, max: w - bw2 - bg - 24 * sk }); y += zh;
  }
  if (!L.length) Z.text(x, y, gross(U('Keine Bordwaffen gemeldet.')), st(P, 11, { farbe: P.matt, max: w }));
  else if (L.length > zeigt.length) Z.text(x + 12 * sk, y, gross(U('… und ' + (L.length - zeigt.length) + ' weitere')), st(P, 11, { farbe: P.mittel }));
  // Täuschkörper
  const tx0 = eng ? T.x + 14 * sk : x, tw0 = eng ? T.w - 28 * sk : w, ty = eng ? T.y + T.h - 46 * sk : B.y + B.h - 44 * sk, tw = (tw0 - 8 * sk) / 2;
  [['Decoy', W.taeusch], ['Noise', W.stoer]].forEach(([n, v], i) => {
    const tx = tx0 + i * (tw + 8 * sk), leer = v === 0, zb = Z.text(tx + tw - 8 * sk, ty + 24 * sk, zahl(v) ? String(v) : '--', st(P, 19, { farbe: leer ? P.warn : P.hell, aus: 'r' }));
    Z.kasten(tx, ty, tw, 32 * sk, leer ? P.warn : P.matt, 1); Z.text(tx + 8 * sk, ty + 13 * sk, n.toUpperCase(), st(P, 10, { farbe: P.mittel, sperr: 1.4 }));
    if (tw >= 110 * sk) Z.text(tx + 8 * sk, ty + 26 * sk, G('An Bord'), st(P, 9, { farbe: P.matt, sperr: 0.6, max: tw - zb - 22 * sk })); // im schmalen Kästchen steht nur der Name
  });
}

/* ---------------------------------------------------------------- Scan: Rundsicht mit Suchstrahl (Schema), Zustand des Radars, Bedienhilfe */
function scan(k) {
  const { c, Z, P, W, t } = k, sk = P.sk, [A, B] = teile(k.R, 0.5, 0.56);
  const cx = A.x + A.w / 2, cy = A.y + A.h / 2 + 8 * sk, r = Math.min(A.w * 0.4, (A.h - 56 * sk) * 0.46), zs = W.meld.radr, laeuft = zs === 'NOMINAL' && !k.ruhig;
  for (const f of [1 / 3, 2 / 3, 1]) Z.kreis(cx, cy, r * f, f === 1 ? P.mittel : P.dunkel, 1, 0, Math.PI * 2, f === 1 ? null : [2, 4]);
  Z.linie(cx - r, cy, cx + r, cy, P.dunkel, 1); Z.linie(cx, cy - r, cx, cy + r, P.dunkel, 1);
  kranz(k, cx, cy, r + 3 * sk, W.kurs);
  // Scankegel nach vorn
  c.strokeStyle = P.mittel; c.lineWidth = 1; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + r * Math.sin(-18 * D), cy - r * Math.cos(18 * D)); c.moveTo(cx, cy); c.lineTo(cx + r * Math.sin(18 * D), cy - r * Math.cos(18 * D)); c.stroke(); c.setLineDash([]);
  Z.kreis(cx, cy, r * 0.86, P.klar, 1.4, (-18 - 90) * D, (18 - 90) * D);
  Z.text(cx, cy - r * 0.9 - 5 * sk, G('Scankegel'), st(P, 9.5, { farbe: P.mittel, aus: 'm', sperr: 1.2 }));
  // Suchstrahl mit Nachleuchten
  if (laeuft) { const a0 = (t * 70) % 360; for (let i = 0; i < 9; i++) { const a = (a0 - i * 3.2) * D; c.strokeStyle = i === 0 ? P.hell : i < 3 ? P.klar : i < 6 ? P.matt : P.dunkel; c.lineWidth = i === 0 ? 1.6 : 1; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + r * Math.sin(a), cy - r * Math.cos(a)); c.stroke(); } }
  c.fillStyle = '#000'; c.beginPath(); c.arc(cx, cy, r * (k.schiffFest ? 0.11 : 0.2), 0, 6.2832); c.fill();
  if (k.schiffFest) eigenMarke(k, cx, cy, r * 0.065); else schiffsBild(k, cx, cy, r * 0.34, r * 0.34, r * 0.19);
  const wort = zs === 'NOMINAL' ? 'Bereit' : zs === 'OFF' ? 'Aus' : zs ? 'Störung' : '--', farbe = zs === 'NOMINAL' ? P.hell : zs === 'OFF' ? P.matt : zs ? P.warn : P.matt;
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
   darum zeigt das Feld das Schiff, die Energie und die Warnung, wenn Kraftwerk oder Waffenenergie fehlen. */
// Strahlkopf: steht für den Bug, wo ein Gerät das Schiff schon in einem festen Fenster zeigt
function strahlkopf(k, cx, y, an) {
  const { Z, P } = k, sk = P.sk, farbe = an ? P.hell : P.klar;
  Z.kasten(cx - 9 * sk, y, 18 * sk, 14 * sk, farbe, 1.4); Z.kasten(cx - 40 * sk, y + 14 * sk, 80 * sk, 26 * sk, farbe, 1.4);   // Mündung und Kopf
  for (const s of [-1, 1]) { Z.linie(cx + s * 40 * sk, y + 27 * sk, cx + s * 64 * sk, y + 27 * sk, P.mittel, 1); Z.linie(cx + s * 64 * sk, y + 20 * sk, cx + s * 64 * sk, y + 34 * sk, P.mittel, 1); } // Halterung
  for (const dx of [-27, -16, -5, 5, 16, 27]) Z.linie(cx + dx * sk, y + 20 * sk, cx + dx * sk, y + 34 * sk, P.matt, 1);            // Kühlrippen
}
function arbeit(k) {
  const { c, Z, P, W, t, blink, def } = k, sk = P.sk, [A, B] = teile(k.R, 0.44, 0.5), art = def.art === 'salv' ? 'salv' : 'mine';
  const cx = A.x + A.w / 2, cy = A.y + A.h * 0.6, gr = Math.min(A.w * 0.62, A.h * 0.5), aktiv = W.op === (art === 'mine' ? 'MINING' : 'SALVAGE'), strom = aktiv && !W.energie;
  // Arbeitsstrahl vor dem Bug
  const bug = k.schiffFest ? A.y + A.h * 0.78 : cy - gr / 2, oben = A.y + (A.h > 300 * sk ? 58 : 44) * sk; // im hohen Feld tiefer, damit der Zielkreis die Zeile der Betriebsart nicht berührt
  for (let i = -2; i <= 2; i++) { const dx = i * (art === 'mine' ? 5 : 16) * sk; c.strokeStyle = strom ? (i === 0 ? P.hell : P.klar) : P.dunkel; c.lineWidth = i === 0 && strom ? 1.6 : 1; c.setLineDash(strom ? [6 + (k.ruhig ? 0 : (t * 9 + i) % 3 | 0), 4] : [2, 5]); c.beginPath(); c.moveTo(cx + dx * 0.15, bug - 4 * sk); c.lineTo(cx + dx, oben); c.stroke(); }
  c.setLineDash([]);
  Z.kreis(cx, oben, 10 * sk, strom ? P.klar : P.matt, 1, 0, Math.PI * 2, [3, 3]); Z.kreuz(cx, oben, 5 * sk, strom ? P.hell : P.matt, 1);
  if (k.schiffFest) strahlkopf(k, cx, bug, strom); else schiffsBild(k, cx, cy, gr, gr);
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
  hinweise(k, B, art === 'mine' ? [U('Laser, Gestein und Ladung meldet das Spiel nicht.')] : [U('Wie viel Material an Bord ist, meldet das Spiel nicht.')]);
}

/* ---------------------------------------------------------------- Tanks: Wasserstoff und Quantum-Treibstoff */
function tank(k) {
  const { c, Z, P, W } = k, R = k.R, sk = P.sk, S = W.sd, fuss = hinweise(k, R, [U('Den Durchfluss beim Betanken meldet das Spiel nicht.') + ' ' + U('Hier siehst du die eigenen Tanks.')]);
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

/* ---------------------------------------------------------------- Körper: Figur im Kampfanzug von vorn (eigene Zeichnung des Projekts), Rüstungsteile, Verletzungen */
const FIG = {
  head: [[[470, 150], [530, 150], [544, 172], [546, 214], [532, 246], [468, 246], [454, 214], [456, 172]]],
  torso: [[[414, 266], [586, 266], [600, 300], [592, 372], [566, 430], [434, 430], [408, 372], [400, 300]], [[440, 436], [560, 436], [552, 500], [448, 500]], [[436, 506], [564, 506], [576, 546], [424, 546]]],
  arm: [[[590, 262], [652, 274], [672, 318], [660, 356], [616, 344], [600, 300]], [[622, 350], [658, 360], [664, 446], [630, 452]], [[626, 484], [670, 480], [678, 566], [640, 574]], [[642, 580], [678, 574], [684, 612], [664, 632], [644, 620]]],
  leg: [[[504, 552], [574, 552], [582, 676], [526, 684]], [[524, 690], [584, 682], [590, 728], [530, 736]], [[530, 742], [590, 734], [582, 836], [540, 842]], [[538, 848], [584, 842], [606, 872], [606, 886], [534, 886]]],
  pack: [[[548, 232], [600, 232], [608, 262], [552, 262]]]
};
// Teil der Figur: [Vielecke, gespiegelt, Platz der Rüstung, Schlüssel der Verletzung]. Von vorn gesehen liegt der linke Arm rechts im Bild.
const FIG_TEILE = [[FIG.pack, 0, 'ruck', ''], [FIG.pack, 1, 'ruck', ''], [FIG.torso, 0, 'torso', 'Torso'], [FIG.head, 0, 'helm', 'Head'], [FIG.arm, 0, 'arme', 'Left arm'], [FIG.arm, 1, 'arme', 'Right arm'], [FIG.leg, 0, 'beine', 'Left leg'], [FIG.leg, 1, 'beine', 'Right leg']];
const FIG_SLOTS = [['helm', 'Helm', 546, 200], ['ruck', 'Rucksack', 606, 248], ['torso', 'Torso', 598, 330], ['arme', 'Arme', 670, 410], ['unter', 'Unteranzug', 556, 470], ['beine', 'Beine', 584, 620]];
function koerper(k) {
  const { c, Z, P, W, blink } = k, R = k.R, sk = P.sk, G0 = W.glog || {}, S = G0.slots || {}, ok = !!G0.ok, inj = G0.verletzt || {};
  const fh = R.h - 78 * sk, s = fh / 760, fx = R.x + Math.max(110 * sk, R.w * 0.2), X = x => fx + (x - 500) * s, Y = y => R.y + 46 * sk + (y - 140) * s;
  c.lineJoin = 'round'; c.setLineDash([]);
  for (const [teil, spiegel, slot, wund] of FIG_TEILE) {
    const v = wund && inj[wund] ? (inj[wund].sev === 'Severe' ? 3 : inj[wund].sev === 'Moderate' ? 2 : 1) : 0, hat = !ok || !!S[slot];
    for (const p of teil) {
      c.beginPath(); p.forEach((q, i) => { const px = X(spiegel ? 1000 - q[0] : q[0]), py = Y(q[1]); if (i) c.lineTo(px, py); else c.moveTo(px, py); }); c.closePath();
      if (v) { c.fillStyle = v === 3 ? P.rot : P.warn; c.globalAlpha = v === 3 && !blink ? 0.3 : 0.5; c.fill(); c.globalAlpha = 1; }
      c.strokeStyle = v ? (v === 3 ? P.rot : P.warn) : hat ? P.klar : P.dunkel; c.lineWidth = (v ? 1.6 : 1.2) * sk; c.stroke();
    }
  }
  // Visier und Kern der Rüstung
  c.strokeStyle = P.mittel; c.lineWidth = sk; c.beginPath(); [[464, 186], [536, 186], [540, 204], [520, 222], [480, 222], [460, 204]].forEach((q, i) => i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1]))); c.closePath(); c.stroke();
  c.beginPath(); [[500, 316], [514, 324], [514, 340], [500, 348], [486, 340], [486, 324]].forEach((q, i) => i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1]))); c.closePath(); c.stroke();
  marke(k, R, G('Kampfanzug von vorn'), W.spieler ? gross(W.spieler) : gross(U(sitzText())));
  // Rüstungsteile mit Bezugslinie
  const lx = fx + 215 * s + 26 * sk, lw = R.x + R.w - 12 * sk - lx, zeilen = FIG_SLOTS.length, zh = Math.min(48 * sk, (fh - 4 * sk) / zeilen); let n = 0;
  FIG_SLOTS.forEach(([slot, name, ax, ay], i) => {
    const it = S[slot], y = R.y + 52 * sk + i * zh; if (it) n++;
    Z.zug([[lx - 4 * sk, y + 6 * sk], [lx - 14 * sk, y + 6 * sk], [X(ax), Y(ay)]], it ? P.mittel : P.dunkel, 1); Z.punkt(X(ax), Y(ay), 2 * sk, it ? P.hell : P.matt);
    Z.text(lx, y + 4 * sk, G(name), st(P, 10, { farbe: P.mittel, sperr: 1.4 }));
    Z.text(lx, y + 19 * sk, it ? gross(it.n) : ok ? G('leer') : '--', st(P, 12, { farbe: it ? P.hell : P.matt, sperr: 0.6, max: lw }));
  });
  const fy = R.y + R.h - 12 * sk, il = Object.keys(inj).filter(q => INJ[q]);
  if (ok) Z.text(R.x + R.w - 12 * sk, R.y + 20 * sk, gross(UF('Rüstung {0} von 6', n)), st(P, 10.5, { farbe: n === 6 ? P.mittel : P.warn, aus: 'r', sperr: 1 }));
  Z.linie(R.x + 10, fy - 13 * sk, R.x + R.w - 10, fy - 13 * sk, P.dunkel, 1);
  Z.text(R.x + 12 * sk, fy, gross(!ok ? U('Game.log nicht gefunden, Ausrüstung nicht lesbar.') : il.length ? U('Verletzt:') + ' ' + il.map(q => U(INJ[q])).join(', ') : U('Keine Verletzung gemeldet. Quelle: Game.log.')), st(P, 10, { farbe: !ok || il.length ? P.warn : P.mittel, sperr: 0.4, max: R.w - 24 * sk }));
}

/* ---------------------------------------------------------------- Anlagen: Bereiche im Riss des Schiffs (Lage schematisch), daneben der Zustand jeder Anlage */
const ZONE = { pwr: 'kraftwerk', thr: 'triebwerke', wpn: 'waffen', cool: 'kuehler', radr: 'sensoren', shld: 'schildgen' };
function anlagen(k) {
  const { c, Z, P, W, blink } = k, sk = P.sk, [A, B] = teile(k.R, 0.46, 0.5);
  const cx = A.x + A.w / 2, cy = A.y + A.h / 2 + 10 * sk, gr = Math.min(A.w * 0.78, A.h - 76 * sk), bild = RISS.zeichnung(schiffsForm(W.klasse), Math.round(cx), Math.round(cy), Math.round(gr), Math.round(gr), 0);
  let Bp = PFADE.get(bild); if (!Bp) { Bp = { kontur: new Path2D(bild.kontur), linien: new Path2D(bild.linien), zonen: null }; PFADE.set(bild, Bp); }
  if (!Bp.zonen) { const zo = RISS.zonen(bild); Bp.zonen = {}; for (const q in zo) Bp.zonen[q] = new Path2D(zo[q]); }
  c.save(); c.clip(Bp.kontur);
  for (const q in Bp.zonen) {
    const key = ZONE[q], ein = q === 'qdrv' ? (W.sprung.zs ? W.sprung.zs !== 'OFF' : null) : W.anlagen[key], stufe = W.leuchten[q] || 0;
    c.fillStyle = stufe === 2 ? P.rot : stufe === 1 ? P.warn : ein ? P.flaeche : P.fein; c.globalAlpha = stufe === 2 ? (blink ? 0.75 : 0.35) : stufe === 1 ? 0.55 : ein ? 0.6 : ein === null ? 0.25 : 0.9; c.fill(Bp.zonen[q]);
    c.globalAlpha = 1; c.strokeStyle = stufe === 2 ? P.rot : stufe === 1 ? P.warn : ein ? P.klar : P.matt; c.lineWidth = 1; c.setLineDash(ein === 0 ? [3, 3] : []); c.stroke(Bp.zonen[q]);
  }
  c.restore(); c.setLineDash([]);
  c.lineJoin = 'round'; c.strokeStyle = P.mittel; c.lineWidth = sk; c.stroke(Bp.linien); c.strokeStyle = P.hell; c.lineWidth = 1.4 * sk; c.stroke(Bp.kontur);
  const an = ANLAGEN.filter(([q]) => W.anlagen[q]).length;
  marke(k, A, G('Anlagen im Riss'), W.strom ? gross(U(an + ' von ' + ANLAGEN.length + ' ein')) : '--'); schema(k, A, G('Schema') + ' · ' + G('Lage der Bereiche nicht maßstäblich'));
  const x = B.x + 12 * sk, w = B.w - 24 * sk, zh = Math.min(22 * sk, (B.h - 64 * sk) / (ANLAGEN.length + 1)); let y = B.y + 20 * sk;
  Z.text(x, y, G('Anlage'), st(P, 10.5, { farbe: P.mittel, sperr: 1.6 })); Z.text(x + w, y, G('Energie'), st(P, 10.5, { farbe: P.mittel, aus: 'r', sperr: 1.6 })); Z.linie(x, y + 6 * sk, x + w, y + 6 * sk, P.matt, 1); y += 8 * sk + zh;
  const zeile = (name, ein, stufe) => {
    const wort = stufe === 2 ? G('Störung') : stufe === 1 ? G('Hinweis') : ein === null ? '--' : G(ein ? 'Ein' : 'Aus'), farbe = stufe === 2 ? P.rot : stufe === 1 ? P.warn : ein === null ? P.matt : ein ? P.hell : P.mittel;
    if (stufe === 2 && blink) { Z.flaeche(x - 3 * sk, y - 12 * sk, w + 6 * sk, 16 * sk, P.rot); Z.text(x, y, G(name), st(P, 12, { farbe: P.rotTinte, sperr: 0.8, fett: 0.5 })); Z.text(x + w, y, wort, st(P, 12, { farbe: P.rotTinte, aus: 'r', fett: 0.5 })); }
    else paar(k, x, y, w, G(name), wort, farbe, 12);
    y += zh;
  };
  for (const [key, name, , lampe] of ANLAGEN) zeile(name, W.anlagen[key], lampe ? W.leuchten[lampe] : 0);
  zeile('Quantumantrieb', W.sprung.zs ? (W.sprung.zs !== 'OFF' ? 1 : 0) : null, W.leuchten.qdrv);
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
    for (const [n, v] of w0.zeilen.slice(0, hoch && arten.length > 1 ? 2 : 5)) { if (y > R.y + (hoch ? (i + 1) * oben / arten.length : oben) - 4 * sk) break; paar(k, x, y, w, G(n), gross(U(String(v))), P.hell, 11); y += zh; }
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
  Z.text(x, y, gross(U('Die Uhr läuft nur hier: Tippe mit, wenn du im Spiel auslöst.')), st(P, 10, { farbe: P.mittel, sperr: 0.4, max: w })); y += 18 * sk;
  // Was vor dem Auslösen selbst zu prüfen ist
  for (const z of GERAET.vorher(Gr, W.f && W.f.vehicle && W.f.vehicle.state, W.f && W.f.actor && W.f.actor.state).filter(q => q[2] !== 'live')) { if (y > R.y + R.h - 6 * sk) break; paar(k, x, y, w, gross(U(z[0])), G(z[1]), z[2] === 'hinweis' ? P.warn : P.mittel, 10.5); y += 15 * sk; }
}

export const GRAFIK = { liste, kampf, scan, arbeit, tank, koerper, anlagen, geraet };
