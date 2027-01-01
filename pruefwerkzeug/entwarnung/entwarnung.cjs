/* Prüft die Regel zur Entwarnung nach einer Störung (ENTWARNUNG in quelltext/ui/gemeinsam.js) ohne Browser und ohne Spiel:
   node pruefwerkzeug/entwarnung/entwarnung.cjs
   Die Bausteine kommen aus der Quelle und bekommen eine eigene Uhr. gang() spielt Datenpakete im Abstand von 100 ms ab. Wie eine Ansicht
   meldet es eine Störung, sobald eine Leuchte auf Rot wechselt, und sammelt die Entwarnungen mit ihrer Zeit. */
const fs = require('fs'), path = require('path');
const quelle = fs.readFileSync(path.join(__dirname, '../../quelltext/ui/gemeinsam.js'), 'utf8');
const stueck = name => { const a = quelle.indexOf('\nconst ' + name + ' = {'); if (a < 0) throw new Error(name + ' fehlt'); const e = quelle.indexOf('\n};', a); return quelle.slice(a, e + 3); };
let uhr = 100000;
const bau = () => new Function('performance', stueck('LEUCHTEN') + stueck('SCHADEN') + stueck('ENTWARNUNG') + '\nreturn {L: LEUCHTEN, E: ENTWARNUNG};')({ now: () => uhr });
let gut = 0, schlecht = 0;
const gleich = (a, b, was) => { if (JSON.stringify(a) === JSON.stringify(b)) gut++; else { schlecht++; console.log(`FEHLER: ${was}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`); } };
// ein Fahrzeug: Leuchten kurz geschrieben ({shld: 'MAJOR_ON'}), sonst alles unauffällig
const schiff = (an = {}, o = {}) => ({ className: o.cls || 'ANVL_Hornet_F7A_Mk2', masterMode: { mode: 'VEHICLE_MASTER_MODE_' + (o.mm || 'SCM') }, power: Object.assign({ powerplants: true, coolers: true, engines: true, weapons: true, shieldGenerators: true }, o.pw),
  annunciators: o.ohne ? null : Object.fromEntries(['pwr', 'cool', 'thr', 'wpn', 'shld', 'qdrv', 'radr'].map(k => [k, 'ANNUNCIATOR_STATE_' + (an[k] || 'NOMINAL')])) });
function gang(schritte, melden = true) { // [[Sekunden, Fahrzeug oder null, 'stumm' = keine Pakete]]
  const B = bau(), aus = [], t0 = uhr, rot = {};
  for (const [sek, vs, stumm] of schritte) for (let i = 0; i < Math.round(sek * 10); i++) {
    if (!stumm) {
      B.L.neu(vs); for (const g of B.E.neu(vs)) aus.push([Math.round((uhr - t0) / 100) / 10, g.k + (g.gelb ? ' gelb' : '')]);
      const a = B.L.bau(vs) || {};
      for (const k of ['pwr', 'cool', 'thr', 'wpn', 'shld', 'qdrv', 'radr']) { if (k === 'thr' && B.L.schubRuht) continue; const r = /MAJOR/.test(String(a[k] || '')); if (r && !rot[k] && melden) B.E.melde(k); rot[k] = r; }
    }
    uhr += 100;
  }
  uhr += 1e6; return aus;
}
const ok = schiff(), S = { shld: 'MAJOR_ON' };
gleich(gang([[5, ok]]), [], 'ohne Störung keine Entwarnung');
gleich(gang([[2, schiff(S)], [10, ok]]), [[5, 'shld']], 'Entwarnung nach drei ruhigen Sekunden, genau einmal');
gleich(gang([[2, schiff(S)], [10, ok]], false), [], 'nicht gemeldete Störung: keine Entwarnung');
gleich(gang([[2, schiff({ shld: 'MAJOR_FLASHING' })], [2, ok], [1, schiff(S)], [10, ok]]), [[8, 'shld']], 'kurz ruhig zählt nicht, die Zeit beginnt von vorn');
gleich(gang([[2, schiff({ wpn: 'MAJOR_ON' })], [10, schiff({ wpn: 'MINOR_ON' })]]), [[5, 'wpn gelb']], 'Hinweis bleibt: Entwarnung mit Zusatz');
gleich(gang([[2, schiff({ wpn: 'MINOR_ON' })], [10, ok]]), [], 'nur ein gelber Hinweis: keine Entwarnung');
gleich(gang([[2, schiff({ radr: 'MAJOR_ON' })], [10, ok]]), [], 'Radar erfasst uns ist keine Störung');
gleich(gang([[2, schiff(S)], [9, schiff({ shld: 'OFF' })], [9, ok]]), [[14, 'shld']], 'abgeschaltet (Leuchte aus) ist nicht behoben');
gleich(gang([[2, schiff(S)], [9, schiff({}, { pw: { shieldGenerators: false } })], [9, ok]]), [[14, 'shld']], 'abgeschaltet (ohne Energie) ist nicht behoben');
gleich(gang([[2, schiff(S)], [9, schiff({}, { ohne: true })], [9, ok]]), [[14, 'shld']], 'fehlende Leuchten sind keine Entwarnung');
gleich(gang([[2, schiff({ shld: 'MAJOR_ON', cool: 'MAJOR_ON', pwr: 'MAJOR_ON' })], [1.5, schiff({ cool: 'MAJOR_ON', pwr: 'MAJOR_ON' })], [10, schiff({ pwr: 'MAJOR_ON' })]]), [[5, 'cool'], [5, 'shld']], 'fast zugleich behoben: zusammen, was noch rot ist, wartet');
gleich(gang([[2, schiff(S)], [5, null], [10, ok]]), [], 'ausgestiegen: vergessen');
gleich(gang([[2, schiff(S)], [10, schiff({}, { cls: 'RSI_Mantis' })]]), [], 'anderes Schiff: vergessen');
// Anlauf: Nach dem Einschalten ist das Schild am echten Spiel bis zu 6,7 Sekunden rot. Das ist keine Störung, also folgt auch keine Entwarnung
gleich(gang([[3, schiff({ shld: 'OFF' })], [6.7, schiff(S)], [10, ok]]), [], 'Schild läuft an: weder Störung noch Entwarnung');
gleich(gang([[3, schiff({ shld: 'OFF' })], [16, schiff(S)], [10, ok]]), [[22, 'shld']], 'nach 15 Sekunden immer noch rot: Störung, danach Entwarnung');
gleich(gang([[2, schiff(S)], [3, schiff({ shld: 'OFF' })], [6.7, schiff(S)], [10, ok]]), [[14.7, 'shld']], 'gestört, aus und wieder an: Der Anlauf zählt nicht als ruhig');
// Triebwerke: Im NAV-Modus ruhen ihre Meldungen, auch noch drei Sekunden danach
gleich(gang([[2, schiff({ thr: 'MAJOR_ON' })], [10, schiff({ thr: 'MAJOR_ON' }, { mm: 'NAVIGATION' })], [10, schiff({ thr: 'MAJOR_ON' })]]), [], 'Triebwerke: Ruhe im NAV-Modus ist keine Entwarnung');
gleich(gang([[2, schiff({ thr: 'MAJOR_ON' })], [10, schiff({}, { mm: 'NAVIGATION' })], [10, ok]]).map(x => x[1]), ['thr'], 'Triebwerke: zurück im SCM-Modus und unauffällig: Entwarnung');
// Datenpause: Die Zeit beginnt von vorn
gleich(gang([[2, schiff(S)], [1, ok], [20, ok, 'stumm'], [10, ok]]), [[26, 'shld']], 'nach einer Pause der Daten zählt die Zeit von vorn');
// Flackern: Nach einer Entwarnung muss die Anlage beim nächsten Mal zwanzig Sekunden ruhig bleiben, nach einer Minute wieder drei
gleich(gang([[2, schiff(S)], [5, ok], [1, schiff(S)], [10, ok], [1, schiff(S)], [30, ok]]), [[5, 'shld'], [39, 'shld']], 'Rückfall: erst nach zwanzig ruhigen Sekunden');
gleich(gang([[2, schiff(S)], [70, ok], [1, schiff(S)], [30, ok]]), [[5, 'shld'], [76, 'shld']], 'nach einer ruhigen Minute wieder drei Sekunden');
console.log(`${gut + schlecht} Prüfpunkte, ${schlecht ? schlecht + ' FEHLER' : 'alles in Ordnung'}`);
process.exit(schlecht ? 1 : 0);
