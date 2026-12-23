// ---------------------------------------------------------------- Seiten: Inventar (Blueprints, Schiffe)
// Wie die Handelsseiten laufen sie ohne Verbindung zum Spiel (frei: true) und zeichnen nur neu, wenn sich etwas geändert hat.
function invSeite(bau, uhr) { // uhr: die Seite zeigt Zeiten wie „vor 5 min“ und zeichnet deshalb jede Minute neu
  return (g, mfd) => {
    let sig = '';
    return () => { INV.zeigen(); const s = INV.v + '|' + (mfd.hdBlatt || 0) + (uhr ? '|' + Math.floor(Date.now() / 60000) : ''); if (s === sig) return; sig = s; bau(g, mfd); };
  };
}
const invName = (liste, v) => T((liste.find(x => x[0] === v) || liste[0])[1]);
// Namen, Orte und Notizen sind Daten und laufen nicht durch die Übersetzung (t übersetzt, was es bekommt)
const invRoh = (x, y, s, c) => `<text x="${x}" y="${y}" class="${c}">${esc(s)}</text>`;
const invSub = () => HD.demo ? T('BEISPIELDATEN') : INV.z ? INV.z.kanal : '';

page('bp', {
  t: 'BLUEPRINTS', rate: 5, frei: true, sub: invSub,
  keys: [{l: 'GRUPPE', on: () => !!INV.f.art, f: (M, m) => { m.hdBlatt = 0; INV.naechste('art', INV.ARTEN); }}, {l: 'SORTIE-|RUNG', f: (M, m) => { m.hdBlatt = 0; INV.naechste('sortP', INV.SORT_P); }},
    {l: 'SUCHEN', on: () => !!INV.such, f: (M, m) => { m.hdBlatt = 0; INV.suchen(); }}, {l: 'EIN-|TRAGEN', f: () => INV.planNeu()}, hdWeiter],
  make: invSeite((g, mfd) => {
    const L = INV.plaene(), je = 9, b = hdBlatt(mfd, L.length, je);
    mfd.hdL = L;
    let h = invRoh(20, 104, INV.kopfP(L), 's2 b') + invRoh(20, 144, cut((INV.such ? T('Suche') + ' „' + INV.such + '“ · ' : '') + invName(INV.ARTEN, INV.f.art) + ' · ' + invName(INV.SORT_P, INV.f.sortP), 45), 's1 d')
      + btn(790, 74, 190, 74, 'INFO', 'data-f="info"') + `<path class="lf" d="M20 162H980"/>`;
    if (!L.length) h += hdLeer(INV.leerP());
    L.slice(b * je, b * je + je).forEach((p, i) => {
      const y = 166 + i * 80;
      h += invRoh(20, y + 34, cut(p.n, 48), 's2 b') + t(20, y + 66, INV.artName(p), 's1 d') + invRoh(980, y + 66, INV.zeitP(p), 's1 d e') + `<path class="lf" d="M20 ${y + 78}H980"/>` + hdZeile(b * je + i, y, 78, 'zeile');
    });
    g.innerHTML = h + hdFuss(mfd, INV.scanText());
  }),
  fn: {info() { INV.infoPlaene(); }, zeile(el, m) { const p = (m.hdL || [])[+el.dataset.i]; if (p) INV.plan(p); }}
});

page('flotte', {
  t: 'SCHIFFE', rate: 5, frei: true, sub: invSub,
  keys: [{l: 'SORTIE-|RUNG', f: (M, m) => { m.hdBlatt = 0; INV.naechste('sortS', INV.SORT_S); }}, {l: 'EIN-|TRAGEN', f: () => INV.schiffNeu()}, undefined, undefined, hdWeiter],
  make: invSeite((g, mfd) => {
    const L = INV.schiffe(), je = 6, b = hdBlatt(mfd, L.length, je), hier = INV.z && INV.z.hier || [];
    mfd.hdL = L;
    let h = invRoh(20, 104, INV.kopfS(), 's2 b') + invRoh(20, 144, cut(hier.length ? T('Du bist hier:') + ' ' + hier.join(' › ') : invName(INV.SORT_S, INV.f.sortS), 45), 's1 d')
      + btn(790, 74, 190, 74, 'INFO', 'data-f="info"') + `<path class="lf" d="M20 162H980"/>`;
    if (!L.length) h += hdLeer(INV.leerS());
    L.slice(b * je, b * je + je).forEach((s, i) => {
      const y = 166 + i * 118, st = INV.status(s), zeit = INV.zeitS(s);
      h += invRoh(20, y + 34, cut(s.name, 32), 's2 b') + t(980, y + 34, st[0], 's1 e' + ({r: ' r', a: ' a', c: ' c', d: ' d'}[st[1]] || ''))
        + invRoh(20, y + 68, cut(INV.ortText(s), 57), 's1' + (s.ort && s.ort.length ? '' : ' d')) + invRoh(20, y + 100, cut([zeit, s.notiz].filter(Boolean).join(' · '), 57), 's1 d')
        + `<path class="lf" d="M20 ${y + 114}H980"/>` + hdZeile(b * je + i, y, 114, 'zeile');
    });
    g.innerHTML = h + hdFuss(mfd, hier.length ? invName(INV.SORT_S, INV.f.sortS) : '');
  }, true),
  fn: {info() { INV.infoSchiffe(); }, zeile(el, m) { const s = (m.hdL || [])[+el.dataset.i]; if (s) INV.schiff(s); }}
});
INV.hooks.push(() => { for (const m of MFDS) if (m.page && m.page.frei) m.update(true); });
