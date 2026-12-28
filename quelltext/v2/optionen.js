/* Optionen der Version 2: ein Fenster über dem Bild, geöffnet mit der Taste „Menü“ des Geräts. Es bietet dasselbe wie die
   Optionen der anderen Ansichten (Profil, Sprache, Ansicht, Hinweise, AFK-Erinnerung, Verbindung, Programm, Discord, Updates)
   und dazu, was nur diese Ansicht hat: Güte der Grafik, Auflösung, Bewegung, Ton, Vorführen in der Demo.
   Die Texte stehen deutsch im Quelltext und werden beim Öffnen übersetzt, wie überall im Programm. */
import { RUHIG, AUFL, GUETE } from './kern/engine.js';
import { W, DATEN } from './daten/modell.js';
import { TON } from './ton.js';
import { SCHEMATA } from './farben.js';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
const ANSICHTEN = [['klassik', 'Klassisch'], ['leitstand', 'Leitstand'], ['typ79c', 'Typ-79-C']];
const AUFL_NAME = { fhd: 'Full HD', wqhd: 'WQHD', uhd: '4K' };
const STATUS_MENUE = { connected: 'Verbunden mit dem Spiel.', game_offline: 'Wartet auf das Spiel.', need_passphrase: 'Keine Passphrase gefunden.', auth_failed: 'Das Spiel hat die Passphrase abgelehnt.',
  no_passphrase_yet: 'Das Spiel hat noch keine Passphrase erzeugt.', schema_mismatch: 'Die Daten passen nicht zur Spielversion.', bridge_offline: 'Das Programm SC Cockpit ist nicht erreichbar.', starting: 'Startet.', demo: 'Demo.' };
const haken = (id, text, klein) => `<label class="oc"><span>${text}${klein ? `<small>${klein}</small>` : ''}</span><input type="checkbox" id="o_${id}"></label>`;

const HTML = `<form method="dialog">
<div class="ok"><h2 id="o_h">Optionen</h2><button type="submit">Schließen</button></div>
<div class="ob">
  <section><h3>Profil</h3>
    <p class="oh">Ein Profil merkt sich die Ansicht und alle Schalter. Jede Änderung wird sofort im Programm gespeichert und übersteht den Neustart. Jedes Gerät merkt sich sein Profil.</p>
    <div class="or" id="o_plist"></div>
    <label for="o_pname">Name dieses Profils</label>
    <div class="or"><input id="o_pname" type="text" autocomplete="off" spellcheck="false" maxlength="24"><button type="button" id="o_pren">Umbenennen</button></div>
    <label for="o_pcopy">Dieses Profil kopieren nach</label>
    <div class="or"><select id="o_pcopy"></select><button type="button" id="o_pcopyb">Kopieren</button></div>
    <div class="or"><button type="button" id="o_preset">Dieses Profil zurücksetzen</button></div>
  </section>
  <section><h3>Sprache</h3>
    <div class="or"><select id="o_lang" aria-label="Sprache des Programms"><option value="auto">Automatisch (Sprache des Browsers)</option><option value="de">Deutsch</option><option value="en">English</option></select></div>
  </section>
  <section><h3>Ansicht</h3>
    <p class="oh">Alle Ansichten zeigen dieselben Daten: klassisch und Leitstand, dazu der Flachschirm Typ-79-C mit eigener Grafik. Die Wahl gehört zum Profil.</p>
    <div class="or" id="o_llist"></div>
    ${haken('wahl', 'Beim Start nach der Ansicht fragen', 'zeigt alle Ansichten zur Auswahl')}
  </section>
  <section><h3>Darstellung</h3>
    <h4>Farbschema</h4>
    <div class="or" id="o_farbe"></div>
    <p class="oh">Türkis ist die Farbe ab Werk. Gelb und Rot bleiben in jedem Schema die Farben der Warnungen.</p>
    <h4>Güte der Grafik</h4>
    <div class="or" id="o_guete"><button type="button" data-v="auto">Automatisch</button><button type="button" data-v="hoch">Hoch</button><button type="button" data-v="mittel">${LX('Mittel', 'Medium')}</button><button type="button" data-v="sparsam">Sparsam</button></div>
    <p class="oh">Automatisch beginnt mit der höchsten Stufe und stellt sich sparsamer, wenn das Bild einige Sekunden lang zu langsam läuft.</p>
    <h4>Auflösung</h4>
    <div class="or" id="o_aufl"><button type="button" data-v="auto">Automatisch</button><button type="button" data-v="fhd">Full HD</button><button type="button" data-v="wqhd">WQHD</button><button type="button" data-v="uhd">4K</button></div>
    <p class="oh">Das Bild wird so fein gezeichnet, wie der Bildschirm es zeigen kann, höchstens in der gewählten Auflösung. Automatisch richtet sich nach der Stufe der Grafik: Hoch zeichnet bis 4K, Mittel bis WQHD, Sparsam bis Full HD. Eine kleinere Auflösung entlastet die Grafikkarte, das Bild wird dafür weicher.</p>
    <p class="oh" id="o_rate" role="status"></p>
    ${haken('glatt', 'Kantenglättung', 'glättet die Kanten des Gehäuses, braucht mehr Grafikspeicher')}
    ${haken('ruhig', 'Bewegung reduzieren', 'kein Flackern, kein Zusammenfallen der Röhre, Laufschrift steht sofort')}
    ${haken('ruck', 'Bildstörung bei Treffern', 'das Bild zuckt kurz bei Rumpfschaden')}
    ${haken('kulisse', 'Systemzeilen in der Laufschrift', 'erfundene Prüf- und Debug-Zeilen des Geräts zwischen den Meldungen, reine Kulisse')}
    ${haken('ton', 'Töne', 'Tasten, Laufschrift und Warnungen')}
    <div class="or"><button type="button" id="o_voll">Vollbild umschalten</button></div>
  </section>
  <section><h3>Bedienung</h3>
    ${haken('tab', 'Reiter schalten auch das Schiff um', 'ein Tipp auf Flug, Kampf, Scan und die anderen sendet den passenden Modus an das Spiel')}
    ${haken('sperre', 'Bedienung sperren', 'Tasten und Listen senden nichts, Reiter und Blätter bleiben frei')}
    <p class="oh">Jede Taste löst genau eine Aktion aus, und nur durch deinen Tipp. Notausstieg, Schleudersitz und Fracht abwerfen brauchen einen gehaltenen Druck.</p>
  </section>
  <section><h3>Hinweise</h3>
    ${haken('pw', 'Warnung bei Bergbau und Bergung ohne Energie', 'zeigt nur an, schaltet nichts')}
    ${haken('qab', 'Warnung bei abgebrochenem Quantensprung', 'großer roter Hinweis für drei Sekunden, mögliche Interdiction')}
    ${haken('navh', 'Hinweis, wenn der NAV-Modus nicht bereit wird', 'mögliche Quantum-Sperre')}
    <h4>AFK-Erinnerung</h4>
    <p class="oh">Nur eine Erinnerung: Karte und Ton, wenn SC Cockpit länger keine Eingabe von dir erkennt. Von selbst drückt SC Cockpit nichts, denn Automatik verbieten die Regeln von RSI. Ob Winken oder Ping vor dem Kick schützt, ist nicht belegt. Sicher ist, dich selbst zu bewegen.</p>
    ${haken('afk', 'AFK-Erinnerung')}
    ${haken('afkt', 'Ton zur AFK-Erinnerung')}
    <div class="or"><label for="o_afkm">Erinnern nach Minuten</label><input id="o_afkm" type="number" min="1" max="60" step="1" inputmode="numeric"></div>
  </section>
  <section><h3>Verbindung und Demo</h3>
    <p id="o_stat">–</p>
    <p id="o_temp" class="oh warn" hidden>Das Programm läuft aus einem temporären Ordner, vermutlich direkt aus dem Archiv. Entpacke es in einen eigenen Ordner und starte es von dort.</p>
    <div id="o_pass" hidden>
      <label for="o_ipass">Telemetrie-Passphrase aus dem Spiel</label>
      <div class="or"><input id="o_ipass" type="text" autocomplete="off" spellcheck="false" maxlength="128" placeholder="wort-wort-wort"><button type="button" id="o_bpass">Speichern</button></div>
      <p class="oh">Normalerweise liest SC Cockpit sie selbst aus dem Spielprofil. Nur eintragen, wenn die Verbindung abgelehnt wird. Du findest sie im Spiel unter Optionen, Comms, FOIP, VR &amp; Head Tracking.</p>
    </div>
    ${haken('demo', 'Demo-Daten zeigen', 'Beispieldaten ohne Spiel')}
    <div id="o_vor" hidden>
      <h4>In der Demo vorführen</h4>
      <div class="or"><button type="button" data-vor="tod">Tod</button><button type="button" data-vor="rakete">Raketenwarnung</button><button type="button" data-vor="inter">Schiff mit Interdiction</button></div>
    </div>
  </section>
  <section id="o_lokal" hidden><h3>Programm</h3>
    ${haken('netz', 'Netzmodus', 'für Tablet und Handy im Heimnetz')}
    ${haken('vollb', 'Im Vollbild öffnen')}
    ${haken('auto', 'Dashboard beim Programmstart öffnen')}
    ${haken('akt', 'Tasten dürfen Spielaktionen auslösen')}
    <label for="o_mon">Monitor für das Dashboard</label><div class="or"><select id="o_mon"></select></div>
    <div class="or"><a class="ok2" href="/verbinden" target="_blank" rel="noopener">Tablet verbinden</a><a class="ok2" href="/api/diagnose" download>Diagnose speichern</a></div>
    <p class="oh">Die Diagnose zeigt, was aus der Game.log erkannt wurde. Sie enthält keine Passphrase und keine Spielernamen.</p>
    ${haken('mess', 'Messprotokoll', 'für die Suche nach Hängern')}
    <p class="oh">Schreibt alle paar Sekunden mit, wie flüssig Spiel und Anzeigen laufen. Bleibt auf diesem PC, ohne Namen, Kontostand und Ort.</p>
    <div class="or"><a class="ok2" href="/api/messung" download>Messprotokoll speichern</a></div>
    <h4>Discord</h4>
    <p class="oh">Sprachkanal, Mikrofon und Bildschirm teilen im Cockpit bedienen.</p>
    <div class="or"><button type="button" id="o_disc">Discord einrichten</button></div>
    <div id="o_upd" hidden><h4>Updates</h4>
      <p id="o_ustat" role="status"></p>
      <div class="or"><button type="button" id="o_uinst" hidden>Jetzt aktualisieren</button><button type="button" id="o_usuch">Nach Updates suchen</button><a class="ok2" id="o_useite" target="_blank" rel="noopener" hidden>Was ist neu?</a></div>
      ${haken('uauto', 'Beim Start und täglich nach Updates suchen', 'Gefragt wird bei GitHub, Daten über dich werden nicht gesendet')}
      <p class="oh">Einstellungen, Profile und Kassenbuch bleiben bei einem Update erhalten.</p>
    </div>
  </section>
  <section><h3>Info</h3>
    <p id="o_ueber"></p>
    <p class="oh">Inoffizielles Fan-Werkzeug, nicht von Cloud Imperium Games oder Roberts Space Industries. Nur für den privaten, nicht kommerziellen Gebrauch. Telemetrie bleibt auf diesem PC und im Heimnetz.</p>
    <p class="oh">Schriften: Michroma, Share Tech Mono, Saira Stencil One, Oxanium (SIL Open Font License). Grafik: three.js (MIT-Lizenz).</p>
  </section>
</div>
</form>`;

export class Optionen {
  constructor(regie, engine, look) {
    this.r = regie; this.e = engine; this.look = look; this.d = null; this.uhr = 0;
    UPD.zeig = st => this.fuelleUpdate(st);
    UPD.hinweis = (text, schlecht) => regie.melde(text, schlecht ? 'warn' : 'hell');
    PROF.hooks.push(() => { if (this.d) this.fuelleProfile(); }); // ein anderes Gerät hat ein Profil umbenannt
  }
  $(id) { return this.d.querySelector('#o_' + id); }
  sage(text, schlecht) { this.r.kurz(T(text), schlecht ? 'warn' : ''); const s = this.$('stat'); if (s && this.d.open) s.textContent = T(text); }

  auf() {
    if (!this.d) this.baue();
    this.fuelle(); this.d.showModal();
    fetch('/api/info').then(r => r.json()).then(j => this.fuelleInfo(j)).catch(() => {});
    clearInterval(this.uhr); this.uhr = setInterval(() => this.rate(), 1000); this.rate();
  }
  // Was gerade gilt: Stufe, Bildrate, Größe des gerechneten Bildes und die Grenze, die es deckelt
  rate() {
    if (!this.d.open) { clearInterval(this.uhr); return; }
    const e = this.e, grenze = AUFL[e.aufl] ? e.aufl : GUETE[e.guete].aufl;
    this.$('rate').textContent = Tf('Gerade: Stufe {0}, {1} Bilder je Sekunde, Bild {2} × {3} Punkte (Grenze {4})', { hoch: T('Hoch'), mittel: LX('Mittel', 'Medium'), sparsam: T('Sparsam') }[e.guete] || e.guete, Math.round(e.fpsMess.wert), e.bw, e.bh, AUFL_NAME[grenze]);
  }

  baue() {
    const d = this.d = document.createElement('dialog'), r = this.r, E = r.E; d.id = 'opt'; d.setAttribute('aria-labelledby', 'o_h'); d.innerHTML = HTML;
    document.body.appendChild(d); trDom(d);
    const $ = id => this.$(id), ein = (id, f) => { $(id).onchange = e => f(e.target.checked); };
    // Profil
    $('plist').onclick = e => { const b = e.target.closest('[data-n]'); if (b) PROF.select(+b.dataset.n); };
    $('pren').onclick = () => PROF.rename(PROF.n, $('pname').value).then(() => { this.fuelleProfile(); this.sage('Profil umbenannt'); }).catch(() => this.sage('Nicht gespeichert', 1));
    $('pcopyb').onclick = () => { const z = +$('pcopy').value; PROF.flush().then(() => PROF.copy(PROF.n, z)).then(() => this.sage(Tf('Profil kopiert nach „{0}“', PROF.name(z)))).catch(() => this.sage('Nicht gespeichert', 1)); };
    let rs = 0;
    $('preset').onclick = e => { // zweiter Druck bestätigt
      if (!rs) { rs = setTimeout(() => { rs = 0; e.target.textContent = T('Dieses Profil zurücksetzen'); }, 3500); e.target.textContent = T('Wirklich zurücksetzen?'); return; }
      clearTimeout(rs); rs = 0; clearTimeout(PROF.timer); PROF.timer = 0; PROF.reset(PROF.n);
    };
    $('lang').onchange = e => { PROF.flush(); PROF.setLang(e.target.value); };
    // Ansicht: gehört zum Profil. Die Seite der gewählten Ansicht liefert das Programm unter der Startadresse.
    $('llist').innerHTML = ANSICHTEN.map(([id, n]) => `<button type="button" data-l="${id}"${id === this.look ? ' class="on" aria-pressed="true"' : ''}>${esc(T(n))}</button>`).join('');
    $('llist').onclick = e => { const b = e.target.closest('[data-l]'); if (!b || b.dataset.l === this.look) return; PROF.d.look = b.dataset.l; PROF.save(); PROF.go(); };
    ein('wahl', an => { PROF.d.wahl = an ? 1 : 0; PROF.save(); });
    // Darstellung
    $('farbe').innerHTML = SCHEMATA.map(s => `<button type="button" data-v="${s.id}"><i style="background:${s.f.klar}"></i>${esc(T(s.name))}</button>`).join('');
    $('farbe').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; r.setze({ farbe: b.dataset.v }); this.fuelle(); };
    $('guete').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; r.setze({ guete: b.dataset.v }); this.fuelle(); this.rate(); };
    $('aufl').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; r.setze({ aufl: b.dataset.v }); this.fuelle(); this.rate(); };
    ein('glatt', an => r.setze({ glatt: an })); ein('ruhig', an => r.setze({ ruhig: an })); ein('ruck', an => r.setze({ ruck: an })); ein('kulisse', an => r.setze({ kulisse: an })); ein('ton', an => { r.setze({ ton: an }); $('ton').checked = TON.an; });
    $('voll').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
    if (!document.fullscreenEnabled) $('voll').hidden = true;
    // Bedienung, Hinweise
    ein('tab', an => r.setze({ tabAkt: an })); ein('sperre', an => r.setze({ sperre: an }));
    ein('pw', an => r.setze({ pw: an })); ein('qab', an => r.setze({ qab: an })); ein('navh', an => r.setze({ navh: an }));
    const afk = () => { AFK.setze({ an: $('afk').checked, min: +$('afkm').value || 8, ton: $('afkt').checked }); $('afkm').value = AFK.c.min; };
    $('afk').onchange = $('afkm').onchange = $('afkt').onchange = afk;
    // Verbindung, Demo
    ein('demo', an => { r.demo(an); if (!an && new URLSearchParams(location.search).has('demo')) history.replaceState(null, '', location.pathname); this.fuelle(); }); // sonst brächte ein Neuladen mit ?demo die Demo zurück
    $('vor').onclick = e => { const b = e.target.closest('[data-vor]'); if (!b) return; d.close(); r.demoZeige(b.dataset.vor); };
    $('bpass').onclick = () => post('/api/passphrase', { p: $('ipass').value }).then(j => { this.sage(j.ok ? 'Passphrase gespeichert, verbinde neu' : j.grund, !j.ok); if (j.ok) $('ipass').value = ''; }).catch(() => this.sage('Nicht gespeichert', 1));
    // Programm (nur am PC, an dem es läuft)
    const stelle = body => post('/api/einstellungen', body).then(j => this.fuelleInfo(j)).catch(() => this.sage('Einstellung nicht gespeichert', 1));
    $('mon').onchange = e => stelle({ monitor: e.target.value });
    ein('vollb', an => stelle({ vollbild: an })); ein('auto', an => stelle({ oeffnen: an ? 'app' : 'nein' })); ein('akt', an => stelle({ aktionen: an })); ein('mess', an => stelle({ messen: an })); ein('netz', an => stelle({ netz: an }));
    $('disc').onclick = () => { d.close(); DC.oeffnen(); };
    $('usuch').onclick = () => UPD.hole({ tu: 'suchen' }); $('uinst').onclick = () => UPD.hole({ tu: 'installieren' }); ein('uauto', an => UPD.hole({ auto: an }));
    for (const ev of ['dblclick', 'contextmenu']) d.addEventListener(ev, e => e.stopPropagation());
  }
  fuelleProfile() {
    const $ = id => this.$(id);
    $('plist').innerHTML = [1, 2, 3].map(i => `<button type="button" data-n="${i}" class="${i === PROF.n ? 'on' : ''}">${esc(PROF.name(i))}</button>`).join('');
    $('pname').value = SCC.namen[PROF.n - 1] || ''; $('pname').placeholder = PROF.name(PROF.n);
    $('pcopy').innerHTML = [1, 2, 3].filter(i => i !== PROF.n).map(i => `<option value="${i}">${esc(PROF.name(i))}</option>`).join('');
  }
  statusText() { const st = W.demo ? 'demo' : W.status; return (W.demo ? T('Demo-Daten aktiv.') + ' ' : '') + T(STATUS_MENUE[W.status] || st); }
  fuelle() {
    const $ = id => this.$(id), E = this.r.E;
    this.fuelleProfile();
    $('lang').value = SCC.sprache || 'auto'; $('wahl').checked = PROF.d.wahl !== 0;
    for (const [id, wert] of [['farbe', E.farbe], ['guete', E.guete || 'auto'], ['aufl', AUFL[E.aufl] ? E.aufl : 'auto']]) for (const b of $(id).children) { const an = b.dataset.v === wert; b.classList.toggle('on', an); b.setAttribute('aria-pressed', an); }
    $('glatt').checked = !!E.glatt; $('ruhig').checked = !!E.ruhig; $('ruhig').disabled = RUHIG.geraet; if (RUHIG.geraet) $('ruhig').checked = true; // das Gerät selbst verlangt weniger Bewegung
    $('ruck').checked = E.ruck !== false; $('kulisse').checked = E.kulisse !== false; $('ton').checked = TON.an; $('tab').checked = !!E.tabAkt; $('sperre').checked = !!E.sperre;
    $('pw').checked = E.pw !== false; $('qab').checked = E.qab !== false; $('navh').checked = E.navh !== false;
    $('afk').checked = AFK.c.an; $('afkm').value = AFK.c.min; $('afkt').checked = AFK.c.ton;
    $('demo').checked = W.demo; $('vor').hidden = !W.demo; $('stat').textContent = this.statusText();
    $('ueber').textContent = Tf('SC Cockpit {0}. Schiffs-, Waffen- und Gegenstandsdaten: Stand {1}, aus {2}.', SCC.v, DATEN.stand || T('unbekannt'), DATEN.quelle || T('unbekannt'));
  }
  fuelleInfo(j) {
    if (!this.d || !j) return; const $ = id => this.$(id);
    $('lokal').hidden = !j.lokal; $('pass').hidden = !j.lokal; $('temp').hidden = !j.temp;
    const src = T({ profil: 'Passphrase aus dem Spielprofil gelesen.', eingabe: 'Passphrase von Hand eingetragen.', keine: '' }[j.passphrase] || '');
    $('stat').textContent = this.statusText() + (src ? ' ' + src : '') + (j.kanaele && j.kanaele.length ? ' ' + T('Gefunden:') + ' ' + j.kanaele.join(', ') + '.' : '');
    if (!j.lokal) return;
    if (j.update) UPD.setze(j.update);
    const mons = j.monitore || [];
    $('mon').innerHTML = '<option value="auto">' + esc(T('Automatisch (hochkant bevorzugt)')) + '</option>' + mons.map(m => `<option value="${m.i}">Monitor ${m.i}: ${m.w} × ${m.h}${m.haupt ? ', ' + esc(T('Hauptmonitor')) : ''}</option>`).join('');
    $('mon').value = j.monitor || 'auto';
    $('vollb').checked = !!j.vollbild; $('auto').checked = j.oeffnen !== 'nein'; $('akt').checked = !!j.aktionen; $('netz').checked = !!j.netz; $('mess').checked = !!j.messen;
  }
  fuelleUpdate(st) {
    if (!this.d || !st) return; const $ = id => this.$(id);
    $('upd').hidden = !st.aktiv; if (!st.aktiv) return;
    $('ustat').textContent = UPD.text(st);
    $('uinst').hidden = !st.neu; $('uinst').disabled = $('usuch').disabled = !!st.phase;
    $('useite').hidden = !st.seite; if (st.seite) $('useite').href = st.seite;
    $('uauto').checked = !!st.auto;
  }
}
