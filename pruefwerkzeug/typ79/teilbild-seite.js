/* Prüfung „Teilbild gleich Vollbild“ für Typ-79-C (läuft in der Seite, teilbild.cjs fügt sie ein).
   Das Gerät malt wie im Betrieb nur, was sich geändert hat (FILM.teilweise). Nach jedem Bild wird verglichen:
   - T: Was auf der Grafikkarte liegt (Textur des Schirms), muss Punkt für Punkt die Zeichnung sein.
   - V: Nach einer Prüfung aller Fenster (zehnmal je Sekunde) muss die Zeichnung dieselbe sein, die ein ganz neu gemaltes Bild ergibt.
   - S: Zwischen zwei Prüfungen gilt das für die Felder, die mit jedem Bild weiterlaufen (Grafik des Blatts, Herzlinie, Laufschrift). */
window.GLEICH = (() => {
  const E = TYP79.engine, R = TYP79.regie, D = TYP79.DEMO, g = () => R.akt, gl = E.renderer.getContext(), fbo = gl.createFramebuffer();
  let zeit = E.zeit + 0.05, bilder = 0;
  const basis = Date.now(), echt = Date.now.bind(Date); Date.now = () => basis + Math.round(zeit * 1000);   // die Uhr der Seite folgt der Uhr des Prüfstands
  clearInterval(R.demoUhr); R.demoUhr = 0;
  const zeige = (seite, blatt) => { if (R.E.seite !== seite) R.reiter(seite); if (blatt) { R.blattWahl[R.V.seite] = blatt; R.stand(); } };
  function textur(r) {
    const p = E.renderer.properties.get(r.tex), tx = p && p.__webglTexture; if (!tx) return null;
    const w = r.cv.width, h = r.cv.height, buf = new Uint8Array(w * h * 4), alt = gl.getParameter(gl.FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); gl.bindFramebuffer(gl.FRAMEBUFFER, alt);
    return buf;
  }
  // Unterschiede zweier Bilder im Rechteck P (Punkte der Zeichenfläche). kopf: b steht auf dem Kopf (Textur).
  function unterschied(a, b, w, h, P, kopf) {
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, max = 0;
    for (let y = P[1]; y < P[3]; y++) { const ia = y * w * 4, ib = (kopf ? h - 1 - y : y) * w * 4;
      for (let x = P[0]; x < P[2]; x++) { const i = ia + x * 4, j = ib + x * 4, d = Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2]));
        if (d) { n++; if (d > max) max = d; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } }
    return n ? { n, max, kasten: [x0, y0, x1 + 1, y1 + 1] } : null;
  }
  function bild(dtS) {
    zeit = Math.round((zeit + dtS) * 1e6) / 1e6; window.FILM = { t: zeit, teilweise: true };
    const dt = Math.min(0.1, Math.max(0, zeit - E.letzte)); E.letzte = zeit; E.zeit = zeit; E.bildNr++;
    if (bilder++ % 3 === 0) R.paket(D.paket());   // Daten kommen zehnmal je Sekunde
    for (const f of E.vorBild) f(zeit, dt); for (const r of E.roehren) r.leuchte(dt, zeit);
  }
  // n Bilder im Takt von 1/30 s. art 'v': nach jeder Prüfung vergleichen. art 's': auch nach den Bildern dazwischen. Sonst nur laufen.
  function lauf(n, art, wo) {
    const befunde = []; let pruefungen = 0, zwischen = 0, tex = 0; const G0 = g(), g0 = { ...G0.r.geladen };
    for (let i = 0; i < n; i++) {
      bild(1 / 30);
      const G = g(), r = G.r, w = r.cv.width, h = r.cv.height, ganz = [0, 0, w, h];
      if (!art) continue;
      const A = r.ctx.getImageData(0, 0, w, h).data, T = textur(r);
      if (T) { tex++; const u = unterschied(A, T, w, h, ganz, false); if (u) befunde.push({ wo, bild: i, was: 'T Textur gegen Zeichnung', ...u }); }
      const warPruef = G.letztVoll === zeit;
      if (!warPruef && (art !== 's' || G.letztBild !== zeit)) continue;   // in der sparsamen Stufe malt nicht jedes Zwischenbild
      const I = G.bannerInfo, ueber = G.todAn || !!(I && !I.klein), def = G.V.def, felder = [];
      if (warPruef) felder.push(['ganz', ganz]);
      else {
        if (ueber) felder.push(['blatt', G.pix(G.L.F.blatt)]); else if (!def || !{ kampf: 1, scan: 1, arbeit: 1 }[def.g]) felder.push(['bild', G.bildFeld()]);
        felder.push(['herz', G.pix(G.herzOrt())]);
        if (G.fs.schreibt) felder.push(['schrift', G.schriftFeld()]);
      }
      G.male(zeit, true);
      const B = r.ctx.getImageData(0, 0, w, h).data; let gleich = true;
      for (const [name, P] of felder) { const u = unterschied(A, B, w, h, P, false); if (u && u.n > 50 && !window.GLEICH_BILD) { const K0 = u.kasten, K = [Math.max(0, K0[0] - 60), Math.max(0, K0[1] - 60), Math.min(w, K0[2] + 60), Math.min(h, K0[3] + 60)], cw = K[2] - K[0], ch = K[3] - K[1],   // mit 60 Punkten Rand: So ist zu sehen, wo der Befund liegt
        cv = document.createElement('canvas'); cv.width = cw; cv.height = ch * 2; const cc = cv.getContext('2d'), mk = Q => { const d = cc.createImageData(cw, ch); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = ((K[1] + y) * w + K[0] + x) * 4, j = (y * cw + x) * 4; d.data[j] = Q[i]; d.data[j + 1] = Q[i + 1]; d.data[j + 2] = Q[i + 2]; d.data[j + 3] = 255; } return d; }; cc.putImageData(mk(A), 0, 0); cc.putImageData(mk(B), 0, ch); window.GLEICH_BILD = cv.toDataURL('image/png'); }
        if (u) { gleich = false; befunde.push({ wo, bild: i, was: (warPruef ? 'V Prüfung' : 'S Zwischenbild') + ' gegen neu gemalt, ' + name, ...u }); } }
      if (warPruef) pruefungen++; else zwischen++;
      if (warPruef && gleich) r.schmutz = false;   // die Zeichnung hat sich nicht geändert: Die Textur stimmt schon, das nächste Bild lädt wieder nur Teile
    }
    const G1 = g().r.geladen;
    return { befunde, pruefungen, zwischen, tex, geladen: G0 === g() ? { ganz: G1.ganz - g0.ganz, teile: G1.teile - g0.teile, anteil: (G1.punkte - g0.punkte) / (n * g().r.cv.width * g().r.cv.height) } : null };
  }
  const info = () => { const r = g().r; return { bild: [E.bw, E.bh], zeichnung: [r.cv.width, r.cv.height], sx: r.sx, sy: r.sy, hoch: E.hoch, mipImmer: r.mipImmer }; };
  return { bild, lauf, zeige, info, D, R, g, E, zeit: () => zeit, echt };
})();
