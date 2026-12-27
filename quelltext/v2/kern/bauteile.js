/* Bauteile des Geräts als 3D-Körper: Gehäuseplatten, die Blende um die Anzeige, Leuchtanzeigen und bedruckte Flächen.
   Maße in Bühnen-Einheiten, Lage über stelle(x, y) in Bühnen-Koordinaten (Nullpunkt oben links, y nach unten). Alles ist aus
   Grundformen gebaut und mit erzeugten Mustern belegt. Tasten, Meldeleuchten und Schrauben am Gehäuse gab es bis 5.9.1 an
   Typ-79-A und Typ-79-B: Typ-79-C wird auf dem Schirm bedient. */
import * as THREE from '../lib/three.module.js';
import { BUEHNE } from './engine.js';
import { Zeichner } from './zeichner.js';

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
  constructor(engine) { this.e = engine; this.gruppe = new THREE.Group(); engine.szene.add(this.gruppe); this.S = stoffe(); this.griffe = []; this.tafeln = []; this.takt = []; this.roehren = []; }
  dazu(obj, x, y, z = 0) { obj.position.copy(stelle(x, y, z)); this.gruppe.add(obj); return obj; }
  netz(geo, stoff, x, y, z = 0) { return this.dazu(new THREE.Mesh(geo, stoff), x, y, z); }
  // Platte, Lage über die linke obere Ecke
  platte(x, y, w, h, o = {}) { return this.netz(platteGeo(w, h, o), o.stoff || this.S.lack, x + w / 2, y + h / 2, o.z || 0); }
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
  // Punktlicht vor dem Schirm: taucht die Umgebung in dessen Farbe. stark = Beleuchtung im Abstand von 300 Einheiten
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

