// ---------------------------------------------------------------- Inventar: gemeinsamer Teil beider Ansichten
// Blueprints und die eigene Schiffsliste. Gesammelt und gespeichert wird im Programm (inventar.go, inventar_log.go);
// hier steht nur, was beide Ansichten zum Zeigen und Bedienen brauchen. Geladen wird erst, wenn eine Inventarseite sichtbar ist.
const INV = (() => {
  const D = HD.dlg, esc = D.esc;
  const ARTEN = [['', 'Alle'], ['ruestung', 'Rüstung'], ['kleidung', 'Kleidung'], ['waffe', 'Handwaffen'], ['bordwaffe', 'Bordwaffen'], ['zubehoer', 'Zubehör'], ['sonst', 'Sonstiges']];
  const ART = Object.fromEntries(ARTEN);
  const SORT_P = [['name', 'Name'], ['neu', 'Neueste zuerst'], ['art', 'Gruppe']];
  const SORT_S = [['zeit', 'Zuletzt genutzt'], ['name', 'Name'], ['ort', 'Ort']];
  const GRUND = {Combat: 'Kampf', Collision: 'Kollision', SelfDestruct: 'Selbstzerstörung'};
  // Gruppe und Sortierung gehören zum Profil des Geräts, die Listen gehören dem Programm. Der Suchtext gilt, bis die Seite neu lädt.
  const VORGABE = {art: '', sortP: 'name', sortS: 'zeit'};
  const f = PROF.d.inventar = Object.assign({}, VORGABE, PROF.d.inventar && typeof PROF.d.inventar === 'object' ? PROF.d.inventar : {});
  if (!ART[f.art]) f.art = '';
  if (!SORT_P.some(x => x[0] === f.sortP)) f.sortP = 'name';
  if (!SORT_S.some(x => x[0] === f.sortS)) f.sortS = 'zeit';
  const I = {f, z: null, v: 0, fehler: '', such: '', hooks: [], ARTEN, SORT_P, SORT_S};

  // ---- Laden
  let tick = 0, laedt = false, nochmal = false, zuletzt = 0, sichtbar = 0, demoWar = false, demoDaten = null;
  const melden = () => { I.v++; for (const h of I.hooks) { try { h(); } catch (e) { console.error(e); } } };
  const istDemo = () => HD.demo || !!SCC.ohne;
  function laden() {
    if (istDemo()) { zuletzt = Date.now(); demoWar = true; I.z = demoDaten || (demoDaten = demoZ()); I.fehler = ''; melden(); return Promise.resolve(); }
    if (laedt) { nochmal = true; return Promise.resolve(); }
    laedt = true; zuletzt = Date.now();
    return fetch('/api/inventar').then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(z => { I.z = z; demoWar = false; I.fehler = ''; })
      .catch(() => { I.fehler = 'Das Programm SC Cockpit antwortet nicht'; })
      .then(() => { laedt = false; melden(); if (nochmal) { nochmal = false; laden(); } });
  }
  I.laden = laden;
  // von sichtbaren Inventarseiten aufgerufen; wechselt die Ansicht in die Demo oder zurück, gelten die anderen Daten
  I.zeigen = () => { sichtbar = Date.now(); if (I.z && istDemo() !== demoWar) I.z = null; if (!I.z && !laedt || Date.now() - zuletzt > 300000) laden(); };
  I.meldung = neu => { if (neu && !I.z && !I.fehler) return; // erste Verbindung: geladen wird, sobald eine Inventarseite sichtbar ist
    if (Date.now() - sichtbar > 20000) { if (I.z) zuletzt = 0; return; } clearTimeout(tick); tick = setTimeout(laden, 250); };
  I.setze = o => { Object.assign(f, o); PROF.save(); melden(); };
  I.naechste = (feld, liste) => { const i = liste.findIndex(x => x[0] === f[feld]); I.setze({[feld]: liste[(i + 1) % liste.length][0]}); };
  I.suche = s => { s = String(s == null ? '' : s); if (s === I.such) return; I.such = s; melden(); };
  I.auftrag = q => {
    if (istDemo()) return Promise.reject(new Error(T('In der Demo wird nichts gespeichert.')));
    return fetch('/api/inventar', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(q)}).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .catch(() => { throw new Error(T('Nicht gespeichert')); }).then(j => { if (!j.ok) throw new Error(T(j.grund || 'Nicht gespeichert')); return laden(); });
  };

  // ---- Blueprints
  const KOL = new Intl.Collator(LOC, {numeric: true, sensitivity: 'base'});
  const kern = n => String(n).replace(/^\[[^\]]*\]\s*/, ''); // „[P-S4] Deadbolt IV Cannon“ steht unter D
  const MO = LX('2-digit', 'short');
  const DK = new Intl.DateTimeFormat(LOC, {day: '2-digit', month: MO, year: '2-digit'}), DJ = new Intl.DateTimeFormat(LOC, {day: '2-digit', month: MO, year: 'numeric', hour: '2-digit', minute: '2-digit'});
  const wannJ = t => t ? DJ.format(new Date(t)).replace(',', '') : '–';
  I.datum = t => t ? DK.format(new Date(t)) : '';
  I.art = p => ART[p.art] && p.art || 'sonst';
  I.artName = p => ART[I.art(p)];
  I.zahlen = () => { const o = {'': 0}; for (const p of I.z && I.z.plaene || []) { const a = I.art(p); o['']++; o[a] = (o[a] || 0) + 1; } return o; };
  let pKey = '', pListe = [];
  I.plaene = () => { // gewählte Gruppe, Suchtext und Sortierung angewandt
    const k = I.v + '|' + f.art + '|' + f.sortP + '|' + I.such;
    if (k === pKey) return pListe;
    const s = I.such.trim().toLowerCase(), pos = p => ARTEN.findIndex(x => x[0] === I.art(p)), name = (a, b) => KOL.compare(kern(a.n), kern(b.n)) || KOL.compare(a.n, b.n);
    const l = (I.z && I.z.plaene || []).filter(p => (!f.art || I.art(p) === f.art) && (!s || p.n.toLowerCase().indexOf(s) >= 0));
    l.sort(f.sortP === 'neu' ? (a, b) => (b.t || 0) - (a.t || 0) || name(a, b) : f.sortP === 'art' ? (a, b) => pos(a) - pos(b) || name(a, b) : name);
    pKey = k; pListe = l;
    return l;
  };
  I.kopfP = L => { const n = (I.z && I.z.plaene || []).length; return !I.z ? '' : L.length !== n ? Tf('{0} von {1} Blueprints', L.length, n) : n === 1 ? T('1 Blueprint') : Tf('{0} Blueprints', n); };
  I.zeitP = p => p.hand ? T('von Hand') : I.datum(p.t);
  I.scanText = () => { const s = I.z && I.z.scan; return s && s.laeuft ? Tf('Alte Protokolle werden gelesen: {0} von {1}', s.fertig, s.gesamt) : ''; };
  I.leerP = () => {
    const z = I.z; if (I.fehler) return I.fehler; if (!z) return 'Lädt …';
    if (z.plaene.length) return 'Kein Blueprint passt zu Suche und Gruppe.';
    if (!z.logAn) return 'Das Lesen der Game.log ist ausgeschaltet. Blueprints lassen sich nur von Hand eintragen.';
    return 'Noch kein Blueprint bekannt. Das Spiel meldet ihn nur in dem Moment, in dem du ihn erhältst. Alles andere trägst du über „Eintragen“ nach.';
  };

  // ---- Schiffe
  I.schiffe = () => {
    const l = (I.z && I.z.schiffe || []).slice(), zeit = s => Math.max(s.t || 0, s.seit || 0), ort = s => s.ort && s.ort.length ? s.ort.join(' ') : '\uffff', name = (a, b) => KOL.compare(a.name, b.name) || a.id - b.id;
    l.sort(f.sortS === 'name' ? name : f.sortS === 'ort' ? (a, b) => KOL.compare(ort(a), ort(b)) || name(a, b) : (a, b) => (b.anBord ? 1 : 0) - (a.anBord ? 1 : 0) || zeit(b) - zeit(a) || name(a, b));
    return l;
  };
  // Zustand eines Schiffs in Worten, dazu die Farbe: r rot, a gelb, g grün, c hervorgehoben, d leise
  I.status = s => s.kaputt ? (s.stufe >= 2 ? ['Zerstört', 'r'] : ['Außer Gefecht', 'a']) : s.anBord ? ['An Bord', 'c'] : s.stand === 'gelandet' ? ['Gelandet', 'g'] : s.stand === 'flug' ? ['Zuletzt im Flug', 'a']
    : s.stand === 'hand' ? ['Ort von Hand', ''] : s.seit ? ['Zuletzt geflogen', 'd'] : s.hand ? ['Von Hand', 'd'] : ['Ort unbekannt', 'd'];
  I.ortText = s => s.ort && s.ort.length ? s.ort.join(' › ') : T('Ort unbekannt');
  // die Zeit gehört zum Status: wann zerstört, wann zuletzt geflogen, sonst seit wann der Ort gilt
  I.zeitS = s => { const t = s.kaputt || !s.stand && s.seit || s.t || s.seit; return s.anBord && !s.kaputt || !t ? '' : Date.now() - t < 60000 ? T('gerade eben') : HD.alter(t); };
  I.kopfS = () => { const n = (I.z && I.z.schiffe || []).length; return !I.z ? '' : n === 1 ? T('1 Schiff') : Tf('{0} Schiffe', n); };
  I.leerS = () => I.fehler || (!I.z ? 'Lädt …' : 'Noch kein Schiff bekannt. Sobald du eins steuerst, steht es hier mit seinem Ort.');

  // ---- Dialoge (Bausteine aus handel.js)
  const absatz = s => `<p>${esc(T(s))}</p>`;
  const tun = q => { const bs = document.querySelectorAll('#hdlg .hf button'); for (const b of bs) b.disabled = true;
    return I.auftrag(q).then(() => D.zu()).catch(e => { D.zeige(e); for (const b of bs) b.disabled = false; }); };
  const ORT_FELD = 'Ort (Teile mit › oder > trennen)';
  I.plan = p => D.auf(p.n, [D.zeilen([['Gruppe', T(I.artName(p))], [p.hand ? 'Eingetragen' : 'Erhalten', wannJ(p.t)], ['Herkunft', T(p.hand ? 'Von Hand' : 'Game.log')]])
    + absatz('Entfernen nimmt den Blueprint nur aus dieser Liste. Im Spiel ändert sich nichts.'), D.taste('Entfernen', 'weg')],
    () => D.zweimal('weg', 'Entfernen', () => tun({op: 'planWeg', name: p.n})));
  I.planNeu = () => D.auf('Blueprint eintragen', [absatz('Für Blueprints, die das Spiel nie gemeldet hat: solche, die jeder von Anfang an hat, und solche von einem anderen PC.')
    + D.feld('Name des Blueprints', 'name', '', 'maxlength="120"') + '<p data-ok></p>', D.taste('Eintragen', 'ok', 'hp')],
    () => D.tasten({ok() {
      const name = D.wert('name'); if (!name) { D.zeige(T('Bitte einen Namen eintragen.')); return; }
      // der Dialog bleibt offen: so lassen sich mehrere nacheinander eintragen
      I.auftrag({op: 'planNeu', name}).then(() => { const e = D.q('[name="name"]'), ok = D.q('[data-ok]'); if (!e || !ok) return; e.value = ''; e.focus(); D.zeige(''); ok.textContent = Tf('„{0}“ ist eingetragen.', name); })
        .catch(e => { const ok = D.q('[data-ok]'); if (ok) ok.textContent = ''; D.zeige(e); });
    }}));
  I.suchen = () => D.auf('Blueprints suchen', [D.feld('Name enthält', 'such', I.such, 'maxlength="60"'), D.taste('Suchen', 'ok', 'hp') + D.taste('Alle zeigen', 'alle')],
    () => D.tasten({ok() { const s = D.wert('such'); D.zu(); I.suche(s); }, alle() { D.zu(); I.suche(''); }}));
  I.infoPlaene = () => {
    const z = I.z || {}, P = z.plaene || [], hand = P.filter(p => p.hand).length, sc = z.scan || {};
    D.auf('Woher die Blueprints stammen', [D.zeilen([['Liste', z.kanal || '–'], ['Blueprints', P.length + (hand ? ' (' + Tf('{0} von Hand', hand) + ')' : '')],
      ['Game.log', T(!z.logAn ? 'ausgeschaltet' : z.logDa ? 'wird mitgelesen' : 'nicht gefunden')], ['Alte Protokolle', sc.laeuft ? Tf('{0} von {1} gelesen', sc.fertig, sc.gesamt) : Tf('{0} gelesen', z.gelesen || 0)]])
      + absatz('Das Spiel bietet keine Abfrage für Blueprints. Es schreibt nur in dem Moment eine Meldung in die Game.log, in dem du einen Blueprint erhältst. SC Cockpit liest diese Meldungen mit und durchsucht einmal die alten Protokolle im Ordner logbackups.')
      + absatz('Nicht erkannt werden deshalb Blueprints, die jeder von Anfang an hat, Blueprints aus Sitzungen an einem anderen PC und solche, deren Protokoll schon gelöscht ist. Trage sie über „Eintragen“ nach.')
      + absatz('Die Gruppe richtet sich nach dem Namen. Was SC Cockpit nicht zuordnen kann, etwa Komponenten, steht unter „Sonstiges“.')
      + (SCC.lokal ? absatz('„Neu einlesen“ durchsucht alle Protokolle noch einmal und bringt auch entfernte Blueprints zurück. „Liste leeren“ ist für die Zeit nach einem Wipe gedacht: Es entfernt alle Einträge, ältere Meldungen zählen danach nicht mehr.')
        : absatz('Neu einlesen und leeren lässt sich die Liste nur am PC, auf dem SC Cockpit läuft.')),
      SCC.lokal ? D.taste('Neu einlesen', 'lesen') + D.taste('Liste leeren', 'leer', 'hw') : ''],
      () => { D.tasten({lesen: () => tun({op: 'planLesen'})}); D.zweimal('leer', 'Liste leeren', () => tun({op: 'planLeer'})); });
  };
  I.schiff = s => {
    const st = I.status(s), hier = I.z && I.z.hier || [];
    D.auf(s.name, [D.zeilen([['Status', T(st[0])], s.kaputt && [s.stufe >= 2 ? 'Zerstört' : 'Außer Gefecht', wannJ(s.kaputt) + (s.grund ? ', ' + T(GRUND[s.grund] || s.grund) : '')],
      ['Stand vom', wannJ(s.t)], s.seit && ['Zuletzt eingestiegen', wannJ(s.seit)], ['Herkunft', T(s.hand ? 'Von Hand' : 'Telemetrie')]])
      + D.feld(ORT_FELD, 'ort', (s.ort || []).join(' › '), 'maxlength="200"') + D.feld('Notiz', 'notiz', s.notiz || '', 'maxlength="200"')
      + (s.kaputt ? D.haken('Ist ersetzt oder repariert', 'heil', false) : '')
      + absatz('Der Ort gilt, bis du das Schiff wieder steuerst. Abrufen, Einlagern und Versichern meldet das Spiel nicht.'),
      D.taste('Speichern', 'ok', 'hp') + (hier.length ? D.taste('Steht hier', 'hier') : '') + D.taste('Entfernen', 'weg')],
      () => {
        D.tasten({ok: () => tun({op: 'schiffAendern', id: s.id, ort: D.wert('ort'), notiz: D.wert('notiz'), heil: !!D.wert('heil')}),
          hier: () => tun({op: 'schiffAendern', id: s.id, hier: true, notiz: D.wert('notiz'), heil: !!D.wert('heil')})});
        D.zweimal('weg', 'Entfernen', () => tun({op: 'schiffWeg', id: s.id}));
      });
  };
  let namen = null; // Schiffsnamen aus der Tabelle des Programms, als Vorschläge beim Eintragen
  const schiffsNamen = () => namen ? Promise.resolve(namen) : SCC.ohne ? Promise.resolve([]) : fetch('/daten/schiffe.json').then(r => r.ok ? r.json() : null)
    .then(j => { namen = j && j.d ? [...new Set(Object.values(j.d).map(x => x && x.n).filter(Boolean))].sort(KOL.compare) : []; return namen; }).catch(() => []);
  I.schiffNeu = () => {
    const hier = I.z && I.z.hier || [];
    D.auf('Schiff eintragen', [absatz('Für Schiffe, die du mit laufendem SC Cockpit noch nicht gesteuert hast.') + D.feld('Schiff', 'name', '', 'maxlength="120" list="invsl"') + '<datalist id="invsl"></datalist>'
      + D.feld(ORT_FELD, 'ort', '', 'maxlength="200"') + (hier.length ? `<label class="hc"><input type="checkbox" name="hier"> ${esc(T('Steht an meinem Standort:'))} ${esc(hier.join(' › '))}</label>` : '')
      + D.feld('Notiz', 'notiz', '', 'maxlength="200"'), D.taste('Eintragen', 'ok', 'hp')],
      () => {
        D.tasten({ok() { const name = D.wert('name'); if (!name) { D.zeige(T('Bitte einen Namen eintragen.')); return; } tun({op: 'schiffNeu', name, ort: D.wert('ort'), hier: !!D.wert('hier'), notiz: D.wert('notiz')}); }});
        schiffsNamen().then(l => { const dl = D.q('#invsl'); if (dl) dl.innerHTML = l.map(n => `<option value="${esc(n)}"></option>`).join(''); });
      });
  };
  I.infoSchiffe = () => {
    const z = I.z || {}, S = z.schiffe || [];
    D.auf('Woher die Schiffsliste stammt', [D.zeilen([['Liste', z.kanal || '–'], ['Schiffe', String(S.length)], z.hier && z.hier.length && ['Dein Standort', z.hier.join(' › ')]])
      + absatz('Die Schiffsliste des Spiels lässt sich nicht auslesen. SC Cockpit führt deshalb eine eigene: Jedes Schiff, das du selbst steuerst, steht hier mit dem Ort, an dem du zuletzt darin gesessen hast.')
      + absatz('Die Game.log ergänzt, ob ein Schiff seither zerstört wurde. Abrufen, Einlagern und Versichern meldet das Spiel nicht. Der Ort kann deshalb veraltet sein.')
      + absatz('Schiffe, in denen du nur mitfliegst oder am Geschütz sitzt, zählen nicht. Was fehlt, trägst du über „Eintragen“ ein. Ort und Notiz änderst du mit einem Tipp auf das Schiff.'), '']);
  };

  // ---- Beispieldaten für die Demo
  function demoZ() {
    const h = 3600000, t = Date.now(), P = (n, std, art, hand) => Object.assign({n, t: t - std * h}, art ? {art} : null, hand ? {hand: true} : null);
    return {rev: 1, kanal: 'DEMO', kanaele: ['DEMO'], ab: 0, logAn: true, logDa: true, scan: {laeuft: false, fertig: 0, gesamt: 0, neu: 0}, gelesen: 38, hier: ['Stanton', 'microTech', 'Port Tressler'],
      plaene: [P('[P-S4] Deadbolt IV Cannon', 2, 'bordwaffe'), P('Spectre', 5), P('Karna Rifle', 26, 'waffe'), P('Arden-SL Core', 27, 'ruestung'), P('Morozov-SH Helmet', 50, 'ruestung'), P('Attrition-4 Repeater', 74, 'bordwaffe'),
        P('Coda Pistol', 98, 'waffe'), P('Karna Rifle Battery (35 cap)', 99, 'zubehoer'), P('Pembroke Backpack', 170, 'ruestung'), P('Nightlock Vest Jet Black', 171, 'kleidung'), P('M6A Cannon', 260, 'bordwaffe'),
        P('MedPen (Hemozal)', 300, 'zubehoer', true), P('P4-AR Rifle', 301, 'waffe', true), P('Bulwark', 420)],
      schiffe: [{id: 1, cls: 'DRAK_Cutlass_Black', name: 'Drake Cutlass Black', ort: ['Stanton', 'microTech', 'Port Tressler'], t, seit: t - .5 * h, stand: 'gelandet', anBord: true},
        {id: 2, cls: 'MISC_Freelancer_MAX', name: 'MISC Freelancer MAX', ort: ['Stanton', 'ArcCorp', 'Area18'], t: t - 90 * h, seit: t - 92 * h, stand: 'gelandet'},
        {id: 3, cls: 'RSI_Aurora_MR', name: 'RSI Aurora MR', ort: ['Pyro', 'Ruin Station'], t: t - 200 * h, seit: t - 201 * h, stand: 'flug', kaputt: t - 199.8 * h, stufe: 2, grund: 'Combat'},
        {id: 4, name: 'Anvil C8X Pisces Expedition', ort: ['Stanton', 'Hurston', 'Lorville'], t: t - 30 * h, stand: 'hand', hand: true, notiz: LX('steht im Hangar', 'parked in the hangar')},
        {id: 5, cls: 'GRIN_STV', name: 'Greycat STV', ort: [], t: 0, seit: t - 400 * h, stand: ''}]};
  }
  return I;
})();
