/* Gemeinsamer Unterbau der drei Geräte. Ein Gerät baut sein Gehäuse und malt seine Schirme, den Inhalt bekommt es von der Regie:
   V ist der Stand der Anzeige (Reiter, Blatt, Messwerte, Balken, Tasten, Liste), W sind die Werte des Spiels (daten/modell.js).
   Was hier steht, ist für alle Geräte gleich: Grafik des Blatts, Warnbanner, Todesbild, Halten berührbarer Stellen.
   Rückmeldungen an die Regie laufen über rufe(was, k):
     'reiter' id · 'blatt' Nummer · 'taste' Nummer · 'feld' Kennung einer Listenstelle · 'not' · 'sperre' · 'menue' · 'ton' · 'schreiber' */
import { RUHIG, klemme } from '../kern/engine.js';
import { Geraet } from '../kern/bauteile.js';
import { Herzlinie, G, zahl, dauer } from '../kern/zeichner.js';
import { W, ANLAGEN } from '../daten/modell.js';
import { GRAFIK, ruhebild, ruhe, listenFelder, umbruch } from '../blatt/grafik.js';

export const leerV = () => ({ seite: 'flug', wahl: 'auto', blattNr: 0, def: { id: '', g: 'flug', tasten: [] }, blaetter: [], name: '', kopf: '', werte: [], balken: [], leiste: null, tasten: [], L: null, zu: { ab: 0, art: '' },
  neben: {}, marke: '', uhr: '--:--:--', datum: '', sperre: false, ton: false, auftragKopf: '', sitz: '', notFrei: true, meldung: null });
export const kurs3 = v => zahl(v) ? String(Math.round(v) % 360).padStart(3, '0') : '---';
export const pzt = v => zahl(v) ? Math.round(v) + ' %' : '--';
export const ganz = v => zahl(v) ? String(Math.round(v)) : '--';
export const serverText = () => 'SERVER ' + W.server.shard + ' · ' + (zahl(W.server.sfps) ? Math.round(W.server.sfps) : '--') + ' FPS · ' + (zahl(W.server.ping) ? Math.round(W.server.ping) : '--') + ' MS';
export const sitzung = () => dauer((Date.now() - W.start) / 1000);
export const paket = () => String(W.folge % 1000000).padStart(6, '0');
// Zustand einer Anlage für die kleinen Anlagenlisten: [Wort, Stufe 0 bis 2, eingeschaltet]
export const anlagenStand = (k, lampe) => { const st = lampe ? W.leuchten[lampe] || 0 : 0, ein = W.anlagen[k]; return [st === 2 ? G('Störung') : st === 1 ? G('Hinweis') : ein === null ? '--' : G(ein ? 'Ein' : 'Aus'), st, ein]; };
export const anlagenEin = () => ANLAGEN.filter(([k]) => W.anlagen[k]).length;
const ROTSTUFEN = ['#5a140c', '#8f1f12', '#c22a18', '#ff4332', '#ff6a55'];

export class Typ extends Geraet {
  constructor(engine, kennung, titel) {
    super(engine); this.kennung = kennung; this.titel = titel; this.V = leerV();
    this.bannerInfo = null; this.todAn = false; this.rotAn = false; this.todLinie = null; this.todMass = { w: 500, h: 96 }; this.halt = {}; this.felder = [];
  }
  rufe(was, k) { if (this.auf) this.auf(was, k); }
  // Ist die berührbare Stelle gerade gedrückt? (Jedes Gerät weiß, auf welcher Röhre seine Stellen liegen.)
  gedrueckt(id) { for (const r of this.roehren) { const f = r.flaechen.find(q => q.id === id); if (f) return !!f.gedrueckt; } return false; }

  /* Berührbare Stellen einer Liste auf der Röhre r anlegen (Gruppe 'liste'): Zeilen oder Kacheln und die zwei Felder zum Blättern.
     Die Stellen liegen fest. Welche Zeile dort gerade steht, weiß die Regie. */
  listenStellen(r, R, P) {
    r.leereFlaechen('liste'); this.felder = [];
    const def = this.V.def; if (!def || def.g !== 'liste') return;
    this.felder = listenFelder(def, R, P);
    for (const f of this.felder) r.flaeche('feld-' + f.id, f.x, f.y, f.w, f.h, () => this.rufe('feld', f.id), 'liste');
  }
  // Grafik des Blatts in das Feld R malen. eigen: {flug, quantum} sind die Bilder, die jedes Gerät auf seine Art zeichnet.
  maleGrafik(c, Z, R, P, t, eigen) {
    const V = this.V, def = V.def, info = ruhebild(def, W);
    const k = { c, Z, R, P, W, t: RUHIG.matches ? 0 : t, blink: RUHIG.matches || (t % 1) < 0.5, def, S: V.zu, L: V.L, typ: this.kennung, ruhig: RUHIG.matches, schiffFest: !!this.schiffFest, fl: id => this.gedrueckt('feld-' + id) };
    if (info) { ruhe(k, info); return false; }
    if (eigen && eigen[def.g]) { eigen[def.g](k); return true; }
    (GRAFIK[def.g] || GRAFIK.liste)(k); return true;
  }
  /* Sprungtunnel im Bahnbild: Er erscheint erst, wenn der Sprung kommt (der Antrieb richtet aus oder springt), fährt dann von der Mitte
     her auf und fällt nach dem Sprung wieder zusammen. Liefert, wie weit er offen ist (0 = kein Tunnel, 1 = ganz).
     Mit „Bewegung reduzieren“ steht er sofort da oder ist sofort weg. */
  tunnelBis(t) {
    const zs = W.sprung.zs, an = zs === 'ALIGNING' || zs === 'TRAVELING', fest = RUHIG.matches || !!window.SCHNELL;
    if (an !== this.tunnelAn) { this.tunnelSeit = this.tunnelAn === undefined && !an ? -9 : t; this.tunnelAn = an; }
    if (t < this.tunnelSeit) this.tunnelSeit = -9; // die Uhr des Geräts wurde zurückgestellt
    const d = t - this.tunnelSeit;
    return an ? (fest ? 1 : klemme(d / 0.9, 0, 1)) : (fest ? 0 : 1 - klemme(d / 0.45, 0, 1));
  }
  // Warnbanner mit Schraffur: P nennt die Farben, f die Schrift der zweiten Zeile
  maleBannerIn(Z, c, x, y, w, h, P, blink, zeile) {
    const I = this.bannerInfo; if (!I) return;
    const farbe = I.art === 'rot' ? P.rot : P.warn, tinte = I.art === 'rot' ? P.rotTinte : P.warnTinte, th = Math.round(h * 0.34), titel = I.titel.toUpperCase(), ts = { f: 'film', px: Math.min(14, th * 0.6), sperr: 3 };
    // Die Schraffur an den Seiten weicht einem langen Titel: Dunkle Schrift auf leuchtendem Feld braucht Luft zwischen den Buchstaben, sonst überstrahlt sie
    const rand = klemme((w - Z.breite(titel, ts) - 40) / 2, 14, Math.min(56, w * 0.11));
    c.fillStyle = '#000'; c.fillRect(x - 4, y - 4, w + 8, h + 8);
    Z.beschneide(x, y, w, h, () => { c.strokeStyle = farbe; c.lineWidth = 8; c.setLineDash([]); c.globalAlpha = I.art === 'rot' && !blink ? 0.45 : 1; for (let i = -h; i < w + h; i += 22) { c.beginPath(); c.moveTo(x + i, y + h + 4); c.lineTo(x + i + h + 8, y - 4); c.stroke(); } c.globalAlpha = 1; });
    c.fillStyle = '#000'; c.fillRect(x + rand, y + 6, w - 2 * rand, h - 12);
    Z.kasten(x, y, w, h, farbe, 2);
    Z.invers(x + rand + 6, y + 11, w - 2 * rand - 12, th, titel, { ...ts, flaeche: farbe, tinte, aus: 'm', fett: 0.7 });
    // Der Hinweis darunter bricht in zwei Zeilen um, statt unlesbar klein zu werden
    const mw = w - 2 * rand - 16, text = I.text.toUpperCase(), satz = text.indexOf('. '), saetze = satz > 0 ? [text.slice(0, satz + 1), text.slice(satz + 2)] : null;
    const zl = Z.breite(text, zeile) <= mw * 1.08 ? [text] : saetze && saetze.every(z => Z.breite(z, zeile) <= mw) ? saetze : umbruch(Z, text, mw, zeile, 2), zh = (zeile.px || 10.5) + 2, my = y + 11 + th + (h - 22 - th) / 2 + 4.5;
    zl.forEach((z, i) => Z.text(x + w / 2, my + (i - (zl.length - 1) / 2) * zh, z, { ...zeile, farbe, aus: 'm', max: mw }));
  }
  // Schmale Warnzeile für eine Warnung, die lange stehen kann (Rakete erfasst uns): Sie verdeckt keine Grafik
  maleStreifenIn(Z, c, x, y, w, h, P, zeile) {
    const I = this.bannerInfo; if (!I) return;
    const farbe = I.art === 'rot' ? P.rot : P.warn, tinte = I.art === 'rot' ? P.rotTinte : P.warnTinte, ts = { f: 'film', px: Math.min(11, h * 0.6), sperr: 2 }, sw = Math.round(h * 1.5);
    const tb = Math.min(w * 0.46, Z.breite(I.titel.toUpperCase(), ts) + 22);
    c.fillStyle = '#000'; c.fillRect(x, y, w, h);
    Z.beschneide(x, y, sw, h, () => { c.strokeStyle = farbe; c.lineWidth = Math.max(3, h * 0.28); c.setLineDash([]); for (let i = -h; i < sw + h; i += Math.max(8, h * 0.62)) { c.beginPath(); c.moveTo(x + i, y + h + 2); c.lineTo(x + i + h + 4, y - 2); c.stroke(); } });
    Z.invers(x + sw + 4, y, tb, h, I.titel.toUpperCase(), { ...ts, flaeche: farbe, tinte, aus: 'm' });
    Z.text(x + sw + tb + 14, y + h / 2 + (zeile.px || 10.5) * 0.36, I.text.toUpperCase(), { ...zeile, farbe, max: w - sw - tb - 20 });
  }
  // Todesbild: die Herzlinie wird flach und erlischt
  maleTodIn(Z, c, x, y, w, h, P) {
    const L = this.todLinie, flach = L && L.staerke === 0;
    c.fillStyle = '#000'; c.fillRect(x - 6, y - 6, w + 12, h + 12);
    Z.kasten(x, y, w, h, P.rot, 2); Z.kasten(x + 5, y + 5, w - 10, h - 10, '#8f1f12', 1);
    Z.invers(x + 5, y + 5, w - 10, 22, G('Lebenszeichen'), { flaeche: P.rot, tinte: P.rotTinte, f: 'film', px: 12, sperr: 4, aus: 'm' });
    if (L) L.zeichne(c, x + (w - L.w) / 2, y + 44, ROTSTUFEN, 2.2);
    Z.text(x + w / 2, y + h - 22, G(flach ? 'Signal verloren' : 'Puls fällt'), { f: 'film', px: 13, farbe: P.rot, aus: 'm', sperr: 5, max: w - 190 });
    Z.text(x + 20, y + h - 22, G('Puls'), { px: 10, farbe: '#c22a18', sperr: 1.4 }); Z.text(x + w - 20, y + h - 20, flach ? '000' : String(Math.round(40 * (L ? L.staerke : 0))).padStart(3, '0'), { px: 18, farbe: P.rot, aus: 'r' });
  }
  herzFarben(P) { return W.pilot.tot ? ROTSTUFEN : [P.dunkel, P.matt, P.mittel, P.klar, P.hell]; }
  // Gehaltene berührbare Stelle: zählt die Zeit und löst nach ms aus. Gibt den Anteil 0..1 zurück.
  halte(dt, flaeche, id, ms, aus) {
    if (flaeche && flaeche.gedrueckt && ms > 0) { const v = (this.halt[id] || 0) + dt * 1000; if (v >= ms) { flaeche.gedrueckt = false; this.halt[id] = 0; aus(); return 0; } this.halt[id] = v; return v / ms; }
    if (this.halt[id]) this.halt[id] = 0; return 0;
  }
  // Rotalarm, Puls und Laufschrift: je Bild
  takte(t, dt) {
    this.schritt(dt, t);
    // Rotalarm: Das rote Bild pulsiert einmal je Sekunde. Beim Tod steht das Rot still: Dort bricht schon die Helligkeit bis zu zweimal
    // je Sekunde ein, und beides zusammen wären zu viele Wechsel (siehe flackerTief in kern/roehre.js).
    const rz = this.rotAn ? ((t % 1) < 0.5 || this.todAn || RUHIG.matches ? 1 : 0.72) : 0; for (const r of this.roehren) r.rot += (rz - r.rot) * Math.min(1, dt * 14);
    // Bei „Bewegung reduzieren“ wandert die Herzlinie nicht: Sie steht als ein Durchgang da
    const still = RUHIG.matches, H = this.herz;
    if (H) { H.bpm = zahl(W.pilot.puls) && W.pilot.puls > 0 ? W.pilot.puls : 72; H.staerke = H.tot ? H.staerke : zahl(W.pilot.puls) ? 1 : 0.02; const stand = H.tot ? 'tot' : Math.round(H.bpm / 5) + '/' + H.staerke; if (!still) H.schritt(dt); else if (this.herzStand !== stand) { this.herzStand = stand; H.vorlauf(H.durchgang * (H.tot ? 2 : 1)); } }
    if (!still) this.herzStand = '';
    if (this.todLinie && !still) this.todLinie.schritt(dt);
    if (this.fs) this.fs.schritt(dt);
  }

  // ---- Schnittstelle der Regie
  // Das Blatt hat gewechselt: Die Schnellbefehle bedeuten jetzt etwas anderes. Eine Taste, die gerade gedrückt ist, löst nichts mehr aus.
  zeige() { for (const T of this.tasten || []) if (T && T.kappe) { T.gedrueckt = false; T.halt = 0; } }
  wert() {}
  // klein: Die Warnung kann lange stehen und erscheint darum als schmale Zeile statt als Banner über der Grafik
  banner(an, titel, text, art, klein) { this.bannerInfo = an ? { titel, text, art, klein: !!klein } : null; }
  rot(an) { this.rotAn = an; }
  tod(an) {
    this.todAn = an;
    if (an) { this.todLinie = new Herzlinie({ w: this.todMass.w, h: this.todMass.h, bpm: 118 }); this.todLinie.vorlauf(3.4); this.todLinie.sterbe(); if (RUHIG.matches) this.todLinie.vorlauf(4); if (this.herz) this.herz.sterbe(); } // ohne Bewegung steht die Linie gleich flach da
    else { this.todLinie = null; if (this.herz) this.herz.lebe(); }
  }
  wechselRoehren() { return this.roehren; }
}
