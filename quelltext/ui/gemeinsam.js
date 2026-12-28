// ---------------------------------------------------------------- Gemeinsamer Teil beider Ansichten
// Startdaten vom Programm (im Seitenkopf eingebettet), Profile und Sprache.
// Profile liegen im Programm, nicht im Browser: so überstehen Anordnungen jeden Neustart und gelten auf allen Geräten.
const SCC = (() => {
  try { const j = JSON.parse(document.getElementById('scc').textContent); if (j && j.v) return j; } catch (e) {}
  // ohne Programm (Datei direkt geöffnet): Einstellungen bleiben im Browser
  let d = {}; try { d = JSON.parse(localStorage.getItem('scc52') || '{}'); } catch (e) {}
  return {v: '', lang: String(navigator.language || 'de').toLowerCase().indexOf('de') === 0 ? 'de' : 'en', sprache: 'auto', lokal: true, profil: 1, namen: ['', '', ''], rev: 0, daten: d, ohne: true};
})();
SCC.id = Math.random().toString(36).slice(2, 10);
const LANG = SCC.lang === 'en' ? 'en' : 'de';
// Das Wörterbuch (i18n/en*.json) setzt das Bauskript hier ein. Gelesen wird es nur, wenn Englisch gewählt ist.
const EN = LANG === 'en' ? JSON.parse(/*I18N*/"{}") : {};
const TCACHE = new Map();
// Muster: Einträge mit Platzhaltern wie „Rumpftreffer −{0#} %“ übersetzen zusammengesetzte Texte.
// {0} steht für beliebigen Text (er wird selbst übersetzt), {0#} nur für Zahlen. Abgelegt nach dem ersten Wort,
// damit je Text nur wenige Muster geprüft werden.
const PATS = new Map(), PANY = [];
if (LANG === 'en') for (const k in EN) {
  if (k.indexOf('{0') < 0) continue;
  const parts = k.split(/\{(\d#?)\}/), order = [];
  let rx = '^';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2) { order.push(+parts[i].charAt(0)); rx += parts[i].length > 1 ? '([\\d.,:+\\-−]+)' : '(.+?)'; }
    else rx += parts[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  const p = {rx: new RegExp(rx + '$'), order, en: EN[k]}, sp = parts[0].search(/\s/);
  if (sp > 0) { const w = parts[0].slice(0, sp); if (!PATS.has(w)) PATS.set(w, []); PATS.get(w).push(p); } else PANY.push(p);
}
// Das genauere Muster zuerst: mehr fester Text gewinnt (sonst griffe „Ansicht: {0}“ vor „Ansicht: {0} (aktuell)“).
for (const l of [...PATS.values(), PANY]) l.sort((a, b) => b.rx.source.length - a.rx.source.length);
const RX_WORD = /[A-Za-zÄÖÜäöüß]{2}/;
// T übersetzt einen deutschen Text. Schlüssel ist der deutsche Text selbst; fehlt er, bleibt er stehen.
// GROSS geschriebene Texte finden auch den Eintrag in normaler Schreibung. Im Deutschen tut T nichts und kostet nichts.
const T = LANG !== 'en' ? s => s : s => {
  if (typeof s !== 'string' || s.length < 2) return s;
  let e = TCACHE.get(s);
  if (e !== undefined) return e;
  // Zahlen und Messwerte: nichts zu merken, nur „50 %“ wird englisch „50%“. Kürzel wie „N/V“ stehen im Wörterbuch.
  if (!RX_WORD.test(s)) return EN[s] || (s.indexOf(' %') > 0 ? s.replace(/(\d) %/g, '$1%') : s);
  e = EN[s];
  if (e === undefined && s === s.toUpperCase() && s !== s.toLowerCase()) {
    const low = s.toLowerCase(), c = EN[low.charAt(0).toUpperCase() + low.slice(1)] || EN[low];
    if (c !== undefined) e = c.toUpperCase();
  }
  if (e === undefined) {
    const sp = s.search(/\s/), list = sp > 0 ? PATS.get(s.slice(0, sp)) : null;
    for (const l of [list, PANY]) {
      if (!l || e !== undefined) continue;
      for (const p of l) { const m = p.rx.exec(s); if (m) { const a = []; p.order.forEach((n, i) => { a[n] = T(m[i + 1]); }); e = p.en.replace(/\{(\d)\}/g, (x, i) => a[i] == null ? '' : a[i]); break; } }
    }
  }
  // Aufzählungen wie „Kühlung, Triebwerke“: jedes Glied für sich
  if (e === undefined && s.indexOf(', ') > 0) { const a = s.split(', '), b = a.map(T); if (b.some((x, i) => x !== a[i])) e = b.join(', '); }
  if (e === undefined) e = s;
  if (TCACHE.size > 5000) TCACHE.clear(); // wechselnde Texte (Zeiten, Namen) sollen den Speicher nicht füllen
  TCACHE.set(s, e);
  return e;
};
// Tf: Text mit Platzhaltern {0}, {1} …
const Tf = (s, ...a) => T(s).replace(/\{(\d)\}/g, (m, i) => a[i] == null ? '' : a[i]);
// trHTML übersetzt die Textstücke und Hinweis-Attribute eines HTML-Abschnitts, bevor er eingesetzt wird.
const trHTML = LANG !== 'en' ? h => h : h => ('>' + h + '<').replace(/>([^<>]+)</g, (m, x) => { const k = x.trim(); if (!k) return m; const e = T(k); return e === k ? m : '>' + x.replace(k, () => e) + '<'; }).slice(1, -1)
  .replace(/\b(title|placeholder|aria-label|alt)="([^"]+)"/g, (m, a, v) => { const e = T(v); return e === v ? m : a + '="' + e + '"'; });
// trDom übersetzt fest im Dokument stehende Texte einmal beim Start.
function trDom(root) {
  if (LANG !== 'en' || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  while (w.nextNode()) list.push(w.currentNode);
  for (const n of list) {
    const p = n.parentNode && n.parentNode.nodeName;
    if (p === 'SCRIPT' || p === 'STYLE') continue;
    const k = n.nodeValue.trim(); if (!k) continue;
    const e = T(k); if (e !== k) n.nodeValue = n.nodeValue.replace(k, e);
  }
  for (const el of root.querySelectorAll('[title],[placeholder],[aria-label],[alt]')) for (const a of ['title', 'placeholder', 'aria-label', 'alt']) { const v = el.getAttribute(a); if (v) { const e = T(v); if (e !== v) el.setAttribute(a, e); } }
}
// LX wählt bei gleich lautenden Wörtern mit verschiedener Bedeutung die englische Fassung von Hand (Energie: Power oder Energy).
const LX = LANG !== 'en' ? de => de : (de, en) => en;
// Datum im Datenstand: deutsch 10.12.2026, englisch eindeutig 2026-12-10
const DATUM = LANG !== 'en' ? s => s : s => String(s == null ? '' : s).replace(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g, (m, d, mo, y) => y + '-' + mo.padStart(2, '0') + '-' + d.padStart(2, '0'));
// Zahlenformat der Sprache
const DEC = LANG === 'en' ? '.' : ',', GRP = LANG === 'en' ? ',' : '.', LOC = LANG === 'en' ? 'en-GB' : 'de-DE';

const PROF = {
  n: SCC.profil, d: SCC.daten && typeof SCC.daten === 'object' && !Array.isArray(SCC.daten) ? SCC.daten : {}, rev: SCC.rev || 0, timer: 0, busy: 0, hooks: [],
  name(i) { return SCC.namen[i - 1] || (i === 1 ? 'Monitor' : i === 2 ? 'Tablet' : T('Profil') + ' 3'); },
  post(body, keep) {
    if (SCC.ohne) return Promise.resolve({ok: true});
    body.von = SCC.id; // damit dieses Gerät seine eigene Änderung nicht für eine fremde hält
    return fetch('/api/profil', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), keepalive: !!keep}).then(r => { if (!r.ok) throw Object.assign(new Error('http ' + r.status), {status: r.status}); return r.json(); });
  },
  // save merkt das Profil vor; geschrieben wird kurz nach der letzten Änderung
  save() { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 300); },
  flush(keep) {
    if (!this.timer) return Promise.resolve();
    clearTimeout(this.timer); this.timer = 0;
    if (SCC.ohne) { try { localStorage.setItem('scc52', JSON.stringify(this.d)); } catch (e) {} return Promise.resolve(); }
    this.busy++;
    // rev nennt den Stand, auf dem die Änderung beruht. Ist er veraltet (409), hat ein anderes Gerät das Profil geändert: dessen Stand holen.
    return this.post({n: this.n, rev: this.rev, daten: this.d}, keep).finally(() => { this.busy--; }).then(j => { if (j && j.rev) this.rev = j.rev; }).catch(e => { if (e && e.status === 409) { this.reload(); return; } this.timer = setTimeout(() => this.flush(), 4000); });
  },
  // go lädt die Startseite neu; das Programm liefert dort die Ansicht, die im Profil steht.
  // Mit ?ansicht kommt die Auswahl der Ansicht nicht noch einmal: Sie gehört zum Start, nicht zum Wechsel.
  go() { const f = this.flush(); (f && f.then ? f : Promise.resolve()).then(() => { location.href = '/?ansicht'; }); },
  select(n) { if (n === this.n) return; const f = this.flush(); (f && f.then ? f : Promise.resolve()).then(() => this.post({waehle: n})).then(() => { location.href = '/?ansicht'; }).catch(() => {}); },
  rename(n, name) { return this.post({n, name}).then(j => { if (j && Array.isArray(j.namen)) SCC.namen = j.namen; }); },
  copy(von, nach) { return this.post({kopiere: [von, nach]}); },
  reset(n) { return this.post({leere: n}).then(() => { if (n === this.n) location.href = '/'; }); },
  setLang(s) { return fetch('/api/sprache', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({s})}).then(() => { location.reload(); }).catch(() => {}); },
  // reload holt den Stand des Programms; eine noch nicht gesendete Änderung von hier entfällt
  reload() { clearTimeout(this.timer); this.timer = 0; location.reload(); },
  // Eine feste Adresse (/klassik, /leitstand, /typ79c) merkt ihre Ansicht im Profil, wenn jemand sie öffnet. Lädt die Seite nur neu,
  // etwa weil ein anderes Gerät das Profil geändert hat, schreibt sie nicht noch einmal: Sonst laden sich zwei Geräte desselben
  // Profils, die verschiedene Ansichten zeigen, endlos gegenseitig neu. Jedes behält dann seine Adresse und seine Ansicht,
  // im Profil steht die zuletzt geöffnete.
  merkeAnsicht(look) {
    if (this.d.look === look || SCC.ohne) return;
    const nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null, alt = performance.navigation; // alt: ältere Browser (Safari vor 15)
    if ((nav ? nav.type : alt ? ['navigate', 'reload', 'back_forward'][alt.type] : 'navigate') !== 'navigate') return;
    this.d.look = look; this.save();
  },
  // Meldungen des Programms: ein anderes Gerät hat dieses Profil geändert, oder die Sprache wurde umgestellt
  onProfil(m) {
    if (!m) return;
    if (Array.isArray(m.namen) && m.namen.join('\n') !== SCC.namen.join('\n')) { SCC.namen = m.namen; for (const h of this.hooks) h(); }
    if (m.n === this.n && m.von !== SCC.id && m.rev !== this.rev) this.reload();
    // beim Verbinden: Stände aller Profile. Weicht der eigene ab, wurde eine Änderung verpasst (Gerät war im Ruhezustand)
    if (Array.isArray(m.revs) && !this.busy && m.revs[this.n - 1] !== this.rev) this.reload();
  },
  // nach einem Update des Programms gehört auch die Seite erneuert
  onVersion(v) { if (v && SCC.v && v !== SCC.v) { const f = this.flush(); (f && f.then ? f : Promise.resolve()).then(() => this.reload()); } },
  onKonf(m) { if (m && m.sprache && SCC.sprache && m.sprache !== SCC.sprache) location.reload(); }
};
// Updates des Programms: Zustand holen, anstoßen, in Worte fassen. Bedient wird das nur am PC.
const UPD = {
  st: null, timer: 0, neu: '', fehler: '',
  // zeig(st) zeichnet den Abschnitt der jeweiligen Ansicht, hinweis(text, schlecht) zeigt eine kurze Meldung
  zeig() {}, hinweis() {},
  setze(st) {
    this.st = st; this.zeig(st);
    clearTimeout(this.timer);
    if (st && st.phase) this.timer = setTimeout(() => this.hole(), 700); // läuft etwas, bleibt die Anzeige dran
  },
  hole(body) {
    return fetch('/api/update', body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {}).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(st => this.setze(st)).catch(() => { if (this.st && this.st.phase) this.timer = setTimeout(() => this.hole(), 1500); });
  },
  text(st) {
    if (st.phase === 'suchen') return T('Suche nach Updates …');
    if (st.phase === 'laden') return Tf('Update wird geladen: {0} %', st.prozent || 0);
    if (st.phase === 'neustart') return T('SC Cockpit startet neu …');
    const f = st.fehler ? T(st.fehler) + ' ' : '';
    if (st.neu) return f + Tf('Version {0} ist da, installiert ist {1}.', st.neu, SCC.v);
    return f || (st.geprueft ? Tf('Version {0} ist aktuell.', SCC.v) : Tf('Installiert ist Version {0}.', SCC.v));
  },
  // Meldung des Programms: neue Version gefunden, oder ein Update ist gescheitert
  onMeldung(m, knopf) {
    if (!SCC.lokal || !m) return;
    knopf.classList.toggle('neu', !!m.neu);
    if (m.neu && m.neu !== this.neu) this.hinweis(Tf('Version {0} ist da: in den Optionen unter Updates', m.neu));
    if (m.fehler && m.fehler !== this.fehler) this.hinweis(T(m.fehler), 1);
    this.neu = m.neu || ''; this.fehler = m.fehler || '';
  }
};
// Einstellungen der klassischen Ansicht aus Version 5.1 (im Browser gespeichert) einmalig in das noch leere Profil dieses Geräts holen.
// PROF.d.mfd sind Einstellungen der MFD-Ansicht, die es bis 5.9.0 gab: Ein Profil, das sie trägt, ist nicht leer.
(function () {
  if (PROF.d.mfd || PROF.d.klassik || PROF.d.look) return;
  try {
    const g = k => { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; };
    const cfg = g('scc_cfg'), vis = g('scc_vis'), cus = g('scc_cus');
    if (!cfg && !vis && !cus) return;
    PROF.d.klassik = {cfg: cfg || {}, vis: vis || {}, cus: cus || {}, lv: localStorage.getItem('scc_lv') || ''};
    for (const k of ['view', 'lock']) { const v = localStorage.getItem('scc_' + k); if (v) PROF.d.klassik[k] = v; }
    PROF.d.aus51 = true;
    PROF.save();
  } catch (e) {}
})();
addEventListener('pagehide', () => { PROF.flush(true); });

// ---------------------------------------------------------------- Messprotokoll (ab Werk aus)
// Zählt, wie flüssig diese Anzeige läuft, und meldet es alle zehn Sekunden an das Programm. Ausgeschaltet tut es nichts.
const MESS = (() => {
  const H = {an: false, ansicht: ''};
  let timer = 0, soll = 0, seit = 0, z = {};
  const leer = () => { z = {pakete: 0, bilder: 0, haenger: 0, max_hang_ms: 0, max_bild_ms: 0, neu_verbunden: 0, fehler: ''}; };
  const tick = () => {
    const t = performance.now(), spaet = t - soll; soll = t + 250;
    if (!document.hidden && spaet > 300) z.haenger++; // die Seite konnte so lange auf nichts reagieren
    if (!document.hidden && spaet > z.max_hang_ms) z.max_hang_ms = Math.round(spaet);
    if (t - seit < 10000) return;
    seit = t;
    const m = performance.memory, o = Object.assign({ansicht: H.ansicht, verdeckt: document.hidden, speicher_mb: m ? Math.round(m.usedJSHeapSize / 1048576) : 0, knoten: document.getElementsByTagName('*').length}, z);
    leer();
    fetch('/api/messung', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(o)}).catch(() => {});
  };
  leer();
  H.schalte = an => { if (an === H.an) return; H.an = an; clearInterval(timer); if (an) { leer(); seit = performance.now(); soll = seit + 250; timer = setInterval(tick, 250); } };
  H.paket = () => { z.pakete++; };
  H.bild = ms => { z.bilder++; if (ms > z.max_bild_ms) z.max_bild_ms = Math.round(ms * 10) / 10; };
  H.neu = () => { z.neu_verbunden++; };
  H.fehler = e => { console.error(e); if (!z.fehler) z.fehler = String(e && e.stack || e).slice(0, 300); };
  addEventListener('error', e => { if (!z.fehler) z.fehler = String(e.message || '').slice(0, 300); });
  return H;
})();

// ---------------------------------------------------------------- Datenstrom vom Programm
// Konnte die Seite eine Weile nichts tun, warten viele alte Pakete. Gezeichnet wird dann nur das neueste.
// on: s, a, g, e, u, d, f (Datenpaket), weg (Programm nicht erreichbar)
const STROM = (() => {
  let es = null, roh = null, wartet = false, fehl = 0, zuletzt = 0, on = {}, url = '', offen = false;
  const los = (k, d) => { try { on[k](d); } catch (e) { MESS.fehler(e); } }; // ein Fehler in einer Anzeige hält den Strom nicht an
  const zeichne = () => {
    wartet = false;
    if (roh === null || document.hidden) return; // nicht sichtbar: aufheben, nichts rechnen
    const r = roh, t = performance.now(); roh = null;
    los('f', JSON.parse(r));
    MESS.bild(performance.now() - t);
  };
  const plane = () => { if (wartet) return; wartet = true; setTimeout(zeichne, 0); };
  function verbinde() {
    if (es) es.close();
    roh = null; zuletzt = performance.now();
    const q = es = new EventSource(url), da = f => e => { if (q !== es) return; zuletzt = performance.now(); f(e.data); };
    for (const k of ['s', 'a', 'g', 'e', 'u', 'd']) q.addEventListener(k, da(d => { if (k === 's') { fehl = 0; if (!offen) { offen = true; HD.meldung(true); INV.meldung(true); } } const m = JSON.parse(d); los(k, m); if (k === 's') PROF.onVersion(m.v); }));
    q.addEventListener('f', da(d => { MESS.paket(); roh = d; plane(); }));
    q.addEventListener('p', da(d => PROF.onProfil(JSON.parse(d)))); // ein anderes Gerät hat dieses Profil geändert
    q.addEventListener('h', da(() => HD.meldung()));                 // neue Buchung, neue Preise, anderer Ort
    q.addEventListener('i', da(() => INV.meldung()));                // Inventar: neuer Blueprint, Schiff an anderem Ort
    q.addEventListener('k', da(d => PROF.onKonf(JSON.parse(d))));    // Sprache umgestellt
    q.addEventListener('m', da(d => MESS.schalte(!!JSON.parse(d).an)));
    q.addEventListener('z', da(() => {}));                           // Lebenszeichen
    q.onerror = () => { if (q !== es) return; offen = false; MESS.neu(); if (++fehl >= 2) los('weg'); };
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && roh !== null) plane(); });
  // Der Browser verbindet nach einem Abbruch von selbst neu, aber nicht immer (Ruhezustand, WLAN-Wechsel, Ablehnung).
  setInterval(() => { if (es && (es.readyState === 2 || performance.now() - zuletzt > 35000)) { offen = false; MESS.neu(); if (++fehl >= 2) los('weg'); verbinde(); } }, 5000);
  return {
    oeffne(u, h) { url = u; on = h; offen = false; verbinde(); },
    trenne() { if (es) es.close(); es = null; roh = null; } // für die Prüfskripte
  };
})();
// Verstummt das Spiel im Quantensprung, läuft der Countdown nach der eigenen Uhr weiter, bis es sich wieder meldet.
const RESTZEIT = {
  t: 0, eta: null, weg: null,
  neu(f) { const q = f && f.vehicle && f.vehicle.state && f.vehicle.state.quantumTravel; this.t = performance.now(); this.eta = q && q.state === 'QUANTUM_TRAVEL_STATE_TRAVELING' && typeof q.etaSeconds === 'number' ? q.etaSeconds : null; this.weg = q ? q.remainingDistanceM : null; },
  stumm() { return this.t ? (performance.now() - this.t) / 1000 : 0; }, // Sekunden seit dem letzten Paket
  weiter(f) { // rechnet Ankunft und Reststrecke im letzten Paket fort
    if (this.eta === null || !(this.eta > 0)) return false;
    const q = f.vehicle.state.quantumTravel, e = Math.max(0, this.eta - this.stumm());
    q.etaSeconds = e; if (typeof this.weg === 'number') q.remainingDistanceM = this.weg * e / this.eta;
    return true;
  }
};
// Warnung „Bergbau oder Bergung gewählt, aber die Energie ist aus“, für alle Ansichten gleich. Sie zeigt nur an:
// Geschaltet wird allein durch einen Tipp des Spielers auf den Knopf, den die Ansicht dazu anbietet.
const ENERGIE = {
  kopf: {pp: 'Energie aus', wp: 'Waffenenergie aus'},
  knopf: {pp: 'Energie einschalten', wp: 'Waffenenergie einschalten'},
  txt: {pp: {mine: 'Das Kraftwerk ist abgeschaltet. Ohne Strom arbeitet der Bergbaulaser nicht.', salv: 'Das Kraftwerk ist abgeschaltet. Ohne Strom arbeiten die Bergungsköpfe nicht.'},
    wp: {mine: 'Die Waffenenergie ist abgeschaltet. Prüfe, ob der Bergbaulaser Strom hat.', salv: 'Die Waffenenergie ist abgeschaltet. Prüfe, ob die Bergungsköpfe Strom haben.'}},
  art: op => op === 'MINING' ? 'mine' : op === 'SALVAGE' ? 'salv' : '', // Modus des Spielers, sonst leer
  luecke(vs) { const p = vs && vs.power; return !p ? '' : !p.powerplants ? 'pp' : !p.weapons ? 'wp' : ''; }, // pp = Kraftwerk aus, wp = Waffenenergie aus
  // Aktion zum Knopf: gezielt einschalten, wenn das Spiel das anbietet, sonst der Umschalter
  akt(g, kann) { const [an, um] = g === 'pp' ? ['v_power_set_on', 'v_power_toggle'] : ['v_power_set_weapons_on', 'v_power_toggle_weapons']; return kann(an) ? an : um; }
};
// Welche Arbeit der Platz des Spielers verlangt: 'mine' für Bergbau, 'salv' für Bergung, sonst leer. Der Modus, den das Spiel
// meldet, geht vor der Rolle: Wer im Turm einer MOLE sitzt, ist für das Spiel Schütze, bedient aber den Bergbaulaser.
// Ein Turm auf einem Bergbauschiff (caps aus den Schiffsdaten) gilt deshalb als Bergbauplatz, auch solange das Spiel
// dort noch keinen Bergbaumodus meldet. Alle Ansichten fragen hier, bevor sie die Turret-Ansicht wählen.
const PLATZ = {
  arbeit(op, rolle, schiff) {
    if (op === 'MINING') return 'mine';
    if (op === 'SALVAGE') return 'salv';
    return (rolle === 'GUNNER' || op === 'TURRET') && schiff && (schiff.caps || []).includes('mining') ? 'mine' : '';
  }
};
// Die Warnleuchten des Spiels, wie die Ansichten sie zeigen: wie gesendet, mit einer Regel aus dem echten Spiel (5.6.1).
// Meldungen zu den Triebwerken zählen nur im SCM-Modus. Im NAV-Modus und im Quantensprung gelten sie als unauffällig,
// auch noch drei Sekunden nach dem Wechsel zurück, damit ein Nachzügler des Spiels keine Meldung auslöst.
// Ein Fahrzeug ohne Flugmodus zeigt sie immer. Abgeschaltete Triebwerke („aus“) sind keine Störung und bleiben sichtbar.
// Alle anderen Leuchten bleiben, wie das Spiel sie meldet. Das gilt ausdrücklich auch für den gelben Hinweis der Waffen,
// den das Spiel selbst bei bereiten Waffen schaltet: Er soll dastehen wie im Cockpit des Spiels.
const LEUCHTEN = {
  nach: 3000, bis: 0, schubRuht: false,
  neu(vs) { // einmal je Datenpaket
    const m = vs && vs.masterMode ? String(vs.masterMode.mode || '') : '', q = vs && vs.quantumTravel ? String(vs.quantumTravel.state || '') : '', jetzt = performance.now();
    const nav = /NAVIGATION$/.test(m) || /(ALIGNING|TRAVELING)$/.test(q);
    if (nav) this.bis = jetzt + this.nach; else if (!vs) this.bis = 0;
    this.schubRuht = nav || jetzt < this.bis;
  },
  // Die Leuchten des Fahrzeugs für die Anzeige: wie gesendet, nur „thr“ ist unauffällig, solange die Triebwerksmeldungen ruhen
  meld(vs) { const a = vs && vs.annunciators; return a && this.schubRuht && /MINOR|MAJOR/.test(String(a.thr || '')) ? Object.assign({}, a, {thr: 'ANNUNCIATOR_STATE_NOMINAL'}) : a || null; }
};

// ---------------------------------------------------------------- Interdiction und EMP
// Schiffe mit Quantum-Störgerät (Snare, Dampener) oder EMP. Welche das sind und was ihre Geräte ab Werk leisten, steht in den
// Schiffsdaten (schiffe.json, Felder qig und emp; werkzeug/daten_bauen.py). Die Plätze sind fest verbaut, nur die zwei EMP der
// Sabre Raven lassen sich umrüsten (fest: false). Das Spiel meldet für diese Geräte nichts: weder ob sie laden noch ob sie
// laufen, und schalten lassen sie sich von hier nicht. Die Ansichten zeigen darum die Werte ab Werk, was das Spiel rundherum
// meldet, und eine eigene Uhr (UHR), die der Spieler antippt, wenn er im Spiel auslöst.
const GERAET = {
  cache: new WeakMap(),
  NAME: {snare: 'Quantum Snare', damp: 'Quantum Dampener', emp: 'EMP'},
  KURZ: {snare: 'Snare', damp: 'Dampener', emp: 'EMP'},
  z0: new Intl.NumberFormat(LOC, {maximumFractionDigits: 2}),
  // Strecke: ab zwei Kilometern in km, darunter in m. Zeit in Sekunden.
  m(v) { return v >= 2000 ? this.z0.format(v / 1000) + ' km' : this.z0.format(v) + ' m'; },
  s(v) { return this.z0.format(v) + ' s'; },
  // von(sd): die Geräte des Schiffs aus seinen Daten, oder null. arten: 'snare', 'emp', 'damp' in der Reihenfolge der Anzeige.
  von(sd) {
    if (!sd || (!sd.qig && !sd.emp)) return null;
    let g = this.cache.get(sd);
    if (!g) {
      const q = sd.qig || null, e = sd.emp || null, arten = [];
      if (q && q.snare) arten.push('snare'); if (e) arten.push('emp'); if (q) arten.push('damp');
      g = {qig: q, emp: e, arten, reiter: q ? 'Interdiction' : 'EMP', titel: q && e ? 'EMP und Dampener' : q ? (q.snare ? 'Quantum Enforcement' : 'Quantum Dampener') : 'EMP',
        kurz: q && e ? 'EMP + Dampener' : q ? (q.snare ? 'Interdiction' : 'Dampener') : 'EMP'};
      this.cache.set(sd, g);
    }
    return g;
  },
  // name: wie das Gerät heißt (aus dem Spiel, wird nicht übersetzt)
  name(g, art) { const e = g.emp; return art === 'emp' ? (e.anz > 1 ? e.anz + ' × ' : '') + e.n : g.qig.n; },
  // werte: was das Gerät ab Werk leistet. gross = [Bezeichnung, Strecke], zeilen = [[Bezeichnung, Wert]…]; die Texte sind deutsch.
  werte(g, art) {
    const q = g.qig, e = g.emp;
    if (art === 'snare') return {gross: ['Radius', q.snare], zeilen: [['Ladezeit', this.s(q.lad)], ['Entladezeit', this.s(q.entl)], ['Abklingzeit', this.s(q.kuehl)], ['Waffenruhe-Abstand', this.m(q.zs)]]};
    if (art === 'damp') return {gross: ['Reichweite', q.damp], zeilen: [['Einschalten', 'ohne Ladezeit'], ['Waffenruhe-Abstand', this.m(q.zd)]]};
    return {gross: ['Radius', e.r], zeilen: [['Ladezeit', this.s(e.lad)], ['Auslösezeit', this.s(e.ausl)], ['Abklingzeit', this.s(e.kuehl)], [e.anz > 1 ? 'Distortion je Gerät' : 'Distortion-Schaden', this.z0.format(e.dist)]].concat(e.fest ? [] : [['Platz', 'umrüstbar']])};
  },
  // teile: eine Strecke als [Zahl, Einheit] für die große Anzeige; reichweite: die Strecke, die ein Gerät abdeckt
  teile(v) { return v >= 2000 ? [this.z0.format(v / 1000), 'km'] : [this.z0.format(v), 'm']; },
  reichweite(g, art) { return art === 'snare' ? g.qig.snare : art === 'damp' ? g.qig.damp : g.emp.r; },
  MM: {NAVIGATION: 'NAV', SCM: 'SCM', STEALTH: 'Stealth'}, QT: {OFF: 'Aus', IDLE: 'Bereit', ALIGNING: 'Richtet aus', TRAVELING: 'Im Sprung', COOLDOWN: 'Kühlt ab'},
  // live: was das Spiel rundherum meldet. [Bezeichnung, Wert, Stufe ('' oder 'w')], deutsch: Die Ansicht übersetzt.
  // Gewertet wird nur die Waffenruhezone: Dort lassen sich die Geräte nicht einsetzen. Ob sie an der Waffen-Energie oder am
  // Flugmodus hängen, ist nicht belegt, darum stehen diese Werte ohne Wertung da.
  live(vs, ast) {
    const pw = vs && vs.power, q = vs && vs.quantumTravel, mm = vs && vs.masterMode, ort = ast && ast.location, zone = ort ? !!ort.armisticeZone : null, kurz = (v, p) => String(v || '').replace(p, '');
    return [['Waffen-Energie', pw ? (pw.weapons ? 'Ein' : 'Aus') : '—', ''],
      ['Quantumantrieb', q ? this.QT[kurz(q.state, 'QUANTUM_TRAVEL_STATE_')] || '—' : '—', ''],
      ['Waffenruhezone', zone === null ? '—' : zone ? 'Ja' : 'Nein', zone ? 'w' : ''],
      ['Flugmodus', mm ? (this.MM[kurz(mm.mode, 'VEHICLE_MASTER_MODE_')] || '—') + (mm.spooled ? '' : ' spoolt') : '—', '']];
  },
  // vorher: was vor dem Auslösen zu prüfen ist. [Bezeichnung, Wert, Art, Stufe]; Art 'live' meldet das Spiel, 'selbst' muss der
  // Spieler prüfen, 'hinweis' ist nur zu wissen. Der Abstand zur Waffenruhezone ist der Prüfradius des Geräts (GreenZoneCheckRange):
  // Überschneidet er eine Waffenruhezone, lässt sich das Gerät nicht einsetzen.
  vorher(g, vs, ast) {
    const l = this.live(vs, ast), z = [[l[0][0], l[0][1], 'live', l[0][2]]];
    if (g.qig) z.push([l[1][0], l[1][1], 'live', l[1][2]]);
    z.push([l[2][0], l[2][1], 'live', l[2][2]]);
    if (g.qig) z.push([Tf('Über {0} von jeder Waffenruhezone', this.m(g.qig.snare ? g.qig.zs : g.qig.zd)), 'Selbst prüfen', 'selbst', '']);
    if (g.emp) z.push([Tf('Eigene Staffel außerhalb {0}', this.m(g.emp.r)), 'Selbst prüfen', 'selbst', '']);
    if (g.qig && g.qig.snare) z.push(['Aktive Snare: hohe IR- und EM-Signatur', 'Hinweis', 'hinweis', '']);
    return z;
  }
};
// Die eigene Uhr: je Gerät eine Stoppuhr, die der Spieler weiterschaltet. Sie läuft in der Anzeige mit, nicht im Spiel, und löst
// nichts aus. Ablauf je Gerät: Stufe -> [Wort, Dauer in s (aus den Gerätedaten) oder null, Stufe nach Ablauf, Knopf, Stufe nach dem Tipp].
// Der Stand gehört zu diesem Gerät und dieser Sitzung des Browsers (sessionStorage): Er übersteht das Neuladen der Seite, nicht den
// Wechsel des Schiffs. In das Profil schreibt die Uhr nichts.
const UHR = {
  ABLAUF: {
    snare: {ruhe: ['Aus', null, '', 'Laden gestartet', 'lad'], lad: ['Lädt auf', g => g.qig.lad, 'bereit', 'Ausgelöst', 'aktiv'], bereit: ['Geladen', null, '', 'Ausgelöst', 'aktiv'],
      aktiv: ['Aktiv', null, '', 'Abgeschaltet', 'entl'], entl: ['Entlädt', g => g.qig.entl + g.qig.kuehl, 'ruhe', '', '']},
    emp: {ruhe: ['Aus', null, '', 'Laden gestartet', 'lad'], lad: ['Lädt auf', g => g.emp.lad, 'bereit', 'Ausgelöst', 'kuehl'], bereit: ['Geladen', null, '', 'Ausgelöst', 'kuehl'],
      kuehl: ['Kühlt ab', g => g.emp.ausl + g.emp.kuehl, 'ruhe', '', '']},
    damp: {ruhe: ['Aus', null, '', 'Eingeschaltet', 'aktiv'], aktiv: ['Aktiv', null, '', 'Ausgeschaltet', 'ruhe']}},
  cls: null, g: null, z: {},
  lade() { try { const j = JSON.parse(sessionStorage.getItem('sccUhr') || 'null'); if (j && typeof j.cls === 'string' && j.z && typeof j.z === 'object') { this.cls = j.cls; this.z = j.z; } } catch (e) {} },
  merke() { try { sessionStorage.setItem('sccUhr', JSON.stringify({cls: this.cls, z: this.z})); } catch (e) {} },
  // fuer: für welches Schiff die Uhr gerade läuft. Ein anderes Schiff beginnt bei null; ohne Fahrzeug bleibt der Stand stehen.
  fuer(cls, g) {
    if (!cls || !g) return;
    cls = String(cls).toLowerCase(); this.g = g;
    if (cls !== this.cls) { const neu = this.cls !== null || Object.keys(this.z).length; this.cls = cls; this.z = {}; if (neu) this.merke(); }
  },
  // stand: wo das Gerät laut Uhr steht. rest und dauer in Sekunden (null: die Stufe hat keine Frist), lauf: Sekunden in dieser Stufe.
  stand(art) {
    const A = this.ABLAUF[art], g = this.g, jetzt = Date.now(); let z = this.z[art], neu = false;
    if (!z || !A[z.s] || !g) z = {s: 'ruhe', t: 0};
    for (let i = 0; i < 4; i++) { const S = A[z.s], d = S[1] ? S[1](g) : 0; if (!d || jetzt - z.t < d * 1000) break; z = {s: S[2], t: z.t + d * 1000}; neu = true; }
    if (neu) { if (z.s === 'ruhe') delete this.z[art]; else this.z[art] = z; this.merke(); }
    const S = A[z.s], d = S[1] ? S[1](g) : null, lauf = z.t ? Math.max(0, (jetzt - z.t) / 1000) : 0, stufen = Object.keys(A);
    return {s: z.s, wort: S[0], dauer: d, lauf, rest: d ? Math.max(0, d - lauf) : null, anteil: d ? Math.min(1, lauf / d) : z.s === 'ruhe' ? 0 : 1, knopf: S[3], stufen: stufen.map(k => A[k][0]), i: stufen.indexOf(z.s)};
  },
  tipp(art) { const z = this.z[art], S = this.ABLAUF[art][z ? z.s : 'ruhe']; if (!S || !S[4]) return; if (S[4] === 'ruhe') delete this.z[art]; else this.z[art] = {s: S[4], t: Date.now()}; this.merke(); },
  zurueck(art) { if (art === '*') { if (Object.keys(this.z).length) { this.z = {}; this.merke(); } } else if (this.z[art]) { delete this.z[art]; this.merke(); } }, // '*': alle Uhren des Schiffs
  // zeit: die Zahl der Uhr. Mit Frist läuft sie rückwärts (was noch bleibt), sonst vorwärts (seit wann); in Ruhe ein Strich.
  // dazu: das Wort davor, „noch“ oder „seit“ (deutsch, die Ansicht übersetzt). von: die ganze Frist, wenn es eine gibt.
  mmss(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
  zeit(st) { return st.s === 'ruhe' ? '—' : this.mmss(st.rest !== null ? Math.ceil(st.rest) : st.lauf); },
  dazu(st) { return st.s === 'ruhe' ? '' : st.rest !== null ? 'noch' : 'seit'; },
  von(st) { return st.dauer ? this.mmss(st.dauer) : ''; },
  // kurz: ein Wort für das Anlagenschema: das erste Gerät, das nicht ruht, sonst „Bereit“
  kurz(g) { for (const a of g.arten) { const st = this.stand(a); if (st.s !== 'ruhe') return [GERAET.KURZ[a], st.wort, st.s]; } return ['', 'Aus', 'ruhe']; }
};
UHR.lade();

// ---------------------------------------------------------------- Warnungen zum Quantumantrieb
// Für beides hat das Spiel kein Signal: weder dafür, dass eine Snare den Sprung beendet, noch dafür, dass ein Dampener ihn sperrt.
// Erkennbar ist nur die Folge am eigenen Antrieb.
//   Abbruch: Der Sprung endet, obwohl laut letzter Meldung noch Zeit und Strecke offen waren. Die Ursache bleibt offen: Snare,
//     ein Hindernis oder der eigene Abbruch im Spiel sehen gleich aus. Hat der Spieler gerade von hier aus etwas geschaltet,
//     das den Sprung beendet, gilt es als eigener Abbruch und bleibt ohne Warnung.
//   NAV hängt: Der Flugmodus steht auf NAV und der Quantumantrieb ist an und frei (IDLE), der Modus wird aber weit länger nicht
//     bereit, als der Antrieb zum Spulen braucht. Oder der Spieler hat von hier aus NAV gewählt und der Modus hat sich nicht
//     geändert. Am echten Spiel ist das ungeprüft: Ob ein Dampener den Modus im Spulen hält, ist eine Annahme.
// Die Ansichten rufen neu() einmal je Datenpaket des Spiels (nicht für fortgerechnete Pakete) und zeigen, was hier steht.
const QWARN = {
  REST: 5, WEG: 50000, DAUER: 3000, // ab so viel offener Zeit (s) und Strecke (m) gilt das Ende als Abbruch; so lange steht der Banner (ms)
  r: null, ab: null, eigen: 0, navSeit: 0, wunsch: 0, nav: null,
  leer() { this.r = null; this.ab = null; this.navSeit = 0; this.wunsch = 0; this.nav = null; },
  // gesendet: die Ansicht schickt gerade diese Aktion ans Spiel. wirkte: das Spiel hat sie angenommen (modus: Flugmodus vorher).
  gesendet(name) { if (/qdrive|master_mode|^v_power_(toggle|set_off)$|^v_power_(toggle|set)_thrusters|eject|emergency_exit|flightready/.test(name)) this.eigen = performance.now() + 4000; },
  wirkte(name, modus) { if (name === 'v_master_mode_set_nav' || (name === 'v_master_mode_cycle' && /SCM$/.test(String(modus || '')))) this.wunsch = performance.now(); },
  // neu: ein Datenpaket auswerten. opt.ab und opt.nav schalten die beiden Warnungen (Optionen der Ansicht). Antwort: {ab, nav},
  // wahr in dem Paket, in dem die Warnung beginnt.
  neu(f, sd, opt) {
    const vs = f && f.vehicle && f.vehicle.state || null, q = vs && vs.quantumTravel || null, st = q ? String(q.state || '') : '', jetzt = performance.now(), aus = {ab: false, nav: false};
    if (/TRAVELING$/.test(st)) {
      // r: der laufende Sprung. t: letztes Paket im Sprung, tw: letztes Paket, das Zeit oder Strecke trug. Das Spiel nimmt die Restzeit
      // früh zurück, wenn ein Sprung vorzeitig endet (Schema: „clears early if the travel ends early“): Kommt ein Paket des Sprungs
      // ohne beide Werte, gelten die letzten noch vier Sekunden weiter.
      const cls = vs.className || '', zahl = v => typeof v === 'number' && isFinite(v) ? v : null, eta = zahl(q.etaSeconds), weg = zahl(q.remainingDistanceM), alt = this.r;
      if (eta === null && weg === null && alt && alt.cls === cls && jetzt - alt.tw < 4000) alt.t = jetzt;
      else this.r = {t: jetzt, tw: jetzt, eta, weg, ziel: q.destination ? String(q.destination.displayName || q.destination.id || '') : '', cls};
    }
    else if (this.r) {
      const r = this.r, still = (jetzt - r.t) / 1000, weiter = (jetzt - r.tw) / 1000; this.r = null;
      // offene Zeit und Strecke, fortgerechnet bis jetzt: Das Spiel schweigt in langen Sprüngen manchmal für Sekunden. Nach mehr
      // als zehn Sekunden Stille (Verbindung weg, Spiel im Menü) ist offen, wann und wie der Sprung endete: keine Warnung.
      const rest = r.eta === null ? null : r.eta - weiter, weg = r.weg === null ? null : r.eta > 0 ? r.weg * Math.max(0, rest) / r.eta : r.weg;
      if (vs && q && (vs.className || '') === r.cls && still <= 10 && jetzt > this.eigen && (!opt || opt.ab !== false) && (rest !== null ? rest >= this.REST && (weg === null || weg >= this.WEG) : weg !== null && weiter < 3 && weg >= 1e7)) {
        this.ab = {t: jetzt, rest, weg, ziel: r.ziel}; aus.ab = true; }
    }
    if (this.ab && jetzt - this.ab.t > this.DAUER) this.ab = null;
    const mm = vs && vs.masterMode, nav = !!mm && /NAVIGATION$/.test(String(mm.mode || '')), an = !opt || opt.nav !== false, vor = this.nav ? this.nav.art : '';
    if (nav && !mm.spooled && /IDLE$/.test(st)) { if (!this.navSeit) this.navSeit = jetzt; } else this.navSeit = 0; // ohne Antrieb (aus, nicht verbaut) spult nichts
    const grenze = Math.max(15, 2 * (sd && sd.qspool || 5) + 5) * 1000;
    if (this.wunsch && nav) this.wunsch = 0;
    if (!vs || !mm) { this.wunsch = 0; this.nav = null; }
    else if (an && this.navSeit && jetzt - this.navSeit > grenze) this.nav = {art: 'spult', seit: this.navSeit};
    else if (an && this.wunsch && jetzt - this.wunsch > 6000) { this.wunsch = 0; this.nav = {art: 'kein', bis: jetzt + 8000}; }
    else if (this.nav && (!an || (this.nav.art === 'spult' ? !this.navSeit : jetzt > this.nav.bis || nav))) this.nav = null;
    aus.nav = !!this.nav && this.nav.art !== vor;
    return aus;
  },
  // Texte des großen Banners: [Kopf, Zeile]. strecke bringt Meter in die Schreibweise der Ansicht.
  bannerText(strecke) { const a = this.ab; return ['Quantensprung abgebrochen', !a || !a.weg ? T('Mögliche Interdiction') : a.ziel ? Tf('Mögliche Interdiction. Noch {0} bis {1}', strecke(a.weg), a.ziel) : Tf('Mögliche Interdiction. Noch {0} bis zum Ziel', strecke(a.weg))]; },
  // Texte des dezenten Hinweises: [Kopf, Zeile] oder null. navKurz: derselbe Hinweis für schmale Listen.
  navKurz() { const n = this.nav; return !n ? '' : n.art === 'spult' ? 'NAV nicht bereit' : 'NAV ohne Wirkung'; },
  navText() { const n = this.nav; return !n ? null : n.art === 'spult' ? ['NAV-Modus nicht bereit', Tf('Der Antrieb spult seit {0} s. Mögliche Quantum-Sperre.', Math.round((performance.now() - n.seit) / 1000))] : ['NAV-Modus nicht erreicht', T('Der Wechsel blieb ohne Wirkung. Mögliche Quantum-Sperre.')]; }
};
// ---------------------------------------------------------------- Abwehrhinweis und Nachfrage nach der Landung
/* Abwehrhinweis bei Raketenwarnung: was zu tun ist, je nachdem, welche Gegenmaßnahmen an Bord sind. Eine Regel für alle
   Ansichten. stufe: 0 = keine Warnung, 1 = eine Rakete hat uns erfasst, 2 = Rakete im Anflug. cm = {d, n}: Bestand an Decoys
   und Noise, undefined, wo das Spiel ihn nicht meldet (es meldet ihn nur an einem Platz mit Waffensteuerung). Die Lenkart der
   Rakete meldet das Spiel nicht. Die Texte stehen deutsch da, die Ansicht übersetzt sie beim Zeigen. */
const ABWEHR = {
  // Bestand aus dem Waffenteil eines Datenpakets
  bestand(w) {
    let d, n;
    for (const c of (w && w.countermeasures) || []) { const t = String(c.type || '').replace(/^COUNTERMEASURE_TYPE_/, ''), a = Number(c.amount) || 0; if (t === 'DECOY') d = (d || 0) + a; else if (t === 'NOISE') n = (n || 0) + a; }
    return {d, n};
  },
  // Die Schritte als Liste
  rat(stufe, cm) {
    const A = [], hatD = cm.d > 0, hatN = cm.n > 0, bekannt = cm.d !== undefined || cm.n !== undefined;
    if (stufe === 0) {
      if (!bekannt) return ['Gegenmaßnahmen meldet das Spiel nur an einem Platz mit Waffensteuerung.'];
      A.push(hatN && hatD ? 'Bei einer Warnung: erst Noise, dann Decoys in kurzen Stößen.' : hatD ? 'Bei einer Warnung: Decoys in kurzen Stößen und ausweichen.' : hatN ? 'Bei einer Warnung: Noise setzen und ausweichen.' : 'Keine Gegenmaßnahmen an Bord. Bei einer Warnung bleibt nur Ausweichen.');
      if (cm.d !== undefined && cm.d < 8) A.push('Decoys gehen zur Neige. Nach der Landung aufmunitionieren.');
      return A;
    }
    if (!hatD && !hatN) A.push(bekannt ? 'Keine Gegenmaßnahmen mehr: ausweichen und Deckung suchen.' : 'Gegenmaßnahmen auswerfen, falls vorhanden.');
    if (hatN) A.push('Noise setzen. Es stört die Zielerfassung jeder Lenkart.');
    if (hatD) A.push('Decoys in kurzen Stößen auswerfen.');
    A.push('Quer zur Rakete drehen und boosten, nicht geradeaus fliehen.');
    return A;
  },
  // Dasselbe in einem Satz, für ein Banner
  kurz(stufe, cm) {
    const hatD = cm.d > 0, hatN = cm.n > 0, bekannt = cm.d !== undefined || cm.n !== undefined;
    if (!hatD && !hatN) return bekannt ? 'Keine Gegenmaßnahmen mehr: ausweichen und Deckung suchen.' : stufe === 2 ? 'Täuschkörper auswerfen und Kurs hart ändern.' : 'Täuschkörper bereithalten.';
    if (stufe !== 2) return 'Täuschkörper bereithalten.';
    return hatN && hatD ? 'Noise setzen, Decoys auswerfen, quer zur Rakete boosten.' : hatN ? 'Noise setzen und quer zur Rakete boosten.' : 'Decoys auswerfen und quer zur Rakete boosten.';
  }
};
/* Nachfrage „Gelandet. Wartung?“: Nach der Landung zeigt die Ansicht, was dem Schiff fehlt. Eine Regel für alle Ansichten.
   Ob ein Landeplatz Wartung anbietet, meldet das Spiel nicht. Waffenruhezonen (Stationen, Raumhäfen, Landezonen) sind die
   beste Näherung. wahl: 'zone' = nur dort, 'immer', 'aus'. Gefragt wird, wenn das Schiff seit zwei Sekunden steht, etwas
   fehlt, der Spieler nicht „Später“ gewählt hat und er Pilot ist (nicht als Schütze oder Besatzung; fehlt die Rolle, wird
   gefragt). Nach drei Sekunden in der Luft beginnt alles von vorn. Die Ansicht ruft neu() einmal je Datenpaket und zeigt nur
   an: Gewartet wird im Spiel. */
const WARTUNG = {
  seit: 0, luft: 0, weg: false,
  TEILE: [['pwr', () => LX('Energie', 'Power')], ['cool', () => 'Kühlung'], ['thr', () => 'Triebwerke'], ['wpn', () => 'Waffen'], ['shld', () => 'Schildgeneratoren'], ['qdrv', () => 'Quantum-Antrieb'], ['radr', () => 'Radar']],
  leer() { this.seit = 0; this.luft = 0; this.weg = false; },
  spaeter() { this.weg = true; },
  // Antwort: {gelandet, bedarf, zeigen}
  neu(f, sd, wahl) {
    const vs = f && f.vehicle && f.vehicle.state || null, fl = vs && vs.flight || null, ins = fl && fl.instruments || null, a = f && f.actor && f.actor.state || null, jetzt = performance.now();
    const gelandet = !!(fl && fl.state && fl.state.isLanded) && (Number(ins && ins.speed) || 0) < 2;
    if (gelandet) { if (!this.seit) this.seit = jetzt; this.luft = 0; }
    else { if (!this.luft) this.luft = jetzt; if (jetzt - this.luft > 3000) { this.seit = 0; this.weg = false; } }
    const bedarf = this.bedarf(vs, ins, f && f.weapons, sd), rolle = a && typeof a.crewRole === 'string' ? a.crewRole.replace(/^ACTOR_CREW_ROLE_/, '') : 'UNSPECIFIED';
    const hier = wahl === 'immer' || (wahl !== 'aus' && !!(a && a.location && a.location.armisticeZone));
    return {gelandet, bedarf, zeigen: hier && gelandet && jetzt - this.seit > 2000 && !this.weg && bedarf.length > 0 && (rolle === 'PILOT' || rolle === 'UNSPECIFIED')};
  },
  // Was dem Schiff fehlt: [Name, Wert, Stufe] mit Stufe 'r' (dringend), 'a' (auffällig) oder ''. sd: Werksdaten des Schiffs (cm = Täuschkörper ab Werk).
  bedarf(vs, ins, w, sd) {
    const aus = [], z = v => { if (v === undefined || v === null) return undefined; const n = Number(v); return Number.isFinite(n) ? n : undefined; }, pz = v => Math.round(Math.max(0, Math.min(1, v)) * 100) + ' %';
    if (!vs) return aus;
    const hp = z(vs.health); if (hp !== undefined && hp < 0.995) aus.push(['Rumpf', pz(hp), hp < 0.5 ? 'r' : 'a']);
    const h2 = z(ins && ins.hydrogenFuel); if (h2 !== undefined && h2 < 0.9) aus.push(['Wasserstoff', pz(h2), h2 < 0.2 ? 'r' : '']);
    const qf = z(ins && ins.quantumFuel); if (qf !== undefined && qf < 0.9) aus.push(['Quantum', pz(qf), qf < 0.15 ? 'r' : '']);
    const an = LEUCHTEN.meld(vs);
    if (an) { const schlecht = this.TEILE.filter(([k]) => /MINOR|MAJOR/.test(String(an[k] || ''))).map(([, name]) => name()); if (schlecht.length) aus.push(['Störungen', schlecht.join(', '), 'a']); }
    // Täuschkörper: unter dem Bestand ab Werk (falls bekannt), sonst unter fünf Stück
    const cc = ABWEHR.bestand(w), cap = (sd && sd.cm) || [0, 0], wenig = (v, c) => v !== undefined && v !== null && (c ? v < c : v < 5);
    if (wenig(cc.d, cap[0]) || wenig(cc.n, cap[1])) aus.push(['Täuschkörper', 'Decoy ' + (cc.d ?? '—') + ', Noise ' + (cc.n ?? '—'), cc.d === 0 || cc.n === 0 ? 'r' : 'a']);
    return aus;
  }
};
// Warnton zum abgebrochenen Sprung: drei fallende Doppeltöne. Ob Töne an sind, entscheidet die Ansicht.
// Solange die Seite nach dem Laden noch nie angetippt wurde, hält der Browser jeden Ton an. Dann wird die Tonausgabe erst geweckt;
// gelingt das nicht gleich, bleibt es still: Ein Warnton, der Minuten später beim ersten Tipp nachkäme, wäre falsch.
const ALARMTON = {
  ac: null,
  sprung() {
    try {
      const ac = this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(), t0 = performance.now();
      const spiel = () => { for (let i = 0; i < 3; i++) [[880, 0], [587, .16]].forEach(([hz, ab]) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .42 + ab;
        o.type = 'square'; o.frequency.value = hz; g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.0001, t + .15); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + .17); }); };
      if (ac.state === 'suspended') ac.resume().then(() => { if (performance.now() - t0 < 1500) spiel(); }, () => {}); else spiel();
    } catch (e) {}
  }
};
