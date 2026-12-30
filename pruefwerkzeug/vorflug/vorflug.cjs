/* Prüft die Regel des Vorflugchecks (VORFLUG in quelltext/ui/gemeinsam.js) ohne Browser und ohne Spiel:
   node pruefwerkzeug/vorflug/vorflug.cjs
   Der Baustein wird aus der Quelle gelesen, zusammen mit den Regeln, auf die er sich stützt (LEUCHTEN, ABWEHR, WARTUNG), und
   bekommt ein nachgebautes Profil und eine eigene Uhr. Geprüft werden die Schalter, die Schwellen (Vorgaben, Eingaben, kaputte
   Profile), das gemerkte Soll je Schiff und Sitz, jede Zeile der Prüfung und der Hinweis beim Abheben. */
const fs = require('fs'), path = require('path');
const quelle = fs.readFileSync(path.join(__dirname, '../../quelltext/ui/gemeinsam.js'), 'utf8');
const stueck = name => { const a = quelle.indexOf('\nconst ' + name + ' = {'); if (a < 0) throw new Error(name + ' fehlt'); const e = quelle.indexOf('\n};', a); return quelle.slice(a, e + 3); };
let uhr = 1000;
const performance = { now: () => uhr };
// Profil des Browsers, nachgebaut: n zählt, wie oft gespeichert wurde
const profil = d => ({ d: d || {}, n: 0, save() { this.n++; } });
// T: Übersetzung, hier ein Stempel, damit sichtbar wird, was übersetzt wurde
const bau = (PROF, T) => new Function('performance', 'PROF', 'T', 'LX', ['LEUCHTEN', 'ABWEHR', 'WARTUNG', 'VORFLUG'].map(stueck).join('\n') + '\nreturn {VORFLUG, LEUCHTEN, WARTUNG};')(performance, PROF, T || (s => s), de => de);
const neu = (d, T) => { const P = profil(d), B = bau(P, T); return { P, V: B.VORFLUG, L: B.LEUCHTEN, W: B.WARTUNG }; };

let gut = 0, schlecht = 0;
const ok = (b, was) => { if (b) gut++; else { schlecht++; console.log('FEHLER: ' + was); } };
const gleich = (a, b, was) => ok(JSON.stringify(a) === JSON.stringify(b), `${was}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const VORGABE = { schild: [95, 50], rumpf: [99, 75], h2: [90, 25], qt: [90, 20], decoy: [99, 25], noise: [99, 25] };
const ALLE = ['schild', 'rumpf', 'h2', 'qt', 'waffen', 'decoy', 'noise', 'tuer', 'anlagen', 'leuchten'];

// Ein Datenpaket, wie das Programm es der Ansicht gibt. Vorgabe: das Beispiel aus dem Wunsch (F7A Mk II, sechs Waffen, 14 Decoys, kein Noise)
const SECHS = ['BEHR_LaserCannon_S4_834300373301', 'BEHR_LaserCannon_S4_834300373302', 'KLWE_LaserRepeater_S3_834300373303', 'KLWE_LaserRepeater_S3_834300373304', 'KLWE_LaserRepeater_S3_834300373305', 'KLWE_LaserRepeater_S3_834300373306'];
const AN = k => 'ANNUNCIATOR_STATE_' + k;
function paket(o) {
  o = Object.assign({ cls: 'ANVL_Hornet_F7A_Mk2', name: 'Anvil F7A Hornet Mk II', gelandet: true, schild: 1, rumpf: 1, h2: 0.98, qt: 1, waffen: SECHS, decoy: 14, noise: 0, tuer: 'CLOSED', rolle: 'PILOT', ann: {},
    strom: { powerplants: true, engines: true, weapons: true, coolers: true, lifeSupport: true, gravityGenerators: true, sensors: true, shieldGenerators: true, shieldEmitters: true } }, o);
  const ann = {}; for (const k of ['pwr', 'wpn', 'thr', 'shld', 'cool', 'qdrv', 'radr', 'prox', 'hit', 'misl']) ann[k] = AN(o.ann[k] || 'NOMINAL');
  const vs = { name: o.name, className: o.cls, annunciators: ann, masterMode: { mode: 'MASTER_MODE_' + (o.mm || 'SCM') },
    flight: { state: { isLanded: o.gelandet, gear: 'VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED' }, instruments: { speed: 0, hydrogenFuel: o.h2 } } };
  if (o.qt !== null) vs.flight.instruments.quantumFuel = o.qt;
  if (o.schild !== null) vs.shields = { level: o.schild, faces: [o.schild, o.schild, o.schild, o.schild] };
  if (o.rumpf !== null) vs.health = o.rumpf;
  if (o.tuer !== null) vs.doors = { openState: 'DOOR_OPEN_STATE_' + o.tuer, lockState: 'DOOR_LOCK_STATE_UNLOCKED' };
  if (o.strom !== null) vs.power = o.strom;
  if (o.ohneFlug) delete vs.flight;
  if (o.ohneLeuchten) delete vs.annunciators;
  const f = { vehicle: { state: vs }, actor: { state: {} } };
  if (o.rolle !== null) f.actor.state.crewRole = 'ACTOR_CREW_ROLE_' + o.rolle;
  if (o.waffen !== null) {
    const cm = [];
    if (o.decoy !== null) cm.push({ type: 'COUNTERMEASURE_TYPE_DECOY', amount: o.decoy });
    if (o.noise !== null) cm.push({ type: 'COUNTERMEASURE_TYPE_NOISE', amount: o.noise });
    f.weapons = { presetName: '', weapons: o.waffen.map(n => ({ name: n, isPowered: true, readyToFire: true, containedInPreset: true })), countermeasures: cm };
  }
  return f;
}
const zeile = (r, k) => r.zeilen.find(x => x.k === k);
const wert = (r, k) => { const z = zeile(r, k); return z ? [z.w, z.s] : null; };
const WERK = { cm: [48, 5] }; // Werksdaten der F7A Mk II: 48 Decoys, 5 Noise

// 1 Leeres Profil: an, Hinweis beim Abheben an, alle Zeilen, alle Schwellen auf der Vorgabe, nichts wird beim Lesen gespeichert
{ const { P, V } = neu();
  ok(V.an() === true, '1 ab Werk an'); ok(V.ab() === true, '1 Hinweis beim Abheben ab Werk an');
  gleich(V.ZEILEN.map(q => q[0]), ALLE, '1 zehn Zeilen in fester Reihenfolge'); ok(ALLE.every(k => V.zeile(k)), '1 alle Zeilen gewählt');
  for (const k in VORGABE) gleich(V.schwelle(k), VORGABE[k], '1 Vorgabe ' + k);
  ok(V.SCHWELLEN.length === 6 && V.SCHWELLEN.every(v => v[0] in VORGABE), '1 genau sechs Schwellen');
  ok(V.SCHWELLEN.every(v => V.ZEILEN.some(q => q[0] === v[0] && q[1] === v[1])), '1 jede Schwelle gehört zu einer Zeile und heißt wie sie');
  ok(V.istVorgabe(), '1 istVorgabe'); gleich(V.schwelle('gibtsnicht'), [-1, -1], '1 unbekannte Schwelle');
  gleich(V.liste(), [], '1 kein Soll gemerkt'); ok(V.soll('anvl_hornet_f7a_mk2|PILOT') === null, '1 kein Soll zu lesen');
  V.pruefe(paket(), WERK); V.neu(paket(), WERK); V.pruefe(null, null); V.neu(null, null);
  ok(P.n === 0 && !('vorflug' in P.d), '1 Lesen, Prüfen und neu() schreiben nichts ins Profil'); }

// 2 Schalter: speichern je einmal, lassen Schwellen, Soll und fremde Einträge stehen. Nur die Zahl 0 heißt aus.
{ const { P, V } = neu({ schaden: 'voll', gefecht: { an: 1 }, vorflug: { s: { rumpf: [70, 30] } } });
  ok(V.an(), '2 ohne Eintrag: an'); V.schalte(false); ok(!V.an() && P.d.vorflug.an === 0 && P.n === 1, '2 aus, einmal gespeichert');
  gleich(V.schwelle('rumpf'), [70, 30], '2 Schwelle bleibt beim Ausschalten'); V.schalte(true); ok(V.an() && P.d.vorflug.an === 1 && P.n === 2, '2 an, einmal gespeichert');
  V.schalteAb(false); ok(!V.ab() && V.an() && P.d.vorflug.ab === 0 && P.n === 3, '2 Hinweis aus, Check bleibt an'); V.schalteAb(true); ok(V.ab() && P.d.vorflug.ab === 1, '2 Hinweis wieder an');
  ok(P.d.schaden === 'voll' && P.d.gefecht.an === 1, '2 fremde Einträge bleiben'); gleich(V.schwelle('rumpf'), [70, 30], '2 Schwelle bleibt');
  for (const an of [false, '0', null, undefined, '', 'aus', {}, 1, 2]) { P.d.vorflug = { an, ab: an }; ok(V.an() && V.ab(), '2 nur die Zahl 0 heißt aus: ' + JSON.stringify(an)); }
  P.d.vorflug = {}; const n = P.n;
  V.setzeZeile('noise', false); ok(!V.zeile('noise') && V.zeile('decoy') && P.d.vorflug.z.noise === 0 && P.n === n + 1, '2 Zeile abgewählt');
  V.setzeZeile('tuer', false); V.setzeZeile('noise', true); ok(V.zeile('noise') && !V.zeile('tuer') && !('noise' in P.d.vorflug.z), '2 Zeile wieder gewählt, die andere bleibt abgewählt');
  const m = P.n; V.setzeZeile('gibtsnicht', false); ok(P.n === m && !('gibtsnicht' in P.d.vorflug.z), '2 unbekannte Zeile wird nicht angelegt');
  for (const z of [[], 'x', 5, null, { noise: '0' }, { noise: false }]) { P.d.vorflug = { z }; ok(V.zeile('noise'), '2 kaputte Abwahl gilt nicht: ' + JSON.stringify(z)); } }

// 3 Stufe: verglichen wird die gerundete Zahl, „ab“ heißt gleich oder darunter. Was nicht gemeldet ist, bleibt ohne Wertung.
{ const { V } = neu(), S = (k, v) => V.stufe(k, v);
  const F = [['schild', 100, 0], ['schild', 96, 0], ['schild', 95.5, 0], ['schild', 95.49, 1], ['schild', 95, 1], ['schild', 51, 1], ['schild', 50, 2], ['schild', 0, 2],
    ['rumpf', 100, 0], ['rumpf', 99.5, 0], ['rumpf', 99, 1], ['rumpf', 76, 1], ['rumpf', 75, 2], ['rumpf', 0, 2],
    ['h2', 98, 0], ['h2', 91, 0], ['h2', 90, 1], ['h2', 26, 1], ['h2', 25, 2], ['qt', 100, 0], ['qt', 90, 1], ['qt', 21, 1], ['qt', 20, 2],
    ['decoy', 100, 0], ['decoy', 104, 0], ['decoy', 99, 1], ['decoy', 29, 1], ['decoy', 26, 1], ['decoy', 25, 2], ['decoy', 0, 2], ['noise', 100, 0], ['noise', 80, 1], ['noise', 20, 2], ['noise', 0, 2]];
  for (const [k, v, soll] of F) ok(S(k, v) === soll, `3 ${k} ${v}: Stufe ${S(k, v)} statt ${soll}`);
  for (const v of [null, undefined, NaN, Infinity, -Infinity, '12', '', {}, [], true]) ok(S('rumpf', v) === -1, '3 nicht gemeldet bleibt ohne Wertung: ' + String(v));
  ok(S('gibtsnicht', 0) === 0 && S('gibtsnicht', 50) === 0, '3 unbekannte Schwelle färbt nichts'); }

// 4 Eingaben: runden, begrenzen, die andere Grenze rückt mit, Unlesbares ändert nichts
{ const { P, V } = neu({ vorflug: { an: 0, soll: { 'x|PILOT': { t: 5, name: 'X', w: [['a', 2]], d: 3, n: 1 } } } });
  V.setze('rumpf', 0, 70); gleich(V.schwelle('rumpf'), [70, 70], '4 gelb 70 drückt rot mit'); ok(P.n === 1, '4 einmal gespeichert');
  V.setze('rumpf', 1, 85); gleich(V.schwelle('rumpf'), [85, 85], '4 rot 85 zieht gelb mit');
  V.setze('rumpf', 0, 30); gleich(V.schwelle('rumpf'), [30, 30], '4 gelb 30 drückt rot mit');
  V.setze('rumpf', 1, 10); gleich(V.schwelle('rumpf'), [30, 10], '4 rot 10 lässt gelb stehen');
  const vorher = P.n; for (const w of ['', '   ', 'abc', NaN, undefined, null, '12a', Infinity, true, [], [5], {}]) V.setze('rumpf', 0, w);
  for (const i of [2, -1, '0', null, undefined]) V.setze('rumpf', i, 55);
  gleich(V.schwelle('rumpf'), [30, 10], '4 leere und unlesbare Eingaben ändern nichts'); ok(P.n === vorher, '4 und speichern nichts');
  V.setze('qt', 0, 250); gleich(V.schwelle('qt'), [100, 20], '4 höchstens 100');
  V.setze('noise', 0, -3); gleich(V.schwelle('noise'), [0, 0], '4 nichts unter null');
  V.setze('schild', 0, 60.6); gleich(V.schwelle('schild'), [61, 50], '4 gerundet');
  V.setze('schild', 1, '12'); gleich(V.schwelle('schild'), [61, 12], '4 Zahl als Text aus dem Eingabefeld');
  const n = P.n; V.setze('gibtsnicht', 0, 5); V.setze('waffen', 0, 5); ok(P.n === n && !('gibtsnicht' in P.d.vorflug.s) && !('waffen' in P.d.vorflug.s), '4 unbekannte Schwelle wird nicht angelegt');
  ok(!V.an() && V.soll('x|PILOT').d === 3, '4 Schalter und Soll bleiben'); ok(!V.istVorgabe(), '4 nicht mehr Vorgabe');
  V.zurueck(); ok(V.istVorgabe() && !('s' in P.d.vorflug), '4 zurück auf die Vorgabe'); ok(!V.an() && V.soll('x|PILOT').d === 3, '4 zurück lässt Schalter und Soll stehen');
  for (const s of [[], 'x', 7, null, { rumpf: 'x' }, { rumpf: [] }, { rumpf: [NaN, -4] }, { rumpf: [101, 500] }, { rumpf: ['80', '40'] }]) { P.d.vorflug = { s }; gleich(V.schwelle('rumpf'), [99, 75], '4 kaputte Schwelle: Vorgabe gilt ' + JSON.stringify(s)); }
  P.d.vorflug = { s: { rumpf: [40, 80] } }; gleich(V.schwelle('rumpf'), [40, 40], '4 Rot über Gelb im Profil wird beim Lesen begrenzt'); }

// 5 Schlüssel: Klasse und Sitz
{ const { V } = neu(), K = o => V.schluessel(paket(o));
  ok(K() === 'anvl_hornet_f7a_mk2|PILOT', '5 Pilot: ' + K()); ok(K({ rolle: 'GUNNER' }) === 'anvl_hornet_f7a_mk2|GUNNER', '5 Schütze');
  ok(K({ rolle: 'CREW' }) === 'anvl_hornet_f7a_mk2|CREW', '5 Besatzung'); ok(K({ rolle: 'UNSPECIFIED' }) === 'anvl_hornet_f7a_mk2|PILOT' && K({ rolle: null }) === 'anvl_hornet_f7a_mk2|PILOT', '5 ohne Rolle gilt der Pilotensitz');
  ok(K({ cls: '' }) === 'anvil f7a hornet mk ii|PILOT', '5 ohne Klasse der Name'); ok(K({ cls: '', name: '' }) === '', '5 ohne Klasse und Namen kein Schlüssel');
  ok(V.schluessel(null) === '' && V.schluessel({}) === '' && V.schluessel({ vehicle: {} }) === '', '5 ohne Fahrzeug kein Schlüssel');
  ok(K({ cls: 'X'.repeat(200) }).length === 86, '5 überlange Klasse wird gekürzt'); }

// 6 Waffenliste: laufende Nummer fällt weg, gleiche Klassen werden gezählt, sortiert
{ const { V } = neu();
  gleich(V.waffen(paket().weapons), [['behr_lasercannon_s4', 2], ['klwe_laserrepeater_s3', 4]], '6 sechs Waffen in zwei Klassen');
  gleich(V.waffen({ weapons: [{ name: 'B_1' }, { name: 'A' }, { name: '' }, {}, null, { name: 'a_123456' }] }), [['a', 2], ['b_1', 1]], '6 kurze Endnummer bleibt, leere Namen zählen nicht');
  gleich(V.waffen(null), [], '6 ohne Waffenteil leer'); gleich(V.waffen({ weapons: 'x' }), [], '6 kaputter Waffenteil leer');
  ok(V.meldet(paket().weapons) && !V.meldet(null) && !V.meldet({}) && !V.meldet({ weapons: [], countermeasures: [] }), '6 leerer Waffenteil gilt als nicht gemeldet');
  ok(V.meldet({ weapons: [], countermeasures: [{ type: 'COUNTERMEASURE_TYPE_DECOY', amount: 0 }] }), '6 nur Täuschkörper gemeldet reicht'); }

// 7 Soll merken, lesen, vergessen, begrenzen
{ const { P, V } = neu({ vorflug: { ab: 0 } }), f = paket({ decoy: 48, noise: 5 });
  ok(V.merke(paket({ waffen: null })) === false && V.merke(paket({ waffen: [], decoy: null, noise: null })) === false && V.merke(null) === false && V.merke(paket({ cls: '', name: '' })) === false && P.n === 0, '7 ohne Meldung oder Schlüssel wird nichts gemerkt');
  const vor = Date.now(); ok(V.merke(f) === true && P.n === 1, '7 gemerkt, einmal gespeichert');
  const s = V.soll('anvl_hornet_f7a_mk2|PILOT');
  gleich([s.name, s.w, s.d, s.n], ['Anvil F7A Hornet Mk II', [['behr_lasercannon_s4', 2], ['klwe_laserrepeater_s3', 4]], 48, 5], '7 Soll gelesen'); ok(s.t >= vor && s.t <= Date.now(), '7 Zeitpunkt gemerkt');
  ok(P.d.vorflug.ab === 0, '7 andere Einstellungen bleiben'); ok(JSON.stringify(P.d.vorflug.soll).length < 220, '7 ein Soll ist klein: ' + JSON.stringify(P.d.vorflug.soll).length + ' Zeichen');
  ok(V.soll('anvl_hornet_f7a_mk2|GUNNER') === null, '7 der Turmsitz hat kein Soll'); V.merke(paket({ rolle: 'GUNNER', waffen: SECHS.slice(0, 2), decoy: null, noise: null }));
  gleich([V.soll('anvl_hornet_f7a_mk2|GUNNER').w, V.soll('anvl_hornet_f7a_mk2|GUNNER').d, V.soll('anvl_hornet_f7a_mk2|PILOT').w.length], [[['behr_lasercannon_s4', 2]], 0, 2], '7 Turmsitz eigenes Soll, Pilot unberührt');
  const L = V.liste(); gleich(L.map(x => [x.key, x.name, x.sitz, x.waffen, x.d, x.n]), [['anvl_hornet_f7a_mk2|GUNNER', 'Anvil F7A Hornet Mk II', 'GUNNER', 2, 0, 0], ['anvl_hornet_f7a_mk2|PILOT', 'Anvil F7A Hornet Mk II', 'PILOT', 6, 48, 5]], '7 Liste für die Optionen');
  ok(/^\d\d\.\d\d\.\d{4}$/.test(L[0].tag), '7 Tag als TT.MM.JJJJ: ' + L[0].tag);
  V.vergiss('anvl_hornet_f7a_mk2|GUNNER'); ok(V.soll('anvl_hornet_f7a_mk2|GUNNER') === null && V.soll('anvl_hornet_f7a_mk2|PILOT') !== null, '7 vergessen, das andere bleibt');
  const n = P.n; V.vergiss('gibtsnicht'); V.vergiss('__proto__'); V.vergiss('toString'); ok(P.n === n, '7 Unbekanntes vergessen speichert nichts');
  ok(V.soll('toString') === null && V.soll('__proto__') === null && V.soll('constructor') === null && V.soll('') === null, '7 kein Soll aus geerbten Namen');
  // Begrenzung: Der älteste Eintrag weicht, der neue bleibt
  P.d.vorflug = { soll: {} }; for (let i = 0; i < 20; i++) P.d.vorflug.soll['s' + i + '|PILOT'] = { t: 1000 + i, name: 'S' + i, w: [['a', 1]], d: 1, n: 1 };
  P.d.vorflug.soll['kaputt|PILOT'] = 'x';
  V.merke(f); const ks = Object.keys(P.d.vorflug.soll);
  ok(ks.length === 20 && ks.includes('anvl_hornet_f7a_mk2|PILOT') && !ks.includes('kaputt|PILOT') && !ks.includes('s0|PILOT') && ks.includes('s1|PILOT'), '7 höchstens 20: kaputter und ältester Eintrag weichen (' + ks.length + ')');
  ok(JSON.stringify(P.d.vorflug).length < 6000, '7 zwanzig Soll-Zustände bleiben klein: ' + JSON.stringify(P.d.vorflug).length + ' Zeichen');
  // Kaputte Einträge
  for (const soll of [[], 'x', 5, null, { 'a|PILOT': null }, { 'a|PILOT': 'x' }, { 'a|PILOT': [] }]) { P.d.vorflug = { soll }; ok(V.soll('a|PILOT') === null || Array.isArray(soll['a|PILOT']), '7 kaputtes Soll liest sich leer: ' + JSON.stringify(soll)); V.liste(); V.pruefe(paket({ cls: 'a' }), null); }
  P.d.vorflug = { soll: { 'a|PILOT': { t: 'x', name: 5, w: [['k', 2], ['', 3], ['z', -1], 'y', ['q', 'x'], ['r', 1.4]], d: -4, n: '7' } } };
  gleich(V.soll('a|PILOT'), { t: 0, name: '', d: 0, n: 0, w: [['k', 2], ['r', 1]] }, '7 halb kaputtes Soll: nur Lesbares zählt');
  P.d.vorflug = { soll: [] }; ok(V.merke(f) && V.soll('anvl_hornet_f7a_mk2|PILOT') !== null && !Array.isArray(P.d.vorflug.soll), '7 merken über kaputtem Soll legt es neu an'); }

// 8 Das Beispiel aus dem Wunsch: F7A Mk II mit gemerktem Soll (6 Waffen, 48 Decoys, 5 Noise), an Bord 14 Decoys und kein Noise
{ const { P, V } = neu(); V.merke(paket({ decoy: 48, noise: 5 })); const n = P.n, r = V.pruefe(paket(), null);
  gleich(r.zeilen.map(x => [x.k, x.n, x.w, x.s]), [['schild', 'Schilde', '100 %', 0], ['rumpf', 'Rumpf', '100 %', 0], ['h2', 'Wasserstoff', '98 %', 0], ['qt', 'Quantum', '100 %', 0], ['waffen', 'Waffen', '6 / 6', 0],
    ['decoy', 'Decoys', '14 / 48', 1], ['noise', 'Noise', '0 / 5', 2], ['tuer', 'Türen', 'geschlossen', 0], ['anlagen', 'Anlagen', 'an', 0], ['leuchten', 'Warnleuchten', 'keine', 0]], '8 zehn Zeilen wie im Beispiel');
  gleich([r.da, r.gelandet, r.schluessel, r.zahl, r.offen, r.rot, r.soll, r.kann, r.gleich], [true, true, 'anvl_hornet_f7a_mk2|PILOT', 10, 2, 1, 'eigen', true, false], '8 Summe');
  ok(/^\d\d\.\d\d\.\d{4}$/.test(r.sollTag), '8 Tag des Solls'); ok(P.n === n, '8 Prüfen speichert nichts');
  const voll = V.pruefe(paket({ decoy: 48, noise: 5 }), null); gleich([voll.zahl, voll.offen, voll.rot, voll.gleich], [10, 0, 0, true], '8 alles an Bord: nichts offen, entspricht dem Soll');
  gleich([{ decoy: 47, noise: 5 }, { decoy: 48, noise: 4 }, { decoy: 48, noise: 5, waffen: SECHS.slice(1) }, { decoy: 48, noise: 5, waffen: null }].map(o => V.pruefe(paket(o), null).gleich), [false, false, false, false], '8 ein Decoy, ein Noise oder eine Waffe weniger entspricht nicht mehr dem Soll');
  gleich(V.pruefe(null, null), { da: false, gelandet: false, schluessel: '', zeilen: [], zahl: 0, offen: 0, rot: 0, soll: '', sollTag: '', kann: false, gleich: false }, '8 ohne Fahrzeug leer');
  ok(V.pruefe({}, null).da === false && V.pruefe({ vehicle: {} }, null).da === false, '8 ohne Zustand leer');
  ok(V.pruefe(paket({ gelandet: false }), null).gelandet === false && V.pruefe(paket({ ohneFlug: true }), null).gelandet === false, '8 in der Luft und ohne Flugteil: nicht gelandet');
  gleich(V.pruefe(paket({ ohneFlug: true }), null).zeilen.map(x => x.k), ALLE.filter(k => k !== 'h2' && k !== 'qt'), '8 ohne Flugteil fehlen nur die Tanks'); }

// 9 Schilde, Rumpf, Tanks
{ const { V } = neu(), W = (o, k) => wert(V.pruefe(paket(o), null), k);
  gleich(W({ schild: 0.954 }, 'schild'), ['95 %', 1], '9 Schild 95 gelb'); gleich(W({ schild: 0.956 }, 'schild'), ['96 %', 0], '9 Schild 96 in Ordnung'); gleich(W({ schild: 0.5 }, 'schild'), ['50 %', 2], '9 Schild 50 rot');
  gleich(W({ schild: 0 }, 'schild'), ['0 %', 2], '9 Schild leer rot'); gleich(W({ schild: 1.7 }, 'schild'), ['100 %', 0], '9 Schild über 1 begrenzt'); ok(W({ schild: null }, 'schild') === null, '9 ohne Schilde keine Zeile');
  gleich(W({ strom: { powerplants: true, engines: true, coolers: true, shieldGenerators: false } }, 'schild'), ['aus', 2], '9 Schildgeneratoren aus: rot');
  gleich(W({ strom: null, schild: 0.3 }, 'schild'), ['30 %', 2], '9 ohne Energieteil zählt der Füllstand');
  gleich(W({ rumpf: 0.994 }, 'rumpf'), ['99 %', 1], '9 Rumpf 99 gelb'); gleich(W({ rumpf: 0.996 }, 'rumpf'), ['100 %', 0], '9 Rumpf 100'); gleich(W({ rumpf: 0.75 }, 'rumpf'), ['75 %', 2], '9 Rumpf 75 rot'); ok(W({ rumpf: null }, 'rumpf') === null, '9 Rumpf nicht gemeldet: keine Zeile');
  gleich(W({ h2: 0.9 }, 'h2'), ['90 %', 1], '9 Wasserstoff 90 gelb'); gleich(W({ h2: 0.25 }, 'h2'), ['25 %', 2], '9 Wasserstoff 25 rot'); gleich(W({ h2: 0 }, 'h2'), ['0 %', 2], '9 Wasserstoff leer');
  gleich(W({ qt: 0.2 }, 'qt'), ['20 %', 2], '9 Quantum 20 rot'); gleich(W({ qt: 0.21 }, 'qt'), ['21 %', 1], '9 Quantum 21 gelb'); ok(W({ qt: null }, 'qt') === null, '9 ohne Quantum-Tank keine Zeile'); }

// 10 Waffen
{ const { V } = neu(), W = (o, k) => wert(V.pruefe(paket(o), WERK), k || 'waffen');
  gleich(W({}), ['6, kein Soll', -1], '10 ohne Soll: Zahl ohne Wertung'); gleich(W({ waffen: null }), ['nicht gemeldet', -1], '10 ohne Waffenteil'); gleich(W({ waffen: [], decoy: null, noise: null }), ['nicht gemeldet', -1], '10 leerer Waffenteil');
  V.merke(paket());
  gleich(W({}), ['6 / 6', 0], '10 vollzählig'); gleich(W({ waffen: SECHS.slice(0, 4) }), ['4 / 6', 2], '10 zwei fehlen: rot');
  gleich(V.pruefe(paket({ waffen: SECHS.slice(0, 4) }), null).zeilen.find(x => x.k === 'waffen').fehlt, [['klwe_laserrepeater_s3', 2]], '10 welche fehlen');
  gleich(W({ waffen: SECHS.concat(['BEHR_LaserCannon_S4_900000000001']) }), ['7 / 6', 1], '10 eine mehr: gelb');
  gleich(W({ waffen: SECHS.slice(0, 5).concat(['GATS_BallisticGatling_S3_900000000002']) }), ['5 / 6', 2], '10 eine getauscht: rot, obwohl sechs an Bord');
  gleich(W({ waffen: SECHS.map(n => n.replace(/\d{12}$/, x => String(+x + 777))) }), ['6 / 6', 0], '10 andere laufende Nummern: dieselben Waffen');
  gleich(W({ waffen: [] }), ['0 / 6', 2], '10 keine Waffe mehr, Täuschkörper gemeldet: rot'); gleich(W({ waffen: null }), ['nicht gemeldet', -1], '10 mit Soll, aber ohne Meldung: ohne Wertung');
  gleich(W({ rolle: 'GUNNER' }), ['6, kein Soll', -1], '10 anderer Sitz: kein Soll'); gleich(W({ cls: 'ANVL_Hornet_F7C' }), ['6, kein Soll', -1], '10 anderes Schiff: kein Soll'); }

// 11 Decoys und Noise
{ const { V } = neu(), W = (o, k, sd) => wert(V.pruefe(paket(o), sd === undefined ? WERK : sd), k);
  gleich(W({}, 'decoy'), ['14 / 48', 1], '11 ohne eigenes Soll gilt der Bestand ab Werk'); gleich(W({}, 'noise'), ['0 / 5', 2], '11 Noise ab Werk');
  ok(V.pruefe(paket(), WERK).soll === 'werk' && V.pruefe(paket(), null).soll === '', '11 Art des Solls: ab Werk oder keins');
  gleich(W({}, 'decoy', null), ['14, kein Soll', -1], '11 ohne Werksdaten: Zahl ohne Wertung'); ok(W({}, 'noise', null) === null, '11 nichts an Bord und kein Soll: keine Zeile');
  gleich(W({ decoy: 48 }, 'decoy'), ['48 / 48', 0], '11 voll'); gleich(W({ decoy: 47 }, 'decoy'), ['47 / 48', 1], '11 einer fehlt: gelb'); gleich(W({ decoy: 13 }, 'decoy'), ['13 / 48', 1], '11 27 %: gelb');
  gleich(W({ decoy: 12 }, 'decoy'), ['12 / 48', 2], '11 25 %: rot'); gleich(W({ decoy: 0 }, 'decoy'), ['0 / 48', 2], '11 leer: rot'); gleich(W({ decoy: 60 }, 'decoy'), ['60 / 48', 0], '11 mehr als das Soll');
  gleich(W({ decoy: 199 }, 'decoy', { cm: [200, 0] }), ['199 / 200', 1], '11 abgerundet: 199 von 200 ist gelb');
  gleich(W({ decoy: null }, 'decoy'), ['0 / 48', 2], '11 Waffenteil da, Decoys fehlen darin: gilt als leer'); gleich(W({ waffen: null }, 'decoy'), ['nicht gemeldet', -1], '11 ohne Waffenteil: ohne Wertung');
  for (const sd of [{}, { cm: 'x' }, { cm: [NaN, -3] }, { cm: [0, 0] }, { cm: ['48', null] }]) gleich(W({}, 'decoy', sd), ['14, kein Soll', -1], '11 unbrauchbare Werksdaten: ' + JSON.stringify(sd));
  V.merke(paket({ decoy: 20, noise: 0 }));
  gleich(W({}, 'decoy'), ['14 / 20', 1], '11 eigenes Soll geht vor'); gleich(W({}, 'noise'), ['0 / 5', 2], '11 eigenes Soll 0: Bestand ab Werk gilt');
  gleich(W({ noise: 3 }, 'noise', null), ['3, kein Soll', -1], '11 eigenes Soll 0 und keine Werksdaten'); ok(V.pruefe(paket(), WERK).soll === 'eigen', '11 Art des Solls: eigen');
  const r = V.pruefe(paket({ decoy: 20, noise: 0 }), WERK); ok(r.gleich === true && r.offen === 1, '11 entspricht dem Soll, Noise bleibt gegen das Werk rot');
  { const { P: P2, V: V2 } = neu({ vorflug: { s: { decoy: [50, 10] } } }); gleich(wert(V2.pruefe(paket(), WERK), 'decoy'), ['14 / 48', 1], '11 eigene Schwelle 50/10: 29 % gelb'); gleich(wert(V2.pruefe(paket({ decoy: 30 }), WERK), 'decoy'), ['30 / 48', 0], '11 eigene Schwelle: 62 % in Ordnung'); gleich(wert(V2.pruefe(paket({ decoy: 4 }), WERK), 'decoy'), ['4 / 48', 2], '11 eigene Schwelle: 8 % rot'); ok(P2.n === 0, '11 nichts gespeichert'); } }

// 12 Türen, Anlagen, Warnleuchten
{ const { V, L } = neu(), W = (o, k) => wert(V.pruefe(paket(o), null), k), S = o => Object.assign({ powerplants: true, engines: true, coolers: true, shieldGenerators: true }, o);
  gleich(W({ tuer: 'OPENED' }, 'tuer'), ['offen', 1], '12 Türen offen: gelb'); gleich(W({}, 'tuer'), ['geschlossen', 0], '12 Türen zu'); ok(W({ tuer: null }, 'tuer') === null && W({ tuer: 'UNSPECIFIED' }, 'tuer') === null, '12 Türen nicht gemeldet: keine Zeile');
  gleich(W({}, 'anlagen'), ['an', 0], '12 Anlagen an'); gleich(W({ strom: S({ engines: false }) }, 'anlagen'), ['aus: Triebwerke', 1], '12 Triebwerke aus');
  gleich(W({ strom: S({ engines: false, coolers: false }) }, 'anlagen'), ['aus: Triebwerke, Kühlung', 1], '12 Triebwerke und Kühlung aus');
  gleich(W({ strom: S({ powerplants: false, engines: false, coolers: false, shieldGenerators: false }) }, 'anlagen'), ['aus: Kraftwerk', 1], '12 Kraftwerk aus: nur das steht da');
  gleich(W({ strom: S({ weapons: false, lifeSupport: false }) }, 'anlagen'), ['an', 0], '12 Waffen und Lebenserhaltung zählen nicht'); ok(W({ strom: null }, 'anlagen') === null, '12 ohne Energieteil keine Zeile');
  gleich(W({}, 'leuchten'), ['keine', 0], '12 keine Warnleuchte'); gleich(W({ ann: { wpn: 'MINOR_ON' } }, 'leuchten'), ['Hinweis: Waffen', -1], '12 Hinweis steht da, zählt aber nicht');
  gleich(W({ ann: { cool: 'MAJOR_FLASHING' } }, 'leuchten'), ['Störung: Kühlung', 2], '12 Störung: rot'); gleich(W({ ann: { cool: 'MAJOR_ON', pwr: 'MAJOR_ON', wpn: 'MINOR_ON' } }, 'leuchten'), ['Störung: Energie, Kühlung', 2], '12 mehrere Störungen, der Hinweis tritt zurück');
  gleich(W({ ann: { prox: 'MAJOR_ON', hit: 'MAJOR_ON', misl: 'MAJOR_ON', radr: 'MAJOR_ON' } }, 'leuchten'), ['keine', 0], '12 Nähe, Treffer, Rakete und Radar gehören nicht dazu'); gleich(W({ ann: { qdrv: 'OFF', radr: 'OFF' } }, 'leuchten'), ['keine', 0], '12 Leuchte aus ist keine Störung');
  ok(W({ ohneLeuchten: true }, 'leuchten') === null, '12 ohne Leuchten keine Zeile');
  // Lange Aufzählungen: Was nicht in das schmalste Feld passt, steht als Zahl dahinter, die ganze Liste in voll
  const Z1 = ann => V.pruefe(paket({ ann }), null).zeilen.find(x => x.k === 'leuchten'), auf = (ks, w) => Object.fromEntries(ks.map(k => [k, w]));
  let z1 = Z1(auf(['cool', 'thr', 'wpn', 'shld'], 'MAJOR_ON')); gleich([z1.w, z1.voll, z1.s], ['Störung: Kühlung, Triebwerke, +2', 'Störung: Kühlung, Triebwerke, Waffen, Schildgeneratoren', 2], '12 vier Störungen: zwei Namen, der Rest als Zahl');
  z1 = Z1(auf(['shld', 'qdrv'], 'MINOR_ON')); gleich([z1.w, z1.voll, z1.s], ['Hinweis: Schildgeneratoren, +1', 'Hinweis: Schildgeneratoren, Quantum-Antrieb', -1], '12 zwei lange Namen: einer steht da');
  z1 = Z1(auf(['cool', 'thr'], 'MAJOR_ON')); gleich([z1.w, 'voll' in z1], ['Störung: Kühlung, Triebwerke', false], '12 zwei kurze Namen passen, dann gibt es kein voll');
  const ALLE6 = [['pwr', 'Energie'], ['cool', 'Kühlung'], ['thr', 'Triebwerke'], ['wpn', 'Waffen'], ['shld', 'Schildgeneratoren'], ['qdrv', 'Quantum-Antrieb']], schlechte = [];
  for (const [art, kopf] of [['MAJOR_ON', 'Störung: '], ['MINOR_ON', 'Hinweis: ']]) for (let m = 1; m < 64; m++) {
    const l = ALLE6.filter((x, i) => m >> i & 1), namen = l.map(x => x[1]), ganz = kopf + namen.join(', '), q = Z1(auf(l.map(x => x[0]), art)), t = q.w.slice(kopf.length).split(', '), rest = /^\+\d+$/.test(t[t.length - 1]) ? +t.pop() : 0;
    // passt, beginnt mit den ersten Namen, die Zahl geht auf, und ein Name mehr passte nicht
    const mehr = kopf + namen.slice(0, t.length + 1).join(', ') + (rest > 1 ? ', +' + (rest - 1) : '');
    if (!q.w.startsWith(kopf) || q.w.length > 32 || !t.length || t.join() !== namen.slice(0, t.length).join() || t.length + rest !== namen.length || (rest ? q.voll !== ganz || mehr.length <= 32 : 'voll' in q || q.w !== ganz)) schlechte.push(q.w);
  }
  gleich(schlechte, [], '12 jede Auswahl aus sechs Anlagen, als Störung und als Hinweis: passt, beginnt vorn, die Zahl geht auf');
  // Triebwerksmeldung ruht im NAV-Modus (Regel in LEUCHTEN)
  gleich(W({ ann: { thr: 'MAJOR_ON' } }, 'leuchten'), ['Störung: Triebwerke', 2], '12 Triebwerksstörung im SCM-Modus');
  L.neu(paket({ mm: 'NAVIGATION' }).vehicle.state); gleich(W({ ann: { thr: 'MAJOR_ON' }, mm: 'NAVIGATION' }, 'leuchten'), ['keine', 0], '12 Triebwerksstörung ruht im NAV-Modus');
  const r = V.pruefe(paket({ ann: { wpn: 'MINOR_ON' }, decoy: 48, noise: 5 }), WERK); gleich([r.zeilen.length, r.zahl, r.offen, r.rot], [10, 8, 0, 0], '12 Zeilen ohne Wertung zählen nicht mit (Waffen ohne Soll, Hinweis)'); }

// 13 Abgewählte Zeilen fehlen und zählen nicht
{ const { V } = neu({ vorflug: { z: { noise: 0, tuer: 0, leuchten: 0 } } }), r = V.pruefe(paket({ tuer: 'OPENED', ann: { cool: 'MAJOR_ON' } }), WERK);
  gleich(r.zeilen.map(x => x.k), ALLE.filter(k => !['noise', 'tuer', 'leuchten'].includes(k)), '13 drei Zeilen abgewählt'); gleich([r.zahl, r.offen, r.rot], [6, 1, 0], '13 Summe ohne die abgewählten');
  const { V: V2 } = neu({ vorflug: { z: Object.fromEntries(ALLE.map(k => [k, 0])) } }), r2 = V2.pruefe(paket(), WERK); gleich([r2.da, r2.zeilen.length, r2.zahl, r2.offen], [true, 0, 0, 0], '13 alle abgewählt: leer, aber da');
  // gewaehlt(): Ist überhaupt eine Zeile gewählt? Danach richten sich die Ansichten (ohne Zeile zeigen sie den Check nicht).
  ok(V.gewaehlt() && !V2.gewaehlt(), '13 gewaehlt: mit sieben Zeilen ja, ohne Zeile nein');
  const { V: V3 } = neu({ vorflug: { z: Object.fromEntries(ALLE.slice(1).map(k => [k, 0])) } }); ok(V3.gewaehlt(), '13 gewaehlt: eine einzige Zeile genügt');
  const { V: V4 } = neu({ vorflug: { z: 'kaputt' } }); ok(V4.gewaehlt(), '13 gewaehlt: unlesbare Auswahl gilt als Vorgabe'); }

// 14 Hinweis beim Abheben
{ const { P, V } = neu(), boden = o => paket(Object.assign({ gelandet: true }, o)), luft = o => paket(Object.assign({ gelandet: false }, o));
  const lauf = (schritte) => { let a = null; for (const [dt, f, sd] of schritte) { uhr += dt; const x = V.neu(f, sd === undefined ? WERK : sd); if (x) a = x; } return a; };
  const frei = () => { uhr += 120000; V.neu(null, null); };
  let a = lauf([[0, boden()], [3000, boden()], [3000, boden()], [200, luft()]]);
  ok(a && a.zeilen.length === 1 && a.zeilen[0].k === 'noise' && a.zeilen[0].w === '0 / 5', '14 Abheben mit leerem Noise: ein Hinweis mit der roten Zeile'); ok(V.kurz(a.zeilen) === 'Noise 0 / 5', '14 Satz: ' + (a && V.kurz(a.zeilen)));
  ok(lauf([[200, luft()], [200, luft()]]) === null, '14 danach in der Luft nichts mehr');
  ok(lauf([[1000, boden()], [6000, boden()], [200, luft()]]) === null, '14 zweiter Start nach 7 s: Pause von einer Minute gilt');
  frei(); ok(lauf([[0, boden()], [6000, boden()], [200, luft()]]) !== null, '14 nach der Pause wieder');
  frei(); ok(lauf([[0, boden()], [4000, boden()], [200, luft()]]) === null, '14 stand keine fünf Sekunden: kein Hinweis');
  frei(); ok(lauf([[0, boden({ noise: 5, decoy: 14 })], [6000, boden({ noise: 5, decoy: 14 })], [200, luft({ noise: 5, decoy: 14 })]]) === null, '14 nur Gelb: kein Hinweis');
  frei(); ok(lauf([[0, boden({ noise: 5 })], [6000, boden({ noise: 5 })], [200, luft({ noise: 0 })]]) === null, '14 gewertet wird der letzte Stand am Boden, nicht der in der Luft');
  frei(); a = lauf([[0, boden({ noise: 5 })], [6000, boden({ noise: 0, schild: 0.2 })], [200, luft({ noise: 5, schild: 1 })]]); ok(a && V.kurz(a.zeilen) === 'Schilde 20 %, Noise 0 / 5', '14 letzter Stand am Boden zählt, mehrere Zeilen in Reihenfolge: ' + (a && V.kurz(a.zeilen)));
  frei(); ok(lauf([[0, boden({ rolle: 'GUNNER' })], [6000, boden({ rolle: 'GUNNER' })], [200, luft({ rolle: 'GUNNER' })]]) === null, '14 Schütze bekommt keinen Hinweis');
  frei(); ok(lauf([[0, boden({ rolle: 'CREW' })], [6000, boden({ rolle: 'CREW' })], [200, luft({ rolle: 'CREW' })]]) === null, '14 Besatzung bekommt keinen Hinweis');
  frei(); ok(lauf([[0, boden({ rolle: null })], [6000, boden({ rolle: null })], [200, luft({ rolle: null })]]) !== null, '14 ohne Rolle wie der Pilot');
  frei(); ok(lauf([[0, boden()], [6000, boden()], [200, luft({ cls: 'ANDERES' })]]) === null, '14 anderes Fahrzeug in der Luft: kein Hinweis');
  frei(); ok(lauf([[0, boden()], [6000, boden()], [200, null], [200, luft()]]) === null, '14 Fahrzeug zwischendurch weg: kein Hinweis');
  frei(); ok(lauf([[0, luft()], [6000, luft()]]) === null, '14 erstes Paket schon in der Luft: kein Hinweis');
  frei(); ok(lauf([[0, boden()], [6000, boden()], [200, paket({ ohneFlug: true })]]) !== null, '14 Flugteil fällt weg: gilt als abgehoben');
  frei(); V.schalteAb(false); ok(lauf([[0, boden()], [6000, boden()], [200, luft()]]) === null, '14 Hinweis abgeschaltet'); V.schalteAb(true);
  frei(); V.schalte(false); ok(lauf([[0, boden()], [6000, boden()], [200, luft()]]) === null, '14 Vorflugcheck abgeschaltet: kein Hinweis'); V.schalte(true);
  frei(); V.setzeZeile('noise', false); ok(lauf([[0, boden()], [6000, boden()], [200, luft()]]) === null, '14 rote Zeile abgewählt: kein Hinweis'); V.setzeZeile('noise', true);
  frei(); V.schalteAb(false); lauf([[0, boden()], [6000, boden()]]); V.schalteAb(true); ok(lauf([[200, luft()]]) === null, '14 erst beim Abheben eingeschaltet: Standzeit zählt neu');
  frei(); ok(lauf([[0, boden()], [6000, boden()], [10001, luft()]]) === null, '14 das Spiel schwieg länger als zehn Sekunden: kein Hinweis');
  frei(); ok(lauf([[0, boden()], [6000, boden()], [10000, luft()]]) !== null, '14 zehn Sekunden Abstand zählen noch');
  frei(); ok(lauf([[0, boden()], [10001, boden()], [3000, boden()], [200, luft()]]) === null, '14 nach einer Pause am Boden zählt die Standzeit neu (3 s)');
  frei(); ok(lauf([[0, boden()], [10001, boden()], [5000, boden()], [200, luft()]]) !== null, '14 nach einer Pause am Boden reichen wieder fünf Sekunden');
  const n = P.n; frei(); lauf([[0, boden()], [6000, boden()], [200, luft()]]); ok(P.n === n, '14 neu() speichert nichts'); }

// 15 Satz für den Hinweis: Name und Wert einzeln übersetzt
{ const { V } = neu(null, s => '[' + s + ']');
  ok(V.kurz([{ n: 'Noise', w: '0 / 5' }, { n: 'Waffen', w: '4 / 6' }]) === '[Noise] [0 / 5], [Waffen] [4 / 6]', '15 übersetzt je Stück: ' + V.kurz([{ n: 'Noise', w: '0 / 5' }, { n: 'Waffen', w: '4 / 6' }])); ok(V.kurz([]) === '', '15 leer'); }

// 16 Kaputtes Profil: nichts wirft, die Vorgaben gelten, Schreiben legt sauber neu an
for (const kaputt of [[], 'x', 7, null, true, [1, 2]]) {
  const { P, V } = neu({ vorflug: kaputt });
  let fehler = ''; try { ok(V.an() && V.ab() && V.zeile('rumpf') && V.istVorgabe() && V.liste().length === 0, '16 Vorgaben bei ' + JSON.stringify(kaputt)); const r = V.pruefe(paket(), WERK); ok(r.zeilen.length === 10, '16 Prüfung läuft bei ' + JSON.stringify(kaputt)); V.neu(paket(), WERK); } catch (e) { fehler = String(e); }
  ok(!fehler, '16 kein Fehler bei ' + JSON.stringify(kaputt) + ' ' + fehler); ok(P.n === 0, '16 nichts gespeichert');
  V.setze('rumpf', 0, 80); ok(P.d.vorflug && !Array.isArray(P.d.vorflug) && typeof P.d.vorflug === 'object', '16 Schreiben legt neu an'); gleich(V.schwelle('rumpf'), [80, 75], '16 und der Wert gilt');
}

// 17 Wasserstoff (seit 5.21.1): ohne Wertung, solange das Schiff aus ist, und unter 25 % erst nach drei Sekunden. Dieselbe Regel
// gilt für die Nachfrage nach der Landung (WARTUNG)
{ const AUS = { powerplants: true, engines: false }, OHNE = { powerplants: false, engines: true }, AN2 = { powerplants: true, engines: true };
  const { V, W } = neu(), h2 = o => wert(V.pruefe(paket(o), WERK), 'h2'), fehlt = o => W.neu(paket(o), WERK, 'immer').bedarf.filter(x => x[0] === 'Wasserstoff').map(x => [x[1], x[2]]);
  gleich(h2({ h2: 0, strom: AUS }), ['unbekannt', -1], '17 Triebwerke aus: ohne Wertung'); gleich(h2({ h2: 0, strom: OHNE }), ['unbekannt', -1], '17 Kraftwerk aus: ohne Wertung');
  gleich(h2({ h2: 0.98, strom: AUS }), ['unbekannt', -1], '17 auch ein voller Wert gilt dann nicht'); gleich(h2({ h2: 0.98, strom: AN2 }), ['98 %', 0], '17 laufendes Schiff wie bisher'); gleich(h2({ h2: 0.1, strom: null }), ['10 %', 2], '17 ohne Angabe zum Strom wie bisher');
  gleich(fehlt({ h2: 0, strom: AUS }), [], '17 Wartungsfrage nennt ihn dann nicht'); uhr += 60000; gleich(fehlt({ h2: 0, strom: AUS }), [], '17 auch später nicht');
  gleich(fehlt({ h2: 0.1 }), [], '17 gerade erst unten: noch nicht'); gleich(h2({ h2: 0.1 }), ['unbekannt', -1], '17 Vorflugcheck ebenso'); uhr += 2999; gleich(fehlt({ h2: 0.1 }), [], '17 knapp drei Sekunden'); uhr += 1;
  gleich(fehlt({ h2: 0.1 }), [['10 %', 'r']], '17 drei Sekunden: fehlt'); gleich(h2({ h2: 0.1 }), ['10 %', 2], '17 und rot'); gleich(fehlt({ h2: 0.5 }), [['50 %', '']], '17 über 25 % sofort'); gleich(fehlt({ h2: 0.95 }), [], '17 voll');
  gleich(fehlt({ h2: 0.1 }), [], '17 nach einem Zwischenhoch zählt die Zeit neu'); uhr += 3000; gleich(fehlt({ h2: 0.1 }), [['10 %', 'r']], '17 wieder nach drei Sekunden');
  gleich(fehlt({ h2: 0, strom: AUS }), [], '17 abgeschaltet: weg'); gleich(fehlt({ h2: 0.1 }), [], '17 nach dem Einschalten zählt die Zeit neu'); W.leer(); gleich(W.tief, 0, '17 leer() vergisst die Zeit'); }

console.log(`${gut} von ${gut + schlecht} Prüfpunkten bestanden`);
process.exit(schlecht ? 1 : 0);
