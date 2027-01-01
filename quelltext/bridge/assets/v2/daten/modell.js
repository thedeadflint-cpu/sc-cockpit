/* Modell der Version 2: bringt ein Datenpaket des Spiels (so, wie das Programm es unter /events sendet) auf die Werte,
   die die Geräte zeigen. Alle Geräte lesen dasselbe Objekt W. Was das Spiel nicht meldet, steht als null da und
   erscheint in der Anzeige als Strich: Hier wird nichts geschätzt und nichts erfunden.
   Regeln, die für alle Ansichten gelten (Triebwerksmeldungen nur im SCM-Modus, Arbeitsplatz im Turm eines Bergbauschiffs,
   Energie-Warnung, Geräte für Interdiction und EMP), kommen aus dem gemeinsamen Teil der Seite (ui/gemeinsam.js). */
import { U, zahl } from '../kern/zeichner.js';

// Meldeleuchten des Fahrzeugs: Schlüssel des Spiels, Kürzel auf der Kappe, Name darunter
export const LAMPEN = [['pwr', 'PWR', 'Energie'], ['wpn', 'WPN', 'Waffen'], ['thr', 'THR', 'Schub'], ['shld', 'SHLD', 'Schild'], ['cool', 'COOL', 'Kühlung'],
  ['qdrv', 'QDRV', 'Quantum'], ['radr', 'RADR', 'Erfasst'], ['prox', 'PROX', 'Nähe'], ['hit', 'HIT', 'Treffer'], ['misl', 'MISL', 'Rakete']];
// Anlagen: eigener Schlüssel, Name, Feld des Spiels (vehicle.state.power), zugehörige Meldeleuchte (die Sensoren haben keine:
// RADR meldet, dass ein fremdes Radar uns erfasst, siehe LEUCHTEN in gemeinsam.js)
export const ANLAGEN = [['kraftwerk', 'Kraftwerk', 'powerplants', 'pwr'], ['triebwerke', 'Triebwerke', 'engines', 'thr'], ['waffen', 'Waffen', 'weapons', 'wpn'], ['kuehler', 'Kühler', 'coolers', 'cool'],
  ['leben', 'Lebenserh.', 'lifeSupport', ''], ['schwerkraft', 'Schwerkraft', 'gravityGenerators', ''], ['sensoren', 'Sensoren', 'sensors', ''], ['schildgen', 'Schildgen.', 'shieldGenerators', 'shld'], ['emitter', 'Schildemit.', 'shieldEmitters', '']];

const RX_ENUM = /^(?:[A-Z_]*?_STATE_|ACTOR_OPERATOR_MODE_|VEHICLE_MASTER_MODE_|ACTOR_CREW_ROLE_|COUNTERMEASURE_TYPE_|VEHICLE_TYPE_)/;
const ENUMS = Object.create(null);
export const en = s => s ? (ENUMS[s] || (ENUMS[s] = String(s).replace(RX_ENUM, ''))) : '';
const anteil = v => zahl(v) ? Math.max(0, Math.min(1, v)) * 100 : null;
const mass = g => g && zahl(g.current) ? (zahl(g.max) && g.max > 0 ? g.current / g.max * 100 : g.current) : null;
// Aus „pub_euw1b_13459838_100“ wird „EUW1B-100“: Region und laufende Nummer genügen.
export const shardKurz = s => { if (!s) return '--'; const p = String(s).replace(/^pub_/i, '').split('_'); return (p.length >= 3 ? p[0] + '-' + p[p.length - 1] : p.join('-')).toUpperCase(); };

/* ---------------------------------------------------------------- Datentabellen des Programms: Schiffe und Waffen */
let SD = { d: {} }, SDn = null, WD = { k: {}, n: {} };
const sMerk = new Map(), wMerk = new Map();
export const DATEN = { stand: '', quelle: '' };
export function ladeDaten() {
  const hol = (u, f) => fetch(u).then(r => r.ok ? r.json() : null).then(j => { if (j) f(j); }).catch(() => {});
  return Promise.all([
    hol('/daten/schiffe.json', j => { if (j.d) { SD = j; SDn = null; sMerk.clear(); } }),
    hol('/daten/waffen.json', j => { if (j.k) { WD = j; wMerk.clear(); DATEN.stand = typeof DATUM === 'function' ? DATUM((j.meta && j.meta.stand) || '') : (j.meta && j.meta.stand) || ''; DATEN.quelle = (j.meta && j.meta.quelle) || ''; } })
  ]);
}
// Schiffsdaten zu einem Klassennamen, ersatzweise zum Anzeigenamen; null ohne Eintrag
export function schiffsDaten(klasse, name) {
  const merk = klasse + '|' + name; if (sMerk.has(merk)) return sMerk.get(merk);
  let rec = SD.d[String(klasse).toLowerCase()] || null;
  if (!rec && name) { if (!SDn) { SDn = {}; for (const k in SD.d) SDn[String(SD.d[k].n).toLowerCase()] = SD.d[k]; } rec = SDn[String(name).toLowerCase()] || null; }
  sMerk.set(merk, rec); return rec;
}
const huebsch = cls => cls.split('_').filter(Boolean).map(p => p.length <= 4 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1)).join(' ');
// Das Spiel meldet Waffen als Klasse plus Nummer (BEHR_LaserCannon_S2_834300373229). Daraus wird der Anzeigename.
export function waffenInfo(roh) {
  let c = wMerk.get(roh); if (c) return c;
  const cls = String(roh).replace(/_\d{5,}$/, '').toLowerCase(); let rec = WD.k[cls];
  if (!rec) { const k2 = WD.n[String(roh).toLowerCase().replace(/[^a-z0-9]/g, '')]; if (k2) rec = WD.k[k2]; }
  // Tabelle: [Name, Größe, Alpha, DPS, Dauer-DPS, Reichweite m, Projektil m/s, Schuss/min, Schadensart]. Werte ab Werk, 0 heißt „keine Angabe“.
  const w = i => rec && typeof rec[i] === 'number' && rec[i] > 0 ? rec[i] : null;
  c = rec ? { n: rec[0], s: rec[1], alpha: w(2), dps: w(3), dauer: w(4), rng: w(5), tempo: w(6), rpm: w(7), art: rec[8] || '', ok: true } : { n: /_/.test(roh) ? huebsch(cls) : String(roh), ok: false };
  wMerk.set(roh, c); return c;
}

/* ---------------------------------------------------------------- Die Werte */
const leerSchild = () => ({ da: false, n: 0, v: null, h: null, l: null, r: null, ges: null, bogen: [], seiten: [] });
const BOGEN = { 4: [['v', -42, 42], ['r', 48, 132], ['h', 138, 222], ['l', 228, 312]], 2: [['v', -86, 86], ['h', 94, 266]], 1: [['v', -176, 176]] };
const SEITEN = { v: 'Vorn', r: 'Rechts', h: 'Heck', l: 'Links' }, SEITEN_KURZ = { v: 'V', r: 'R', h: 'H', l: 'L' };
export const W = {
  ok: false, status: 'starting', detail: '', demo: false, spiel: '', seit: 0, folge: 0, start: Date.now(), version: '',
  zuFuss: true, schiff: '', klasse: '', art: '', rolle: '', rolleRoh: '', rolleSchiff: '', sitz: '', spieler: '', sd: null, geraet: null,
  lang: null, breit: null, masse: null, scu: null, scm: null, boostMax: null, rumpfHP: null, panzerHP: null, schildHP: null,
  ort: [], koerper: '', recht: '', crime: 0, ruhezone: false, lage: '',
  op: '', mm: '', modus: '', bereit: false, auto: 'fuss', arbeit: '', energie: '',
  tempo: null, hoehe: null, radar: null, steigen: null, kurs: null, kursRoh: null, g: null, gSpitze: null, boost: null, boostAn: false, dichte: null, nah: false,
  h2: null, qt: null, schild: leerSchild(), rumpf: null,
  leuchten: {}, meld: {}, anlagen: {}, strom: false, gelandet: false, fahrwerk: '', licht: false, tuer: '', schloss: '', ifcs: null,
  waffen: [], satz: '', taeusch: null, stoer: null, wset: null,
  pilot: { gesund: null, o2: null, puls: null, temp: null, hunger: null, durst: null, rausch: null, tot: false },
  umwelt: { temp: null, strahlung: null, luft: null, schwerkraft: null, druck: null },
  auftrag: { da: false, id: '', rev: 0, geber: '', titel: '', ziel: '', erledigt: 0, gesamt: 0, rest: null },
  sprung: { zs: '', ziel: '', strecke: null, rest: null, eta: null, spule: null, eichung: null, tunnel: null },
  konto: null, server: { shard: '--', sfps: null, ping: null, fps: null, verlust: null }, glog: null
};
for (const [k] of LAMPEN) { W.leuchten[k] = 0; W.meld[k] = ''; }
for (const [k] of ANLAGEN) W.anlagen[k] = null;

// Kein Datenpaket (Programm oder Spiel nicht erreichbar, Hauptmenü): alle Messwerte fallen auf „nicht gemeldet“
export function leere() {
  const p = W.pilot.tot;
  Object.assign(W, { ok: false, zuFuss: true, schiff: '', klasse: '', art: '', rolle: '', rolleRoh: '', rolleSchiff: '', sitz: '', sd: null, geraet: null, lang: null, breit: null, masse: null, scu: null, scm: null, boostMax: null,
    rumpfHP: null, panzerHP: null, schildHP: null, ort: [], koerper: '', recht: '', crime: 0, ruhezone: false, lage: '', op: '', mm: '', modus: '', bereit: false, auto: 'fuss', arbeit: '', energie: '',
    tempo: null, hoehe: null, radar: null, steigen: null, kurs: null, kursRoh: null, g: null, gSpitze: null, boost: null, boostAn: false, dichte: null, nah: false, h2: null, qt: null, schild: leerSchild(), rumpf: null,
    strom: false, gelandet: false, fahrwerk: '', licht: false, tuer: '', schloss: '', ifcs: null, waffen: [], satz: '', taeusch: null, stoer: null, wset: null, konto: null });
  for (const [k] of LAMPEN) { W.leuchten[k] = 0; W.meld[k] = ''; }
  for (const [k] of ANLAGEN) W.anlagen[k] = null;
  W.pilot = { gesund: null, o2: null, puls: null, temp: null, hunger: null, durst: null, rausch: null, tot: p };
  W.umwelt = { temp: null, strahlung: null, luft: null, schwerkraft: null, druck: null };
  W.auftrag = { da: false, id: '', rev: 0, geber: '', titel: '', ziel: '', erledigt: 0, gesamt: 0, rest: null };
  W.sprung = { zs: '', ziel: '', strecke: null, rest: null, eta: null, spule: null, eichung: null, tunnel: null };
  W.server = { shard: '--', sfps: null, ping: null, fps: null, verlust: null };
}

const ROLLE = { PILOT: 'Pilot', GUNNER: 'Schütze', CREW: 'Besatzung' }, ART = { SPACESHIP: 'Raumschiff', GROUND: 'Bodenfahrzeug', GRAVLEV: 'Schwebefahrzeug', BOAT: 'Boot' };
const MODUS = { NAVIGATION: 'NAV', SCM: 'SCM', STEALTH: 'STEALTH' };
// Der Himmelskörper im Standort: der tiefste Eintrag, dessen Kennung wie ein Planet oder Mond aussieht (Stanton2, Stanton2b),
// sonst der letzte Eintrag. Er gibt dem Schema des Himmelskörpers nur Namen und Startwert.
const koerperVon = h => { for (let i = h.length - 1; i >= 1; i--) if (/^[a-z]+\d+[a-z]?$/i.test(h[i].id || '')) return h[i].displayName || h[i].id; return h.length ? h[h.length - 1].displayName || h[h.length - 1].id || '' : ''; };

export function leite(f) {
  const a = f.actor || {}, s = a.state || {}, v = (f.vehicle && f.vehicle.state) || null, vit = a.vitals || {}, env = a.environment || {}, spiel = f.game || {}, dbg = spiel.debug || null, jetzt = Date.now();
  W.ok = true; W.f = f; W.seit = performance.now(); W.spiel = en(spiel.state); W.folge = f.header && zahl(+f.header.sequence) ? +f.header.sequence : W.folge + 1;
  W.zuFuss = !v; W.op = en(s.operatorMode); W.rolleRoh = en(s.crewRole); W.rolle = ROLLE[W.rolleRoh] || ''; W.sitz = s.seatName || ''; W.spieler = s.playerName || '';
  W.konto = zahl(+s.uecBalance) && s.uecBalance != null ? +s.uecBalance : null; W.crime = +s.crimeStat || 0;
  // Standort
  const L = s.location || null, h = (L && L.hierarchy) || [];
  W.ort = h.map(x => x.displayName || x.id || '').filter(Boolean); W.koerper = koerperVon(h); W.recht = L && L.jurisdiction ? L.jurisdiction.displayName || L.jurisdiction.id || '' : ''; W.ruhezone = !!(L && L.armisticeZone);
  // Pilot und Umgebung
  const p = W.pilot; p.gesund = vit.health && zahl(vit.health.current) ? vit.health.current : null; p.o2 = mass(vit.oxygen); p.puls = zahl(vit.heartRate) ? vit.heartRate : null;
  p.temp = vit.bodyTemperature && zahl(vit.bodyTemperature.current) ? vit.bodyTemperature.current : null; p.hunger = mass(vit.hunger); p.durst = mass(vit.thirst); p.rausch = zahl(vit.intoxicationLevel) ? vit.intoxicationLevel : null;
  const u = W.umwelt; u.temp = zahl(env.externalTemperature) ? env.externalTemperature : null; u.strahlung = zahl(env.ambientRadiationRate) ? env.ambientRadiationRate : null; u.luft = typeof env.breathableAtmosphere === 'boolean' ? env.breathableAtmosphere : null;
  u.schwerkraft = zahl(vit.gravity) ? vit.gravity : null; u.druck = zahl(vit.pressure) ? vit.pressure : null;
  // Auftrag. Titel und Ziel laufen wie in den anderen Ansichten durch die Übersetzung (die Texte der Demo stehen im Wörterbuch)
  const tc = s.trackedContract, D = tc && tc.details, A = W.auftrag;
  if (D) { A.da = true; A.id = D.contractId || D.title || ''; A.rev = +tc.revision || 0; A.geber = D.giverName || ''; A.titel = T(D.title || ''); A.ziel = T((D.currentObjective && D.currentObjective.text) || ''); A.erledigt = +D.objectivesCompleted || 0; A.gesamt = +D.objectivesTotal || 0; A.rest = D.endsAtUnixMs ? Math.max(0, (+D.endsAtUnixMs - jetzt) / 1000) : null; }
  else { A.da = false; A.id = ''; A.rev = 0; A.geber = ''; A.titel = ''; A.ziel = ''; A.erledigt = 0; A.gesamt = 0; A.rest = null; }
  // Server und Netz
  const sv = W.server; sv.shard = dbg ? shardKurz(dbg.shardName || dbg.shardId) : '--'; sv.fps = dbg && zahl(dbg.fps) ? dbg.fps : null; sv.sfps = dbg && dbg.server && zahl(dbg.server.fps) ? dbg.server.fps : null;
  sv.ping = dbg && dbg.network && zahl(dbg.network.pingMs) ? dbg.network.pingMs : null; sv.verlust = dbg && dbg.network && zahl(dbg.network.packetLossPercent) ? dbg.network.packetLossPercent : null;
  // Fahrzeug
  if (typeof LEUCHTEN === 'object') LEUCHTEN.neu(v);
  if (typeof SCHADEN === 'object') SCHADEN.neu(v, W.demo);   // Anlagen und geschätzte Trefferseite für das Schiffsbild (gemeinsam.js)
  if (typeof GEFECHT === 'object') GEFECHT.neu(v);            // Veränderung des Rumpfs für die reduzierte Kampfansicht (Testfunktion, gemeinsam.js)
  if (!v) {
    Object.assign(W, { schiff: '', klasse: '', art: '', rolleSchiff: '', sd: null, geraet: null, lang: null, breit: null, masse: null, scu: null, scm: null, boostMax: null, rumpfHP: null, panzerHP: null, schildHP: null, mm: '', modus: '', bereit: false,
      tempo: null, hoehe: null, radar: null, steigen: null, kurs: null, kursRoh: null, g: null, gSpitze: null, boost: null, boostAn: false, dichte: null, nah: false, h2: null, qt: null, schild: leerSchild(), rumpf: null, strom: false, gelandet: false, fahrwerk: '',
      licht: false, tuer: '', schloss: '', ifcs: null, waffen: [], satz: '', taeusch: null, stoer: null, wset: null, arbeit: '', energie: '', lage: 'Zu Fuß', auto: 'fuss' });
    for (const [k] of LAMPEN) { W.leuchten[k] = 0; W.meld[k] = ''; }
    for (const [k] of ANLAGEN) W.anlagen[k] = null;
    W.sprung = { zs: '', ziel: '', strecke: null, rest: null, eta: null, spule: null, eichung: null, tunnel: null };
    return W;
  }
  W.klasse = v.className || ''; W.schiff = v.name || v.className || ''; W.art = ART[en(v.type)] || '';
  const sd = W.sd = schiffsDaten(W.klasse, W.schiff); W.geraet = typeof GERAET === 'object' ? GERAET.von(sd) : null;
  W.rolleSchiff = sd ? sd.role || '' : ''; W.lang = sd && zahl(sd.l) ? sd.l : null; W.breit = sd && zahl(sd.w) ? sd.w : null; W.masse = sd && zahl(sd.mass) ? sd.mass / 1000 : null; W.scu = sd && zahl(sd.cargo) ? sd.cargo : null;
  W.scm = sd && zahl(sd.scm) ? sd.scm : null; W.boostMax = sd && zahl(sd.boost) ? sd.boost : null; W.rumpfHP = sd && zahl(sd.hull) ? sd.hull : null; W.panzerHP = sd && zahl(sd.armor) ? sd.armor : null; W.schildHP = sd && zahl(sd.shield) ? sd.shield : null;
  const fl = v.flight || {}, ins = fl.instruments || null, fst = fl.state || null;
  W.ifcs = fl.settings || null; W.gelandet = !!(fst && fst.isLanded); W.fahrwerk = fst ? en(fst.gear) : '';
  W.mm = v.masterMode ? en(v.masterMode.mode) : ''; W.modus = MODUS[W.mm] || (W.mm || '--'); W.bereit = !!(v.masterMode && v.masterMode.spooled);
  // Höhen: Das Spiel meldet im freien Raum teils die größte darstellbare Zahl statt „kein Wert“. Solche Werte gelten als nicht vorhanden.
  W.nah = !!(ins && zahl(ins.altitude) && Math.abs(ins.altitude) < 1e9);
  W.tempo = ins && zahl(ins.speed) ? ins.speed : null; W.hoehe = W.nah ? ins.altitude : null;
  { const ra = ins ? ins.radarAltitude : null; W.radar = zahl(ra) && ra > 0 && ra < 1e9 ? ra : null; }
  W.steigen = ins && zahl(ins.verticalSpeedIndicator) ? ins.verticalSpeedIndicator : null; W.kurs = W.nah && zahl(ins.heading) ? ((ins.heading % 360) + 360) % 360 : null;
  W.kursRoh = ins && zahl(ins.heading) ? ((ins.heading % 360) + 360) % 360 : null; // auch im freien Raum, falls das Spiel dort einen Kurs meldet: nur für die Drehung der Grafik
  W.g = ins && ins.gMeter && zahl(ins.gMeter.current) ? REISE.g(ins.gMeter.current) : null; W.gSpitze = ins && ins.gMeter && zahl(ins.gMeter.max) ? REISE.spitze(ins.gMeter.max) : null;   // ohne die 204 G des Sprungtunnels
  W.boost = ins && ins.boost ? anteil(ins.boost.reserves) : null; W.boostAn = !!(ins && ins.boost && ins.boost.engaged); W.dichte = ins && zahl(ins.atmosphericDensity) ? ins.atmosphericDensity : null;
  W.h2 = ins ? anteil(ins.hydrogenFuel) : null; W.qt = ins ? anteil(ins.quantumFuel) : null;
  // Schild: eine, zwei oder vier Seiten (vorn, hinten, links, rechts)
  const sh = v.shields || null, S = W.schild = leerSchild();
  if (sh) {
    const fa = Array.isArray(sh.faces) ? sh.faces : [], n = fa.length >= 4 ? 4 : fa.length >= 2 ? 2 : 1;
    S.da = true; S.n = n; S.ges = anteil(sh.level);
    S.v = anteil(fa.length ? fa[0] : sh.level); if (n >= 2) S.h = anteil(fa[1]); if (n === 4) { S.l = anteil(fa[2]); S.r = anteil(fa[3]); }
    S.bogen = BOGEN[n]; S.seiten = BOGEN[n].map(b => [b[0], n === 1 ? 'Schild' : SEITEN[b[0]], n === 1 ? 'S' : SEITEN_KURZ[b[0]]]);
  }
  W.rumpf = anteil(v.health);
  // Meldeleuchten (thr zählt nur im SCM-Modus, siehe LEUCHTEN in gemeinsam.js) und Energie der Anlagen
  const an = typeof LEUCHTEN === 'object' ? LEUCHTEN.meld(v) : v.annunciators;
  for (const [k] of LAMPEN) { const st = an ? en(an[k]) : ''; W.meld[k] = st; W.leuchten[k] = /^MAJOR/.test(st) ? 2 : /^MINOR/.test(st) ? 1 : 0; }
  const pw = v.power || null; W.strom = !!pw;
  for (const [k, , feld] of ANLAGEN) W.anlagen[k] = pw && typeof pw[feld] === 'boolean' ? (pw[feld] ? 1 : 0) : null;
  W.licht = !!v.lightsEnabled; W.tuer = v.doors ? en(v.doors.openState) : ''; W.schloss = v.doors ? en(v.doors.lockState) : '';
  // Waffen und Gegenmaßnahmen
  const wp = f.weapons || null;
  W.wset = wp ? wp.settings || null : null; W.satz = wp ? T(wp.presetName || '') : '';
  W.waffen = wp && Array.isArray(wp.weapons) ? wp.weapons.map(w => { const i = waffenInfo(w.name || ''); return { name: i.n, gr: i.s ? 'S' + i.s : '', bereit: !!w.readyToFire, an: !!w.isPowered, imSatz: !!w.containedInPreset, werk: i.ok ? i : null }; }) : [];
  W.taeusch = null; W.stoer = null;
  for (const c of (wp && wp.countermeasures) || []) { const t = en(c.type); if (t === 'DECOY') W.taeusch = +c.amount || 0; else if (t === 'NOISE') W.stoer = +c.amount || 0; }
  // Quantumantrieb
  const q = v.quantumTravel || null, Q = W.sprung;
  Q.zs = q ? en(q.state) : ''; Q.ziel = q && q.destination ? q.destination.displayName || q.destination.id || '' : ''; Q.eta = q && zahl(q.etaSeconds) ? q.etaSeconds : null;
  Q.rest = q && zahl(q.remainingDistanceM) && q.remainingDistanceM < 1e15 ? q.remainingDistanceM : null; Q.spule = q ? anteil(q.spoolRatio) : null; Q.eichung = q ? anteil(q.calibrationRatio) : null;
  if (Q.zs !== 'TRAVELING') Q.strecke = null; else if (Q.rest !== null && (Q.strecke === null || Q.rest > Q.strecke)) Q.strecke = Q.rest; // Strecke des Sprungs: die größte gemeldete Reststrecke
  // Sprungtunnel zwischen zwei Sternsystemen: Der Antrieb meldet darin IDLE, erkannt hat ihn REISE (gemeinsamer Teil der Seite). eta ist geschätzt.
  const TU = REISE.tunnel; Q.tunnel = TU ? { von: TU.von, nach: TU.nach || TU.ziel } : null;
  if (TU) { Q.zs = 'TUNNEL'; Q.ziel = TU.nach || TU.ziel; Q.eta = REISE.rund(); Q.restText = REISE.restText(); Q.rest = null; }
  // Lage in einem Wort, Arbeitsplatz, Energie-Warnung, Reiter der Automatik
  W.lage = TU ? 'Im Sprungtunnel' : Q.zs === 'TRAVELING' ? 'Im Sprung' : W.gelandet ? 'Gelandet' : W.nah ? 'Nahe Himmelskörper' : 'Im Raum';
  W.arbeit = typeof PLATZ === 'object' ? PLATZ.arbeit(W.op, W.rolleRoh, sd) : '';
  W.energie = typeof ENERGIE === 'object' && ENERGIE.art(W.op) ? ENERGIE.luecke(v) : '';
  W.auto = autoReiter();
  return W;
}
// Welchen Reiter die Automatik zeigt (dieselbe Regel wie in den anderen Ansichten)
function autoReiter() {
  if (W.zuFuss) return 'fuss';
  if (W.arbeit) return W.arbeit === 'mine' ? 'bergbau' : 'bergung';
  if (W.op === 'TURRET' || W.rolleRoh === 'GUNNER') return 'turret';
  switch (W.op) { case 'COMBAT': case 'MISSILE': return 'kampf'; case 'SCANNING': return 'scan'; case 'REFUEL': return 'tanken'; case 'QUANTUM_NAVIGATION': return 'quantum'; }
  if (W.sprung.zs === 'ALIGNING' || W.sprung.zs === 'TRAVELING' || W.sprung.tunnel) return 'quantum';
  return 'flug';
}

/* ---------------------------------------------------------------- Texte zu den Zuständen */
export const QT_WORT = { OFF: 'Aus', IDLE: 'Bereit', ALIGNING: 'Richtet aus', TRAVELING: 'Im Sprung', TUNNEL: 'Im Tunnel', COOLDOWN: 'Kühlt ab' };
export const STATUS_KURZ = { connected: 'LIVE', demo: 'DEMO', starting: 'START', game_offline: 'WARTE', need_passphrase: 'PASSPHRASE', auth_failed: 'ABGELEHNT', no_passphrase_yet: 'WARTE', schema_mismatch: 'DATEN', bridge_offline: LX('GETRENNT', 'OFFLINE') };
// Zustand der Verbindung in zwei Zeilen für die Laufschrift (dieselben Aussagen wie in den anderen Ansichten)
export const STATUS_TEXT = {
  starting: ['Start', 'Verbinde mit dem Programm.'], game_offline: ['Warte auf Spiel', 'Starte Star Citizen und stelle in den Optionen „Game Telemetry“ auf Ja.'],
  need_passphrase: ['Passphrase fehlt', 'Keine Passphrase im Spielprofil gefunden. Trage sie in den Optionen unter Verbindung ein.'],
  auth_failed: ['Passphrase abgelehnt', 'Das Spiel hat die Passphrase nicht angenommen. Aktuelle unter Optionen, Verbindung eintragen.'],
  no_passphrase_yet: ['Spiel nicht bereit', 'Das Spiel hat noch keine Passphrase erzeugt. Öffne im Spiel die Optionen (Comms, FOIP, VR).'],
  schema_mismatch: ['Daten unlesbar', 'Die Daten passen nicht zur Spielversion. Ersetze die .proto-Dateien aus der aktuellen SDK.'],
  bridge_offline: ['Keine Verbindung', 'Das Programm SC Cockpit läuft nicht oder ist von diesem Gerät aus nicht erreichbar.'],
  connected: ['Verbunden', 'Datenverbindung steht.'], demo: ['Demo', 'Demo-Daten aktiv.']
};
/* Das letzte Datenpaket des Spiels ist älter als zehn Sekunden (LEUCHTEN.alt im gemeinsamen Teil der Seite, seit 5.15.2). Die Regie nimmt
   dann die Raketenwarnung zurück, weil offen ist, ob die Rakete noch kommt. Eine Anzeige, die sonst „Keine Bedrohung“ oder „Keine
   Warnleuchte an“ schriebe, schreibt in dieser Zeit „Keine Daten“: Entwarnung gibt nur das Spiel. Die Demo kennt keine alten Daten. */
export const datenAlt = () => !W.demo && typeof LEUCHTEN === 'object' && LEUCHTEN.alt();
export const statusMarke = () => W.demo ? 'DEMO' : W.status === 'connected' && !W.ok ? (W.spiel === 'LOADING' ? U('LADEN') : W.spiel === 'FRONT_END' ? U('MENÜ') : U('WARTE')) : U(STATUS_KURZ[W.status] || 'WARTE');
