/* Vektorgrafik für den Schirm: Schiff als Riss, ebenes Gitter in Fluchtperspektive, Sternhimmel, Sternflug im freien Raum und
   die Sternstreifen des Quantensprungs. Gerechnet wird in 3D, gezeichnet als Linien in das Bild der Anzeige.
   Alle Formen sind eigene Zeichnungen oder aus Zufallszahlen erzeugt, nichts stammt aus dem Spiel oder aus Filmen. */

export function saat(text) { let h = 2166136261; for (const z of String(text)) { h ^= z.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000; }
// Zufallszahlen 0..1 mit festem Startwert: Dasselbe Bild entsteht bei jedem Start gleich
function zufall(s) { let a = (s * 2654435761) >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }
// Eine Farbe (#rrggbb) zum Schwarz hin abdunkeln. Vor schwarzem Grund sieht das aus wie durchscheinend gemalt, ist aber deckend.
function dunkler(farbe, a) { const m = /^#([0-9a-f]{6})$/i.exec(farbe); if (!m || a >= 1) return farbe; const n = parseInt(m[1], 16); return 'rgb(' + Math.round((n >> 16 & 255) * a) + ',' + Math.round((n >> 8 & 255) * a) + ',' + Math.round((n & 255) * a) + ')'; }

/* ---------------------------------------------------------------- Schiff als Riss von oben
   Die Umrisse sind die eigenen Zeichnungen des Projekts (ui/umrisse.json, im gemeinsamen Teil der Seite als RISS). Ein Fahrzeug
   ohne eigene Zeichnung bekommt den allgemeinen Umriss unten: ein schlichter Rumpf, der zu keinem bestimmten Schiff gehört. */
const ALLGEMEIN = (() => {
  const r = [[0, 0], [34, 40], [62, 170], [84, 330], [236, 560], [250, 690], [120, 742], [112, 880], [70, 1000], [0, 1000]].map(q => [q[0], q[1] - 500]);
  return { key: 'allgemein', halb: 250, weit: 560, fy: 190, fyl: 190, hr: 250, hl: 250, pr: [r], pl: [r], dR: 'M0 170H62M84 330L84 742M0 880H112', dL: 'M0 170H62M84 330L84 742M0 880H112', dM: 'M-26 380H26V470H-26Z' };
})();
export function schiffsForm(klasse) { return (typeof RISS === 'object' && RISS.form(klasse)) || ALLGEMEIN; }

/* ---------------------------------------------------------------- Ebene: flaches Gitter unter dem Schiff, in Fluchtperspektive.
   Das Gitter liegt fest in der Welt (Linien nach Norden und Osten). Der Blick steht in der Höhe hoehe (Meter) über der Ebene am
   Ort (ox, oy) und schaut waagerecht in Richtung kurs (Bogenmaß, von Nord über Ost). So zieht das Gitter mit dem Tempo unter dem
   Schiff durch, dreht sich mit dem Kurs und wird mit der Höhe feiner: Die Höhe über Grund ist an der Weite der Maschen abzulesen.
   Drei Maschenweiten in Zehnerschritten liegen übereinander. Mit wachsender Höhe verblasst die feinste, die nächstgröbere kommt
   hinzu: So springt beim Steigen und Sinken nichts. Gibt die mittlere Maschenweite in Metern zurück (für die Beschriftung).
   Das Gelände kennt das Programm nicht: Die Ebene ist ein Schema.
   Jede Linie wird für sich und deckend gezogen. Ein einziger Pfad aus Hunderten sich kreuzender Linien kostet den Browser beim
   Füllen ein Mehrfaches (gemessen in 4K ohne Grafikkarte: 12 statt 5 Millisekunden je Bild), und durchscheinend gemalt würden
   die Kreuzungen heller. */
export function zeichneEbene(c, { x, y, w, h, horizont, brenn, hoehe, ox = 0, oy = 0, kurs = 0, farben, dicke = 1, nebel = '#000' }) {
  const H = Math.max(1.2, hoehe), b = Math.pow(10, Math.floor(Math.log10(H))), u = Math.log10(H / b), cx = x + w / 2, unten = y + h - horizont;
  const sk = Math.sin(kurs), ck = Math.cos(kurs), nah = brenn * H / (unten + 6), quer = (w / 2 + 20) / brenn;
  c.save(); c.beginPath(); c.rect(x, horizont, w, unten); c.clip(); c.setLineDash([]); c.lineJoin = 'round';
  // Ein Stück einer Gitterlinie zeichnen: Punkt (px, py) und Richtung (dx, dy) in der Welt, begrenzt auf die Tiefe nah..fern und den Sehkegel
  const linie = (px, py, dx, dy, fern) => {
    const rx = px - ox, ry = py - oy, f0 = rx * sk + ry * ck, r0 = rx * ck - ry * sk, fd = dx * sk + dy * ck, rd = dx * ck - dy * sk;
    let t1 = -fern * 1.6, t2 = fern * 1.6;
    if (Math.abs(fd) > 1e-9) { const a = (nah - f0) / fd, e = (fern - f0) / fd; t1 = Math.max(t1, Math.min(a, e)); t2 = Math.min(t2, Math.max(a, e)); } else if (f0 < nah || f0 > fern) return;
    // seitlich: |r| <= quer * f (mit etwas Luft), also beide Ränder des Sehkegels als Grenze
    for (const s of [1, -1]) { const m = s * rd - quer * fd, n = quer * f0 - s * r0; if (Math.abs(m) < 1e-9) { if (n < 0) return; } else if (m > 0) t2 = Math.min(t2, n / m); else t1 = Math.max(t1, n / m); }
    if (t2 <= t1) return;
    const fa = f0 + t1 * fd, fb = f0 + t2 * fd; if (fa < nah * 0.5 || fb < nah * 0.5) return;
    c.beginPath(); c.moveTo(cx + brenn * (r0 + t1 * rd) / fa, horizont + brenn * H / fa); c.lineTo(cx + brenn * (r0 + t2 * rd) / fb, horizont + brenn * H / fb); c.stroke();
  };
  const stufen = [[b / 10, 1 - u, farben[0], 0.8], [b, 1, farben[1], 1], [b * 10, 0.35 + 0.65 * u, farben[2], 1.25]];
  for (const [s, alpha, farbe, breit] of stufen) {
    if (alpha <= 0.02) continue;
    // so weit hinaus, bis die Linien am Bildschirm dichter als gut zwei Punkte liegen
    const fern = Math.max(nah * 1.5, Math.sqrt(brenn * H * s / 2.4)), r = fern * 1.7;
    c.strokeStyle = dunkler(farbe, alpha); c.lineWidth = dicke * breit;
    for (let i = Math.ceil((ox - r) / s); i <= Math.floor((ox + r) / s); i++) linie(i * s, oy, 0, 1, fern);
    for (let j = Math.ceil((oy - r) / s); j <= Math.floor((oy + r) / s); j++) linie(ox, j * s, 1, 0, fern);
  }
  // Dunst am Horizont: Die Linien verlieren sich in der Ferne
  const g = c.createLinearGradient(0, horizont, 0, horizont + Math.min(unten, 70 * dicke)); g.addColorStop(0, nebel); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(x, horizont, w, Math.min(unten, 70 * dicke));
  c.restore();
  return b;
}

/* ---------------------------------------------------------------- Sternhimmel über dem Horizont: feste Sterne nach Richtung und Höhe.
   Dreht das Schiff, wandern sie waagerecht durch das Bild. Aus Zufallszahlen, kein echter Himmel. */
export class Himmel {
  constructor(n = 220, saatwert = 3) { const z = zufall(saatwert + 11); this.s = []; for (let i = 0; i < n; i++) this.s.push([z() * Math.PI * 2, Math.pow(z(), 1.6) * 0.62, z()]); }
  zeichne(c, { x, y, w, horizont, brenn, kurs = 0, farben }) {
    const cx = x + w / 2, grenze = Math.atan((w / 2 + 4) / brenn);
    for (const [a, e, g] of this.s) {
      let d = a - kurs; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; if (Math.abs(d) > grenze) continue;
      const sx = cx + brenn * Math.tan(d), sy = horizont - brenn * Math.tan(e) / Math.cos(d); if (sy < y) continue;
      c.fillStyle = g > 0.86 ? farben[1] : farben[0]; const p = g > 0.94 ? 2 : 1; c.fillRect(Math.round(sx), Math.round(sy), p, p);
    }
  }
}

/* ---------------------------------------------------------------- Sternflug im freien Raum: Sterne ziehen am Schiff vorbei.
   tempo ist die Fahrt in Bildtiefen je Sekunde: Bei null stehen die Sterne still. dreh (Bogenmaß) schiebt sie quer, wenn das Schiff
   seinen Kurs ändert. Aus Zufallszahlen: Schmuck, der die Fahrt zeigt, keine echten Sterne. */
export class Sternflug {
  constructor(n = 260, saatwert = 5) {
    this.z = zufall(saatwert + 23); this.n = n; this.X = new Float32Array(n); this.Y = new Float32Array(n); this.Z = new Float32Array(n); this.G = new Float32Array(n); this.spur = 0;
    for (let i = 0; i < n; i++) this.#neu(i, 0.06 + this.z() * 0.94);
  }
  #neu(i, tiefe) { const z = this.z; this.X[i] = (z() * 2 - 1) * 1.25; this.Y[i] = (z() * 2 - 1) * 1.25; this.Z[i] = tiefe; this.G[i] = z(); }
  schritt(dt, tempo, dreh = 0) {
    this.spur = tempo;
    for (let i = 0; i < this.n; i++) {
      this.Z[i] -= tempo * dt; if (this.Z[i] < 0.06) { this.#neu(i, 1); continue; }
      if (dreh) { let sx = this.X[i] / this.Z[i] - dreh * 2.2; if (sx > 1.35) sx -= 2.7; else if (sx < -1.35) sx += 2.7; this.X[i] = sx * this.Z[i]; }
    }
  }
  // farben: von fern (dunkel) nach nah (hell). Je schneller die Fahrt, desto länger die Spur hinter jedem Stern.
  // cy: Höhe des Fluchtpunkts im Bild (steigt das Schiff, rückt er nach oben).
  zeichne(c, { x, y, w, h, cy = y + h * 0.47, farben, dicke = 1 }) {
    const cx = x + w / 2, S = Math.max(w, h) * 0.56, nach = Math.min(0.09, this.spur * 0.06), stufen = farben.length;
    c.setLineDash([]); c.lineCap = 'butt';
    for (let s = 0; s < stufen; s++) {
      c.strokeStyle = c.fillStyle = farben[s]; c.lineWidth = dicke * (s === stufen - 1 ? 1.3 : 1);
      for (let i = 0; i < this.n; i++) {
        const Z = this.Z[i], nahe = 1 - Z, st = Math.min(stufen - 1, Math.floor((nahe * 0.8 + this.G[i] * 0.35) * stufen)); if (st !== s) continue;
        const px = cx + this.X[i] / Z * S, py = cy + this.Y[i] / Z * S; if (px < x - 4 || px > x + w + 4 || py < y - 4 || py > y + h + 4) continue;
        if (nach > 0.002) { const Z2 = Z + nach; c.beginPath(); c.moveTo(cx + this.X[i] / Z2 * S, cy + this.Y[i] / Z2 * S); c.lineTo(px, py); c.stroke(); }   // jede Spur für sich, wie die Linien der Ebene
        else { const g = nahe > 0.8 ? 2 : 1; c.fillRect(Math.round(px), Math.round(py), g, g); }
      }
    }
  }
}

/* ---------------------------------------------------------------- Quantensprung: Sternstreifen, die aus der Bildmitte auf den Betrachter zulaufen.
   staerke 0..1: 0 = ruhende Sterne als Punkte, 1 = voller Sprung mit langen Streifen. lauf ist der Weg, den die Sterne schon
   zurückgelegt haben (das Gerät zählt ihn mit der Zeit hoch). Eigene Zeichnung aus Zufallszahlen. */
export class Sprungsterne {
  constructor(n = 230, saatwert = 7) { const z = zufall(saatwert + 5); this.s = []; for (let i = 0; i < n; i++) this.s.push([z() * Math.PI * 2, z(), 0.55 + z() * 0.9, z()]); }
  zeichne(c, { cx, cy, gross, lauf = 0, staerke = 0, farben, dicke = 1, frei = 0 }) {
    const stufen = farben.length, lang = 0.012 + 0.3 * staerke * staerke, R = v => frei + (gross - frei) * Math.pow(v, 2.4);
    c.setLineDash([]); c.lineCap = 'butt';
    for (let s = 0; s < stufen; s++) {
      c.strokeStyle = c.fillStyle = farben[s]; c.lineWidth = dicke * (0.7 + s * 0.22);
      for (const [a, p, tempo, g] of this.s) {
        const v = (p + lauf * tempo) % 1, st = Math.min(stufen - 1, Math.floor((v * 0.85 + g * 0.3) * stufen)); if (st !== s) continue;
        const r2 = R(v), ca = Math.cos(a), sa = Math.sin(a) * 0.86;
        if (staerke < 0.03) { const q = g > 0.9 ? 2 : 1; c.fillRect(Math.round(cx + r2 * ca), Math.round(cy + r2 * sa), q, q); continue; }
        const r1 = R(Math.max(0, v - lang * (0.5 + v))); c.beginPath(); c.moveTo(cx + r1 * ca, cy + r1 * sa); c.lineTo(cx + r2 * ca, cy + r2 * sa); c.stroke();   // jeder Streifen für sich, wie die Linien der Ebene
      }
    }
  }
}
