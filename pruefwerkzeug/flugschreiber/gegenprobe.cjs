/* Gegenprobe zur Prüfung der Regeln des Flugschreibers:
   node pruefwerkzeug/flugschreiber/gegenprobe.cjs
   Baut der Reihe nach je einen Fehler in eine Kopie von quelltext/ui/flugschreiber.js ein und lässt flugschreiber.cjs darauf laufen
   (Umgebungsvariable FLUG_QUELLE). Jeder Fehler muss die Prüfung rot machen, sonst prüft sie an der Stelle nichts.
   Jeder Eintrag: was der Fehler bewirkt, die Stelle im Quelltext (muss genau einmal vorkommen) und ihr Ersatz.
   Ändert sich die Regel, ändert sich die Stelle mit: Dann meldet die Gegenprobe „Stelle nicht eindeutig“ und endet mit 2.
   Ende mit 0, wenn jeder Fehler erkannt wurde, mit 1, wenn einer durchging. Dauert rund zehn Sekunden. */
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const UI = path.join(__dirname, '../../quelltext/ui'), WERK = path.join(__dirname, 'flugschreiber.cjs');
const quelle = fs.readFileSync(path.join(UI, 'flugschreiber.js'), 'utf8');
const F = [
  ['Entwarnung der Rakete ohne Wartezeit', "jetzt - Z.mislRuhe >= 1500", "jetzt - Z.mislRuhe >= 0"],
  ['Treffer einer Salve nicht zusammengefasst', "this.melde('treffer', 1, [1], jetzt, 5000, 60000", "this.melde('treffer', 1, [1], jetzt, 0, 60000"],
  ['gelber Hinweis einer Anlage zählt als Störung', "for (const k of this.ANLAGEN) L.stoer[k] = /MAJOR/.test(st(k));", "for (const k of this.ANLAGEN) L.stoer[k] = /MINOR|MAJOR/.test(st(k));"],
  ['Radarleuchte zählt wieder als Störung', "ANLAGEN: ['pwr', 'cool', 'thr', 'wpn', 'shld', 'qdrv'],", "ANLAGEN: ['pwr', 'cool', 'thr', 'wpn', 'shld', 'qdrv', 'radr'],"],
  ['Radar erfasst uns: nicht zusammengefasst', "this.melde('radar', 0, [1], jetzt, 20000", "this.melde('radar', 0, [1], jetzt, 0"],
  ['Radar erfasst uns: nur rot zählt', "L.radar = /MINOR|MAJOR/.test(st('radr'));", "L.radar = /MAJOR/.test(st('radr'));"],
  ['G-Last aus dem Sprungtunnel zählt mit', "L.g = REISE.g(L.g);", ";"],
  ['Ankunft trägt die Zeit der Erkennung', "t = jetzt - Math.min(60000, Math.round(x.alter))", "t = jetzt"],
  ['Ankunft ohne Dauer schreibt null in den Speicher', "x.dauer === null ? [] : [", "x.dauer === null ? [null] : ["],
  ['Abbruch und Ende des Sprungs vertauscht', "ab !== Z.ab ? 'sprungAb' : 'sprungEnde'", "ab !== Z.ab ? 'sprungEnde' : 'sprungAb'"],
  ['Landen ohne Sperrzeit', "this.darf(Z, 'land', 3000, jetzt)", "this.darf(Z, 'land', 0, jetzt)"],
  ['Schild „unter 30 %“ erst unter 20 %', "else if (x < 30 && s.a)", "else if (x < 20 && s.a)"],
  ['Schild „zusammengebrochen“ schon unter 5 %', "else if (x <= 0.5 && s.b)", "else if (x <= 5 && s.b)"],
  ['Schildregel ruht im NAV-Modus nicht', "const ruht = L.mm === 'NAVIGATION' || L.sg === false,", "const ruht = false,"],
  ['Rumpftreffer erst ab drei Punkten', "if (Z.minus >= 1) {", "if (Z.minus >= 3) {"],
  ['Rumpf: Gefahr erst unter 10 %', "this.melde('rumpf', L.hull < 30 ? 2 : 1", "this.melde('rumpf', L.hull < 10 ? 2 : 1"],
  ['Waffen ohne Wartezeit', "jetzt - Z.wSeit >= 1500", "jetzt - Z.wSeit >= 0"],
  ['Decoys nicht zusammengefasst', "this.melde('decoy', 0, [Z.dec - L.dec, L.dec], jetzt, 2500", "this.melde('decoy', 0, [Z.dec - L.dec, L.dec], jetzt, 0"],
  ['Wasserstoff wieder scharf schon bei 21 %', "if (Z.h2 === 2 || L.h2 >= 25) Z.h2 = 0;", "if (Z.h2 === 2 || L.h2 >= 21) Z.h2 = 0;"],
  ['Quantentreibstoff erst unter 5 %', "if (L.qf <= 15) { if (!Z.qf)", "if (L.qf <= 5) { if (!Z.qf)"],
  ['Verletzung schon ab einem Punkt', "else if (Z.hpMinus >= 5)", "else if (Z.hpMinus >= 1)"],
  ['Tod zählt doppelt (Ereignis und Gesundheit null)', "jetzt - this.todZeit < 15000) return;", "jetzt - this.todZeit < 0) return;"],
  ['Aufnahme bis zum Tod nur 30 Sekunden', "const ab = jetzt - this.dauer * 1000, s = this.letztSchiff;", "const ab = jetzt - 30 * 1000, s = this.letztSchiff;"],
  ['verlorenes Schiff zählt beim Tod noch nach 100 Sekunden', "s && jetzt - s.t < 10000 && jetzt >= s.t ? s.n", "s && jetzt - s.t < 100000 && jetzt >= s.t ? s.n"],
  ['Stand vor dem Tod aus dem letzten Messpunkt statt aus dem letzten Paket', "w: this.todwerte(jetzt)};", "w: this.m.length ? this.m[this.m.length - 1].slice() : null};"],
  ['Stand vor dem Tod ohne die Werte des eben verlorenen Schiffs', "const weg = !P.L.kl && !!s && jetzt - s.t < 10000 && jetzt >= s.t,", "const weg = false,"],
  ['Stand vor dem Tod mit den Werten eines längst verlassenen Schiffs', "const weg = !P.L.kl && !!s && jetzt - s.t < 10000 && jetzt >= s.t,", "const weg = !P.L.kl && !!s,"],
  ['Stand vor dem Tod: Gesundheit und Server vom verlorenen Schiff statt von jetzt', "Object.assign({}, s.L, {hp: P.L.hp, sfps: P.L.sfps, ping: P.L.ping})", "Object.assign({}, s.L)"],
  ['Stand vor dem Tod trägt die Zeit des Todes', "return this.zeile(L, weg ? s.t : P.t,", "return this.zeile(L, jetzt,"],
  ['Stand vor dem Tod ohne die Spitze der G-Last', "this.spitze(this.gSp, L.g), this.spitze(this.gunSp, L.gun));\n  },", "L.g, L.gun);\n  },"],
  ['Stand vor dem Tod ungeprüft aus dem Sitzungsspeicher', "w: punkt(t.w) && t.w[0] <= t.t ? t.w : null};", "w: t.w || null};"],
  ['Stand vor dem Tod darf jünger sein als der Tod', "w: punkt(t.w) && t.w[0] <= t.t ? t.w : null};", "w: punkt(t.w) ? t.w : null};"],
  ['keine Sekunden nach dem Tod in der Aufnahme', "NACH: 3000,", "NACH: 0,"],
  ['Aufnahme des Todes bleibt zehn Stunden', "TOD_BLEIBT: 3600000,", "TOD_BLEIBT: 36000000,"],
  ['Beispieldaten kommen in den Sitzungsspeicher', "sichere(jetzt) {\n    if (this.fl !== false) return;", "sichere(jetzt) {\n    if (this.fl === null) return;"],
  ['unbekannte Kennung aus dem Sitzungsspeicher angenommen', "Object.prototype.hasOwnProperty.call(this.TEXT, x.k)", "true"],
  ['Reihenfolge im Sitzungsspeicher nicht geprüft', "a.every(erg) && steigt(a, x => x.t) ?", "a.every(erg) ?"],
  ['Messpunkt falscher Länge aus dem Sitzungsspeicher angenommen', "Array.isArray(p) && p.length === N && zahl(p[0])", "Array.isArray(p) && zahl(p[0])"],
  ['Zeit aus der Zukunft aus dem Sitzungsspeicher angenommen', "zahl(x.t) && x.t <= jetzt + 5000 && typeof x.k", "zahl(x.t) && typeof x.k"],
  ['überlanger Text aus dem Sitzungsspeicher angenommen', "x.p.every(v => zahl(v) || wort(v, 120))", "x.p.every(v => zahl(v) || wort(v, 12000))"],
  ['Lücke erst ab 20 Sekunden', "STILLE: 10000,", "STILLE: 20000,"],
  ['nur alle zwei Sekunden ein Messpunkt', "this.faellig + 1000 : jetzt + 1000;", "this.faellig + 2000 : jetzt + 2000;"],
  ['G-Last: kleinster statt größter Wert der Sekunde', "Math.abs(neu) > Math.abs(alt)", "Math.abs(neu) < Math.abs(alt)"],
  ['eigenes Feuer: letzter statt größter Wert der Sekunde', "this.gunSp = this.spitze(this.gunSp, L.gun);", "this.gunSp = L.gun;"],
  ['Tempo im Quantensprung aufgezeichnet', "L.spd = s === null || L.qt === 'TRAVELING' || Math.abs(s) > 5000 ? null : s;", "L.spd = s === null ? null : s;"],
  ['Hauptmenü zählt als Daten', "/(FRONT_END|LOADING)$/", "/(LOADING)$/"],
  ['Altes fällt eine Minute zu spät heraus', "while (i < m.length && m[i][0] < ab) i++;", "while (i < m.length && m[i][0] < ab - 60000) i++;"],
  ['alte Ereignisse fallen nicht heraus', "i = 0; while (i < e.length && e[i].t < ab) i++; if (i) e.splice(0, i);", ""],
  ['Server-FPS erst unter 5', "if (L.sfps < 8) { if (!Z.sfps", "if (L.sfps < 5) { if (!Z.sfps"],
  ['Ping erst über 500 ms', "if (L.ping > 250) { if (!Z.ping", "if (L.ping > 500) { if (!Z.ping"],
  ['Blutsauerstoff erst unter 10 %', "if (L.o2 <= 30) { if (!Z.o2)", "if (L.o2 <= 10) { if (!Z.o2)"],
  ['Reparatur schon ab einem Punkt', "if (Z.plus >= 5) {", "if (Z.plus >= 1) {"],
  ['Annäherung ohne Sperrzeit', "this.darf(Z, 'nah', 8000, jetzt)", "this.darf(Z, 'nah', 0, jetzt)"],
  ['Störung ohne Sperrzeit', "this.darf(Z, 's' + k, 20000, jetzt)", "this.darf(Z, 's' + k, 0, jetzt)"],
  ['Kraftwerk aus nur als Hinweis', "this.melde(L.kw ? 'kwAn' : 'kwAus', L.kw ? 0 : 2, null, jetzt)", "this.melde(L.kw ? 'kwAn' : 'kwAus', 0, null, jetzt)"],
  ['zurückgestellte Uhr lässt alte Zeiten stehen', "if (stille < -5000) {", "if (stille < -5000000000) {"],
  ['Fahrzeugwechsel beginnt den Stand nicht neu', "if (L.kl !== Z.kl) {", "if (false) {"],
  ['erstes Paket nach einer Lücke meldet Ereignisse', "if (!this.z || stille > this.STILLE) {", "if (!this.z) {"],
  ['Leeren lässt den Sitzungsspeicher stehen', "if (this.fl === false) try { sessionStorage.removeItem(this.MERK); }", "if (false) try { sessionStorage.removeItem(this.MERK); }"],
  ['Dauer nimmt jede Zahl an', "s = this.DAUERN.indexOf(+s) >= 0 ? +s : 300;", "s = +s || 300;"],
  ['Liste wächst ohne Grenze', "MAX_E: 400,", "MAX_E: 40000,"],
  ['kurz vor dem Tod verlorenes Schiff fehlt in der Aufnahme', "schiff: this.z && this.z.kl ? this.z.schiff : s && jetzt - s.t < 10000 && jetzt >= s.t ? s.n : ''", "schiff: this.z && this.z.kl ? this.z.schiff : ''"],
  ['Messpunkt aus der Zukunft aus dem Sitzungsspeicher angenommen', "zahl(p[0]) && p[0] <= jetzt + 5000 && p.every", "zahl(p[0]) && p.every"],
  ['beliebig viele Messpunkte aus dem Sitzungsspeicher angenommen', "a.length <= 700 &&", "a.length <= 70000 &&"],
  ['beliebig viele Angaben je Ereignis aus dem Sitzungsspeicher angenommen', "Array.isArray(x.p) && x.p.length <= 3 && x.p.every", "Array.isArray(x.p) && x.p.every"],
  ['Aufnahme mit beliebiger Dauer aus dem Sitzungsspeicher angenommen', "this.DAUERN.indexOf(t.dauer) >= 0 && wort(t.schiff, 120)", "wort(t.schiff, 120)"],
  ['überlanger Schiffsname der Aufnahme angenommen', "wort(t.schiff, 120) && wort(t.ort, 160)", "wort(t.schiff, 12000) && wort(t.ort, 160)"],
  ['Marke „wartet“ nimmt jeden Wert', "this.wartet = d.wartet === true;", "this.wartet = !!d.wartet;"],
  ['echter Stand wird beim Wechsel in die Demo nicht gesichert', "if (this.fl === false) this.sichere(jetzt);\n    this.m = [];", "this.m = [];"],
  ['Demo liest den echten Stand', "if (!fluechtig) this.lade(jetzt);", "this.lade(jetzt);"],
  ['Trefferleuchte zählt nur rot', "L.hit = /MINOR|MAJOR/.test(st('hit'));", "L.hit = /MAJOR/.test(st('hit'));"],
  ['Annäherung zählt schon gelb', "L.prox = /MAJOR/.test(st('prox'));", "L.prox = /MINOR|MAJOR/.test(st('prox'));"],
  ['Rakete: erfasst und im Anflug vertauscht', "L.misl = /MAJOR/.test(st('misl')) ? 2 : /MINOR/.test(st('misl')) ? 1 : 0;", "L.misl = /MAJOR/.test(st('misl')) ? 1 : /MINOR/.test(st('misl')) ? 2 : 0;"],
  ['Höhe im freien Raum nicht gefiltert', "L.alt = a !== null && Math.abs(a) < 1e6 ? a : ra !== null && ra > 0 && ra < 1e6 ? ra : null;", "L.alt = a !== null ? a : ra;"],
  ['Ort in falscher Reihenfolge', ".filter(Boolean).slice(-2).reverse().join(', ')", ".filter(Boolean).slice(-2).join(', ')"],
  ['Gewicht einer wachsenden Zeile steigt nicht', "if (a > x.a) x.a = a; this.rev++; return x;", "this.rev++; return x;"],
  ['Flugmodus: Wechsel aus dem Nichts gemeldet', "if (L.mm && Z.mm && L.mm !== Z.mm)", "if (L.mm !== Z.mm)"],
  ['alle Schildflächen zugleich: je Fläche eine Zeile', "if (n > 1 && u0.length === n) this.melde('sh0', 2, ['a'], jetzt); else", "if (false) this.melde('sh0', 2, ['a'], jetzt); else"],
  ['Zusammenbruch meldet zusätzlich „unter 30 %“', "const rest = u30.filter(i => u0.indexOf(i) < 0);", "const rest = u30;"],
  ['Gegenmaßnahmen aufgefüllt ohne Sperrzeit', "this.darf(Z, 'cm', 10000, jetzt)", "this.darf(Z, 'cm', 0, jetzt)"],
  ['kleine Rumpfverluste sammeln sich ohne Ende', "else if (Z.minus > 0 && jetzt - Z.minusT > 10000) Z.minus = 0;", ""],
  ['Triebwerke aus ohne Sperrzeit', "this.darf(Z, 'tr', 2000, jetzt)", "this.darf(Z, 'tr', 0, jetzt)"],
  ['Schildfläche wird schon bei 30 % wieder scharf', "if (x >= 50) s.a = true;", "if (x >= 30) s.a = true;"],
  ['Aufnahme wächst nach dem Tod ohne Ende weiter', "if (!d || jetzt - this.todOffen >= this.NACH || jetzt < this.todOffen)", "if (!d || jetzt < this.todOffen)"],
  ['Schweigen nach dem Neuladen nicht messbar', "const t = this.zuletzt || (this.m.length ? this.m[this.m.length - 1][0] : 0);", "const t = this.zuletzt;"],
  ['Schweigen wird nie gemeldet', "return t && jetzt > t ? jetzt - t : 0; },", "return 0; },"],
  ['Neuladen bringt sofort einen zweiten Messpunkt', "this.faellig = letzter && jetzt >= letzter && jetzt - letzter < 1000 ? letzter + 1000 : 0;", "this.faellig = 0;"],
  ['nach dem Neuladen wartet der Messpunkt zu lange', "jetzt - letzter < 1000 ? letzter + 1000 : 0;", "jetzt - letzter < 1000 ? jetzt + 1000 : 0;"],
  ['angesehene Aufnahme bleibt als wartend im Speicher', "gesehen() { if (!this.wartet) return; this.wartet = false; this.rev++; this.sichere(this.uhr()); }", "gesehen() { if (!this.wartet) return; this.wartet = false; this.rev++; }"],
  ['Störung sofort statt nach fünf Sekunden', "jetzt - Z.rot[k] >= this.STEHT", "jetzt - Z.rot[k] >= 0"],
  ['Störung nach einem Treffer wartet auch', "(getroffen || jetzt - Z.rot[k] >= this.STEHT)", "(jetzt - Z.rot[k] >= this.STEHT)"],
  ['Rumpfverlust zählt nicht als Schlag', "if (L.hit || (L.hull !== null && Z.hull !== null && L.hull < Z.hull)) Z.schlag = jetzt;", "if (L.hit) Z.schlag = jetzt;"],
  ['Treffer zählt nicht als Schlag', "if (L.hit || (L.hull !== null && Z.hull !== null && L.hull < Z.hull)) Z.schlag = jetzt;", "if (L.hull !== null && Z.hull !== null && L.hull < Z.hull) Z.schlag = jetzt;"],
  ['ein alter Schlag zählt ewig', "jetzt - Z.schlag < this.SCHLAG", "true"],
  ['erloschene Störung wartet weiter', "if (!L.stoer[k]) Z.rot[k] = 0; else if", "if"],
  ['Störung steht mit der Uhrzeit der Meldung da', "this.melde('stoer', 2, [k], Z.rot[k])", "this.melde('stoer', 2, [k], jetzt)"],
  ['nachgetragene Zeile landet am Ende', "let i = E.length; while (i > 0 && E[i - 1].t > t) i--;", "let i = E.length;"],
  ['Hochzählen nach dem Einsteigen gilt als Auffüllen', "if (voll && jetzt >= Z.cmBis &&", "if (voll &&"],
  ['Wasserstoff ohne Wartezeit', "jetzt - Z.h2T >= this.TIEF", "jetzt - Z.h2T >= 0"],
  ['Wasserstoff: Wartezeit läuft über ein Zwischenhoch weiter', "if (L.h2 > 20) { Z.h2T = 0;", "if (L.h2 > 20) {"],
  ['Wasserstoff zählt auch ohne Kraftwerk', "return L.kw !== false && L.tr !== false;", "return L.tr !== false;"],
  ['Wasserstoff zählt auch ohne Triebwerke', "return L.kw !== false && L.tr !== false;", "return L.kw !== false;"],
  ['nach dem Einschalten gilt der nachhängende Wert', "if (!Z.h2) Z.h2 = 2; }", "}"],
  ['Waffen zählen auch im NAV-Modus', "else if (L.mm === 'NAVIGATION') { if (Z.wLog === null) Z.wLog = 0; Z.wKand = null; }", ""],
  ['Waffen: Beginn im NAV-Modus merkt „nicht bereit“', "L.mm === 'NAVIGATION' ? 0 : L.wn - L.wr, wKand", "L.wn - L.wr, wKand"],
  // der Anlauf steht in gemeinsam.js (LEUCHTEN)
  ['Anlauf einer Anlage gilt als Störung', "if (this.an[k] === undefined) this.an[k] = jetzt;", "", 'gemeinsam.js'],
  ['Anlauf endet nie', "jetzt - this.an[k] >= this.ANLAUF", "false", 'gemeinsam.js'],
  ['Anlauf auch nach einem Treffer', "this.aus[k] && !getroffen", "this.aus[k]", 'gemeinsam.js'],
  ['„aus“ gilt auch nach einer Pause der Daten', "else if (jetzt - this.t > this.PAUSE) { this.aus = {}; this.an = {}; }", "", 'gemeinsam.js'],
  ['einmal „aus“, immer Anlauf', "else if (s) { delete this.aus[k]; delete this.an[k]; }", "else if (s) delete this.an[k];", 'gemeinsam.js'],
];
let erkannt = 0, unklar = 0; const offen = [];
for (const [was, alt, neu, datei = 'flugschreiber.js'] of F) {
  const text = datei === 'flugschreiber.js' ? quelle : fs.readFileSync(path.join(UI, datei), 'utf8'), n = text.split(alt).length - 1;
  if (n !== 1) { unklar++; console.log('Stelle nicht eindeutig (' + n + '-mal): ' + was); continue; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scc-gegen-'));
  try {
    for (const d of ['flugschreiber.js', 'gemeinsam.js']) fs.copyFileSync(path.join(UI, d), path.join(dir, d));
    fs.writeFileSync(path.join(dir, datei), text.replace(alt, neu));
    fs.cpSync(path.join(UI, 'i18n'), path.join(dir, 'i18n'), { recursive: true });
    const r = spawnSync(process.execPath, [WERK], { env: Object.assign({}, process.env, { FLUG_QUELLE: dir }), encoding: 'utf8', timeout: 60000 });
    const fehler = (String(r.stdout).match(/^FEHLER/gm) || []).length;
    if (r.status !== 0) { erkannt++; console.log('erkannt  ' + String(fehler).padStart(3) + ' Fehlschläge  ' + was + (r.status !== 1 ? '  (Abbruch der Prüfung)' : '')); }
    else { offen.push(was); console.log('NICHT ERKANNT           ' + was); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
console.log('\nGegenprobe: ' + erkannt + ' von ' + F.length + ' eingebauten Fehlern erkannt' + (offen.length ? ', durchgegangen: ' + offen.join(' | ') : '') + (unklar ? ', ' + unklar + ' Stellen nicht eindeutig' : ''));
process.exit(unklar ? 2 : offen.length ? 1 : 0);
