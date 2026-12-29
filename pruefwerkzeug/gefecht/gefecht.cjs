/* Prüft die Regeln der reduzierten Kampfansicht (GEFECHT in quelltext/ui/gemeinsam.js) ohne Browser und ohne Spiel:
   node pruefwerkzeug/gefecht/gefecht.cjs
   Der Baustein wird aus der Quelle gelesen und bekommt ein nachgebautes Profil und eine eigene Uhr. Geprüft werden der Schalter,
   die Warnschwellen (Vorgaben, Eingaben, kaputte Profile), die Stufe eines Werts und die Veränderung des Rumpfs über zehn Sekunden. */
const fs = require('fs'), path = require('path');
const quelle = fs.readFileSync(path.join(__dirname, '../../quelltext/ui/gemeinsam.js'), 'utf8');
const stueck = name => { const a = quelle.indexOf('\nconst ' + name + ' = {'); if (a < 0) throw new Error(name + ' fehlt'); const e = quelle.indexOf('\n};', a); return quelle.slice(a, e + 3); };
let uhr = 1000;
const performance = { now: () => uhr };
// Profil des Browsers, nachgebaut: n zählt, wie oft gespeichert wurde
const profil = d => ({ d: d || {}, n: 0, save() { this.n++; } });
const bau = (PROF, fenster) => new Function('performance', 'PROF', 'window', stueck('GEFECHT') + '\nreturn GEFECHT;')(performance, PROF, fenster);

let gut = 0, schlecht = 0;
const ok = (b, was) => { if (b) gut++; else { schlecht++; console.log('FEHLER: ' + was); } };
const gleich = (a, b, was) => ok(JSON.stringify(a) === JSON.stringify(b), `${was}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
const VORGABE = { schild: [40, 15], rumpf: [80, 40], decoy: [12, 5], noise: [2, 0], boost: [35, 15] };

// 1 Leeres Profil: an (seit 5.19.0 ab Werk, bis 5.18.0 aus), alle Schwellen auf der Vorgabe, nichts wird beim Lesen gespeichert
{ const P = profil(), G = bau(P);
  ok(G.an() === true, '1 ab Werk an');
  for (const k in VORGABE) gleich(G.schwelle(k), VORGABE[k], '1 Vorgabe ' + k);
  ok(G.SCHWELLEN.length === 5 && G.SCHWELLEN.every(v => v[0] in VORGABE), '1 genau fünf Schwellen');
  ok(G.istVorgabe(), '1 istVorgabe'); gleich(G.schwelle('gibtsnicht'), [-1, -1], '1 unbekannte Schwelle');
  ok(P.n === 0 && !('gefecht' in P.d), '1 Lesen schreibt nichts ins Profil'); }

// 2 Schalter: speichert je einmal, lässt Schwellen und fremde Einträge des Profils stehen. Aus ist nur, wer es ausdrücklich im Profil
//   stehen hat (an: 0): So bleibt die gewohnte Fassung bei dem, der sie gewählt hat, und alle anderen bekommen die Vorgabe.
{ const P = profil({ schaden: 'voll', gefecht: { s: { rumpf: [70, 30] } } }), G = bau(P);
  ok(G.an(), '2 ohne an: an'); G.schalte(false); ok(!G.an() && P.d.gefecht.an === 0 && P.n === 1, '2 aus, einmal gespeichert');
  gleich(G.schwelle('rumpf'), [70, 30], '2 Schwelle bleibt beim Ausschalten'); G.schalte(true); ok(G.an() && P.d.gefecht.an === 1 && P.n === 2, '2 ein, einmal gespeichert');
  gleich(G.schwelle('rumpf'), [70, 30], '2 Schwelle bleibt beim Einschalten'); ok(P.d.schaden === 'voll', '2 fremder Eintrag bleibt');
  for (const an of [true, false, 'ja', 2, '0', '1', {}, null]) { P.d.gefecht = { an }; ok(G.an(), '2 nur die Zahl 0 heißt aus: ' + JSON.stringify(an)); }
  // Profile aus 5.17 und 5.18: Wer dort eingeschaltet hat, bleibt an. Wer ein- und wieder ausgeschaltet hat, bleibt bei der gewohnten Fassung.
  ok(bau(profil({ gefecht: { an: 1 } })).an(), '2 Profil aus 5.18 mit an: 1 bleibt an'); ok(!bau(profil({ gefecht: { an: 0 } })).an(), '2 Profil aus 5.18 mit an: 0 bleibt aus');
  // Aus bleibt aus, auch wenn danach Schwellen gesetzt oder zurückgesetzt werden
  { const Q = profil({ gefecht: { an: 0 } }), H = bau(Q); H.setze('rumpf', 0, 70); ok(!H.an() && Q.d.gefecht.an === 0, '2 aus bleibt aus nach dem Setzen einer Schwelle');
    H.zurueck(); ok(!H.an() && Q.d.gefecht.an === 0 && H.istVorgabe(), '2 aus bleibt aus nach dem Zurücksetzen'); } }

// 3 Stufe: verglichen wird die gerundete Zahl, „ab“ heißt gleich oder darunter
{ const G = bau(profil()), S = (k, v) => G.stufe(k, v);
  const F = [['schild', 41, 0], ['schild', 40.5, 0], ['schild', 40.49, 1], ['schild', 40, 1], ['schild', 16, 1], ['schild', 15.5, 1], ['schild', 15.49, 2], ['schild', 15, 2], ['schild', 0, 2], ['schild', 100, 0],
    ['rumpf', 81, 0], ['rumpf', 80.4, 1], ['rumpf', 80, 1], ['rumpf', 41, 1], ['rumpf', 40.4, 2], ['rumpf', 40, 2], ['rumpf', 0, 2],
    ['decoy', 13, 0], ['decoy', 12, 1], ['decoy', 6, 1], ['decoy', 5, 2], ['decoy', 0, 2], ['decoy', 24, 0],
    ['noise', 3, 0], ['noise', 2, 1], ['noise', 1, 1], ['noise', 0, 2],
    ['boost', 36, 0], ['boost', 35, 1], ['boost', 16, 1], ['boost', 15, 2], ['boost', 0, 2]];
  for (const [k, v, soll] of F) ok(S(k, v) === soll, `3 ${k} ${v}: Stufe ${S(k, v)} statt ${soll}`);
  for (const v of [null, undefined, NaN, Infinity, -Infinity, '12', '', {}, [], true]) ok(S('decoy', v) === 0, '3 nicht gemeldet bleibt unauffällig: ' + String(v));
  ok(S('gibtsnicht', 0) === 0 && S('gibtsnicht', 50) === 0, '3 unbekannte Schwelle färbt nichts'); }

// 4 Eingaben: runden, begrenzen, die andere Grenze rückt mit, Unlesbares ändert nichts
{ const P = profil({ gefecht: { an: 1 } }), G = bau(P);
  G.setze('rumpf', 0, 70); gleich(G.schwelle('rumpf'), [70, 40], '4 gelb 70'); ok(P.n === 1, '4 einmal gespeichert');
  G.setze('rumpf', 1, 85); gleich(G.schwelle('rumpf'), [85, 85], '4 rot 85 zieht gelb mit');
  G.setze('rumpf', 0, 30); gleich(G.schwelle('rumpf'), [30, 30], '4 gelb 30 drückt rot mit');
  G.setze('rumpf', 1, 10); gleich(G.schwelle('rumpf'), [30, 10], '4 rot 10 lässt gelb stehen');
  const vorher = P.n; for (const w of ['', '   ', 'abc', NaN, undefined, null, '12a', Infinity, true, [], [5], {}]) G.setze('rumpf', 0, w);
  for (const i of [2, -1, '0', null, undefined]) G.setze('rumpf', i, 55);
  gleich(G.schwelle('rumpf'), [30, 10], '4 leere und unlesbare Eingaben ändern nichts'); ok(P.n === vorher, '4 und speichern nichts');
  G.setze('boost', 1, 250); gleich(G.schwelle('boost'), [100, 100], '4 Boost höchstens 100');
  G.setze('noise', 0, -3); gleich(G.schwelle('noise'), [0, 0], '4 nichts unter null');
  G.setze('schild', 0, 12.6); gleich(G.schwelle('schild'), [13, 13], '4 gerundet, rot rückt mit');
  G.setze('schild', 0, '55'); gleich(G.schwelle('schild'), [55, 13], '4 Zahl als Text aus dem Eingabefeld');
  G.setze('decoy', 0, 1500); gleich(G.schwelle('decoy'), [999, 5], '4 Decoys höchstens 999');
  const n = P.n; G.setze('gibtsnicht', 0, 5); ok(P.n === n && !('gibtsnicht' in P.d.gefecht.s), '4 unbekannte Schwelle wird nicht angelegt');
  ok(G.an(), '4 Schalter bleibt an'); ok(!G.istVorgabe(), '4 nicht mehr Vorgabe');
  // Zurücksetzen: Schwellen weg, Schalter bleibt
  G.zurueck(); ok(G.istVorgabe() && !('s' in P.d.gefecht) && G.an(), '4 zurücksetzen: Vorgabe, Schalter bleibt an');
  for (const k in VORGABE) gleich(G.schwelle(k), VORGABE[k], '4 nach dem Zurücksetzen ' + k);
  // Rot gleich gelb färbt gleich rot, eine Grenze auf null färbt erst bei null
  G.setze('boost', 0, 20); G.setze('boost', 1, 20); ok(G.stufe('boost', 21) === 0 && G.stufe('boost', 20) === 2, '4 rot gleich gelb: gleich rot');
  G.setze('decoy', 0, 0); gleich(G.schwelle('decoy'), [0, 0], '4 beide null'); ok(G.stufe('decoy', 1) === 0 && G.stufe('decoy', 0) === 2, '4 Grenze null färbt erst bei null'); }

// 5 Kaputte Profile: Vorgabe statt Absturz, rot nie über gelb
{ for (const kaputt of [null, 'an', 7, [1, 2], true]) { const G = bau(profil({ gefecht: kaputt })); ok(G.an() && G.istVorgabe(), '5 kaputter Eintrag ' + JSON.stringify(kaputt)); G.setze('rumpf', 0, 60); gleich(G.schwelle('rumpf'), [60, 40], '5 danach setzbar ' + JSON.stringify(kaputt)); }
  const F = [[['x', 200], [80, 40]], [[50, 70], [50, 50]], [[-1, -5], [80, 40]], [[50], [50, 40]], [[30], [30, 30]], ['70,30', [80, 40]], [[NaN, null], [80, 40]], [[60.4, 20.6], [60, 21]], [{ 0: 60, 1: 20 }, [80, 40]], [[101, 50], [80, 50]]];
  for (const [roh, soll] of F) gleich(bau(profil({ gefecht: { an: 1, s: { rumpf: roh } } })).schwelle('rumpf'), soll, '5 Profilwert ' + JSON.stringify(roh));
  for (const s of [null, 'x', 5, []]) ok(bau(profil({ gefecht: { an: 1, s } })).istVorgabe(), '5 kaputte Schwellenliste ' + JSON.stringify(s)); }

// 6 Veränderung des Rumpfs über die letzten zehn Sekunden
{ const G = bau(profil()), vs = (hp, cls) => ({ className: cls || 'DRAK_Cutlass_Black', health: hp }), paket = (v, ms = 250) => { uhr += ms; G.neu(v); };
  ok(G.rumpfGang() === null, '6 vor dem ersten Paket: nichts');
  paket(vs(1)); ok(G.rumpfGang() === 0, '6 erstes Paket: stabil');
  paket(vs(.9)); paket(vs(.84)); ok(G.rumpfGang() === -16, '6 Verlust 16 Punkte: ' + G.rumpfGang());
  for (let i = 0; i < 36; i++) paket(vs(.84)); ok(G.rumpfGang() === -16, '6 nach 9,5 s noch im Fenster: ' + G.rumpfGang());
  for (let i = 0; i < 4; i++) paket(vs(.84)); ok(G.rumpfGang() === 0, '6 nach gut 10 s stabil: ' + G.rumpfGang());
  paket(vs(.9)); ok(G.rumpfGang() === 6, '6 Reparatur zählt aufwärts: ' + G.rumpfGang());
  ok(G.spur.length <= 42, '6 die Spur wächst nicht über das Fenster hinaus: ' + G.spur.length);
  // Lange Pause zwischen zwei Paketen: Der alte Wert fällt aus dem Fenster
  paket(vs(.5), 30000); ok(G.rumpfGang() === 0 && G.spur.length === 1, '6 nach langer Pause zählt nur das neue Paket');
  // Kleine Schritte unter einem halben Punkt runden auf null
  paket(vs(.497)); ok(G.rumpfGang() === 0, '6 Verlust unter einem halben Punkt: stabil');
  // Anderes Schiff: Die Spur beginnt neu, Werte zweier Schiffe werden nie verglichen
  paket(vs(.2, 'RSI_Mantis')); ok(G.rumpfGang() === 0 && G.spur.length === 1, '6 anderes Schiff beginnt neu');
  paket(vs(.1, 'RSI_Mantis')); ok(G.rumpfGang() === -10, '6 Verlust am neuen Schiff');
  // Kein Fahrzeug oder kein Rumpfwert: nichts
  paket(null); ok(G.rumpfGang() === null && G.spur.length === 0, '6 ohne Fahrzeug nichts');
  paket(vs(.6)); paket({ className: 'DRAK_Cutlass_Black' }); ok(G.rumpfGang() === null, '6 ohne Rumpfwert nichts');
  paket(vs(NaN)); ok(G.rumpfGang() === null, '6 unlesbarer Rumpfwert nichts'); paket(vs('0.5')); ok(G.rumpfGang() === null, '6 Rumpf als Text nichts');
  // Werte außerhalb von 0 bis 1 werden begrenzt
  paket(vs(1.4)); paket(vs(-0.3)); ok(G.rumpfGang() === -100, '6 begrenzt auf 0 bis 100: ' + G.rumpfGang());
  // Einsteigen nach dem Aussteigen: kein Sprung aus dem alten Wert
  paket(null); paket(vs(.3)); ok(G.rumpfGang() === 0, '6 neu eingestiegen: stabil'); }

// 7 In den Prüfwerkzeugen steht die Veränderung fest
{ const paketFolge = G => { uhr += 250; G.neu({ className: 'A', health: 1 }); uhr += 250; G.neu({ className: 'A', health: .5 }); };
  const A = bau(profil(), { PROBE: { halt: true } }); ok(A.rumpfGang() === null, '7 ohne Fahrzeug auch dort nichts'); paketFolge(A); ok(A.rumpfGang() === 0, '7 unter PROBE fest null: ' + A.rumpfGang());
  const B = bau(profil(), { PROBE: { halt: true, gang: -16 } }); paketFolge(B); ok(B.rumpfGang() === -16, '7 PROBE.gang gilt: ' + B.rumpfGang());
  const C = bau(profil(), {}); paketFolge(C); ok(C.rumpfGang() === -50, '7 ohne PROBE gemessen: ' + C.rumpfGang());
  const D = bau(profil(), undefined); paketFolge(D); ok(D.rumpfGang() === -50, '7 ohne Fenster gemessen: ' + D.rumpfGang()); }

console.log(schlecht ? `${schlecht} FEHLER, ${gut} in Ordnung` : `in Ordnung: ${gut} Punkte`);
process.exit(schlecht ? 1 : 0);
