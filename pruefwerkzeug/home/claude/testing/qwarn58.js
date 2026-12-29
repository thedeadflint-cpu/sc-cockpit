// 5.8: Trockenlauf der Warnlogik zum Quantumantrieb (QWARN aus ui/gemeinsam.js) mit gestellter Uhr, ohne Browser und ohne Test-Spiel.
// 31 Fälle: reguläre Ankunft, Abbruch mit offener Restzeit und Reststrecke, zurückgenommene oder fehlende Werte, Stille des Spiels,
// eigene Taste, Sitz verlassen, anderes Schiff, abgeschaltete Warnung; dazu „NAV wird nicht bereit“ und der Wechsel ohne Wirkung.
// Aufruf: node qwarn58.js [Pfad zu gemeinsam.js]   (ohne Angabe /home/claude/sc5/ui/gemeinsam.js). Rückgabewert 1, wenn ein Fall abweicht.
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(process.argv[2] || '/home/claude/sc5/ui/gemeinsam.js', 'utf8');
const a = src.indexOf('const QWARN = {'), b = src.indexOf('// Warnton zum abgebrochenen Sprung');
let jetzt = 100000;
const ctx = {performance: {now: () => jetzt}, T: s => s, Tf: (s, ...v) => s.replace(/\{(\d)\}/g, (m, i) => v[+i]), Math, String, isFinite, console};
vm.createContext(ctx); vm.runInContext(src.slice(a, b) + '\nthis.QWARN = QWARN;', ctx);
const Q = ctx.QWARN;
const F = (st, o = {}) => ({vehicle: {state: {className: o.cls || 'RSI_Mantis', masterMode: {mode: 'VEHICLE_MASTER_MODE_' + (o.mm || 'NAVIGATION'), spooled: o.sp !== false},
  quantumTravel: Object.assign({state: 'QUANTUM_TRAVEL_STATE_' + st}, o.eta != null ? {etaSeconds: o.eta} : {}, o.weg != null ? {remainingDistanceM: o.weg} : {}, o.ziel ? {destination: {displayName: o.ziel}} : {})}}});
const SD = {qspool: 6};
let ok = 0, bad = 0;
function fall(name, schritte, erwartet, opt) {
  Q.leer(); Q.eigen = 0; let ab = 0, nav = 0, art = [];
  for (const s of schritte) { // [dt in ms, frame | funktion]
    jetzt += s[0];
    if (typeof s[1] === 'function') { s[1](); continue; }
    const r = Q.neu(s[1], SD, opt); if (r.ab) ab++; if (r.nav) { nav++; art.push(Q.nav.art); }
  }
  const ist = {ab, nav, art: art.join(',')}, gut = ist.ab === erwartet.ab && ist.nav === (erwartet.nav || 0) && (erwartet.art === undefined || erwartet.art === ist.art);
  console.log((gut ? 'ok   ' : 'FEHL ') + name + '  ' + JSON.stringify(ist) + (gut ? '' : '  erwartet ' + JSON.stringify(erwartet)));
  gut ? ok++ : bad++;
}
const sprung = (von, bis, schritt, extra) => { const z = []; for (let e = von; e >= bis; e -= schritt) z.push([schritt * 1000, F('TRAVELING', Object.assign({eta: e, weg: e * 5e7, ziel: 'ArcCorp'}, extra || {}))]); return z; };
const wdh = (n, dt, f) => Array.from({length: n}, () => [dt, f]);

fall('reguläre Ankunft (eta läuft auf 0,1 s, dann IDLE)', sprung(20, 0.1, 0.1).concat([[100, F('IDLE')]]), {ab: 0});
fall('reguläre Ankunft über COOLDOWN', sprung(20, 0.1, 0.1).concat([[100, F('COOLDOWN')], [100, F('IDLE')]]), {ab: 0});
fall('Abbruch bei 120 s Rest -> IDLE', sprung(180, 120, 0.1).concat([[100, F('IDLE')]]), {ab: 1});
fall('Abbruch bei 120 s Rest -> COOLDOWN', sprung(180, 120, 0.1).concat([[100, F('COOLDOWN')], [100, F('IDLE')]]), {ab: 1});
fall('Abbruch, Spiel nimmt Zeit und Strecke 1,5 s vorher zurück', sprung(180, 120, 0.1).concat(wdh(15, 100, F('TRAVELING')), [[100, F('IDLE')]]), {ab: 1});
fall('Zeit und Strecke fehlen schon 6 s vor dem Ende: keine Warnung', sprung(180, 120, 0.1).concat(wdh(60, 100, F('TRAVELING')), [[100, F('IDLE')]]), {ab: 0});
fall('Spiel sendet nie Zeit und Strecke: keine Warnung', wdh(50, 100, F('TRAVELING')).concat([[100, F('IDLE')]]), {ab: 0});
fall('nur Strecke, Abbruch weit vor dem Ziel', wdh(50, 100, F('TRAVELING', {weg: 4e10})).concat([[100, F('IDLE')]]), {ab: 1});
fall('nur Strecke, Ankunft (zuletzt 800 km)', wdh(50, 100, F('TRAVELING', {weg: 8e5})).concat([[100, F('IDLE')]]), {ab: 0});
fall('Abbruch bei 4 s Rest: zu knapp, keine Warnung', sprung(20, 4, 0.1).concat([[100, F('IDLE')]]), {ab: 0});
fall('Abbruch bei 8 s Rest', sprung(20, 8, 0.1).concat([[100, F('IDLE')]]), {ab: 1});
fall('eigene Taste aus dem Cockpit', sprung(180, 120, 0.1).concat([[0, () => Q.gesendet('v_toggle_qdrive_engagement')], [300, F('IDLE')]]), {ab: 0});
fall('eigene Taste, 10 s vorher (zählt nicht mehr)', sprung(180, 170, 0.1).concat([[0, () => Q.gesendet('v_master_mode_set_scm')]], sprung(170, 160, 0.1), [[100, F('IDLE')]]), {ab: 1});
fall('Sitz verlassen (kein Fahrzeug mehr)', sprung(180, 120, 0.1).concat([[100, {vehicle: null}]]), {ab: 0});
fall('anderes Schiff nach dem Sprung', sprung(180, 120, 0.1).concat([[100, F('IDLE', {cls: 'DRAK_Cutlass_Black'})]]), {ab: 0});
fall('3 s Stille, dann IDLE (Rest 117 s)', sprung(180, 120, 0.1).concat([[3000, F('IDLE')]]), {ab: 1});
fall('30 s Stille, dann IDLE: keine Warnung', sprung(180, 120, 0.1).concat([[30000, F('IDLE')]]), {ab: 0});
fall('Warnung ausgeschaltet', sprung(180, 120, 0.1).concat([[100, F('IDLE')]]), {ab: 0}, {ab: false, nav: true});
fall('zwei Abbrüche nacheinander', sprung(180, 120, 0.5).concat([[100, F('IDLE')]], wdh(20, 500, F('IDLE')), sprung(110, 60, 0.5), [[100, F('IDLE')]]), {ab: 2});
// NAV
const nsp = F('IDLE', {sp: false}), nok = F('IDLE'), scm = F('IDLE', {mm: 'SCM'});
fall('NAV spult 6 s, dann bereit', wdh(60, 100, nsp).concat(wdh(20, 100, nok)), {ab: 0, nav: 0});
fall('NAV spult 16,9 s (Grenze 17 s)', wdh(169, 100, nsp).concat(wdh(20, 100, nok)), {ab: 0, nav: 0});
fall('NAV spult 25 s', wdh(250, 100, nsp), {ab: 0, nav: 1, art: 'spult'});
fall('NAV spult 25 s, bereit, spult wieder 25 s', wdh(250, 100, nsp).concat(wdh(20, 100, nok), wdh(250, 100, nsp)), {ab: 0, nav: 2, art: 'spult,spult'});
fall('NAV spult 25 s, Hinweis ausgeschaltet', wdh(250, 100, nsp), {ab: 0, nav: 0}, {ab: true, nav: false});
fall('NAV, Antrieb aus (OFF), nicht bereit, 25 s', wdh(250, 100, F('OFF', {sp: false})), {ab: 0, nav: 0});
fall('SCM, nicht bereit, 25 s', wdh(250, 100, F('IDLE', {mm: 'SCM', sp: false})), {ab: 0, nav: 0});
fall('NAV gewählt, Modus wechselt nach 1 s', [[100, scm], [0, () => Q.wirkte('v_master_mode_set_nav', 'SCM')]].concat(wdh(10, 100, scm), wdh(100, 100, nok)), {ab: 0, nav: 0});
fall('NAV gewählt, Modus bleibt SCM', [[100, scm], [0, () => Q.wirkte('v_master_mode_set_nav', 'SCM')]].concat(wdh(100, 100, scm)), {ab: 0, nav: 1, art: 'kein'});
fall('Modus weitergeschaltet aus SCM, bleibt SCM', [[100, scm], [0, () => Q.wirkte('v_master_mode_cycle', 'VEHICLE_MASTER_MODE_SCM')]].concat(wdh(100, 100, scm)), {ab: 0, nav: 1, art: 'kein'});
fall('Modus weitergeschaltet aus NAV (nach SCM): kein Hinweis', [[100, nok], [0, () => Q.wirkte('v_master_mode_cycle', 'VEHICLE_MASTER_MODE_NAVIGATION')]].concat(wdh(100, 100, scm)), {ab: 0, nav: 0});
fall('NAV gewählt, dann ausgestiegen', [[100, scm], [0, () => Q.wirkte('v_master_mode_set_nav', 'SCM')]].concat(wdh(20, 100, scm), wdh(80, 100, {vehicle: null})), {ab: 0, nav: 0});
console.log(ok + ' bestanden, ' + bad + ' fehlgeschlagen');
// Dauer des Hinweises „kein“: steht er nach 8 s nicht mehr?
Q.leer(); jetzt += 100; Q.neu(scm, SD); Q.wirkte('v_master_mode_set_nav', 'SCM'); let an = 0, aus = 0;
for (let i = 0; i < 200; i++) { jetzt += 100; Q.neu(scm, SD); if (Q.nav) an++; else if (an) aus++; }
const dauer = an / 10 >= 7.9 && an / 10 <= 8.3 && aus > 0 && Q.navKurz() === '';
console.log((dauer ? 'ok   ' : 'FEHL ') + 'Hinweis „kein“ stand ' + an / 10 + ' s, danach weg für ' + aus / 10 + ' s; Kurztext zuletzt: ' + JSON.stringify(Q.navKurz()));
process.exitCode = bad || !dauer ? 1 : 0;
