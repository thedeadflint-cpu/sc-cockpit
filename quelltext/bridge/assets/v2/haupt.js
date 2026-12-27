/* Startprogramm der Version 2 (Typ 79). Reihenfolge: Gerät bestimmen, Engine starten, Schriften und Datentabellen laden,
   Gerät bauen, Datenstrom öffnen, einschalten. Die Seite (typ79.html) bringt den gemeinsamen Teil mit: Profil, Sprache,
   Datenstrom, Trading, Inventar, Discord, AFK-Erinnerung. Hier wird nur verdrahtet. */
import { Engine } from './kern/engine.js';
import { ladeSchriften } from './kern/zeichner.js';
import { W, ladeDaten } from './daten/modell.js';
import { DEMO } from './daten/demo.js';
import { REITER, blaetterVon } from './blatt/blaetter.js';
import { Regie } from './regie.js';
import { Optionen } from './optionen.js';

const el = id => document.getElementById(id);
// Welches der drei Geräte: aus der Adresse (/typ79a, /typ79b, /typ79c), sonst aus dem Profil
// Jedes Gerät ist ein eigenes Modul: Geladen wird nur das gewählte
const GERAETE = { a: () => import('./typ/a.js'), b: () => import('./typ/b.js'), c: () => import('./typ/c.js') };
const kennung = () => { const m = /^\/typ79([abc])$/.exec(location.pathname) || /^typ79([abc])$/.exec(String(PROF.d.look || '')); return m && GERAETE[m[1]] ? m[1] : 'a'; };

export async function start() {
  const k = kennung(), look = 'typ79' + k, probe = window.PROBE || {};
  document.documentElement.dataset.typ = k;
  MESS.ansicht = look;
  if (location.pathname === '/' + look) PROF.merkeAnsicht(look); // wer diese Adresse geöffnet hat, sieht dieses Gerät: so steht es dann auch im Profil
  let engine;
  try { engine = new Engine(el('bild'), el('rahmen')); }
  catch (e) { MESS.fehler(e); window.TYP79_HINWEIS('Diese Ansicht braucht die Grafikschnittstelle WebGL 2. Dieser Browser stellt sie nicht bereit. Die anderen Ansichten zeigen dieselben Daten.'); return; }
  const [modul] = await Promise.all([GERAETE[k](), ladeSchriften(), ladeDaten()]);
  const regie = new Regie(engine, modul['Typ' + k.toUpperCase()]);
  engine.vorBild.push((t, dt) => regie.takt(t, dt));

  // Datenstrom vom Programm. Läuft die Demo, bleiben die Pakete des Spiels liegen.
  regie.verbinde = () => STROM.oeffne('/events?hz=10', {
    s: s => regie.status(s), a: j => regie.aktionen(j), g: j => regie.glog(j), e: e => regie.ereignisse(e),
    u: m => UPD.onMeldung(m, el('updk')), d: m => DC.meldung(m),
    f: f => { if (W.demo) return; RESTZEIT.neu(f); regie.paket(f); },
    weg: () => regie.weg()
  });
  const optionen = new Optionen(regie, engine, look); regie.menue = () => optionen.auf();
  el('updk').onclick = () => optionen.auf();
  DC.start(el('dcanker'));
  // Trading und Inventar melden neue Daten: Die Liste baut sich beim nächsten Takt neu auf
  HD.hooks.push(() => { regie.listSig = ''; }); INV.hooks.push(() => { regie.listSig = ''; });
  AFK.start({ daten: () => W.ok && !W.demo && W.status === 'connected' ? W.f : null, zuFuss: () => W.zuFuss, kann: a => !regie.E.sperre && regie.kann(a), act: a => regie.sende(a) });

  // Tastatur: Pfeile links und rechts wechseln den Reiter, hoch und runter das Blatt, M öffnet die Optionen.
  // Aktionen des Spiels liegen bewusst auf keiner Taste der Tastatur: Auch mit der Option „Reiter schalten auch das Schiff um“
  // wechselt ein Pfeil nur die Anzeige.
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName)) return;
    const i = REITER.findIndex(r => r[0] === regie.E.seite), n = REITER.length;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') regie.reiter(REITER[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n][0], true);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const b = blaetterVon(regie.V.seite).length; if (b > 1) regie.blatt((regie.V.blattNr + (e.key === 'ArrowDown' ? 1 : b - 1)) % b); }
    else if (e.key === 'm' || e.key === 'M') optionen.auf();
    else return;
    e.preventDefault();
  });
  el('bild').addEventListener('contextmenu', e => e.preventDefault());

  window.TYP79 = { engine, regie, W, DEMO }; // für die Prüfskripte
  regie.verbinde();
  if (new URLSearchParams(location.search).has('demo')) regie.demo(true); // wie in den anderen Ansichten: der Zusatz ?demo zeigt Beispieldaten
  if (probe.guete) engine.setzeGuete(probe.guete);
  if (!probe.halt) engine.start();
  regie.einschalten();
  window.TYP79.bereit = true;
}
