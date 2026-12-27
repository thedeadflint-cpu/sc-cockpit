/* Eine Bildröhre: Ihr Bild wird als gewöhnliche Zeichnung (Canvas) in logischen Bildpunkten gemalt. Die Grafikkarte
   lässt es nachleuchten und zeigt es hinter gewölbtem Glas, mit Zeilenraster, Rauschen, Störungen und dem Zusammenfallen
   beim Ausschalten. Berührbare Stellen des Bildes heißen Flächen. */
import * as THREE from '../lib/three.module.js';
import { VS_VOLL, VS_SCHIRM, FS_SCHIRM, FS_NACHLEUCHTEN } from './shader.js';
import { RUHIG, klemme } from './engine.js';

const weich = t => t * t * (3 - 2 * t);
const stueck = (t, a, b) => klemme((t - a) / (b - a), 0, 1);

/* Takt des Flackerns, für alle Röhren eines Geräts derselbe. Ein Einbruch dauert 0,08 bis 0,16 s, danach bleibt das Bild
   0,42 bis 0,9 s hell. Zwischen zwei Einbrüchen liegt also mindestens eine halbe Sekunde, das sind höchstens zwei je Sekunde.
   Die Grenze ist Absicht: Schnelleres Flackern großer, zumal roter Flächen kann bei lichtempfindlichen Menschen Anfälle
   auslösen (üblicher Richtwert: höchstens drei Wechsel je Sekunde). */
const FLACKER = { bis: 0, tief: 0 };
function flackerTief(t) {
  const F = FLACKER;
  if (t >= F.bis || t < F.bis - 1) { // die zweite Bedingung fängt eine zurückgestellte Uhr ab
    if (F.tief) { F.tief = 0; F.bis = t + 0.42 + Math.random() * 0.48; }
    else { F.tief = 0.35 + Math.random() * 0.4; F.bis = t + 0.08 + Math.random() * 0.08; }
  }
  return F.tief;
}

export class Roehre {
  /* o: w, h = Glas in Bühnen-Einheiten. bild = [Breite, Höhe] in logischen Bildpunkten. scharf = Canvas-Punkte je logischem Punkt.
     stich = Wölbung in Einheiten. ecke, rand. abkling = Sekunden je Farbkanal. maske = Streifenmaske 0..1. grund = Farbe des Restleuchtens.
     zeile = Abstand der Rasterzeilen in Bildschirmpunkten. */
  constructor(engine, o) {
    this.e = engine; this.o = o = { scharf: 2, stich: 24, ecke: 40, rand: 0.035, abkling: [0.05, 0.09, 0.05], maske: 0, grund: 0x0c3a1c, zeile: 3, rasterTiefe: 0.2, rausch: 0.05, glas: 1, hell: 2.0, schwarz: 0.05, woelb: 1, brumm: 0.05, ...o };
    const [bw, bh] = o.bild; this.bw = bw; this.bh = bh;
    this.cv = document.createElement('canvas'); this.cv.width = Math.round(bw * o.scharf); this.cv.height = Math.round(bh * o.scharf);
    this.ctx = this.cv.getContext('2d', { alpha: false });
    this.ctx.setTransform(o.scharf, 0, 0, o.scharf, 0, 0);
    this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, bw, bh);
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    const zo = { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true };
    this.rt = [engine.ziel(this.cv.width, this.cv.height, zo), engine.ziel(this.cv.width, this.cv.height, zo)]; this.akt = 0;
    this.matNach = engine.mat(FS_NACHLEUCHTEN, { tNeu: this.tex, tAlt: null, uAbkling: new THREE.Vector3(), uAbklingLang: new THREE.Vector3(), uLang: new THREE.Vector4(2, 2, 2, 2) });
    this.langZeit = 1.2;
    const g = new THREE.PlaneGeometry(o.w, o.h, 40, 30), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (o.w / 2), v = p.getY(i) / (o.h / 2); p.setZ(i, -o.stich * (u * u + v * v) / 2); }
    g.computeVertexNormals();
    const U = v => ({ value: v });
    this.u = {
      tBild: U(this.rt[0].texture), uAufl: U(new THREE.Vector2(this.cv.width, this.cv.height)), uGroesse: U(new THREE.Vector2(o.w, o.h)), uEcke: U(o.ecke), uRand: U(o.rand),
      uZeit: U(0), uHell: U(0), uRaster: U(240), uRasterTiefe: U(o.rasterTiefe), uMaske: U(o.maske), uMaskeN: U(300), uEin: U(new THREE.Vector2(1, 1)), uBlitz: U(1),
      uStoer: U(0), uRollen: U(0), uRausch: U(o.rausch), uRot: U(0), uGlas: U(o.glas), uBrumm: U(o.brumm), uSchwarz: U(o.schwarz), uGrund: U(new THREE.Color(o.grund)), uWoelb: U(o.woelb)
    };
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS_SCHIRM, fragmentShader: FS_SCHIRM, uniforms: this.u });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.userData.griff = { triff: t => this.#triff(t) };
    engine.ziele.push(this.mesh); engine.roehren.push(this);
    this.flaechen = []; this.schmutz = true; this.an = false; this.anim = null; this.stoer = { bis: 0, von: 0, staerke: 0 }; this.rot = 0; this.hell = o.hell;
    this.licht = null; this.lichtStark = 0;
    this.passe();
  }

  // Größe am Monitor hat sich geändert: Zeilenraster und Maske neu bemessen (grob genug, dass kein Moiré entsteht)
  passe() {
    const o = this.o, px = o.h * (1 - o.rand) * this.e.massstab;
    this.u.uRaster.value = Math.max(60, Math.round(px / o.zeile));
    this.u.uMaskeN.value = Math.max(80, Math.round(o.w * this.e.massstab / 3));
  }
  neu() { this.schmutz = true; }

  // ---- Flächen zum Antippen, in logischen Bildpunkten
  // Entfernte Stellen gelten als losgelassen: Ein Finger, der beim Wechsel des Blatts noch auf dem Schirm liegt, löst nichts mehr aus
  leereFlaechen(gruppe) { const bleibt = []; for (const f of this.flaechen) { if (gruppe && f.gruppe !== gruppe) bleibt.push(f); else f.gedrueckt = false; } this.flaechen = bleibt; }
  flaeche(id, x, y, w, h, klick, gruppe = '') { const f = { id, x, y, w, h, gruppe, klick, gedrueckt: false, runter: () => { f.gedrueckt = true; this.neu(); }, hoch: innen => { const war = f.gedrueckt; f.gedrueckt = false; this.neu(); if (war && innen && f.klick) f.klick(f); } }; this.flaechen.push(f); return f; }
  #triff(t) {
    if (!t.uv || !this.an) return null;
    const o = this.o; let qx = (t.uv.x * 2 - 1) / (1 - o.rand), qy = (t.uv.y * 2 - 1) / (1 - o.rand);
    const k = 1 + 0.016 * o.woelb * (qx * qx + qy * qy); qx *= k; qy *= k;
    const x = (qx * 0.5 + 0.5) * this.bw, y = (1 - (qy * 0.5 + 0.5)) * this.bh;
    for (let i = this.flaechen.length - 1; i >= 0; i--) { const f = this.flaechen[i]; if (x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h) return f; }
    return null;
  }

  // ---- Zustände
  ein(sofort = false) { this.an = true; this.anim = sofort || RUHIG.matches ? null : { art: 'ein', t: 0, dauer: 0.72 }; if (!this.anim) this.#setze(1, 1, 1, 1); }
  aus(sofort = false) { this.anim = sofort || RUHIG.matches ? null : { art: 'aus', t: 0, dauer: 1.5 }; if (!this.anim) { this.an = false; this.#setze(1, 1, 1, 0); } return new Promise(r => { this.nachAus = r; if (!this.anim) r(); }); }
  stoerung(staerke = 1, sek = 0.28) { if (RUHIG.matches) return; this.stoer = { von: this.e.zeit, bis: this.e.zeit + sek, staerke }; }
  langesNachleuchten(x, y, w, h, sek = 1.2) { this.matNach.uniforms.uLang.value.set(x / this.bw, 1 - (y + h) / this.bh, (x + w) / this.bw, 1 - y / this.bh); this.langZeit = sek; }
  #setze(sx, sy, blitz, hell) { this.u.uEin.value.set(sx, sy); this.u.uBlitz.value = blitz; this.u.uHell.value = hell * this.hell; this.pegel = hell; }

  // ---- je Bild: Nachleuchten rechnen, Effekte fortschreiben
  leuchte(dt, t) {
    const u = this.u, o = this.o; u.uZeit.value = RUHIG.matches ? 0 : t;
    if (this.anim) {
      const a = this.anim; a.t += dt; const s = klemme(a.t / a.dauer, 0, 1);
      if (a.art === 'aus') {
        const sy = 1 - weich(stueck(s, 0, 0.2)) * 0.994, sx = 1 - weich(stueck(s, 0.5, 0.86)) * 0.986;
        this.#setze(sx, sy, 1 + stueck(s, 0, 0.2) * 3.5 + stueck(s, 0.5, 0.86) * 5, 1 - stueck(s, 0.86, 1));
        if (s >= 1) { this.anim = null; this.an = false; this.#setze(1, 1, 1, 0); if (this.nachAus) { this.nachAus(); this.nachAus = null; } }
      } else {
        const sx = 0.02 + weich(stueck(s, 0, 0.14)) * 0.98, auf = weich(stueck(s, 0.3, 0.82)), sy = 0.006 + auf * 1.034 - weich(stueck(s, 0.82, 1)) * 0.04;
        this.#setze(sx, sy, 1 + (1 - auf) * 5, stueck(s, 0, 0.08));
        if (s >= 1) { this.anim = null; this.#setze(1, 1, 1, 1); }
      }
    } else if (this.an) u.uHell.value = this.hell * (this.pegel === undefined ? 1 : this.pegel);
    // Flackern (beim Tod): Das Bild bricht in unregelmäßigen Abständen kurz ein, auf allen Röhren im selben Takt
    if (this.flacker && !RUHIG.matches) u.uHell.value *= 1 - this.flacker * flackerTief(t);
    const st = this.stoer; u.uStoer.value = t < st.bis ? st.staerke * (1 - (t - st.von) / (st.bis - st.von)) : (this.dauerStoer || 0);
    u.uRot.value = this.rot;
    if (this.licht) this.licht.intensity = this.lichtStark * (this.an || this.anim ? klemme(u.uHell.value / this.hell, 0, 1.6) : 0) * (1 + this.rot * 0.4);
    if (this.schmutz) { this.tex.needsUpdate = true; this.schmutz = false; }
    const n = this.matNach.uniforms, k = o.abkling, f = RUHIG.matches || this.ohneNachleuchten ? 0 : 1;
    n.uAbkling.value.set(f * Math.exp(-dt / k[0]), f * Math.exp(-dt / k[1]), f * Math.exp(-dt / k[2]));
    n.uAbklingLang.value.setScalar(f * Math.exp(-dt / this.langZeit));
    n.tAlt.value = this.rt[this.akt].texture; this.akt = 1 - this.akt;
    this.e.durchlauf(this.matNach, this.rt[this.akt]);
    u.tBild.value = this.rt[this.akt].texture;
  }

  weg() {
    const e = this.e; e.roehren.splice(e.roehren.indexOf(this), 1); e.ziele.splice(e.ziele.indexOf(this.mesh), 1);
    this.rt[0].dispose(); this.rt[1].dispose(); this.tex.dispose(); this.mat.dispose(); this.matNach.dispose(); this.mesh.geometry.dispose();
  }
}
