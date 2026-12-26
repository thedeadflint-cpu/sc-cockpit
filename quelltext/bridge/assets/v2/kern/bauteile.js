/* Bauteile des Geräts als 3D-Körper: Gehäuseplatten, die Blende um eine Röhre, Tasten mit Leuchtfenster, Meldeleuchten,
   Leuchtanzeigen, bedruckte Flächen, Schrauben. Maße in Bühnen-Einheiten, Lage über stelle(x, y) in Bühnen-Koordinaten
   (Nullpunkt oben links, y nach unten). Alles ist aus Grundformen gebaut und mit erzeugten Mustern belegt. */
import * as THREE from '../lib/three.module.js';
import { BUEHNE, RUHIG, klemme } from './engine.js';
import { Zeichner } from './zeichner.js';
import { Roehre } from './roehre.js';

export const stelle = (x, y, z = 0) => new THREE.Vector3(x - BUEHNE.w / 2, BUEHNE.h / 2 - y, z);

/* ---------------------------------------------------------------- Muster und Werkstoffe */
function kornBild(n = 256, saat = 7) {
  const cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), d = c.createImageData(n, n); let s = saat * 1013 + 17;
  const z = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < n * n; i++) { const v = 118 + (z() + z() + z() - 1.5) * 62; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  c.putImageData(d, 0, 0);
  // feine Kratzer
  c.globalAlpha = 0.25; c.strokeStyle = '#d0d0d0'; c.lineWidth = 0.6; for (let i = 0; i < 26; i++) { const x = z() * n, y = z() * n, l = 10 + z() * 50, a = (z() - 0.5) * 0.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  return cv;
}
export function stoffe() {
  const korn = new THREE.CanvasTexture(kornBild()); korn.wrapS = korn.wrapT = THREE.RepeatWrapping; korn.repeat.set(1 / 48, 1 / 48); korn.colorSpace = THREE.NoColorSpace;
  const M = (o) => new THREE.MeshStandardMaterial({ roughnessMap: korn, bumpMap: korn, bumpScale: 0.7, ...o });
  return {
    korn,
    lack: M({ color: 0x272b2d, roughness: 0.62, metalness: 0.3 }),
    lackHell: M({ color: 0x3a3f41, roughness: 0.6, metalness: 0.3 }),
    kunststoff: M({ color: 0x67655b, roughness: 0.74, metalness: 0.02 }),
    dunkel: M({ color: 0x0b0c0d, roughness: 0.9, metalness: 0.05 }),
    kappe: M({ color: 0x1b1d1f, roughness: 0.5, metalness: 0.05, bumpScale: 0.3 }),
    metall: new THREE.MeshStandardMaterial({ color: 0x9da2a5, roughness: 0.36, metalness: 1 }),
    glas: new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.12, metalness: 0.0 }),
  };
}

/* ---------------------------------------------------------------- Formen */
// Punkte eines Rechtecks mit runden Ecken, gegen den Uhrzeigersinn, Mitte im Nullpunkt
export function rundeck(w, h, r, n = 7) {
  r = Math.max(0.01, Math.min(r, w / 2, h / 2)); const p = [], e = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]];
  for (const [cx, cy, a0] of e) for (let i = 0; i <= n; i++) { const a = (a0 + i / n * 90) * Math.PI / 180; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return p;
}
/* Körper aus Schleifen: aufeinander folgende Schleifen (gleiche Punktzahl, von außen nach innen oder von unten nach oben)
   werden mit Flächen verbunden. hart: Kante an dieser Schleife bleibt scharf. deckel: die letzte Schleife wird geschlossen. */
export function schleifenKoerper(schleifen, { deckel = false } = {}) {
  const pos = [], uv = [], idx = []; let basis = [];
  const lege = (s) => { const b = pos.length / 3; for (const q of s.pts) { pos.push(q[0], q[1], s.z); uv.push(q[0] + s.z * 0.6, q[1] + s.z * 0.6); } return b; };
  schleifen.forEach((s, i) => {
    const n = s.pts.length;
    if (i === 0) { basis = lege(s); return; }
    const a = basis, b = lege(s);
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; idx.push(a + k, a + k2, b + k2, a + k, b + k2, b + k); }
    basis = s.hart ? lege(s) : b;
  });
  if (deckel) { const s = schleifen[schleifen.length - 1], n = s.pts.length, a = lege(s), m = pos.length / 3; let mx = 0, my = 0; for (const q of s.pts) { mx += q[0]; my += q[1]; } pos.push(mx / n, my / n, s.z); uv.push(mx / n, my / n); for (let k = 0; k < n; k++) idx.push(a + k, a + (k + 1) % n, m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Erhabene Platte mit gefaster Kante, Vorderseite bei z = tiefe
export function platteGeo(w, h, { r = 6, tiefe = 8, fase = 2 } = {}) {
  return schleifenKoerper([{ pts: rundeck(w, h, r), z: 0 }, { pts: rundeck(w, h, r), z: tiefe - fase, hart: true }, { pts: rundeck(w - 2 * fase, h - 2 * fase, Math.max(0.5, r - fase)), z: tiefe, hart: true }], { deckel: true });
}
// Blende um eine Röhre: außen eine Wand, vorn ein Rahmen, innen ein Trichter hinunter zum Glas
export function blendeGeo(w, h, { r = 26, tiefe = 34, rahmen = 30, trichter = 24, grund = 4, rInnen = 44, wulst = 5 } = {}) {
  const iw = w - 2 * rahmen, ih = h - 2 * rahmen, gw = iw - 2 * trichter, gh = ih - 2 * trichter;
  return schleifenKoerper([
    { pts: rundeck(w, h, r), z: 0 },
    { pts: rundeck(w, h, r), z: tiefe - wulst },
    { pts: rundeck(w - wulst * 1.2, h - wulst * 1.2, r - wulst * 0.5), z: tiefe - wulst * 0.25 },
    { pts: rundeck(w - 2 * wulst, h - 2 * wulst, r - wulst), z: tiefe, hart: true },
    { pts: rundeck(iw + 2, ih + 2, rInnen + trichter * 0.6 + 1), z: tiefe, hart: true },
    { pts: rundeck(iw - 4, ih - 4, rInnen + trichter * 0.6 - 2), z: tiefe - 3 },
    { pts: rundeck(gw, gh, rInnen), z: grund, hart: true },
    { pts: rundeck(gw - 3, gh - 3, rInnen - 1.5), z: grund - 2 },
  ]);
}
// Loch in einer Platte: liegende Wanne (Vertiefung) mit Boden
export function wanneGeo(w, h, { r = 5, tiefe = 5 } = {}) {
  return schleifenKoerper([{ pts: rundeck(w + 3, h + 3, r + 1.5), z: 0 }, { pts: rundeck(w, h, r), z: -0.6, hart: true }, { pts: rundeck(w - 1.5, h - 1.5, r), z: -tiefe, hart: true }], { deckel: true });
}

/* ---------------------------------------------------------------- Bemalte Fläche (Canvas als Textur) */
export class Tafel {
  constructor(w, h, scharf = 2) {
    this.w = w; this.h = h; this.cv = document.createElement('canvas'); this.cv.width = Math.round(w * scharf); this.cv.height = Math.round(h * scharf);
    this.c = this.cv.getContext('2d'); this.c.setTransform(scharf, 0, 0, scharf, 0, 0); this.Z = new Zeichner(this.c);
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
  }
  leer() { this.c.clearRect(0, 0, this.w, this.h); }
  neu() { this.tex.needsUpdate = true; }
}

/* ---------------------------------------------------------------- Das Gerät: sammelt Bauteile, Leuchten und Griffe und räumt sie wieder ab */
export class Geraet {
  constructor(engine) { this.e = engine; this.gruppe = new THREE.Group(); engine.szene.add(this.gruppe); this.S = stoffe(); this.griffe = []; this.tafeln = []; this.takt = []; this.roehren = []; this.ziel = this.gruppe; }
  // Baugruppe, die um ihre obere Kante (Bühnen-Höhe y) nach vorn geneigt ist, zum Beispiel ein Tastenpult. In bauen() landen alle Bauteile darin.
  geneigt(y, grad, bauen) {
    const gelenk = new THREE.Group(), innen = new THREE.Group(), p = stelle(BUEHNE.w / 2, y, 0); gelenk.position.copy(p); gelenk.rotation.x = -grad * Math.PI / 180; innen.position.copy(p).multiplyScalar(-1);
    gelenk.add(innen); this.gruppe.add(gelenk); const vor = this.ziel; this.ziel = innen; try { bauen(); } finally { this.ziel = vor; } return gelenk;
  }
  dazu(obj, x, y, z = 0) { obj.position.copy(stelle(x, y, z)); this.ziel.add(obj); return obj; }
  netz(geo, stoff, x, y, z = 0) { return this.dazu(new THREE.Mesh(geo, stoff), x, y, z); }
  // Platte, Lage über die linke obere Ecke
  platte(x, y, w, h, o = {}) { return this.netz(platteGeo(w, h, o), o.stoff || this.S.lack, x + w / 2, y + h / 2, o.z || 0); }
  schraube(x, y, z = 0, r = 4.2) {
    const g = new THREE.Group(), k = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 2.2, 20), this.S.metall); k.rotation.x = Math.PI / 2; k.position.z = 1.1;
    const s = new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, r * 0.26, 0.5), this.S.dunkel); s.position.z = 2.3; s.rotation.z = (x * 7 + y * 3) % 3;
    g.add(k, s); return this.dazu(g, x, y, z);
  }
  // Bedruckung: durchsichtige Fläche dicht über einer Platte, malen(Z, c) zeichnet in Bühnen-Einheiten ab der linken oberen Ecke
  druck(x, y, w, h, z, malen, scharf = 2) {
    const t = new Tafel(w, h, scharf); malen(t.Z, t.c); t.neu(); this.tafeln.push(t);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t.tex, transparent: true, roughness: 0.8, metalness: 0, depthWrite: false }));
    m.renderOrder = 2; this.dazu(m, x + w / 2, y + h / 2, z + 0.25); return t;
  }
  // Leuchtende Fläche (Anzeige, Leuchtfeld): die Tafel strahlt selbst
  leuchtflaeche(x, y, w, h, z, { scharf = 2, stark = 1.6, grund = 0x050606 } = {}) {
    const t = new Tafel(w, h, scharf); this.tafeln.push(t);
    const mat = new THREE.MeshStandardMaterial({ color: grund, roughness: 0.25, metalness: 0, emissive: 0xffffff, emissiveMap: t.tex, emissiveIntensity: stark });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); this.dazu(m, x + w / 2, y + h / 2, z); t.mat = mat; t.mesh = m; return t;
  }
  /* Taste mit Leuchtfenster. o: text (Beschriftung), kurz (kleine Kennung), aktion(taste). Zustand über setze(text, an, farbe).
     Die Kappe gibt beim Drücken nach. halten: Millisekunden, die die Taste gehalten werden muss. */
  taste(x, y, w, h, o = {}) {
    const S = this.S, hub = 7, g = new THREE.Group(); this.dazu(g, x + w / 2, y + h / 2, o.z || 0);
    g.add(new THREE.Mesh(wanneGeo(w, h, { r: 5, tiefe: 3 }), S.dunkel));
    const kappe = new THREE.Group(); g.add(kappe);
    const kw = w - 5, kh = h - 5, koerper = new THREE.Mesh(platteGeo(kw, kh, { r: 4, tiefe: hub + 3, fase: 1.6 }), o.stoff || S.kappe); koerper.position.z = -3; kappe.add(koerper);
    const bild = new Tafel(kw - 3.2, kh - 3.2, 3), licht = new Tafel(kw - 3.2, kh - 3.2, 3); this.tafeln.push(bild, licht);
    const mat = new THREE.MeshStandardMaterial({ map: bild.tex, roughness: 0.42, metalness: 0.02, emissive: 0xffffff, emissiveMap: licht.tex, emissiveIntensity: 1.0 });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(kw - 3.2, kh - 3.2), mat); front.position.z = hub + 0.06; kappe.add(front);
    const T = { g, kappe, bild, licht, mat, w: kw - 3.2, h: kh - 3.2, o, an: 0, text: '', farbe: o.farbe || '#2ee07a', gedrueckt: false, tief: 0, halt: 0, id: 'taste-' + (o.id || o.text) };
    T.male = () => (o.male || maleTaste)(T);
    T.setze = (text, an, farbe) => { if (text === T.text && an === T.an && (!farbe || farbe === T.farbe)) return; T.text = text; T.an = an; if (farbe) T.farbe = farbe; T.male(); };
    // Beschriftung, Kennung und Haltezeit wechseln mit dem Reiter
    T.benenne = (name, kurz = o.kurz, halten = 0, rechts = '') => { if (name === o.text && kurz === o.kurz && halten === (o.halten || 0) && rechts === (o.rechts || '')) return; o.text = name; o.kurz = kurz; o.halten = halten; o.rechts = rechts; T.halt = 0; T.male(); };
    T.runter = () => { T.gedrueckt = true; T.halt = 0; if (o.runter) o.runter(T); };
    T.hoch = innen => { const war = T.gedrueckt; T.gedrueckt = false; if (war && innen && !o.halten && o.aktion) o.aktion(T); T.halt = 0; T.male(); };
    koerper.userData.griff = T; front.userData.griff = T; this.e.ziele.push(koerper, front); this.griffe.push(koerper, front);
    this.takt.push(dt => {
      const soll = T.gedrueckt ? 1 : 0; if (T.tief !== soll) { T.tief = klemme(T.tief + (soll - T.tief) * Math.min(1, dt * 26), 0, 1); if (Math.abs(T.tief - soll) < 0.01) T.tief = soll; kappe.position.z = -T.tief * (hub - 2); }
      if (o.halten && T.gedrueckt) { const vor = T.halt; T.halt += dt * 1000; if (Math.floor(vor / 90) !== Math.floor(T.halt / 90)) T.male(); if (vor < o.halten && T.halt >= o.halten) { T.gedrueckt = false; T.halt = 0; T.male(); o.aktion && o.aktion(T); } }
    });
    T.male(); return T;
  }
  /* Meldeleuchte: Kappe mit Aufdruck, leuchtet gelb (Hinweis) oder rot (Störung, blinkt mit 1 Hz). */
  leuchte(x, y, w, h, o = {}) {
    const S = this.S, g = new THREE.Group(); this.dazu(g, x + w / 2, y + h / 2, o.z || 0);
    g.add(new THREE.Mesh(wanneGeo(w, h, { r: 4, tiefe: 2.5 }), S.dunkel));
    const koerper = new THREE.Mesh(platteGeo(w - 4, h - 4, { r: 3, tiefe: 5, fase: 1.4 }), S.kappe); koerper.position.z = -1; g.add(koerper);
    const bild = new Tafel(w - 7, h - 7, 3), licht = new Tafel(w - 7, h - 7, 3); this.tafeln.push(bild, licht);
    const mat = new THREE.MeshStandardMaterial({ map: bild.tex, roughness: 0.3, metalness: 0, emissive: 0xffffff, emissiveMap: licht.tex, emissiveIntensity: 0 });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w - 7, h - 7), mat); front.position.z = 4.06; g.add(front);
    const L = { g, bild, licht, mat, w: w - 7, h: h - 7, o, stufe: -1, blink: 0 };
    L.setze = stufe => { if (stufe === L.stufe) return; L.stufe = stufe; maleLeuchte(L); };
    this.takt.push((dt, t) => { const an = L.stufe === 2 ? (o.blinkt === false || RUHIG.matches || (t % 1) < 0.5 ? 1 : 0.16) : L.stufe === 1 ? 1 : 0; const ziel = an * (L.stufe === 2 ? 1.45 : 1.2); mat.emissiveIntensity += (ziel - mat.emissiveIntensity) * Math.min(1, dt * 22); });
    L.setze(0); return L;
  }
  /* Monitor: Blende mit einer Bildröhre darin. x, y, w, h = Außenmaß der Blende. Das Bild misst so viele logische Punkte
     wie die Öffnung Einheiten. Gibt die Röhre zurück. */
  monitor(x, y, w, h, o = {}) {
    const { rahmen = 16, trichter = 16, tiefe = 34, grund = 10, r = 18, rInnen = 28, wulst = 4, stich = 14, lichtFarbe = 0x58ff9a, lichtStark = 0.5, glut = 0x0c3a1c, stoff, ...ro } = o;
    const cx = x + w / 2, cy = y + h / 2, gw = w - 2 * (rahmen + trichter), gh = h - 2 * (rahmen + trichter);
    this.netz(blendeGeo(w, h, { r, tiefe, rahmen, trichter, grund, rInnen, wulst }), stoff || this.S.kunststoff, cx, cy, 0);
    const roehre = new Roehre(this.e, { w: gw + 10, h: gh + 9, stich, ecke: rInnen + 4, bild: [Math.round(gw), Math.round(gh)], grund: glut, ...ro });
    roehre.mesh.position.copy(stelle(cx, cy, stich + 2)); this.ziel.add(roehre.mesh); this.roehren.push(roehre);
    roehre.licht = this.licht(cx, cy, 220, lichtFarbe, 0); roehre.lichtStark = lichtStark * 9e4;
    return roehre;
  }
  // Glasscheibe vor einer Anzeige
  scheibe(x, y, w, h, z) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ color: 0x0a0c0d, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false })); m.renderOrder = 3; return this.dazu(m, x + w / 2, y + h / 2, z); }
  // Punktlicht vor einem Schirm oder einer Leuchte: taucht die Umgebung in dessen Farbe. stark = Beleuchtung im Abstand von 300 Einheiten
  licht(x, y, z, farbe, stark = 1) { const l = new THREE.PointLight(farbe, stark * 9e4, 0, 2); this.dazu(l, x, y, z); return l; }
  schritt(dt, t) { for (const f of this.takt) f(dt, t); }
  weg() {
    const e = this.e; e.ziele = e.ziele.filter(m => !this.griffe.includes(m));
    for (const r of this.roehren) r.weg();
    this.gruppe.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.isMaterial && !Object.values(this.S).includes(o.material)) o.material.dispose(); });
    for (const t of this.tafeln) t.tex.dispose();
    for (const m of Object.values(this.S)) m.dispose && m.dispose();
    e.szene.remove(this.gruppe);
  }
}

// Bild einer Taste: oben die Beschriftung, unten das Leuchtfenster mit dem Zustand
function maleTaste(T) {
  const { w, h, o } = T, b = T.bild, l = T.licht, fh = Math.round(h * 0.42), fy = h - fh - 3;
  b.c.fillStyle = '#1c1e20'; b.c.fillRect(0, 0, w, h);
  // Kennung links oben, Vermerk rechts oben (etwa „N/V“). Auf flachen Tasten steht der Name zwischen beiden,
  // auf hohen hat er darunter eine eigene Zeile und die ganze Breite.
  const eck = { f: 'daten', px: 9.5, sperr: 0.6 }, npx = Math.min(10.5, w / 15), eigeneZeile = fy - 6 - npx > 14;
  const ecke = eigeneZeile ? 0 : Math.max(o.kurz ? b.Z.breite(o.kurz, eck) : 0, o.rechts ? b.Z.breite(o.rechts, eck) : 0);
  b.Z.text(7, 13, o.kurz || '', { ...eck, farbe: '#8a9795' });
  if (o.rechts) b.Z.text(w - 7, 13, o.rechts, { ...eck, farbe: '#b9a25a', aus: 'r' });
  b.Z.text(w / 2, fy - 6, (o.text || '').toUpperCase(), { f: 'film', px: npx, farbe: o.rechts ? '#8e9592' : '#d6dbd8', aus: 'm', sperr: 1.1, max: w - (ecke ? 2 * (ecke + 12) : 8) });
  b.c.fillStyle = '#0a0c0c'; b.c.fillRect(4, fy, w - 8, fh);
  b.Z.text(w / 2, fy + fh / 2 + 4, T.text.toUpperCase(), { max: w - 14, f: 'daten', px: 11.5, farbe: T.an ? '#0a1a10' : '#6b7a76', aus: 'm', sperr: 1 });
  l.c.fillStyle = '#000'; l.c.fillRect(0, 0, w, h);
  if (T.an) { l.c.fillStyle = T.farbe; l.c.fillRect(4, fy, w - 8, fh); l.Z.text(w / 2, fy + fh / 2 + 4, T.text.toUpperCase(), { max: w - 14, f: 'daten', px: 11.5, farbe: '#02100a', aus: 'm', sperr: 1, fett: 0.5 }); }
  else { l.c.fillStyle = '#0a1611'; l.c.fillRect(4, fy, w - 8, fh); l.Z.text(w / 2, fy + fh / 2 + 4, T.text.toUpperCase(), { max: w - 14, f: 'daten', px: 11.5, farbe: '#2f5a47', aus: 'm', sperr: 1 }); }
  if (o.halten && T.halt > 0) { l.c.fillStyle = '#ff5a3c'; l.c.fillRect(4, fy + fh - 4, (w - 8) * Math.min(1, T.halt / o.halten), 4); }
  b.neu(); l.neu();
}
function maleLeuchte(L) {
  const { w, h, o } = L, b = L.bild, l = L.licht, farbe = L.stufe === 2 ? '#ff4332' : L.stufe === 1 ? '#ffc933' : '#000';
  b.c.fillStyle = L.stufe ? '#2a1f18' : '#15181a'; b.c.fillRect(0, 0, w, h);
  b.Z.text(w / 2, h * 0.5, o.kurz || '', { f: 'film', px: Math.min(12, w / 5), farbe: '#8d9896', aus: 'm', sperr: 1 });
  b.Z.text(w / 2, h * 0.5 + 15, (o.lang || '').toUpperCase(), { f: 'daten', px: 9.5, farbe: '#6a7571', aus: 'm', sperr: 0.8, max: w - 6 });
  l.c.fillStyle = farbe; l.c.fillRect(0, 0, w, h);
  if (L.stufe) { l.Z.text(w / 2, h * 0.5, o.kurz || '', { f: 'film', px: Math.min(12, w / 5), farbe: '#120702', aus: 'm', sperr: 1, fett: 0.6 }); l.Z.text(w / 2, h * 0.5 + 15, (o.lang || '').toUpperCase(), { f: 'daten', px: 9.5, farbe: '#160a03', aus: 'm', sperr: 0.8, fett: 0.5, max: w - 6 }); }
  b.neu(); l.neu();
}

// Kleine Taste: Beschriftung links, Zustand rechts im Leuchtfenster
export function maleKlein(T) {
  const { w, h, o } = T, b = T.bild, l = T.licht, fw = Math.round(w * 0.5), fx = w - fw - 4;
  b.c.fillStyle = '#1c1e20'; b.c.fillRect(0, 0, w, h);
  b.Z.text(7, 12, o.kurz || '', { px: 8.5, farbe: '#8a9795', sperr: 0.6 });
  b.Z.text(7, h - 9, (o.text || '').toUpperCase(), { f: 'film', px: 9, farbe: '#d6dbd8', sperr: 1.1, max: fx - 11 });
  b.c.fillStyle = '#0a0c0c'; b.c.fillRect(fx, 4, fw, h - 8);
  l.c.fillStyle = '#000'; l.c.fillRect(0, 0, w, h);
  l.c.fillStyle = T.an ? T.farbe : '#0a1611'; l.c.fillRect(fx, 4, fw, h - 8);
  l.Z.text(fx + fw / 2, h / 2 + 3.6, T.text.toUpperCase(), { px: 10, farbe: T.an ? '#02100a' : '#2f5a47', aus: 'm', sperr: 0.8, fett: T.an ? 0.5 : 0, max: fw - 6 });
  b.neu(); l.neu();
}
// Programmtaste: Nummer und Name, die gewählte Taste leuchtet als Ganzes
export function maleProgramm(T) {
  const { w, h, o } = T, b = T.bild, l = T.licht, name = (o.text || '').toUpperCase(); let px = 10.5;
  while (px > 7 && b.Z.breite(name, { f: 'film', px, sperr: 0.8 }) > w - 9) px -= 0.5;
  b.c.fillStyle = '#1c1e20'; b.c.fillRect(0, 0, w, h);
  b.Z.text(7, 14, o.kurz || '', { px: 10, farbe: T.an ? '#060b08' : '#8a9795', sperr: 0.6 });
  b.Z.text(w / 2, h / 2 + 7, name, { f: 'film', px, farbe: T.an ? '#000' : '#d6dbd8', aus: 'm', sperr: 0.8, fett: T.an ? 1.1 : 0 });
  b.c.fillStyle = '#0a0c0c'; b.c.fillRect(6, h - 12, w - 12, 6);
  l.c.fillStyle = '#000'; l.c.fillRect(0, 0, w, h);
  if (T.an) { l.c.fillStyle = T.farbe; l.c.fillRect(0, 0, w, h); l.Z.text(7, 14, o.kurz || '', { px: 10, farbe: '#02100a', sperr: 0.6, fett: 0.4 }); l.Z.text(w / 2, h / 2 + 7, name, { f: 'film', px, farbe: '#000', aus: 'm', sperr: 0.8, fett: 1.1 }); }
  else { l.c.fillStyle = '#0c1a14'; l.c.fillRect(6, h - 12, w - 12, 6); }
  b.neu(); l.neu();
}
