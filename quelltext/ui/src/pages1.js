// ---------------------------------------------------------------- Seiten: Fliegen und Kämpfen
// Laufband (Skala, die unter einem festen Zeiger durchläuft). Senkrecht für Tempo und Höhe, waagrecht für den Kurs.
function tape(o) {
  const id = 'tp' + (++uid), n = o.n, every = o.every, d = (o.horiz ? o.w : o.h) / (2 * n), cx = o.x + o.w / 2, cy = o.y + o.h / 2;
  let s = `<clipPath id="${id}">${rc(o.x, o.y, o.w, o.h, '')}</clipPath><g clip-path="url(#${id})"><g data-r="${o.id}g">`, p = '';
  for (let i = -n - every; i <= n + every; i++) {
    const big = i % every === 0;
    if (o.horiz) { const x = cx + i * d; p += `M${x} ${o.y + o.h}v${big ? -22 : -12}`; if (big) s += `<text class="s1 mi" x="${x}" y="${o.y + o.h - 30}" data-r="${o.id}l${i}"></text>`; }
    else if (o.right) { const y = cy - i * d; p += `M${o.x} ${y}h${big ? 22 : 12}`; if (big) s += `<text class="s1" x="${o.x + 30}" y="${y + 9}" data-r="${o.id}l${i}"></text>`; }
    else { const y = cy - i * d; p += `M${o.x + o.w} ${y}h${big ? -22 : -12}`; if (big) s += `<text class="s1 e" x="${o.x + o.w - 30}" y="${y + 9}" data-r="${o.id}l${i}"></text>`; }
  }
  s += `<path class="ln" d="${p}"/></g></g>`;
  return {
    svg: s,
    run(b) {
      let lb = null, ls = 0;
      return (v, step) => {
        const blk = step * every, base = Math.round(v / blk) * blk;
        if (base !== lb || step !== ls) {
          lb = base; ls = step;
          for (let i = -n - every; i <= n + every; i += every) b.T(o.id + 'l' + i, o.fmt(base + i * step));
        }
        const off = Math.round((v - base) / step * d * 2) / 2;
        b.A(o.id + 'g', 'transform', o.horiz ? `translate(${-off} 0)` : `translate(0 ${off})`);
      };
    }
  };
}
const HDG = {0: 'N', 90: 'E', 180: 'S', 270: 'W'};
const hdgFmt = v => { v = ((v % 360) + 360) % 360; return HDG[v] || String(v).padStart(3, '0'); };
const altFmt = v => v < 0 ? '' : v >= 10000 ? Math.round(v / 1000) + 'k' : String(Math.round(v));
const DEP = {DEPLOYED: 'AUSGEFAHREN', RETRACTED: 'EINGEFAHREN', DEPLOYING: 'FÄHRT AUS', RETRACTING: 'FÄHRT EIN'};

page('pfd', {
  t: 'FLUG', rate: 1, need: 'v',
  keys: [{l: 'FAHRW.', a: 'v_toggle_landing_system', on: M => M.gear === 'DEPLOYED'}, {l: 'LICHT', a: 'v_lights', on: M => M.vs.lightsEnabled},
    {l: 'ENTKOPP.', a: 'v_ifcs_vector_decoupling_toggle', on: M => M.set && M.set.ifcsCoupled && !M.set.ifcsCoupled.active},
    {l: 'ATC', a: 'v_atc_request'}, {l: 'NAV|SCM', a: 'v_master_mode_cycle', on: M => M.mm === 'NAVIGATION'}],
  sub: M => M.landed ? 'GELANDET' : M.near ? 'NAHE PLANET' : 'FREIER RAUM',
  make(g) {
    const sp = tape({id: 'sp', x: 20, y: 190, w: 150, h: 600, n: 6, every: 2, fmt: v => v < 0 ? '' : String(v)});
    const al = tape({id: 'al', x: 830, y: 190, w: 150, h: 600, n: 6, every: 2, right: 1, fmt: altFmt});
    const hd = tape({id: 'hd', x: 200, y: 78, w: 600, h: 84, n: 9, every: 3, horiz: 1, fmt: hdgFmt});
    g.innerHTML = `<g data-r="hdw">${hd.svg}<path class="li" d="M500 166l-12 16h24z"/>${t(500, 214, '', 's2 mi b', 'hdv')}</g>`
      + sp.svg + rc(20, 190, 150, 600, 'frm f') + `<path class="li" d="M170 490l14 -10v20z"/>` + t(95, 176, 'TEMPO m/s', 's1 d mi')
      + `<g data-r="alw">${al.svg}${rc(830, 190, 150, 600, 'frm f')}<path class="li" d="M830 490l-14 -10v20z"/>${t(905, 176, '', 's1 d mi', 'all')}</g>`
      + t(500, 372, '', 's6 mi b', 'v') + t(500, 428, 'm/s', 's1 d mi')
      + bar(230, 450, 540, 14, 'vb') + `<path class="li off" data-r="scm" d="M0 444v26"/>` + t(230, 498, '', 's1 d', 'vl') + t(770, 498, '', 's1 d e', 'vr')
      + t(230, 566, 'BOOST', 's1 d') + bar(370, 544, 270, 24, 'bo') + t(770, 566, '', 's2 e', 'bov')
      + t(230, 622, 'G-KRAFT', 's1 d') + t(560, 622, '', 's2 e b', 'g') + t(770, 622, '', 's1 d e', 'gm')
      + t(230, 678, 'STEIGEN', 's1 d') + t(560, 678, '', 's2 e b', 'vsi') + t(770, 678, 'm/s', 's1 d e')
      + t(230, 734, 'RADARHÖHE', 's1 d') + t(770, 734, '', 's2 e b', 'ra')
      + t(230, 790, 'LUFTDICHTE', 's1 d') + t(770, 790, '', 's2 e', 'rho')
      + [0, 1, 2, 3].map(i => rc(20 + i * 242, 818, 232, 92, 'frm f', 'c' + i, 4) + t(36 + i * 242, 850, ['FAHRWERK', 'VTOL', 'MODUS', 'KOPPLUNG'][i], 's1 d') + t(36 + i * 242, 892, '', 's2 b', 'c' + i + 't')).join('');
    const b = bind(g), fsp = sp.run(b), fal = al.run(b), fhd = hd.run(b);
    return M => {
      const I = M.ins; if (!I) return;
      const v = I.speed, big = v > 600;
      fsp(clamp(v, 0, 99999), big ? 100 : 10);
      b.T('v', v > 99999 ? '>99k' : i0(v));
      const S = M.ship;
      if (S && S.max) { b.W('vb', clamp(v / S.max, 0, 1) * 540); b.C('scm', 'li'); b.A('scm', 'transform', `translate(${Math.round(230 + 540 * S.scm / S.max)} 0)`); b.T('vl', 'SCM ' + S.scm); b.T('vr', 'MAX ' + S.max); }
      else { b.C('scm', 'li off'); b.W('vb', 0); b.T('vl', ''); b.T('vr', ''); }
      b.C('hdw', M.near ? '' : 'off'); // im freien Raum gibt es keinen Kompassbezug
      if (M.near) { fhd(I.heading, 10); b.T('hdv', String(Math.round(I.heading) % 360).padStart(3, '0') + '°'); }
      const alt = M.near ? I.altitude : M.ralt, showAlt = M.near || M.ralt != null;
      b.C('alw', showAlt ? '' : 'off');
      if (showAlt) { fal(Math.max(alt, 0), alt < 3000 ? 100 : alt < 30000 ? 1000 : 10000); b.T('all', M.near ? 'HÖHE m' : 'RADAR m'); }
      const bo = I.boost || {};
      b.W('bo', (bo.reserves || 0) * 270); b.C('bo', 'fil' + (bo.critical ? ' r' : bo.engaged ? ' c' : '')); b.T('bov', pc(bo.reserves) + ' %');
      const gm = I.gMeter;
      b.T('g', gm ? f1(gm.current) : '--'); b.T('gm', gm ? 'MAX ' + f1(gm.max) : '');
      b.T('vsi', (I.verticalSpeedIndicator > 0.5 ? '+' : '') + i0(I.verticalSpeedIndicator));
      b.T('ra', M.ralt != null ? dist(M.ralt) : '--');
      b.T('rho', I.atmosphericDensity >= 0.05 ? f1(I.atmosphericDensity) + ' kg/m³' : I.atmosphericDensity > 0.0005 ? 'DÜNN' : 'VAKUUM');
      const F = M.fst || {}, gear = M.gear, vt = F.vtol ? en(F.vtol) : '';
      b.T('c0t', gear ? DEP[gear] || gear : 'N/V'); b.C('c0t', 's1 b' + (gear === 'DEPLOYED' ? ' c' : gear.indexOf('ING') > 0 ? ' a' : ''));
      b.T('c1t', vt ? DEP[vt] || vt : 'N/V'); b.C('c1t', 's1 b' + (vt === 'DEPLOYED' ? ' c' : vt ? '' : ' d'));
      b.T('c2t', (M.mm === 'NAVIGATION' ? 'NAV' : M.mm || '--') + (M.mmSp ? '' : ' …')); b.C('c2t', 's1 b' + (M.mmSp ? '' : ' a'));
      const cp = M.set && M.set.ifcsCoupled;
      b.T('c3t', cp ? (cp.active ? 'GEKOPPELT' : 'ENTKOPPELT') : 'N/V'); b.C('c3t', 's1 b' + (cp && !cp.active ? ' a' : ''));
    };
  }
});

const ANN = [['pwr', 'PWR', 'ENERGIE'], ['wpn', 'WPN', 'WAFFEN'], ['thr', 'THR', 'SCHUB'], ['shld', 'SHLD', 'SCHILD'], ['cool', 'COOL', 'KÜHLUNG'], ['qdrv', 'QDRV', 'QUANTUM'], ['radr', 'RADR', 'RADAR'], ['prox', 'PROX', 'NÄHE'], ['hit', 'HIT', 'TREFFER'], ['misl', 'MISL', 'RAKETE']];
const PWR = [['powerplants', 'KRAFTWERK'], ['engines', 'TRIEBWERKE'], ['weapons', 'WAFFEN'], ['coolers', 'KÜHLER'], ['lifeSupport', 'LEBENSERH.'], ['gravityGenerators', 'SCHWERKRAFT'], ['sensors', 'SENSOREN'], ['shieldGenerators', 'SCHILDGEN.'], ['shieldEmitters', 'SCHILDEMIT.']];
// Warnleuchte: [Rahmenklasse, Textklasse, blinkt]
function annCls(s) {
  switch (s) {
    case 'MAJOR_FLASHING': return ['box r', 'k', 1]; case 'MAJOR_ON': return ['box r', 'k', 0];
    case 'MINOR_FLASHING': return ['frm a', 'a', 1]; case 'MINOR_ON': return ['frm a', 'a', 0];
    case 'NOMINAL': return ['frm', '', 0]; default: return ['frm f', 'f', 0];
  }
}
page('sys', {
  t: 'SYSTEME', rate: 2, need: 'v',
  keys: [{l: 'TRIEBW.', a: 'v_power_toggle_thrusters', on: M => M.pw && M.pw.engines}, {l: 'WAFFEN', a: 'v_power_toggle_weapons', on: M => M.pw && M.pw.weapons},
    {l: 'SCHILDE', a: 'v_power_toggle_shields', on: M => M.pw && M.pw.shieldGenerators}, {l: 'ALLES', a: 'v_power_toggle', on: M => M.pw && M.pw.powerplants}, {l: 'FLUG-|BEREIT', a: 'v_flightready'}],
  sub: M => M.name,
  make(g) {
    let h = '';
    ANN.forEach((a, i) => { const x = 20 + (i % 5) * 194, y = 84 + Math.floor(i / 5) * 128; h += rc(x, y, 184, 116, 'frm', 'a' + i, 4) + t(x + 92, y + 58, a[1], 's3 mi b', 'a' + i + 't') + t(x + 92, y + 98, a[2], 's1 mi d', 'a' + i + 's'); });
    h += t(20, 380, 'Energieverteilung', 's1 d');
    PWR.forEach((p, i) => { const x = 20 + (i % 3) * 324, y = 398 + Math.floor(i / 3) * 86; h += rc(x, y, 312, 74, 'frm f', 'p' + i, 4) + t(x + 16, y + 48, p[1], 's1') + t(x + 296, y + 48, '', 's2 e b', 'p' + i + 't'); });
    [['RUMPF', 'hu'], ['SCHILD', 'sh'], ['WASSERSTOFF', 'h2'], ['QUANTUM', 'qf']].forEach((r, i) => { const y = 690 + i * 58; h += t(20, y + 22, r[0], 's1 d') + bar(250, y, 560, 26, r[1]) + t(980, y + 24, '', 's2 e b', r[1] + 't'); });
    g.innerHTML = h;
    const b = bind(g);
    return M => {
      const A = M.an || {};
      for (let i = 0; i < 10; i++) {
        const c = annCls(en(A[ANN[i][0]])), dimmed = c[2] && M.blink;
        b.C('a' + i, c[0] + (dimmed ? ' lo' : '')); b.C('a' + i + 't', 's3 mi b ' + c[1]); b.C('a' + i + 's', 's1 mi ' + (c[1] || 'd'));
      }
      const P = M.pw;
      for (let i = 0; i < 9; i++) { const on = P && P[PWR[i][0]]; b.T('p' + i + 't', P ? (on ? 'EIN' : 'AUS') : '--'); b.C('p' + i + 't', 's2 e b' + (on ? '' : ' a')); b.C('p' + i, on ? 'frm' : 'frm a'); }
      const I = M.ins || {}, sl = M.sh ? M.sh.level : null;
      const row = (k, r) => { if (isN(r)) { b.W(k, r * 560); b.C(k, 'fil' + lvl(r)); b.T(k + 't', pc(r) + ' %'); } else { b.W(k, 0); b.T(k + 't', 'N/V'); } };
      row('hu', M.hull); row('sh', sl); row('h2', I.hydrogenFuel); row('qf', I.quantumFuel);
    };
  }
});

function arc(cx, cy, r, a0, a1) {
  const p = a => [(cx + r * Math.cos(a * Math.PI / 180)).toFixed(1), (cy + r * Math.sin(a * Math.PI / 180)).toFixed(1)], s = p(a0), e = p(a1);
  return `M${s[0]} ${s[1]}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${e[0]} ${e[1]}`;
}
const FACES = {4: [[-132, -48, 'VORN', 500, 104], [48, 132, 'HECK', 500, 846], [138, 222, 'LINKS', 104, 500], [-42, 42, 'RECHTS', 896, 500]], 2: [[-176, -4, 'VORN', 500, 104], [4, 176, 'HECK', 500, 846]], 1: [[-269, 89, 'RUNDUM', 500, 104]]};
page('schild', {
  t: 'SCHILD', rate: 2, need: 'v',
  keys: [{l: 'SCHILDE', a: 'v_power_toggle_shields', on: M => M.pw && M.pw.shieldGenerators}, {l: 'WAFFEN', a: 'v_power_toggle_weapons', on: M => M.pw && M.pw.weapons}, {l: 'TRIEBW.', a: 'v_power_toggle_thrusters', on: M => M.pw && M.pw.engines}],
  sub: M => M.name,
  make(g) {
    // Allgemeine Zeichnung für Fahrzeuge ohne eigenen Umriss, kein Abbild eines bestimmten Schiffs: Draufsicht, Bug oben, Mittelpunkt im Ring (500, 482).
    const allg = `<g transform="translate(500 482) scale(1.1) translate(-500 -485)">`
      + `<path d="M462 470L322 592L310 600V632L400 622L456 600Z"/><path d="M538 470L678 592L690 600V632L600 622L544 600Z"/>`            // Tragflächen
      + `<path d="M474 372L430 404V418L468 410Z"/><path d="M526 372L570 404V418L532 410Z"/>`                                        // Entenflügel
      + `<path d="M456 596L422 606V668H456Z"/><path d="M544 596L578 606V668H544Z"/>`                                                // Triebwerksgondeln
      + `<path d="M500 282C522 320 534 372 538 430L546 560L540 640H460L454 560L462 430C466 372 478 320 500 282Z"/>`                 // Rumpf
      + `<path d="M476 640H524L516 670H484Z"/>`                                                                                    // Haupttriebwerk
      + `<path class="dt" d="M500 392V630M466 470H534M458 560H542M452 520L350 606M548 520L650 606M322 592V628M678 592V628M439 606V668M561 606V668"/>`
      + `<path class="gl" d="M500 318C512 336 518 356 518 378H482C482 356 488 336 500 318Z"/>`                                       // Kanzel
      + `<path class="en" d="M427 672H451L447 684H431ZM549 672H573L569 684H553ZM487 674H513L508 688H492Z"/></g>`;                         // Triebwerksschein
    g.innerHTML = `<g data-r="arcs"></g><g data-r="hull" class="ship">${allg}</g>`
      + t(20, 226, 'RUMPF', 's1 d') + t(20, 286, '', 's4 b', 'hv') + t(20, 106, 'SCHILD', 's1 d') + t(20, 166, '', 's4 b', 'sv') + t(980, 106, '', 's1 d e', 'sn') + t(980, 142, '', 's1 d e', 'sc') + t(980, 178, '', 's1 d e', 'sa') + t(980, 210, '', 's1 d e', 'saw')
      + t(500, 910, '', 's1 mi a', 'note');
    const b = bind(g);
    let nf = -1, lens = [], fb = null, umr = '';
    return M => {
      const S = M.sh, faces = S && S.faces || [];
      // Kennt die Tabelle der Umrisse (umrisse.js) das geflogene Fahrzeug, steht sein Umriss im Ring, sonst die allgemeine Zeichnung
      const Z = RISS.zeichnung(RISS.form(M.cls), 500, 482, 440, 420, 268), uk = Z ? Z.F.key + '|' + Z.s.toFixed(4) : '';
      if (uk !== umr) { umr = uk; b.E.hull.innerHTML = Z ? `<path d="${Z.kontur}"/><path class="dt" d="${Z.linien}"/>` : allg; }
      if (faces.length !== nf) {
        nf = faces.length;
        const L = FACES[nf] || [];
        lens = L.map(f => 300 * (f[1] - f[0]) * Math.PI / 180);
        b.E.arcs.innerHTML = L.map((f, i) => `<path class="lf" stroke-width="30" style="stroke-width:30px" d="${arc(500, 482, 300, f[0], f[1])}"/><path data-r="f${i}" class="st-ok" fill="none" style="stroke-width:30px" d="${arc(500, 482, 300, f[0], f[1])}"/>`
          + t(f[3], f[4], f[2], 's1 mi d', 'f' + i + 'l') + t(f[3], f[4] + 42, '', 's3 mi b', 'f' + i + 't')).join('');
        fb = bind(b.E.arcs);
      }
      for (let i = 0; i < lens.length; i++) {
        const r = clamp(faces[i] || 0, 0, 1);
        fb.A('f' + i, 'stroke-dasharray', Math.round(lens[i] * r) + ' 3000'); fb.C('f' + i, r < 0.25 ? 'st-r' : r < 0.5 ? 'st-a' : 'st-ok');
        fb.T('f' + i + 't', pc(r) + ' %'); fb.C('f' + i + 't', 's3 mi b' + lvl(r));
      }
      b.T('sv', S ? pc(S.level) + ' %' : 'N/V'); b.C('sv', 's4 b' + (S ? lvl(S.level) : ' d'));
      b.T('hv', M.hull != null ? pc(M.hull) + ' %' : '--'); b.C('hv', 's4 b' + (M.hull != null ? lvl(M.hull) : ''));
      b.C('hull', 'ship' + (M.hull != null && M.hull < 0.2 ? ' r' : M.hull != null && M.hull < 0.4 ? ' a' : '') + (M.pw && M.pw.engines === false ? ' cold' : ''));
      const sr = M.ship;
      b.T('sn', sr && sr.shield ? 'SCHILD ' + grp(sr.shield) + ' HP' : ''); b.T('sc', sr && sr.hull ? 'RUMPF ' + grp(sr.hull) + ' HP' : ''); b.T('sa', sr && sr.armor ? 'PANZER ' + grp(sr.armor) + ' HP' : ''); b.T('saw', sr && sr.armor ? 'AB WERK' : '');
      const off = M.pw && !M.pw.shieldGenerators, hin = !S ? 'Dieses Fahrzeug hat keine Schilde.' : off ? 'Schildgeneratoren sind aus.' : '';
      b.T('note', hin);
      // Der Hinweis steht unter dem Heckwert. Der rückt dafür ein Stück an den Ring, sonst lägen beide ineinander.
      (FACES[nf] || []).forEach((f, i) => { if (f[4] > 800) { const y = f[4] - (hin ? 14 : 0); fb.A('f' + i + 'l', 'y', y); fb.A('f' + i + 't', 'y', y + 42); } });
    };
  }
});

const QTS = {OFF: 'AUS', IDLE: 'BEREIT', ALIGNING: 'RICHTET AUS', TRAVELING: 'IM SPRUNG', COOLDOWN: 'KÜHLT AB'};
page('nav', {
  t: 'NAV', rate: 2, need: 'v',
  keys: [{l: 'NAV', a: 'v_master_mode_set_nav', on: M => M.mm === 'NAVIGATION'}, {l: 'SCM', a: 'v_master_mode_set_scm', on: M => M.mm === 'SCM'}, {l: 'QT-|MODUS', a: 'v_set_quantum_mode', on: M => M.op === 'QUANTUM_NAVIGATION'},
    {l: 'SPRUNG', a: 'v_toggle_qdrive_engagement', on: M => M.qts === 'TRAVELING'}, {l: 'KARTE', a: 'v_starmap'}],
  sub: M => M.name,
  make(g) {
    // Sprungfenster: Sternstreifen laufen vom Fluchtpunkt nach außen, darunter der Weg mit Schiffsmarke.
    let rays = '';
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * Math.PI * 2 + (i % 3) * 0.06, r0 = 26 + (i * 37) % 40, c = Math.cos(a), sn = Math.sin(a) * 0.4;
      rays += `<path d="M${(500 + c * r0).toFixed(0)} ${(160 + sn * r0).toFixed(0)}L${(500 + c * 640).toFixed(0)} ${(160 + sn * 640).toFixed(0)}" stroke-dasharray="${12 + (i * 13) % 34} ${54 + (i * 29) % 96}"/>`;
    }
    const cid = 'qc' + (++uid);
    // Darunter die Reise als Strahl: Raute am Start, Raute am Ziel, dazwischen der zurückgelegte Weg mit Schiffsmarke.
    const dia = (x, r) => `<path data-r="${r}" class="frm" d="M${x - 15} 264L${x} 249L${x + 15} 264L${x} 279Z"/>`;
    g.innerHTML = `<clipPath id="${cid}">${rc(22, 86, 956, 136, '')}</clipPath>` + rc(20, 84, 960, 140, 'frm f', 'win', 4)
      + `<g clip-path="url(#${cid})"><g data-r="rays" class="rays" stroke-dashoffset="0">${rays}</g></g>` + rc(24, 90, 340, 44, 'scr') + t(36, 122, '', 's2 b', 'st')
      + `<path class="ln" stroke-dasharray="14 10" d="M50 264H950"/><path class="rt" data-r="way" d="M50 264H50"/>` + dia(35, 'd0') + dia(965, 'd1')
      + `<path class="box" data-r="shp" d="M-12 -15L16 0L-12 15Z" transform="translate(50 264)"/>`
      + t(20, 312, '', 's1 d', 'from') + t(980, 312, '', 's1 e m', 'to')
      + t(20, 360, 'ZIEL', 's1 d') + t(20, 404, '', 's3 b m', 'dest') + t(980, 360, 'ANKUNFT IN', 's1 d e') + t(980, 412, '', 's4 e b', 'eta')
      + t(20, 446, 'REST', 's1 d') + t(120, 448, '', 's2', 'rem')
      + t(20, 488, 'SPULE', 's1 d') + bar(250, 466, 560, 26, 'spo') + t(980, 490, '', 's2 e', 'spot')
      + t(20, 528, 'KALIBRIERUNG', 's1 d') + bar(250, 506, 560, 26, 'cal') + t(980, 530, '', 's2 e', 'calt')
      + `<path class="lf" d="M20 554H980"/>` + t(20, 600, 'WASSERSTOFF', 's1 d') + bar(20, 616, 960, 36, 'h2') + t(980, 600, '', 's3 e b', 'h2t')
      + t(20, 708, 'QUANTUM-TREIBSTOFF', 's1 d') + bar(20, 724, 960, 36, 'qf') + t(980, 708, '', 's3 e b', 'qft')
      + t(20, 826, 'FLUGMODUS', 's1 d') + t(20, 884, '', 's3 b', 'mm') + t(980, 826, '', 's1 d e', 'ql') + t(980, 884, '', 's2 e', 'qv');
    const b = bind(g);
    // Die Streifen bewegen sich nur während des Sprungs und nur, wenn Animationen eingeschaltet sind.
    let timer = 0, off = 0, speed = 0, jumpMax = 0;
    const tick = () => { if (document.hidden) return; off -= speed; if (off < -1e6) off = 0; b.E.rays.setAttribute('stroke-dashoffset', off); };
    const setSpeed = v => { if (v === speed) return; speed = v; clearInterval(timer); timer = 0; if (v && CFG.anim !== false && !CALM) timer = setInterval(tick, 66); };
    const upd = M => {
      const Q = M.qt || {}, I = M.ins || {};
      const d = Q.destination, trav = M.qts === 'TRAVELING', align = M.qts === 'ALIGNING';
      setSpeed(trav ? 30 : align ? 5 : 0);
      b.C('rays', 'rays' + (trav ? ' hot' : align ? ' on' : '')); b.C('win', 'frm ' + (trav ? 'i' : 'f'));
      b.T('st', QTS[M.qts] || 'KEIN ANTRIEB'); b.C('st', 's2 b' + (trav ? ' m' : M.qts === 'COOLDOWN' ? ' a' : M.qts === 'OFF' || !M.qts ? ' d' : ''));
      const rem = isN(Q.remainingDistanceM) ? Q.remainingDistanceM : null;
      if (trav && rem != null) { if (rem > jumpMax) jumpMax = rem; } else if (!trav) jumpMax = 0;
      const pr = trav && jumpMax ? clamp(1 - rem / jumpMax, 0, 1) : 0, x = Math.round(66 + 868 * pr);
      b.A('way', 'd', 'M50 264H' + x); b.A('shp', 'transform', `translate(${x} 264)`); b.C('shp', trav || align ? 'box m' : 'off');
      b.C('d0', 'frm ' + (trav || align ? 'i' : '')); b.C('d1', 'frm ' + (d ? 'mg' : ''));
      const here = M.loc && M.loc.hierarchy || [], cur = here.length ? (here[here.length - 1].displayName || here[here.length - 1].id || '') : '';
      b.T('from', cut(trav || align ? (SES.from || T('Start')) : cur, 26)); b.T('to', d ? cut(d.displayName || d.id, 26) : T('kein Ziel'));
      b.C('to', 's1 e ' + (d ? 'm' : 'f'));
      b.T('dest', d ? cut(d.displayName || d.id, 22) : 'KEIN ZIEL'); b.C('dest', 's3 b ' + (d ? 'm' : 'f'));
      b.T('eta', isN(Q.etaSeconds) ? dur(Q.etaSeconds) : '--:--'); b.C('eta', 's4 e b' + (isN(Q.etaSeconds) ? '' : ' f'));
      b.T('rem', rem != null ? dist(rem) : '--');
      b.W('spo', (Q.spoolRatio || 0) * 560); b.T('spot', pc(Q.spoolRatio) + ' %'); b.W('cal', (Q.calibrationRatio || 0) * 560); b.T('calt', pc(Q.calibrationRatio) + ' %');
      const h = I.hydrogenFuel, q = I.quantumFuel;
      b.W('h2', (h || 0) * 960); b.C('h2', 'fil' + lvl(h || 0)); b.T('h2t', isN(h) ? pc(h) + ' %' : '--'); b.C('h2t', 's3 e b' + lvl(h || 0));
      if (isN(q)) { b.W('qf', q * 960); b.C('qf', 'fil' + lvl(q)); b.T('qft', pc(q) + ' %'); b.C('qft', 's3 e b' + lvl(q)); } else { b.W('qf', 0); b.T('qft', 'KEIN QT-TANK'); b.C('qft', 's3 e d'); }
      const sperre = QWARN.navKurz(); // der NAV-Modus wird nicht bereit oder der Wechsel blieb ohne Wirkung (gemeinsam.js: QWARN)
      // den Hinweis erst übersetzen, dann groß schreiben: „NAV NICHT BEREIT“ fände seinen Eintrag nicht
      b.T('mm', sperre ? T(sperre).toUpperCase() : (M.mm === 'NAVIGATION' ? 'NAV' : M.mm || '--') + (M.mmSp ? ' BEREIT' : ' SPULT')); b.C('mm', 's3 b' + (sperre ? ' r' : M.mmSp ? '' : ' a'));
      const S = M.ship;
      b.T('ql', S && S.qspool ? 'SPULZEIT LAUT DATEN' : ''); b.T('qv', S && S.qspool ? f1(S.qspool) + ' s' : '');
    };
    upd.off = () => { clearInterval(timer); timer = 0; speed = 0; };
    return upd;
  }
});

const IFCS = [['ifcsCoupled', 'KOPPLUNG', 'v_ifcs_vector_decoupling_toggle'], ['ifcsEsp', 'ESP ZIELHILFE', 'v_ifcs_toggle_esp'], ['ifcsGSafe', 'G-SCHUTZ', 'v_ifcs_toggle_gforce_safety'],
  ['ifcsCruiseMode', 'TEMPOMAT', 'v_ifcs_throttle_swap_mode'], ['ifcsSpeedLimiter', 'TEMPOLIMIT', 'v_ifcs_speed_limiter_toggle'], ['ifcsProximityAssist', 'NÄHE-ASSISTENT', 'v_ifcs_proximity_assist_toggle'],
  ['ifcsStability', 'STABILISIERUNG', 'v_ifcs_stability_toggle'], ['ifcsCore', 'IFCS-KERN', 'v_ifcs_core_toggle'], ['ifcsWindCompensation', 'WINDAUSGLEICH', 'v_ifcs_wind_compensation_toggle'],
  ['ifcsCommandBehaviour', 'KOMMANDO-MODUS', 'v_ifcs_command_toggle'], ['ifcsGravityCompensation', 'SCHWEREAUSGL.', 'v_ifcs_gravity_compensation_toggle']];
// Alles für den Platz am Geschütz auf einen Blick: Reise groß, darunter Schild, Rumpf und Waffen. Bewusst ohne Täuschkörper und Komponenten.
page('turret', {
  t: 'TURRET', rate: 2, need: 'v',
  keys: [{l: 'GIMBAL', a: 'v_weapon_gimbals_state_toggle', on: M => M.wp && M.wp.settings && M.wp.settings.gimbalsLocked}, {l: 'STAFFEL', a: 'v_weapon_staggered_fire_toggle', on: M => M.wp && M.wp.settings && M.wp.settings.staggeredFire},
    {l: 'VORHALT', a: 'v_weapon_pip_toggle_lead_lag', on: M => M.wp && M.wp.settings && !M.wp.settings.useLagPips}],
  sub: M => M.name,
  make(g) {
    const dia = (x, r) => `<path data-r="${r}" class="frm" d="M${x - 15} 342L${x} 327L${x + 15} 342L${x} 357Z"/>`;
    const feld = (y, l, k) => t(20, y, l, 's1 d') + t(980, y + 4, '', 's3 e b', k + 't') + bar(250, y - 24, 520, 30, k);
    let h = t(20, 108, 'REISE', 's1 d') + t(980, 110, '', 's2 e b', 'st') + t(20, 166, '', 's4 b m', 'dest')
      + t(20, 216, 'ANKUNFT IN', 's1 d') + t(20, 296, '', 's5 b', 'eta') + t(980, 216, 'REST', 's1 d e') + t(980, 282, '', 's4 e b', 'rem')
      + `<path class="ln" stroke-dasharray="14 10" d="M50 342H950"/><path class="rt" data-r="way" d="M50 342H50"/>` + dia(35, 'd0') + dia(965, 'd1') + `<path class="box" data-r="shp" d="M-12 -15L16 0L-12 15Z" transform="translate(50 342)"/>`
      + t(20, 392, '', 's1 d', 'from') + t(980, 392, '', 's1 e d', 'tempo') + `<path class="lf" d="M20 416H980"/>`
      + feld(462, 'SCHILD', 'sh') + feld(520, 'RUMPF', 'hu') + t(20, 578, 'PANZERUNG', 's1 d') + t(250, 578, 'ab Werk', 's1 d') + t(980, 582, '', 's3 e b', 'ar') + `<path class="lf" d="M20 606H980"/>`
      + t(20, 648, '', 's1 d', 'pre') + t(980, 648, '', 's1 e b', 'rdy');
    for (let i = 0; i < 4; i++) { const y = 706 + i * 62; h += rc(20, y - 26, 28, 28, 'frm f', 'l' + i, 3) + t(64, y, '', 's2', 'n' + i) + t(980, y, '', 's2 e', 'x' + i); }
    g.innerHTML = h;
    const b = bind(g);
    let jumpMax = 0;
    return M => {
      const Q = M.qt || {}, d = Q.destination, trav = M.qts === 'TRAVELING', align = M.qts === 'ALIGNING', rem = isN(Q.remainingDistanceM) ? Q.remainingDistanceM : null;
      b.T('st', QTS[M.qts] || 'KEIN ANTRIEB'); b.C('st', 's2 e b' + (trav ? ' m' : M.qts === 'COOLDOWN' ? ' a' : M.qts === 'OFF' || !M.qts ? ' d' : ''));
      b.T('dest', d ? cut(d.displayName || d.id, 28) : 'KEIN ZIEL'); b.C('dest', 's4 b ' + (d ? 'm' : 'f'));
      b.T('eta', isN(Q.etaSeconds) ? dur(Q.etaSeconds) : '--:--'); b.C('eta', 's5 b' + (isN(Q.etaSeconds) ? '' : ' f')); b.T('rem', rem != null ? dist(rem) : '--');
      if (trav && rem != null) jumpMax = Math.max(jumpMax, rem); else if (!trav) jumpMax = 0;
      const x = Math.round(66 + 868 * (trav && jumpMax && rem != null ? clamp(1 - rem / jumpMax, 0, 1) : 0));
      b.A('way', 'd', 'M50 342H' + x); b.A('shp', 'transform', `translate(${x} 342)`); b.C('shp', trav || align ? 'box m' : 'off'); b.C('d0', 'frm ' + (trav || align ? 'i' : '')); b.C('d1', 'frm ' + (d ? 'mg' : ''));
      const l = M.loc && M.loc.hierarchy || [], hier = l.length ? l[l.length - 1].displayName || l[l.length - 1].id || '' : '';
      b.T('from', cut(trav || align ? SES.from || T('Start') : hier, 30));
      b.T('tempo', M.ins && !trav ? 'TEMPO ' + i0(M.ins.speed) + ' m/s' : '');
      const balken = (k, r) => { if (isN(r)) { b.W(k, r * 520); b.C(k, 'fil' + lvl(r)); b.T(k + 't', pc(r) + ' %'); b.C(k + 't', 's3 e b' + lvl(r)); } else { b.W(k, 0); b.T(k + 't', 'N/V'); b.C(k + 't', 's3 e d'); } };
      balken('sh', M.sh ? M.sh.level : null); balken('hu', M.hull);
      b.T('ar', M.ship && M.ship.armor ? grp(M.ship.armor) + ' HP' : 'N/V');
      const W = M.wp, L = W && W.weapons || [], by = new Map(); // gleiche Waffen in einer Zeile
      for (const w of L) { const n = wInfo(w.name).n, z = by.get(n) || [0, 0, 0, wInfo(w.name)]; z[0]++; if (w.readyToFire) z[1]++; if (w.isPowered) z[2]++; by.set(n, z); }
      const R = [...by];
      b.T('pre', L.length ? 'WAFFENGRUPPE ' + ((W.presetIndex || 0) + 1) + (W.presetName ? '  ' + cut(W.presetName, 26) : '') : 'Keine Bordwaffen gemeldet.');
      b.T('rdy', L.length ? L.filter(w => w.readyToFire).length + ' / ' + L.length + ' ' + T('BEREIT') : '');
      for (let i = 0; i < 4; i++) {
        const r = R[i], z = r && r[1];
        b.T('n' + i, r ? (z[0] > 1 ? z[0] + '× ' : '') + cut(r[0], 32) : ''); b.T('x' + i, z ? z[3].rng ? grp(z[3].rng) + ' m' : '' : '');
        b.C('l' + i, !z ? 'off' : z[1] === z[0] ? 'box' : z[2] ? 'box a' : 'frm a');
      }
    };
  }
});

page('ifcs', {
  t: 'IFCS', rate: 2, need: 'v',
  keys: [{l: 'LIMIT −', a: 'v_ifcs_speed_limiter_down'}, {l: 'LIMIT +', a: 'v_ifcs_speed_limiter_up'}, {l: 'G-MAX|RESET', a: 'v_ifcs_reset_gmeter_max'}, {l: 'HUD +', a: 'v_flight_advanced_hud_toggle', on: M => M.set && (M.mm === 'NAVIGATION' ? M.set.advancedHudEnabledNav : M.set.advancedHudEnabledScm)},
    {l: 'NACHT-|SICHT', a: 'v_light_amplification_toggle', on: M => M.set && M.set.flightLightAmplification}],
  sub: () => 'Feld antippen schaltet um',
  make(g) {
    let h = '';
    IFCS.forEach((r, i) => { h += tgl(20 + (i % 2) * 486, 84 + Math.floor(i / 2) * 138, 474, 126, r[1], 'r' + i, `data-a="${r[2]}"`); });
    h += rc(506, 774, 474, 126, 'frm f', '', 4) + t(522, 831, 'G-KRAFT', 's1 d') + t(522, 867, '', 's2 b', 'g');
    g.innerHTML = h;
    const b = bind(g);
    return M => {
      const S = M.set || {};
      for (let i = 0; i < IFCS.length; i++) {
        const a = S[IFCS[i][0]], k = 'r' + i;
        if (!a || !a.enabled) { b.C(k, 'tg na'); b.T(k + 't', 'NICHT VORHANDEN'); b.C(k + 't', 's2 b d'); }
        else { b.C(k, a.active ? 'tg on' : 'tg'); b.T(k + 't', a.active ? 'AKTIV' : 'AUS'); b.C(k + 't', 's2 b' + (a.active ? '' : ' a')); }
      }
      const gm = M.ins && M.ins.gMeter;
      b.T('g', gm ? f1(gm.current) + '   MAX ' + f1(gm.max) : '--');
    };
  }
});

const WART = {E: 'Energie', B: 'Ballistik', D: 'Distortion'};
const WSET = [['gimbalsLocked', 'GIMBAL', 'FEST', 'FREI', 'v_weapon_gimbals_state_toggle'], ['staggeredFire', 'STAFFELFEUER', 'EIN', 'AUS', 'v_weapon_staggered_fire_toggle'], ['useLagPips', 'ZIELPUNKT', 'NACHLAUF', 'VORHALT', 'v_weapon_pip_toggle_lead_lag'],
  ['useSinglePips', 'ZIELPUNKTE', 'EINZELN', 'GRUPPE', 'v_weapon_pip_combination_type_toggle'], ['useFadingPips', 'AUSBLENDEN', 'EIN', 'AUS', 'v_weapon_pip_fade_toggle'], ['precisionLines', 'PRÄZ.-LINIEN', 'EIN', 'AUS', 'v_weapon_pip_prec_line_toggle']];
page('waffen', {
  t: 'WAFFEN', rate: 3, need: 'v',
  keys: [{l: 'GIMBAL', a: 'v_weapon_gimbals_state_toggle', on: M => M.wp && M.wp.settings && M.wp.settings.gimbalsLocked}, {l: 'STAFFEL', a: 'v_weapon_staggered_fire_toggle', on: M => M.wp && M.wp.settings && M.wp.settings.staggeredFire},
    {l: 'VORHALT', a: 'v_weapon_pip_toggle_lead_lag', on: M => M.wp && M.wp.settings && !M.wp.settings.useLagPips}, {l: 'WAFFEN-|ENERGIE', a: 'v_power_toggle_weapons', on: M => M.pw && M.pw.weapons}, {l: 'HUD|GROSS', a: 'v_weapon_ui_scale_toggle', on: M => M.wp && M.wp.settings && M.wp.settings.magnifiedUi}],
  mode: {act: 'v_set_guns_mode', op: 'COMBAT'},
  make(g) {
    let h = t(20, 108, '', 's1 d', 'pre') + t(64, 150, 'WAFFE', 's1 d') + t(700, 150, 'GR', 's1 d e', 'hs') + t(840, 150, 'ALPHA', 's1 d e', 'ha') + t(980, 150, 'DPS', 's1 d e', 'hd') + `<path class="lf" d="M20 162H980"/>`;
    for (let i = 0; i < 5; i++) { const y = 206 + i * 78; h += rc(20, y - 26, 28, 28, 'frm f', 'l' + i, 3) + t(64, y, '', 's2', 'n' + i) + t(700, y, '', 's2 e d', 's' + i) + t(840, y, '', 's2 e', 'a' + i) + t(980, y, '', 's2 e', 'd' + i) + t(64, y + 34, '', 's1 d', 'x' + i); }
    h += `<path class="lf" d="M20 578H980"/>` + t(64, 622, '', 's2 b', 'sum') + t(840, 622, '', 's2 e b', 'sa') + t(980, 622, '', 's2 e b', 'sd') + t(20, 672, '', 's1 d', 'note');
    WSET.forEach((w, i) => { h += tgl(20 + (i % 3) * 324, 706 + Math.floor(i / 3) * 104, 312, 94, w[1], 'w' + i, `data-a="${w[4]}"`); });
    g.innerHTML = h;
    const b = bind(g);
    let sig = '', rows = [];
    return M => {
      const W = M.wp, list = W && W.weapons || [];
      let sg = WD.meta ? '1' : '0';
      for (let i = 0; i < list.length; i++) sg += list[i].name + (list[i].containedInPreset ? '+' : '-') + '|';
      if (sg !== sig) { // gleiche Waffen zu einer Zeile zusammenfassen
        sig = sg; rows = [];
        const by = {};
        list.forEach((w, i) => { const k = w.name.replace(/_\d{5,}$/, '') + (w.containedInPreset ? '+' : '-'); (by[k] || (by[k] = (rows.push({k, i: [], inf: wInfo(w.name), pre: w.containedInPreset}), rows[rows.length - 1]))).i.push(i); });
        const known = rows.some(r => r.inf.ok && r.inf.dps);
        let sa = 0, sd = 0, cnt = 0;
        for (const R of rows) if (R.pre && R.inf.dps) { sa += R.inf.al * R.i.length; sd += R.inf.dps * R.i.length; cnt += R.i.length; }
        for (let r = 0; r < 5; r++) {
          const R = rows[r], more = r === 4 && rows.length > 5, I = R && R.inf;
          b.T('n' + r, more ? '… und ' + (rows.length - 4) + ' weitere Waffenarten' : R ? (R.i.length > 1 ? R.i.length + '× ' : '') + cut(I.n, R.i.length > 1 ? 26 : 29) : '');
          b.T('s' + r, R && I.s && !more ? 'S' + I.s : ''); b.T('a' + r, R && I.al && !more ? grp(I.al * R.i.length) : ''); b.T('d' + r, R && I.dps && !more ? grp(I.dps * R.i.length) : '');
          b.T('x' + r, R && I.ok && !more ? [WART[I.art], I.rng ? 'Reichweite ' + grp(I.rng) + ' m' : '', I.rpm ? grp(I.rpm) + ' Schuss/min' : ''].filter(Boolean).join(', ') : R && !more && !R.pre ? 'nicht in der Waffengruppe' : '');
          b.C('n' + r, 's2' + (R && !R.pre ? ' d' : ''));
          b.C('l' + r, R && !more ? 'frm' : 'off');
        }
        if (rows.length > 5) rows.length = 4;
        // Ohne Werte sind die Spalten nutzlos, dann verschwinden sie ganz.
        b.C('ha', known ? 's1 d e' : 'off'); b.C('hd', known ? 's1 d e' : 'off'); b.C('hs', known ? 's1 d e' : 'off');
        b.T('sum', known ? 'ZUSAMMEN (' + cnt + ' Waffen)' : ''); b.T('sa', known ? grp(sa) : ''); b.T('sd', known ? grp(sd) : '');
        b.T('note', !list.length ? 'Keine Bordwaffen gemeldet.' : known ? 'Schaden ab Werk, Datenstand ' + STAND : 'Für diese Waffen sind keine Schadenswerte hinterlegt.');
      }
      for (let r = 0; r < rows.length; r++) {
        const R = rows[r];
        let rdy = 0, pw = 0;
        for (const i of R.i) { if (list[i] && list[i].readyToFire) rdy++; if (list[i] && list[i].isPowered) pw++; }
        b.C('l' + r, rdy === R.i.length ? 'box' : pw ? 'box a' : 'frm a');
      }
      b.T('pre', W ? 'WAFFENGRUPPE ' + ((W.presetIndex || 0) + 1) + (W.presetName ? '  ' + cut(W.presetName, 30) : '') : '');
      const S = W && W.settings || {};
      for (let i = 0; i < WSET.length; i++) { const on = !!S[WSET[i][0]]; b.T('w' + i + 't', on ? WSET[i][2] : WSET[i][3]); b.C('w' + i, on ? 'tg on' : 'tg'); }
    };
  }
});

page('abwehr', {
  t: 'ABWEHR', rate: 2, need: 'v',
  keys: [{l: 'SCHILDE', a: 'v_power_toggle_shields', on: M => M.pw && M.pw.shieldGenerators}, {l: 'ENTKOPP.', a: 'v_ifcs_vector_decoupling_toggle', on: M => M.set && M.set.ifcsCoupled && !M.set.ifcsCoupled.active}],
  sub: () => 'Täuschkörper löst du im Spiel aus',
  make(g) {
    g.innerHTML = rc(20, 84, 960, 150, 'frm', 'wb', 6) + t(500, 150, '', 's4 mi b', 'wt') + t(500, 204, '', 's1 mi', 'ws')
      + rc(20, 254, 474, 250, 'frm f', '', 4) + t(40, 300, 'DECOY (HITZE)', 's1 d') + t(40, 420, '', 's6 b', 'dc') + t(474, 480, '', 's1 d e', 'dcm')
      + rc(506, 254, 474, 250, 'frm f', '', 4) + t(526, 300, 'NOISE (STÖRWOLKE)', 's1 d') + t(526, 420, '', 's6 b', 'ns') + t(960, 480, '', 's1 d e', 'nsm')
      + t(20, 560, 'Welche Abwehr gegen welche Rakete', 's1 d')
      + t(20, 612, 'IR  Wärmesucher', 's2') + t(980, 612, 'DECOY', 's2 e b')
      + t(20, 662, 'EM  Strahlungssucher', 's2') + t(980, 662, 'NOISE', 's2 e b')
      + t(20, 712, 'CS  Querschnittssucher', 's2') + t(980, 712, 'NOISE', 's2 e b')
      + `<path class="lf" d="M20 738H980"/>` + t(20, 782, 'Den Typ der anfliegenden Rakete meldet das Spiel nicht.', 's1 d') + t(20, 818, 'Im Zweifel beides auswerfen und den Kurs hart ändern.', 's1 d')
      + t(20, 884, 'SCHILD', 's1 d') + bar(160, 862, 330, 26, 'sh') + t(520, 884, 'RUMPF', 's1 d') + bar(650, 862, 330, 26, 'hu');
    const b = bind(g);
    return M => {
      const s = M.misl, maj = s.indexOf('MAJOR') === 0, min = s.indexOf('MINOR') === 0;
      b.C('wb', maj ? 'box r' + (M.blink ? ' lo' : '') : min ? 'frm a' : 'frm f');
      b.T('wt', maj ? 'RAKETE IM ANFLUG' : min ? 'RAKETE ERFASST UNS' : 'KEINE RAKETENWARNUNG'); b.C('wt', 's4 mi b ' + (maj ? 'k' : min ? 'a' : 'd'));
      b.T('ws', maj ? 'Jetzt Täuschkörper auswerfen und ausweichen' : min ? 'Täuschkörper bereithalten' : ''); b.C('ws', 's1 mi ' + (maj ? 'k' : 'a'));
      let dc = null, ns = null;
      for (const c of (M.wp && M.wp.countermeasures) || []) { const ty = en(c.type); if (ty === 'DECOY') dc = c.amount; else if (ty === 'NOISE') ns = c.amount; }
      const cm = M.ship && M.ship.cm;
      b.T('dc', dc == null ? '--' : String(dc)); b.C('dc', 's6 b' + (dc === 0 ? ' r' : dc != null && dc < 6 ? ' a' : ''));
      b.T('ns', ns == null ? '--' : String(ns)); b.C('ns', 's6 b' + (ns === 0 ? ' r' : ns != null && ns < 2 ? ' a' : ''));
      b.T('dcm', cm && cm[0] ? 'ab Werk ' + cm[0] : ''); b.T('nsm', cm && cm[1] ? 'ab Werk ' + cm[1] : '');
      const sl = M.sh ? M.sh.level : 0, hu = M.hull == null ? 0 : M.hull;
      b.W('sh', sl * 330); b.C('sh', 'fil' + lvl(sl)); b.W('hu', hu * 330); b.C('hu', 'fil' + lvl(hu));
    };
  }
});

// Schiffe mit Quantum-Störgerät oder EMP (gemeinsam.js: GERAET, UHR): was die Geräte ab Werk leisten, die eigene Uhr und was vor dem
// Auslösen zu prüfen ist. Das Spiel meldet für diese Geräte nichts und nimmt für sie keine Befehle an: Die Schaltflächen der Uhr
// (data-f="uhr") schalten nur die Uhr weiter und senden nichts ans Spiel. In der Ansicht Kampf steht die Seite auf solchen Schiffen
// an zweiter Stelle (pagesFor); auf anderen gehört sie zu keiner Ansicht und sagt, dass das Fahrzeug kein solches Gerät hat.
const UHR_F = {lad: ' a', aktiv: ' c', entl: ' d', kuehl: ' d'}; // Farbe der Stufe: lädt auf, aktiv, klingt ab. Das Wort steht immer dabei.
const S1B = 16.89; // Breite eines Zeichens der kleinsten Schrift (s1), zum Einpassen der Stufen
page('inter', {
  t: 'INTERDICTION', rate: 2, need: 'v',
  keys: [{l: 'NAV', a: 'v_master_mode_set_nav', on: M => M.mm === 'NAVIGATION'}, {l: 'SCM', a: 'v_master_mode_set_scm', on: M => M.mm === 'SCM'}, {l: 'WAFFEN-|ENERGIE', a: 'v_power_toggle_weapons', on: M => M.pw && M.pw.weapons}],
  kopf: M => { const G = GERAET.von(M.ship); return G ? G.reiter.toUpperCase() : 'INTERDICTION'; }, // auf einem Schiff, das nur ein EMP trägt, heißt die Seite EMP
  sub: M => { const G = GERAET.von(M.ship); return !G ? '' : G.titel === G.reiter ? M.name : G.titel; },
  fn: {uhr(el) { const a = el.getAttribute('data-u'); if (a === '*') UHR.zurueck('*'); else if (a) UHR.tipp(a); }},
  make(g) {
    let h = '';
    for (let i = 0; i < 2; i++) { // zwei Geräte nebeneinander, je 468 breit: Art, Name, große Strecke, bis zu fünf Werte
      const x = 20 + i * 492;
      h += `<g data-r="g${i}">` + t(x, 110, '', 's1 b', 'k' + i) + `<path class="lf" d="M${x} 124H${x + 468}"/>` + t(x, 158, '', 's1 d', 'n' + i) + t(x, 214, '', 's4 b', 'w' + i) + t(x + 468, 214, '', 's1 d e', 'l' + i);
      for (let j = 0; j < 5; j++) h += t(x, 256 + j * 36, '', 's1 d', 'z' + i + j + 'n') + t(x + 468, 256 + j * 36, '', 's1 e', 'z' + i + j);
      h += '</g>';
    }
    h += `<path class="lf" d="M20 416H980"/>` + t(20, 452, 'EIGENE UHR', 's1 d') + t(210, 452, '', 's1 b', 'ut') + t(980, 452, '', 's1 e', 'u2');
    for (let i = 0; i < 5; i++) h += `<g data-r="p${i}">` + rc(0, 468, 10, 44, 'frm f', 'p' + i + 'b', 3) + `<text x="0" y="499" class="s1 mi d" data-r="p${i}t" lengthAdjust="spacingAndGlyphs"></text></g>`;
    h += t(20, 600, '', 's1 d', 'ud') + t(110, 604, '', 's5 b', 'uz') + t(330, 604, '', 's3 d', 'uv') + bar(20, 624, 960, 26, 'ub');
    for (let j = 0; j < 3; j++) h += t(980, 546 + j * 30, '', 's1 d e', 'h' + j);
    for (let i = 0; i < 3; i++) { const x = 20 + i * 324; h += `<g class="tg" data-r="t${i}">${rc(x, 666, 312, 88, 'tb', '', 4)}${t(x + 16, 702, '', 's1 d', 't' + i + 'l')}${t(x + 16, 740, '', 's1 b', 't' + i + 't')}${hit(x, 666, 312, 88, `data-f="uhr" data-r="t${i}h"`)}</g>`; }
    h += `<path class="lf" d="M20 772H980"/>`;
    for (let j = 0; j < 4; j++) { const x = 20 + (j % 2) * 492, y = 808 + (j >> 1) * 36; h += t(x, y, '', 's1 d', 'v' + j + 'n') + t(x + 468, y, '', 's1 e b', 'v' + j); }
    for (let j = 0; j < 2; j++) h += t(20, 880 + j * 36, '', 's1 d', 'c' + j + 'n') + t(980, 880 + j * 36, '', 's1 e', 'c' + j);
    g.innerHTML = `<g data-r="da">${h}</g><g data-r="leer" class="off">` + t(500, 440, 'KEIN GERÄT', 's4 mi d') + t(500, 510, '', 's1 mi d', 'e1') + t(500, 550, '', 's1 mi d', 'e2') + '</g>';
    const b = bind(g);
    return M => {
      const G = GERAET.von(M.ship);
      b.C('da', G ? '' : 'off'); b.C('leer', G ? 'off' : '');
      if (!G) { const z = wrap2(T('Dieses Fahrzeug hat ab Werk weder Quantum-Störgerät noch EMP.'), 46); b.T('e1', z[0]); b.T('e2', z[1]); return; }
      UHR.fuer(M.cls || M.name, G);
      for (let i = 0; i < 2; i++) {
        const art = G.arten[i]; b.C('g' + i, art ? '' : 'off'); if (!art) continue;
        const w = GERAET.werte(G, art);
        b.T('k' + i, GERAET.NAME[art].toUpperCase()); b.T('n' + i, cut(GERAET.name(G, art).toUpperCase(), 27)); b.T('l' + i, w.gross[0].toUpperCase()); b.T('w' + i, GERAET.m(w.gross[1]));
        for (let j = 0; j < 5; j++) { const z = w.zeilen[j]; b.T('z' + i + j + 'n', z ? z[0] : ''); b.T('z' + i + j, z ? z[1] : ''); }
      }
      // die Uhr des ersten Geräts groß, die des zweiten als Zeile und als eigene Schaltfläche
      const a0 = G.arten[0], a1 = G.arten[1] || '', st = UHR.stand(a0), st1 = a1 ? UHR.stand(a1) : null, f = UHR_F[st.s] || '', n = st.stufen.length, pw = (960 - (n - 1) * 10) / n;
      b.A('ut', 'x', Math.round(20 + (T('EIGENE UHR').length + 1.4) * S1B)); b.T('ut', GERAET.KURZ[a0].toUpperCase());
      b.T('u2', st1 ? GERAET.KURZ[a1].toUpperCase() + '  ' + T(st1.wort).toUpperCase() + (st1.s === 'ruhe' ? '' : '  ' + UHR.zeit(st1)) : ''); b.C('u2', 's1 e' + (st1 && st1.s !== 'ruhe' ? UHR_F[st1.s] || '' : ' d'));
      for (let i = 0; i < 5; i++) {
        const wort = st.stufen[i], an = i === st.i; b.C('p' + i, wort ? '' : 'off'); if (!wort) continue;
        const x = Math.round(20 + i * (pw + 10)); b.A('p' + i + 'b', 'x', x); b.A('p' + i + 'b', 'width', Math.round(pw)); b.A('p' + i + 't', 'x', Math.round(x + pw / 2));
        const gross = T(wort.toUpperCase()); // die Länge zählt in der Sprache der Anzeige: ein langes Wort wird ins Kästchen gestaucht
        b.A('p' + i + 't', 'textLength', Math.round(Math.min(gross.length * S1B, pw - 18)));
        b.T('p' + i + 't', gross); b.C('p' + i + 'b', an ? 'box' + f : 'frm f'); b.C('p' + i + 't', 's1 mi ' + (an ? 'k b' : 'd'));
      }
      const zeit = st.s === 'ruhe' ? '--:--' : UHR.zeit(st);
      b.T('ud', UHR.dazu(st).toUpperCase()); b.T('uz', zeit); b.C('uz', 's5 b' + (st.s === 'ruhe' ? ' f' : f)); b.T('uv', st.dauer ? '/ ' + UHR.von(st) : ''); b.A('uv', 'x', Math.round(128 + zeit.length * 54.6));
      b.W('ub', st.anteil * 960); b.C('ub', 'fil' + f);
      wrapN(T('Die Uhr läuft nur hier: Tippe mit, wenn du im Spiel auslöst.'), 27, 3).forEach((z, j) => b.T('h' + j, z));
      const taste = (i, art, oben, unten, an) => { b.C('t' + i, art ? 'tg' + (an ? ' on' : '') + (unten ? '' : ' na') : 'off'); if (!art) return; b.A('t' + i + 'h', 'data-u', unten ? art : ''); b.T('t' + i + 'l', oben); b.T('t' + i + 't', (unten || 'Läuft ab').toUpperCase()); };
      taste(0, a0, GERAET.KURZ[a0].toUpperCase(), st.knopf, st.s !== 'ruhe');
      taste(1, a1, a1 ? GERAET.KURZ[a1].toUpperCase() : '', st1 ? st1.knopf : '', !!st1 && st1.s !== 'ruhe');
      { const laeuft = G.arten.some(a => UHR.stand(a).s !== 'ruhe'); b.C('t2', 'tg' + (laeuft ? '' : ' na')); b.A('t2h', 'data-u', laeuft ? '*' : ''); b.T('t2l', 'UHR'); b.T('t2t', 'AUF NULL'); }
      // was das Spiel rundherum meldet, darunter, was der Spieler selbst prüfen muss
      GERAET.live(M.vs, M.ast).forEach((l, j) => { b.T('v' + j + 'n', T(l[0]).toUpperCase()); b.T('v' + j, T(l[1]).toUpperCase()); b.C('v' + j, 's1 e b' + (l[2] ? ' a' : '')); }); // erst übersetzen, dann groß: „Waffen-Energie“ fände GROSS keinen Eintrag
      const pr = GERAET.vorher(G, M.vs, M.ast).filter(z => z[2] !== 'live');
      for (let j = 0; j < 2; j++) { const z = pr[j]; b.T('c' + j + 'n', z ? z[0] : ''); b.T('c' + j, z ? z[1].toUpperCase() : ''); b.C('c' + j, 's1 e ' + (z && z[2] === 'hinweis' ? 'a' : 'd')); }
    };
  }
});

const TRK = {IR: 'IR Wärme', EM: 'EM Strahlung', CS: 'CS Querschnitt'};
page('raketen', {
  t: 'RAKETEN', rate: 5, need: 'v',
  keys: [{l: 'MODUS −', a: 'v_operator_mode_cycle_back'}, {l: 'MODUS +', a: 'v_operator_mode_cycle_forward'}, {l: 'WAFFEN-|ENERGIE', a: 'v_power_toggle_weapons', on: M => M.pw && M.pw.weapons}],
  sub: M => M.op === 'MISSILE' ? 'RAKETENMODUS AKTIV' : 'Raketenmodus über MODUS + wählen',
  make(g) {
    let h = t(20, 112, 'Bestückung ab Werk laut Schiffsdaten', 's1 d') + t(20, 162, 'RAKETE', 's1 d') + t(560, 162, 'GR', 's1 d e') + t(760, 162, 'SCHADEN', 's1 d e') + t(980, 162, 'ERFASSUNG', 's1 d e') + `<path class="lf" d="M20 174H980"/>`;
    for (let i = 0; i < 6; i++) { const y = 222 + i * 92; h += t(20, y, '', 's2 b', 'n' + i) + t(560, y, '', 's2 e d', 's' + i) + t(760, y, '', 's2 e', 'd' + i) + t(980, y, '', 's2 e', 'r' + i) + t(20, y + 36, '', 's1 d', 't' + i); }
    h += `<path class="lf" d="M20 760H980"/>` + t(20, 806, '', 's1 d', 'nt') + t(20, 842, 'Den geladenen Bestand meldet das Spiel nicht.', 's1 d') + t(20, 878, 'IR sucht Wärme, EM Strahlung, CS den Querschnitt.', 's1 d');
    g.innerHTML = h;
    const b = bind(g);
    let last = null;
    return M => {
      const S = M.ship;
      if (S === last) return;
      last = S;
      const L = S && S.msl || [];
      for (let i = 0; i < 6; i++) {
        const m = L[i];
        b.T('n' + i, m ? m[5] + '× ' + cut(m[0], 21) : ''); b.T('s' + i, m ? 'S' + m[1] : ''); b.T('d' + i, m ? grp(m[3]) : ''); b.T('r' + i, m ? dist(m[4]) : ''); b.T('t' + i, m ? 'Lenkung: ' + (TRK[m[2]] || m[2]) : '');
      }
      b.T('nt', !S ? 'Für dieses Schiff liegen keine Daten vor.' : L.length ? 'Datenstand ' + STAND : 'Dieses Schiff trägt ab Werk keine Raketen.');
    };
  }
});
