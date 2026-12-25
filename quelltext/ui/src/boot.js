// ---------------------------------------------------------------- Menü und Start
const post = (url, body) => fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}).then(r => r.json());
const STATE_MENU = {connected: 'Verbunden mit dem Spiel.', game_offline: 'Wartet auf das Spiel.', need_passphrase: 'Keine Passphrase gefunden.', auth_failed: 'Das Spiel hat die Passphrase abgelehnt.', no_passphrase_yet: 'Das Spiel hat noch keine Passphrase erzeugt.',
  schema_mismatch: 'Die Daten passen nicht zur Spielversion.', bridge_offline: 'Das Programm SC Cockpit ist nicht erreichbar.', starting: 'Startet.', demo: 'Demo.'};
function fillLayouts() {
  const g = $id('grid'), o = g.clientWidth >= g.clientHeight ? 'q' : 'h', sel = $id('olay');
  const auto = CFG.lay[o] ? fitPresetAuto(o) : LAY;
  sel.innerHTML = '<option value="">' + esc(T('Automatisch')) + ' (' + esc(T(auto.t)) + ')</option>' + PRESETS.filter(p => p.o === o).map(p => `<option value="${p.id}">${esc(T(p.t))}</option>`).join('')
    + (CFG.frei[o] || Object.keys(CFG.frei).some(k => k.indexOf(o + '|') === 0) ? `<option value="frei">${esc(T('Eigene Anordnung'))}</option>` : '');
  sel.value = CFG.lay[o] || '';
  sel.onchange = () => { if (ST.edit) editStop(); if (sel.value) CFG.lay[o] = sel.value; else delete CFG.lay[o]; saveCfg(); applyLayout(); };
}
// Aufteilung, die die Automatik für dieses Format wählen würde (für die Beschriftung im Menü)
function fitPresetAuto(o) { const keep = CFG.lay[o]; delete CFG.lay[o]; const b = gridBox(), p = fitPreset(b.W, b.H, b.rem); CFG.lay[o] = keep; return p; }
function fillProfiles() {
  $id('bprof').textContent = PROF.name(PROF.n);
  $id('plist').innerHTML = [1, 2, 3].map(i => `<button type="button" data-n="${i}" class="${i === PROF.n ? 'on' : ''}">${esc(PROF.name(i))}</button>`).join('');
  $id('pname').value = SCC.namen[PROF.n - 1] || '';
  $id('pname').placeholder = PROF.name(PROF.n);
  $id('pcopy').innerHTML = [1, 2, 3].filter(i => i !== PROF.n).map(i => `<option value="${i}">${esc(PROF.name(i))}</option>`).join('');
}
function fillInfo(j) {
  ST.info = j;
  $id('mlocal').hidden = !j.lokal; $id('mpass').hidden = !j.lokal; $id('mtemp').hidden = !j.temp;
  const src = T({profil: 'Passphrase aus dem Spielprofil gelesen.', eingabe: 'Passphrase von Hand eingetragen.', keine: ''}[j.passphrase] || '');
  $id('mstat').textContent = (ST.demo ? T('Demo-Daten aktiv.') + ' ' : '') + T(STATE_MENU[ST.state] || ST.state) + (src ? ' ' + src : '') + (j.kanaele && j.kanaele.length ? ' ' + T('Gefunden:') + ' ' + j.kanaele.join(', ') + '.' : '');
  if (!j.lokal) return;
  if (j.update) UPD.setze(j.update);
  const mons = j.monitore || [];
  $id('omon').innerHTML = '<option value="auto">' + esc(T('Automatisch (hochkant bevorzugt)')) + '</option>' + mons.map(m => `<option value="${m.i}">Monitor ${m.i}: ${m.w} × ${m.h}${m.haupt ? ', ' + esc(T('Hauptmonitor')) : ''}</option>`).join('');
  $id('omon').value = j.monitor || 'auto';
  $id('ovoll').checked = !!j.vollbild; $id('oauto').checked = j.oeffnen !== 'nein'; $id('oakt').checked = !!j.aktionen; $id('onetz').checked = !!j.netz; $id('omess').checked = !!j.messen;
}
// Auswahlreihen im Menü (Farbe, Bildrate, Nachfrage): ein Tipp wählt, die Reihe zeigt den Stand
function wahlZeig(id, v) { for (const b of $id(id).children) { const on = b.dataset.v === String(v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
function wahlReihe(id, fn) { $id(id).onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; wahlZeig(id, b.dataset.v); fn(b.dataset.v); }; }
function openMenu() {
  fillLayouts(); fillProfiles();
  wahlZeig('ofs', CFG.fs); wahlZeig('ohz', CFG.hz); $id('oton').checked = !!CFG.ton; $id('owahl').checked = PROF.d.wahl !== 0; $id('opw').checked = CFG.pw !== false; $id('oqab').checked = CFG.qab !== false; $id('onavh').checked = CFG.navh !== false; $id('oanim').checked = CFG.anim !== false; $id('oanim').disabled = CALM; $id('odemo').checked = ST.demo;
  $id('oruck').checked = !!CFG.ruck; $id('oruck').disabled = CALM; wahlZeig('owart', CFG.wart === 'immer' || CFG.wart === 'aus' ? CFG.wart : 'zone'); $id('olang').value = SCC.sprache || 'auto';
  $id('oafk').checked = AFK.c.an; $id('oafkm').value = AFK.c.min; $id('oafkt').checked = AFK.c.ton;
  $id('mabout').textContent = Tf('SC Cockpit {0}. Schiffs-, Waffen- und Gegenstandsdaten: Stand {1}, aus {2}.', VER, STAND || T('unbekannt'), WD.meta && WD.meta.quelle || T('unbekannt'));
  $id('mstat').textContent = (ST.demo ? T('Demo-Daten aktiv.') + ' ' : '') + T(STATE_MENU[ST.state] || ST.state);
  $id('menu').showModal();
  if (location.protocol !== 'file:') fetch('/api/info').then(r => r.json()).then(fillInfo).catch(() => {});
}
function fillUpdate(st) {
  $id('mupd').hidden = !st.aktiv; if (!st.aktiv) return;
  $id('ustat').textContent = UPD.text(st);
  $id('uinst').hidden = !st.neu; $id('uinst').disabled = $id('usuch').disabled = !!st.phase;
  $id('useite').hidden = !st.seite; if (st.seite) $id('useite').href = st.seite;
  $id('uauto').checked = !!st.auto;
}
function wireMenu() {
  DC.start($id('bprof'));
  $id('bdisc').onclick = () => { $id('menu').close(); DC.oeffnen(); };
  UPD.zeig = fillUpdate; UPD.hinweis = msg;
  $id('usuch').onclick = () => UPD.hole({tu: 'suchen'});
  $id('uinst').onclick = () => UPD.hole({tu: 'installieren'});
  $id('uauto').onchange = e => UPD.hole({auto: e.target.checked});
  $id('bmenu').onclick = openMenu;
  const setting = body => post('/api/einstellungen', body).then(fillInfo).catch(() => msg('Einstellung nicht gespeichert', 1));
  wahlReihe('ofs', v => { CFG.fs = v; document.documentElement.dataset.fs = CFG.fs; saveCfg(); });
  wahlReihe('ohz', v => { CFG.hz = +v || 10; saveCfg(); if (ST.demo) startDemo(); else connect(); });
  $id('oton').onchange = e => { CFG.ton = e.target.checked; saveCfg(); if (CFG.ton) beep(); };
  $id('oanim').onchange = e => { CFG.anim = e.target.checked; saveCfg(); for (const m of MFDS) { m.idle(); m.update(true); } };
  $id('oruck').onchange = e => { CFG.ruck = e.target.checked; saveCfg(); if (CFG.ruck) shake(); };
  wahlReihe('owart', v => { CFG.wart = v; saveCfg(); note(); });
  $id('opw').onchange = e => { CFG.pw = e.target.checked; saveCfg(); if (M.ok) { derive(M.f); for (const m of MFDS) m.update(true); } };
  $id('oqab').onchange = e => { CFG.qab = e.target.checked; saveCfg(); };
  $id('onavh').onchange = e => { CFG.navh = e.target.checked; saveCfg(); };
  const afk = () => { AFK.setze({an: $id('oafk').checked, min: +$id('oafkm').value || 8, ton: $id('oafkt').checked}); $id('oafkm').value = AFK.c.min; };
  $id('oafk').onchange = $id('oafkm').onchange = $id('oafkt').onchange = afk;
  $id('olang').onchange = e => { PROF.flush(); PROF.setLang(e.target.value); };
  $id('bedit').onclick = () => { $id('menu').close(); editStart(); };
  // Ansicht: gehört zum Profil. Die Seite der gewählten Ansicht liefert das Programm unter der Startadresse.
  $id('llist').onclick = e => { const b = e.target.closest('[data-l]'); if (!b || SCC.ohne || b.dataset.l === 'mfd') return; PROF.d.look = b.dataset.l; PROF.save(); PROF.go(); };
  $id('owahl').onchange = e => { PROF.d.wahl = e.target.checked ? 1 : 0; PROF.save(); };
  // Profile: wählen, umbenennen, kopieren, zurücksetzen
  $id('bprof').onclick = openMenu;
  PROF.hooks.push(fillProfiles); // ein anderes Gerät hat ein Profil umbenannt
  $id('plist').onclick = e => { const b = e.target.closest('[data-n]'); if (b) PROF.select(+b.dataset.n); };
  $id('pren').onclick = () => PROF.rename(PROF.n, $id('pname').value).then(() => { fillProfiles(); msg('Profil umbenannt'); }).catch(() => msg('Nicht gespeichert', 1));
  $id('pcopyb').onclick = () => { const z = +$id('pcopy').value; PROF.flush().then(() => PROF.copy(PROF.n, z)).then(() => msg(Tf('Profil kopiert nach „{0}“', PROF.name(z)))).catch(() => msg('Nicht gespeichert', 1)); };
  let rs = 0;
  $id('preset').onclick = e => { // zweiter Druck bestätigt
    if (!rs) { rs = setTimeout(() => { rs = 0; e.target.textContent = T('Dieses Profil zurücksetzen'); }, 3500); e.target.textContent = T('Wirklich zurücksetzen?'); return; }
    clearTimeout(rs); rs = 0; clearTimeout(PROF.timer); PROF.timer = 0; PROF.reset(PROF.n);
  };
  // Die Karte fragt nur. Ausgelöst wird etwas erst durch diesen Tastendruck.
  $id('svcGo').onclick = () => { SES.later = true; act('mobiglas'); note(); };
  $id('svcLater').onclick = () => { SES.later = true; note(); };
  $id('odemo').onchange = e => { if (e.target.checked) startDemo(); else stopDemo(); };
  $id('bfull').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  $id('breset').onclick = () => { CFG.assign = {}; saveCfg(); assignPages(true); msg('Alle Seiten stehen wieder auf Standard'); };
  $id('bpass').onclick = () => post('/api/passphrase', {p: $id('ipass').value}).then(j => { msg(j.ok ? 'Passphrase gespeichert, verbinde neu' : j.grund, !j.ok); if (j.ok) $id('ipass').value = ''; }).catch(() => msg('Nicht gespeichert', 1));
  $id('omon').onchange = e => setting({monitor: e.target.value});
  $id('ovoll').onchange = e => setting({vollbild: e.target.checked});
  $id('oauto').onchange = e => setting({oeffnen: e.target.checked ? 'app' : 'nein'});
  $id('oakt').onchange = e => setting({aktionen: e.target.checked});
  $id('omess').onchange = e => setting({messen: e.target.checked});
  $id('onetz').onchange = e => setting({netz: e.target.checked});
}
function boot() {
  if (GONE) return; // diese Seite wird gerade durch die klassische Ansicht ersetzt
  document.documentElement.dataset.fs = CFG.fs;
  trDom(document.body); // feste Texte der Seite in der gewählten Sprache
  $id('ver').textContent = 'SC Cockpit ' + VER;
  buildModeBar(); wireMenu(); fillProfiles(); applyLayout(); modeBar();
  offline.apply(null, STATE_TXT.starting);
  loadData().then(() => { for (const m of MFDS) m.update(true); });
  connect();
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(applyLayout, 160); });
  setInterval(topBar, 20000);
  AFK.start({daten: () => M.ok ? M.f : null, zuFuss: () => M.foot, kann: can, act});
}
boot();
