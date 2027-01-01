/* Prüft die Regel für Reisen zwischen Sternsystemen ohne Browser: node reise.cjs
   Der Baustein REISE wird aus ui/gemeinsam.js gelesen und mit eigener Uhr und nachgebauten Paketen gefüttert. Die Zahlen des
   Durchflugs (204 G, stehendes Tempo, 0,28 % Treibstoff je Sekunde, 92 s) stammen von anderen Werkzeugen, nicht aus Bastis Spiel. */
'use strict';
const fs = require('fs'), path = require('path');
const quelle = fs.readFileSync(path.join(__dirname, '../../quelltext/ui/gemeinsam.js'), 'utf8');
const a = quelle.indexOf('const REISE = {'), b = quelle.indexOf('\n};\n', a); if (a < 0 || b < 0) throw new Error('REISE nicht gefunden');
let uhr = 1000;
const R = new Function('performance', 'T', 'Tf', quelle.slice(a, b + 4) + '\nreturn REISE;')({ now: () => uhr }, s => s, (s, ...x) => s.replace(/\{(\d)\}/g, (_, i) => x[i]));
let gut = 0, schlecht = 0;
const ok = (x, n) => { if (x) gut++; else { schlecht++; console.log('FEHLER: ' + n); } };
const ist = (x, y, n) => ok(JSON.stringify(x) === JSON.stringify(y), n + ': ' + JSON.stringify(x) + ' statt ' + JSON.stringify(y));
const ort = (...n) => n.map(x => ({ id: x.replace(/[ -]/g, ''), displayName: x }));
const paket = o => ({ game: { state: 'GAME_STATE_' + (o.spiel || 'IN_GAME'), gameMode: o.art || 'SC_Default' }, actor: { vitals: { health: { current: o.hp === undefined ? 100 : o.hp, max: 100 } }, state: { location: { hierarchy: o.ort || [] } } },
  vehicle: o.fuss ? null : { state: { className: o.cls || 'ANVL_Hornet', quantumTravel: { state: 'QUANTUM_TRAVEL_STATE_' + (o.qt || 'IDLE') }, flight: { instruments: { speed: o.v, quantumFuel: o.qf, gMeter: { current: o.g === undefined ? 1 : o.g, max: o.gm || 7 } } } } } });
// Ein Ablauf: f(t) liefert den Stand zur Zeit t (Sekunden), takt ist der Abstand der Pakete in ms. Gibt die Ereignisse mit Zeit zurück.
function lauf(dauer, f, takt = 103, weiter) {
  if (!weiter) { R.leer(); uhr += 1e6; }
  const t0 = uhr, aus = []; lauf.g = []; lauf.tunnel = null;
  for (let t = 0; t <= dauer; t += takt / 1000) { uhr = t0 + t * 1000; const o = f(t); if (!o) continue; const e = R.neu(paket(o)); if (e) aus.push({ art: e.art, von: e.von, nach: e.nach, dauer: e.dauer === null ? null : Math.round(e.dauer), t: +(t - e.alter / 1000).toFixed(1) }); const g = R.g(o.g === undefined ? 1 : o.g); if (g !== null) lauf.g.push(g); if (R.tunnel && lauf.tunnel === null) lauf.tunnel = t; }
  return aus;
}
/* Der Durchflug: Einflug bei E, Austritt bei A, das neue System steht ab S. */
const flug = ({ E = 10, A = 102, S = A - 12, von = ort('Nyx System', 'Pyro Gateway'), nach = ort('Pyro System', 'Nyx Gateway'), stoss = 0.4, v0 = 210.37, qf = true, leer = 0 } = {}) => t => {
  const d = t >= E && t < A;
  return { v: d ? v0 : t < E ? v0 - 30 + t * 2.9 : 180 + 9 * Math.sin(t), g: !d ? 1 + Math.sin(t) : t < E + stoss ? 203.94 : 24 + 19 * Math.exp((E - t) / 30), qf: qf ? 0.8 - 0.0028 * (Math.min(t, A) < E ? 0 : Math.min(t, A) - E) : undefined, gm: t >= E ? 203.94 : 7, ort: t >= S ? (t < S + leer ? [] : nach) : von };
};
const MAXG = () => Math.max(...lauf.g.map(Math.abs));

ist(lauf(130, flug()).map(x => ({ ...x, t: Math.round(x.t) })), [{ art: 'ein', von: 'Nyx', nach: '', dauer: null, t: 10 }, { art: 'an', von: 'Nyx', nach: 'Pyro', dauer: 92, t: 102 }], 'System wechselt zwölf Sekunden vor dem Austritt');
ok(MAXG() <= 2, 'G-Last ohne den Tunnel: ' + MAXG()); ok(lauf.tunnel < 12.5, 'Einflug binnen 2,5 s erkannt: ' + lauf.tunnel);
ok(R.spitze(203.94) !== null && R.spitze(203.94) <= 2.1, 'eigener Spitzenwert statt 204: ' + R.spitze(203.94)); ok(R.spitze(66) === 66, 'ein echter Spitzenwert bleibt');
for (const takt of [52, 103, 203]) for (const S of [90, 101.9, 102, 104, 110]) { const e = lauf(130, flug({ S }), takt); ist(e.map(x => [x.art, x.nach, x.dauer]), [['ein', '', null], ['an', 'Pyro', 92]], 'Takt ' + takt + ', System ab ' + S); }
{ const e = lauf(130, flug({ stoss: 0 })); ist(e.map(x => [x.art, x.dauer]), [['ein', null], ['an', 92]], 'G-Spitze verpasst, stehendes Tempo genügt'); ok(lauf.g.filter(g => Math.abs(g) > 2.01).length <= 1, 'auch dann höchstens ein Wert aus dem Tunnel'); }
{ const e = lauf(130, flug({ qf: false })); ist(e.map(x => [x.art, x.dauer]), [['ein', null], ['an', 92]], 'ohne Treibstoffwert'); }
{ const e = lauf(130, flug({ leer: 20 })); ist(e.map(x => x.art), ['ein', 'an'], 'leere Ortsangabe beim Übergang'); }
// Die Seite geht erst im Tunnel auf: erkannt, aber ohne Dauer
{ const g = flug(), e = lauf(70, t => g(t + 50)); ist(e.map(x => [x.art, x.nach, x.dauer]), [['ein', '', null], ['an', 'Pyro', null]], 'Seite im Tunnel geöffnet'); }
{ const g = flug(); R.leer(); uhr += 1e6; lauf(40, t => g(t + 50), 103, true); ok(R.tunnel && R.rest() === null && R.restText() === 'Dauer unbekannt', 'ohne Einflug keine Restzeit'); }
{ lauf(40, flug()); ok(Math.abs(R.rest() - 62) < 1, 'Restzeit 30 s nach dem Einflug: ' + R.rest()); ok(R.restText() === 'Austritt in etwa 65 s', R.restText()); ok(Math.abs(R.anteil() - 30 / 92) < 0.02, 'Anteil'); }
// Das Sprungtor nennt das Ziel
{ lauf(40, flug()); ok(R.tunnel.ziel === 'Pyro', 'Ziel aus dem Sprungtor: ' + R.tunnel.ziel); lauf(40, flug({ von: ort('Nyx System', 'Levski') })); ok(R.tunnel.ziel === '', 'ohne Tor kein Ziel'); lauf(40, flug({ von: ort('Nyx-System', 'Pyro-Gateway') })); ok(R.tunnel.ziel === 'Pyro' && R.tunnel.von === 'Nyx', 'deutsche Schreibung'); }
// Gescheitert: nach 31 s hinausgeworfen, der Ort nennt nur noch das alte System
{ const e = lauf(80, flug({ A: 41, S: 41, nach: ort('Nyx System') })); ist(e.map(x => [x.art, x.von, x.dauer]), [['ein', 'Nyx', null], ['ab', 'Nyx', 31]], 'gescheiterter Durchflug'); ok(Math.abs(e[1].t - 41) < 0.3, 'Zeit des Austritts'); ok(R.sys.name === 'Nyx', 'System bleibt'); }
// Wechsel ohne erkannten Tunnel
{ const e = lauf(20, t => ({ fuss: true, ort: t < 8 ? ort('Stanton System', 'Pyro Gateway') : ort('Pyro System') })); ist(e.map(x => [x.art, x.von, x.nach, x.dauer, Math.round(x.t)]), [['an', 'Stanton', 'Pyro', null, 8]], 'als Mitreisender ohne Schiffsdaten'); }
// Im Tunnel aufgestanden
{ const g = flug(), e = lauf(130, t => Object.assign(g(t), { fuss: t > 50 })); ist(e.map(x => [x.art, x.nach, x.dauer]), [['ein', '', null], ['an', 'Pyro', null]], 'im Tunnel aufgestanden'); }
{ const g = flug(), e = lauf(130, t => Object.assign(g(t), { fuss: t > 50 && t < 70 })); ist(e.map(x => [x.art, x.dauer]), [['ein', null], ['an', 92]], 'aufgestanden und wieder hingesetzt'); }
// Was kein Wechsel ist
const still = (n, d, f) => ist(lauf(d, f), [], n);
still('leere Ortsangabe', 20, t => ({ v: 100 + t, ort: t > 5 && t < 12 ? [] : ort('Nyx System', 'Levski') }));
still('kurzes Flackern', 20, t => ({ v: 100 + t, ort: t > 5 && t < 5.6 ? ort('Pyro System') : ort('Nyx System') }));
still('Eintrag ohne System', 20, t => ({ v: 100 + t, ort: t > 5 ? ort('Levski') : ort('Nyx System') }));
still('Nyx System und Nyx-System sind dasselbe', 20, t => ({ v: 100 + t, ort: [{ id: 'x', displayName: t > 5 ? 'Nyx-System' : 'Nyx System' }] }));
still('Tod und Aufwachen anderswo', 60, t => ({ fuss: t > 10, v: 100 + t, hp: t > 8 && t < 20 ? 0 : 100, ort: t > 20 ? ort('Stanton System') : ort('Pyro System') }));
still('Hauptmenü dazwischen', 60, t => ({ v: 100 + t, spiel: t > 10 && t < 20 ? 'FRONT_END' : t >= 20 && t < 30 ? 'LOADING' : 'IN_GAME', ort: t > 30 ? ort('Stanton System') : ort('Pyro System') }));
still('Pause von 40 s', 60, t => t > 10 && t < 50 ? null : ({ v: 100 + t, ort: t > 30 ? ort('Stanton System') : ort('Pyro System') }));
still('Arena Commander', 30, t => ({ art: 'EA_FreeFlight', v: 100 + t, ort: t > 10 ? ort('Stanton System') : ort('Pyro System') }));
// Was kein Tunnel ist
still('Aufprall mit 180 G', 40, t => ({ v: t < 10 ? 250 : 0.4 * Math.abs(Math.sin(t)), g: t >= 10 && t < 10.3 ? 180 : 1, qf: 0.8, ort: ort('Nyx System') }));
still('Aufprall und Stillstand', 40, t => ({ v: t < 10 ? 250 : 0, g: t >= 10 && t < 10.3 ? 180 : 0, qf: 0.8, ort: ort('Nyx System') }));
still('gleichmäßiger Flug mit 66 G beim Bremsen', 60, t => ({ v: t < 20 ? 217 : 120, g: t > 20 && t < 21 ? 66 : 1, qf: 0.8, ort: ort('Nyx System') }));
still('Quantensprung', 90, t => ({ v: t < 10 ? 200 + t : t < 70 ? 2.4e7 : 150 + t, qt: t < 5 ? 'IDLE' : t < 10 ? 'ALIGNING' : t < 70 ? 'TRAVELING' : 'COOLDOWN', g: t > 69.9 && t < 70.4 ? 60 : 0.5, qf: 0.8 - 0.002 * Math.max(0, Math.min(t, 70) - 10), ort: ort('Nyx System') }));
still('geparkt, Treibstoff wird abgegeben', 60, t => ({ v: 0, g: 0, qf: 0.8 - 0.003 * t, ort: ort('Nyx System') }));
still('Daten stehen ganz still', 60, t => ({ v: 200, g: 1, qf: 0.8, ort: ort('Nyx System') }));
// Zwei Durchflüge nacheinander, hin und zurück
{ const h = flug(), z = flug({ von: ort('Pyro System', 'Nyx Gateway'), nach: ort('Nyx System', 'Pyro Gateway') }), e = lauf(270, t => t < 135 ? h(t) : z(t - 135)); ist(e.map(x => [x.art, x.von, x.nach]), [['ein', 'Nyx', ''], ['an', 'Nyx', 'Pyro'], ['ein', 'Pyro', ''], ['an', 'Pyro', 'Nyx']], 'hin und zurück'); }
// Ein zweites Mal dasselbe Paket (Aufdecken der Seite) ändert nichts
{ const g = flug(); R.leer(); uhr += 1e6; let n = 0; const t0 = uhr; for (let t = 0; t < 130; t += 0.103) { uhr = t0 + t * 1000; const p = paket(g(t)); if (R.neu(p)) n++; if (R.neu(p)) n++; } ok(n === 2, 'doppelte Pakete: ' + n); }
// Texte
ist(R.text({ art: 'an', von: 'Nyx', nach: 'Pyro', dauer: 92 }), ['Nyx → Pyro', 'Sternsystem gewechselt, 1:32 min im Sprungtunnel'], 'Text der Ankunft');
ist(R.text({ art: 'an', von: '', nach: 'Pyro', dauer: null }), ['Pyro', 'Sternsystem gewechselt'], 'Text ohne Herkunft');
ist(R.text({ art: 'ab', von: 'Nyx', dauer: 31 }), ['Durchflug gescheitert', 'Weiter im System Nyx'], 'Text des Fehlschlags');
// Die Vorführung der Demo läuft durch dieselbe Regel
{ R.leer(); uhr += 1e6; const t0 = uhr, aus = []; for (let t = 0; t < 60; t += 0.1) { uhr = t0 + t * 1000; const p = paket({ v: 1, qf: 0.6, ort: ort('Stanton') }); if (!R.demo(p, t)) break; const e = R.neu(p); if (e) aus.push([e.art, e.von, e.nach, e.dauer === null ? null : Math.round(e.dauer)]); } ist(aus, [['ein', 'Nyx', '', null], ['an', 'Nyx', 'Pyro', 24]], 'Demo'); }
console.log(`${gut + schlecht} Prüfpunkte, ${schlecht ? schlecht + ' FEHLER' : 'alles in Ordnung'}`); process.exit(schlecht ? 1 : 0);
