/* Drahtgitter- und Vektorgrafik für die Schirme: Himmelskörper mit Höhenlinien, Schiff als Riss und als Körper,
   Gelände, Bahnbild, Sprungtunnel, Sternkarte. Gerechnet wird in 3D, gezeichnet als Linien in das Bild einer Röhre.
   Alle Formen sind eigene Zeichnungen oder aus Zufallszahlen erzeugt, nichts stammt aus dem Spiel oder aus Filmen. */

/* ---------------------------------------------------------------- Rauschen (für Höhenlinien und Gelände) */
function wuerfel(x, y, z, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function rausch3(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), w = t => t * t * (3 - 2 * t), u = w(x - xi), v = w(y - yi), q = w(z - zi), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(wuerfel(xi, yi, zi, s), wuerfel(xi + 1, yi, zi, s), u), m(wuerfel(xi, yi + 1, zi, s), wuerfel(xi + 1, yi + 1, zi, s), u), v),
    m(m(wuerfel(xi, yi, zi + 1, s), wuerfel(xi + 1, yi, zi + 1, s), u), m(wuerfel(xi, yi + 1, zi + 1, s), wuerfel(xi + 1, yi + 1, zi + 1, s), u), v), q);
}
export function fbm(x, y, z, s, oktaven = 4) { let a = 0, st = 0.5, sum = 0; for (let i = 0; i < oktaven; i++) { a += rausch3(x, y, z, s + i * 17) * st; sum += st; x *= 2.03; y *= 2.03; z *= 2.03; st *= 0.5; } return a / sum; }
export function saat(text) { let h = 2166136261; for (const z of String(text)) { h ^= z.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000; }

/* ---------------------------------------------------------------- Himmelskörper: Gradnetz und Höhenlinien auf einer Kugel
   Die Höhenlinien sind erfunden (aus dem Namen des Körpers als Startwert), also ein Schema und keine Karte. */
export class Globus {
  constructor(name = 'x', { stufen = [0.47, 0.54, 0.61], nLon = 132, nLat = 66, frequenz = 2.1 } = {}) {
    const s = saat(name), D = Math.PI / 180;
    const P = (lon, lat) => { const cl = Math.cos(lat); return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)]; };
    const wert = [];
    for (let j = 0; j <= nLat; j++) { const lat = (j / nLat - 0.5) * Math.PI, zeile = new Float32Array(nLon + 1); for (let i = 0; i <= nLon; i++) { const p = P(i / nLon * 2 * Math.PI, lat); zeile[i] = fbm(p[0] * frequenz + 7, p[1] * frequenz + 3, p[2] * frequenz + 11, s); } wert.push(zeile); }
    // Höhenlinien: je Gitterzelle die Schnittpunkte der Schwelle auf den Kanten verbinden
    this.linien = stufen.map(schwelle => {
      const seg = [];
      for (let j = 0; j < nLat; j++) for (let i = 0; i < nLon; i++) {
        const a = wert[j][i], b = wert[j][i + 1], c = wert[j + 1][i + 1], d = wert[j + 1][i], pts = [];
        const kante = (v1, v2, i1, j1, i2, j2) => { if ((v1 < schwelle) !== (v2 < schwelle)) { const t = (schwelle - v1) / (v2 - v1); pts.push(P((i1 + (i2 - i1) * t) / nLon * 2 * Math.PI, ((j1 + (j2 - j1) * t) / nLat - 0.5) * Math.PI)); } };
        kante(a, b, i, j, i + 1, j); kante(b, c, i + 1, j, i + 1, j + 1); kante(c, d, i + 1, j + 1, i, j + 1); kante(d, a, i, j + 1, i, j);
        if (pts.length >= 2) seg.push(pts[0], pts[1]); if (pts.length === 4) seg.push(pts[2], pts[3]);
      }
      return seg;
    });
    // Gradnetz
    this.netz = [];
    for (let la = -75; la <= 75; la += 15) { const z = []; for (let lo = 0; lo <= 360; lo += 4) z.push(P(lo * D, la * D)); this.netz.push({ pts: z, haupt: la === 0 }); }
    for (let lo = 0; lo < 360; lo += 15) { const z = []; for (let la = -90; la <= 90; la += 4) z.push(P(lo * D, la * D)); this.netz.push({ pts: z, haupt: lo === 0 }); }
  }
  // dreh, neig, roll in Bogenmaß. farben: {netz, haupt, rand, stufen: [..]}
  zeichne(c, { cx, cy, r, dreh = 0, neig = 0.4, roll = 0, farben, dicke = 1, netz = true }) {
    const sd = Math.sin(dreh), cd = Math.cos(dreh), sn = Math.sin(neig), cn = Math.cos(neig), sr = Math.sin(roll), cr = Math.cos(roll);
    const T = p => { const x = p[0] * cd + p[2] * sd, z0 = -p[0] * sd + p[2] * cd, y = p[1] * cn - z0 * sn, z = p[1] * sn + z0 * cn; return [cx + r * (x * cr - y * sr), cy - r * (x * sr + y * cr), z]; };
    c.lineWidth = dicke; c.setLineDash([]); c.lineJoin = 'round';
    if (netz) for (const haupt of [false, true]) {
      c.strokeStyle = haupt ? farben.haupt : farben.netz; c.beginPath();
      for (const n of this.netz) { if (n.haupt !== haupt) continue; let v = null; for (const p of n.pts) { const q = T(p); if (q[2] > 0 && v && v[2] > 0) { c.moveTo(v[0], v[1]); c.lineTo(q[0], q[1]); } v = q; } }
      c.stroke();
    }
    this.linien.forEach((seg, k) => {
      c.strokeStyle = farben.stufen[k % farben.stufen.length]; c.beginPath();
      for (let i = 0; i < seg.length; i += 2) { const a = T(seg[i]), b = T(seg[i + 1]); if (a[2] > 0.02 && b[2] > 0.02) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } }
      c.stroke();
    });
    c.strokeStyle = farben.rand; c.lineWidth = dicke * 1.3; c.beginPath(); c.arc(cx, cy, r, 0, 6.2832); c.stroke();
    return T;
  }
}

/* ---------------------------------------------------------------- Schiff als Riss von oben
   Die Umrisse sind die eigenen Zeichnungen des Projekts (ui/umrisse.json, im gemeinsamen Teil der Seite als RISS). Ein Fahrzeug
   ohne eigene Zeichnung bekommt den allgemeinen Umriss unten: ein schlichter Rumpf, der zu keinem bestimmten Schiff gehört. */
const ALLGEMEIN = (() => {
  const r = [[0, 0], [34, 40], [62, 170], [84, 330], [236, 560], [250, 690], [120, 742], [112, 880], [70, 1000], [0, 1000]].map(q => [q[0], q[1] - 500]);
  return { key: 'allgemein', halb: 250, weit: 560, fy: 190, fyl: 190, hr: 250, hl: 250, pr: [r], pl: [r], dR: 'M0 170H62M84 330L84 742M0 880H112', dL: 'M0 170H62M84 330L84 742M0 880H112', dM: 'M-26 380H26V470H-26Z' };
})();
const PFADE = new WeakMap();
export function schiffsForm(klasse) { return (typeof RISS === 'object' && RISS.form(klasse)) || ALLGEMEIN; }
/* Schiff zeichnen: Mitte (cx, cy), höchstens laenge hoch und breit breit, mit kreis außerdem innerhalb dieses Halbmessers
   (etwa im Ring der Schilde). Der Bug zeigt nach oben. Gibt die Form und den Maßstab zurück (für Maßlinien). */
export function zeichneSchiff(c, { cx, cy, laenge, breit = laenge, kreis = 0, farbe, innen, strich = 1, klasse = '' }) {
  const F = schiffsForm(klasse), Z = RISS.zeichnung(F, cx, cy, laenge, breit, kreis);
  let P = PFADE.get(Z); if (!P) { P = { kontur: new Path2D(Z.kontur), linien: new Path2D(Z.linien) }; PFADE.set(Z, P); }
  c.lineJoin = 'round'; c.setLineDash([]);
  c.strokeStyle = innen; c.lineWidth = strich; c.stroke(P.linien);
  c.strokeStyle = farbe; c.lineWidth = strich * 1.25; c.stroke(P.kontur);
  return { F, s: Z.s, eigen: F !== ALLGEMEIN };
}

/* ---------------------------------------------------------------- Gelände: Drahtgitter in Fluchtperspektive, zieht mit Tempo und Kurs vorbei.
   Verdeckte Linien entfallen, weil von hinten nach vorn gezeichnet und jede Reihe dunkel gefüllt wird. */
export function zeichneGelaende(c, { x, y, w, h, t = 0, weg = 0, kurs = 0, hoehe = 0.5, farbe, matt, grund = '#000', saatwert = 3, reihen = 22, spalten = 30 }) {
  const horizont = y + h * (0.16 + 0.2 * (1 - hoehe)), tiefe0 = 0.6, schritt = 0.55, vers = weg % schritt, kam = 0.7 + hoehe * 1.5;
  const ks = Math.sin(kurs), kc = Math.cos(kurs);
  const hoch = (gx, gz) => { const wx = gx * kc - gz * ks, wz = gx * ks + gz * kc; return fbm(wx * 0.33 + 50, 0.5, wz * 0.33 + 50, saatwert, 3) * 2.3 - 0.75; };
  const proj = (gx, gz, gh) => { const z = Math.max(0.12, gz); const f = h * 0.95 / z; return [x + w / 2 + gx * f * 0.62, horizont + (kam - gh) * f * 0.42]; };
  c.lineJoin = 'round'; c.setLineDash([]);
  const basis = Math.floor(weg / schritt);
  for (let r = reihen; r >= 0; r--) {
    const gz = tiefe0 + r * schritt - vers, gzw = (basis + r) * schritt, pts = [];
    for (let s = 0; s <= spalten; s++) { const gx = (s - spalten / 2) * 0.62; pts.push(proj(gx, gz, Math.max(0, hoch(gx, gzw)))); }
    c.fillStyle = grund; c.beginPath(); c.moveTo(pts[0][0], y + h + 4); for (const p of pts) c.lineTo(p[0], p[1]); c.lineTo(pts[pts.length - 1][0], y + h + 4); c.closePath(); c.fill();
    const nah = 1 - r / reihen; c.strokeStyle = nah > 0.45 ? farbe : matt; c.lineWidth = 0.8 + nah * 0.6;
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts) c.lineTo(p[0], p[1]); c.stroke();
    if (r < reihen) { // Längslinien zur nächsten Reihe hinten
      const gz2 = gz + schritt, gzw2 = gzw + schritt; c.beginPath();
      for (let s = 0; s <= spalten; s += 1) { const gx = (s - spalten / 2) * 0.62, a = pts[s], b = proj(gx, gz2, Math.max(0, hoch(gx, gzw2))); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
      c.stroke();
    }
  }
  return horizont;
}

/* ---------------------------------------------------------------- Sprungtunnel: verschachtelte Vierecke, die auf den Betrachter zufliegen.
   bis (0 bis 1) begrenzt, wie weit der Tunnel von der Mitte her schon aufgefahren ist: So erscheint und verschwindet er Viereck für Viereck. */
export function zeichneTunnel(c, { cx, cy, gross, t, tempo = 1, drall = 0.25, n = 11, farben, dicke = 1, bis = 1 }) {
  c.setLineDash([]); c.lineJoin = 'miter';
  for (let i = 0; i < n; i++) {
    const u = (i / n + t * 0.11 * tempo) % 1; if (u > bis) continue;
    const r = 4 + u * u * gross, w = (u * 150 * drall + t * 9 * drall) * Math.PI / 180;
    c.strokeStyle = farben[u < 0.25 ? 0 : u < 0.6 ? 1 : 2]; c.lineWidth = dicke * (0.7 + u * 0.9); c.beginPath();
    for (let k = 0; k < 4; k++) { const a = w + k * Math.PI / 2 + Math.PI / 4, px = cx + r * Math.cos(a), py = cy + r * Math.sin(a) * 0.8; if (k) c.lineTo(px, py); else c.moveTo(px, py); }
    c.closePath(); c.stroke();
  }
}

/* ---------------------------------------------------------------- Sternkarte: Punkte und Peilstrahlen (Schmuck hinter Bahnbildern, aus Zufallszahlen) */
export function zeichneSterne(c, { x, y, w, h, saatwert = 5, n = 70, farbe, linien = 0, farbeLinie }) {
  let s = saatwert * 9301 + 49297; const z = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const pts = []; for (let i = 0; i < n; i++) pts.push([x + z() * w, y + z() * h, z()]);
  c.fillStyle = farbe; for (const p of pts) { const g = p[2] > 0.9 ? 2 : 1; c.fillRect(Math.round(p[0]), Math.round(p[1]), g, g); }
  if (linien) { c.strokeStyle = farbeLinie; c.lineWidth = 0.8; c.setLineDash([]); c.beginPath(); for (let i = 0; i < linien; i++) { const a = pts[(i * 7) % n], b = pts[(i * 13 + 5) % n]; c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } c.stroke(); }
  return pts;
}
