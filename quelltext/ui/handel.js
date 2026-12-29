// ---------------------------------------------------------------- Trading: gemeinsamer Teil beider Ansichten
// Daten vom Programm holen, Zahlen formatieren, Dialoge, Diagramm. Gerechnet und gespeichert wird im Programm (handel.go);
// hier steht nur, was beide Ansichten zum Zeigen und Bedienen brauchen. Geladen wird erst, wenn eine Handelsseite sichtbar ist.
const HD = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const N0 = new Intl.NumberFormat(LOC, {maximumFractionDigits: 0}), N1 = new Intl.NumberFormat(LOC, {maximumFractionDigits: 1}), N2 = new Intl.NumberFormat(LOC, {maximumFractionDigits: 2});
  const KATS = [['handel', 'Handel'], ['mission', 'Missionen'], ['schiff', 'Schiffskäufe'], ['ausruestung', 'Ausrüstung'], ['reparatur', 'Reparatur und Treibstoff'],
    ['gebuehr', 'Gebühren'], ['strafe', 'Strafen'], ['transfer', 'Überweisungen'], ['sonst', 'Sonstiges']];
  const KAT = Object.fromEntries(KATS);
  const STATUS = {geplant: 'Geplant', offen: 'Offen', teilweise: 'Teilweise verkauft', abgeschlossen: 'Abgeschlossen', verloren: 'Verloren'};
  const SORT = [['gewinn', 'Gewinn'], ['stunde', 'kaUEC/h'], ['rendite', 'Rendite'], ['invest', 'Kleinste Investition'], ['weg', 'Kürzester Weg']];
  const AB = [['hier', 'Ab hier'], ['system', 'Ab diesem System'], ['alle', 'Ab überall']];
  const GRENZE = {raum: 'Frachtraum', geld: 'Guthaben', lager: 'Lagerbestand', bedarf: 'Nachfrage', kiste: 'Kistengröße'};
  const ALTER = [['0', 'Egal'], ['12', '12 Stunden'], ['24', '24 Stunden'], ['48', '2 Tage'], ['72', '3 Tage'], ['168', '7 Tage']]; // Höchstalter der Preise in Stunden
  const KISTE = [['0', 'Egal'], ['8', '8 SCU'], ['16', '16 SCU'], ['24', '24 SCU'], ['32', '32 SCU']];
  const ZEIT = [['tag', 'Tage'], ['woche', 'Wochen'], ['monat', 'Monate']];
  // Filter gehören zum Profil des Geräts, das Kassenbuch gehört dem Programm
  // rueck: Rückfracht einrechnen. lern: gemessene Dauer der eigenen Routen nutzen. auto: nur Orte mit automatischem Be- und Entladen.
  // frei: keine Orte auf Planeten und Monden. ohne: ausgeschlossene Orte, je „Name|System“. alter: Preise höchstens so viele Stunden alt.
  // kiste: nur Kisten ab dieser Größe in SCU. Die Listen systeme und ohne werden nie verändert, nur ersetzt (VORGABE teilt sie).
  const VORGABE = {ab: 'hier', schiff: '', schiffBei: '', scu: 0, budget: 0, ohneGeld: false, reserve: 0, systeme: [], lager: false, bedarf: false, illegal: false, sort: 'gewinn', lade: 10,
    rueck: true, lern: true, auto: false, frei: false, ohne: [], alter: 0, kiste: 0, zeit: 'tag'};
  const f = PROF.d.handel = Object.assign({}, VORGABE, PROF.d.handel && typeof PROF.d.handel === 'object' ? PROF.d.handel : {});
  delete f.minuten; // bis 5.3: Minuten je einfacher Fahrt, abgelöst durch lade
  if (!Array.isArray(f.systeme)) f.systeme = [];
  f.ohne = Array.isArray(f.ohne) ? f.ohne.filter(x => typeof x === 'string' && x).slice(0, 100) : [];
  const H = {f, z: null, r: null, v: 0, fehler: '', demo: false, hooks: [], KATS, KAT, STATUS, SORT, AB, GRENZE, ZEIT};
  // Wie viele Filter gerade Routen ausblenden oder die Menge begrenzen: steht an der Taste „Filter“
  H.aktiv = () => [f.systeme.length, f.auto, f.frei, f.ohne.length, +f.alter > 0, +f.kiste > 0, +f.reserve > 0, +f.budget > 0, +f.scu > 0].filter(Boolean).length;

  // Was sich nicht zuordnen lässt, steht als „Sonstige Ausgaben“ oder „Sonstige Einnahmen“ da, bis jemand eine Kategorie wählt
  H.unklar = x => x.kat === 'sonst' && !!x.vermutet;
  H.fraglich = x => !!x.vermutet && x.kat !== 'mission'; // Missionen werden laut Praxistest richtig erkannt und tragen kein „?“
  H.katName = x => x.kat === 'sonst' ? x.betrag < 0 ? 'Sonstige Ausgaben' : 'Sonstige Einnahmen' : KAT[x.kat] || x.kat;
  // ---- Zahlen und Zeiten
  H.n0 = v => typeof v === 'number' && isFinite(v) ? N0.format(v).replace('-', '−') : '–';
  H.n1 = v => typeof v === 'number' && isFinite(v) ? N1.format(v).replace('-', '−') : '–';
  H.proz = v => H.n1(v) + LX(' %', '%');
  H.scu = v => (typeof v === 'number' ? N2.format(v) : '–') + ' SCU';
  H.plus = v => typeof v === 'number' ? (v > 0 ? '+' : v < 0 ? '−' : '') + N0.format(Math.abs(v)) : '–';
  H.kurz = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e9 ? s + N1.format(a / 1e9) + ' ' + T('Mrd.') : a >= 1e6 ? s + N1.format(a / 1e6) + ' ' + T('Mio.') : a >= 1e4 ? s + N0.format(a / 1e3) + 'k' : s + N0.format(a); };
  // Verdienst je Stunde immer in Tausend: 121 oder 38,5
  H.ka = v => typeof v === 'number' && isFinite(v) ? (Math.abs(v) < 99950 ? N1 : N0).format(v / 1000).replace('-', '−') : '–';
  H.kah = v => H.ka(v) + ' kaUEC/h';
  H.dauer = s => { if (!(s >= 0)) return '–'; const m = Math.round(s / 60); return m < 60 ? m + ' min' : m < 2880 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : Math.round(m / 1440) + ' ' + T('Tage'); };
  const MO = LX('2-digit', 'short'); // englisch 22 Dec, weil 12/11 je nach Land etwas anderes heißt
  const DT = new Intl.DateTimeFormat(LOC, {day: '2-digit', month: MO, hour: '2-digit', minute: '2-digit'}), DD = new Intl.DateTimeFormat(LOC, {day: '2-digit', month: MO}), DM = new Intl.DateTimeFormat(LOC, {month: 'short', year: '2-digit'});
  H.wann = t => t ? DT.format(new Date(t)).replace(',', '') : '–';
  H.alter = t => { if (!t) return T('unbekannt'); const m = Math.max(0, (Date.now() - t) / 60000); return m < 60 ? Tf('vor {0} min', Math.round(m)) : m < 2880 ? Tf('vor {0} h', Math.round(m / 60)) : Tf('vor {0} Tagen', Math.round(m / 1440)); };
  H.periode = (p, art) => art === 'monat' ? DM.format(new Date(p.t)) : art === 'woche' ? T('ab') + ' ' + DD.format(new Date(p.t)) : DD.format(new Date(p.t));
  H.mitSys = (ort, sys) => ort.indexOf('(' + sys + ')') >= 0 ? ort : ort + ' (' + sys + ')'; // „Terra Gateway (Stanton)“ nennt es schon
  H.ortText = () => { const q = H.r && H.r.ort ? H.r : H.z || {}, o = q.ort || []; return o.length ? (q.ortAlt ? T('Zuletzt:') + ' ' : '') + o.join(' › ') : ''; };

  // ---- Laden
  let tick = 0, laedt = false, nochmal = false, zuletzt = 0, sichtbar = 0;
  const melden = () => { H.v++; for (const h of H.hooks) { try { h(); } catch (e) { console.error(e); } } };
  const post = (url, body) => fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  H.schiff = () => { // vorgewählt ist das zuletzt geflogene Schiff; eine andere Wahl gilt, bis ein anderes Schiff geflogen wird
    const l = H.z && H.z.schiffe || [], neu = l[0] && l[0].cls || '';
    return f.schiff && f.schiffBei === neu && l.some(s => s.cls === f.schiff) ? f.schiff : neu;
  };
  H.schiffName = () => { const c = H.schiff(), s = (H.z && H.z.schiffe || []).find(x => x.cls === c); return s ? s.name : ''; };
  function laden() {
    if (H.demo || SCC.ohne) { zuletzt = Date.now(); H.z = demoZ(); H.r = demoR(); H.fehler = ''; melden(); return Promise.resolve(); }
    if (laedt) { nochmal = true; return Promise.resolve(); }
    laedt = true; zuletzt = Date.now();
    return fetch('/api/handel').then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(z => {
      H.z = z;
      return post('/api/handel/routen', {ab: f.ab, schiff: H.schiff(), scu: +f.scu || 0, budget: Math.round(+f.budget || 0), ohneGeld: !!f.ohneGeld, reserve: Math.round(+f.reserve || 0), systeme: f.systeme, lager: !!f.lager, bedarf: !!f.bedarf, illegal: !!f.illegal, sort: f.sort, lade: +f.lade || 10,
        rueck: !!f.rueck, lern: !!f.lern, auto: !!f.auto, frei: !!f.frei, ohne: f.ohne, alter: +f.alter || 0, kiste: Math.round(+f.kiste || 0)});
    }).then(r => { if (!H.demo) { H.r = r; H.fehler = ''; } }).catch(() => { H.fehler = 'Das Programm SC Cockpit antwortet nicht'; })
      .then(() => { laedt = false; melden(); if (nochmal) { nochmal = false; laden(); } });
  }
  H.laden = laden;
  H.zeigen = () => { sichtbar = Date.now(); if (!H.z && !laedt || Date.now() - zuletzt > 300000) laden(); }; // von sichtbaren Handelsseiten aufgerufen
  H.meldung = neu => { if (neu && !H.z && !H.fehler) return; // erste Verbindung: geladen wird, sobald eine Handelsseite sichtbar ist
    if (Date.now() - sichtbar > 20000) { if (H.z) zuletzt = 0; return; } clearTimeout(tick); tick = setTimeout(laden, 250); };
  H.setDemo = an => { if (an === H.demo) return; H.demo = an; H.z = H.r = null; zuletzt = 0; if (sichtbar) laden(); };
  H.setze = o => { Object.assign(f, o); PROF.save(); laden(); };
  H.naechste = (feld, liste) => { const i = liste.findIndex(x => x[0] === f[feld]); H.setze({[feld]: liste[(i + 1) % liste.length][0]}); };
  H.auftrag = q => {
    if (H.demo || SCC.ohne) return Promise.reject(new Error(T('In der Demo wird nichts gespeichert.')));
    return post('/api/handel', q).catch(() => { throw new Error(T('Nicht gespeichert')); }).then(j => { if (!j.ok) throw new Error(T(j.grund || 'Nicht gespeichert')); return laden(); });
  };
  // Hinweis, warum keine Route zu sehen ist
  H.leer = () => {
    const r = H.r; if (H.fehler) return H.fehler; if (!r) return 'Lädt …';
    if (!r.an) return 'Die Preisabfrage ist ausgeschaltet (Filter).';
    if (!r.stand) return r.laedt ? 'Preise werden geladen …' : r.fehler || 'Noch keine Preise.';
    if (!(r.raum > 0)) return H.schiff() ? 'Dieses Schiff hat keinen Frachtraum. Menge im Filter eintragen.' : 'Noch kein Schiff bekannt. Menge im Filter eintragen.';
    if (f.ab !== 'alle' && !(r.ort && r.ort.length)) return 'Standort unbekannt. Wähle „Ab überall“.';
    if (f.ab === 'hier' && !r.amOrt) return 'Hier gibt es kein Handelsterminal. Wähle „Ab diesem System“.';
    if (r.mitGeld && +f.reserve > 0 && !(r.budget > 0)) return 'Der Kontostand liegt nicht über der Mindestreserve (Filter).';
    return 'Keine lohnende Route mit diesen Filtern.';
  };
  H.standText = () => { const r = H.r; if (!r || !r.an) return ''; return (r.stand ? 'UEX ' + H.alter(r.stand) : 'UEX') + (r.laedt ? ', ' + T('lädt') : r.fehler ? ', ' + T(r.fehler) : ''); };

  // ---- Diagramm: oben das Vermögen als Linie, unten der Nettogewinn je Zeitraum als Balken, beide mit derselben Zeitachse
  H.diagramm = (w, h, fs, ox = 0, oy = 0) => { // ox, oy: linke obere Ecke
    const art = f.zeit, P = H.z && H.z.statistik && H.z.statistik[art] || [], n = P.length;
    if (!n) return '';
    const L = ox + fs * 4.9, R = ox + w - fs * .6, ob = oy + fs * 1.5, u = oy + h - fs * 1.5, mitte = ob + (u - ob) * .56, bw = (R - L) / n, x = i => L + (i + .5) * bw;
    const col = 'var(--ink,var(--holo))', leise = 'var(--hdl)', rot = 'var(--hdr)';
    const tx = (x, y, s, a, c) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a || 'start'}" style="font-size:${fs}px;fill:${c || leise}">${esc(s)}</text>`;
    let s = tx(L, oy + fs * 1.02, T('Vermögen (Konto und offene Fracht)'));
    const W = P.map(p => p.bekannt ? p.stand + p.geb : null), da = W.filter(v => v != null);
    if (da.length) {
      let lo = Math.min(...da), hi = Math.max(...da); const sp = Math.max(hi - lo, Math.abs(hi) * .02, 100); lo -= sp * .1; hi += sp * .1;
      const y = v => mitte - fs * .8 - (v - lo) / (hi - lo) * (mitte - fs * .8 - ob - fs * .3);
      for (const v of [Math.max(...da), Math.min(...da)].filter((v, i, a) => !i || v !== a[0])) s += `<path d="M${L} ${y(v).toFixed(1)}H${R}" style="stroke:var(--hdg);stroke-width:1"/>` + tx(L - fs * .4, y(v) + fs * .35, H.kurz(v), 'end');
      const pt = W.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean);
      s += `<path d="M${pt.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}" style="fill:none;stroke:${col};stroke-width:2;stroke-linejoin:round"/>`;
      const e = pt[pt.length - 1]; s += `<circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="${(fs * .22).toFixed(1)}" style="fill:${col}"/>`;
    } else s += tx(L, (ob + mitte) / 2, T('Noch kein Kontostand gemeldet.'));
    const top = mitte + fs * 1.5, mx = Math.max(1, ...P.map(p => Math.max(0, p.netto))), mn = Math.min(0, ...P.map(p => p.netto)), k = (u - fs * .3 - top) / (mx - mn), y0 = top + mx * k;
    s += tx(L, mitte + fs * .95, T('Nettogewinn je Zeitraum'));
    if (P.some(p => p.netto > 0)) s += tx(L - fs * .4, top + fs * .6, H.kurz(mx), 'end');
    if (mn < 0) s += tx(L - fs * .4, y0 - mn * k + fs * .1, H.kurz(mn), 'end');
    const b = Math.max(3, Math.min(bw - 3, fs * 2.4));
    P.forEach((p, i) => {
      const ht = Math.abs(p.netto) * k;
      if (ht >= .5) s += `<rect x="${(x(i) - b / 2).toFixed(1)}" y="${(p.netto > 0 ? y0 - ht : y0).toFixed(1)}" width="${b.toFixed(1)}" height="${Math.max(1, ht).toFixed(1)}" rx="2" style="fill:${p.netto > 0 ? col : rot}"/>`;
      const jede = Math.ceil(fs * (art === 'monat' ? 4.4 : 4) / bw);
      if ((n - 1 - i) % jede === 0) s += tx(x(i), oy + h - fs * .25, art === 'monat' ? DM.format(new Date(p.t)) : DD.format(new Date(p.t)), 'middle');
    });
    s += `<path d="M${L} ${y0.toFixed(1)}H${R}" style="stroke:${leise};stroke-width:1"/>`;
    P.forEach((p, i) => { s += `<rect class="hdz" data-hdi="${i}" x="${(L + i * bw).toFixed(1)}" y="${ob}" width="${bw.toFixed(1)}" height="${(u - ob).toFixed(1)}" style="fill:${col};fill-opacity:0;cursor:pointer"/>`; });
    return s;
  };
  H.ablesen = i => { const P = H.z && H.z.statistik && H.z.statistik[f.zeit] || [], p = P[i == null ? P.length - 1 : i]; if (!p) return '';
    return H.periode(p, f.zeit) + '\u00a0 ' + T('Netto') + ' ' + (p.netto > 0 ? '+' : '') + H.kurz(p.netto) + '\u00a0 ' + LX('Ein', 'In') + ' ' + H.kurz(p.ein) + '\u00a0 ' + LX('Aus', 'Out') + ' ' + H.kurz(p.aus) + (p.bekannt ? '\u00a0 ' + T('Vermögen') + ' ' + H.kurz(p.stand + p.geb) : ''); };
  // zeigt beim Überfahren oder Antippen die Werte eines Zeitraums; ziel nimmt den Text auf
  H.lesbar = (svg, ziel) => {
    const auf = e => { const r = e.target.closest && e.target.closest('[data-hdi]'); if (!r) return; for (const x of svg.querySelectorAll('.hdz')) x.style.fillOpacity = x === r ? .14 : 0; ziel(H.ablesen(+r.dataset.hdi)); };
    svg.addEventListener('pointermove', auf); svg.addEventListener('pointerdown', auf);
    svg.addEventListener('pointerleave', () => { for (const x of svg.querySelectorAll('.hdz')) x.style.fillOpacity = 0; ziel(H.ablesen()); });
  };

  // ---- Dialoge
  let dlg = null;
  { const st = document.createElement('style'); st.textContent = ':root{--hdl:var(--dim,#93a59b);--hdg:var(--faint,#2b3632);--hdr:var(--rd,#ff6a58)}'; document.head.insertBefore(st, document.head.firstChild); }
  function auf(titel, html, start) {
    if (!dlg) {
      const st = document.createElement('style');
      st.textContent = `#hdlg{margin:auto;padding:0;width:min(620px,96vw);max-height:92vh;max-height:92dvh;background:#0d1412;color:#e4ece7;border:1px solid var(--ink,var(--holo));border-radius:8px;font:16px/1.4 system-ui,"Segoe UI",sans-serif;font-stretch:normal;cursor:default;user-select:text;-webkit-user-select:text}
#hdlg::backdrop{background:rgba(0,0,0,.65)}#hdlg form{display:flex;flex-direction:column;max-height:92vh;max-height:92dvh;margin:0}
#hdlg .hk{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 18px;border-bottom:1px solid #2b3632}#hdlg .hk h2{margin:0;font-size:19px;font-weight:600;color:var(--ink,var(--holo))}
#hdlg .hb{overflow-y:auto;padding:8px 18px 16px}#hdlg .hf{display:flex;flex-wrap:wrap;gap:8px;padding:12px 18px;border-top:1px solid #2b3632}#hdlg .hf:empty{display:none}
#hdlg label{display:block;margin:10px 0 3px;color:#aebbb4;font-size:15px}#hdlg label.hc{display:flex;gap:10px;align-items:center;color:#e4ece7;margin:9px 0;cursor:pointer}
#hdlg input[type=checkbox]{width:19px;height:19px;flex:none;accent-color:var(--ink,var(--holo))}
#hdlg input:not([type=checkbox]),#hdlg select{width:100%;box-sizing:border-box;font:inherit;color:#e4ece7;background:#070b0a;border:1px solid #46544e;border-radius:4px;padding:8px 10px;height:auto}
#hdlg button{font:inherit;color:#e4ece7;background:#1d2724;border:1px solid #46544e;border-radius:4px;padding:8px 14px;cursor:pointer;min-height:40px}
#hdlg button.hp{background:var(--ink,var(--holo));border-color:var(--ink,var(--holo));color:#04140b;font-weight:600}#hdlg button.hw{border-color:#ffb637;color:#ffb637}#hdlg button.on{border-color:var(--ink,var(--holo));color:var(--ink,var(--holo))}
#hdlg :focus-visible{outline:2px solid #fff;outline-offset:2px}
#hdlg p{margin:9px 0;color:#c4cfc9;font-size:15px}#hdlg .h2{display:grid;grid-template-columns:1fr 1fr;gap:0 14px;align-items:end}#hdlg .ho{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#hdlg .ho:empty{display:none}#hdlg .ho button{min-height:34px;padding:4px 10px;font-size:14px}#hdlg td small{display:block;color:#aebbb4}#hdlg .hl{display:grid;grid-template-columns:auto 1fr;gap:4px 16px;margin:8px 0}#hdlg .hl span{color:#aebbb4}#hdlg .hl b{font-weight:600;text-align:right;overflow-wrap:anywhere}
#hdlg table{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0}#hdlg th{color:#aebbb4;font-weight:500}#hdlg th,#hdlg td{text-align:right;padding:5px 6px;border-bottom:1px solid #26302c}#hdlg th:first-child,#hdlg td:first-child{text-align:left}
#hdlg .he{color:#ff8a7a;font-weight:600}#hdlg .he:empty{display:none}#hdlg h3{font-size:15px;font-weight:600;margin:16px 0 4px;color:#e4ece7}
#hdlg .hs td:first-child{overflow-wrap:anywhere}
@media(max-width:480px){#hdlg .h2{grid-template-columns:1fr}}
@media(max-width:600px){#hdlg .hs,#hdlg .hs tbody,#hdlg .hs tr{display:block}#hdlg .hs tr:first-child{display:none}#hdlg .hs tr{padding:7px 0;border-bottom:1px solid #26302c}
#hdlg .hs td{display:inline-block;border:0;padding:0 14px 0 0;text-align:left}#hdlg .hs td:first-child{display:block;padding:0 0 2px;font-weight:600}#hdlg .hs td[data-l]::before{content:attr(data-l) " ";color:#aebbb4}}`;
      document.head.appendChild(st);
      dlg = document.createElement('dialog'); dlg.id = 'hdlg'; dlg.setAttribute('aria-labelledby', 'hdt');
      for (const ev of ['dblclick', 'contextmenu']) dlg.addEventListener(ev, e => e.stopPropagation()); // Doppelklick schaltet sonst das Vollbild um
      document.body.appendChild(dlg);
    }
    dlg.innerHTML = `<form method="dialog"><div class="hk"><h2 id="hdt">${esc(T(titel))}</h2><button type="button" data-zu>${esc(T('Schließen'))}</button></div><div class="hb">${html[0]}<p class="he" role="alert"></p></div><div class="hf">${html[1] || ''}</div></form>`;
    dlg.onclick = e => { if (e.target.closest('[data-zu]')) dlg.close(); };
    dlg.firstChild.onsubmit = e => { e.preventDefault(); const p = dlg.querySelector('.hf .hp'); if (p) p.click(); };
    if (!dlg.open) dlg.showModal();
    if (start) start(dlg);
  }
  const q = s => dlg.querySelector(s), wert = n => { const e = q(`[name="${n}"]`); return e ? e.type === 'checkbox' ? e.checked : e.value.trim() : ''; };
  // Zahl aus einem Eingabefeld: Punkt und Komma je nach Sprache, Leerzeichen egal
  H.zahl = s => { s = String(s).replace(/[\s'’\u00a0\u202f]/g, ''); if (!s) return 0; const m = /^([+\-−]?)(\d[\d.,]*)$/.exec(s); if (!m) return NaN;
    let z = m[2]; z = z.split(GRP).join(''); z = z.replace(DEC, '.'); const v = Number(z); return m[1] === '-' || m[1] === '−' ? -v : v; };
  const feld = (l, n, v, x) => `<label for="hd_${n}">${esc(T(l))}</label><input id="hd_${n}" name="${n}" value="${esc(v == null ? '' : v)}" autocomplete="off" ${x || ''}>`;
  const num = 'inputmode="decimal"';
  const wahl = (l, n, liste, v) => `<label for="hd_${n}">${esc(T(l))}</label><select id="hd_${n}" name="${n}">${liste.map(o => `<option value="${esc(o[0])}"${o[0] === v ? ' selected' : ''}>${esc(T(o[1]))}</option>`).join('')}</select>`;
  const haken = (l, n, v) => `<label class="hc"><input type="checkbox" name="${n}"${v ? ' checked' : ''}> ${esc(T(l))}</label>`;
  const taste = (l, a, c) => `<button type="button" data-t="${a}" class="${c || ''}">${esc(T(l))}</button>`;
  const zeilen = l => `<div class="hl">${l.filter(Boolean).map(x => `<span>${esc(T(x[0]))}</span><b>${esc(x[1])}</b>`).join('')}</div>`;
  const zeige = e => { q('.he').textContent = e && e.message || String(e); };
  // führt einen Auftrag aus, oder mehrere nacheinander (Plan für Hinfracht und Rückfracht)
  const tun = (...auftraege) => { for (const b of dlg.querySelectorAll('.hf button')) b.disabled = true; auftraege.reduce((p, a) => p.then(() => H.auftrag(a)), Promise.resolve()).then(() => dlg.close()).catch(e => { zeige(e); for (const b of dlg.querySelectorAll('.hf button')) b.disabled = false; }); };
  const tasten = o => { for (const k in o) { const b = q(`[data-t="${k}"]`); if (b) b.onclick = o[k]; } };
  const ganz = n => { const v = H.zahl(wert(n)); return isFinite(v) ? Math.round(v) : NaN; };
  const zahlen = (...v) => { if (v.every(x => isFinite(x) && x >= 0)) return true; zeige(T('Bitte nur Zahlen eintragen.')); return false; };
  const hierName = () => { const o = H.z && H.z.ort || []; return o[o.length - 1] || ''; };
  const eingabe = v => typeof v === 'number' ? N2.format(v) : '';

  const ortName = k => { const i = k.lastIndexOf('|'); return i < 0 ? k : H.mitSys(k.slice(0, i), k.slice(i + 1)); };
  H.filter = () => {
    const l = H.z && H.z.schiffe || [], sy = H.r && H.r.systeme || [], z = H.z || {}, orte = H.r && H.r.orte || [];
    let ohne = f.ohne.slice();
    const sperren = () => ohne.map((k, i) => `<button type="button" class="on" data-ow="${i}" title="${esc(T('Wieder zulassen'))}">${esc(ortName(k))} ✕</button>`).join('');
    const auswahl = () => `<option value="">${esc(T('Ort wählen …'))}</option>` + orte.filter(o => ohne.indexOf(o.n + '|' + o.s) < 0).map(o => `<option value="${esc(o.n + '|' + o.s)}">${esc(H.mitSys(o.n, o.s))}</option>`).join('');
    auf('Filter für das Handelspotenzial', [
      (l.length ? wahl('Schiff (bisher geflogen, zuletzt genutztes zuerst)', 'schiff', l.map(s => [s.cls, s.name + ' (' + s.scu + ' SCU)']), H.schiff()) : `<p>${esc(T('Noch kein Schiff bekannt. Sobald du eins fliegst, steht es hier zur Wahl.'))}</p>`)
      + `<div class="h2"><div>${feld('Menge in SCU (leer: ganzer Frachtraum)', 'scu', f.scu ? eingabe(+f.scu) : '', num)}</div><div>${feld('Budget in aUEC (leer: Kontostand)', 'budget', f.budget ? eingabe(+f.budget) : '', num)}</div></div>`
      + `<div class="h2"><div>${feld('Mindestreserve in aUEC (bleibt auf dem Konto)', 'reserve', f.reserve ? eingabe(+f.reserve) : '', num)}</div><div>${feld('Minuten zum Be- und Entladen je Ladung (für kaUEC/h)', 'lade', eingabe(+f.lade || 10), num)}</div></div>`
      + haken('Budget nicht beachten', 'ohneGeld', f.ohneGeld)
      + `<div class="h2"><div>${wahl('Einkaufen', 'ab', AB, f.ab)}</div><div>${wahl('Sortieren nach', 'sort', SORT, f.sort)}</div></div>`
      + `<h3>${esc(T('Rundreise'))}</h3>` + haken('Rückfracht einrechnen: am Ziel einkaufen, am Startort verkaufen', 'rueck', f.rueck) + haken('Gemessene Dauer meiner eigenen Routen nutzen', 'lern', f.lern)
      + (sy.length ? `<h3>${esc(T('Verkaufen in diesen Systemen'))}</h3>` + sy.map((s, i) => haken(s, 'sy' + i, !f.systeme.length || f.systeme.indexOf(s) >= 0)).join('') : '')
      + `<h3>${esc(T('Orte'))}</h3>` + haken('Nur Orte mit automatischem Be- und Entladen', 'auto', f.auto) + haken('Keine Orte auf Planeten und Monden', 'frei', f.frei)
      + (orte.length ? `<label for="hd_ohne">${esc(T('Ort ausschließen'))}</label><select id="hd_ohne">${auswahl()}</select>` : ohne.length ? `<label>${esc(T('Ausgeschlossene Orte'))}</label>` : '') + `<div class="ho" id="hd_ohneL">${sperren()}</div>`
      + `<h3>${esc(T('Verfügbarkeit'))}</h3>` + haken('Lagerbestand beim Einkauf ignorieren', 'lager', f.lager) + haken('Nachfrage am Zielort ignorieren', 'bedarf', f.bedarf) + haken('Auch verbotene Ware zeigen', 'illegal', f.illegal)
      + `<div class="h2"><div>${wahl('Preise höchstens so alt', 'alter', ALTER, String(+f.alter || 0))}</div><div>${wahl('Nur Kisten ab', 'kiste', KISTE, String(+f.kiste || 0))}</div></div>`
      + `<h3>${esc(T('Preise'))}</h3>` + (SCC.lokal ? haken('Preise von uexcorp.space laden', 'uex', z.uexAn !== false) : '')
      + `<p>${esc(T('Die Preise melden Spieler an UEX, sie können veraltet sein. Geladen wird höchstens einmal je Stunde und nur, wenn du die Handelsseiten benutzt. Daten über dich werden nicht gesendet.'))}</p>`,
      taste('Übernehmen', 'ok', 'hp') + taste('Vorgaben', 'std')], () => {
      const neu = () => { q('#hd_ohneL').innerHTML = sperren(); const w = q('#hd_ohne'); if (w) w.innerHTML = auswahl(); };
      const w = q('#hd_ohne'); if (w) w.onchange = () => { if (w.value && ohne.length < 100) ohne = ohne.concat([w.value]); neu(); };
      q('#hd_ohneL').onclick = e => { const b = e.target.closest('[data-ow]'); if (!b) return; ohne = ohne.filter((k, i) => i !== +b.dataset.ow); neu(); };
      tasten({
        ok() {
          const scu = H.zahl(wert('scu')), budget = H.zahl(wert('budget')), reserve = H.zahl(wert('reserve')), min = H.zahl(wert('lade'));
          if (!zahlen(scu, budget, reserve, min)) return;
          const an = sy.filter((s, i) => wert('sy' + i)), o = {scu, budget, reserve, lade: Math.min(240, Math.max(1, min || 10)), ab: wert('ab'), sort: wert('sort'), ohneGeld: wert('ohneGeld'), lager: wert('lager'), bedarf: wert('bedarf'), illegal: wert('illegal'), systeme: an.length === sy.length ? [] : an,
            rueck: wert('rueck'), lern: wert('lern'), auto: wert('auto'), frei: wert('frei'), ohne, alter: +wert('alter') || 0, kiste: +wert('kiste') || 0};
          if (sy.length && !an.length) { zeige(T('Wähle mindestens ein System.')); return; }
          if (l.length) { o.schiff = wert('schiff'); o.schiffBei = l[0].cls; }
          const uex = wert('uex'), wechsel = SCC.lokal && uex !== (z.uexAn !== false);
          dlg.close(); H.setze(o); if (wechsel) H.auftrag({op: 'uex', an: uex}).catch(() => {});
        },
        std() { dlg.close(); H.setze(Object.assign({}, VORGABE, {zeit: f.zeit})); }
      });
    });
  };
  H.route = r => {
    const x = r.rueck, ja = v => T(v ? 'Ja' : 'Nein'), kisten = y => y.kiste ? Tf('bis {0} SCU', y.kiste) : T('unbekannt');
    const zeit = (m, n) => n ? H.dauer(m * 60) + ' (' + Tf('gemessen, {0} Durchgänge', n) + ')' : '≈ ' + H.dauer(m * 60);
    const eng = y => y.kiste && y.kisteVon > y.kiste && y.scu > y.kiste; // der Verkaufsort nimmt nur kleinere Kisten, als der Einkaufsort anbietet, und die Menge ließe größere zu
    const plan = y => ({op: 'plan', ware: y.ware, scu: y.scu, preis: y.invest, erloes: y.erloes, schiff: H.schiffName()});
    const aus = (name, sys) => { dlg.close(); const k = name + '|' + sys; H.setze({ohne: f.ohne.filter(o => o !== k).concat([k]).slice(-100)}); };
    auf(r.ware, [zeilen([['Einkauf', H.mitSys(r.von, r.vonSys)], ['Terminal', r.vonTerm], ['Verkauf', H.mitSys(r.nach, r.nachSys)], ['Terminal', r.nachTerm], ['Einkaufspreis je SCU', H.n0(r.kauf)], ['Verkaufspreis je SCU', H.n0(r.verkauf)],
      ['Menge', H.scu(r.scu)], ['Begrenzt durch', T(GRENZE[r.grenze] || '')], ['Investition', H.n0(r.invest) + ' aUEC'], ['Erwarteter Erlös', H.n0(r.erloes) + ' aUEC'], ['Erwarteter Gewinn', H.plus(r.gewinn) + ' aUEC'], ['Rendite', H.proz(r.rendite)],
      ['Kisten laut UEX', kisten(r)], ['Automatisch beladen / entladen', ja(r.vonAuto) + ' / ' + ja(r.nachAuto)],
      ['Lagerbestand beim Einkauf', r.lager > 0 ? H.scu(r.lager) : T(r.leer ? 'leer' : 'unbekannt')], ['Nachfrage am Ziel', r.bedarf > 0 ? H.scu(r.bedarf) : T(r.voll ? 'keine' : 'unbekannt')], ['Preise gemeldet', H.alter(r.t)]])
      + (x ? `<h3>${esc(T('Rückfracht'))}: ${esc(x.ware)}</h3>` + zeilen([['Einkauf', H.mitSys(r.nach, r.nachSys)], ['Terminal', x.vonTerm], ['Verkauf', H.mitSys(r.von, r.vonSys)], ['Terminal', x.nachTerm], ['Einkaufspreis je SCU', H.n0(x.kauf)], ['Verkaufspreis je SCU', H.n0(x.verkauf)],
        ['Menge', H.scu(x.scu)], ['Begrenzt durch', T(GRENZE[x.grenze] || '')], ['Investition', H.n0(x.invest) + ' aUEC'], ['Erwarteter Erlös', H.n0(x.erloes) + ' aUEC'], ['Erwarteter Gewinn', H.plus(x.gewinn) + ' aUEC'], ['Kisten laut UEX', kisten(x)],
        ['Lagerbestand beim Einkauf', x.lager > 0 ? H.scu(x.lager) : T(x.leer ? 'leer' : 'unbekannt')], ['Nachfrage am Ziel', x.bedarf > 0 ? H.scu(x.bedarf) : T(x.voll ? 'keine' : 'unbekannt')], ['Preise gemeldet', H.alter(x.t)]]) : '')
      + `<h3>${esc(T('Rundreise'))}</h3>` + zeilen([x && ['Gewinn hin und zurück', H.plus(r.summe) + ' aUEC'], r.gm != null && ['Entfernung', H.n1(r.gm) + ' Gm'], r.eta > 0 && ['ETA laut UEX, einfache Strecke', '≈ ' + H.dauer(r.eta * 60)], r.flug != null && ['Flugzeit hin und zurück', '≈ ' + H.dauer(r.flug * 60)],
        r.hin != null && ['Hin, beladen', zeit(r.hin, r.hinN)], r.zurueck != null && [x ? 'Zurück, beladen' : 'Zurück, leer', zeit(r.zurueck, r.zurueckN)], r.minuten != null && ['Dauer der Rundreise', (r.hinN && r.zurueckN ? '' : '≈ ') + H.dauer(r.minuten * 60)], r.stunde != null && ['Geschätzt je Stunde', H.kah(r.stunde)]])
      + (r.illegal || x && x.illegal ? `<p class="he">${esc(T(r.illegal ? 'Diese Ware ist in manchen Gebieten verboten.' : 'Die Rückfracht ist in manchen Gebieten verboten.'))}</p>` : '')
      + (eng(r) ? `<p class="he">${esc(Tf('Das Ziel nimmt laut UEX nur Kisten bis {0} SCU. Wähle beim Einkauf keine größeren.', r.kiste))}</p>` : '') + (x && eng(x) ? `<p class="he">${esc(Tf('Rückfracht: Der Startort nimmt laut UEX nur Kisten bis {0} SCU. Wähle beim Einkauf keine größeren.', x.kiste))}</p>` : '')
      + (r.hinN || r.zurueckN ? `<p>${esc(T('Gemessen: der Median deiner letzten Durchgänge auf dieser Strecke mit diesem Schiff, vom Einkauf bis zum Verkauf. Darin stecken Laden, Start, Flug, Landung und Wartezeiten.'))}${r.hinN && !x ? ' ' + esc(T('Der leere Rückweg ist daraus geschätzt: die gemessene Dauer ohne die Ladezeit aus dem Filter.')) : ''}</p>` : '')
      + (r.flug != null ? `<p>${esc(T(r.schnitt ? 'Flugzeit: Schiff unbekannt, deshalb mit dem Durchschnittstempo von UEX gerechnet. Start, Landung und Sprungpunkte kommen dazu.' : 'Flugzeit: gerechnet mit Tempo und Beschleunigung des Quantumantriebs, den dein Schiff ab Werk hat. Die ETA von UEX gilt für alle Schiffe gleich. Start, Landung und Sprungpunkte kommen dazu.'))}</p>` : '')
      + `<p>${esc(T('Als Plan übernommen, füllt sich der Eintrag beim Einkauf im Spiel von selbst.'))}</p>` + (x ? haken('Rückfracht auch als Plan übernehmen', 'rueckPlan', true) : ''),
      taste('Als Plan übernehmen', 'ok', 'hp') + taste('Einkaufsort ausschließen', 'ausVon') + taste('Verkaufsort ausschließen', 'ausNach')],
    () => tasten({ok: () => tun(...[Object.assign(plan(r), {ort: r.von, nach: r.nach})].concat(x && wert('rueckPlan') ? [Object.assign(plan(x), {ort: r.nach, nach: r.von})] : [])), ausVon: () => aus(r.von, r.vonSys), ausNach: () => aus(r.nach, r.nachSys)}));
  };
  // Eigene Routen: was die abgeschlossenen Durchgänge aus der Game.log an Dauer und Verdienst ergeben haben
  H.strecken = () => {
    const z = H.z; if (!z) return; const L = z.strecken || [], KOPF = [T('Route'), T('Durchgänge'), T('Typische Dauer'), T('Typischer Gewinn'), 'kaUEC/h'];
    auf('Eigene Routen', [`<p>${esc(T('Gemessen wird vom Einkauf bis zum letzten Verkauf. Darin stecken Beladen, Start, Flug, Sprungpunkte, Landung, Wartezeiten, Pausen und der Verkauf. Typisch ist der Median der letzten 20 Durchgänge: Eine einzelne Unterbrechung verfälscht ihn kaum.'))}</p>`
      // Auf schmalen Geräten stehen die Werte unter der Route statt in Spalten; dort nennt data-l, was die Zahl bedeutet
      + (L.length ? `<table class="hs"><tr>${KOPF.map(k => `<th>${esc(k)}</th>`).join('')}</tr>${L.map(x => `<tr><td>${esc(x.von + ' → ' + x.nach)}${x.schiff ? `<small>${esc(x.schiff)}</small>` : ''}</td>${
        [H.n0(x.n), H.dauer(x.dauer), H.plus(x.gewinn), H.ka(x.stunde)].map((w, i) => `<td data-l="${esc(KOPF[i + 1])}">${esc(w)}</td>`).join('')}</tr>`).join('')}</table>`
        : `<p><b>${esc(T('Noch kein Durchgang gemessen.'))}</b></p>`)
      + (z.logAn === false ? `<p class="he">${esc(T('„Game.log des Spiels auswerten“ ist ausgeschaltet (Optionen). Solange misst SC Cockpit keine neuen Durchgänge.'))}</p>` : '')
      + `<p>${esc(Tf('Ab {0} Durchgängen mit demselben Schiff rechnet das Handelspotenzial auf dieser Strecke mit deiner gemessenen Dauer statt mit der Schätzung. Abschalten lässt sich das im Filter.', z.streckenAb || 3))}</p>`
      + `<p>${esc(T('Es zählt, was SC Cockpit selbst aus der Game.log erkannt hat und was an einem einzigen anderen Ort ganz verkauft wurde. Von Hand Eingetragenes, Durchgänge mit verlorener Fracht und solche über drei Stunden zählen nicht. Zwei Waren auf derselben Fahrt sind ein Durchgang.'))}</p>`, '']);
  };
  H.kauf = v => {
    const p = v && v.plan;
    auf('Einkauf eintragen', [`<p>${esc(T('Nur nötig, wenn SC Cockpit den Einkauf nicht selbst erkannt hat.'))}</p>` + feld('Ware', 'ware', v ? v.ware : '', 'maxlength="60"') + `<div class="h2"><div>${feld('Menge in SCU', 'scu', p ? eingabe(p.scu) : '', num)}</div><div>${feld('Gesamtpreis in aUEC', 'preis', p ? eingabe(p.kauf) : '', num)}</div></div>`
      + feld('Ort', 'ort', p ? p.von : hierName(), 'maxlength="80"') + feld('Schiff', 'schiff', H.schiffName(), 'maxlength="60"') + haken('Auch ins Kassenbuch eintragen', 'konto', true), taste('Eintragen', 'ok', 'hp')],
    () => tasten({ok() { const scu = H.zahl(wert('scu')), preis = ganz('preis'); if (zahlen(scu, preis)) tun({op: 'kauf', id: v ? v.id : 0, ware: wert('ware'), scu, preis, ort: wert('ort'), schiff: wert('schiff'), konto: wert('konto')}); }}));
  };
  H.verkauf = v => auf('Verkauf eintragen', [zeilen([['Ware', v.ware], ['Noch offen', H.scu(v.rest)]]) + `<div class="h2"><div>${feld('Menge in SCU', 'scu', eingabe(v.rest), num)}</div><div>${feld('Erlös in aUEC', 'erloes', '', num)}</div></div>` + feld('Ort', 'ort', hierName(), 'maxlength="80"') + haken('Auch ins Kassenbuch eintragen', 'konto', true), taste('Eintragen', 'ok', 'hp')],
    () => tasten({ok() { const scu = H.zahl(wert('scu')), erloes = ganz('erloes'); if (zahlen(scu, erloes)) tun({op: 'verkauf', id: v.id, scu, erloes, ort: wert('ort'), konto: wert('konto')}); }}));
  H.verlust = v => auf('🐞 Fracht ausbuchen', [zeilen([['Ware', v.ware], ['Noch offen', H.scu(v.rest)], ['Einkaufswert', H.n0(v.scu ? v.kosten * v.rest / v.scu : 0) + ' aUEC']]) + `<div class="h2"><div>${feld('Verlorene Menge in SCU', 'scu', eingabe(v.rest), num)}</div><div>${wahl('Grund', 'grund', [['Bug', 'Bug'], ['Schiff zerstört', 'Schiff zerstört'], ['Gestohlen', 'Gestohlen'], ['Beschlagnahmt', 'Beschlagnahmt'], ['Sonstiges', 'Sonstiges']], 'Bug')}</div></div><p>${esc(T('Der Einkaufswert zählt danach als Verlust. Das Ausbuchen lässt sich beim Vorgang wieder zurücknehmen.'))}</p>`, taste('Verlust verbuchen', 'ok', 'hw')],
    () => tasten({ok() { const scu = H.zahl(wert('scu')); if (!zahlen(scu)) return; if (!scu) { zeige(T('Bitte nur Zahlen eintragen.')); return; } tun({op: 'verlust', id: v.id, scu, grund: wert('grund'), ort: hierName()}); }}));
  let sicher = 0;
  const zweimal = (a, l, fn) => { const b = q(`[data-t="${a}"]`); if (b) b.onclick = () => { if (Date.now() - sicher < 3500) { sicher = 0; fn(); } else { sicher = Date.now(); b.textContent = T('Wirklich?'); setTimeout(() => { if (b.isConnected) b.textContent = T(l); }, 3500); } }; };
  H.vorgang = v => {
    const p = v.plan, plan = v.status === 'geplant';
    const teile = (v.verkaeufe || []).map(x => [x.t, 'Verkauf', x.ort || '–', x.scu, x.erloes || 0]).concat((v.verluste || []).map(x => [x.t, 'Verlust', x.grund || '', x.scu, null])).sort((a, b) => a[0] - b[0]);
    auf(v.ware, [zeilen([['Status', T(STATUS[v.status])], p && ['Geplant', p.von + ' → ' + p.nach], p && ['Erwarteter Gewinn', H.plus(p.erloes - p.kauf) + ' aUEC'], !plan && !v.ohne && ['Einkauf', H.wann(v.t) + (v.ort ? ', ' + v.ort : '')], v.ohne && ['Einkauf', T('unbekannt')],
      ['Menge', H.scu(plan ? p.scu : v.scu)], !plan && !v.ohne && ['Einkaufspreis', H.n0(v.kosten) + ' aUEC (' + H.n0(v.scu ? v.kosten / v.scu : 0) + ' / SCU)'], v.schiff && ['Schiff', v.schiff], !plan && ['Noch offen', H.scu(v.rest)], !plan && ['Erlös bisher', H.n0(v.erloes) + ' aUEC'], v.weg > 0 && ['Verloren', H.scu(v.weg) + ', ' + H.n0(v.verlust) + ' aUEC'],
      !plan && teile.length && ['Gewinn/Verlust', H.plus(v.gewinn) + ' aUEC'], v.rendite != null && ['Rendite', H.proz(v.rendite)], !plan && !v.ohne && ['Handelsdauer', H.dauer(v.dauer)], v.stunde != null && ['kaUEC/h', H.ka(v.stunde)]])
      + (teile.length ? `<table><tr><th>${esc(T('Zeit'))}</th><th>${esc(T('Art'))}</th><th>${esc(T('Ort'))}</th><th>SCU</th><th>${esc(T('Erlös'))}</th></tr>${teile.map(x => `<tr><td>${esc(H.wann(x[0]))}</td><td>${esc(T(x[1]))}</td><td>${esc(x[1] === 'Verlust' ? T(x[2]) : x[2])}</td><td>${esc(N2.format(x[3]))}</td><td>${x[4] == null ? '–' : esc(H.n0(x[4]))}</td></tr>`).join('')}</table>` : ''),
    (plan ? taste('Einkauf eintragen', 'kauf', 'hp') : v.rest > 0 ? taste('Verkauf eintragen', 'vk', 'hp') + taste('🐞 Fracht ausbuchen', 'bug', 'hw') : '') + (v.verluste && v.verluste.length ? taste('Verlust zurücknehmen', 'zur') : '') + taste('Löschen', 'weg')], () => {
      tasten({kauf: () => H.kauf(v), vk: () => H.verkauf(v), bug: () => H.verlust(v), zur: () => tun({op: 'verlustZurueck', id: v.id})});
      zweimal('weg', 'Löschen', () => tun({op: 'loeschen', id: v.id}));
    });
  };
  H.buchung = x => {
    if (x) auf('Buchung', [zeilen([['Zeit', H.wann(x.t)], ['Betrag', H.plus(x.betrag) + ' aUEC'], ['Herkunft', T({log: 'Game.log', konto: 'Kontostand', hand: 'Von Hand'}[x.quelle] || '')], H.fraglich(x) && ['Zuordnung', T('vermutet, bitte prüfen')]]) + wahl('Kategorie', 'kat', KATS, x.kat) + feld('Verwendungszweck', 'zweck', x.zweck || '', 'maxlength="120"'), taste('Speichern', 'ok', 'hp') + (x.quelle === 'hand' ? taste('Löschen', 'weg') : '')],
      () => { tasten({ok: () => tun({op: 'zuordnen', id: x.id, kat: wert('kat'), zweck: wert('zweck')})}); zweimal('weg', 'Löschen', () => tun({op: 'buchungWeg', id: x.id})); });
    else auf('Buchung von Hand', [`<p>${esc(T('Solange das Spiel läuft, erfasst SC Cockpit jede Kontobewegung selbst. Hier trägst du nur ein, was dabei fehlt.'))}</p>` + `<div class="h2"><div>${wahl('Art', 'art', [['aus', 'Ausgabe'], ['ein', 'Einnahme']], 'aus')}</div><div>${feld('Betrag in aUEC', 'betrag', '', num)}</div></div>` + wahl('Kategorie', 'kat', KATS, 'sonst') + feld('Verwendungszweck', 'zweck', '', 'maxlength="120"'), taste('Eintragen', 'ok', 'hp')],
      () => tasten({ok() { const b = ganz('betrag'); if (zahlen(b)) tun({op: 'buchung', betrag: wert('art') === 'aus' ? -b : b, kat: wert('kat'), zweck: wert('zweck')}); }}));
  };
  // Auswertung als Tabelle: dieselben Zahlen wie im Diagramm, dazu die Summen je Kategorie
  H.auswertung = () => {
    const z = H.z; if (!z) return; const s = z.summe, P = (z.statistik[f.zeit] || []).slice().reverse();
    auf('Auswertung', [zeilen([['Kassenbuch', z.kanal + (z.start ? ', ' + T('seit') + ' ' + H.wann(z.start) : '')], ['Kontostand', z.stand != null ? H.n0(z.stand) + ' aUEC' : '–'], ['Gebundenes Kapital', H.n0(s.geb) + ' aUEC'], ['Einnahmen', H.n0(s.ein) + ' aUEC'], ['Ausgaben', H.n0(s.aus) + ' aUEC'], ['Nettogewinn', H.plus(s.netto) + ' aUEC'], ['Gewinn aus Handel', H.plus(s.handel) + ' aUEC'], s.stunde != null && ['Handel je Stunde', H.kah(s.stunde)]])
      + `<p>${esc(T('Nettogewinn: Einnahmen minus Ausgaben, offene Fracht zählt mit ihrem Einkaufspreis. Überweisungen zählen nicht mit.'))}</p>`
      + `<h3>${esc(T('Nach Kategorie'))}</h3><table>${KATS.filter(k => s.kat[k[0]]).map(k => `<tr><td>${esc(T(k[1]))}</td><td>${esc(H.plus(s.kat[k[0]]))}</td></tr>`).join('') || `<tr><td>${esc(T('Noch keine Buchungen.'))}</td></tr>`}</table>`
      + `<h3>${esc(T(ZEIT.find(x => x[0] === f.zeit)[1]))}</h3><table><tr><th>${esc(T('Zeitraum'))}</th><th>${esc(LX('Ein', 'In'))}</th><th>${esc(LX('Aus', 'Out'))}</th><th>${esc(T('Netto'))}</th><th>${esc(T('Kontostand'))}</th></tr>${P.map(p => `<tr><td>${esc(H.periode(p, f.zeit))}</td><td>${esc(H.n0(p.ein))}</td><td>${esc(H.n0(p.aus))}</td><td>${esc(H.plus(p.netto))}</td><td>${p.bekannt ? esc(H.n0(p.stand)) : '–'}</td></tr>`).join('')}</table>`,
      SCC.lokal ? taste('Neues Kassenbuch beginnen', 'neu') : ''], () => zweimal('neu', 'Neues Kassenbuch beginnen', () => tun({op: 'neu'})));
  };

  // Dieselben Dialog-Bausteine nutzt der Reiter Inventar (inventar.js)
  H.dlg = {auf, feld, wahl, haken, taste, zeilen, tasten, zweimal, wert, zeige, q, esc, zu: () => { if (dlg) dlg.close(); }};

  // ---- Beispieldaten für die Demo (erfundene Preise)
  function demoR() {
    // weg: einfacher Quantumflug in Minuten. Beladen hin kommt die Ladezeit dazu, leer zurück zählt nur der Flug.
    const r = (ware, von, nach, sys, kauf, verkauf, scu, gm, weg, grenze) => { const invest = kauf * scu, erloes = verkauf * scu, gewinn = erloes - invest, lade = +f.lade || 10;
      return {ware, von, vonSys: 'Stanton', vonTerm: 'Admin - ' + von, nach, nachSys: sys, nachTerm: 'Admin - ' + nach, kauf, verkauf, scu, invest, erloes, gewinn, summe: gewinn, rendite: Math.round(gewinn / invest * 1000) / 10, gm, eta: gm * 1e6 / 115797 / 60, flug: 2 * weg,
        hin: weg + lade, hinN: 0, zurueck: weg, zurueckN: 0, lager: 180, bedarf: 420, grenze, kiste: 32, kisteVon: 32, vonAuto: true, nachAuto: true, t: Date.now() - 5400000}; };
    const zurueck = (x, ware, kauf, verkauf, scu) => { if (!f.rueck) return x; const invest = kauf * scu, erloes = verkauf * scu, lade = +f.lade || 10;
      x.rueck = {ware, vonTerm: x.nachTerm, nachTerm: x.vonTerm, kauf, verkauf, scu, invest, erloes, gewinn: erloes - invest, lager: 300, bedarf: 250, grenze: 'raum', kiste: 32, kisteVon: 32, t: Date.now() - 3600000};
      x.summe = x.gewinn + x.rueck.gewinn; x.zurueck = (x.hinN ? x.hin - lade : x.zurueck) + lade; return x; };
    const gemessen = (x, min, n) => { if (!f.lern) return x; const lade = +f.lade || 10; x.hin = min; x.hinN = n; x.zurueck = Math.max(x.zurueck, min - lade); return x; };
    // Die Rückfracht der Beispiele lohnt die Ladezeit, wie es das Programm verlangt.
    let l = [zurueck(r('Gold', 'Port Tressler', 'Lorville', 'Stanton', 5800, 6630, 46, 38, 4, 'raum'), 'Titanium', 4100, 4720, 46), gemessen(r('Titanium', 'Port Tressler', 'Area18', 'Stanton', 4100, 4720, 46, 41, 4.3, 'raum'), 14, 12),
      zurueck(r('Medical Supplies', 'Port Tressler', 'Levski', 'Nyx', 1700, 2260, 46, 95, 10, 'raum'), 'Quartz', 300, 520, 46), r('Quartz', 'Port Tressler', 'Orison', 'Stanton', 360, 520, 46, 52, 5.5, 'raum'), r('Agricultural Supplies', 'Port Tressler', 'New Babbage', 'Stanton', 95, 142, 32, 0, 0, 'lager')];
    l = l.filter(x => f.ohne.indexOf(x.nach + '|' + x.nachSys) < 0 && f.ohne.indexOf(x.von + '|' + x.vonSys) < 0 && (!f.systeme.length || f.systeme.indexOf(x.nachSys) >= 0));
    for (const x of l) { x.minuten = x.hin + x.zurueck; x.stunde = Math.round(x.summe / x.minuten * 60); }
    const k = {gewinn: 'summe', stunde: 'stunde', rendite: 'rendite'}[f.sort]; if (k) l.sort((a, b) => b[k] - a[k]); else l.sort((a, b) => f.sort === 'weg' ? a.gm - b.gm : a.invest - b.invest);
    return {an: true, stand: Date.now() - 1500000, laedt: false, fehler: '', ort: ['Stanton', 'microTech', 'Port Tressler'], amOrt: 1, genau: true, raum: 46, budget: Math.max(0, 1284550 - (+f.reserve || 0)), mitGeld: true, routen: l, treffer: l.length, systeme: ['Nyx', 'Pyro', 'Stanton'],
      orte: [['Levski', 'Nyx'], ['Area18', 'Stanton'], ['Lorville', 'Stanton'], ['New Babbage', 'Stanton'], ['Orison', 'Stanton'], ['Port Tressler', 'Stanton']].map(o => ({n: o[0], s: o[1]})),
      fracht: [{id: 3, ware: 'Gold', scu: 20, ziele: [{ware: 'Gold', nach: 'Lorville', nachSys: 'Stanton', nachTerm: 'TDD', verkauf: 6630, scu: 20, erloes: 132600, invest: 116000, gewinn: 16600, bedarf: 420, t: Date.now() - 5400000}]}]};
  }
  function demoZ() {
    const h = 3600000, t = Date.now(), tag = new Date(); tag.setHours(0, 0, 0, 0);
    const reihe = (n, zurueck, gr) => { let st = 0; const o = []; for (let i = n - 1; i >= 0; i--) { const ein = Math.round((3 + 2 * Math.sin(i * 1.7)) * gr), aus = Math.round((2.2 + 1.9 * Math.cos(i * 2.3)) * gr); o.push({t: zurueck(i), ein, aus, netto: ein - aus, geb: i ? 0 : 116000, bekannt: true}); } st = 1284550; for (let i = n - 1; i >= 0; i--) { o[i].stand = st; st -= o[i].netto; } return o; };
    const mon = i => new Date(tag.getFullYear(), tag.getMonth() - i, 1).getTime(), wo = i => new Date(tag.getFullYear(), tag.getMonth(), tag.getDate() - (tag.getDay() + 6) % 7 - 7 * i).getTime(), ta = i => new Date(tag.getFullYear(), tag.getMonth(), tag.getDate() - i).getTime();
    const V = (o) => Object.assign({schiff: 'Drake Cutlass Black', rest: 0, weg: 0, verlust: 0, erloes: 0, gewinn: 0, dauer: 0}, o);
    return {kanal: 'DEMO', kanaele: ['DEMO'], start: t - 400 * h, stand: 1284550, standT: t, uexAn: true, ort: ['Stanton', 'microTech', 'Port Tressler'], schiffe: [{cls: 'DRAK_Cutlass_Black', name: 'Drake Cutlass Black', scu: 46, t}, {cls: 'MISC_Freelancer_MAX', name: 'MISC Freelancer MAX', scu: 120, t: t - 90 * h}],
      vorgaenge: [V({id: 4, t: t - .2 * h, ware: 'Medical Supplies', status: 'geplant', scu: 0, kosten: 0, plan: {von: 'Port Tressler', nach: 'Levski', scu: 46, kauf: 78200, erloes: 103960}}),
        V({id: 3, t: t - .7 * h, ware: 'Gold', ort: 'Port Tressler', status: 'teilweise', scu: 40, kosten: 232000, rest: 20, erloes: 131000, gewinn: 15000, rendite: 12.9, dauer: 2520, stunde: 21429, verkaeufe: [{t: t - .1 * h, ort: 'Area18', scu: 20, erloes: 131000}]}),
        V({id: 2, t: t - 5 * h, ware: 'Titanium', ort: 'Lorville', status: 'abgeschlossen', scu: 46, kosten: 188600, erloes: 217120, gewinn: 28520, rendite: 15.1, dauer: 2700, stunde: 38027, verkaeufe: [{t: t - 4.25 * h, ort: 'Port Tressler', scu: 46, erloes: 217120}]}),
        V({id: 1, t: t - 26 * h, ware: 'Quartz', ort: 'Levski', status: 'verloren', scu: 30, kosten: 10800, weg: 30, verlust: 10800, gewinn: -10800, rendite: -100, dauer: 1500, stunde: -25920, verluste: [{t: t - 25.6 * h, scu: 30, grund: 'Bug'}]})],
      buchungen: [{id: 9, t: t - .1 * h, betrag: 131000, kat: 'handel', zweck: 'Verkauf 20 SCU Gold', quelle: 'log'}, {id: 8, t: t - .4 * h, betrag: -3250, kat: 'sonst', quelle: 'konto', vermutet: true}, {id: 7, t: t - .7 * h, betrag: -232000, kat: 'handel', zweck: 'Einkauf 40 SCU Gold', quelle: 'log'},
        {id: 6, t: t - 3 * h, betrag: 48500, kat: 'mission', zweck: 'Fracht nach Port Tressler', quelle: 'konto', vermutet: true}, {id: 5, t: t - 4.25 * h, betrag: 217120, kat: 'handel', zweck: 'Verkauf 46 SCU Titanium', quelle: 'log'}],
      summe: {ein: 396620, aus: 235250, geb: 116000, netto: 277370, handel: 32720, fertig: 2, zeit: 6720, stunde: 17529, kat: {handel: 116120, mission: 48500, sonst: -3250}, unklar: 1, buchungen: 5},
      streckenAb: 3, logAn: true, strecken: [{von: 'Port Tressler', nach: 'Area18', schiff: 'Drake Cutlass Black', n: 12, dauer: 840, gewinn: 28520, stunde: 122229, t: t - 5 * h}, {von: 'Area18', nach: 'Port Tressler', schiff: 'Drake Cutlass Black', n: 9, dauer: 780, gewinn: 21300, stunde: 98308, t: t - 4.25 * h},
        {von: 'Lorville', nach: 'Port Tressler', schiff: 'MISC Freelancer MAX', n: 2, dauer: 1380, gewinn: 61400, stunde: 160174, t: t - 90 * h}],
      statistik: {tag: reihe(14, ta, 21000), woche: reihe(12, wo, 47000), monat: reihe(12, mon, 60000)}};
  }
  return H;
})();
