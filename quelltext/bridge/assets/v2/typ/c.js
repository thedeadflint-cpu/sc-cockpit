/* Typ-79-C: der Flachschirm. Eine einzige flache Anzeige im schmalen Metallrahmen, darauf acht Fenster in Türkis mit feinen
   Linien: links der Bauplan des Schiffs mit Maßen, die Anlagen als Kacheln und der Pilot, in der Mitte das Blatt des gewählten
   Reiters und darunter der Auftrag als Laufschrift, rechts Messwerte als große Zahlen und Säulen, Schnellbefehle und Konto.
   Bedient wird auf dem Schirm selbst: Reiter oben, Blätter im Fenster des Blatts, Befehle rechts. Tasten gibt es keine. */
import * as THREE from '../lib/three.module.js';
import { klemme, RUHIG } from '../kern/engine.js';
import { Roehre } from '../kern/roehre.js';
import { blendeGeo, stelle } from '../kern/bauteile.js';
import { Zeichner, Fernschreiber, Herzlinie, G, NF0, NF1, zahl, dauer, zwei, strecke } from '../kern/zeichner.js';
import { zeichneGelaende, zeichneTunnel, zeichneSterne, saat } from '../kern/draht.js';
import { W, LAMPEN, ANLAGEN, QT_WORT } from '../daten/modell.js';
import { REITER } from '../blatt/blaetter.js';
import { schiffsBild, schildRing, stand } from '../blatt/grafik.js';
import { Typ, kurs3, pzt, ganz, serverText, sitzung, paket, anlagenStand, anlagenEin } from './basis.js';

const C = { weiss: '#e9fffb', hell: '#a8ffee', klar: '#56ecd2', teal: '#2cc4ae', mittel: '#1e9486', matt: '#176e64', dunkel: '#0e453f', fein: '#0a2f2b', flaeche: '#1b8779', tinte: '#021412',
  warn: '#ffc933', rot: '#ff4332', warnTinte: '#1c1200', rotTinte: '#1c0400', font: 'fein', gewicht: 600, titel: 'film', sk: 1.08 };
const ROT_MATT = '#8f2415';
const B = { w: 1536, h: 816 }, D = Math.PI / 180;
const F = { schiff: { x: 12, y: 58, w: 356, h: 374 }, anlagen: { x: 12, y: 444, w: 356, h: 188 }, pilot: { x: 12, y: 644, w: 356, h: 162 },
  blatt: { x: 380, y: 58, w: 776, h: 464 }, auftrag: { x: 380, y: 534, w: 776, h: 272 },
  werte: { x: 1168, y: 58, w: 356, h: 294 }, befehle: { x: 1168, y: 364, w: 356, h: 268 }, konto: { x: 1168, y: 644, w: 356, h: 162 } };
// Feld der Grafik im Fenster des Blatts: unter Titel und Blättern, über der Meldezeile
const FELD = { x: F.blatt.x + 1, y: F.blatt.y + 28, w: F.blatt.w - 2, h: F.blatt.h - 28 - 27 };
const REITER_X = 184, REITER_B = 96;

export class TypC extends Typ {
  constructor(engine) {
    super(engine, 'c', 'Typ-79-C'); this.schiffFest = true; // das Schiff steht fest im linken Fenster: Die Grafik der Blätter zeigt es nicht ein zweites Mal
    this.letztBild = -1; this.flugweg = 0; this.aufBis = 0; this.tastenFl = []; this.notFl = null; this.todMass = { w: 540, h: 110 };
    this.bau();
  }

  bau() {
    const e = this.e, S = this.S;
    e.umgebung();
    this.gruppe.add(new THREE.HemisphereLight(0xa9bccd, 0x14171a, 0.85));
    const sonne = new THREE.DirectionalLight(0xdce8ff, 1.7); sonne.position.set(-900, 1300, 1500); this.gruppe.add(sonne); this.gruppe.add(sonne.target);
    const wand = new THREE.Mesh(new THREE.PlaneGeometry(4200, 2400), S.dunkel); wand.position.z = -46; this.gruppe.add(wand);
    // Schmaler Metallrahmen, darin die flache Anzeige: kein gewölbtes Glas, kaum Nachleuchten, feines Raster
    this.netz(blendeGeo(1584, 860, { r: 12, tiefe: 16, rahmen: 14, trichter: 6, grund: 6, rInnen: 6, wulst: 2 }), S.lackHell, 800, 438, 0);
    const r = this.r = new Roehre(e, { w: 1548, h: 824, bild: [B.w, B.h], scharf: 1.5, stich: 0, woelb: 0, ecke: 8, rand: 0.004, abkling: [0.03, 0.04, 0.04], maske: 0.26, grund: 0x0b3530, zeile: 2.5, rasterTiefe: 0.12, hell: 1.95, schwarz: 0.035, brumm: 0, rausch: 0.03, glas: 0.8 });
    r.mesh.position.copy(stelle(800, 438, 5)); this.gruppe.add(r.mesh); this.roehren.push(r);
    r.licht = this.licht(800, 438, 420, 0x5ff2d6, 0); r.lichtStark = 0.8 * 9e4;
    this.Z = new Zeichner(r.ctx);
    // Leiste unter dem Schirm: Typenschild und drei Leuchtpunkte (Netz, Daten, Alarm)
    this.platte(8, 870, 1584, 24, { r: 5, tiefe: 12, fase: 2, stoff: S.lack });
    this.druck(30, 874, 900, 16, 12, Z => { const b = Z.text(0, 12, 'TYP 79-C', { f: 'film', px: 9.5, farbe: '#d2cfc0', sperr: 2.4 }); Z.text(b + 18, 12, G('Flachschirm') + ' · SC COCKPIT · ' + G('Bordanzeige') + ' · ' + G('Gerät') + ' 03 · ' + G('Version') + ' 2', { px: 9.5, farbe: '#a3a093', sperr: 1.1, max: 880 - b }); });
    this.druck(1180, 874, 300, 16, 12, Z => Z.text(300, 12, LX('Netz', 'Power').toUpperCase() + ' · ' + G('Daten') + ' · ' + G('Alarm'), { px: 9.5, farbe: '#a3a093', aus: 'r', sperr: 1.1, max: 296 }));
    this.led = this.leuchtflaeche(1494, 877, 76, 10, 12.4, { stark: 1.4 });
    // Laufschrift, Herzlinie
    this.fs = new Fernschreiber({ zeilen: 9, cps: 30, breite: 556, miss: (s, z) => this.Z.breite(s, this.stil(z)) });
    this.herz = new Herzlinie({ w: 232, h: 62 });
    this.malFest();
    r.langesNachleuchten(F.pilot.x + 10, F.pilot.y + 26, 236, 66, 0.45);
    this.setzeFlaechen();
  }

  // ---- Stil der Laufschrift: breite Filmschrift
  stil(z) { return { f: 'film', px: z && z.u ? 13.5 : 13, sperr: 2.6 }; }
  blattMass() { const n = this.V.blaetter.length, bw = n > 3 ? 100 : 112, R = F.blatt; return { n, bw, x: i => R.x + R.w - 6 - (n - i) * bw }; }
  // Text in der schmalen Technikschrift des Flachschirms
  t(x, y, s, px, farbe, o) { return this.Z.text(x, y, s, { f: 'fein', px, farbe, gewicht: 600, sperr: 1, ...o }); }
  // Ein neuer Auftrag ist da: Der Rahmen des Auftragsfensters leuchtet drei Sekunden lang hell
  aufmerken() { this.aufBis = this.e.zeit + 3; }

  // ---- Berührbare Stellen: Reiter, Blätter, Listen, Schnellbefehle, Notausstieg, Bedienung, Auftrag
  setzeFlaechen() {
    const r = this.r, Bf = F.befehle, K = F.konto, A = F.auftrag, M = this.blattMass(); r.leereFlaechen(); this.halt = {};
    r.flaeche('schreiber', A.x + 1, A.y + 20, A.w - 186, A.h - 21, () => this.rufe('schreiber'));
    REITER.forEach(([id], i) => r.flaeche('reiter-' + id, REITER_X + i * REITER_B, 6, REITER_B - 2, 42, () => this.rufe('reiter', id)));
    if (M.n > 1) for (let i = 0; i < M.n; i++) r.flaeche('blatt-' + i, M.x(i), F.blatt.y + 1, M.bw - 4, 26, () => this.rufe('blatt', i));
    // Schnellbefehle: Ein Tipp löst aus. Tasten für gefährliche Aktionen lösen erst nach dem Halten aus (bild), nie beim Loslassen.
    this.tastenFl = [];
    for (let i = 0; i < 8; i++) this.tastenFl.push(r.flaeche('taste-' + i, Bf.x + 10 + (i % 2) * 170, Bf.y + 28 + Math.floor(i / 2) * 47, 166, 43, () => { const k = this.V.tasten[i]; if (k && !k.halten) this.rufe('taste', i); }));
    this.notFl = r.flaeche('not', Bf.x + 10, Bf.y + 222, 336, 38, null);
    ['sperre', 'menue', 'ton'].forEach((id, i) => r.flaeche('knopf-' + id, K.x + 10 + i * 113, K.y + 122, 110, 32, () => this.rufe(id)));
    this.listenStellen(r, FELD, C);
  }

  // ---- Fenster: dünner Rahmen, Titel als gefüllte Lasche, abgeschrägte Ecke unten rechts. Gibt die Breite der Lasche zurück.
  fenster(Z, c, R, titel, nr, bis = 60) {
    const ts = { f: 'fein', px: 11.5, sperr: 2.2, gewicht: 700 }, b = Math.min(R.w * 0.5, Z.breite(titel, ts) + 22);
    Z.kasten(R.x, R.y, R.w, R.h, C.matt, 1);
    c.fillStyle = C.flaeche; c.beginPath(); c.moveTo(R.x, R.y); c.lineTo(R.x + b, R.y); c.lineTo(R.x + b + 12, R.y + 18); c.lineTo(R.x, R.y + 18); c.closePath(); c.fill();
    Z.text(R.x + 9, R.y + 13.5, titel, { ...ts, farbe: C.tinte, fett: 0.5, max: b - 14 });
    Z.linie(R.x + b + 12, R.y + 18.5, R.x + R.w - bis, R.y + 18.5, C.dunkel, 1);
    if (nr) Z.text(R.x + R.w - 8, R.y + 13.5, nr, { f: 'fein', px: 10.5, farbe: C.mittel, aus: 'r', sperr: 1.6, gewicht: 600 });
    c.fillStyle = C.matt; c.beginPath(); c.moveTo(R.x + R.w, R.y + R.h - 12); c.lineTo(R.x + R.w, R.y + R.h); c.lineTo(R.x + R.w - 12, R.y + R.h); c.closePath(); c.fill();
    return b + 12;
  }
  // ---- Fester Teil des Bildes: die Rahmen der sieben Fenster mit festem Titel, einmal gemalt
  malFest() {
    const o = this.r.o, cv = this.fest = this.fest || document.createElement('canvas'); cv.width = this.r.cv.width; cv.height = this.r.cv.height;
    const c = cv.getContext('2d'); c.setTransform(o.scharf, 0, 0, o.scharf, 0, 0); c.clearRect(0, 0, B.w, B.h);
    const Z = new Zeichner(c);
    this.fenster(Z, c, F.schiff, G('Schiff'), 'C-01'); this.fenster(Z, c, F.anlagen, G('Anlagen'), '', 110); this.fenster(Z, c, F.pilot, G('Pilot'), '', 220);
    this.fenster(Z, c, F.auftrag, G('Auftrag'), 'C-05'); this.fenster(Z, c, F.werte, G('Messwerte'), 'C-06'); this.fenster(Z, c, F.befehle, G('Schnellbefehle'), 'C-07'); this.fenster(Z, c, F.konto, G('Konto und Netz'), 'C-08');
    Z.linie(12, 51.5, B.w - 12, 51.5, C.dunkel, 1);
  }

  // ---- Werte, die zehnmal je Sekunde wechseln: die drei Leuchtpunkte am Rahmen
  wert() {
    const alarm = LAMPEN.some(([k]) => W.leuchten[k] === 2), hinweis = LAMPEN.some(([k]) => W.leuchten[k] === 1), daten = W.ok && performance.now() - W.seit < 1500;
    const farbe = alarm ? (RUHIG.matches || (this.e.zeit % 1) < 0.5 ? '#ff4332' : '#3a1410') : hinweis ? '#ffc933' : '#2a1512', ks = daten + farbe;
    if (ks === this.ledText) return;
    this.ledText = ks; const l = this.led; l.c.fillStyle = '#000'; l.c.fillRect(0, 0, l.w, l.h);
    l.c.fillStyle = '#35e089'; l.c.fillRect(4, 2, 16, 6); l.c.fillStyle = daten ? '#56ecd2' : '#0e3a34'; l.c.fillRect(30, 2, 16, 6); l.c.fillStyle = farbe; l.c.fillRect(56, 2, 16, 6); l.neu();
  }

  // ---- je Bild
  bild(t, dt) {
    this.takte(t, dt);
    if (!W.pilot.tot && zahl(W.tempo) && !RUHIG.matches) this.flugweg += W.tempo * dt * 0.012;
    // Gehaltene Stellen: Schnellbefehle mit Haltezeit und der Notausstieg
    this.V.tasten.forEach((k, i) => { if (k && k.halten) this.halte(dt, this.tastenFl[i], 'taste-' + i, k.halten, () => this.rufe('taste', i)); });
    this.halte(dt, this.notFl, 'not', 1500, () => this.rufe('not'));
    // Der Schirm ist groß: In der sparsamen Gütestufe wird sein Bild seltener neu gemalt
    const schritt = this.e.guete === 'sparsam' ? 1 / 21 : 1 / 31;
    if (!window.FILM && t - this.letztBild < schritt && t >= this.letztBild) return; this.letztBild = t;
    this.male(t);
  }

  male(t) {
    const r = this.r, c = r.ctx, Z = this.Z, blink = RUHIG.matches || (t % 1) < 0.5;
    c.fillStyle = '#000'; c.fillRect(0, 0, B.w, B.h); c.drawImage(this.fest, 0, 0, B.w, B.h);
    this.maleKopf(Z, c);
    this.maleSchiff(Z, c);
    this.maleAnlagen(Z, blink);
    this.malePilot(Z, c);
    this.maleBlatt(Z, c, t, blink);
    this.maleAuftrag(Z, t);
    this.maleWerte(Z, c);
    this.maleBefehle(Z, c);
    this.maleKonto(Z);
    if (this.todAn) this.maleTodIn(Z, c, F.blatt.x + (F.blatt.w - 600) / 2, F.blatt.y + 116, 600, 230, C);
    r.neu();
  }

  // ---- Kopfband: Typ, die zwölf Reiter, Uhr und Datum
  maleKopf(Z, c) {
    const V = this.V;
    Z.text(14, 30, 'TYP 79-C', { f: 'film', px: 13, farbe: C.weiss, sperr: 2 });
    this.t(14, 44, 'SC COCKPIT ' + (SCC.v || ''), 9.5, C.mittel, { sperr: 0.8, max: 160 });
    REITER.forEach(([id, name], i) => {
      const x = REITER_X + i * REITER_B, w = REITER_B - 2, zeigt = id === V.seite, wahl = id === V.wahl, druck = this.gedrueckt('reiter-' + id);
      c.beginPath(); c.moveTo(x + 0.5, 46); c.lineTo(x + 0.5, 8.5); c.lineTo(x + w - 10, 8.5); c.lineTo(x + w - 0.5, 18); c.lineTo(x + w - 0.5, 46);
      if (zeigt) { c.closePath(); c.fillStyle = druck ? C.teal : C.flaeche; c.fill(); }
      else { c.strokeStyle = druck ? C.hell : wahl ? C.klar : C.matt; c.lineWidth = wahl ? 1.6 : 1; c.setLineDash([]); c.stroke(); }
      this.t(x + 8, 21, zwei(i + 1), 10, zeigt ? C.tinte : wahl ? C.klar : C.matt, { gewicht: 700, fett: zeigt ? 0.5 : 0 });
      this.t(x + w - 12, 21, V.neben[id] || '', 9.5, zeigt ? C.tinte : C.mittel, { aus: 'r', sperr: 0.3, max: 56, fett: zeigt ? 0.4 : 0 });
      this.t(x + 8, 38, G(name), 12.5, zeigt ? C.tinte : wahl ? C.weiss : C.klar, { sperr: 1.2, gewicht: 700, max: w - 16, fett: zeigt ? 0.6 : 0 });
    });
    this.t(B.w - 14, 31, V.uhr, 22, C.weiss, { aus: 'r', sperr: 1.5 });
    this.t(B.w - 14, 45, V.datum, 10.5, C.teal, { aus: 'r' });
  }

  // ---- Bauplan des Schiffs: Riss von oben im Schildring, Maße und Kennwerte ab Werk
  maleSchiff(Z, c) {
    const R = F.schiff, sx = R.x + 166, sy = R.y + 184, Rr = 112, k = { c, Z, P: C, W }, S = W.schild, y0 = R.y + R.h - 36;
    const kenn = [[G('Masse'), zahl(W.masse) ? NF1.format(W.masse) + ' T' : ''], [G('Fracht'), zahl(W.scu) ? NF0.format(W.scu) + ' SCU' : ''], [G('Rumpf') + ' HP', zahl(W.rumpfHP) ? NF0.format(W.rumpfHP) : ''], [G('Schild') + ' HP', zahl(W.schildHP) ? NF0.format(W.schildHP) : '']];
    Z.linie(R.x + 10, y0 - 7.5, R.x + R.w - 10, y0 - 7.5, C.dunkel, 1);
    kenn.forEach(([n, v], i) => { const x = R.x + 10 + i * 86; if (i) Z.linie(x - 6.5, y0 - 2, x - 6.5, y0 + 27, C.dunkel, 1); this.t(x, y0 + 8, n, 9.5, C.mittel, { sperr: 1, max: 74 }); this.t(x, y0 + 25, v || '--', 13, v ? C.hell : C.matt, { sperr: 0.5, gewicht: 700, max: 74 }); });
    if (!W.ok || W.zuFuss) { // kein Fahrzeug: leerer Ring
      Z.kreis(sx, sy, Rr, C.dunkel, 1, 0, Math.PI * 2, [3, 5]); Z.kreuz(sx, sy, 7, C.matt, 1);
      this.t(sx, sy - 22, G(W.ok ? 'Kein Fahrzeug' : 'Keine Daten'), 13, C.mittel, { aus: 'm', sperr: 2, gewicht: 700, max: 200 });
      if (W.ok && W.spieler) this.t(sx, sy + 30, W.spieler.toUpperCase(), 11, C.teal, { aus: 'm', max: 200 });
      return;
    }
    this.t(R.x + 10, R.y + 38, (W.schiff || '--').toUpperCase(), 15, C.weiss, { sperr: 1.4, gewicht: 700, max: R.w - 20 });
    this.t(R.x + 10, R.y + 53, [W.rolleSchiff, W.art ? G(W.art) : ''].filter(Boolean).join(' · ').toUpperCase(), 10, C.mittel, { sperr: 0.6, max: R.w - 20 });
    schildRing(k, sx, sy, Rr, 6);
    if (S.da) for (const [key, a0, a1] of S.bogen) { const v = S[key], m = (a0 + a1) / 2 * D, rt = Rr - 19; this.t(sx + rt * Math.sin(m), sy - rt * Math.cos(m) + 5, ganz(v), 13, stand(C, v), { aus: 'm', sperr: 0.4, gewicht: 700 }); }
    else this.t(sx, sy - Rr + 24, G('Schild') + ' ' + G('n/v'), 10, C.matt, { aus: 'm' });
    const { Zg } = schiffsBild(k, sx, sy, 170, 170, Rr - 30, C.weiss, C.teal), eigen = Zg.F.key !== 'allgemein';
    if (!eigen) { this.t(sx, sy + Rr + 22, G('Schema') + ' · ' + G('Umriss allgemein'), 9.5, C.matt, { aus: 'm', max: 300 }); if (zahl(W.lang) && zahl(W.breit)) this.t(R.x + R.w - 10, R.y + 53, NF1.format(W.lang) + ' × ' + NF1.format(W.breit) + ' M', 10, C.klar, { aus: 'r' }); return; }
    // Maßlinien: Länge rechts neben dem Ring, Breite darunter (Maße ab Werk)
    const halb = Zg.F.halb * Zg.s, oben = sy - 500 * Zg.s, unten = sy + 500 * Zg.s, mx = sx + Rr + 22, my = sy + Rr + 16;
    Z.linie(mx, oben, mx, unten, C.mittel, 1); Z.linie(mx - 4, oben, mx + 4, oben, C.mittel, 1); Z.linie(mx - 4, unten, mx + 4, unten, C.mittel, 1);
    if (zahl(W.lang)) { c.save(); c.translate(mx + 14, sy); c.rotate(-Math.PI / 2); this.t(0, 0, NF1.format(W.lang) + ' M', 11, C.klar, { aus: 'm' }); c.restore(); }
    Z.linie(sx - halb, my, sx + halb, my, C.mittel, 1); Z.linie(sx - halb, my - 4, sx - halb, my + 4, C.mittel, 1); Z.linie(sx + halb, my - 4, sx + halb, my + 4, C.mittel, 1);
    if (zahl(W.breit)) this.t(sx + halb + 10, my + 4, NF1.format(W.breit) + ' M', 11, C.klar);
  }

  // ---- Anlagen als Kacheln mit Leuchtfeld, darunter die Meldeleuchten des Spiels als Zeile
  maleAnlagen(Z, blink) {
    const R = F.anlagen;
    this.t(R.x + R.w - 8, R.y + 13.5, W.strom ? anlagenEin() + '/' + ANLAGEN.length + ' ' + G('Ein') : '--', 10.5, C.mittel, { aus: 'r', sperr: 1.6, max: 96 });
    ANLAGEN.forEach(([k, name, , lampe], i) => {
      const x = R.x + 10 + (i % 3) * 113, y = R.y + 26 + Math.floor(i / 3) * 42, [wort, st, ein] = anlagenStand(k, lampe), farbe = st === 2 ? C.rot : st === 1 ? C.warn : C.klar;
      if (st === 2 ? blink : st === 1) { Z.flaeche(x, y, 110, 38, farbe); this.t(x + 7, y + 14, G(name), 10.5, '#000', { sperr: 0.6, gewicht: 700, fett: 0.6, max: 96 }); this.t(x + 7, y + 31, wort, 12.5, '#000', { gewicht: 700, fett: 0.8, max: 96 }); return; }
      Z.kasten(x, y, 110, 38, st ? farbe : ein === null ? C.dunkel : C.matt, 1);
      this.t(x + 7, y + 14, G(name), 10.5, st ? farbe : ein === null ? C.matt : C.teal, { sperr: 0.6, max: 96 });
      this.t(x + 7, y + 31, wort, 12.5, st ? farbe : ein ? C.hell : C.matt, { gewicht: 700, max: 74 });
      Z.flaeche(x + 88, y + 22, 15, 10, ein ? (st ? farbe : C.klar) : C.fein);
    });
    LAMPEN.forEach(([k, kurz], i) => {
      const x = R.x + 10 + i * 33.6, y = R.y + 156, st = W.leuchten[k] || 0, farbe = st === 2 ? C.rot : C.warn;
      if (st === 2 ? blink : st === 1) { Z.flaeche(x, y, 31.6, 22, farbe); this.t(x + 15.8, y + 15, kurz, 9.5, '#000', { aus: 'm', sperr: 0.2, gewicht: 700, fett: 0.6, max: 28 }); }
      else { Z.kasten(x, y, 31.6, 22, st ? farbe : C.dunkel, 1); this.t(x + 15.8, y + 15, kurz, 9.5, st ? farbe : C.matt, { aus: 'm', sperr: 0.2, max: 28 }); }
    });
  }

  malePilot(Z, c) {
    const R = F.pilot, p = W.pilot;
    this.t(R.x + R.w - 8, R.y + 13.5, this.V.sitz, 10.5, C.mittel, { aus: 'r', sperr: 1.6, max: 200 });
    this.herz.zeichne(c, R.x + 12, R.y + 28, this.herzFarben(C), 1.6);
    Z.linie(R.x + 256.5, R.y + 26, R.x + 256.5, R.y + 96, C.dunkel, 1);
    this.t(R.x + 268, R.y + 40, LX('Puls', 'Pulse').toUpperCase(), 10, C.mittel, { sperr: 1.6 }); this.t(R.x + R.w - 10, R.y + 40, '/MIN', 9.5, C.matt, { aus: 'r' });
    this.t(R.x + 268, R.y + 82, p.tot ? '00' : ganz(p.puls), 38, p.tot ? C.rot : zahl(p.puls) ? C.weiss : C.matt, { sperr: 0.5, max: 78 });
    Z.linie(R.x + 10, R.y + 104.5, R.x + R.w - 10, R.y + 104.5, C.dunkel, 1);
    [['Gesundheit', p.tot ? '0' : ganz(p.gesund), 86], ['O2', pzt(p.o2), 56], ['Temp', zahl(p.temp) ? NF1.format(p.temp) + '°' : '--', 60], ['Nahrung', pzt(p.hunger), 64], ['Wasser', pzt(p.durst), 54]].forEach(([n, v, b], i) => {
      const x = R.x + [10, 100, 160, 224, 292][i]; this.t(x, R.y + 124, G(n), 9.5, C.mittel, { sperr: 0.8, max: b - 4 }); this.t(x, R.y + 146, v, 15, p.tot && !i ? C.rot : C.hell, { sperr: 0.4, gewicht: 700, max: b - 4 });
    });
  }

  // ---- Fenster des Blatts: Titel ist der Reiter, rechts die Blätter, darunter die Grafik, unten die Meldezeile
  maleBlatt(Z, c, t, blink) {
    const R = F.blatt, V = this.V, M = this.blattMass(), I = this.bannerInfo, ende = M.n > 1 ? M.x(0) - 8 : R.x + R.w - 60;
    const tb = this.fenster(Z, c, R, V.name, M.n > 1 ? '' : 'C-04', R.x + R.w - ende);
    this.t(R.x + tb + 10, R.y + 13.5, V.kopf, 11, C.klar, { sperr: 1.2, max: ende - (R.x + tb + 10) - 8 });
    if (M.n > 1) V.blaetter.forEach((s, i) => {
      const bx = M.x(i), an = i === V.blattNr, text = (i + 1) + ' ' + s, bw = M.bw - 4, druck = this.gedrueckt('blatt-' + i);
      if (an) Z.invers(bx, R.y + 3, bw, 21, text, { flaeche: C.flaeche, tinte: C.tinte, f: 'fein', gewicht: 700, px: 11, sperr: 1, aus: 'm', fett: 0.5 });
      else { Z.kasten(bx, R.y + 3, bw, 21, druck ? C.hell : C.matt, 1); this.t(bx + bw / 2, R.y + 17.5, text, 11, C.teal, { aus: 'm', max: bw - 8 }); }
    });
    Z.beschneide(FELD.x, FELD.y, FELD.w, FELD.h, () => this.maleGrafik(c, Z, FELD, C, t, { flug: k => this.maleFlug(k), quantum: k => this.maleQuantum(k) }));
    if (I && !I.klein) this.maleBannerIn(Z, c, R.x + (R.w - 520) / 2, R.y + 104, 520, 76, C, blink, { f: 'fein', gewicht: 700, px: 12, sperr: 1 });
    // Meldezeile: Verbindung und Ort, rechts eine kurze Rückmeldung. Eine lang stehende Warnung nimmt die ganze Zeile.
    const zy = R.y + R.h - 22, zw = R.w - 30;
    Z.linie(R.x + 8, zy - 4.5, R.x + R.w - 8, zy - 4.5, C.dunkel, 1);
    if (I && I.klein) { this.maleStreifenIn(Z, c, R.x + 8, zy, zw, 17, C, { f: 'fein', gewicht: 700, px: 11.5, sperr: 0.8 }); return; }
    const gut = W.ok || W.demo, ms = { f: 'fein', gewicht: 700, px: 11, sperr: 1.5 }, mb = Math.max(54, Z.breite(V.marke, ms) + 16), m = V.meldung; let rb = 0;
    Z.invers(R.x + 8, zy, mb, 17, V.marke, { ...ms, flaeche: gut ? C.flaeche : C.warn, tinte: gut ? C.tinte : C.warnTinte, aus: 'm', fett: 0.5 });
    if (m) { const s = { f: 'fein', gewicht: 700, px: 11, sperr: 0.8 }; rb = Math.min(330, Z.breite(m.t, s) + 18); Z.invers(R.x + 8 + zw - rb, zy, rb, 17, m.t, { ...s, flaeche: m.art === 'rot' ? C.rot : m.art === 'warn' ? C.warn : C.klar, tinte: m.art === 'rot' ? C.rotTinte : m.art === 'warn' ? C.warnTinte : C.tinte, aus: 'm', fett: 0.5 }); }
    Z.text(R.x + 20 + mb, zy + 13, W.ort.length ? W.ort.join('  /  ').toUpperCase() : G('Ort unbekannt'), { f: 'film', px: 10, farbe: C.hell, sperr: 1.4, max: zw - mb - rb - 24 });
  }

  // Beschriftung in der Grafik: schwarz hinterlegt, damit sie vor den Linien lesbar bleibt
  etikett(Z, c, x, y, s, px, farbe, aus = 'l', o = {}) {
    const st = { f: 'fein', px, gewicht: 600, sperr: 1, ...o }, b = Math.min(o.max || 1e9, Z.breite(s, st)), x0 = aus === 'l' ? x : aus === 'm' ? x - b / 2 : x - b;
    c.fillStyle = '#000'; c.fillRect(x0 - 5, y - px - 2, b + 10, px + 8); Z.text(x, y, s, { ...st, farbe, aus });
  }

  // ---- Flug: Gelände als Drahtgitter, das mit Tempo und Kurs unter dem Schiff durchzieht, darüber Kursband und die Leitern für Tempo und Höhe
  maleFlug(k) {
    const { c, Z, R, t } = k, x = R.x, y = R.y, w = R.w, h = R.h, mx = x + w / 2, my = y + h * 0.47, kurs = zahl(W.kurs) ? W.kurs : 0;
    zeichneSterne(c, { x, y, w, h: W.nah ? h * 0.42 : h, saatwert: 3, n: W.nah ? 60 : 130, farbe: C.matt });
    if (W.nah) zeichneGelaende(c, { x, y: y + 36, w, h: h - 36, t, weg: this.flugweg, kurs: kurs * D, hoehe: zahl(W.radar) ? klemme(W.radar / 6000, 0.05, 1) : 1, farbe: C.klar, matt: C.matt, saatwert: 3 + saat(W.koerper || 'x') % 97, reihen: 24, spalten: 34 });
    else for (const [rr, st] of [[150, null], [96, [3, 5]], [46, [2, 6]]]) Z.kreis(mx, my, rr, C.dunkel, 1, 0, Math.PI * 2, st);
    // Kursband oben: Der Kurs steht in der Mitte, das Band zieht darunter durch
    const bw = 316, by = y + 10, grad = 0.5 * bw / 30;
    if (zahl(W.kurs)) Z.beschneide(mx - bw / 2, by - 2, bw, 34, () => {
      for (let g = Math.floor((kurs - 31) / 5) * 5; g <= kurs + 31; g += 5) { const px = mx + (g - kurs) * grad, gg = ((g % 360) + 360) % 360, haupt = gg % 30 === 0; Z.linie(px, by + (haupt ? 0 : 5), px, by + 12, haupt ? C.weiss : C.teal, 1); if (haupt && Math.abs(px - mx) < bw / 2 - 16) this.t(px, by + 27, gg === 0 ? 'N' : gg === 90 ? LX('O', 'E') : gg === 180 ? 'S' : gg === 270 ? 'W' : String(gg).padStart(3, '0'), 11.5, C.hell, { aus: 'm', sperr: 0.8, gewicht: 700 }); }
    });
    c.fillStyle = '#000'; c.fillRect(mx - 34, by + 36, 68, 24); Z.kasten(mx - 34, by + 36, 68, 24, zahl(W.kurs) ? C.weiss : C.matt, 1.5);
    this.t(mx, by + 54, kurs3(W.kurs) + (zahl(W.kurs) ? '°' : ''), 16, zahl(W.kurs) ? C.weiss : C.matt, { aus: 'm', gewicht: 700 });
    c.fillStyle = zahl(W.kurs) ? C.weiss : C.matt; c.beginPath(); c.moveTo(mx, by + 14); c.lineTo(mx - 5, by + 22); c.lineTo(mx + 5, by + 22); c.closePath(); c.fill();
    // Leitern: links das Tempo, rechts die Höhe (über 20 km in Kilometern)
    const leiter = (lx, seite, wert, spanne, schritt, gross, name, einheit, text, teiler = 1) => {
      const ly = y + 84, lh = h - 176, ym = ly + lh / 2, da = zahl(wert), kx = seite > 0 ? lx + 6 : lx - 76;
      c.fillStyle = 'rgba(0,0,0,0.72)'; c.fillRect(seite > 0 ? lx - 4 : lx - 80, ly - 22, 84, lh + 44);
      Z.linie(lx, ly, lx, ly + lh, da ? C.teal : C.dunkel, 1);
      if (da) for (let m = Math.ceil((wert - spanne / 2) / schritt) * schritt; m <= wert + spanne / 2; m += schritt) { const py = ym - (m - wert) / spanne * lh, g = Math.round(m / schritt) % gross === 0; Z.linie(lx, py, lx + seite * (g ? 10 : 5), py, g ? C.hell : C.mittel, 1); if (g && Math.abs(py - ym) > 17) this.t(lx + seite * 15, py + 4, NF0.format(m / teiler), 11, C.teal, { aus: seite > 0 ? 'l' : 'r', sperr: 0.4 }); }
      c.fillStyle = '#000'; c.fillRect(kx, ym - 13, 70, 26); Z.kasten(kx, ym - 13, 70, 26, da ? C.weiss : C.matt, 1.5); this.t(kx + 35, ym + 6, text, 16, da ? C.weiss : C.matt, { aus: 'm', sperr: 0.6, gewicht: 700, max: 62 });
      this.t(lx, ly - 8, name, 10, C.mittel, { aus: seite > 0 ? 'l' : 'r', sperr: 1.4, max: 76 }); this.t(lx, ly + lh + 16, einheit, 10, C.mittel, { aus: seite > 0 ? 'l' : 'r', sperr: 1.4 });
    };
    const weit = zahl(W.hoehe) && Math.abs(W.hoehe) > 20000;
    leiter(x + 84, -1, W.tempo, 160, 10, 5, G('Tempo'), 'M/S', zahl(W.tempo) ? NF0.format(W.tempo) : '--');
    leiter(x + w - 84, 1, W.hoehe, weit ? 16000 : 1600, weit ? 1000 : 100, 5, G('Höhe'), weit ? 'KM' : 'M', zahl(W.hoehe) ? NF0.format(weit ? W.hoehe / 1000 : W.hoehe) : '--', weit ? 1000 : 1);
    // Flugrichtung in der Mitte, darunter die Radarhöhe
    Z.kreis(mx, my, 9, C.weiss, 1.5); Z.linie(mx - 26, my, mx - 9, my, C.weiss, 1.5); Z.linie(mx + 9, my, mx + 26, my, C.weiss, 1.5); Z.linie(mx, my - 9, mx, my - 18, C.weiss, 1.5);
    const ky = y + h - 50; c.fillStyle = '#000'; c.fillRect(mx - 132, ky - 3, 264, 40); Z.kasten(mx - 129, ky, 258, 34, C.teal, 1);
    this.t(mx - 119, ky + 22, G('Radarhöhe'), 11, C.teal, { sperr: 1.6, max: 120 }); this.t(mx + 119, ky + 24, zahl(W.radar) ? NF0.format(W.radar) + ' M' : '--', 20, zahl(W.radar) ? C.weiss : C.matt, { aus: 'r', sperr: 0.8, gewicht: 700, max: 120 });
    // Beschriftungen in den Ecken
    this.etikett(Z, c, x + 14, y + 20, G('Modus') + ' ' + (W.modus || '--') + (W.mm === 'NAVIGATION' ? ' · ' + G(W.bereit ? 'Bereit' : 'Spult') : ''), 11.5, C.klar, 'l', { sperr: 1.4, gewicht: 700, max: 200 });
    this.etikett(Z, c, x + w - 14, y + 20, W.nah ? (W.koerper || G('Himmelskörper')).toUpperCase() : G('Freier Raum'), 11.5, C.klar, 'r', { sperr: 1.4, gewicht: 700, max: 200 });
    this.etikett(Z, c, x + 14, y + h - 12, G('Steigen') + ' ' + (zahl(W.steigen) ? (W.steigen >= 0 ? '+' : '−') + NF0.format(Math.abs(Math.round(W.steigen))) + ' M/S' : '--'), 11, C.klar);
    this.etikett(Z, c, x + w - 14, y + h - 12, W.nah ? G('Schema · Gelände errechnet') : G('Kein Himmelskörper in der Nähe'), 10, C.mittel, 'r');
  }

  // ---- Quantum: Blick in die Sprungbahn, das Ziel im Fadenkreuz, unten die Kennwerte des Antriebs
  maleQuantum(k) {
    const { c, Z, R, t } = k, Q = W.sprung, x = R.x, y = R.y, w = R.w, h = R.h, zx = x + w / 2, zy = y + h * 0.44, lauf = Q.zs === 'TRAVELING', ziel = !!Q.ziel, bis = this.tunnelBis(t);
    zeichneSterne(c, { x, y, w, h, saatwert: 11, n: 150, farbe: C.matt, linien: 14, farbeLinie: C.fein });
    if (bis > 0) zeichneTunnel(c, { cx: zx, cy: zy, gross: 330, t: lauf ? t : 0, tempo: 1, farben: lauf ? [C.dunkel, C.mittel, C.klar] : [C.fein, C.dunkel, C.matt], n: 12, bis }); // erst, wenn der Sprung kommt
    for (const [rr, st] of [[46, null], [86, [3, 5]], [132, [2, 7]]]) Z.kreis(zx, zy, rr, ziel ? C.teal : C.dunkel, 1, 0, Math.PI * 2, st);
    Z.ecken(zx - 24, zy - 24, 48, 48, 10, ziel ? C.weiss : C.matt, 2); Z.kreuz(zx, zy, 6, ziel ? C.weiss : C.matt, 1);
    if (ziel) {
      Z.linie(zx + 24, zy - 24, zx + 62, zy - 62, C.weiss, 1);
      Z.invers(zx + 62, zy - 86, 178, 24, G(lauf ? 'Im Sprung' : 'Ziel'), { flaeche: C.flaeche, tinte: C.tinte, f: 'fein', gewicht: 700, px: 12, sperr: 1.6, aus: 'm', fett: 0.5 });
      c.fillStyle = '#000'; c.fillRect(zx + 60, zy - 61, 264, 42);
      Z.text(zx + 64, zy - 44, Q.ziel.toUpperCase(), { f: 'film', px: 13, farbe: C.weiss, sperr: 2, max: 254 });
      this.t(zx + 64, zy - 27, G('Reststrecke') + ' ' + strecke(Q.rest).toUpperCase(), 11.5, C.klar, { max: 254 });
    } else this.etikett(Z, c, zx, zy + 160, G('Kein Ziel gewählt'), 11.5, C.mittel, 'm', { sperr: 1.4 });
    const ky = y + h - 64;
    [[G('Ankunft in'), dauer(Q.eta), zahl(Q.eta)], [G('Antrieb'), G(QT_WORT[Q.zs] || '--'), !!Q.zs], [G('Spule'), pzt(Q.spule), zahl(Q.spule)], [G('Eichung'), pzt(Q.eichung), zahl(Q.eichung)]].forEach(([n, v, da], i) => {
      const kx = x + 15 + i * 187; c.fillStyle = '#000'; c.fillRect(kx - 2, ky - 2, 180, 58); Z.kasten(kx, ky, 176, 54, da ? C.teal : C.dunkel, 1);
      this.t(kx + 9, ky + 18, n, 10.5, C.teal, { sperr: 1.6, max: 158 }); this.t(kx + 9, ky + 43, v, 21, da ? C.weiss : C.matt, { gewicht: 700, max: 158 });
    });
    this.etikett(Z, c, x + 14, y + 20, G('Sprungbahn') + ' · ' + (W.modus || '--'), 11.5, C.klar, 'l', { sperr: 1.4, gewicht: 700 });
    this.etikett(Z, c, x + w - 14, y + 20, G('Schema · nicht maßstäblich'), 10, C.mittel, 'r');
  }

  // ---- Auftrag: links die Laufschrift, rechts Ziele, Restzeit und Auftraggeber, wie das Spiel sie meldet
  maleAuftrag(Z, t) {
    const R = F.auftrag, A = W.auftrag, sx = R.x + R.w - 172; let y = R.y + 48;
    if (this.e.zeit < this.aufBis) Z.kasten(R.x, R.y, R.w, R.h, C.hell, 2);
    for (const z of this.fs.sicht()) {
      const st = this.stil(z), farbe = z.k === 'rot' ? C.rot : z.k === 'warn' ? C.warn : z.k === 'hell' ? C.weiss : C.klar;
      const b = z.t ? Z.text(R.x + 18, y, z.t, { ...st, farbe }) : 0;
      if (z.u && z.t) Z.linie(R.x + 18, y + 5, R.x + 18 + b, y + 5, farbe, 1.4);
      if (z.zeiger && (RUHIG.matches || t % 1 < 0.6 || this.fs.beschaeftigt)) Z.flaeche(R.x + 18 + b + (z.t ? 5 : 0), y - 12, 9, 15, C.weiss);
      y += 25;
    }
    Z.linie(sx - 12.5, R.y + 28, sx - 12.5, R.y + R.h - 12, C.dunkel, 1);
    this.t(sx, R.y + 44, G('Ziele'), 10, C.mittel, { sperr: 1.6, max: 70 });
    if (!A.da) { this.t(sx + 160, R.y + 44, '--', 11, C.matt, { aus: 'r' }); this.t(sx, R.y + 70, G(W.ok ? 'Kein Auftrag' : 'Keine Daten'), 11.5, C.matt, { gewicht: 700, max: 160 }); }
    else {
      const n = klemme(A.gesamt | 0, 0, 12), schritt = n > 5 ? 165 / n : 33;
      this.t(sx + 160, R.y + 44, G(A.erledigt + ' von ' + A.gesamt), 11, C.hell, { aus: 'r', gewicht: 700, max: 86 });
      for (let i = 0; i < n; i++) { const kx = sx + i * schritt; if (i < A.erledigt) Z.flaeche(kx, R.y + 54, schritt - 5, 16, C.klar); else Z.kasten(kx, R.y + 54, schritt - 5, 16, C.matt, 1); }
    }
    this.t(sx, R.y + 104, G('Restzeit'), 10, C.mittel, { sperr: 1.6, max: 160 }); this.t(sx, R.y + 140, A.da && zahl(A.rest) ? dauer(A.rest) : '--:--', 32, A.da && zahl(A.rest) ? C.weiss : C.matt, { max: 160 });
    this.t(sx, R.y + 176, G('Auftraggeber'), 10, C.mittel, { sperr: 1.6, max: 160 }); this.t(sx, R.y + 194, A.da && A.geber ? A.geber.toUpperCase() : '--', 11.5, A.da && A.geber ? C.hell : C.matt, { sperr: 0.6, gewicht: 700, max: 160 });
  }

  // ---- Messwerte: die ersten drei als große Zahlen, weitere klein darunter, die Füllstände als Säulen mit Marken
  maleWerte(Z, c) {
    const R = F.werte, V = this.V, gross = V.werte.slice(0, 3), klein = V.werte.slice(3, 9), x0 = R.x + 10, sw = (R.w - 20) / 3;
    const ton = (art, sonst) => art === 'rot' ? C.rot : art === 'warn' ? C.warn : art === 'matt' ? C.matt : sonst;
    // Die drei großen Angaben stehen auf einer Grundlinie. Zahlen teilen sich eine Größe, Wörter eine zweite: jeweils so groß, dass die längste in ihre Spalte passt.
    // So bleibt eine Zahl groß, auch wenn daneben ein langes Wort steht.
    const gs = { f: 'fein', px: 34, sperr: 0.5, gewicht: 600 }, zahlig = w => /^[\d\s.,:+\-−%]+$/.test(w), passt = L => klemme(34 * (sw - 16) / Math.max(1, ...L.map(q => Z.breite(q[1], gs))), 14, 34);
    const pxZahl = passt(gross.filter(q => zahlig(q[1]))), pxWort = passt(gross.filter(q => !zahlig(q[1])));
    gross.forEach(([name, wert, einheit, art], i) => {
      const x = x0 + i * sw, px = zahlig(wert) ? pxZahl : pxWort; if (i) Z.linie(x - 7.5, R.y + 30, x - 7.5, R.y + 84, C.dunkel, 1);
      this.t(x, R.y + 40, name + (einheit ? ' ' + einheit : ''), 10, ton(art, C.mittel), { sperr: 1.2, max: sw - 14 });
      this.t(x, R.y + 78, wert, px, ton(art, C.weiss), { sperr: 0.5, max: sw - 14 });
    });
    let y = R.y + 92; Z.linie(x0, y + 0.5, R.x + R.w - 10, y + 0.5, C.dunkel, 1);
    klein.forEach(([name, wert, einheit, art], i) => {
      const x = x0 + (i % 3) * sw, yy = y + 5 + Math.floor(i / 3) * 34;
      this.t(x, yy + 10, name + (einheit ? ' ' + einheit : ''), 9.5, ton(art, C.mittel), { sperr: 0.8, max: sw - 12 });
      this.t(x, yy + 27, wert, 14.5, ton(art, C.hell), { sperr: 0.4, gewicht: 700, max: sw - 12 });
    });
    if (klein.length) { y += 5 + Math.ceil(klein.length / 3) * 34; Z.linie(x0, y + 0.5, R.x + R.w - 10, y + 0.5, C.dunkel, 1); }
    const balken = V.balken.slice(0, 6), n = balken.length; if (!n) return;
    const oben = y + 14, bh = R.y + R.h - 46 - oben, schritt = Math.min(84, (R.w - 24) / n);
    balken.forEach(([name, v, art, marke], i) => {
      const x = R.x + 16 + i * schritt, da = zahl(v), vv = da ? klemme(v / 100, 0, 1) : 0, farbe = art === 'rot' ? C.rot : art === 'warn' ? C.warn : C.klar;
      Z.kasten(x, oben, 22, bh, da ? C.matt : C.dunkel, 1); if (vv > 0) Z.flaeche(x + 3, oben + 3 + (bh - 6) * (1 - vv), 16, (bh - 6) * vv, farbe);
      for (let q = 0; q <= 10; q++) Z.linie(x + 25, oben + bh * q / 10, x + (q % 5 === 0 ? 33 : 29), oben + bh * q / 10, C.mittel, 1);
      if (marke !== null) { const my = oben + bh * (1 - klemme(marke / 100, 0, 1)); c.fillStyle = C.weiss; c.beginPath(); c.moveTo(x - 2, my); c.lineTo(x - 9, my - 4.5); c.lineTo(x - 9, my + 4.5); c.closePath(); c.fill(); Z.linie(x, my, x + 22, my, C.weiss, 1); }
      this.t(x - 2, oben + bh + 17, name, 9.5, C.mittel, { sperr: 0.8, max: schritt - 6 });
      this.t(x - 2, oben + bh + 36, da ? String(Math.round(v)) : '--', 15, da ? (art ? farbe : C.hell) : C.matt, { sperr: 0.4, gewicht: 700 });
    });
  }

  // ---- Schnellbefehle: acht Felder zum Antippen, darunter der Notausstieg zum Halten
  maleBefehle(Z, c) {
    const R = F.befehle, V = this.V, w = 166, h = 43;
    for (let i = 0; i < 8; i++) {
      const k = V.tasten[i], x = R.x + 10 + (i % 2) * 170, y = R.y + 28 + Math.floor(i / 2) * 47, fn = 'F' + (i + 1);
      if (!k) { Z.kasten(x, y, w, h, C.fein, 1); this.t(x + 8, y + 16, fn, 11, C.dunkel, { gewicht: 700 }); continue; }
      const an = !!k.an, druck = this.gedrueckt('taste-' + i), halt = k.halten ? klemme((this.halt['taste-' + i] || 0) / k.halten, 0, 1) : 0, voll = an ? { fett: 0.7 } : null;
      if (an) Z.flaeche(x, y, w, h, druck ? C.hell : k.rot ? C.rot : C.flaeche); else Z.kasten(x, y, w, h, druck ? C.hell : !k.frei ? C.dunkel : k.rot ? ROT_MATT : C.matt, 1);
      if (halt > 0) Z.flaeche(x + 1, y + h - 5, (w - 2) * halt, 4, C.rot);
      this.t(x + 8, y + 16, fn, 11, an ? '#000' : k.frei ? C.mittel : C.dunkel, { gewicht: 700, ...voll });
      this.t(x + 32, y + 16, k.n, 11, an ? '#000' : !k.frei ? C.matt : k.rot ? C.rot : C.teal, { gewicht: 700, max: w - 66, ...voll });
      this.t(x + 8, y + 35, k.z, 13, an ? '#000' : k.frei ? C.hell : C.matt, { gewicht: 700, max: w - 16, ...voll });
      if (k.frei) Z.flaeche(x + w - 20, y + 8, 12, 9, an ? C.tinte : C.fein); else this.t(x + w - 8, y + 16, G('n/v'), 9.5, C.matt, { aus: 'r', sperr: 0.4 });
    }
    // Notausstieg: anderthalb Sekunden halten
    const x = R.x + 10, y = R.y + 222, nw = 336, nh = 38, halt = klemme((this.halt.not || 0) / 1500, 0, 1), frei = V.notFrei, druck = this.gedrueckt('not');
    Z.beschneide(x, y, nw, nh, () => { c.strokeStyle = ROT_MATT; c.lineWidth = 7; c.setLineDash([]); for (let i = -nh; i < nw + nh; i += 20) { c.beginPath(); c.moveTo(x + i, y + nh + 3); c.lineTo(x + i + nh + 6, y - 3); c.stroke(); } });
    c.fillStyle = '#000'; c.fillRect(x + 22, y + 5, nw - 44, nh - 10); Z.kasten(x, y, nw, nh, druck ? '#ff8a7a' : frei ? C.rot : ROT_MATT, 1.5);
    if (halt > 0) Z.flaeche(x + 22, y + 5, (nw - 44) * halt, nh - 10, C.rot);
    this.t(x + nw / 2, y + 24, halt > 0 ? G('Halten') + ' …' : G('Notausstieg') + ' · ' + G(frei ? '1,5 s halten' : 'n/v'), 12, halt > 0.4 ? C.rotTinte : frei ? C.rot : '#c22a18', { aus: 'm', sperr: 1.8, gewicht: 700, max: nw - 56, fett: halt > 0.4 ? 0.6 : 0 });
  }

  maleKonto(Z) {
    const R = F.konto, V = this.V;
    this.t(R.x + 10, R.y + 40, G('Kontostand') + ' AUEC', 10, C.mittel, { sperr: 1.6, max: R.w - 20 });
    this.t(R.x + 10, R.y + 76, zahl(W.konto) ? NF0.format(W.konto) : '--', 34, zahl(W.konto) ? C.weiss : C.matt, { max: R.w - 20 });
    this.t(R.x + 10, R.y + 96, serverText(), 10.5, C.klar, { sperr: 0.6, max: R.w - 20 });
    this.t(R.x + 10, R.y + 111, G('Paket') + ' ' + paket() + ' · ' + G('Sitzung') + ' ' + sitzung(), 10.5, C.mittel, { sperr: 0.6, max: R.w - 20 });
    [['sperre', G('Sperre'), G(V.sperre ? 'Gesperrt' : LX('Frei', 'Unlocked')), V.sperre, C.warn], ['menue', G('Menü'), G('Optionen'), false], ['ton', G('Ton'), G(V.ton ? 'Ein' : 'Aus'), V.ton, C.flaeche]].forEach(([id, name, text, an, farbe], i) => {
      const x = R.x + 10 + i * 113, y = R.y + 122, druck = this.gedrueckt('knopf-' + id), voll = an ? { fett: 0.7 } : null;
      if (an) Z.flaeche(x, y, 110, 32, druck ? C.hell : farbe); else Z.kasten(x, y, 110, 32, druck ? C.hell : C.matt, 1);
      this.t(x + 7, y + 13, name, 9.5, an ? '#000' : C.mittel, { sperr: 1.2, gewicht: 700, max: 96, ...voll }); this.t(x + 7, y + 27, text, 11.5, an ? '#000' : C.hell, { sperr: 0.8, gewicht: 700, max: 96, ...voll });
    });
  }

  // ---- Schnittstelle der Regie
  zeige() { this.setzeFlaechen(); }
}
