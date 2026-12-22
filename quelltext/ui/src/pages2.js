// ---------------------------------------------------------------- Seiten: Arbeit, Person, Umgebung, Technik
page('scan', {
  t: 'SCAN', rate: 5, need: 'v', mode: {act: 'v_set_scan_mode', op: 'SCANNING'},
  keys: [{l: 'FOKUS −', a: 'v_dec_scan_focus_level'}, {l: 'FOKUS +', a: 'v_inc_scan_focus_level'}, {l: 'SCAN', a: 'v_scanning_trigger_scan'}, {l: 'PING', a: 'v_invoke_ping'}, {l: 'PING|2 SEK.', a: 'v_invoke_ping', hold: 2000}],
  make(g) {
    let h = '';
    for (const r of [70, 140, 210, 280]) h += `<circle class="lf" cx="500" cy="370" r="${r}"/>`;
    h += `<path class="lf" d="M500 80V660M210 370H790"/><path class="li" d="M500 346l16 40h-32z"/><path class="ln" d="M500 370L372 120M500 370L628 120"/>` + t(500, 112, 'SCANKEGEL', 's1 mi d')
      + t(20, 712, 'RADAR', 's1 d') + t(160, 712, '', 's2 b', 'rad')
      + t(20, 764, 'PING', 's2 b') + t(250, 764, 'Radarimpuls, zeigt Signaturen ringsum', 's1 d')
      + t(20, 806, 'PING 2 SEK.', 's2 b') + t(250, 806, 'Hält die Taste 2 s: der Impuls lädt sich auf', 's1 d')
      + t(20, 848, 'SCAN', 's2 b') + t(250, 848, 'Tastet das anvisierte Ziel ab', 's1 d')
      + t(20, 890, 'FOKUS', 's2 b') + t(250, 890, 'Stellt den Scanwinkel enger oder weiter', 's1 d');
    g.innerHTML = h;
    const b = bind(g);
    return M => { const s = en(M.an && M.an.radr); b.T('rad', s === 'NOMINAL' ? 'BEREIT' : s === 'OFF' ? 'AUS' : s ? 'STÖRUNG' : '--'); b.C('rad', 's2 b' + (s === 'NOMINAL' ? '' : ' a')); };
  }
});

// Das Spiel meldet nicht, welcher Bergbaulaser eingebaut ist. Die Zahl der Modultasten kommt darum aus den
// Schiffsdaten (Laser ab Werk) und lässt sich je Schiff von Hand ändern.
function modSlots(M) { const c = CFG.mods[M.cls]; return isN(c) ? c : (M.ship && M.ship.laser ? clamp(M.ship.laser.slots, 0, 3) : 2); }
const sgn = v => (v > 0 ? '+' : '') + v + ' %';
page('bergbau', {
  t: 'BERGBAU', rate: 5, need: 'v', mode: {act: 'v_set_mining_mode', op: 'MINING'},
  keys: [{l: 'MODUL 1', a: 'v_mining_use_consumable1', show: M => modSlots(M) >= 1}, {l: 'MODUL 2', a: 'v_mining_use_consumable2', show: M => modSlots(M) >= 2}, {l: 'MODUL 3', a: 'v_mining_use_consumable3', show: M => modSlots(M) >= 3},
    {l: 'LASER-|ART', a: 'v_toggle_mining_laser_type'}],
  fn: {
    mm(el) { CFG.mods[M.cls] = clamp(modSlots(M) - 1, 0, 3); saveCfg(); },
    mp(el) { CFG.mods[M.cls] = clamp(modSlots(M) + 1, 0, 3); saveCfg(); }
  },
  make(g) {
    g.innerHTML = t(20, 112, 'LASER AB WERK', 's1 d') + t(20, 168, '', 's4 b', 'ln') + t(980, 168, '', 's2 e d', 'lk')
      + ['OPTIMALER ABSTAND', 'GRÖSSTER ABSTAND', 'INSTABILITÄT', 'WIDERSTAND', 'OPTIMALES FENSTER'].map((l, i) => t(20, 232 + i * 50, l, 's1 d') + t(980, 232 + i * 50, '', 's2 e b', 'v' + i)).join('')
      + `<path class="lf" d="M20 462H980"/>` + t(20, 522, 'MODULPLÄTZE DEINES LASERS', 's1 d') + btn(560, 476, 110, 72, '−', 'data-f="mm"') + t(775, 530, '', 's4 mi b', 'ms') + btn(870, 476, 110, 72, '+', 'data-f="mp"')
      + t(20, 584, 'Das Spiel meldet den eingebauten Laser nicht.', 's1 d') + t(20, 618, 'Stelle ein, wie viele Module er trägt.', 's1 d')
      + `<path class="lf" d="M20 640H980"/>` + t(20, 690, 'SCHILD', 's1 d') + bar(200, 668, 640, 26, 'sh') + t(980, 692, '', 's2 e b', 'sht') + t(20, 738, 'RUMPF', 's1 d') + bar(200, 716, 640, 26, 'hu') + t(980, 740, '', 's2 e b', 'hut')
      + `<g class="tg">${rc(20, 772, 960, 128, 'tb', 'jb', 4)}${rc(20, 772, 0, 128, 'fil a lo', 'jh')}${t(500, 828, 'FLÜCHTIGE FRACHT ABWERFEN', 's2 mi b a')}${t(500, 872, 'Zum Auslösen eine Sekunde halten', 's1 mi d')}${hit(20, 772, 960, 128, 'data-a="v_jettison_volatile_cargo" data-c="1"')}</g>`;
    const b = bind(g);
    b.E.jh.setAttribute('data-hold', 'v_jettison_volatile_cargo'); b.E.jh.setAttribute('data-w', 960);
    return M => {
      const L = M.ship && M.ship.laser;
      b.T('ln', L ? cut(L.n, 24) : M.ship ? 'KEIN BERGBAULASER' : 'KEINE DATEN'); b.C('ln', 's4 b' + (L ? '' : ' f'));
      b.T('lk', L ? 'GRÖSSE ' + L.s + (M.ship.lasers > 1 ? ', ' + M.ship.lasers + ' KÖPFE' : '') : '');
      b.T('v0', L ? L.opt + ' m' : '--'); b.T('v1', L ? L.max + ' m' : '--'); b.T('v2', L ? sgn(L.inst) : '--'); b.T('v3', L ? sgn(L.res) : '--'); b.T('v4', L ? sgn(L.win) : '--');
      b.T('ms', String(modSlots(M)));
      const sl = M.sh ? M.sh.level : 0, hu = M.hull == null ? 0 : M.hull;
      b.W('sh', sl * 640); b.C('sh', 'fil' + lvl(sl)); b.T('sht', M.sh ? pc(sl) + ' %' : 'N/V'); b.W('hu', hu * 640); b.C('hu', 'fil' + lvl(hu)); b.T('hut', M.hull == null ? '--' : pc(hu) + ' %');
    };
  }
});

const SALV = [['STRAHL|LINKS', 'v_salvage_focus_left'], ['STRAHL|RECHTS', 'v_salvage_focus_right'], ['ALLE|KÖPFE', 'v_salvage_focus_all_heads'], ['GIMBAL|ZURÜCK', 'v_salvage_reset_gimbal'],
  ['FRAKTUR', 'v_salvage_focus_fracture'], ['ZERLEGEN', 'v_salvage_focus_disintegrate'], ['GIMBAL-|MODUS', 'v_salvage_toggle_gimbal_mode'], ['ACHSE|WECHSELN', 'v_salvage_toggle_beam_spacing_axis'],
  ['AUFSATZ|LINKS', 'v_salvage_cycle_modifiers_left'], ['AUFSATZ|RECHTS', 'v_salvage_cycle_modifiers_right'], ['AUFSATZ|FOKUS', 'v_salvage_cycle_modifiers_focused'], ['AUFSATZ|STRUKTUR', 'v_salvage_cycle_modifiers_structural'],
  ['ABSTAND|ENGER', 'v_salvage_decrease_beam_spacing'], ['ABSTAND|WEITER', 'v_salvage_increase_beam_spacing'], ['TRAKTOR|NÄHER', 'tractor_beam_vehicle_decrease_distance'], ['TRAKTOR|WEITER', 'tractor_beam_vehicle_increase_distance']];
page('bergung', {
  t: 'BERGUNG', rate: 5, need: 'v', mode: {act: 'v_set_salvage_mode', op: 'SALVAGE'},
  keys: [{l: 'LINKS', a: 'v_salvage_focus_left'}, {l: 'RECHTS', a: 'v_salvage_focus_right'}, {l: 'ALLE', a: 'v_salvage_focus_all_heads'}, {l: 'FRAKTUR', a: 'v_salvage_focus_fracture'}, {l: 'ZERLEGEN', a: 'v_salvage_focus_disintegrate'}],
  make(g) {
    let h = '';
    SALV.forEach((s, i) => {
      const x = 20 + (i % 4) * 242, y = 84 + Math.floor(i / 4) * 178, p = T(s[0]).split('|');
      h += `<g class="tg on">${rc(x, y, 232, 166, 'tb', '', 4)}${t(x + 116, y + (p[1] ? 78 : 94), p[0], 's2 mi b')}${p[1] ? t(x + 116, y + 116, p[1], 's1 mi') : ''}${hit(x, y, 232, 166, `data-a="${s[1]}"`)}</g>`;
    });
    h += t(20, 836, 'SCHILD', 's1 d') + bar(160, 814, 330, 26, 'sh') + t(520, 836, 'RUMPF', 's1 d') + bar(650, 814, 330, 26, 'hu') + t(20, 892, 'Wie viel Material an Bord ist, meldet das Spiel nicht.', 's1 d');
    g.innerHTML = h;
    const b = bind(g);
    return M => { const sl = M.sh ? M.sh.level : 0, hu = M.hull == null ? 0 : M.hull; b.W('sh', sl * 330); b.C('sh', 'fil' + lvl(sl)); b.W('hu', hu * 330); b.C('hu', 'fil' + lvl(hu)); };
  }
});

page('tanken', {
  t: 'TANKEN', rate: 5, need: 'v', mode: {act: 'v_set_refuel_mode', op: 'REFUEL'},
  keys: [{l: 'ANDOCK-|ANFRAGE', a: 'v_toggle_docking_request'}, {l: 'ATC', a: 'v_atc_request'}, {l: 'LICHT', a: 'v_lights', on: M => M.vs.lightsEnabled}, {l: 'TÜREN', a: 'v_toggle_all_doors', on: M => M.doors && en(M.doors.openState) === 'OPENED'}],
  make(g) {
    g.innerHTML = t(20, 124, 'WASSERSTOFF', 's1 d') + t(980, 150, '', 's5 e b', 'h2t') + bar(20, 176, 960, 70, 'h2') + t(20, 286, '', 's1 d', 'h2c')
      + t(20, 390, 'QUANTUM-TREIBSTOFF', 's1 d') + t(980, 416, '', 's5 e b', 'qft') + bar(20, 442, 960, 70, 'qf') + t(20, 552, '', 's1 d', 'qfc')
      + `<path class="lf" d="M20 600H980"/>` + t(20, 660, 'ROLLE', 's1 d') + t(980, 660, '', 's2 e b', 'ro') + t(20, 716, 'TEMPO', 's1 d') + t(980, 716, '', 's2 e b', 'v') + t(20, 772, 'FAHRWERK', 's1 d') + t(980, 772, '', 's2 e b', 'ge')
      + t(20, 850, 'Den Durchfluss beim Betanken meldet das Spiel nicht.', 's1 d') + t(20, 886, 'Hier siehst du die eigenen Tanks.', 's1 d');
    const b = bind(g);
    return M => {
      const I = M.ins || {}, h = I.hydrogenFuel, q = I.quantumFuel, S = M.ship;
      b.W('h2', (h || 0) * 960); b.C('h2', 'fil' + lvl(h || 0)); b.T('h2t', isN(h) ? pc(h) + ' %' : '--');
      b.W('qf', (q || 0) * 960); b.C('qf', 'fil' + lvl(q || 0)); b.T('qft', isN(q) ? pc(q) + ' %' : 'N/V');
      b.T('h2c', S && S.h2 ? 'Tank laut Daten: ' + grp(S.h2) + ' Einheiten' : ''); b.T('qfc', S && S.qf ? 'Tank laut Daten: ' + grp(S.qf) + ' Einheiten' : '');
      b.T('ro', S ? (S.caps.indexOf('refuel') >= 0 ? 'TANKSCHIFF' : cut(S.role, 28)) : '--'); b.T('v', i0(I.speed) + ' m/s'); b.T('ge', DEP[M.gear] || 'N/V');
    };
  }
});

page('tueren', {
  t: 'TÜREN', rate: 3, need: 'v',
  keys: [{l: 'ÖFFNEN', a: 'v_open_all_doors'}, {l: 'SCHLIES-|SEN', a: 'v_close_all_doors'}, {l: 'SPERREN', a: 'v_lock_all_doors'}, {l: 'ENT-|SPERREN', a: 'v_unlock_all_doors'}, {l: 'LUKEN|SPERRE', a: 'v_toggle_all_portlocks'}],
  sub: M => M.name,
  make(g) {
    g.innerHTML = rc(20, 84, 474, 300, 'frm', 'ob', 6) + t(40, 130, 'TÜREN', 's1 d', 'ol') + `<path data-r="oi" class="li" d=""/>` + t(257, 350, '', 's3 mi b', 'ot')
      + rc(506, 84, 474, 300, 'frm', 'lb', 6) + t(526, 130, 'SCHLÖSSER', 's1 d', 'll') + `<path data-r="li" class="li" d=""/>` + t(743, 350, '', 's3 mi b', 'lt')
      + t(20, 446, 'Türen und Luken dieses Schiffs', 's1 d') + [0, 1, 2, 3, 4, 5, 6, 7].map(i => t(20 + (i % 2) * 486, 496 + Math.floor(i / 2) * 50, '', 's2', 'd' + i)).join('')
      + `<path class="lf" d="M20 716H980"/>` + t(20, 764, 'Das Spiel schaltet alle Türen gemeinsam und meldet', 's1 d') + t(20, 800, 'einen gemeinsamen Zustand. Einzelne Türen lassen sich', 's1 d') + t(20, 836, 'von außen nicht ansteuern.', 's1 d') + t(20, 892, '', 's1 a', 'nt');
    const b = bind(g);
    const DOOR = {OPENED: 'M197 180v130M317 180v130M197 180h-40v130h40M317 180h40v130h-40', CLOSED: 'M177 180h160v130h-160zM257 180v130', '': 'M177 180h160v130h-160z'};
    const LOCK = {LOCKED: 'M693 250h100v70h-100zM713 250v-30a30 30 0 0 1 60 0v30', UNLOCKED: 'M693 250h100v70h-100zM713 250v-30a30 30 0 0 1 60 0', '': 'M693 250h100v70h-100z'};
    let last = null;
    return M => {
      const D = M.doors, o = D ? en(D.openState) : '', l = D ? en(D.lockState) : '';
      const ok = o === 'OPENED' || o === 'CLOSED', lk = l === 'LOCKED' || l === 'UNLOCKED';
      b.A('oi', 'd', DOOR[ok ? o : '']); b.T('ot', o === 'OPENED' ? 'OFFEN' : o === 'CLOSED' ? 'GESCHLOSSEN' : 'UNBEKANNT');
      b.C('ob', 'frm ' + (o === 'OPENED' ? 'a' : ok ? 'i' : 'f')); b.C('ot', 's3 mi b' + (o === 'OPENED' ? ' a' : ok ? '' : ' d')); b.C('oi', o === 'OPENED' ? 'li st-a' : 'li');
      b.A('li', 'd', LOCK[lk ? l : '']); b.T('lt', l === 'LOCKED' ? 'VERRIEGELT' : l === 'UNLOCKED' ? 'ENTRIEGELT' : 'UNBEKANNT');
      b.C('lb', 'frm ' + (l === 'UNLOCKED' ? 'a' : lk ? 'i' : 'f')); b.C('lt', 's3 mi b' + (l === 'UNLOCKED' ? ' a' : lk ? '' : ' d')); b.C('li', l === 'UNLOCKED' ? 'li st-a' : 'li');
      b.T('nt', D && !ok ? 'Dieses Schiff meldet den Türzustand gerade nicht.' : '');
      if (M.ship !== last) { last = M.ship; const L = M.ship && M.ship.doors || []; for (let i = 0; i < 8; i++) b.T('d' + i, L[i] ? cut(L[i][0].toUpperCase() + L[i].slice(1), 24) : (i === 0 && !L.length ? (M.ship ? 'Keine Türen in den Daten' : 'Keine Daten zu diesem Schiff') : '')); }
    };
  }
});

const COMMON = [{l: 'MOBIGLAS', a: 'mobiglas'}, {l: 'KARTE', a: 'v_starmap'}, {l: 'LAMPE', a: 'toggle_flashlight'}, {l: 'HELM', a: 'toggleEquipHelmet'}, {l: 'VISIER|WISCHEN', a: 'visor_wipe'}];
page('ort', {
  t: 'ORT', rate: 5, keys: COMMON,
  make(g) {
    g.innerHTML = t(20, 112, 'STANDORT', 's1 d') + t(20, 180, '', 's4 b', 'l0') + t(20, 232, '', 's2', 'l1') + t(20, 274, '', 's2 d', 'l2') + t(20, 316, '', 's2 d', 'l3')
      + rc(20, 350, 474, 110, 'frm f', 'az', 4) + t(257, 398, 'WAFFENRUHE', 's1 mi d') + t(257, 440, '', 's2 mi b', 'azt')
      + rc(506, 350, 474, 110, 'frm f', 'cs', 4) + t(743, 398, 'CRIMESTAT', 's1 mi d') + t(743, 440, '', 's2 mi b', 'cst')
      + t(20, 516, 'RECHTSRAUM', 's1 d') + t(980, 516, '', 's2 e b', 'ju')
      + `<path class="lf" d="M20 546H980"/>` + ['AUSSENTEMPERATUR', 'STRAHLUNG', 'ATEMLUFT', 'LUFTDRUCK', 'SCHWERKRAFT'].map((l, i) => t(20, 600 + i * 54, l, 's1 d') + t(980, 600 + i * 54, '', 's2 e b', 'e' + i)).join('')
      + t(20, 890, 'SPIELZEIT IM UNIVERSUM', 's1 d') + t(980, 890, '', 's2 e', 'ut');
    const b = bind(g);
    return M => {
      const L = M.loc, h = L && L.hierarchy || [], n = h.length;
      b.T('l0', n ? cut(h[n - 1].displayName || h[n - 1].id, 26) : 'UNBEKANNT'); b.C('l0', 's4 b' + (n ? '' : ' f'));
      for (let i = 1; i < 4; i++) b.T('l' + i, n - 1 - i >= 0 ? cut(h[n - 1 - i].displayName || h[n - 1 - i].id, 40) : '');
      const az = !!(L && L.armisticeZone), cs = M.ast.crimeStat || 0;
      b.T('azt', az ? 'AKTIV' : 'KEINE'); b.C('az', az ? 'frm c' : 'frm f'); b.C('azt', 's2 mi b' + (az ? ' c' : ' d'));
      b.T('cst', cs ? 'STUFE ' + cs : 'SAUBER'); b.C('cs', cs ? 'frm r' : 'frm f'); b.C('cst', 's2 mi b' + (cs ? ' r' : ' d'));
      b.T('ju', L && L.jurisdiction ? cut(L.jurisdiction.displayName || L.jurisdiction.id, 26) : 'KEINER');
      const E = M.env, V = M.vit;
      b.T('e0', i0(E.externalTemperature) + ' °C'); b.C('e0', 's2 e b' + (E.externalTemperature > 60 || E.externalTemperature < -60 ? ' a' : ''));
      b.T('e1', E.ambientRadiationRate > 0 ? f1(E.ambientRadiationRate) : 'KEINE'); b.C('e1', 's2 e b' + (E.ambientRadiationRate > 0 ? ' a' : ''));
      b.T('e2', E.breathableAtmosphere ? 'JA' : 'NEIN'); b.C('e2', 's2 e b' + (E.breathableAtmosphere ? '' : ' a'));
      b.T('e3', isN(V.pressure) ? f1(V.pressure) + ' atm' : '--'); b.T('e4', isN(V.gravity) ? f1(V.gravity) + ' g' : '--');
      const u = M.dbg && M.dbg.universeTimeUnixMs;
      if (u) { const d = new Date(+u), p2 = n => String(n).padStart(2, '0'); b.T('ut', DATUM(p2(d.getUTCDate()) + '.' + p2(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear()) + '  ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes())); } else b.T('ut', '--');
    };
  }
});

page('auftrag', {
  t: 'AUFTRAG', rate: 5, keys: COMMON,
  make(g) {
    g.innerHTML = t(20, 112, 'VERFOLGTER AUFTRAG', 's1 d') + t(20, 176, '', 's3 b', 't0') + t(20, 222, '', 's3 b', 't1') + t(20, 280, '', 's1 d', 'gv')
      + t(20, 356, 'AKTUELLES ZIEL', 's1 d') + [0, 1, 2].map(i => t(20, 404 + i * 44, '', 's2', 'o' + i)).join('')
      + t(20, 572, 'FORTSCHRITT', 's1 d') + bar(20, 590, 960, 30, 'pr') + t(980, 572, '', 's2 e b', 'prt')
      + t(20, 700, 'RESTZEIT', 's1 d') + t(20, 786, '', 's5 b', 'tl') + t(980, 700, 'KONTOSTAND', 's1 d e') + t(980, 770, '', 's4 e b', 'uec') + t(980, 810, 'aUEC', 's1 d e');
    const b = bind(g);
    return M => {
      const c = M.ast.trackedContract, D = c && c.details;
      const tt = wrap2(D ? D.title : 'KEIN AUFTRAG VERFOLGT', 40);
      b.T('t0', tt[0]); b.T('t1', tt[1]); b.C('t0', 's3 b' + (D ? '' : ' f'));
      b.T('gv', D && D.giverName ? 'Auftraggeber: ' + cut(D.giverName, 44) : '');
      const o = wrapN(D && D.currentObjective ? D.currentObjective.text : '', 52, 3);
      for (let i = 0; i < 3; i++) b.T('o' + i, o[i]);
      const tot = D ? D.objectivesTotal : 0, done = D ? D.objectivesCompleted : 0;
      b.W('pr', tot ? 960 * done / tot : 0); b.T('prt', tot ? done + ' von ' + tot : '');
      const end = D && D.endsAtUnixMs ? (+D.endsAtUnixMs - M.now) / 1000 : null;
      b.T('tl', end == null ? (D ? 'OHNE FRIST' : '--') : dur(Math.max(0, end))); b.C('tl', (end == null ? 's3 b d' : 's5 b') + (end != null && end < 300 ? ' a' : ''));
      b.T('uec', grp(+M.ast.uecBalance || 0));
    };
  }
});

const TOX = ['NÜCHTERN', 'LEICHT BERAUSCHT', 'BERAUSCHT', 'ÜBERDOSIS'];
page('vital', {
  t: 'VITAL', rate: 3, keys: COMMON,
  sub: M => M.ast.playerName || '',
  make(g) {
    g.innerHTML = [['GESUNDHEIT', 'hp'], ['SAUERSTOFF', 'o2'], ['HUNGER', 'hu'], ['DURST', 'th']].map((r, i) => t(20, 124 + i * 118, r[0], 's1 d') + t(980, 130 + i * 118, '', 's3 e b', r[1] + 't') + bar(20, 146 + i * 118, 960, 40, r[1])).join('')
      + `<path class="lf" d="M20 560H980"/>` + ['KÖRPERTEMPERATUR', 'PULS', 'RAUSCH'].map((l, i) => t(20, 620 + i * 60, l, 's1 d') + t(980, 620 + i * 60, '', 's2 e b', 'v' + i)).join('')
      + t(20, 830, 'KONTOSTAND', 's1 d') + t(980, 846, '', 's4 e b', 'uec') + t(980, 890, 'aUEC', 's1 d e');
    const b = bind(g);
    return M => {
      const V = M.vit, G = (k, x) => { const r = x && x.max ? clamp(x.current / x.max, 0, 1) : 0; b.W(k, r * 960); b.C(k, 'fil' + lvl(r)); b.T(k + 't', x && x.max ? pc(r) + ' %' : '--'); b.C(k + 't', 's3 e b' + lvl(r)); };
      G('hp', V.health); G('o2', V.oxygen); G('hu', V.hunger); G('th', V.thirst);
      const bt = V.bodyTemperature ? V.bodyTemperature.current : null;
      b.T('v0', isN(bt) ? f1(bt) + ' °C' : '--'); b.C('v0', 's2 e b' + (isN(bt) && (bt > 39 || bt < 35) ? ' a' : ''));
      b.T('v1', isN(V.heartRate) ? i0(V.heartRate) + ' /min' : '--'); b.C('v1', 's2 e b' + (V.heartRate > 150 ? ' a' : ''));
      const tx = V.intoxicationLevel || 0; b.T('v2', TOX[tx] || String(tx)); b.C('v2', 's2 e b' + (tx >= 3 ? ' r' : tx ? ' a' : ''));
      b.T('uec', grp(+M.ast.uecBalance || 0));
    };
  }
});

// Figur in Linienoptik (Kampfanzug von vorn): Punkte der rechten Körperhälfte, die linke entsteht durch Spiegeln an x = 500.
const FIG = {
  head: [[[470, 150], [530, 150], [544, 172], [546, 214], [532, 246], [468, 246], [454, 214], [456, 172]]],
  torso: [[[414, 266], [586, 266], [600, 300], [592, 372], [566, 430], [434, 430], [408, 372], [400, 300]], [[440, 436], [560, 436], [552, 500], [448, 500]], [[436, 506], [564, 506], [576, 546], [424, 546]]],
  arm: [[[590, 262], [652, 274], [672, 318], [660, 356], [616, 344], [600, 300]], [[622, 350], [658, 360], [664, 446], [630, 452]], [[626, 484], [670, 480], [678, 566], [640, 574]], [[642, 580], [678, 574], [684, 612], [664, 632], [644, 620]]],
  leg: [[[504, 552], [574, 552], [582, 676], [526, 684]], [[524, 690], [584, 682], [590, 728], [530, 736]], [[530, 742], [590, 734], [582, 836], [540, 842]], [[538, 848], [584, 842], [606, 872], [606, 886], [534, 886]]],
  pack: [[[548, 232], [600, 232], [608, 262], [552, 262]]]
};
const FIG_DET = { // Zierlinien der Platten (rechte Hälfte), werden mitgespiegelt
  torso: 'M470 266L500 300L530 266M500 352V430M430 382L462 402M448 458H552M452 480H548M486 512h28v24h-28z',
  arm: 'M606 300L656 318M636 500L672 496M638 530L675 525',
  leg: 'M514 600L578 596M536 776L586 770M534 806L584 800',
  head: 'M470 232H530M500 150V186'
};
const mirror = pts => pts.map(p => [1000 - p[0], p[1]]);
const polys = (list, flip) => list.map(p => `<polygon points="${(flip ? mirror(p) : p).map(q => q.join(',')).join(' ')}"/>`).join('');
const flipPath = d => d.replace(/([MLHV])\s*(-?[\d.]+)(?:[ ,](-?[\d.]+))?/g, (m, c, a, b2) => c === 'V' ? m : c === 'H' ? 'H' + (1000 - +a) : c + (1000 - +a) + ' ' + b2);
function figure() {
  // Von vorn gesehen: der linke Arm der Figur liegt rechts im Bild.
  return `<g data-r="bp_pack" class="fig">${polys(FIG.pack)}${polys(FIG.pack, 1)}<path class="ln" d="M590 232V204M410 232V204"/></g>`
    + `<g data-r="bp_unter" class="fig">${rc(484, 246, 32, 20, '')}<circle cx="648" cy="468" r="12"/><circle cx="352" cy="468" r="12"/></g>`
    + `<g data-r="bp_torso" class="fig">${polys(FIG.torso)}<path class="ln" d="${FIG_DET.torso}M570 382L538 402"/><polygon class="core" points="500,316 514,324 514,340 500,348 486,340 486,324"/></g>`
    + `<g data-r="bp_head" class="fig">${polys(FIG.head)}<polygon class="vis" points="464,186 536,186 540,204 520,222 480,222 460,204"/><path class="ln" d="${FIG_DET.head}"/></g>`
    + `<g data-r="bp_larm" class="fig">${polys(FIG.arm)}<path class="ln" d="${FIG_DET.arm}"/></g><g data-r="bp_rarm" class="fig">${polys(FIG.arm, 1)}<path class="ln" d="${flipPath(FIG_DET.arm)}"/></g>`
    + `<g data-r="bp_lleg" class="fig">${polys(FIG.leg)}<path class="ln" d="${FIG_DET.leg}"/></g><g data-r="bp_rleg" class="fig">${polys(FIG.leg, 1)}<path class="ln" d="${flipPath(FIG_DET.leg)}"/></g>`;
}
const FX = (x, y) => [Math.round(x * 0.82 - 235), Math.round(y * 0.82 + 20)];
const SLOTS = [['helm', 'HELM', 546, 200], ['ruck', 'RUCKSACK', 606, 248], ['torso', 'TORSO', 598, 330], ['arme', 'ARME', 670, 410], ['unter', 'UNTERANZUG', 556, 470], ['beine', 'BEINE', 584, 620]];
const INJ = {Head: ['Kopf', 'bp_head'], Torso: ['Torso', 'bp_torso'], 'Left arm': ['linker Arm', 'bp_larm'], 'Right arm': ['rechter Arm', 'bp_rarm'], 'Left leg': ['linkes Bein', 'bp_lleg'], 'Right leg': ['rechtes Bein', 'bp_rleg']};
const SEV = {Minor: 'leicht', Moderate: 'mittel', Severe: 'schwer'};
// Rüstung und getragene Waffen stehen zusammen auf einer Seite.
page('ausr', {
  t: 'AUSRÜSTUNG', rate: 5, keys: COMMON,
  sub: M => M.ast.playerName || '',
  make(g) {
    let h = `<path class="lf" d="M24 132v-30h30M326 132v-30h-30M24 730v30h30M326 730v30h-30M34 752H316"/><g transform="translate(-235 20) scale(0.82)">${figure()}</g>` + t(175, 792, '', 's1 mi d', 'cnt');
    SLOTS.forEach((s, i) => { const y = 104 + i * 76, a = FX(s[2], s[3]); h += `<path class="lf" data-r="s${i}l" d="M356 ${y - 8}H340L${a[0]} ${a[1]}"/>` + t(364, y, s[1], 's1 d') + t(364, y + 36, '', 's2 b', 's' + i); });
    h += `<path class="lf" d="M364 566H984"/>` + t(364, 604, 'WAFFEN UND WERKZEUG', 's1 d');
    for (let i = 0; i < 5; i++) { const y = 642 + i * 36; h += t(364, y, '', 's1 d', 'w' + i + 'o') + t(560, y, '', 's1 b', 'w' + i); }
    h += t(364, 838, 'VERBRAUCH', 's1 d') + t(560, 838, '', 's1 b', 'c0') + `<path class="lf" d="M16 856H984"/>` + t(16, 896, '', 's1', 'inj');
    g.innerHTML = h;
    const b = bind(g);
    let ver = -1;
    return M => {
      if (ver === ST.glogV) return;
      ver = ST.glogV;
      const G = ST.glog || {}, S = G.slots || {}, ok = G.ok;
      SLOTS.forEach((s, i) => {
        const it = S[s[0]];
        b.T('s' + i, it ? cut(it.n, 31) : (ok ? 'leer' : '')); b.C('s' + i, 's2 b' + (it ? (it.kl ? ' c' : '') : ' f')); b.C('s' + i + 'l', it ? 'ln' : 'lf');
      });
      const inj = G.verletzt || {}, part = {bp_head: S.helm, bp_torso: S.torso, bp_larm: S.arme, bp_rarm: S.arme, bp_lleg: S.beine, bp_rleg: S.beine, bp_pack: S.ruck, bp_unter: S.unter};
      const sev = {};
      for (const k in inj) if (INJ[k]) sev[INJ[k][1]] = inj[k].sev === 'Severe' ? 3 : inj[k].sev === 'Moderate' ? 2 : 1;
      for (const k in part) b.C(k, 'fig' + (part[k] ? '' : ' no') + (sev[k] ? ' i' + sev[k] : ''));
      const W = G.waffen || [];
      for (let i = 0; i < 5; i++) {
        const w = W[i], more = i === 4 && W.length > 5;
        b.T('w' + i + 'o', w && !more ? cut(String(w.ort).toUpperCase(), 10) : ''); b.T('w' + i, more ? '… und ' + (W.length - 4) + ' weitere' : w ? cut(w.n, 25) : (i === 0 && ok ? 'nichts erkannt' : '')); b.C('w' + i, 's1 b' + (w ? '' : ' f'));
      }
      const C = G.sonst || [];
      b.T('c0', C.length ? cut(C.map(c => c.anz + '× ' + c.n).join(', '), 25) : (ok ? 'nichts erkannt' : '')); b.C('c0', 's1 b' + (C.length ? '' : ' f'));
      let cnt = 0; for (const sl of SLOTS) if (S[sl[0]]) cnt++;
      b.T('cnt', ok ? 'RÜSTUNG ' + cnt + ' VON 6' : ''); b.C('cnt', 's1 mi ' + (cnt === 6 ? 'd' : 'a'));
      const il = Object.keys(inj).filter(k => INJ[k]).map(k => INJ[k][0] + ' ' + (SEV[inj[k].sev] || '') + ' (Stufe ' + inj[k].tier + ')').map(T); // erst übersetzen, dann kürzen
      b.T('inj', !ok ? 'Game.log nicht gefunden, Ausrüstung nicht lesbar.' : il.length ? 'VERLETZT: ' + cut(il.join(', '), 46) : 'Keine Verletzung gemeldet. Quelle: Game.log.');
      b.C('inj', 's1 ' + (!ok || il.length ? 'a' : 'd'));
    };
  }
});

const EMO = {agree: LX('JA', 'AGREE'), angry: 'WÜTEND', atease: 'RÜHREN', attention: 'ACHTUNG', blah: 'BLABLA', bored: 'LANGWEILE', bow: 'VERBEUGEN', burp: 'RÜLPSEN', cheer: 'JUBELN', chicken: 'HUHN', clap: 'KLATSCHEN', come: 'KOMM HER', cry: 'WEINEN', dance: 'TANZEN',
  disagree: LX('NEIN', 'DISAGREE'), failure: 'PATZER', flex: 'POSIEREN', flirt: 'FLIRTEN', gasp: 'SCHRECK', gloat: 'PRAHLEN', greet: 'GRÜSSEN', laugh: 'LACHEN', launch: 'STARTFREI', point: 'ZEIGEN', rude: 'FRECH', salute: 'SALUT', sit: 'SITZEN', sleep: 'SCHLAFEN',
  smell: 'RIECHEN', taunt: 'SPOTTEN', threaten: 'DROHEN', wait: 'WARTEN', wave: 'WINKEN', whistle: 'PFEIFEN'};
page('emotes', {
  t: 'GESTEN', rate: 10, keys: COMMON,
  make(g) {
    g.innerHTML = Object.keys(EMO).map((k, i) => btn(20 + (i % 5) * 194, 84 + Math.floor(i / 5) * 118, 184, 106, EMO[k], `data-a="emote_${k}"`)).join('');
    return null;
  }
});

const HIST = {sf: [], pg: [], t: 0, hc: null, hcT: 0, rate: null};
function histTick() {
  const d = M.dbg; if (!d || M.now - HIST.t < 1000) return false;
  HIST.t = M.now;
  HIST.sf.push(d.server ? d.server.fps : 0); HIST.pg.push(d.network ? d.network.pingMs : 0);
  if (HIST.sf.length > 90) { HIST.sf.shift(); HIST.pg.shift(); }
  const hc = d.server ? d.server.hitchCount : null;
  if (isN(hc)) { if (HIST.hc == null || hc < HIST.hc) { HIST.hc = hc; HIST.hcT = M.now; HIST.rate = null; } else if (M.now - HIST.hcT >= 30000) { HIST.rate = (hc - HIST.hc) / ((M.now - HIST.hcT) / 60000); HIST.hc = hc; HIST.hcT = M.now; } }
  return true;
}
const spark = (a, x, y, w, h, max) => a.length < 2 ? '' : 'M' + a.map((v, i) => (x + w * i / 89).toFixed(0) + ' ' + (y + h - clamp(v / max, 0, 1) * h).toFixed(0)).join('L');
page('srv', {
  t: 'SERVER', rate: 5,
  sub: M => M.dbg ? '' : 'Im Spiel „Game Telemetry Debug Info“ einschalten',
  make(g) {
    g.innerHTML = t(20, 112, 'SERVER', 's1 d') + t(20, 200, '', 's5 b', 'sf') + t(200, 200, 'Bilder/s', 's1 d') + t(980, 112, '', 's3 e b', 'sn') + t(980, 150, '', 's1 e d', 'si')
      + t(980, 200, '', 's1 e d', 'sm') + rc(20, 222, 960, 90, 'frm f') + `<path class="li" data-r="g1" d=""/>`
      + t(20, 360, 'SERVER-RUCKLER', 's1 d') + t(480, 360, '', 's2 e b', 'hc') + t(980, 360, '', 's1 e d', 'hr') + t(20, 396, 'Server-Bilder, die länger als der Zeitschritt dauerten.', 's1 d')
      + `<path class="lf" d="M20 420H980"/>` + t(20, 466, 'NETZ', 's1 d') + t(20, 548, '', 's5 b', 'pg') + t(200, 548, 'ms Ping', 's1 d') + rc(500, 470, 480, 90, 'frm f') + `<path class="li" data-r="g2" d=""/>`
      + t(20, 606, 'PAKETVERLUST', 's1 d') + t(480, 606, '', 's2 e b', 'pl') + t(520, 606, 'EIN / AUS', 's1 d') + t(980, 606, '', 's1 e', 'io')
      + `<path class="lf" d="M20 632H980"/>` + t(20, 678, 'DEIN PC', 's1 d') + t(20, 760, '', 's5 b', 'fps') + t(200, 760, 'Bilder/s', 's1 d')
      + ['BILDZEIT', 'HAUPT-THREAD', 'RENDER-THREAD', 'GRAFIKKARTE'].map((l, i) => t(520, 678 + i * 40, l, 's1 d') + t(980, 678 + i * 40, '', 's2 e', 'm' + i)).join('')
      + t(20, 846, 'GRAFIKSPEICHER', 's1 d') + bar(300, 824, 360, 26, 'vr') + t(980, 848, '', 's2 e', 'vrt') + t(20, 892, 'Spielerzahlen meldet das Spiel nicht.', 's1 d');
    const b = bind(g);
    let pts = -1;
    return M => {
      const d = M.dbg || {}, S = d.server, N = d.network;
      b.T('sf', S ? i0(S.fps) : '--'); b.C('sf', 's5 b' + (S ? (S.fps < 10 ? ' r' : S.fps < 20 ? ' a' : '') : ' f'));
      const full = d.shardName || d.shardId || '';
      b.T('sn', shardShort(full)); b.T('si', cut(String(full).replace(/^pub_/i, ''), 34));
      b.T('sm', S ? 'Bildzeit ' + f1(S.minFrameTimeMs) + ' bis ' + f1(S.maxFrameTimeMs) + ' ms' : '');
      b.T('hc', S ? grp(S.hitchCount) : '--'); b.T('hr', HIST.rate == null ? '' : 'zuletzt ' + f1(HIST.rate) + ' je Minute');
      b.T('pg', N ? i0(N.pingMs) : '--'); b.C('pg', 's5 b' + (N ? (N.pingMs > 200 ? ' r' : N.pingMs > 110 ? ' a' : '') : ' f'));
      b.T('pl', N ? f1(N.packetLossPercent) + ' %' : '--'); b.C('pl', 's2 e b' + (N && N.packetLossPercent > 2 ? ' a' : ''));
      b.T('io', N ? i0(N.bitsPerSecondIn / 1000) + ' / ' + i0(N.bitsPerSecondOut / 1000) + ' kbit/s' : '--');
      b.T('fps', isN(d.fps) ? i0(d.fps) : '--'); b.C('fps', 's5 b' + (isN(d.fps) ? (d.fps < 25 ? ' a' : '') : ' f'));
      b.T('m0', isN(d.frameTimeMs) ? f1(d.frameTimeMs) + ' ms' : '--'); b.T('m1', isN(d.mainThreadMs) ? f1(d.mainThreadMs) + ' ms' : '--'); b.T('m2', isN(d.renderThreadMs) ? f1(d.renderThreadMs) + ' ms' : '--'); b.T('m3', isN(d.gpuMs) ? f1(d.gpuMs) + ' ms' : '--');
      const v = d.vram, r = v && v.budgetMb ? v.usedMb / v.budgetMb : 0;
      b.W('vr', clamp(r, 0, 1) * 360); b.C('vr', 'fil' + (r > 0.95 ? ' r' : r > 0.85 ? ' a' : '')); b.T('vrt', v ? f1(v.usedMb / 1024) + ' / ' + f1(v.budgetMb / 1024) + ' GB' : '--');
      if (pts !== HIST.t) { pts = HIST.t; b.A('g1', 'd', spark(HIST.sf, 24, 228, 952, 78, 40)); b.A('g2', 'd', spark(HIST.pg, 504, 476, 472, 78, 250)); }
    };
  }
});

page('daten', {
  t: 'SCHIFFSDATEN', rate: 10, need: 'v',
  sub: () => STAND ? 'Stand ' + STAND : '',
  make(g) {
    const rows = ['ROLLE', 'BESATZUNG', 'LÄNGE × BREITE', 'MASSE', 'FRACHT', 'TEMPO SCM / BOOST / MAX', 'NICKEN / GIEREN / ROLLEN', 'WASSERSTOFFTANK', 'QUANTUMTANK', 'QT-SPULZEIT', 'RUMPF', 'PANZERUNG', 'SCHILD', 'DECOY / NOISE', 'RAKETEN'];
    g.innerHTML = t(20, 132, '', 's3 b', 'n') + `<path class="lf" d="M20 156H980"/>` + rows.map((l, i) => t(20, 200 + i * 47, l, 's1 d') + t(980, 200 + i * 47, '', 's2 e', 'v' + i)).join('') + t(20, 900, '', 's1 d', 'nt');
    const b = bind(g);
    let last;
    return M => {
      if (M.ship === last) return;
      const S = last = M.ship, V = S ? [cut(S.role, 34), S.crew, f1(S.l) + ' × ' + f1(S.w) + ' m', grp(S.mass) + ' kg', S.cargo + ' SCU', S.scm + ' / ' + S.boost + ' / ' + S.max + ' m/s', S.pyr.join(' / ') + ' °/s', grp(S.h2), grp(S.qf), S.qspool ? f1(S.qspool) + ' s' : '--',
        grp(S.hull) + ' HP', S.armor ? grp(S.armor) + ' HP' : '--', grp(S.shield) + ' HP', S.cm.join(' / '), S.msl.length ? S.msl.map(m => m[5] + '× S' + m[1]).join(', ') : 'keine'] : [];
      b.T('n', S ? cut(S.n, 38) : cut(M.name, 38));
      for (let i = 0; i < 15; i++) b.T('v' + i, S ? String(V[i] == null ? '--' : V[i]) : '');
      b.T('nt', S ? 'Werte ab Werk. Umbauten kennt das Dashboard nicht.' : 'Für „' + cut(M.cls || M.name, 30) + '“ liegen keine Daten vor.');
    };
  }
});

page('log', {
  t: 'PROTOKOLL', rate: 5,
  make(g) {
    g.innerHTML = [...Array(16)].map((_, i) => t(20, 112 + i * 52, '', 's1 d', 't' + i) + t(130, 112 + i * 52, '', 's2', 's' + i)).join('');
    const b = bind(g);
    let v = -1;
    return () => {
      if (v === logV) return; v = logV;
      const L = LOG.slice(-16).reverse();
      for (let i = 0; i < 16; i++) { const e = L[i]; b.T('t' + i, e ? e.t : ''); b.T('s' + i, e ? cut(e.s, 46) : (i === 0 ? 'Noch keine Ereignisse.' : '')); b.C('s' + i, 's2 ' + (e ? e.c : 'f')); }
    };
  }
});

page('sitzung', {
  t: 'SITZUNG', rate: 10,
  make(g) {
    const rows = ['DASHBOARD LÄUFT SEIT', 'FLUGZEIT', 'HÖCHSTES TEMPO', 'HÖCHSTE G-KRAFT', 'QUANTENSPRÜNGE', 'TIEFSTER RUMPFWERT', 'TODE'];
    g.innerHTML = rows.map((l, i) => t(20, 140 + i * 96, l, 's1 d') + t(980, 148 + i * 96, '', 's4 e b', 'v' + i)).join('') + t(20, 800, 'Gezählt wird, solange das Dashboard offen ist.', 's1 d') + btn(700, 826, 280, 76, 'ZURÜCKSETZEN', 'data-f="rs"');
    const b = bind(g);
    return () => {
      b.T('v0', dur((Date.now() - SES.start) / 1000)); b.T('v1', dur(SES.fly)); b.T('v2', i0(SES.vmax) + ' m/s'); b.T('v3', f1(SES.gmax) + ' g'); b.T('v4', String(SES.jumps));
      b.T('v5', pc(SES.dmin) + ' %'); b.T('v6', String(SES.deaths));
    };
  },
  fn: {rs() { Object.assign(SES, {start: Date.now(), vmax: 0, gmax: 0, fly: 0, jumps: 0, deaths: 0, dmin: 1}); }}
});

page('boden', {
  t: 'BODEN', rate: 3, need: 'v',
  keys: [{l: 'TÜREN', a: 'v_toggle_all_doors', on: M => M.doors && en(M.doors.openState) === 'OPENED'}, {l: 'SPERRE', a: 'v_toggle_all_doorlocks', on: M => M.doors && en(M.doors.lockState) === 'LOCKED'},
    {l: 'TRIEBW.', a: 'v_power_toggle_thrusters', on: M => M.pw && M.pw.engines}, {l: 'FLUG-|BEREIT', a: 'v_flightready'}, {l: 'MOBIGLAS', a: 'mobiglas'}],
  sub: M => M.landed ? 'GELANDET' : 'IM FLUG',
  make(g) {
    const rows = ['FAHRWERK', 'TRIEBWERKE', 'TÜREN', 'SCHLÖSSER', 'RUMPF', 'WASSERSTOFF', 'QUANTUM-TREIBSTOFF', 'TÄUSCHKÖRPER'];
    g.innerHTML = t(20, 112, 'Zustand am Boden', 's1 d') + rows.map((l, i) => rc(20, 136 + i * 74, 26, 26, 'frm', 'l' + i, 3) + t(66, 160 + i * 74, l, 's2') + t(980, 160 + i * 74, '', 's2 e b', 'v' + i)).join('')
      + `<path class="lf" d="M20 738H980"/>` + t(20, 788, '', 's2 b', 'adv') + t(20, 832, 'Reparieren, Tanken und Nachladen buchst du am Landeplatz', 's1 d') + t(20, 868, 'im mobiGlas. Eine Aktion dafür bietet das Spiel nicht an.', 's1 d');
    const b = bind(g);
    return M => {
      const I = M.ins || {}, D = M.doors, P = M.pw || {}, need = [];
      const set = (i, txt, st) => { b.T('v' + i, txt); b.C('v' + i, 's2 e b' + (st === 2 ? ' r' : st === 1 ? ' a' : '')); b.C('l' + i, st === 2 ? 'box r' : st === 1 ? 'box a' : 'box'); };
      set(0, DEP[M.gear] || 'N/V', M.landed && M.gear !== 'DEPLOYED' && M.gear ? 1 : 0);
      set(1, P.engines ? 'EIN' : 'AUS', 0);
      const o = D ? en(D.openState) : '', l = D ? en(D.lockState) : '';
      set(2, o === 'OPENED' ? 'OFFEN' : o === 'CLOSED' ? 'ZU' : 'UNBEKANNT', o === 'OPENED' ? 1 : 0); set(3, l === 'LOCKED' ? 'VERRIEGELT' : l === 'UNLOCKED' ? 'OFFEN' : 'UNBEKANNT', l === 'UNLOCKED' ? 1 : 0);
      const hu = M.hull; set(4, hu == null ? '--' : pc(hu) + ' %', hu != null && hu < 0.5 ? 2 : hu != null && hu < 0.98 ? 1 : 0);
      const h = I.hydrogenFuel, q = I.quantumFuel;
      set(5, isN(h) ? pc(h) + ' %' : '--', h < 0.2 ? 2 : h < 0.5 ? 1 : 0); set(6, isN(q) ? pc(q) + ' %' : 'N/V', q < 0.2 ? 2 : q < 0.5 ? 1 : 0);
      let dc = null, ns = null; for (const c of (M.wp && M.wp.countermeasures) || []) { const ty = en(c.type); if (ty === 'DECOY') dc = c.amount; else if (ty === 'NOISE') ns = c.amount; }
      const cm = M.ship && M.ship.cm, low = cm && ((dc != null && dc < cm[0]) || (ns != null && ns < cm[1]));
      set(7, (dc == null ? '--' : dc) + ' / ' + (ns == null ? '--' : ns), low ? 1 : 0);
      for (const x of needCats(needs(M))) need.push(T(x));
      b.T('adv', need.length ? T('Wartung möglich:') + ' ' + need.join(', ') : 'Alles in Ordnung.'); b.C('adv', 's2 b' + (need.length ? ' a' : ''));
    };
  }
});

// Leere Anzeige: für Plätze, die man nicht braucht
page('aus', {t: 'AUS', rate: 20, make(g) { g.innerHTML = t(500, 500, 'ANZEIGE AUS', 's3 mi f') + t(500, 550, 'Taste „Seite“ wählt einen Inhalt', 's1 mi f'); return null; }});
