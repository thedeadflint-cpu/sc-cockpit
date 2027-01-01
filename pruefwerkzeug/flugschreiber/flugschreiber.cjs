/* Prüft die Regel des Flugschreibers (FLUGSCHREIBER in quelltext/ui/flugschreiber.js) ohne Browser und ohne Spiel:
   node pruefwerkzeug/flugschreiber/flugschreiber.cjs
   Die Bausteine LEUCHTEN, REISE, QWARN, ABWEHR und FLUGSCHREIBER werden aus der Quelle gelesen und mit einer eigenen Uhr gefüttert.
   Alle Zahlen und Namen sind erfunden.
   Für eine Gegenprobe liest die Umgebungsvariable FLUG_QUELLE die Quelle aus einem anderen Ordner (eine Kopie von quelltext/ui
   mit gemeinsam.js, flugschreiber.js und i18n, in die ein Fehler eingebaut ist): Die Prüfung muss ihn dann melden. */
const fs = require('fs'), path = require('path');
const wurzel = process.env.FLUG_QUELLE || path.join(__dirname, '../../quelltext/ui');
const gemeinsam = fs.readFileSync(path.join(wurzel, 'gemeinsam.js'), 'utf8'), eigen = fs.readFileSync(path.join(wurzel, 'flugschreiber.js'), 'utf8');
const stueck = (quelle, name) => { const a = quelle.indexOf('\nconst ' + name + ' = {'); if (a < 0) throw new Error(name + ' fehlt'); const e = quelle.indexOf('\n};', a); return quelle.slice(a, e + 3); };
let uhr = 1700000000000; // Uhr des Geräts (ms seit 1970) und, um einen festen Betrag versetzt, die Uhr der Seite
const performance = { now: () => uhr - 1699999000000 };
const speicher = () => ({ d: {}, n: 0, getItem(k) { return k in this.d ? this.d[k] : null; }, setItem(k, v) { this.d[k] = String(v); this.n++; }, removeItem(k) { delete this.d[k]; } });
// Übersetzung nachgebaut: merkt sich jeden Text, der übersetzt werden soll
const gefragt = new Set();
const T = s => { gefragt.add(s); return s; }, Tf = (s, ...a) => T(s).replace(/\{(\d)\}/g, (m, i) => a[i] == null ? '' : a[i]), LX = de => de;
const bau = sp => {
  const o = new Function('performance', 'sessionStorage', 'T', 'Tf', 'LX', 'LOC', stueck(gemeinsam, 'LEUCHTEN') + stueck(gemeinsam, 'REISE') + stueck(gemeinsam, 'QWARN') + stueck(gemeinsam, 'ABWEHR') + stueck(eigen, 'FLUGSCHREIBER') + '\nreturn {LEUCHTEN, REISE, QWARN, ABWEHR, FLUGSCHREIBER};')(performance, sp, T, Tf, LX, 'de-DE');
  o.FLUGSCHREIBER.uhr = () => uhr; o.FLUGSCHREIBER.reise = o.REISE;
  return o;
};
let sp = speicher(), { LEUCHTEN, QWARN, FLUGSCHREIBER: F } = bau(sp), opt = {};
const neuStart = (behalte) => { if (!behalte) sp = speicher(); ({ LEUCHTEN, QWARN, FLUGSCHREIBER: F } = bau(sp)); opt = {}; };

let gut = 0, schlecht = 0;
const ok = (b, was) => { if (b) gut++; else { schlecht++; console.log('FEHLER: ' + was); } };
const gleich = (a, b, was) => ok(JSON.stringify(a) === JSON.stringify(b), `${was}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const N = 'ANNUNCIATOR_STATE_NOMINAL', MIN = 'ANNUNCIATOR_STATE_MINOR_ON', MAJ = 'ANNUNCIATOR_STATE_MAJOR_FLASHING';

// Ein Datenpaket: Vorgabe ist ein unbeschädigtes Schiff im SCM-Flug. o ändert einzelne Werte, schiff: null heißt zu Fuß.
const paket = (o = {}) => {
  const f = { game: { state: o.spiel || 'GAME_STATE_IN_GAME', debug: { server: { fps: o.sfps === undefined ? 30 : o.sfps }, network: { pingMs: o.ping === undefined ? 40 : o.ping } } },
    actor: { state: { location: { hierarchy: o.ort ? o.ort.map(displayName => ({ displayName })) : [{ displayName: 'Testsystem' }, { displayName: 'Testmond' }, { displayName: 'Probehafen' }] } }, vitals: { health: { current: o.hp === undefined ? 100 : o.hp, max: 100 }, oxygen: { current: o.o2 === undefined ? 98 : o.o2, max: 100 } } },
    forceFeedback: { gunfire: o.feuer || 0 } };
  if (o.schiff === null) return f;
  const ann = Object.assign({ pwr: N, wpn: N, thr: N, shld: N, cool: N, qdrv: N, radr: N, prox: N, hit: N, misl: N }, o.ann);
  f.vehicle = { state: { name: o.name || 'Testschiff Eins', className: o.schiff || 'TEST_Schiff_Eins', health: o.rumpf === undefined ? 1 : o.rumpf, annunciators: ann,
    shields: o.schild === null ? undefined : { level: o.schildGes === undefined ? 1 : o.schildGes, faces: o.schild || [1, 1, 1, 1] },
    power: Object.assign({ powerplants: true, engines: true, weapons: true, coolers: true, lifeSupport: true, gravityGenerators: false, sensors: true, shieldGenerators: true, shieldEmitters: true }, o.strom),
    masterMode: { mode: 'VEHICLE_MASTER_MODE_' + (o.modus || 'SCM'), spooled: false },
    quantumTravel: Object.assign({ state: 'QUANTUM_TRAVEL_STATE_' + (o.qt || 'IDLE') }, o.sprung),
    flight: { state: { isLanded: !!o.gelandet }, instruments: { speed: o.tempo === undefined ? 180 : o.tempo, hydrogenFuel: o.h2 === undefined ? .8 : o.h2, quantumFuel: o.qf === undefined ? .7 : o.qf, gMeter: { current: o.g === undefined ? 1 : o.g, max: 9 },
      boost: { reserves: o.boost === undefined ? .9 : o.boost, engaged: false }, altitude: o.hoehe === undefined ? 1200 : o.hoehe, radarAltitude: o.radar === undefined ? 1100 : o.radar } } } };
  if (o.waffen !== null) f.weapons = { weapons: (o.waffen || [1, 1, 1, 1]).map(b => ({ name: 'Testkanone', isPowered: true, readyToFire: !!b, containedInPreset: true })),
    countermeasures: o.cm === null ? [] : [{ type: 'COUNTERMEASURE_TYPE_DECOY', amount: o.cm ? o.cm[0] : 24 }, { type: 'COUNTERMEASURE_TYPE_NOISE', amount: o.cm ? o.cm[1] : 8 }] };
  return f;
};
// Ein Paket so einspielen, wie es die Ansichten tun: erst LEUCHTEN, REISE und QWARN, dann der Flugschreiber
const gib = (o, ms = 100, fluechtig = false) => { uhr += ms; const f = o && o.game ? o : paket(o); const v = f.vehicle && f.vehicle.state || null; LEUCHTEN.neu(v); F.reise.neu(f); QWARN.neu(f, null, opt); F.neu(f, fluechtig); return f; };
const lauf = (o, sekunden, fluechtig) => { for (let i = 0; i < sekunden * 10; i++) gib(o, 100, fluechtig); };
const arten = () => F.e.map(x => x.k), letzt = () => F.e[F.e.length - 1], texte = () => F.e.map(x => F.text(x));
const frisch = o => { neuStart(); gib(o); };   // neue Seite, leerer Speicher, ein erstes Paket

// 1 Das erste Paket merkt nur den Stand: eine Zeile „Aufzeichnung beginnt“, ein Messpunkt, sonst nichts
frisch({ rumpf: .4, schild: [0, 0, 0, 0], ann: { misl: MAJ, pwr: MAJ, hit: MAJ }, h2: .05, qf: .05, hp: 20, o2: 10, sfps: 3, ping: 900, waffen: [0, 0, 1, 1] });
gleich(arten(), ['start'], '1 erstes Paket: nur der Beginn');
ok(F.m.length === 1 && F.m[0].length === F.FELDER.length, '1 ein Messpunkt mit allen Feldern');
lauf({ rumpf: .4, schild: [0, 0, 0, 0], ann: { misl: MAJ, pwr: MAJ, hit: MAJ }, h2: .05, qf: .05, hp: 20, o2: 10, sfps: 3, ping: 900, waffen: [0, 0, 1, 1] }, 5);
gleich(arten(), ['start'], '1 unveränderter Stand: keine weiteren Ereignisse');

// 2 Messpunkte: einer je Sekunde, G-Last und eigenes Feuer als Spitze der Sekunde, der Rest als Stand
frisch();
{ const I = k => F.FELDER.indexOf(k);
  for (let i = 0; i < 9; i++) gib({ g: i === 3 ? -6.5 : 1.2, feuer: i === 5 ? .8 : 0, tempo: 200 + i });
  gib({ g: 1, tempo: 250.04, rumpf: .876, schild: [.9, .5, .7, .8], schildGes: .725, boost: .5, hoehe: 432.1, cm: [20, 6], waffen: [1, 0, 1, 1], hp: 77, sfps: 28.44, ping: 51.6 });
  ok(F.m.length === 2, '2 nach einer Sekunde der zweite Messpunkt (' + F.m.length + ')');
  const p = F.m[1];
  gleich([p[I('spd')], p[I('g')], p[I('gun')], p[I('hull')], p[I('sh')], p[I('shMin')], p[I('boost')], p[I('alt')], p[I('wr')], p[I('wn')], p[I('dec')], p[I('noi')], p[I('pw')], p[I('hp')], p[I('sfps')], p[I('ping')]],
    [250, -6.5, 80, 87.6, 72.5, 50, 50, 432, 3, 4, 20, 6, 8, 77, 28.4, 52], '2 Werte des Messpunkts');
  lauf({}, 30); ok(F.m.length === 32, '2 dreißig Sekunden später 32 Messpunkte (' + F.m.length + ')');
  ok(F.m.every((q, i) => !i || q[0] - F.m[i - 1][0] === 1000), '2 Abstand genau eine Sekunde'); }
// 2b Tempo bleibt im Quantensprung leer, Höhe im freien Raum, zu Fuß gibt es nur Figur und Server
frisch();
{ const I = k => F.FELDER.indexOf(k);
  lauf({ qt: 'TRAVELING', tempo: 21000000, hoehe: 3.4e38, radar: 0 }, 1); ok(F.m[1][I('spd')] === null && F.m[1][I('alt')] === null, '2b im Sprung kein Tempo, im freien Raum keine Höhe');
  lauf({ hoehe: 3.4e38, radar: 850 }, 1); ok(F.m[2][I('alt')] === 850 && F.m[2][I('spd')] === 180, '2b Radarhöhe, wenn die Höhe fehlt');
  lauf({ schiff: null, hp: 64 }, 1); const p = F.m[3]; ok(p[I('spd')] === null && p[I('hull')] === null && p[I('sh')] === null && p[I('gun')] === null && p[I('wn')] === null && p[I('pw')] === null && p[I('hp')] === 64 && p[I('sfps')] === 30, '2b zu Fuß nur Figur und Server'); }
// 2c Dauer: Was älter ist, fällt heraus, Messpunkte wie Ereignisse
frisch(); F.setzeDauer(60); lauf({}, 100);
ok(F.m.length >= 60 && F.m.length <= 61, '2c eine Minute: 60 Messpunkte (' + F.m.length + ')'); ok(arten().length === 0, '2c der Beginn ist herausgefallen');
F.setzeDauer(600); lauf({}, 700); ok(F.m.length >= 600 && F.m.length <= 601, '2c zehn Minuten: 600 Messpunkte (' + F.m.length + ')');
F.setzeDauer(60); ok(F.m.length <= 61, '2c kürzere Dauer kürzt sofort'); F.setzeDauer(123); ok(F.dauer === 300, '2c unbekannte Dauer wird zu fünf Minuten');

// 3 Raketenwarnung: Anstieg sofort, Entwarnung nach anderthalb Sekunden, Flackern zählt nicht
frisch(); gib({ ann: { misl: MIN } }); gleich(letzt().k, 'erfasst', '3 erfasst'); ok(letzt().a === 1, '3 erfasst ist Warnung');
gib({ ann: { misl: MAJ } }); gleich(letzt().k, 'anflug', '3 im Anflug'); ok(letzt().a === 2, '3 Anflug ist Gefahr');
gib({}); gib({ ann: { misl: MAJ } }, 400); gib({}, 300); gib({ ann: { misl: MAJ } }, 900); gleich(arten(), ['start', 'erfasst', 'anflug'], '3 Flackern bringt keine Zeile');
gib({ ann: { misl: MIN } }); lauf({ ann: { misl: MIN } }, 1.4); gleich(letzt().k, 'anflug', '3 noch keine Entwarnung'); lauf({ ann: { misl: MIN } }, .3); gleich(letzt().k, 'erfasst', '3 zurück auf erfasst');
lauf({}, 2); gleich(letzt().k, 'ruhe', '3 keine Bedrohung'); ok(letzt().a === 0, '3 Entwarnung ist Hinweis');

// 4 Trefferleuchte: eine Zeile je Salve mit Zähler, Annäherung nur als Störung und höchstens alle acht Sekunden
frisch(); gib({ ann: { hit: MIN } }); gib({}); gib({ ann: { hit: MAJ } }, 900); gib({}); gib({ ann: { hit: MAJ } }, 4000);
gleich(arten(), ['start', 'treffer'], '4 drei Treffer, eine Zeile'); gleich(letzt().p, [3], '4 Zähler'); gleich(F.text(letzt()), 'Trefferwarnung, 3-mal', '4 Text mit Zähler');
gib({}); gib({ ann: { hit: MAJ } }, 5200); ok(arten().filter(k => k === 'treffer').length === 2, '4 nach der Pause eine neue Zeile'); gleich(F.text(letzt()), 'Trefferwarnung', '4 Text ohne Zähler');
frisch(); gib({ ann: { prox: MIN } }); gleich(arten(), ['start'], '4 Annäherung als Hinweis zählt nicht'); gib({ ann: { prox: MAJ } }); gleich(letzt().k, 'nah', '4 Annäherung als Störung');
gib({}); gib({ ann: { prox: MAJ } }, 3000); ok(arten().filter(k => k === 'nah').length === 1, '4 Sperrzeit acht Sekunden'); gib({}); gib({ ann: { prox: MAJ } }, 6000); ok(arten().filter(k => k === 'nah').length === 2, '4 danach wieder');

// 5 Anlagen: nur Störungen, Triebwerke nicht im NAV-Modus, je Anlage höchstens alle 20 Sekunden. Seit 5.21.1 muss eine Störung
// fünf Sekunden stehen, außer nach einem Treffer oder Rumpfverlust
const stoer = () => F.e.filter(x => x.k === 'stoer'), sortiert = () => F.e.every((x, i) => !i || x.t >= F.e[i - 1].t);
frisch(); gib({ ann: { wpn: MIN, qdrv: MIN, cool: MIN } }); gleich(arten(), ['start'], '5 gelbe Hinweise zählen nicht');
{ gib({ ann: { cool: MAJ } }); const t0 = uhr; lauf({ ann: { cool: MAJ } }, 4.9); gleich(arten(), ['start'], '5 Störung steht noch keine fünf Sekunden'); gib({ ann: { cool: MAJ } });
  gleich([letzt().k, letzt().p, letzt().a, letzt().t], ['stoer', ['cool'], 2, t0], '5 Störung Kühlung, mit der Uhrzeit ihres Beginns'); gleich(F.text(letzt()), 'Störung: Kühlung', '5 Text');
  lauf({ ann: { cool: MAJ } }, 30); ok(stoer().length === 1, '5 eine stehende Störung bleibt eine Zeile'); }
frisch(); gib({ ann: { cool: MAJ } }); lauf({ ann: { cool: MAJ } }, 5); gib({}); lauf({ ann: { cool: MAJ } }, 6); ok(stoer().length === 1, '5 Sperrzeit 20 Sekunden');
lauf({}, 16); lauf({ ann: { cool: MAJ } }, 5.2); ok(stoer().length === 2, '5 nach 20 Sekunden wieder');
frisch(); lauf({ ann: { wpn: MAJ } }, 4); gib({}); lauf({ ann: { wpn: MAJ } }, 4); lauf({}, 10); gleich(arten(), ['start'], '5 zweimal vier Sekunden rot: keine Zeile');
// eine Zeile dazwischen: Die Störung kommt an ihren Platz, die Liste bleibt sortiert, und der Sitzungsspeicher nimmt sie wieder an
{ frisch(); gib({ ann: { qdrv: MAJ } }); lauf({ ann: { qdrv: MAJ }, gelandet: true }, 5.5); gleich(arten(), ['start', 'stoer', 'gelandet'], '5 an ihrem Platz vor späteren Ereignissen'); ok(sortiert(), '5 Liste sortiert');
  F.sichere(uhr); neuStart(true); gib({ ann: { qdrv: MAJ }, gelandet: true }); gleich(arten(), ['start', 'stoer', 'gelandet'], '5 übersteht das Neuladen'); }
// nach einem Treffer oder Rumpfverlust sofort, auch eine, die schon wartet
frisch(); gib({ ann: { hit: MAJ } }); gib({ ann: { cool: MAJ } }); gleich(letzt().p, ['cool'], '5 nach einem Treffer sofort'); gib({ ann: { cool: MAJ, pwr: MAJ } }); gleich(letzt().p, ['pwr'], '5 andere Anlage auch sofort');
frisch(); gib({ rumpf: .995 }); gib({ rumpf: .995, ann: { thr: MAJ } }, 9800); ok(stoer().length === 1, '5 knapp zehn Sekunden nach Rumpfverlust sofort');
frisch(); gib({ rumpf: .995 }); gib({ rumpf: .995, ann: { thr: MAJ } }, 9999); gib({ rumpf: .995, ann: { thr: MAJ } }); ok(stoer().length === 1, '5 Frist nach dem Schlag zählt ab dem Verlust');
frisch(); lauf({ rumpf: .995 }, 11); lauf({ rumpf: .995, ann: { thr: MAJ } }, 4); ok(stoer().length === 0, '5 alter Rumpfschaden allein macht sie nicht sofort');
frisch(); lauf({ ann: { shld: MAJ } }, 2); gib({ ann: { shld: MAJ, hit: MAJ } }); ok(stoer().length === 1 && sortiert(), '5 ein Treffer holt die wartende Störung sofort in die Liste');
frisch({ modus: 'NAVIGATION' }); gib({ modus: 'NAVIGATION', ann: { thr: MAJ } }); gleich(arten(), ['start'], '5 Triebwerksstörung im NAV-Modus zählt nicht');

// 5a Anlauf (seit 5.22.0): Geht eine Leuchte von „aus“ auf Rot, läuft die Anlage erst hoch. Zeiten am Schild aus dem echten Spiel
const OFF = 'ANNUNCIATOR_STATE_OFF', SR = { ann: { shld: MAJ } }, SA = { ann: { shld: OFF } };
for (const s of [4.9, 5.1, 6.7, 14.9]) { frisch(SA); lauf(SA, 3); lauf(SR, s); gleich(LEUCHTEN.bau(paket(SR).vehicle.state).shld, OFF, `5a Schild läuft ${s} s an: gilt als aus`); lauf({}, 5); gleich(arten(), ['start'], `5a Schild ${s} s rot nach dem Einschalten: keine Zeile`); }
frisch(SA); lauf(SA, 3); lauf(SR, 15.2); gleich(LEUCHTEN.bau(paket(SR).vehicle.state).shld, MAJ, '5a nach 15 Sekunden gilt Rot'); lauf(SR, 5); gleich(stoer().map(x => x.p), [['shld']], '5a bleibt es rot, steht die Störung in der Liste');
frisch(SA); lauf(SA, 3); lauf(SR, 6); lauf({}, 1); lauf(SR, 5.2); gleich(stoer().length, 1, '5a einmal hochgelaufen, zählt das nächste Rot wieder');
frisch(SA); lauf(SA, 3); lauf(SR, 2); gib({ ann: { shld: MAJ, hit: MAJ } }); ok(stoer().length === 1, '5a ein Treffer beendet den Anlauf sofort');
frisch(SA); gib({ ann: { shld: OFF }, rumpf: .98 }); lauf({ ...SR, rumpf: .98 }, .3); ok(stoer().length === 1, '5a Ausfall nach Rumpfverlust: sofort');
frisch(SA); lauf(SA, 3); uhr += 3000; lauf(SR, 5.2); ok(stoer().length === 1, '5a nach einer Pause der Daten ist „aus“ vergessen');
frisch(SA); lauf(SA, 3); gib({ ...SR, schiff: 'TEST_Anderes' }); gleich(LEUCHTEN.bau(paket(SR).vehicle.state).shld, MAJ, '5a anderes Schiff: „aus“ vergessen');
frisch({ ann: { wpn: OFF, thr: OFF } }); gib({ ann: { wpn: MAJ, thr: MAJ } }); gleich([LEUCHTEN.meld(paket({ ann: { wpn: MAJ, thr: MAJ } }).vehicle.state)].map(a => [a.wpn, a.thr])[0], [OFF, OFF], '5a auch Waffen und Triebwerke'); gib({ ann: { wpn: MIN } }); gleich(LEUCHTEN.meld(paket({ ann: { wpn: MIN } }).vehicle.state).wpn, MIN, '5a der gelbe Hinweis bleibt, wie das Spiel ihn meldet');

// 5b Die Radarleuchte heißt „Radar erfasst uns“ (seit 5.21.2): gelb wie rot ein Hinweis mit Zähler, nie eine Störung
for (const st of [MIN, MAJ]) { frisch(); gib({ ann: { radr: st } }); gleich([letzt().k, letzt().a, F.text(letzt())], ['radar', 0, 'Radar erfasst uns'], '5b Radar, ' + st); lauf({ ann: { radr: st } }, 30); gleich(arten(), ['start', 'radar'], '5b steht sie, bleibt es eine Zeile und wird keine Störung, ' + st); }
frisch(); gib({ ann: { hit: MAJ } }); gib({ ann: { radr: MAJ } }); ok(stoer().length === 0, '5b auch nach einem Treffer keine Störung');
frisch(); gib({ ann: { radr: MIN } }); gib({ ann: { radr: MAJ } }); gleich(letzt().p, [1], '5b von gelb auf rot zählt nicht neu'); for (let i = 0; i < 2; i++) { lauf({}, 15); gib({ ann: { radr: MIN } }); }
gleich([arten(), F.text(letzt())], [['start', 'radar'], 'Radar erfasst uns, 3-mal'], '5b Text mit Zähler');
frisch(); gib({ ann: { radr: MIN } }); lauf({}, 25); gib({ ann: { radr: MIN } }); ok(arten().filter(k => k === 'radar').length === 2, '5b nach mehr als 20 Sekunden Ruhe eine neue Zeile');
frisch({ ann: { radr: MIN } }); lauf({ ann: { radr: MIN } }, 3); gleich(arten(), ['start'], '5b was beim ersten Paket schon leuchtet, hat keinen Zeitpunkt');
ok(LEUCHTEN.erfasst({ annunciators: { radr: MIN } }) && LEUCHTEN.erfasst({ annunciators: { radr: MAJ } }) && !LEUCHTEN.erfasst({ annunciators: { radr: N } }) && !LEUCHTEN.erfasst({ annunciators: { radr: 'ANNUNCIATOR_STATE_OFF' } }) && !LEUCHTEN.erfasst(null), '5b LEUCHTEN.erfasst');
gleich([MIN, MAJ, N, 'ANNUNCIATOR_STATE_OFF'].map(x => LEUCHTEN.bau({ annunciators: { radr: x, cool: MAJ } })), [N, N, N, 'ANNUNCIATOR_STATE_OFF'].map(x => ({ radr: x, cool: MAJ })), '5b LEUCHTEN.bau: Radar nie gestört, aber „aus“ bleibt'); ok(LEUCHTEN.bau(null) === null, '5b LEUCHTEN.bau ohne Fahrzeug');
gleich(LEUCHTEN.meld({ annunciators: { radr: MAJ } }), { radr: MAJ }, '5b die Lampenreihe zeigt die Leuchte, wie sie kommt');

// 6 Flugmodus und Quantensprung
frisch(); gib({ modus: 'NAVIGATION' }); gleich([letzt().k, F.text(letzt())], ['modus', 'Flugmodus NAV'], '6 NAV');
{ const vorher = [F, LEUCHTEN, QWARN, sp, opt, uhr]; // eigener Stand, der Ablauf von Abschnitt 6 geht danach unverändert weiter
  frisch({ modus: 'UNSPECIFIED' }); gib({ modus: 'SCM' }); gib({ modus: 'UNSPECIFIED' }); gib({ modus: 'SCM' }); gleich(arten(), ['start'], '6 Flugmodus erst unbekannt, dann SCM: kein Wechsel');
  gib({ modus: 'NAVIGATION' }); gleich(letzt().p, ['NAVIGATION'], '6 danach zählt der Wechsel'); [F, LEUCHTEN, QWARN, sp, opt, uhr] = vorher; }
gib({ modus: 'NAVIGATION', qt: 'ALIGNING' }); gib({ modus: 'NAVIGATION', qt: 'TRAVELING', sprung: { etaSeconds: 40, remainingDistanceM: 4e9, destination: { displayName: 'Testziel' } } });
gleich([letzt().k, F.text(letzt())], ['sprung', 'Quantensprung nach Testziel'], '6 Sprung beginnt');
for (let s = 39; s >= 1; s--) gib({ modus: 'NAVIGATION', qt: 'TRAVELING', sprung: { etaSeconds: s, remainingDistanceM: s * 1e8, destination: { displayName: 'Testziel' } } }, 1000);
gib({ modus: 'NAVIGATION', qt: 'COOLDOWN' }, 1000); gleich(letzt().k, 'sprungEnde', '6 Sprung endet am Ziel'); ok(QWARN.abZahl === 0, '6 kein Abbruch gezählt');
gib({ modus: 'SCM' }); gleich(F.text(letzt()), 'Flugmodus SCM', '6 SCM');
// Abbruch: Der Sprung endet mit 30 Sekunden Rest
frisch({ modus: 'NAVIGATION' }); gib({ modus: 'NAVIGATION', qt: 'TRAVELING', sprung: { etaSeconds: 40, remainingDistanceM: 4e9 } }); gleich(F.text(letzt()), 'Quantensprung begonnen', '6 Sprung ohne Ziel');
for (let s = 39; s >= 30; s--) gib({ modus: 'NAVIGATION', qt: 'TRAVELING', sprung: { etaSeconds: s, remainingDistanceM: s * 1e8 } }, 1000);
gib({ modus: 'NAVIGATION', qt: 'IDLE' }, 1000); gleich([letzt().k, letzt().a], ['sprungAb', 2], '6 Sprung abgebrochen'); ok(QWARN.abZahl === 1 && !!QWARN.ab, '6 QWARN zählt und warnt');
// dasselbe mit abgeschalteter Warnung: Der Banner bleibt aus, der Flugschreiber schreibt trotzdem
frisch({ modus: 'NAVIGATION' }); opt = { ab: false }; gib({ modus: 'NAVIGATION', qt: 'TRAVELING', sprung: { etaSeconds: 40, remainingDistanceM: 4e9 } });
for (let s = 39; s >= 30; s--) gib({ modus: 'NAVIGATION', qt: 'TRAVELING', sprung: { etaSeconds: s, remainingDistanceM: s * 1e8 } }, 1000);
{ const f = paket({ modus: 'NAVIGATION', qt: 'IDLE' }); uhr += 1000; LEUCHTEN.neu(f.vehicle.state); const w = QWARN.neu(f, null, opt); F.neu(f, false);
  ok(!w.ab && !QWARN.ab && QWARN.abZahl === 1, '6 Warnung aus: kein Banner, aber gezählt'); gleich(letzt().k, 'sprungAb', '6 Warnung aus: Zeile im Flugschreiber'); }

// 7 Landen und Abheben, Kraftwerk, Triebwerke
frisch(); gib({ gelandet: true }); gleich(letzt().k, 'gelandet', '7 gelandet'); gib({}, 500); gib({ gelandet: true }, 500); gleich(arten(), ['start', 'gelandet'], '7 Hüpfer zählt nicht');
lauf({}, 3); gleich(letzt().k, 'abgehoben', '7 abgehoben');
gib({ strom: { powerplants: false } }); gleich([letzt().k, letzt().a], ['kwAus', 2], '7 Kraftwerk aus'); lauf({ strom: { powerplants: false } }, 3); gib({}); gleich(letzt().k, 'kwAn', '7 Kraftwerk ein');
lauf({}, 3); gib({ strom: { engines: false } }); gleich([letzt().k, letzt().a], ['trAus', 1], '7 Triebwerke aus'); lauf({ strom: { engines: false } }, 3); gib({}); gleich(letzt().k, 'trAn', '7 Triebwerke ein');
{ const vorher = [F, LEUCHTEN, QWARN, sp, opt, uhr];
  frisch(); gib({ strom: { engines: false } }); gib({}, 500); lauf({}, 1); gleich(arten(), ['start', 'trAus'], '7 Triebwerke nur kurz aus: Das Einschalten wartet die Sperrzeit ab');
  lauf({}, 1.5); gleich(arten(), ['start', 'trAus', 'trAn'], '7 … und steht danach da'); [F, LEUCHTEN, QWARN, sp, opt, uhr] = vorher; }
{ const n = F.e.length; gib({ strom: { weapons: false, shieldEmitters: false, coolers: false } }); ok(F.e.length === n, '7 andere Gruppen bringen keine Zeile'); }

// 8 Schildflächen
frisch(); gib({ schild: [.45, 1, 1, 1] }); gleich(arten(), ['start'], '8 45 %: noch nichts'); gib({ schild: [.29, 1, 1, 1] }); gleich([letzt().k, letzt().p, F.text(letzt())], ['sh30', ['v'], 'Schild vorn unter 30 %'], '8 vorn unter 30 %');
gib({ schild: [.2, 1, 1, 1] }); gib({ schild: [.35, 1, 1, 1] }); gib({ schild: [.1, 1, 1, 1] }); ok(arten().filter(k => k === 'sh30').length === 1, '8 erst über 50 % wieder scharf');
gib({ schild: [0, 1, 1, 1] }); gleich([letzt().k, letzt().a, F.text(letzt())], ['sh0', 2, 'Schild vorn zusammengebrochen'], '8 vorn zusammengebrochen');
gib({ schild: [.6, 1, 1, 1] }); gib({ schild: [0, 1, 1, .2] }); gleich(F.e.slice(-2).map(x => [x.k, x.p[0]]), [['sh0', 'v'], ['sh30', 'r']], '8 60 % auf 0: nur „zusammengebrochen“, rechts unter 30 %');
frisch(); gib({ schild: [.1, .2, .05, .25] }); gleich([letzt().k, letzt().p, F.text(letzt())], ['sh30', ['a'], 'Alle Schilde unter 30 %'], '8 alle zugleich unter 30 %');
gib({ schild: [0, 0, 0, 0] }); gleich([letzt().k, F.text(letzt())], ['sh0', 'Alle Schilde zusammengebrochen'], '8 alle zusammengebrochen');
frisch({ schild: [1, 1] }); gib({ schild: [1, 0] }); gleich(F.text(letzt()), 'Schild hinten zusammengebrochen', '8 zwei Flächen: hinten'); gib({ schild: [.2, 0] }); gleich(F.text(letzt()), 'Schild vorn unter 30 %', '8 zwei Flächen: vorn');
frisch({ schild: [1, 1] }); gib({ schild: [0, 0, 0, 0] }); gleich(letzt().k, 'start', '8 andere Zahl von Flächen: stiller Anfang'); frisch({ schild: [1] }); gib({ schild: [.2] }); gleich(F.text(letzt()), 'Schild unter 30 %', '8 eine Fläche');
gib({ schild: [0] }); gleich(F.text(letzt()), 'Schild zusammengebrochen', '8 eine Fläche zusammengebrochen');
// im NAV-Modus und ohne Generator ruht die Regel, danach wird sie erst mit geladenem Schild wieder scharf
frisch(); gib({ modus: 'NAVIGATION', schild: [.2, .2, .2, .2] }); gib({ modus: 'NAVIGATION', schild: [0, 0, 0, 0] }); gleich(arten(), ['start', 'modus'], '8 NAV fährt die Schilde herunter: keine Zeile');
gib({ schild: [0, 0, 0, 0] }); gib({ schild: [.3, .3, .3, .3] }); gib({ schild: [.05, .3, .3, .3] }); gleich(arten(), ['start', 'modus', 'modus'], '8 zurück im SCM: erst wieder scharf, wenn geladen');
gib({ schild: [.6, .6, .6, .6] }); gib({ schild: [.1, .6, .6, .6] }); gleich(letzt().k, 'sh30', '8 nach dem Laden wieder scharf');
frisch(); gib({ strom: { shieldGenerators: false }, schild: [0, 0, 0, 0] }); gleich(arten(), ['start'], '8 Generator aus: keine Zeile');
frisch({ schild: null }); gib({ schild: null, rumpf: .9 }); gleich(arten(), ['start', 'rumpf'], '8 Fahrzeug ohne Schild');

// 9 Rumpf
frisch(); gib({ rumpf: .996 }); gib({ rumpf: .993 }); gleich(arten(), ['start'], '9 unter einem Prozentpunkt: noch nichts'); gib({ rumpf: .988 });
gleich([letzt().k, letzt().a, letzt().p, F.text(letzt())], ['rumpf', 1, [1.2, 99], 'Rumpftreffer: −1,2 %, Rumpf bei 99 %'], '9 gesammelt ab einem Punkt');
gib({ rumpf: .95 }, 1500); gleich([arten().filter(k => k === 'rumpf').length, letzt().p], [1, [5, 95]], '9 binnen zwei Sekunden wächst die Zeile');
gib({ rumpf: .78 }, 2500); gleich([arten().filter(k => k === 'rumpf').length, letzt().p], [2, [17, 78]], '9 später eine neue Zeile');
{ const vorher = [F, LEUCHTEN, QWARN, sp, opt, uhr];
  frisch(); gib({ rumpf: .8 }); gib({ rumpf: .25 }, 500); gleich([arten(), letzt().a, letzt().p], [['start', 'rumpf'], 2, [75, 25]], '9 wächst eine Zeile bis in die Gefahr, steigt ihr Gewicht');
  [F, LEUCHTEN, QWARN, sp, opt, uhr] = vorher; }
gib({ rumpf: .25 }, 3000); gleich([letzt().a, letzt().p], [2, [53, 25]], '9 unter 30 % ist Gefahr');
for (let i = 1; i <= 12; i++) gib({ rumpf: .25 - i * .012 }, 1000); ok(arten().filter(k => k === 'rumpf').length === 4, '9 Dauerbeschuss: nach zehn Sekunden eine neue Zeile (' + arten().filter(k => k === 'rumpf').length + ')');
gleich([F.e[3].p, letzt().p], [[65, 13], [2.4, 11]], '9 Dauerbeschuss: Summen der beiden Zeilen');
frisch({ rumpf: .5 }); gib({ rumpf: .53 }); gleich(arten(), ['start'], '9 kleine Reparatur zählt nicht'); gib({ rumpf: .6 }); gib({ rumpf: .9 }, 5000); gib({ rumpf: .9 }, 9000); gib({ rumpf: .9 }, 9000); gib({ rumpf: 1 }, 9000);
gleich([arten(), letzt().p, F.text(letzt())], [['start', 'rep'], [50, 100], 'Rumpf repariert: +50 %, Rumpf bei 100 %'], '9 Reparatur als eine Zeile');
frisch(); gib({ rumpf: .995 }); lauf({ rumpf: .995 }, 11); gib({ rumpf: .99 }); gleich(arten(), ['start'], '9 Kratzer verfallen nach zehn Sekunden');

// 10 Waffen: anderthalb Sekunden stabil, höchstens alle vier Sekunden
frisch(); gib({ waffen: [1, 0, 0, 1] }); gib({}, 800); gib({ waffen: [1, 0, 1, 1] }, 400); gleich(arten(), ['start'], '10 Flackern zählt nicht');
lauf({ waffen: [1, 0, 1, 1] }, 1.6); gleich([letzt().k, letzt().p, F.text(letzt())], ['waffen', [1, 4], 'Waffen: 1 von 4 nicht bereit'], '10 eine Waffe nicht bereit');
lauf({}, 2); gleich(letzt().k, 'waffen', '10 Sperrzeit vier Sekunden'); lauf({}, 3); gleich(letzt().k, 'waffenOk', '10 alle Waffen bereit');
frisch({ waffen: null }); gib({ waffen: [0, 0] }); lauf({ waffen: [0, 0] }, 3); gleich(arten(), ['start'], '10 Waffen erscheinen erst später: stiller Anfang');
frisch(); lauf({ waffen: [1, 0, 1, 1] }, 1.2); lauf({}, 1); gleich(arten(), ['start'], '10 eine gute Sekunde nicht bereit: keine Zeile, anderthalb Sekunden müssen es sein');
{ const nav = { modus: 'NAVIGATION', waffen: [0, 0, 0, 0] }, W = () => F.e.filter(x => /^waffen/.test(x.k)).map(x => x.k); // im NAV-Modus ruht die Regel (seit 5.22.0)
  frisch(); lauf(nav, 12); lauf({ waffen: [0, 0, 0, 0] }, .5); lauf({}, 6); gleich(W(), [], '10 im NAV-Modus nicht bereit: keine Zeile');
  frisch(nav); lauf(nav, 12); lauf({}, 6); gleich(W(), [], '10 Aufzeichnung beginnt im NAV-Modus: auch keine Entwarnung');
  frisch(nav); lauf(nav, 3); lauf({ waffen: [1, 0, 1, 1] }, 2); gleich(F.text(letzt()), 'Waffen: 1 von 4 nicht bereit', '10 zurück im SCM-Modus zählt sie wieder');
  lauf(nav, 5); lauf({}, 3); gleich(W(), ['waffen', 'waffenOk'], '10 im SCM-Modus gemeldet, nach dem NAV-Modus bereit'); }

// 11 Gegenmaßnahmen
frisch(); gib({ cm: [23, 8] }); gib({ cm: [22, 8] }, 600); gib({ cm: [20, 8] }, 2000); gleich([arten(), letzt().p, F.text(letzt())], [['start', 'decoy'], [4, 20], 'Decoys ausgeworfen: 4, noch 20 an Bord'], '11 Decoys in einer Zeile');
gib({ cm: [19, 8] }, 3000); ok(arten().filter(k => k === 'decoy').length === 2, '11 später eine neue Zeile'); gib({ cm: [19, 7] }); gleich(F.text(letzt()), 'Noise gesetzt: 1, noch 7 an Bord', '11 Noise');
gib({ cm: [24, 8] }); gleich(letzt().k, 'cmVoll', '11 aufgefüllt'); ok(arten().filter(k => k === 'cmVoll').length === 1, '11 beide aufgefüllt: eine Zeile');
frisch({ cm: null }); gib({ cm: [10, 2] }); gib({ cm: [9, 2] }); gleich(arten(), ['start', 'decoy'], '11 Bestand erst später bekannt: stiller Anfang, dann Zeile');
frisch({ cm: [10, 2] }); gib({ cm: [24, 2] }); gib({ cm: [24, 8] }, 1000); gleich(arten(), ['start', 'cmVoll'], '11 erst Decoys, eine Sekunde später Noise aufgefüllt: eine Zeile');

// 11b Nach dem Einsteigen setzt sich der Bestand fünf Sekunden lang (seit 5.21.1)
frisch({ schiff: null }); lauf({ schiff: null }, 1); gib({ cm: [0, 0] }); gib({ cm: [96, 0] }, 1000); gib({ cm: [96, 10] }, 3000); lauf({ cm: [96, 10] }, 10); gleich(arten(), ['start', 'schiff'], '11b Hochzählen nach dem Einsteigen ist kein Auffüllen');
gib({ cm: [90, 10] }); gib({ cm: [96, 10] }, 1000); gleich(arten(), ['start', 'schiff', 'decoy', 'cmVoll'], '11b danach zählt Auffüllen wieder');
frisch({ schiff: null }); gib({ cm: [10, 2] }); gib({ cm: [24, 2] }, 4900); gleich(arten(), ['start', 'schiff'], '11b vor fünf Sekunden still'); gib({ cm: [25, 2] }, 100); gleich(letzt().k, 'cmVoll', '11b ab fünf Sekunden eine Zeile');
frisch({ schiff: null }); gib({ cm: [24, 8] }); gib({ cm: [22, 8] }, 1000); gleich(letzt().k, 'decoy', '11b Auswerfen zählt auch in den ersten Sekunden');

// 12 Treibstoff. Wasserstoff seit 5.21.1: erst nach drei Sekunden und nur bei laufendem Schiff
const zahlH2 = () => arten().filter(k => k === 'h2').length;
frisch(); lauf({ h2: .21 }, 5); gleich(arten(), ['start'], '12 21 %: nichts');
{ gib({ h2: .2 }); const t0 = uhr; lauf({ h2: .2 }, 2.9); gleich(arten(), ['start'], '12 noch keine drei Sekunden'); gib({ h2: .2 }); gleich([F.text(letzt()), letzt().a, letzt().t], ['Wasserstoff unter 20 %', 1, t0], '12 Wasserstoff, mit der Uhrzeit des Unterschreitens'); }
gib({ h2: .22 }); lauf({ h2: .19 }, 5); ok(zahlH2() === 1, '12 erst über 25 % wieder scharf'); gib({ h2: .3 }); lauf({ h2: .1 }, 3.1); ok(zahlH2() === 2, '12 danach wieder');
frisch(); lauf({ h2: .1 }, 2); gib({ h2: .5 }); lauf({ h2: .1 }, 2); gib({ h2: .5 }); gleich(arten(), ['start'], '12 zweimal zwei Sekunden unten: keine Zeile');
gib({ qf: .15 }); gleich(F.text(letzt()), 'Quantentreibstoff unter 15 %', '12 Quantentreibstoff');
// Abschalten wie am echten Spiel: Der Wert fällt, kurz darauf sind Kraftwerk und Triebwerke aus. Beim Einschalten hängt er nach.
for (const [was, strom] of [['Kraftwerk', { powerplants: false }], ['Triebwerke', { engines: false }]]) {
  frisch(); lauf({ h2: 0 }, .8); lauf({ h2: 0, strom }, 20); lauf({ h2: 0 }, 8); lauf({}, 5); ok(zahlH2() === 0, '12 ' + was + ' aus und wieder an: keine Zeile');
  lauf({ h2: .15 }, 3.2); ok(zahlH2() === 1, '12 ' + was + ': danach zählt ein leerer Tank wieder');
  lauf({ h2: 0, strom }, 5); lauf({ h2: .22 }, 1); lauf({ h2: .19 }, 5); ok(zahlH2() === 1, '12 ' + was + ' aus: Gemeldetes bleibt gemeldet, bis 25 %'); }
// Kalt einsteigen, hochfahren, wieder abschalten, aussteigen: die Folge aus der Aufnahme vom 30.12.2026
{ frisch({ schiff: null }); lauf({ schiff: null }, 3);
  const kalt = { gelandet: true, h2: 0, cm: [0, 0], waffen: [0, 0, 0, 0], schild: [0], strom: { engines: false, shieldGenerators: false } }, voll = { gelandet: true, h2: .95, cm: [96, 10] };
  lauf(kalt, .3); lauf({ ...kalt, cm: [96, 10] }, 6); lauf({ ...kalt, cm: [96, 10], waffen: [1, 1, 1, 1], ann: { thr: MAJ, wpn: MAJ, shld: MAJ } }, 1.5);
  lauf(voll, 10); lauf({ ...voll, h2: 0 }, .5); lauf({ ...voll, h2: 0, strom: { engines: false } }, 1); lauf({ schiff: null }, 1);
  gleich(arten(), ['start', 'schiff', 'trAn', 'waffenOk', 'trAus', 'ohne'], '12 Ein- und Ausschalten: nur, was wirklich geschah'); }

// 13 Figur, Server, Netz
frisch(); gib({ hp: 97 }); gleich(arten(), ['start'], '13 drei Punkte: nichts'); gib({ hp: 90 }); gleich([letzt().k, letzt().a, F.text(letzt())], ['verletzt', 1, 'Verletzt: Gesundheit bei 90 %'], '13 verletzt');
gib({ hp: 60 }, 1000); gleich([arten().filter(k => k === 'verletzt').length, letzt().p], [1, [60]], '13 binnen zwei Sekunden dieselbe Zeile'); gib({ hp: 25 }, 4000); gleich([letzt().a, letzt().p], [2, [25]], '13 unter 30 % ist Gefahr');
gib({ hp: 25, o2: 30 }); gleich([letzt().k, letzt().a, F.text(letzt())], ['o2', 2, 'Blutsauerstoff bei 30 %'], '13 Blutsauerstoff'); gib({ hp: 25, o2: 40 }); gib({ hp: 25, o2: 20 }); ok(arten().filter(k => k === 'o2').length === 1, '13 erst über 50 % wieder scharf');
frisch(); gib({ sfps: 7 }); gleich(F.text(letzt()), 'Server-FPS unter 8', '13 Server-FPS'); gib({ sfps: 12 }); gib({ sfps: 5 }); ok(arten().filter(k => k === 'sfps').length === 1, '13 Server: erst ab 15 wieder scharf');
gib({ sfps: 0 }); gib({ ping: 260 }); gleich(F.text(letzt()), 'Ping über 250 ms', '13 Ping'); gib({ ping: 100 }); gib({ ping: 400 }); ok(arten().filter(k => k === 'ping').length === 1, '13 Ping: Sperrzeit 30 Sekunden');

// 14 Fahrzeug betreten, verlassen, wechseln: Der Stand am Fahrzeug beginnt neu
frisch({ schiff: null }); gib({ rumpf: .4, schild: [0, 0, 0, 0], ann: { cool: MAJ, misl: MAJ } }); gleich([arten(), F.text(letzt())], [['start', 'schiff'], 'Im Fahrzeug: Testschiff Eins'], '14 einsteigen: nur eine Zeile');
gib({ rumpf: .35, schild: [0, 0, 0, 0], ann: { cool: MAJ, misl: MAJ } }); gleich(letzt().k, 'rumpf', '14 danach zählt der Rumpf');
gib({ schiff: 'TEST_Schiff_Zwei', name: 'Testschiff Zwei', rumpf: 1 }); gleich(F.e.slice(-2).map(x => F.text(x)), ['Schiffsdaten enden: Testschiff Eins', 'Im Fahrzeug: Testschiff Zwei'], '14 Wechsel');
gib({ schiff: null }); gleich(F.text(letzt()), 'Schiffsdaten enden: Testschiff Zwei', '14 aussteigen'); gib({ schiff: null, hp: 80 }); gleich(letzt().k, 'verletzt', '14 die Figur läuft weiter');

// 15 Lücke und Menü: Danach merkt das erste Paket nur den Stand
frisch(); lauf({}, 3); gib({ rumpf: .3, schild: [0, 0, 0, 0], ann: { misl: MAJ } }, 25000); gleich([arten(), F.text(letzt())], [['start', 'luecke'], 'Lücke in der Aufzeichnung: 25 s'], '15 nach der Lücke nur die Lücke');
gib({ rumpf: .2, schild: [0, 0, 0, 0], ann: { misl: MAJ } }); gleich(letzt().k, 'rumpf', '15 danach wieder Ereignisse');
frisch(); lauf({}, 2); { const n = F.m.length; for (let i = 0; i < 150; i++) gib({ spiel: 'GAME_STATE_FRONT_END', schiff: null, hp: 0 }); ok(F.m.length === n, '15 im Menü keine Messpunkte'); gib({ spiel: 'GAME_STATE_LOADING', schiff: null }); gib({});
  gleich([arten(), letzt().p], [['start', 'luecke'], [15]], '15 Menü und Ladebild zählen als Lücke'); }
frisch(); lauf({}, 3); uhr -= 60000; gib({}); gleich([arten(), F.m.length], [['start'], 1], '15 Uhr zurückgestellt: neue Aufzeichnung');
// still(): so lange schweigt das Spiel schon. Das Fenster zeigt damit „Keine Daten“ statt einer Warnung oder Entwarnung.
neuStart(); F.wach(); gleich(F.still(uhr), 0, '15 ohne jede Daten gibt es kein Schweigen zu messen');
frisch(); lauf({}, 3); gleich(F.still(uhr), 0, '15 gerade kam ein Paket: kein Schweigen'); uhr += 4000; gleich(F.still(uhr), 4000, '15 vier Sekunden nach dem letzten Paket');
for (let i = 0; i < 80; i++) gib({ spiel: 'GAME_STATE_FRONT_END', schiff: null }); gleich(F.still(uhr), 12000, '15 Pakete aus dem Menü zählen nicht als Daten'); ok(F.still(uhr) > F.STILLE, '15 … und nach mehr als zehn Sekunden gilt das Spiel als stumm');
gib({}); gleich(F.still(uhr), 0, '15 das Spiel meldet sich wieder');
{ const letzter = F.m[F.m.length - 1][0]; F.sichere(uhr); neuStart(true); uhr += 2500; F.wach(); gleich(F.still(uhr), uhr - letzter, '15 nach dem Neuladen, vor dem ersten Paket: gemessen ab dem letzten Messpunkt'); }

// 16 Tod: Ereignis des Spiels und Gesundheit null sind ein Tod, die Aufnahme bleibt liegen
frisch(); F.setzeDauer(60); lauf({}, 90); gib({ ann: { misl: MAJ } }); gib({ ann: { misl: MAJ }, cm: [22, 8] }, 500); gib({ ann: { misl: MAJ }, cm: [22, 8], schild: [.2, 1, 1, 1] }, 500); gib({ ann: { misl: MAJ }, cm: [22, 8], schild: [0, 1, 1, 1], rumpf: .78 }, 500);
gib({ ann: { misl: MAJ }, cm: [22, 8], schild: [0, 1, 1, 1], rumpf: .31, waffen: [0, 0, 1, 1] }, 3000); lauf({ ann: { misl: MAJ }, cm: [22, 8], schild: [0, 1, 1, 1], rumpf: .31, waffen: [0, 0, 1, 1] }, 2);
uhr += 100; F.ereignis('ACTOR_DEAD', false);
{ const t = uhr; ok(F.todNeu && F.wartet && !!F.tod, '16 Tod gemeldet, Aufnahme liegt vor'); gleich(letzt().k, 'tot', '16 Zeile „Gestorben“');
  gleich(F.tod.schiff, 'Testschiff Eins', '16 Schiff der Aufnahme'); gleich(F.tod.ort, 'Probehafen, Testmond', '16 Ort der Aufnahme');
  gib({ schiff: null, hp: 0 }); ok(arten().filter(k => k === 'tot').length === 1, '16 Gesundheit null danach: kein zweiter Tod'); gleich(letzt().k, 'ohne', '16 Schiffsdaten enden');
  gleich(F.tod.e.map(x => x.k), ['anflug', 'decoy', 'sh30', 'sh0', 'rumpf', 'rumpf', 'waffen', 'tot', 'ohne'], '16 Ereignisse der Aufnahme');
  F.todNeu = false; lauf({ schiff: null, hp: 0 }, 4); ok(!F.todOffen && !F.todNeu, '16 nach drei Sekunden ist die Aufnahme fertig');
  const s = F.stand('tod'); ok(s.art === 'tod' && s.tod === t && s.von === t - 60000 && s.bis === t + 3000, '16 Fenster der Aufnahme'); gleich(s.schiff, 'Testschiff Eins', '16 Schiff bleibt das vom Augenblick des Todes');
  ok(s.m.length >= 60 && s.m.length <= 62 && s.m[0][0] >= s.von && s.m[0][0] - s.von < 1100 && s.m[s.m.length - 1][0] <= s.bis && s.bis - s.m[s.m.length - 1][0] < 1100, '16 Messpunkte: eine Minute davor und drei Sekunden danach (' + s.m.length + ')');
  F.ereignis('ACTOR_RESPAWN', false); lauf({ schiff: null, hp: 100 }, 200);
  const s2 = F.stand('tod'); ok(s2 && s2.m.length === s.m.length && s2.e.length === 9, '16 die Aufnahme übersteht das Weiterlaufen'); ok(F.e.every(x => x.k !== 'tot'), '16 aus der laufenden Aufzeichnung ist der Tod herausgefallen');
  F.gesehen(); ok(!F.wartet && !!F.tod, '16 angesehen: Markierung weg, Aufnahme bleibt');
  uhr += 3600000; gib({ schiff: null }); ok(F.tod === null && F.stand('tod') === null, '16 nach einer Stunde ist die Aufnahme weg'); }
// Gesundheit null ohne Ereignis des Spiels, dann das Ereignis: ein Tod. Nach 15 Sekunden zählt ein neuer.
frisch({ schiff: null }); gib({ schiff: null, hp: 0 }); ok(F.todNeu && arten().filter(k => k === 'tot').length === 1, '16 Gesundheit null gilt als Tod'); gleich(F.tod.schiff, '', '16 zu Fuß gestorben: kein Schiff');
uhr += 2000; F.ereignis('ACTOR_DEAD', false); ok(arten().filter(k => k === 'tot').length === 1, '16 das Ereignis danach: derselbe Tod');
lauf({ schiff: null, hp: 100 }, 16); F.ereignis('ACTOR_DEAD', false); ok(arten().filter(k => k === 'tot').length === 2, '16 später ein neuer Tod');
// Schiff explodiert, zwei Sekunden später stirbt die Figur: Die Aufnahme nennt das Schiff
frisch(); lauf({}, 2); gib({ schiff: null, hp: 10 }); gib({ schiff: null, hp: 10 }, 2000); F.ereignis('ACTOR_DEAD', false); gleich(F.tod.schiff, 'Testschiff Eins', '16 Schiff kurz vor dem Tod verloren');
frisch(); lauf({}, 2); lauf({ schiff: null, hp: 10 }, 30); F.ereignis('ACTOR_DEAD', false); gleich(F.tod.schiff, '', '16 Schiff schon eine halbe Minute verlassen: Die Aufnahme nennt keines');
// 16b Der letzte Stand vor dem Tod steht neben den Kurven: Er kommt aus dem letzten Datenpaket, nicht aus dem letzten Messpunkt
{ const I = k => F.FELDER.indexOf(k), wert = (...k) => k.map(x => F.tod.w ? F.tod.w[I(x)] : 'fehlt');
  frisch(); lauf({}, 3); gib({ rumpf: .5 }); gib({ rumpf: .22, schildGes: .1, schild: [0, .4, 0, 0], g: -7.5 }); gib({ rumpf: .07, schildGes: 0, schild: [0, 0, 0, 0], g: 1 }); uhr += 60; F.ereignis('ACTOR_DEAD', false);
  ok(F.m[F.m.length - 1][I('hull')] === 100, '16b Voraussetzung: Der letzte Messpunkt kennt die Treffer noch nicht');
  gleich(wert('hull', 'sh', 'shMin', 'g'), [7, 0, 0, -7.5], '16b Tod durch das Ereignis des Spiels: Werte des letzten Pakets, G-Last als Spitze'); gleich(F.tod.w[0], uhr - 60, '16b vorn steht die Zeit dieses Pakets');
  gleich(F.stand('tod').w, F.tod.w, '16b das Fenster bekommt sie'); ok(F.stand('live').w === undefined, '16b die laufende Aufzeichnung hat keinen solchen Stand');
  frisch(); lauf({}, 3); gib({ rumpf: .3 }); gib({ rumpf: .12, hp: 0, g: 6 }); gleich(wert('hull', 'hp', 'g').concat(F.tod.w[0]), [12, 0, 6, uhr], '16b Tod durch Gesundheit null: Werte dieses Pakets');
  const w = JSON.stringify(F.tod.w); lauf({ rumpf: .5, hp: 0 }, 4); gleich(JSON.stringify(F.tod.w), w, '16b was danach kommt, ändert ihn nicht');
  ok(F.m.length === 8 && F.m.every((q, i) => !i || q[0] - F.m[i - 1][0] === 1000), '16b der Tod bringt keinen zusätzlichen Messpunkt (' + F.m.length + ')');
  frisch(); lauf({}, 3); gib({ rumpf: .3, feuer: .6 }); gib({ rumpf: .04, waffen: [0, 0, 0, 1] }); gib({ schiff: null, hp: 0, sfps: 18, ping: 90 });
  gleich(wert('hull', 'wr', 'gun', 'hp', 'sfps', 'ping').concat(F.tod.w[0]), [4, 1, 60, 0, 18, 90, uhr - 100], '16b die Schiffsdaten enden mit dem Tod: letzte Werte des Schiffs, Figur und Server von jetzt');
  frisch(); lauf({}, 2); gib({ rumpf: .04 }); lauf({ schiff: null, hp: 10 }, 4); F.ereignis('ACTOR_DEAD', false); gleich([F.tod.schiff].concat(wert('hull', 'hp'), F.tod.w[0]), ['Testschiff Eins', 4, 10, uhr - 4000], '16b Schiff vier Sekunden vorher verloren: Name und Werte gehören zusammen');
  frisch(); lauf({}, 2); lauf({ schiff: null, hp: 10 }, 30); F.ereignis('ACTOR_DEAD', false); gleich([F.tod.schiff].concat(wert('hull', 'wn', 'hp')), ['', null, null, 10], '16b Schiff schon eine halbe Minute verlassen: weder Name noch Werte');
  frisch({ schiff: null }); gib({ schiff: null, hp: 0 }); gleich(wert('hull', 'hp'), [null, 0], '16b zu Fuß gestorben: nur die Figur');
  neuStart(); F.ereignis('ACTOR_DEAD', false); ok(!!F.tod && F.tod.w === null, '16b Tod vor dem ersten Datenpaket: Aufnahme ja, Stand nein'); }
// die übrigen Ereignisse des Spiels
frisch(); for (const k of ['ACTOR_SPAWN', 'ACTOR_ENTER_SEAT', 'ACTOR_LEAVE_SEAT', 'ACTOR_DOWNED', 'ACTOR_RESPAWN', 'UNBEKANNT']) F.ereignis(k, false);
gleich(texte().slice(1), ['Im Universum erschienen', 'Platz genommen', 'Sitz verlassen', 'Kampfunfähig', 'Neu erschienen'], '16 Ereignisse des Spiels'); ok(F.e[4].a === 2, '16 kampfunfähig ist Gefahr');

// 17 Sitzungsspeicher: Neuladen der Seite, Demo, strenge Prüfung
frisch(); lauf({}, 20); gib({ rumpf: .9 }); F.ereignis('ACTOR_DEAD', false); lauf({ schiff: null, hp: 0 }, 4);
{ const m = F.m.length, e = arten(), tod = JSON.stringify(F.tod); F.sichere(uhr); ok(!!sp.d.sccFlug, '17 im Sitzungsspeicher abgelegt');
  neuStart(true); uhr += 2000; F.wach(); ok(F.m.length === m && F.wartet && JSON.stringify(F.tod) === tod, '17 nach dem Neuladen wieder da (vor dem ersten Paket)'); gleich(arten(), e, '17 Ereignisse wieder da');
  gib({ schiff: null, hp: 100 }); gleich(arten(), e, '17 kurze Pause beim Neuladen: keine Lücke'); ok(F.m.length === m + 1, '17 es geht nahtlos weiter');
  F.sichere(uhr); neuStart(true); uhr += 40000; gib({ schiff: null, hp: 100 }); gleich(letzt().k, 'luecke', '17 lange Pause: Lücke'); gleich(letzt().p, [40], '17 Länge der Lücke'); }
// Neuladen binnen einer Sekunde (auch der Wechsel der Ansicht): Es bleibt bei einem Messpunkt je Sekunde
{ const stand = [F, LEUCHTEN, QWARN, sp, opt, uhr];
  frisch(); lauf({}, 5); const m = F.m.length, letzter = F.m[m - 1][0]; F.sichere(uhr); neuStart(true); gib({}, 300);
  ok(F.m.length === m, '17 Neuladen binnen einer Sekunde: Das erste Paket bringt keinen zweiten Messpunkt in derselben Sekunde (' + F.m.length + ' statt ' + m + ')');
  while (uhr < letzter + 1000) gib({}, 100);
  ok(F.m.length === m + 1 && F.m[m][0] - letzter === 1000, '17 … der nächste kommt eine Sekunde nach dem letzten (' + (F.m.length > m ? F.m[m][0] - letzter : 'keiner') + ')');
  lauf({}, 3); ok(F.m.length === m + 4 && F.m[m + 3][0] - letzter === 4000, '17 … und danach wieder einer je Sekunde (' + F.m.length + ' statt ' + (m + 4) + ')');
  [F, LEUCHTEN, QWARN, sp, opt, uhr] = stand; }
// Demo: nichts im Speicher, und der echte Stand kommt nach der Demo wieder
{ const vorher = F.m.length, geschrieben = sp.n, e0 = arten(); gib({}, 100, true); ok(F.m.length === 1 && arten().join() === 'start', '17 Demo beginnt leer'); const n1 = sp.n; lauf({ rumpf: .5 }, 40, true); F.ereignis('ACTOR_DEAD', true); F.sichere(uhr);
  ok(sp.n === n1 && n1 === geschrieben + 1, '17 in der Demo wird nichts geschrieben (nur der echte Stand beim Wechsel)'); ok(!!F.tod, '17 die Demo hat ihre eigene Aufnahme');
  gib({ schiff: null }, 100, false); ok(F.m.length === vorher + 1, '17 nach der Demo ist der echte Stand wieder da (' + F.m.length + '/' + vorher + ')'); gleich(arten(), e0.concat(['luecke']), '17 nichts aus der Demo im echten Stand, nur die Lücke'); ok(F.tod === null || F.tod.schiff !== undefined, '17 Aufnahme des echten Stands'); }
// unlesbarer oder fremder Inhalt bleibt draußen
{ const gutM = [[uhr - 2000].concat(new Array(16).fill(1)), [uhr - 1000].concat(new Array(16).fill(null))], gutE = [{ t: uhr - 1500, k: 'schiff', a: 0, p: ['Testschiff'] }];
  const probe = (inhalt, was, soll) => { sp = speicher(); sp.d.sccFlug = typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt); neuStart(true); F.wach(); ok((F.m.length > 0) === soll, '17 ' + was); };
  probe({ v: 1, m: gutM, e: gutE }, 'gültiger Inhalt wird gelesen', true);
  probe('{kaputt', 'kein JSON', false); probe({ v: 2, m: gutM, e: gutE }, 'andere Fassung', false); probe({ v: 1, m: [[uhr, 1, 2]], e: [] }, 'zu kurzer Messpunkt', false);
  probe({ v: 1, m: [gutM[1], gutM[0]], e: [] }, 'Zeiten rückwärts', false); probe({ v: 1, m: [[uhr + 60000].concat(new Array(16).fill(1))], e: [] }, 'Zeit in der Zukunft', false);
  probe({ v: 1, m: [[uhr - 1000, 'x'].concat(new Array(15).fill(1))], e: [] }, 'Text statt Zahl', false); probe({ v: 1, m: gutM, e: [{ t: uhr - 1500, k: 'erfunden', a: 0 }] }, 'unbekanntes Ereignis', false);
  probe({ v: 1, m: gutM, e: [{ t: uhr - 1500, k: 'schiff', a: 7, p: ['x'] }] }, 'unbekanntes Gewicht', false); probe({ v: 1, m: gutM, e: [{ t: uhr - 1500, k: 'schiff', a: 0, p: ['x'.repeat(200)] }] }, 'überlanger Text', false);
  probe({ v: 1, m: gutM, e: [{ t: uhr - 500, k: 'schiff', a: 0, p: ['B'] }, { t: uhr - 1500, k: 'ohne', a: 0, p: ['A'] }] }, 'Ereignisse rückwärts', false);
  probe({ v: 1, m: gutM, e: [{ t: uhr + 60000, k: 'schiff', a: 0, p: ['x'] }] }, 'Ereignis aus der Zukunft', false);
  probe({ v: 1, m: gutM, e: Array.from({ length: 401 }, (_, i) => ({ t: uhr - 2000 + i, k: 'modus', a: 0, p: ['SCM'] })) }, 'mehr Ereignisse, als die Liste fasst', false);
  probe({ v: 1, m: Array.from({ length: 701 }, (_, i) => [uhr - 701000 + i * 1000].concat(new Array(16).fill(1))), e: [] }, 'mehr Messpunkte, als zehn Minuten fassen', false);
  probe({ v: 1, m: gutM, e: [{ t: uhr - 1500, k: 'schiff', a: 0, p: [{ html: '<b>' }] }] }, 'Objekt als Angabe', false); probe({ v: 1, m: gutM, e: [{ t: uhr - 1500, k: 'constructor', a: 0 }] }, 'geerbter Name als Ereignis', false);
  probe({ v: 1, m: gutM, e: gutE, tod: { t: uhr - 500, dauer: 77, schiff: '', ort: '', m: [], e: [] } }, 'Aufnahme mit unbekannter Dauer: laufender Stand ja', true); ok(F.tod === null, '17 … die Aufnahme nicht');
  probe({ v: 1, m: gutM, e: [{ t: uhr - 1500, k: 'schiff', a: 0, p: ['a', 'b', 'c', 'd'] }] }, 'vier Angaben an einem Ereignis', false);
  probe({ v: 1, m: gutM, e: gutE, tod: { t: uhr - 500, dauer: 60, schiff: 'x'.repeat(200), ort: 'Testmond', m: gutM, e: gutE }, wartet: true }, 'Aufnahme mit überlangem Schiffsnamen: laufender Stand ja', true); ok(F.tod === null && !F.wartet, '17 … die Aufnahme nicht');
  probe({ v: 1, m: gutM, e: gutE, tod: { t: uhr - 500, dauer: 60, schiff: 'Testschiff', ort: 'Testmond', m: gutM, e: gutE }, wartet: 'ja' }, 'Aufnahme, deren Marke kein Wahrheitswert ist', true); ok(!!F.tod && !F.wartet, '17 … wird gelesen, wartet aber nicht');
  probe({ v: 1, m: gutM, e: gutE, tod: { t: uhr - 500, dauer: 60, schiff: 'Testschiff', ort: 'Testmond', m: gutM, e: gutE }, wartet: true }, 'Aufnahme mit gültiger Form', true); ok(!!F.tod && F.wartet, '17 … wird gelesen');
  const mitStand = (w, was, soll) => { probe({ v: 1, m: gutM, e: gutE, tod: { t: uhr - 500, dauer: 60, schiff: 'Testschiff', ort: 'Testmond', m: gutM, e: gutE, w }, wartet: true }, 'Aufnahme, Stand vor dem Tod: ' + was, true); ok(!!F.tod && JSON.stringify(F.tod.w) === JSON.stringify(soll), '17 … Aufnahme da, Stand ' + (soll ? 'gelesen' : 'verworfen')); };
  const gutW = [uhr - 700].concat(new Array(16).fill(5)); mitStand(gutW, 'gültig', gutW); mitStand(undefined, 'fehlt', null); mitStand([uhr - 700, 1, 2], 'zu kurz', null); mitStand([uhr - 700, '<b>'].concat(new Array(15).fill(5)), 'Text statt Zahl', null); mitStand([uhr - 100].concat(new Array(16).fill(5)), 'jünger als der Tod', null);
  probe({ v: 1, m: gutM, e: gutE }, 'noch einmal gültiger Inhalt', true);
  F.leer(); ok(!('sccFlug' in sp.d) && F.m.length === 0 && F.tod === null, '17 Leeren löscht auch den Sitzungsspeicher'); gib({}); gleich(arten(), ['start'], '17 nach dem Leeren beginnt eine neue Aufzeichnung'); }

// Die Liste fasst höchstens 400 Zeilen, die ältesten fallen heraus
frisch(); F.setzeDauer(600); for (let i = 0; i < 450; i++) gib({ modus: i % 2 ? 'SCM' : 'NAVIGATION' }, 1000);
ok(F.e.length === 400 && F.e[0].k === 'modus' && letzt().k === 'modus', '17 mehr als 400 Ereignisse in zehn Minuten: Die Liste behält die neuesten 400 (' + F.e.length + ')');
// Angesehen wird sofort gemerkt: Nach dem Neuladen wartet die Aufnahme nicht noch einmal
frisch(); lauf({}, 5); F.ereignis('ACTOR_DEAD', false); lauf({ schiff: null, hp: 0 }, 4); F.gesehen(); neuStart(true); uhr += 1500; F.wach();
ok(!!F.tod && !F.wartet, '17 angesehen und gleich neu geladen: Die Aufnahme ist da, wartet aber nicht mehr');

// 18 Stand für das Fenster und Fächer für kleine Kurven
frisch({ tempo: 99 }); F.setzeDauer(60); for (let i = 0; i < 30; i++) gib({ tempo: 100 + i }, 1000);
{ const s = F.stand(); ok(s.art === 'live' && s.bis === uhr && s.von === uhr - 60000 && s.m === F.m && s.dauer === 60 && s.schiff === 'Testschiff Eins', '18 laufender Stand'); ok(F.stand('tod') === null, '18 ohne Tod keine Aufnahme');
  const r = F.reihe('spd', 60); ok(r.a.length === 60 && r.a[59] === 129 && r.a[58] === 128 && r.a[30] === 100 && r.a[29] === 99 && r.a[28] === undefined, '18 Fächer: neuester Wert rechts, links leer'); gleich([r.min, r.max, r.letzt], [99, 129, 129], '18 kleinster, größter, letzter Wert');
  uhr += 20000; const s2 = F.stand(); ok(s2.bis === uhr && s2.m.length === 31, '18 ohne neue Daten läuft das Fenster weiter'); uhr += 15000; ok(F.stand().m.length === 26, '18 und Altes fällt auch ohne neue Daten heraus (' + F.stand().m.length + ')'); }

// 18b Sprungtunnel und Sternsystem (REISE, seit 5.23.0): Zeilen mit der Zeit des Geschehens, G-Last ohne die 204 G, kein NAV-Hinweis im Tunnel
{ let hinweise = 0; const flug = (sekunden, ab, bis, nach) => { const t0 = uhr; for (let i = 1; i <= sekunden * 10; i++) { const t = i / 10, d = t >= ab && t < bis;
    gib({ modus: 'NAVIGATION', tempo: d ? 211.5 : 150 + t % 7, g: !d ? 1 : t < ab + .3 ? 203.94 : 30, qf: .7 - .0028 * (Math.max(ab, Math.min(t, bis)) - ab), ort: t >= bis - 6 ? nach : ['Nyx System', 'Pyro Gateway'] }); if (F.reise.tunnel && QWARN.nav) hinweise++; } return t0; };
  frisch({ modus: 'NAVIGATION', ort: ['Nyx System', 'Pyro Gateway'] }); let t0 = flug(120, 10, 102, ['Pyro System', 'Nyx Gateway']);
  gleich(arten(), ['start', 'tunnel', 'system'], '18b Einflug und Ankunft'); gleich(texte().slice(1), ['Einflug in den Sprungtunnel', 'Sternsystem gewechselt: Nyx → Pyro, 1:32 min im Tunnel'], '18b Texte');
  gleich(F.e.slice(1).map(x => Math.round((x.t - t0) / 1000)), [10, 102], '18b Zeiten des Geschehens');
  const gs = F.m.map(p => p[F.FELDER.indexOf('g')]).filter(x => x !== null); ok(Math.max(...gs) <= 2 && gs.length < F.m.length - 85, '18b keine G-Last aus dem Tunnel: ' + Math.max(...gs)); ok(!hinweise, '18b kein NAV-Hinweis aus dem Tunnel');
  // Die Zeilen überstehen das Neuladen der Seite (Form im Sitzungsspeicher)
  F.sichere(uhr); neuStart(true); gib({ ort: ['Pyro System'] }); gleich(arten().slice(0, 3), ['start', 'tunnel', 'system'], '18b nach dem Neuladen noch da');
  frisch({ modus: 'NAVIGATION', ort: ['Nyx System', 'Pyro Gateway'] }); flug(70, 10, 41, ['Nyx System']);
  gleich(texte().slice(1), ['Einflug in den Sprungtunnel', 'Durchflug gescheitert nach 31 s'], '18b gescheitert'); gleich(letzt().a, 1, '18b als Warnung');
  F.sichere(uhr); neuStart(true); gib({ ort: ['Nyx System'] }); ok(arten().includes('tunnelAb'), '18b auch das übersteht das Neuladen');
  frisch({ schiff: null, ort: ['Stanton System'] }); lauf({ schiff: null, ort: ['Stanton System'] }, 3); lauf({ schiff: null, ort: ['Pyro System'] }, 3); gleich(texte().slice(1), ['Sternsystem gewechselt: Stanton → Pyro'], '18b ohne Schiffsdaten, ohne Dauer'); }

// 19 Jede Kennung hat einen Text, und jeder Text steht im englischen Wörterbuch
{ const en = {}; for (const d of fs.readdirSync(path.join(wurzel, 'i18n'))) if (/^en.*\.json$/.test(d)) Object.assign(en, JSON.parse(fs.readFileSync(path.join(wurzel, 'i18n', d), 'utf8')));
  gefragt.clear();
  const proben = { stoer: [['pwr'], ['cool'], ['thr'], ['wpn'], ['shld'], ['qdrv'], ['radr']], radar: [[1], [3]], modus: [['NAVIGATION'], ['SCM']], sprung: [['Testziel'], ['']], sh30: ['v', 'h', 'l', 'r', 'a', 'e'].map(x => [x]), sh0: ['v', 'h', 'l', 'r', 'a', 'e'].map(x => [x]), treffer: [[1], [4]] };
  for (const k of Object.keys(F.TEXT)) for (const p of proben[k] || [[3, 5]]) { const t = F.text({ k, p }); ok(typeof t === 'string' && t.length > 3 && t.indexOf('undefined') < 0 && t.indexOf('{') < 0, '19 Text für ' + k + ': ' + t); }
  gleich(F.text({ k: 'gibtsnicht' }), 'gibtsnicht', '19 unbekannte Kennung bleibt stehen');
  const gleichlautend = new Set(['Radar']); // im Englischen dasselbe Wort
  for (const s of gefragt) ok(Object.prototype.hasOwnProperty.call(en, s) || gleichlautend.has(s), '19 fehlt im englischen Wörterbuch: ' + s);
  ok(gefragt.size >= 50, '19 Texte geprüft: ' + gefragt.size);
  // Das Fenster (FLUG): jeder Text, der wörtlich in T('…') oder Tf('…') steht, auch die seltenen wie „Keine Daten“
  const fenster = new Set(); for (const m of eigen.slice(eigen.indexOf('\nconst FLUG = ')).matchAll(/\bTf?\('((?:[^'\\]|\\.)*)'/g)) fenster.add(m[1]);
  const ohne = [...fenster].filter(t => !Object.prototype.hasOwnProperty.call(en, t) && !gleichlautend.has(t));
  ok(fenster.size >= 30 && !ohne.length, '19 Texte des Fensters ohne Eintrag im englischen Wörterbuch (' + fenster.size + ' geprüft): ' + ohne.join(' | ')); }

// 20 Verdeckte Seite: Der Datenstrom (STROM) gibt jedes Paket gleich an den Flugschreiber und zeichnet nichts. Nach einer Pause
// wartet er einen Zeitgeber ab und nimmt nur das neueste Paket. Wird die Seite sichtbar, zeichnet er das letzte.
{ const a = gemeinsam.indexOf('\nconst STROM = '), e = gemeinsam.indexOf('\n})();', a), hoerer = {}, docH = {}, faellig = [], neben = [], bekannt = [], bild = [], dok = { hidden: false, addEventListener(k, f) { docH[k] = f; } };
  const still = new Proxy({}, { get: () => () => {} });
  class ES { constructor() { this.readyState = 1; } addEventListener(k, f) { hoerer[k] = f; } close() {} }
  const STROM = new Function('document', 'EventSource', 'performance', 'setTimeout', 'setInterval', 'MESS', 'HD', 'INV', 'PROF', 'FLUG', gemeinsam.slice(a, e + 6) + '\nreturn STROM;')(dok, ES, performance, f => { faellig.push(f); }, () => {}, still, still, still, still, { verdeckt: f => neben.push(f.n), kennt: f => bekannt.push(f.n) });
  STROM.oeffne('/events', { f: f => bild.push(f.n) });
  let n = 0; const da = (ms = 100) => { uhr += ms; hoerer.f({ data: JSON.stringify({ n: ++n }) }); }, wecke = () => { for (const f of faellig.splice(0)) f(); };
  da(); wecke(); gleich([bild, neben], [[1], []], '20 sichtbar: zeichnen, der Flugschreiber läuft in der Ansicht mit');
  dok.hidden = true; da(); da(); gleich([bild, neben, faellig.length], [[1], [], 1], '20 gerade verdeckt: Das erste Paket wartet den Zeitgeber ab'); wecke(); gleich([bild, neben], [[1], [3]], '20 und dann zählt das neueste');
  da(); da(); da(); gleich([bild, neben, faellig.length], [[1], [3, 4, 5, 6], 0], '20 danach jedes Paket sofort, ohne Zeitgeber, ohne zu zeichnen');
  da(60000); da(1); da(1); gleich([neben.length, faellig.length], [4, 1], '20 nach einer Pause des Browsers: alte Pakete zählen nicht einzeln'); wecke(); gleich(neben.slice(-1), [9], '20 nur das neueste');
  dok.hidden = false; docH.visibilitychange(); wecke(); gleich([bild, neben.length], [[1, 9], 5], '20 wieder sichtbar: Das letzte Paket wird gezeichnet');
  gleich(bekannt, [9], '20 und gilt dem Flugschreiber als schon aufgezeichnet (seit 5.21.3)'); da(); wecke(); gleich([bild.slice(-1), bekannt], [[10], [9]], '20 das nächste Paket ist wieder neu');
  dok.hidden = true; da(); docH.visibilitychange && wecke(); dok.hidden = false; const vor = neben.length; docH.visibilitychange(); dok.hidden = true; wecke(); gleich(neben.length, vor, '20 kurz auf- und wieder zugedeckt: Dasselbe Paket zählt nicht zweimal');
  dok.hidden = false; da(); docH.visibilitychange(); wecke(); gleich([bild.slice(-1), bekannt], [[12], [9]], '20 kommt vor dem Zeichnen ein neueres Paket, gilt dieses als neu'); }

console.log(schlecht ? `${schlecht} Fehler, ${gut} bestanden` : `Flugschreiber: alle ${gut} Prüfpunkte bestanden`);
process.exit(schlecht ? 1 : 0);
