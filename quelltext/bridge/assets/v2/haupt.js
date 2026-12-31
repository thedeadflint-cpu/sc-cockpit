/* Startprogramm der Version 2 (Typ 79). Reihenfolge: Engine starten, Schriften und Datentabellen laden, Gerät bauen, Datenstrom öffnen,
   einschalten. Die Seite (typ79.html) bringt den gemeinsamen Teil mit: Profil, Sprache, Datenstrom, Trading, Inventar, Discord,
   AFK-Erinnerung. Hier wird nur verdrahtet. */
import { Engine, RUHIG } from './kern/engine.js';
import { ladeSchriften } from './kern/zeichner.js';
import { W, ladeDaten } from './daten/modell.js';
import { DEMO } from './daten/demo.js';
import { REITER, blaetterVon } from './blatt/blaetter.js';
import { Regie } from './regie.js';
import { starteOptionen } from './optionen.js';
import { TypC } from './typ/c.js';

const el = id => document.getElementById(id);
// Das Gerät der Version 2: Typ-79-C, der Flachschirm (Adresse /typ79c). Typ-79-A und Typ-79-B gibt es seit 5.10 und 5.9.1 nicht mehr.
const LOOK = 'typ79c';

export async function start() {
  const look = LOOK, probe = window.PROBE || {};
  document.documentElement.dataset.typ = 'c';   // daran erkennen die Prüfskripte die Seite
  MESS.ansicht = look;
  if (location.pathname === '/' + look) PROF.merkeAnsicht(look); // wer diese Adresse geöffnet hat, sieht dieses Gerät: so steht es dann auch im Profil
  let engine;
  try { engine = new Engine(el('bild'), el('rahmen')); }
  catch (e) { MESS.fehler(e); window.TYP79_HINWEIS('Diese Ansicht braucht die Grafikschnittstelle WebGL 2. Dieser Browser stellt sie nicht bereit. Die anderen Ansichten zeigen dieselben Daten.'); return; }
  await Promise.all([ladeSchriften(), ladeDaten()]);
  const regie = new Regie(engine, TypC);
  engine.vorBild.push((t, dt) => regie.takt(t, dt));
  // Messprotokoll: unter welchen Einstellungen gemessen wurde. takte zählt die Durchläufe der Bildschleife seit der letzten Meldung,
  // bilder_3d die davon gerechneten Bilder (der Rest sah aus wie das vorige, siehe „Ruhe“). bild_b und bild_h: gerechnete Bildpunkte.
  let mTakt = 0, mBild = 0;
  MESS.lage = () => {
    const E = regie.E, o = { guete: engine.guete, guete_wahl: String(E.guete), aufl: String(engine.aufl), glatt: !!engine.glatt, bildrate: engine.fps, ruhig: RUHIG.matches, krissel: regie.krissel(), puls: E.puls !== false,
      bild_b: engine.bw, bild_h: engine.bh, takte: engine.bildNr - mTakt, bilder_3d: engine.gerechnet - mBild };
    mTakt = engine.bildNr; mBild = engine.gerechnet;
    return o;
  };

  // Datenstrom vom Programm. Läuft die Demo, bleiben die Pakete des Spiels liegen.
  regie.verbinde = () => STROM.oeffne('/events?hz=10', {
    s: s => regie.status(s), a: j => regie.aktionen(j), g: j => regie.glog(j), e: e => regie.ereignisse(e),
    u: m => { UPD.onMeldung(m); if (SCC.lokal && m) regie.neu = m.neu || ''; }, d: m => DC.meldung(m),
    f: f => { if (W.demo) return; RESTZEIT.neu(f); regie.paket(f); },
    weg: () => regie.weg()
  });
  // Optionen: die Leiste am rechten Rand (ui/optionen.js). Die Taste „Menü“ des Geräts und die Taste M öffnen und schließen sie.
  starteOptionen(regie, engine, look); regie.menue = () => OPT.um();
  /* Flugschreiber (ui/flugschreiber.js): Der Knopf „Flug Schreiber“ im Fenster „Konto und Netz“ öffnet und schließt ihn. Nach dem Tod
     blendet er sich ein, wenn die Todesszene vorbei ist (regie.sterbe: mit Bewegung rund 6,7 Sekunden bis zum dunklen Schirm, ohne
     Bewegung steht das Todesbild 6,3 Sekunden). Die Füllung des Knopfs setzt die Regie aus FLUG.wartet (stand), darum kein knopf().
     In den Prüfwerkzeugen (window.PROBE) blendet er sich nicht von selbst ein, damit jedes Bild wiederholbar bleibt: Dort stellt
     die Probe die Uhr des Geräts, das Einblenden läuft aber nach der Wanduhr. PROBE.flug = true lässt es dort zu. */
  regie.flug = () => FLUG.um();
  FLUG.start({ verzug: () => window.SCHNELL ? 300 : RUHIG.matches ? 6600 : 7200, selbst: () => !window.PROBE || !!window.PROBE.flug });
  regie.updates = () => OPT.auf('updates');   // das Feld „Update“ im Kopfband (typ/c.js)
  DC.start(el('dcanker'));
  // Trading und Inventar melden neue Daten: Die Liste baut sich beim nächsten Takt neu auf
  HD.hooks.push(() => { regie.listSig = ''; }); INV.hooks.push(() => { regie.listSig = ''; });
  AFK.start({ daten: () => W.ok && !W.demo && W.status === 'connected' ? W.f : null, zuFuss: () => W.zuFuss, kann: a => !regie.E.sperre && regie.kann(a), act: a => regie.sende(a) });

  // Tastatur: Pfeile links und rechts wechseln den Reiter, hoch und runter das Blatt, M öffnet und schließt die Optionen.
  // Aktionen des Spiels liegen bewusst auf keiner Taste der Tastatur: Auch mit der Option „Reiter schalten auch das Schiff um“
  // wechselt ein Pfeil nur die Anzeige. Steht der Fokus in den Optionen, gehören die Pfeile der Leiste.
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'm' || e.key === 'M') { OPT.um(); e.preventDefault(); return; }
    if (e.target.tagName === 'BUTTON' || (e.target.closest && e.target.closest('#opt'))) return;
    const i = REITER.findIndex(r => r[0] === regie.E.seite), n = REITER.length;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') regie.reiter(REITER[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n][0], true);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const b = blaetterVon(regie.V.seite).length; if (b > 1) regie.blatt((regie.V.blattNr + (e.key === 'ArrowDown' ? 1 : b - 1)) % b); }
    else return;
    e.preventDefault();
  });
  el('bild').addEventListener('contextmenu', e => e.preventDefault());

  window.TYP79 = { engine, regie, W, DEMO }; // für die Prüfskripte
  regie.verbinde();
  if (new URLSearchParams(location.search).has('demo')) regie.demo(true); // wie in den anderen Ansichten: der Zusatz ?demo zeigt Beispieldaten
  if (probe.guete) engine.setzeGuete(probe.guete);
  if (probe.glatt !== undefined) engine.setzeGlatt(probe.glatt);
  if (!probe.halt) engine.start();
  regie.einschalten();
  window.TYP79.bereit = true;
}
