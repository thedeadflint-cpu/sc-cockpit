/* Typ-79-C: der Flachschirm. Eine einzige flache Anzeige im schmalen Metallrahmen, darauf neun Fenster in Türkis mit feinen
   Linien: der Bauplan des Schiffs mit Maßen, die Anlagen als Kacheln, der Pilot, die Umgebung am Platz der Figur, das Blatt des
   gewählten Reiters, der Auftrag als Laufschrift, Messwerte als Zahlen und Säulen, sechzehn Schnellbefehle, Konto und Netz.
   Bedient wird auf dem Schirm selbst: Reiter oben, Blätter im Fenster des Blatts, Befehle daneben. Tasten gibt es keine.

   Das Gerät gibt es in zwei Anordnungen, quer und hochkant (ein gedrehter Monitor). Wechselt das Fenster das Format, baut es
   sich neu. Das Bild des Schirms folgt dem Bildschirm Punkt auf Punkt (kern/roehre.js, folgt): Darum ist die Schrift klein und
   scharf, und ein Bildschirm mit mehr Punkten zeigt dasselbe Bild feiner.

   Leistung: Gemalt wird nur, was sich geändert hat. Jedes Fenster malt zuerst in eine Aufzeichnung (kern/spur.js). Sieht sie aus
   wie beim letzten Mal, bleibt das Fenster stehen. Sonst wird die Aufzeichnung auf dem Schirm abgespielt, und nur dieser
   Ausschnitt geht zur Grafikkarte. Geprüft werden alle Fenster zehnmal je Sekunde (so oft kommen die Daten), dazwischen nur,
   was sich bewegt: die Grafik des Blatts, die Herzlinie, die Laufschrift, eine gehaltene Taste. Siehe „Malen“ weiter unten. */
import * as THREE from '../lib/three.module.js';
import { klemme, RUHIG } from '../kern/engine.js';
import { Roehre } from '../kern/roehre.js';
import { blendeGeo, stelle, stoffe } from '../kern/bauteile.js';
import { Zeichner, Fernschreiber, Herzlinie, G, UF, NF0, NF1, NF3, zahl, dauer, zwei, strecke } from '../kern/zeichner.js';
import { Spur, spiele } from '../kern/spur.js';
import { Sternflug, Sprungsterne } from '../kern/draht.js';
import { W, LAMPEN, ANLAGEN, QT_WORT, datenAlt } from '../daten/modell.js';
import { REITER } from '../blatt/blaetter.js';
import { schiffsBild, schildRing, stand, ruhebild, umbruch, warner, BEWEGT } from '../blatt/grafik.js';
import { Typ, kurs3, pzt, ganz, serverText, sitzung, paket, anlagenStand, anlagenEin } from './basis.js';
import { schema } from '../farben.js';

/* Die Palette des Schirms. Die zehn Rollen von „weiss“ bis „tinte“ kommen aus dem gewählten Farbschema (farben.js, ab Werk Türkis)
   und wechseln mit ihm, siehe setzeFarbe(). Gelb und Rot sind in jedem Schema dieselben: Sie sind die Farben der Warnungen. */
let FARBE = schema();
const C = { ...FARBE.f, warn: '#ffc933', rot: '#ff4332', warnTinte: '#1c1200', rotTinte: '#1c0400', font: 'fein', gewicht: 600, titel: 'film', sk: 1 };
const ROT_MATT = '#8f2415', D = Math.PI / 180;
/* Die zwei Anordnungen. B = Bild in logischen Punkten, glas = Lage und Größe des Glases auf der Bühne (quer 1600 × 900, hochkant
   900 × 1600), reiter = Lage der zwölf Reiter (je = so viele in einer Reihe), neu = Feld „Update“ im Kopfband, F = die neun Fenster, schrift = Laufschrift.
   Ein logischer Punkt ist auf einem Full-HD-Bildschirm knapp ein Bildpunkt, auf 4K knapp zwei. */
const QUER = { hoch: false, B: { w: 1920, h: 1022 }, glas: { x: 800, y: 438, w: 1548, h: 824 }, rahmen: [1584, 860], leiste: { x: 8, y: 870, w: 1584 },
  reiter: { x: 196, y: 6, b: 124, h: 40, je: 12 }, neu: { x: 1684, y: 6, w: 104, h: 40 }, schrift: { zeilen: 12, breite: 860 },
  F: { schiff: { x: 12, y: 48, w: 384, h: 372 }, anlagen: { x: 12, y: 430, w: 384, h: 186 }, pilot: { x: 12, y: 626, w: 384, h: 170 }, umwelt: { x: 12, y: 806, w: 384, h: 206 },
    blatt: { x: 406, y: 48, w: 1108, h: 680 }, auftrag: { x: 406, y: 738, w: 1108, h: 274 },
    werte: { x: 1524, y: 48, w: 384, h: 360 }, befehle: { x: 1524, y: 418, w: 384, h: 388 }, konto: { x: 1524, y: 816, w: 384, h: 196 } } };
const HOCH = { hoch: true, B: { w: 1052, h: 1890 }, glas: { x: 450, y: 788, w: 848, h: 1524 }, rahmen: [884, 1560], leiste: { x: 8, y: 1570, w: 884 },
  reiter: { x: 12, y: 44, b: 1030 / 6, h: 32, je: 6 }, neu: { x: 12 + 4 * 1030 / 6, y: 8, w: 1030 / 6 - 2, h: 32 }, schrift: { zeilen: 15, breite: 466 },
  F: { blatt: { x: 12, y: 118, w: 1028, h: 664 },
    schiff: { x: 12, y: 792, w: 509, h: 330 }, anlagen: { x: 12, y: 1132, w: 509, h: 186 }, pilot: { x: 12, y: 1328, w: 509, h: 170 }, umwelt: { x: 12, y: 1508, w: 509, h: 160 }, konto: { x: 12, y: 1678, w: 509, h: 202 },
    werte: { x: 531, y: 792, w: 509, h: 300 }, befehle: { x: 531, y: 1102, w: 509, h: 388 }, auftrag: { x: 531, y: 1500, w: 509, h: 380 } } };
const TAFEL_B = 416;   // Breite der Spalte für die Tafeln neben der Grafik
const BANNER_H = 76;   // Höhe des großen Warnbanners
const TEXTBLATT = { liste: 1, geraet: 1, koerper: 1 };   // Grafiken aus Text oder mit beschrifteten Teilen: Sie rücken unter ein großes Banner, statt verdeckt zu werden
const FLUG_BAND = 78;  // Flug: Breite der Bänder für Höhe und Steigrate
const FLUG_RAND = 105; // Flug: Platz je Seite für ein Band samt Abstand, dazwischen liegen der Kompassring und ein großes Banner
const ZEILE = 19;      // Zeilenabstand der Laufschrift
const STUFE = { hoch: 'Hoch', mittel: 'Mittel', sparsam: 'Sparsam' };
const KNOEPFE = ['flug', 'sperre', 'menue', 'ton'];   // Knöpfe im Fenster „Konto und Netz“, von links (knopfOrt, maleKonto)

export class TypC extends Typ {
  constructor(engine) {
    super(engine, 'c', 'Typ-79-C');
    this.letztBild = -1; this.letztVoll = -1; this.neuVoll = true; this.datenNeu = false; this.aufBis = 0; this.tastenFl = []; this.notFl = null; this.todMass = { w: 540, h: 110 };
    // Bewegung des Schiffs für die Grafik: geglättete Werte für Tempo, Kurs, Höhe und Steigrate, dazu der Lauf des Schmucks der Fluganzeige
    this.vG = 0; this.kursG = null; this.hoeheG = null; this.steigG = null; this.zier = 0; this.sprungSt = 0; this.sprungLauf = 0; this.wirbel = 0; this.wirbelLauf = 0;
    this.sterne = new Sternflug(300, 5); this.sprung = new Sprungsterne(190, 7);
    // Aufzeichnung der Zeichenbefehle und je Stück des Schirms die letzte Aufzeichnung mit ihrer Kennung
    this.spur = new Spur(); this.stueck = {}; this.bildGanz = '';
    this.fs = new Fernschreiber({ miss: (s, z) => this.Z.breite(s, this.stil(z)) });
    // Das Gerät ist für beide Formate gebaut: Die Engine nennt das Format, und bei einem Wechsel baut sich das Gerät neu
    engine.kannHoch = true; engine.beiFormat = null; engine.passe(true);
    this.bau();
    engine.beiFormat = () => this.umbau();
  }

  bau() {
    const e = this.e, S = this.S, L = this.L = e.hoch ? HOCH : QUER, B = L.B, g = L.glas, F = L.F, ls = L.leiste;
    this.FELD = { x: F.blatt.x + 1, y: F.blatt.y + 24, w: F.blatt.w - 2, h: F.blatt.h - 48 };   // Feld der Grafik im Fenster des Blatts: unter dem Titel, über der Meldezeile
    e.umgebung();
    this.gruppe.add(new THREE.HemisphereLight(0xa9bccd, 0x14171a, 0.85));
    const sonne = new THREE.DirectionalLight(0xdce8ff, 1.7); sonne.position.set(-900, 1300, 1500); this.gruppe.add(sonne); this.gruppe.add(sonne.target);
    const wand = new THREE.Mesh(new THREE.PlaneGeometry(4800, 4800), S.dunkel); wand.position.z = -46; this.gruppe.add(wand);
    // Schmaler Metallrahmen, darin die flache Anzeige: kein gewölbtes Glas, kaum Nachleuchten, feines Raster, scharfer Strahl
    this.netz(blendeGeo(L.rahmen[0], L.rahmen[1], { r: 12, tiefe: 16, rahmen: 14, trichter: 6, grund: 6, rInnen: 6, wulst: 2 }), S.lackHell, g.x, g.y, 0);
    const r = this.r = new Roehre(e, { w: g.w, h: g.h, bild: [B.w, B.h], scharf: 1, folgt: [0.5, 2.2], stich: 0, woelb: 0, ecke: 8, rand: 0.004, abkling: [0.03, 0.04, 0.04], maske: 0.2, grund: FARBE.grund, zeile: 3, rasterTiefe: 0.1,
      hell: 1.95, schwarz: 0.035, brumm: 0, rausch: 0.03, glas: 0.8, strahl: 0.3, zittern: 0 });
    this.Z = new Zeichner(this.spur);   // alles, was der Schirm zeigt, malt zuerst in die Aufzeichnung (siehe „Malen“)
    r.beiGroesse = () => this.neueGroesse();
    r.decke = (x, y) => this.verdeckt(x, y);
    this.gruppe.add(r.loch); r.setze(stelle(g.x, g.y, 5)); this.roehren.push(r);   // im Gehäuse steht der Platzhalter des Schirms, der Schirm selbst in der Szene der Schirme
    r.licht = this.licht(g.x, g.y, 420, FARBE.licht, 0); r.lichtStark = 0.8 * 9e4;
    e.film.uSaum.value = 0.0012;   // kaum Farbsaum: Er würde die feine Schrift in den Ecken verschmieren
    // Leiste unter dem Schirm: Typenschild und drei Leuchtpunkte (Netz, Daten, Alarm)
    this.platte(ls.x, ls.y, ls.w, 24, { r: 5, tiefe: 12, fase: 2, stoff: S.lack });
    const sb = Math.min(900, ls.w - 450);
    this.druck(ls.x + 22, ls.y + 4, sb, 16, 12, Z => { const b = Z.text(0, 12, 'TYP 79-C', { f: 'film', px: 9.5, farbe: '#d2cfc0', sperr: 2.4 }); Z.text(b + 18, 12, G('Flachschirm') + ' · SC COCKPIT' + (L.hoch ? '' : ' · ' + G('Bordanzeige')) + ' · ' + G('Gerät') + ' 03 · ' + G('Version') + ' 2', { px: 9.5, farbe: '#a3a093', sperr: 1.1, max: sb - 20 - b }); });
    this.druck(ls.x + ls.w - 412, ls.y + 4, 300, 16, 12, Z => Z.text(300, 12, LX('Netz', 'Power').toUpperCase() + ' · ' + G('Daten') + ' · ' + G('Alarm'), { px: 9.5, farbe: '#a3a093', aus: 'r', sperr: 1.1, max: 296 }));
    this.led = this.leuchtflaeche(ls.x + ls.w - 98, ls.y + 7, 76, 10, 12.4, { stark: 1.4 }); this.ledText = '';
    // Laufschrift (bleibt über einen Umbau erhalten und bricht für die neue Breite neu um) und Herzlinie
    const fs = this.fs; fs.max = L.schrift.zeilen; fs.cps = 36; fs.breite = L.schrift.breite;
    fs.raeumeNeben(); // die Kulisse beginnt im neuen Format von vorn
    fs.fertig = fs.umbrich(fs.fertig).slice(-(fs.max - 1)); fs.rest = fs.umbrich(fs.rest); fs.geaendert = true;
    this.herz = new Herzlinie({ w: F.pilot.w - 134, h: 62 }); if (this.todAn) this.herz.sterbe();
    this.setzeHerz(this.herzAn);
    this.neueGroesse();
    this.setzeFlaechen();
  }
  // Das Fenster hat das Format gewechselt (quer, hochkant): Gehäuse und Schirm neu bauen. Was der Schirm zeigt, bleibt.
  umbau() {
    const alt = this.r, an = alt.an && !(alt.anim && alt.anim.art === 'aus'), flacker = alt.flacker, rot = alt.rot;
    this.weg();
    this.gruppe = new THREE.Group(); this.e.szene.add(this.gruppe); this.S = stoffe(); this.griffe = []; this.tafeln = []; this.takt = []; this.roehren = [];
    this.bau();
    if (an) this.r.ein(true); this.r.flacker = flacker; this.r.rot = rot;
  }
  // Das Bild des Schirms hat eine neue Größe: Raster des Zeichners und den festen Teil des Bildes neu anlegen
  neueGroesse() { const r = this.r; this.Z.raster(r.sx, r.sy); this.malFest(); this.neuVoll = true; }
  /* Farbschema wechseln (Optionen, Darstellung; farben.js). Die Palette C gilt für alles, was der Schirm zeichnet: Sie bekommt die
     zehn Farben des Schemas, dazu wechseln das Restleuchten des Schirms, sein Schein auf dem Gehäuse und die Leitfarbe der Seite
     (Optionen, Hinweise). Gelb und Rot bleiben. Der feste Teil des Bildes und die Leuchtpunkte werden neu gemalt. */
  setzeFarbe(id) {
    const s = schema(id), st = document.documentElement.style;
    FARBE = s; Object.assign(C, s.f);
    for (const n of ['--ink', '--holo', '--green']) st.setProperty(n, C.klar);
    const r = this.r; r.u.uGrund.value.set(s.grund); r.licht.color.set(s.licht);
    this.ledText = ''; this.malFest(); this.neuVoll = true;
  }

  /* Puls-Animation (Optionen). An: Die Herzlinie läuft, und ihr Feld leuchtet länger nach als der Rest des Schirms. Aus: Sie
     läuft nicht und wird nicht gezeigt, in ihrem Feld steht eine matte Grundlinie mit dem Hinweis. Das Feld leuchtet dann wie
     der Rest: So muss die Grafik nach einer Änderung im Fenster nicht zwei Sekunden lang nachrechnen. */
  setzeHerz(an) {
    this.herzAn = !!an; const H = this.herzOrt();
    if (this.herzAn) this.r.langesNachleuchten(H.x, H.y, H.w, H.h, 0.45); else this.r.langesNachleuchten();
  }

  // ---- Stil der Laufschrift: breite Filmschrift
  stil(z) { return { f: 'film', px: z && z.u ? 11.5 : 11, sperr: 1.8 }; }
  // Text in der schmalen Technikschrift des Flachschirms
  t(x, y, s, px, farbe, o) { return this.Z.text(x, y, s, { f: 'fein', px, farbe, gewicht: 600, sperr: 1, ...o }); }
  // Ein neuer Auftrag ist da: Der Rahmen des Auftragsfensters leuchtet drei Sekunden lang hell
  aufmerken() { this.aufBis = this.e.zeit + 3; }

  // ---- Wo die Dinge liegen
  blattMass() { const n = this.V.blaetter.length, bw = n > 3 ? 96 : 108, R = this.L.F.blatt; return { n, bw, x: i => R.x + R.w - 6 - (n - i) * bw }; }
  reiterOrt(i) { const q = this.L.reiter; return { x: q.x + (i % q.je) * q.b, y: q.y + Math.floor(i / q.je) * (q.h + 4), w: q.b - 2, h: q.h }; }
  tastenOrt(i) { const R = this.L.F.befehle, w = (R.w - 26) / 2; return { x: R.x + 10 + (i % 2) * (w + 6), y: R.y + 26 + (i >> 1) * 39, w, h: 35 }; }
  notOrt() { const R = this.L.F.befehle; return { x: R.x + 10, y: R.y + 340, w: R.w - 20, h: 38 }; }
  // Die vier Knöpfe im Fenster „Konto und Netz“: Flugschreiber, Sperre, Menü, Ton
  knopfOrt(i) { const R = this.L.F.konto, w = (R.w - 32) / 4; return { x: R.x + 10 + i * (w + 4), y: R.y + R.h - 44, w, h: 34 }; }
  herzOrt() { const R = this.L.F.pilot; return { x: R.x + 10, y: R.y + 25, w: this.herz.w + 4, h: 66 }; }
  // Feld im Fenster „Konto und Netz“ für die vier Zeilen, die sich laufend ändern (Server, Client, Paket, Bild)
  taktOrt() { const R = this.L.F.konto; return { x: R.x + 9, y: R.y + 76, w: R.w - 18, h: 58 }; }
  schriftOrt() { const R = this.L.F.auftrag; return this.L.hoch ? { x: R.x + 2, y: R.y + 20, w: R.w - 4, h: R.h - 86 } : { x: R.x + 2, y: R.y + 20, w: R.w - 212, h: R.h - 22 }; }
  // Spalte der Tafeln rechts im Feld des Blatts
  spalte() { const Fd = this.FELD; return { x: Fd.x + Fd.w - TAFEL_B + 4, y: Fd.y + 3, w: TAFEL_B - 6, h: Fd.h - 6 }; }
  /* Das große Warnbanner im Fenster des Blatts. Es soll keine Zeile halb abschneiden und nichts verdecken, was sich antippen lässt.
     Blätter aus Text machen ihm darum oben Platz und rücken zusammen (bannerPlatz): Listen, das Blatt der Geräte und die Figur mit
     ihren Beschriftungen ganz, Kampf und Turret mit ihren Tabellen rechts vom Raketenwarner. Über einer gezeichneten Grafik liegt
     es mittig in der Grafik (Flug, Quantum, Scan, Bergbau, Bergung, Tanken), im Flug zwischen den Bändern für Höhe und Steigrate.
     Nur wo beides nicht geht (Ruhebild), liegt es als Band über dem Blatt. */
  bannerPlatz() { const I = this.bannerInfo, def = this.V && this.V.def; return I && !I.klein && def && (TEXTBLATT[def.g] || def.g === 'kampf') && !ruhebild(def, W) ? BANNER_H + 12 : 0; }
  bannerOrt() {
    const R = this.L.F.blatt, F0 = this.FELD, def = this.V.def, { GF, Sp } = this.teilung(), h = BANNER_H;
    if (def && def.g === 'gefecht' && !ruhebild(def, W)) return { x: GF.x + 7, y: F0.y + 6, w: GF.w - 14, h };   // reduzierte Kampfansicht: über ihrer Kopfzeile, kein Wert rückt und keiner der großen wird verdeckt
    if (this.bannerPlatz()) { const links = def.g === 'kampf' ? BEWEGT.kampf(GF, C) : null, x0 = links ? links.x + links.w + 8 : GF.x + 7; return { x: x0, y: F0.y + 6, w: GF.x + GF.w - 7 - x0, h }; }
    const b = Math.min(520, GF.w - (def && def.g === 'flug' ? 2 * FLUG_RAND : 16));
    if (Sp && b >= 400) return { x: GF.x + (GF.w - b) / 2, y: R.y + 96, w: b, h };
    return { x: R.x + 8, y: R.y + 96, w: R.w - 16, h };
  }
  // Das Todesbild liegt über dem Blatt: neben Tafeln in der Grafik, wenn sie breit genug ist, sonst mittig im Fenster
  todOrt() { const R = this.L.F.blatt, { GF, Sp } = this.teilung(), F = Sp && GF.w >= 612 ? GF : R; return { x: F.x + (F.w - 600) / 2, y: R.y + 150, w: 600, h: 230 }; }
  // Was unter dem großen Banner oder dem Todesbild liegt, ist nicht zu sehen. Darum ist es dort auch nicht zu berühren.
  verdeckt(x, y) {
    const I = this.bannerInfo, unter = (q, r) => x >= q.x - r && x <= q.x + q.w + r && y >= q.y - r && y <= q.y + q.h + r;
    return !!((I && !I.klein && unter(this.bannerOrt(), 4)) || (this.todAn && unter(this.todOrt(), 6)));
  }
  // Feld der Grafik (GF) und Spalte der Tafeln (Sp). Ohne Tafeln und im Ruhebild gehört das ganze Feld der Grafik.
  // Die Spalte der Tafeln bleibt, wo sie ist: Nur die Grafik macht einem Banner Platz.
  teilung() {
    const F0 = this.FELD, def = this.V.def, p = def && TEXTBLATT[def.g] ? this.bannerPlatz() : 0, Fd = p ? { x: F0.x, y: F0.y + p, w: F0.w, h: F0.h - p } : F0;   // ein Blatt aus Text rückt unter das große Banner
    if (!def || !def.tafeln || !def.tafeln.length || ruhebild(def, W)) return { GF: Fd, Sp: null };
    return { GF: { x: Fd.x, y: Fd.y, w: Fd.w - TAFEL_B, h: Fd.h }, Sp: this.spalte() };
  }

  // ---- Berührbare Stellen: Reiter, Blätter, Listen und Tafeln, Schnellbefehle, Notausstieg, Bedienung, Auftrag
  setzeFlaechen() {
    const r = this.r, F = this.L.F, M = this.blattMass(), S = this.schriftOrt(), def = this.V.def; r.leereFlaechen(); this.halt = {};
    r.flaeche('schreiber', S.x, S.y, S.w, S.h, () => this.rufe('schreiber'));
    REITER.forEach(([id], i) => { const q = this.reiterOrt(i); r.flaeche('reiter-' + id, q.x, q.y, q.w, q.h, () => this.rufe('reiter', id)); });
    if (this.V.neu) { const q = this.L.neu; r.flaeche('update', q.x, q.y, q.w, q.h, () => this.rufe('update')); }
    if (M.n > 1) for (let i = 0; i < M.n; i++) r.flaeche('blatt-' + i, M.x(i), F.blatt.y + 1, M.bw - 4, 22, () => this.rufe('blatt', i));
    // Schnellbefehle: Ein Tipp löst aus. Tasten für gefährliche Aktionen lösen erst nach dem Halten aus (bild), nie beim Loslassen.
    this.tastenFl = [];
    for (let i = 0; i < 16; i++) { const q = this.tastenOrt(i); this.tastenFl.push(r.flaeche('taste-' + i, q.x, q.y, q.w, q.h, () => { const k = this.V.tasten[i]; if (k && !k.halten) this.rufe('taste', i); })); }
    const n = this.notOrt(); this.notFl = r.flaeche('not', n.x, n.y, n.w, n.h, null);
    KNOEPFE.forEach((id, i) => { const q = this.knopfOrt(i); r.flaeche('knopf-' + id, q.x, q.y, q.w, q.h, () => this.rufe(id)); });
    this.legeListen();
  }
  // Berührbare Stellen der Listen: Sie rücken mit dem Blatt, wenn es einem großen Banner Platz macht
  legeListen() { const def = this.V.def; this.listenPlatz = this.bannerPlatz(); this.listenStellen(this.r, this.teilung().GF, C, def && def.tafeln ? this.spalte() : null); }

  // ---- Fenster: dünner Rahmen, Titel als gefüllte Lasche, abgeschrägte Ecke unten rechts. Gibt die Breite der Lasche zurück.
  fenster(Z, c, R, titel, nr, bis = 56) {
    const ts = { f: 'fein', px: 10.5, sperr: 2, gewicht: 700 }, b = Math.min(R.w * 0.5, Z.breite(titel, ts) + 20), x0 = Z.gx(R.x), y0 = Z.gy(R.y), y1 = Z.gy(R.y + 17), x1 = Z.gx(R.x + R.w), y2 = Z.gy(R.y + R.h);
    Z.kasten(R.x, R.y, R.w, R.h, C.matt, 1);
    c.fillStyle = C.flaeche; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + b, y0); c.lineTo(x0 + b + 11, y1); c.lineTo(x0, y1); c.closePath(); c.fill();
    Z.text(R.x + 8, R.y + 12.5, titel, { ...ts, farbe: C.tinte, fett: 0.4, max: b - 12 });
    Z.linie(R.x + b + 11, R.y + 16.5, R.x + R.w - bis, R.y + 16.5, C.dunkel, 1);
    if (nr) Z.text(R.x + R.w - 8, R.y + 12.5, nr, { f: 'fein', px: 9.5, farbe: C.mittel, aus: 'r', sperr: 1.4, gewicht: 600 });
    c.fillStyle = C.matt; c.beginPath(); c.moveTo(x1, y2 - 11); c.lineTo(x1, y2); c.lineTo(x1 - 11, y2); c.closePath(); c.fill();
    return b + 11;
  }
  // ---- Fester Teil des Bildes: der schwarze Grund und die Rahmen der acht Fenster mit festem Titel, einmal je Bildgröße gemalt.
  // Die Fläche ist deckend: Ein neues Bild beginnt dann mit einer einzigen Kopie, ohne vorher zu löschen.
  malFest() {
    const r = this.r, F = this.L.F, cv = this.fest = this.fest || document.createElement('canvas'); cv.width = r.cv.width; cv.height = r.cv.height;
    const c = cv.getContext('2d', { alpha: false }); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height); c.setTransform(r.sx, 0, 0, r.sy, 0, 0);
    const Z = new Zeichner(c); Z.raster(r.sx, r.sy);
    this.fenster(Z, c, F.schiff, G('Schiff'), 'C-01'); this.fenster(Z, c, F.anlagen, G('Anlagen'), '', 110); this.fenster(Z, c, F.pilot, G('Pilot'), '', 220); this.fenster(Z, c, F.umwelt, G('Umgebung'), '', 200);
    this.fenster(Z, c, F.auftrag, G('Auftrag'), '', 330); this.fenster(Z, c, F.werte, G('Messwerte'), 'C-06'); this.fenster(Z, c, F.befehle, G('Schnellbefehle'), 'C-07'); this.fenster(Z, c, F.konto, G('Konto und Netz'), 'C-08');
  }

  // ---- Werte, die zehnmal je Sekunde wechseln: die drei Leuchtpunkte am Rahmen
  wert() {
    const alarm = LAMPEN.some(([k]) => W.leuchten[k] === 2), hinweis = LAMPEN.some(([k]) => W.leuchten[k] === 1), daten = W.ok && performance.now() - W.seit < 1500;
    const farbe = alarm ? (RUHIG.matches || (this.e.zeit % 1) < 0.5 ? '#ff4332' : '#3a1410') : hinweis ? '#ffc933' : '#2a1512', ks = daten + farbe;
    if (ks === this.ledText) return;
    this.ledText = ks; const l = this.led; l.c.fillStyle = '#000'; l.c.fillRect(0, 0, l.w, l.h);
    l.c.fillStyle = '#35e089'; l.c.fillRect(4, 2, 16, 6); l.c.fillStyle = daten ? C.klar : C.dunkel; l.c.fillRect(30, 2, 16, 6); l.c.fillStyle = farbe; l.c.fillRect(56, 2, 16, 6); l.neu(); this.e.hausNeu();   // die Leuchtpunkte gehören zum Gehäuse: Sein Bild entsteht neu
  }

  /* ---- Bewegung des Schiffs, mit jedem Bild. Das Spiel meldet Tempo (ohne Richtung), Kurs, Steigrate und Höhe zehnmal je Sekunde.
     Für ein ruhiges Bild werden sie geglättet: Die Windrose dreht, die Bänder für Höhe und Steigrate gleiten, die Sterne ziehen
     mit dem Tempo vorbei (bei Stillstand stehen sie) und wandern quer, wenn das Schiff dreht. Seitwärts, rückwärts, Nicken und
     Rollen meldet das Spiel nicht. Ein geglätteter Wert rastet auf seinem Ziel ein, sobald er es fast erreicht hat: Danach ändert
     sich an der Zeichnung nichts mehr, und der Schirm muss nicht neu gemalt werden.
     Mit „Bewegung reduzieren“ gleitet und zieht nichts: Die Werte springen, Sterne und Schmuck stehen. */
  bewege(dt) {
    const still = RUHIG.matches, a = still ? 1 : Math.min(1, dt * 5), fliegt = W.ok && !W.zuFuss;
    const folge = (ist, soll, fein) => { const n = ist + (soll - ist) * a; return Math.abs(soll - n) < fein ? soll : n; };
    this.vG = folge(this.vG, fliegt && !W.pilot.tot && zahl(W.tempo) ? W.tempo : 0, 0.02);
    let dreh = 0; const kz = fliegt && zahl(W.kursRoh) ? W.kursRoh : null;
    if (kz === null || this.kursG === null) this.kursG = kz;
    // Ein Sprung im Kurs ist keine Drehung. Ohne Gleiten (a = 1) steht der Kurs sofort genau auf dem Ziel: Gerechnet käme er bis auf
    // die letzte Stelle hin und rastete erst im nächsten Bild ein, und die Grafik entstünde für nichts ein zweites Mal.
    else { const d = ((kz - this.kursG + 540) % 360) - 180; if (a >= 1 || Math.abs(d) > 30 || Math.abs(d) < 0.02) this.kursG = kz; else { this.kursG = (this.kursG + d * a + 360) % 360; dreh = d * a * D; } }
    const hz = fliegt && zahl(W.hoehe) ? W.hoehe : null, sz = fliegt && zahl(W.steigen) ? W.steigen : null;
    this.hoeheG = hz === null || this.hoeheG === null || Math.abs(hz - this.hoeheG) > 3000 ? hz : folge(this.hoeheG, hz, 0.05);
    this.steigG = sz === null || this.steigG === null ? sz : folge(this.steigG, sz, 0.01);
    if (still) this.sterne.spur = 0;
    else {
      this.sterne.schritt(dt, 1.8 * (1 - Math.exp(-this.vG / 450)), dreh);
      this.zier += dt * klemme(this.vG / 30, 0, 1);   // der Schmuck der Fluganzeige läuft nur in Fahrt
    }
    // Quantensprung: Die Streifen fahren mit dem Ausrichten an und laufen im Sprung voll
    const zs = fliegt ? W.sprung.zs : '', ziel = zs === 'TRAVELING' || zs === 'TUNNEL' ? 1 : zs === 'ALIGNING' ? 0.4 : 0, st = this.sprungSt + (ziel - this.sprungSt) * Math.min(1, dt * (ziel > this.sprungSt ? 1.4 : 3));
    this.sprungSt = still || window.SCHNELL || Math.abs(ziel - st) < 0.002 ? ziel : st;
    if (!still) this.sprungLauf += dt * 0.4 * this.sprungSt;
    // Sprungtunnel: Dieselben Streifen biegen sich zu einer Spirale, und das Ganze dreht sich wie ein Wurmloch. Eine Umdrehung dauert gut sieben Sekunden.
    const wz = zs === 'TUNNEL' ? 1 : 0, wn = this.wirbel + (wz - this.wirbel) * Math.min(1, dt * 1.6);
    this.wirbel = still || window.SCHNELL || Math.abs(wz - wn) < 0.004 ? wz : wn;
    if (!still) this.wirbelLauf = (this.wirbelLauf + dt * 0.85 * this.wirbel) % (Math.PI * 2);
  }

  // ---- je Bild
  bild(t, dt) {
    this.takte(t, dt);
    this.bewege(dt);
    // Gehaltene Stellen: Schnellbefehle mit Haltezeit und der Notausstieg
    this.V.tasten.forEach((k, i) => { if (k && k.halten) this.halte(dt, this.tastenFl[i], 'taste-' + i, k.halten, () => this.rufe('taste', i)); });
    this.halte(dt, this.notFl, 'not', 1500, () => this.rufe('not'));
    /* Alle Fenster prüfen: im ersten Bild nach einem Datenpaket (datenNeu, die Regie meldet es), sonst zehnmal je Sekunde, nach
       einem Wechsel und sobald eine Stelle berührt wurde. Dazwischen nur das Bewegte, in der sparsamen Stufe seltener. Alles
       ohne Prüfung neu malen: nach einem Wechsel (neuVoll) und am Prüfstand, der die Uhr stellt (FILM). FILM.teilweise lässt den
       Prüfstand die Uhr stellen und das Gerät malen wie im Betrieb. */
    const r = this.r, alles = this.neuVoll || (!!window.FILM && !window.FILM.teilweise), pruef = alles || r.beruehrt || this.datenNeu || t - this.letztVoll >= 0.098 || t < this.letztVoll;
    if (!pruef && t - this.letztBild < (this.e.guete === 'sparsam' ? 1 / 21 : 1 / 40) && t >= this.letztBild) return;
    this.letztBild = t;
    if (pruef) { this.letztVoll = t; this.neuVoll = false; r.beruehrt = false; this.datenNeu = false; this.male(t, alles); } else this.maleSchnell(t);
  }

  /* ---- Malen. Der Schirm besteht aus Stücken: dem Kopfband und den neun Fenstern, drei davon in Lagen (Pilot und Herzlinie,
     Auftrag und Laufschrift, das Blatt mit Kopf, Bild und Rest). nimm() lässt ein Stück in die Aufzeichnung malen und meldet, ob
     es anders aussieht als beim letzten Mal. lege() belegt einen Ausschnitt des Schirms neu: erst der feste Teil des Bildes,
     darauf die Aufzeichnungen der genannten Stücke, und meldet den Ausschnitt der Röhre zum Hochladen.
     Ein Stück malt nur in seinem Rechteck, und kein anderes malt dort hinein: Darum darf jedes für sich neu entstehen.
     Die Herzlinie, die Laufschrift und die Grafik des Blatts haben im Fenster ihr eigenes Feld, das ebenso nur ihnen gehört. */
  // Rechteck in ganzen Punkten der Zeichenfläche [links, oben, rechts, unten]: nach außen gerundet, mit innen nach innen
  pix(R, innen = false) {
    const r = this.r, a = R.x * r.sx, b = R.y * r.sy, c = (R.x + R.w) * r.sx, d = (R.y + R.h) * r.sy;
    return innen ? [Math.ceil(a), Math.ceil(b), Math.floor(c), Math.floor(d)] : [Math.floor(a), Math.floor(b), Math.ceil(c), Math.ceil(d)];
  }
  /* Die Felder, die im Fenster für sich neu entstehen, in ganzen Punkten der Zeichenfläche. Sie halten Abstand zu allem, was der
     Rest des Fensters malt: die Grafik des Blatts zum Rahmen links und zur Trennlinie vor den Tafeln, die Laufschrift zum
     Rahmen, der bei einem neuen Auftrag hell aufleuchtet. Hochkant reicht das Feld der Laufschrift bis unter ihre Trennlinie
     (maleSchrift) und endet vor den drei Feldern darunter. */
  bildFeld() { const { GF, Sp } = this.teilung(); return this.pix({ x: GF.x + 1, y: GF.y, w: GF.w - (Sp ? 2 : 1), h: GF.h }, true); }
  schriftFeld() { const S = this.schriftOrt(); return this.pix({ x: S.x + 2, y: S.y, w: S.w - 4, h: S.h + (this.L.hoch ? 5 : -2) }, true); }
  kopfOrt() { const q = this.L.reiter; return { x: 0, y: 0, w: this.L.B.w, h: q.y + Math.ceil(12 / q.je) * (q.h + 4) - 4 }; }
  nimm(id, f) {
    const S = this.spur, r = this.r, m = this.stueck[id] || (this.stueck[id] = { ops: [], a: 0, b: 0, da: false });
    S.beginne(m.ops, r.sx, r.sy); try { f(); } finally { S.ende(); }
    const neu = !m.da || S.fluechtig || m.a !== S.a || m.b !== S.b;
    m.a = S.a; m.b = S.b; m.da = true;
    return neu;
  }
  lege(P, ids, alles) {
    const r = this.r, c = r.ctx, w = P[2] - P[0], h = P[3] - P[1]; if (w <= 0 || h <= 0) return;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(P[0], P[1], w, h); c.clip();
    if (!alles) c.drawImage(this.fest, P[0], P[1], w, h, P[0], P[1], w, h);   // malt das Gerät alles neu, liegt der feste Teil schon überall
    c.setTransform(r.sx, 0, 0, r.sy, 0, 0);
    try { for (const id of ids) spiele(c, this.stueck[id].ops); } finally { c.restore(); }
    if (!alles) r.neuTeil(P[0], P[1], w, h);
  }
  // Alle Stücke prüfen. alles: ohne Prüfung jedes neu malen und das ganze Bild hochladen.
  male(t, alles) {
    const r = this.r, c = r.ctx, Z = this.Z, S = this.spur, F = this.L.F, blink = RUHIG.matches || (t % 1) < 0.5;
    if (alles) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.fest, 0, 0); c.setTransform(r.sx, 0, 0, r.sy, 0, 0); }
    const einzeln = (id, R, f) => { if (this.nimm(id, f) || alles) this.lege(this.pix(R), [id], alles); };
    const paar = (id, R, f, id2, R2, f2) => { const a = this.nimm(id, f), b = this.nimm(id2, f2); if (a || alles) this.lege(this.pix(R), [id, id2], alles); else if (b) this.lege(R2 ? this.pix(R2) : this.schriftFeld(), [id2], false); };
    einzeln('kopf', this.kopfOrt(), () => this.maleKopf(Z, S));
    einzeln('schiff', F.schiff, () => this.maleSchiff(Z, S, blink, t));
    einzeln('anlagen', F.anlagen, () => this.maleAnlagen(Z, blink));
    paar('pilot', F.pilot, () => this.malePilot(Z, S), 'herz', this.herzOrt(), () => this.maleHerz(S));
    einzeln('umwelt', F.umwelt, () => this.maleUmwelt(Z));
    this.pruefeBlatt(t, blink, alles, true);
    paar('auftrag', F.auftrag, () => this.maleAuftrag(Z, t), 'schrift', null, () => this.maleSchrift(Z, t));
    einzeln('werte', F.werte, () => this.maleWerte(Z, S));
    einzeln('befehle', F.befehle, () => this.maleBefehle(Z, S));
    paar('konto', F.konto, () => this.maleKonto(Z), 'takt', this.taktOrt(), () => this.maleTakt());
    if (alles) r.neu();
  }
  /* Das Fenster des Blatts in drei Lagen: Kopf (Rahmen, Titel, Blätter), Bild (die Grafik in ihrem Feld), Rest (Tafeln, Banner,
     Todesbild, Meldezeile). Ändert sich nur das Bild, entsteht nur sein Feld neu, zwischen zwei Prüfungen sogar nur der Teil,
     in dem sich die Grafik bewegt (BEWEGT in blatt/grafik.js): Was außerhalb liegt, holt die nächste Prüfung nach (bildGanz
     merkt, welches Bild zuletzt im ganzen Feld stand). Ändert sich nur der Rest, entstehen die Spalte der Tafeln rechts vom
     Bild und der Streifen der Meldezeile unter beiden neu. Liegt ein Banner oder das Todesbild über der Grafik, entsteht stets
     das ganze Fenster neu, damit sie oben bleiben. */
  pruefeBlatt(t, blink, alles, pruef) {
    const Z = this.Z, S = this.spur, I = this.bannerInfo, ueber = this.todAn || !!(I && !I.klein), m = this.stueck; let kopf = false, rest = false;
    if (pruef || ueber) { kopf = this.nimm('blattKopf', () => this.maleBlattKopf(Z, S)); rest = this.nimm('blattRest', () => this.maleBlattRest(Z, S, t, blink)); }
    const neu = this.nimm('bild', () => this.maleBild(Z, S, t)), ks = m.bild.a + ':' + m.bild.b;
    if (alles || kopf || ((rest || neu) && ueber)) { this.lege(this.pix(this.L.F.blatt), ['blattKopf', 'bild', 'blattRest'], alles); this.bildGanz = ks; return; }
    const P = this.bildFeld();
    if (rest) {   // die Grenzen liegen so, dass keine schräge Kante und keine Schrift sie kreuzt: Der Browser glättet eine geteilte Kante anders als eine ganze
      const B = this.pix(this.L.F.blatt);
      if (this.teilung().Sp) this.lege([P[2], P[1], B[2], P[3]], ['blattKopf', 'blattRest'], false);
      this.lege([B[0], P[3], B[2], B[3]], ['blattKopf', 'blattRest'], false);
    }
    if (!neu && !(pruef && ks !== this.bildGanz)) return;
    const def = this.V.def, Bw = !pruef && def && BEWEGT[def.g] && !ruhebild(def, W) ? BEWEGT[def.g](this.teilung().GF, C) : null;
    if (Bw) { const Q = this.pix(Bw); this.lege([Math.max(P[0], Q[0]), Math.max(P[1], Q[1]), Math.min(P[2], Q[2]), Math.min(P[3], Q[3])], ['bild'], false); }
    else { this.lege(P, ['bild'], false); this.bildGanz = ks; }
  }
  // Zwischen zwei Prüfungen: nur, was sich mit jedem Bild bewegen kann
  maleSchnell(t) {
    const Z = this.Z, S = this.spur, fs = this.fs, blink = RUHIG.matches || (t % 1) < 0.5;
    this.pruefeBlatt(t, blink, false, false);
    if (this.warnerLaeuft() && this.nimm('schiff', () => this.maleSchiff(Z, S, blink, t))) this.lege(this.pix(this.L.F.schiff), ['schiff'], false);   // der kleine Raketenwarner bewegt sich nur während einer Warnung
    if (this.herzAn && this.nimm('herz', () => this.maleHerz(S))) this.lege(this.pix(this.herzOrt()), ['herz'], false);   // ohne Puls-Animation steht das Feld: Die Prüfung aller Fenster genügt
    if ((fs.geaendert || fs.schreibt) && this.nimm('schrift', () => this.maleSchrift(Z, t))) this.lege(this.schriftFeld(), ['schrift'], false);
    if ((this.halt.not > 0 || this.V.tasten.some((k, i) => k && k.halten && this.halt['taste-' + i] > 0)) && this.nimm('befehle', () => this.maleBefehle(Z, S))) this.lege(this.pix(this.L.F.befehle), ['befehle'], false);
  }

  // ---- Kopfband: Typ, die zwölf Reiter, Uhr und Datum
  maleKopf(Z, c) {
    const V = this.V, B = this.L.B;
    Z.text(14, 28, 'TYP 79-C', { f: 'film', px: 12.5, farbe: C.weiss, sperr: 2 });
    this.t(14, 41, 'SC COCKPIT ' + (SCC.v || ''), 9.5, C.mittel, { sperr: 0.8, max: 170 });
    REITER.forEach(([id, name], i) => {
      const q = this.reiterOrt(i), flach = q.h < 38, zeigt = id === V.seite, wahl = id === V.wahl, druck = this.gedrueckt('reiter-' + id);
      const xl = Z.px(q.x), xr = Z.px(q.x + q.w - 1), yo = Z.py(q.y + 2), yu = Z.gy(q.y + q.h), y1 = q.y + (flach ? 13 : 16), y2 = q.y + q.h - (flach ? 6 : 8);
      c.beginPath(); c.moveTo(xl, yu); c.lineTo(xl, yo); c.lineTo(xr - 9, yo); c.lineTo(xr, yo + 9); c.lineTo(xr, yu);
      if (zeigt) { c.closePath(); c.fillStyle = druck ? C.satt : C.flaeche; c.fill(); }
      else { c.strokeStyle = druck ? C.hell : wahl ? C.klar : C.matt; c.lineWidth = Z.dicke(wahl ? 1.6 : 1); c.lineJoin = 'round'; c.setLineDash([]); c.stroke(); }
      const nb = this.t(q.x + 7, y1, zwei(i + 1), 9.5, zeigt ? C.tinte : wahl ? C.klar : C.matt, { gewicht: 700, fett: zeigt ? 0.4 : 0 });
      this.t(q.x + q.w - 13, y1, V.neben[id] || '', 9.5, zeigt ? C.tinte : C.mittel, { aus: 'r', sperr: 0.3, max: q.w - nb - 30, fett: zeigt ? 0.3 : 0 });
      this.t(q.x + 7, y2, G(name), 12, zeigt ? C.tinte : wahl ? C.weiss : C.klar, { sperr: 1.2, gewicht: 700, max: q.w - 14, fett: zeigt ? 0.5 : 0 });
    });
    // Neue Version: ein Feld in der Form der Reiter, zwischen ihnen und der Uhr, in der Farbe der Hinweise
    if (V.neu) {
      const q = this.L.neu, flach = q.h < 38, druck = this.gedrueckt('update'), xl = Z.px(q.x), xr = Z.px(q.x + q.w - 1), yo = Z.py(q.y + 2), yu = Z.gy(q.y + q.h);
      c.beginPath(); c.moveTo(xl, yu); c.lineTo(xl, yo); c.lineTo(xr - 9, yo); c.lineTo(xr, yo + 9); c.lineTo(xr, yu);
      if (druck) { c.closePath(); c.fillStyle = C.warn; c.fill(); }
      else { c.strokeStyle = C.warn; c.lineWidth = Z.dicke(1.6); c.lineJoin = 'round'; c.setLineDash([]); c.stroke(); }
      const f = druck ? C.warnTinte : C.warn;
      this.t(q.x + 7, q.y + (flach ? 13 : 16), 'UPDATE', 9.5, f, { gewicht: 700 }); Z.flaeche(q.x + q.w - 21, q.y + (flach ? 8 : 10), 8, 5, f);
      this.t(q.x + 7, q.y + q.h - (flach ? 6 : 8), V.neu, 12, druck ? f : C.weiss, { sperr: 1.2, gewicht: 700, max: q.w - 14 });
    }
    this.t(B.w - 14, 29, V.uhr, 21, C.weiss, { aus: 'r', sperr: 1.4 });
    this.t(B.w - 14, 42, V.datum, 10, C.satt, { aus: 'r' });
  }

  /* Reduzierte Kampfansicht (Testfunktion): Zeigt das Blatt das Schiff groß, steht im Fenster „Schiff“ an dessen Stelle der
     Raketenwarner. Beide tauschen also den Platz, und das Schiff steht nur einmal auf dem Schirm. Ohne Warnung steht der
     Warner still. Erst wenn eine Rakete erfasst hat oder anfliegt, bewegt er sich, und nur dann entsteht das Fenster mit jedem
     Bild neu (maleSchnell). Schweigt das Spiel länger als zehn Sekunden, steht unter ihm „Keine Daten“ statt „Keine Bedrohung“
     (datenAlt im Modell): Die Regie hat die Warnung dann zurückgenommen, Entwarnung gibt aber nur das Spiel. */
  tausch() { const def = this.V.def; return !!def && def.g === 'gefecht' && W.ok && !W.zuFuss; }
  warnerLaeuft() { return this.tausch() && W.leuchten.misl > 0 && !RUHIG.matches; }
  maleWarner(Z, c, R, sx, sy, blink, t) {
    const m = W.leuchten.misl || 0, still = !m && datenAlt(), Rr = 86, farbe = m === 2 ? C.rot : m === 1 ? C.warn : still ? C.mittel : C.klar, by = sy + Rr + 18, bw = Math.min(R.w - 40, 250), bx = sx - bw / 2;
    this.t(R.x + R.w - 10, R.y + 36, G('Raketenwarner'), 9.5, C.mittel, { aus: 'r', sperr: 1.4, max: 120 });
    warner({ c, Z, P: C, W, t: RUHIG.matches ? 0 : t, ruhig: RUHIG.matches || !m }, sx, sy, Rr, m);
    const text = G(m === 2 ? 'Rakete im Anflug' : m === 1 ? 'Rakete erfasst uns' : still ? 'Keine Daten' : 'Keine Bedrohung'), ts = { f: 'film', px: 10.5, sperr: 2, aus: 'm' };   // schweigt das Spiel länger als zehn Sekunden: keine Entwarnung
    if (m === 2 && blink) Z.invers(bx, by, bw, 20, text, { ...ts, flaeche: C.rot, tinte: C.rotTinte });
    else { if (m) Z.kasten(bx, by, bw, 20, farbe, m === 2 ? 2 : 1); Z.text(sx, by + 14, text, { ...ts, farbe, max: bw - 10 }); }
    this.t(sx, by + 34, G('Schema') + ' · ' + G('Richtung unbekannt'), 9, C.matt, { aus: 'm', sperr: 0.8, max: R.w - 20 });
  }

  // ---- Bauplan des Schiffs: Riss von oben im Schildring, Maße und Kennwerte ab Werk
  maleSchiff(Z, c, blink, t) {
    const R = this.L.F.schiff, breit = R.w > 450, Rr = 100, sx = R.x + (breit ? 152 : 176), sy = R.y + (breit ? 170 : 164), k = { c, Z, P: C, W }, S = W.schild, sd = W.sd;
    const kenn = [[G('Masse'), zahl(W.masse) ? NF1.format(W.masse) + ' T' : ''], [G('Fracht'), zahl(W.scu) ? NF0.format(W.scu) + ' SCU' : ''], [G('Rumpf') + ' HP', zahl(W.rumpfHP) ? NF0.format(W.rumpfHP) : ''], [G('Schild') + ' HP', zahl(W.schildHP) ? NF0.format(W.schildHP) : ''],
      [G('Besatzung'), sd && sd.crew != null ? String(sd.crew) : ''], ['SCM', zahl(W.scm) ? NF0.format(W.scm) + ' M/S' : ''], ['BOOST', zahl(W.boostMax) ? NF0.format(W.boostMax) + ' M/S' : ''], [G('Quantum'), sd && sd.qrange ? NF0.format(sd.qrange) + ' GM' : '']];
    if (breit) { // breites Fenster: die Kennwerte als Liste rechts neben dem Riss
      const x = R.x + 318, w = R.x + R.w - 10 - x; Z.linie(x - 10, R.y + 62, x - 10, R.y + R.h - 12, C.dunkel, 1);
      kenn.forEach(([n, v], i) => { const y = R.y + 76 + i * 31; this.t(x, y, n, 9.5, C.mittel, { sperr: 1, max: w }); this.t(x, y + 15, v || '--', 12.5, v ? C.hell : C.matt, { sperr: 0.4, gewicht: 700, max: w }); });
    } else {     // schmales Fenster: zwei Reihen unter dem Riss
      const y0 = R.y + R.h - 68, sw = (R.w - 20) / 4; Z.linie(R.x + 10, y0 - 6, R.x + R.w - 10, y0 - 6, C.dunkel, 1);
      kenn.forEach(([n, v], i) => { const x = R.x + 10 + (i % 4) * sw, y = y0 + Math.floor(i / 4) * 32; if (i % 4) Z.linie(x - 6, y - 1, x - 6, y + 25, C.dunkel, 1); this.t(x, y + 8, n, 9.5, C.mittel, { sperr: 0.8, max: sw - 12 }); this.t(x, y + 23, v || '--', 12.5, v ? C.hell : C.matt, { sperr: 0.4, gewicht: 700, max: sw - 12 }); });
    }
    const kw = (breit ? 300 : R.w) - 20;   // Breite für Name und Rolle über dem Riss
    if (!W.ok || W.zuFuss) { // kein Fahrzeug: leerer Ring
      Z.kreis(sx, sy, Rr, C.dunkel, 1, 0, Math.PI * 2, [3, 5]); Z.kreuz(sx, sy, 7, C.matt, 1);
      this.t(sx, sy - 20, G(W.ok ? 'Kein Fahrzeug' : 'Keine Daten'), 12, C.mittel, { aus: 'm', sperr: 2, gewicht: 700, max: 180 });
      if (W.ok && W.spieler) this.t(sx, sy + 28, W.spieler.toUpperCase(), 10.5, C.satt, { aus: 'm', max: 180 });
      return;
    }
    const tausch = this.tausch(), nw = tausch ? kw - 126 : kw;   // neben dem Namen steht dann „Raketenwarner“
    this.t(R.x + 10, R.y + 36, (W.schiff || '--').toUpperCase(), 14, C.weiss, { sperr: 1.2, gewicht: 700, max: nw });
    this.t(R.x + 10, R.y + 50, [W.rolleSchiff, W.art ? G(W.art) : ''].filter(Boolean).join(' · ').toUpperCase(), 9.5, C.mittel, { sperr: 0.6, max: kw });
    if (tausch) { this.maleWarner(Z, c, R, sx, breit ? sy : sy - 8, blink, t); return; }
    schildRing(k, sx, sy, Rr, 5);
    if (S.da) for (const [key, a0, a1] of S.bogen) { const v = S[key], m = (a0 + a1) / 2 * D, rt = Rr - 17; this.t(sx + rt * Math.sin(m), sy - rt * Math.cos(m) + 4.5, ganz(v), 12, stand(C, v), { aus: 'm', sperr: 0.4, gewicht: 700 }); }
    else this.t(sx, sy - Rr + 22, G('Schild') + ' ' + G('n/v'), 9.5, C.matt, { aus: 'm' });
    // Schaden am Schiffsbild (Optionen, drei Stufen): Rand in der Farbe des Rumpfs, Anlagen nach ihren Warnleuchten, geschätzte Trefferseite schraffiert
    const sb = this.V.schaden, rand = sb && zahl(W.rumpf) && W.rumpf < 60 ? stand(C, W.rumpf) : C.weiss;
    const { Zg } = schiffsBild(k, sx, sy, 150, 150, Rr - 28, rand, C.satt, sb, blink), eigen = Zg.F.key !== 'allgemein';
    if (sb && sb.da) { this.t(R.x + 10, sy + Rr - 2, G('Trefferseite'), 9.5, C.mittel, { sperr: 0.6, max: 72 }); this.t(R.x + 10, sy + Rr + 10, G('geschätzt'), 9.5, C.mittel, { sperr: 0.6, max: 72 }); } // in der Ecke links unter dem Schildring
    if (!eigen) { this.t(sx, sy + Rr + 18, G('Schema') + ' · ' + G('Umriss allgemein'), 9.5, C.matt, { aus: 'm', max: 280 }); if (zahl(W.lang) && zahl(W.breit)) this.t(sx + Rr + 14, sy - Rr + 4, NF1.format(W.lang) + ' × ' + NF1.format(W.breit) + ' M', 10, C.klar, { max: 90 }); return; }
    // Maßlinien: Länge rechts neben dem Ring, Breite darunter (Maße ab Werk)
    const halb = Zg.F.halb * Zg.s, oben = sy - 500 * Zg.s, unten = sy + 500 * Zg.s, mx = sx + Rr + 20, my = sy + Rr + 14;
    Z.linie(mx, oben, mx, unten, C.mittel, 1); Z.linie(mx - 4, oben, mx + 4, oben, C.mittel, 1); Z.linie(mx - 4, unten, mx + 4, unten, C.mittel, 1);
    if (zahl(W.lang)) { c.save(); c.translate(mx + 13, sy); c.rotate(-Math.PI / 2); c.fillStyle = C.klar; c.font = '600 10.5px "Oxanium"'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; if ('letterSpacing' in c) c.letterSpacing = '1px'; c.fillText(NF1.format(W.lang) + ' M', 0, 0); if ('letterSpacing' in c) c.letterSpacing = '0px'; c.restore(); }
    Z.linie(sx - halb, my, sx + halb, my, C.mittel, 1); Z.linie(sx - halb, my - 4, sx - halb, my + 4, C.mittel, 1); Z.linie(sx + halb, my - 4, sx + halb, my + 4, C.mittel, 1);
    if (zahl(W.breit)) this.t(sx + halb + 9, my + 4, NF1.format(W.breit) + ' M', 10.5, C.klar);
  }

  // ---- Anlagen als Kacheln mit Leuchtfeld, darunter die Meldeleuchten des Spiels als Zeile
  maleAnlagen(Z, blink) {
    const R = this.L.F.anlagen, tw = (R.w - 28) / 3, lw = (R.w - 38) / 10;
    this.t(R.x + R.w - 8, R.y + 12.5, W.strom ? anlagenEin() + '/' + ANLAGEN.length + ' ' + G('Ein') : '--', 9.5, C.mittel, { aus: 'r', sperr: 1.4, max: 96 });
    ANLAGEN.forEach(([k, name, , lampe], i) => {
      const x = R.x + 10 + (i % 3) * (tw + 4), y = R.y + 25 + Math.floor(i / 3) * 42, [wort, st, ein] = anlagenStand(k, lampe), farbe = st === 2 ? C.rot : st === 1 ? C.warn : C.klar;
      if (st === 2 ? blink : st === 1) { Z.flaeche(x, y, tw, 38, farbe); this.t(x + 7, y + 13, G(name), 10, '#000', { sperr: 0.6, gewicht: 700, fett: 0.5, max: tw - 14 }); this.t(x + 7, y + 30, wort, 12.5, '#000', { gewicht: 700, fett: 0.7, max: tw - 14 }); return; }
      Z.kasten(x, y, tw, 38, st ? farbe : ein === null ? C.dunkel : C.matt, 1);
      this.t(x + 7, y + 13, G(name), 10, st ? farbe : ein === null ? C.matt : C.satt, { sperr: 0.6, max: tw - 14 });
      this.t(x + 7, y + 30, wort, 12.5, st ? farbe : ein ? C.hell : C.matt, { gewicht: 700, max: tw - 36 });
      Z.flaeche(x + tw - 22, y + 21, 15, 10, ein ? (st ? farbe : C.klar) : C.fein);
    });
    LAMPEN.forEach(([k, kurz], i) => {
      const x = R.x + 10 + i * (lw + 2), y = R.y + 153, st = W.leuchten[k] || 0, farbe = st === 2 ? C.rot : C.warn;
      if (st === 2 ? blink : st === 1) { Z.flaeche(x, y, lw, 22, farbe); this.t(x + lw / 2, y + 15, kurz, 9.5, '#000', { aus: 'm', sperr: 0.2, gewicht: 700, fett: 0.5, max: lw - 4 }); }
      else { Z.kasten(x, y, lw, 22, st ? farbe : C.dunkel, 1); this.t(x + lw / 2, y + 15, kurz, 9.5, st ? farbe : C.matt, { aus: 'm', sperr: 0.2, max: lw - 4 }); }
    });
  }

  // Die Herzlinie in ihrem Feld (eigenes Stück: Sie läuft mit jedem Bild weiter). Ohne Puls-Animation: Grundlinie und Hinweis.
  maleHerz(c) {
    const H = this.herzOrt();
    if (this.herzAn) { this.herz.zeichne(c, H.x + 2, H.y + 2, this.herzFarben(C), 1.5); return; }
    this.Z.punkte(H.x + 8, H.x + H.w - 8, H.y + 2 + Math.round(this.herz.h * 0.66), C.matt, 5);
    this.t(H.x + H.w / 2, H.y + 24, G('Herzlinie aus'), 9.5, C.matt, { aus: 'm', sperr: 1.4, max: H.w - 16 });
  }
  // Pilot: Puls und Vitalwerte, links das Feld der Herzlinie
  malePilot(Z, c) {
    const R = this.L.F.pilot, p = W.pilot, H = this.herzOrt(), px = H.x + H.w + 12, sw = (R.w - 20) / 5;
    this.t(R.x + R.w - 8, R.y + 12.5, this.V.sitz, 9.5, C.mittel, { aus: 'r', sperr: 1.4, max: 200 });
    Z.linie(px - 7, R.y + 25, px - 7, R.y + 95, C.dunkel, 1);
    this.t(px, R.y + 38, LX('Puls', 'Pulse').toUpperCase(), 9.5, C.mittel, { sperr: 1.6 }); this.t(R.x + R.w - 10, R.y + 38, '/MIN', 9.5, C.matt, { aus: 'r' });
    this.t(px, R.y + 80, p.tot ? '00' : ganz(p.puls), 36, p.tot ? C.rot : zahl(p.puls) ? C.weiss : C.matt, { sperr: 0.5, max: R.x + R.w - 10 - px });
    Z.linie(R.x + 10, R.y + 103, R.x + R.w - 10, R.y + 103, C.dunkel, 1);
    [['Gesundheit', p.tot ? '0' : ganz(p.gesund)], ['O2', pzt(p.o2)], ['Temp', zahl(p.temp) ? NF1.format(p.temp) + '°' : '--'], ['Nahrung', pzt(p.hunger)], ['Wasser', pzt(p.durst)]].forEach(([n, v], i) => {
      const x = R.x + 10 + i * sw; this.t(x, R.y + 121, G(n), 9.5, C.mittel, { sperr: 0.8, max: sw - 8 }); this.t(x, R.y + 142, v, 14.5, p.tot && !i ? C.rot : C.hell, { sperr: 0.4, gewicht: 700, max: sw - 8 });
    });
  }

  /* ---- Umgebung am Platz der Figur: Temperatur und Atemluft als zwei Felder, die sich gelb färben, wenn es kalt oder heiß wird
     (unter −20 oder über 40 °C, dieselben Grenzen wie in der klassischen Ansicht) oder die Luft nicht atembar ist. Das kann ein
     Zeichen für ein Leck oder ein Feuer an Bord sein: Feuer selbst meldet das Spiel nicht. Darunter Ort, Rechtsraum und Messwerte. */
  maleUmwelt(Z) {
    const R = this.L.F.umwelt, u = W.umwelt, tw = (R.w - 24) / 2, kalt = zahl(u.temp) && (u.temp < -20 || u.temp > 40), dicht = u.luft === false;
    this.t(R.x + R.w - 8, R.y + 12.5, G('Am Platz der Figur'), 9.5, kalt || dicht ? C.warn : C.mittel, { aus: 'r', sperr: 1.4, max: 190 });
    [[G('Temperatur'), zahl(u.temp) ? NF1.format(u.temp) + ' °C' : '--', kalt, zahl(u.temp)], [G('Atemluft'), u.luft === null ? '--' : G(u.luft ? 'atembar' : 'nicht atembar'), dicht, u.luft !== null]].forEach(([n, v, warn, da], i) => {
      const x = R.x + 10 + i * (tw + 4), y = R.y + 25;
      if (warn) { Z.flaeche(x, y, tw, 36, C.warn); this.t(x + 7, y + 13, n, 9.5, '#000', { sperr: 1, gewicht: 700, fett: 0.4, max: tw - 14 }); this.t(x + 7, y + 30, v, 13.5, '#000', { gewicht: 700, fett: 0.7, max: tw - 14 }); return; }
      Z.kasten(x, y, tw, 36, da ? C.matt : C.dunkel, 1); this.t(x + 7, y + 13, n, 9.5, da ? C.satt : C.matt, { sperr: 1, max: tw - 14 }); this.t(x + 7, y + 30, v, 13.5, da ? C.hell : C.matt, { gewicht: 700, max: tw - 14 });
    });
    const zeilen = [[G('Standort'), W.ort.length ? W.ort.join(' > ').toUpperCase() : '--'], [G('Rechtsraum'), (W.recht || '--').toUpperCase()], ['CRIMESTAT', W.ok ? String(W.crime || 0) : '--', W.crime ? C.rot : ''], [G('Waffenruhezone'), W.ok ? G(W.ruhezone ? 'Ja' : 'Nein') : '--'],
      [G('Druck'), zahl(u.druck) ? NF1.format(u.druck) + ' ATM' : '--'], [G('Schwerkraft'), zahl(u.schwerkraft) ? NF1.format(u.schwerkraft) + ' G' : '--'], [G('Strahlung'), zahl(u.strahlung) ? NF1.format(u.strahlung) : '--', u.strahlung > 0 ? C.warn : '']];
    const spalten = R.w > 450 ? 2 : 1, je = Math.ceil(zeilen.length / spalten), sw = (R.w - 20 - (spalten - 1) * 16) / spalten, s = { f: 'fein', gewicht: 600, px: 11, sperr: 0.6 };
    zeilen.forEach(([n, v, farbe], i) => {
      const x = R.x + 10 + Math.floor(i / je) * (sw + 16), y = R.y + 82 + (i % je) * 18, bw = Z.text(x + sw, y, v, { ...s, farbe: farbe || (v === '--' ? C.matt : C.hell), aus: 'r', max: sw * 0.66 }), bn = Z.text(x, y, n, { ...s, farbe: C.klar, max: sw - bw - 12 });
      Z.punkte(x + bn + 6, x + sw - bw - 6, y, C.matt, 5);
    });
  }

  // ---- Fenster des Blatts: Titel ist der Reiter, rechts die Blätter, darunter Grafik und Tafeln, unten die Meldezeile.
  // Gemalt in drei Lagen (pruefeBlatt): Kopf, Bild, Rest.
  maleBlattKopf(Z, c) {
    const R = this.L.F.blatt, V = this.V, M = this.blattMass(), ende = M.n > 1 ? M.x(0) - 8 : R.x + R.w - 56;
    if (this.listenPlatz !== this.bannerPlatz()) this.legeListen();   // das Blatt ist unter ein Banner gerückt oder zurück (auch ohne Wechsel des Banners, etwa wenn ein Ruhebild endet): Die Stellen der Listen rücken mit
    const tb = this.fenster(Z, c, R, V.name, M.n > 1 ? '' : 'C-04', R.x + R.w - ende);
    this.t(R.x + tb + 10, R.y + 12.5, V.kopf, 10.5, C.klar, { sperr: 1.2, max: ende - (R.x + tb + 10) - 8 });
    if (M.n > 1) V.blaetter.forEach((s, i) => {
      const bx = M.x(i), an = i === V.blattNr, text = (i + 1) + ' ' + s, bw = M.bw - 4, druck = this.gedrueckt('blatt-' + i);
      if (an) Z.invers(bx, R.y + 3, bw, 18, text, { flaeche: C.flaeche, tinte: C.tinte, f: 'fein', gewicht: 700, px: 10.5, sperr: 1, aus: 'm', fett: 0.4 });
      else { Z.kasten(bx, R.y + 3, bw, 18, druck ? C.hell : C.matt, 1); this.t(bx + bw / 2, R.y + 15.5, text, 10.5, C.satt, { aus: 'm', max: bw - 8 }); }
    });
  }
  maleBlattRest(Z, c, t, blink) {
    const R = this.L.F.blatt, V = this.V, I = this.bannerInfo, { GF, Sp } = this.teilung();
    if (Sp) { const F0 = this.FELD; Z.kante(GF.x + GF.w, F0.y + 8, GF.x + GF.w, F0.y + F0.h - 8, C.dunkel, 1); this.maleTafeln(c, Z, Sp, C, t); }   // die Trennlinie gehört zur Spalte: Sie rückt nicht mit unter ein Banner
    if (I && !I.klein) { const q = this.bannerOrt(); this.maleBannerIn(Z, c, q.x, q.y, q.w, q.h, C, blink, { f: 'fein', gewicht: 700, px: 12, sperr: 1 }); }
    if (this.todAn) { const q = this.todOrt(); this.maleTodIn(Z, c, q.x, q.y, q.w, q.h, C); }
    // Meldezeile: Verbindung und Ort, rechts eine kurze Rückmeldung. Eine lang stehende Warnung nimmt die ganze Zeile.
    const zy = R.y + R.h - 20, zw = R.w - 16;
    Z.kante(R.x + 8, zy - 3.5, R.x + R.w - 8, zy - 3.5, C.dunkel, 1);
    if (I && I.klein) { this.maleStreifenIn(Z, c, R.x + 8, zy, zw, 16, C, { f: 'fein', gewicht: 700, px: 11, sperr: 0.8 }); return; }
    const gut = W.ok || W.demo, ms = { f: 'fein', gewicht: 700, px: 10.5, sperr: 1.5 }, mb = Math.max(52, Z.breite(V.marke, ms) + 16), m = V.meldung; let rb = 0;
    Z.invers(R.x + 8, zy, mb, 16, V.marke, { ...ms, flaeche: gut ? C.flaeche : C.warn, tinte: gut ? C.tinte : C.warnTinte, aus: 'm', fett: 0.4 });
    if (m) { const s = { f: 'fein', gewicht: 700, px: 10.5, sperr: 0.8 }; rb = Math.min(420, Z.breite(m.t, s) + 18); Z.invers(R.x + 8 + zw - rb, zy, rb, 16, m.t, { ...s, flaeche: m.art === 'rot' ? C.rot : m.art === 'warn' ? C.warn : C.klar, tinte: m.art === 'rot' ? C.rotTinte : m.art === 'warn' ? C.warnTinte : C.tinte, aus: 'm', fett: 0.4 }); }
    Z.text(R.x + 20 + mb, zy + 12, W.ort.length ? W.ort.join('  /  ').toUpperCase() : G('Ort unbekannt'), { f: 'film', px: 9.5, farbe: C.hell, sperr: 1.4, max: zw - mb - rb - 24 });
  }
  // Die Grafik des Blatts in ihrem Feld. Das Feld endet auf ganzen Punkten der Zeichenfläche: So gehört jeder Punkt entweder ihr oder dem Rest des Fensters
  maleBild(Z, c, t) {
    const GF = this.teilung().GF, r = this.r, P = this.bildFeld();
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(P[0], P[1], P[2] - P[0], P[3] - P[1]); c.clip(); c.setTransform(r.sx, 0, 0, r.sy, 0, 0);
    try { this.maleGrafik(c, Z, GF, C, t, { flug: k => this.maleFlug(k), quantum: k => this.maleQuantum(k) }); } finally { c.restore(); }
  }

  // Beschriftung in der Grafik: schwarz hinterlegt, damit sie vor den Linien lesbar bleibt
  etikett(Z, c, x, y, s, px, farbe, aus = 'l', o = {}) {
    const st = { f: 'fein', px, gewicht: 600, sperr: 1, ...o }, b = Math.min(o.max || 1e9, Z.breite(s, st)), x0 = aus === 'l' ? x : aus === 'm' ? x - b / 2 : x - b;
    c.fillStyle = '#000'; c.fillRect(x0 - 5, y - px - 2, b + 10, px + 7); Z.text(x, y, s, { ...st, farbe, aus });
  }

  /* ---- Flug: die Fluganzeige, im Aufbau wie die der klassischen Ansicht. In der Mitte der Kompassring mit der Windrose, die
     mit dem Kurs dreht, darin der Kurs als Zahl, der Flugmodus, das Tempo groß und in km/h und der Balken des Tempos mit der
     Marke für SCM. Im Ring zwei Bögen: links die G-Last mit der Marke der Spitze, rechts die Reserve des Boosts. Links das Band
     der Höhe, rechts das der Steigrate (in der Mitte gespreizt: Kleine Werte sind gut abzulesen, bei 50 m/s endet es). Unten vier
     Felder: G-Last, Radarhöhe, Luftdichte, Boost. Dahinter matt die Sterne, die mit dem Tempo vorbeiziehen.
     Alles sind Werte, die das Spiel meldet. Die Fluglage (Nicken, Rollen) meldet es nicht, darum gibt es keinen Horizont.
     Schmuck (der umlaufende Strahl, der gestrichelte Ring) läuft nur, solange das Schiff fährt: Steht es, steht das Bild, und
     nichts wird neu gemalt. */
  maleFlug(k) {
    const { c, Z, R } = k, x = R.x, y = R.y, w = R.w, h = R.h, still = RUHIG.matches, ky = y + h - 58;
    const Rr = Math.floor(Math.min(236, w / 2 - FLUG_RAND + 3, (h - 150) / 2)), u = Rr / 236, cx = x + w / 2, cy = Math.round(y + 36 + (ky - y - 48) / 2);
    const pol = (grad, r) => [cx + r * Math.sin(grad * D), cy - r * Math.cos(grad * D)], wk = grad => (grad - 90) * D;   // Kompassgrad: 0 oben, im Uhrzeigersinn
    // Hintergrund: Sterne, dunkel hinterlegt, wo Zahlen stehen
    this.sterne.zeichne(c, { x, y, w, h, cy, farben: [C.fein, C.dunkel, C.matt, C.mittel] });
    c.fillStyle = 'rgba(0,0,0,0.72)'; c.beginPath(); c.arc(cx, cy, Rr + 13, 0, Math.PI * 2); c.fill();
    c.fillRect(x + 6, y + 30, FLUG_BAND + 12, ky - y - 36); c.fillRect(x + w - FLUG_BAND - 18, y + 30, FLUG_BAND + 12, ky - y - 36);
    // Schmuck: gestrichelter Ring außen, umlaufender Strahl, heller Bogen neben der Kursmarke
    const lauf = still ? 0 : this.zier;
    Z.kreis(cx, cy, Rr + 8, C.dunkel, 1, lauf * 0.05, lauf * 0.05 + Math.PI * 2, [2, 7]);
    if (!still) { const a0 = wk(lauf * 360 / 7); c.fillStyle = C.fein; c.beginPath(); c.arc(cx, cy, Rr - 16, a0, a0 + 34 * D); c.arc(cx, cy, Rr * 0.7, a0 + 34 * D, a0, true); c.closePath(); c.fill(); }
    Z.kreis(cx, cy, Rr + 3, C.satt, 1.5, wk(4), wk(58));
    Z.kreis(cx, cy, Rr, C.matt, 1);
    // Windrose: dreht mit dem Kurs. Im freien Raum meldet das Spiel keinen Kurs: Dann stehen nur matte Marken.
    const kurs = W.kurs, da = zahl(kurs) && this.kursG !== null, dreh = da ? this.kursG : 0;
    const striche = (wahl, lang, farbe, dicke) => { c.strokeStyle = farbe; c.lineWidth = Z.dicke(dicke); c.setLineDash([]); c.beginPath(); for (let g = 0; g < 360; g += 5) { if (!wahl(g)) continue; const [ax, ay] = pol(g - dreh, Rr - 3), [bx, by] = pol(g - dreh, Rr - 3 - lang); c.moveTo(ax, ay); c.lineTo(bx, by); } c.stroke(); };
    if (da) {
      striche(g => g % 10 !== 0, 4, C.mittel, 1); striche(g => g % 10 === 0 && g % 30 !== 0, 8, C.satt, 1); striche(g => g % 30 === 0 && g % 90 !== 0, 13, C.hell, 1); striche(g => g % 90 === 0, 13, C.weiss, 1.5);
      for (let g = 0; g < 360; g += 30) {
        const haupt = g % 90 === 0, [lx, ly] = pol(g - dreh, Rr - 29 * Math.max(0.86, u));
        c.save(); c.translate(lx, ly); c.rotate((g - dreh) * D);
        this.t(0, haupt ? 5.5 : 4, g === 0 ? 'N' : g === 90 ? LX('O', 'E') : g === 180 ? 'S' : g === 270 ? 'W' : String(g / 10), haupt ? 15 : 11.5, haupt ? C.weiss : C.klar, { aus: 'm', gewicht: 700 });
        c.restore();
      }
    } else striche(g => g % 30 === 0, 9, C.dunkel, 1);
    c.fillStyle = da ? C.weiss : C.matt; c.beginPath(); c.moveTo(cx, cy - Rr + 3); c.lineTo(cx - 6.5, cy - Rr - 9); c.lineTo(cx + 6.5, cy - Rr - 9); c.closePath(); c.fill();
    // Bögen im Ring: links die G-Last (bis 10 G) mit der Marke der Spitze, rechts die Reserve des Boosts
    const ri = Rr * 0.655, bd = Math.max(5, Math.round(7 * u)), bogen = (von, bis, farbe, gegen) => { c.strokeStyle = farbe; c.lineWidth = bd; c.lineCap = 'butt'; c.setLineDash([5, 2]); c.beginPath(); c.arc(cx, cy, ri, wk(von), wk(bis), gegen); c.stroke(); c.setLineDash([]); };
    const g = W.g, gz = zahl(g), gFarbe = gz && Math.abs(g) >= 7 ? C.rot : gz && Math.abs(g) >= 4 ? C.warn : C.weiss;
    Z.kreis(cx, cy, ri, C.dunkel, 1, wk(206), wk(334));
    if (gz && Math.abs(g) > 0.02) bogen(206, 206 + 128 * klemme(Math.abs(g) / 10, 0, 1), gFarbe, false);
    if (zahl(W.gSpitze) && W.gSpitze > 0) { const [ax, ay] = pol(206 + 128 * klemme(W.gSpitze / 10, 0, 1), ri - bd), [bx, by] = pol(206 + 128 * klemme(W.gSpitze / 10, 0, 1), ri + bd); c.strokeStyle = C.warn; c.lineWidth = 2; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }
    const bo = W.boost, bz = zahl(bo), bFarbe = !bz ? C.matt : bo < 15 ? C.rot : bo < 35 ? C.warn : W.boostAn ? C.weiss : C.klar;
    c.strokeStyle = C.dunkel; c.lineWidth = Z.dicke(1); c.beginPath(); c.arc(cx, cy, ri, wk(154), wk(26), true); c.stroke();
    if (bz && bo > 0.5) bogen(154, 154 - 128 * klemme(bo / 100, 0, 1), bFarbe, true);
    // Mitte: Kurs, Flugmodus, Tempo
    const ty0 = cy - Rr * 0.43, spult = W.mm === 'NAVIGATION' && !W.bereit;
    this.t(cx, ty0, kurs3(kurs) + (zahl(kurs) ? '°' : ''), Math.round(23 * u), zahl(kurs) ? C.weiss : C.matt, { aus: 'm', gewicht: 700, sperr: 0.6 });
    Z.text(cx, ty0 + 20 * u, (W.modus || '--') + (W.mm === 'NAVIGATION' ? ' · ' + G(W.bereit ? 'Bereit' : 'Spult') : ''), { f: 'film', px: 10.5, farbe: spult ? C.warn : C.klar, aus: 'm', sperr: 2, max: ri * 1.5 });
    const v = W.tempo, vz = zahl(v), weitV = vz && Math.abs(v) >= 10000, vy = cy + Rr * 0.15;
    this.t(cx, vy, vz ? NF0.format(weitV ? v / 1000 : v) : '--', Math.round(Rr * 0.4), vz ? C.weiss : C.matt, { aus: 'm', gewicht: 700, max: Rr * 1.1 });
    Z.text(cx, vy + 21 * u, weitV ? 'KM/S' : 'M/S', { f: 'film', px: 10, farbe: C.satt, aus: 'm', sperr: 2.4 });
    if (vz && !weitV) this.t(cx, vy + 43 * u, NF0.format(v * 3.6) + ' KM/H', Math.round(15 * Math.max(0.9, u)), C.klar, { aus: 'm', sperr: 0.6 });
    // Balken des Tempos: im SCM-Modus bis zum Boost-Tempo mit der Marke für SCM, im NAV-Modus bis zum Höchsttempo (Kennwerte des Schiffs ab Werk)
    const sd = W.sd, nav = W.mm === 'NAVIGATION', top = sd ? (nav ? sd.max : sd.boost || sd.scm * 1.6) : 0;
    if (zahl(top) && top > 0) {
      const bw = Rr * 0.62, bx = cx - bw / 2, by = vy + 53 * u, ueber = !nav && vz && zahl(sd.scm) && v > sd.scm * 1.03;
      Z.flaeche(bx, by, bw, 3, C.dunkel); if (vz && v > 0) Z.flaeche(bx, by, bw * klemme(v / top, 0, 1), 3, ueber ? C.warn : C.klar);
      if (!nav && zahl(sd.scm) && sd.scm < top) { const tx = bx + bw * sd.scm / top; Z.linie(tx, by - 3, tx, by + 6, C.weiss, 1); }
      this.t(cx, by + 17, nav ? 'NAV MAX ' + NF0.format(sd.max) : 'SCM ' + NF0.format(sd.scm) + (sd.boost ? ' · BOOST ' + NF0.format(sd.boost) : ''), 9.5, C.mittel, { aus: 'm', sperr: 0.6, max: bw + 44 });
    }
    // Bänder: links die Höhe (über 20 km in Kilometern), rechts die Steigrate
    const L = Math.min(cy - (y + 54), ky - 30 - cy), X0 = x + 12, X1 = x + w - 12 - FLUG_BAND, BB = FLUG_BAND;
    const zeiger = (bx, text, an, seite) => {   // Feld mit dem Wert in der Mitte des Bands, die Spitze zeigt zum Ring
      const f = an ? C.weiss : C.matt, sx = seite > 0 ? bx + BB : bx;
      c.fillStyle = '#000'; c.fillRect(bx, cy - 13, BB, 26); Z.kasten(bx, cy - 13, BB, 26, f, 1);
      c.fillStyle = f; c.beginPath(); c.moveTo(sx, cy - 6); c.lineTo(sx + seite * 7, cy); c.lineTo(sx, cy + 6); c.closePath(); c.fill();
      this.t(bx + BB / 2, cy + 5.5, text, 15, f, { aus: 'm', sperr: 0.4, gewicht: 700, max: BB - 10 });
    };
    const ho = W.hoehe, hz = zahl(ho), hg = hz && this.hoeheG !== null ? this.hoeheG : ho, weit = hz && Math.abs(ho) > 20000, schritt = weit ? 1000 : 100, spanne = weit ? 10000 : 1000;
    Z.linie(X0 + BB, cy - L, X0 + BB, cy + L, hz ? C.satt : C.dunkel, 1);
    if (hz) Z.beschneide(X0 - 4, cy - L, BB + 8, 2 * L, () => {
      for (let m = Math.ceil((hg - spanne) / schritt) * schritt; m <= hg + spanne; m += schritt) {
        const py = cy - (m - hg) / spanne * L, gross = Math.round(m / schritt) % 5 === 0;
        Z.linie(X0 + BB - (gross ? 10 : 5), py, X0 + BB, py, gross ? C.hell : C.mittel, 1);
        if (gross && Math.abs(py - cy) > 20) this.t(X0 + BB - 15, py + 4, NF0.format(m / (weit ? 1000 : 1)), 10.5, C.satt, { aus: 'r', sperr: 0.4 });
      }
    });
    zeiger(X0, hz ? NF0.format(weit ? ho / 1000 : ho) : '--', hz, 1);
    this.t(X0, cy - L - 8, G('Höhe'), 9.5, C.mittel, { sperr: 1.4, max: BB + 30 }); this.t(X0 + BB, cy + L + 15, weit ? 'KM' : 'M', 9.5, C.mittel, { aus: 'r', sperr: 1.4 });
    const st = W.steigen, sz = zahl(st), sg = sz && this.steigG !== null ? this.steigG : st, sy = wert => cy - Math.sign(wert) * Math.sqrt(Math.min(Math.abs(wert), 50) / 50) * L;
    Z.linie(X1, cy - L, X1, cy + L, sz ? C.satt : C.dunkel, 1);
    for (const m of [5, 10, 20, 50]) for (const vz2 of [1, -1]) {
      const py = sy(m * vz2), gross = m !== 5 && m !== 20;
      Z.linie(X1 + 12, py, X1 + (gross ? 21 : 17), py, sz ? (gross ? C.hell : C.mittel) : C.dunkel, 1);
      if (gross) this.t(X1 + 27, py + (m === 50 ? (vz2 > 0 ? 9 : -2) : 4), String(m), 10.5, sz ? C.satt : C.matt, { sperr: 0.4 });
    }
    if (sz && Math.abs(sg) > 0.05) { const py = sy(sg), oben = Math.min(py, cy), hoch = Math.abs(py - cy); Z.flaeche(X1 + 3, oben, 6, hoch, sg < -15 ? C.warn : C.klar); }
    zeiger(X1, sz ? (st >= 0 ? '+' : '−') + (Math.abs(st) >= 100 ? NF0.format(Math.abs(st)) : NF1.format(Math.abs(st))) : '--', sz, -1);
    this.t(X1 + BB, cy - L - 8, G('Steigrate'), 9.5, C.mittel, { aus: 'r', sperr: 1.4, max: BB + 30 }); this.t(X1, cy + L + 15, 'M/S', 9.5, C.mittel, { sperr: 1.4 });
    // Wo das Schiff ist: der Himmelskörper oder der freie Raum
    this.etikett(Z, c, cx, ky - 13, W.nah ? (W.koerper || G('Himmelskörper')).toUpperCase() : G('Freier Raum'), 10.5, C.klar, 'm', { sperr: 1.4, gewicht: 700, max: w - 2 * (BB + 50) });
    // Vier Felder unten
    const kw = (w - 24 - 3 * 8) / 4, dz = zahl(W.dichte), rz = zahl(W.radar);
    [[G('G-Last'), gz ? NF1.format(g) + ' G' : '--', gz, zahl(W.gSpitze) ? G('Spitze') + ' ' + NF1.format(W.gSpitze) : '', gz && Math.abs(g) >= 4 ? gFarbe : ''],
      [G('Radarhöhe'), rz ? NF0.format(W.radar) + ' M' : '--', rz, '', ''],
      [G('Luftdichte'), dz ? (W.dichte < 0.0005 ? G('Vakuum') : NF3.format(W.dichte)) : '--', dz, '', ''],
      ['BOOST', bz ? Math.round(bo) + ' %' : '--', bz, bz && W.boostAn ? G('Aktiv') : '', bz && bo < 35 ? bFarbe : '']].forEach(([n, wert, an, neben, farbe], i) => {
      const kx = x + 12 + i * (kw + 8); c.fillStyle = '#000'; c.fillRect(kx - 2, ky - 2, kw + 4, 52); Z.kasten(kx, ky, kw, 48, an ? farbe || C.satt : C.dunkel, 1);
      const nb = this.t(kx + 8, ky + 16, n, 10, C.satt, { sperr: 1.6, max: kw - 16 });
      if (neben) this.t(kx + kw - 8, ky + 16, neben, 9.5, C.mittel, { aus: 'r', sperr: 0.4, max: kw - 26 - nb });
      this.t(kx + 8, ky + 39, wert, 19, an ? farbe || C.weiss : C.matt, { gewicht: 700, max: kw - 16 });
    });
  }

  /* ---- Quantum: feine Sternstreifen, die aus der Bildmitte auf den Betrachter zulaufen. Sie fahren an, wenn der Antrieb ausrichtet,
     und stehen ohne Sprung als Punkte. In der Mitte nur die Zielmarke, darunter Name und Reststrecke, unten die Kennwerte des
     Antriebs. Die Streifen enden über den Kennwerten, damit sie nicht zwischen und unter den Kästen hervorschauen. */
  maleQuantum(k) {
    const { c, Z, R } = k, Q = W.sprung, x = R.x, y = R.y, w = R.w, h = R.h, zx = x + w / 2, zy = Math.round(y + h * 0.44), ziel = !!Q.ziel, st = this.sprungSt;
    Z.beschneide(x, y, w, h - 66, () => this.sprung.zeichne(c, { cx: zx, cy: zy, gross: Math.hypot(w / 2, Math.max(zy - y, y + h - zy)) + 8, lauf: this.sprungLauf, staerke: st, farben: st > 0.03 ? [C.dunkel, C.matt, C.mittel, C.satt, C.hell] : [C.dunkel, C.matt, C.mittel, C.satt], dicke: 1, frei: 34, wirbel: this.wirbel, dreh: this.wirbelLauf }));
    if (Q.tunnel) return this.maleTunnel(k, zx, zy);
    Z.ecken(zx - 22, zy - 22, 44, 44, 9, ziel ? C.weiss : C.matt, 1.5); Z.kreuz(zx, zy, 5, ziel ? C.weiss : C.matt, 1);
    if (ziel) {
      this.etikett(Z, c, zx, zy + 46, Q.ziel.toUpperCase(), 14, C.weiss, 'm', { sperr: 1.6, gewicht: 700, max: w - 60 });
      this.etikett(Z, c, zx, zy + 64, G('Reststrecke') + ' ' + strecke(Q.rest).toUpperCase(), 11, C.klar, 'm', { max: w - 60 });
    } else this.etikett(Z, c, zx, zy + 46, G('Kein Ziel gewählt'), 11, C.mittel, 'm', { sperr: 1.4 });
    const ky = y + h - 58, kw = (w - 24 - 3 * 8) / 4;
    [[G('Ankunft in'), dauer(Q.eta), zahl(Q.eta)], [G('Antrieb'), G(QT_WORT[Q.zs] || '--'), !!Q.zs], [G('Spule'), pzt(Q.spule), zahl(Q.spule)], [G('Eichung'), pzt(Q.eichung), zahl(Q.eichung)]].forEach(([n, v, da], i) => this.sprungKasten(Z, c, x + 12 + i * (kw + 8), ky, kw, n, v, da));
    this.etikett(Z, c, x + 12, y + 18, G('Sprungbahn') + ' · ' + (W.modus || '--'), 11, C.klar, 'l', { sperr: 1.4, gewicht: 700 });
    this.etikett(Z, c, x + w - 12, y + 18, G('Schema · nicht maßstäblich'), 9.5, C.mittel, 'r');
  }

  /* Im Sprungtunnel: keine Zielmarke, die Mitte bleibt der dunkle Schlund. Darunter Herkunft und Ziel, soweit bekannt. Die Zeit bis zum Austritt
     meldet das Spiel nicht, sie ist nach der üblichen Dauer geschätzt und darum auf fünf Sekunden gerundet. */
  maleTunnel(k, zx, zy) {
    const { c, Z, R } = k, x = R.x, y = R.y, w = R.w, h = R.h, T = W.sprung.tunnel, r = W.sprung.eta;
    this.etikett(Z, c, zx, zy + 46, G('Im Sprungtunnel'), 14, C.weiss, 'm', { sperr: 1.6, gewicht: 700, max: w - 60 });
    this.etikett(Z, c, zx, zy + 64, W.sprung.restText.toUpperCase(), 11, C.klar, 'm', { max: w - 60 });
    const ky = y + h - 58, kw = (w - 24 - 3 * 8) / 4;
    [[G('Austritt in etwa'), r === null ? '--' : dauer(r), r !== null], [G(LX('Von', 'From')), T.von ? T.von.toUpperCase() : '--', !!T.von], [G(LX('Nach', 'To')), T.nach ? T.nach.toUpperCase() : '--', !!T.nach], [G('Quantum-Treibstoff'), pzt(W.qt), zahl(W.qt)]].forEach(([n, v, da], i) => this.sprungKasten(Z, c, x + 12 + i * (kw + 8), ky, kw, n, v, da));
    this.etikett(Z, c, x + 12, y + 18, G('Sprungtunnel') + ' · ' + (W.modus || '--'), 11, C.klar, 'l', { sperr: 1.4, gewicht: 700 });
    this.etikett(Z, c, x + w - 12, y + 18, G('Zeit geschätzt'), 9.5, C.mittel, 'r');
  }
  sprungKasten(Z, c, kx, ky, kw, n, v, da) {
    c.fillStyle = '#000'; c.fillRect(kx - 2, ky - 2, kw + 4, 52); Z.kasten(kx, ky, kw, 48, da ? C.satt : C.dunkel, 1);
    this.t(kx + 8, ky + 16, n, 10, C.satt, { sperr: 1.6, max: kw - 16 }); this.t(kx + 8, ky + 39, v, 19, da ? C.weiss : C.matt, { gewicht: 700, max: kw - 16 });
  }

  // ---- Auftrag: neben der Laufschrift (hochkant: darunter) Ziele, Restzeit und Auftraggeber, wie das Spiel sie meldet. Die Laufschrift ist ein eigenes Stück (maleSchrift)
  maleAuftrag(Z, t) {
    const R = this.L.F.auftrag, A = W.auftrag, hoch = this.L.hoch;
    if (this.e.zeit < this.aufBis) Z.kasten(R.x, R.y, R.w, R.h, C.hell, 2);
    this.t(R.x + R.w - 8, R.y + 12.5, this.V.auftragKopf, 9.5, C.mittel, { aus: 'r', sperr: 1.2, max: R.w - 130 });
    const zeit = A.da && zahl(A.rest), ziele = (x, y, b) => { // Ziele als Kästchen: erledigte gefüllt
      const n = klemme(A.gesamt | 0, 0, 12), schritt = Math.min(30, b / Math.max(1, n));
      for (let i = 0; i < n; i++) { const kx = x + i * schritt; if (i < A.erledigt) Z.flaeche(kx, y, schritt - 4, 12, C.klar); else Z.kasten(kx, y, schritt - 4, 12, C.matt, 1); }
    };
    if (hoch) { // drei Felder unter der Laufschrift
      const y = R.y + R.h - 62, sw = (R.w - 20) / 3;   // die Linie über den Feldern malt die Laufschrift (maleSchrift)
      [1, 2].forEach(i => Z.linie(R.x + 10 + i * sw - 6, y + 2, R.x + 10 + i * sw - 6, y + 50, C.dunkel, 1));
      this.t(R.x + 10, y + 12, G('Ziele'), 9.5, C.mittel, { sperr: 1.6 }); this.t(R.x + 10 + sw - 14, y + 12, A.da ? UF('{0} von {1}', A.erledigt, A.gesamt).toUpperCase() : '--', 10.5, A.da ? C.hell : C.matt, { aus: 'r', gewicht: 700, max: 80 });
      if (A.da) ziele(R.x + 10, y + 24, sw - 14); else this.t(R.x + 10, y + 36, G(W.ok ? 'Kein Auftrag' : 'Keine Daten'), 11, C.matt, { gewicht: 700, max: sw - 14 });
      this.t(R.x + 10 + sw, y + 12, G('Restzeit'), 9.5, C.mittel, { sperr: 1.6, max: sw - 14 }); this.t(R.x + 10 + sw, y + 44, zeit ? dauer(A.rest) : '--:--', 26, zeit ? C.weiss : C.matt, { max: sw - 14 });
      this.t(R.x + 10 + 2 * sw, y + 12, G('Auftraggeber'), 9.5, C.mittel, { sperr: 1.6, max: sw - 6 }); this.t(R.x + 10 + 2 * sw, y + 36, A.da && A.geber ? A.geber.toUpperCase() : '--', 11, A.da && A.geber ? C.hell : C.matt, { sperr: 0.6, gewicht: 700, max: sw - 6 });
      return;
    }
    const sx = R.x + R.w - 196, b = 186, s = { f: 'fein', gewicht: 600, px: 10.5, sperr: 0.4 };
    Z.linie(sx - 12, R.y + 26, sx - 12, R.y + R.h - 12, C.dunkel, 1);
    this.t(sx, R.y + 40, G('Ziele'), 9.5, C.mittel, { sperr: 1.6, max: 70 });
    if (!A.da) { this.t(sx + b, R.y + 40, '--', 10.5, C.matt, { aus: 'r' }); this.t(sx, R.y + 62, G(W.ok ? 'Kein Auftrag' : 'Keine Daten'), 11, C.matt, { gewicht: 700, max: b }); }
    else { this.t(sx + b, R.y + 40, UF('{0} von {1}', A.erledigt, A.gesamt).toUpperCase(), 10.5, C.hell, { aus: 'r', gewicht: 700, max: 96 }); ziele(sx, R.y + 49, b); }
    this.t(sx, R.y + 88, G('Restzeit'), 9.5, C.mittel, { sperr: 1.6, max: b }); this.t(sx, R.y + 118, zeit ? dauer(A.rest) : '--:--', 28, zeit ? C.weiss : C.matt, { max: b });
    this.t(sx, R.y + 144, G('Auftraggeber'), 9.5, C.mittel, { sperr: 1.6, max: b }); this.t(sx, R.y + 160, A.da && A.geber ? A.geber.toUpperCase() : '--', 11, A.da && A.geber ? C.hell : C.matt, { sperr: 0.6, gewicht: 700, max: b });
    this.t(sx, R.y + 186, G('Auftrag'), 9.5, C.mittel, { sperr: 1.6, max: b });
    if (A.da && A.titel) umbruch(Z, A.titel.toUpperCase(), b, s, 4).forEach((z, i) => Z.text(sx, R.y + 202 + i * 14, z, { ...s, farbe: C.klar, max: b })); else this.t(sx, R.y + 202, '--', 11, C.matt);
  }
  /* Die Zeilen der Laufschrift mit dem Schreibzeiger. Nebenzeilen (die erfundene Kulisse, kulisse.js) stehen matt und nie in einer
     Warnfarbe. Hochkant gehört die Trennlinie zu den drei Feldern darunter mit zu diesem Stück: Der Unterstrich der fünfzehnten
     Zeile liegt zwei Einheiten über ihr, und dazwischen lässt sich kein Feld schneiden, das in jedem Maßstab die eine Linie ganz
     enthält und die andere gar nicht. Als die Linie noch zum Fenster gehörte, endete das Feld der Laufschrift genau auf dem
     Unterstrich: Entstand die Laufschrift allein neu, fehlte er, und malte das Fenster ihn mit, blieb davon ein Rest stehen. */
  maleSchrift(Z, t) {
    const R = this.L.F.auftrag, fs = this.fs; let y = R.y + 42;
    if (this.L.hoch) Z.linie(R.x + 10, R.y + R.h - 66, R.x + R.w - 10, R.y + R.h - 66, C.dunkel, 1);
    for (const z of fs.sicht()) {
      const st = this.stil(z), farbe = z.neben ? C.mittel : z.k === 'rot' ? C.rot : z.k === 'warn' ? C.warn : z.k === 'hell' ? C.weiss : C.klar;
      const b = z.t ? Z.text(R.x + 16, y, z.t, { ...st, farbe, max: fs.breite + 10 }) : 0;
      if (z.u && z.t) Z.linie(R.x + 16, y + 4, R.x + 16 + b, y + 4, farbe, 1);
      if (z.zeiger && (RUHIG.matches || t % 1 < 0.6 || fs.schreibt)) Z.flaeche(R.x + 16 + b + (z.t ? 5 : 0), y - 10, 7, 12, z.neben ? C.satt : C.weiss);
      y += ZEILE;
    }
    fs.geaendert = false;
  }

  // ---- Messwerte: die ersten drei als große Zahlen, weitere klein darunter, die Füllstände als Säulen mit Marken
  maleWerte(Z, c) {
    const R = this.L.F.werte, V = this.V, sp = R.w > 450 ? 5 : 3, gross = V.werte.slice(0, 3), klein = V.werte.slice(3, 3 + (sp === 5 ? 10 : 9)), x0 = R.x + 10, sw = (R.w - 20) / 3, kw = (R.w - 20) / sp;
    const ton = (art, sonst) => art === 'rot' ? C.rot : art === 'warn' ? C.warn : art === 'matt' ? C.matt : sonst;
    // Die drei großen Angaben stehen auf einer Grundlinie. Zahlen teilen sich eine Größe, Wörter eine zweite: jeweils so groß, dass die längste in ihre Spalte passt.
    // So bleibt eine Zahl groß, auch wenn daneben ein langes Wort steht.
    const gs = { f: 'fein', px: 32, sperr: 0.5, gewicht: 600 }, zahlig = w => /^[\d\s.,:+\-−%]+$/.test(w), passt = L => klemme(32 * (sw - 16) / Math.max(1, ...L.map(q => Z.breite(q[1], gs))), 13, 32);
    const pxZahl = passt(gross.filter(q => zahlig(q[1]))), pxWort = passt(gross.filter(q => !zahlig(q[1])));
    gross.forEach(([name, wert, einheit, art], i) => {
      const x = x0 + i * sw, px = zahlig(wert) ? pxZahl : pxWort; if (i) Z.linie(x - 7, R.y + 28, x - 7, R.y + 78, C.dunkel, 1);
      this.t(x, R.y + 38, name + (einheit ? ' ' + einheit : ''), 9.5, ton(art, C.mittel), { sperr: 1.2, max: sw - 14 });
      this.t(x, R.y + 73, wert, px, ton(art, C.weiss), { sperr: 0.5, max: sw - 14 });
    });
    let y = R.y + 84; Z.linie(x0, y, R.x + R.w - 10, y, C.dunkel, 1);
    klein.forEach(([name, wert, einheit, art], i) => {
      const x = x0 + (i % sp) * kw, yy = y + 5 + Math.floor(i / sp) * 32;
      this.t(x, yy + 9, name + (einheit ? ' ' + einheit : ''), 9.5, ton(art, C.mittel), { sperr: 0.8, max: kw - 10 });
      this.t(x, yy + 25, wert, 14, ton(art, C.hell), { sperr: 0.4, gewicht: 700, max: kw - 10 });
    });
    if (klein.length) { y += 6 + Math.ceil(klein.length / sp) * 32; Z.linie(x0, y, R.x + R.w - 10, y, C.dunkel, 1); }
    const balken = V.balken.slice(0, 6), n = balken.length; if (!n) return;
    const oben = y + 14, bh = R.y + R.h - 42 - oben, schritt = Math.min(84, (R.w - 24) / n);
    balken.forEach(([name, v, art, marke], i) => {
      const x = R.x + 16 + i * schritt, da = zahl(v), vv = da ? klemme(v / 100, 0, 1) : 0, farbe = art === 'rot' ? C.rot : art === 'warn' ? C.warn : C.klar;
      Z.kasten(x, oben, 20, bh, da ? C.matt : C.dunkel, 1); if (vv > 0) Z.flaeche(x + 3, oben + 3 + (bh - 6) * (1 - vv), 14, (bh - 6) * vv, farbe);
      for (let q = 0; q <= 10; q++) Z.linie(x + 23, oben + bh * q / 10, x + (q % 5 === 0 ? 30 : 27), oben + bh * q / 10, C.mittel, 1);
      if (marke !== null) { const my = oben + bh * (1 - klemme(marke / 100, 0, 1)); c.fillStyle = C.weiss; c.beginPath(); c.moveTo(x - 2, my); c.lineTo(x - 9, my - 4.5); c.lineTo(x - 9, my + 4.5); c.closePath(); c.fill(); Z.linie(x, my, x + 20, my, C.weiss, 1); }
      this.t(x - 2, oben + bh + 15, name, 9.5, C.mittel, { sperr: 0.8, max: schritt - 6 });
      this.t(x - 2, oben + bh + 32, da ? String(Math.round(v)) : '--', 14, da ? (art ? farbe : C.hell) : C.matt, { sperr: 0.4, gewicht: 700 });
    });
  }

  // ---- Schnellbefehle: sechzehn Felder zum Antippen (leere Plätze bleiben leer), darunter der Notausstieg zum Halten
  maleBefehle(Z, c) {
    const V = this.V;
    for (let i = 0; i < 16; i++) {
      const k = V.tasten[i], { x, y, w, h } = this.tastenOrt(i), fn = 'F' + (i + 1);
      if (!k) { Z.kasten(x, y, w, h, C.fein, 1); this.t(x + 7, y + 13, fn, 9.5, C.dunkel, { gewicht: 700 }); continue; }
      const an = !!k.an, druck = this.gedrueckt('taste-' + i), halt = k.halten ? klemme((this.halt['taste-' + i] || 0) / k.halten, 0, 1) : 0, voll = an ? { fett: 0.6 } : null;
      if (an) Z.flaeche(x, y, w, h, druck ? C.hell : k.rot ? C.rot : C.flaeche); else Z.kasten(x, y, w, h, druck ? C.hell : !k.frei ? C.dunkel : k.rot ? ROT_MATT : C.matt, 1);
      if (halt > 0) Z.flaeche(x + 1, y + h - 4, (w - 2) * halt, 3, C.rot);
      this.t(x + 7, y + 13, fn, 9.5, an ? '#000' : k.frei ? C.mittel : C.dunkel, { gewicht: 700, ...voll });
      this.t(x + 33, y + 13, k.n, 10, an ? '#000' : !k.frei ? C.matt : k.rot ? C.rot : C.satt, { gewicht: 700, max: w - 62, ...voll });
      this.t(x + 7, y + 29, k.z, 12.5, an ? '#000' : k.frei ? C.hell : C.matt, { gewicht: 700, max: w - 14, ...voll });
      if (k.frei) Z.flaeche(x + w - 18, y + 6, 11, 8, an ? C.tinte : C.fein); else this.t(x + w - 7, y + 13, G('n/v'), 9.5, C.matt, { aus: 'r', sperr: 0.4 });
    }
    // Notausstieg: anderthalb Sekunden halten
    const { x, y, w: nw, h: nh } = this.notOrt(), halt = klemme((this.halt.not || 0) / 1500, 0, 1), frei = V.notFrei, druck = this.gedrueckt('not');
    Z.beschneide(x, y, nw, nh, () => { c.strokeStyle = ROT_MATT; c.lineWidth = 7; c.setLineDash([]); for (let i = -nh; i < nw + nh; i += 20) { c.beginPath(); c.moveTo(x + i, y + nh + 3); c.lineTo(x + i + nh + 6, y - 3); c.stroke(); } });
    c.fillStyle = '#000'; c.fillRect(x + 22, y + 5, nw - 44, nh - 10); Z.kasten(x, y, nw, nh, druck ? '#ff8a7a' : frei ? C.rot : ROT_MATT, 1.5);
    if (halt > 0) Z.flaeche(x + 22, y + 5, (nw - 44) * halt, nh - 10, C.rot);
    this.t(x + nw / 2, y + 23.5, halt > 0 ? G('Halten') + ' …' : G('Notausstieg') + ' · ' + G(frei ? '1,5 s halten' : 'n/v'), 11.5, halt > 0.4 ? C.rotTinte : frei ? C.rot : '#c22a18', { aus: 'm', sperr: 1.8, gewicht: 700, max: nw - 56, fett: halt > 0.4 ? 0.6 : 0 });
  }

  // ---- Konto und Netz: Kontostand und Bedienung. Server, Sitzung und das Bild des Schirms stehen in einem eigenen Feld (maleTakt)
  maleKonto(Z) {
    const R = this.L.F.konto, V = this.V, b = R.w - 20;
    this.t(R.x + 10, R.y + 36, G('Kontostand') + ' AUEC', 9.5, C.mittel, { sperr: 1.6, max: b });
    this.t(R.x + 10, R.y + 68, zahl(W.konto) ? NF0.format(W.konto) : '--', 30, zahl(W.konto) ? C.weiss : C.matt, { max: b });
    // Der Flugschreiber steht vorn und ist gefüllt, solange eine Aufnahme „bis zum Tod“ noch niemand angesehen hat
    const K = { flug: [G('Flug'), G('Schreiber'), V.flug, C.warn], sperre: [G('Sperre'), G(V.sperre ? 'Gesperrt' : LX('Frei', 'Unlocked')), V.sperre, C.warn], menue: [G('Menü'), G('Optionen'), false], ton: [G('Ton'), G(V.ton ? 'Ein' : 'Aus'), V.ton, C.flaeche] };
    KNOEPFE.forEach((id, i) => {
      const [name, text, an, farbe] = K[id];
      const { x, y, w, h } = this.knopfOrt(i), druck = this.gedrueckt('knopf-' + id), voll = an ? { fett: 0.6 } : null;
      if (an) Z.flaeche(x, y, w, h, druck ? C.hell : farbe); else Z.kasten(x, y, w, h, druck ? C.hell : C.matt, 1);
      this.t(x + 7, y + 13, name, 9.5, an ? '#000' : C.mittel, { sperr: 1.2, gewicht: 700, max: w - 14, ...voll }); this.t(x + 7, y + 28, text, 11.5, an ? '#000' : C.hell, { sperr: 0.8, gewicht: 700, max: w - 14, ...voll });
    });
  }
  /* Die vier Zeilen im Konto-Fenster, die sich laufend ändern: Server, Client, Paketzähler mit Sitzung, das Bild des Schirms (Punkte,
     Bildrate, Gütestufe). Sie haben ihr eigenes Feld (taktOrt) und stehen einmal je Sekunde neu, im Takt der Uhr im Kopfband.
     Bis 5.12 entstand ihretwegen das ganze Fenster mit jedem Datenpaket neu, und kein Bild glich dem vorigen. */
  maleTakt() {
    const R = this.L.F.konto, r = this.r, e = this.e, sv = W.server, ks = this.V.uhr + '|' + r.cv.width + '|' + r.cv.height + '|' + e.guete + '|' + W.ok + '|' + W.status;
    if (ks !== this.taktKs || !this.taktZeilen) {
      this.taktKs = ks;
      this.taktZeilen = [serverText(),
        'CLIENT ' + (zahl(sv.fps) ? Math.round(sv.fps) : '--') + ' FPS · ' + G('Paketverlust') + ' ' + (zahl(sv.verlust) ? NF1.format(sv.verlust) + ' %' : '--'),
        G('Paket') + ' ' + paket() + ' · ' + G('Sitzung') + ' ' + sitzung(),
        G('Bild') + ' ' + r.cv.width + ' × ' + r.cv.height + ' · ' + Math.round(e.fpsMess.wert) + ' FPS · ' + LX('Stufe', 'Level').toUpperCase() + ' ' + (e.guete === 'mittel' ? LX('Mittel', 'Medium').toUpperCase() : G(STUFE[e.guete] || e.guete))];
    }
    this.taktZeilen.forEach((z, i) => this.t(R.x + 10, R.y + 86 + i * 14, z, 10, i ? C.mittel : C.klar, { sperr: 0.6, max: R.w - 20 }));
  }

  // ---- Schnittstelle der Regie
  zeige() { this.setzeFlaechen(); this.neuVoll = true; }
  banner(an, titel, text, art, klein) { const vor = this.bannerPlatz(); super.banner(an, titel, text, art, klein); if (vor !== this.bannerPlatz()) this.legeListen(); this.neuVoll = true; }
  tod(an) { super.tod(an); this.neuVoll = true; }
}
