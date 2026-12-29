/* Inhalte der Reiter. Die meisten Reiter haben ein Blatt, das alles auf einem Schirm zeigt, einige mehrere. Ein Blatt nennt:
     n       Name des Blatts
     g       Grafik: 'flug' und 'quantum' zeichnet das Gerät selbst (typ/c.js), alle anderen stehen in grafik.js
     kopf    Zeile neben dem Namen (fertiger Text)
     werte   Messwerte: [Name, Wert, Einheit, Art]. Art: 'warn', 'rot', 'matt', dazu 'roh' für Daten, die nicht übersetzt werden.
             Die ersten drei stehen groß, die übrigen klein (so viele, wie das Fenster fasst)
     balken  Füllstände: [Name, Prozent oder null, Art, Marke in Prozent]
     tasten  Schnellbefehle, acht oder sechzehn: {n Name, a Aktion des Spiels, z Zustand → [Text, leuchtet], hold Haltedauer für das
             Spiel in ms, halten so lange muss die Taste gehalten werden (gefährliche Aktionen), f eigene Funktion statt einer Aktion}
     liste   für g 'liste': liefert {kopf, neben, zeilen, leer, fuss}; zh = Zeilen je Eintrag, raster = Kacheln nebeneinander, th = Höhe einer Zeile
     tafeln  Listen neben der Grafik, jede wie ein Blatt mit g 'liste': {id, liste, raster, th, zh, reihen}. reihen = so viele Reihen
             zeigt die Tafel (ohne Angabe teilen sich die Tafeln den Rest der Spalte)
     da      das Blatt gibt es nur, wenn die Bedingung gilt
   Namen, Werte und Einheiten von werte, balken und tasten übersetzt das Gerät. kopf und liste liefern fertige Texte.
   Jede Taste und jede Zeile löst genau eine Aktion aus, und nur durch einen Tipp des Spielers. */
import { W, QT_WORT, DATEN } from '../daten/modell.js';
import { U, UF, NF0, NF1, NF3, n0, n1, zahl, dauer, strecke, sauber } from '../kern/zeichner.js';

export const REITER = [['auto', 'Auto'], ['flug', 'Flug'], ['kampf', 'Kampf'], ['turret', 'Turret'], ['scan', 'Scan'], ['bergbau', 'Bergbau'], ['bergung', 'Bergung'],
  ['tanken', 'Tanken'], ['quantum', 'Quantum'], ['fuss', 'Zu Fuß'], ['trading', 'Trading'], ['inventar', 'Inventar']];
// Reiter, die ohne Verbindung zum Spiel laufen
export const FREI = { trading: true, inventar: true };
// Welche Aktion des Spiels zu einem Reiter gehört (Option „Reiter schaltet Spielmodus“) und woran man sieht, dass das Spiel schon dort ist
export const MODUS_AKT = { flug: ['v_set_flight_mode', 'FLIGHT'], kampf: ['v_set_guns_mode', 'COMBAT'], scan: ['v_set_scan_mode', 'SCANNING'], bergbau: ['v_set_mining_mode', 'MINING'],
  bergung: ['v_set_salvage_mode', 'SALVAGE'], tanken: ['v_set_refuel_mode', 'REFUEL'], quantum: ['v_set_quantum_mode', 'QUANTUM_NAVIGATION'] };

/* ---------------------------------------------------------------- Formate */
const kurs3 = v => zahl(v) ? String(Math.round(v) % 360).padStart(3, '0') : '---';
const vz = v => zahl(v) ? (v >= 0 ? '+' : '−') + NF0.format(Math.abs(Math.round(v))) : '--';
const pz = v => zahl(v) ? String(Math.round(v)) : '--';
const knapp = v => !zahl(v) ? '' : v < 10 ? 'rot' : v < 25 ? 'warn' : '';
const schwach = v => !zahl(v) ? '' : v < 35 ? 'rot' : v < 60 ? 'warn' : '';
const gr = v => zahl(v) ? NF0.format(v) : '--';
const sd = () => W.sd;
const FAHRWERK = { DEPLOYED: 'ausgefahren', RETRACTED: 'eingefahren', DEPLOYING: 'fährt aus', RETRACTING: 'fährt ein' };
const ROLLE_SITZ = { PILOT: 'Pilotensitz', GUNNER: 'Schützensitz', CREW: 'Besatzung' };
export const sitzText = () => W.zuFuss ? 'Zu Fuß' : ROLLE_SITZ[W.rolleRoh] || 'An Bord';

/* ---------------------------------------------------------------- Tasten */
const zust = (v, a = 'ein', b = 'aus') => v === null || v === undefined ? ['--', 0] : [v ? a : b, v ? 1 : 0];
const ifcs = k => () => { const s = W.ifcs && W.ifcs[k]; return !s || !s.enabled ? ['n/v', 0] : [s.active ? 'aktiv' : 'aus', s.active ? 1 : 0]; };
const wset = (k, a, b) => () => W.wset ? [W.wset[k] ? a : b, W.wset[k] ? 1 : 0] : ['--', 0];
const K = {
  fahrwerk: { n: 'Fahrwerk', a: 'v_toggle_landing_system', z: () => [FAHRWERK[W.fahrwerk] || '--', W.fahrwerk === 'DEPLOYED' ? 1 : 0] },
  licht: { n: 'Licht', a: 'v_lights', z: () => W.zuFuss ? ['--', 0] : zust(W.licht, 'an', 'aus') },
  entkoppelt: { n: 'Kopplung', a: 'v_ifcs_vector_decoupling_toggle', z: () => { const s = W.ifcs && W.ifcs.ifcsCoupled; return !s || !s.enabled ? ['n/v', 0] : [s.active ? 'gekoppelt' : 'entkoppelt', s.active ? 0 : 1]; } },
  atc: { n: 'ATC', a: 'v_atc_request' },
  modus: { n: 'NAV / SCM', a: 'v_master_mode_cycle', z: () => [W.modus || '--', W.mm === 'NAVIGATION' ? 1 : 0] },
  nav: { n: 'NAV', a: 'v_master_mode_set_nav', z: () => zust(W.mm ? W.mm === 'NAVIGATION' : null, 'gewählt', 'aus') },
  scm: { n: 'SCM', a: 'v_master_mode_set_scm', z: () => zust(W.mm ? W.mm === 'SCM' : null, 'gewählt', 'aus') },
  tueren: { n: 'Türen', a: 'v_toggle_all_doors', z: () => [W.tuer === 'OPENED' ? 'offen' : W.tuer === 'CLOSED' ? 'zu' : '--', W.tuer === 'OPENED' ? 1 : 0] },
  schloss: { n: 'Schlösser', a: 'v_toggle_all_doorlocks', z: () => [W.schloss === 'LOCKED' ? 'verriegelt' : W.schloss === 'UNLOCKED' ? 'entriegelt' : '--', W.schloss === 'LOCKED' ? 1 : 0] },
  luken: { n: 'Lukensperre', a: 'v_toggle_all_portlocks' },
  bereit: { n: 'Flugbereit', a: 'v_flightready' },
  energie: { n: 'Energie', a: 'v_power_toggle', z: () => zust(W.anlagen.kraftwerk) },
  trieb: { n: 'Triebwerke', a: 'v_power_toggle_thrusters', z: () => zust(W.anlagen.triebwerke) },
  waffenE: { n: 'Waffenenergie', a: 'v_power_toggle_weapons', z: () => zust(W.anlagen.waffen) },
  schilde: { n: 'Schilde', a: 'v_power_toggle_shields', z: () => zust(W.anlagen.schildgen) },
  karte: { n: 'Sternkarte', a: 'v_starmap' }, mobi: { n: 'mobiGlas', a: 'mobiglas' },
  limitM: { n: 'Limit −', a: 'v_ifcs_speed_limiter_down' }, limitP: { n: 'Limit +', a: 'v_ifcs_speed_limiter_up' },
  limit: { n: 'Tempolimit', a: 'v_ifcs_speed_limiter_toggle', z: ifcs('ifcsSpeedLimiter') }, esp: { n: 'ESP', a: 'v_ifcs_toggle_esp', z: ifcs('ifcsEsp') },
  gimbal: { n: 'Gimbal', a: 'v_weapon_gimbals_state_toggle', z: wset('gimbalsLocked', 'fest', 'frei') }, staffel: { n: 'Staffelfeuer', a: 'v_weapon_staggered_fire_toggle', z: wset('staggeredFire', 'ein', 'aus') },
  pip: { n: 'Zielpunkt', a: 'v_weapon_pip_toggle_lead_lag', z: wset('useLagPips', 'Nachlauf', 'Vorhalt') }, lupe: { n: 'Zielhilfe groß', a: 'v_weapon_ui_scale_toggle', z: wset('magnifiedUi', 'ein', 'aus') },
  rakM: { n: 'Modus −', a: 'v_operator_mode_cycle_back' }, rakP: { n: 'Modus +', a: 'v_operator_mode_cycle_forward', z: () => zust(W.op ? W.op === 'MISSILE' : null, 'Raketen', 'Kanonen') },
  qtModus: { n: 'QT-Modus', a: 'v_set_quantum_mode', z: () => zust(W.op ? W.op === 'QUANTUM_NAVIGATION' : null, 'an', 'aus') },
  sprung: { n: 'Sprung', a: 'v_toggle_qdrive_engagement', z: () => [QT_WORT[W.sprung.zs] || '--', W.sprung.zs === 'TRAVELING' || W.sprung.zs === 'ALIGNING' ? 1 : 0] },
  lampe: { n: 'Lampe', a: 'toggle_flashlight' }, helm: { n: 'Helm', a: 'toggleEquipHelmet' }, visier: { n: 'Visier wischen', a: 'visor_wipe' }
};
const EMO_EN = { agree: 'Agree', disagree: 'Disagree' }; // „Ja“ und „Nein“ heißen als Geste anders als als Antwort
const emoName = (id, n) => EMO_EN[id] ? LX(n, EMO_EN[id]) : U(n);
// Taste zur Energie-Warnung: schaltet gezielt ein, wenn das Spiel das anbietet
const energieTaste = { n: () => W.energie === 'wp' ? 'Waffenenergie' : 'Energie', a: kann => ENERGIE.akt(W.energie === 'wp' ? 'wp' : 'pp', kann), z: () => W.energie === 'wp' ? zust(W.anlagen.waffen) : zust(W.anlagen.kraftwerk) };
const uhrTaste = i => ({ n: () => { const g = W.geraet, a = g && g.arten[i]; return a ? GERAET.KURZ[a] : '--'; }, f: () => { const g = W.geraet, a = g && g.arten[i]; if (a) { UHR.fuer(W.klasse || W.schiff, g); UHR.tipp(a); } },
  z: () => { const g = W.geraet, a = g && g.arten[i]; if (!a) return ['--', 0]; UHR.fuer(W.klasse || W.schiff, g); const st = UHR.stand(a); return [st.knopf || 'Läuft ab', st.s !== 'ruhe' ? 1 : 0]; } });

/* ---------------------------------------------------------------- Bausteine für Werte */
const wTempo = () => ['Tempo', n0(W.tempo), 'm/s'], wKurs = () => ['Kurs', kurs3(W.kurs), 'Grd'], wG = () => ['G-Last', n1(W.g), 'G'];
const wSchild = () => ['Schild', W.schild.da ? pz(W.schild.ges) : 'n/v', W.schild.da ? '%' : '', schwach(W.schild.ges)], wRumpf = () => ['Rumpf', pz(W.rumpf), '%', schwach(W.rumpf)];
const wModus = () => ['Flugmodus', W.modus || '--', '', ''];
const bVorrat = () => [['H2', W.h2, knapp(W.h2)], ['QT', W.qt, knapp(W.qt)]];
const bStand = () => [['Schild', W.schild.da ? W.schild.ges : null, schwach(W.schild.ges)], ['Rumpf', W.rumpf, schwach(W.rumpf)]];
const bAlle = () => [['Tempo %', zahl(W.tempo) && W.boostMax ? Math.min(100, W.tempo / W.boostMax * 100) : null, '', W.scm && W.boostMax ? W.scm / W.boostMax * 100 : null], ['Boost', W.boost, ''], ...bVorrat(), ...bStand()];

/* ---------------------------------------------------------------- Listen */
const zeile = (a, b, art) => ({ z: [a, b == null ? '' : b], art: art || '' });
const IFCS = [['ifcsCoupled', 'Kopplung', 'v_ifcs_vector_decoupling_toggle'], ['ifcsEsp', 'ESP Zielhilfe', 'v_ifcs_toggle_esp'], ['ifcsGSafe', 'G-Schutz', 'v_ifcs_toggle_gforce_safety'], ['ifcsCruiseMode', 'Tempomat', 'v_ifcs_throttle_swap_mode'],
  ['ifcsSpeedLimiter', 'Tempolimit', 'v_ifcs_speed_limiter_toggle'], ['ifcsProximityAssist', 'Nähe-Assistent', 'v_ifcs_proximity_assist_toggle'], ['ifcsStability', 'Stabilisierung', 'v_ifcs_stability_toggle'], ['ifcsCore', 'IFCS-Kern', 'v_ifcs_core_toggle'],
  ['ifcsWindCompensation', 'Windausgleich', 'v_ifcs_wind_compensation_toggle'], ['ifcsCommandBehaviour', 'Kommando-Modus', 'v_ifcs_command_toggle'], ['ifcsGravityCompensation', 'Schwereausgleich', 'v_ifcs_gravity_compensation_toggle']];
// Assistenten: die elf Schalter der Flugsteuerung, dazu HUD, Nachtsicht und das Zurücksetzen der G-Spitze
function listeIfcs() {
  const S = W.ifcs || {}, schalter = (name, an, a) => !W.ifcs ? { z: [U(name), '--'], art: 'matt' } : { z: [U(name), U(an ? 'Aktiv' : 'Aus')], an: !!an, a };
  return { kopf: U('Assistenten'), neben: U('Feld antippen schaltet um'), fuss: U('G-Kraft') + ' ' + n1(W.g) + ' · ' + U('Spitze') + ' ' + n1(W.gSpitze),
    zeilen: [...IFCS.map(([k, name, a]) => { const s = S[k]; return !s || !s.enabled ? { z: [U(name), U('n/v')], art: 'matt' } : { z: [U(name), U(s.active ? 'Aktiv' : 'Aus')], an: !!s.active, a }; }),
      schalter('HUD +', W.mm === 'NAVIGATION' ? S.advancedHudEnabledNav : S.advancedHudEnabledScm, 'v_flight_advanced_hud_toggle'), schalter('Nachtsicht', S.flightLightAmplification, 'v_light_amplification_toggle'),
      { z: [U('G-Spitze'), U('zurücksetzen')], a: 'v_ifcs_reset_gmeter_max' }] };
}
/* Vorflugcheck (Regel im gemeinsamen Teil der Seite: VORFLUG): Am Boden steht er als erste Seite an der Stelle der Schiffsdaten,
   die Daten folgen als nächste Seite. Jede Zeile trägt vorn ein Zeichen, damit die Stufe nicht allein in der Farbe steht:
   + in Ordnung, ! gelb, X rot, ? ohne Wertung. Eine Zeile merkt den jetzigen Zustand als Soll; ein vorhandenes, anderes Soll
   ersetzt erst der zweite Tipp. Nach dem Abheben stehen wieder nur die Daten da. */
const VF = { frage: 0 }, VF_MARKE = ['?', '+', '!', 'X'], VF_ART = ['matt', '', 'warn', 'rot'];
const vorflugDa = () => typeof VORFLUG === 'object' && !!W.f && W.gelandet && VORFLUG.an();
function zeilenVorflug(r) {
  const frage = VF.frage > performance.now() && !r.gleich, z = r.zeilen.map(x => ({ z: [U(x.n), U(x.w)], art: VF_ART[x.s + 1], marke: VF_MARKE[x.s + 1] }));
  if (r.kann && r.gleich) z.push({ z: [U('Soll'), U('gemerkt')], marke: '+' });
  else if (r.kann) z.push({ z: [U(frage ? 'Soll ersetzen?' : 'Soll merken'), U(frage ? 'noch einmal tippen' : 'antippen')], an: frage, art: frage ? 'warn' : '',
    klick: () => { const s = VORFLUG.pruefe(W.f, sd()); if (!s.kann || s.gleich) return; if (s.soll === 'eigen' && VF.frage < performance.now()) VF.frage = performance.now() + 3500; else { VF.frage = 0; VORFLUG.merke(W.f); } } });
  return z;
}
const sollText = r => r.soll === 'eigen' ? (r.sollTag ? UF('Soll vom {0}', typeof DATUM === 'function' ? DATUM(r.sollTag) : r.sollTag) : U('Soll gemerkt')) : U(r.soll === 'werk' ? 'Soll ab Werk' : 'kein Soll gemerkt');
function listeSchiff(R, zu) {
  const daten = listeDaten(); if (!vorflugDa()) return daten;
  // Erste Seite der Check, aufgefüllt auf volle Seiten, dann die Schiffsdaten. Wie viele Zeilen eine Seite fasst, steht nach dem ersten Malen fest.
  const r = VORFLUG.pruefe(W.f, sd()); if (!r.zeilen.length) return daten;   // alle Zeilen abgewählt, oder das Spiel meldet zu keiner etwas
  const z = zeilenVorflug(r), n = zu && zu.n > 0 ? zu.n : 0, voll = n ? Math.ceil(z.length / n) * n : 0, vorn = !n || (zu.ab | 0) < voll / n;
  while (z.length < voll) z.push({ z: ['', ''] });
  return { kopf: vorn ? U('Vorflugcheck') : daten.kopf, neben: vorn ? (r.offen ? UF('{0} offen', r.offen) : U('alles klar')) : daten.neben, fuss: vorn ? sollText(r) : daten.fuss, fussArt: vorn ? '' : daten.fussArt || '',
    zeilen: n && daten.zeilen.length ? z.concat(daten.zeilen) : z, leer: daten.leer };
}
function listeDaten() {
  const S = sd();
  if (!S) return { kopf: W.schiff, zeilen: [], leer: UF('Für „{0}“ liegen keine Daten vor.', W.klasse || W.schiff), fuss: '' };
  const z = [['Rolle', S.role], ['Besatzung', S.crew], ['Länge × Breite', NF1.format(S.l) + ' × ' + NF1.format(S.w) + ' m'], ['Masse', gr(S.mass) + ' kg'], ['Fracht', S.cargo + ' SCU'], ['Tempo SCM / Boost / Max', S.scm + ' / ' + S.boost + ' / ' + S.max + ' m/s'],
    ['Nicken / Gieren / Rollen', (S.pyr || []).join(' / ') + ' °/s'], ['Wasserstofftank', gr(S.h2)], ['Quantumtank', gr(S.qf)], ['Quantum-Reichweite', S.qrange ? NF0.format(S.qrange) + ' Gm' : '--'], ['QT-Spulzeit', S.qspool ? NF1.format(S.qspool) + ' s' : '--'],
    ['Rumpf', gr(S.hull) + ' HP'], ['Panzerung', S.armor ? gr(S.armor) + ' HP' : '--'], ['Schild', gr(S.shield) + ' HP'], ['Decoy / Noise', (S.cm || []).join(' / ')],
    ['Raketen', S.msl && S.msl.length ? S.msl.map(m => m[5] + '× S' + m[1]).join(', ') : U('keine')], ['Türen', S.doors && S.doors.length ? S.doors.map(U).join(', ') : '--']];
  return { kopf: S.n, neben: DATEN.stand ? U('Stand') + ' ' + DATEN.stand : '', zeilen: z.map(([n, v]) => zeile(U(n), String(v == null ? '--' : v))), fuss: U('Werte ab Werk. Umbauten sind nicht erfasst.') };
}
// Raketen ab Werk, für das Bild des Kampfblatts: [Anzahl, Name, Größe, Lenkung, Schaden, Reichweite in m]
export const raketenAbWerk = () => { const S = sd(); return S ? (S.msl || []).map(m => ({ anz: m[5], name: m[0], gr: m[1], lenk: m[2], schaden: m[3], weit: m[4] })) : null; };
function listeAntrieb() {
  const S = sd(), Q = W.sprung, nav = typeof QWARN === 'object' && !W.zuFuss ? QWARN.navText() : null;
  const z = [zeile(U('Antrieb'), U(QT_WORT[Q.zs] || '--')), zeile(U('Flugmodus'), (W.modus || '--') + (W.mm === 'NAVIGATION' && !W.bereit ? ' · ' + U('spult') : '')), zeile(U('Ziel'), Q.ziel || '--'), zeile(U('Reststrecke'), strecke(Q.rest)), zeile(U('Ankunft in'), dauer(Q.eta)),
    zeile(U('Quantum-Treibstoff'), zahl(W.qt) ? Math.round(W.qt) + ' %' : '--', knapp(W.qt)), zeile(U('Reichweite mit diesem Vorrat'), S && S.qrange && zahl(W.qt) ? NF0.format(S.qrange * W.qt / 100) + ' Gm' : '--'),
    zeile(U('Quantum-Reichweite'), S && S.qrange ? NF0.format(S.qrange) + ' Gm' : '--'), zeile(U('Quantum-Tempo'), S && S.qspeed ? NF0.format(S.qspeed / 1000) + ' Mm/s' : '--'), zeile(U('QT-Spulzeit'), S && S.qspool ? NF1.format(S.qspool) + ' s' : '--'), zeile(U('Quantumtank'), S ? gr(S.qf) : '--')];
  if (nav) z.unshift({ z: [U(nav[0]), ''], u: nav[1], art: 'rot' });
  return { kopf: W.schiff, neben: U('Quantumantrieb'), zeilen: z, fuss: U('Werte ab Werk. Umbauten sind nicht erfasst.') };
}
export const INJ = { Head: 'Kopf', Torso: 'Torso', 'Left arm': 'linker Arm', 'Right arm': 'rechter Arm', 'Left leg': 'linkes Bein', 'Right leg': 'rechtes Bein' };
const SEV = { Minor: 'leicht', Moderate: 'mittel', Severe: 'schwer' };
const verletzt = () => { const inj = W.glog && W.glog.verletzt || {}; return Object.keys(inj).filter(k => INJ[k]).map(k => U(INJ[k] + ' ' + (SEV[inj[k].sev] || '') + ' (Stufe ' + inj[k].tier + ')')); };
// Warum es keine Ausrüstung gibt: Das Lesen der Game.log ist ausgeschaltet (Optionen, Programm; ab Werk so), oder die Datei fehlt
export const ohneLog = () => U(W.glog && W.glog.aus ? 'Game.log ausgeschaltet, Ausrüstung nicht lesbar.' : 'Game.log nicht gefunden, Ausrüstung nicht lesbar.');
// Was die Figur außer der Rüstung trägt (die Rüstungsteile stehen an der Figur selbst)
function listeGepaeck() {
  const G = W.glog || {}, ok = !!G.ok, z = [];
  for (const w of G.waffen || []) z.push(zeile(U(String(w.ort)), w.n));
  if (ok && !(G.waffen || []).length) z.push(zeile(U('Waffen und Werkzeug'), U('nichts erkannt'), 'matt'));
  for (const c of G.sonst || []) z.push(zeile(U('Verbrauch'), c.anz + '× ' + c.n));
  const il = verletzt();
  return { kopf: U('Waffen, Werkzeug, Verbrauch'), neben: ok ? U('Quelle: Game.log') : '', zeilen: ok ? z : [], leer: ohneLog(), fuss: !ok ? '' : il.length ? U('Verletzt:') + ' ' + il.join(', ') : '', fussArt: il.length ? 'warn' : '' };
}
const EMO = [['wave', 'Winken'], ['salute', 'Salut'], ['agree', 'Ja'], ['disagree', 'Nein'], ['greet', 'Grüßen'], ['come', 'Komm her'], ['wait', 'Warten'], ['point', 'Zeigen'], ['attention', 'Achtung'], ['atease', 'Rühren'], ['cheer', 'Jubeln'], ['clap', 'Klatschen'],
  ['laugh', 'Lachen'], ['dance', 'Tanzen'], ['bow', 'Verbeugen'], ['sit', 'Sitzen'], ['sleep', 'Schlafen'], ['flex', 'Posieren'], ['whistle', 'Pfeifen'], ['gasp', 'Schreck'], ['cry', 'Weinen'], ['angry', 'Wütend'], ['bored', 'Langweile'], ['blah', 'Blabla'],
  ['burp', 'Rülpsen'], ['smell', 'Riechen'], ['chicken', 'Huhn'], ['failure', 'Patzer'], ['flirt', 'Flirten'], ['gloat', 'Prahlen'], ['taunt', 'Spotten'], ['threaten', 'Drohen'], ['rude', 'Frech'], ['launch', 'Startfrei']];
const listeGesten = () => ({ kopf: U('Gesten'), neben: U('Antippen löst die Geste aus'), zeilen: EMO.map(([id, n]) => ({ z: [emoName(id, n)], a: 'emote_' + id })), fuss: '' });
const TOX = ['nüchtern', 'leicht berauscht', 'berauscht', 'Überdosis'];
function listeUmgebung(R) {
  const u = W.umwelt, sv = W.server, s = R && R.sitzung || {};
  const z = [zeile(U('Standort'), W.ort.length ? W.ort.join(' > ') : '--'), zeile(U('Rechtsraum'), W.recht || '--'), zeile('CrimeStat', String(W.crime || 0), W.crime ? 'rot' : ''), zeile(U('Waffenruhezone'), U(W.ruhezone ? 'Ja' : 'Nein')),
    zeile(U('Außentemperatur'), zahl(u.temp) ? NF0.format(u.temp) + ' °C' : '--'), zeile(U('Strahlung'), zahl(u.strahlung) ? NF1.format(u.strahlung) : '--', u.strahlung > 0 ? 'warn' : ''), zeile(U('Atemluft'), u.luft === null ? '--' : U(u.luft ? 'Ja' : 'Nein'), u.luft === false ? 'warn' : ''),
    zeile(U('Schwerkraft'), zahl(u.schwerkraft) ? NF1.format(u.schwerkraft) + ' G' : '--'), zeile(U('Druck'), zahl(u.druck) ? NF1.format(u.druck) + ' atm' : '--'),
    zeile('Server', sv.shard + ' · ' + (zahl(sv.sfps) ? Math.round(sv.sfps) + ' FPS' : '--') + ' · ' + (zahl(sv.ping) ? Math.round(sv.ping) + ' ms' : '--')), zeile(U('Paketverlust'), zahl(sv.verlust) ? NF1.format(sv.verlust) + ' %' : '--'),
    zeile(U('Sitzung'), dauer((Date.now() - W.start) / 1000)), zeile(U('Flugzeit'), dauer(s.flug || 0)), zeile(U('Sprünge'), String(s.spruenge || 0)), zeile(U('Höchsttempo'), zahl(s.vmax) && s.vmax > 0 ? NF0.format(s.vmax) + ' m/s' : '--'), zeile(U('Tode'), String(s.tode || 0), s.tode ? 'warn' : '')];
  return { kopf: W.spieler || U('Umgebung'), neben: U('Ort, Netz und Sitzung'), zeilen: z, fuss: '' };
}
// Reise und Sitzung: wo das Schiff ist und was diese Sitzung bisher brachte (Tafel im Blatt Quantum)
function listeReise(R) {
  const sv = W.server, s = R && R.sitzung || {};
  return { kopf: U('Reise und Sitzung'), neben: W.ort.length ? W.ort[W.ort.length - 1] : '', fuss: '',
    zeilen: [zeile(U('Standort'), W.ort.length ? W.ort.join(' > ') : '--'), zeile(U('Rechtsraum'), W.recht || '--'), zeile(U('Waffenruhezone'), U(W.ruhezone ? 'Ja' : 'Nein')), zeile(U('Sprünge'), String(s.spruenge || 0)), zeile(U('Flugzeit'), dauer(s.flug || 0)),
      zeile(U('Höchsttempo'), zahl(s.vmax) && s.vmax > 0 ? NF0.format(s.vmax) + ' m/s' : '--'), zeile(U('Sitzung'), dauer((Date.now() - W.start) / 1000)), zeile(U('Tode'), String(s.tode || 0), s.tode ? 'warn' : ''),
      zeile('Server', sv.shard + ' · ' + (zahl(sv.sfps) ? Math.round(sv.sfps) + ' FPS' : '--') + ' · ' + (zahl(sv.ping) ? Math.round(sv.ping) + ' ms' : '--')), zeile(U('Paketverlust'), zahl(sv.verlust) ? NF1.format(sv.verlust) + ' %' : '--')] };
}

/* ---------------------------------------------------------------- Trading und Inventar (gemeinsamer Teil der Seite: HD, INV)
   Gerechnet und gespeichert wird im Programm. Ein Tipp auf eine Zeile öffnet das Dialogfenster der anderen Ansichten. */
const hdSort = () => U((HD.SORT.find(x => x[0] === HD.f.sort) || HD.SORT[0])[1]);
function listeRouten(R, S) {
  const r = HD.r || {}, fr = (r.fracht || []).filter(x => x.ziele && x.ziele.length), bord = S.art === 'fracht' && fr.length > 0;
  const L = bord ? fr.flatMap(x => x.ziele.map(z => Object.assign({ an: x }, z))) : r.routen || [];
  return { kopf: sauber(HD.ortText() || U('Standort unbekannt')), neben: sauber((HD.schiffName() || U('Kein Schiff')) + ' · ' + HD.scu(r.raum || 0) + (r.mitGeld && !fr.length ? ' · ' + U('Budget') + ' ' + HD.kurz(r.budget) : '')),
    // Rechts oben der Gewinn der Rundreise. Fährt Rückfracht mit, nennt die zweite Zeile sie statt der Preise (die stehen im Fenster
    // der Route). Hinter kaUEC/h steht in Klammern, aus wie vielen eigenen Durchgängen die Dauer der Strecke stammt.
    zeilen: L.map(x => ({ z: [x.ware + ' ' + HD.scu(x.scu), HD.plus(bord || x.summe == null ? x.gewinn : x.summe)], art: x.gewinn < 0 ? 'rot' : x.illegal ? 'warn' : '',
      u: sauber((bord ? '> ' : x.von + ' > ') + HD.mitSys(x.nach, x.nachSys)) + ' · ' + (!bord && x.rueck ? U('zurück mit') + ' ' + x.rueck.ware : (bord ? '' : U('EK') + ' ' + HD.n0(x.kauf) + ' · ') + U('VK') + ' ' + HD.n0(x.verkauf)),
      ur: bord ? HD.alter(x.t) : (x.stunde != null ? HD.kah(x.stunde) + (x.hinN ? ' (' + x.hinN + '×)' : '') + ' · ' : '') + HD.proz(x.rendite),
      klick: () => { if (bord) { const v = HD.z && HD.z.vorgaenge.find(q => q.id === x.an.id); if (v) HD.vorgang(v); } else HD.route(x); } })),
    leer: U(HD.leer()), fuss: (HD.demo ? U('Beispieldaten') + ' · ' : HD.standText() ? HD.standText() + ' · ' : '') + U(bord ? 'Beste Verkaufsorte für offene Fracht' : (HD.AB.find(x => x[0] === HD.f.ab) || HD.AB[0])[1]) + (bord ? '' : ', ' + U('nach') + ' ' + hdSort()) };
}
const HD_FILTER = [['', 'Alle'], ['laufend', 'Offen und geplant'], ['fertig', 'Abgeschlossen'], ['verloren', 'Mit Verlust']];
const hdPasst = { '': () => true, laufend: v => v.rest > 0 || v.status === 'geplant', fertig: v => v.status === 'abgeschlossen', verloren: v => v.weg > 0 };
function listeLog(R, S) {
  const z = HD.z, s = z && z.summe || {}, art = S.art || '', L = (z && z.vorgaenge || []).filter(hdPasst[art] || hdPasst['']);
  const weg = v => { const vk = v.verkaeufe || [], o = vk.length ? vk[vk.length - 1].ort : v.plan ? v.plan.nach : ''; return (v.ohne ? U('Einkauf unbekannt') : v.status === 'geplant' ? v.plan.von : v.ort || '–') + (o ? ' > ' + o : ''); };
  return { kopf: U('Gewinn aus Handel') + ' ' + (z ? HD.plus(s.handel) : '–'), neben: (s.stunde != null ? HD.kah(s.stunde) + ' · ' : '') + U('Abgeschlossen') + ' ' + (z ? s.fertig : '–'),
    zeilen: L.map(v => { const plan = v.status === 'geplant', offen = v.rest > 0 && !plan;
      return { z: [v.ware + ' ' + HD.scu(plan ? v.plan.scu : v.scu), U(HD.STATUS[v.status]) + (offen ? ' · ' + U('Verlust melden: antippen') : '')], art: { verloren: 'rot', offen: 'warn', teilweise: 'warn', geplant: 'hell' }[v.status] || '',
        u: sauber(HD.wann(v.t) + ' ' + weg(v)), ur: plan ? U('Erwartet') + ' ' + HD.plus(v.plan.erloes - v.plan.kauf) : (v.ohne ? '' : U('EK') + ' ' + HD.kurz(v.kosten) + ' · ') + U('Erlös') + ' ' + HD.kurz(v.erloes) + ' · ' + HD.plus(v.gewinn), klick: () => HD.vorgang(v) }; }),
    leer: U(!z ? HD.fehler || 'Lädt …' : art ? 'Kein Vorgang mit diesem Status.' : 'Noch kein Handel. Käufe und Verkäufe am Terminal erscheinen hier von selbst.'),
    fuss: (HD.demo ? U('Beispieldaten') + ' · ' : z && z.kanal ? z.kanal + ' · ' : '') + U((HD_FILTER.find(x => x[0] === art) || HD_FILTER[0])[1]) };
}
function listeFinanzen() {
  const z = HD.z, s = z && z.summe || {}, B = z && z.buchungen || [];
  return { kopf: U('Kontostand') + ' ' + (z && z.stand != null ? HD.n0(z.stand) : '–'), neben: U('Gebunden') + ' ' + (z ? HD.n0(s.geb) : '–') + ' · ' + U('Nettogewinn') + ' ' + (z ? HD.plus(s.netto) : '–'),
    zeilen: B.map(x => { const un = HD.unklar(x); return { z: [HD.wann(x.t) + ' ' + U(HD.katName(x)) + (HD.fraglich(x) ? ' ?' : ''), HD.plus(x.betrag)], art: un ? 'warn' : x.betrag < 0 ? '' : 'hell', u: U(x.zweck || (un ? 'Antippen und Kategorie wählen' : '')), klick: () => HD.buchung(x) }; }),
    leer: U(!z ? HD.fehler || 'Lädt …' : 'Noch keine Buchungen.'), fuss: (z ? sauber(HD.ablesen()) : '') + (s.unklar ? ' · ' + UF('{0} nicht zugeordnet', s.unklar) : '') };
}
const invName = (liste, v) => U((liste.find(x => x[0] === v) || liste[0])[1]);
const invFuss = () => (HD.demo ? U('Beispieldaten') : INV.z && INV.z.kanal ? INV.z.kanal : '');
function listePlaene() {
  const L = INV.plaene();
  return { kopf: INV.kopfP(L) || 'Blueprints', neben: (INV.such ? U('Suche') + ' „' + INV.such + '“ · ' : '') + invName(INV.ARTEN, INV.f.art) + ' · ' + invName(INV.SORT_P, INV.f.sortP),
    zeilen: L.map(p => ({ z: [p.n, INV.zeitP(p)], u: U(INV.artName(p)), klick: () => INV.plan(p) })), leer: U(INV.leerP()), fuss: [invFuss(), INV.scanText()].filter(Boolean).join(' · ') };
}
function listeFlotte() {
  const L = INV.schiffe(), hier = INV.z && INV.z.hier || [];
  return { kopf: INV.kopfS() || U('Schiffe'), neben: hier.length ? U('Du bist hier:') + ' ' + hier.join(' > ') : invName(INV.SORT_S, INV.f.sortS),
    zeilen: L.map(s => { const st = INV.status(s); return { z: [s.name, U(st[0])], art: { r: 'rot', a: 'warn', c: 'hell', d: 'matt' }[st[1]] || '', u: sauber(INV.ortText(s)), ur: [INV.zeitS(s), s.notiz].filter(Boolean).join(' · '), klick: () => INV.schiff(s) }; }),
    leer: U(INV.leerS()), fuss: [invFuss(), hier.length ? invName(INV.SORT_S, INV.f.sortS) : ''].filter(Boolean).join(' · ') };
}
const blaettern = { n: 'Blättern', f: R => R.blaettere(1), z: R => [R.seitenText(), 0] };
const wHandel = () => { const z = HD.z, s = z && z.summe || {}; return [['Kontostand', z && z.stand != null ? HD.n0(z.stand) : '--', 'aUEC'], ['Gewinn', z ? HD.plus(s.handel) : '--', ''], ['kaUEC/h', s.stunde != null ? HD.ka(s.stunde) : '--', ''], ['Gebunden', z ? HD.n0(s.geb) : '--', ''], ['Netto', z ? HD.plus(s.netto) : '--', ''], ['Abgeschlossen', z ? String(s.fertig) : '--', '']]; };
const wInventar = () => { const z = INV.z; return [['Blueprints', z ? String((z.plaene || []).length) : '--', ''], ['Schiffe', z ? String((z.schiffe || []).length) : '--', ''], ['Konto', zahl(W.konto) ? NF0.format(W.konto) : '--', 'aUEC']]; };

/* ---------------------------------------------------------------- Die Blätter */
const kopfLage = () => U('Lage') + ' ' + U(W.lage) + (W.koerper ? ' · ' + W.koerper : '');
const flugWerte = () => [wTempo(), wKurs(), wG(), ['Höhe', n0(W.hoehe), 'm'], ['Radarhöhe', n0(W.radar), 'm'], ['Steigen', vz(W.steigen), 'm/s'], ['Boost', pz(W.boost), '%'], ['G-Spitze', n1(W.gSpitze), 'G'], ['Luftdichte', zahl(W.dichte) ? NF3.format(W.dichte) : '--', ''],
  wModus(), ['Fahrwerk', FAHRWERK[W.fahrwerk] || '--', ''], ['Türen', W.tuer === 'OPENED' ? 'offen' : W.tuer === 'CLOSED' ? 'zu' : '--', '']];
const kampfWerte = () => [wSchild(), wRumpf(), ['Decoy', zahl(W.taeusch) ? String(W.taeusch) : '--', '', W.taeusch === 0 ? 'warn' : ''], ['Noise', zahl(W.stoer) ? String(W.stoer) : '--', '', W.stoer === 0 ? 'warn' : ''], wTempo(), wG(), ['Boost', pz(W.boost), '%'], ['Waffensatz', W.satz || '--', '', 'roh'], wModus()];
const kampfBalken = () => { const S = W.schild, seiten = S.seiten.map(([k, n]) => [n, S[k], schwach(S[k])]); return [...seiten.slice(0, 4), ['Rumpf', W.rumpf, schwach(W.rumpf)], ['Boost', W.boost, '']].slice(0, 6); };
const kampfTasten = [K.gimbal, K.staffel, K.pip, K.lupe, K.rakM, K.rakP, K.esp, K.entkoppelt, K.waffenE, K.schilde, K.energie, K.trieb, K.modus, K.limit, K.limitM, K.limitP];
const turmTasten = [K.gimbal, K.staffel, K.pip, K.lupe, K.waffenE, null, null, null];
const arbeitWerte = () => [wSchild(), wRumpf(), ['Kraftwerk', W.anlagen.kraftwerk === null ? '--' : W.anlagen.kraftwerk ? 'ein' : 'aus', '', W.anlagen.kraftwerk === 0 ? 'rot' : ''], ['Waffenenergie', W.anlagen.waffen === null ? '--' : W.anlagen.waffen ? 'ein' : 'aus', '', W.anlagen.waffen === 0 ? 'warn' : ''], wTempo(), wModus()];
const BLATT_KAMPF = { id: 'waffen', n: 'Waffen', g: 'kampf', kopf: () => W.op === 'MISSILE' ? U('Raketenmodus aktiv') : W.satz || U('Bordwaffen'), werte: kampfWerte, balken: kampfBalken, tasten: kampfTasten };
/* Reduzierte Kampfansicht (Testfunktion, GEFECHT in ui/gemeinsam.js): Mit ihr bekommen Kampf und Turret vorn ein Blatt „Übersicht“
   mit wenigen großen Werten, das Blatt mit den Tabellen bleibt als zweites. Die großen Werte stehen im Bild, darum nennen die
   Messwerte daneben, was dort fehlt: Tempo, G-Last und die Tanks. */
const gefechtAn = () => typeof GEFECHT === 'object' && GEFECHT.an();
const gefechtWerte = () => [wTempo(), wG(), ['Wasserstoff', pz(W.h2), '%', knapp(W.h2)], ['Quantum', pz(W.qt), '%', knapp(W.qt)], ['Waffensatz', W.satz || '--', '', 'roh'], ['G-Spitze', n1(W.gSpitze), 'G']];
const gefechtBalken = () => [['Tempo %', zahl(W.tempo) && W.boostMax ? Math.min(100, W.tempo / W.boostMax * 100) : null, '', W.scm && W.boostMax ? W.scm / W.boostMax * 100 : null], ...bVorrat()];
const BLATT_GEFECHT = { id: 'gefecht', n: 'Übersicht', g: 'gefecht', da: gefechtAn, kopf: () => U('Testfunktion') + ' · ' + U('Reduzierte Kampfansicht'), werte: gefechtWerte, balken: gefechtBalken, tasten: kampfTasten };
const fussWerte = () => { const p = W.pilot; return [['Gesundheit', pz(p.gesund), '', schwach(p.gesund)], ['Sauerstoff', pz(p.o2), '%', schwach(p.o2)], ['Puls', pz(p.puls), '/min', p.puls > 150 ? 'warn' : ''], ['Körpertemperatur', n1(p.temp), '°C', zahl(p.temp) && (p.temp > 39 || p.temp < 35) ? 'warn' : ''],
  ['Nahrung', pz(p.hunger), '%', knapp(p.hunger)], ['Wasser', pz(p.durst), '%', knapp(p.durst)], ['Rausch', zahl(p.rausch) ? TOX[p.rausch] || String(p.rausch) : '--', '', p.rausch >= 3 ? 'rot' : p.rausch ? 'warn' : ''], ['Konto', zahl(W.konto) ? NF0.format(W.konto) : '--', 'aUEC']]; };
const fussBalken = () => { const p = W.pilot; return [['Gesundheit', p.gesund, schwach(p.gesund)], ['O2', p.o2, schwach(p.o2)], ['Nahrung', p.hunger, knapp(p.hunger)], ['Wasser', p.durst, knapp(p.durst)]]; };
const fussTasten = [K.mobi, K.karte, K.lampe, K.helm, K.visier, null, null, blaettern];

// Tafeln neben der Grafik auf allen Blättern, auf denen man ein Schiff führt: oben die Assistenten zum Antippen, darunter die Daten des Schiffs.
// Sie stehen überall an derselben Stelle.
const TAFELN_SCHIFF = [{ id: 'ifcs', raster: 2, th: 26, reihen: 7, liste: listeIfcs }, { id: 'schiff', th: 19, liste: listeSchiff }];

export const BLAETTER = {
  // Flug auf einem Schirm: die Lage als Bild, daneben die Assistenten zum Antippen und die Daten des Schiffs. Die Anlagen stehen im festen Fenster links.
  flug: [
    { id: 'lage', n: 'Lage', g: 'flug', kopf: kopfLage, werte: flugWerte, balken: bAlle, tafeln: TAFELN_SCHIFF,
      tasten: [K.fahrwerk, K.licht, K.modus, K.atc, K.tueren, K.schloss, K.bereit, K.luken, K.energie, K.trieb, K.waffenE, K.schilde, K.limitM, K.limitP, K.karte,
        { n: 'Schleudersitz', a: 'v_eject', halten: 1500, z: () => ['1,5 s halten', 0], rot: true }] }
  ],
  // Kampf auf einem Schirm: Raketenwarner, Bordwaffen mit ihren Werten ab Werk, Raketen ab Werk, Täuschkörper. Ein Schiff mit Störgerät oder EMP bekommt dafür ein zweites Blatt.
  kampf: [
    BLATT_GEFECHT, BLATT_KAMPF,
    { id: 'geraet', n: () => W.geraet ? W.geraet.reiter : 'Interdiction', g: 'geraet', da: () => !!W.geraet, kopf: () => W.geraet ? U(W.geraet.titel) : '', werte: () => [...GERAET.live(W.f && W.f.vehicle && W.f.vehicle.state, W.f && W.f.actor && W.f.actor.state).map(l => [l[0], l[1], '', l[2] ? 'warn' : '']), wSchild(), wRumpf()], balken: kampfBalken, tafeln: TAFELN_SCHIFF,
      tasten: [K.nav, K.scm, K.waffenE, uhrTaste(0), uhrTaste(1), { n: 'Uhr', f: () => UHR.zurueck('*'), z: () => ['auf null', 0] }, K.schilde, K.entkoppelt] }
  ],
  turret: [{ ...BLATT_GEFECHT, id: 'gefechtTurm', tasten: turmTasten }, { ...BLATT_KAMPF, id: 'turm', n: 'Turm', kopf: () => W.satz || U('Geschützturm'), tasten: turmTasten }],
  scan: [{ id: 'scan', n: 'Scan', g: 'scan', kopf: () => U(W.op === 'SCANNING' ? 'Scanmodus aktiv' : 'Radar'), werte: () => [['Radar', W.meld.radr === 'NOMINAL' ? 'bereit' : W.meld.radr === 'OFF' ? 'aus' : W.meld.radr ? 'Störung' : '--', '', W.meld.radr && W.meld.radr !== 'NOMINAL' ? 'warn' : ''], wTempo(), wKurs(), ['Höhe', n0(W.hoehe), 'm'], wModus()], balken: bAlle, tafeln: TAFELN_SCHIFF,
    tasten: [{ n: 'Fokus −', a: 'v_dec_scan_focus_level' }, { n: 'Fokus +', a: 'v_inc_scan_focus_level' }, { n: 'Scan', a: 'v_scanning_trigger_scan' }, { n: 'Ping', a: 'v_invoke_ping' }, { n: 'Ping 2 s', a: 'v_invoke_ping', hold: 2000, z: () => ['aufgeladen', 0] }, K.licht, K.modus, K.entkoppelt] }],
  bergbau: [{ id: 'bergbau', n: 'Bergbau', g: 'arbeit', art: 'mine', kopf: () => U(W.op === 'MINING' ? 'Bergbaumodus aktiv' : 'Bergbau'), werte: arbeitWerte, balken: bAlle, tafeln: TAFELN_SCHIFF,
    tasten: [{ n: 'Modul 1', a: 'v_mining_use_consumable1' }, { n: 'Modul 2', a: 'v_mining_use_consumable2' }, { n: 'Modul 3', a: 'v_mining_use_consumable3' }, { n: 'Laserart', a: 'v_toggle_mining_laser_type', z: () => ['Brechen / Abbauen', 0] }, K.limitM, K.limitP, energieTaste,
      { n: 'Fracht abwerfen', a: 'v_jettison_volatile_cargo', halten: 1000, z: () => ['1 s halten', 0], rot: true }] }],
  // Bergung auf einem Schirm: Strahl, Aufsätze, Abstand und Traktorstrahl als sechzehn Befehle
  bergung: [
    { id: 'strahl', n: 'Strahl', g: 'arbeit', art: 'salv', kopf: () => U(W.op === 'SALVAGE' ? 'Bergungsmodus aktiv' : 'Bergung'), werte: arbeitWerte, balken: bAlle, tafeln: TAFELN_SCHIFF,
      tasten: [{ n: 'Strahl links', a: 'v_salvage_focus_left' }, { n: 'Strahl rechts', a: 'v_salvage_focus_right' }, { n: 'Alle Köpfe', a: 'v_salvage_focus_all_heads' }, { n: 'Gimbal zurück', a: 'v_salvage_reset_gimbal' }, { n: 'Fraktur', a: 'v_salvage_focus_fracture' }, { n: 'Zerlegen', a: 'v_salvage_focus_disintegrate' }, { n: 'Gimbal-Modus', a: 'v_salvage_toggle_gimbal_mode' }, energieTaste,
        { n: 'Aufsatz links', a: 'v_salvage_cycle_modifiers_left' }, { n: 'Aufsatz rechts', a: 'v_salvage_cycle_modifiers_right' }, { n: 'Aufsatz Fokus', a: 'v_salvage_cycle_modifiers_focused' }, { n: 'Aufsatz Struktur', a: 'v_salvage_cycle_modifiers_structural' },
        { n: 'Abstand enger', a: 'v_salvage_decrease_beam_spacing' }, { n: 'Abstand weiter', a: 'v_salvage_increase_beam_spacing' }, { n: 'Traktor näher', a: 'tractor_beam_vehicle_decrease_distance' }, { n: 'Traktor weiter', a: 'tractor_beam_vehicle_increase_distance' }] }
  ],
  tanken: [{ id: 'tanks', n: 'Tanks', g: 'tank', kopf: () => { const S = sd(); return S ? ((S.caps || []).includes('refuel') ? U('Tankschiff') : S.role || '') : ''; }, werte: () => [['Wasserstoff', pz(W.h2), '%', knapp(W.h2)], ['Quantum', pz(W.qt), '%', knapp(W.qt)], wTempo(), ['Fahrwerk', FAHRWERK[W.fahrwerk] || 'n/v', ''], wModus()], balken: bAlle, tafeln: TAFELN_SCHIFF,
    tasten: [{ n: 'Andockanfrage', a: 'v_toggle_docking_request' }, K.atc, K.licht, K.tueren, K.fahrwerk, K.schloss, K.bereit, K.entkoppelt] }],
  // Quantum auf einem Schirm: die Sprungbahn als Bild, daneben die Angaben zum Antrieb
  quantum: [
    { id: 'bahn', n: 'Bahn', g: 'quantum', kopf: () => W.sprung.ziel ? U('Ziel') + ' ' + W.sprung.ziel : U('Kein Ziel gewählt'),
      werte: () => { const Q = W.sprung; return [['Ankunft in', dauer(Q.eta), ''], ['Reststrecke', strecke(Q.rest), ''], ['Antrieb', QT_WORT[Q.zs] || '--', ''], ['Ziel', Q.ziel || '--', '', 'roh'], ['Strecke', strecke(Q.strecke), ''], wTempo(), wModus(), ['Quantum', pz(W.qt), '%', knapp(W.qt)]]; },
      balken: () => { const Q = W.sprung; return [['Spule', Q.spule, ''], ['Eichung', Q.eichung, ''], ['QT', W.qt, knapp(W.qt)], ['H2', W.h2, knapp(W.h2)], ...bStand()]; },
      tafeln: [{ id: 'antrieb', th: 19, reihen: 12, liste: listeAntrieb }, { id: 'reise', th: 19, liste: listeReise }],
      tasten: [K.nav, K.scm, K.qtModus, K.sprung, K.karte, K.atc, K.fahrwerk, K.licht, K.bereit, K.tueren, K.schloss, K.energie, K.trieb, K.schilde, K.limitM, K.limitP] }
  ],
  fuss: [
    { id: 'koerper', n: 'Körper', g: 'koerper', kopf: () => W.spieler || U('Pilot'), werte: fussWerte, balken: fussBalken,
      tafeln: [{ id: 'gepaeck', th: 19, reihen: 8, liste: listeGepaeck }, { id: 'gesten', raster: 3, th: 26, liste: listeGesten }], tasten: [K.mobi, K.karte, K.lampe, K.helm, K.visier] },
    { id: 'umgebung', n: 'Umgebung', g: 'liste', liste: listeUmgebung, kopf: () => W.ort.length ? W.ort[W.ort.length - 1] : U('Ort unbekannt'), werte: fussWerte, balken: fussBalken, tasten: fussTasten }
  ],
  trading: [
    { id: 'routen', n: 'Routen', g: 'liste', zh: 2, hd: true, liste: listeRouten, kopf: () => U('Handelspotenzial'), werte: wHandel, balken: bAlle,
      tasten: [{ n: 'Sortierung', f: R => { R.S.ab = 0; HD.naechste('sort', HD.SORT); }, z: () => [hdSort(), 0] }, { n: 'Einkauf ab', f: R => { R.S.ab = 0; HD.naechste('ab', HD.AB); }, z: () => [U((HD.AB.find(x => x[0] === HD.f.ab) || HD.AB[0])[1]), 0] },
        { n: 'Bestand egal', f: () => { const an = !(HD.f.lager && HD.f.bedarf); HD.setze({ lager: an, bedarf: an }); }, z: () => zust(!!(HD.f.lager && HD.f.bedarf), 'ja', 'nein') }, { n: 'Filter', f: () => HD.filter(), z: () => { const n = HD.aktiv(); return [n ? UF('aktiv: {0}', n) : 'öffnen', n ? 1 : 0]; } },
        { n: 'An Bord', f: R => { R.S.art = R.S.art === 'fracht' ? '' : 'fracht'; R.S.ab = 0; }, z: R => { const n = ((HD.r || {}).fracht || []).filter(x => x.ziele && x.ziele.length).length; return [n ? UF('{0} offen', n) : 'nichts', R.S.art === 'fracht' && n ? 1 : 0]; } },
        { n: 'Rückfracht', f: R => { R.S.ab = 0; HD.setze({ rueck: !HD.f.rueck }); }, z: () => zust(!!HD.f.rueck, 'ja', 'nein') }, null, blaettern] },
    { id: 'log', n: 'Logbuch', g: 'liste', zh: 2, hd: true, liste: listeLog, kopf: () => U('Handelslog'), werte: wHandel, balken: bAlle,
      tasten: [{ n: 'Status', f: R => { const i = HD_FILTER.findIndex(x => x[0] === (R.S.art || '')); R.S.art = HD_FILTER[(i + 1) % HD_FILTER.length][0]; R.S.ab = 0; }, z: R => [U((HD_FILTER.find(x => x[0] === (R.S.art || '')) || HD_FILTER[0])[1]), R.S.art ? 1 : 0] },
        { n: 'Einkauf eintragen', f: () => HD.kauf(), z: () => ['öffnen', 0] }, { n: 'Eigene Routen', f: () => HD.strecken(), z: () => { const n = (HD.z && HD.z.strecken || []).length; return [n ? String(n) : 'öffnen', 0]; } }, null, null, null, null, blaettern] },
    { id: 'finanzen', n: 'Finanzen', g: 'liste', zh: 2, hd: true, liste: listeFinanzen, kopf: () => U('Kassenbuch'), werte: wHandel, balken: bAlle,
      tasten: [{ n: 'Tage', f: () => HD.setze({ zeit: 'tag' }), z: () => zust(HD.f.zeit === 'tag', 'gewählt', '') }, { n: 'Wochen', f: () => HD.setze({ zeit: 'woche' }), z: () => zust(HD.f.zeit === 'woche', 'gewählt', '') }, { n: 'Monate', f: () => HD.setze({ zeit: 'monat' }), z: () => zust(HD.f.zeit === 'monat', 'gewählt', '') },
        { n: 'Buchung eintragen', f: () => HD.buchung(), z: () => ['öffnen', 0] }, { n: 'Auswertung', f: () => HD.auswertung(), z: () => ['öffnen', 0] }, null, null, blaettern] }
  ],
  inventar: [
    { id: 'plaene', n: 'Blueprints', g: 'liste', zh: 2, inv: true, liste: listePlaene, kopf: () => U('Blueprints'), werte: wInventar, balken: bAlle,
      tasten: [{ n: 'Gruppe', f: R => { R.S.ab = 0; INV.naechste('art', INV.ARTEN); }, z: () => [invName(INV.ARTEN, INV.f.art), INV.f.art ? 1 : 0] }, { n: 'Sortierung', f: R => { R.S.ab = 0; INV.naechste('sortP', INV.SORT_P); }, z: () => [invName(INV.SORT_P, INV.f.sortP), 0] },
        { n: 'Suchen', f: R => { R.S.ab = 0; INV.suchen(); }, z: () => [INV.such ? '„' + INV.such + '“' : 'öffnen', INV.such ? 1 : 0] }, { n: 'Eintragen', f: () => INV.planNeu(), z: () => ['öffnen', 0] }, { n: 'Info', f: () => INV.infoPlaene(), z: () => ['öffnen', 0] }, null, null, blaettern] },
    { id: 'flotte', n: 'Schiffe', g: 'liste', zh: 2, inv: true, minute: true, liste: listeFlotte, kopf: () => U('Eigene Schiffe'), werte: wInventar, balken: bAlle,
      tasten: [{ n: 'Sortierung', f: R => { R.S.ab = 0; INV.naechste('sortS', INV.SORT_S); }, z: () => [invName(INV.SORT_S, INV.f.sortS), 0] }, { n: 'Eintragen', f: () => INV.schiffNeu(), z: () => ['öffnen', 0] }, { n: 'Info', f: () => INV.infoSchiffe(), z: () => ['öffnen', 0] }, null, null, null, null, blaettern] }
  ]
};
// Diese Reiter brauchen ein Fahrzeug: zu Fuß zeigen ihre Blätter ein Ruhebild
for (const id of ['flug', 'kampf', 'turret', 'scan', 'bergbau', 'bergung', 'tanken', 'quantum']) for (const b of BLAETTER[id]) b.fz = true;
for (const id in BLAETTER) for (const b of BLAETTER[id]) for (const t of b.tafeln || []) t.g = 'liste';
// Blätter eines Reiters, die es gerade gibt
export const blaetterVon = id => (BLAETTER[id] || BLAETTER.flug).filter(b => !b.da || b.da());
export const blattName = b => typeof b.n === 'function' ? b.n() : b.n;
// Texte, die als Zustand einer Taste oder als Wert erscheinen und im Quelltext nur zusammengesetzt vorkommen (für das Wörterbuch)
export const WORTE = ['ein', 'aus', 'an', 'offen', 'zu', 'verriegelt', 'entriegelt', 'gekoppelt', 'entkoppelt', 'aktiv', 'n/v', 'gewählt', 'fest', 'frei', 'Nachlauf', 'Vorhalt', 'Raketen', 'Kanonen', 'ja', 'nein', 'öffnen', 'nichts', 'bereit', 'Störung', 'Senden', ...Object.values(FAHRWERK), ...Object.values(QT_WORT), ...TOX];
