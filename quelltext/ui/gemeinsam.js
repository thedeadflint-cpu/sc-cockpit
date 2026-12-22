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
// Das genauere Muster zuerst: mehr fester Text gewinnt (sonst griffe „GRÖSSE {0}“ vor „GRÖSSE {0#}, {1#} KÖPFE“).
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
  // go lädt die Startseite neu; das Programm liefert dort die Ansicht, die im Profil steht
  go() { const f = this.flush(); (f && f.then ? f : Promise.resolve()).then(() => { location.href = '/'; }); },
  select(n) { if (n === this.n) return; const f = this.flush(); (f && f.then ? f : Promise.resolve()).then(() => this.post({waehle: n})).then(() => { location.href = '/'; }).catch(() => {}); },
  rename(n, name) { return this.post({n, name}).then(j => { if (j && Array.isArray(j.namen)) SCC.namen = j.namen; }); },
  copy(von, nach) { return this.post({kopiere: [von, nach]}); },
  reset(n) { return this.post({leere: n}).then(() => { if (n === this.n) location.href = '/'; }); },
  setLang(s) { return fetch('/api/sprache', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({s})}).then(() => { location.reload(); }).catch(() => {}); },
  // reload holt den Stand des Programms; eine noch nicht gesendete Änderung von hier entfällt
  reload() { clearTimeout(this.timer); this.timer = 0; location.reload(); },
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
    if (m.neu && m.neu !== this.neu) this.hinweis(Tf('Version {0} ist da: im Menü unter Updates', m.neu));
    if (m.fehler && m.fehler !== this.fehler) this.hinweis(T(m.fehler), 1);
    this.neu = m.neu || ''; this.fehler = m.fehler || '';
  }
};
// Einstellungen aus Version 5.1 (im Browser gespeichert) einmalig in das noch leere Profil dieses Geräts holen
(function () {
  if (PROF.d.mfd || PROF.d.klassik || PROF.d.look) return;
  try {
    const g = k => { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; };
    const mfd = g('scc5'), cfg = g('scc_cfg'), vis = g('scc_vis'), cus = g('scc_cus'), look = localStorage.getItem('scc5look');
    if (!mfd && !cfg && !vis && !cus && !look) return;
    if (mfd) PROF.d.mfd = mfd;
    if (cfg || vis || cus) {
      PROF.d.klassik = {cfg: cfg || {}, vis: vis || {}, cus: cus || {}, lv: localStorage.getItem('scc_lv') || ''};
      for (const k of ['view', 'lock']) { const v = localStorage.getItem('scc_' + k); if (v) PROF.d.klassik[k] = v; }
    }
    if (look === 'klassik' || look === 'mfd') PROF.d.look = look;
    PROF.d.aus51 = true;
    PROF.save();
  } catch (e) {}
})();
addEventListener('pagehide', () => { PROF.flush(true); });
