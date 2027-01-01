// ---------------------------------------------------------------- Flugschreiber (gemeinsamer Teil aller Ansichten)
/* Der Flugschreiber hält die letzten Minuten der eigenen Telemetrie fest: je Sekunde einen Messpunkt und dazu eine Liste von
   Ereignissen mit Uhrzeit. Eine Regel für alle Ansichten, hier ohne Fenster und ohne Profil: Das Fenster dazu ist FLUG weiter unten.
   Was er aufzeichnet, ist nur, was das Spiel über das eigene Schiff und die eigene Figur meldet. Er sendet nichts an das Spiel
   und nichts ins Netz. Die Aufzeichnung gehört zu diesem Gerät und dieser Sitzung des Browsers (sessionStorage): Sie übersteht
   das Neuladen der Seite und den Wechsel der Ansicht, endet mit dem Schließen des Browser-Tabs und steht nicht im Profil. Was älter
   ist als die gewählte Dauer (1, 5 oder 10 Minuten), fällt heraus. In der Demo merkt er sich nichts über das Neuladen hinaus.
   Stirbt die Figur, bleibt der Stand bis zum Tod (und drei Sekunden danach) als eigene Aufnahme liegen, bis zum nächsten Tod,
   höchstens eine Stunde.
   Die Ansichten rufen je Datenpaket einmal FLUG.neu(f, demo), nach LEUCHTEN.neu(), REISE.neu() und QWARN.neu(), und je Ereignis des Spiels
   FLUG.ereignis(art, demo). Beides reicht FLUG hierher weiter. Ist die Seite verdeckt, zeichnen die Ansichten nichts, und der
   Datenstrom (STROM in gemeinsam.js) ruft FLUG.verdeckt(f): Die Aufzeichnung läuft weiter (seit 5.21.2). Nur wenn der Browser die
   Seite ganz anhält, bleibt eine Lücke, und so steht sie in der Liste.
   Ein Messpunkt ist eine Liste in der Reihenfolge von FELDER. G-Last und eigenes Feuer sind die Spitze der Sekunde, alles andere
   ist der Stand am Ende der Sekunde. Fehlt ein Wert (zu Fuß, im Menü, vom Spiel nicht gemeldet), steht null.
   Ein Ereignis ist {t, k, a, p}: Zeit (ms seit 1970), Kennung aus TEXT, Gewicht (0 Hinweis, 1 Warnung, 2 Gefahr) und Angaben für
   den Text. Der Text entsteht erst beim Zeigen, in der Sprache der Ansicht.
   Die Regeln für Ereignisse stehen in pruefe(). Leitlinien: Das erste Paket und das erste nach einer Lücke merken nur den Stand,
   denn was sich davor geändert hat, hat keinen Zeitpunkt. Von den Warnleuchten der Anlagen zählen nur Störungen (rot), nicht die
   gelben Hinweise: Die setzt das Spiel oft ohne erkennbaren Grund. Die Radarleuchte gehört nicht zu den Anlagen (seit 5.21.2):
   Sie heißt „Radar erfasst uns“ und steht als eigener Hinweis da, gelb wie rot. Schilde zählen nicht, solange der NAV-Modus oder ein
   abgeschalteter Generator sie ohnehin herunterfährt. Was nur das Ein- und Ausschalten des Schiffs mit sich bringt, zählt
   auch nicht (seit 5.21.1, nach den ersten Aufnahmen vom echten Spiel): Eine Störung muss fünf Sekunden stehen, außer nach
   einem Treffer oder Rumpfschaden, und der Anlauf einer Anlage ist keine (LEUCHTEN, seit 5.22.0), der Wasserstoff gilt nur bei laufendem Schiff, und der Bestand an Gegenmaßnahmen darf sich
   nach dem Einsteigen fünf Sekunden lang setzen. Was flattern kann, hat eine Sperrzeit, und was in Salven kommt (Treffer,
   Rumpfschaden, Täuschkörper), wächst zu einer Zeile zusammen. */
const FLUGSCHREIBER = {
  MERK: 'sccFlug', MAX_E: 400, NACH: 3000, STILLE: 10000, TOD_BLEIBT: 3600000, STEHT: 5000, SCHLAG: 10000, TIEF: 3000, SETZT: 5000, DAUERN: [60, 300, 600],
  FELDER: ['t', 'spd', 'boost', 'g', 'alt', 'hull', 'sh', 'shMin', 'gun', 'wr', 'wn', 'dec', 'noi', 'pw', 'hp', 'sfps', 'ping'],
  ANLAGEN: ['pwr', 'cool', 'thr', 'wpn', 'shld', 'qdrv'], // ohne radr: Die Leuchte meldet kein defektes Radar, siehe LEUCHTEN
  STROM: ['powerplants', 'engines', 'weapons', 'coolers', 'lifeSupport', 'gravityGenerators', 'sensors', 'shieldGenerators', 'shieldEmitters'],
  dauer: 300, m: [], e: [], tod: null, wartet: false, todNeu: false, rev: 0, schiff: '', ort: '',
  fl: null, z: null, faellig: 0, zuletzt: 0, gSp: null, gunSp: null, todZeit: 0, todOffen: 0, geschrieben: 0, paket: null, letztSchiff: null,
  uhr() { return Date.now(); },

  // Die Texte der Ereignisse. p sind die Angaben des Ereignisses.
  TEXT: {
    start: () => T('Aufzeichnung beginnt'),
    luecke: p => Tf('Lücke in der Aufzeichnung: {0} s', p[0]),
    schiff: p => Tf('Im Fahrzeug: {0}', p[0]),
    ohne: p => Tf('Schiffsdaten enden: {0}', p[0]),
    erfasst: () => T('Rakete erfasst uns'),
    anflug: () => T('Rakete im Anflug'),
    radar: p => p[0] > 1 ? Tf('Radar erfasst uns, {0}-mal', p[0]) : T('Radar erfasst uns'),
    ruhe: () => T('Keine Bedrohung'),
    treffer: p => p[0] > 1 ? Tf('Trefferwarnung, {0}-mal', p[0]) : T('Trefferwarnung'),
    nah: () => T('Annäherungswarnung'),
    stoer: p => Tf('Störung: {0}', ({pwr: LX('Energie', 'Power'), cool: T('Kühlung'), thr: T('Triebwerke'), wpn: T('Waffen'), shld: T('Schildgeneratoren'), qdrv: T('Quantum-Antrieb'), radr: T('Radar')})[p[0]] || p[0]),
    modus: p => Tf('Flugmodus {0}', ({NAVIGATION: 'NAV', SCM: 'SCM', STEALTH: 'STEALTH'})[p[0]] || p[0]),
    sprung: p => p[0] ? Tf('Quantensprung nach {0}', p[0]) : T('Quantensprung begonnen'),
    sprungEnde: () => T('Quantensprung beendet'),
    sprungAb: () => T('Quantensprung abgebrochen'),
    tunnel: () => T('Einflug in den Sprungtunnel'),
    system: p => p[2] === undefined ? Tf('Sternsystem gewechselt: {0}', (p[0] ? p[0] + ' → ' : '') + p[1]) : Tf('Sternsystem gewechselt: {0}, {1} im Tunnel', (p[0] ? p[0] + ' → ' : '') + p[1], REISE.zeit(p[2])),
    tunnelAb: p => p[1] === undefined ? T('Durchflug gescheitert') : Tf('Durchflug gescheitert nach {0}', REISE.zeit(p[1])),
    gelandet: () => T('Gelandet'),
    abgehoben: () => T('Abgehoben'),
    kwAus: () => T('Kraftwerk aus'),
    kwAn: () => T('Kraftwerk ein'),
    trAus: () => T('Triebwerke aus'),
    trAn: () => T('Triebwerke ein'),
    sh30: p => T(({v: 'Schild vorn unter 30 %', h: 'Schild hinten unter 30 %', l: 'Schild links unter 30 %', r: 'Schild rechts unter 30 %', a: 'Alle Schilde unter 30 %'})[p[0]] || 'Schild unter 30 %'),
    sh0: p => T(({v: 'Schild vorn zusammengebrochen', h: 'Schild hinten zusammengebrochen', l: 'Schild links zusammengebrochen', r: 'Schild rechts zusammengebrochen', a: 'Alle Schilde zusammengebrochen'})[p[0]] || 'Schild zusammengebrochen'),
    rumpf: p => Tf('Rumpftreffer: −{0} %, Rumpf bei {1} %', FLUGSCHREIBER.komma(p[0]), p[1]),
    rep: p => Tf('Rumpf repariert: +{0} %, Rumpf bei {1} %', FLUGSCHREIBER.komma(p[0]), p[1]),
    waffen: p => Tf('Waffen: {0} von {1} nicht bereit', p[0], p[1]),
    waffenOk: () => T('Alle Waffen bereit'),
    decoy: p => Tf('Decoys ausgeworfen: {0}, noch {1} an Bord', p[0], p[1]),
    noise: p => Tf('Noise gesetzt: {0}, noch {1} an Bord', p[0], p[1]),
    cmVoll: () => T('Gegenmaßnahmen aufgefüllt'),
    h2: () => T('Wasserstoff unter 20 %'),
    qf: () => T('Quantentreibstoff unter 15 %'),
    verletzt: p => Tf('Verletzt: Gesundheit bei {0} %', p[0]),
    o2: p => Tf('Blutsauerstoff bei {0} %', p[0]),
    sfps: () => T('Server-FPS unter 8'),
    ping: () => T('Ping über 250 ms'),
    tot: () => T('Gestorben'),
    kampfunf: () => T('Kampfunfähig'),
    spawn: () => T('Im Universum erschienen'),
    respawn: () => T('Neu erschienen'),
    sitz: () => T('Platz genommen'),
    sitzWeg: () => T('Sitz verlassen')
  },
  SPIEL: {ACTOR_SPAWN: ['spawn', 0], ACTOR_RESPAWN: ['respawn', 0], ACTOR_ENTER_SEAT: ['sitz', 0], ACTOR_LEAVE_SEAT: ['sitzWeg', 0], ACTOR_DOWNED: ['kampfunf', 2]},
  text(e) { const f = this.TEXT[e.k]; return f ? f(e.p || []) : e.k; },
  komma(x) { return typeof x === 'number' ? x.toLocaleString(LOC, {maximumFractionDigits: 1}) : String(x == null ? '' : x); },
  r(x, n) { return x === null ? null : Math.round(x * n) / n; },

  // Der größere Ausschlag von beiden (G-Last zählt nach dem Betrag)
  spitze(alt, neu) { return neu !== null && (alt === null || Math.abs(neu) > Math.abs(alt)) ? neu : alt; },
  // Ein Messpunkt in der Reihenfolge von FELDER: der Stand L zur Zeit t, G-Last und eigenes Feuer als Spitzen g und gun
  zeile(L, t, g, gun) {
    const r = this.r;
    return [t, r(L.spd, 10), r(L.boost, 1), r(g, 100), r(L.alt, 1), r(L.hull, 10), r(L.sh, 10), r(L.shMin, 10), r(gun, 1), L.wr, L.wn, L.dec, L.noi, L.pw, r(L.hp, 1), r(L.sfps, 10), r(L.ping, 1)];
  },

  // Vor jedem Zugriff: Wechselt die Ansicht zwischen Demo und Spiel, beginnt die Aufzeichnung neu. Der echte Stand bleibt im
  // Sitzungsspeicher liegen und kommt wieder, wenn die Demo endet.
  bereit(fluechtig, jetzt) {
    if (this.fl === fluechtig) return;
    if (this.fl === false) this.sichere(jetzt);
    this.m = []; this.e = []; this.tod = null; this.wartet = false; this.todNeu = false; this.z = null; this.faellig = 0; this.zuletzt = 0; this.gSp = null; this.gunSp = null;
    this.todZeit = 0; this.todOffen = 0; this.paket = null; this.letztSchiff = null; this.schiff = ''; this.ort = ''; this.rev++;
    this.fl = fluechtig;
    if (!fluechtig) this.lade(jetzt);
  },

  // Was ein Datenpaket für den Flugschreiber hergibt
  lies(f) {
    const zahl = v => typeof v === 'number' && isFinite(v) ? v : null, ant = v => zahl(v) === null ? null : Math.max(0, Math.min(1, v)) * 100;
    const mass = g => g && zahl(g.current) !== null ? (zahl(g.max) !== null && g.max > 0 ? Math.max(0, Math.min(100, g.current / g.max * 100)) : g.current) : null;
    const v = f.vehicle && f.vehicle.state || null, flug = v && v.flight || null, ins = flug && flug.instruments || null, akt = f.actor || null, vit = akt && akt.vitals || null, dbg = f.game && f.game.debug || null, wp = f.weapons || null;
    const L = {kl: '', schiff: '', ort: '', spd: null, boost: null, g: null, alt: null, hull: null, sh: null, shMin: null, fl: [], gun: null, wr: null, wn: null, dec: null, noi: null, pw: null, kw: null, tr: null, sg: null,
      hp: mass(vit && vit.health), o2: mass(vit && vit.oxygen), sfps: null, ping: null, misl: 0, radar: false, hit: false, prox: false, stoer: {}, mm: '', qt: '', ziel: '', land: null, h2: null, qf: null};
    const h = akt && akt.state && akt.state.location && akt.state.location.hierarchy;
    if (Array.isArray(h)) L.ort = h.map(x => String(x && (x.displayName || x.id) || '')).filter(Boolean).slice(-2).reverse().join(', ').slice(0, 160);
    if (dbg) { const s = dbg.server && zahl(dbg.server.fps), p = dbg.network && zahl(dbg.network.pingMs); L.sfps = s > 0 ? s : null; L.ping = p > 0 ? p : null; }
    if (!v) return L;
    L.kl = String(v.className || v.name || '?'); L.schiff = String(v.name || v.className || '').slice(0, 120);
    const q = v.quantumTravel || null;
    L.mm = v.masterMode ? String(v.masterMode.mode || '').replace(/^VEHICLE_MASTER_MODE_/, '').replace(/^UNSPECIFIED$/, '') : '';
    L.qt = q ? String(q.state || '').replace(/^QUANTUM_TRAVEL_STATE_/, '') : ''; L.ziel = q && q.destination ? String(q.destination.displayName || q.destination.id || '').slice(0, 120) : '';
    if (ins) {
      // Tempo: Im Quantensprung sprengte es jede Kurve, dort bleibt die Kurve leer. Höhe: Im freien Raum meldet das Spiel teils riesige Zahlen statt „kein Wert“.
      const s = zahl(ins.speed), a = zahl(ins.altitude), ra = zahl(ins.radarAltitude);
      L.spd = s === null || L.qt === 'TRAVELING' || Math.abs(s) > 5000 ? null : s;
      L.alt = a !== null && Math.abs(a) < 1e6 ? a : ra !== null && ra > 0 && ra < 1e6 ? ra : null;
      L.g = ins.gMeter ? zahl(ins.gMeter.current) : null; if (typeof REISE === 'object') L.g = REISE.g(L.g); // im Sprungtunnel meldet das Spiel bis zu 204 G, die niemand spürt
      L.boost = ins.boost ? ant(ins.boost.reserves) : null;
      L.h2 = ant(ins.hydrogenFuel); L.qf = ant(ins.quantumFuel);
    }
    L.land = flug && flug.state && typeof flug.state.isLanded === 'boolean' ? flug.state.isLanded : null;
    L.hull = ant(v.health);
    const sh = v.shields || null;
    if (sh) {
      const fa = Array.isArray(sh.faces) ? sh.faces : [], n = fa.length >= 4 ? 4 : fa.length >= 2 ? 2 : 1;
      L.sh = ant(sh.level); L.fl = n === 1 ? [ant(fa.length ? fa[0] : sh.level)] : fa.slice(0, n).map(ant);
      const da = L.fl.filter(x => x !== null); L.shMin = n > 1 && da.length ? Math.min.apply(null, da) : null;
    }
    const pw = v.power || null;
    if (pw) { L.pw = this.STROM.filter(k => pw[k] === true).length; L.kw = typeof pw.powerplants === 'boolean' ? pw.powerplants : null; L.tr = typeof pw.engines === 'boolean' ? pw.engines : null; L.sg = typeof pw.shieldGenerators === 'boolean' ? pw.shieldGenerators : null; }
    const an = (typeof LEUCHTEN === 'object' ? LEUCHTEN.meld(v) : v.annunciators) || {}, st = k => String(an[k] || '');
    L.misl = /MAJOR/.test(st('misl')) ? 2 : /MINOR/.test(st('misl')) ? 1 : 0; L.radar = /MINOR|MAJOR/.test(st('radr')); L.hit = /MINOR|MAJOR/.test(st('hit')); L.prox = /MAJOR/.test(st('prox'));
    for (const k of this.ANLAGEN) L.stoer[k] = /MAJOR/.test(st(k));
    if (wp && Array.isArray(wp.weapons) && wp.weapons.length) { L.wn = wp.weapons.length; L.wr = wp.weapons.filter(w => w && w.readyToFire).length; }
    if (wp) { const cm = typeof ABWEHR === 'object' ? ABWEHR.bestand(wp) : {}; L.dec = zahl(cm.d); L.noi = zahl(cm.n); }
    const gf = f.forceFeedback ? zahl(f.forceFeedback.gunfire) : null; L.gun = gf === null ? null : Math.max(0, Math.min(1, gf)) * 100;
    return L;
  },

  // Läuft das Schiff? Mit abgeschaltetem Kraftwerk oder Triebwerk meldet das Spiel fast leeren Wasserstoff, gleich was im Tank ist.
  laeuft(L) { return L.kw !== false && L.tr !== false; },
  // Der Stand, gegen den das nächste Paket geprüft wird. rot: seit wann eine Störung steht, die noch nicht in der Liste ist.
  // schlag: der letzte Treffer oder Rumpfverlust. h2: 0 scharf, 1 gemeldet (wieder scharf ab 25 %), 2 Schiff war aus (scharf,
  // sobald der Wert bei laufendem Schiff wieder über 20 % stand). h2T: seit wann der Wert unten ist. cmBis: bis dahin setzt sich der Bestand.
  merke(L, jetzt) {
    return {kl: L.kl, schiff: L.schiff, misl: L.misl, mislRuhe: 0, radar: L.radar, hit: L.hit, prox: L.prox, stoer: L.stoer, rot: {}, schlag: 0, mm: L.mm, qt: L.qt, ab: typeof QWARN === 'object' ? QWARN.abZahl || 0 : 0, reise: typeof REISE === 'object' ? REISE.zahl : 0, land: L.land, kw: L.kw, tr: L.tr,
      sf: L.fl.map(x => ({a: x !== null && x >= 50, b: x !== null && x >= 10})), hull: L.hull, minus: 0, minusT: 0, plus: 0, plusT: 0, wLog: L.wn === null ? null : L.mm === 'NAVIGATION' ? 0 : L.wn - L.wr, wKand: L.wn === null || L.mm === 'NAVIGATION' ? null : L.wn - L.wr, wSeit: jetzt,
      dec: L.dec, noi: L.noi, cmBis: 0, h2: !this.laeuft(L) ? 2 : L.h2 !== null && L.h2 <= 20 ? 1 : 0, h2T: 0, qf: L.qf !== null && L.qf <= 15, hp: L.hp, hpMinus: 0, hpT: 0, o2: L.o2 !== null && L.o2 <= 30, sfps: L.sfps !== null && L.sfps < 8, ping: L.ping !== null && L.ping > 250, sperre: {}};
  },
  // Sperrzeit: wahr höchstens einmal je ms
  darf(Z, k, ms, t) { const v = Z.sperre[k]; if (v !== undefined && t >= v && t - v < ms) return false; Z.sperre[k] = t; return true; },
  // Ein Ereignis eintragen. Mit fass wächst die letzte Zeile derselben Art, wenn ihre letzte Ergänzung höchstens fass ms her ist
  // und sie höchstens lang ms alt: wie(alt, neu) macht aus beiden Angaben eine. Ein t in der Vergangenheit kommt an seinen
  // Platz: Die Liste bleibt nach der Zeit sortiert.
  melde(k, a, p, t, fass, lang, wie) {
    const E = this.e;
    if (fass) for (let i = E.length - 1; i >= 0 && i >= E.length - 12; i--) {
      const x = E[i];
      if (x.k !== k) continue;
      if (t - (x.u || x.t) <= fass && t - x.t <= lang) { x.p = wie(x.p || [], p); x.u = t; if (a > x.a) x.a = a; this.rev++; return x; }
      break;
    }
    const x = {t, k, a};
    if (p) x.p = p;
    let i = E.length; while (i > 0 && E[i - 1].t > t) i--;
    E.splice(i, 0, x);
    if (E.length > this.MAX_E) E.splice(0, E.length - this.MAX_E);
    this.rev++;
    return x;
  },

  // Die Regeln: Stand L des neuen Pakets gegen den gemerkten Stand Z
  pruefe(L, Z, jetzt) {
    if (L.kl !== Z.kl) {
      // Fahrzeug betreten, verlassen oder gewechselt: Alles am Fahrzeug beginnt neu, Figur und Server laufen weiter
      if (Z.kl) this.melde('ohne', 0, [Z.schiff], jetzt);
      if (L.kl) this.melde('schiff', 0, [L.schiff], jetzt);
      Z = this.z = Object.assign(this.merke(L, jetzt), {hp: Z.hp, hpMinus: Z.hpMinus, hpT: Z.hpT, o2: Z.o2, sfps: Z.sfps, ping: Z.ping, sperre: Z.sperre, reise: Z.reise, cmBis: jetzt + this.SETZT});
    }
    else if (L.kl) {
      // Raketenwarnung: Anstieg sofort, Entwarnung erst nach anderthalb Sekunden Ruhe
      if (L.misl > Z.misl) { this.melde(L.misl === 2 ? 'anflug' : 'erfasst', L.misl, null, jetzt); Z.misl = L.misl; Z.mislRuhe = 0; }
      else if (L.misl < Z.misl) { if (!Z.mislRuhe) Z.mislRuhe = jetzt; else if (jetzt - Z.mislRuhe >= 1500) { this.melde(L.misl ? 'erfasst' : 'ruhe', L.misl, null, jetzt); Z.misl = L.misl; Z.mislRuhe = 0; } }
      else Z.mislRuhe = 0;
      // Ein fremdes Radar erfasst uns: eine Zeile mit Zähler, solange zwischen zwei Malen höchstens zwanzig Sekunden liegen
      if (L.radar && !Z.radar) this.melde('radar', 0, [1], jetzt, 20000, 120000, a => [(a[0] || 1) + 1]);
      Z.radar = L.radar;
      // Trefferleuchte: jede Salve eine Zeile mit Zähler. Annäherung nur als Störung.
      if (L.hit && !Z.hit) this.melde('treffer', 1, [1], jetzt, 5000, 60000, a => [(a[0] || 1) + 1]);
      Z.hit = L.hit;
      if (L.prox && !Z.prox && this.darf(Z, 'nah', 8000, jetzt)) this.melde('nah', 1, null, jetzt);
      Z.prox = L.prox;
      // Störungen: Beim Hochfahren, beim Umschalten der Energie und beim Wechsel des Flugmodus leuchten Anlagen kurz rot. Darum
      // zählt eine Störung erst, wenn sie fünf Sekunden steht, dann mit der Uhrzeit ihres Beginns. Nach einem Treffer oder
      // Rumpfverlust in den letzten zehn Sekunden zählt sie sofort.
      if (L.hit || (L.hull !== null && Z.hull !== null && L.hull < Z.hull)) Z.schlag = jetzt;
      const getroffen = Z.schlag > 0 && jetzt - Z.schlag < this.SCHLAG;
      for (const k of this.ANLAGEN) {
        if (!L.stoer[k]) Z.rot[k] = 0; else if (!Z.stoer[k]) Z.rot[k] = jetzt;
        if (Z.rot[k] && (getroffen || jetzt - Z.rot[k] >= this.STEHT)) { if (this.darf(Z, 's' + k, 20000, jetzt)) this.melde('stoer', 2, [k], Z.rot[k]); Z.rot[k] = 0; }
      }
      Z.stoer = L.stoer;
      // Flugmodus und Quantensprung. Ob ein Sprung abgebrochen wurde, hat QWARN in diesem Paket schon entschieden.
      if (L.mm && Z.mm && L.mm !== Z.mm) this.melde('modus', 0, [L.mm], jetzt);
      if (L.mm) Z.mm = L.mm;
      const ab = typeof QWARN === 'object' ? QWARN.abZahl || 0 : 0;
      if (L.qt !== Z.qt) {
        if (L.qt === 'TRAVELING') this.melde('sprung', 0, [L.ziel], jetzt);
        else if (Z.qt === 'TRAVELING') this.melde(ab !== Z.ab ? 'sprungAb' : 'sprungEnde', ab !== Z.ab ? 2 : 0, null, jetzt);
        Z.qt = L.qt;
      }
      Z.ab = ab;
      if (L.land !== null && Z.land !== null && L.land !== Z.land) { if (this.darf(Z, 'land', 3000, jetzt)) { this.melde(L.land ? 'gelandet' : 'abgehoben', 0, null, jetzt); Z.land = L.land; } }
      else if (L.land !== null) Z.land = L.land;
      // Kraftwerk und Triebwerke. Waffen und Schilde schaltet schon der Flugmodus, die zählen hier nicht.
      if (L.kw !== null && Z.kw !== null && L.kw !== Z.kw) { if (this.darf(Z, 'kw', 2000, jetzt)) { this.melde(L.kw ? 'kwAn' : 'kwAus', L.kw ? 0 : 2, null, jetzt); Z.kw = L.kw; } }
      else if (L.kw !== null) Z.kw = L.kw;
      if (L.tr !== null && Z.tr !== null && L.tr !== Z.tr) { if (this.darf(Z, 'tr', 2000, jetzt)) { this.melde(L.tr ? 'trAn' : 'trAus', L.tr ? 0 : 1, null, jetzt); Z.tr = L.tr; } }
      else if (L.tr !== null) Z.tr = L.tr;
      // Schildflächen: scharf ab 50 % (für „unter 30 %“) und ab 10 % (für „zusammengebrochen“). Im NAV-Modus und ohne Generator ruht die Regel.
      const n = L.fl.length;
      if (Z.sf.length !== n) Z.sf = L.fl.map(x => ({a: x !== null && x >= 50, b: x !== null && x >= 10}));
      else {
        const ruht = L.mm === 'NAVIGATION' || L.sg === false, u30 = [], u0 = [], name = i => n === 1 ? 'e' : 'vhlr'.charAt(i);
        L.fl.forEach((x, i) => {
          const s = Z.sf[i];
          if (x === null) return;
          if (ruht) { s.a = false; s.b = false; return; }
          if (x >= 50) s.a = true; else if (x < 30 && s.a) { s.a = false; u30.push(i); }
          if (x >= 10) s.b = true; else if (x <= 0.5 && s.b) { s.b = false; u0.push(i); }
        });
        const rest = u30.filter(i => u0.indexOf(i) < 0); // wer im selben Paket zusammenbricht, braucht „unter 30 %“ nicht mehr
        if (n > 1 && u0.length === n) this.melde('sh0', 2, ['a'], jetzt); else for (const i of u0) this.melde('sh0', 2, [name(i)], jetzt);
        if (n > 1 && rest.length === n) this.melde('sh30', 1, ['a'], jetzt); else for (const i of rest) this.melde('sh30', 1, [name(i)], jetzt);
      }
      // Rumpf: Verluste sammeln, ab einem Prozentpunkt eine Zeile. Folgen weitere binnen zwei Sekunden, wächst sie (höchstens zehn Sekunden lang).
      if (L.hull !== null && Z.hull !== null) {
        const d = L.hull - Z.hull;
        if (d < 0) { Z.minus -= d; Z.minusT = jetzt; Z.plus = 0; } else if (d > 0) { Z.plus += d; Z.plusT = jetzt; }
        if (Z.minus >= 1) { this.melde('rumpf', L.hull < 30 ? 2 : 1, [this.r(Z.minus, 10), Math.round(L.hull)], jetzt, 2000, 10000, (a, b) => [this.r((a[0] || 0) + b[0], 10), b[1]]); Z.minus = 0; }
        else if (Z.minus > 0 && jetzt - Z.minusT > 10000) Z.minus = 0;
        if (Z.plus >= 5) { this.melde('rep', 0, [this.r(Z.plus, 10), Math.round(L.hull)], jetzt, 30000, 300000, (a, b) => [this.r((a[0] || 0) + b[0], 10), b[1]]); Z.plus = 0; }
        else if (Z.plus > 0 && jetzt - Z.plusT > 30000) Z.plus = 0;
      }
      if (L.hull !== null) Z.hull = L.hull;
      // Waffen: Die Zahl der nicht bereiten muss anderthalb Sekunden stehen, und höchstens alle vier Sekunden gibt es eine Zeile.
      // Im NAV-Modus ruht die Regel (seit 5.22.0): Dort meldet das Spiel sie als nicht bereit, ohne dass etwas fehlt.
      if (L.wn === null) { Z.wLog = null; Z.wKand = null; }
      else if (L.mm === 'NAVIGATION') { if (Z.wLog === null) Z.wLog = 0; Z.wKand = null; }
      else {
        const nb = L.wn - L.wr;
        if (Z.wLog === null) { Z.wLog = nb; Z.wKand = nb; Z.wSeit = jetzt; }
        else if (nb !== Z.wKand) { Z.wKand = nb; Z.wSeit = jetzt; }
        else if (nb !== Z.wLog && jetzt - Z.wSeit >= 1500 && this.darf(Z, 'waffen', 4000, jetzt)) { if (nb > 0) this.melde('waffen', 1, [nb, L.wn], jetzt); else this.melde('waffenOk', 0, null, jetzt); Z.wLog = nb; }
      }
      // Gegenmaßnahmen: Würfe binnen zweieinhalb Sekunden sind eine Zeile. Gleich nach dem Einsteigen zählt das Spiel den Bestand
      // erst hoch: Als Anfang gilt, was fünf Sekunden danach an Bord ist.
      let voll = false;
      if (L.dec !== null && Z.dec !== null && L.dec !== Z.dec) { if (L.dec < Z.dec) this.melde('decoy', 0, [Z.dec - L.dec, L.dec], jetzt, 2500, 15000, (a, b) => [(a[0] || 0) + b[0], b[1]]); else voll = true; }
      if (L.noi !== null && Z.noi !== null && L.noi !== Z.noi) { if (L.noi < Z.noi) this.melde('noise', 0, [Z.noi - L.noi, L.noi], jetzt, 2500, 15000, (a, b) => [(a[0] || 0) + b[0], b[1]]); else voll = true; }
      if (voll && jetzt >= Z.cmBis && this.darf(Z, 'cm', 10000, jetzt)) this.melde('cmVoll', 0, null, jetzt);
      Z.dec = L.dec; Z.noi = L.noi;
      // Treibstoff: einmal beim Unterschreiten, wieder scharf fünf Punkte darüber. Der Wasserstoff zählt nur bei laufendem Schiff
      // und wenn er drei Sekunden unten bleibt: Beim Abschalten fällt der Wert, bevor das Spiel die Triebwerke als aus meldet.
      if (!this.laeuft(L)) { Z.h2T = 0; if (!Z.h2) Z.h2 = 2; }
      else if (L.h2 !== null) {
        if (L.h2 > 20) { Z.h2T = 0; if (Z.h2 === 2 || L.h2 >= 25) Z.h2 = 0; }
        else if (!Z.h2) { if (!Z.h2T) Z.h2T = jetzt; else if (jetzt - Z.h2T >= this.TIEF) { Z.h2 = 1; this.melde('h2', 1, null, Z.h2T); } }
      }
      if (L.qf !== null) { if (L.qf <= 15) { if (!Z.qf) { Z.qf = true; this.melde('qf', 1, null, jetzt); } } else if (L.qf >= 20) Z.qf = false; }
    }
    // Sprungtunnel und Sternsystem: Was REISE in diesem Paket erkannt hat, mit der Zeit, zu der es war. Auch ohne Schiffsdaten.
    if (typeof REISE === 'object' && REISE.zahl !== Z.reise) {
      const x = REISE.letzt, t = jetzt - Math.min(60000, Math.round(x.alter)), d = x.dauer === null ? [] : [Math.round(x.dauer)]; Z.reise = REISE.zahl;
      if (x.art === 'ein') this.melde('tunnel', 0, null, t); else if (x.art === 'an') this.melde('system', 0, [x.von, x.nach].concat(d), t); else this.melde('tunnelAb', 1, [x.von].concat(d), t);
    }
    // Figur: Verletzungen ab fünf Punkten Verlust. Fällt die Gesundheit auf null, gilt das wie das Todesereignis des Spiels.
    if (L.hp !== null && Z.hp !== null) {
      const d = L.hp - Z.hp;
      if (d < 0) { Z.hpMinus -= d; Z.hpT = jetzt; }
      if (L.hp <= 0 && Z.hp > 0) { Z.hpMinus = 0; this.stirb(jetzt); }
      else if (Z.hpMinus >= 5) { this.melde('verletzt', L.hp < 30 ? 2 : 1, [Math.round(L.hp)], jetzt, 2000, 10000, (a, b) => b); Z.hpMinus = 0; }
      else if (Z.hpMinus > 0 && jetzt - Z.hpT > 10000) Z.hpMinus = 0;
    }
    if (L.hp !== null) Z.hp = L.hp;
    if (L.o2 !== null) { if (L.o2 <= 30) { if (!Z.o2) { Z.o2 = true; this.melde('o2', 2, [Math.round(L.o2)], jetzt); } } else if (L.o2 >= 50) Z.o2 = false; }
    // Server und Netz
    if (L.sfps !== null) { if (L.sfps < 8) { if (!Z.sfps && this.darf(Z, 'sfps', 30000, jetzt)) { Z.sfps = true; this.melde('sfps', 1, null, jetzt); } } else if (L.sfps >= 15) Z.sfps = false; }
    if (L.ping !== null) { if (L.ping > 250) { if (!Z.ping && this.darf(Z, 'ping', 30000, jetzt)) { Z.ping = true; this.melde('ping', 1, null, jetzt); } } else if (L.ping < 150) Z.ping = false; }
  },

  // Ein Datenpaket. fluechtig: Demo-Daten, sie bleiben nicht im Sitzungsspeicher.
  neu(f, fluechtig) {
    const jetzt = this.uhr();
    this.bereit(!!fluechtig, jetzt);
    if (!f || /(FRONT_END|LOADING)$/.test(String(f.game && f.game.state || ''))) { this.reife(jetzt); return; } // Menü und Ladebild: wie keine Daten
    const L = this.lies(f), stille = this.zuletzt ? jetzt - this.zuletzt : 0;
    this.paket = {t: jetzt, L};
    if (stille < -5000) { this.m = []; this.e = []; this.z = null; } // die Uhr des Geräts wurde zurückgestellt: Die alten Zeiten gelten nicht mehr
    if (!this.z || stille > this.STILLE) {
      const letzter = this.m.length ? this.m[this.m.length - 1][0] : 0, luecke = this.z ? stille : letzter ? jetzt - letzter : 0;
      if (luecke > this.STILLE) this.melde('luecke', 1, [Math.round(luecke / 1000)], jetzt);
      else if (!this.m.length && !this.e.length) this.melde('start', 0, null, jetzt);
      // Der erste Messpunkt kommt sofort. Nur wenn der letzte keine Sekunde alt ist (die Seite wurde neu geladen oder die Ansicht
      // gewechselt), wartet er dessen Sekunde ab: Es bleibt bei einem Messpunkt je Sekunde.
      this.z = this.merke(L, jetzt); this.gSp = null; this.gunSp = null; this.faellig = letzter && jetzt >= letzter && jetzt - letzter < 1000 ? letzter + 1000 : 0;
    }
    else this.pruefe(L, this.z, jetzt);
    this.zuletzt = jetzt; this.schiff = L.schiff; this.ort = L.ort;
    if (L.kl) this.letztSchiff = {n: L.schiff, t: jetzt, L};
    this.gSp = this.spitze(this.gSp, L.g); this.gunSp = this.spitze(this.gunSp, L.gun);
    if (jetzt >= this.faellig) {
      this.faellig = jetzt - this.faellig < 1000 ? this.faellig + 1000 : jetzt + 1000;
      this.m.push(this.zeile(L, jetzt, this.gSp, this.gunSp));
      this.gSp = null; this.gunSp = null; this.rev++;
      this.kuerze(jetzt);
      if (jetzt - this.geschrieben >= 15000) this.sichere(jetzt);
    }
    this.reife(jetzt);
  },
  // Ein Ereignis des Spiels (ACTOR_DEAD, ACTOR_SPAWN …)
  ereignis(art, fluechtig) {
    const jetzt = this.uhr(), s = this.SPIEL[art];
    this.bereit(!!fluechtig, jetzt);
    if (art === 'ACTOR_DEAD') this.stirb(jetzt);
    else if (s) this.melde(s[0], s[1], null, jetzt);
  },
  // Tod: Ereignis des Spiels und Gesundheit null melden denselben Tod, darum zählt binnen 15 Sekunden nur der erste.
  // Der Stand bis hierher ist sofort die Aufnahme „bis zum Tod“, die Sekunden danach kommen in reife() dazu.
  stirb(jetzt) {
    if (this.todZeit && jetzt >= this.todZeit && jetzt - this.todZeit < 15000) return;
    this.todZeit = jetzt; this.todOffen = jetzt;
    this.melde('tot', 2, null, jetzt);
    const ab = jetzt - this.dauer * 1000, s = this.letztSchiff;
    // Schiff und Ort vom Augenblick des Todes. War das Schiff in den zehn Sekunden davor schon verloren, zählt es noch.
    this.tod = {t: jetzt, dauer: this.dauer, schiff: this.z && this.z.kl ? this.z.schiff : s && jetzt - s.t < 10000 && jetzt >= s.t ? s.n : '', ort: this.ort,
      m: this.m.filter(p => p[0] >= ab && p[0] < jetzt).map(p => p.slice()), e: this.e.filter(x => x.t >= ab && x.t < jetzt).map(x => Object.assign({}, x)), w: this.todwerte(jetzt)};
    this.wartet = true; this.todNeu = true; this.rev++;
    this.reife(jetzt);
    this.sichere(jetzt);
  },
  // Der letzte Stand vor dem Tod in der Form eines Messpunkts. Der letzte Messpunkt kann eine Sekunde alt sein, und gerade die
  // entscheidet: Darum zählt das letzte Datenpaket. Waren die Schiffsdaten darin schon weg, gelten die letzten Werte des
  // Schiffs, das die Aufnahme nennt (dieselbe Frist). Vorn steht die Zeit dieses Standes, nicht die des Todes.
  todwerte(jetzt) {
    const P = this.paket, s = this.letztSchiff;
    if (!P) return null;
    const weg = !P.L.kl && !!s && jetzt - s.t < 10000 && jetzt >= s.t, L = weg ? Object.assign({}, s.L, {hp: P.L.hp, sfps: P.L.sfps, ping: P.L.ping}) : P.L;
    return this.zeile(L, weg ? s.t : P.t, this.spitze(this.gSp, L.g), this.spitze(this.gunSp, L.gun));
  },
  // Was seit dem Tod dazukam, an die Aufnahme hängen: Was davor lag, bleibt, wie es beim Tod war (die laufende Aufzeichnung
  // verliert es inzwischen). Drei Sekunden nach dem Tod ist die Aufnahme fertig.
  reife(jetzt) {
    if (!this.todOffen) return;
    const d = this.tod, t = this.todZeit, bis = t + this.NACH;
    if (d) {
      d.m = d.m.filter(p => p[0] < t).concat(this.m.filter(p => p[0] >= t && p[0] <= bis).map(p => p.slice()));
      d.e = d.e.filter(x => x.t < t).concat(this.e.filter(x => x.t >= t && x.t <= bis).map(x => Object.assign({}, x)));
    }
    if (!d || jetzt - this.todOffen >= this.NACH || jetzt < this.todOffen) { this.todOffen = 0; this.rev++; this.sichere(jetzt); }
  },
  // Was älter ist als die Dauer, fällt heraus. Die Aufnahme des letzten Todes bleibt höchstens eine Stunde.
  kuerze(jetzt) {
    const ab = jetzt - this.dauer * 1000, m = this.m, e = this.e;
    let i = 0; while (i < m.length && m[i][0] < ab) i++; if (i) m.splice(0, i);
    i = 0; while (i < e.length && e[i].t < ab) i++; if (i) e.splice(0, i);
    if (this.tod && !this.todOffen && (jetzt - this.tod.t > this.TOD_BLEIBT || jetzt < this.tod.t - 5000)) { this.tod = null; this.wartet = false; this.rev++; }
  },
  // So lange schweigt das Spiel schon (ms): seit dem letzten Datenpaket, vor dem ersten Paket dieser Seite seit dem letzten
  // Messpunkt. 0, solange es nichts gibt, woran sich das messen ließe. Über STILLE weiß niemand, was gerade ist: Dann gilt
  // weder eine Warnung noch eine Entwarnung (dieselbe Frist wie LEUCHTEN.STILL in gemeinsam.js).
  still(jetzt) { const t = this.zuletzt || (this.m.length ? this.m[this.m.length - 1][0] : 0); return t && jetzt > t ? jetzt - t : 0; },
  setzeDauer(s) { s = this.DAUERN.indexOf(+s) >= 0 ? +s : 300; if (s === this.dauer) return; this.dauer = s; this.kuerze(this.uhr()); this.rev++; },
  // Die Aufnahme des letzten Todes wurde angesehen
  gesehen() { if (!this.wartet) return; this.wartet = false; this.rev++; this.sichere(this.uhr()); },
  // Alles löschen, auch im Sitzungsspeicher. Das nächste Paket beginnt eine neue Aufzeichnung.
  leer() {
    this.m = []; this.e = []; this.tod = null; this.wartet = false; this.todNeu = false; this.z = null; this.todOffen = 0; this.todZeit = 0; this.zuletzt = 0; this.faellig = 0; this.paket = null; this.letztSchiff = null; this.rev++;
    if (this.fl === false) try { sessionStorage.removeItem(this.MERK); } catch (e) { /* dann war nichts gespeichert */ }
  },

  // Vor dem ersten Datenpaket: was der Sitzungsspeicher noch hält (nach dem Neuladen der Seite, nach dem Wechsel der Ansicht)
  wach() { if (this.fl === null) this.bereit(false, this.uhr()); },
  // Der Stand für das Fenster. art 'tod': die Aufnahme des letzten Todes (null, wenn es keine gibt), sonst die laufende.
  stand(art) {
    const jetzt = this.uhr();
    this.wach(); this.reife(jetzt); this.kuerze(jetzt);
    if (art === 'tod') { const d = this.tod; return d ? {art: 'tod', von: d.t - d.dauer * 1000, bis: d.t + this.NACH, tod: d.t, dauer: d.dauer, m: d.m, e: d.e, schiff: d.schiff, ort: d.ort, w: d.w} : null; }
    return {art: 'live', von: jetzt - this.dauer * 1000, bis: jetzt, tod: 0, dauer: this.dauer, m: this.m, e: this.e, schiff: this.schiff, ort: this.ort};
  },
  // Eine Spalte der laufenden Aufzeichnung auf n gleich breite Fächer verteilt (für kleine Kurven): {a, min, max, letzt}
  reihe(feld, n) {
    const i = this.FELDER.indexOf(feld), jetzt = this.uhr(), von = jetzt - this.dauer * 1000, a = new Array(n);
    let min = null, max = null, letzt = null;
    for (const p of this.m) {
      const v = p[i], k = Math.ceil((p[0] - von) * n / (this.dauer * 1000)) - 1; // das rechte Fach endet jetzt
      if (v === null || k < 0 || k >= n) continue;
      a[k] = v; letzt = v;
      if (min === null || v < min) min = v;
      if (max === null || v > max) max = v;
    }
    if (this.m.length && this.m[this.m.length - 1][i] === null) letzt = null;
    return {a, min, max, letzt};
  },

  // Sitzungsspeicher: nur echte Daten, nie die der Demo
  sichere(jetzt) {
    if (this.fl !== false) return;
    this.geschrieben = jetzt;
    try { sessionStorage.setItem(this.MERK, JSON.stringify({v: 1, m: this.m, e: this.e, tod: this.tod, wartet: this.wartet, todZeit: this.todZeit})); } catch (e) { /* voll oder gesperrt: Dann lebt die Aufzeichnung nur in dieser Seite */ }
  },
  // Gelesen wird streng: Was nicht genau die erwartete Form hat, bleibt draußen.
  lade(jetzt) {
    let d = null;
    try { d = JSON.parse(sessionStorage.getItem(this.MERK) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || d.v !== 1) return;
    const N = this.FELDER.length, zahl = v => typeof v === 'number' && isFinite(v), wort = (v, n) => typeof v === 'string' && v.length <= n;
    const punkt = p => Array.isArray(p) && p.length === N && zahl(p[0]) && p[0] <= jetzt + 5000 && p.every(v => v === null || zahl(v));
    const erg = x => !!x && typeof x === 'object' && zahl(x.t) && x.t <= jetzt + 5000 && typeof x.k === 'string' && Object.prototype.hasOwnProperty.call(this.TEXT, x.k) && (x.a === 0 || x.a === 1 || x.a === 2)
      && (x.p === undefined || (Array.isArray(x.p) && x.p.length <= 3 && x.p.every(v => zahl(v) || wort(v, 120))));
    const steigt = (a, zeit) => a.every((x, i) => !i || zeit(x) >= zeit(a[i - 1]));
    const punkte = a => Array.isArray(a) && a.length <= 700 && a.every(punkt) && steigt(a, p => p[0]) ? a : null;
    const liste = a => Array.isArray(a) && a.length <= this.MAX_E && a.every(erg) && steigt(a, x => x.t) ? a.map(x => { const y = {t: x.t, k: x.k, a: x.a}; if (x.p) y.p = x.p.slice(); return y; }) : null;
    const m = punkte(d.m), e = liste(d.e);
    if (m && e) { this.m = m; this.e = e; }
    const t = d.tod;
    if (t && typeof t === 'object' && zahl(t.t) && t.t <= jetzt + 5000 && this.DAUERN.indexOf(t.dauer) >= 0 && wort(t.schiff, 120) && wort(t.ort, 160)) {
      const tm = punkte(t.m), te = liste(t.e);
      if (tm && te) { this.tod = {t: t.t, dauer: t.dauer, schiff: t.schiff, ort: t.ort, m: tm, e: te, w: punkt(t.w) && t.w[0] <= t.t ? t.w : null}; this.wartet = d.wartet === true; this.todZeit = zahl(d.todZeit) ? d.todZeit : t.t; }
    }
    this.kuerze(jetzt); this.rev++;
  }
};

// ---------------------------------------------------------------- Fenster des Flugschreibers
/* FLUG schließt den Flugschreiber an die Ansichten an und zeigt ihn als Fenster über der Ansicht: links die Ereignisse mit
   Uhrzeit, rechts die Kurven über derselben Zeitachse. Ein Baustein für alle Ansichten, wie AFK und OPT. Das Gerüst bringt er
   mit, das Aussehen bestimmt das Stylesheet der Ansicht (Farben über --f-bg, --f-fg, --f-ak, --f-dm, --f-ln, --f-rt, --f-ge).
   Die Ansicht meldet sich mit FLUG.start({verzug, knopf, selbst}) an: verzug() nennt die Dauer ihrer Todesszene in ms,
   knopf(wartet) setzt die Markierung an ihrem Knopf, solange eine Aufnahme „bis zum Tod“ noch nicht angesehen wurde, und
   selbst() sagt, ob sich das Fenster in dieser Seite von selbst einblenden darf (fehlt es: ja). Je Datenpaket ruft sie
   FLUG.neu(f, demo), je Ereignis des Spiels FLUG.ereignis(art, demo), ihr Knopf ruft FLUG.um().
   Nach dem Tod blendet sich das Fenster von selbst ein, wenn der Schalter an ist (ab Werk an), und zwar erst nach der
   Todesszene. Sind dann die Optionen oder ein anderes Fenster offen, bleibt es bei der Markierung am Knopf. Ein so
   geöffnetes Fenster, das niemand angefasst hat, schließt sich wieder, sobald die Figur nach dem Tod zu Fuß war und wieder in
   einem Fahrzeug sitzt. Das Fenster zeigt nur an: Es sendet nichts an das Spiel.
   Einstellungen je Profil unter PROF.d.flugschreiber: dauer (60, 300, 600 Sekunden) und tod (einblenden).
   Speichern legt die gezeigte Aufzeichnung über den Download des Browsers auf dieses Gerät: als Bericht (eine HTML-Datei ohne
   Skripte, mit Kurven, Ereignissen und allen Messwerten) oder als Bild (PNG). Öffnen lässt sich eine gespeicherte Datei hier
   nicht wieder: Die Anzeige zeigt nur, was das Spiel gerade über den eigenen Spieler meldet. */
const FLUG = (() => {
  const R = FLUGSCHREIBER;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const roh = PROF.d.flugschreiber && typeof PROF.d.flugschreiber === 'object' ? PROF.d.flugschreiber : {};
  const c = PROF.d.flugschreiber = {dauer: R.DAUERN.indexOf(+roh.dauer) >= 0 ? +roh.dauer : 300, tod: roh.tod !== false};
  R.dauer = c.dauer;
  const I = {}; R.FELDER.forEach((k, i) => { I[k] = i; });
  const PROZ = LANG === 'en' ? '%' : ' %';
  const zahl = (v, d) => v.toLocaleString(LOC, {minimumFractionDigits: d || 0, maximumFractionDigits: d || 0});
  // Die Kurven von oben nach unten. fest: feste Skala, min: kleinste Obergrenze, zwei: zweite, gestrichelte Linie,
  // bis: Feld, das nur die Skala bestimmt, stufe: Zählwert (Treppe statt Linie), w: Wert als Text
  const REIHEN = [
    {k: 'spd', n: 'Tempo', min: 100, w: p => zahl(p[I.spd], 0) + ' m/s'},
    {k: 'boost', n: 'Boost', fest: [0, 100], w: p => zahl(p[I.boost], 0) + PROZ},
    {k: 'g', n: 'G-Last', min: 2, w: p => zahl(p[I.g], 1) + ' G'},
    {k: 'alt', n: 'Höhe', min: 100, w: p => Math.abs(p[I.alt]) >= 10000 ? zahl(p[I.alt] / 1000, 1) + ' km' : zahl(p[I.alt], 0) + ' m'},
    {k: 'hull', n: 'Rumpf', fest: [0, 100], w: p => zahl(p[I.hull], 0) + PROZ},
    {k: 'sh', n: 'Schild', fest: [0, 100], zwei: 'shMin', w: p => zahl(p[I.sh], 0) + PROZ},
    {k: 'gun', n: 'Eigenes Feuer', fest: [0, 100], w: p => zahl(p[I.gun], 0) + PROZ},
    {k: 'wr', n: 'Waffen bereit', bis: 'wn', stufe: true, w: p => p[I.wr] + '/' + p[I.wn]},
    {k: 'dec', n: 'Gegenmaßnahmen', zwei: 'noi', stufe: true, min: 4, w: p => 'D ' + p[I.dec] + (p[I.noi] === null ? '' : ' · N ' + p[I.noi])},
    {k: 'pw', n: 'Anlagen mit Strom', fest: [0, 9], stufe: true, w: p => p[I.pw] + '/9'},
    {k: 'hp', n: 'Gesundheit', fest: [0, 100], w: p => zahl(p[I.hp], 0) + PROZ},
    {k: 'sfps', n: 'Server-FPS', min: 30, w: p => zahl(p[I.sfps], 0)},
    {k: 'ping', n: 'Ping', min: 100, w: p => zahl(p[I.ping], 0) + ' ms'}
  ];
  // Spalten der Wertetabelle im Bericht, in der Reihenfolge von FELDER (ohne die Zeit)
  const SPALTEN = ['Tempo (m/s)', 'Boost (%)', 'G-Last (G)', 'Höhe (m)', 'Rumpf (%)', 'Schild (%)', 'Schwächste Schildfläche (%)', 'Eigenes Feuer (%)', 'Waffen bereit', 'Waffen', 'Decoys', 'Noise', 'Anlagen mit Strom', 'Gesundheit (%)', 'Server-FPS', 'Ping (ms)'];
  const z2 = n => String(n).padStart(2, '0');
  const uhrzeit = t => new Date(t).toLocaleTimeString(LOC, {hour: '2-digit', minute: '2-digit', second: '2-digit'});
  const datum = t => { const d = new Date(t); return LANG === 'en' ? d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) : z2(d.getDate()) + '.' + z2(d.getMonth() + 1) + '.' + d.getFullYear(); };
  const stempel = t => { const d = new Date(t); return d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) + '-' + z2(d.getHours()) + z2(d.getMinutes()) + z2(d.getSeconds()); };
  const dauerText = s => T(s === 60 ? 'letzte Minute' : s === 600 ? 'letzte 10 Minuten' : 'letzte 5 Minuten');
  // Abstand zu einem Bezugspunkt, kurz: −12 s, +2 s, −4:05 min
  const betrag = ms => { const s = Math.round(Math.abs(ms) / 1000); return s < 100 ? s + ' s' : Math.floor(s / 60) + ':' + z2(s % 60) + ' min'; };
  const spanne = ms => (Math.round(Math.abs(ms) / 1000) ? ms < 0 ? '−' : '+' : '') + betrag(ms);
  const schoen = v => { const e = Math.pow(10, Math.floor(Math.log10(v))), f = v / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; };
  const kurz = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  // still: so lange schweigt das Spiel schon (ms), 0 solange Daten kommen. Dann steht das in der Unterzeile der laufenden Aufzeichnung.
  const untertitel = (S, still) => S.art === 'tod' ? Tf('Bis zum Tod um {0}', uhrzeit(S.tod)) + ' · ' + (S.schiff || T('Zu Fuß')) + (S.ort ? ' · ' + S.ort : '')
    : dauerText(S.dauer) + ' · ' + (still ? Tf('keine Daten seit {0}', betrag(still)) + (S.schiff ? ' · ' + S.schiff : '') : !S.m.length ? T('Noch keine Daten') : S.schiff || T('Zu Fuß'));

  // Stil der Kurven: derselbe für das Fenster (Farben aus den Variablen der Ansicht) und für gespeicherte Bilder (feste Farben)
  const kurvenStil = (F, vor) => [['.li', 'fill:none;stroke:' + F.ak + ';stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round'], ['.l2', 'fill:none;stroke:' + F.dm + ';stroke-width:1.2;stroke-dasharray:3 3'],
    ['.ar', 'fill:' + F.ak + ';fill-opacity:.13;stroke:none'], ['.ln', 'fill:none;stroke:' + F.ln + ';stroke-width:1'], ['.sk', 'fill:' + F.dm + ';font-size:.72em'], ['.ax', 'fill:' + F.dm + ';font-size:.8em'],
    ['.td', 'fill:none;stroke:' + F.rt + ';stroke-width:1.5;stroke-dasharray:5 4'], ['.zg', 'fill:none;stroke:' + F.fg + ';stroke-width:1'], ['.e0', 'fill:' + F.dm], ['.e1', 'fill:' + F.ge], ['.e2', 'fill:' + F.rt],
    ['.nm', 'fill:' + F.dm + ';font-size:.85em'], ['.wt', 'fill:' + F.fg + ';font-weight:600'], ['.ti', 'fill:' + F.ak + ';font-size:1.7em;font-weight:700;letter-spacing:.06em'], ['.ut', 'fill:' + F.fg + ';font-size:1.1em'],
    ['.z0', 'fill:' + F.fg], ['.z1', 'fill:' + F.ge], ['.z2', 'fill:' + F.rt + ';font-weight:600'], ['.zt', 'fill:' + F.dm]].map(([k, v]) => vor + k + '{' + v + '}').join('');
  const CSS = `#flug{--f-bg:#0b1216;--f-fg:var(--value,#e6eef2);--f-ak:var(--ink,var(--holo,#52d9ff));--f-dm:var(--label,var(--dim,#8fa3ad));--f-ln:rgba(255,255,255,.13);--f-rt:var(--red,#ff4d4d);--f-ge:var(--amber,#ffb13b);
box-sizing:border-box;margin:auto;padding:0;width:min(1500px,96vw);height:min(960px,92vh);height:min(960px,92dvh);max-width:none;max-height:none;overflow:hidden;background:var(--f-bg);color:var(--f-fg);border:1px solid var(--f-ak);border-radius:8px;
font:clamp(13px,1.45vmin,22px)/1.35 system-ui,"Segoe UI",sans-serif;font-stretch:normal;letter-spacing:normal;text-transform:none;text-shadow:none;cursor:default;user-select:text;-webkit-user-select:text}
#flug[open]{display:flex;flex-direction:column}
#flug *{box-sizing:border-box}
#flug::backdrop{background:rgba(0,0,0,.6)}
#flug .f-k{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:.5em 1.2em;padding:.7em 1em;border-bottom:1px solid var(--f-ln)}
#flug .f-t{flex:1 1 14em;min-width:0}
#flug h2{margin:0;font-size:1.3em;font-weight:600;color:var(--f-ak)}
#flug .f-u{margin:.1em 0 0;color:var(--f-dm);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#flug .f-w,#flug .f-a{display:flex;flex-wrap:wrap;gap:.4em}
#flug button{font:inherit;color:var(--f-fg);background:none;border:1px solid var(--f-dm);border-radius:4px;padding:.45em .9em;min-height:2.6em;cursor:pointer;text-transform:none;letter-spacing:normal}
#flug button[aria-pressed=true]{border-color:var(--f-ak);color:var(--f-ak);box-shadow:inset 0 0 0 1px var(--f-ak)}
#flug button:disabled{opacity:.45;cursor:default}
#flug button.hp{background:var(--f-ak);border-color:var(--f-ak);color:#04121a;font-weight:600}
#flug :focus-visible{outline:2px solid #fff;outline-offset:2px}
#flug .f-m{flex:none;margin:0;padding:.35em 1em;background:var(--f-rt);color:#000;font-weight:700;letter-spacing:.08em;text-transform:uppercase;text-align:center}
#flug .f-m.f-alt{background:none;color:var(--f-dm);border-top:1px solid var(--f-ln);border-bottom:1px solid var(--f-ln)}
#flug .f-b{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(15em,24em) minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
#flug .f-e{min-height:0;display:flex;flex-direction:column;border-right:1px solid var(--f-ln)}
#flug h3{flex:none;margin:0;padding:.7em 1em .35em;font-size:.85em;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--f-dm)}
#flug ol{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;list-style:none;margin:0;padding:0 .4em .6em}
#flug li button{display:grid;grid-template-columns:auto auto 1fr;gap:0 .7em;align-items:baseline;width:100%;min-height:0;padding:.28em .6em;border:0;border-left:3px solid transparent;border-radius:0;text-align:left}
#flug li time{color:var(--f-dm);font-variant-numeric:tabular-nums}
#flug li i{font-style:normal;color:var(--f-dm);font-variant-numeric:tabular-nums;text-align:right;min-width:3.4em}
#flug li i:empty{display:none}
#flug li.g1 span{color:var(--f-ge)}
#flug li.g1 button{border-left-color:var(--f-ge)}
#flug li.g2 span{color:var(--f-rt);font-weight:600}
#flug li.g2 button{border-left-color:var(--f-rt)}
#flug li.an button{background:rgba(255,255,255,.1)}
#flug .f-0{margin:0;padding:.4em 1em;color:var(--f-dm)}
#flug .f-c{min-width:0;min-height:0;display:flex;flex-direction:column}
#flug .f-z{flex:none;display:flex;align-items:center;gap:.8em;min-height:2.6em;margin:0;padding:.2em 1em;color:var(--f-dm);font-size:.9em}
#flug .f-z button{min-height:0;padding:.15em .7em}
#flug .f-g{flex:1 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;display:grid;grid-template-columns:auto minmax(0,1fr);align-content:start;padding:0 .4em .2em 1em}
#flug .f-n>i{display:block;height:var(--y0)}
#flug .f-r{display:flex;flex-direction:column;justify-content:center;height:var(--rh);padding-right:.9em;line-height:1.15}
#flug .f-r span{color:var(--f-dm);font-size:.82em;white-space:nowrap}
#flug .f-r b{font-weight:600;white-space:nowrap;font-variant-numeric:tabular-nums}
#flug .f-s{position:relative;min-width:0;touch-action:pan-y;cursor:crosshair}
#flug svg{display:block}
#flug svg text{font-family:inherit}
#flug .f-l{flex:none;margin:0;padding:.1em 1em .5em;color:var(--f-dm);font-size:.82em}
#flug .f-f{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:.4em 1.2em;padding:.55em 1em;border-top:1px solid var(--f-ln);color:var(--f-dm);font-size:.9em}
#flug .f-f p{margin:0;flex:1 1 20em}
#flug .f-f p[role=status]{flex:1 1 100%;color:var(--f-fg)}
#flug .f-f p[role=status]:empty{display:none}
#flug .f-o{display:flex;align-items:center;gap:.6em;border:0;padding:.2em 0;min-height:2.2em;color:var(--f-fg)}
#flug .f-o u{flex:none;position:relative;width:2.3em;height:1.25em;border:1px solid var(--f-dm);border-radius:1em;text-decoration:none}
#flug .f-o u::after{content:"";position:absolute;top:.14em;left:.16em;width:.85em;height:.85em;border-radius:50%;background:var(--f-dm)}
#flug .f-o[aria-checked=true] u{border-color:var(--f-ak)}
#flug .f-o[aria-checked=true] u::after{left:1.16em;background:var(--f-ak)}
@media(max-width:760px){#flug{width:100vw;height:100vh;height:100dvh;border-radius:0;border-width:0}#flug .f-b{display:block;overflow-y:auto}#flug .f-e{border-right:0;border-bottom:1px solid var(--f-ln)}#flug ol{max-height:32vh}#flug .f-g{overflow:visible}}
` + kurvenStil({ak: 'var(--f-ak)', dm: 'var(--f-dm)', fg: 'var(--f-fg)', ln: 'var(--f-ln)', rt: 'var(--f-rt)', ge: 'var(--f-ge)'}, '#flug svg ');

  const F = {c};
  let host = null, dlg = null, el = {}, art = 'live', takt = 0, wecker = 0, auto = false, beruehrt = false, zuFuss = false, markiert = false, zeiger = null, stand = null, geo = null, bildE = '', bildK = '', unten = true;

  // Die Kurven als SVG-Inhalt. o: w Breite, rh Zeilenhöhe, fs Schriftgröße, x und y Ecke links oben,
  // lb Breite einer Namensspalte im Bild (0: Die Namen stehen daneben im Fenster)
  function kurven(S, o) {
    const fs = o.fs, links = o.x || 0, x0 = links + (o.lb || 0), x1 = links + o.w - Math.round(fs * 3.4), y0 = (o.y || 0) + Math.round(fs * 1.5), rh = o.rh, sp = S.bis - S.von, pw = x1 - x0, f1 = n => n.toFixed(1);
    const X = t => x0 + (t - S.von) / sp * pw, m = S.m.filter(p => p[0] >= S.von && p[0] <= S.bis), fuss = y0 + REIHEN.length * rh;
    const zug = (k, Y, stufe, grund) => {
      let d = '', f = '', vor = null;
      for (const p of m) {
        const v = p[k];
        if (v === null) { if (vor !== null) f += 'V' + grund + 'Z'; vor = null; continue; }
        const x = f1(X(p[0])), y = f1(Y(v));
        if (vor === null || p[0] - vor > 2500) { if (vor !== null) f += 'V' + grund + 'Z'; d += 'M' + x + ' ' + y + 'h.01'; f += 'M' + x + ' ' + grund + 'V' + y; }
        else if (stufe) { d += 'H' + x + 'V' + y; f += 'H' + x + 'V' + y; }
        else { d += 'L' + x + ' ' + y; f += 'L' + x + ' ' + y; }
        vor = p[0];
      }
      if (vor !== null) f += 'V' + grund + 'Z';
      return [d, f];
    };
    // Die Werte neben den Kurven: der letzte Messpunkt, bei der Aufnahme bis zum Tod der letzte Stand davor (todwerte)
    let h = '', linien = 'M' + x0 + ' ' + (y0 - .5) + 'H' + x1, letzter = S.w || null;
    for (let i = m.length - 1; i >= 0 && !letzter; i--) if (!S.tod || m[i][0] <= S.tod) letzter = m[i];
    REIHEN.forEach((r, n) => {
      const yr = y0 + n * rh, i = I[r.k], j = r.zwei ? I[r.zwei] : -1, b = r.bis ? I[r.bis] : -1;
      let lo = 0, hi = r.min || 1;
      if (r.fest) { lo = r.fest[0]; hi = r.fest[1]; }
      else {
        for (const p of m) for (const k of [i, j, b]) { const v = k < 0 ? null : p[k]; if (v === null) continue; if (v > hi) hi = v; if (v < lo) lo = v; }
        if (!r.stufe) { hi = schoen(hi); if (lo < 0) lo = -schoen(-lo); }
      }
      const Y = v => yr + 5 + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (rh - 10), grund = f1(Y(0));
      linien += 'M' + x0 + ' ' + (yr + rh - .5) + 'H' + x1;
      const a = zug(i, Y, r.stufe, grund);
      if (a[0]) h += '<path class="ar" d="' + a[1] + '"/><path class="li" d="' + a[0] + '"/>';
      if (j >= 0) { const z = zug(j, Y, r.stufe, grund); if (z[0]) h += '<path class="l2" d="' + z[0] + '"/>'; }
      h += '<text class="sk" x="' + (x1 + 5) + '" y="' + f1(yr + 5 + fs * .62) + '">' + zahl(hi, 0) + '</text><text class="sk" x="' + (x1 + 5) + '" y="' + f1(yr + rh - 5) + '">' + zahl(lo, 0) + '</text>';
      if (o.lb) h += '<text class="nm" x="' + links + '" y="' + f1(yr + rh / 2 - fs * .25) + '">' + esc(T(r.n)) + '</text><text class="wt" x="' + links + '" y="' + f1(yr + rh / 2 + fs * .95) + '">' + esc(letzter && letzter[i] !== null ? r.w(letzter) : '—') + '</text>';
    });
    // Zeitachse: Marken von rechts (jetzt oder Tod) nach links, als feine Linien durch alle Kurven
    const schritt = S.dauer <= 60 ? 10000 : S.dauer <= 300 ? 60000 : 120000, bezug = S.tod || S.bis;
    for (let k = 0; bezug - k * schritt >= S.von; k++) {
      const t = bezug - k * schritt, x = f1(X(t)), s = k * schritt / 1000;
      if (k || S.tod) linien += 'M' + x + ' ' + y0 + 'V' + (fuss + 4);
      h += '<text class="ax" x="' + x + '" y="' + f1(fuss + fs * 1.25) + '" text-anchor="' + (!o.lb && t - S.von < sp * .03 ? 'start' : k || S.tod ? 'middle' : 'end') + '">' + esc(!k ? T(S.tod ? 'Tod' : 'jetzt') : '−' + (s < 60 ? s + ' s' : s / 60 + ' min')) + '</text>';
    }
    h = '<path class="ln" d="' + linien + '"/>' + h;
    // Ereignisse als Marken über den Kurven: Strich (Hinweis), Dreieck (Warnung), Raute (Gefahr)
    for (const e of S.e) {
      if (e.t < S.von || e.t > S.bis) continue;
      const x = X(e.t), y = y0 - 3;
      h += e.a === 2 ? '<path class="e2" d="M' + f1(x) + ' ' + y + 'l-4.5 -5 4.5 -5 4.5 5z"/>' : e.a === 1 ? '<path class="e1" d="M' + f1(x) + ' ' + y + 'l-4 -8h8z"/>' : '<path class="e0" d="M' + f1(x - .75) + ' ' + y + 'v-6h1.5v6z"/>';
    }
    if (S.tod) h += '<path class="td" d="M' + f1(X(S.tod)) + ' ' + (y0 - 2) + 'V' + fuss + '"/>';
    return {h, hoehe: fuss + Math.round(fs * 1.9) - (o.y || 0), geo: {x0, pw, von: S.von, sp, y0, fuss}, letzter};
  }

  // ---- Zeiger: die Werte eines Augenblicks
  function naechster(m, t) {
    let a = 0, b = m.length - 1;
    if (b < 0) return null;
    while (b - a > 1) { const k = (a + b) >> 1; if (m[k][0] < t) a = k; else b = k; }
    const p = Math.abs(m[a][0] - t) <= Math.abs(m[b][0] - t) ? m[a] : m[b];
    return Math.abs(p[0] - t) <= 1500 ? p : null;
  }
  function werte() {
    if (!stand || !el.g) return;
    // Am Tod selbst zählt der letzte Stand davor, wenn er frisch ist: Der nächste Messpunkt kann einen Treffer davor oder danach liegen.
    const S = stand, t = zeiger ? zeiger.t : null, p = t === null ? el.g._letzter || null : S.w && Math.abs(t - S.tod) < 500 && S.tod - S.w[0] < 1500 ? S.w : naechster(S.m, t);
    REIHEN.forEach((r, n) => { const b = el.w[n], s = p && p[I[r.k]] !== null ? r.w(p) : '—'; if (b.textContent !== s) b.textContent = s; });
    const zg = el.s.querySelector('.zg');
    if (zg && geo) zg.setAttribute('d', t !== null && t >= geo.von && t <= geo.von + geo.sp ? 'M' + (geo.x0 + (t - geo.von) / geo.sp * geo.pw).toFixed(1) + ' ' + (geo.y0 - 14) + 'V' + geo.fuss : '');
    let s = '';
    if (t === null) s = S.art === 'tod' ? T('Die Werte links zeigen den letzten Stand vor dem Tod. Tippe auf eine Kurve oder ein Ereignis für einen anderen Augenblick.') : T('Die Werte links zeigen den letzten Stand. Tippe auf eine Kurve oder ein Ereignis für einen anderen Augenblick.');
    else if (S.art !== 'tod') s = Tf('Zeiger: {0}, vor {1}', uhrzeit(t), betrag(S.bis - t));
    else s = Math.abs(t - S.tod) < 500 ? Tf('Zeiger: {0}, Augenblick des Todes', uhrzeit(t)) : t < S.tod ? Tf('Zeiger: {0}, {1} vor dem Tod', uhrzeit(t), betrag(S.tod - t)) : Tf('Zeiger: {0}, {1} nach dem Tod', uhrzeit(t), betrag(t - S.tod));
    if (el.zt.textContent !== s) el.zt.textContent = s;
    el.zl.hidden = !(zeiger && zeiger.fest);
    // das Ereignis am Zeiger in der Liste hervorheben
    let nah = null, weit = 1001;
    for (const li of el.e.children) { const d = t === null ? 1e9 : Math.abs(+li.dataset.t - t); if (d < weit) { weit = d; nah = li; } }
    // mehrere Ereignisse desselben Augenblicks: das angetippte (zeiger.k zählt unter den zeitgleichen)
    if (nah && zeiger && zeiger.k) { const g = [...el.e.children].filter(li => li.dataset.t === nah.dataset.t); nah = g[zeiger.k] || nah; }
    for (const li of el.e.children) li.classList.toggle('an', li === nah);
  }
  function setzeZeiger(t, fest, k) { zeiger = t === null || t === undefined ? null : {t, fest: !!fest, k: k || 0}; werte(); }
  function zeitVon(e) {
    if (!geo) return null;
    const x = e.clientX - el.s.getBoundingClientRect().left;
    return x < geo.x0 - 4 || x > geo.x0 + geo.pw + 4 ? null : geo.von + Math.max(0, Math.min(1, (x - geo.x0) / geo.pw)) * geo.sp;
  }

  // ---- Zeichnen
  function zeichne() {
    if (!dlg || !dlg.open) return;
    let S = R.stand(art);
    if (!S) { art = 'live'; zeiger = null; S = R.stand('live'); }
    stand = S;
    if (zeiger && (zeiger.t < S.von || zeiger.t > S.bis)) zeiger = null;
    // Ohne Daten gibt es keine Entwarnung (Regel seit 5.15.2 und 5.17.0): Schweigt das Spiel länger als zehn Sekunden, steht statt
    // des Warnbands „Keine Daten“ da, wie in den Ansichten selbst, und die Unterzeile nennt, seit wann. Zeigt das Fenster die
    // Aufnahme bis zum Tod, gehört die Unterzeile dem Tod: Dann nennt das Band die Dauer selbst („Keine Daten seit 12 s“), damit
    // niemand „Keine Daten“ auf die Aufnahme bezieht. Das ist der Fall, den ein Spieler als Erstes sieht, falls das echte Spiel
    // nach dem Tod eine Weile nichts meldet.
    const still = R.still(R.uhr()), stumm = still > R.STILLE;
    const u = untertitel(S, stumm ? still : 0);
    if (el.u.textContent !== u) { el.u.textContent = u; el.u.title = u; }
    el.live.setAttribute('aria-pressed', S.art === 'live'); el.tod.setAttribute('aria-pressed', S.art === 'tod'); el.tod.disabled = !R.tod;
    const rakete = !stumm && !!R.z && R.z.misl === 2, band = rakete ? T('Rakete im Anflug') : !stumm ? '' : S.art === 'tod' ? Tf('Keine Daten seit {0}', betrag(still)) : T('Keine Daten');
    if (band && el.m.textContent !== band) el.m.textContent = band;
    el.m.classList.toggle('f-alt', !rakete); el.m.hidden = !band;
    el.o.setAttribute('aria-checked', c.tod);
    // Ereignisse: älteste oben, die neueste unten im Blick
    const he = S.e.map(e => '<li class="g' + e.a + '" data-t="' + e.t + '"><button type="button"><time>' + uhrzeit(e.t) + '</time><i>' + (S.art === 'tod' ? spanne(e.t - S.tod) : '') + '</i><span>' + esc(R.text(e)) + '</span></button></li>').join('');
    if (he !== bildE) {
      const ol = el.e, warUnten = unten || ol.scrollHeight - ol.scrollTop - ol.clientHeight < 40;
      bildE = he; ol.innerHTML = he; el.leer.hidden = !!he;
      if (warUnten) ol.scrollTop = ol.scrollHeight;
      unten = false;
    }
    // Kurven: so breit wie ihr Platz, die Zeilen teilen sich die Höhe
    const fs = parseFloat(getComputedStyle(dlg).fontSize) || 14, schmal = matchMedia('(max-width:760px)').matches, w = el.s.clientWidth, y0 = Math.round(fs * 1.5);
    if (w > 60) {
      const frei = el.g.clientHeight - y0 - Math.round(fs * 1.9) - 6, rh = schmal ? Math.round(fs * 3.2) : Math.max(Math.round(fs * 2.6), Math.min(Math.round(fs * 4.8), Math.floor(frei / REIHEN.length)));
      const K = kurven(S, {w, rh, fs}), hk = '<svg width="' + w + '" height="' + K.hoehe + '" viewBox="0 0 ' + w + ' ' + K.hoehe + '" font-size="' + fs + '" role="img" aria-label="' + esc(Tf('Kurven: {0}', u)) + '">' + K.h + '<path class="zg" d=""/></svg>';
      geo = K.geo; el.g._letzter = K.letzter;
      if (hk !== bildK) { bildK = hk; el.g.style.setProperty('--rh', rh + 'px'); el.g.style.setProperty('--y0', y0 + 'px'); el.s.innerHTML = hk; }
    }
    werte();
  }

  // ---- Speichern: Bericht (HTML ohne Skripte) und Bild (PNG), beides über den Download des Browsers auf dieses Gerät
  function farben() {
    const cs = getComputedStyle(dlg), lies = (k, ersatz) => { const v = cs.getPropertyValue(k).trim(); return /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%\/]+\))$/i.test(v) ? v : ersatz; };
    return {bg: lies('--f-bg', '#0b1216'), fg: lies('--f-fg', '#e6eef2'), ak: lies('--f-ak', '#52d9ff'), dm: lies('--f-dm', '#8fa3ad'), ln: lies('--f-ln', 'rgba(255,255,255,.13)'), rt: lies('--f-rt', '#ff4d4d'), ge: lies('--f-ge', '#ffb13b')};
  }
  const SCHRIFT = '"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif';
  const fuss = () => Tf('Erstellt mit SC Cockpit {0}. Inoffizielles Fan-Werkzeug, von Roberts Space Industries und Cloud Imperium Games weder gebilligt noch unterstützt.', SCC.v || '');
  const kopfzeile = S => (S.art === 'tod' ? Tf('Bis zum Tod um {0} am {1}', uhrzeit(S.tod), datum(S.tod)) : Tf('Laufende Aufzeichnung, Stand {0} am {1}', uhrzeit(S.bis), datum(S.bis)) + ' · ' + dauerText(S.dauer)) + ' · ' + kurz(S.schiff || T('Zu Fuß'), 44) + (S.art === 'tod' && S.ort ? ' · ' + kurz(S.ort, 60) : '');
  // Das ganze Bild: Kopf, links die Ereignisse, rechts die Kurven. nurKurven: für den Bericht, der Kopf und Liste als Text hat.
  function bildSVG(S, Fb, nurKurven) {
    const W = 1600, fs = 14, li = nurKurven ? 0 : 470, ko = nurKurven ? 0 : 96;
    const K = kurven(S, {x: li + 24, y: ko, w: W - li - 40, rh: 58, lb: 178, fs}), H = ko + K.hoehe + (nurKurven ? 10 : 46);
    let h = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" font-family=\'' + SCHRIFT + '\' font-size="' + fs + '"><style>' + kurvenStil(Fb, '') + '</style><rect width="' + W + '" height="' + H + '" fill="' + Fb.bg + '"/>';
    if (!nurKurven) {
      h += '<text class="ti" x="24" y="44">SC COCKPIT · ' + esc(T('Flugschreiber').toUpperCase()) + '</text><text class="ut" x="24" y="72">' + esc(kopfzeile(S)) + '</text><path class="ln" d="M0 ' + (ko - 6.5) + 'H' + W + 'M' + (li + .5) + ' ' + (ko - 6) + 'V' + (H - 40) + 'M0 ' + (H - 39.5) + 'H' + W + '"/>';
      const zh = 21, platz = Math.floor((H - 40 - ko - 40) / zh), viele = S.e.length > platz, zeig = viele ? S.e.slice(S.e.length - (platz - 1)) : S.e;
      let y = ko + 22;
      h += '<text class="nm" x="24" y="' + y + '" letter-spacing="1.5">' + esc(T('Ereignisse').toUpperCase()) + '</text>'; y += zh + 4;
      if (viele) { h += '<text class="zt" x="24" y="' + y + '">' + esc(Tf('Davor: {0} weitere Ereignisse, alle stehen im Bericht', S.e.length - zeig.length)) + '</text>'; y += zh; }
      if (!S.e.length) h += '<text class="zt" x="24" y="' + y + '">' + esc(T('Keine Ereignisse in dieser Zeit.')) + '</text>';
      const tod = S.art === 'tod', xt = tod ? 162 : 104;   // Aufnahme bis zum Tod: dazwischen der Abstand zum Tod
      for (const e of zeig) { h += '<text class="zt" x="24" y="' + y + '">' + uhrzeit(e.t) + '</text>' + (tod ? '<text class="zt" x="148" y="' + y + '" text-anchor="end">' + esc(spanne(e.t - S.tod)) + '</text>' : '') + '<text class="z' + e.a + '" x="' + xt + '" y="' + y + '">' + esc(kurz(R.text(e), tod ? 40 : 46)) + '</text>'; y += zh; }
      h += '<text class="zt" x="24" y="' + (H - 15) + '">' + esc(fuss()) + '</text>';
    }
    return {svg: h + K.h + '</svg>', w: W, h: H};
  }
  function bericht(S, Fb) {
    const B = bildSVG(S, Fb, true), titel = 'SC Cockpit · ' + T('Flugschreiber') + ' · ' + datum(S.tod || S.bis) + ' ' + uhrzeit(S.tod || S.bis), komma = v => v === null ? '' : String(v).replace('.', DEC);
    const css = 'body{margin:0;padding:24px;background:' + Fb.bg + ';color:' + Fb.fg + ';font:15px/1.45 ' + SCHRIFT + '}main{max-width:1500px;margin:0 auto}h1{margin:0;font-size:24px;letter-spacing:.06em;color:' + Fb.ak + '}h2{margin:28px 0 8px;font-size:15px;letter-spacing:.1em;text-transform:uppercase;color:' + Fb.dm + '}'
      + 'p{margin:6px 0}.u{font-size:17px}figure{margin:18px 0 0}figure svg{display:block;width:100%;height:auto}table{border-collapse:collapse}th,td{padding:3px 12px 3px 0;text-align:left;vertical-align:top;border-bottom:1px solid ' + Fb.ln + '}th{color:' + Fb.dm + ';font-weight:500}'
      + 'td.z,td.n{color:' + Fb.dm + ';white-space:nowrap;font-variant-numeric:tabular-nums}tr.g1 td.t{color:' + Fb.ge + '}tr.g2 td.t{color:' + Fb.rt + ';font-weight:600}.w{overflow-x:auto}.w td,.w th{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.w th{white-space:normal;vertical-align:bottom;max-width:7em}'
      + 'summary{cursor:pointer;margin:28px 0 8px;font-size:15px;letter-spacing:.1em;text-transform:uppercase;color:' + Fb.dm + '}footer{margin-top:32px;color:' + Fb.dm + ';font-size:13px}@media print{body{background:#fff;color:#000}}';
    const ereignisse = S.e.length ? '<table><thead><tr><th>' + esc(T('Uhrzeit')) + '</th>' + (S.art === 'tod' ? '<th>' + esc(T('Zum Tod')) + '</th>' : '') + '<th>' + esc(T('Ereignis')) + '</th></tr></thead><tbody>'
      + S.e.map(e => '<tr class="g' + e.a + '"><td class="z">' + uhrzeit(e.t) + '</td>' + (S.art === 'tod' ? '<td class="n">' + spanne(e.t - S.tod) + '</td>' : '') + '<td class="t">' + esc(R.text(e)) + '</td></tr>').join('') + '</tbody></table>' : '<p>' + esc(T('Keine Ereignisse in dieser Zeit.')) + '</p>';
    const messwerte = '<table><thead><tr><th>' + esc(T('Uhrzeit')) + '</th>' + SPALTEN.map(s => '<th>' + esc(T(s)) + '</th>').join('') + '</tr></thead><tbody>'
      + S.m.map(p => '<tr><td>' + uhrzeit(p[0]) + '</td>' + p.slice(1).map(v => '<td>' + komma(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    return '<!doctype html>\n<html lang="' + LANG + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(titel) + '</title><style>' + css + '</style></head><body><main>'
      + '<h1>SC COCKPIT · ' + esc(T('Flugschreiber').toUpperCase()) + '</h1><p class="u">' + esc(kopfzeile(S)) + '</p>'
      + '<figure>' + B.svg.replace('<svg xmlns="http://www.w3.org/2000/svg" width="' + B.w + '" height="' + B.h + '"', '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(T('Kurven')) + '"') + '</figure>'
      + '<p>' + esc(T('Gestrichelt: schwächste Schildfläche und Noise. Marken über den Kurven: Ereignisse.')) + '</p>'
      + '<h2>' + esc(T('Ereignisse')) + '</h2>' + ereignisse
      + '<details><summary>' + esc(T('Messwerte je Sekunde')) + '</summary><div class="w">' + messwerte + '</div></details>'
      + '<footer><p>' + esc(T('Diese Datei enthält nur deine eigenen Flugdaten aus dem Spiel. Sie liegt nur dort, wo du sie gespeichert hast.')) + '</p><p>' + esc(fuss()) + '</p></footer></main></body></html>\n';
  }
  function lade(blob, name) {
    const a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; a.hidden = true;
    dlg.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  const alsPng = B => new Promise((ja, nein) => {
    const u = URL.createObjectURL(new Blob([B.svg], {type: 'image/svg+xml;charset=utf-8'})), img = new Image(), ende = () => URL.revokeObjectURL(u);
    img.onload = () => { try { const cv = document.createElement('canvas'); cv.width = B.w; cv.height = B.h; cv.getContext('2d').drawImage(img, 0, 0, B.w, B.h); ende(); cv.toBlob(b => b ? ja(b) : nein(new Error('leer')), 'image/png'); } catch (e) { ende(); nein(e); } };
    img.onerror = () => { ende(); nein(new Error('Bild')); };
    img.src = u;
  });
  function sage(text) { el.sag.textContent = text; clearTimeout(sage.t); sage.t = setTimeout(() => { el.sag.textContent = ''; }, 9000); }
  function speichere(was) {
    const S = R.stand(art) || R.stand('live');
    if (!S.m.length && !S.e.length) { sage(T('Noch nichts aufgezeichnet.')); return Promise.resolve(false); }
    const Fb = farben(), name = 'SC-Cockpit-' + LX('Flugschreiber', 'Flight-Recorder') + '-' + stempel(S.tod || S.bis);
    if (was === 'bericht') { lade(new Blob([bericht(S, Fb)], {type: 'text/html;charset=utf-8'}), name + '.html'); sage(Tf('Bericht gespeichert: {0}', name + '.html')); return Promise.resolve(true); }
    const B = bildSVG(S, Fb, false);
    return alsPng(B).then(b => { lade(b, name + '.png'); sage(Tf('Bild gespeichert: {0}', name + '.png')); return true; },
      () => { lade(new Blob([B.svg], {type: 'image/svg+xml;charset=utf-8'}), name + '.svg'); sage(Tf('Bild gespeichert: {0}', name + '.svg')); return true; }); // kann der Browser kein PNG daraus machen, bleibt das Bild als SVG
  }

  // ---- Fenster
  function bauen() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.insertBefore(st, document.head.querySelector('style')); // vor dem Stylesheet der Ansicht: Das hat bei gleichem Gewicht das letzte Wort
    dlg = document.createElement('dialog'); dlg.id = 'flug'; dlg.setAttribute('aria-labelledby', 'flugT');
    dlg.innerHTML = '<div class="f-k"><div class="f-t"><h2 id="flugT">' + esc(T('Flugschreiber')) + '</h2><p class="f-u" id="flugU"></p></div>'
      + '<div class="f-w" role="group" aria-label="' + esc(T('Aufzeichnung')) + '"><button type="button" id="flugLive" data-art="live">' + esc(T('Laufend')) + '</button><button type="button" id="flugTod" data-art="tod">' + esc(T('Letzter Tod')) + '</button></div>'
      + '<div class="f-a"><button type="button" data-tu="bericht">' + esc(T('Bericht speichern')) + '</button><button type="button" data-tu="bild">' + esc(T('Bild speichern')) + '</button><button type="button" class="hp" data-tu="zu" id="flugZu">' + esc(T('Schließen')) + '</button></div></div>'
      + '<p class="f-m" id="flugM" role="alert" hidden>' + esc(T('Rakete im Anflug')) + '</p>'
      + '<div class="f-b"><section class="f-e" aria-labelledby="flugEH"><h3 id="flugEH">' + esc(T('Ereignisse')) + '</h3><p class="f-0" id="flugLeer">' + esc(T('Keine Ereignisse in dieser Zeit.')) + '</p><ol id="flugE"></ol></section>'
      + '<section class="f-c" aria-label="' + esc(T('Kurven')) + '"><p class="f-z"><span id="flugZT"></span><button type="button" data-tu="los" id="flugZL" hidden>' + esc(T('Zeiger lösen')) + '</button></p>'
      + '<div class="f-g" id="flugG"><div class="f-n"><i></i>' + REIHEN.map((r, n) => '<div class="f-r"><span>' + esc(T(r.n)) + '</span><b id="flugW' + n + '">—</b></div>').join('') + '</div><div class="f-s" id="flugS"></div></div>'
      + '<p class="f-l">' + esc(T('Gestrichelt: schwächste Schildfläche und Noise. Marken über den Kurven: Ereignisse.')) + '</p></section></div>'
      + '<div class="f-f"><button type="button" class="f-o" role="switch" id="flugO" data-tu="tod"><u></u><span>' + esc(T('Nach dem Tod einblenden')) + '</span></button>'
      + '<p>' + esc(T('Nur deine eigenen Daten. Die Aufzeichnung bleibt auf diesem Gerät und endet, wenn du den Browser-Tab mit dem Cockpit schließt.')) + '</p><button type="button" data-tu="opt">' + esc(T('Dauer einstellen')) + '</button><p role="status" id="flugSag"></p></div>';
    document.body.appendChild(dlg);
    const q = id => dlg.querySelector('#' + id);
    el = {u: q('flugU'), live: q('flugLive'), tod: q('flugTod'), m: q('flugM'), e: q('flugE'), leer: q('flugLeer'), zt: q('flugZT'), zl: q('flugZL'), g: q('flugG'), s: q('flugS'), o: q('flugO'), sag: q('flugSag'), w: REIHEN.map((r, n) => q('flugW' + n))};
    dlg.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) { const r = dlg.getBoundingClientRect(); if (e.target === dlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) zu(); return; } // Tipp neben das Fenster schließt es
      if (b.dataset.art) { art = b.dataset.art === 'tod' && R.tod ? 'tod' : 'live'; zeiger = null; unten = true; if (art === 'tod') { R.gesehen(); nach(); } zeichne(); return; }
      const li = b.closest('li');
      if (li) { setzeZeiger(+li.dataset.t, true, [...el.e.children].filter(x => x.dataset.t === li.dataset.t).indexOf(li)); return; }
      switch (b.dataset.tu) {
        case 'zu': zu(); break;
        case 'los': setzeZeiger(null); break;
        case 'tod': F.setze({tod: !c.tod}); break;
        case 'opt': zu(); if (typeof OPT === 'object') OPT.auf('flug'); break;
        case 'bericht': case 'bild': speichere(b.dataset.tu); break;
      }
    });
    el.s.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || (zeiger && zeiger.fest)) return; const t = zeitVon(e); setzeZeiger(t, false); });
    el.s.addEventListener('pointerleave', () => { if (zeiger && !zeiger.fest) setzeZeiger(null); });
    el.s.addEventListener('click', e => { const t = zeitVon(e); if (t !== null) setzeZeiger(t, true); });
    for (const ev of ['pointerdown', 'keydown', 'wheel']) dlg.addEventListener(ev, () => { beruehrt = true; }, {passive: true});
    for (const ev of ['dblclick', 'contextmenu']) dlg.addEventListener(ev, e => e.stopPropagation()); // gehört dem Fenster, nicht der Ansicht darunter (Vollbild per Doppelklick)
    // Aufräumen nach dem Schließen. Das Ereignis „close“ kommt verzögert: Ist das Fenster bis dahin schon wieder offen (geschlossen
    // und im selben Augenblick wieder geöffnet, etwa wenn es sich nach dem Tod genau dann einblendet, wenn der Spieler es schließt),
    // gehört alles hier schon dem neuen Fenster. Dann bleibt es unberührt, sonst stünde es leer da und sein Takt wäre weg.
    dlg.addEventListener('close', () => { if (dlg.open) return; clearInterval(takt); takt = 0; auto = false; zeiger = null; bildK = ''; bildE = ''; el.s.innerHTML = ''; el.e.innerHTML = ''; clearTimeout(sage.t); el.sag.textContent = ''; });
    window.addEventListener('resize', () => zeichne());
  }
  function auf(a, selbst) {
    if (!dlg) bauen();
    R.wach();
    art = a === 'tod' && R.tod ? 'tod' : 'live'; zeiger = null; unten = true;
    if (!dlg.open) { auto = !!selbst; beruehrt = false; zuFuss = false; dlg.showModal(); clearInterval(takt); takt = setInterval(zeichne, 1000); }
    if (art === 'tod') { R.gesehen(); nach(); }
    zeichne();
  }
  function zu() { if (dlg && dlg.open) dlg.close(); }
  // Nach dem Tod: einblenden, sobald die Todesszene der Ansicht vorbei ist. Ist der Spieler dann in einem anderen Fenster oder
  // in den Optionen, oder hat er die Aufnahme inzwischen selbst angesehen, bleibt es bei der Markierung am Knopf.
  function plane() {
    clearTimeout(wecker);
    if (!c.tod || (host && host.selbst && !host.selbst())) return;
    wecker = setTimeout(() => {
      if (!R.tod || !R.wartet || !c.tod) return;
      if (dlg && dlg.open) { art = 'tod'; zeiger = null; unten = true; R.gesehen(); nach(); zeichne(); return; }
      if (document.querySelector('dialog[open]') || (typeof OPT === 'object' && OPT.offen)) return;
      auf('tod', true);
    }, Math.max(0, host && host.verzug ? +host.verzug() || 0 : 5000));
  }
  function nach() {
    if (R.todNeu) { R.todNeu = false; plane(); }
    if (R.wartet !== markiert) { markiert = R.wartet; if (host && host.knopf) host.knopf(markiert); }
    if (auto && !beruehrt && dlg && dlg.open) { if (!(R.z && R.z.kl)) zuFuss = true; else if (zuFuss) zu(); }
  }

  // kennt: Dieses Paket hat F.verdeckt schon aufgezeichnet, die Ansicht zeichnet es nur noch (STROM, beim Aufdecken der Seite).
  let bekannt = null;
  F.kennt = f => { bekannt = f; };
  F.neu = (f, demo) => { if (!f || f !== bekannt) R.neu(f, demo); bekannt = null; nach(); };
  // Ein Paket, während die Seite verdeckt ist: nur aufzeichnen. LEUCHTEN, REISE und QWARN laufen mit, weil der Flugschreiber sie liest. Den
  // Banner zum abgebrochenen Sprung löst das nicht aus. Die Aufnahme eines Todes blendet sich ein, sobald die Seite wieder zu sehen ist.
  F.verdeckt = f => {
    if (R.fl === true) return; // es läuft die Demo
    LEUCHTEN.neu(f && f.vehicle && f.vehicle.state || null); REISE.neu(f); QWARN.neu(f, null, {ab: false, nav: false}); R.neu(f, false);
  };
  F.ereignis = (k, demo) => { R.ereignis(k, demo); nach(); };
  F.auf = a => auf(a || (R.wartet ? 'tod' : 'live'), false);
  F.zu = zu;
  F.um = () => { if (dlg && dlg.open) zu(); else F.auf(); };
  F.setze = o => { if (o.dauer !== undefined) c.dauer = R.DAUERN.indexOf(+o.dauer) >= 0 ? +o.dauer : 300; if (o.tod !== undefined) c.tod = !!o.tod; R.setzeDauer(c.dauer); if (!c.tod) clearTimeout(wecker); PROF.save(); zeichne(); };
  F.leere = () => { R.leer(); clearTimeout(wecker); nach(); zeichne(); };
  F.dauerText = () => dauerText(c.dauer);
  F.speichere = speichere;
  F.start = h => {
    host = h || {};
    R.wach(); nach();
    // beim Verlassen der Seite (Neuladen, Wechsel der Ansicht) den Stand im Sitzungsspeicher ablegen
    window.addEventListener('pagehide', () => R.sichere(R.uhr()));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') R.sichere(R.uhr()); });
  };
  Object.defineProperty(F, 'offen', {get: () => !!(dlg && dlg.open)});
  Object.defineProperty(F, 'wartet', {get: () => R.wartet});
  return F;
})();
