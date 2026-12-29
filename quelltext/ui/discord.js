// ---------------------------------------------------------------- Discord: gemeinsames Bedienfeld beider Ansichten
// Knopf im Kopf der Ansicht (nur wenn eingeschaltet) und ein Feld mit Sprachkanal, Mikrofon, Ton und Bildschirm teilen.
// Das Einrichten steckt im selben Feld und geht nur am PC. Der Zustand kommt vom Programm (discord.go).
const DC = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const MIK = 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M6 11v1a6 6 0 0 0 12 0v-1M12 18v3', OHR = 'M4 15v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1zM20 14h-3v6h2a1 1 0 0 0 1-1z', BILD = 'M3 5h18v11H3zM9 20h6M12 16v4', WEG = 'M3 15c5-5 13-5 18 0l-3 3-3-2v-3M9 13v3l-3 2-3-3', AUS = 'M4 4l16 16';
  const svg = (d, aus) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/>${aus ? `<path class="aus" d="${AUS}"/>` : ''}</svg>`;
  const PHASE = {aus: 'Discord ist ausgeschaltet.', einrichten: 'Noch nicht eingerichtet.', keine_app: 'Die Discord-App läuft auf dem PC nicht.', verbindet: 'Verbinde mit Discord …',
    wartet: 'Bestätige die Anfrage im Discord-Fenster am PC.', anmelden: 'Discord braucht einmal deine Zustimmung.', bereit: '', fehler: ''};
  const D = {st: {phase: 'aus', leute: []}, lokal: !!SCC.lokal && !SCC.ohne, einst: null, form: false, hinweis: '', schlecht: false, warte: 0, tok: false};
  let leiste = null, feld = null, hTimer = 0, sig = '';

  const CSS = `#dcbar{--dcl:var(--holo,var(--ink));display:inline-flex;gap:.35rem;flex:0 0 auto}#dcbar[hidden]{display:none}
#dcbar button{display:inline-flex;align-items:center;gap:.4rem;min-height:2.4rem;padding:.3rem .7rem;border:1px solid var(--dcl);border-radius:.25rem;background:rgba(0,0,0,.35);color:var(--value,var(--wh));font:inherit;font-size:max(12px,1rem);cursor:pointer}
#dcbar svg,#dcp svg{width:1.4em;height:1.4em;flex:0 0 auto;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#dcbar .dc-rot,#dcp .dc-rot{border-color:var(--red,var(--rd));color:var(--red,var(--rd))}
#dcp{--dcl:var(--holo,var(--ink));--dct:var(--value,var(--wh));position:fixed;z-index:59;right:.6rem;top:4.2rem;width:min(26rem,calc(100vw - 1.2rem));max-height:calc(100dvh - 5rem);overflow-y:auto;box-sizing:border-box;padding:.8rem 1rem 1rem;background:#0b1216;border:1px solid var(--dcl);border-radius:.4rem;box-shadow:0 .6rem 2.4rem rgba(0,0,0,.6);color:var(--dct);font-family:var(--num,system-ui,"Segoe UI",sans-serif);font-size:max(14px,1rem);line-height:1.4}
#dcp[hidden]{display:none}#dcp *{box-sizing:border-box}
#dcp .dc-k{display:flex;align-items:center;justify-content:space-between;gap:.6rem}#dcp h2{margin:0;font-size:1.1em;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#dcp p{margin:.5rem 0}#dcp .dc-z{opacity:.72;font-size:.9em}#dcp a{color:var(--dcl)}#dcp ol{margin:.5rem 0;padding-left:1.3em}#dcp li{margin:.3rem 0}#dcp code{-webkit-user-select:all;user-select:all;color:var(--dcl)}
#dcp button{display:inline-flex;align-items:center;justify-content:center;gap:.5rem;min-height:2.9rem;padding:.4rem .8rem;border:1px solid rgba(255,255,255,.28);border-radius:.3rem;background:rgba(255,255,255,.06);color:inherit;font:inherit;cursor:pointer}
#dcp button:disabled{opacity:.4;cursor:default}#dcp .dc-an{border-color:var(--dcl);color:var(--dcl)}
#dcp .dc-g{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;margin-top:.7rem}#dcp .dc-g .dc-b{grid-column:1/-1}
#dcp ul{list-style:none;margin:.6rem 0 0;padding:0}#dcp li.dc-m{display:flex;align-items:center;gap:.5rem;margin:0;padding:.25rem .5rem;border-left:.25rem solid transparent}#dcp li.dc-m span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#dcp li.dc-r{border-left-color:var(--green,var(--ink));background:rgba(255,255,255,.07)}#dcp li.dc-m svg{color:var(--red,var(--rd))}
#dcp label{display:block;margin:.6rem 0 .2rem}#dcp input[type=text],#dcp input[type=password]{width:100%;padding:.5rem .6rem;border:1px solid rgba(255,255,255,.28);border-radius:.25rem;background:#05090b;color:inherit;font:inherit;-webkit-user-select:text;user-select:text}
#dcp label.dc-c{display:flex;gap:.5rem;align-items:center}#dcp label.dc-c input{width:1.2em;height:1.2em;accent-color:var(--dcl)}
#dcp .dc-w{margin:.6rem 0 0;padding:.4rem .6rem;border-left:.25rem solid var(--dcl);background:rgba(255,255,255,.06)}#dcp .dc-w.dc-x{border-left-color:var(--amber,var(--am))}
#dcp .dc-w[hidden]{display:none}#dcp .dc-w>p:first-child{margin-top:.2rem;font-weight:600}`;

  const post = body => fetch('/api/discord', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}).then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); });
  function sage(text, schlecht) {
    D.hinweis = text; D.schlecht = !!schlecht; clearTimeout(hTimer);
    if (text) hTimer = setTimeout(() => sage(''), 9000);
    zeichne();
  }
  const gesperrt = () => document.body.classList.contains('locked'); // „Sperre“ der klassischen Ansicht
  function tu(was) {
    if (D.warte || gesperrt()) return;
    const start = was === 'teilen' && D.st.geteilt === false;
    D.warte = 1; zeichne();
    post({tu: was}).then(j => {
      D.warte = 0;
      if (!j.ok) { offen(true); sage(j.grund, true); return; }
      sage('');
      if (start) setTimeout(() => { if (D.st.phase === 'bereit' && D.st.geteilt === false) sage('Discord hat nicht angefangen zu teilen. Versuch es mit „Auswahl am PC“.', true); }, 5000);
      if (was === 'auswahl') sage('Wähle im Discord-Fenster am PC, was du teilen möchtest.');
    }).catch(() => { D.warte = 0; offen(true); sage('Das Programm SC Cockpit antwortet nicht', true); });
  }
  function einst(body) { // Einrichtung lesen oder ändern
    return (body ? post(body) : fetch('/api/discord').then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })).then(j => {
      if (!j.ok) { sage(j.grund, true); return false; }
      D.einst = j; D.hinweis = ''; sig = ''; zeichne(); return true;
    }).catch(() => { sage('Das Programm SC Cockpit antwortet nicht', true); return false; });
  }

  function formular() {
    const e = D.einst || {};
    return `<ol><li>Öffne das <a href="https://discord.com/developers/applications" target="_blank" rel="noopener">Entwicklerportal von Discord</a> und lege mit „New Application“ eine Anwendung an, etwa „SC Cockpit“.</li>
<li>Trage unter „OAuth2“ bei „Redirects“ <code>http://127.0.0.1</code> ein und speichere.</li>
<li>Kopiere von dort „Client ID“ und „Client Secret“ hierher.</li></ol>
<label for="dcid">Client ID</label><input id="dcid" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" maxlength="24" value="${esc(e.id || '')}">
<label for="dcse">Client Secret</label><input id="dcse" type="password" autocomplete="off" spellcheck="false" maxlength="128" placeholder="${e.geheim ? 'gespeichert, leer lassen' : ''}">
<label class="dc-c"><input id="dcte" type="checkbox"${e.teilen === true ? ' checked' : ''}> Bildschirm teilen anbieten</label>
<div id="dcwa" class="dc-w dc-x" role="alert" hidden><p>Bildschirm teilen auf eigene Verantwortung</p><p>Discord beschreibt diesen Befehl nicht öffentlich, und Discords Bedingungen für Entwickler sehen nur die Nutzung vor, die dokumentiert ist. Discord kann deine Anwendung deshalb einschränken oder sperren.</p>
<div class="dc-g"><button type="button" class="dc-an" data-d="tja">Verstanden, einschalten</button><button type="button" data-d="tnein">Nicht einschalten</button></div></div>
<p class="dc-z">Discord fragt danach einmal nach deiner Zustimmung. Das Bildschirmteilen ist von Discord nicht offiziell beschrieben und kann nach einem Discord-Update ausfallen.</p>
<div class="dc-g"><button type="button" class="dc-an dc-b" data-d="speichern">Speichern und verbinden</button><button type="button" data-d="zurueck">Zurück</button>${e.id ? '<button type="button" data-d="vergessen">Zugang löschen</button>' : ''}</div>`;
  }
  // Bildschirm teilen einschalten: Erst die Warnung bestätigen, so lange ruht „Speichern“. Das Programm verlangt die
  // Bestätigung auch selbst (discord.go). Ist das Teilen schon gespeichert, fragt niemand noch einmal.
  function warnung(an) {
    const w = feld.querySelector('#dcwa'), s = feld.querySelector('[data-d="speichern"]');
    if (w) w.hidden = !an;
    if (s) s.disabled = an;
    if (an) { const n = feld.querySelector('[data-d="tnein"]'); if (n) n.focus(); }
  }
  function haken(an) { D.tok = false; warnung(an && !(D.einst && D.einst.teilen === true)); }
  function inhalt() {
    const s = D.st, bereit = s.phase === 'bereit', los = D.warte ? ' disabled' : '';
    if (D.form && D.lokal) return formular();
    let h = '';
    if (!bereit) {
      h += `<p>${esc(T(s.grund || PHASE[s.phase] || ''))}</p>`;
      if (D.lokal) h += '<div class="dc-g">' + (s.phase === 'aus' && D.einst && D.einst.id ? '<button type="button" class="dc-an dc-b" data-d="ein">Einschalten</button>' : '')
        + (s.phase === 'anmelden' || s.phase === 'fehler' ? '<button type="button" class="dc-an dc-b" data-d="anmelden">Mit Discord verbinden</button>' : '')
        + (s.phase === 'aus' ? '' : '<button type="button" data-d="aus">Ausschalten</button>') + '<button type="button" data-d="form">Einrichten</button></div>';
      else if (s.phase === 'anmelden' || s.phase === 'fehler' || s.phase === 'einrichten') h += '<p class="dc-z">Einrichten geht nur am PC.</p>';
      return h;
    }
    h += s.kanal ? '<ul>' + (s.leute || []).map(m => `<li class="dc-m${m.r ? ' dc-r' : ''}"><span data-roh>${esc(m.n)}</span>${m.t ? svg(OHR, 1) : m.s ? svg(MIK, 1) : ''}</li>`).join('') + '</ul>' : '<p class="dc-z">Du bist in keinem Sprachkanal.</p>';
    h += `<div class="dc-g"><button type="button" class="${s.stumm || s.taub ? 'dc-rot' : 'dc-an'}" data-d="stumm" aria-pressed="${!!(s.stumm || s.taub)}"${los}>${svg(MIK, s.stumm || s.taub)}<span>${s.stumm || s.taub ? 'Mikro ist aus' : 'Mikro ist an'}</span></button>
<button type="button" class="${s.taub ? 'dc-rot' : 'dc-an'}" data-d="taub" aria-pressed="${!!s.taub}"${los}>${svg(OHR, s.taub)}<span>${s.taub ? 'Ton ist aus' : 'Ton ist an'}</span></button>`;
    if (s.teilen) {
      const zu = s.kanal && !D.warte ? '' : ' disabled';
      if (s.geteilt) h += `<button type="button" class="dc-rot dc-b" data-d="teilen"${los}>${svg(BILD, 1)}<span>Teilen beenden</span></button>`;
      else h += `<button type="button" data-d="teilen"${zu}>${svg(BILD)}<span>${s.geteilt == null ? 'Teilen an/aus' : 'Spiel teilen'}</span></button><button type="button" data-d="auswahl"${zu}><span>Auswahl am PC</span></button>`;
    }
    if (s.kanal) h += `<button type="button" class="dc-b" data-d="auflegen"${los}>${svg(WEG)}<span>Kanal verlassen</span></button>`;
    h += '</div>';
    if (s.geteilt) h += `<p class="dc-z">${esc(s.teilt ? Tf('Du teilst gerade: {0}', s.teilt) : T('Du teilst gerade deinen Bildschirm.'))}</p>`;
    h += '<p class="dc-z">Wenn SC Cockpit endet, kann Discord ein hier ausgeschaltetes Mikro wieder einschalten.</p>';
    if (D.lokal) h += '<div class="dc-g"><button type="button" data-d="aus">Ausschalten</button><button type="button" data-d="form">Einrichten</button></div>';
    return h;
  }
  function zeichne() {
    const s = D.st, zu = !!(s.stumm || s.taub);
    if (leiste) {
      leiste.hidden = !s.an;
      const b = trHTML((s.phase === 'bereit' ? `<button type="button" data-d="stumm" class="${zu ? 'dc-rot' : ''}" title="${zu ? 'Mikro einschalten' : 'Mikro ausschalten'}" aria-label="${zu ? 'Mikro einschalten' : 'Mikro ausschalten'}">${svg(MIK, zu)}</button>` : '')
        + `<button type="button" data-d="offen" class="${s.geteilt ? 'dc-rot' : ''}">${s.geteilt ? svg(BILD) : ''}<span data-roh>Discord</span></button>`);
      if (leiste.dataset.b !== b) { leiste.dataset.b = b; leiste.innerHTML = b; }
    }
    if (!feld || feld.hidden) return;
    const titel = D.form ? T('Discord einrichten') : s.phase === 'bereit' && s.kanal ? s.kanal === 'Anruf' ? T('Anruf') : s.kanal : 'Discord';
    // Das Formular bleibt stehen, solange jemand tippt: neu gezeichnet wird nur, was sich geändert hat
    const teil = (D.form ? 'form' + JSON.stringify(D.einst) : JSON.stringify(s) + D.warte + JSON.stringify(D.einst));
    if (teil !== sig) {
      sig = teil;
      const fokus = document.activeElement && feld.contains(document.activeElement) && document.activeElement.dataset.d;
      feld.innerHTML = `<div class="dc-k"><h2></h2><button type="button" data-d="zu">${esc(T('Schließen'))}</button></div><div data-i></div><div data-h role="status"></div>`;
      feld.querySelector('[data-i]').innerHTML = uebersetzt(inhalt());
      const f = fokus && feld.querySelector(`[data-d="${fokus}"]`); if (f) f.focus();
    }
    feld.querySelector('h2').textContent = titel;
    feld.querySelector('[data-h]').innerHTML = D.hinweis ? `<p class="dc-w${D.schlecht ? ' dc-x' : ''}">${esc(T(D.hinweis))}</p>` : '';
  }
  // Namen von Personen nie übersetzen: „Anna Schild“ soll nicht „Anna Shield“ werden
  function uebersetzt(h) { const n = []; return trHTML(h.replace(/<span data-roh>[^<]*<\/span>/g, m => { n.push(m); return '<b data-n="' + (n.length - 1) + '"></b>'; })).replace(/<b data-n="(\d+)"><\/b>/g, (m, i) => n[+i]); }
  function offen(an) {
    if (!feld) return;
    if (an && feld.hidden) { feld.hidden = false; sig = ''; D.form = false; if (D.lokal && !D.einst) einst(); }
    if (!an) { feld.hidden = true; D.form = false; D.hinweis = ''; }
    zeichne();
  }
  function klick(e) {
    const b = e.target.closest('[data-d]'); if (!b || b.disabled) return;
    const was = b.dataset.d, w = id => feld.querySelector(id);
    if (was === 'offen') offen(feld.hidden);
    else if (was === 'zu') offen(false);
    else if (was === 'form') { const auf = () => { D.form = true; D.tok = false; sig = ''; sage(''); }; if (D.einst) auf(); else einst().then(ok => ok && auf()); }
    else if (was === 'tja') { D.tok = true; warnung(false); w('[data-d="speichern"]').focus(); }
    else if (was === 'tnein') { D.tok = false; w('#dcte').checked = false; warnung(false); w('#dcte').focus(); }
    else if (was === 'zurueck') { D.form = false; sage(''); }
    else if (was === 'speichern') einst({tu: 'speichern', id: w('#dcid').value, geheim: w('#dcse').value, teilen: w('#dcte').checked, bestaetigt: D.tok}).then(ok => { if (ok) { D.form = false; D.tok = false; zeichne(); } });
    else if (was === 'vergessen') einst({tu: 'vergessen'}).then(ok => { if (ok) { D.form = false; zeichne(); } });
    else if (was === 'ein' || was === 'aus') einst({tu: 'schalten', an: was === 'ein'});
    else if (was === 'anmelden') einst({tu: 'anmelden'});
    else tu(was);
  }
  D.meldung = st => { if (!st) return; if (!Array.isArray(st.leute)) st.leute = []; D.st = st; zeichne(); };
  D.oeffnen = () => offen(true);
  // vor(el): der Knopf kommt vor dieses Element in den Kopf der Ansicht
  D.start = vor => {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    leiste = document.createElement('span'); leiste.id = 'dcbar'; leiste.hidden = true; leiste.addEventListener('click', klick); vor.parentNode.insertBefore(leiste, vor);
    feld = document.createElement('div'); feld.id = 'dcp'; feld.hidden = true; feld.setAttribute('role', 'dialog'); feld.setAttribute('aria-label', 'Discord'); feld.addEventListener('click', klick); document.body.appendChild(feld);
    feld.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); offen(false); } });
    feld.addEventListener('change', e => { if (e.target.id === 'dcte') haken(e.target.checked); });
    zeichne();
  };
  return D;
})();
