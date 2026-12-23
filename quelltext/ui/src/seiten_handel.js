// ---------------------------------------------------------------- Seiten: Trading (Handelspotenzial, Logs, Finanzen)
// Diese Seiten laufen auch ohne Verbindung zum Spiel (frei: true). Neu gezeichnet wird nur, wenn neue Daten da sind.
function hdSeite(bau) { // baut den Inhalt neu, sobald sich Daten, Filter oder die Blätterstelle geändert haben
  return (g, mfd) => {
    let sig = '';
    return () => { HD.zeigen(); const s = HD.v + '|' + (mfd.hdBlatt || 0) + '|' + (mfd.hdArt || ''); if (s === sig) return; sig = s; bau(g, mfd); };
  };
}
const hdBlatt = (mfd, n, je) => { const max = Math.max(1, Math.ceil(n / je)); mfd.hdMax = max; mfd.hdBlatt = Math.min(mfd.hdBlatt || 0, max - 1); return mfd.hdBlatt; };
const hdWeiter = {l: 'BLÄT-|TERN', f: (M, m) => { m.hdBlatt = ((m.hdBlatt || 0) + 1) % (m.hdMax || 1); }};
const hdFuss = (mfd, links) => t(20, 908, links, 's1 d') + (mfd.hdMax > 1 ? t(980, 908, (mfd.hdBlatt + 1) + ' / ' + mfd.hdMax, 's1 d e') : '');
const hdLeer = s => { const w = wrapN(T(s), 44, 3); return w.map((x, i) => t(500, 430 + i * 42, x, 's2 mi d')).join(''); };
const hdZeile = (i, y, h, f) => hit(10, y, 980, h, `data-f="${f}" data-i="${i}"`);
const hdSort = () => T((HD.SORT.find(x => x[0] === HD.f.sort) || HD.SORT[0])[1]);

page('handel', {
  t: 'HANDEL', rate: 5, frei: true,
  sub: () => HD.demo ? T('BEISPIELDATEN') : HD.standText(),
  keys: [{l: 'SORTIE-|RUNG', f: () => HD.naechste('sort', HD.SORT)}, {l: 'EINKAUF|AB', f: () => HD.naechste('ab', HD.AB)},
    {l: 'BESTAND|EGAL', on: () => HD.f.lager && HD.f.bedarf, f: () => { const an = !(HD.f.lager && HD.f.bedarf); HD.setze({lager: an, bedarf: an}); }}, {l: 'FILTER', f: () => HD.filter()}, hdWeiter],
  make: hdSeite((g, mfd) => {
    const R = HD.r || {}, fr = (R.fracht || []).filter(x => x.ziele && x.ziele.length), bord = mfd.hdArt === 'fracht' && fr.length > 0;
    let h = t(20, 104, cut(HD.ortText() || T('Standort unbekannt'), fr.length ? 42 : 60), 's2 b') + t(20, 144, cut((HD.schiffName() || T('Kein Schiff')) + ' · ' + HD.scu(R.raum || 0) + (R.mitGeld && !fr.length ? ' · ' + T('Budget') + ' ' + HD.kurz(R.budget) : ''), fr.length ? 44 : 60), 's1 d');
    if (fr.length) h += btn(730, 74, 250, 74, bord ? 'ROUTEN' : 'AN BORD: ' + fr.length, 'data-f="bord"');
    h += `<path class="lf" d="M20 162H980"/>`;
    const L = bord ? fr.flatMap(x => x.ziele.map(z => Object.assign({an: x}, z))) : R.routen || [], je = 6, b = hdBlatt(mfd, L.length, je);
    mfd.hdL = L; mfd.hdBord = bord;
    if (!L.length) h += hdLeer(HD.leer());
    L.slice(b * je, b * je + je).forEach((r, i) => {
      const y = 166 + i * 118, re = bord ? HD.alter(r.t) : r.stunde != null ? '≈ ' + HD.kah(r.stunde) : ''; // rechts steht Alter oder Stundenverdienst: Der Weg links endet davor (die Zeile fasst 56 Zeichen)
      h += t(20, y + 34, cut(r.ware, 26) + ' ' + HD.scu(r.scu), 's2 b' + (r.illegal ? ' a' : '')) + t(980, y + 34, HD.plus(r.gewinn), 's2 e b' + (r.gewinn < 0 ? ' r' : ''))
        + t(20, y + 68, cut((bord ? '→ ' : r.von + ' → ') + HD.mitSys(r.nach, r.nachSys), Math.min(46, 54 - re.length)), 's1') + t(980, y + 68, re, 's1 e')
        + t(20, y + 100, (bord ? '' : T('EK') + ' ' + HD.n0(r.kauf) + ' · ') + T('VK') + ' ' + HD.n0(r.verkauf) + ' · ' + T(bord ? 'Erlös' : 'Investition') + ' ' + HD.n0(bord ? r.erloes : r.invest), 's1 d') + (bord ? '' : t(980, y + 100, HD.proz(r.rendite), 's1 d e'))
        + `<path class="lf" d="M20 ${y + 114}H980"/>` + hdZeile(b * je + i, y, 114, 'zeile');
    });
    h += hdFuss(mfd, T(bord ? 'Beste Verkaufsorte für offene Fracht' : (HD.AB.find(x => x[0] === HD.f.ab) || HD.AB[0])[1]) + (bord ? '' : ', ' + T('nach') + ' ' + hdSort()));
    g.innerHTML = h;
  }),
  fn: {
    bord(el, m) { m.hdArt = m.hdArt === 'fracht' ? '' : 'fracht'; m.hdBlatt = 0; },
    zeile(el, m) { const r = (m.hdL || [])[+el.dataset.i]; if (!r) return; if (m.hdBord) { const v = HD.z.vorgaenge.find(x => x.id === r.an.id); if (v) HD.vorgang(v); } else HD.route(r); }
  }
});

const HD_FILTER = [['', 'Alle'], ['laufend', 'Offen und geplant'], ['fertig', 'Abgeschlossen'], ['verloren', 'Mit Verlust']];
const hdPasst = {'': () => true, laufend: v => v.rest > 0 || v.status === 'geplant', fertig: v => v.status === 'abgeschlossen', verloren: v => v.weg > 0};
page('hlog', {
  t: 'HANDELSLOG', rate: 5, frei: true,
  sub: () => HD.demo ? T('BEISPIELDATEN') : HD.z ? HD.z.kanal : '',
  keys: [{l: 'STATUS', f: (M, m) => { const i = HD_FILTER.findIndex(x => x[0] === (m.hdArt || '')); m.hdArt = HD_FILTER[(i + 1) % HD_FILTER.length][0]; m.hdBlatt = 0; }}, {l: 'EINKAUF|EINTRAG.', f: () => HD.kauf()}, undefined, undefined, hdWeiter],
  make: hdSeite((g, mfd) => {
    const z = HD.z, s = z && z.summe || {}, art = mfd.hdArt || '', L = (z && z.vorgaenge || []).filter(hdPasst[art] || hdPasst['']), je = 6, b = hdBlatt(mfd, L.length, je);
    mfd.hdL = L;
    let h = t(20, 98, 'GEWINN AUS HANDEL', 's1 d') + t(20, 142, z ? HD.plus(s.handel) : '–', 's3 b' + (s.handel < 0 ? ' r' : '')) + t(500, 98, 'kaUEC/h', 's1 d') + t(500, 142, s.stunde != null ? HD.ka(s.stunde) : '–', 's3 b') + t(980, 98, 'ABGESCHLOSSEN', 's1 d e') + t(980, 142, z ? String(s.fertig) : '–', 's3 e b') + `<path class="lf" d="M20 162H980"/>`;
    if (!L.length) h += hdLeer(!z ? HD.fehler || 'Lädt …' : art ? 'Kein Vorgang mit diesem Status.' : 'Noch kein Handel. Käufe und Verkäufe am Terminal erscheinen hier von selbst.');
    const klein = v => { const vk = v.verkaeufe || [], o = vk.length ? vk[vk.length - 1].ort : v.plan ? v.plan.nach : ''; return (v.ohne ? T('Einkauf unbekannt') : v.status === 'geplant' ? v.plan.von : v.ort || '–') + (o ? ' → ' + o : ''); };
    L.slice(b * je, b * je + je).forEach((v, i) => {
      const y = 166 + i * 118, bug = v.rest > 0 && v.status !== 'geplant', plan = v.status === 'geplant';
      h += t(20, y + 34, cut(v.ware, 24) + ' ' + HD.scu(plan ? v.plan.scu : v.scu), 's2 b') + t(980, y + 34, HD.STATUS[v.status], 's1 e' + ({verloren: ' r', offen: ' a', teilweise: ' a', geplant: ' c'}[v.status] || ''))
        + t(20, y + 68, cut(HD.wann(v.t) + ' ' + klein(v), bug ? 48 : 60), 's1')
        + t(20, y + 100, cut(plan ? T('Erwartet') + ' ' + HD.plus(v.plan.erloes - v.plan.kauf) : (v.ohne ? '' : T('EK') + ' ' + HD.kurz(v.kosten) + ' · ') + T('Erlös') + ' ' + HD.kurz(v.erloes) + ' · ' + HD.plus(v.gewinn) + (v.rendite != null ? ' · ' + HD.proz(v.rendite) : '') + (v.stunde != null && !bug ? ' · ' + HD.kah(v.stunde) : ''), bug ? 50 : 61), 's1 d')
        + `<path class="lf" d="M20 ${y + 114}H980"/>` + hdZeile(b * je + i, y, 114, 'zeile') + (bug ? btn(850, y + 46, 130, 62, '🐞 BUG', `data-f="bug" data-i="${b * je + i}"`) : '');
    });
    g.innerHTML = h + hdFuss(mfd, T((HD_FILTER.find(x => x[0] === art) || HD_FILTER[0])[1]));
  }),
  fn: {zeile(el, m) { const v = (m.hdL || [])[+el.dataset.i]; if (v) HD.vorgang(v); }, bug(el, m) { const v = (m.hdL || [])[+el.dataset.i]; if (v) HD.verlust(v); }}
});

page('fin', {
  t: 'FINANZEN', rate: 5, frei: true,
  sub: () => HD.demo ? T('BEISPIELDATEN') : HD.z ? HD.z.kanal : '',
  keys: [{l: 'TAGE', on: () => HD.f.zeit === 'tag', f: () => HD.setze({zeit: 'tag'})}, {l: 'WOCHEN', on: () => HD.f.zeit === 'woche', f: () => HD.setze({zeit: 'woche'})}, {l: 'MONATE', on: () => HD.f.zeit === 'monat', f: () => HD.setze({zeit: 'monat'})}, {l: 'BUCHUNG|EINTRAG.', f: () => HD.buchung()}, hdWeiter],
  make: hdSeite((g, mfd) => {
    const z = HD.z, s = z && z.summe || {}, B = z && z.buchungen || [], je = 5, b = hdBlatt(mfd, B.length, je);
    mfd.hdL = B;
    let h = [['KONTOSTAND', z && z.stand != null ? HD.n0(z.stand) : '–', ''], ['GEBUNDEN', z ? HD.n0(s.geb) : '–', ''], ['NETTOGEWINN', z ? HD.plus(s.netto) : '–', s.netto < 0 ? ' r' : '']].map((k, i) => { const x = 20 + i * 324; return rc(x, 76, 312, 86, 'frm f', '', 4) + t(x + 14, 106, k[0], 's1 d') + t(x + 298, 148, k[1], (k[1].length > 13 ? 's2' : 's3') + ' e b' + k[2]); }).join('');
    if (z) h += t(20, 196, HD.ablesen(), 's1', 'lese') + `<g data-r="dia">${HD.diagramm(960, 330, 22, 20, 208)}</g>` + hit(10, 62, 980, 112, 'data-f="tab"');
    else h += hdLeer(HD.fehler || 'Lädt …');
    h += `<path class="lf" d="M20 548H980"/>`;
    if (z && !B.length) h += t(500, 700, 'Noch keine Buchungen.', 's2 mi d');
    B.slice(b * je, b * je + je).forEach((x, i) => {
      const y = 552 + i * 65, un = HD.unklar(x);
      h += t(20, y + 28, HD.wann(x.t) + ' ' + T(HD.katName(x)) + (HD.fraglich(x) ? ' ?' : ''), 's1' + (un ? ' a' : '')) + t(980, y + 32, HD.plus(x.betrag), 's2 e b' + (x.betrag < 0 ? '' : ' c')) + t(20, y + 56, cut(T(x.zweck || (un ? 'Antippen und Kategorie wählen' : '')), 50), 's1 d')
        + `<path class="lf" d="M20 ${y + 63}H980"/>` + hdZeile(b * je + i, y, 63, 'zeile');
    });
    g.innerHTML = h + hdFuss(mfd, s.unklar ? Tf('{0} nicht zugeordnet', s.unklar) : '');
    const d = g.querySelector('[data-r="dia"]'), l = g.querySelector('[data-r="lese"]'); if (d) HD.lesbar(d, x => { l.textContent = x; });
  }),
  fn: {tab() { HD.auswertung(); }, zeile(el, m) { const x = (m.hdL || [])[+el.dataset.i]; if (x) HD.buchung(x); }}
});
HD.hooks.push(() => { for (const m of MFDS) if (m.page && m.page.frei) m.update(true); });
