// Kulisse der Version 2 (Typ-79-C): die erfundenen Systemzeilen der Laufschrift, im Test-Browser (Node mit Playwright).
//
//   node kulisse.cjs [--adresse=http://127.0.0.1:8942] [--profil=3] [--liste] [--nur=zeilen|quer|hochkant] [--teil=…] [--kurz]
//
// Teil 1, die Zeilen selbst (quelltext/v2/kulisse.js). Jeder Eintrag wird deutsch und englisch mit den kleinsten, den größten
// und 60 gezogenen Werten ausgeschrieben. Jede Zeile muss
//   - mit einer Kennung beginnen (achtzehn, siehe KENNUNG; die Zeilen zur Bildröhre mit CRT gibt es seit 5.10.2 nicht mehr)
//     und darf keinen offenen Platzhalter haben,
//   - ohne die Wörter Störung, Fehler, Warnung, Alarm, Ausfall und ihre Verwandten auskommen, auch verneint,
//   - ohne Wörter auskommen, die nach Pilot, Auftrag, Ort, Verbindung oder nach einer echten Funktion des Programms klingen,
//   - ein Bauteil, das die Anzeige überwacht (Kraftwerk, Schilde, Kühlung, Quantum-Antrieb, Triebwerke, Radar, Sensoren,
//     Lebenserhaltung, Schwerkraft), nur als Buchhaltung nennen: Kennung LOG, nur im Fahrzeug, am Ende „archiviert“,
//     „abgelegt“ oder „verdichtet“, kein Wort über seinen Zustand (seit 5.11.0, vorher kam kein Bauteil vor),
//   - nur Zeichen enthalten, die auch sonst in der Laufschrift stehen, im Englischen ohne Umlaute und ohne deutsche Wörter,
//   - hochkant in eine Zeile der Laufschrift passen. Gemessen wird mit der Schrift des Geräts, und zwar die breiteste Fassung,
//     die es geben kann: jeder Platzhalter mit seinem längsten Wert aus den breitesten Ziffern.
// Zu Fuß und ohne Daten kommt keine Zeile über die Technik eines Schiffs, und kein Eintrag wiederholt sich binnen zwanzig Auftritten.
// Teil 2, das Verhalten in der Seite, quer und hochkant: In den Prüfwerkzeugen schweigt die Kulisse. Eingeschaltet schreibt sie
// matt, stumm, nie öfter als einmal je Minute (seit 5.11.0) und nur als kurzer Block unter den echten Zeilen, dieselbe Saat gibt
// dieselben Zeilen. Eine echte Meldung, ein Tipp
// auf das Fenster, ein Banner, der Tod, „Bewegung reduzieren“ und der Schalter in den Optionen räumen sie weg, danach kommt sie
// wieder. --liste druckt jede Zeile in beiden Sprachen mit ihrer breitesten möglichen Fassung, --kurz nur die Fehlschläge.
// --teil lässt von Teil 2 nur einen Abschnitt laufen: still, block, farben, meldung, tipp, schalter, ruhig, banner, bauteil, tod, format.
//
// Die Uhr wird von Hand gestellt. Gerechnet wird ohne Grafikkarte: Die Prüfung ruft Bild für Bild, was die Engine vor dem Rendern
// ruft (Regie, Gerät, Röhren), und rendert nicht. Sie stellt im gewählten Profil „Systemzeilen in der Laufschrift“ und „Bewegung
// reduzieren“ um und am Ende zurück.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));

const KENNUNGEN = ['SYS', 'MEM', 'BUS', 'CLK', 'TTY', 'DBG', 'I/O', 'NAV', 'IFCS', 'AVI', 'MFD', 'HUD', 'MOBI', 'COMM', 'REG', 'ATC', 'SIG', 'LOG'];
const KENNUNG = /^(SYS|MEM|BUS|CLK|TTY|DBG|I\/O|NAV|IFCS|AVI|MFD|HUD|MOBI|COMM|REG|ATC|SIG|LOG) · \S/;
// Was eine erfundene Zeile nie sagen darf: alles, was nach einem Schaden oder einer Gefahr klingt …
const VERBOTEN = ['STÖRUNG', 'STOERUNG', 'GESTÖRT', 'FEHLER', 'WARNUNG', 'WARNE', 'ALARM', 'AUSFALL', 'AUSGEFALLEN', 'DEFEKT', 'KRITISCH', 'GEFAHR', 'NOTFALL', 'SCHADEN', 'BESCHÄDIG', 'ABBRUCH', 'ABGEBROCHEN', 'VERSAGT', 'ÜBERHITZ', 'ÜBERLAST',
  'FAULT', 'ERROR', 'WARNING', 'FAIL', 'DEFECT', 'CRITICAL', 'DANGER', 'EMERGENCY', 'DAMAGE', 'ABORT', 'OVERHEAT', 'OVERLOAD', 'MALFUNCTION'];
// … und alles, was man für eine Angabe über den Piloten, den Auftrag, den Ort, die Verbindung oder das Programm halten könnte
const VERWECHSELBAR = ['SCHIFF', 'WAFFE', 'RAKETE', 'ANFLUG', 'TREIBSTOFF', 'WASSERSTOFF', 'TANK', 'RUMPF', 'TÜR', 'FRACHT', 'FAHRWERK', 'PILOT', 'PULS', 'SAUERSTOFF', 'LUFT', 'TEMPERATUR',
  'HEIZ', 'HITZE', 'FEUER', 'BRAND', 'LECK', 'DRUCK', 'STRAHLUNG', 'AUFTRAG', 'ZIEL', 'STANDORT', 'STERNKARTE', 'VERBINDUNG', 'VERBUNDEN', 'TELEMETRIE', 'SPIEL', 'SENDE', 'GESENDET', 'BEFEHL', 'AKTION', 'GESPEICHERT', 'PROFIL', 'KONTO', 'KANAL', 'SPRUNG', 'KURS', 'HÖHE',
  'TEMPO', 'UEC', 'DISCORD', 'UPDATE',
  'SHIP', 'WEAPON', 'MISSILE', 'INBOUND', 'FUEL', 'HYDROGEN', 'HULL', 'DOOR', 'CARGO', 'GEAR', 'OXYGEN', ' AIR', 'TEMPERATURE', 'HEAT', 'FIRE', 'LEAK', 'PRESSURE', 'RADIATION', 'MISSION', 'CONTRACT', 'TARGET', 'LOCATION', 'STARMAP',
  'CONNECT', 'LINK', 'TELEMETRY', 'GAME', 'SENT', 'SEND', 'COMMAND', 'ACTION', 'SAVED', 'PROFILE', 'ACCOUNT', 'CHANNEL', 'JUMP', 'HEADING', 'ALTITUDE', 'SPEED'];
/* Bauteile, die die Anzeige überwacht. Über sie darf nur Buchhaltung stehen (seit 5.11.0): Kennung LOG, nur im Fahrzeug, am Ende
   eines der Buchhaltungswörter und kein Wort über einen Zustand. Bis 5.10.2 waren diese Wörter ganz verboten. */
const BAUTEIL = ['SCHILD', 'TRIEBWERK', 'KRAFTWERK', 'ENERGIE', 'KÜHL', 'QUANT', 'RADAR', 'SENSOR', 'LEBENSERH', 'SCHWERKRAFT', 'GRAVIT', 'ANTRIEB',
  'SHIELD', 'THRUSTER', 'ENGINE', 'POWER', 'COOL', 'LIFE SUPPORT', 'DRIVE'];
const ABGELEGT = / (ARCHIVIERT|ABGELEGT|VERDICHTET|ARCHIVED|FILED|COMPACTED)$/;
const ZUSTAND = [' OK', 'BEREIT', 'STABIL', 'SOLL', 'GÜLTIG', 'AKTIV', ' AN ', ' AUS ', 'NOMINAL', 'READY', 'STABLE', 'VALID', 'ACTIVE', 'ONLINE', 'OFFLINE', ' ON ', ' OFF '];
// Wörter, die deutsch und englisch gleich lauten dürfen
const GEMEINSAM = ['BANK', 'WATCHDOG', 'INTERRUPT', 'DRIFT', 'OPCODE', 'FLAGS', 'REGISTER', 'RASTER', 'IFCS', 'MOBI', 'COMM', 'MOBIGLAS', 'JOURNAL', 'MARKER', 'LAGRANGE', 'BLADE', 'REGTAG', 'QUANTUM', 'RADAR', 'ECHO', 'MRAD'];
const HOCHKANT = 466;   // Breite der Laufschrift im Hochformat, in logischen Punkten (L.schrift.breite in typ/c.js)

// Helfer in der Seite. bild() stellt die Uhr und ruft, was die Engine vor jedem Bild ruft (Regie, Gerät, Röhren), ohne zu rendern.
const HELFER = `window.KP = {
  t: 0, worte: 0, farben: null, gesehen: new Set(), log: [],
  an(saat) { const k = TYP79.regie.kul; Object.assign(k, { an: true, zufall: this.K.zufallAus(saat), ab: 0, ende: 0, luecke: 0, zusatz: 0, zuletzt: [] }); },
  fs() { return TYP79.regie.akt.fs; },
  bild() { const E = TYP79.engine, t = this.t = Math.round((this.t + 0.1) * 10) / 10; window.FILM = { t }; const dt = Math.min(0.1, Math.max(0, t - E.letzte)); E.letzte = t; E.zeit = t; E.bildNr++; for (const f of E.vorBild) f(t, dt); for (const r of E.roehren) r.leuchte(dt, t); },
  paket() { if (TYP79.W.demo) TYP79.regie.paket(TYP79.DEMO.paket()); },
  // sek Sekunden laufen lassen und mitschreiben, was die Laufschrift tut. bis(fs) beendet den Lauf vorzeitig.
  async lauf(sek, bis) {
    const fs = this.fs(), aus = { neben: [], nebenMax: 0, sichtMax: 0, reihenfolge: true, zuBreit: [], worte: 0, erste: null, ende: null, bilder: 0, echt: fs.fertig.map(z => z.t) };
    const w0 = this.worte, t0 = this.t;
    for (let i = 0; i < Math.round(sek * 10); i++) {
      if (i % 5 === 0) this.paket();
      this.bild(); await null; aus.bilder++;
      const f = this.fs(), sicht = f.sicht(), laeuft = f.lauf && f.lauf.neben;
      for (const z of f.neben) if (!this.gesehen.has(z)) { this.gesehen.add(z); aus.neben.push([Math.round((this.t - t0) * 10) / 10, z.t]); this.log.push(z.t); }
      if ((laeuft || f.neben.length) && aus.erste === null) aus.erste = Math.round((this.t - t0) * 10) / 10;
      aus.nebenMax = Math.max(aus.nebenMax, sicht.filter(z => z.neben).length + (sicht.some(z => z.neben) && !laeuft ? 1 : 0));
      aus.sichtMax = Math.max(aus.sichtMax, sicht.length);
      let neben = false; for (const z of sicht) { if (z.neben) neben = true; else if (neben && !(z.zeiger && !z.t)) aus.reihenfolge = false; }
      if (i % 20 === 19) await new Promise(r => setTimeout(r, 0));
      if (bis && bis(f)) { aus.ende = Math.round((this.t - t0) * 10) / 10; break; }
    }
    const g = TYP79.regie.akt, st = g.stil({}), f = this.fs();
    aus.zuBreit = f.sicht().filter(z => z.t && g.Z.breite(z.t, g.stil(z)) > f.breite + 0.5).map(z => z.t);
    aus.worte = this.worte - w0; aus.stand = this.stand();
    return aus;
  },
  stand() { const f = this.fs(); return { fertig: f.fertig.map(z => z.t), neben: f.neben.map(z => z.t), lauf: f.lauf ? { t: f.lauf.t, neben: !!f.lauf.neben } : null, restEcht: f.rest.filter(z => !z.neben).length, restNeben: f.rest.filter(z => z.neben).length,
    besch: f.beschaeftigt, schreibt: f.schreibt, max: f.max, nebenMax: f.nebenMax, breite: f.breite, bereit: TYP79.regie.bereit, tot: TYP79.regie.totLauf, banner: !!TYP79.regie.akt.bannerInfo }; },
  // Die Laufschrift einmal malen und mitschreiben, welcher Text in welcher Farbe steht
  male() { const g = TYP79.regie.akt, Z = g.Z, alt = Z.text, liste = []; Z.text = function (x, y, s, o) { liste.push([String(s), o && o.farbe]); return alt.call(this, x, y, s, o); };
    try { g.maleSchrift(Z, this.t); } finally { delete Z.text; } return liste; }
};
(async () => { const adr = performance.getEntriesByType('resource').map(e => e.name).find(n => /\\/v2\\/[^/]+\\/kulisse\\.js$/.test(n)); if (!adr) { window.KP.fehler = 'kulisse.js wurde von der Seite nicht geladen'; return; }
  window.KP.K = await import(adr); const f = TYP79.regie.akt.fs; f.wort = () => { window.KP.worte++; }; window.KP.t = TYP79.engine.zeit; window.KP.bereit = true; })();`;

(async () => {
  const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {}); let schlecht = 0, punkte = 0;
  const pruefe = (gut, text) => { punkte++; if (!gut) schlecht++; if (!gut || !arg.kurz) console.log((gut ? 'ok      ' : 'FEHLER  ') + text); };
  const seite = async (w, h, sprache) => {
    const k = await b.newContext({ viewport: { width: w, height: h }, locale: sprache === 'en' ? 'en-US' : 'de-DE' });
    await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
    const p = await k.newPage(); p.fehler = [];
    p.on('pageerror', e => p.fehler.push(String(e.stack || e).slice(0, 400))); p.on('console', m => { if (m.type() === 'error') p.fehler.push('Konsole: ' + m.text().slice(0, 300)); });
    await p.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; });
    await p.goto(basis + '/typ79c');
    await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
    await p.addScriptTag({ content: HELFER });
    await p.waitForFunction(() => window.KP.bereit || window.KP.fehler, null, { timeout: 20000 });
    const f = await p.evaluate(() => window.KP.fehler || ''); if (f) throw new Error(f);
    // einschalten lassen (mit SCHNELL steht die Laufschrift sofort), dann läuft alles im echten Tempo des Geräts
    await p.evaluate(async () => { TYP79.DEMO.rakFest = 0; TYP79.regie.setze({ kulisse: true, ruhig: false }); for (let i = 0; i < 80 && !(TYP79.regie.bereit && !KP.fs().schreibt); i++) { KP.bild(); await new Promise(r => setTimeout(r, 0)); } window.SCHNELL = false; });
    return p;
  };

  /* ------------------------------------------------------------ Teil 1: die Zeilen */
  if (!arg.nur || arg.nur === 'zeilen') {
    const p = await seite(1080, 1920, 'de');
    const r = await p.evaluate(() => {
      const K = KP.K, g = TYP79.regie.akt, st = g.stil({}), aus = [], miss = s => g.Z.breite(s, st);
      // die breiteste Ziffer und die breiteste Hexziffer dieser Schrift (zehnfach gemessen, damit die Sperrung mitzählt)
      const breiteste = zeichen => [...zeichen].reduce((a, c) => miss(c.repeat(10)) > miss(a.repeat(10)) ? c : a), Z10 = breiteste('0123456789'), Z16 = breiteste('0123456789ABCDEF');
      const groesster = (a, en) => a[0] === 'z' ? Z10.repeat(Math.max(String(a[1]).length, String(a[2]).length)) : a[0] === 'h' ? Z16.repeat(a[1])
        : a[0] === 'd' ? a[2].toFixed(a[3]).replace(/\d/g, Z10).replace('.', en ? '.' : ',') : a[1].map(String).reduce((x, y) => miss(y.toUpperCase()) > miss(x.toUpperCase()) ? y : x);
      K.KULISSE.forEach((e, i) => {
        for (const en of [false, true]) {
          const proben = [K.zeilenVon(e, () => 0, en), K.zeilenVon(e, () => 0.999999, en)]; const z = K.zufallAus(1000 + i);
          for (let n = 0; n < 60; n++) proben.push(K.zeilenVon(e, z, en));
          const texte = [...new Set(proben.flat().map(s => s.toUpperCase()))];
          const grenze = e.z.map(q => q[en ? 1 : 0].replace(/\{(\d)\}/g, (m, n) => groesster(e.w[n], en)).toUpperCase());
          aus.push({ i, en, fz: !!e.fz, zeilen: e.z.length, roh: e.z.map(q => q[en ? 1 : 0]), texte: texte.map(s => [s, Math.round(miss(s) * 10) / 10]), grenze: grenze.map(s => [s, Math.round(miss(s) * 10) / 10]), beispiel: K.zeilenVon(e, K.zufallAus(5 + i), en).map(s => s.toUpperCase()) });
        }
      });
      // der Zufall selbst: 400 Auftritte je Sprache im Fahrzeug, dazu 400 zu Fuß
      const auf = {}; for (const en of [false, true]) { const z = K.zufallAus(42), zuletzt = [], laengen = {}, alle = new Set(), ruhe = []; let doppelt = 0, vor = null, bald = 0, mehr = 0;
        for (let n = 0; n < 400; n++) { const davor = zuletzt.slice(), a = K.auftritt(z, en, zuletzt), i = zuletzt[zuletzt.length - 1]; if (davor.includes(i)) bald++; if (a.length !== K.KULISSE[i].z.length) mehr++;
          laengen[a.length] = (laengen[a.length] || 0) + 1; for (const q of a) { if (q.t === vor) doppelt++; vor = q.t; alle.add(q.t.replace(/[0-9A-F]{2,}|\d+([.,]\d+)?/g, '#')); if (!(q.halt >= 100 && q.halt <= 1700)) doppelt += 1000; } ruhe.push(K.ruhe(z)); }
        const zf = K.zufallAus(43), zl = [], fuss = new Set(); let fzZuFuss = 0; for (let n = 0; n < 400; n++) { K.auftritt(zf, en, zl, false); const i = zl[zl.length - 1]; fuss.add(i); if (K.KULISSE[i].fz) fzZuFuss++; }
        auf[en ? 'en' : 'de'] = { laengen, muster: alle.size, doppelt, bald, mehr, fzZuFuss, fuss: fuss.size, ruheMin: Math.min(...ruhe), ruheMax: Math.max(...ruhe), ruheMittel: ruhe.reduce((a, b) => a + b, 0) / ruhe.length }; }
      const s1 = K.zufallAus(7), s2 = K.zufallAus(7), s3 = K.zufallAus(8);
      return { aus, auf, n: K.KULISSE.length, ohneFz: K.KULISSE.filter(e => !e.fz).length, merke: K.MERKE, kennungen: K.KENNUNGEN, breite: g.fs.breite, gleich: [1, 2, 3, 4, 5].every(() => s1() === s2()), anders: s1() !== s3(), ruheNach: K.RUHE_NACH_MELDUNG };
    });
    console.log('--- Die Zeilen: ' + r.n + ' Einträge, Laufschrift hochkant ' + r.breite + ' Punkte breit');
    pruefe(r.breite === HOCHKANT, 'Die Laufschrift ist hochkant ' + HOCHKANT + ' Punkte breit (' + r.breite + ')');
    pruefe(r.n >= 69, r.n + ' Einträge (mindestens 69), davon ' + r.ohneFz + ' auch zu Fuß');
    const kennungen = new Set(); let zeilen = 0, breiteste = ['', 0];
    for (const q of r.aus) {
      const wo = 'Eintrag ' + (q.i + 1) + (q.en ? ' englisch' : ' deutsch') + ' „' + q.roh.join(' / ') + '“: ';
      const mangel = [];
      for (const [s, w] of q.texte) {
        zeilen++; if (w > breiteste[1]) breiteste = [s, w];
        const m = s.match(KENNUNG); if (!m) mangel.push('ohne Kennung: ' + s); else kennungen.add(m[1]);
        if (/[{}]|UNDEFINED|NAN/.test(s)) mangel.push('offener Platzhalter: ' + s);
        const v = VERBOTEN.find(x => s.includes(x)); if (v) mangel.push('verbotenes Wort ' + v + ': ' + s);
        const c = VERWECHSELBAR.find(x => s.includes(x)); if (c) mangel.push('verwechselbar (' + c.trim() + '): ' + s);
        const bt = BAUTEIL.find(x => s.includes(x)), log = s.startsWith('LOG · ');
        if (bt && !log) mangel.push('nennt ein überwachtes Bauteil (' + bt + ') ohne die Kennung LOG: ' + s);
        if (log) { if (!q.fz) mangel.push('LOG-Zeile, die auch zu Fuß käme: ' + s); if (!bt) mangel.push('LOG-Zeile ohne Bauteil: ' + s); if (!ABGELEGT.test(s)) mangel.push('LOG-Zeile endet nicht mit einem Buchhaltungswort: ' + s);
          const zu = ZUSTAND.find(x => (s + ' ').includes(x)); if (zu) mangel.push('LOG-Zeile nennt einen Zustand (' + zu.trim() + '): ' + s); }
        if (!(q.en ? /^[A-Z0-9 ·\/,.\-]+$/ : /^[A-ZÄÖÜ0-9 ·\/,.\-]+$/).test(s)) mangel.push('fremdes Zeichen: ' + s);
        if (w > HOCHKANT) mangel.push('zu breit (' + w + '): ' + s);
        if (s !== s.trim() || / {2}/.test(s)) mangel.push('Leerzeichen: ' + s);
      }
      const gr = q.grenze.reduce((a, x) => x[1] > a[1] ? x : a);
      if (gr[1] > HOCHKANT) mangel.push('die breiteste mögliche Fassung passt nicht (' + gr[1] + '): ' + gr[0]);
      if (q.texte.some(x => x[1] > gr[1] + 0.5)) mangel.push('eine gezogene Fassung ist breiter als die errechnete Grenze');
      if (gr[1] > breiteste[1]) breiteste = gr;
      pruefe(!mangel.length, wo + (mangel.length ? mangel.slice(0, 3).join(' | ') : q.texte.length + ' Fassungen, breiteste mögliche ' + gr[1] + ' Punkte'));
    }
    // Deutsch und Englisch je Eintrag: gleich viele Zeilen, dieselbe Kennung, dieselben Platzhalter, im Englischen kein deutsches Wort
    for (let i = 0; i < r.n; i++) {
      const de = r.aus.find(q => q.i === i && !q.en), en = r.aus.find(q => q.i === i && q.en), mangel = [];
      de.roh.forEach((d, j) => {
        const e = en.roh[j], ph = s => (s.match(/\{\d\}/g) || []).sort().join('');
        if (d.split(' · ')[0] !== e.split(' · ')[0]) mangel.push('Kennung verschieden');
        if (ph(d) !== ph(e)) mangel.push('Platzhalter verschieden');
        const wd = d.toUpperCase().split(/[^A-ZÄÖÜ]+/).filter(x => x.length >= 4), we = e.toUpperCase().split(/[^A-ZÄÖÜ]+/), halb = wd.filter(x => we.includes(x) && !GEMEINSAM.includes(x));
        if (d !== e && halb.length) mangel.push('im Englischen steht deutsch: ' + halb.join(', '));
        if (d === e && wd.some(x => !GEMEINSAM.includes(x) && x !== 'OPCODE')) mangel.push('nicht übersetzt: ' + d);
      });
      if (mangel.length) pruefe(false, 'Eintrag ' + (i + 1) + ' „' + de.roh.join(' / ') + '“: ' + mangel.join(' | '));
    }
    pruefe(true, 'Deutsch und Englisch passen je Eintrag zusammen (Kennung, Platzhalter, keine deutschen Wörter im Englischen)');
    pruefe(kennungen.size === KENNUNGEN.length && KENNUNGEN.every(x => kennungen.has(x)) && JSON.stringify(r.kennungen) === JSON.stringify(KENNUNGEN) && !kennungen.has('CRT'), 'Alle ' + KENNUNGEN.length + ' Kennungen kommen vor, keine Zeile zur Bildröhre: ' + [...kennungen].join(', '));
    pruefe(r.aus.filter(q => q.fz).every(q => /^(IFCS|REG|ATC|LOG) · /.test(q.roh[0])) && r.aus.filter(q => /^(IFCS|REG|ATC|LOG) · /.test(q.roh[0])).every(q => q.fz), 'Nur im Fahrzeug: genau die Zeilen mit IFCS, REG, ATC und LOG (' + r.aus.filter(q => q.fz && !q.en).length + ' Einträge)');
    pruefe(new Set(r.aus.filter(q => !q.en).flatMap(q => q.roh)).size === r.aus.filter(q => !q.en).reduce((a, q) => a + q.zeilen, 0), 'Kein deutscher Text steht doppelt');
    pruefe(new Set(r.aus.filter(q => q.en).flatMap(q => q.roh)).size === r.aus.filter(q => q.en).reduce((a, q) => a + q.zeilen, 0), 'Kein englischer Text steht doppelt');
    console.log('        ' + zeilen + ' ausgeschriebene Zeilen geprüft, die breiteste mögliche: ' + breiteste[1] + ' von ' + HOCHKANT + ' Punkten „' + breiteste[0] + '“');
    for (const sp of ['de', 'en']) {
      const a = r.auf[sp];
      pruefe(a.doppelt === 0 && a.mehr === 0 && a.laengen[1] > (a.laengen[2] || 0) * 10 && Object.keys(a.laengen).every(n => n >= 1 && n <= 2),
        '400 Auftritte ' + sp + ': je Auftritt ein Eintrag, Zeilen je Auftritt ' + JSON.stringify(a.laengen) + ', keine Zeile zweimal hintereinander, Pausen in Ordnung');
      pruefe(a.muster >= r.n, '400 Auftritte ' + sp + ': ' + a.muster + ' verschiedene Zeilen (ohne die Zahlen), jeder Eintrag kommt vor');
      pruefe(a.bald === 0 && r.merke === 20, '400 Auftritte ' + sp + ': Kein Eintrag wiederholt sich binnen ' + r.merke + ' Auftritten');
      pruefe(a.fzZuFuss === 0 && a.fuss === r.ohneFz, '400 Auftritte zu Fuß ' + sp + ': keine Zeile über die Technik eines Schiffs, alle ' + r.ohneFz + ' übrigen Einträge kommen vor (' + a.fuss + ')');
      pruefe(a.ruheMin >= 50 && a.ruheMax <= 66 && a.ruheMittel >= 56 && a.ruheMittel <= 60, 'Ruhe zwischen zwei Auftritten ' + sp + ': ' + a.ruheMin.toFixed(1) + ' bis ' + a.ruheMax.toFixed(1) + ' s, im Mittel ' + a.ruheMittel.toFixed(1) + ' s (Soll 50 bis 66, im Mittel 56 bis 60)');
    }
    pruefe(r.gleich && r.anders, 'Der feste Zufall: gleiche Saat gleiche Folge, andere Saat andere Folge');
    if (arg.liste) for (const q of r.aus) q.beispiel.forEach((s, j) => console.log('        ' + String(q.i + 1).padStart(2) + (q.en ? ' en ' : ' de ') + String(q.grenze[j][1]).padStart(6) + '  ' + s));
    pruefe(!p.fehler.length, 'keine Fehler der Seite' + (p.fehler.length ? ': ' + p.fehler[0] : ''));
    await p.context().close();
  }

  /* ------------------------------------------------------------ Teil 2: das Verhalten */
  for (const [w, h, name] of [[1920, 1080, 'quer'], [1080, 1920, 'hochkant']]) {
    if (arg.nur && arg.nur !== name) continue;
    const p = await seite(w, h, 'de'); let a, s; const t0 = Date.now();
    const lauf = (sek, bis) => p.evaluate(({ sek, bis }) => KP.lauf(sek, bis ? new Function('f', 'return ' + bis) : null), { sek, bis });
    const stand = () => p.evaluate(() => KP.stand());
    // Jeder Abschnitt beginnt mit eingeschalteter Kulisse (feste Saat) und ohne erfundene Zeile auf dem Schirm
    const teil = async (n, f) => { if (arg.teil && arg.teil !== n) return; await p.evaluate(() => { TYP79.regie.setze({ kulisse: true, ruhig: false }); TYP79.DEMO.rakFest = 0; KP.fs().raeumeNeben(); KP.gesehen.clear(); KP.an(7); }); await f(); };
    s = await stand();
    console.log('--- ' + name + ': Laufschrift ' + s.max + ' Zeilen, ' + s.breite + ' Punkte breit, Block der Kulisse höchstens ' + s.nebenMax + ' Zeilen');
    pruefe(s.bereit && !s.schreibt && s.fertig.length >= 5, name + ': Das Gerät ist eingeschaltet, ' + s.fertig.length + ' echte Zeilen stehen');
    const kulAn = await p.evaluate(() => TYP79.regie.kul.an);

    if (!arg.teil || arg.teil === 'still') { // In den Prüfwerkzeugen schweigt die Kulisse (hier noch ohne Saat, so wie die Seite geladen wurde)
      a = await lauf(40);
      pruefe(kulAn === false && a.erste === null && !a.neben.length, name + ': Unter window.PROBE schweigt die Kulisse (40 s ohne eine erfundene Zeile)');
    }
    await teil('block', async () => { // Eingeschaltet, mit fester Saat
      const echt0 = (await stand()).fertig;
      a = await lauf(300);
      pruefe(a.neben.length >= 4 && a.neben.length <= 8, name + ': In 300 s schreibt die Kulisse ' + a.neben.length + ' Zeilen (Soll 4 bis 8)');
      const luecken = a.neben.slice(1).map((x, i) => Math.round((x[0] - a.neben[i][0]) * 10) / 10);
      pruefe(luecken.every(d => d < 4 || d >= 50), name + ': Zwischen zwei Auftritten liegen mindestens 50 s (Abstände ' + luecken.join(', ') + ' s; unter 4 s gehören zwei Zeilen zu einem Eintrag)');
      pruefe(a.erste >= 5 && a.erste <= 9.3, name + ': Die erste Zeile beginnt nach ' + a.erste + ' s (Soll 5 bis 9)');
      pruefe(a.nebenMax <= s.nebenMax && a.nebenMax >= 3, name + ': Der Block ist höchstens ' + a.nebenMax + ' Zeilen hoch, samt Schreibzeile (Grenze ' + s.nebenMax + ')');
      pruefe(a.sichtMax <= s.max, name + ': Sichtbar sind höchstens ' + a.sichtMax + ' Zeilen (Fenster ' + s.max + ')');
      pruefe(a.reihenfolge, name + ': Erfundene Zeilen stehen nur unter den echten');
      pruefe(JSON.stringify(a.stand.fertig) === JSON.stringify(echt0), name + ': Die echten Zeilen bleiben unverändert erhalten (' + echt0.length + ')');
      pruefe(a.worte === 0, name + ': Kein Ton je Wort für erfundene Zeilen (' + a.worte + ' Rufe)');
      pruefe(!a.zuBreit.length, name + ': Keine sichtbare Zeile ist breiter als das Fenster' + (a.zuBreit.length ? ': ' + a.zuBreit[0] : ''));
      pruefe(a.neben.every(([, t]) => KENNUNG.test(t) && t === t.toUpperCase() && !VERBOTEN.some(x => t.includes(x))), name + ': Jede geschriebene Zeile trägt eine Kennung, steht groß und ohne verbotenes Wort');
      const folge1 = a.neben.map(x => x[1]);
      // Dieselbe Saat, dieselben Zeilen
      await p.evaluate(() => { KP.fs().raeumeNeben(); KP.gesehen.clear(); KP.an(7); }); a = await lauf(300);
      pruefe(JSON.stringify(a.neben.map(x => x[1])) === JSON.stringify(folge1), name + ': Dieselbe Saat schreibt dieselben ' + folge1.length + ' Zeilen noch einmal');
      // Wie oft: etwa einmal je Minute (in 5.10.2 rund vier Zeilen je Minute, in 5.10.1 rund acht). Gezählt über zwanzig Minuten mit einer anderen Saat.
      if (name === 'quer') { await p.evaluate(() => { KP.fs().raeumeNeben(); KP.gesehen.clear(); KP.an(11); }); a = await lauf(1200);
        const auftritte = a.neben.filter((x, i) => !i || x[0] - a.neben[i - 1][0] >= 4).length;
        pruefe(auftritte >= 18 && auftritte <= 23 && a.neben.length <= 26, name + ': In 20 Minuten schreibt die Kulisse ' + auftritte + ' Mal (' + a.neben.length + ' Zeilen), das ist ' + (auftritte / 20).toFixed(2).replace('.', ',') + ' Mal je Minute (Soll 0,9 bis 1,15; in 5.10.2 waren es rund vier Zeilen je Minute)'); }
    });
    await teil('farben', async () => { // echte Zeilen in jeder Art, darunter erfundene
      const farben = await p.evaluate(async () => {
        const r = TYP79.regie; r.melde([{ t: 'Art normal', k: '' }, { t: 'Art hell', k: 'hell' }, { t: 'Art warn', k: 'warn' }, { t: 'Art rot', k: 'rot' }]);
        await KP.lauf(8, f => !f.beschaeftigt); await KP.lauf(300, f => f.neben.length >= 2 && f.lauf && f.lauf.neben && f.n > 4);
        return { liste: KP.male(), neben: KP.fs().sicht().filter(z => z.neben).map(z => z.t) };
      });
      const farbe = t => (farben.liste.find(x => x[0] === t) || [])[1], echtF = ['ART NORMAL', 'ART HELL', 'ART WARN', 'ART ROT'].map(farbe), nebenF = [...new Set(farben.neben.filter(Boolean).map(farbe))];
      const hell = f => { const m = /^#(..)(..)(..)$/.exec(f || ''); return m ? 0.2126 * parseInt(m[1], 16) + 0.7152 * parseInt(m[2], 16) + 0.0722 * parseInt(m[3], 16) : NaN; };
      pruefe(new Set(echtF).size === 4 && echtF.every(Boolean), name + ': Echte Zeilen stehen in vier Farben: ' + echtF.join(', '));
      pruefe(farben.neben.length >= 3 && nebenF.length === 1 && !echtF.includes(nebenF[0]) && hell(nebenF[0]) < hell(echtF[0]) * 0.7, name + ': Erfundene Zeilen stehen in einer eigenen, matten Farbe: ' + nebenF.join(', ') + ' (Helligkeit ' + Math.round(hell(nebenF[0])) + ' gegen ' + Math.round(hell(echtF[0])) + ')');
    });
    await teil('meldung', async () => { // Eine echte Meldung räumt sie weg, mitten in einer Zeile
      a = await lauf(150, 'f.neben.length >= 1 && f.lauf && f.lauf.neben && f.n > 4');
      pruefe(a.ende !== null, name + ': Eine erfundene Zeile wird gerade geschrieben');
      s = await p.evaluate(() => { TYP79.regie.melde('Prüfmeldung eins.', 'warn'); return KP.stand(); });
      pruefe(!s.neben.length && !s.lauf && !s.restNeben && s.restEcht === 1 && s.besch, name + ': Eine echte Meldung räumt die Kulisse sofort weg, auch die halb geschriebene Zeile');
      a = await lauf(10, '!f.beschaeftigt');
      pruefe(a.worte === 2 && a.stand.fertig[a.stand.fertig.length - 1] === 'PRÜFMELDUNG EINS.' && !a.neben.length, name + ': Die echte Meldung steht, mit Ton je Wort (' + a.worte + ' Rufe)');
      a = await lauf(90, 'f.schreibt');
      pruefe(a.ende >= 44 && a.ende <= 67, name + ': Danach bleibt die Kulisse ' + a.ende + ' s still: Ihre letzte Zeile ist erst eine Minute her (Soll 44 bis 67)');
      // War die nächste Zeile ohnehin gleich fällig, hält die echte Meldung sie noch 9 bis 14 s zurück
      await lauf(20, '!f.schreibt'); s = await p.evaluate(() => { const K = TYP79.regie.kul; return Math.round((K.ab - KP.t) * 10) / 10; });
      await lauf(Math.max(0.5, s - 4)); s = await p.evaluate(() => { TYP79.regie.melde('Prüfmeldung zwei.', 'warn'); return KP.stand(); });
      a = await lauf(10, '!f.beschaeftigt'); a = await lauf(30, 'f.schreibt');
      pruefe(a.ende >= 8.7 && a.ende <= 14.5, name + ': Kurz vor der nächsten Zeile gemeldet: Die Kulisse bleibt danach ' + a.ende + ' s still (Soll 9 bis 14)');
    });
    await teil('tipp', async () => { // Tipp auf das Fenster: druckt den Auftrag, auch während eine erfundene Zeile läuft
      a = await lauf(60, 'f.lauf && f.lauf.neben && f.n > 4');
      s = await p.evaluate(() => { TYP79.regie.vomGeraet('schreiber'); return KP.stand(); });
      pruefe(a.ende !== null && s.besch && s.restEcht >= 3 && !s.neben.length && !s.restNeben, name + ': Ein Tipp auf das Fenster druckt den Auftrag, auch während eine erfundene Zeile läuft (' + s.restEcht + ' Zeilen warten)');
      s = await p.evaluate(() => { const v = KP.fs().rest.length; TYP79.regie.vomGeraet('schreiber'); return { v, n: KP.fs().rest.length }; });
      pruefe(s.v === s.n, name + ': Ein zweiter Tipp, während der Auftrag läuft, druckt nichts doppelt');
      await lauf(30, '!f.beschaeftigt');
    });
    await teil('schalter', async () => { // Schalter in den Optionen
      a = await lauf(60, 'f.neben.length >= 1 && !f.schreibt');
      s = await p.evaluate(async () => { TYP79.regie.setze({ kulisse: false }); KP.bild(); await null; return { ...KP.stand(), prof: PROF.d.t79.kulisse }; });
      pruefe(a.ende !== null && !s.neben.length && !s.schreibt && s.prof === false, name + ': Schalter aus: Die erfundenen Zeilen sind sofort weg, das Profil merkt es sich');
      a = await lauf(40);
      pruefe(a.erste === null, name + ': Schalter aus: 40 s lang keine erfundene Zeile');
      await p.evaluate(() => TYP79.regie.menue()); await p.waitForSelector('#o_kulisse', { timeout: 5000 });
      s = await p.evaluate(() => { const e = document.getElementById('o_kulisse'), l = e.closest('label'); return { an: e.checked, text: l.querySelector('span').firstChild.textContent, klein: l.querySelector('small').textContent, ab: [...document.querySelectorAll('.ob section')].find(x => x.contains(e)).querySelector('h3').textContent }; });
      pruefe(!s.an && s.text === 'Systemzeilen in der Laufschrift' && /erfunden/.test(s.klein) && s.ab === 'Darstellung', name + ': Optionen, Abschnitt „' + s.ab + '“: „' + s.text + '“ (' + s.klein + '), Haken ' + (s.an ? 'gesetzt' : 'aus'));
      await p.click('#o_kulisse'); s = await p.evaluate(() => ({ an: document.getElementById('o_kulisse').checked, e: TYP79.regie.E.kulisse, prof: PROF.d.t79.kulisse }));
      pruefe(s.an && s.e === true && s.prof === true, name + ': Ein Klick auf den Haken schaltet die Kulisse wieder ein');
      await p.evaluate(() => document.querySelector('dialog[open] form button[type=submit]').click());
      a = await lauf(20, 'f.schreibt');
      pruefe(a.ende >= 4.9 && a.ende <= 9.5, name + ': Wieder ein: Die erste Zeile kommt nach ' + a.ende + ' s (Soll 5 bis 9)');
    });
    await teil('ruhig', async () => { // Bewegung reduzieren
      a = await lauf(60, 'f.neben.length >= 1');
      s = await p.evaluate(async () => { TYP79.regie.setze({ ruhig: true }); KP.bild(); await null; return KP.stand(); });
      pruefe(a.ende !== null && !s.neben.length && !s.schreibt, name + ': „Bewegung reduzieren“ räumt die erfundenen Zeilen weg');
      a = await lauf(40);
      pruefe(a.erste === null, name + ': „Bewegung reduzieren“: 40 s lang keine erfundene Zeile');
      await p.evaluate(() => TYP79.regie.setze({ ruhig: false }));
      a = await lauf(20, 'f.schreibt');
      pruefe(a.ende >= 4.9 && a.ende <= 9.5, name + ': Ohne „Bewegung reduzieren“ kommt die erste Zeile nach ' + a.ende + ' s wieder (Soll 5 bis 9)');
    });
    await teil('banner', async () => { // Rakete erfasst uns: eine schmale Zeile, die lange stehen kann
      a = await lauf(60, 'f.neben.length >= 1');
      await p.evaluate(() => { TYP79.DEMO.rakFest = 1; }); a = await lauf(40);
      pruefe(a.stand.banner && a.stand.fertig.includes('RAKETE ERFASST UNS.') && !a.stand.neben.length && !a.neben.length, name + ': Unter einem Banner („Rakete erfasst uns“) steht 40 s lang keine erfundene Zeile');
      await p.evaluate(() => { TYP79.DEMO.rakFest = 0; }); a = await lauf(30, 'f.lauf && f.lauf.neben');
      pruefe(!a.stand.banner && a.ende >= 9 && a.stand.fertig.includes('KEINE BEDROHUNG.'), name + ': Ist das Banner weg, schreibt die Kulisse nach ' + a.ende + ' s wieder');
    });
    await teil('bauteil', async () => { // Störung an einem Bauteil: Die Meldung nennt das Bordsystem, nicht das Spiel
      a = await lauf(60, 'f.neben.length >= 1');
      s = await p.evaluate(async () => {
        const D = TYP79.DEMO, alt = D.paket; D.paket = function () { const f = alt.call(this); if (f.vehicle) f.vehicle.state.annunciators.cool = 'ANNUNCIATOR_STATE_MAJOR_ON'; return f; };
        const a = await KP.lauf(12, f => !f.beschaeftigt && f.fertig.some(z => /BORDSYSTEM/.test(z.t))); const I = TYP79.regie.akt.bannerInfo; D.paket = alt;
        return { fertig: a.stand.fertig.slice(-4), banner: I ? [I.titel, I.text, I.art] : null, neben: a.neben.length + a.stand.neben.length };
      });
      const ti = s.fertig.lastIndexOf('STÖRUNG: KÜHLUNG'), satz = ti < 0 ? [] : s.fertig.slice(ti + 1); // hochkant bricht der Satz in zwei Zeilen um
      pruefe(satz.join(' ') === 'DAS BORDSYSTEM MELDET EINE STÖRUNG AN DIESEM BAUTEIL.', name + ': Störung an einem Bauteil, Laufschrift: ' + s.fertig.slice(Math.max(0, ti)).join(' | '));
      pruefe(s.banner && s.banner[1] === 'Das Bordsystem meldet eine Störung an diesem Bauteil.' && s.banner[2] === 'rot' && !s.neben, name + ': Störung an einem Bauteil, Banner: ' + JSON.stringify(s.banner) + ', keine erfundene Zeile dabei');
      await lauf(30, '!f.beschaeftigt && !TYP79.regie.akt.bannerInfo');
    });
    await teil('tod', async () => { // während des Todesbilds nichts, nach dem Neustart wieder
      a = await lauf(60, 'f.neben.length >= 1');
      await p.evaluate(() => { TYP79.regie.demoZeige('tod'); KP.paket(); }); a = await lauf(9.5);
      pruefe(a.stand.tot && a.erste === null && a.stand.fertig.includes('SIGNAL VERLOREN.'), name + ': Im Todesbild steht keine erfundene Zeile');
      await p.waitForTimeout(3200);   // Leben gilt erst wieder nach drei echten Sekunden
      a = await lauf(60, '!TYP79.regie.totLauf && TYP79.regie.bereit && !f.beschaeftigt');
      pruefe(a.ende !== null && a.erste === null, name + ': Bis das Gerät nach dem Tod wieder eingeschaltet ist (' + a.ende + ' s), steht keine erfundene Zeile');
      a = await lauf(25, 'f.lauf && f.lauf.neben');
      pruefe(a.ende >= 9, name + ': Danach schreibt die Kulisse nach ' + a.ende + ' s wieder');
    });
    if (name === 'quer') await teil('format', async () => { // Anderes Format: Der Block beginnt von vorn und passt
      a = await lauf(240, 'f.neben.length >= 2');
      await p.setViewportSize({ width: 1080, height: 1920 }); await p.waitForTimeout(700);
      a = await lauf(2); s = a.stand;
      pruefe(s.max === 15 && s.breite === HOCHKANT && !s.neben.length && !a.zuBreit.length, name + ': Nach dem Drehen ins Hochformat (' + s.max + ' Zeilen, ' + s.breite + ' Punkte) ist der Block weg, und jede sichtbare Zeile passt' + (a.zuBreit.length ? ': ' + a.zuBreit[0] : ''));
      a = await lauf(240, 'f.neben.length >= 2');
      pruefe(a.ende !== null && !a.zuBreit.length && a.reihenfolge, name + ': Im neuen Format schreibt die Kulisse weiter');
    });
    await p.evaluate(() => { TYP79.regie.setze({ kulisse: true, ruhig: false }); TYP79.DEMO.rakFest = null; });
    await p.waitForTimeout(1500);   // das Profil speichert verzögert
    pruefe(!p.fehler.length, name + ': keine Fehler der Seite' + (p.fehler.length ? ': ' + p.fehler[0] : ''));
    console.log('        ' + name + ': ' + Math.round((Date.now() - t0) / 1000) + ' s');
    await p.context().close();
  }
  await b.close();
  console.log(punkte + ' Punkte, ' + (schlecht ? schlecht + ' FEHLER' : 'alles in Ordnung'));
  process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
