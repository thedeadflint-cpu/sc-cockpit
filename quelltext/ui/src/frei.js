// ---------------------------------------------------------------- Freie Anordnung: Bearbeiten
// Anzeigen verschieben (ziehen), Größe ändern (Ecke unten rechts), hinzufügen und entfernen.
// Die festen Aufteilungen bleiben die Vorgabe; wer hier etwas ändert, bekommt daraus eine eigene Anordnung.
const tileH = t => t.w * HR;
const hitT = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + tileH(b) - 0.01 && b.y < a.y + tileH(a) - 0.01;
// settle schiebt Anzeigen nach unten, die von der bewegten überdeckt würden, und rückt alles an den oberen Rand.
function settle(tiles, moved) {
  const placed = moved ? [moved] : [];
  for (const t of tiles.filter(t => t !== moved).sort((a, b) => a.y - b.y || a.x - b.x)) {
    for (let guard = 0; guard < 60; guard++) { const h = placed.find(p => hitT(p, t)); if (!h) break; t.y = h.y + tileH(h); }
    placed.push(t);
  }
  const top = Math.min.apply(null, tiles.map(t => t.y));
  if (top > 0) for (const t of tiles) t.y -= top;
}
// closeGap: nach dem Entfernen rücken die Anzeigen auf, die unter der entfernten lagen. Andere Lücken bleiben, wie sie sind.
function closeGap(tiles, gone) {
  const h = tileH(gone), under = t => t.x < gone.x + gone.w - 0.01 && gone.x < t.x + t.w - 0.01;
  for (const t of tiles.filter(t => t.y >= gone.y + h - 0.01 && under(t)).sort((a, b) => a.y - b.y)) {
    let y = Math.max(0, t.y - h);
    for (const o of tiles) if (o !== t && o.x < t.x + t.w - 0.01 && t.x < o.x + o.w - 0.01 && o.y + tileH(o) <= t.y + 0.01) y = Math.max(y, o.y + tileH(o));
    t.y = Math.min(t.y, y);
  }
}
// snap: an Kanten anderer Anzeigen einrasten, sonst auf ganze Einheiten
function snap(v, cands, lim) { let best = Math.round(v), d = lim; for (const c of cands) { const dd = Math.abs(c - v); if (dd < d) { d = dd; best = c; } } return best; }
function editCommit() {
  const key = ED.scope === 'mode' ? ORI + '|' + ST.mode : ORI;
  CFG.lay[ORI] = 'frei';
  CFG.frei[key] = ED.tiles.map(t => ({x: Math.round(t.x * 100) / 100, y: Math.round(t.y * 100) / 100, w: t.w}));
  saveCfg();
}
function editBar() {
  let bar = $id('edbar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'edbar'; $id('modes').after(bar); 
    // Auf das Loslassen reagieren: direkt nach einem Ziehen mit dem Finger liefert der Browser nicht immer einen Klick.
    bar.addEventListener('pointerup', e => { ED.up = performance.now(); editClick(e); });
    bar.addEventListener('click', e => { if (performance.now() - (ED.up || 0) > 700) editClick(e); }); // Tastatur
  }
  const name = (MODES.find(m => m[0] === ST.mode) || ['', ''])[1];
  bar.innerHTML = `<b>${esc(T('Anzeigen anordnen'))}</b><span>${esc(T('Ziehen verschiebt, die Ecke unten rechts ändert die Größe.'))}</span>`
    + `<button type="button" data-e="add"${ED.tiles.length >= 12 ? ' disabled' : ''}>${esc(T('Anzeige hinzufügen'))}</button>`
    + `<button type="button" data-e="scope" title="${esc(T('Gilt die Anordnung für alle Ansichten oder nur für diese?'))}">${esc(ED.scope === 'mode' ? Tf('Gilt nur für „{0}“', T(name)) : T('Gilt für alle Ansichten'))}</button>`
    + `<button type="button" data-e="std">${esc(T(ED.ask ? 'Wirklich zurücksetzen?' : 'Standard'))}</button>`
    + `<button type="button" data-e="done" class="pri">${esc(T('Fertig'))}</button>`;
}
function editClick(e) {
  const b = e.target.closest('[data-e]'); if (!b) return;
  const a = b.dataset.e;
  if (a !== 'std') ED.ask = false;
  if (a === 'done') return editStop();
  if (a === 'add') { // neue Anzeige in die erste Lücke, sonst unten anfügen
    const ws = ED.tiles.map(t => t.w).sort((x, y) => x - y), w = ws[ws.length >> 1] || 20, nt = {x: 0, y: 0, w};
    const ys = [0].concat(ED.tiles.map(t => t.y + tileH(t))).sort((x, y) => x - y), xs = [0].concat(ED.tiles.map(t => t.x + t.w)).sort((x, y) => x - y);
    let ok = false;
    for (const y of ys) { for (const x of xs) { if (x + w > UW + 0.01) continue; nt.x = x; nt.y = y; if (!ED.tiles.some(t => hitT(t, nt))) { ok = true; break; } } if (ok) break; }
    if (!ok) { nt.x = 0; nt.y = Math.max.apply(null, ED.tiles.map(t => t.y + tileH(t))); }
    ED.tiles.push(nt); editCommit(); applyLayout(); editBar();
    return;
  }
  if (a === 'scope') {
    if (ED.scope === 'mode') { ED.scope = 'all'; delete CFG.frei[ORI + '|' + ST.mode]; } else ED.scope = 'mode';
    editCommit(); editBar();
    return;
  }
  if (a === 'std') { // zurück zu den festen Aufteilungen; zweiter Druck bestätigt
    if (!ED.ask) { ED.ask = true; editBar(); setTimeout(() => { if (ED.ask) { ED.ask = false; if (ST.edit) editBar(); } }, 3500); return; }
    ED.ask = false;
    delete CFG.lay[ORI];
    for (const k of Object.keys(CFG.frei)) if (k === ORI || k.indexOf(ORI + '|') === 0) delete CFG.frei[k];
    saveCfg(); editStop();
  }
}
// editHandles legt über jede Anzeige eine Griff-Fläche. Die Tasten der Anzeige ruhen so lange.
function editHandles() {
  MFDS.forEach((m, i) => {
    let h = m.el.querySelector('.ed');
    if (!h) { h = document.createElement('div'); h.className = 'ed'; h.innerHTML = '<b></b><button type="button" class="edx" aria-label="' + esc(T('Anzeige entfernen')) + '">×</button><i class="edh"></i>'; m.el.appendChild(h); h.addEventListener('pointerdown', e => editDown(e, m)); }
    h.firstChild.textContent = (i + 1) + '  ' + T(m.page ? m.page.t : '');
    h.querySelector('.edx').hidden = MFDS.length < 2;
  });
}
function editDown(e, m) {
  const i = MFDS.indexOf(m), tl = ED.tiles[i]; if (!tl) return;
  e.preventDefault();
  if (e.target.closest('.edx')) { // Anzeige entfernen: die Seitenwahl der folgenden rückt mit auf
    const gone = ED.tiles.splice(i, 1)[0];
    for (const key of Object.keys(CFG.assign)) { if (key.indexOf(ORI + '|') !== 0) continue; const ov = CFG.assign[key], nv = {}; for (const k of Object.keys(ov)) { const n = +k; if (n < i) nv[n] = ov[k]; else if (n > i) nv[n - 1] = ov[k]; } CFG.assign[key] = nv; }
    closeGap(ED.tiles, gone); settle(ED.tiles, null); editCommit(); applyLayout(); editBar();
    return;
  }
  const size = !!e.target.closest('.edh'), k = TILES.k, sx = e.clientX, sy = e.clientY, st = {x: tl.x, y: tl.y, w: tl.w}, el = m.el, hnd = e.currentTarget;
  const others = ED.tiles.filter(t => t !== tl);
  hnd.setPointerCapture(e.pointerId); el.classList.add('drag');
  const move = ev => {
    const dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
    if (size) {
      const cand = others.map(t => t.x + t.w - st.x).concat(others.map(t => t.x - st.x), [UW - st.x]).filter(v => v >= WMIN);
      tl.w = clamp(snap(st.w + Math.max(dx, dy / HR), cand, 1.2), WMIN, UW - st.x);
    } else {
      const cx = [0, UW - tl.w], cy = [0];
      for (const t of others) { cx.push(t.x, t.x + t.w, t.x + t.w - tl.w, t.x - tl.w); cy.push(t.y, t.y + tileH(t), t.y + tileH(t) - tileH(tl), t.y - tileH(tl)); }
      tl.x = clamp(snap(st.x + dx, cx, 1.4), 0, UW - tl.w); tl.y = Math.max(0, snap(st.y + dy, cy, 1.4));
    }
    const gap = 0.4 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16), s = el.style; // nur diese eine Anzeige bewegt sich
    s.left = Math.round(TILES.ox + tl.x * k) + 'px'; s.top = Math.round(TILES.oy + tl.y * k) + 'px';
    s.width = Math.floor(tl.w * k - gap) + 'px'; s.height = Math.floor(tl.w * HR * k - gap) + 'px';
  };
  const up = () => {
    hnd.removeEventListener('pointermove', move); hnd.removeEventListener('pointerup', up); hnd.removeEventListener('pointercancel', up);
    el.classList.remove('drag');
    if (tl.x !== st.x || tl.y !== st.y || tl.w !== st.w) {
      // Auf eine andere Anzeige gezogen (mehr als die Hälfte überdeckt): die beiden tauschen die Plätze.
      if (!size) {
        const ov = o => Math.max(0, Math.min(tl.x + tl.w, o.x + o.w) - Math.max(tl.x, o.x)) * Math.max(0, Math.min(tl.y + tileH(tl), o.y + tileH(o)) - Math.max(tl.y, o.y));
        const hit = others.map(o => [ov(o) / Math.min(tl.w * tileH(tl), o.w * tileH(o)), o]).sort((a, b) => b[0] - a[0])[0];
        if (hit && hit[0] > 0.5) { const o = hit[1], ox = o.x, oy = o.y; o.x = clamp(st.x, 0, UW - o.w); o.y = st.y; tl.x = clamp(ox, 0, UW - tl.w); tl.y = oy; }
      }
      settle(ED.tiles, tl); editCommit(); placeTiles();
    }
  };
  hnd.addEventListener('pointermove', move); hnd.addEventListener('pointerup', up); hnd.addEventListener('pointercancel', up);
}
function editStart() {
  if (ST.edit) return;
  ED.tiles = cleanTiles(freeTiles(ORI, ST.mode)) || presetTiles(LAY);
  ED.scope = CFG.lay[ORI] === 'frei' && CFG.frei[ORI + '|' + ST.mode] ? 'mode' : 'all';
  ED.ask = false;
  ST.edit = true;
  document.body.classList.add('edit');
  for (const m of MFDS) m.closePicker(true);
  editBar(); applyLayout();
}
function editStop() {
  if (!ST.edit) return;
  ST.edit = false; ED.tiles = null;
  document.body.classList.remove('edit');
  const bar = $id('edbar'); if (bar) bar.remove();
  for (const m of MFDS) { const h = m.el.querySelector('.ed'); if (h) h.remove(); }
  applyLayout(); modeBar();
}
