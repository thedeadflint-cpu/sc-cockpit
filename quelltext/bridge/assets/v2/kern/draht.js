/* Vektorgrafik für den Schirm: Schiff als Riss, Sternflug hinter der Fluganzeige und die Sternstreifen des Quantensprungs.
   Gerechnet wird in 3D, gezeichnet als Linien in das Bild der Anzeige.
   Alle Formen sind eigene Zeichnungen oder aus Zufallszahlen erzeugt, nichts stammt aus dem Spiel oder aus Filmen. */

export function saat(text) { let h = 2166136261; for (const z of String(text)) { h ^= z.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 100000; }
// Zufallszahlen 0..1 mit festem Startwert: Dasselbe Bild entsteht bei jedem Start gleich
function zufall(s) { let a = (s * 2654435761) >>> 0 || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; }

/* ---------------------------------------------------------------- Schiff als Riss von oben
   Die Umrisse sind die eigenen Zeichnungen des Projekts (ui/umrisse.json, im gemeinsamen Teil der Seite als RISS). Ein Fahrzeug
   ohne eigene Zeichnung bekommt den allgemeinen Umriss unten: ein schlichter Rumpf, der zu keinem bestimmten Schiff gehört. */
const ALLGEMEIN = (() => {
  const r = [[0, 0], [34, 40], [62, 170], [84, 330], [236, 560], [250, 690], [120, 742], [112, 880], [70, 1000], [0, 1000]].map(q => [q[0], q[1] - 500]);
  return { key: 'allgemein', halb: 250, weit: 560, fy: 190, fyl: 190, hr: 250, hl: 250, pr: [r], pl: [r], dR: 'M0 170H62M84 330L84 742M0 880H112', dL: 'M0 170H62M84 330L84 742M0 880H112', dM: 'M-26 380H26V470H-26Z' };
})();
export function schiffsForm(klasse) { return (typeof RISS === 'object' && RISS.form(klasse)) || ALLGEMEIN; }

/* ---------------------------------------------------------------- Sternflug: Sterne ziehen am Schiff vorbei.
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
        if (nach > 0.002) { const Z2 = Z + nach; c.beginPath(); c.moveTo(cx + this.X[i] / Z2 * S, cy + this.Y[i] / Z2 * S); c.lineTo(px, py); c.stroke(); }   // jede Spur für sich: Ein einziger Pfad aus vielen sich kreuzenden Linien kostet den Browser beim Füllen ein Mehrfaches
        else { const g = nahe > 0.8 ? 2 : 1; c.fillRect(Math.round(px), Math.round(py), g, g); }
      }
    }
  }
}

/* ---------------------------------------------------------------- Quantensprung: feine Sternstreifen, die aus der Bildmitte auf den Betrachter zulaufen.
   staerke 0..1: 0 = ruhende Sterne als Punkte, 1 = voller Sprung. lauf ist der Weg, den die Sterne schon zurückgelegt haben (das
   Gerät zählt ihn mit der Zeit hoch). Ruhig soll es sein: Nahe der Mitte sind die Streifen kaum mehr als Punkte, nach außen werden
   sie länger, und nur jeder zwölfte ist ein heller, langer. Jeder Stern hat seinen eigenen Winkel im Kreis, so klumpen sie nicht.
   farben: von der Mitte (dunkel) nach außen, die letzte gehört den hellen Streifen. Eigene Zeichnung aus Zufallszahlen. */
export class Sprungsterne {
  constructor(n = 190, saatwert = 7) { const z = zufall(saatwert + 5); this.s = []; for (let i = 0; i < n; i++) this.s.push([(i + z()) / n * Math.PI * 2, z(), 0.55 + z() * 0.9, z(), i % 12 === 5]); }
  zeichne(c, { cx, cy, gross, lauf = 0, staerke = 0, farben, dicke = 1, frei = 0, wirbel = 0, dreh = 0 }) {
    const letzte = farben.length - 1, lang = 0.012 + 0.055 * staerke + 0.1 * wirbel, R = v => frei + (gross - frei) * Math.pow(v, 2);
    c.setLineDash([]); c.lineCap = 'butt';
    for (let s = 0; s <= letzte; s++) {
      c.strokeStyle = c.fillStyle = farben[s]; c.lineWidth = dicke * (s === letzte ? 1.4 : 1);
      for (const [a, p, tempo, g, hell] of this.s) {
        const v = (p + lauf * tempo) % 1, arm = wirbel > 0 ? 1 - wirbel * (0.5 - 0.5 * Math.cos(3 * a)) : 1, st = wirbel > 0.5 ? Math.max(0, Math.min(letzte, Math.floor((v * 0.7 + g * 0.45 + 0.1) * (0.25 + 0.75 * arm) * (letzte + 1)))) : hell && v > 0.35 ? letzte : Math.min(letzte - 1, Math.floor((v * 0.8 + g * 0.3) * letzte)); if (st !== s) continue;
        if (wirbel > 0) {   // im Sprungtunnel: ein Bogen auf der Spirale, sechs Stücke je Streifen
          const v0 = Math.max(0, v - lang * (0.6 + g * 0.8)); c.beginPath();
          for (let i = 0; i <= 6; i++) { const u = v0 + (v - v0) * i / 6, r = R(u), w = a + dreh + wirbel * 2.8 * (1 - Math.sqrt(u)), x = cx + r * Math.cos(w), y = cy + r * Math.sin(w) * 0.86; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
          c.stroke(); continue;
        }
        const r2 = R(v), ca = Math.cos(a), sa = Math.sin(a) * 0.86;
        if (staerke < 0.03) { const q = g > 0.9 ? 2 : 1; c.fillRect(Math.round(cx + r2 * ca), Math.round(cy + r2 * sa), q, q); continue; }
        const r1 = R(Math.max(0, v - lang * (0.6 + g * 0.8) * (hell ? 2 : 1))); c.beginPath(); c.moveTo(cx + r1 * ca, cy + r1 * sa); c.lineTo(cx + r2 * ca, cy + r2 * sa); c.stroke();   // jeder Streifen für sich, wie die Spuren im Sternflug
      }
    }
  }
}
