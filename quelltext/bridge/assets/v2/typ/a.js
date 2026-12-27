/* Typ-79-A: eine grüne Bildröhre im Gerät, rechts daneben das Bedienfeld mit Meldeleuchten, Vorratsanzeigen und Tasten.
   Das Bild der Röhre misst 1024 × 768 logische Punkte. Vorbild sind die Terminals der Filme: Ordner links, große Vektorgrafik,
   Datenspalte in inversen Feldern, der Auftrag als Laufschrift in breiter Schrift. */
import * as THREE from '../lib/three.module.js';
import { klemme, RUHIG } from '../kern/engine.js';
import { Roehre } from '../kern/roehre.js';
import { blendeGeo, platteGeo, stelle, maleKlein } from '../kern/bauteile.js';
import { Zeichner, Fernschreiber, Herzlinie, G, NF0, NF1, zahl, dauer, zwei, strecke } from '../kern/zeichner.js';
import { Globus, zeichneTunnel, zeichneSterne } from '../kern/draht.js';
import { W, LAMPEN, ANLAGEN, QT_WORT } from '../daten/modell.js';
import { REITER } from '../blatt/blaetter.js';
import { schiffsBild, schildRing, stand } from '../blatt/grafik.js';
import { Typ, kurs3, pzt, ganz, serverText, sitzung, paket, anlagenStand, anlagenEin } from './basis.js';

const F = {
  weiss: '#eafff2', hell: '#b4ffcf', klar: '#4cf083', mittel: '#27b45c', matt: '#167a3c', dunkel: '#0b4020', fein: '#0a3219',
  flaeche: '#1f9a48', tinte: '#02150a', warn: '#ffc933', rot: '#ff4332', warnTinte: '#1c1200', rotTinte: '#1c0400',
  font: 'daten', gewicht: 400, titel: 'film', sk: 1
};
const B = { w: 1024, h: 768 };
const GRAFIK = { x: 198, y: 126, w: 544, h: 394 }, SPALTE = { x: 754, y: 126, w: 250, h: 394 }, BREIT = { x: 198, y: 126, w: 806, h: 394 };
const SCHREIB = { x: 198, y: 532, w: 544, h: 218 }, PILOT = { x: 754, y: 532, w: 250, h: 122 }, KONTO = { x: 754, y: 662, w: 250, h: 88 };
const ORDNER = { y: 88, schritt: 40, h: 35 }, KOPF = { y: 88, h: 28 };
const D = Math.PI / 180;

export class TypA extends Typ {
  constructor(engine) {
    super(engine, 'a', 'Typ-79-A'); this.letztBild = -1; this.globen = new Map(); this.todMass = { w: 500, h: 96 };
    this.bau();
  }

  bau() {
    const e = this.e, S = this.S;
    e.umgebung();
    this.gruppe.add(this.hemi = new THREE.HemisphereLight(0xa9bccd, 0x14171a, 0.85));
    const sonne = this.sonne = new THREE.DirectionalLight(0xdce8ff, 1.7); sonne.position.set(-900, 1300, 1500); this.gruppe.add(sonne); this.gruppe.add(sonne.target);
    // Wand hinter dem Gerät und die Front
    const wand = new THREE.Mesh(new THREE.PlaneGeometry(4200, 2400), S.dunkel); wand.position.z = -46; this.gruppe.add(wand);
    // Die Röhre sitzt tief in ihrer Blende: Das Glas wölbt sich dem Betrachter entgegen, seine Ecken liegen hinter dem Rahmen
    this.platte(6, 6, 1588, 888, { r: 16, tiefe: 10, fase: 3, z: -10, stoff: S.lack });
    const bx = 24, by = 20, bw = 1118, bh = 860, cx = bx + bw / 2, cy = by + bh / 2;
    this.netz(blendeGeo(bw, bh, { r: 30, tiefe: 44, rahmen: 26, trichter: 20, grund: 12, rInnen: 46, wulst: 6 }), S.kunststoff, cx, cy, 0);
    const r = this.r = new Roehre(e, { w: 1036, h: 777, bild: [B.w, B.h], scharf: 1.5, stich: 22, ecke: 50, rand: 0.03, abkling: [0.045, 0.085, 0.05], grund: 0x0d3f20, hell: 2.0, zeile: 3 });
    r.mesh.position.copy(stelle(cx, cy, 24)); this.gruppe.add(r.mesh); this.roehren.push(r);
    r.licht = this.licht(cx, cy, 300, 0x58ff9a, 0); r.lichtStark = 1.25 * 9e4;
    this.Z = new Zeichner(r.ctx);
    for (const [sx, sy] of [[40, 34], [1126, 34], [40, 866], [1126, 866]]) this.schraube(sx, sy, 44, 4.6);
    this.druck(72, 857, 620, 18, 44, Z => { const b = Z.text(0, 13, G('Bildsichtgerät') + ' 79-A', { f: 'film', px: 8.5, farbe: '#dcd8c8', sperr: 2.2 }); Z.text(b + 16, 13, G('Raster 4:3 · einfarbig grün · nur Anzeige'), { px: 9.5, farbe: '#b3afa0', sperr: 1 }); });
    this.bauBedienfeld(1156, 20, 420, 860);
    // Laufschrift, Herzlinie
    this.fs = new Fernschreiber({ zeilen: 7, cps: 30, breite: SCHREIB.w - 34, miss: (s, z) => this.Z.breite(s, this.stil(z)) });
    this.herz = new Herzlinie({ w: PILOT.w - 16, h: 52 });
    this.malFest();
    r.langesNachleuchten(PILOT.x + 8, PILOT.y + 22, PILOT.w - 16, 56, 0.5);
    this.setzeFlaechen();
  }

  // ---- Bedienfeld rechts: Kennung und Uhr, Meldetafel, Vorrat, Schnellbefehle, Notausstieg
  bauBedienfeld(x, y, w, h) {
    const S = this.S, hell = '#d2cfc0', matt = '#a3a093';
    const feld = (py, ph, titel, nr) => {
      this.platte(x, py, w, ph, { r: 7, tiefe: 8, fase: 2, stoff: S.lackHell });
      for (const [sx, sy] of [[x + 11, py + 11], [x + w - 11, py + 11], [x + 11, py + ph - 11], [x + w - 11, py + ph - 11]]) this.schraube(sx, sy, 8, 3.3);
      if (titel) this.druck(x + 24, py + 6, w - 48, 16, 8, Z => { const b = Z.text(0, 12, titel, { f: 'film', px: 8.5, farbe: hell, sperr: 2.4, max: w - 110 }); Z.text(w - 48, 12, nr, { px: 9.5, farbe: matt, aus: 'r', sperr: 1 }); Z.linie(b + 10, 8, w - 48 - 30, 8, '#6c6a60', 0.7); });
    };
    // Kennung und Uhr
    feld(y, 112, '', '');
    this.druck(x + 24, y + 14, 180, 86, 8, Z => { Z.text(0, 40, 'TYP 79-A', { f: 'schablone', px: 34, farbe: hell }); Z.text(1, 59, 'SC COCKPIT · ' + G('Bordanzeige'), { px: 9.5, farbe: matt, sperr: 1.1, max: 178 }); Z.text(1, 73, G('Gerät') + ' 01 · ' + G('Version') + ' 2', { px: 9.5, farbe: matt, sperr: 1.1, max: 178 }); });
    this.netz(platteGeo(184, 62, { r: 4, tiefe: 3, fase: 1.2 }), S.dunkel, x + w - 24 - 92, y + 56, 8);
    this.uhr = this.leuchtflaeche(x + w - 24 - 176, y + 31, 168, 50, 11.2, { stark: 1.25 });
    this.scheibe(x + w - 24 - 178, y + 29, 172, 54, 11.6);
    // Meldetafel
    const my = y + 122; feld(my, 172, G('Meldetafel'), 'A1');
    this.leuchten = {};
    LAMPEN.forEach(([k, kurz, lang], i) => { const lx = x + 20 + (i % 5) * 77, ly = my + 30 + Math.floor(i / 5) * 68; this.leuchten[k] = this.leuchte(lx, ly, 72, 60, { kurz, lang: G(lang), z: 8 }); });
    // Vorrat
    const vy = my + 182; feld(vy, 96, G('Vorrat'), 'A2');
    this.druck(x + 24, vy + 26, 60, 60, 8, Z => { Z.text(0, 16, 'H2', { f: 'film', px: 10, farbe: hell, sperr: 1 }); Z.text(0, 46, 'QT', { f: 'film', px: 10, farbe: hell, sperr: 1 }); });
    this.netz(platteGeo(332, 62, { r: 3, tiefe: 2.4, fase: 1 }), S.dunkel, x + 66 + 166, vy + 57, 8);
    this.vorrat = this.leuchtflaeche(x + 70, vy + 30, 324, 54, 10.6, { stark: 1.15 });
    // Schnellbefehle
    const sy = vy + 106; feld(sy, 290, G('Schnellbefehle'), 'A3');
    this.tasten = [];
    for (let i = 0; i < 8; i++) this.tasten.push(this.taste(x + 20 + (i % 2) * 193, sy + 30 + Math.floor(i / 2) * 63, 187, 57, { id: 'f' + (i + 1), text: '', kurz: 'F' + (i + 1), z: 8, aktion: () => this.rufe('taste', i) }));
    // Notausstieg und Bedienung
    const ny = sy + 300; feld(ny, y + h - ny, '', '');
    this.druck(x + 20, ny + 10, 196, y + h - ny - 20, 8, (Z, c) => {
      const hh = y + h - ny - 20; c.save(); c.beginPath(); c.rect(0, 0, 196, hh); c.clip(); c.fillStyle = '#b3371f'; c.fillRect(0, 0, 196, hh); c.strokeStyle = '#15100c'; c.lineWidth = 9; for (let i = -hh; i < 196 + hh; i += 22) { c.beginPath(); c.moveTo(i, hh + 4); c.lineTo(i + hh + 8, -4); c.stroke(); } c.restore();
      c.fillStyle = '#16181a'; c.fillRect(8, 8, 180, hh - 16);
      Z.text(98, 25, G('Notausstieg'), { f: 'film', px: 9, farbe: '#f0c4b4', aus: 'm', sperr: 2, max: 170 });
    });
    this.not = this.taste(x + 36, ny + 44, 164, y + h - ny - 62, { id: 'not', text: G('Halten'), kurz: '1,5 S', z: 8, halten: 1500, farbe: '#ff5a3c', aktion: () => this.rufe('not') });
    this.not.setze(G('Gesichert'), 0);
    const kx = x + 232;
    this.sperre = this.taste(kx, ny + 12, 168, 40, { id: 'sperre', text: G('Sperre'), kurz: 'S1', z: 8, male: maleKlein, aktion: () => this.rufe('sperre') });
    this.menue = this.taste(kx, ny + 56, 168, 40, { id: 'menue', text: G('Menü'), kurz: 'S2', z: 8, male: maleKlein, aktion: () => this.rufe('menue') }); this.menue.setze(G('Optionen'), 0);
    this.tonTaste = this.taste(kx, ny + 100, 168, 40, { id: 'ton', text: G('Ton'), kurz: 'S3', z: 8, male: maleKlein, aktion: () => this.rufe('ton') });
  }

  // ---- Stil der Laufschrift: breite Filmschrift
  stil(z) { return { f: 'film', px: z && z.u ? 13.5 : 13, sperr: 2.6 }; }
  feld() { return this.V.def.breit ? BREIT : GRAFIK; }
  blattMass() { const n = this.V.blaetter.length, bw = n > 3 ? 112 : 150; return { n, bw, x: i => 1004 - (n - i) * bw + 4 }; }

  // ---- Berührbare Stellen im Bild
  setzeFlaechen() {
    const r = this.r, M = this.blattMass(); r.leereFlaechen();
    REITER.forEach(([id], i) => r.flaeche('ordner-' + id, 20, ORDNER.y + i * ORDNER.schritt, 158, ORDNER.h, () => this.rufe('reiter', id)));
    if (M.n > 1) for (let i = 0; i < M.n; i++) r.flaeche('blatt-' + i, M.x(i), KOPF.y + 2, M.bw - 4, 24, () => this.rufe('blatt', i));
    r.flaeche('schreiber', SCHREIB.x, SCHREIB.y, SCHREIB.w, SCHREIB.h, () => this.rufe('schreiber'));
    this.listenStellen(r, this.feld(), F);
  }

  // ---- Fester Teil des Bildes (Rahmen, Beschriftungen): einmal gemalt
  malFest() {
    const o = this.r.o, cv = this.fest = this.fest || document.createElement('canvas'); cv.width = this.r.cv.width; cv.height = this.r.cv.height;
    const c = cv.getContext('2d'); c.setTransform(o.scharf, 0, 0, o.scharf, 0, 0); c.clearRect(0, 0, B.w, B.h);
    const Z = new Zeichner(c);
    const feld = (R, text) => { Z.kasten(R.x, R.y, R.w, R.h, F.matt, 1); Z.invers(R.x, R.y, R.w, 17, text, { flaeche: F.matt, tinte: F.tinte, px: 10.5, sperr: 2 }); };
    const bo = Z.text(20, 80, G('Ordner'), { px: 10.5, farbe: F.mittel, sperr: 2 }); Z.linie(28 + bo, 76.5, 178, 76.5, F.matt, 1);
    feld(SCHREIB, G('Fernschreiber') + ' · ' + G('Auftrag')); feld(PILOT, G('Pilot')); feld(KONTO, G('Konto und Netz'));
    Z.linie(PILOT.x + 8, PILOT.y + 84, PILOT.x + PILOT.w - 8, PILOT.y + 84, F.dunkel, 1);
    const ba = Z.text(20, 588, G('Anlagen'), { px: 10.5, farbe: F.mittel, sperr: 2 }); Z.linie(28 + ba, 584.5, 118, 584.5, F.matt, 1);
  }

  // ---- Werte, die nur zehnmal je Sekunde wechseln: Bauteile des Bedienfelds
  wert() {
    const V = this.V;
    for (const [k] of LAMPEN) this.leuchten[k].setze(W.leuchten[k]);
    V.tasten.forEach((k, i) => { const T = this.tasten[i]; if (!T) return; if (!k) { T.benenne('', 'F' + (i + 1), 0); T.setze('', 0); return; } T.benenne(k.n, 'F' + (i + 1), k.halten || 0, k.frei ? '' : G('n/v')); T.setze(k.z, k.an, k.rot ? '#ff5a3c' : '#2ee07a'); });
    this.not.setze(G(V.notFrei ? 'Gesichert' : 'n/v'), 0);
    this.sperre.setze(G(V.sperre ? 'Gesperrt' : LX('Frei', 'Unlocked')), V.sperre ? 1 : 0, '#ffc933'); this.tonTaste.setze(G(V.ton ? 'Ein' : 'Aus'), V.ton ? 1 : 0);
    // Uhr (Leuchtanzeige)
    if (this.uhrText !== V.uhr) { this.uhrText = V.uhr; const u = this.uhr; u.c.fillStyle = '#000'; u.c.fillRect(0, 0, u.w, u.h); u.Z.text(u.w / 2, 36, '88:88:88', { f: 'segment', px: 29, farbe: '#06231f', aus: 'm', sperr: 1 }); u.Z.text(u.w / 2, 36, V.uhr, { f: 'segment', px: 29, farbe: '#5fffe0', aus: 'm', sperr: 1 }); u.neu(); }
    // Vorrat: zwei Leuchtbalken mit Zahl, dunkel ohne Meldung
    const ks = ganz(W.h2) + '/' + ganz(W.qt);
    if (this.vorratText !== ks) {
      this.vorratText = ks; const v = this.vorrat; v.c.fillStyle = '#000'; v.c.fillRect(0, 0, v.w, v.h);
      [[W.h2, 6], [W.qt, 34]].forEach(([p, py]) => { const da = zahl(p), farbe = !da ? '#1c4a36' : p < 10 ? '#ff4332' : p < 25 ? '#ffc933' : '#63ffa0'; v.Z.glieder(4, py, 236, 15, da ? p / 100 : 0, 24, farbe, '#0b2417', 2); v.Z.text(v.w - 22, py + 14, da ? String(Math.min(100, Math.round(p))) : '--', { f: da ? 'segment' : 'daten', px: 17, farbe, aus: 'r' }); v.Z.text(v.w - 17, py + 13, '%', { px: 11, farbe: '#3c9a6c' }); });
      v.neu();
    }
  }

  // ---- je Bild
  bild(t, dt) {
    this.takte(t, dt);
    if (t - this.letztBild < 1 / 31 && !window.FILM) return; this.letztBild = t;
    this.male(t);
  }

  male(t) {
    const r = this.r, c = r.ctx, Z = this.Z, V = this.V, blink = RUHIG.matches || (t % 1) < 0.5;
    c.fillStyle = '#000'; c.fillRect(0, 0, B.w, B.h); c.drawImage(this.fest, 0, 0, B.w, B.h);
    // Kopfleiste: Schiff links, Ort und Uhr rechts
    Z.flaeche(20, 18, 984, 26, F.flaeche);
    const name = W.schiff || (W.ok ? (W.spieler || G('Zu Fuß')) : 'SC COCKPIT');
    Z.text(994, 37, V.uhr, { px: 15, farbe: F.tinte, aus: 'r', sperr: 1.2, fett: 0.6 });
    Z.flaeche(906, 21, 1.5, 20, F.tinte);
    const bo = Z.text(896, 36.5, W.ort.length ? W.ort.join('  /  ').toUpperCase() : G('Ort unbekannt'), { f: 'film', px: 10.5, farbe: F.tinte, aus: 'r', sperr: 1.4, fett: 0.3, max: 470 });
    const bs = Z.text(30, 36.5, name.toUpperCase(), { f: 'film', px: 13, farbe: F.tinte, sperr: 1.6, fett: 0.3, max: 896 - bo - 60 });
    const info = [W.art && G(W.art), V.sitz].filter(Boolean);
    for (const text of [info.join(' / '), info[info.length - 1] || '']) { const st = { px: 11, sperr: 0.8 }; if (text && 48 + bs + Z.breite(text, st) < 896 - bo - 18) { Z.text(48 + bs, 36, text, { ...st, farbe: F.tinte, fett: 0.5 }); break; } }
    // Zeile darunter: Verbindung und Betriebsart
    const mb = Math.max(50, Z.breite(V.marke, { px: 10.5, sperr: 1.5 }) + 14);
    Z.invers(20, 53, mb, 17, V.marke, { flaeche: W.ok || W.demo ? F.mittel : F.warn, tinte: W.ok || W.demo ? F.tinte : F.warnTinte, px: 10.5, sperr: 1.5, aus: 'm' });
    const I = this.bannerInfo, M = V.meldung;
    if (I && I.klein) this.maleStreifenIn(Z, c, 198, 53, 544, 17, F, { px: 10.5, sperr: 0.8 });
    else {
      let x = 198; const paar = (n, v) => { x += Z.text(x, 65, n, { px: 10.5, farbe: F.mittel, sperr: 1.5 }) + 8; x += Z.text(x, 65.5, v, { f: 'film', px: 12, farbe: F.hell, sperr: 1.5 }) + 24; };
      if (!W.zuFuss) { paar(G('Modus'), W.modus || '--'); if (W.mm === 'NAVIGATION') paar(G('Antrieb'), G(W.bereit ? 'Bereit' : 'Spult')); }
      if (W.lage) paar(G('Lage'), G(W.lage));
    }
    if (M) { const ms = { px: 10.5, sperr: 1 }, mb = Math.min(250, Z.breite(M.t, ms) + 16); Z.invers(1004 - mb, 53, mb, 17, M.t, { ...ms, flaeche: M.art === 'rot' ? F.rot : M.art === 'warn' ? F.warn : F.flaeche, tinte: M.art === 'rot' ? F.rotTinte : M.art === 'warn' ? F.warnTinte : F.tinte, aus: 'm' }); }
    else Z.text(1004, 65, G('Datum') + ' ' + V.datum, { px: 10.5, farbe: F.mittel, aus: 'r', sperr: 1.2 });
    this.maleOrdner(Z);
    this.maleKopfSeite(Z);
    // Grafik und Datenspalte, bei breiten Listen ein Feld über beide
    const R = this.feld();
    Z.kasten(R.x, R.y, R.w, R.h, F.matt, 1);
    if (V.def.g !== 'liste') {
      Z.skala(R.x + 1, R.y + R.h - 1, R.w - 2, 68, { lang: 6, kurz: 3, jede: 4, farbe: F.matt, seite: -1 }); Z.skala(R.x + 1, R.y + 1, R.h - 2, 49, { senkrecht: true, lang: 6, kurz: 3, jede: 4, farbe: F.matt });
      if (V.def.g === 'flug' || V.def.g === 'quantum') for (const [kx, ky] of [[R.x + 20, R.y + 20], [R.x + R.w - 20, R.y + 20], [R.x + 20, R.y + R.h - 20], [R.x + R.w - 20, R.y + R.h - 20]]) Z.kreuz(kx, ky, 7, F.mittel, 1);
    }
    Z.beschneide(R.x + 1, R.y + 1, R.w - 2, R.h - 2, () => this.maleGrafik(c, Z, R, F, t, { flug: k => this.maleFlug(Z, c, k.t), quantum: k => this.maleQuantum(Z, c, k.t) }));
    if (!V.def.breit) this.maleSpalte(Z);
    this.maleSchreiber(Z, t);
    this.malePilot(Z, c);
    this.maleKonto(Z);
    this.maleAnlagen(Z, blink);
    if (I && !I.klein) this.maleBannerIn(Z, c, GRAFIK.x + 40, GRAFIK.y + 52, GRAFIK.w - 80, 62, F, blink, { px: 10.5, sperr: 1.2 });
    if (this.todAn) this.maleTodIn(Z, c, 232, 250, 560, 200, F);
    r.neu();
  }

  maleOrdner(Z) {
    const V = this.V;
    REITER.forEach(([id, name], i) => {
      const y = ORDNER.y + i * ORDNER.schritt, h = ORDNER.h, wahl = id === V.wahl, zeigt = id === V.seite, druck = this.gedrueckt('ordner-' + id);
      if (wahl || zeigt) { Z.flaeche(20, y, 158, h, F.fein); Z.kasten(20, y, 158, h, zeigt ? F.hell : F.klar, zeigt ? 2 : 1); }
      else Z.kasten(20, y, 158, h, druck ? F.klar : F.matt, 1);
      Z.text(29, y + 16.5, '>' + G(name), { px: 15, farbe: wahl || zeigt ? F.weiss : F.klar, sperr: 1.2, max: 144 });
      Z.text(29, y + 29.5, zwei(i + 1), { px: 10, farbe: wahl || zeigt ? F.klar : F.matt, sperr: 1 });
      Z.text(171, y + 29.5, V.neben[id] || '', { px: 10, farbe: wahl || zeigt ? F.hell : F.mittel, aus: 'r', sperr: 0.6, max: 118 });
      if (zeigt) { const my = y + h / 2; Z.zug([[178, my], [188, my], [188, KOPF.y + 14], [198, KOPF.y + 14]], F.hell, 2); Z.flaeche(185, my - 3, 6, 6, F.hell); }
    });
  }

  maleKopfSeite(Z) {
    const V = this.V, y = KOPF.y, M = this.blattMass(), frei = M.n > 1 ? M.x(0) - 8 : 996;
    Z.kasten(198, y, 806, KOPF.h, F.hell, 2);
    const b = Z.text(210, y + 19.5, V.name, { f: 'film', px: 14, farbe: F.weiss, sperr: 2.4, max: 190 });
    Z.text(228 + b, y + 19, V.kopf, { px: 11, farbe: F.klar, sperr: 1.4, max: frei - 232 - b });
    if (M.n > 1) V.blaetter.forEach((s, i) => { const bx = M.x(i), an = i === V.blattNr, text = (i + 1) + ' ' + s, w = M.bw - 8, druck = this.gedrueckt('blatt-' + i); if (an) Z.invers(bx, y + 4, w, 20, text, { flaeche: F.flaeche, tinte: F.tinte, px: 11, sperr: 1.2, aus: 'm' }); else { Z.kasten(bx, y + 4, w, 20, druck ? F.hell : F.matt, 1); Z.text(bx + w / 2, y + 18, text, { px: 11, farbe: F.mittel, aus: 'm', sperr: 1.2, max: w - 8 }); } });
  }

  // Beschriftungskasten in der Grafik: schwarz hinterlegt, damit er vor den Linien lesbar bleibt
  kasten(Z, c, x, y, w, h, farbe = F.mittel) { c.fillStyle = '#000'; c.fillRect(x - 3, y - 3, w + 6, h + 6); Z.kasten(x, y, w, h, farbe, 1); }
  // Himmelskörper als Kugel mit Höhenlinien: je Name einmal errechnet (ein Schema, keine Karte)
  globus(name) { let g = this.globen.get(name); if (!g) { if (this.globen.size > 3) this.globen.clear(); g = new Globus(name || 'x'); this.globen.set(name, g); } return g; }

  // ---- Flug: der nahe Himmelskörper mit Höhenlinien am Horizont, davor im Rundfenster das Schiff von oben mit Schildring und Kursring
  maleFlug(Z, c, t) {
    const R = GRAFIK, sx = R.x + 164, sy = R.y + 176, Rr = 96, rk = Rr + 16, rf = 141, k = { c, Z, P: F, W };
    const gr = 470, gx = R.x + 381, gy = R.y + R.h + 235, kurs = zahl(W.kurs) ? W.kurs : 0;
    Z.beschneide(R.x + 1, R.y + 1, R.w - 2, R.h - 2, () => {
      zeichneSterne(c, { x: R.x, y: R.y, w: R.w, h: R.h, saatwert: 5, n: 46, farbe: F.matt });
      if (W.nah) {
        c.fillStyle = '#000'; c.beginPath(); c.arc(gx, gy, gr + 2, 0, 6.2832); c.fill();
        this.globus(W.koerper).zeichne(c, { cx: gx, cy: gy, r: gr, dreh: t * 0.012 + kurs * 0.004, neig: 0.5, roll: -0.16, farben: { netz: F.dunkel, haupt: F.matt, rand: F.klar, stufen: [F.matt, F.mittel, F.klar] }, dicke: 1 });
        // Fußpunkt auf dem Boden
        const fa = -78 * D, fx = gx + gr * Math.cos(fa), fy = gy + gr * Math.sin(fa);
        Z.kreuz(fx, fy, 7, F.hell, 1); Z.kreis(fx, fy, 11, F.klar, 1);
        Z.linie(fx, fy + 11, fx, R.y + R.h - 78, F.klar, 1, [2, 4]);
      }
      c.fillStyle = '#000'; c.beginPath(); c.arc(sx, sy, rf, 0, 6.2832); c.fill();
    });
    Z.kreis(sx, sy, rf, F.matt, 1);
    // Kursring: dreht mit dem Kurs, der Bug zeigt nach oben
    c.lineWidth = 1; c.setLineDash([]);
    for (const hellig of [0, 1]) { c.strokeStyle = hellig ? F.hell : F.mittel; c.beginPath(); for (let g = 0; g < 360; g += 5) { const haupt = g % 30 === 0; if ((haupt ? 1 : 0) !== hellig) continue; const a = (g - kurs) * D, l = haupt ? 8 : g % 10 === 0 ? 5 : 3, s = Math.sin(a), q = -Math.cos(a); c.moveTo(sx + rk * s, sy + rk * q); c.lineTo(sx + (rk + l) * s, sy + (rk + l) * q); } c.stroke(); }
    if (zahl(W.kurs)) for (let g = 0; g < 360; g += 30) { const a = (g - kurs) * D, rt = rk + 17, nm = g === 0 ? 'N' : g === 90 ? LX('O', 'E') : g === 180 ? 'S' : g === 270 ? 'W' : zwei(g / 10); Z.text(sx + rt * Math.sin(a), sy - rt * Math.cos(a) + 4, nm, { px: g % 90 === 0 ? 12 : 10, farbe: g % 90 === 0 ? F.hell : F.mittel, aus: 'm' }); }
    c.fillStyle = F.hell; c.beginPath(); c.moveTo(sx, sy - rk + 2); c.lineTo(sx - 5, sy - rk - 8); c.lineTo(sx + 5, sy - rk - 8); c.closePath(); c.fill();
    schildRing(k, sx, sy, Rr, 5);
    schiffsBild(k, sx, sy, 146, 146, Rr - 12);
    Z.kreuz(sx, sy, 4, F.hell, 1);
    Z.text(R.x + 34, R.y + 28, G('Riss von oben'), { px: 10, farbe: F.mittel, sperr: 1.4 });
    if (zahl(W.lang) && zahl(W.breit)) Z.text(R.x + 34, R.y + 41, NF1.format(W.lang) + ' × ' + NF1.format(W.breit) + ' M', { px: 10.5, farbe: F.klar, sperr: 0.8 });
    // Kurs als Zahl neben dem Rundfenster
    Z.invers(sx + 112, R.y + 16, 92, 21, G('Kurs') + ' ' + kurs3(W.kurs) + (zahl(W.kurs) ? '°' : ''), { flaeche: F.flaeche, tinte: F.tinte, px: 12.5, sperr: 1, aus: 'm' });
    // Schild: Gesamtstand und die Seiten als Zahlen
    const kx = R.x + 16, ky = R.y + R.h - 62, S = W.schild, n = Math.max(1, S.seiten.length), sw = 204 / n;
    this.kasten(Z, c, kx, ky, 272, 46);
    Z.flaeche(kx, ky, 68, 46, S.da ? F.flaeche : F.matt); Z.text(kx + 34, ky + 16, G('Schild'), { px: 10.5, farbe: F.tinte, aus: 'm', sperr: 1.4, fett: 0.5, max: 62 }); Z.text(kx + 34, ky + 37, S.da ? pzt(S.ges) : G('n/v'), { px: 16, farbe: F.tinte, aus: 'm', fett: 0.6 });
    if (S.da && n > 1) S.seiten.forEach(([key, nm], i) => { const v = S[key], bx = kx + 68 + i * sw; if (i) Z.linie(bx + 0.5, ky + 6, bx + 0.5, ky + 40, F.matt, 1); Z.text(bx + sw / 2, ky + 16, G(nm), { px: 9.5, farbe: F.mittel, aus: 'm', sperr: 0.6, max: sw - 6 }); Z.text(bx + sw / 2, ky + 37, ganz(v), { px: 16, farbe: stand(F, v), aus: 'm' }); });
    else { Z.text(kx + 78, ky + 16, G('Rumpf'), { px: 9.5, farbe: F.mittel, sperr: 0.6 }); Z.text(kx + 78, ky + 37, pzt(W.rumpf), { px: 16, farbe: stand(F, W.rumpf) }); if (zahl(W.rumpfHP)) Z.text(kx + 264, ky + 37, NF0.format(W.rumpfHP) + ' HP', { px: 11, farbe: F.mittel, aus: 'r' }); }
    // Himmelskörper: Name und Radarhöhe
    const nx = R.x + R.w - 232, ny = R.y + R.h - 78;
    this.kasten(Z, c, nx, ny, 216, 62);
    Z.text(nx + 9, ny + 20, W.nah ? (W.koerper || G('Himmelskörper')).toUpperCase() : G('Freier Raum'), { f: 'film', px: 14, farbe: F.weiss, sperr: 2.6, max: 198 });
    Z.text(nx + 9, ny + 38, G('Radarhöhe'), { px: 10.5, farbe: F.klar, sperr: 1.2 }); Z.text(nx + 207, ny + 39, zahl(W.radar) ? NF0.format(W.radar) + ' M' : '--', { px: 14, farbe: F.hell, aus: 'r', sperr: 0.6 });
    Z.text(nx + 9, ny + 53, W.nah ? G('Schema · Höhenlinien errechnet') : G('Kein Himmelskörper in der Nähe'), { px: 9, farbe: F.matt, sperr: 0.6, max: 198 });
    // Höhenleiter rechts oben
    if (zahl(W.hoehe)) {
      const hx = R.x + R.w - 52, hy = R.y + 34, hh = 112, mitte = W.hoehe, weit = Math.abs(mitte) > 20000, spanne = weit ? 12000 : 1200, schritt = spanne / 12;
      Z.linie(hx, hy, hx, hy + hh, F.mittel, 1);
      for (let m = Math.ceil((mitte - spanne / 2) / schritt) * schritt; m <= mitte + spanne / 2; m += schritt) { const py = hy + hh / 2 - (m - mitte) / spanne * hh, gross = Math.round(m / schritt) % 5 === 0; Z.linie(hx, py, hx + (gross ? 9 : 4), py, gross ? F.klar : F.matt, 1); if (gross) Z.text(hx + 13, py + 3.5, weit ? NF0.format(m / 1000) + 'K' : NF0.format(m), { px: 10, farbe: F.mittel }); }
      c.fillStyle = F.hell; c.beginPath(); c.moveTo(hx - 3, hy + hh / 2); c.lineTo(hx - 12, hy + hh / 2 - 5); c.lineTo(hx - 12, hy + hh / 2 + 5); c.closePath(); c.fill();
      Z.text(hx - 16, hy + hh / 2 + 4, NF0.format(W.hoehe), { px: 12, farbe: F.hell, aus: 'r' });
      Z.text(R.x + R.w - 34, hy - 9, G('Höhe') + ' M', { px: 10, farbe: F.mittel, aus: 'r', sperr: 1.2 });
    }
  }

  // ---- Quantum: Sprungbahn als Bahnbild mit Start, Ziel und Tunnel
  maleQuantum(Z, c, t) {
    const R = GRAFIK, Q = W.sprung, ax = R.x + 112, ay = R.y + 232, zx = R.x + 404, zy = R.y + 138, lauf = Q.zs === 'TRAVELING', ziel = !!Q.ziel, bis = this.tunnelBis(t);
    const anteil = lauf && zahl(Q.rest) && Q.strecke > 0 ? klemme(1 - Q.rest / Q.strecke, 0, 1) : 0;
    Z.beschneide(R.x + 1, R.y + 1, R.w - 2, R.h - 2, () => {
      zeichneSterne(c, { x: R.x, y: R.y, w: R.w, h: R.h, saatwert: 11, n: 90, farbe: F.matt, linien: 9, farbeLinie: F.fein });
      if (bis > 0) zeichneTunnel(c, { cx: zx, cy: zy, gross: 190, t: lauf ? t : 0, tempo: 1, farben: lauf ? [F.dunkel, F.matt, F.mittel] : [F.fein, F.dunkel, F.matt], n: 9, bis }); // erst, wenn der Sprung kommt
      // Start: der Himmelskörper, an dem das Schiff steht
      if (W.koerper) { c.fillStyle = '#000'; c.beginPath(); c.arc(ax, ay + 150, 192, 0, 6.2832); c.fill(); this.globus(W.koerper).zeichne(c, { cx: ax, cy: ay + 150, r: 190, dreh: t * 0.02, neig: 0.5, roll: 0.1, farben: { netz: F.dunkel, haupt: F.matt, rand: F.klar, stufen: [F.matt, F.mittel, F.mittel] } }); }
      // Bahnen um das Ziel
      for (const [rr, st] of [[34, null], [62, [3, 5]], [96, [2, 7]]]) Z.kreis(zx, zy, rr, ziel ? F.mittel : F.dunkel, 1, 0, Math.PI * 2, st);
      if (ziel) { c.strokeStyle = F.klar; c.lineWidth = 1.2; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(ax + 18, ay - 34); c.quadraticCurveTo((ax + zx) / 2 - 30, zy - 70, zx - 20, zy + 6); c.stroke(); c.setLineDash([]); }
    });
    // Standort des Schiffs auf der Bahn
    const u = anteil, px = (1 - u) * (1 - u) * (ax + 18) + 2 * (1 - u) * u * ((ax + zx) / 2 - 30) + u * u * (zx - 20), py = (1 - u) * (1 - u) * (ay - 34) + 2 * (1 - u) * u * (zy - 70) + u * u * (zy + 6);
    Z.ecken(zx - 22, zy - 22, 44, 44, 9, ziel ? F.hell : F.matt, 2); Z.kreuz(zx, zy, 5, ziel ? F.hell : F.matt, 1);
    if (ziel) {
      Z.linie(zx + 22, zy - 22, zx + 40, zy - 40, F.hell, 1);
      Z.invers(zx + 40, zy - 60, 92, 20, G('Ziel'), { flaeche: F.flaeche, tinte: F.tinte, f: 'film', px: 10.5, sperr: 3, aus: 'm' });
      this.kasten(Z, c, zx + 40, zy - 34, 92, 36);
      Z.text(zx + 46, zy - 19, G('Reststrecke'), { px: 10.5, farbe: F.klar, sperr: 0.8, max: 82 });
      Z.text(zx + 46, zy - 5, strecke(Q.rest).toUpperCase(), { px: 12, farbe: F.hell, sperr: 0.6, max: 82 });
      Z.text(R.x + R.w - 34, R.y + 30, Q.ziel.toUpperCase(), { f: 'film', px: 12, farbe: F.weiss, aus: 'r', sperr: 2, max: 300 });
    } else Z.text(zx, zy + 122, G('Kein Ziel gewählt'), { px: 11, farbe: F.mittel, aus: 'm', sperr: 1.4 });
    Z.kreuz(px, py, 5, F.hell, 1); Z.kreis(px, py, 9, F.klar, 1);
    Z.text(px + 16, py - 11, (W.schiff || '').toUpperCase(), { px: 10.5, farbe: F.klar, sperr: 0.8, max: 170 });
    if (W.koerper && !lauf) Z.text(px + 16, py + 2, LX('bei', 'near').toUpperCase() + ' ' + W.koerper.toUpperCase(), { px: 10.5, farbe: F.mittel, sperr: 0.8, max: 170 });
    // Antrieb: Spule und Eichung
    const bx = R.x + 24, by = R.y + R.h - 66;
    this.kasten(Z, c, bx - 8, by - 8, 372, 60);
    [['Spule', Q.spule], ['Eichung', Q.eichung]].forEach(([n, v], i) => { const y = by + i * 24; Z.text(bx, y + 12, G(n), { px: 11, farbe: F.mittel, sperr: 1.2, max: 70 }); Z.glieder(bx + 74, y + 1, 220, 13, zahl(v) ? v / 100 : 0, 22, F.klar, F.fein, 2); Z.text(bx + 356, y + 12.5, pzt(v), { px: 12, farbe: F.hell, aus: 'r' }); });
    Z.text(R.x + 34, R.y + 28, G('Sprungbahn'), { px: 10, farbe: F.mittel, sperr: 1.4 }); Z.text(R.x + 34, R.y + 41, G('Antrieb') + ' ' + G(QT_WORT[Q.zs] || '--'), { px: 10.5, farbe: F.klar, sperr: 0.8 });
    Z.text(R.x + R.w - 34, R.y + R.h - 11, G('Schema · nicht maßstäblich'), { px: 9, farbe: F.matt, aus: 'r', sperr: 0.8 });
    Z.invers(R.x + R.w - 152, R.y + R.h - 62, 138, 36, dauer(Q.eta), { flaeche: zahl(Q.eta) ? F.flaeche : F.matt, tinte: F.tinte, px: 24, sperr: 1.5, aus: 'm' });
    Z.text(R.x + R.w - 83, R.y + R.h - 68, G('Ankunft in'), { px: 10, farbe: F.mittel, aus: 'm', sperr: 1.6 });
  }

  // ---- Datenspalte: Name links, Wert im inversen Feld, darunter die Balken
  maleSpalte(Z) {
    const Dp = SPALTE, V = this.V, x = Dp.x + 10, r = Dp.x + Dp.w - 10; let y = Dp.y + 28;
    Z.kasten(Dp.x, Dp.y, Dp.w, Dp.h, F.matt, 1); Z.invers(Dp.x, Dp.y, Dp.w, 17, G('Messwerte'), { flaeche: F.matt, tinte: F.tinte, px: 10.5, sperr: 2 });
    Z.text(Dp.x + Dp.w - 6, Dp.y + 12.5, LX('Fenster', 'Window').toUpperCase() + ' 02', { px: 9.5, farbe: F.tinte, aus: 'r', sperr: 1, fett: 0.5 });
    const nB = V.balken.length, platz = Dp.y + Dp.h - (nB ? 14 + nB * 17.5 : 4) - y, nW = V.werte.length, eng = nW > 1 ? Math.min(28, (platz - 37 - (V.leiste ? 29 : 0)) / (nW - 1)) : 28;
    V.werte.forEach(([name, wert, einheit, art], i) => {
      const gross = i === 0, h = gross ? 30 : Math.min(21, eng - 5), bw = gross ? 104 : 88, st = { px: 11.5, sperr: 1.2 }, ew = einheit ? 30 : 0;
      const warn = art === 'rot' || art === 'warn', fl = art === 'rot' ? F.rot : art === 'warn' ? F.warn : F.flaeche, ti = art === 'rot' ? F.rotTinte : art === 'warn' ? F.warnTinte : F.tinte;
      const wb = Math.max(bw, Math.min(150, Z.breite(wert, { px: gross ? 22 : 14, sperr: 0.8 }) + 14)), bn = Z.text(x, y + h / 2 + 4, name, { ...st, farbe: warn ? fl : F.klar, max: r - ew - wb - x - 10 });
      Z.punkte(x + bn + 6, r - wb - ew - 6, y + h / 2 + 4, F.matt, 5);
      Z.invers(r - wb - ew, y, wb, h, wert, { flaeche: fl, tinte: ti, px: gross ? 22 : 14, aus: 'r', sperr: 0.8, rand: 6 });
      if (einheit) Z.text(r - 26, y + h / 2 + 4, einheit, { px: 10.5, farbe: F.mittel, sperr: 0.6, max: 26 });
      y += gross ? 37 : eng;
      if (gross && V.leiste) { // Leiste unter dem ersten Wert: 0 bis zur Grenze, Marke bei SCM
        const lw = Dp.w - 20, L = V.leiste; Z.flaeche(x, y, lw, 5, F.fein); Z.flaeche(x, y, lw * klemme(L.v, 0, 1), 5, F.klar);
        if (L.marke !== null) { Z.flaeche(x + lw * L.marke, y - 3, 1.5, 11, F.hell); Z.text(x + lw * L.marke, y + 18, L.m, { px: 10, farbe: F.mittel, aus: 'm' }); }
        Z.text(x, y + 18, '0', { px: 10, farbe: F.matt }); Z.text(r, y + 18, L.r, { px: 10, farbe: F.matt, aus: 'r' }); y += 29;
      }
    });
    if (!nB) return;
    y = Dp.y + Dp.h - 6 - nB * 17.5; Z.linie(x, y - 7, r, y - 7, F.matt, 1);
    const ns = { px: 11, sperr: 1.2 }, nb = klemme(Math.max(...V.balken.map(q => Z.breite(q[0], ns))), 40, 92), bx = x + nb + 6, bb = r - 44 - bx;
    V.balken.forEach(([n, v, art]) => { const farbe = art === 'rot' ? F.rot : art === 'warn' ? F.warn : F.klar; Z.text(x, y + 10.5, n, { ...ns, farbe: F.klar, max: nb }); Z.glieder(bx, y, bb, 11, zahl(v) ? v / 100 : 0, Math.max(10, Math.round(bb / 5.8)), farbe, F.fein, 2); Z.text(r, y + 10.5, pzt(v), { px: 11.5, farbe: zahl(v) ? F.hell : F.matt, aus: 'r' }); y += 17.5; });
  }

  maleSchreiber(Z, t) {
    const T = SCHREIB, zeilen = this.fs.sicht(); let y = T.y + 44;
    Z.text(T.x + T.w - 6, T.y + 12.5, this.V.auftragKopf, { px: 9.5, farbe: F.tinte, aus: 'r', sperr: 1, fett: 0.5, max: 300 });
    for (const z of zeilen) {
      const st = this.stil(z), farbe = z.k === 'rot' ? F.rot : z.k === 'warn' ? F.warn : z.k === 'hell' ? F.weiss : F.klar;
      const b = z.t ? Z.text(T.x + 18, y, z.t, { ...st, farbe }) : 0;
      if (z.u && z.t) Z.linie(T.x + 18, y + 5, T.x + 18 + b, y + 5, farbe, 1.4);
      if (z.zeiger && (RUHIG.matches || t % 1 < 0.6 || this.fs.beschaeftigt)) Z.flaeche(T.x + 18 + b + (z.t ? 5 : 0), y - 12, 9, 15, F.hell);
      y += 25;
    }
  }

  malePilot(Z, c) {
    const P = PILOT, p = W.pilot;
    Z.text(P.x + P.w - 6, P.y + 12.5, this.V.sitz, { px: 9.5, farbe: F.tinte, aus: 'r', sperr: 1, fett: 0.5, max: 170 });
    this.herz.zeichne(c, P.x + 8, P.y + 24, this.herzFarben(F), 1.5);
    Z.text(P.x + P.w - 46, P.y + 38, LX('Puls', 'Pulse').toUpperCase(), { px: 9.5, farbe: F.mittel, aus: 'r', sperr: 1.2 });
    Z.text(P.x + P.w - 10, P.y + 44, p.tot ? '00' : ganz(p.puls), { px: 22, farbe: p.tot ? F.rot : F.hell, aus: 'r' });
    const werte = [['Ges.', p.tot ? '0' : ganz(p.gesund)], ['O2', pzt(p.o2)], ['Temp', zahl(p.temp) ? NF1.format(p.temp) + '°' : '--'], ['Nahr.', pzt(p.hunger)], ['Wasser', pzt(p.durst)]];
    werte.forEach(([n, v], i) => { const x = P.x + 10 + i * 48; Z.text(x, P.y + 99, G(n), { px: 9.5, farbe: F.mittel, sperr: 0.6, max: 44 }); Z.text(x, P.y + 114, v, { px: 12.5, farbe: p.tot && i === 0 ? F.rot : F.hell, max: 46 }); });
  }

  maleKonto(Z) {
    const K = KONTO;
    Z.text(K.x + 10, K.y + 32, G('Kontostand') + ' AUEC', { px: 10, farbe: F.mittel, sperr: 1.2 });
    Z.text(K.x + 10, K.y + 59, zahl(W.konto) ? NF0.format(W.konto) : '--', { f: 'film', px: 21, farbe: F.hell, sperr: 1.5, max: K.w - 20 });
    Z.text(K.x + 10, K.y + 78, serverText(), { px: 10, farbe: F.klar, sperr: 0.5, max: K.w - 20 });
  }

  maleAnlagen(Z, blink) {
    Z.text(178, 588, W.strom ? anlagenEin() + '/' + ANLAGEN.length + ' ' + G('Ein') : '--', { px: 10.5, farbe: F.klar, aus: 'r', sperr: 0.8 });
    ANLAGEN.forEach(([k, name, , lampe], i) => {
      const y = 605 + i * 13.4, [wort, st, ein] = anlagenStand(k, lampe), stil = { px: 11, sperr: 0.5 };
      if (st === 2 && blink) { Z.flaeche(20, y - 10, 158, 12.6, F.rot); Z.text(23, y, G(name), { ...stil, farbe: F.rotTinte, fett: 0.5 }); Z.text(175, y, wort, { ...stil, farbe: F.rotTinte, aus: 'r', fett: 0.5 }); return; }
      const farbe = st === 2 ? F.rot : st === 1 ? F.warn : ein === null ? F.matt : F.klar;
      const bw = Z.text(175, y, wort, { ...stil, farbe: st ? farbe : ein ? F.hell : F.mittel, aus: 'r' }), b = Z.text(23, y, G(name), { ...stil, farbe, max: 146 - bw });
      Z.punkte(23 + b + 5, 175 - bw - 5, y, F.matt, 4);
    });
    Z.text(20, 733, G('Sitzung') + ' ' + sitzung(), { px: 10, farbe: F.mittel, sperr: 1 }); Z.text(20, 746, G('Paket') + ' ' + paket(), { px: 10, farbe: F.matt, sperr: 1 });
  }

  // ---- Schnittstelle der Regie
  zeige() { super.zeige(); this.setzeFlaechen(); }
}
