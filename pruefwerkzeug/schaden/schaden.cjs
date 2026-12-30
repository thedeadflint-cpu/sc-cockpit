/* Prüft die Regel „Schaden am Schiffsbild“ (SCHADEN in quelltext/ui/gemeinsam.js) ohne Browser und ohne Spiel:
   node pruefwerkzeug/schaden/schaden.cjs
   Die Bausteine LEUCHTEN und SCHADEN werden aus der Quelle gelesen und mit einer eigenen Uhr gefüttert. */
const fs = require('fs'), path = require('path');
const quelle = fs.readFileSync(path.join(__dirname, '../../quelltext/ui/gemeinsam.js'), 'utf8');
const stueck = name => { const a = quelle.indexOf('\nconst ' + name + ' = {'); if (a < 0) throw new Error(name + ' fehlt'); const e = quelle.indexOf('\n};', a); return quelle.slice(a, e + 3); };
let uhr = 1000;
const performance = { now: () => uhr };
// Sitzungsspeicher des Browsers, nachgebaut: n zählt, wie oft geschrieben wurde
const speicher = () => ({ d: {}, n: 0, getItem(k) { return k in this.d ? this.d[k] : null; }, setItem(k, v) { this.d[k] = String(v); this.n++; } });
const bau = sp => new Function('performance', 'sessionStorage', stueck('LEUCHTEN') + stueck('SCHADEN') + '\nreturn {LEUCHTEN, SCHADEN};')(performance, sp);
const { LEUCHTEN, SCHADEN } = bau(speicher());

let gut = 0, schlecht = 0;
const ok = (b, was) => { if (b) gut++; else { schlecht++; console.log('FEHLER: ' + was); } };
const nah = (a, b, was, tol = 1e-6) => ok(Math.abs(a - b) <= tol, `${was}: ${a} statt ${b}`);
const N = 'ANNUNCIATOR_STATE_NOMINAL';
const vs = (hp, faces, mehr) => Object.assign({ className: 'ANVL_Hornet_F7C', health: hp, shields: faces ? { level: 1, faces } : undefined,
  annunciators: { pwr: N, wpn: N, thr: N, shld: N, cool: N, qdrv: N, radr: N }, power: { powerplants: true, engines: true, weapons: true, coolers: true, sensors: true, shieldGenerators: true },
  masterMode: { mode: 'VEHICLE_MASTER_MODE_SCM' } }, mehr);
const paket = (v, ms = 100) => { uhr += ms; LEUCHTEN.neu(v); SCHADEN.neu(v); };
const summe = () => Object.values(SCHADEN.d).reduce((a, b) => a + b, 0);
const seite = (b, k) => b.seiten.find(s => s.k === k);

// 1 Die linke Fläche fällt, dann sinkt der Rumpf: Der Verlust gehört nach links
SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1])); paket(vs(1, [1, 1, .6, 1])); paket(vs(.97, [1, 1, .5, 1]));
nah(SCHADEN.d.l, .03, '1 links'); nah(SCHADEN.d.o, 0, '1 ohne Seite');
{ const b = SCHADEN.bild('voll'); ok(b.n === 4 && b.seiten.length === 4, '1 vier Seiten'); nah(seite(b, 'l').w, .12, '1 Anteil links'); ok(seite(b, 'l').st === 1, '1 links ist Hinweis'); ok(seite(b, 'v').st === 0 && seite(b, 'r').st === 0, '1 andere Seiten frei'); ok(b.da, '1 es gibt eine Seite'); }
paket(vs(.87, [1, 1, .3, 1])); { const b = SCHADEN.bild('voll'); nah(seite(b, 'l').w, .52, '1 Anteil links nach zweitem Treffer'); ok(seite(b, 'l').st === 2, '1 links ist Störung'); }
// 2 Der Rumpf sinkt zuerst, der Schild folgt 300 ms später: Der Verlust wandert zu dieser Seite
SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1])); paket(vs(.95, [1, 1, 1, 1]));
nah(SCHADEN.d.o, .05, '2 erst ohne Seite'); paket(vs(.95, [1, .7, 1, 1]), 300); nah(SCHADEN.d.h, .05, '2 dann hinten'); nah(SCHADEN.d.o, 0, '2 nichts bleibt ohne Seite');
// 2b Kommt der Schild erst nach mehr als einer halben Sekunde, bleibt der Verlust ohne Seite
SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1])); paket(vs(.95, [1, 1, 1, 1])); paket(vs(.95, [1, 1, 1, 1]), 700); paket(vs(.95, [1, .7, 1, 1]), 100);
nah(SCHADEN.d.o, .05, '2b bleibt ohne Seite'); nah(SCHADEN.d.h, 0, '2b hinten frei');
// 3 Eine Fläche ist leer, nichts fällt: Der Verlust gehört zu ihr
SCHADEN.leer(); paket(vs(1, [0, 1, 1, 1])); paket(vs(1, [0, 1, 1, 1]), 2000); paket(vs(.9, [0, 1, 1, 1]));
nah(SCHADEN.d.v, .1, '3 vorn');
// 3b Zwei leere Flächen teilen sich den Verlust, eine fallende zählt doppelt so viel wie eine leere
SCHADEN.leer(); paket(vs(1, [0, 1, 0, 1])); paket(vs(1, [0, 1, 0, 1]), 2000); paket(vs(.9, [0, 1, 0, 1]));
nah(SCHADEN.d.v, .05, '3b vorn'); nah(SCHADEN.d.l, .05, '3b links');
SCHADEN.leer(); paket(vs(1, [0, 1, 1, 1])); paket(vs(1, [0, 1, 1, 1]), 2000); paket(vs(.91, [0, 1, 1, .5]));
nah(SCHADEN.d.r, .06, '3b rechts fällt'); nah(SCHADEN.d.v, .03, '3b vorn leer');
// 4 Alle Flächen leer oder nichts geschieht am Schild: ohne Seite
SCHADEN.leer(); paket(vs(1, [0, 0, 0, 0])); paket(vs(.8, [0, 0, 0, 0]), 2000); paket(vs(.8, [0, 0, 0, 0]), 2000);
nah(SCHADEN.d.o, .2, '4 alle leer'); ok(!SCHADEN.bild('voll').da, '4 keine Seite gefärbt'); nah(SCHADEN.bild('voll').ohne, .2, '4 Rest ohne Seite');
SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1])); paket(vs(.8, [1, 1, 1, 1])); paket(vs(.8, [1, 1, 1, 1]), 2000); nah(SCHADEN.d.o, .2, '4 Zusammenstoß');
// 5 Eine Schildfläche oder keine: nie eine Seite
SCHADEN.leer(); paket(vs(1, [1])); paket(vs(.7, [.2])); { const b = SCHADEN.bild('voll'); ok(b.n === 0 && b.seiten.length === 0, '5 rundum: keine Seiten'); nah(b.ohne, .3, '5 rundum: alles ohne Seite'); }
SCHADEN.leer(); paket(vs(1, null)); paket(vs(.7, null)); ok(SCHADEN.bild('voll').seiten.length === 0, '5 ohne Schild: keine Seiten');
// 5b Zwei Flächen: vorn und hinten
SCHADEN.leer(); paket(vs(1, [1, 1])); paket(vs(.9, [1, .4])); { const b = SCHADEN.bild('voll'); ok(b.n === 2 && b.seiten.length === 2, '5b zwei Seiten'); nah(seite(b, 'h').w, .2, '5b hinten'); }
// 6 Reparatur: Alle Seiten schrumpfen im selben Verhältnis, bei vollem Rumpf ist alles weg
SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1])); paket(vs(.9, [1, 1, .5, 1])); paket(vs(.9, [1, 1, .5, 1]), 2000); paket(vs(.8, [1, .5, .5, 1]));
nah(SCHADEN.d.l, .1, '6 links'); nah(SCHADEN.d.h, .1, '6 hinten'); paket(vs(.9, [1, 1, 1, 1]), 2000); nah(SCHADEN.d.l, .05, '6 links halb'); nah(SCHADEN.d.h, .05, '6 hinten halb');
paket(vs(1, [1, 1, 1, 1])); nah(summe(), 0, '6 alles repariert');
// 7 Aussteigen und wieder einsteigen: Die Seiten bleiben. Was dazwischen geschah, hat keine Seite.
SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1])); paket(vs(.9, [1, 1, .5, 1])); paket(null); ok(SCHADEN.bild('voll') === null, '7 ohne Fahrzeug kein Bild'); paket(vs(.9, [1, 1, 1, 1]));
nah(SCHADEN.d.l, .1, '7 links bleibt'); paket(null); paket(vs(.8, [1, 1, 1, 1])); nah(SCHADEN.d.l, .1, '7 links bleibt weiter'); nah(SCHADEN.d.o, .1, '7 Verlust dazwischen ohne Seite');
paket(null); paket(vs(.7, [1, 1, 1, 1], { className: 'DRAK_Cutlass_Black' })); nah(SCHADEN.d.o, .3, '7 anderes Schiff: Vorschaden ohne Seite'); nah(SCHADEN.d.l, 0, '7 anderes Schiff: links frei');
// 8 Die Summe ist immer der gemeldete Verlust, kein Wert wird negativ (zufällige Folge, fester Zufall)
{ SCHADEN.leer(); let z = 7; const zu = () => (z = (z * 16807) % 2147483647) / 2147483647; let hp = 1, f = [1, 1, 1, 1], arg = true;
  for (let i = 0; i < 4000; i++) {
    f = f.map(v => Math.max(0, Math.min(1, v + (zu() < .3 ? -zu() * .3 : .02)))); const w = zu();
    if (w < .25) hp = Math.max(0, hp - zu() * .05); else if (w > .97) hp = Math.min(1, hp + zu() * .4);
    paket(vs(hp, f.slice()), 50 + zu() * 400);
    if (Math.abs(summe() - (1 - hp)) > 1e-6 || Object.values(SCHADEN.d).some(v => v < -1e-9 || !isFinite(v))) { arg = false; break; }
  }
  ok(arg, '8 Summe und Vorzeichen'); }
// 9 Stufen und Anlagen
SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1])); paket(vs(.8, [1, 1, .2, 1], { annunciators: { pwr: N, wpn: 'ANNUNCIATOR_STATE_MAJOR_FLASHING', thr: 'ANNUNCIATOR_STATE_MINOR_ON', shld: 'ANNUNCIATOR_STATE_OFF', cool: N, qdrv: N, radr: N },
  power: { powerplants: true, engines: true, weapons: true, coolers: false, sensors: true, shieldGenerators: true } }));
ok(SCHADEN.bild('aus') === null, '9 aus: kein Bild');
{ const b = SCHADEN.bild('anlagen'); ok(b && !b.voll && b.seiten.length === 0 && !b.da, '9 nur Anlagen: keine Seiten'); nah(b.rumpf, .8, '9 Rumpf'); ok(b.an.wpn.st === 2 && b.an.wpn.blink, '9 Waffen: Störung, blinkt'); ok(b.an.thr.st === 1 && !b.an.thr.blink, '9 Triebwerke: Hinweis');
  ok(b.an.shld.aus && b.an.shld.st === 0, '9 Schild: aus'); ok(b.an.cool.aus, '9 Kühlung: ohne Strom aus'); ok(b.an.radr.st === 0 && !b.an.radr.aus, '9 Radar unauffällig'); }
{ const b = SCHADEN.bild('voll'), c = SCHADEN.bild(undefined); ok(b.voll && b.kenn === c.kenn, '9 Vorgabe ist voll'); ok(b.kenn !== SCHADEN.bild('anlagen').kenn, '9 Kennung unterscheidet die Stufen'); }
{ const k1 = SCHADEN.bild('voll').kenn; paket(vs(.8, [1, 1, .2, 1])); ok(SCHADEN.bild('voll').kenn !== k1, '9 Kennung folgt den Anlagen'); const k2 = SCHADEN.bild('voll').kenn; paket(vs(.795, [1, 1, .2, 1])); ok(SCHADEN.bild('voll').kenn === k2, '9 Kennung bleibt bei gleicher Stufe'); }
// 9a Die Radarleuchte meldet, dass ein fremdes Radar uns erfasst (seit 5.21.2): gelb wie rot kein Schaden am Schiffsbild, „aus“ bleibt
for (const [st, aus] of [['MINOR_ON', false], ['MAJOR_FLASHING', false], ['OFF', true]]) { SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1], { annunciators: { pwr: N, wpn: N, thr: N, shld: N, cool: N, qdrv: N, radr: 'ANNUNCIATOR_STATE_' + st } }));
  const r = SCHADEN.bild('voll').an.radr; ok(r.st === 0 && !r.blink && r.aus === aus, '9a Radar ' + st); }
// 9b Triebwerksmeldungen ruhen im NAV-Modus (Regel aus LEUCHTEN)
SCHADEN.leer(); paket(vs(1, [1, 1, 1, 1], { masterMode: { mode: 'VEHICLE_MASTER_MODE_NAVIGATION' }, annunciators: { pwr: N, wpn: N, thr: 'ANNUNCIATOR_STATE_MAJOR_ON', shld: N, cool: N, qdrv: N, radr: N } }));
ok(SCHADEN.bild('voll').an.thr.st === 0, '9b Triebwerke im NAV-Modus unauffällig');
// 10 Kein Rumpfwert vom Spiel: kein Bild der Seiten, die Anlagen bleiben
SCHADEN.leer(); paket(vs(undefined, [1, 1, 1, 1])); { const b = SCHADEN.bild('voll'); ok(b && b.rumpf === null && b.seiten.length === 0 && b.ohne === 0, '10 ohne Rumpfwert'); }
// 11 Sitzungsspeicher: Die Seiten überstehen das Neuladen der Seite (eine neue Regel liest, was die alte schrieb)
{ const sp = speicher(), A = bau(sp).SCHADEN, gib = (S, v, ms = 100, demo) => { uhr += ms; S.neu(v, demo); };
  gib(A, vs(1, [1, 1, 1, 1])); gib(A, vs(.9, [1, 1, .5, 1])); gib(A, vs(.9, [1, 1, .5, 1]), 1100);
  ok(sp.n >= 1 && /ANVL_Hornet_F7C/.test(sp.d.sccSchaden || ''), '11 Stand steht im Sitzungsspeicher');
  const B = bau(sp).SCHADEN; gib(B, vs(.9, [1, 1, 1, 1])); nah(B.d.l, .1, '11 nach dem Neuladen: links bleibt'); nah(B.d.o, 0, '11 nach dem Neuladen: nichts ohne Seite');
  const C = bau(sp).SCHADEN; gib(C, vs(.85, [1, 1, 1, 1])); nah(C.d.l, .1, '11 Verlust während des Neuladens: links bleibt'); nah(C.d.o, .05, '11 Verlust während des Neuladens: ohne Seite');
  const E = bau(sp).SCHADEN; gib(E, vs(.9, [1, 1, 1, 1], { className: 'DRAK_Cutlass_Black' })); nah(E.d.o, .1, '11 anderes Schiff nach dem Neuladen: ohne Seite'); nah(E.d.l, 0, '11 anderes Schiff: links frei');
  // unter Dauerfeuer höchstens ein Schreiben je Sekunde
  const sp2 = speicher(), F = bau(sp2).SCHADEN; let hp = 1; gib(F, vs(1, [1, 1, 1, 1])); const n0 = sp2.n; for (let i = 0; i < 30; i++) { hp -= .01; gib(F, vs(hp, [1, 1, .5 - i * .01, 1])); }
  ok(sp2.n - n0 <= 4, '11 höchstens ein Schreiben je Sekunde: ' + (sp2.n - n0) + ' in 3 s'); gib(F, vs(hp, [1, 1, .2, 1]), 1100); const G = bau(sp2).SCHADEN; gib(G, vs(hp, [1, 1, 1, 1])); nah(G.d.l, 1 - hp, '11 der letzte Stand wird nachgeschrieben', 1e-3);
  // Demo-Daten kommen nicht in den Speicher, und der Wechsel von der Demo zum Spiel beginnt von vorn
  const sp3 = speicher(), H = bau(sp3).SCHADEN; gib(H, vs(1, [1, 1, 1, 1]), 100, true); gib(H, vs(.8, [1, 1, .5, 1]), 100, true); gib(H, vs(.8, [1, 1, .5, 1]), 1500, true); gib(H, null, 100, true);
  ok(sp3.n === 0, '11 Demo schreibt nichts'); nah(H.merk.size, 1, '11 Demo merkt sich das Schiff nur im Speicher der Seite');
  gib(H, vs(.8, [1, 1, 1, 1])); nah(H.d.l, 0, '11 nach der Demo: links frei'); nah(H.d.o, .2, '11 nach der Demo: Vorschaden ohne Seite');
  // Unbrauchbares im Speicher stört nicht
  for (const muell of ['{"x":1}', '[["A",{"hp":7,"d":{}}],["B"],null,["C",{"hp":0.5,"d":{"v":"x","h":0,"l":0,"r":0,"o":0}}]]', 'kein JSON', '[["ANVL_Hornet_F7C",{"hp":0.9,"d":{"v":0,"h":0,"l":-1,"r":0,"o":0}}]]']) {
    const sp4 = speicher(); sp4.d.sccSchaden = muell; const I = bau(sp4).SCHADEN; let lief = true; try { gib(I, vs(.9, [1, 1, 1, 1])); } catch (e) { lief = false; }
    ok(lief && I.merk.size === 0 && Math.abs(I.d.o - .1) < 1e-6, '11 unbrauchbarer Speicher: ' + muell.slice(0, 24)); }
  // ohne Sitzungsspeicher (gesperrt): Die Regel läuft trotzdem
  { const J = new Function('performance', stueck('LEUCHTEN') + stueck('SCHADEN') + '\nreturn {LEUCHTEN, SCHADEN};')(performance).SCHADEN; let lief = true; try { gib(J, vs(1, [1, 1, 1, 1])); gib(J, vs(.9, [1, 1, .5, 1])); gib(J, null, 1200); } catch (e) { lief = false; } ok(lief && Math.abs(J.merk.get('ANVL_Hornet_F7C').d.l - .1) < 1e-6, '11 ohne Sitzungsspeicher'); } }

console.log(`${gut} Punkte in Ordnung, ${schlecht} Fehler`);
process.exit(schlecht ? 1 : 0);
