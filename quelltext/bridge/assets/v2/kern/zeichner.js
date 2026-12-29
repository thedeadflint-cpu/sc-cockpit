/* Zeichenhilfen für die Bilder der Schirme (Canvas, logische Bildpunkte): Text mit Sperrung, Linien, Kästen,
   dazu die Laufschrift (Fernschreiber) und die Herzlinie. Leuchten, Unschärfe und Raster macht später die Röhre. */
import { klemme, RUHIG } from './engine.js';

export const SCHRIFT = { film: '"Michroma"', daten: '"Share Tech Mono"', schablone: '"Saira Stencil One"', segment: '"SCSegment"', fein: '"Oxanium"' };
// Sprache und Zahlenformat kommen aus dem gemeinsamen Teil der Seite (ui/gemeinsam.js): T übersetzt, LOC nennt das Zahlenformat.
const ORT = typeof LOC === 'string' ? LOC : 'de-DE';
// U übersetzt. Fehlt im Englischen der Eintrag in normaler Schreibung, gilt der GROSS geschriebene (so stand er in der
// früheren MFD-Ansicht: dieselben Beschriftungen, einmal gepflegt). Auf den Schirmen steht ohnehin alles in Großbuchstaben.
export const U = typeof T !== 'function' ? s => s : typeof LANG === 'string' && LANG === 'en' ? s => {
  const e = T(s); if (e !== s || typeof s !== 'string') return e;
  const g = s.toUpperCase(); if (g === s) return e;
  const f = T(g); return f === g ? e : f;
} : s => T(s);
export const G = s => U(s).toUpperCase();                                      // übersetzen, dann GROSS (erst T, dann toUpperCase)
export const UF = (s, ...a) => typeof Tf === 'function' ? Tf(s, ...a) : s.replace(/\{(\d)\}/g, (m, i) => a[i] == null ? '' : a[i]);   // übersetzen und Platzhalter {0}, {1} füllen
export const GF = (s, ...a) => UF(s, ...a).toUpperCase();
// Daten (Namen von Schiffen, Orten, Waren) laufen nicht durch die Übersetzung: roh = true setzt sie nur groß
export const GR = (s, roh) => roh ? String(s == null ? '' : s).toUpperCase() : G(String(s == null ? '' : s));
// Zeichen, die den Schriften der Anzeige fehlen (Pfeile, Ungefähr-Zeichen), durch vorhandene ersetzen
export const sauber = s => String(s == null ? '' : s).replace(/\s*[→›]\s*/g, ' > ').replace(/≈\s*/g, 'ca. ').replace(/[←↑↓✓]/g, '');
export const NF0 = new Intl.NumberFormat(ORT, { maximumFractionDigits: 0 });
export const NF1 = new Intl.NumberFormat(ORT, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const NF2 = new Intl.NumberFormat(ORT, { maximumFractionDigits: 2 });
export const NF3 = new Intl.NumberFormat(ORT, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
export const zahl = v => typeof v === 'number' && isFinite(v);
// Zahl oder Strich, wenn das Spiel nichts meldet
export const n0 = v => zahl(v) ? NF0.format(v) : '--';
export const n1 = v => zahl(v) ? NF1.format(v) : '--';
export const proz = v => zahl(v) ? Math.round(v) + ' %' : '--';
export const zwei = n => String(Math.floor(n)).padStart(2, '0');
export const dauer = s => { if (!zahl(s)) return '--:--'; s = Math.max(0, Math.floor(s)); return s >= 3600 ? Math.floor(s / 3600) + ':' + zwei(s % 3600 / 60) + ':' + zwei(s % 60) : zwei(s / 60) + ':' + zwei(s % 60); };
// Strecke in der Schreibweise der anderen Ansichten: m, km, Tsd. km, Mio. km
export const strecke = m => { if (!zahl(m) || Math.abs(m) >= 1e15) return '--'; const a = Math.abs(m); return a < 1e3 ? Math.round(m) + ' m' : a < 1e6 ? NF1.format(m / 1e3) + ' km' : a < 1e9 ? NF1.format(m / 1e6) + ' ' + U('Tsd. km') : NF1.format(m / 1e9) + ' ' + U('Mio. km'); };

export async function ladeSchriften() {
  const alle = Object.values(SCHRIFT).map(f => document.fonts.load('16px ' + f, 'AÄ09').catch(() => null));
  alle.push(document.fonts.load('600 16px "Oxanium"', 'A0').catch(() => null), document.fonts.load('700 16px "Oxanium"', 'A0').catch(() => null));
  await Promise.all(alle);
}

// Gemessene Textbreiten: Dieselben Beschriftungen kommen mit jedem Bild wieder
const BREITEN = new Map();
/* Gemessen wird auf einer eigenen kleinen Fläche, nie auf der, die gerade bemalt wird. Eine Messung stellt die Schrift um. Auf
   einer Spur stünde das in der Aufzeichnung, aber nur beim ersten Mal, denn danach kennt BREITEN den Text. Dieselbe Zeichnung
   bekäme so zwei verschiedene Kennungen, und ihr Fenster würde nach jedem neuen Text ein zweites Mal gemalt und hochgeladen. */
let MASS = null;
export class Zeichner {
  constructor(ctx) { this.c = ctx; this.sperrOk = 'letterSpacing' in ctx; this.rx = 0; this.ry = 0; }
  /* Raster der Zeichenfläche: sx, sy = Punkte der Zeichenfläche je logischem Punkt. Ist es gesetzt, rasten waagerechte und
     senkrechte Linien, Kästen, Flächen und die Grundlinie der Schrift auf ganze Punkte ein. So bleiben feine Linien auch dann
     scharf und gleich hell, wenn das Bild in einem krummen Maßstab gezeichnet wird (ein Schirm, der dem Bildschirm Punkt auf Punkt folgt). */
  raster(sx, sy) { this.rx = sx || 0; this.ry = sy || sx || 0; }
  // Dicke in ganzen Punkten der Zeichenfläche (mindestens einer) und die Mitte einer Linie dieser Dicke
  #dick(d, s) { return Math.max(1, Math.round(d * s)); }
  #mitte(v, n, s) { return (n % 2 ? Math.floor(v * s) + 0.5 : Math.round(v * s)) / s; }
  // Liniendicke für eigene Pfade: auf ganze Punkte der Zeichenfläche gerundet
  dicke(d) { return this.rx ? this.#dick(d, this.rx) / this.rx : d; }
  font(f, px, gewicht = 400) { this.c.font = gewicht + ' ' + px + 'px ' + (SCHRIFT[f] || f); }
  // Breite eines Textes ohne den Abstand hinter dem letzten Zeichen
  breite(s, { f = 'daten', px = 12, sperr = 0, gewicht = 400 } = {}) {
    s = String(s); const merk = f + '|' + px + '|' + gewicht + '|' + s; let b = BREITEN.get(merk);
    if (b === undefined) {
      const m = MASS || (MASS = document.createElement('canvas').getContext('2d'));   // ihre Sperrung bleibt immer 0
      m.font = gewicht + ' ' + px + 'px ' + (SCHRIFT[f] || f); b = m.measureText(s).width;
      if (BREITEN.size > 6000) BREITEN.clear(); BREITEN.set(merk, b);
    }
    return b + sperr * Math.max(0, s.length - 1);
  }
  // Stil so anpassen, dass der Text in max Einheiten passt: erst die Sperrung zurücknehmen, dann die Schrift verkleinern (bis 62 %)
  passend(s, o, max) {
    if (!(max > 0) || this.breite(s, o) <= max) return o;
    const n = Math.max(1, String(s).length - 1); let p = { ...o };
    if (p.sperr > 0) { p.sperr = Math.max(0, p.sperr - (this.breite(s, p) - max) / n); if (this.breite(s, p) <= max) return p; }
    const px0 = p.px || 12; for (let i = 0; i < 12 && this.breite(s, p) > max && p.px > px0 * 0.62; i++) p.px = Math.max(px0 * 0.62, (p.px || 12) * Math.max(0.8, max / this.breite(s, p)));
    return p;
  }
  // Text so kürzen, dass er in max Einheiten passt (mit … am Ende)
  kurz(s, max, o) {
    s = String(s == null ? '' : s); if (this.breite(s, o) <= max) return s;
    let a = 0, b = s.length; while (a < b) { const m = (a + b + 1) >> 1; if (this.breite(s.slice(0, m).trimEnd() + '…', o) <= max) a = m; else b = m - 1; }
    return a > 0 ? s.slice(0, a).trimEnd() + '…' : '';
  }
  // Text setzen. aus: 'l' links, 'm' mittig, 'r' rechts. sperr: Abstand zwischen den Zeichen. max: größte Breite. Gibt die Breite zurück.
  text(x, y, s, o = {}) {
    s = String(s); if (o.max) { o = this.passend(s, o, o.max); if (this.breite(s, o) > o.max) s = this.kurz(s, o.max, o); }
    const { f = 'daten', px = 12, farbe = '#fff', aus = 'l', sperr = 0, gewicht = 400, fett = 0 } = o, c = this.c;
    const b = this.breite(s, o), x0 = aus === 'l' ? x : aus === 'm' ? x - b / 2 : x - b;
    if (this.ry) y = Math.round(y * this.ry) / this.ry;
    this.font(f, px, gewicht); c.fillStyle = farbe; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    if (fett) { c.strokeStyle = farbe; c.lineWidth = fett; c.lineJoin = 'round'; c.setLineDash([]); }
    if (!sperr) { if (this.sperrOk) c.letterSpacing = '0px'; c.fillText(s, x0, y); if (fett) c.strokeText(s, x0, y); }
    else if (this.sperrOk) { c.letterSpacing = sperr + 'px'; c.fillText(s, x0, y); if (fett) c.strokeText(s, x0, y); c.letterSpacing = '0px'; }
    else { let p = x0; for (const z of s) { c.fillText(z, p, y); p += c.measureText(z).width + sperr; } }
    return b;
  }
  linie(x1, y1, x2, y2, farbe, dicke = 1, strich = null) {
    const c = this.c;
    if (this.rx && (x1 === x2 || y1 === y2)) { // gerade Linie: auf das Raster
      if (y1 === y2) { const n = this.#dick(dicke, this.ry); y1 = y2 = this.#mitte(y1, n, this.ry); dicke = n / this.ry; x1 = Math.round(x1 * this.rx) / this.rx; x2 = Math.round(x2 * this.rx) / this.rx; }
      else { const n = this.#dick(dicke, this.rx); x1 = x2 = this.#mitte(x1, n, this.rx); dicke = n / this.rx; y1 = Math.round(y1 * this.ry) / this.ry; y2 = Math.round(y2 * this.ry) / this.ry; }
    }
    c.strokeStyle = farbe; c.lineWidth = dicke; c.setLineDash(strich || []); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); if (strich) c.setLineDash([]);
  }
  /* Feine gerade Linie als Fläche, waagerecht oder senkrecht, so dick und an derselben Stelle wie linie() sie zieht. Eine Fläche
     deckt ihre Punkte ganz und färbt keinen daneben, eine gezogene Linie kann am Nachbarpunkt einen Hauch hinterlassen. Für Linien
     an der Grenze zu einem Feld, das für sich neu gemalt wird (siehe „Malen“ in typ/c.js). */
  kante(x1, y1, x2, y2, farbe, dicke = 1) {
    if (!this.rx || (x1 !== x2 && y1 !== y2)) { this.linie(x1, y1, x2, y2, farbe, dicke); return; }
    const c = this.c, sx = this.rx, sy = this.ry; c.fillStyle = farbe;
    if (y1 === y2) { const n = this.#dick(dicke, sy), o = Math.round(this.#mitte(y1, n, sy) * sy - n / 2), a = Math.round(x1 * sx), b = Math.round(x2 * sx); c.fillRect(a / sx, o / sy, (b - a) / sx, n / sy); }
    else { const n = this.#dick(dicke, sx), l = Math.round(this.#mitte(x1, n, sx) * sx - n / 2), a = Math.round(y1 * sy), b = Math.round(y2 * sy); c.fillRect(l / sx, a / sy, n / sx, (b - a) / sy); }
  }
  zug(pts, farbe, dicke = 1, zu = false) { const c = this.c; if (!pts.length) return; c.strokeStyle = farbe; c.lineWidth = dicke; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); if (zu) c.closePath(); c.stroke(); }
  kasten(x, y, w, h, farbe, dicke = 1) {
    const c = this.c; c.strokeStyle = farbe; c.setLineDash([]);
    if (this.rx) {
      const sx = this.rx, sy = this.ry, n = this.#dick(dicke, sx), x0 = Math.round(x * sx), y0 = Math.round(y * sy), x1 = Math.max(x0 + 2 * n, Math.round((x + w) * sx)), y1 = Math.max(y0 + 2 * n, Math.round((y + h) * sy));
      // der Rahmen als vier Flächen: So ist er auf jeder Seite genau n Punkte dick, auch wenn sx und sy sich leicht unterscheiden
      c.fillStyle = farbe; c.fillRect(x0 / sx, y0 / sy, (x1 - x0) / sx, n / sy); c.fillRect(x0 / sx, (y1 - n) / sy, (x1 - x0) / sx, n / sy);
      c.fillRect(x0 / sx, (y0 + n) / sy, n / sx, (y1 - y0 - 2 * n) / sy); c.fillRect((x1 - n) / sx, (y0 + n) / sy, n / sx, (y1 - y0 - 2 * n) / sy);
      return;
    }
    c.lineWidth = dicke; c.strokeRect(x + dicke / 2, y + dicke / 2, w - dicke, h - dicke);
  }
  flaeche(x, y, w, h, farbe) {
    const c = this.c; c.fillStyle = farbe;
    if (this.rx) { const sx = this.rx, sy = this.ry, x0 = Math.round(x * sx), y0 = Math.round(y * sy), x1 = Math.max(x0 + (w > 0 ? 1 : 0), Math.round((x + w) * sx)), y1 = Math.max(y0 + (h > 0 ? 1 : 0), Math.round((y + h) * sy)); c.fillRect(x0 / sx, y0 / sy, (x1 - x0) / sx, (y1 - y0) / sy); return; }
    c.fillRect(x, y, w, h);
  }
  // Für eigene Pfade: px, py legen eine feine Linie auf die Mitte eines Punkts der Zeichenfläche, gx, gy eine Kante auf die Grenze zwischen zwei Punkten
  px(v) { return this.rx ? (Math.floor(v * this.rx) + 0.5) / this.rx : v; }
  py(v) { return this.ry ? (Math.floor(v * this.ry) + 0.5) / this.ry : v; }
  gx(v) { return this.rx ? Math.round(v * this.rx) / this.rx : v; }
  gy(v) { return this.ry ? Math.round(v * this.ry) / this.ry : v; }
  kreis(x, y, r, farbe, dicke = 1, a0 = 0, a1 = Math.PI * 2, strich = null) { const c = this.c; c.strokeStyle = farbe; c.lineWidth = dicke; c.setLineDash(strich || []); c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke(); if (strich) c.setLineDash([]); }
  punkt(x, y, r, farbe) { const c = this.c; c.fillStyle = farbe; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill(); }
  // Führungspunkte zwischen Name und Wert
  punkte(x1, x2, y, farbe, abstand = 5) { const c = this.c; c.fillStyle = farbe; for (let x = Math.ceil(x1 / abstand) * abstand; x <= x2; x += abstand) c.fillRect(x, y - 1, 1, 1); }
  // Kreuzmarke wie auf Messbildern
  kreuz(x, y, r, farbe, dicke = 1) { this.linie(x - r, y, x + r, y, farbe, dicke); this.linie(x, y - r, x, y + r, farbe, dicke); }
  // Eckwinkel eines Felds
  ecken(x, y, w, h, l, farbe, dicke = 1) { const c = this.c; c.strokeStyle = farbe; c.lineWidth = dicke; c.setLineDash([]); c.beginPath(); for (const [ex, ey, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { c.moveTo(ex + sx * l, ey); c.lineTo(ex, ey); c.lineTo(ex, ey + sy * l); } c.stroke(); }
  // Inverses Feld: helle Fläche, dunkle Schrift
  invers(x, y, w, h, s, { flaeche = '#fff', tinte = '#000', f = 'daten', px = 12, sperr = 0, aus = 'l', rand = 5, gewicht = 400, hoch = 0, fett = f === 'daten' ? 0.55 : 0.3 } = {}) {
    this.flaeche(x, y, w, h, flaeche);
    const tx = aus === 'l' ? x + rand : aus === 'm' ? x + w / 2 : x + w - rand;
    this.text(tx, y + h / 2 + px * 0.36 + hoch, s, { f, px, farbe: tinte, aus, sperr, gewicht, fett, max: w - 2 * Math.min(rand, 4) });
  }
  // Waagerechter Balken aus Gliedern
  glieder(x, y, w, h, anteil, n, an, aus, luecke = 2) { const c = this.c, gw = (w - (n - 1) * luecke) / n, voll = Math.round(klemme(anteil, 0, 1) * n); for (let i = 0; i < n; i++) { c.fillStyle = i < voll ? an : aus; c.fillRect(x + i * (gw + luecke), y, gw, h); } }
  // Strichskala: waagerecht oder senkrecht
  skala(x, y, laenge, n, { senkrecht = false, lang = 6, kurz = 3, jede = 5, farbe = '#fff', dicke = 1, seite = 1 } = {}) {
    const c = this.c; c.strokeStyle = farbe; c.lineWidth = dicke; c.setLineDash([]); c.beginPath();
    for (let i = 0; i <= n; i++) { const p = i / n * laenge, l = (i % jede === 0 ? lang : kurz) * seite; if (senkrecht) { c.moveTo(x, y + p); c.lineTo(x + l, y + p); } else { c.moveTo(x + p, y); c.lineTo(x + p, y + l); } }
    c.stroke();
  }
  beschneide(x, y, w, h, f) { const c = this.c; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); try { f(); } finally { c.restore(); } }
}

/* Laufschrift: schreibt Zeilen Zeichen für Zeichen, wie die Antworten des Bordrechners in den Filmen der späten Siebziger.
   zeilen: [{t: Text, u: unterstrichen, k: Art, halt: Pause danach in ms}] oder einfache Texte.
   Der Umbruch misst die echte Breite der Schrift (miss), nicht die Zahl der Zeichen.
   wort(ab, dauer) meldet für den Ton jedes Wort, sobald sein erstes Zeichen geschrieben wird. dauer ist die Zeit, die das Wort
   zum Schreiben braucht, ab der Abstand zu jetzt, wenn in einem Bild mehrere Zeichen fällig sind (beides in Sekunden): So
   bleibt der Ton auch bei wenigen Bildern je Sekunde gleichmäßig.
   Nebenzeilen (neben: true, von schreibeNeben) sind Kulisse, siehe kulisse.js: Sie stehen als kurzer Block unter den echten
   Zeilen und rollen nur dort (höchstens nebenMax Zeilen samt der Zeile mit dem Schreibzeiger), sie lösen keinen Ton aus,
   und jede echte Zeile räumt sie weg. Der Verlauf der echten Zeilen (fertig) bleibt davon unberührt: Solange der Block
   steht, verdeckt er höchstens die ältesten echten Zeilen. */
export class Fernschreiber {
  constructor({ zeilen = 8, cps = 30, wort = null, miss = null, breite = 400, nebenMax = 4 } = {}) {
    this.max = zeilen; this.cps = cps; this.wort = wort; this.miss = miss; this.breite = breite; this.nebenMax = nebenMax;
    this.fertig = []; this.neben = []; this.rest = []; this.lauf = null; this.n = 0; this.acc = 0; this.pause = 0; this.pauseNeben = false; this.wartende = []; this.geaendert = true;
  }
  leere() { this.fertig = []; this.neben = []; this.rest = []; this.lauf = null; this.pause = 0; this.pauseNeben = false; this.acc = 0; this.#loese(); this.geaendert = true; }
  umbrich(zeilen) {
    const aus = [];
    for (let z of zeilen) {
      if (typeof z === 'string') z = { t: z };
      const worte = z.t.split(' '); let zeile = ''; const teile = [];
      for (const w of worte) { const probe = zeile ? zeile + ' ' + w : w; if (zeile && this.miss && this.miss(probe, z) > this.breite) { teile.push(zeile); zeile = w; } else zeile = probe; }
      teile.push(zeile);
      teile.forEach((t, i) => aus.push({ ...z, t, halt: i < teile.length - 1 ? 60 : z.halt }));
    }
    return aus;
  }
  schreibe(zeilen) { this.raeumeNeben(); this.rest.push(...this.umbrich(zeilen)); return new Promise(r => this.wartende.push(r)); }
  // Nebenzeilen warten nie hinter echten: Läuft oder wartet eine echte Zeile, werden sie nicht angenommen (Ergebnis false).
  schreibeNeben(zeilen) { if (this.beschaeftigt) return false; this.rest.push(...this.umbrich(zeilen).map(z => ({ ...z, neben: true }))); return true; }
  // Alle Nebenzeilen weg: die stehenden, die laufende und die wartenden
  raeumeNeben() {
    const lief = !!(this.lauf && this.lauf.neben);
    if (!lief && !this.neben.length && !this.pauseNeben && !this.rest.some(z => z.neben)) return;
    this.neben = []; this.rest = this.rest.filter(z => !z.neben);
    if (lief) { this.lauf = null; this.acc = 0; }
    if (lief || this.pauseNeben) { this.pause = 0; this.pauseNeben = false; }
    this.geaendert = true;
  }
  setze(zeilen) { this.leere(); this.fertig = this.umbrich(zeilen).slice(-(this.max - 1)); this.geaendert = true; }
  get beschaeftigt() { return !!((this.lauf && !this.lauf.neben) || this.rest.some(z => !z.neben)); } // eine echte Meldung läuft oder wartet
  get schreibt() { return !!(this.lauf || this.rest.length); }                                          // irgendetwas läuft oder wartet, auch Kulisse
  #loese() { const w = this.wartende; this.wartende = []; for (const r of w) r(); }
  // Für den Ton: Beginnt mit dem Zeichen i ein Wort, die Zahl seiner Zeichen, sonst 0
  #wortAb(zs, i) {
    if (zs[i] === ' ' || (i > 0 && zs[i - 1] !== ' ')) return 0;
    let w = 1; while (i + w < zs.length && zs[i + w] !== ' ') w++;
    return w;
  }
  schritt(dt) {
    if (RUHIG.matches) { // Bewegung reduzieren: Der Text steht sofort da, ohne Tippen und ohne Pausen zwischen den Zeilen
      if (this.lauf || this.rest.length || this.neben.length) { // Nebenzeilen entfallen dabei ganz
        if (this.lauf && !this.lauf.neben) this.fertig.push(this.lauf); this.fertig.push(...this.rest.filter(z => !z.neben)); this.lauf = null; this.rest = []; this.neben = [];
        while (this.fertig.length > this.max - 1) this.fertig.shift(); this.geaendert = true;
      }
      this.pause = 0; this.pauseNeben = false; if (this.wartende.length) this.#loese(); return;
    }
    if (this.pause > 0) { this.pause -= dt * 1000; return; }
    if (this.wartende.length && !this.beschaeftigt) this.#loese(); // die echten Zeilen sind geschrieben, auch wenn danach Kulisse läuft
    if (!this.lauf) { if (!this.rest.length) return; this.lauf = this.rest.shift(); this.n = 0; this.acc = 0; this.geaendert = true; }
    const L = this.lauf, zs = [...L.t], len = zs.length; let nr = 0;
    if (window.SCHNELL) this.n = len;
    else { this.acc += dt * this.cps; while (this.acc >= 1 && this.n < len) { this.acc -= 1; this.n++; this.geaendert = true; const w = this.wort && !L.neben ? this.#wortAb(zs, this.n - 1) : 0; if (w) this.wort(nr / this.cps, w / this.cps); nr++; } }
    if (this.n >= len) {
      if (L.neben) { this.neben.push(L); while (this.neben.length > this.nebenMax - 1) this.neben.shift(); }
      else { this.fertig.push(L); while (this.fertig.length > this.max - 1) this.fertig.shift(); }
      this.lauf = null; this.pause = window.SCHNELL ? 0 : (L.halt !== undefined ? L.halt : 140); this.pauseNeben = !!L.neben; this.geaendert = true;
    }
  }
  // Sichtbare Zeilen: [{t, u, k, neben, zeiger}], die letzte trägt den Schreibzeiger
  sicht() {
    const z = [...this.fertig, ...this.neben].map(l => ({ ...l }));
    if (this.lauf) z.push({ ...this.lauf, t: [...this.lauf.t].slice(0, this.n).join(''), zeiger: true }); else z.push({ t: '', zeiger: true });
    return z.slice(-this.max);
  }
}

/* Herzlinie: der Puls als wandernde Spur. Stirbt der Pilot, werden die Ausschläge flach, die Linie läuft noch
   einen Durchgang gerade weiter und erlischt. */
export class Herzlinie {
  constructor({ w = 200, h = 48, bpm = 84, durchgang = 4.2 } = {}) {
    this.w = w; this.h = h; this.ys = new Float32Array(w).fill(NaN); this.kopf = 0; this.phase = 0; this.bpm = bpm; this.durchgang = durchgang;
    this.staerke = 1; this.helligkeit = 1; this.tot = false; this.totSeit = 0; this.rest = 0;
  }
  welle(p) { const g = (m, b, a) => a * Math.exp(-((p - m) ** 2) / (2 * b * b)); return g(0.16, 0.035, 0.12) - g(0.265, 0.011, 0.16) + g(0.29, 0.011, 1) - g(0.318, 0.013, 0.28) + g(0.52, 0.055, 0.24); }
  sterbe() { this.tot = true; this.totSeit = 0; }
  lebe() { this.tot = false; this.staerke = 1; this.helligkeit = 1; this.ys.fill(NaN); this.kopf = 0; }
  schritt(dt) {
    const tempo = this.w / this.durchgang, n = tempo * dt + this.rest, ganz = Math.floor(n); this.rest = n - ganz;
    const bps = (this.tot ? 62 : this.bpm) / 60;
    for (let i = 0; i < ganz; i++) {
      this.phase += bps / tempo; if (this.phase >= 1) { this.phase -= 1; if (this.tot) this.staerke *= 0.32; }
      if (this.tot && this.staerke < 0.04) this.staerke = 0;
      this.ys[this.kopf] = this.h * 0.66 - this.welle(this.phase) * this.staerke * this.h * 0.58; this.kopf = (this.kopf + 1) % this.w;
    }
    if (this.tot) { this.totSeit += dt; if (this.staerke === 0) this.helligkeit = klemme(1 - (this.totSeit - 4.2) / 2.2, 0, 1); }
  }
  vorlauf(sek) { for (let t = 0; t < sek; t += 1 / 60) this.schritt(1 / 60); }
  // Zeichnet die Spur in fünf Helligkeitsstufen, die jüngste Stelle am hellsten, davor der Leuchtpunkt
  zeichne(c, x, y, farben, dicke = 1.4) {
    if (this.helligkeit <= 0) return;
    const w = this.w, luecke = Math.max(6, w * 0.05), stufen = farben.length;
    c.lineWidth = dicke; c.lineJoin = 'round'; c.setLineDash([]);
    for (let s = 0; s < stufen; s++) {
      c.strokeStyle = farben[s]; c.globalAlpha = this.helligkeit; c.beginPath(); let offen = false;
      for (let k = Math.floor(luecke); k < w; k++) {
        const i = (this.kopf + k) % w, v = this.ys[i], st = Math.min(stufen - 1, Math.floor(k / w * stufen));
        if (st !== s || isNaN(v) || i === 0) { offen = false; if (st === s && !isNaN(v)) { c.moveTo(x + i, y + v); offen = true; } continue; }
        if (!offen) { const vi = (i - 1 + w) % w, vv = this.ys[vi]; if (!isNaN(vv) && i > 0) { c.moveTo(x + i - 1, y + vv); c.lineTo(x + i, y + v); } else c.moveTo(x + i, y + v); offen = true; } else c.lineTo(x + i, y + v);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    const hx = (this.kopf - 1 + w) % w, hy = this.ys[hx];
    if (!isNaN(hy) && this.helligkeit > 0.2) { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + hx, y + hy, dicke * 1.5, 0, 6.2832); c.fill(); }
  }
}
