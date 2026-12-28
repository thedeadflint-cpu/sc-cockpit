// ---------------------------------------------------------------- Figur unter „Zu Fuß“ als Hologramm
/* Die Figur des Spielers für alle Ansichten: ein flaches Bild von vorn, kein 3D-Körper, nichts dreht sich. Die Tabelle
   (ui/figur.json) setzt das Bauskript hier ein. Sie enthält die Zeichnung als feine Linien, die Flächen der sechs Körperteile
   und ein kleines Graubild der Helligkeit (Platten, Kanten, Fugen). Gemalt wird daraus ein Hologramm wie eine gravierte
   Leuchtscheibe: die Helligkeit in waagerechten Zeilen, darüber die Linien, um alles ein Schein, darunter ein Leuchtsockel.
   Hier steht nur das Malen. Farben, Größe und Ort bestimmt jede Ansicht selbst und reicht sie herein, darum kennt dieser Teil
   keine Farbe. Herkunft der Zeichnung: lizenzen/FIGUR.txt.
   Körperteile: 1 Kopf, 2 Torso, 3 linker Arm (im Bild rechts), 4 rechter Arm, 5 linkes Bein, 6 rechtes Bein.
   Maße der Tabelle: 200 Einheiten je Dezimeter, Ursprung oben links.
     b      Breite und Höhe der Zeichnung
     boden  Höhe der Standfläche (y der Sohlen)
     anker  Bezugspunkte der Beschriftungen, "name": [x, y]
     l      Linien: [Gewicht, Körperteil, Punkte]. Gewicht 3 ist der Umriss, 2 eine Plattenkante, 1 ein aufgemaltes Feld
     t      Flächen je Körperteil, als geschlossene Vielecke
     ton    Helligkeit als Graubild über die ganze Zeichnung (Daten-URL)
   Punkte stehen als x,y-Paare, jedes als Differenz zum Punkt davor. */
const FIGUR = (() => {
  const D = /*FIGUR*/{};
  const B = D.b || [1, 1], BODEN = D.boden || B[1];
  const kette = a => { const p = new Array(a.length); let x = 0, y = 0; for (let i = 0; i + 1 < a.length; i += 2) { x += a[i]; y += a[i + 1]; p[i] = x; p[i + 1] = y; } return p; };
  const LINIEN = (D.l || []).map(l => ({ w: l[0], t: l[1], p: kette(l[2]) }));
  const TEILE = []; for (const k in (D.t || {})) TEILE[+k] = D.t[k].map(kette);
  const N = TEILE.length - 1;   // Zahl der Körperteile
  const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  const misch = (a, b, t) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t));
  const hex = h => { const n = parseInt(String(h).slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  function leinwand(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
  function pfad(g, p, s, ox, oy, zu) { g.moveTo(ox + p[0] * s, oy + p[1] * s); for (let i = 2; i < p.length; i += 2) g.lineTo(ox + p[i] * s, oy + p[i + 1] * s); if (zu) g.closePath(); }

  /* Das Graubild wird einmal geladen und zu einer Maske: Helligkeit wird Deckkraft. Bis dahin (und falls der Browser das Bild
     nicht lesen kann) malt bild() die Flächen gleichmäßig. bereit(f) ruft f, sobald das Bild da ist, und sagt, ob es schon da ist. */
  let TON = null, fertig = false; const warten = [];
  function melde() { fertig = true; for (const f of warten.splice(0)) { try { f(); } catch (e) { console.error(e); } } }
  (function lade() {
    if (typeof Image !== 'function' || !D.ton) { fertig = true; return; }
    const im = new Image();
    im.onload = () => {
      try {
        const c = leinwand(im.naturalWidth, im.naturalHeight), g = c.getContext('2d'); g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
        for (let i = 0; i < a.length; i += 4) { a[i + 3] = a[i]; a[i] = a[i + 1] = a[i + 2] = 255; }
        g.putImageData(d, 0, 0); TON = c;
      } catch (e) { TON = null; }
      melde();
    };
    im.onerror = melde; im.src = D.ton;
  })();
  function bereit(f) { if (fertig) return true; if (f && !warten.includes(f)) warten.push(f); return false; }

  /* Weiches Abbild für den Schein: verkleinern, dort glätten, wieder vergrößern. Das läuft in jedem Browser gleich
     (der Weichzeichner der Zeichenfläche fehlt in manchen) und kostet wenig, weil nur das kleine Bild gerechnet wird.
     r ist die Streuung in Punkten, wie bei einem Weichzeichner. */
  function weich(quelle, r) {
    const k = Math.max(2, Math.round(r / 1.3)), w = quelle.width, h = quelle.height, kw = Math.max(2, Math.ceil(w / k)), kh = Math.max(2, Math.ceil(h / k));
    const kl = leinwand(kw, kh), g = kl.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(quelle, 0, 0, w, h, 0, 0, kw, kh);
    const d = g.getImageData(0, 0, kw, kh), a = d.data, b = new Uint8ClampedArray(a.length);
    for (let lauf = 0; lauf < 2; lauf++) {   // zweimal 3 × 3 mitteln, mit vorvervielfachter Deckkraft, damit dunkle Ränder nicht einfärben
      for (let y = 0; y < kh; y++) for (let x = 0; x < kw; x++) {
        let r0 = 0, g0 = 0, b0 = 0, a0 = 0;
        for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= kh) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= kw) continue; const i = (yy * kw + xx) * 4, al = a[i + 3]; r0 += a[i] * al; g0 += a[i + 1] * al; b0 += a[i + 2] * al; a0 += al; } }
        const o = (y * kw + x) * 4; if (a0) { b[o] = r0 / a0; b[o + 1] = g0 / a0; b[o + 2] = b0 / a0; } b[o + 3] = a0 / 9;
      }
      a.set(b);
    }
    g.putImageData(d, 0, 0);
    return { c: kl, w: w, h: h };
  }

  /* Die Figur als fertiges Bild in Punkten der Zeichenfläche.
       hoehe  Höhe der Zeichnung in Punkten
       T      je Körperteil (Index 1 bis 6): { f: Farbe der Fläche [r, g, b], l: Farben der Linien je Gewicht [fein, Kante, Umriss],
              deck: Deckkraft (matter für ein Körperteil ohne Rüstung), rein: ohne die Aufhellung von unten (für ein verletztes
              Körperteil: Seine Farbe ist eine Aussage und soll nicht ins Weiße laufen) }
       o      zeile: Abstand der Zeilen in Punkten (0 = ohne), strich: Anteil der Zeile, der leuchtet, luecke: wie dunkel die Lücke ist,
              unruhe: einzelne Zeilen matter (fest je Zeile, flackert nicht), fuss: Aufhellung von unten (Licht vom Sockel),
              linie: Strichbreite, schein: Radius des Scheins um die Figur (0 = ohne), scheinA: seine Stärke,
              nur: nur diese Körperteile malen (für das Pulsieren eines verletzten Teils)
     Ergebnis: { c: Bild, x, y: Ort der Zeichnung im Bild (um den Schein größer), w, h, s: Punkte je Einheit, boden } */
  function bild(hoehe, T, o) {
    o = Object.assign({ zeile: hoehe < 520 ? 2 : hoehe < 1100 ? 3 : 4, strich: 0.5, luecke: 0.8, unruhe: 0, fuss: 0, linie: Math.max(0.75, Math.min(1.7, hoehe / 620)), schein: 0, scheinA: 0.45, linienSchein: 0, nur: null }, o || {});
    const s = hoehe / B[1], w = Math.ceil(B[0] * s), h = Math.ceil(hoehe), m = Math.ceil(Math.max(o.schein, o.linienSchein) * 2.5) + 2, cw = w + 2 * m, ch = h + 2 * m;
    const teile = []; for (let t = 1; t <= N; t++) if (T[t] && (!o.nur || o.nur.includes(t))) teile.push(t);
    const A = leinwand(cw, ch), g = A.getContext('2d'), Lc = leinwand(cw, ch), lg = Lc.getContext('2d'), deck = t => T[t].deck === undefined ? 1 : T[t].deck;
    // Flächen: je Farbe einmal die Helligkeit durch die Körperteile stanzen und einfärben
    const gruppen = {}; for (const t of teile) { const k = T[t].f.join(',') + '/' + deck(t) + (T[t].rein ? '/rein' : ''); (gruppen[k] = gruppen[k] || []).push(t); }
    const St = leinwand(cw, ch), sg = St.getContext('2d');
    let unten = null; if (o.fuss > 0) { unten = sg.createLinearGradient(0, m + BODEN * s, 0, m + BODEN * s - h * 0.5); unten.addColorStop(0, 'rgba(255,255,255,' + o.fuss + ')'); unten.addColorStop(1, 'rgba(255,255,255,0)'); }
    for (const k in gruppen) {
      const gr = gruppen[k], t0 = gr[0];
      sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, cw, ch); sg.save(); sg.beginPath();
      for (const t of gr) for (const r of TEILE[t]) pfad(sg, r, s, m, m, true);
      sg.clip('evenodd');
      if (TON) { sg.imageSmoothingEnabled = true; sg.imageSmoothingQuality = 'high'; sg.drawImage(TON, m, m, B[0] * s, B[1] * s); } else { sg.fillStyle = 'rgba(255,255,255,0.3)'; sg.fillRect(0, 0, cw, ch); }
      sg.restore();
      sg.globalCompositeOperation = 'source-in'; sg.fillStyle = rgba(T[t0].f, 1); sg.fillRect(0, 0, cw, ch);
      if (unten && !T[t0].rein) { sg.globalCompositeOperation = 'source-atop'; sg.fillStyle = unten; sg.fillRect(0, 0, cw, ch); }   // Licht vom Sockel: unten heller
      g.globalAlpha = deck(t0); g.drawImage(St, 0, 0); g.globalAlpha = 1;
    }
    if (o.zeile > 0) {
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,' + o.luecke + ')';
      const p = o.zeile, lw = Math.max(1, Math.round(p * o.strich));
      for (let y = m % p; y < ch; y += p) g.fillRect(0, y + lw, cw, p - lw);
      if (o.unruhe > 0) for (let y = m % p, i = 0; y < ch; y += p, i++) {
        const z = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1, z2 = Math.abs(Math.sin(i * 0.37 + 1.3) * 0.5 + Math.sin(i * 0.11) * 0.5);
        const a = ((z < 0.22 ? 0.25 + z * 2.2 : 0) + z2 * 0.22) * o.unruhe;
        if (a > 0.02) { g.fillStyle = 'rgba(0,0,0,' + Math.min(0.85, a).toFixed(3) + ')'; g.fillRect(0, y, cw, lw); }
      }
      g.globalCompositeOperation = 'source-over';
    }
    // Linien: je Gewicht und Farbe ein Zug
    lg.lineJoin = 'round'; lg.lineCap = 'round';
    const zuege = {};
    for (const l of LINIEN) { if (!teile.includes(l.t)) continue; const k = l.w + '/' + T[l.t].l[l.w - 1].join(',') + '/' + deck(l.t); (zuege[k] = zuege[k] || []).push(l); }
    for (const k in zuege) {
      const l0 = zuege[k][0], wk = l0.w;
      lg.strokeStyle = rgba(T[l0.t].l[wk - 1], deck(l0.t) * (wk === 1 ? 0.5 : wk === 2 ? 0.8 : 0.95)); lg.lineWidth = o.linie * (wk === 1 ? 0.7 : wk === 2 ? 0.9 : 1.2);
      lg.beginPath(); for (const l of zuege[k]) pfad(lg, l.p, s, m, m, false); lg.stroke();
    }
    // Zusammensetzen: Schein, Fläche, Linien. Alles als Licht übereinander.
    const F = leinwand(cw, ch), f = F.getContext('2d'); f.globalCompositeOperation = 'lighter';
    if (o.schein > 0) { const beides = leinwand(cw, ch), bg = beides.getContext('2d'); bg.drawImage(A, 0, 0); bg.globalCompositeOperation = 'lighter'; bg.drawImage(Lc, 0, 0); const W = weich(beides, o.schein); f.imageSmoothingEnabled = true; f.imageSmoothingQuality = 'high'; f.globalAlpha = o.scheinA; f.drawImage(W.c, 0, 0, W.c.width, W.c.height, 0, 0, cw, ch); }
    f.globalAlpha = 1; f.drawImage(A, 0, 0);
    if (o.linienSchein > 0) { const W = weich(Lc, o.linienSchein); f.globalAlpha = 0.6; f.drawImage(W.c, 0, 0, W.c.width, W.c.height, 0, 0, cw, ch); }
    f.globalAlpha = 1; f.drawImage(Lc, 0, 0);
    return { c: F, x: m, y: m, w: w, h: h, s: s, boden: BODEN * s };
  }

  /* Die Flächen einzelner Körperteile als deckende Form, so groß und an derselben Stelle wie das Bild f aus bild(). Damit nimmt
     eine Ansicht das Licht des Sockels hinter einem Körperteil weg, dessen Farbe rein bleiben soll. */
  function form(f, teile) {
    const c = leinwand(f.c.width, f.c.height), g = c.getContext('2d');
    for (const t of teile) { g.beginPath(); for (const r of TEILE[t] || []) pfad(g, r, f.s, f.x, f.y, true); g.fill('evenodd'); }
    return c;
  }

  /* Ein Lichtband, das durch die Figur wandert: Wo es gerade steht, leuchtet die Figur in ihren eigenen Farben heller.
     f: das Bild aus bild(), (x, y): der Ort, an dem es liegt. lage 0 (Boden) bis 1 (Scheitel), hoch: Höhe des Bands als Anteil
     der Figur, stark: wie viel Licht dazukommt (1 verdoppelt die Helligkeit in der Mitte des Bands).
     Gerechnet und gemalt wird nur der Streifen, in dem das Band steht. Ergebnis: seine Zeilen im Bild der Figur [von, bis),
     oder null, wenn das Band gerade außerhalb liegt. Damit kann eine Ansicht beim nächsten Bild nur diesen Streifen zurücksetzen. */
  let bandFl = null;
  function band(ctx, f, x, y, lage, hoch, stark) {
    const cw = f.c.width, ch = f.c.height; if (!bandFl || bandFl.width !== cw || bandFl.height !== ch) bandFl = leinwand(cw, ch);
    const g = bandFl.getContext('2d'), bh = f.h * hoch, my = f.y + f.boden - lage * (f.boden + bh) + bh / 2, mal = Math.max(1, Math.ceil(stark)), a = stark / mal;
    const von = Math.max(0, Math.floor(my - bh / 2)), bis = Math.min(ch, Math.ceil(my + bh / 2)); if (bis <= von) return null;
    g.save(); g.beginPath(); g.rect(0, von, cw, bis - von); g.clip();
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, von, cw, bis - von);
    const gr = g.createLinearGradient(0, my - bh / 2, 0, my + bh / 2); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, my - bh / 2, cw, bh);
    g.globalCompositeOperation = 'source-in'; g.drawImage(f.c, 0, 0);   // vom Bild der Figur bleibt nur der Streifen
    g.restore();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < mal; i++) ctx.drawImage(bandFl, 0, von, cw, bis - von, x, y + von, cw, bis - von); ctx.restore();
    return [von, bis];
  }

  /* Sockel unter der Figur. (cx, by): Mitte auf dem Boden, R: halbe Breite.
     o.art 'licht' (leuchtende Scheibe) oder 'strich' (nur Linien), kegel: Stärke des Lichtkegels nach oben, hoehe: wie hoch er reicht,
     neig: wie flach die Scheibe liegt, strich: Linienbreite, hell: Farbe des hellen Rings */
  let kegelFl = null;
  function sockel(ctx, cx, by, R, farbe, o) {
    o = Object.assign({ art: 'licht', kegel: 1, hoehe: R * 4.6, neig: 0.2, strich: 1, hell: null }, o || {});
    const ry = R * o.neig, hell = o.hell || farbe;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (o.kegel > 0) {   // Lichtkegel nach oben: unten hell, nach oben und zu den Seiten weich auslaufend
      const kw = Math.ceil(R * 2.1), kh = Math.ceil(o.hoehe); if (!kegelFl) kegelFl = leinwand(kw, kh); if (kegelFl.width !== kw || kegelFl.height !== kh) { kegelFl.width = kw; kegelFl.height = kh; }
      const k = kegelFl.getContext('2d'), gv = k.createLinearGradient(0, kh, 0, 0), gh = k.createLinearGradient(0, 0, kw, 0);
      gv.addColorStop(0, rgba(farbe, 0.26 * o.kegel)); gv.addColorStop(0.4, rgba(farbe, 0.08 * o.kegel)); gv.addColorStop(1, rgba(farbe, 0));
      gh.addColorStop(0, 'rgba(0,0,0,0)'); gh.addColorStop(0.12, 'rgba(0,0,0,1)'); gh.addColorStop(0.88, 'rgba(0,0,0,1)'); gh.addColorStop(1, 'rgba(0,0,0,0)');
      k.globalCompositeOperation = 'copy'; k.fillStyle = gv; k.fillRect(0, 0, kw, kh); k.globalCompositeOperation = 'destination-in'; k.fillStyle = gh; k.fillRect(0, 0, kw, kh);
      ctx.drawImage(kegelFl, Math.round(cx - kw / 2), Math.round(by - kh));
    }
    const scheibe = (r, stufen) => { const rg = ctx.createRadialGradient(cx, by, 0, cx, by, r); for (const [p, c, a] of stufen) rg.addColorStop(p, rgba(c, a)); ctx.save(); ctx.translate(cx, by); ctx.scale(1, o.neig); ctx.translate(-cx, -by); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, by, r, 0, 7); ctx.fill(); ctx.restore(); };
    if (o.art === 'licht') { scheibe(R * 1.6, [[0, farbe, 0.2], [1, farbe, 0]]); scheibe(R, [[0, hell, 0.5], [0.5, farbe, 0.34], [0.9, farbe, 0.16], [1, farbe, 0.08]]); }
    else scheibe(R, [[0, farbe, 0.14], [1, farbe, 0.03]]);
    ctx.strokeStyle = rgba(o.art === 'licht' ? hell : farbe, 1); ctx.lineWidth = 1.5 * o.strich; ctx.beginPath(); ctx.ellipse(cx, by, R, ry, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = rgba(farbe, 0.6); ctx.lineWidth = o.strich; ctx.beginPath(); ctx.ellipse(cx, by, R * 1.24, ry * 1.24, 0, 0, 7); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, c = Math.cos(a), sn = Math.sin(a), l = i % 5 === 0 ? 1.36 : 1.29; ctx.moveTo(cx + c * R * 1.24, by + sn * ry * 1.24); ctx.lineTo(cx + c * R * l, by + sn * ry * l); }
    ctx.stroke(); ctx.restore();
  }

  // Bezugspunkt einer Beschriftung: x ab der Mitte und y über dem Boden, beides als Anteil der Höhe der Zeichnung
  function punkt(name) { const a = (D.anker || {})[name]; return a ? [(a[0] - B[0] / 2) / B[1], (BODEN - a[1]) / B[1]] : [0, 0.5]; }

  return { bereit, bild, form, band, sockel, punkt, misch, hex, teile: N, breit: B[0] / B[1], boden: BODEN / B[1] };
})();
