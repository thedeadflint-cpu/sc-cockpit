'use strict';
// SC Cockpit 5 – Oberfläche. Grundsätze für wenig Last: keine Dauer-Animationen, gezeichnet wird nur,
// wenn ein Datenpaket kommt, und geschrieben wird nur, was sich geändert hat.
// Steht im Profil eine andere Ansicht, liefert das Programm sie unter der Startadresse. Unter /mfd bleibt man hier und das Profil
// merkt sich MFD; mit ?mfd bleibt man hier, ohne dass sich das Profil ändert.
let GONE = false;
if (PROF.d.look !== 'mfd' && !SCC.ohne && location.pathname !== '/mfd' && !/[?&]mfd\b/.test(location.search)) { GONE = true; const fl = PROF.flush(); (fl && fl.then ? fl : Promise.resolve()).then(() => location.replace('/?ansicht')); }
else if (location.pathname === '/mfd') PROF.merkeAnsicht('mfd'); // wer /mfd geöffnet hat, sieht MFD: so steht es dann auch im Profil (wie bei /klassik und /leitstand)
const VER = '5.9.0';
const MODE_IDS = ['FLUG', 'KAMPF', 'TURRET', 'SCAN', 'BERGBAU', 'BERGUNG', 'TANKEN', 'QT', 'BODEN', 'FUSS', 'TRADING', 'INVENTAR'];
const $id = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const isN = v => typeof v === 'number' && isFinite(v);

// ---------------------------------------------------------------- Einstellungen und Zustand
// Alles hier gehört zum gewählten Profil und wird im Programm gespeichert, nicht im Browser.
//   ruck: Ruckeln bei Treffern, wart: Nachfrage nach der Landung ('zone' nur in Waffenruhezonen, 'immer', 'aus')
//   lay: Aufteilung je Format (h/q), frei: eigene Anordnungen, assign: Seitenwahl je Format und Ansicht, pin: festgehaltene Ansicht
//   pw: Warnung bei Bergbau und Bergung ohne Energie (an, solange nicht false)
//   qab: großer Hinweis bei abgebrochenem Quantensprung, navh: Hinweis, wenn der NAV-Modus nicht bereit wird (beide an, solange nicht false)
const CFG = PROF.d.mfd = Object.assign({fs: 'gruen', hz: 10, ton: false, anim: true, ruck: false, wart: 'zone', lay: {}, assign: {}, frei: {}, pin: null}, PROF.d.mfd || {});
for (const k of ['lay', 'assign', 'frei']) if (!CFG[k] || typeof CFG[k] !== 'object') CFG[k] = {};
// Bis 5.1 hing die Seitenwahl an der einzelnen Aufteilung (FLUG|H9). Änderte sich die Fenstergröße, wählte die Automatik
// eine andere Aufteilung und die Wahl schien verloren. Jetzt gilt sie je Format (hoch/quer) und Ansicht.
for (const k of Object.keys(CFG.assign)) { const m = /^([A-Z]+)\|([HQ])\d+$/.exec(k); if (m) { const nk = m[2].toLowerCase() + '|' + m[1]; CFG.assign[nk] = Object.assign(CFG.assign[nk] || {}, CFG.assign[k]); delete CFG.assign[k]; } }
function saveCfg() { PROF.save(); }

const ST = {state: 'starting', detail: '', acts: new Set(), actWhy: '', glog: null, glogV: 0, info: null, frame: null, frames: 0, demo: false, pin: CFG.pin === 'RAK' ? 'KAMPF' : MODE_IDS.indexOf(CFG.pin) >= 0 ? CFG.pin : null, rak: false, ger: false, mode: 'FLUG', pend: null, raw: null, edit: false};
if (ST.pin) ST.mode = ST.pin;
let WD = {k: {}, n: {}}, SD = {d: {}}, SDn = null, STAND = '';
const M = {ok: false};
const CALM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; // dann blinkt nichts

// ---------------------------------------------------------------- Zahlen und Texte
const ECACHE = Object.create(null);
const RX_ENUM = /^(?:[A-Z_]*?_STATE_|ACTOR_OPERATOR_MODE_|VEHICLE_MASTER_MODE_|ACTOR_CREW_ROLE_|COUNTERMEASURE_TYPE_|VEHICLE_TYPE_)/;
const en = s => s ? (ECACHE[s] || (ECACHE[s] = String(s).replace(RX_ENUM, ''))) : '';
const pc = r => isN(r) ? Math.round(clamp(r, 0, 1) * 100) : 0;
const i0 = v => isN(v) ? String(Math.round(v)) : '--';
const f1 = DEC === '.' ? v => isN(v) ? v.toFixed(1) : '--' : v => isN(v) ? v.toFixed(1).replace('.', ',') : '--';
const U_TKM = ' ' + T('Tsd. km'), U_MKM = ' ' + T('Mio. km');
function grp(v) { if (!isN(v)) return '--'; const s = String(Math.round(Math.abs(v))); let o = ''; for (let i = 0; i < s.length; i++) { if (i && (s.length - i) % 3 === 0) o += GRP; o += s[i]; } return (v < 0 ? '-' : '') + o; }
function dist(m) { if (!isN(m)) return '--'; const a = Math.abs(m); if (a >= 1e15) return '--'; if (a < 1e3) return Math.round(m) + ' m'; if (a < 1e6) return f1(m / 1e3) + ' km'; if (a < 1e9) return f1(m / 1e6) + U_TKM; return f1(m / 1e9) + U_MKM; }
function dur(s) { if (!isN(s) || s < 0) return '--:--'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(x).padStart(2, '0'); }
const cut = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function wrap2(s, n) { s = String(s || ''); if (s.length <= n) return [s, '']; let i = s.lastIndexOf(' ', n); if (i < n * 0.4) i = n; return [s.slice(0, i).trim(), cut(s.slice(i).trim(), n)]; }
function wrapN(s, n, lines) { const out = []; s = String(s || ''); while (s && out.length < lines) { if (s.length <= n) { out.push(s); s = ''; break; } let i = s.lastIndexOf(' ', n); if (i < n * 0.4) i = n; out.push(s.slice(0, i).trim()); s = s.slice(i).trim(); } if (s && out.length) out[out.length - 1] = cut(out[out.length - 1] + ' ' + s, n); while (out.length < lines) out.push(''); return out; }
const lvl = r => r < 0.2 ? ' r' : r < 0.4 ? ' a' : '';
const hhmm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');

// ---------------------------------------------------------------- SVG-Bausteine
const t = (x, y, s, c, r) => `<text x="${x}" y="${y}"${c ? ` class="${c}"` : ''}${r ? ` data-r="${r}"` : ''}>${s == null ? '' : esc(T(s))}</text>`;
// TD übersetzt wechselnde Texte (Zustandswörter, zusammengesetzte Meldungen). Zahlen und Namen bleiben, wie sie sind.
const TD = T;
const rc = (x, y, w, h, c, r, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''} class="${c}"${r ? ` data-r="${r}"` : ''}/>`;
const bar = (x, y, w, h, r) => rc(x, y, w, h, 'trk') + rc(x, y, 0, h, 'fil', r);
const hit = (x, y, w, h, attrs) => `<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" ${attrs}/>`;
// Schaltfeld im Bildschirm: Rahmen, Text, Trefferfläche
const tgl = (x, y, w, h, label, r, attrs) => `<g class="tg" data-r="${r}">${rc(x, y, w, h, 'tb', '', 4)}${t(x + 16, y + h / 2 - 6, label, 's1 d')}${t(x + 16, y + h / 2 + 30, '', 's2 b', r + 't')}${hit(x, y, w, h, attrs)}</g>`;
const btn = (x, y, w, h, label, attrs, r) => `<g class="tg on"${r ? ` data-r="${r}"` : ''}>${rc(x, y, w, h, 'tb', '', 4)}${label.length === 1 ? t(x + w / 2, y + h / 2 + 18, label, 's4 mi b') : t(x + w / 2, y + h / 2 + 10, label, 's1 mi')}${hit(x, y, w, h, attrs)}</g>`;

function bind(g) {
  const E = {};
  for (const e of g.querySelectorAll('[data-r]')) E[e.getAttribute('data-r')] = e;
  const cT = {}, cC = {}, cA = {};
  return {
    E,
    T(k, v) { if (cT[k] !== v) { cT[k] = v; E[k].textContent = TD(v); } },
    C(k, v) { if (cC[k] !== v) { cC[k] = v; E[k].setAttribute('class', v); } },
    A(k, a, v) { const key = k + a; if (cA[key] !== v) { cA[key] = v; E[k].setAttribute(a, v); } },
    W(k, v) { v = v > 0 ? Math.round(v) : 0; const key = k + 'w'; if (cA[key] !== v) { cA[key] = v; E[k].setAttribute('width', v); } }
  };
}

// ---------------------------------------------------------------- Datentabellen (Namen und Werte)
const wCache = new Map();
function pretty(cls) { return cls.split('_').filter(Boolean).map(p => p.length <= 4 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1)).join(' '); }
// Das Spiel meldet Waffen als Klasse plus Nummer (BEHR_LaserCannon_S2_834300373229). Daraus wird der Anzeigename.
function wInfo(raw) {
  let c = wCache.get(raw);
  if (c) return c;
  const cls = String(raw).replace(/_\d{5,}$/, '').toLowerCase();
  let rec = WD.k[cls];
  if (!rec) { const k2 = WD.n[String(raw).toLowerCase().replace(/[^a-z0-9]/g, '')]; if (k2) rec = WD.k[k2]; }
  c = rec ? {n: rec[0], s: rec[1], al: rec[2], dps: rec[3], sus: rec[4], rng: rec[5], rpm: rec[7], art: rec[8], ok: true} : {n: /_/.test(raw) ? pretty(cls) : String(raw), ok: false};
  wCache.set(raw, c);
  return c;
}
const sCache = new Map();
function shipRec(cls, name) {
  const key = cls + '|' + name;
  if (sCache.has(key)) return sCache.get(key);
  let rec = SD.d[String(cls).toLowerCase()] || null;
  if (!rec && name) {
    if (!SDn) { SDn = {}; for (const k in SD.d) SDn[SD.d[k].n.toLowerCase()] = SD.d[k]; }
    rec = SDn[String(name).toLowerCase()] || null;
  }
  sCache.set(key, rec);
  return rec;
}
function loadData() {
  const get = (u, f) => fetch(u).then(r => r.ok ? r.json() : null).then(j => { if (j) f(j); }).catch(() => {});
  return Promise.all([
    get('/daten/waffen.json', j => { WD = j; wCache.clear(); STAND = DATUM((j.meta && j.meta.stand) || STAND); }),
    get('/daten/schiffe.json', j => { SD = j; SDn = null; sCache.clear(); })
  ]);
}

// ---------------------------------------------------------------- Modell: ein Datenpaket auf kurze Namen bringen
function derive(f) {
  const a = f.actor || {}, s = a.state || {}, v = f.vehicle && f.vehicle.state || null;
  M.ok = true; M.f = f; M.vit = a.vitals || {}; M.ast = s; M.env = a.environment || {}; M.loc = s.location || null;
  M.loco = en(s.locomotion); M.op = en(s.operatorMode); M.role = en(s.crewRole);
  M.vs = v; M.foot = !v;
  const fl = v && v.flight || null;
  M.ins = fl && fl.instruments || null; M.set = fl && fl.settings || null; M.fst = fl && fl.state || null;
  LEUCHTEN.neu(v); // Triebwerksmeldungen zählen nur im SCM-Modus (gemeinsam.js)
  M.pw = v && v.power || null; M.an = LEUCHTEN.meld(v); M.sh = v && v.shields || null;
  M.eg = CFG.pw !== false && v && ENERGIE.art(M.op) ? ENERGIE.luecke(v) : ''; // Bergbau oder Bergung gewählt, aber Energie aus: 'pp' oder 'wp'
  M.hull = v && isN(v.health) ? v.health : null;
  M.mm = v && v.masterMode ? en(v.masterMode.mode) : ''; M.mmSp = !!(v && v.masterMode && v.masterMode.spooled);
  M.qt = v && v.quantumTravel || null; M.qts = M.qt ? en(M.qt.state) : '';
  M.doors = v && v.doors || null; M.wp = f.weapons || null;
  M.landed = !!(M.fst && M.fst.isLanded);
  M.gear = M.fst && M.fst.gear ? en(M.fst.gear) : '';
  // Höhen: Das Spiel meldet im freien Raum teils die größte darstellbare Zahl statt „kein Wert“. Solche Werte gelten als nicht vorhanden.
  M.near = !!(M.ins && isN(M.ins.altitude) && Math.abs(M.ins.altitude) < 1e9);
  { const ra = M.ins ? M.ins.radarAltitude : null; M.ralt = isN(ra) && ra > 0 && ra < 1e9 ? ra : null; }
  M.game = f.game || {}; M.dbg = M.game.debug || null; M.gs = en(M.game.state);
  M.cls = v ? (v.className || '') : ''; M.name = v ? (v.name || v.className || '') : '';
  M.ship = v ? shipRec(M.cls, M.name) : null;
  M.misl = M.an ? en(M.an.misl) : '';
  M.now = Date.now();
  M.blink = CALM || CFG.anim === false ? 0 : (M.now / 400 | 0) & 1;
  M.auto = autoMode();
}
function autoMode() {
  if (M.foot) return 'FUSS';
  // Bergbau und Bergung gehen vor dem Turm: Im Turm einer MOLE sitzt man am Bergbaulaser, nicht an einem Geschütz (gemeinsam.js)
  const arbeit = PLATZ.arbeit(M.op, M.role, M.ship);
  if (arbeit) return arbeit === 'mine' ? 'BERGBAU' : 'BERGUNG';
  if (M.op === 'TURRET' || M.role === 'GUNNER') return 'TURRET';
  switch (M.op) {
    case 'COMBAT': return 'KAMPF';
    case 'MISSILE': return 'KAMPF'; // die Raketen gehören zur Ansicht Kampf
    case 'SCANNING': return 'SCAN';
    case 'REFUEL': return 'TANKEN';
    case 'QUANTUM_NAVIGATION': return 'QT';
  }
  if (M.qts === 'ALIGNING' || M.qts === 'TRAVELING') return 'QT';
  return M.landed ? 'BODEN' : 'FLUG';
}

// ---------------------------------------------------------------- Meldungen, Protokoll, Sitzung
let msgTimer = 0;
function msg(text, warn) {
  text = T(text);
  const e = $id('msg');
  e.textContent = text; e.className = warn === 2 ? 'r' : warn ? 'a' : ''; // warn: 1 gelb, 2 rot
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { e.textContent = ''; }, 5000);
}
const LOG = []; let logV = 0;
function logAdd(s, c) { LOG.push({t: hhmm(new Date()), s, c: c || ''}); if (LOG.length > 60) LOG.shift(); logV++; }
const SES = {start: Date.now(), vmax: 0, gmax: 0, fly: 0, jumps: 0, deaths: 0, dmin: 1, last: 0, qts: '', misl: '', mode: '', land: null, from: '', landAt: 0, airAt: 0, later: false};
function track() {
  const now = M.now, dt = SES.last ? Math.min(1, (now - SES.last) / 1000) : 0;
  SES.last = now;
  histTick();
  if (M.vs && M.ins) {
    if (M.ins.speed > SES.vmax && M.qts !== 'TRAVELING') SES.vmax = M.ins.speed;
    const g = M.ins.gMeter; if (g && g.current > SES.gmax) SES.gmax = g.current;
    if (!M.landed) SES.fly += dt;
    if (M.hull != null && M.hull < SES.dmin) SES.dmin = M.hull;
    if (M.hull != null && SES.hcls === M.cls && SES.hull != null && SES.hull - M.hull >= 0.02 && CFG.ruck && !CALM) shake(); // Rumpf hat in einem Paket zwei Prozent verloren
    SES.hull = M.hull; SES.hcls = M.cls;
    if (M.landed !== SES.land) { if (SES.land != null) logAdd(M.landed ? 'Gelandet' : 'Abgehoben'); SES.land = M.landed; SES.landAt = M.landed ? now : 0; SES.airAt = M.landed ? 0 : now; }
    if (!M.landed && SES.airAt && now - SES.airAt > 3000) SES.later = false; // erst nach drei Sekunden in der Luft fragt die Leiste beim nächsten Aufsetzen wieder
  } else { SES.land = null; SES.landAt = 0; SES.hull = null; }
  if (M.qts !== SES.qts) {
    if ((M.qts === 'ALIGNING' || M.qts === 'TRAVELING') && SES.qts !== 'ALIGNING') { const h = M.loc && M.loc.hierarchy || []; SES.from = h.length ? (h[h.length - 1].displayName || h[h.length - 1].id || '') : ''; }
    if (M.qts === 'TRAVELING') { SES.jumps++; logAdd('Quantensprung' + (M.qt.destination ? ' nach ' + M.qt.destination.displayName : '')); } SES.qts = M.qts; }
  if (M.misl !== SES.misl) {
    if (M.misl.indexOf('MAJOR') === 0) { logAdd('Raketenwarnung', 'r'); beep(); } else if (M.misl.indexOf('MINOR') === 0) logAdd('Rakete erfasst uns', 'a');
    SES.misl = M.misl;
  }
  // Energie-Warnung: einmal je Wechsel melden, auch wenn die Seite Bergbau oder Bergung gerade nicht zu sehen ist
  const eg = M.eg ? M.eg + M.op : '';
  if (eg !== SES.eg) { SES.eg = eg; if (M.eg) { const tx = ENERGIE.txt[M.eg][ENERGIE.art(M.op)]; logAdd(tx, M.eg === 'pp' ? 'r' : 'a'); msg(tx, 1); if (M.eg === 'pp') beep(); } }
}
const EV = {ACTOR_SPAWN: 'Im Universum erschienen', ACTOR_DEAD: 'Gestorben', ACTOR_ENTER_SEAT: 'Platz genommen', ACTOR_LEAVE_SEAT: 'Sitz verlassen', ACTOR_RESPAWN: 'Neu erschienen', ACTOR_DOWNED: 'Kampfunfähig'};
function onEvents(e) { for (const k of e.k || []) { if (k === 'ACTOR_DEAD') SES.deaths++; logAdd(EV[k] || k, k === 'ACTOR_DEAD' || k === 'ACTOR_DOWNED' ? 'r' : ''); } }
let actx = null;
function beep() {
  if (!CFG.ton) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < 3; i++) { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.value = 1320; g.gain.value = 0.06; o.connect(g); g.connect(actx.destination); const t0 = actx.currentTime + i * 0.22; o.start(t0); o.stop(t0 + 0.12); }
  } catch (e) {}
}

// ---------------------------------------------------------------- Hinweisleiste: Raketenwarnung und Nachfrage nach der Landung
// Was das Schiff nach der Landung brauchen könnte. Die Schwellen gelten auch für die Seite BODEN.
function cmCount(M) { let dc = null, ns = null; for (const c of (M.wp && M.wp.countermeasures) || []) { const ty = en(c.type); if (ty === 'DECOY') dc = c.amount; else if (ty === 'NOISE') ns = c.amount; } return [dc, ns]; }
// needs listet, was nach der Landung zu warten wäre: [Bezeichnung, Wert, Art]. Die Schwellen gelten auch für die Seite BODEN.
const COMP = [['pwr', LX('Energie', 'Power')], ['wpn', 'Waffen'], ['thr', 'Triebwerke'], ['shld', 'Schildgeneratoren'], ['cool', 'Kühlung'], ['qdrv', 'Quantum-Antrieb'], ['radr', 'Radar']];
function needs(M) {
  const out = [], I = M.ins || {}, hu = M.hull, h = I.hydrogenFuel, q = I.quantumFuel;
  if (hu != null && hu < 0.995) out.push(['Rumpf', pc(hu) + ' %', 'Reparatur']);
  if (isN(h) && h < 0.9) out.push(['Wasserstoff', pc(h) + ' %', 'Tanken']);
  if (isN(q) && q < 0.9) out.push(['Quantum', pc(q) + ' %', 'Tanken']);
  if (M.an) { const bad = COMP.filter(c => /MINOR|MAJOR/.test(en(M.an[c[0]]))).map(c => T(c[1])); if (bad.length) out.push(['Störungen', bad.join(', '), 'Reparatur']); }
  const cm = M.ship && M.ship.cm, c = cmCount(M);
  const lo = (v, cap) => v != null && (cap ? v < cap : v < 5); // unter dem Bestand ab Werk, sonst unter fünf Stück
  if (lo(c[0], cm && cm[0]) || lo(c[1], cm && cm[1])) out.push(['Täuschkörper', 'Decoy ' + (c[0] == null ? '--' : c[0]) + ', Noise ' + (c[1] == null ? '--' : c[1]), 'Nachladen']);
  return out;
}
const needCats = n => { const out = []; for (const x of n) if (out.indexOf(x[2]) < 0) out.push(x[2]); return out; };
let noteSig = '', svcSig = '';
// Leiste oben: Raketenwarnung. Sie löst nichts aus, sie zeigt nur an.
function note() {
  let kind = '', head = '', text = '', blink = 0;
  if (M.ok && M.vs) {
    const maj = M.misl.indexOf('MAJOR') === 0, min = M.misl.indexOf('MINOR') === 0;
    if (maj || min) {
      const c = cmCount(M), have = (c[0] == null ? '' : ' Decoy ' + c[0]) + (c[1] == null ? '' : (c[0] == null ? ' ' : ', ') + 'Noise ' + c[1]);
      kind = maj ? 'r' : 'a'; blink = maj ? M.blink : 0;
      head = T(maj ? 'RAKETE IM ANFLUG' : 'RAKETE ERFASST UNS');
      text = T(maj ? 'Täuschkörper auswerfen und Kurs hart ändern.' : 'Täuschkörper bereithalten.') + (have ? ' ' + T('An Bord:') + have + '.' : '');
    }
  }
  const sig = kind + blink + head + text;
  if (sig !== noteSig) {
    noteSig = sig;
    const e = $id('note');
    e.hidden = !kind; e.className = kind + (blink ? ' dk' : '');
    document.body.classList.toggle('alarm', kind === 'r'); $id('alarm').className = blink ? 'dk' : '';
    if (kind) { $id('noteT').textContent = head; $id('noteS').textContent = text; }
  }
  service(!!kind);
}
// Karte „Gelandet. Wartung?“: zwei Sekunden nach dem Aufsetzen, im Pilotensitz, und je nach Einstellung nur in Waffenruhezonen.
// Ob ein Landeplatz Wartung anbietet, meldet das Spiel nicht. Waffenruhezonen (Stationen, Raumhäfen, Landezonen) sind die beste Näherung.
function service(busy) {
  let n = null;
  if (!busy && M.ok && M.vs && CFG.wart !== 'aus' && M.landed && SES.landAt && M.now - SES.landAt > 2000 && !SES.later && !ST.edit
    && (!M.role || M.role === 'PILOT' || M.role === 'UNSPECIFIED') && (CFG.wart === 'immer' || !!(M.loc && M.loc.armisticeZone))) { n = needs(M); if (!n.length) n = null; }
  const sig = n ? n.map(x => x[0] + x[1]).join('|') : '';
  if (sig === svcSig) return;
  svcSig = sig;
  const e = $id('svc');
  e.hidden = !n;
  if (n) $id('svcL').innerHTML = n.map(x => `<span>${esc(T(x[0]))} <b>${esc(x[1])}</b></span>`).join('');
}
// Kurzes Ruckeln der Anzeigen bei einem Treffer am Rumpf. Eigener Schalter, in der MFD-Ansicht ab Werk aus.
function shake() {
  const g = $id('grid');
  g.classList.remove('ruck'); void g.offsetWidth; g.classList.add('ruck');
  clearTimeout(shake.t); shake.t = setTimeout(() => g.classList.remove('ruck'), 400);
}

// ---------------------------------------------------------------- Warnungen zum Quantumantrieb (gemeinsam.js: QWARN)
// Endet ein Sprung vorzeitig, steht drei Sekunden ein großer roter Hinweis in der Mitte, mit Ton, wenn die Töne an sind. Wird der
// NAV-Modus nicht bereit, zeigt es dezent ein rotes Feld in der Kopfzeile, solange es anhält; dazu einmal die Fußzeile und das Protokoll.
// Beides zeigt nur an und schaltet nichts. Die Ursache meldet das Spiel nicht, darum heißt es „mögliche“ Interdiction und Sperre.
let qabT = 0, navSig = '';
function quantumWarn(f) {
  const w = M.ok ? QWARN.neu(f, M.ship, {ab: CFG.qab !== false, nav: CFG.navh !== false}) : {ab: false, nav: false};
  if (!M.ok) QWARN.leer();
  if (w.ab) {
    const x = QWARN.bannerText(dist), e = $id('qab');
    e.firstElementChild.textContent = T(x[0]); e.lastElementChild.textContent = x[1];
    e.hidden = false; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show');
    clearTimeout(qabT); qabT = setTimeout(() => { e.hidden = true; e.classList.remove('show'); }, QWARN.DAUER);
    if (CFG.ton) ALARMTON.sprung();
    logAdd('Quantensprung abgebrochen', 'r');
  }
  const k = M.ok && M.vs ? QWARN.navKurz() : '';
  if (w.nav && k) { logAdd(k, 'r'); const x = QWARN.navText(); if (x) msg(T(x[0]) + '. ' + x[1], 2); }
  if (k !== navSig) { navSig = k; const c = $id('cnav'); c.hidden = !k; if (k) c.querySelector('b').textContent = T(k).toUpperCase(); }
}

// ---------------------------------------------------------------- Aktionen
const ACT_TXT = {ok: 'Gesendet', disabled: 'Aktionen sind ausgeschaltet (Optionen oder Spieloption „Game Telemetry Actions“)', blocked: 'Diese Aktion ist gesperrt', confirm_required: 'Zum Bestätigen halten',
  unknown_action: 'Das Spiel bietet diese Aktion nicht an', map_inactive: 'Gerade nicht möglich (falscher Sitz oder Modus)', rate_limited: 'Zu schnell hintereinander', failed: 'Das Spiel hat die Aktion abgelehnt',
  hold_not_allowed: 'Halten ist hier nicht erlaubt', filtered: 'Vom Spiel gesperrt', rpc_error: 'Keine Verbindung zum Spiel'};
function act(name, hold, confirm) {
  if (!name) return;
  const mm = M.mm; QWARN.gesendet(name); // wer von hier aus den Sprung beendet, bekommt keine Warnung „abgebrochen“
  if (ST.demo) { demoAct(name); msg('Demo: ' + name); return; }
  fetch('/api/aktion', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name, hold: hold || 0, confirm: !!confirm})})
    .then(r => r.json()).then(j => { msg(ACT_TXT[j.status] || j.status, j.status !== 'ok'); if (j.status === 'ok') QWARN.wirkte(name, mm); else logAdd(name + ': ' + T(ACT_TXT[j.status] || j.status), 'a'); })
    .catch(() => msg('Das Programm SC Cockpit antwortet nicht', 1));
}
const can = a => ST.demo || ST.acts.has(a);
const EG_KNOPF = {pp: 'ENERGIE EINSCHALTEN', wp: 'WAFFEN EINSCHALTEN'}; // Knopf im Kopf der Seiten Bergbau und Bergung

// ---------------------------------------------------------------- Eine Anzeige (MFD)
const PAGES = {}, ORDER = [];
function page(id, def) { def.id = id; PAGES[id] = def; ORDER.push(id); }
const KW = 1000 / 6;
let uid = 0;

class Mfd {
  constructor(slot) {
    this.slot = slot; this.pid = ''; this.page = null; this.upd = null; this.n = 0; this.kst = [9, 9, 9, 9, 9, 9]; this.picker = false; this.mode = ''; this.hold = null;
    const el = this.el = document.createElement('section');
    el.className = 'mfd';
    let keys = '';
    for (let i = 0; i < 6; i++) {
      const x = i * KW;
      keys += `<g class="k0" data-r="k${i}" data-k="${i}">${rc(x + 5, 936, KW - 10, 58, 'kbg', '', 4)}<text class="kt" x="${x + KW / 2}" y="975" data-r="k${i}a"></text><text class="kt" x="${x + KW / 2}" y="989" data-r="k${i}b"></text>`
        + `<path class="lf" d="M${x + KW / 2} 1000v10"/>${rc(x + 12, 1014, KW - 24, 56, 'kc', 'c' + i, 8)}${hit(x, 930, KW, 150, '')}</g>`;
    }
    el.innerHTML = `<svg viewBox="0 0 1000 1080" preserveAspectRatio="xMidYMid meet" role="img">${rc(0, 0, 1000, 1000, 'scr', '', 12)}`
      + `${rc(0, 0, 200, 56, 'hb', 'hb', 6)}<text class="ht" x="16" y="42" data-r="ht"></text>${t(984, 40, '', 's1 d e', 'hs')}${t(584, 40, '', 's1 e b', 'hw')}`
      + `<g data-r="hm" class="off" data-f="mode">${rc(600, 6, 384, 46, 'frm', 'hmb', 4)}${t(792, 39, '', 's1 mi', 'hmt')}${hit(590, 0, 410, 62, '')}</g>`
      + `<path class="lf" d="M0 62H1000M0 928H1000"/><g data-r="pg"></g><g data-r="sb" class="off">${t(500, 440, '', 's4 mi d', 'sb1')}${t(500, 510, '', 's1 mi d', 'sb2')}${t(500, 550, '', 's1 mi d', 'sb3')}</g>`
      + `<g data-r="ks">${keys}</g><g data-r="ov" class="pk"></g></svg>`;
    this.svg = el.firstChild;
    this.b = bind(this.svg);
    this.pg = this.b.E.pg; this.ov = this.b.E.ov;
    this.svg.addEventListener('pointerdown', e => this.down(e));
    const end = () => this.release();
    this.svg.addEventListener('pointerup', end); this.svg.addEventListener('pointercancel', end); this.svg.addEventListener('pointerleave', end);
    this.svg.addEventListener('contextmenu', e => e.preventDefault());
  }
  mount(pid) {
    const p = PAGES[pid] || PAGES.log;
    this.idle();
    this.pid = p.id; this.page = p; this.n = 0;
    this.pg.textContent = '';
    this.upd = p.make(this.pg, this) || null;
    const b = this.b;
    const title = T(p.t); b.T('ht', title); b.W('hb', 32 + title.length * 22.2);
    b.C('hm', p.mode ? '' : 'off'); b.T('hs', ''); b.T('hw', '');
    for (let i = 0; i < 6; i++) {
      const k = i ? p.keys && p.keys[i - 1] : {l: 'SEITE'};
      const parts = k ? T(k.l).split('|') : ['', ''];
      b.T('k' + i + 'a', parts[0]); b.T('k' + i + 'b', parts[1] || '');
      b.A('k' + i + 'a', 'y', parts[1] ? 961 : 975);
    }
    this.closePicker();
    this.update(true);
  }
  idle() { if (this.upd && this.upd.off) this.upd.off(); }
  standby(a, b2, c) { this.idle(); const b = this.b; b.C('sb', ''); b.C('pg', 'off'); b.T('sb1', a); b.T('sb2', b2 || ''); b.T('sb3', c || ''); }
  update(force) {
    const p = this.page, b = this.b;
    if (!p || this.picker) return;
    if (!M.ok && !p.frei) { this.standby(SB[0], SB[1], SB[2]); this.keys(); return; }
    if (!force && (++this.n % (p.rate || 2))) return;
    if (p.need === 'v' && !M.vs) this.standby('KEIN FAHRZEUG', 'Diese Seite braucht ein Schiff oder Fahrzeug.');
    else {
      b.C('sb', 'off'); b.C('pg', '');
      if (p.kopf) { const title = T(p.kopf(M)); b.T('ht', title); b.W('hb', 32 + title.length * 22.2); } // Seite, deren Überschrift vom Schiff abhängt
      if (this.upd) try { this.upd(M); } catch (e) { MESS.fehler(e); } // eine fehlerhafte Seite hält die anderen nicht an
    }
    if (p.mode) { // Kopf der Seite: Modus und, wenn er läuft, aber die Energie fehlt, die Warnung samt Knopf zum Einschalten
      const on = M.ok && M.op === p.mode.op, eg = on ? M.eg : '';
      b.T('hmt', eg ? EG_KNOPF[eg] : on ? 'MODUS AKTIV' : 'MODUS EINSCHALTEN'); b.C('hmb', eg ? 'box ' + (eg === 'pp' ? 'r' : 'a') : on ? 'box' : 'frm'); b.C('hmt', on ? 's1 mi k b' : 's1 mi');
      b.T('hw', eg ? ENERGIE.kopf[eg].toUpperCase() : ''); b.C('hw', 's1 e b ' + (eg === 'pp' ? 'r' : 'a'));
    }
    else if (p.sub) b.T('hs', p.sub(M));
    this.keys();
  }
  keys() {
    const p = this.page, b = this.b, ks = this.kst, live = (M.ok || p.frei) && !(p.need === 'v' && !M.vs);
    for (let i = 1; i < 6; i++) {
      const k = p.keys && p.keys[i - 1];
      let s = 3;
      if (k && !(k.show && live && !k.show(M))) {
        const a = typeof k.a === 'function' ? (live ? k.a(M) : '') : k.a;
        s = (a && !can(a)) || !live ? 2 : (k.on && k.on(M)) ? (k.warn ? 4 : 1) : 0;
      }
      if (ks[i] !== s) { ks[i] = s; b.C('k' + i, 'k' + s); }
    }
    const s0 = this.picker ? 1 : 0;
    if (ks[0] !== s0) { ks[0] = s0; b.C('k0', 'k' + s0); }
  }
  down(e) {
    const el = e.target.closest('[data-k],[data-a],[data-p],[data-pa],[data-f]');
    if (!el || ST.edit) return;
    e.preventDefault();
    if (el.hasAttribute('data-pa')) { this.all = !this.all; this.picker = false; return this.openPicker(); } // Wahl gilt für eine oder für alle Ansichten
    if (el.hasAttribute('data-k')) return this.press(+el.getAttribute('data-k'));
    if (el.hasAttribute('data-p')) return this.pick(el.getAttribute('data-p'));
    if (el.hasAttribute('data-f')) {
      const f = el.getAttribute('data-f');
      if (f === 'mode') { const pm = this.page.mode; if (pm) act(M.ok && M.op === pm.op && M.eg ? ENERGIE.akt(M.eg, can) : pm.act); return; } // ein Tipp, eine Aktion
      if (this.page.fn && this.page.fn[f]) { this.page.fn[f](el, this); this.update(true); }
      return;
    }
    const a = el.getAttribute('data-a');
    if (el.hasAttribute('data-c')) { // gefährliche Aktion: erst nach 1,2 s Halten
      const bar = this.pg.querySelector('[data-hold="' + a + '"]');
      const t0 = performance.now();
      this.hold = setInterval(() => {
        const r = (performance.now() - t0) / 1200;
        if (bar) bar.setAttribute('width', Math.round(clamp(r, 0, 1) * +bar.getAttribute('data-w')));
        if (r >= 1) { this.release(); act(a, 0, true); }
      }, 60);
      this.holdBar = bar;
      return;
    }
    act(a, +el.getAttribute('data-h') || 0);
  }
  release() { if (this.hold) { clearInterval(this.hold); this.hold = null; if (this.holdBar) this.holdBar.setAttribute('width', 0); } }
  press(i) {
    const cap = this.b.E['c' + i];
    cap.setAttribute('class', 'kc dn'); setTimeout(() => cap.setAttribute('class', 'kc'), 140);
    if (i === 0) return this.picker ? this.closePicker(true) : this.openPicker();
    if (this.picker) return;
    const k = this.page.keys && this.page.keys[i - 1];
    if (!k || (!M.ok && !this.page.frei) || (this.page.need === 'v' && !M.vs) || (k.show && !k.show(M))) return;
    if (k.f) { k.f(M, this); this.update(true); return; }
    const a = typeof k.a === 'function' ? k.a(M) : k.a;
    if (!can(a)) { msg(ST.actWhy || ACT_TXT.unknown_action, 1); return; }
    act(a, k.hold || 0);
  }
  openPicker() {
    let h = rc(0, 64, 1000, 862, 'scr') + t(24, 112, 'Seite für diese Anzeige wählen', 's1 d')
      + `<g class="${this.all ? 'on' : ''}" data-pa="1">${rc(560, 74, 420, 50, 'pb', '', 4)}${t(770, 109, this.all ? 'GILT IN ALLEN ANSICHTEN' : 'NUR IN DIESER ANSICHT', 's1 mi')}${hit(550, 66, 440, 62, '')}</g>`;
    const ids = ORDER.concat(['*']);
    // Vier Spalten. Die Zeilen teilen sich die Höhe bis zur Tastenbeschriftung, damit auch eine achte Zeile nicht über die Tasten ragt.
    const dy = Math.min(112, Math.floor(794 / Math.ceil(ids.length / 4))), hh = dy - 12;
    ids.forEach((id, i) => {
      const x = 20 + (i % 4) * 242, y = 132 + Math.floor(i / 4) * dy;
      const nm = T(id === '*' ? 'STANDARD' : PAGES[id].t);
      h += `<g class="${id === this.pid ? 'on' : ''}" data-p="${id}">${rc(x, y, 232, hh, 'pb', '', 4)}${t(x + 116, y + hh / 2 + 11, nm, (nm.length > 10 ? 's1 mi' : 's2 mi') + (id === '*' || id === 'aus' ? ' d' : ''))}${hit(x, y, 232, hh, '')}</g>`;
    });
    this.ov.innerHTML = h; this.picker = true; this.b.C('pg', 'off'); this.b.C('sb', 'off'); this.keys();
  }
  closePicker(redraw) { if (this.picker) { this.ov.textContent = ''; this.picker = false; this.all = false; if (redraw) this.update(true); } }
  pick(id) {
    // Gemerkt wird je Format (hoch oder quer) und Ansicht. So bleibt die Wahl, auch wenn sich die Fenstergröße ändert.
    for (const mode of this.all ? MODE_IDS : [ST.mode]) {
      const key = ORI + '|' + mode, ov = CFG.assign[key] || (CFG.assign[key] = {});
      if (id === '*') delete ov[this.slot]; else {
        for (const k of Object.keys(ov)) if (ov[k] === id && id !== 'aus') delete ov[k]; // jede Seite nur einmal je Ansicht
        ov[this.slot] = id;
      }
    }
    saveCfg(); this.closePicker(); assignPages(true);
  }
}
let SB = ['BEREIT', '', ''];

// ---------------------------------------------------------------- Aufteilung und Ansichten
const PRESETS = [
  {id: 'H12', o: 'h', c: 3, r: 4, n: 12, t: 'Hochkant, 3 × 4 Anzeigen'}, {id: 'H9', o: 'h', c: 3, r: 3, n: 9, t: 'Hochkant, 3 × 3 Anzeigen'}, {id: 'H8', o: 'h', c: 2, r: 4, n: 8, t: 'Hochkant, 2 × 4 Anzeigen'},
  {id: 'H6', o: 'h', c: 2, r: 3, n: 6, t: 'Hochkant, 2 × 3 Anzeigen'}, {id: 'H4', o: 'h', c: 2, r: 2, n: 4, t: 'Hochkant, 2 × 2 Anzeigen'}, {id: 'H3', o: 'h', c: 2, r: 3, n: 3, big: 1, t: 'Hochkant, 1 große und 2 kleine'},
  {id: 'H2', o: 'h', c: 1, r: 2, n: 2, t: 'Hochkant, 2 untereinander'}, {id: 'H1', o: 'h', c: 1, r: 1, n: 1, t: 'Eine Anzeige'},
  {id: 'Q12', o: 'q', c: 6, r: 2, n: 12, t: 'Quer, 6 × 2 Anzeigen'}, {id: 'Q10', o: 'q', c: 5, r: 2, n: 10, t: 'Quer, 5 × 2 Anzeigen'}, {id: 'Q8', o: 'q', c: 4, r: 2, n: 8, t: 'Quer, 4 × 2 Anzeigen'}, {id: 'Q6', o: 'q', c: 3, r: 2, n: 6, t: 'Quer, 3 × 2 Anzeigen'},
  {id: 'Q5', o: 'q', c: 4, r: 2, n: 5, big: 1, t: 'Quer, 1 große und 4 kleine'}, {id: 'Q4', o: 'q', c: 4, r: 1, n: 4, t: 'Quer, 4 nebeneinander'}, {id: 'Q3', o: 'q', c: 3, r: 1, n: 3, t: 'Quer, 3 nebeneinander'},
  {id: 'Q2', o: 'q', c: 2, r: 1, n: 2, t: 'Quer, 2 nebeneinander'}, {id: 'Q1', o: 'q', c: 1, r: 1, n: 1, t: 'Eine Anzeige'}
];
// Seiten je Ansicht, die wichtigsten zuerst. Wie viele davon sichtbar sind, bestimmt die Aufteilung.
const SETS = {
  FLUG: ['pfd', 'sys', 'nav', 'schild', 'ifcs', 'ort', 'tueren', 'srv', 'daten', 'auftrag', 'sitzung', 'log'],
  KAMPF: ['waffen', 'schild', 'abwehr', 'pfd', 'sys', 'raketen', 'ifcs', 'srv', 'nav', 'daten', 'sitzung', 'log'],
  TURRET: ['turret', 'nav', 'waffen', 'schild', 'pfd', 'ort', 'auftrag', 'srv', 'daten', 'vital', 'sitzung', 'log'], // ohne Täuschkörper und Komponenten
  SCAN: ['scan', 'pfd', 'nav', 'sys', 'ort', 'schild', 'ifcs', 'srv', 'auftrag', 'daten', 'sitzung', 'log'],
  BERGBAU: ['bergbau', 'sys', 'pfd', 'schild', 'nav', 'ort', 'tueren', 'srv', 'auftrag', 'daten', 'sitzung', 'log'],
  BERGUNG: ['bergung', 'sys', 'pfd', 'schild', 'nav', 'ort', 'tueren', 'srv', 'auftrag', 'daten', 'sitzung', 'log'],
  TANKEN: ['tanken', 'nav', 'sys', 'pfd', 'schild', 'tueren', 'ort', 'srv', 'auftrag', 'daten', 'sitzung', 'log'],
  QT: ['nav', 'pfd', 'sys', 'ort', 'schild', 'auftrag', 'srv', 'daten', 'ifcs', 'tueren', 'sitzung', 'log'],
  BODEN: ['boden', 'tueren', 'sys', 'nav', 'daten', 'ort', 'auftrag', 'srv', 'schild', 'vital', 'sitzung', 'log'],
  FUSS: ['ausr', 'vital', 'ort', 'auftrag', 'emotes', 'srv', 'sitzung', 'log', 'aus', 'aus', 'aus', 'aus'],
  TRADING: ['handel', 'hlog', 'fin', 'ort', 'nav', 'auftrag', 'srv', 'sys', 'daten', 'pfd', 'sitzung', 'log'],
  INVENTAR: ['bp', 'flotte', 'ausr', 'ort', 'auftrag', 'nav', 'srv', 'sys', 'daten', 'pfd', 'sitzung', 'log']
};
// Im Raketenmodus des Spiels rücken in der Ansicht Kampf die Raketen nach vorn, in der Reihenfolge der früheren Ansicht Raketen
// (bis 5.5 eine eigene Ansicht). Eigene Seitenwahl für Kampf gilt in beiden Reihenfolgen.
const KAMPF_RAK = ['raketen', 'abwehr', 'schild', 'pfd', 'waffen', 'sys', 'ifcs', 'srv', 'nav', 'daten', 'sitzung', 'log'];
const MODES = [['FLUG', 'Flug'], ['KAMPF', 'Kampf'], ['TURRET', 'Turret'], ['SCAN', 'Scan'], ['BERGBAU', 'Bergbau'], ['BERGUNG', 'Bergung'], ['TANKEN', 'Tanken'], ['QT', 'Quantum'], ['BODEN', 'Boden'], ['FUSS', 'Zu Fuß'], ['TRADING', 'Trading'], ['INVENTAR', 'Inventar']];
const MFDS = [];
let LAY = PRESETS[1], ORI = 'h', TILES = null;
// Freie Anordnung: ein Raster, 60 Einheiten breit. Eine Anzeige ist 1,08-mal so hoch wie breit.
// Gespeichert wird je Format (h/q), auf Wunsch zusätzlich je Ansicht (h|FLUG). Gerechnet wird nur beim Ändern und bei neuer Fenstergröße.
const UW = 60, HR = 1.08, WMIN = 10, ED = {tiles: null, scope: 'all'};
const gridBox = () => { const g = $id('grid'); return {g, W: g.clientWidth, H: g.clientHeight, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16}; };
function cleanTiles(t) {
  if (!Array.isArray(t)) return null;
  const out = [];
  for (const x of t) { if (!x || !isN(x.x) || !isN(x.y) || !isN(x.w)) continue; const w = clamp(Math.round(x.w), WMIN, UW); out.push({x: clamp(x.x, 0, UW - w), y: Math.max(0, x.y), w}); if (out.length >= 12) break; }
  return out.length ? out : null;
}
function freeTiles(o, mode) { // erst die Anordnung der Ansicht, dann die allgemeine
  if (CFG.lay[o] !== 'frei') return null;
  return CFG.frei[o + '|' + mode] || CFG.frei[o] || null;
}
// Kacheln einer festen Aufteilung: Ausgangspunkt, wenn jemand frei anordnet
function presetTiles(p) {
  const cw = UW / p.c, ch = cw * HR, out = [], busy = new Set();
  if (p.big) { out.push({x: 0, y: 0, w: 2 * cw}); for (const k of ['0,0', '1,0', '0,1', '1,1']) busy.add(k); }
  for (let r = 0; r < p.r && out.length < p.n; r++) for (let c = 0; c < p.c && out.length < p.n; c++) if (!busy.has(c + ',' + r)) out.push({x: c * cw, y: r * ch, w: cw});
  return out;
}

// Maßstab einer Anzeige in einer Aufteilung (1 = 1000 Pixel breit) samt Zellengröße
function cellFit(p, W, H, rem) {
  const gap = 0.4 * rem, mp = 0.8 * rem + 2, cw = (W - rem - gap * (p.c - 1)) / p.c, ch = (H - 0.8 * rem - gap * (p.r - 1)) / p.r;
  return {cw, ch, gap, mp, s: Math.min((cw - mp) / 1000, (ch - mp) / 1080)};
}
function fitPreset(W, H, rem) {
  const o = W >= H ? 'q' : 'h';
  const want = CFG.lay[o], cand = [];
  for (const p of PRESETS) {
    if (p.o !== o) continue;
    if (p.id === want) return p;
    if (p.big) continue;
    const f = cellFit(p, W, H, rem);
    // Nutzen: viele Anzeigen, die gut lesbar sind und ihre Zelle ausfüllen
    cand.push({p, s: f.s, u: p.n * Math.pow(Math.min(f.s, 0.62), 2) * (1000 * f.s * 1080 * f.s) / (f.cw * f.ch)});
  }
  const ok = cand.filter(c => c.s >= 0.42); // darunter wird die Schrift zu klein
  if (ok.length) return ok.sort((a, b) => b.u - a.u)[0].p;
  const max = Math.max.apply(null, cand.map(c => c.s));
  return cand.filter(c => c.s >= max * 0.85).sort((a, b) => b.p.n - a.p.n)[0].p; // sehr kleine Bildschirme
}
// placeTiles setzt die Anzeigen der freien Anordnung. Sie wird als Ganzes so groß wie möglich und mittig gezeigt.
function placeTiles() {
  const {W, H, rem} = gridBox(), pad = 0.5 * rem, gap = 0.4 * rem;
  let x0 = UW, x1 = 0, y1 = 0;
  for (const t of TILES) { x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x + t.w); y1 = Math.max(y1, t.y + t.w * HR); }
  const k = Math.min((W - 2 * pad) / UW, (H - 2 * pad) / y1);
  const ox = (W - (x1 - x0) * k) / 2 - x0 * k + gap / 2, oy = Math.max(pad, (H - y1 * k) / 2) + gap / 2;
  TILES.k = k; TILES.ox = ox; TILES.oy = oy;
  MFDS.forEach((m, i) => {
    const t = TILES[i], st = m.el.style;
    st.left = Math.round(ox + t.x * k) + 'px'; st.top = Math.round(oy + t.y * k) + 'px';
    st.width = Math.floor(t.w * k - gap) + 'px'; st.height = Math.floor(t.w * HR * k - gap) + 'px';
  });
}
function applyLayout() {
  const {g, W, H, rem} = gridBox();
  ORI = W >= H ? 'q' : 'h';
  const tiles = ST.edit ? ED.tiles : cleanTiles(freeTiles(ORI, ST.mode));
  let n;
  if (tiles) {
    TILES = tiles; LAY = {id: 'frei', o: ORI, n: tiles.length, t: 'Eigene Anordnung'}; n = tiles.length;
    g.classList.add('frei'); g.style.gridTemplateColumns = g.style.gridTemplateRows = '';
  } else {
    TILES = null; LAY = fitPreset(W, H, rem); n = LAY.n;
    g.classList.remove('frei');
    g.style.gridTemplateColumns = `repeat(${LAY.c},minmax(0,1fr))`;
    g.style.gridTemplateRows = `repeat(${LAY.r},minmax(0,1fr))`;
  }
  while (MFDS.length < n) { const m = new Mfd(MFDS.length); MFDS.push(m); g.appendChild(m.el); }
  while (MFDS.length > n) { const m = MFDS.pop(); m.release(); m.idle(); m.el.remove(); }
  if (tiles) { for (const m of MFDS) m.el.classList.remove('big'); placeTiles(); }
  else {
    // Jede Anzeige bekommt genau die Größe ihres Bildschirms, damit der Rahmen eng anliegt.
    const p = LAY, f = cellFit(p, W, H, rem);
    MFDS.forEach((m, i) => {
      const big = !!p.big && i === 0, w = big ? 2 * f.cw + f.gap : f.cw, h = big ? 2 * f.ch + f.gap : f.ch, s = Math.min((w - f.mp) / 1000, (h - f.mp) / 1080);
      m.el.classList.toggle('big', big);
      m.el.style.left = m.el.style.top = '';
      m.el.style.width = Math.floor(1000 * s + f.mp) + 'px'; m.el.style.height = Math.floor(1080 * s + f.mp) + 'px';
    });
  }
  assignPages(true);
  if (ST.edit) editHandles();
}
function pagesFor(mode, n) {
  let base = mode === 'KAMPF' && ST.rak ? KAMPF_RAK : SETS[mode] || SETS.FLUG;
  // Schiff mit Quantum-Störgerät oder EMP (ST.ger): In Kampf steht die Seite Interdiction an zweiter Stelle. Sonst gehört sie zu keiner Ansicht.
  if (mode === 'KAMPF' && ST.ger) base = [base[0], 'inter'].concat(base.slice(1));
  const ov = CFG.assign[ORI + '|' + mode] || {}, out = [], used = new Set();
  for (let i = 0; i < n; i++) { const id = ov[i] && PAGES[ov[i]] && (ov[i] === 'aus' || !used.has(ov[i])) ? ov[i] : null; out.push(id); if (id) used.add(id); }
  let bi = 0;
  for (let i = 0; i < n; i++) if (!out[i]) { while (bi < base.length && base[bi] !== 'aus' && used.has(base[bi])) bi++; out[i] = base[bi] || 'aus'; used.add(out[i]); bi++; }
  return out;
}
function assignPages(force) {
  const ids = pagesFor(ST.mode, MFDS.length);
  MFDS.forEach((m, i) => { if (force || m.pid !== ids[i] || m.mode !== ST.mode) { m.mode = ST.mode; m.mount(ids[i]); } });
}
function setMode(mode) {
  if (mode === ST.mode || ST.edit) return; // beim Anordnen bleibt die Ansicht stehen
  const before = freeTiles(ORI, ST.mode);
  ST.mode = mode;
  if (freeTiles(ORI, mode) !== before) applyLayout(); else assignPages(false);
  modeBar();
}
function modeBar() {
  for (const b of $id('modes').children) {
    const id = b.dataset.m;
    b.className = (id === 'AUTO' ? !ST.pin : ST.pin === id) ? 'on' : (!ST.pin && id === ST.mode ? 'cur' : '');
  }
}
function buildModeBar() {
  const nav = $id('modes');
  nav.innerHTML = `<button type="button" data-m="AUTO" title="${esc(T('Ansicht folgt dem Spiel'))}">Auto</button>` + MODES.map(m => `<button type="button" data-m="${m[0]}">${esc(T(m[1]))}</button>`).join('');
  nav.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (ST.edit) return;
    ST.pin = b.dataset.m === 'AUTO' ? null : b.dataset.m;
    CFG.pin = ST.pin; saveCfg(); // die festgehaltene Ansicht gehört zum Profil und gilt auch nach dem Neustart
    if (ST.demo) demoScene(ST.pin || 'FLUG');
    if (ST.pin) setMode(ST.pin); else if (M.ok) setMode(M.auto); else if (ST.mode === 'TRADING' || ST.mode === 'INVENTAR') setMode('FLUG');
    modeBar();
  });
}

// ---------------------------------------------------------------- Datenfluss
let autoWant = '', autoCnt = 0, lastTop = 0, rakWant = false, rakCnt = 0;
function onFrame(f) {
  ST.frame = f; ST.frames++;
  derive(f);
  if ((M.gs === 'FRONT_END' || M.gs === 'LOADING') && !ST.demo) { M.ok = false; SB = M.gs === 'LOADING' ? ['LADEN', 'Das Spiel lädt.', ''] : ['HAUPTMENÜ', 'Sobald du im Universum bist, geht es los.', '']; }
  else track();
  if (M.ok && !ST.pin) { // Ansicht folgt dem Spiel, aber erst nach drei gleichen Paketen (kein Flackern)
    if (M.auto !== autoWant) { autoWant = M.auto; autoCnt = 0; } else if (++autoCnt >= 2 && autoWant !== ST.mode) setMode(autoWant);
  }
  // Raketenmodus im Spiel: Die Ansicht Kampf zeigt die Raketen zuerst, ebenfalls erst nach drei gleichen Paketen
  const rak = !!M.ok && M.op === 'MISSILE';
  if (rak !== rakWant) { rakWant = rak; rakCnt = 0; } else if (rak !== ST.rak && ++rakCnt >= 2 && !ST.edit) { ST.rak = rak; if (ST.mode === 'KAMPF') assignPages(false); }
  // Schiff mit Quantum-Störgerät oder EMP besetzt oder verlassen: Die Seite Interdiction kommt in Kampf dazu oder geht
  { const ger = !!(M.ok && M.vs && GERAET.von(M.ship)); if (ger !== ST.ger && !ST.edit) { ST.ger = ger; if (ST.mode === 'KAMPF') assignPages(false); } }
  quantumWarn(f);
  for (let i = 0; i < MFDS.length; i++) MFDS[i].update(false);
  note();
  if (M.now - lastTop > 900 || !M.ok) { lastTop = M.now || Date.now(); topBar(); }
}
function offline(a, b, c) { M.ok = false; SB = [a, b || '', c || '']; for (const m of MFDS) m.update(true); note(); topBar(); }
const STATE_TXT = {
  starting: ['START', 'Verbinde mit dem Programm.'], game_offline: ['WARTE AUF SPIEL', 'Starte Star Citizen und stelle in den Optionen', '„Game Telemetry“ auf Ja.'],
  need_passphrase: ['PASSPHRASE FEHLT', 'Keine Passphrase im Spielprofil gefunden.', 'Trage sie in den Optionen unter Verbindung ein.'], auth_failed: ['PASSPHRASE ABGELEHNT', 'Das Spiel hat die Passphrase nicht angenommen.', 'Aktuelle unter Optionen, Verbindung eintragen.'],
  no_passphrase_yet: ['SPIEL NICHT BEREIT', 'Das Spiel hat noch keine Passphrase erzeugt.', 'Öffne im Spiel die Optionen (Comms, FOIP, VR).'], schema_mismatch: ['DATEN UNLESBAR', 'Die Daten passen nicht zur Spielversion.', 'Ersetze die .proto-Dateien aus der aktuellen SDK.'],
  bridge_offline: ['KEINE VERBINDUNG', 'Das Programm SC Cockpit läuft nicht oder ist', 'von diesem Gerät aus nicht erreichbar.']
};
function onStatus(s) {
  ST.state = s.state; ST.detail = s.detail || '';
  if (s.state === 'demo') { startDemo(); return; }
  if (s.state !== 'connected' && !ST.demo) { const x = STATE_TXT[s.state] || [s.state.toUpperCase(), s.detail || '']; offline(x[0], x[1], x[2]); }
  topBar();
}
MESS.ansicht = 'mfd';
function connect() {
  if (location.protocol === 'file:') { startDemo(); return; }
  STROM.oeffne('/events?hz=' + CFG.hz, {
    s: onStatus,
    a: j => { ST.acts = new Set((j.list || []).map(x => x[0])); ST.actWhy = j.on ? '' : ACT_TXT.disabled; for (const m of MFDS) m.keys(); },
    g: j => { ST.glog = j; ST.glogV++; },
    e: onEvents,
    u: m => UPD.onMeldung(m, $id('bmenu')),
    d: m => DC.meldung(m), // Discord: Sprachkanal, Mikrofon, Teilen
    f: f => { if (ST.demo) return; RESTZEIT.neu(f); onFrame(f); },
    weg: () => { if (!ST.demo) { ST.state = 'bridge_offline'; offline.apply(null, STATE_TXT.bridge_offline); } }
  });
}
// Das Spiel schweigt manchmal für Sekunden, vor allem in langen Quantensprüngen. Die letzten Werte bleiben dann stehen,
// die Kopfzeile sagt es, und der Countdown läuft weiter.
const stumm = () => !ST.demo && ST.state === 'connected' && RESTZEIT.stumm() > 2.5;
setInterval(() => {
  if (document.hidden || !M.ok || !stumm()) return;
  if (RESTZEIT.weiter(ST.frame)) { derive(ST.frame); for (const m of MFDS) m.update(true); }
  topBar();
}, 1000);

// ---------------------------------------------------------------- Kopfzeile
const topC = {};
function setTop(id, text, cls) {
  const key = text + '|' + (cls || '');
  if (topC[id] === key) return;
  topC[id] = key;
  const e = $id(id), chip = e.classList.contains('chip');
  (chip ? e.querySelector('b') : e).textContent = text;
  if (chip) e.className = 'chip ' + (cls || '');
}
// Aus „pub_euw1b_13459838_100“ wird „EUW1B-100“: Region und laufende Nummer genügen.
function shardShort(s) { if (!s) return '--'; const p = String(s).replace(/^pub_/i, '').split('_'); return (p.length >= 3 ? p[0] + '-' + p[p.length - 1] : p.join('-')).toUpperCase(); }
function topBar() {
  const live = M.ok;
  setTop('shipn', live ? (M.foot ? (M.ast.playerName || T('Zu Fuß')) : M.name) : 'SC Cockpit');
  setTop('shipr', live ? (M.foot ? T('zu Fuß') : (M.ship ? M.ship.role : '') + (M.role ? '  ' + T({PILOT: 'Pilot', GUNNER: 'Schütze', CREW: 'Besatzung'}[M.role] || '') : '')) : '');
  const h = live && M.loc && M.loc.hierarchy || [];
  setTop('loc', h.length ? h.map(x => x.displayName || x.id).join('  ›  ') : '');
  const d = live && M.dbg, sf = d && d.server ? d.server.fps : null, pg = d && d.network ? d.network.pingMs : null;
  setTop('csrv', isN(sf) ? i0(sf) : '--', isN(sf) ? (sf < 10 ? 'r' : sf < 20 ? 'a' : 'g') : '');
  setTop('cping', isN(pg) ? i0(pg) + ' ms' : '--', isN(pg) ? (pg > 200 ? 'r' : pg > 110 ? 'a' : 'g') : '');
  setTop('cshard', d ? shardShort(d.shardName || d.shardId) : '--', '');
  setTop('clive', ST.demo ? 'DEMO' : live ? (stumm() ? T('SPIEL STUMM') + ' ' + Math.round(RESTZEIT.stumm()) + ' s' : 'LIVE') : T('WARTE'), ST.demo || stumm() ? 'a' : live ? 'g' : 'a');
  setTop('cclock', hhmm(new Date()), '');
}
