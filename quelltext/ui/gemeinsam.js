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
// Warnung beim Einschalten des Netzmodus. Derselbe Text steht in den Optionen, in der Einrichtung beim ersten Start und auf der
// Seite „Tablet verbinden“ (dort im Programm: netzWarnung in web.go). Einschalten geht überall nur mit Bestätigung, und das
// Programm lehnt es ohne sie ab.
const NETZWARNUNG = 'Der Netzmodus überträgt unverschlüsselt. Im Heimnetz gehen die Anzeige, deine Tastendrücke und der Schlüssel im Klartext über das Netz. Wer im selben Netz mitlesen kann, kann den Schlüssel abfangen und das Cockpit dann selbst bedienen. Schalte ihn nur in einem Netz ein, dem du vertraust, nicht in einem Gäste- oder öffentlichen WLAN, und leite den Port nie ins Internet weiter.';
// Wie das Programm die Zugangsdaten ablegt (schutz.go, Feld „schutz“ in /api/info), in einem Satz. Für Optionen und Einrichtung.
function SCHUTZTEXT(s) {
  if (!s) return '';
  if (s.stand === 'offen') return T('Passphrase, Netzschlüssel und Discord-Zugang liegen im Klartext in den Einstellungen: Auf diesem System gibt es dafür keinen Schutz.');
  if (s.stand === 'frist') return T('Passphrase, Netzschlüssel und Discord-Zugang aus der bisherigen Version werden kurz nach dem Start verschlüsselt abgelegt.');
  return T(s.art === 'dpapi' ? 'Passphrase, Netzschlüssel und Discord-Zugang liegen verschlüsselt in den Einstellungen, gebunden an dein Windows-Konto.'
    : 'Passphrase, Netzschlüssel und Discord-Zugang liegen verschlüsselt in den Einstellungen, gebunden an dieses Gerät und dein Benutzerkonto.');
}
// Was hinter „Messprotokoll speichern“ steckt (Felder messen und messung in /api/info), in einem Satz
function MESSTEXT(i) {
  if (!i.messung) return T('Es gibt noch keine Aufzeichnung.');
  if (i.messen) return T('Die Aufzeichnung läuft.');
  return Tf('Ausgeschaltet. Letzte Aufzeichnung: {0}.', new Date(i.messung).toLocaleString(LOC, {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'}));
}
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
    if (st.phase === 'pruefen') return T('Herkunft des Pakets wird geprüft …');
    if (st.phase === 'neustart') return T('SC Cockpit startet neu …');
    const f = st.fehler ? T(st.fehler) + ' ' : '';
    if (st.neu) return f + Tf('Version {0} ist da, installiert ist {1}.', st.neu, SCC.v);
    return f || (st.geprueft ? Tf('Version {0} ist aktuell.', SCC.v) : Tf('Installiert ist Version {0}.', SCC.v));
  },
  // Meldung des Programms: neue Version gefunden, oder ein Update ist gescheitert. knopf: der Knopf „Update 5.x.y“ der Ansicht, oben
  // rechts (Typ-79-C malt sein Feld selbst). Er ist nur da, solange eine neue Version bereitliegt, und nur am PC. Ein Tipp öffnet die Optionen bei „Updates“.
  onMeldung(m, knopf) {
    if (!SCC.lokal || !m) return;
    if (knopf) this.knopf(knopf, m.neu);
    if (m.neu && m.neu !== this.neu) this.hinweis(Tf('Version {0} ist da: in den Optionen unter Updates', m.neu));
    if (m.fehler && m.fehler !== this.fehler) this.hinweis(T(m.fehler), 1);
    this.neu = m.neu || ''; this.fehler = m.fehler || '';
  },
  knopf(k, neu) {
    k.hidden = !neu;
    if (neu) { k.textContent = Tf('Update {0}', neu); k.title = Tf('Version {0} ist da, installiert ist {1}.', neu, SCC.v); }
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
// Seit 5.14.0 steht dabei, unter welchen Umständen gemessen wurde: wie lange die Seite sichtbar war und den Fokus hatte,
// wie groß Fenster und Bildschirm sind, und was die Ansicht über ihre Güte-Einstellungen sagt (MESS.lage, eine Funktion der
// Ansicht: wenige kurze Werte, das Programm lässt nur Zahlen, Ja/Nein und kurze Wörter durch).
// Seit 5.14.1 zählt als Hänger nur, was die Seite aufhielt, während sie durchgehend sichtbar war. Eine verdeckte Seite bremst
// der Browser, und nach einigen Minuten friert er sie ganz ein: Diese Zeit steht als geschlafen_s in der Meldung, auch wenn die
// Seite beim Aufwachen schon wieder sichtbar ist (weg merkt sich, dass sie seit dem vorigen Schritt verdeckt war).
const MESS = (() => {
  const H = {an: false, ansicht: '', lage: null};
  let timer = 0, soll = 0, seit = 0, z = {}, zt = 0, sicht = false, fokus = false, zs = 0, zf = 0, weg = false, schlaf = 0;
  const SCHLAF_AB = 2000; // ms: Gewöhnlich bremst der Browser eine verdeckte Seite auf einen Schritt je Sekunde, das zählt noch nicht als Schlaf
  const leer = () => { z = {pakete: 0, bilder: 0, haenger: 0, max_hang_ms: 0, max_bild_ms: 0, neu_verbunden: 0, fehler: ''}; };
  // Zeit im Vordergrund: Die Spanne seit dem letzten Aufruf zählt zu dem Zustand, der bis dahin galt. Erst danach gilt der neue.
  const stand = t => { const d = t - zt; zt = t; if (sicht) zs += d; if (fokus) zf += d; sicht = !document.hidden; fokus = sicht && document.hasFocus(); };
  const guete = () => { try { return H.lage ? H.lage() : null; } catch (e) { return null; } };
  const r1 = ms => Math.round(ms / 100) / 10;
  const tick = () => {
    const t = performance.now(), spaet = t - soll; soll = t + 250;
    if (!document.hidden && !weg) {
      if (spaet > 300) z.haenger++; // die Seite konnte so lange auf nichts reagieren
      if (spaet > z.max_hang_ms) z.max_hang_ms = Math.round(spaet);
    } else if (spaet > SCHLAF_AB) schlaf += spaet; // verdeckt, oder eben erst wieder sichtbar: Der Browser hielt die Seite an
    weg = document.hidden;
    stand(t);
    if (t - seit < 10000) return;
    const m = performance.memory, g = guete(), o = Object.assign({ansicht: H.ansicht, verdeckt: document.hidden, fokus, sek: r1(t - seit), sichtbar_s: r1(zs), fokus_s: r1(zf), geschlafen_s: r1(schlaf),
      breite: Math.round(innerWidth), hoehe: Math.round(innerHeight), dpr: Math.round((devicePixelRatio || 1) * 100) / 100, schirm_b: Math.round(screen.width), schirm_h: Math.round(screen.height),
      vollbild: !!document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches,
      speicher_mb: m ? Math.round(m.usedJSHeapSize / 1048576) : 0, knoten: document.getElementsByTagName('*').length}, z);
    if (g) o.guete = g;
    seit = t; zs = zf = schlaf = 0;
    leer();
    fetch('/api/messung', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(o)}).catch(() => {});
  };
  leer();
  // Beim Einschalten beginnen alle Zähler neu, auch die der Ansicht (darum der eine Aufruf von lage, dessen Ergebnis verfällt).
  H.schalte = an => { if (an === H.an) return; H.an = an; clearInterval(timer); if (an) { leer(); guete(); seit = performance.now(); soll = seit + 250; zt = seit; zs = zf = schlaf = 0; sicht = fokus = false; weg = document.hidden; stand(seit); timer = setInterval(tick, 250); } };
  H.paket = () => { z.pakete++; };
  H.bild = ms => { z.bilder++; if (ms > z.max_bild_ms) z.max_bild_ms = Math.round(ms * 10) / 10; };
  H.neu = () => { z.neu_verbunden++; };
  H.fehler = e => { console.error(e); if (!z.fehler) z.fehler = String(e && e.stack || e).slice(0, 300); };
  addEventListener('error', e => { if (!z.fehler) z.fehler = String(e.message || '').slice(0, 300); });
  const wechsel = () => { if (!H.an) return; if (document.hidden) weg = true; stand(performance.now()); };
  document.addEventListener('visibilitychange', wechsel); addEventListener('focus', wechsel); addEventListener('blur', wechsel);
  return H;
})();

// ---------------------------------------------------------------- Datenstrom vom Programm
// Konnte die Seite eine Weile nichts tun, warten viele alte Pakete. Gezeichnet wird dann nur das neueste.
// Eine verdeckte Seite rechnet und zeichnet nichts, mit einer Ausnahme (seit 5.21.2): Der Flugschreiber bekommt jedes Paket, sonst
// fehlte in der Aufzeichnung alles, was hinter dem Spielfenster geschah. Das geschieht gleich im Ereignis und ohne Zeitgeber, denn den
// lässt der Browser auf einer verdeckten Seite nur einmal je Sekunde laufen. Nur nach einer Pause von zwei Sekunden wartet es einen
// Zeitgeber ab: Dann liegen womöglich alte Pakete an, und zählen soll das neueste. Hält der Browser die Seite ganz an, bleibt eine Lücke.
// Damit er das möglichst nicht tut, hält die Seite dauernd eine Sperre (Web Lock, siehe wach): Edge lässt solche Seiten laut seiner
// Anleitung wach, Chrome nur, wenn die Sperre andere aufhält. Im Heimnetz ohne https gibt es keine Sperren, dann bleibt alles wie zuvor.
// on: s, a, g, e, u, d, f (Datenpaket), weg (Programm nicht erreichbar)
const STROM = (() => {
  let es = null, roh = null, wartet = false, fehl = 0, zuletzt = 0, neben = 0, schon = false, on = {}, url = '', offen = false; // neben: Zeit des letzten Pakets, das die verdeckte Seite ausgewertet hat. schon: roh ist dieses Paket
  const los = (k, d) => { try { on[k](d); } catch (e) { MESS.fehler(e); } }; // ein Fehler in einer Anzeige hält den Strom nicht an
  const zeichne = () => {
    wartet = false;
    if (roh === null) return;
    if (document.hidden) { nebenher(); return; } // nicht sichtbar: das Paket aufheben, nichts zeichnen
    const r = roh, t = performance.now(); roh = null;
    // Wird die Seite wieder sichtbar, zeichnet sie das aufgehobene Paket. Der Flugschreiber hat es schon, und es kann alt sein: Noch
    // einmal aufgezeichnet, stünde eine Lücke in der Liste, die es nicht gab (bis 5.21.2, nach dem Beenden des Spiels gesehen).
    const f = JSON.parse(r); if (schon && typeof FLUG === 'object') FLUG.kennt(f);
    los('f', f);
    MESS.bild(performance.now() - t);
  };
  const nebenher = () => { if (schon) return; neben = performance.now(); schon = true; if (typeof FLUG === 'object') try { FLUG.verdeckt(JSON.parse(roh)); } catch (e) { MESS.fehler(e); } };
  const wach = () => { try { navigator.locks.request('sc-cockpit-wach', {mode: 'shared'}, () => new Promise(() => {})).catch(() => {}); } catch (e) {} };
  const plane = () => { if (wartet) return; wartet = true; setTimeout(zeichne, 0); };
  function verbinde() {
    if (es) es.close();
    roh = null; zuletzt = performance.now();
    const q = es = new EventSource(url), da = f => e => { if (q !== es) return; zuletzt = performance.now(); f(e.data); };
    for (const k of ['s', 'a', 'g', 'e', 'u', 'd']) q.addEventListener(k, da(d => { if (k === 's') { fehl = 0; if (!offen) { offen = true; HD.meldung(true); INV.meldung(true); } } const m = JSON.parse(d); los(k, m); if (k === 's') PROF.onVersion(m.v); }));
    q.addEventListener('f', da(d => { MESS.paket(); roh = d; schon = false; if (document.hidden && !wartet && performance.now() - neben < 2000) nebenher(); else plane(); }));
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
    oeffne(u, h) { url = u; on = h; offen = false; wach(); verbinde(); },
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
// Seit 5.15.2 gilt eine zweite Regel: Die Raketenwarnung zählt nur, solange das Spiel sendet. Zehn Sekunden nach dem letzten
// Datenpaket weiß niemand mehr, ob die Rakete noch kommt, und die Leuchte gilt als unauffällig, bis das Spiel sich wieder meldet.
// Seit 5.21.2 gilt „radr“ nicht mehr als Zustand des eigenen Radars, sondern als „ein fremdes Radar hat uns erfasst“. Das Spiel
// selbst sagt dazu nur „Radar / sensors“. Für die neue Lesart sprechen eine Runde, in der die Leuchte immer wieder kam und am Schiff
// alles ging, und zwei andere Projekte, die sie unabhängig davon so gedeutet haben. Belegt ist sie erst, wenn das Messprotokoll
// einen Kampf mit den Leuchten zeigt (Zeile „leuchten“). Die Lampenreihen zeigen die Leuchte weiter, wie das Spiel sie meldet.
// Wo es um den Zustand des Schiffs geht (Schiffsbild, Anlagen, Wartung, Vorflugcheck, Flugschreiber), zählt sie nicht als Defekt.
// Seit 5.22.0 gilt der Anlauf: Schaltet das Schiff eine Anlage ein, geht ihre Leuchte im echten Spiel von „aus“ erst auf Rot und dann
// auf unauffällig, am Schild 4,9 bis 6,7 Sekunden lang, sonst meist einen Augenblick. Das ist kein Defekt. Solange gilt die Anlage
// weiter als „aus“. Rot zählt, wenn es ANLAUF lang steht oder wenn in den letzten SCHLAG ms ein Treffer oder Rumpfverlust lag. Wer
// „aus“ nicht gesehen hat (erstes Paket, anderes Schiff, Pause der Daten), lässt Rot sofort gelten. Gelb bleibt, wie es kommt.
const LEUCHTEN = {
  nach: 3000, bis: 0, schubRuht: false, t: 0, STILL: 10000,
  ANLAGEN: ['pwr', 'cool', 'thr', 'wpn', 'shld', 'qdrv'], ANLAUF: 15000, SCHLAG: 10000, PAUSE: 2000,
  aus: {}, an: {}, cls: '', hp: null, schlag: 0, // aus: Anlagen, deren Leuchte zuletzt „aus“ war. an: seit wann eine davon rot anläuft
  alt() { return this.t > 0 && performance.now() - this.t > this.STILL; }, // das letzte Datenpaket ist älter als zehn Sekunden
  neu(vs) { // einmal je Datenpaket
    const m = vs && vs.masterMode ? String(vs.masterMode.mode || '') : '', q = vs && vs.quantumTravel ? String(vs.quantumTravel.state || '') : '', jetzt = performance.now();
    this.anlauf(vs, jetzt); this.t = jetzt;
    const nav = /NAVIGATION$/.test(m) || /(ALIGNING|TRAVELING)$/.test(q);
    if (nav) this.bis = jetzt + this.nach; else if (!vs) this.bis = 0;
    this.schubRuht = nav || jetzt < this.bis;
  },
  anlauf(vs, jetzt) {
    const a = vs && vs.annunciators || {}, cls = vs ? String(vs.className || '') : '', hp = vs && Number.isFinite(vs.health) ? vs.health : null;
    if (cls !== this.cls) { this.cls = cls; this.hp = null; this.schlag = 0; this.aus = {}; this.an = {}; }
    else if (jetzt - this.t > this.PAUSE) { this.aus = {}; this.an = {}; }
    if (/MINOR|MAJOR/.test(String(a.hit || '')) || (hp !== null && this.hp !== null && hp < this.hp)) this.schlag = jetzt;
    this.hp = hp;
    const getroffen = this.schlag > 0 && jetzt - this.schlag < this.SCHLAG;
    for (const k of this.ANLAGEN) {
      const s = String(a[k] || '');
      if (/OFF$/.test(s)) { this.aus[k] = true; delete this.an[k]; }
      else if (/MAJOR/.test(s) && this.aus[k] && !getroffen) { if (this.an[k] === undefined) this.an[k] = jetzt; if (jetzt - this.an[k] >= this.ANLAUF) { delete this.aus[k]; delete this.an[k]; } }
      else if (s) { delete this.aus[k]; delete this.an[k]; }
    }
  },
  // Erfasst uns gerade ein fremdes Radar?
  erfasst(vs) { const a = this.meld(vs); return !!a && /MINOR|MAJOR/.test(String(a.radr || '')); },
  // Die Leuchten als Zustand der Anlagen: wie meld, nur sagt „radr“ dann allein, ob das Radar aus ist
  bau(vs) { const a = this.meld(vs); return a && /MINOR|MAJOR/.test(String(a.radr || '')) ? Object.assign({}, a, {radr: 'ANNUNCIATOR_STATE_NOMINAL'}) : a; },
  // Die Leuchten des Fahrzeugs für die Anzeige: wie gesendet, nur „thr“ ist unauffällig, solange die Triebwerksmeldungen ruhen
  // und „misl“, sobald das Spiel zehn Sekunden schweigt. Eine Anlage, die gerade rot anläuft, gilt noch als „aus“
  meld(vs) {
    const a = vs && vs.annunciators; if (!a) return null;
    const thr = this.schubRuht && /MINOR|MAJOR/.test(String(a.thr || '')), msl = /MINOR|MAJOR/.test(String(a.misl || '')) && this.alt();
    const an = {}; for (const k in this.an) if (/MAJOR/.test(String(a[k] || ''))) an[k] = 'ANNUNCIATOR_STATE_OFF';
    return thr || msl || Object.keys(an).length ? Object.assign({}, a, an, thr ? {thr: 'ANNUNCIATOR_STATE_NOMINAL'} : null, msl ? {misl: 'ANNUNCIATOR_STATE_NOMINAL'} : null) : a;
  }
};

// ---------------------------------------------------------------- Schaden am Schiffsbild
/* Was die Schiffsbilder aller Ansichten als Schaden zeigen (seit 5.14). Das Spiel meldet dazu dreierlei: den Rumpf als eine Zahl für
   das ganze Schiff (health), die Schildflächen (eine, zwei oder vier) und die Warnleuchten der Anlagen. Welches Teil des Rumpfs
   beschädigt ist, meldet es nicht, auch nicht die Richtung eines Treffers. Drei Stufen, in den Optionen jeder Ansicht gleich:
     aus      Das Schiffsbild bleibt neutral.
     anlagen  Nur, was das Spiel meldet: die sieben Anlagen in der Farbe ihrer Warnleuchte, der Rand in der Farbe des Rumpfs.
     voll     Dazu die Seite, auf der der Rumpf Schaden nahm. Das ist eine Schätzung, und so heißt sie in jeder Ansicht.
   Die Schätzung: Sinkt der Rumpf, zählt der Verlust zu den Schildflächen, die gerade fallen (mindestens 1 % in anderthalb Sekunden,
   gewichtet nach der Größe des Falls) oder leer sind (höchstens 2 %). Meldet das Spiel den Fall des Schilds erst kurz nach dem
   Rumpf, wartet der Verlust eine halbe Sekunde darauf. Gibt es keinen Hinweis (Schild unverändert, alle Flächen leer, Zusammenstoß)
   oder hat das Schiff nur eine Schildfläche, bleibt der Verlust ohne Seite: Dann zeigt ihn nur der Rand des ganzen Schiffs.
   Steigt der Rumpf wieder (Reparatur), schrumpfen alle Seiten im selben Verhältnis. Die Summe aller Seiten und des Rests ohne
   Seite ist immer der gemeldete Verlust des Rumpfs.
   Eine Seite steht für ihren Anteil am Rumpf (bei vier Flächen ein Viertel): Hat sie davon ein Zehntel verloren, gilt sie als
   Hinweis (orange), ab der Hälfte als Störung (rot). Am echten Spiel ist die Zuordnung ungeprüft. Sie kann danebenliegen, etwa
   wenn Geschosse den Schild durchschlagen, ohne ihn zu senken.
   Die Seiten gehören zu diesem Gerät und dieser Sitzung des Browsers (sessionStorage, je Fahrzeugklasse, höchstens acht): Sie
   überstehen das Neuladen der Seite und den Wechsel der Ansicht. In das Profil schreibt die Regel nichts, und in der Demo
   merkt sie sich nichts über das Neuladen hinaus (neu(vs, true)).
   Die Ansichten rufen neu() einmal je Datenpaket, nach LEUCHTEN.neu(), und zeichnen, was bild() zurückgibt. */
const SCHADEN = {
  STUFEN: [['aus', 'Aus'], ['anlagen', 'Nur Anlagen'], ['voll', 'Anlagen und Trefferseite']],
  ANLAGEN: ['radr', 'shld', 'pwr', 'cool', 'wpn', 'qdrv', 'thr'],
  STROM: {pwr: 'powerplants', cool: 'coolers', thr: 'engines', wpn: 'weapons', shld: 'shieldGenerators', radr: 'sensors'},
  SPANNE: 1500, WARTE: 500, FALL: 0.01, LEER: 0.02, HINWEIS: 0.1, ROT: 0.5,
  cls: '', hp: null, n: 0, d: {v: 0, h: 0, l: 0, r: 0, o: 0}, spur: [], offen: [], merk: new Map(), an: null,
  geladen: false, fluechtig: false, kennung: '', zuletzt: 0, // Sitzungsspeicher: schon gelesen, Demo, zuletzt geschriebener Stand und wann
  stufe(w) { return w === 'aus' || w === 'anlagen' ? w : 'voll'; },
  leer() { this.cls = ''; this.hp = null; this.n = 0; this.d = {v: 0, h: 0, l: 0, r: 0, o: 0}; this.spur.length = 0; this.offen.length = 0; this.merk.clear(); this.an = null; this.kennung = ''; this.zuletzt = 0; },
  lade() {
    try {
      const j = JSON.parse(sessionStorage.getItem('sccSchaden') || 'null'), gut = v => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 1;
      if (Array.isArray(j)) for (const e of j.slice(-8)) if (Array.isArray(e) && typeof e[0] === 'string' && e[0] && e[1] && gut(e[1].hp) && e[1].d && ['v', 'h', 'l', 'r', 'o'].every(k => gut(e[1].d[k])))
        this.merk.set(e[0], {hp: e[1].hp, d: {v: e[1].d.v, h: e[1].d.h, l: e[1].d.l, r: e[1].d.r, o: e[1].d.o}});
    } catch (e) {}
  },
  merke() {
    if (this.fluechtig) return;
    const m = new Map(this.merk); if (this.cls && this.hp !== null) { m.delete(this.cls); m.set(this.cls, {hp: this.hp, d: this.d}); }
    try { sessionStorage.setItem('sccSchaden', JSON.stringify([...m].slice(-8))); } catch (e) {}
  },
  // Die Anlagen, wie die Warnleuchten sie melden (LEUCHTEN.bau: Das Radar hat keine eigene Störungsmeldung): st 0 unauffällig, 1 Hinweis, 2 Störung; aus: abgeschaltet; blink: Die Leuchte blinkt.
  lies(vs) {
    if (!vs) return null;
    const a = LEUCHTEN.bau(vs), p = vs.power || null, aus = {};
    for (const k of this.ANLAGEN) {
      const s = a ? String(a[k] || '') : '', f = this.STROM[k];
      aus[k] = {st: /MAJOR/.test(s) ? 2 : /MINOR/.test(s) ? 1 : 0, aus: /_OFF$/.test(s) || !!(p && f && p[f] === false), blink: /FLASHING$/.test(s)};
    }
    return aus;
  },
  // Wer das Fahrzeug verlässt, findet seine Seiten beim Wiedereinsteigen vor (je Klasse, für diese Sitzung der Seite)
  ablegen() { if (this.cls && this.hp !== null) { this.merk.delete(this.cls); this.merk.set(this.cls, {hp: this.hp, d: Object.assign({}, this.d)}); if (this.merk.size > 8) this.merk.delete(this.merk.keys().next().value); this.merke(); } this.cls = ''; this.hp = null; this.spur.length = 0; this.offen.length = 0; },
  /* Gewichte der Flächen für einen Verlust, null ohne Hinweis. fl: Stand der Flächen, fall: ihr Fall in der Spanne. nurFall: nur
     fallende Flächen zählen (für Verluste, die auf den Schild warten). */
  gewichte(fl, fall, nurFall) {
    const n = fl.length; if (n < 2) return null;
    const top = Math.max(...fall), g = fl.map(() => 0); let sum = 0, lo = Infinity, hi = 0;
    if (top >= this.FALL) fall.forEach((f, i) => { if (f >= this.FALL) g[i] = f / top; });
    if (!nurFall) fl.forEach((v, i) => { if (v <= this.LEER && !g[i]) g[i] = top >= this.FALL ? .5 : 1; }); // eine leere Fläche zählt halb, solange eine andere gerade fällt
    for (const x of g) { sum += x; lo = Math.min(lo, x); hi = Math.max(hi, x); }
    if (!(sum > 0) || (lo > 0 && hi - lo < .15 * hi)) return null; // nichts, oder alle Flächen gleich: kein Hinweis auf eine Seite
    return g.map(x => x / sum);
  },
  verteile(m, g) { const D = this.d; 'vhlr'.slice(0, g.length).split('').forEach((k, i) => { D[k] += m * g[i]; }); },
  neu(vs, fluechtig) { // einmal je Datenpaket; fluechtig: Demo-Daten, sie kommen nicht in den Sitzungsspeicher
    const jetzt = performance.now(), zahl = v => typeof v === 'number' && isFinite(v);
    if (!this.geladen || !!fluechtig !== this.fluechtig) { if (this.geladen) this.leer(); this.geladen = true; this.fluechtig = !!fluechtig; if (!fluechtig) this.lade(); } // Wechsel zwischen Demo und Spiel: von vorn
    this.an = this.lies(vs);
    const hp = vs && zahl(vs.health) ? Math.max(0, Math.min(1, vs.health)) : null, cls = vs ? String(vs.className || '') : '';
    if (hp === null) { this.ablegen(); this.n = 0; return; } // kein Fahrzeug, oder das Spiel meldet für dieses keinen Rumpf
    const roh = vs.shields && Array.isArray(vs.shields.faces) ? vs.shields.faces : [], n = roh.length >= 4 ? 4 : roh.length >= 2 ? 2 : roh.length ? 1 : 0;
    const fl = roh.slice(0, n).map(v => zahl(+v) ? Math.max(0, Math.min(1, +v)) : 0), D0 = {v: 0, h: 0, l: 0, r: 0, o: 0};
    if (cls !== this.cls || this.hp === null) { // eingestiegen: Was sich seit dem Aussteigen am Rumpf getan hat, hat keine Seite
      this.ablegen(); const m = this.merk.get(cls);
      this.cls = cls; this.d = m ? Object.assign(D0, m.d) : D0; this.hp = m ? m.hp : 1;
      if (hp < this.hp) { this.d.o += this.hp - hp; this.hp = hp; }
    }
    this.n = n;
    const S = this.spur, D = this.d; S.push([jetzt, fl]); while (S.length > 1 && jetzt - S[0][0] > this.SPANNE) S.shift();
    const fall = fl.map((v, i) => { let m = v; for (const e of S) if (e[1].length === n && e[1][i] > m) m = e[1][i]; return m - v; });
    const diff = this.hp - hp;
    if (diff < -1e-6) { const k = this.hp < 1 ? (1 - hp) / (1 - this.hp) : 0; for (const s in D) D[s] *= k; this.offen.length = 0; } // repariert
    else if (diff > 1e-6) { const g = this.gewichte(fl, fall, false); if (g) this.verteile(diff, g); else { D.o += diff; if (n > 1) this.offen.push([jetzt, diff]); } }
    if (this.offen.length) { // Verluste, die auf den Schild warten
      const g = this.gewichte(fl, fall, true);
      for (let i = this.offen.length - 1; i >= 0; i--) {
        if (g) { const m = Math.min(this.offen[i][1], D.o); D.o -= m; this.verteile(m, g); this.offen.splice(i, 1); }
        else if (jetzt - this.offen[i][0] > this.WARTE) this.offen.splice(i, 1);
      }
    }
    this.hp = hp;
    let sum = 0; for (const s in D) sum += D[s];
    if (sum > 1e-9) { const k = (1 - hp) / sum; for (const s in D) D[s] *= k; } else { for (const s in D) D[s] = 0; D.o = 1 - hp; }
    // Sitzungsspeicher: nur, wenn sich etwas getan hat, und höchstens einmal je Sekunde (unter Dauerfeuer ändert sich der Rumpf mit jedem Paket)
    const kennung = cls + '|' + hp.toFixed(4) + '|' + D.v.toFixed(4) + D.h.toFixed(4) + D.l.toFixed(4) + D.r.toFixed(4);
    if (kennung !== this.kennung && (!this.zuletzt || jetzt - this.zuletzt >= 1000)) { this.kennung = kennung; this.zuletzt = jetzt; this.merke(); }
  },
  /* Was das Schiffsbild zeigt, null in der Stufe „aus“ und ohne Fahrzeug. an: die Anlagen (lies). rumpf: Zustand des Rumpfs 0 bis 1
     oder null. seiten: nur in der Stufe „voll“ und ab zwei Schildflächen, je Seite {k: v, h, l oder r; w: verlorener Anteil dieser
     Seite 0 bis 1; st: 0, 1 Hinweis, 2 Störung}. ohne: Verlust ohne Seite als Anteil des ganzen Rumpfs. kenn: ändert sich genau
     dann, wenn das Bild neu gezeichnet werden muss. */
  bild(stufe) {
    const s = this.stufe(stufe); if (s === 'aus' || !this.an) return null;
    const n = this.hp !== null && this.n > 1 ? this.n : 0, D = this.d, seiten = []; let kenn = s + n, da = false;
    if (s === 'voll' && n) for (const k of n === 4 ? 'vhlr' : 'vh') { const w = Math.min(1, D[k] * n), st = w >= this.ROT ? 2 : w >= this.HINWEIS ? 1 : 0; seiten.push({k, w, st}); kenn += st; if (st) da = true; }
    for (const k of this.ANLAGEN) { const a = this.an[k]; kenn += '' + a.st + (a.aus ? 'a' : '') + (a.blink ? 'b' : ''); }
    return {voll: s === 'voll', an: this.an, rumpf: this.hp, n, seiten, da, ohne: this.hp === null ? 0 : n === 4 ? D.o : n === 2 ? D.o + D.l + D.r : 1 - this.hp, kenn};
  }
};

// ---------------------------------------------------------------- Testfunktion: reduzierte Kampfansicht
/* Reduzierte Kampfansicht mit einstellbaren Warnschwellen (seit 5.17.0, eine Testfunktion; seit 5.19.0 ab Werk an). Eingeschaltet
   zeigen „Kampf“ und „Turret“ in jeder Ansicht wenige große Werte: das Schiff mit seinen Schildflächen groß in der Mitte, daneben
   Rumpf, Schild, Waffen, Flugmodus, Täuschkörper und Boost, den Raketenwarner klein daneben. Hier steht, was für alle Ansichten
   gleich ist: der Schalter, die Warnschwellen und die Veränderung des Rumpfs. Schalter und Schwellen gehören zum Profil
   (PROF.d.gefecht) und gelten damit in allen Ansichten dieses Profils.
   Ab Werk an (Basti, 29.12.2026): Die reduzierte Fassung gilt, solange im Profil nicht ausdrücklich „aus“ steht (an: 0). Das
   schreibt nur der Schalter in den Optionen, und nur dort kommt man zur gewohnten Fassung zurück. Ein Profil, das den Schalter
   nie berührt hat, zeigt damit seit 5.19.0 die reduzierte Fassung. Wer ihn in 5.17 oder 5.18 ein- und wieder ausgeschaltet
   hat, behält die gewohnte: Bei ihm steht „aus“ im Profil.
   Eine Schwelle hat zwei Grenzen: Ab „gelb“ (Wert gleich oder darunter) steht der Wert in der Farbe der Hinweise, ab „rot“ in
   der Farbe der Störungen. Rot liegt nie über Gelb. Die Schwellen färben nur die reduzierte Kampfansicht: Alle anderen Fenster
   behalten ihre festen Grenzen.
   Ob Waffen bereit sind, färbt keine Schwelle. Wie das Spiel „bereit“ bei Hitze oder leerem Kondensator meldet, ist am echten
   Spiel noch nicht beobachtet, und den gelben Hinweis der Waffen schaltet es selbst bei bereiten Waffen (siehe LEUCHTEN).
   Die Ansichten rufen neu() einmal je Datenpaket und fragen beim Zeichnen stufe() und rumpfGang().
   Geprüft wird die Regel ohne Browser mit pruefwerkzeug/gefecht/gefecht.cjs, der Weg vom Spiel bis ins Bild mit gefecht/ansichten.py. */
const GEFECHT = {
  // Kennung, Name, Einheit, gelb ab, rot ab (Vorgabe), größte Eingabe
  SCHWELLEN: [['schild', 'Schild je Seite', '%', 40, 15, 100], ['rumpf', 'Rumpf', '%', 80, 40, 100], ['decoy', 'Decoys', '', 12, 5, 999], ['noise', 'Noise', '', 2, 0, 999], ['boost', 'Boost', '%', 35, 15, 100]],
  SPANNE: 10000, // Veränderung des Rumpfs: über die letzten zehn Sekunden
  spur: [], cls: '',
  d() { const d = PROF.d.gefecht; return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; },
  an() { return this.d().an !== 0; },
  schalte(an) { PROF.d.gefecht = Object.assign({}, this.d(), {an: an ? 1 : 0}); PROF.save(); },
  // Die zwei Grenzen einer Schwelle: [gelb ab, rot ab]. Fehlt eine im Profil oder ist sie unsinnig, gilt die Vorgabe.
  schwelle(k) {
    const v = this.SCHWELLEN.find(q => q[0] === k); if (!v) return [-1, -1];
    const s = this.d().s, e = s && Array.isArray(s[k]) ? s[k] : [], gut = (x, sonst) => typeof x === 'number' && isFinite(x) && x >= 0 && x <= v[5] ? Math.round(x) : sonst;
    const gelb = gut(e[0], v[3]); return [gelb, Math.min(gut(e[1], v[4]), gelb)];
  },
  // Eine Grenze setzen (i: 0 gelb, 1 rot). Die andere rückt mit, damit Rot nie über Gelb liegt. Eine leere oder unlesbare Eingabe ändert nichts.
  setze(k, i, wert) {
    const v = this.SCHWELLEN.find(q => q[0] === k), n = typeof wert === 'number' || typeof wert === 'string' ? Math.round(+wert) : NaN;
    if (!v || (i !== 0 && i !== 1) || String(wert).trim() === '' || !isFinite(n)) return;
    const d = this.d(), sw = this.schwelle(k); sw[i] = Math.max(0, Math.min(v[5], n));
    if (sw[1] > sw[0]) sw[1 - i] = sw[i];
    PROF.d.gefecht = Object.assign({}, d, {s: Object.assign({}, d.s, {[k]: sw})}); PROF.save();
  },
  // Alle Schwellen zurück auf die Vorgabe
  zurueck() { const d = Object.assign({}, this.d()); delete d.s; PROF.d.gefecht = d; PROF.save(); },
  istVorgabe() { return this.SCHWELLEN.every(v => { const s = this.schwelle(v[0]); return s[0] === v[3] && s[1] === v[4]; }); },
  // Stufe eines Werts: 0 unauffällig, 1 gelb, 2 rot. Was das Spiel nicht meldet, bleibt unauffällig. Verglichen wird die ganze Zahl,
  // die auch auf dem Schirm steht: Zeigt die Anzeige „15“, gilt die Grenze 15 als erreicht.
  stufe(k, v) { if (typeof v !== 'number' || !isFinite(v)) return 0; const s = this.schwelle(k), r = Math.round(v); return r <= s[1] ? 2 : r <= s[0] ? 1 : 0; },
  // Einmal je Datenpaket, mit dem Zustand des Fahrzeugs: merkt sich den Rumpf der letzten zehn Sekunden
  neu(vs) {
    const hp = vs && typeof vs.health === 'number' && isFinite(vs.health) ? Math.max(0, Math.min(1, vs.health)) * 100 : null, cls = vs ? String(vs.className || '') : '', jetzt = performance.now(), S = this.spur;
    if (hp === null || cls !== this.cls) { S.length = 0; this.cls = cls; if (hp === null) return; }
    S.push([jetzt, hp]); while (S.length > 1 && jetzt - S[0][0] > this.SPANNE) S.shift();
  },
  // Veränderung des Rumpfs in ganzen Prozentpunkten über die letzten zehn Sekunden (negativ: Verlust). null ohne Fahrzeug.
  // In den Prüfwerkzeugen (window.PROBE) steht sie fest, auf PROBE.gang oder auf null Punkten: Sie hängt an der echten Uhr,
  // und jedes Bild dort soll wiederholbar bleiben.
  rumpfGang() {
    const S = this.spur; if (!S.length) return null;
    const probe = typeof window === 'object' && window ? window.PROBE : null;
    return probe ? Math.round(+probe.gang || 0) : Math.round(S[S.length - 1][1] - S[0][1]);
  }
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

// ---------------------------------------------------------------- Reisen zwischen Sternsystemen
/* Flug durch den Sprungtunnel und Wechsel des Sternsystems (seit 5.23.0). Eine Regel für alle Ansichten und den Flugschreiber.
   Das System nennt das Spiel: Es ist der erste Eintrag der Ortsangabe (location.hierarchy). Für den Tunnel gibt es kein Feld, und
   quantumTravel bleibt darin auf IDLE. Er ist nur an den Folgen zu erkennen, so beschrieben von anderen Werkzeugen, die es am
   echten Spiel gemessen haben (hier noch ungeprüft): Beim Einflug springt die G-Last auf rund 204, danach steht das Tempo
   unverändert, der Quantentreibstoff sinkt stetig, und nach rund 92 Sekunden ist man drüben. Das neue System steht schon ein paar
   Sekunden vor dem Austritt da oder erst mit ihm. Scheitert der Durchflug, fällt man früher hinaus und bleibt im alten System.
     Einflug: die G-Spitze und danach stehendes Tempo mit sinkendem Treibstoff. Fehlt die Spitze (die Ansicht bekommt nur jedes
       zweite Paket, oder die Seite ging erst im Tunnel auf), zählt das stehende Tempo allein, wenn der Treibstoff deutlich sinkt.
     Austritt: Das Tempo ändert sich wieder, und der Treibstoff sinkt nicht mehr. Steht das neue System dann fest, ist das die
       Ankunft. Sonst wird WARTE lang darauf gewartet, danach gilt der Durchflug als gescheitert.
     Ohne erkannten Tunnel zählt der Wechsel des Systems allein, dann ohne Dauer.
   Kein Wechsel: eine leere Ortsangabe, ein Eintrag, der kein System nennt, ein Wechsel nach dem Tod, nach dem Hauptmenü oder nach
   einer langen Pause der Daten. Dann gilt das neue System einfach.
   neu(f): einmal je Datenpaket, vor QWARN und FLUG, die hier nachsehen. Antwort: null oder das Ereignis dieses Pakets als
   {art, von, nach, dauer, alter} mit art 'ein' (Einflug), 'an' (Ankunft) oder 'ab' (gescheitert), dauer in s oder null, alter in
   ms: so lange ist es her. zahl und letzt merken es für den Flugschreiber.
   g(wert) und spitze(wert): G-Last ohne die Werte aus dem Tunnel, die keine Belastung des Piloten sind. */
const REISE = {
  STOSS: 150, DURCHFLUG: 92, WARTE: 15000, LANG: 180000, PAUSE: 30000, NACH_TOD: 120000, // STOSS in G: höchster echter Wert in Bastis Aufnahmen war 66
  dauer: 92, t: 0, sys: null, sk: null, stumm: false, tot: 0, kand: null, starr: null, tunnel: null, offen: null, cls: '', gMax: null, zahl: 0, letzt: null,
  leer() { this.dauer = this.DURCHFLUG; this.t = 0; this.sys = this.sk = this.kand = this.starr = this.tunnel = this.offen = null; this.stumm = false; this.tot = 0; this.cls = ''; this.gMax = null; },
  // Der erste Eintrag der Ortsangabe als System {k: Vergleichswert, name} oder null. „Nyx System“, „Nyx-System“ und „Nyx“ sind dasselbe.
  system(f) {
    const h = f && f.actor && f.actor.state && f.actor.state.location && f.actor.state.location.hierarchy, x = Array.isArray(h) ? h[0] : null;
    if (!x) return null;
    const id = String(x.id || ''), n = String(x.displayName || x.id || '').trim();
    if (!/system$/i.test(id) && !/system$/i.test(n) && !/^(stanton|pyro|nyx)$/i.test(n)) return null;
    const name = n.replace(/[\s_-]*system$/i, '').trim().slice(0, 40); if (!name) return null;
    return {k: name.toLowerCase(), name};
  },
  // Wohin das Sprungtor führt, an dem man gerade ist: „Pyro Gateway“ nennt das Ziel im Namen. Leer, wenn kein Tor im Ort steht.
  tor(f) {
    const h = f.actor && f.actor.state && f.actor.state.location && f.actor.state.location.hierarchy;
    for (const x of Array.isArray(h) ? h.slice(1).reverse() : []) { const m = /^(.{2,40}?)[\s-]+Gateway\b/i.exec(String(x && x.displayName || '')); if (m) return m[1]; }
    return '';
  },
  neu(f) {
    const sp = String(f && f.game && f.game.state || '');
    if (/LOADING$/.test(sp)) return null;
    if (!f || /FRONT_END$/.test(sp) || /^EA_/.test(String(f.game && f.game.gameMode || ''))) { this.leer(); return null; }
    const jetzt = performance.now(), zahl = v => typeof v === 'number' && isFinite(v) ? v : null, vs = f.vehicle && f.vehicle.state || null, ins = vs && vs.flight && vs.flight.instruments || null;
    const cls = vs ? String(vs.className || vs.name || '?') : '', v = ins ? zahl(ins.speed) : null, g = ins && ins.gMeter ? zahl(ins.gMeter.current) : null, qf = ins ? zahl(ins.quantumFuel) : null;
    const sprung = /(TRAVELING|ALIGNING)$/.test(String(vs && vs.quantumTravel && vs.quantumTravel.state || '')), ges = f.actor && f.actor.vitals && f.actor.vitals.health ? zahl(f.actor.vitals.health.current) : null;
    const pause = this.t ? jetzt - this.t : 0; this.t = jetzt;
    if (pause > this.PAUSE) { this.tunnel = this.kand = this.offen = this.starr = this.sk = null; this.stumm = true; }
    if (ges !== null && ges <= 0) { this.tot = jetzt; this.tunnel = this.kand = this.offen = null; }
    // Ein anderes Fahrzeug beginnt neu. Nur aufgestanden (keine Schiffsdaten) heißt: Der Tunnel geht weiter.
    if (cls && cls !== this.cls) { if (this.cls) this.tunnel = this.kand = this.offen = null; this.starr = null; this.gMax = null; this.cls = cls; }
    // Das System, erst wenn es eine Sekunde lang gemeldet wird
    const s = this.system(f); let wechsel = null;
    if (s) {
      if (!this.sys || this.stumm) { this.sys = s; this.sk = null; this.stumm = false; }
      else if (s.k === this.sys.k) this.sk = null;
      else if (!this.sk || this.sk.s.k !== s.k) this.sk = {s, t: jetzt};
      else if (jetzt - this.sk.t >= 1000) { if (!this.tot || jetzt - this.tot > this.NACH_TOD) wechsel = {von: this.sys.name, nach: s.name, t: this.sk.t}; this.sys = s; this.sk = null; }
    }
    // Seit wann das Tempo unverändert steht. sauber: Der Anfang davon war zu sehen.
    if (v === null || sprung) this.starr = null;
    else if (!this.starr || Math.abs(v - this.starr.v) > 0.01) this.starr = {v, t: jetzt, n: 1, qf, sauber: !!this.starr && pause < 1000};
    else this.starr.n++;
    const S = this.starr, steht = S ? jetzt - S.t : 0;
    if (!this.tunnel) {
      if (!this.kand && !sprung && g !== null && Math.abs(g) > this.STOSS) this.kand = {t: jetzt, qf};
      const K = this.kand; let ab = null, genau = true;
      if (K) {
        const weg = K.qf !== null && qf !== null ? K.qf - qf : 0;
        if (sprung || !cls || jetzt - K.t > 10000) this.kand = null;
        else if ((steht >= 1200 && jetzt - K.t >= 1500 && weg >= 0.001) || (steht >= 3000 && v > 50 && Math.abs(g) >= 10)) ab = K.t;
      }
      else if (S && v > 5 && steht >= 3000 && S.qf !== null && qf !== null && S.qf - qf >= 0.005) { ab = S.t; genau = S.sauber; }
      if (ab !== null) {
        this.tunnel = {t: ab, genau, v, qf, sinkt: qf === null ? 0 : jetzt, frei: 0, leicht: 0, von: wechsel ? wechsel.von : this.sys ? this.sys.name : '', nach: '', nachT: 0, ziel: this.tor(f)};
        if (this.tunnel.ziel.toLowerCase() === this.tunnel.von.toLowerCase()) this.tunnel.ziel = ''; // das Tor auf der anderen Seite
        this.kand = this.offen = null; return this.melde('ein', this.tunnel.von, '', null, jetzt - ab);
      }
    }
    const T = this.tunnel;
    if (T) {
      if (wechsel) { T.nach = wechsel.nach; T.nachT = jetzt; if (!T.von) T.von = wechsel.von; }
      let ende = 0;
      if (cls) {
        if (qf !== null && qf < T.qf - 1e-6) { T.qf = qf; T.sinkt = jetzt; }
        if (v !== null && Math.abs(v - T.v) > 1) { if (!T.frei) T.frei = jetzt; } else T.frei = 0;
        if (g !== null && Math.abs(g) < 3) { if (!T.leicht) T.leicht = jetzt; } else T.leicht = 0;
        if (sprung) ende = jetzt; else if (jetzt - T.sinkt >= 2000) { if (T.frei && jetzt - T.frei >= 1000) ende = T.frei; else if (T.leicht && jetzt - T.leicht >= 5000) ende = T.leicht; }
      }
      if (ende) {
        const d = T.genau ? (ende - T.t) / 1000 : null; this.tunnel = null;
        if (T.nach) return this.melde('an', T.von, T.nach, d, jetzt - ende);
        this.offen = {t: ende, von: T.von, dauer: d};
      }
      // Der Austritt war nicht zu sehen (aufgestanden, keine Schiffsdaten): Dann zählt das neue System, ohne Dauer
      else if (T.nach && (!cls || jetzt - T.nachT > 30000)) { this.tunnel = null; return this.melde('an', T.von, T.nach, null, jetzt - T.nachT); }
      else if (!T.nach && jetzt - T.t > this.LANG) this.tunnel = null;
      return null;
    }
    const O = this.offen;
    if (wechsel) { this.offen = null; return this.melde('an', O && O.von || wechsel.von, wechsel.nach, O ? O.dauer : null, jetzt - (O ? O.t : wechsel.t)); }
    if (O && jetzt - O.t > this.WARTE && !this.sk) { this.offen = null; if (s && O.von) return this.melde('ab', O.von, '', O.dauer, jetzt - O.t); }
    const w = this.g(g); if (w !== null && (this.gMax === null || Math.abs(w) > this.gMax)) this.gMax = Math.abs(w);
    return null;
  },
  melde(art, von, nach, dauer, alter) { this.zahl++; return this.letzt = {art, von, nach, dauer, alter}; },
  g(w) { return w === null || w === undefined || this.tunnel || this.kand || Math.abs(w) > this.STOSS || (Math.abs(w) > 20 && this.starr && this.starr.n > 1) ? null : w; },
  spitze(max) { return max === null || max === undefined || max <= this.STOSS ? max : this.gMax; }, // der Spitzenwert des Spiels behält die 204 G, dann gilt der eigene
  // Restzeit in s, geschätzt nach der gemessenen Dauer eines Durchflugs. null: unbekannt, weil der Einflug nicht zu sehen war.
  rest() { const T = this.tunnel; return T && T.genau ? Math.max(0, this.dauer - (performance.now() - T.t) / 1000) : null; },
  rund() { const r = this.rest(); return r === null ? null : Math.ceil(r / 5) * 5; }, // auf fünf Sekunden, mehr gibt die Schätzung nicht her
  anteil() { const r = this.rest(); return r === null ? null : 1 - r / this.dauer; },
  restText() { const r = this.rund(); return r === null ? T('Dauer unbekannt') : r > 0 ? Tf('Austritt in etwa {0} s', r) : T('Austritt steht bevor'); },
  zeit(s) { const n = Math.round(s); return n < 60 ? n + ' s' : Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0') + ' min'; },
  weg(e) { return e.von ? e.von + ' → ' + e.nach : e.nach; },
  // Kopf und Zeile des Hinweises zu einem Ereignis, fertig übersetzt
  text(e) {
    if (e.art === 'ein') return [T('Im Sprungtunnel'), this.restText()];
    if (e.art === 'ab') return [T('Durchflug gescheitert'), Tf('Weiter im System {0}', e.von)];
    return [this.weg(e), e.dauer === null ? T('Sternsystem gewechselt') : Tf('Sternsystem gewechselt, {0} im Sprungtunnel', this.zeit(e.dauer))];
  },
  /* Vorführen in der Demo: macht aus einem Demo-Paket eines aus dem Flug von Nyx nach Pyro. s: Sekunden seit Beginn. Der Tunnel ist auf
     DEMO Sekunden gekürzt. Falsch, sobald die Vorführung vorbei ist. */
  DEMO: 24,
  demo(f, s) {
    const A = 3, B = A + this.DEMO; if (s < 0 || s > B + 14) return false;
    const drin = s >= A && s < B, da = s >= B - 5, vs = f.vehicle && f.vehicle.state, ins = vs && vs.flight.instruments;
    this.dauer = this.DEMO;
    f.actor.state.location = {hierarchy: da ? [{id: 'PyroSystem', displayName: 'Pyro System'}, {id: 'NyxGateway', displayName: 'Nyx Gateway'}] : [{id: 'NyxSystem', displayName: 'Nyx System'}, {id: 'PyroGateway', displayName: 'Pyro Gateway'}], armisticeZone: false};
    if (!ins) return true;
    ins.speed = drin ? 312.5 : s < A ? 290 + 7 * s : 180 + 12 * Math.sin(s); ins.quantumFuel = 0.64 - 0.0028 * Math.max(0, Math.min(s, B) - A);
    ins.gMeter = {current: !drin ? 1.1 + 0.3 * Math.sin(s) : s < A + 0.6 ? 203.9 : 24 + 19 * Math.exp((A - s) / 8), max: s < A ? 6.8 : 203.9}; delete ins.altitude; ins.radarAltitude = 0; ins.verticalSpeedIndicator = 0;
    vs.masterMode = {mode: 'VEHICLE_MASTER_MODE_NAVIGATION', spooled: true}; vs.quantumTravel = {state: 'QUANTUM_TRAVEL_STATE_IDLE', spoolRatio: 1, calibrationRatio: 0};
    return true;
  }
};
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
  r: null, ab: null, abZahl: 0, eigen: 0, navSeit: 0, wunsch: 0, nav: null, // abZahl zählt jeden erkannten Abbruch, auch bei abgeschalteter Warnung (für den Flugschreiber)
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
      if (vs && q && (vs.className || '') === r.cls && still <= 10 && jetzt > this.eigen && (rest !== null ? rest >= this.REST && (weg === null || weg >= this.WEG) : weg !== null && weiter < 3 && weg >= 1e7)) {
        this.abZahl++;
        if (!opt || opt.ab !== false) { this.ab = {t: jetzt, rest, weg, ziel: r.ziel}; aus.ab = true; } }
    }
    if (this.ab && jetzt - this.ab.t > this.DAUER) this.ab = null;
    const mm = vs && vs.masterMode, nav = !!mm && /NAVIGATION$/.test(String(mm.mode || '')), an = !opt || opt.nav !== false, vor = this.nav ? this.nav.art : '';
    if (nav && !mm.spooled && /IDLE$/.test(st) && !(typeof REISE === 'object' && REISE.tunnel)) { if (!this.navSeit) this.navSeit = jetzt; } else this.navSeit = 0; // ohne Antrieb (aus, nicht verbaut) spult nichts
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
    // Nur aufgeschaltet (Stufe 1): bereithalten statt auswerfen, damit kein Täuschkörper verschwendet wird (seit 5.15.2; vorher dieselben Schritte wie im Anflug)
    if (stufe === 1) {
      A.push(hatD || hatN ? 'Noch keine Rakete im Anflug: Täuschkörper bereithalten.' : bekannt ? 'Keine Gegenmaßnahmen mehr: ausweichen und Deckung suchen.' : 'Täuschkörper bereithalten.');
      if (hatD || hatN || !bekannt) A.push('Auf Ausweichen vorbereiten.');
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
/* Entwarnung nach einer Störung (seit 5.22.0): Hat eine Ansicht eine rote Störung an einer Anlage gemeldet und ist sie vorbei, sagt
   sie auch das. Eine Regel für alle Ansichten, abschaltbar in den Optionen unter „Hinweise“.
   - melde(k): Die Ansicht hat die Störung der Anlage k gerade gemeldet. Nur darauf folgt eine Entwarnung.
   - neu(vs): einmal je Datenpaket, nach LEUCHTEN.neu(). Antwort: die Anlagen, für die jetzt Entwarnung gilt, je {k, gelb}. gelb: Die
     Leuchte steht noch auf Hinweis. Die Waffen meldet das Spiel auch bei bereiten Waffen gelb, darum zählt das Ende der Störung.
   Vorbei ist eine Störung, wenn die Leuchte HALT lang nicht mehr rot ist und die Anlage läuft. Abgeschaltet heißt nicht behoben: Dann
   wartet die Entwarnung, bis sie wieder läuft. Dasselbe gilt für die Triebwerke, solange ihre Meldungen ruhen (LEUCHTEN.schubRuht), und
   nach einer Pause der Daten zählt die Zeit von vorn. Kommt eine Störung binnen RUECKFALL nach der Entwarnung wieder, muss die Anlage
   danach LANG ruhig bleiben: Eine flackernde Leuchte meldet so nicht im Wechsel. Anlagen, die fast zugleich wieder laufen, kommen
   zusammen. Aussteigen und ein anderes Schiff löschen alles. */
const ENTWARNUNG = {
  HALT: 3000, LANG: 20000, RUECKFALL: 60000, PAUSE: 2000, ZUGLEICH: 1000,
  offen: new Map(), ruhig: {}, cls: '', t: 0,
  leer() { this.offen.clear(); this.ruhig = {}; this.cls = ''; this.t = 0; },
  melde(k) { const jetzt = performance.now(), o = this.offen.get(k); if (o) o.seit = 0; else this.offen.set(k, {seit: 0, halt: jetzt - this.ruhig[k] < this.RUECKFALL ? this.LANG : this.HALT}); },
  neu(vs) {
    const jetzt = performance.now(), cls = vs ? String(vs.className || '') : '';
    if (!vs || cls !== this.cls) { this.leer(); this.cls = cls; }
    const pause = jetzt - this.t > this.PAUSE; this.t = jetzt;
    if (!this.offen.size) return [];
    const a = LEUCHTEN.bau(vs) || {}, p = vs.power || {}; let reif = false;
    for (const [k, o] of this.offen) {
      const s = String(a[k] || ''), laeuft = /NOMINAL|MINOR/.test(s) && p[SCHADEN.STROM[k]] !== false && !(k === 'thr' && LEUCHTEN.schubRuht);
      o.gelb = /MINOR/.test(s);
      if (!laeuft) o.seit = 0; else if (!o.seit || pause) o.seit = jetzt;
      if (o.seit && jetzt - o.seit >= o.halt) reif = true;
    }
    if (!reif) return [];
    const aus = [];
    for (const [k, o] of this.offen) if (o.seit && jetzt - o.seit >= (o.halt > this.HALT ? o.halt : this.ZUGLEICH)) { aus.push({k, gelb: o.gelb}); this.offen.delete(k); this.ruhig[k] = jetzt; }
    return aus;
  }
};
/* Nachfrage „Gelandet. Wartung?“: Nach der Landung zeigt die Ansicht, was dem Schiff fehlt. Eine Regel für alle Ansichten.
   Ob ein Landeplatz Wartung anbietet, meldet das Spiel nicht. Waffenruhezonen (Stationen, Raumhäfen, Landezonen) sind die
   beste Näherung. wahl: 'zone' = nur dort, 'immer', 'aus'. Gefragt wird, wenn das Schiff seit zwei Sekunden steht, etwas
   fehlt, der Spieler nicht „Später“ gewählt hat und er Pilot ist (nicht als Schütze oder Besatzung; fehlt die Rolle, wird
   gefragt). Nach drei Sekunden in der Luft beginnt alles von vorn. Die Ansicht ruft neu() einmal je Datenpaket und zeigt nur
   an: Gewartet wird im Spiel.
   Wasserstoff (seit 5.21.1): Mit abgeschaltetem Kraftwerk oder Triebwerk meldet das Spiel einen fast leeren Tank, gleich was
   darin ist, und beim Abschalten fällt der Wert schon kurz davor. h2() gibt den Anteil darum nur bei laufendem Schiff her und
   einen Wert unter 25 % erst, wenn er drei Sekunden steht. Sonst undefined: Dann weiß es niemand. */
const WARTUNG = {
  seit: 0, luft: 0, weg: false, tief: 0, TIEF: 3000, // tief: seit wann der Wasserstoff bei laufendem Schiff unter 25 % steht
  TEILE: [['pwr', () => LX('Energie', 'Power')], ['cool', () => 'Kühlung'], ['thr', () => 'Triebwerke'], ['wpn', () => 'Waffen'], ['shld', () => 'Schildgeneratoren'], ['qdrv', () => 'Quantum-Antrieb']], // ohne radr: Die Leuchte meldet kein defektes Radar (LEUCHTEN)
  leer() { this.seit = 0; this.luft = 0; this.weg = false; this.tief = 0; },
  spaeter() { this.weg = true; },
  laeuft(vs) { const p = vs && vs.power; return !p || (p.powerplants !== false && p.engines !== false); },
  h2(vs, ins) {
    const v = ins ? ins.hydrogenFuel : undefined, n = v === undefined || v === null ? NaN : Number(v);
    if (!Number.isFinite(n) || !this.laeuft(vs)) return undefined;
    return n < 0.25 && this.tief && performance.now() - this.tief < this.TIEF ? undefined : n;
  },
  // Antwort: {gelandet, bedarf, zeigen}
  neu(f, sd, wahl) {
    const vs = f && f.vehicle && f.vehicle.state || null, fl = vs && vs.flight || null, ins = fl && fl.instruments || null, a = f && f.actor && f.actor.state || null, jetzt = performance.now();
    const gelandet = !!(fl && fl.state && fl.state.isLanded) && (Number(ins && ins.speed) || 0) < 2;
    if (gelandet) { if (!this.seit) this.seit = jetzt; this.luft = 0; }
    else { if (!this.luft) this.luft = jetzt; if (jetzt - this.luft > 3000) { this.seit = 0; this.weg = false; } }
    if (vs && this.laeuft(vs) && ins && Number(ins.hydrogenFuel) < 0.25) { if (!this.tief) this.tief = jetzt; } else this.tief = 0;
    const bedarf = this.bedarf(vs, ins, f && f.weapons, sd), rolle = a && typeof a.crewRole === 'string' ? a.crewRole.replace(/^ACTOR_CREW_ROLE_/, '') : 'UNSPECIFIED';
    const hier = wahl === 'immer' || (wahl !== 'aus' && !!(a && a.location && a.location.armisticeZone));
    return {gelandet, bedarf, zeigen: hier && gelandet && jetzt - this.seit > 2000 && !this.weg && bedarf.length > 0 && (rolle === 'PILOT' || rolle === 'UNSPECIFIED')};
  },
  // Was dem Schiff fehlt: [Name, Wert, Stufe] mit Stufe 'r' (dringend), 'a' (auffällig) oder ''. sd: Werksdaten des Schiffs (cm = Täuschkörper ab Werk).
  bedarf(vs, ins, w, sd) {
    const aus = [], z = v => { if (v === undefined || v === null) return undefined; const n = Number(v); return Number.isFinite(n) ? n : undefined; }, pz = v => Math.round(Math.max(0, Math.min(1, v)) * 100) + ' %';
    if (!vs) return aus;
    const hp = z(vs.health); if (hp !== undefined && hp < 0.995) aus.push(['Rumpf', pz(hp), hp < 0.5 ? 'r' : 'a']);
    const h2 = this.h2(vs, ins); if (h2 !== undefined && h2 < 0.9) aus.push(['Wasserstoff', pz(h2), h2 < 0.2 ? 'r' : '']);
    const qf = z(ins && ins.quantumFuel); if (qf !== undefined && qf < 0.9) aus.push(['Quantum', pz(qf), qf < 0.15 ? 'r' : '']);
    const an = LEUCHTEN.meld(vs);
    if (an) { const schlecht = this.TEILE.filter(([k]) => /MINOR|MAJOR/.test(String(an[k] || ''))).map(([, name]) => name()); if (schlecht.length) aus.push(['Störungen', schlecht.join(', '), 'a']); }
    // Täuschkörper: unter dem Bestand ab Werk (falls bekannt), sonst unter fünf Stück
    const cc = ABWEHR.bestand(w), cap = (sd && sd.cm) || [0, 0], wenig = (v, c) => v !== undefined && v !== null && (c ? v < c : v < 5);
    if (wenig(cc.d, cap[0]) || wenig(cc.n, cap[1])) aus.push(['Täuschkörper', 'Decoy ' + (cc.d ?? '—') + ', Noise ' + (cc.n ?? '—'), cc.d === 0 || cc.n === 0 ? 'r' : 'a']);
    return aus;
  }
};
// ---------------------------------------------------------------- Vorflugcheck
/* Vorflugcheck: Am Boden zeigt die Ansicht Zeile für Zeile, ob das Schiff startklar ist, jede Zeile mit Ampel. Eine Regel für
   alle Ansichten. Sie zeigt nur an und löst nichts aus.
   Stufe einer Zeile: 0 in Ordnung, 1 gelb, 2 rot, -1 ohne Wertung (das Spiel meldet nichts, oder es fehlt ein Soll).
   Soll: Was an Waffen, Decoys und Noise an Bord sein soll, merkt sich der Spieler je Schiff und Sitz per Knopf („Soll merken“).
   Ein Turmsitz meldet andere Waffen als der Pilotensitz, darum gehört der Sitz zum Schlüssel. Ohne eigenes Soll gilt für Decoys
   und Noise der Bestand ab Werk, soweit bekannt, und die Waffen bleiben ohne Wertung.
   Schwellen: [gelb ab, rot ab], gemeint ist „bei oder unter dem Wert“, verglichen wird die ganze Zahl, die auf dem Schirm steht.
   Bei Decoys und Noise ist der Wert der Anteil am Soll in Prozent, abgerundet: Mit der Vorgabe 99 ist alles unter dem Soll gelb.
   Warnleuchten: Eine Störung (MAJOR) ist rot. Ein Hinweis (MINOR) steht da, wie das Spiel ihn meldet, bleibt aber ohne Wertung:
   Das Spiel schaltet Hinweise auch ohne erkennbaren Grund (Waffen im SCM-Modus).
   Grenzen: Raketenvorrat und Munition meldet das Spiel nicht. Waffen und Täuschkörper meldet es nur an einem Platz mit
   Waffensteuerung, die Türen als einen Zustand für das ganze Fahrzeug.
   Im Profil (PROF.d.vorflug) steht nur, was der Spieler ändert: an, ab (Hinweis beim Abheben), z (abgewählte Zeilen),
   s (Schwellen), soll. Lesen schreibt nie ins Profil. Die Texte stehen deutsch da, die Ansicht übersetzt sie beim Zeigen. */
const VORFLUG = {
  // Kennung und Name jeder Zeile, in der Reihenfolge der Anzeige
  ZEILEN: [['schild', 'Schilde'], ['rumpf', 'Rumpf'], ['h2', 'Wasserstoff'], ['qt', 'Quantum'], ['waffen', 'Waffen'], ['decoy', 'Decoys'], ['noise', 'Noise'], ['tuer', 'Türen'], ['anlagen', 'Anlagen'], ['leuchten', 'Warnleuchten']],
  // Kennung, Name, Einheit, gelb ab, rot ab (Vorgabe), größte Eingabe
  SCHWELLEN: [['schild', 'Schilde', '%', 95, 50, 100], ['rumpf', 'Rumpf', '%', 99, 75, 100], ['h2', 'Wasserstoff', '%', 90, 25, 100], ['qt', 'Quantum', '%', 90, 20, 100], ['decoy', 'Decoys', '% vom Soll', 99, 25, 100], ['noise', 'Noise', '% vom Soll', 99, 25, 100]],
  MEHR: 20,     // so viele gemerkte Soll-Zustände behält ein Profil, der älteste weicht
  RUHE: 5000,   // so lange muss das Schiff gestanden haben, damit ein Abheben als Start zählt
  PAUSE: 60000, // frühestens nach dieser Zeit kommt der nächste Hinweis beim Abheben
  STILL: 10000, // schweigt das Spiel länger, zählt die Standzeit neu
  BREIT: 32,    // so viele Zeichen hat eine Aufzählung höchstens, damit sie in das schmalste Feld passt (Leitstand, Checkliste)
  seit: 0, letztes: null, zuletzt: 0, fahrzeug: '', t: 0,
  d() { const d = PROF.d.vorflug; return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; },
  schreibe(o) { PROF.d.vorflug = Object.assign({}, this.d(), o); PROF.save(); },
  // Ab Werk an: Der Check zeigt nur an. Fehlt der Eintrag im Profil, gilt die Vorgabe.
  an() { return this.d().an !== 0; },
  schalte(an) { this.schreibe({an: an ? 1 : 0}); },
  // Hinweis beim Abheben mit roten Zeilen, ab Werk an
  ab() { return this.d().ab !== 0; },
  schalteAb(an) { this.schreibe({ab: an ? 1 : 0}); },
  // Einzelne Zeilen lassen sich abwählen
  zeile(k) { const z = this.d().z; return !(z && typeof z === 'object' && z[k] === 0); },
  setzeZeile(k, an) { if (!this.ZEILEN.some(q => q[0] === k)) return; const z = Object.assign({}, this.d().z); if (an) delete z[k]; else z[k] = 0; this.schreibe({z}); },
  // Ist überhaupt eine Zeile gewählt? Sind alle abgewählt, zeigt keine Ansicht den Check.
  gewaehlt() { return this.ZEILEN.some(q => this.zeile(q[0])); },
  // Die zwei Grenzen einer Schwelle: [gelb ab, rot ab]. Fehlt eine im Profil oder ist sie unsinnig, gilt die Vorgabe.
  schwelle(k) {
    const v = this.SCHWELLEN.find(q => q[0] === k); if (!v) return [-1, -1];
    const s = this.d().s, e = s && Array.isArray(s[k]) ? s[k] : [], gut = (x, sonst) => typeof x === 'number' && isFinite(x) && x >= 0 && x <= v[5] ? Math.round(x) : sonst;
    const gelb = gut(e[0], v[3]); return [gelb, Math.min(gut(e[1], v[4]), gelb)];
  },
  // Eine Grenze setzen (i: 0 gelb, 1 rot). Die andere rückt mit, damit Rot nie über Gelb liegt. Eine leere oder unlesbare Eingabe ändert nichts.
  setze(k, i, wert) {
    const v = this.SCHWELLEN.find(q => q[0] === k), n = typeof wert === 'number' || typeof wert === 'string' ? Math.round(+wert) : NaN;
    if (!v || (i !== 0 && i !== 1) || String(wert).trim() === '' || !isFinite(n)) return;
    const sw = this.schwelle(k); sw[i] = Math.max(0, Math.min(v[5], n));
    if (sw[1] > sw[0]) sw[1 - i] = sw[i];
    this.schreibe({s: Object.assign({}, this.d().s, {[k]: sw})});
  },
  // Alle Schwellen zurück auf die Vorgabe
  zurueck() { const d = Object.assign({}, this.d()); delete d.s; PROF.d.vorflug = d; PROF.save(); },
  istVorgabe() { return this.SCHWELLEN.every(v => { const s = this.schwelle(v[0]); return s[0] === v[3] && s[1] === v[4]; }); },
  // Stufe eines Werts: 0 in Ordnung, 1 gelb, 2 rot
  stufe(k, v) { if (typeof v !== 'number' || !isFinite(v)) return -1; const s = this.schwelle(k), r = Math.round(v); return r <= s[1] ? 2 : r <= s[0] ? 1 : 0; },
  // Schlüssel eines Solls: Klasse des Schiffs und Sitz. Ohne gemeldete Rolle gilt der Pilotensitz (wie bei der Nachfrage nach der Landung).
  schluessel(f) {
    const vs = f && f.vehicle && f.vehicle.state || null, a = f && f.actor && f.actor.state || null;
    const kl = vs ? String(vs.className || vs.name || '').trim().toLowerCase().slice(0, 80) : ''; if (!kl) return '';
    const r = a && typeof a.crewRole === 'string' ? a.crewRole.replace(/^ACTOR_CREW_ROLE_/, '') : '';
    return kl + '|' + (r === 'GUNNER' || r === 'CREW' ? r : 'PILOT');
  },
  // Meldet das Spiel an diesem Platz Waffen oder Täuschkörper? Ein leerer Waffenteil gilt als nicht gemeldet.
  meldet(w) { return !!w && ((Array.isArray(w.weapons) && w.weapons.length > 0) || (Array.isArray(w.countermeasures) && w.countermeasures.length > 0)); },
  // Die Waffen eines Datenpakets als sortierte Liste [Klasse, Anzahl]. Das Spiel meldet Klasse plus laufende Nummer
  // (BEHR_LaserCannon_S4_834300373301): Die Nummer fällt weg, sie wechselt von Schiff zu Schiff.
  waffen(w) {
    const m = new Map();
    for (const x of (w && Array.isArray(w.weapons) ? w.weapons : [])) { const k = String(x && x.name || '').replace(/_\d{5,}$/, '').toLowerCase().slice(0, 80); if (k) m.set(k, (m.get(k) || 0) + 1); }
    return [...m].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  },
  // Das gemerkte Soll zu einem Schlüssel, geprüft gelesen: {t, name, w, d, n} oder null
  soll(key) {
    const s = this.d().soll, e = key && s && typeof s === 'object' && !Array.isArray(s) && Object.prototype.hasOwnProperty.call(s, key) ? s[key] : null;
    if (!e || typeof e !== 'object') return null;
    const zahl = v => typeof v === 'number' && isFinite(v) && v >= 0 ? Math.round(v) : 0;
    return {t: zahl(e.t), name: typeof e.name === 'string' ? e.name : '', d: zahl(e.d), n: zahl(e.n),
      w: Array.isArray(e.w) ? e.w.filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0] && zahl(x[1]) > 0).map(x => [x[0], zahl(x[1])]) : []};
  },
  // Den jetzigen Zustand als Soll merken. Geht nur, wo das Spiel Waffen oder Täuschkörper meldet. Antwort: gemerkt oder nicht.
  merke(f) {
    const key = this.schluessel(f), w = f && f.weapons || null; if (!key || !this.meldet(w)) return false;
    const vs = f.vehicle.state, cm = ABWEHR.bestand(w), alt = this.d().soll, alle = Object.assign({}, alt && typeof alt === 'object' && !Array.isArray(alt) ? alt : null);
    alle[key] = {t: Date.now(), name: String(vs.name || vs.className || '').slice(0, 60), w: this.waffen(w), d: cm.d || 0, n: cm.n || 0};
    const zeit = k => (alle[k] && typeof alle[k].t === 'number' ? alle[k].t : 0), ks = Object.keys(alle);
    if (ks.length > this.MEHR) ks.sort((a, b) => zeit(a) - zeit(b)).slice(0, ks.length - this.MEHR).forEach(k => { delete alle[k]; });
    this.schreibe({soll: alle}); return true;
  },
  vergiss(key) { const alt = this.d().soll; if (!alt || typeof alt !== 'object' || !Object.prototype.hasOwnProperty.call(alt, key)) return; const alle = Object.assign({}, alt); delete alle[key]; this.schreibe({soll: alle}); },
  // Alle gemerkten Soll-Zustände für die Optionen: [{key, name, sitz, tag, waffen, d, n}], nach Namen sortiert
  liste() {
    const s = this.d().soll, aus = [];
    for (const key of Object.keys(s && typeof s === 'object' && !Array.isArray(s) ? s : {})) {
      const e = this.soll(key); if (!e) continue;
      aus.push({key, name: e.name || key.split('|')[0], sitz: key.split('|')[1] || 'PILOT', tag: e.t ? this.tag(e.t) : '', waffen: e.w.reduce((a, x) => a + x[1], 0), d: e.d, n: e.n});
    }
    return aus.sort((a, b) => a.name.localeCompare(b.name) || a.sitz.localeCompare(b.sitz));
  },
  tag(t) { const d = new Date(t), zz = n => String(n).padStart(2, '0'); return zz(d.getDate()) + '.' + zz(d.getMonth() + 1) + '.' + d.getFullYear(); },
  // Aufzählung hinter einem Kopf. Was nicht mehr passt, steht als Zahl dahinter: „Störung: Kühlung, Triebwerke, +2“. Ein Name steht immer da.
  namen(kopf, l) { let i = l.length, s; do s = kopf + l.slice(0, i).join(', ') + (i < l.length ? ', +' + (l.length - i) : ''); while (s.length > this.BREIT && --i > 0); return s; },
  /* Die Prüfung selbst, ohne Gedächtnis: f = Datenpaket, sd = Werksdaten des Schiffs (cm = Täuschkörper ab Werk).
     Antwort: {da, gelandet, schluessel, zeilen: [{k, n, w, s}], zahl, offen, rot, soll, sollTag, kann, gleich}
     zeilen: Kennung, Name, Wert als Text, Stufe, dazu voll, wenn der Wert eine gekürzte Aufzählung ist. zahl: gewertete Zeilen, offen: davon gelb oder rot, rot: davon rot.
     soll: 'eigen' (gemerkt), 'werk' (nur Täuschkörper ab Werk) oder ''. kann: Hier lässt sich ein Soll merken.
     gleich: Der jetzige Zustand entspricht dem gemerkten Soll. */
  pruefe(f, sd) {
    const vs = f && f.vehicle && f.vehicle.state || null;
    if (!vs) return {da: false, gelandet: false, schluessel: '', zeilen: [], zahl: 0, offen: 0, rot: 0, soll: '', sollTag: '', kann: false, gleich: false};
    const fl = vs.flight || null, ins = fl && fl.instruments || null, w = f.weapons || null, pw = vs.power || null, key = this.schluessel(f), eig = this.soll(key), meldet = this.meldet(w);
    const Z = [], z = v => typeof v === 'number' && isFinite(v) ? v : undefined, pz = v => Math.round(Math.max(0, Math.min(1, v)) * 100);
    const zu = (k, wert, s, mehr) => { if (this.zeile(k)) Z.push(Object.assign({k, n: this.ZEILEN.find(q => q[0] === k)[1], w: wert, s}, mehr)); };
    const anteil = (k, v) => { if (v !== undefined) zu(k, pz(v) + ' %', this.stufe(k, pz(v))); };
    // Schilde: nur, wenn das Schiff welche hat. Sind die Generatoren aus, ist das rot, gleich was der Füllstand sagt.
    if (vs.shields) { if (pw && pw.shieldGenerators === false) zu('schild', 'aus', 2); else anteil('schild', z(vs.shields.level)); }
    anteil('rumpf', z(vs.health));
    // Wasserstoff: Ist das Schiff aus, steht die Zeile ohne Wertung da (Regel in WARTUNG)
    if (z(ins && ins.hydrogenFuel) !== undefined) { const h = WARTUNG.h2(vs, ins); if (h === undefined) zu('h2', 'unbekannt', -1); else anteil('h2', h); }
    anteil('qt', z(ins && ins.quantumFuel));
    // Waffen gegen das gemerkte Soll: Fehlt eine, ist das rot. Sind es nur mehr als gemerkt, gelb.
    const ist = this.waffen(w), ges = ist.reduce((a, x) => a + x[1], 0);
    if (!meldet) zu('waffen', 'nicht gemeldet', -1);
    else if (!eig || !eig.w.length) zu('waffen', ges + ', kein Soll', -1);
    else {
      const hab = new Map(ist), will = eig.w.reduce((a, x) => a + x[1], 0), fehlt = []; let da = 0;
      for (const [kl, n] of eig.w) { const h = Math.min(n, hab.get(kl) || 0); da += h; if (h < n) fehlt.push([kl, n - h]); }
      zu('waffen', (da < will ? da : ges) + ' / ' + will, da < will ? 2 : ges > will ? 1 : 0, {fehlt});
    }
    // Decoys und Noise gegen das eigene Soll, sonst gegen den Bestand ab Werk
    const cm = ABWEHR.bestand(w), werk = sd && Array.isArray(sd.cm) ? sd.cm : []; let abWerk = false;
    [['decoy', 'd', 0], ['noise', 'n', 1]].forEach(([k, feld, i]) => {
      const eigen = eig && eig[feld] > 0 ? eig[feld] : 0, fabrik = z(werk[i]) > 0 ? Math.round(werk[i]) : 0, soll = eigen || fabrik, hat = meldet ? cm[feld] || 0 : undefined;
      if (soll && !eigen) abWerk = true;
      if (!soll) { if (hat > 0) zu(k, hat + ', kein Soll', -1); }
      else if (hat === undefined) zu(k, 'nicht gemeldet', -1);
      else zu(k, hat + ' / ' + soll, this.stufe(k, Math.floor(hat * 100 / soll)));
    });
    // Türen: ein Zustand für das ganze Fahrzeug
    const tu = vs.doors ? String(vs.doors.openState || '').replace(/^DOOR_OPEN_STATE_/, '') : '';
    if (tu === 'OPENED') zu('tuer', 'offen', 1); else if (tu === 'CLOSED') zu('tuer', 'geschlossen', 0);
    // Anlagen: Ist das Kraftwerk aus, steht nur das da, denn dann ist alles andere auch aus
    if (pw) {
      const aus = pw.powerplants === false ? ['Kraftwerk'] : [['engines', 'Triebwerke'], ['coolers', 'Kühlung']].filter(q => pw[q[0]] === false).map(q => q[1]);
      zu('anlagen', aus.length ? 'aus: ' + aus.join(', ') : 'an', aus.length ? 1 : 0);
    }
    // Warnleuchten der Anlagen (ohne Nähe, Treffer, Rakete und Radar: Die gehören nicht zum Zustand des Schiffs)
    const an = LEUCHTEN.meld(vs);
    if (an) {
      const von = rx => WARTUNG.TEILE.filter(([k]) => rx.test(String(an[k] || ''))).map(([, name]) => name()), st = von(/MAJOR/), hi = von(/MINOR/);
      const kopf = st.length ? 'Störung: ' : 'Hinweis: ', l = st.length ? st : hi, kurz = this.namen(kopf, l), voll = kopf + l.join(', ');
      zu('leuchten', l.length ? kurz : 'keine', st.length ? 2 : hi.length ? -1 : 0, kurz !== voll ? {voll} : null);
    }
    const gleich = !!eig && meldet && JSON.stringify(eig.w) === JSON.stringify(ist) && eig.d === (cm.d || 0) && eig.n === (cm.n || 0);
    return {da: true, gelandet: !!(fl && fl.state && fl.state.isLanded), schluessel: key, zeilen: Z, zahl: Z.filter(x => x.s >= 0).length, offen: Z.filter(x => x.s > 0).length, rot: Z.filter(x => x.s === 2).length,
      soll: eig ? 'eigen' : abWerk ? 'werk' : '', sollTag: eig && eig.t ? this.tag(eig.t) : '', kann: !!key && meldet, gleich};
  },
  // Zeilen in einem Satz, schon übersetzt: „Noise 0 / 5, Waffen 4 / 6“
  kurz(zeilen) { return zeilen.map(x => T(x.n) + ' ' + T(x.w)).join(', '); },
  /* Einmal je Datenpaket. Antwort: null oder, im Augenblick des Abhebens mit roten Zeilen, {zeilen} für einen Hinweis.
     Gewertet wird der letzte Stand am Boden. Nur für den Piloten, nur wenn das Schiff vorher fünf Sekunden stand, und
     höchstens einmal je Minute. Schwieg das Spiel zwischendurch länger als zehn Sekunden, weiß niemand, wann das Schiff
     abgehoben hat: Dann kommt kein Hinweis. */
  neu(f, sd) {
    const vs = f && f.vehicle && f.vehicle.state || null, fl = vs && vs.flight || null, jetzt = performance.now(), key = this.schluessel(f), pause = this.t > 0 && jetzt - this.t > this.STILL;
    this.t = jetzt;
    if (pause) { this.seit = 0; this.letztes = null; }
    if (!vs || !this.an() || !this.ab()) { this.seit = 0; this.letztes = null; this.fahrzeug = ''; return null; }
    if (key !== this.fahrzeug) { this.fahrzeug = key; this.seit = 0; this.letztes = null; }
    if (fl && fl.state && fl.state.isLanded) { if (!this.seit) this.seit = jetzt; this.letztes = [f, sd]; return null; }
    const l = this.letztes, lang = this.seit > 0 && jetzt - this.seit >= this.RUHE; this.seit = 0; this.letztes = null;
    if (!l || !lang || !/\|PILOT$/.test(key) || (this.zuletzt && jetzt - this.zuletzt < this.PAUSE)) return null;
    const rot = this.pruefe(l[0], l[1]).zeilen.filter(x => x.s === 2); if (!rot.length) return null;
    this.zuletzt = jetzt; return {zeilen: rot};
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
