/* Regie der Version 2. Sie hält den Stand der Anzeige (V) aktuell, den das Gerät nur noch malt, und führt die Abläufe:
   Einschalten, neuer Auftrag als Laufschrift, Warnungen, Raketenalarm, abgebrochener Quantensprung, Tod und Neustart.
   Dieselben Regeln wie in den anderen Ansichten: Die Automatik folgt dem Spiel erst nach drei gleichen Paketen, Hinweise
   zeigen nur an, und ans Spiel geht ausschließlich, was der Spieler selbst antippt (eine Aktion je Tipp, gefährliche nur
   nach Halten). Wartezeiten der Abläufe laufen auf der Uhr der Engine. */
import { RUHIG, GUETE, AUFL, klemme } from './kern/engine.js';
import { G, GF, U, UF, zahl, zwei, dauer, sauber, strecke, n0 } from './kern/zeichner.js';
import { W, leite, leere, en, statusMarke, STATUS_TEXT, QT_WORT, DATEN } from './daten/modell.js';
import { DEMO, DEMO_GLOG } from './daten/demo.js';
import { REITER, MODUS_AKT, blaetterVon, blattName, sitzText } from './blatt/blaetter.js';
import { ruhebild, listenZeile } from './blatt/grafik.js';
import { TON } from './ton.js';
import { auftritt, ruhe, zufallAus, RUHE_NACH_MELDUNG, RUHE_BIS } from './kulisse.js';
import { schema } from './farben.js';

// Antworten des Programms auf eine Aktion. Wie in den anderen Ansichten, nur spricht hier das Gerät: Wo dort „das Spiel“ ablehnt
// oder sperrt, ist es hier das System. Der Verweis auf die Spieloption bleibt, dort muss man im Spiel selbst etwas einstellen.
const AKT_TEXT = { ok: 'Gesendet', disabled: 'Aktionen sind ausgeschaltet (Optionen oder Spieloption „Game Telemetry Actions“)', blocked: 'Diese Aktion ist gesperrt', confirm_required: 'Zum Bestätigen halten',
  unknown_action: 'Das System bietet diese Aktion nicht an', map_inactive: 'Gerade nicht möglich (falscher Sitz oder Modus)', rate_limited: 'Zu schnell hintereinander', failed: 'Das System hat die Aktion abgelehnt',
  hold_not_allowed: 'Halten ist hier nicht erlaubt', filtered: 'Vom System gesperrt', rpc_error: 'Keine Verbindung zum System' };
const EREIGNIS = { ACTOR_SPAWN: 'Im Universum erschienen', ACTOR_DEAD: 'Gestorben', ACTOR_ENTER_SEAT: 'Platz genommen', ACTOR_LEAVE_SEAT: 'Sitz verlassen', ACTOR_RESPAWN: 'Neu erschienen', ACTOR_DOWNED: 'Kampfunfähig' };
// Bauteile, deren Störung einen Banner auslöst (Radar, Nähe, Treffer und Rakete haben eigene Regeln)
const BAUTEILE = [['pwr', () => LX('Energie', 'Power')], ['wpn', () => U('Waffen')], ['thr', () => U('Triebwerke')], ['shld', () => U('Schildgeneratoren')], ['cool', () => U('Kühlung')], ['qdrv', () => U('Quantum-Antrieb')]];
const VORGABE = { seite: 'auto', guete: 'auto', gueteMerk: '', aufl: 'auto', glatt: false, ton: false, ruhig: false, tabAkt: false, sperre: false, pw: true, qab: true, navh: true, behoben: true, reise: true, ruck: true, kulisse: true, farbe: 'tuerkis',
  krissel: 'voll', puls: true, bildrate: 30, abwehr: true, wartung: 'zone', schaden: 'voll' };
// Krisseln des Bildschirms in drei Stufen: Stärke von Rauschen und Korn. Nur „voll“ flimmert auch in der Helligkeit (kern/roehre.js, leuchte).
const KRISSEL = { voll: 1, halb: 0.4, aus: 0 };
const BILDRATEN = [30, 20, 15];
const DATUM_F = new Intl.DateTimeFormat(typeof LOC === 'string' ? LOC : 'de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const gross = s => sauber(s).toUpperCase();
const punkt = s => /[.!?…]$/.test(s) ? s : s + '.';
const reiterName = id => (REITER.find(r => r[0] === id) || REITER[1])[1];

export class Regie {
  constructor(engine, Typ) {
    this.e = engine;
    this.E = PROF.d.t79 = Object.assign({}, VORGABE, PROF.d.t79 && typeof PROF.d.t79 === 'object' ? PROF.d.t79 : {});
    if (!REITER.some(r => r[0] === this.E.seite)) this.E.seite = 'auto';
    this.akte = new Set(); this.sitzung = { flug: 0, spruenge: 0, vmax: 0, tode: 0 };
    this.autoSeite = 'flug'; this.autoWill = ''; this.autoZahl = 0; this.blattWahl = {}; this.zu = {};
    this.wecker = []; this.lauf = 0; this.bereit = false; this.bildAn = false; this.totLauf = false; this.tot = false; this.todSeit = 0; this.paketNeu = false;
    this.letzt = -1; this.defSig = ''; this.listSig = ''; this.listAlt = 0; this.tafelSig = ''; this.tafelAlt = 0; this.bannerSig = ''; this.paketZeit = 0;
    this.merk = { fz: false, klasse: '', gelandet: null, zs: '', misl: 0, energie: '', rumpf: null, leuchten: {}, auftrag: '', status: '', wartung: false };
    this.neu = ''; this.ruhe = {}; this.zeitBanner = null; this.sprungBanner = null; this.meldung = null; this.demoFest = ''; this.demoUhr = 0; this.demoLebt = 0;
    this.verbinde = null; this.menue = null; // setzt das Startprogramm
    this.ctx = { S: null, sitzung: this.sitzung, blaettere: d => this.blaettere(d), seitenText: () => { const z = this.ctx.S || {}; return ((z.ab | 0) + 1) + '/' + (z.seiten || 1); } };
    RUHIG.aus = !!this.E.ruhig; TON.schalte(!!this.E.ton); document.body.classList.toggle('locked', !!this.E.sperre);
    const R = this.akt = new Typ(engine); this.V = R.V; R.auf = (was, k) => this.vomGeraet(was, k);
    this.E.farbe = schema(this.E.farbe).id; if (R.setzeFarbe) R.setzeFarbe(this.E.farbe);   // ein unbekanntes Schema im Profil fällt auf die Vorgabe zurück
    this.setzeBild();
    if (R.fs) R.fs.wort = (ab, dauer) => TON.wort(ab, dauer);
    // Kulisse: In den Prüfwerkzeugen (window.PROBE) schweigt sie, damit jedes Bild wiederholbar bleibt. PROBE.kulisse = Saat schaltet sie dort mit festem Zufall ein.
    const probe = window.PROBE, saat = probe && probe.kulisse;
    this.kul = { an: !probe || saat != null, zufall: saat != null ? zufallAus(+saat) : Math.random, ab: 0, ende: 0, luecke: 0, zusatz: 0, zuletzt: [] };
    this.setzeGuete();
    this.stand();
  }

  /* ---------------------------------------------------------------- Uhr der Abläufe */
  takt(t, dt) {
    if (this.wecker.length) { const f = this.wecker.filter(w => w.t <= t); if (f.length) { this.wecker = this.wecker.filter(w => w.t > t); for (const w of f) w.r(); } }
    if (this.demoLebt && t >= this.demoLebt) { this.demoLebt = 0; DEMO.lebe(); }
    /* Stand der Anzeige: gleich im ersten Bild nach einem Datenpaket, sonst zehnmal je Sekunde. Nach einem Paket prüft das Gerät im
       selben Bild alle Fenster. So ändert ein Paket alles, was es ändert, in einem einzigen Bild, und die Bilder bis zum nächsten
       Paket können ruhen (kern/engine.js, „Ruhe“). Vorher kam die Grafik des Blatts im Bild nach dem Paket und der Rest der
       Fenster bis zu zwei Zehntelsekunden später. */
    const paket = this.paketNeu; this.paketNeu = false;
    if (paket || t - this.letzt >= 0.1 || t < this.letzt || window.FILM) { this.letzt = t; this.stand(); if (paket) this.akt.datenNeu = true; }
    this.kulisse(t);
    this.akt.bild(t, dt);
  }
  /* Kulisse: erfundene Systemzeilen in der Laufschrift (kulisse.js), nur als Stimmung. Sie schreibt, solange das Gerät läuft
     und nichts Echtes zu melden ist: nicht beim Einschalten, nicht im Tod, nicht unter einem Banner, nicht mit „Bewegung
     reduzieren“ und nicht, wenn der Schalter in den Optionen aus ist. Sie schreibt etwa einmal je Minute, und nach jeder echten
     Meldung bleibt sie mindestens eine Weile still. K.ab: ab wann sie wieder darf, K.ende: wann sie zuletzt schrieb. */
  kulisse(t) {
    const K = this.kul, fs = this.akt.fs; if (!K.an || !fs) return;
    if (this.E.kulisse === false || !this.bereit || this.totLauf || this.tot || RUHIG.matches) { fs.raeumeNeben(); K.ab = 0; K.ende = 0; return; }
    if (this.akt.bannerInfo) fs.raeumeNeben();                              // unter einem Banner stehen nur echte Zeilen
    if (fs.beschaeftigt || this.akt.bannerInfo) { K.ab = this.kulisseNach(t); return; }
    if (fs.schreibt) { K.ende = t; K.ab = t + K.luecke; return; }           // die Ruhe zählt ab dem Ende des Auftritts
    if (!K.ab || K.ab - t > RUHE_BIS + 30 || K.ende > t) { K.ab = t + 5 + K.zufall() * 4; K.ende = 0; }   // frisch eingeschaltet (oder die Uhr wurde zurückgestellt)
    if (t < K.ab) return;
    K.luecke = ruhe(K.zufall); K.zusatz = K.zufall() * 5; K.ab = t + K.luecke; K.ende = t;
    fs.schreibeNeben(auftritt(K.zufall, LX(false, true), K.zuletzt, W.ok && !W.zuFuss).map(z => ({ ...z, t: gross(z.t) })));
  }
  // Ab wann die Kulisse nach einer echten Meldung wieder schreiben darf: nach der Ruhe, aber nie früher als eine Minute nach ihrer letzten Zeile
  kulisseNach(t) { const K = this.kul; return Math.max(t + RUHE_NACH_MELDUNG + K.zusatz, K.ende ? K.ende + K.luecke : 0); }
  warte(sek) { if (window.SCHNELL) sek = Math.min(sek, 0.03); return new Promise(r => this.wecker.push({ t: this.e.zeit + sek, r })); }
  // Uhr der Anzeige in Millisekunden: Sie läuft nur, solange das Bild läuft. Banner und Meldungen stehen so lange, wie man sie sehen kann.
  uhr() { return this.e.zeit * 1000; }

  /* ---------------------------------------------------------------- Einstellungen */
  merke() { PROF.save(); }
  // Güte und Auflösung. Die Auflösung ist eine eigene Wahl: „Automatisch“ folgt dem Bildschirm bis zur Grenze der Gütestufe,
  // eine feste Angabe (Full HD, WQHD, 4K) gilt als Obergrenze, gleich welche Stufe läuft.
  setzeGuete() {
    const e = this.e, E = this.E, auto = !GUETE[E.guete];
    if (!AUFL[E.aufl]) E.aufl = 'auto'; e.aufl = E.aufl; e.glatt = !!E.glatt;   // Kantenglättung des Gehäuses: ab Werk aus
    e.setzeGuete(auto ? (GUETE[E.gueteMerk] ? E.gueteMerk : 'hoch') : E.guete);
    // Automatik: Läuft das Bild einige Sekunden lang zu langsam, stellt sich die Grafik eine Stufe sparsamer und merkt sich das
    e.selbstSparen = auto ? () => { const n = e.guete === 'hoch' ? 'mittel' : e.guete === 'mittel' ? 'sparsam' : ''; if (!n) return; e.setzeGuete(n); E.gueteMerk = n; this.merke(); this.kurz(U('Grafik sparsamer gestellt')); } : null;
  }
  // Was das Profil zu Krisseln, Bildrate und Nachfrage sagt. Unbekanntes fällt auf die Vorgabe zurück.
  krissel() { return typeof KRISSEL[this.E.krissel] === 'number' ? this.E.krissel : 'voll'; }
  bildrate() { return BILDRATEN.includes(+this.E.bildrate) ? +this.E.bildrate : 30; }
  wartung() { const w = this.E.wartung; return w === 'immer' || w === 'aus' ? w : 'zone'; }
  // Bildrate und Krisseln gehen an die Engine, die Puls-Animation (Herzlinie) an das Gerät
  setzeBild() { const e = this.e; e.fps = this.bildrate(); e.setzeKrissel(KRISSEL[this.krissel()]); if (this.akt.setzeHerz) this.akt.setzeHerz(this.E.puls !== false); }
  setze(o) { // aus den Optionen
    const E = this.E; Object.assign(E, o);
    if ('guete' in o || 'aufl' in o || 'glatt' in o) { if (o.guete === 'auto') E.gueteMerk = ''; this.setzeGuete(); }
    if ('krissel' in o || 'bildrate' in o || 'puls' in o) this.setzeBild();
    if ('ruhig' in o) RUHIG.aus = !!E.ruhig;
    if ('ton' in o) { TON.schalte(!!E.ton); E.ton = TON.an; if (TON.an) TON.probe(); }
    if ('sperre' in o) document.body.classList.toggle('locked', !!E.sperre);
    if ('farbe' in o) { E.farbe = schema(E.farbe).id; if (this.akt.setzeFarbe) this.akt.setzeFarbe(E.farbe); }
    this.merke(); this.stand();
  }

  /* ---------------------------------------------------------------- Meldungen */
  // Laufschrift: ein Text oder Zeilen {t, k: 'rot' | 'warn' | 'hell', u: unterstrichen, halt: Pause in ms}
  melde(zeilen, art) {
    const fs = this.akt.fs; if (!fs) return Promise.resolve();
    fs.raeumeNeben(); // eine echte Meldung räumt die Kulisse weg …
    this.kul.ab = this.kulisseNach(this.e.zeit); // … und danach schweigt sie eine Weile, auch wenn die Meldung schon in einem Bild fertig geschrieben ist
    if (fs.rest.length > 10) fs.rest.splice(0, fs.rest.length - 4); // Rückstau: ältere, noch nicht geschriebene Zeilen entfallen
    return fs.schreibe((Array.isArray(zeilen) ? zeilen : [zeilen]).map(x => typeof x === 'string' ? { t: x, k: art || '' } : x).map(x => ({ ...x, t: gross(x.t) })));
  }
  // Kurze Rückmeldung in der Meldezeile des Geräts (vier Sekunden)
  kurz(text, art) { this.meldung = { t: gross(text), art: art || '', bis: this.uhr() + 4000 }; }
  // art: 'rot', 'warn' oder 'gut' (Entwarnung, in der Farbe des Schemas). klein: schmale Zeile statt Banner über der Grafik
  banner(titel, text, art, ms, klein) { this.zeitBanner = { titel, text, art, klein: !!klein, bis: this.uhr() + ms }; }
  stoere(staerke, sek) { if (!RUHIG.matches) for (const r of this.akt.roehren) r.stoerung(staerke, sek); }

  /* ---------------------------------------------------------------- Daten vom Programm */
  kann(a) { return W.demo || this.akte.has(a); }
  aktionen(j) { this.akte = new Set((j.list || []).map(x => x[0])); }
  glog(j) { if (!W.demo) W.glog = j; }
  status(s) {
    const vor = W.status; W.status = s.state; W.detail = s.detail || '';
    if (s.state === 'demo') { this.demo(true); return; }
    if (W.demo) return;
    if (s.state !== 'connected') this.ohneDaten();
    if (s.state !== vor && this.bereit && !this.totLauf) this.statusZeilen();
  }
  weg() { // das Programm ist nicht erreichbar
    if (W.demo || W.status === 'bridge_offline') return;
    W.status = 'bridge_offline'; this.ohneDaten(); if (this.bereit && !this.totLauf) this.statusZeilen();
  }
  ohneDaten() { if (W.ok) leere(); this.tot = false; W.pilot.tot = false; QWARN.leer(); WARTUNG.leer(); this.merk.wartung = false; this.paketZeit = 0; }
  statusZeilen() {
    const st = W.demo ? 'demo' : W.status, x = STATUS_TEXT[st] || [st, W.detail], gut = st === 'connected' || st === 'demo';
    if (!gut) TON.hinweis();
    return this.melde([{ t: U(x[0]), u: true, k: gut ? 'hell' : 'warn', halt: 200 }, { t: U(x[1]), k: gut ? '' : 'warn', halt: 260 }]);
  }
  ereignisse(e) {
    for (const k of e.k || []) {
      FLUG.ereignis(k, W.demo);   // Flugschreiber: Tod, Sitz, Erscheinen kommen in seine Ereignisliste
      if (k === 'ACTOR_DEAD') { this.setzeTot(true); continue; }
      if (k === 'ACTOR_RESPAWN' || k === 'ACTOR_SPAWN') this.setzeTot(false);
      if (this.bereit && !this.totLauf) this.melde(U(EREIGNIS[k] || k), k === 'ACTOR_DOWNED' ? 'rot' : '');
    }
  }
  // Ein Datenpaket des Spiels (oder der Demo)
  paket(f) {
    this.paketNeu = true;   // das nächste Bild bildet den Stand der Anzeige neu (takt)
    const sp = en(f.game && f.game.state);
    if (!W.demo && (sp === 'FRONT_END' || sp === 'LOADING')) { this.ohneDaten(); W.spiel = sp; return; } // Hauptmenü, Ladebildschirm
    this.reise = REISE.neu(f);   // Sprungtunnel und Sternsystem (Regel im gemeinsamen Teil der Seite): vor leite, das G-Last und Antrieb danach richtet
    leite(f);
    if (this.E.pw === false) W.energie = '';
    this.spur(f);
  }

  // Was sich von Paket zu Paket ändert: Sitzung, Automatik, Tod und die Ereignisse für Laufschrift und Banner
  spur(f) {
    const M = this.merk, E = this.E, S = this.sitzung, jetzt = performance.now(), fz = !W.zuFuss, Q = W.sprung;
    const dt = this.paketZeit ? Math.min(1, (jetzt - this.paketZeit) / 1000) : 0; this.paketZeit = jetzt;
    // Automatik: Die Anzeige folgt dem Spiel erst, wenn es dreimal hintereinander dasselbe meldet
    if (W.auto !== this.autoWill) { this.autoWill = W.auto; this.autoZahl = 0; } else if (++this.autoZahl >= 2) this.autoSeite = this.autoWill;
    // Sitzung
    if (fz) { if (zahl(W.tempo) && Q.zs !== 'TRAVELING' && W.tempo > S.vmax) S.vmax = W.tempo; if (!W.gelandet) S.flug += dt; }
    const sprung = fz && Q.zs === 'TRAVELING' && M.zs !== 'TRAVELING'; if (sprung) S.spruenge++;
    // Tod: Gesundheit null oder das Ereignis des Spiels. Leben erst wieder, wenn drei Sekunden lang Gesundheit gemeldet wird.
    const ges = W.pilot.gesund;
    if (ges === 0) this.setzeTot(true); else if (zahl(ges) && this.tot && jetzt - this.todSeit > 3000) this.setzeTot(false);
    W.pilot.tot = this.tot || this.totLauf;
    // Abgebrochener Quantensprung und NAV-Hinweis (die Regel steht im gemeinsamen Teil der Seite)
    const w = QWARN.neu(f, W.sd, { ab: E.qab !== false, nav: E.navh !== false }), still = !this.bereit || this.totLauf;
    FLUG.neu(f, W.demo);   // Flugschreiber (ui/flugschreiber.js): nach LEUCHTEN (leite) und QWARN, die er liest
    const wt = WARTUNG.neu(f, W.sd, this.wartung());   // Nachfrage nach der Landung (die Regel steht im gemeinsamen Teil der Seite)
    const vf = VORFLUG.neu(f, W.sd);                   // Vorflugcheck: das Schiff hebt mit einer roten Zeile ab (Regel ebenda)
    if (fz && W.klasse !== M.klasse) { M.klasse = W.klasse; M.leuchten = {}; M.gelandet = null; M.rumpf = null; M.misl = W.leuchten.misl; M.radar = W.leuchten.radr; for (const [k] of BAUTEILE) M.leuchten[k] = W.leuchten[k]; }
    if (!still) {
      if (w.ab) {
        const x = QWARN.bannerText(strecke); this.sprungBanner = { titel: U(x[0]), text: x[1], art: 'rot', bis: this.uhr() + QWARN.DAUER };
        TON.abbruch(); this.stoere(1, 0.5); this.melde([{ t: U(x[0]), u: true, k: 'rot', halt: 200 }, { t: x[1], k: 'rot' }]);
      }
      if (w.nav && fz) { const x = QWARN.navText(); if (x) { TON.hinweis(); this.melde([{ t: U(x[0]), u: true, k: 'warn', halt: 200 }, { t: x[1], k: 'warn' }]); } }
      // Reise zwischen zwei Sternsystemen: Die Ankunft ist ein Banner in der Farbe des Schemas, Einflug und Fehlschlag stehen schmal da
      const re = this.reise; this.reise = null;
      if (re && E.reise !== false) {
        const [kopf, text] = REISE.text(re), titel = kopf.replace('→', '>'), an = re.art === 'an', ab = re.art === 'ab', zb = this.zeitBanner;
        if (ab) TON.hinweis(); else TON.druck(true);
        if (!zb || zb.art !== 'rot' || this.uhr() >= zb.bis) this.banner(titel, text + '.', ab ? 'warn' : 'gut', an ? 6500 : 4500, !an);
        this.melde([{ t: an ? UF('Sternsystem gewechselt: {0}', titel) : titel, u: true, k: ab ? 'warn' : 'hell', halt: 200 }, { t: an && re.dauer === null ? '' : an ? UF('Dauer im Sprungtunnel: {0}', REISE.zeit(re.dauer)) + '.' : text + '.', k: ab ? 'warn' : '' }].filter(z => z.t));
      }
      if (!fz) ENTWARNUNG.leer();
      else {
        if (M.fz && M.gelandet !== null && W.gelandet !== M.gelandet) this.melde(U(W.gelandet ? 'Gelandet' : 'Abgehoben') + '.');
        // Vorflugcheck offen: Banner und Laufschrift nennen die roten Zeilen, einmal beim Abheben
        if (vf) { const titel = U('Vorflugcheck offen'); TON.hinweis(); this.banner(titel, VORFLUG.kurz(vf.zeilen) + '.', 'warn', 7000); this.melde([{ t: titel, u: true, k: 'warn', halt: 200 }, ...vf.zeilen.map(x => ({ t: U(x.n) + ' ' + U(x.w), k: 'rot', halt: 120 }))]); }
        if (sprung) this.melde((Q.ziel ? UF('Quantensprung nach {0}', Q.ziel) : U('Quantensprung')) + '.', 'hell');
        // Rakete. Mit dem Abwehrhinweis (Optionen) folgt, was zu tun ist: höchstens alle 20 Sekunden, auch wenn die Warnung öfter wechselt.
        const ms = W.leuchten.misl;
        if (ms !== M.misl) {
          const rat = ms && E.abwehr !== false && jetzt > (this.ruhe.abwehr || 0) ? ABWEHR.rat(ms, this.abwehrBestand()).map(t => ({ t: U(t), k: ms === 2 ? 'rot' : 'warn', halt: 160 })) : [];
          if (rat.length) this.ruhe.abwehr = jetzt + 20000;
          if (ms === 2) { TON.alarm(); this.stoere(0.9, 0.4); this.melde([{ t: U('Raketenwarnung'), u: true, k: 'rot', halt: rat.length ? 200 : 0 }, ...rat]); }
          else if (ms === 1) { TON.hinweis(); this.melde([{ t: U('Rakete erfasst uns') + '.', k: 'warn', halt: rat.length ? 200 : 0 }, ...rat]); }
          else if (M.misl) this.melde(U('Keine Bedrohung') + '.');
        }
        // Ein fremdes Radar erfasst uns: ein Hinweis, höchstens alle 20 Sekunden
        if (W.leuchten.radr && !M.radar && jetzt > (this.ruhe.radr || 0)) { this.ruhe.radr = jetzt + 20000; TON.hinweis(); this.melde(U('Radar erfasst uns') + '.', 'warn'); }
        /* Eine gemeldete Störung ist vorbei (Regel: ENTWARNUNG im gemeinsamen Teil der Seite): eine schmale Zeile unter der Grafik und die
           Laufschrift, beides in der Farbe des Schemas. Sie löst den Banner der behobenen Störung ab, aber keinen anderen. Danach darf
           dieselbe Anlage sofort wieder warnen. */
        const gut = ENTWARNUNG.neu(f.vehicle && f.vehicle.state);
        if (gut.length && E.behoben !== false) {
          for (const g of gut) this.ruhe[g.k] = 0;
          const namen = x => x.map(g => BAUTEILE.find(b => b[0] === g.k)[1]()).join(', '), gelb = gut.filter(g => g.gelb), zb = this.zeitBanner;
          const viele = gut.length > 3 ? namen(gut.slice(0, 2)) + ', +' + (gut.length - 2) : '';   // die schmale Zeile nennt höchstens drei Namen
          const titel = UF('Störung behoben: {0}', namen(gut)), text = gelb.length ? UF('Ein Hinweis bleibt: {0}', namen(gelb)) + '.' : U('Das Bordsystem meldet hier keine Störung mehr.');
          TON.druck(true); if (!zb || this.uhr() >= zb.bis || gut.some(g => g.k === zb.stoerung)) this.banner(viele ? UF('Störung behoben: {0}', viele) : titel, text, 'gut', 5200, true);
          this.melde([{ t: titel, u: true, k: 'hell', halt: 200 }, { t: text }]);
        }
        // Störung oder Hinweis an einem Bauteil: höchstens alle 20 Sekunden je Bauteil
        for (const [k, name] of BAUTEILE) {
          const st = W.leuchten[k], vor = M.leuchten[k] || 0; if (st === vor) continue;
          if (st > vor && jetzt > (this.ruhe[k] || 0)) {
            this.ruhe[k] = jetzt + 20000;
            if (st === 2) { const titel = UF('Störung: {0}', name()), text = U('Das Bordsystem meldet eine Störung an diesem Bauteil.'); TON.alarm(); this.stoere(0.7, 0.35); this.banner(titel, text, 'rot', 5200); this.zeitBanner.stoerung = k; ENTWARNUNG.melde(k); this.melde([{ t: titel, u: true, k: 'rot', halt: 200 }, { t: text, k: 'rot' }]); }
            else { TON.hinweis(); this.melde(UF('Hinweis: {0}', name()) + '.', 'warn'); }
          }
        }
        // Treffer am Rumpf: zwei Prozent Verlust in einem Paket lassen das Bild kurz zucken
        if (zahl(W.rumpf) && zahl(M.rumpf) && M.rumpf - W.rumpf >= 2 && E.ruck !== false) { this.stoere(0.8, 0.35); TON.klack(); }
      }
      // Energie-Warnung (Bergbau oder Bergung gewählt, Energie aus): einmal je Wechsel
      const eg = W.energie ? W.energie + W.op : '';
      if (eg !== M.energie && W.energie) {
        const art = W.energie === 'pp' ? 'rot' : 'warn', titel = U(ENERGIE.kopf[W.energie]), text = U(ENERGIE.txt[W.energie][ENERGIE.art(W.op)]);
        if (art === 'rot') TON.alarm(); else TON.hinweis();
        this.banner(titel, text, art, 6000); this.zeitBanner.energie = true; this.melde([{ t: titel, u: true, k: art, halt: 200 }, { t: text, k: art }]);
      }
      // Auftrag: ein neuer läuft als Laufschrift ein, ein Fortschritt kurz
      const a = W.auftrag, as = a.da ? a.id + '\n' + a.ziel + '\n' + a.erledigt : '';
      if (as !== M.auftrag) {
        const neu = !M.auftrag || M.auftrag.split('\n')[0] !== a.id, war = !!M.auftrag; M.auftrag = as;
        if (a.da) { if (neu) TON.auftrag(); else TON.hinweis(); if (this.akt.aufmerken) this.akt.aufmerken(); this.melde(this.auftragZeilen(neu ? 'neu' : 'stand')); }
        else if (war) this.melde(U('Kein Auftrag mehr verfolgt.'));
      }
    }
    /* Gelandet. Wartung? Das Gerät zeigt nur an, was fehlt: als Banner und in der Laufschrift, einmal je Landung und höchstens
       einmal je Minute. Gewartet wird im Spiel. */
    if (!wt.zeigen) M.wartung = false;
    else if (!M.wartung && !still) {
      M.wartung = true;
      if (jetzt > (this.ruhe.wartung || 0)) {
        this.ruhe.wartung = jetzt + 60000;
        const titel = U('Gelandet. Wartung?');
        TON.hinweis(); this.banner(titel, wt.bedarf.map(b => U(b[0])).join(', ') + '.', 'warn', 8000);
        this.melde([{ t: titel, u: true, k: 'warn', halt: 200 }, ...wt.bedarf.map(b => ({ t: U(b[0]) + ' ' + U(b[1]), k: b[2] === 'r' ? 'rot' : 'warn', halt: 120 })), { t: U('Fahrzeugwartung im mobiGlas, solange du im Pilotensitz bleibst.'), halt: 200 }]);
      }
    }
    if (!W.energie && this.zeitBanner && this.zeitBanner.energie) this.zeitBanner = null;
    M.fz = fz; M.gelandet = fz ? W.gelandet : null; M.zs = fz ? Q.zs : ''; M.misl = fz ? W.leuchten.misl : 0; M.radar = fz ? W.leuchten.radr : 0; M.rumpf = fz ? W.rumpf : null; M.energie = W.energie ? W.energie + W.op : '';
    for (const [k] of BAUTEILE) M.leuchten[k] = fz ? W.leuchten[k] : 0;
  }
  auftragZeilen(art) {
    const a = W.auftrag; if (!a.da) return [{ t: U('Kein Auftrag verfolgt.') }];
    const stand = UF('Ziele {0} von {1}.', a.erledigt, a.gesamt) + (zahl(a.rest) ? ' ' + U('Restzeit') + ' ' + dauer(a.rest) + '.' : '');
    if (art === 'stand') return [{ t: U('Auftrag aktualisiert'), u: true, k: 'hell', halt: 260 }, ...(a.ziel ? [{ t: punkt(a.ziel), halt: 240 }] : []), { t: stand, halt: 200 }];
    return [{ t: U(art === 'neu' ? 'Neuer Auftrag' : 'Auftrag'), u: true, k: 'hell', halt: 380 }, ...(a.geber ? [{ t: U('Auftraggeber') + ' ' + a.geber, halt: 220 }] : []), { t: punkt(a.titel || '--'), k: 'hell', halt: 420 },
      ...(a.ziel ? [{ t: punkt(a.ziel), halt: 300 }] : []), { t: stand, halt: 200 }];
  }

  /* ---------------------------------------------------------------- Demo */
  demo(an) {
    if (an === W.demo) return;
    W.demo = an; HD.setDemo(an); clearInterval(this.demoUhr); this.paketZeit = 0;
    if (an) {
      this.demoFest = ''; this.demoLebt = 0; DEMO.lebe(); DEMO.stelle(this.E.seite === 'auto' ? 'flug' : this.E.seite); W.glog = DEMO_GLOG;
      this.demoUhr = setInterval(() => { if (!document.hidden) this.paket(DEMO.paket()); }, 100); this.paket(DEMO.paket());
      if (this.bereit && !this.totLauf) this.statusZeilen();
    } else { W.glog = null; this.ohneDaten(); W.status = 'starting'; if (this.verbinde) this.verbinde(); }
    this.stand();
  }
  // Vorführen in der Demo (aus den Optionen): Tod, Raketenwarnung, Treffer, Schiff mit Interdiction
  demoZeige(was) {
    if (!W.demo) return;
    if (was === 'tod') { DEMO.sterbe(); this.demoLebt = this.e.zeit + 9; return; } // nach neun Sekunden meldet die Demo wieder Leben
    this.demoFest = was === 'inter' ? 'inter' : ''; this.E.seite = 'kampf'; this.blattWahl.kampf = was === 'inter' ? 'geraet' : GEFECHT.an() ? 'gefecht' : 'waffen';
    DEMO.szene = ''; DEMO.stelle(this.demoFest || 'kampf'); if (was === 'rakete') DEMO.t0 = Date.now() - 9000; // die Warnung beginnt gleich
    DEMO.reise = 0; if (was === 'reise') { this.demoFest = 'quantum'; this.E.seite = 'quantum'; DEMO.szene = ''; DEMO.stelle('quantum'); DEMO.reise = Date.now(); REISE.leer(); }
    DEMO.treffer = was === 'treffer' ? Date.now() : 0;
    this.merke(); this.paket(DEMO.paket()); this.stand();
  }

  /* ---------------------------------------------------------------- Stand der Anzeige: zehnmal je Sekunde */
  stand() {
    const V = this.V, E = this.E, R = this.akt, C = this.ctx, jetzt = this.uhr(), d = new Date(), typ = R.kennung;
    // Schweigt das Spiel im Quantensprung, läuft der Countdown nach der eigenen Uhr weiter
    const stumm = !W.demo && W.status === 'connected' && W.ok ? RESTZEIT.stumm() : 0;
    if (stumm > 2.5 && W.f && W.sprung.zs === 'TRAVELING' && RESTZEIT.weiter(W.f)) { const q = W.f.vehicle.state.quantumTravel; W.sprung.eta = q.etaSeconds; if (zahl(q.remainingDistanceM)) W.sprung.rest = q.remainingDistanceM; }
    // Schweigt das Spiel länger als zehn Sekunden, ist offen, ob die Rakete noch kommt: Banner, roter Schein und Warnfeld schweigen, bis es sich
    // wieder meldet (LEUCHTEN.alt im gemeinsamen Teil der Seite, seit 5.15.2). Kommt sie dann noch, beginnt die Warnung von vorn.
    if (W.leuchten.misl && !W.demo && LEUCHTEN.alt()) { W.leuchten.misl = 0; W.meld.misl = 'NOMINAL'; this.merk.misl = 0; }
    // Reiter und Blatt
    const seite = E.seite === 'auto' ? (W.ok ? this.autoSeite : 'flug') : E.seite;
    const bl = blaetterVon(seite); let nr = bl.findIndex(b => b.id === this.blattWahl[seite]); if (nr < 0) nr = 0;
    const def = bl[nr], zk = seite + '/' + def.id, zu = this.zu[zk] || (this.zu[zk] = { ab: 0, art: '' }), sig = zk + '|' + bl.length; C.S = zu;
    V.seite = seite; V.wahl = E.seite; V.blattNr = nr; V.def = def; V.zu = zu;
    V.schaden = W.ok && !W.zuFuss ? SCHADEN.bild(E.schaden) : null;   // Schaden am Schiffsbild: Stufe aus den Optionen, Regel im gemeinsamen Teil der Seite
    V.blaetter = bl.map(b => G(blattName(b))); V.name = G(reiterName(seite)); V.kopf = gross(def.kopf ? def.kopf() : '');
    // Messwerte und Balken: Namen, Werte und Einheiten übersetzt und groß
    V.werte = (def.werte ? def.werte(C, typ) : []).map(([n, w, e, art]) => { const roh = art === 'roh'; return [G(n), roh ? gross(w) : G(sauber(w == null ? '--' : w)), e ? G(e) : '', roh ? '' : art || '']; });
    V.balken = (def.balken ? def.balken(C, typ) : []).map(([n, v, art, marke]) => [G(n), zahl(v) ? v : null, art || '', zahl(marke) ? marke : null]);
    // Schnellbefehle, immer sechzehn Plätze: Name, Zustand, ob das Spiel die Aktion gerade anbietet. Leere Plätze bleiben leer.
    const kann = a => this.kann(a), tasten = [];
    for (let i = 0; i < 16; i++) {
      const k = def.tasten[i]; if (!k) { tasten.push(null); continue; }
      const name = typeof k.n === 'function' ? k.n() : k.n, a = k.f ? '' : typeof k.a === 'function' ? k.a(kann) : k.a, frei = k.f ? true : !!a && kann(a);
      let z = '', an = 0; if (k.z) { const r = k.z(C) || []; z = r[0]; an = r[1] ? 1 : 0; } else if (!k.f) z = frei ? 'Senden' : 'n/v';
      tasten.push({ n: G(name), z: G(sauber(z == null ? '' : z)), an, halten: k.halten || 0, rot: !!k.rot, frei });
    }
    V.tasten = tasten; V.notFrei = kann('v_emergency_exit');
    // Liste: Trading und Inventar bauen neu, sobald das Programm Neues meldet, sonst alle fünf Sekunden; die übrigen fünfmal je Sekunde
    if (def.hd) HD.zeigen(); if (def.inv) INV.zeigen();
    if (def.g === 'liste' && def.liste) {
      const ls = zk + '|' + (def.hd || def.inv ? HD.v + '|' + INV.v + '|' + HD.demo : '') + '|' + zu.ab + '|' + zu.art;
      if (ls !== this.listSig || ++this.listAlt >= (def.hd || def.inv ? 50 : 2)) {
        this.listSig = ls; this.listAlt = 0;
        try { V.L = def.liste(C, zu); } catch (e) { MESS.fehler(e); V.L = { kopf: '', zeilen: [], leer: U('Diese Liste lässt sich gerade nicht aufbauen.'), fuss: '' }; }
      }
    } else { V.L = null; this.listSig = ''; }
    // Tafeln neben der Grafik: Listen und Kacheln, fünfmal je Sekunde neu. Zeigt das Blatt sein Ruhebild, gibt es keine.
    const tafeln = def.tafeln && !ruhebild(def, W) ? def.tafeln : null;
    if (!tafeln) { if (this.tafelSig) { V.T = {}; this.tafelSig = ''; } }
    else if (this.tafelSig !== zk || ++this.tafelAlt >= 2) {
      this.tafelSig = zk; this.tafelAlt = 0; const T = {};
      for (const t of tafeln) {
        const tk = zk + '/' + t.id, z = this.zu[tk] || (this.zu[tk] = { ab: 0, art: '' }); let L;
        try { L = t.liste(C, z); } catch (e) { MESS.fehler(e); L = { kopf: '', zeilen: [], leer: U('Diese Liste lässt sich gerade nicht aufbauen.'), fuss: '' }; }
        T[t.id] = { def: t, L, zu: z };
      }
      V.T = T;
    }
    // Kleine Angabe neben jedem Reiter
    const nb = V.neben = {}, p = W.pilot;
    if (W.ok) {
      nb.auto = '> ' + G(reiterName(this.autoSeite));
      if (zahl(p.gesund)) nb.fuss = G('Ges.') + ' ' + Math.round(p.gesund);
      if (!W.zuFuss) {
        if (zahl(W.tempo)) nb.flug = n0(W.tempo) + ' M/S';
        if (W.waffen.length) nb.kampf = W.waffen.filter(x => x.bereit).length + '/' + W.waffen.length;
        if (W.op === 'SCANNING') nb.scan = G('aktiv'); if (W.op === 'MINING') nb.bergbau = G('aktiv'); if (W.op === 'SALVAGE') nb.bergung = G('aktiv');
        if (zahl(W.h2)) nb.tanken = 'H2 ' + Math.round(W.h2) + ' %';
        if (W.sprung.zs) nb.quantum = G(QT_WORT[W.sprung.zs] || '');
      }
    }
    if (HD.z && HD.z.summe) nb.trading = HD.plus(HD.z.summe.handel);
    if (INV.z) nb.inventar = (INV.z.plaene || []).length + ' / ' + (INV.z.schiffe || []).length;
    // Kopf, Uhr, Schalter
    V.marke = stumm > 2.5 ? G('Daten stumm') + ' ' + Math.round(stumm) + ' S' : statusMarke();
    V.uhr = zwei(d.getHours()) + ':' + zwei(d.getMinutes()) + ':' + zwei(d.getSeconds()); V.datum = DATUM_F.format(d);
    V.sperre = !!E.sperre; V.ton = TON.an; V.flug = FLUG.wartet; V.sitz = W.ok ? G(sitzText()) : ''; // ohne Daten kein Platz: „Zu Fuß“ wäre geraten
    const a = W.auftrag; V.auftragKopf = !W.ok ? '' : a.da ? GF('Ziele {0} von {1}', a.erledigt, a.gesamt) + (zahl(a.rest) ? ' · ' + LX('Rest', 'Time left').toUpperCase() + ' ' + dauer(a.rest) : '') : G('Kein Auftrag');
    V.meldung = this.meldung && jetzt < this.meldung.bis ? this.meldung : null;
    if (V.neu !== this.neu) { V.neu = this.neu; R.zeige(); }   // neue Version da: Das Feld „Update“ im Kopfband kommt dazu
    // Das Blatt hat gewechselt: berührbare Stellen neu legen, das Bild zuckt kurz
    if (sig !== this.defSig) { const erst = !this.defSig; this.defSig = sig; R.zeige(); if (!erst && this.bereit && !this.totLauf && !RUHIG.matches) for (const r of R.wechselRoehren()) r.stoerung(0.7, 0.25); }
    // Banner und Rotalarm
    const B = this.bannerStand(jetzt), bs = B ? B.titel + '|' + B.text + '|' + B.art : '';
    if (bs !== this.bannerSig) { this.bannerSig = bs; if (B) R.banner(true, B.titel, B.text, B.art, B.klein); else R.banner(false); }
    if (!this.totLauf) R.rot(W.ok && !W.zuFuss && W.leuchten.misl === 2);
    R.wert();
  }
  // Bestand an Gegenmaßnahmen, wie das Spiel ihn meldet (undefined: nicht gemeldet)
  abwehrBestand() { return { d: zahl(W.taeusch) ? W.taeusch : undefined, n: zahl(W.stoer) ? W.stoer : undefined }; }
  // Welcher Banner gerade gilt: abgebrochener Sprung vor Rakete vor Störung, Energie und Wartung.
  // „Rakete erfasst uns“ kann minutenlang stehen und ist darum nur eine schmale Zeile (klein), die keine Grafik verdeckt.
  bannerStand(jetzt) {
    if (this.totLauf || !this.bildAn) return null;
    if (this.sprungBanner && jetzt < this.sprungBanner.bis) return this.sprungBanner;
    if (W.ok && !W.zuFuss && W.leuchten.misl) {
      // Mit dem Abwehrhinweis (Optionen) steht im Banner, was zu tun ist, je nach Bestand (ABWEHR im gemeinsamen Teil der Seite). Ohne ihn nur der Bestand.
      const maj = W.leuchten.misl === 2, cm = this.abwehrBestand(), hat = [zahl(W.taeusch) ? 'Decoy ' + W.taeusch : '', zahl(W.stoer) ? 'Noise ' + W.stoer : ''].filter(Boolean).join(', ');
      const rat = this.E.abwehr !== false ? U(ABWEHR.kurz(maj ? 2 : 1, cm)) : '', leer = !(cm.d > 0) && !(cm.n > 0);
      const bord = hat && !(rat && leer) ? U('An Bord:') + ' ' + hat + '.' : '';   // „keine Gegenmaßnahmen mehr“ sagt schon, was an Bord ist
      return { titel: U(maj ? 'Rakete im Anflug' : 'Rakete erfasst uns'), text: [rat, bord].filter(Boolean).join(' '), art: maj ? 'rot' : 'warn', klein: !maj };
    }
    if (this.zeitBanner && jetzt < this.zeitBanner.bis) return this.zeitBanner;
    return null;
  }

  /* ---------------------------------------------------------------- Bedienung: Rückmeldungen des Geräts */
  vomGeraet(was, k) {
    TON.wecke();
    switch (was) {
      case 'reiter': return this.reiter(k);
      case 'blatt': return this.blatt(k);
      case 'taste': return this.taste(k);
      case 'feld': return this.feld(k);
      case 'not': return this.not();
      case 'sperre': return this.setze({ sperre: !this.E.sperre }), TON.druck(true), this.melde(U(this.E.sperre ? 'Bedienung gesperrt.' : 'Bedienung frei.'));
      case 'ton': return this.setze({ ton: !TON.an });
      case 'menue': return this.menue && this.menue();
      case 'flug': return this.flug && this.flug();   // Flugschreiber: Das Fenster zeigt nur an, darum auch bei gesperrter Bedienung
      case 'update': return this.updates && this.updates();   // nur wenn eine neue Version bereitliegt (V.neu)
      case 'schreiber': if (this.bereit && !this.totLauf && !this.akt.fs.beschaeftigt) this.melde(this.auftragZeilen('')); return;
    }
  }
  gesperrt() { TON.druck(false); this.kurz(U('Bedienung gesperrt'), 'warn'); }
  // Reiter: Ein Tipp wählt ihn. Ein zweiter Tipp auf denselben blättert zu seinem nächsten Blatt.
  // nurAnzeige: So ruft die Tastatur. Sie wechselt nur die Anzeige und schaltet nie das Spiel um, auch nicht bei gehaltener Pfeiltaste.
  reiter(id, nurAnzeige) {
    const E = this.E; if (!REITER.some(r => r[0] === id)) return;
    if (id === E.seite) { if (blaetterVon(this.V.seite).length > 1) this.blatt('+'); return; }
    E.seite = id; this.merke(); TON.blatt();
    if (W.demo) { if (id !== 'kampf') this.demoFest = ''; DEMO.stelle(this.demoFest || (id === 'auto' ? 'flug' : id)); this.paket(DEMO.paket()); }
    // Auf Wunsch schaltet der Reiter auch den Modus im Spiel: genau eine Aktion je Tipp, und nur, wenn das Spiel noch nicht dort ist
    const m = MODUS_AKT[id];
    if (m && !nurAnzeige && E.tabAkt && !E.sperre && !W.demo && W.ok && !W.zuFuss && W.op !== m[1] && this.kann(m[0])) this.sende(m[0], { titel: G('Modus') + ' ' + G(reiterName(id)) });
    this.stand();
  }
  blatt(i) {
    const seite = this.V.seite, bl = blaetterVon(seite); if (bl.length < 2) return;
    const nr = i === '+' ? (this.V.blattNr + 1) % bl.length : klemme(i | 0, 0, bl.length - 1); if (nr === this.V.blattNr) return;
    this.blattWahl[seite] = bl[nr].id; TON.blatt(); this.stand();
  }
  blaettere(d, z = this.V.zu) { const n = z.seiten || 1; if (n < 2) return; z.ab = (((z.ab | 0) + d) % n + n) % n; TON.blatt(); }
  taste(i) {
    const k = this.V.def.tasten[i], T = this.V.tasten[i]; if (!k || !T) return;
    if (this.E.sperre) return this.gesperrt();
    if (k.f) { TON.druck(true); k.f(this.ctx); this.listSig = ''; this.tafelSig = ''; this.stand(); return; }
    const a = typeof k.a === 'function' ? k.a(x => this.kann(x)) : k.a;
    this.sende(a, { hold: k.hold, confirm: !!k.halten, titel: T.n });
  }
  // Berührbare Stelle einer Liste: Zeile oder Kachel, oder eines der beiden Felder zum Blättern. Stellen einer Tafel heißen „Tafel:Stelle“.
  feld(id) {
    const V = this.V, p = id.indexOf(':'), T = p > 0 ? V.T[id.slice(0, p)] : null, fid = p > 0 ? id.slice(p + 1) : id; if (p > 0 && !T) return;
    const z = T ? T.zu : V.zu, L = T ? T.L : V.L;
    if (fid === 'seite-' || fid === 'seite+') { this.blaettere(fid === 'seite+' ? 1 : -1, z); this.tafelSig = ''; this.stand(); return; }
    const m = /^z(\d+)$/.exec(fid), j = m ? listenZeile(z, +m[1]) : -1, x = j >= 0 && L && L.zeilen ? L.zeilen[(z.ab | 0) * (z.n || 0) + j] : null; if (!x || !(x.klick || x.a)) return;
    if (this.E.sperre) return this.gesperrt();
    if (x.klick) { TON.druck(true); x.klick(); this.listSig = ''; this.tafelSig = ''; this.stand(); } else this.sende(x.a, { titel: gross((x.z && x.z[0]) || x.a) });
  }
  not() { // das Gerät meldet erst, nachdem die Taste anderthalb Sekunden gehalten wurde
    if (this.E.sperre) return this.gesperrt();
    TON.alarm(); this.sende('v_emergency_exit', { confirm: true, titel: G('Notausstieg') });
  }
  // Eine Aktion ans Spiel senden. Aufgerufen nur aus einem Tipp des Spielers.
  sende(name, o = {}) {
    if (!name) return;
    const mm = W.mm, titel = o.titel || name.toUpperCase(); QWARN.gesendet(name); // wer von hier aus den Sprung beendet, bekommt keine Warnung „abgebrochen“
    if (W.demo) { DEMO.aktion(name); TON.druck(true); this.kurz('Demo · ' + titel); this.paket(DEMO.paket()); this.tafelSig = ''; this.stand(); return; }
    fetch('/api/aktion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, hold: o.hold || 0, confirm: !!o.confirm }) })
      .then(r => r.json()).then(j => {
        const gut = j.status === 'ok', text = U(AKT_TEXT[j.status] || j.status); TON.druck(gut);
        if (gut) { QWARN.wirkte(name, mm); this.kurz(titel + ' · ' + text); } else { this.kurz(titel + ': ' + text, 'warn'); this.melde(titel + ': ' + punkt(text), 'warn'); }
      }).catch(() => { TON.druck(false); const text = U('Das Programm SC Cockpit antwortet nicht'); this.kurz(text, 'rot'); this.melde(punkt(text), 'rot'); });
  }

  /* ---------------------------------------------------------------- Abläufe */
  startZeilen() {
    const st = W.demo ? 'demo' : W.status, z = [{ t: 'SC Cockpit ' + (SCC.v || ''), k: 'hell', halt: 120 }, { t: this.akt.titel + ' · ' + U('Version') + ' 2', halt: 60 }];
    if (DATEN.stand) z.push({ t: U('Datenstand') + ' ........ ' + DATEN.stand, halt: 60 });
    z.push({ t: U('Profil') + ' ............ ' + PROF.name(PROF.n), halt: 60 });
    const x = STATUS_TEXT[st] || [st, W.detail], gut = st === 'connected' || st === 'demo';
    z.push({ t: U('Verbindung') + ' ........ ' + U(x[0]), k: gut ? '' : 'warn', halt: gut ? 160 : 200 });
    if (!gut && st !== 'starting') z.push({ t: U(x[1]), k: 'warn', halt: 260 });
    if (W.ok && (W.schiff || W.spieler)) z.push({ t: (W.schiff || W.spieler) + ' / ' + U(sitzText()), k: 'hell', halt: 300 });
    return z;
  }
  // Einschalten: Die Röhren laufen nacheinander an, dann meldet sich der Rechner, dann steht der Auftrag
  async einschalten() {
    const R = this.akt, lauf = ++this.lauf; this.wecker = []; this.bereit = false; this.bildAn = false; this.totLauf = false;
    R.tod(false); R.rot(false); R.banner(false); this.bannerSig = '';
    for (const r of R.roehren) { r.flacker = 0; r.aus(true); }
    R.fs.leere();
    if (RUHIG.matches) for (const r of R.roehren) r.ein(true);
    else {
      await this.warte(0.3); if (lauf !== this.lauf) return;
      TON.klack();
      R.roehren.forEach((r, i) => { this.warte(i * 0.11).then(() => { if (lauf === this.lauf && R.roehren[i]) R.roehren[i].ein(); }); }); // die Röhre von dann: Das Gerät kann sich inzwischen für das andere Format neu gebaut haben
      await this.warte(0.8 + R.roehren.length * 0.11); if (lauf !== this.lauf) return;
    }
    this.bildAn = true;
    await this.melde(this.startZeilen()); if (lauf !== this.lauf) return;
    await this.warte(0.7); if (lauf !== this.lauf) return;
    const a = W.auftrag, M = this.merk; M.auftrag = a.da ? a.id + '\n' + a.ziel + '\n' + a.erledigt : ''; M.status = W.status; this.bereit = true;
    if (a.da) { TON.auftrag(); this.melde(this.auftragZeilen('neu')); }
  }
  setzeTot(an) {
    if (an === this.tot) return;
    this.tot = an; W.pilot.tot = an;
    if (an) { this.todSeit = performance.now(); this.sitzung.tode++; if (!this.totLauf) this.sterbe(); }
  }
  /* Tod: Die Herzlinie wird flach und erlischt, das Bild flackert rot, dann fallen die Röhren zu einem Strich und einem Punkt zusammen.
     Sie bleiben dunkel, bis das Spiel wieder Leben meldet, längstens zwölf Sekunden. Danach schaltet das Gerät neu ein. */
  async sterbe() {
    const R = this.akt, lauf = ++this.lauf; this.wecker = []; this.totLauf = true; this.bereit = true; this.bildAn = true;
    R.banner(false); this.bannerSig = ''; R.tod(true); R.rot(true); TON.dauerton(3.4);
    R.fs.rest.length = 0; this.melde([{ t: U('Lebenszeichen erloschen'), u: true, k: 'rot', halt: 500 }, { t: U('Signal verloren.'), k: 'rot', halt: 400 }]);
    if (RUHIG.matches) { await this.warte(6.3); if (lauf !== this.lauf) return; R.tod(false); R.rot(false); this.totLauf = false; return; } // ohne Bewegung: Das Todesbild steht, nichts flackert
    R.roehren.forEach(r => { r.stoerung(1, 0.6); r.flacker = 0.8; });
    await this.warte(3.2); if (lauf !== this.lauf) return; R.roehren.forEach(r => r.stoerung(0.8, 0.5));
    await this.warte(3.1); if (lauf !== this.lauf) return;
    TON.klack();
    await Promise.all(R.roehren.map((r, i) => this.warte(i * 0.12).then(() => R.roehren[i] && R.roehren[i].aus()))); if (lauf !== this.lauf) return;
    R.rot(false); R.roehren.forEach(r => { r.flacker = 0; }); R.tod(false);
    for (let i = 0; i < 24 && this.tot; i++) { await this.warte(0.5); if (lauf !== this.lauf) return; }
    await this.warte(1.2); if (lauf !== this.lauf) return;
    this.einschalten();
  }
}
