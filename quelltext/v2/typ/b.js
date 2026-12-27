/* Typ-79-B: das Brückenpult. Vier Bildröhren in einer Wand, jede mit eigener Leuchtfarbe und eigener Aufgabe, davor ein
   geneigtes Tastenpult mit Programmtasten, Schnellbefehlen, Leuchtanzeige und Notausstieg.
   M1 zeigt das Blatt des gewählten Programms (Farbröhre, Vektorgrafik), M2 den Fernschreiber (grün), M3 die Anlagen (weiß),
   M4 den Piloten (türkis). Die Programme wählt man an den Tasten des Pults, die Blätter eines Programms oben rechts auf M1. */
import * as THREE from '../lib/three.module.js';
import { klemme, RUHIG } from '../kern/engine.js';
import { platteGeo, maleKlein, maleProgramm } from '../kern/bauteile.js';
import { Zeichner, Fernschreiber, Herzlinie, G, NF0, NF1, NF3, zahl, dauer, zwei, strecke } from '../kern/zeichner.js';
import { Globus, zeichneTunnel, zeichneSterne } from '../kern/draht.js';
import { W, LAMPEN, ANLAGEN, QT_WORT } from '../daten/modell.js';
import { REITER } from '../blatt/blaetter.js';
import { schiffsBild, schildRing, stand } from '../blatt/grafik.js';
import { Typ, kurs3, pzt, ganz, serverText, sitzung, anlagenStand, anlagenEin } from './basis.js';

const WARN = '#ffc933', ROT = '#ff4332';
// M1: Palette der gemeinsamen Grafiken, dazu die Zusatzfarben der Farbröhre
const P1 = { weiss: '#eef5ff', hell: '#eef5ff', klar: '#62e4ff', mittel: '#6f8fd8', matt: '#3d63c8', dunkel: '#2148b0', fein: '#152c6c', flaeche: '#2452c4', tinte: '#f4f8ff',
  warn: WARN, rot: ROT, warnTinte: '#1c1200', rotTinte: '#1c0400', font: 'daten', gewicht: 400, titel: 'film', sk: 1 };
const C1 = { blau: '#4a86ff', violett: '#b48cff', gruen: '#56f08a' };
const C2 = { hell: '#b4ffcf', gruen: '#4cf083', mittel: '#27b45c', matt: '#167a3c', dunkel: '#0b4020', flaeche: '#1f9a48', tinte: '#02150a', weiss: '#eafff2' };
const C3 = { hell: '#f0f4ff', mittel: '#a3aecb', matt: '#5d6784', dunkel: '#2c3246', flaeche: '#b9c3dc', tinte: '#0a0d16' };
const C4 = { hell: '#d2fff9', klar: '#62f0e0', mittel: '#2fbfb2', matt: '#1b857c', dunkel: '#0d4a45', flaeche: '#22998d', tinte: '#02110f' };
const D = Math.PI / 180;
// Aufteilung von M1: Kopf, links die Messwerte, rechts die Grafik, unten die Meldezeile
const KOPF = 48, OBEN = 54, UNTEN = 462, SPALTE = 232;

export class TypB extends Typ {
  constructor(engine) {
    super(engine, 'b', 'Typ-79-B'); this.letzt = [-1, -1, -1]; this.globen = new Map();
    this.bau();
  }

  bau() {
    const e = this.e, S = this.S, hell = '#d2cfc0', matt = '#a3a093';
    e.umgebung();
    this.gruppe.add(new THREE.HemisphereLight(0xa9bccd, 0x14171a, 0.85));
    const sonne = new THREE.DirectionalLight(0xdce8ff, 1.7); sonne.position.set(-900, 1300, 1500); this.gruppe.add(sonne); this.gruppe.add(sonne.target);
    const wand = new THREE.Mesh(new THREE.PlaneGeometry(4200, 2400), S.dunkel); wand.position.z = -70; this.gruppe.add(wand);
    // ---- Monitorwand
    this.platte(6, 6, 1588, 590, { r: 14, tiefe: 10, fase: 3, z: -10, stoff: S.lack });
    this.m1 = this.monitor(482, 14, 724, 575, { rahmen: 18, trichter: 16, tiefe: 40, grund: 12, rInnen: 36, stich: 18, maske: 0.5, glut: 0x121c3a, hell: 2.15, abkling: [0.05, 0.06, 0.07], lichtFarbe: 0x6f9bff, lichtStark: 0.9 });
    this.m2 = this.monitor(14, 14, 460, 345, { glut: 0x0d3f20, lichtFarbe: 0x58ff9a, lichtStark: 0.5 });
    this.m3 = this.monitor(1214, 14, 372, 284, { glut: 0x1c2233, abkling: [0.05, 0.05, 0.06], lichtFarbe: 0xdfe8ff, lichtStark: 0.32 });
    this.m4 = this.monitor(1214, 305, 372, 284, { glut: 0x0c3438, abkling: [0.04, 0.09, 0.08], lichtFarbe: 0x5ff0e0, lichtStark: 0.32 });
    this.Z1 = new Zeichner(this.m1.ctx); this.Z2 = new Zeichner(this.m2.ctx); this.Z3 = new Zeichner(this.m3.ctx); this.Z4 = new Zeichner(this.m4.ctx);
    this.todMass = { w: this.m4.bw - 28, h: 96 };
    const schild = (x, y, text) => this.druck(x, y, 300, 14, 34, Z => Z.text(0, 10.5, text, { px: 9.5, farbe: '#dcd8c8', sperr: 1.6, max: 296 }));
    schild(40, 343, 'M2 · ' + G('Fernschreiber')); schild(1240, 282, 'M3 · ' + G('Anlagen')); schild(1240, 573, 'M4 · ' + G('Pilot'));
    this.druck(510, 571, 340, 16, 40, Z => Z.text(0, 11.5, 'M1 · ' + G('Programm') + ' · ' + G('Farbröhre'), { px: 9.5, farbe: '#dcd8c8', sperr: 1.6, max: 336 }));
    // Meldetafel unter dem Fernschreiber
    this.platte(14, 367, 460, 222, { r: 7, tiefe: 8, fase: 2, stoff: S.lackHell });
    for (const [sx, sy] of [[25, 378], [463, 378], [25, 578], [463, 578]]) this.schraube(sx, sy, 8, 3.3);
    this.druck(38, 373, 412, 16, 8, Z => { const b = Z.text(0, 12, G('Meldetafel'), { f: 'film', px: 8.5, farbe: hell, sperr: 2.4, max: 300 }); Z.text(412, 12, 'B1', { px: 9.5, farbe: matt, aus: 'r', sperr: 1 }); Z.linie(b + 10, 8, 382, 8, '#6c6a60', 0.7); });
    this.leuchten = {};
    LAMPEN.forEach(([k, kurz, lang], i) => { this.leuchten[k] = this.leuchte(30 + (i % 5) * 86, 398 + Math.floor(i / 5) * 80, 82, 74, { kurz, lang: G(lang), z: 8 }); });
    this.druck(38, 562, 412, 16, 8, Z => Z.text(0, 11, G('Rot Störung · Gelb Hinweis · Dunkel unauffällig'), { px: 9.5, farbe: matt, sperr: 1, max: 410 }));
    // ---- Tastenpult, nach vorn geneigt
    this.prog = {}; this.tasten = [];
    this.geneigt(598, 28, () => {
      this.platte(60, 600, 1480, 300, { r: 12, tiefe: 12, fase: 3, z: -12, stoff: S.lack });
      for (const [sx, sy] of [[74, 614], [1526, 614], [74, 886], [1526, 886]]) this.schraube(sx, sy, 0, 4);
      const titel = (x, w, text, nr) => this.druck(x, 610, w, 16, 0, Z => { const b = Z.text(0, 12, text, { f: 'film', px: 8.5, farbe: hell, sperr: 2.4, max: w - 60 }); Z.text(w, 12, nr, { px: 9.5, farbe: matt, aus: 'r', sperr: 1 }); Z.linie(b + 10, 8, w - 30, 8, '#6c6a60', 0.7); });
      titel(96, 584, G('Programme'), 'B2'); titel(712, 288, G('Zeit und Vorrat'), 'B3'); titel(1030, 500, G('Schnellbefehle'), 'B4');
      REITER.forEach(([id, name], i) => { this.prog[id] = this.taste(92 + (i % 6) * 100, 634 + Math.floor(i / 6) * 78, 96, 74, { id: 'p-' + id, text: G(name), kurz: zwei(i + 1), male: maleProgramm, farbe: '#1fae62', aktion: () => this.rufe('reiter', id) }); });
      for (let i = 0; i < 8; i++) this.tasten.push(this.taste(1026 + (i % 4) * 127, 634 + Math.floor(i / 4) * 78, 123, 74, { id: 'f' + (i + 1), text: '', kurz: 'F' + (i + 1), aktion: () => this.rufe('taste', i) }));
      // Leuchtanzeige in der Mitte
      this.netz(platteGeo(304, 152, { r: 4, tiefe: 3, fase: 1.2 }), S.dunkel, 856, 710, 0);
      this.uhr = this.leuchtflaeche(712, 642, 288, 60, 3.2, { stark: 1.25 });
      this.vorrat = this.leuchtflaeche(712, 708, 288, 72, 3.2, { stark: 1.15 });
      this.scheibe(708, 638, 296, 146, 3.6);
      // Notausstieg mit Warnschraffur
      this.druck(92, 802, 250, 84, 0, (Z, c) => {
        c.save(); c.beginPath(); c.rect(0, 0, 250, 84); c.clip(); c.fillStyle = '#b3371f'; c.fillRect(0, 0, 250, 84); c.strokeStyle = '#15100c'; c.lineWidth = 9; for (let i = -84; i < 340; i += 22) { c.beginPath(); c.moveTo(i, 88); c.lineTo(i + 92, -4); c.stroke(); } c.restore();
        c.fillStyle = '#16181a'; c.fillRect(8, 8, 234, 68); Z.text(125, 23, G('Notausstieg'), { f: 'film', px: 9, farbe: '#f0c4b4', aus: 'm', sperr: 2, max: 220 });
      });
      this.not = this.taste(108, 830, 218, 46, { id: 'not', text: G('Halten'), kurz: '1,5 S', male: maleKlein, halten: 1500, farbe: '#ff5a3c', aktion: () => this.rufe('not') }); this.not.setze(G('Gesichert'), 0);
      this.sperre = this.taste(364, 836, 150, 42, { id: 'sperre', text: G('Sperre'), kurz: 'S1', male: maleKlein, aktion: () => this.rufe('sperre') });
      this.menue = this.taste(524, 836, 150, 42, { id: 'menue', text: G('Menü'), kurz: 'S2', male: maleKlein, aktion: () => this.rufe('menue') }); this.menue.setze(G('Optionen'), 0);
      this.tonTaste = this.taste(712, 836, 150, 42, { id: 'ton', text: G('Ton'), kurz: 'S3', male: maleKlein, aktion: () => this.rufe('ton') });
      this.druck(364, 806, 310, 20, 0, Z => Z.text(0, 13, G('Bedienung'), { f: 'film', px: 8.5, farbe: hell, sperr: 2.4, max: 300 }));
      this.druck(1030, 800, 500, 86, 0, Z => {
        Z.text(500, 42, 'TYP 79-B', { f: 'schablone', px: 36, farbe: hell, aus: 'r' }); Z.text(499, 60, G('Brückenpult') + ' · SC COCKPIT · ' + G('Bordanzeige'), { px: 9.5, farbe: matt, aus: 'r', sperr: 1.1, max: 330 }); Z.text(499, 74, G('Gerät') + ' 02 · ' + G('Version') + ' 2 · ' + G('Vier Bildröhren'), { px: 9.5, farbe: matt, aus: 'r', sperr: 1.1, max: 330 });
        [['M1', 'Programm'], ['M2', 'Auftrag'], ['M3', 'Anlagen'], ['M4', 'Pilot']].forEach(([m, n], i) => { Z.text(0, 22 + i * 16, m, { f: 'film', px: 8.5, farbe: hell, sperr: 1.5 }); Z.text(34, 22 + i * 16, G(n), { px: 9.5, farbe: matt, sperr: 1.2, max: 120 }); });
      });
    });
    // Laufschrift, Herzlinie
    this.fs = new Fernschreiber({ zeilen: 10, cps: 30, breite: this.m2.bw - 30, miss: (s, z) => this.Z2.breite(s, this.stil(z)) });
    this.herz = new Herzlinie({ w: this.m4.bw - 28, h: 64 });
    this.m4.langesNachleuchten(14, 34, this.m4.bw - 28, 68, 0.5);
    this.m2.flaeche('schreiber', 0, 0, this.m2.bw, this.m2.bh, () => this.rufe('schreiber'));
    this.setzeFlaechen();
  }

  stil(z) { return { f: 'film', px: z && z.u ? 11.5 : 11, sperr: 2 }; }
  wechselRoehren() { return [this.m1]; }
  // Feld der Grafik auf M1: breite Listen nehmen auch den Platz der Messwerte
  feld() { const w = this.m1.bw; return this.V.def.breit ? { x: 20, y: OBEN, w: w - 40, h: UNTEN - OBEN } : { x: SPALTE + 6, y: OBEN, w: w - SPALTE - 26, h: UNTEN - OBEN }; }
  blattMass() { const n = this.V.blaetter.length, bw = n > 3 ? 84 : 104, w = this.m1.bw; return { n, bw, x: i => w - 20 - (n - i) * bw + 4 }; }
  globus(name) { let g = this.globen.get(name); if (!g) { if (this.globen.size > 3) this.globen.clear(); g = new Globus(name || 'x'); this.globen.set(name, g); } return g; }

  // ---- Berührbare Stellen: Blätter und Listen auf M1 (der Fernschreiber auf M2 liegt fest)
  setzeFlaechen() {
    const r = this.m1, M = this.blattMass(); r.leereFlaechen();
    if (M.n > 1) for (let i = 0; i < M.n; i++) r.flaeche('blatt-' + i, M.x(i), 18, M.bw - 4, 26, () => this.rufe('blatt', i));
    this.listenStellen(r, this.feld(), P1);
  }

  // ---- Werte, die zehnmal je Sekunde wechseln: Lampen, Tasten, Leuchtanzeige
  wert() {
    const V = this.V;
    for (const [k] of LAMPEN) this.leuchten[k].setze(W.leuchten[k]);
    // Programmtasten: Das gezeigte Programm leuchtet grün, die Taste „Auto“ türkis, solange die Automatik wählt
    for (const [id] of REITER) { const auto = id === 'auto' && V.wahl === 'auto'; this.prog[id].setze('', auto || id === V.seite ? 1 : 0, auto ? '#2aa7b8' : '#1fae62'); }
    V.tasten.forEach((k, i) => { const T = this.tasten[i]; if (!T) return; if (!k) { T.benenne('', 'F' + (i + 1), 0); T.setze('', 0); return; } T.benenne(k.n, 'F' + (i + 1), k.halten || 0, k.frei ? '' : G('n/v')); T.setze(k.z, k.an, k.rot ? '#ff5a3c' : '#2ee07a'); });
    this.not.setze(G(V.notFrei ? 'Gesichert' : 'n/v'), 0);
    this.sperre.setze(G(V.sperre ? 'Gesperrt' : LX('Frei', 'Unlocked')), V.sperre ? 1 : 0, WARN); this.tonTaste.setze(G(V.ton ? 'Ein' : 'Aus'), V.ton ? 1 : 0);
    const us = V.uhr + V.datum;
    if (this.uhrText !== us) {
      this.uhrText = us; const u = this.uhr; u.c.fillStyle = '#000'; u.c.fillRect(0, 0, u.w, u.h);
      u.Z.text(12, 44, '88:88:88', { f: 'segment', px: 34, farbe: '#06231f', sperr: 1 }); u.Z.text(12, 44, V.uhr, { f: 'segment', px: 34, farbe: '#5fffe0', sperr: 1 });
      u.Z.text(u.w - 10, 24, G('Ortszeit'), { px: 10, farbe: '#3c9a8c', aus: 'r', sperr: 1.2, max: 84 }); u.Z.text(u.w - 10, 44, V.datum, { px: 12, farbe: '#5fffe0', aus: 'r', sperr: 0.6, max: 84 }); u.neu();
    }
    const ks = ganz(W.h2) + '/' + ganz(W.qt);
    if (this.vorratText !== ks) {
      this.vorratText = ks; const v = this.vorrat; v.c.fillStyle = '#000'; v.c.fillRect(0, 0, v.w, v.h);
      [['H2', W.h2, 10], ['QT', W.qt, 40]].forEach(([n, p, py]) => { const da = zahl(p), farbe = !da ? '#1c4a36' : p < 10 ? ROT : p < 25 ? WARN : '#63ffa0'; v.Z.text(10, py + 15, n, { f: 'film', px: 11, farbe: '#3c9a6c', sperr: 1 }); v.Z.glieder(46, py, 176, 17, da ? p / 100 : 0, 20, farbe, '#0b2417', 2); v.Z.text(v.w - 26, py + 16, da ? String(Math.min(100, Math.round(p))) : '--', { f: da ? 'segment' : 'daten', px: 19, farbe, aus: 'r' }); v.Z.text(v.w - 21, py + 15, '%', { px: 12, farbe: '#3c9a6c' }); });
      v.neu();
    }
  }

  // ---- je Bild: M1 und M4 flüssig, der Fernschreiber zehnmal, die Anlagen viermal je Sekunde
  bild(t, dt) {
    this.takte(t, dt);
    const film = !!window.FILM, L = this.letzt;
    if (film || t - L[0] >= 1 / 31 || t < L[0]) { L[0] = t; this.maleM1(t); this.malePilot(t); }
    if (film || t - L[1] >= 0.1 || t < L[1]) { L[1] = t; this.maleSchreiber(t); }
    if (film || t - L[2] >= 0.25 || t < L[2]) { L[2] = t; this.maleAnlagen(t); }
  }

  // ================================================================ M1: das Blatt des Programms
  maleM1(t) {
    const r = this.m1, c = r.ctx, Z = this.Z1, V = this.V, w = r.bw, h = r.bh, blink = RUHIG.matches || (t % 1) < 0.5, I = this.bannerInfo, M = this.blattMass(), R = this.feld();
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    Z.kasten(8, 8, w - 16, h - 16, C1.blau, 2); Z.kasten(13, 13, w - 26, h - 26, P1.dunkel, 1);
    // Kopf: Programm und Überschrift des Blatts, rechts die Blätter
    const frei = M.n > 1 ? M.x(0) - 10 : w - 26, b = Z.text(26, 38, V.name, { f: 'film', px: 16, farbe: P1.weiss, sperr: 3, max: 190 });
    Z.text(44 + b, 37, V.kopf, { px: 11.5, farbe: P1.klar, sperr: 1.6, max: frei - 48 - b });
    if (M.n > 1) V.blaetter.forEach((s, i) => { const bx = M.x(i), an = i === V.blattNr, text = (i + 1) + ' ' + s, bw = M.bw - 8, druck = this.gedrueckt('blatt-' + i); if (an) Z.invers(bx, 20, bw, 22, text, { flaeche: P1.flaeche, tinte: P1.tinte, px: 11, sperr: 1, aus: 'm' }); else { Z.kasten(bx, 20, bw, 22, druck ? P1.weiss : P1.matt, 1); Z.text(bx + bw / 2, 35, text, { px: 11, farbe: P1.mittel, aus: 'm', sperr: 1, max: bw - 8 }); } });
    Z.linie(14, KOPF + 0.5, w - 14, KOPF + 0.5, C1.blau, 1);
    // Messwerte links, Grafik rechts
    if (!V.def.breit) { this.maleSpalte(Z, c); Z.linie(SPALTE + 0.5, OBEN + 2, SPALTE + 0.5, UNTEN, P1.dunkel, 1); }
    Z.beschneide(R.x, R.y, R.w, R.h, () => this.maleGrafik(c, Z, R, P1, t, { flug: k => this.maleFlug(k), quantum: k => this.maleQuantum(k) }));
    if (I && !I.klein) this.maleBannerIn(Z, c, 246, 112, w - 272, 66, P1, blink, { px: 10.5, sperr: 0.6 });
    // Meldezeile: Verbindung und Ort, rechts das Datum oder eine kurze Rückmeldung. Eine lang stehende Warnung nimmt die ganze Zeile.
    Z.linie(14, UNTEN + 4.5, w - 14, UNTEN + 4.5, C1.blau, 1);
    const zy = UNTEN + 9, by = zy + 12.5;
    if (I && I.klein) this.maleStreifenIn(Z, c, 20, zy, w - 40, 17, P1, { px: 10.5, sperr: 0.8 });
    else {
      const gut = W.ok || W.demo, mb = Math.max(50, Z.breite(V.marke, { px: 10.5, sperr: 1.5 }) + 14), m = V.meldung;
      Z.invers(20, zy, mb, 17, V.marke, { flaeche: gut ? P1.flaeche : WARN, tinte: gut ? P1.tinte : P1.warnTinte, px: 10.5, sperr: 1.5, aus: 'm' });
      let rb = 0;
      if (m) { const ms = { px: 10.5, sperr: 1 }; rb = Math.min(260, Z.breite(m.t, ms) + 16); Z.invers(w - 20 - rb, zy, rb, 17, m.t, { ...ms, flaeche: m.art === 'rot' ? ROT : m.art === 'warn' ? WARN : P1.klar, tinte: m.art === 'rot' ? P1.rotTinte : m.art === 'warn' ? P1.warnTinte : '#02121a', aus: 'm' }); }
      else rb = Z.text(w - 22, by, G('Datum') + ' ' + V.datum, { px: 10.5, farbe: P1.mittel, aus: 'r', sperr: 1.2 });
      Z.text(30 + mb, by + 0.5, W.ort.length ? W.ort.join('  /  ').toUpperCase() : G('Ort unbekannt'), { f: 'film', px: 10, farbe: P1.weiss, sperr: 1.4, max: w - 64 - mb - rb });
    }
    r.neu();
  }

  // Messwerte: Name oben, Wert im gefüllten Feld darunter, darunter die Balken. Im Flug steht unten das Schiff im Schildring.
  maleSpalte(Z, c) {
    const V = this.V, x = 26, flug = V.def.g === 'flug', unten = UNTEN - (flug ? 122 : 0);
    const balken = V.balken.slice(0, flug ? 2 : 4), hB = balken.length ? balken.length * 18 + 8 : 0, werte = V.werte.slice(0, flug ? 6 : 8), schritt = werte.length ? Math.min(44, (unten - 58 - hB) / werte.length) : 44;
    werte.forEach(([name, wert, einheit, art], i) => {
      const y = 58 + i * schritt, fl = art === 'rot' ? ROT : art === 'warn' ? WARN : P1.flaeche, ti = art === 'rot' ? P1.rotTinte : art === 'warn' ? P1.warnTinte : P1.tinte, fw = einheit ? 150 : 196;
      Z.text(x, y + 10, name, { px: 10.5, farbe: art === 'rot' ? ROT : art === 'warn' ? WARN : P1.klar, sperr: 1.4, max: 196 });
      Z.invers(x, y + 14, fw, 22, wert, { flaeche: fl, tinte: ti, px: 16, aus: 'r', sperr: 0.8, rand: 6 });
      if (einheit) Z.text(x + 156, y + 30, einheit, { px: 10.5, farbe: P1.mittel, sperr: 0.6, max: 42 });
      if (i === 0 && V.leiste && schritt >= 40) { const L = V.leiste; Z.flaeche(x, y + 37, fw, 2.5, P1.fein); Z.flaeche(x, y + 37, fw * klemme(L.v, 0, 1), 2.5, P1.klar); if (L.marke !== null) Z.flaeche(x + fw * L.marke, y + 35.5, 1.5, 5.5, P1.weiss); }
    });
    if (balken.length) {
      const ns = { px: 10.5, sperr: 1.2 }, nb = klemme(Math.max(...balken.map(q => Z.breite(q[0], ns))), 36, 84), bx = x + nb + 8, bb = 148 - nb; let y = unten - hB + 8;
      for (const [n, v, art] of balken) { const farbe = art === 'rot' ? ROT : art === 'warn' ? WARN : P1.klar; Z.text(x, y + 10, n, { ...ns, farbe: P1.klar, max: nb }); Z.glieder(bx, y, bb, 11, zahl(v) ? v / 100 : 0, Math.max(8, Math.round(bb / 5.9)), farbe, P1.fein, 2); Z.text(x + 196, y + 10.5, pzt(v), { px: 11, farbe: zahl(v) ? P1.weiss : P1.matt, aus: 'r' }); y += 18; }
    }
    if (flug) { // Schiff von oben im Schildring, daneben Schild und Rumpf
      const sx = 124, sy = UNTEN - 56, k = { c, Z, P: P1, W }, S = W.schild;
      Z.linie(x, unten + 4.5, x + 196, unten + 4.5, P1.dunkel, 1);
      schildRing(k, sx, sy, 44, 4); schiffsBild(k, sx, sy, 62, 62, 34);
      Z.text(x, unten + 22, G('Schild'), { px: 10.5, farbe: P1.klar, sperr: 1.2 }); Z.text(x, unten + 38, S.da ? pzt(S.ges) : G('n/v'), { px: 14, farbe: S.da ? stand(P1, S.ges) : P1.matt });
      Z.text(x + 196, unten + 22, G('Rumpf'), { px: 10.5, farbe: P1.klar, aus: 'r', sperr: 1.2 }); Z.text(x + 196, unten + 38, pzt(W.rumpf), { px: 14, farbe: stand(P1, W.rumpf), aus: 'r' });
    }
  }
  // Eckwert in der Grafik: Name klein, Wert darunter (Wörter in der Filmschrift, Zahlen in der Datenschrift)
  ecke(Z, x, y, name, wert, aus = 'l', zahlen = false) { Z.text(x, y, name, { px: 10.5, farbe: P1.klar, aus, sperr: 1.4, max: 150 }); Z.text(x, y + 17, wert, zahlen ? { px: 15, farbe: P1.weiss, aus, sperr: 0.6, max: 170 } : { f: 'film', px: 13, farbe: P1.weiss, aus, sperr: 1.4, max: 170 }); }

  // ---- Flug: der Himmelskörper von oben, er dreht mit dem Kurs; in der Mitte der Punkt unter dem Schiff
  maleFlug(k) {
    const { c, Z, R, t } = k, gx = R.x + R.w / 2 - 6, gy = R.y + R.h / 2 - 2, gr = Math.min(R.w, R.h) * 0.37, kurs = zahl(W.kurs) ? W.kurs : 0;
    zeichneSterne(c, { x: R.x, y: R.y, w: R.w, h: R.h, saatwert: 5, n: 60, farbe: P1.matt });
    if (W.nah) { c.fillStyle = '#000'; c.beginPath(); c.arc(gx, gy, gr + 1, 0, 6.2832); c.fill(); this.globus(W.koerper).zeichne(c, { cx: gx, cy: gy, r: gr, dreh: t * 0.02, neig: 1.05, roll: -kurs * D, farben: { netz: P1.fein, haupt: P1.dunkel, rand: C1.blau, stufen: [P1.klar, C1.violett, C1.gruen] }, dicke: 1 }); }
    else for (const [rr, st] of [[gr, null], [gr * 0.62, [3, 5]], [gr * 0.3, [2, 6]]]) Z.kreis(gx, gy, rr, P1.dunkel, 1, 0, Math.PI * 2, st);
    // Kursring
    c.lineWidth = 1; c.setLineDash([]);
    for (const hellig of [0, 1]) { c.strokeStyle = hellig ? P1.weiss : C1.blau; c.beginPath(); for (let g = 0; g < 360; g += 5) { const haupt = g % 30 === 0; if ((haupt ? 1 : 0) !== hellig) continue; const a = (g - kurs) * D, l = haupt ? 9 : g % 10 === 0 ? 5 : 3, s = Math.sin(a), q = -Math.cos(a); c.moveTo(gx + (gr + 7) * s, gy + (gr + 7) * q); c.lineTo(gx + (gr + 7 + l) * s, gy + (gr + 7 + l) * q); } c.stroke(); }
    if (zahl(W.kurs)) for (let g = 0; g < 360; g += 30) { const a = (g - kurs) * D, rt = gr + 27, nm = g === 0 ? 'N' : g === 90 ? LX('O', 'E') : g === 180 ? 'S' : g === 270 ? 'W' : zwei(g / 10); Z.text(gx + rt * Math.sin(a), gy - rt * Math.cos(a) + 4, nm, { px: g % 90 === 0 ? 12.5 : 10.5, farbe: g % 90 === 0 ? P1.weiss : P1.mittel, aus: 'm' }); }
    c.fillStyle = P1.weiss; c.beginPath(); c.moveTo(gx, gy - gr - 4); c.lineTo(gx - 5, gy - gr - 14); c.lineTo(gx + 5, gy - gr - 14); c.closePath(); c.fill();
    // Punkt unter dem Schiff mit Radarhöhe
    Z.ecken(gx - 15, gy - 15, 30, 30, 7, P1.weiss, 2); Z.kreuz(gx, gy, 5, P1.weiss, 1);
    Z.linie(gx + 15, gy - 15, gx + 44, gy - 44, P1.weiss, 1);
    c.fillStyle = '#000'; c.fillRect(gx + 41, gy - 89, 138, 48); Z.kasten(gx + 44, gy - 86, 132, 42, P1.weiss, 1);
    Z.text(gx + 52, gy - 70, G('Radarhöhe'), { px: 10.5, farbe: P1.klar, sperr: 1.4, max: 118 }); Z.text(gx + 52, gy - 52, zahl(W.radar) ? NF0.format(W.radar) + ' M' : '--', { px: 15, farbe: P1.weiss, sperr: 0.6, max: 118 });
    // Eckwerte
    this.ecke(Z, R.x + 8, R.y + 18, G('Modus'), W.modus || '--');
    this.ecke(Z, R.x + R.w - 8, R.y + 18, W.nah ? G('Himmelskörper') : G('Lage'), W.nah ? (W.koerper || '--').toUpperCase() : G('Freier Raum'), 'r');
    this.ecke(Z, R.x + 8, R.y + R.h - 28, G('Boost'), pzt(W.boost), 'l', true); this.ecke(Z, R.x + R.w - 8, R.y + R.h - 28, G('Luftdichte'), zahl(W.dichte) ? NF3.format(W.dichte) : '--', 'r', true);
    Z.text(gx, R.y + R.h - 6, W.nah ? G('Schema · Höhenlinien errechnet') : G('Kein Himmelskörper in der Nähe'), { px: 9.5, farbe: P1.matt, aus: 'm', sperr: 1, max: R.w - 200 });
  }

  // ---- Quantum: Blick in die Sprungbahn, das Ziel im Fadenkreuz
  maleQuantum(k) {
    const { c, Z, R, t } = k, Q = W.sprung, zx = R.x + R.w / 2 - 6, zy = R.y + R.h / 2 - 10, lauf = Q.zs === 'TRAVELING', ziel = !!Q.ziel, bis = this.tunnelBis(t);
    zeichneSterne(c, { x: R.x, y: R.y, w: R.w, h: R.h, saatwert: 11, n: 110, farbe: P1.matt, linien: 12, farbeLinie: P1.fein });
    if (bis > 0) zeichneTunnel(c, { cx: zx, cy: zy, gross: 230, t: lauf ? t : 0, tempo: 1, farben: lauf ? [P1.dunkel, C1.blau, C1.violett] : [P1.fein, P1.dunkel, P1.matt], n: 11, bis }); // erst, wenn der Sprung kommt
    for (const [rr, st] of [[40, null], [74, [3, 5]], [112, [2, 7]]]) Z.kreis(zx, zy, rr, ziel ? C1.gruen : P1.dunkel, 1, 0, Math.PI * 2, st);
    Z.ecken(zx - 22, zy - 22, 44, 44, 9, ziel ? P1.weiss : P1.matt, 2); Z.kreuz(zx, zy, 5, ziel ? P1.weiss : P1.matt, 1);
    if (ziel) {
      Z.linie(zx + 22, zy - 22, zx + 44, zy - 44, P1.weiss, 1);
      Z.invers(zx + 44, zy - 66, 132, 22, G(lauf ? 'Im Sprung' : 'Ziel'), { flaeche: P1.flaeche, tinte: P1.tinte, px: 11.5, sperr: 1, aus: 'm' });
      c.fillStyle = '#000'; c.fillRect(zx + 44, zy - 44, 132, 36);
      Z.text(zx + 46, zy - 28, Q.ziel.toUpperCase(), { f: 'film', px: 12, farbe: P1.weiss, sperr: 1.6, max: 132 });
      Z.text(zx + 46, zy - 13, G('Reststrecke') + ' ' + strecke(Q.rest).toUpperCase(), { px: 10.5, farbe: P1.klar, sperr: 0.6, max: 132 });
    } else Z.text(zx, zy + 136, G('Kein Ziel gewählt'), { px: 11, farbe: P1.mittel, aus: 'm', sperr: 1.4 });
    this.ecke(Z, R.x + 8, R.y + 18, G('Antrieb'), G(QT_WORT[Q.zs] || '--')); this.ecke(Z, R.x + 8, R.y + R.h - 28, G('Tempo'), zahl(W.tempo) ? NF0.format(W.tempo) + ' M/S' : '--', 'l', true);
    c.fillStyle = '#000'; c.fillRect(R.x + R.w - 176, R.y + R.h - 64, 172, 60); Z.kasten(R.x + R.w - 172, R.y + R.h - 60, 164, 52, zahl(Q.eta) ? P1.weiss : P1.matt, 1);
    Z.text(R.x + R.w - 90, R.y + R.h - 44, G('Ankunft in'), { px: 10.5, farbe: P1.klar, aus: 'm', sperr: 1.6, max: 150 }); Z.text(R.x + R.w - 90, R.y + R.h - 18, dauer(Q.eta), { px: 26, farbe: zahl(Q.eta) ? P1.weiss : P1.matt, aus: 'm', sperr: 1.5 });
  }

  // ================================================================ M2: Fernschreiber
  maleSchreiber(t) {
    const r = this.m2, c = r.ctx, Z = this.Z2, w = r.bw, h = r.bh;
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    const kb = Z.text(w - 14, 22, this.V.auftragKopf, { px: 10.5, farbe: C2.tinte, aus: 'r', sperr: 1, fett: 0.5, max: w * 0.55 });
    Z.invers(8, 8, w - 16, 19, '', { flaeche: C2.flaeche, tinte: C2.tinte, px: 11, sperr: 1.6 });
    Z.text(14, 22, G('Fernschreiber') + ' · ' + G('Auftrag'), { px: 11, farbe: C2.tinte, sperr: 1.6, fett: 0.5, max: w - 40 - kb });
    Z.text(w - 14, 22, this.V.auftragKopf, { px: 10.5, farbe: C2.tinte, aus: 'r', sperr: 1, fett: 0.5, max: w * 0.55 });
    let y = 50;
    for (const z of this.fs.sicht()) {
      const st = this.stil(z), farbe = z.k === 'rot' ? ROT : z.k === 'warn' ? WARN : z.k === 'hell' ? C2.weiss : C2.gruen;
      const b = z.t ? Z.text(16, y, z.t, { ...st, farbe }) : 0;
      if (z.u && z.t) Z.linie(16, y + 4.5, 16 + b, y + 4.5, farbe, 1.3);
      if (z.zeiger && (RUHIG.matches || t % 1 < 0.6 || this.fs.beschaeftigt)) Z.flaeche(16 + b + (z.t ? 4 : 0), y - 10, 8, 13, C2.hell);
      y += 20.5;
    }
    Z.linie(8, h - 30.5, w - 8, h - 30.5, C2.matt, 1);
    const kw = Z.text(w - 14, h - 13, zahl(W.konto) ? NF0.format(W.konto) + ' AUEC' : '--', { px: 12, farbe: C2.hell, aus: 'r', sperr: 0.6 });
    Z.text(14, h - 13, G('Sitzung') + ' ' + sitzung(), { px: 11.5, farbe: C2.gruen, sperr: 1, max: w - 40 - kw });
    r.neu();
  }

  // ================================================================ M3: Anlagen
  maleAnlagen(t) {
    const r = this.m3, c = r.ctx, Z = this.Z3, w = r.bw, h = r.bh, blink = RUHIG.matches || (t % 1) < 0.5, S = W.schild;
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    Z.invers(8, 8, w - 16, 19, G('Anlagen'), { flaeche: C3.flaeche, tinte: C3.tinte, px: 11, sperr: 1.6 });
    Z.text(w - 14, 22, W.strom ? anlagenEin() + '/' + ANLAGEN.length + ' ' + G('Ein') : '--', { px: 10.5, farbe: C3.tinte, aus: 'r', sperr: 1, fett: 0.5 });
    ANLAGEN.forEach(([k, name, , lampe], i) => {
      const y = 46 + i * 15.6, [wort, st, ein] = anlagenStand(k, lampe), stil = { px: 12, sperr: 0.6 };
      if (st === 2 && blink) { Z.flaeche(8, y - 11.5, w - 16, 14.5, ROT); Z.text(14, y, G(name), { ...stil, farbe: '#1c0400', fett: 0.5 }); Z.text(w - 14, y, wort, { ...stil, farbe: '#1c0400', aus: 'r', fett: 0.5 }); return; }
      const farbe = st === 2 ? ROT : st === 1 ? WARN : ein === null ? C3.matt : C3.mittel;
      const bw = Z.text(w - 14, y, wort, { ...stil, farbe: st ? farbe : ein ? C3.hell : C3.matt, aus: 'r' }), b = Z.text(14, y, G(name), { ...stil, farbe, max: w - 40 - bw });
      Z.punkte(14 + b + 6, w - 14 - bw - 6, y, C3.matt, 5);
    });
    Z.linie(8, 180.5, w - 8, 180.5, C3.matt, 1);
    // Schildseiten als Zahlen, darunter der Server
    Z.text(14, 198, G('Schild'), { px: 10.5, farbe: C3.mittel, sperr: 1.2, max: 60 });
    if (S.da) { const n = S.seiten.length, sw = (w - 96) / Math.max(4, n); S.seiten.forEach(([key, nm], i) => { const x = 82 + i * sw, v = S[key]; Z.text(x, 198, G(nm).slice(0, 1), { px: 10.5, farbe: C3.matt }); Z.text(x + 12, 198.5, ganz(v), { px: 13, farbe: !zahl(v) ? C3.matt : v < 35 ? ROT : v < 60 ? WARN : C3.hell }); }); }
    else Z.text(82, 198.5, G('n/v'), { px: 12, farbe: C3.matt });
    Z.text(14, 213, serverText(), { px: 10, farbe: C3.matt, sperr: 0.4, max: w - 28 });
    r.neu();
  }

  // ================================================================ M4: Pilot, beim Tod die Lebenszeichen
  malePilot(t) {
    const r = this.m4, c = r.ctx, Z = this.Z4, w = r.bw, h = r.bh, p = W.pilot;
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    if (this.todAn) {
      const L = this.todLinie, flach = L && L.staerke === 0;
      Z.invers(8, 8, w - 16, 19, G('Lebenszeichen'), { flaeche: ROT, tinte: '#1c0400', f: 'film', px: 11, sperr: 4, aus: 'm' });
      Z.kasten(8, 34, w - 16, h - 42, ROT, 2);
      if (L) L.zeichne(c, 14, 48, ['#5a140c', '#8f1f12', '#c22a18', ROT, '#ff6a55'], 2.2);
      Z.text(w / 2, h - 34, G(flach ? 'Signal verloren' : 'Puls fällt'), { f: 'film', px: 12.5, farbe: ROT, aus: 'm', sperr: 4, max: w - 40 });
      Z.text(w / 2, h - 16, G('Puls') + ' ' + (flach ? '000' : String(Math.round(40 * (L ? L.staerke : 0))).padStart(3, '0')), { px: 13, farbe: ROT, aus: 'm', sperr: 1.4 });
      r.neu(); return;
    }
    Z.invers(8, 8, w - 16, 19, G('Pilot'), { flaeche: C4.flaeche, tinte: C4.tinte, px: 11, sperr: 1.6 });
    Z.text(w - 14, 22, this.V.sitz, { px: 10.5, farbe: C4.tinte, aus: 'r', sperr: 1, fett: 0.5, max: w - 110 });
    this.herz.zeichne(c, 14, 36, this.herzFarben(C4), 1.6);
    Z.linie(8, 112.5, w - 8, 112.5, C4.matt, 1);
    Z.text(14, 131, G('Puls'), { px: 10.5, farbe: C4.mittel, sperr: 1.4 }); const bp = Z.text(14, 172, p.tot ? '00' : ganz(p.puls), { px: 42, farbe: p.tot ? ROT : C4.hell }); Z.text(20 + bp, 172, '/MIN', { px: 10.5, farbe: C4.matt, sperr: 1 });
    Z.text(14, 204, G('Gesundheit') + ' ' + (p.tot ? '0' : ganz(p.gesund)), { px: 12, farbe: p.tot ? ROT : C4.klar, sperr: 0.8, max: 112 });
    [['O2', pzt(p.o2)], ['Temp', zahl(p.temp) ? NF1.format(p.temp) + '°' : '--'], ['Nahrung', pzt(p.hunger)], ['Wasser', pzt(p.durst)]].forEach(([n, v], i) => { const y = 134 + i * 19, bn = Z.text(134, y, G(n), { px: 11, farbe: C4.mittel, sperr: 1, max: 70 }); Z.punkte(134 + bn + 6, w - 66, y, C4.matt, 5); Z.text(w - 14, y + 0.5, v, { px: 13, farbe: C4.hell, aus: 'r' }); });
    r.neu();
  }

  // ---- Schnittstelle der Regie
  zeige() { super.zeige(); this.setzeFlaechen(); }
}
