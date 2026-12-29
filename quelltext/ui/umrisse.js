// ---------------------------------------------------------------- Draufsichten der Fahrzeuge
/* Umrisse der Schiffe und Fahrzeuge für die Schiffsansichten aller Ansichten. Das Spiel meldet nur den Klassennamen
   des gesteuerten Fahrzeugs (vehicle.state.className), keine Form. Die Tabelle (ui/umrisse.json) setzt das Bauskript hier ein.
   Ein Eintrag gilt für alle Fahrzeuge, deren Klassenname mit seinem Schlüssel beginnt ("drak_cutlass" für Black, Blue, Red
   und Steel); der längste passende Schlüssel gewinnt. Fahrzeuge ohne Eintrag behalten in jeder Ansicht den allgemeinen Umriss.
   Ein Text statt eines Eintrags verweist auf einen anderen Schlüssel ("orig_350r": "orig_300i", derselbe Rumpf unter anderem
   Namen). Ein leerer Text nimmt eine Variante aus, deren Form zu ihrer Baureihe nicht passt: Sie behält den allgemeinen Umriss.
   Die Umrisse sind eigene, vereinfachte Zeichnungen: nur die Kontur und wenige Linien, Bug oben. Bilder oder Modelle aus dem
   Spiel sind nicht enthalten (lizenzen/UMRISSE.txt).
   Maße der Tabelle: y von 0 (Bug) bis 1000 (Heck), x ab der Mittellinie im selben Maß.
     r   rechte Hälfte der Kontur vom Bug zum Heck, "x,y x,y …"; sie beginnt und endet auf der Mittellinie
     l   linke Hälfte, nur wenn das Fahrzeug nicht spiegelgleich ist (in positiven x, wird gespiegelt)
     t   weitere geschlossene Teile der rechten Hälfte, etwa abgesetzte Gondeln (tl: der linken Hälfte)
     d   Linien in der rechten Hälfte als Pfad aus M, L, H, V, Z (dl: in der linken Hälfte)
     m   Linien auf der Mitte, nicht gespiegelt
   Alle Ansichten rechnen mit der Mitte des Fahrzeugs als Nullpunkt: y von -500 bis 500. */
const RISS = (() => {
  const D = /*UMRISSE*/{};
  const KEYS = Object.keys(D).sort((a, b) => b.length - a.length), TREFFER = new Map(), FORMEN = new Map();
  // Schlüssel der Zeichnung zu einem Klassennamen, '' ohne eigenen Umriss. Ein Verweis führt zu seinem Ziel, ein leerer Text zu ''.
  function schluessel(cls) {
    const c = String(cls || '').toLowerCase(); if (!c) return '';
    let k = TREFFER.get(c);
    if (k === undefined) {
      k = KEYS.find(x => c === x || c.startsWith(x + '_')) || '';
      if (typeof D[k] === 'string') k = D[k];
      if (!k || typeof D[k] !== 'object') k = '';
      TREFFER.set(c, k);
    }
    return k;
  }
  const punkte = s => String(s).trim().split(/\s+/).map(p => p.split(',').map(Number));
  const r1 = n => String(Math.round(n * 10) / 10);
  // Pfad aus M, L, H, V, Z in absoluten Koordinaten umrechnen: x' = ox + x·sx, y' = oy + y·sy
  function pfad(d, sx, sy, ox, oy) {
    const tok = String(d || '').match(/[MLHVZ]|-?\d+\.?\d*/g) || []; let aus = '', cmd = '';
    for (let i = 0; i < tok.length;) {
      const t = tok[i];
      if (/[MLHVZ]/.test(t)) { cmd = t; aus += t; i++; continue; }
      const sep = /[MLHVZ]$/.test(aus) ? '' : ' ';
      if (cmd === 'M' || cmd === 'L') { aus += sep + r1(ox + parseFloat(t) * sx) + ' ' + r1(oy + parseFloat(tok[i + 1]) * sy); i += 2; }
      else if (cmd === 'H') { aus += sep + r1(ox + parseFloat(t) * sx); i++; }
      else if (cmd === 'V') { aus += sep + r1(oy + parseFloat(t) * sy); i++; }
      else i++;
    }
    return aus;
  }
  // Eckpunkte eines Pfads aus M, L, H, V, Z, als [x, y]
  function ecken(d) {
    const tok = String(d || '').match(/[MLHVZ]|-?\d+\.?\d*/g) || [], aus = []; let cmd = '', x = 0, y = 0;
    for (let i = 0; i < tok.length;) {
      const t = tok[i];
      if (/[MLHVZ]/.test(t)) { cmd = t; i++; continue; }
      if (cmd === 'M' || cmd === 'L') { x = parseFloat(t); y = parseFloat(tok[i + 1]); i += 2; }
      else if (cmd === 'H') { x = parseFloat(t); i++; }
      else if (cmd === 'V') { y = parseFloat(t); i++; }
      else { i++; continue; }
      aus.push([x, y]);
    }
    return aus;
  }
  const zug = (p, zu) => p.length ? 'M' + p.map(q => r1(q[0]) + ' ' + r1(q[1])).join('L') + (zu ? 'Z' : '') : '';
  // Schnittstellen einer Hälfte (Kontur und abgesetzte Teile) mit der Waagerechten in der Höhe y, aufsteigend. Die Kontur gilt als entlang der Mittellinie geschlossen.
  function schnitte(teile, y) {
    const xs = [];
    for (const p of teile) for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
    }
    return xs.sort((a, b) => a - b);
  }
  const hoehe = y => Math.max(-499.5, Math.min(499.5, y));
  // Erster Rand ab der Mittellinie in der Höhe y, 0 wenn dort nichts liegt
  const erster = (teile, y) => { const xs = schnitte(teile, hoehe(y)).filter(x => x > 1); return xs.length ? xs[0] : 0; };
  /* Die Form eines Fahrzeugs, null ohne eigenen Umriss. Die Zeichnung behält ihre eigenen Verhältnisse. Länge und Breite aus den
     Schiffsdaten zählen teils anders (etwa mit eingeklappten Flügeln oder ausgefahrenem Fahrwerk) und würden sie nur verzerren. */
  function form(cls) {
    const key = schluessel(cls); if (!key) return null;
    let F = FORMEN.get(key); if (F) return F;
    const E = D[key], R = punkte(E.r), L = E.l ? punkte(E.l) : R, TR = (E.t || []).map(punkte), TL = E.tl ? E.tl.map(punkte) : TR;
    let br = 1, bl = 1; for (const p of [R, ...TR]) for (const q of p) br = Math.max(br, q[0]); for (const p of [L, ...TL]) for (const q of p) bl = Math.max(bl, q[0]);
    const um = p => p.map(q => [q[0], q[1] - 500]), pr = [um(R), ...TR.map(um)], pl = [um(L), ...TL.map(um)];
    // Höhe der breitesten Stelle je Hälfte (dort setzt das Breitenmaß an) und der rechte Rand am Heck
    const breit = h => { let fx = -1, fy = 0; for (const p of h) for (const q of p) if (q[0] > fx) { fx = q[0]; fy = q[1]; } return fy; };
    let hx = 0, weit = 1; for (const p of pr) for (const q of p) if (q[1] > 495) hx = Math.max(hx, q[0]);
    for (const p of [...pr, ...pl]) for (const q of p) weit = Math.max(weit, Math.hypot(q[0], q[1])); // fernster Punkt ab der Mitte der Zeichnung
    const halbe = (p, linien) => ({rumpf: zug(p[0], false) + p.slice(1).map(t => zug(t, true)).join(''), linien: pfad(linien, 1, 1, 0, -500)});
    const dL = E.dl !== undefined ? E.dl : (E.d || '');
    // Bugpunkt: auf der Mittellinie hinter dem Bug, an der ersten Stelle, an der der Rumpf beidseits breit genug für die Marke ist
    const vorn = Math.max(pr[0][0][1], pl[0][0][1]); let bug = vorn + 48;
    for (let u = vorn + 24; u <= vorn + 200; u += 8) if (erster(pr, u) >= 16 && erster(pl, u) >= 16) { bug = u; break; }
    // halb: größere der beiden Hälften (die Mittellinie bleibt in der Mitte der Zeichnung), hr und hl: Breite rechts und links, bug: Bugpunkt auf der Mittellinie
    F = {key, name: E.n || '', y0: -500, y1: 500, halb: Math.max(br, bl), hr: br, hl: bl, fy: breit(pr), fyl: breit(pl), hx, weit, bug, pr, pl,
      R: halbe(pr, E.d), L: halbe(pl, dL), mitte: pfad(E.m, 1, 1, 0, -500), dR: E.d || '', dL, dM: E.m || ''};
    FORMEN.set(key, F); return F;
  }
  // Halbe Breite in der Höhe y: von der Mittellinie bis zum äußersten Rand dieser Seite
  function breite(F, y, links) { const xs = schnitte(links ? F.pl : F.pr, hoehe(y)); return xs.length ? xs[xs.length - 1] : 0; }
  // Bordwand in der Höhe y: der erste Rand ab der Mittellinie, also der Rumpf und nicht die Spitze einer Tragfläche oder Gondel
  const wand = (F, y, links) => erster(links ? F.pl : F.pr, y);
  /* Fertige Zeichnung für eine Fläche: Mitte (cx, cy), höchstens lang hoch und breit breit. Mit kreis bleibt sie außerdem in
     einem Kreis dieses Halbmessers um die Mitte, etwa im Ring der Schilde. kontur ist die geschlossene Kontur samt abgesetzter
     Teile, linien alle Linien beider Hälften. X und Y rechnen Maße der Form in die Fläche um, hw und wand geben die halbe
     Breite und die Bordwand in einer Höhe der Form, schon in Pixel der Fläche. Die Ansichten fragen mit jedem Datenpaket:
     Dieselbe Zeichnung für dieselbe Fläche kommt deshalb aus dem Zwischenspeicher und darf nicht verändert werden. */
  const BILDER = new Map();
  function zeichnung(F, cx, cy, lang, breit, kreis) {
    if (!F) return null;
    const merk = [F.key, cx, cy, lang, breit, kreis || 0].join('|'), fertig = BILDER.get(merk); if (fertig) return fertig;
    const s = Math.min(lang / 1000, breit / (2 * F.halb), kreis ? kreis / F.weit : Infinity), re = p => p.map(q => [cx + q[0] * s, cy + q[1] * s]), li = p => p.map(q => [cx - q[0] * s, cy + q[1] * s]);
    const kontur = zug([...re(F.pr[0]), ...li(F.pl[0]).reverse()], true) + F.pr.slice(1).map(t => zug(re(t), true)).join('') + F.pl.slice(1).map(t => zug(li(t), true)).join('');
    const linien = pfad(F.dR, s, s, cx, cy - 500 * s) + pfad(F.dL, -s, s, cx, cy - 500 * s) + pfad(F.dM, s, s, cx, cy - 500 * s);
    const Z = {F, s, kontur, linien, X: u => cx + u * s, Y: u => cy + u * s, hw: (u, links) => breite(F, u, links) * s, wand: (u, links) => wand(F, u, links) * s};
    BILDER.set(merk, Z); return Z;
  }
  /* Die Seiten des Fahrzeugs für die geschätzte Trefferseite (SCHADEN in gemeinsam.js): bei vier Schildflächen vier Keile von der
     Mitte zu den Ecken des umschriebenen Rechtecks (v vorn, h hinten, l links, r rechts), bei zwei Flächen die vordere und die
     hintere Hälfte. Sie reichen über die Kontur hinaus, die Ansicht beschneidet sie an ihr. keile rechnet für ein beliebiges
     Rechteck (links, oben, rechts, unten), seiten für eine Zeichnung. */
  function keile(xl, yo, xr, yu, n) {
    const mx = (xl + xr) / 2, my = (yo + yu) / 2, P = (...p) => 'M' + p.map(q => r1(q[0]) + ' ' + r1(q[1])).join('L') + 'Z';
    if (n === 2) return {v: P([xl, yo], [xr, yo], [xr, my], [xl, my]), h: P([xl, my], [xr, my], [xr, yu], [xl, yu])};
    if (n !== 4) return {};
    return {v: P([mx, my], [xl, yo], [xr, yo]), h: P([mx, my], [xr, yu], [xl, yu]), l: P([mx, my], [xl, yu], [xl, yo]), r: P([mx, my], [xr, yo], [xr, yu])};
  }
  const seiten = (Z, n) => { const B = Z.F.halb + 20; return keile(Z.X(-B), Z.Y(-520), Z.X(B), Z.Y(520), n); };
  /* Bereiche für die Anzeige der Anlagen im Fenster „Schilde und Schäden“: Radar am Bug, dahinter der Schild, Kraftwerk und Kühler
     mittschiffs, Waffen an der breitesten Stelle, Quantumantrieb achtern, Triebwerke am Heck. Die Lage ist schematisch, nicht die
     Lage der Bauteile im Schiff. Die Bereiche reichen über die Kontur hinaus und werden beim Zeichnen an ihr beschnitten.
     Die Bereiche der Mitte verteilen sich über die Strecke, auf der der Rumpf die Mittellinie deckt (U): Bei Auslegern, die über
     Bug oder Heck hinausreichen, lägen sie sonst neben dem Rumpf und wären nach dem Beschneiden nicht zu sehen.
     Aus demselben Grund richten sich zwei Bereiche nach der Fläche, die nach dem Beschneiden bleibt, gerechnet in Pixel der Zeichnung:
     Das Radar reicht bei einer Nadelspitze weiter nach achtern, und die Waffen rücken von einem schmalen Flügelende dorthin, wo
     außen am meisten Rumpf liegt. */
  function zonen(Z) {
    const F = Z.F, hw = u => Math.min(breite(F, u, false), breite(F, u, true)), B = F.halb + 20, wy = Math.max(-250, Math.min(300, F.fy));
    const vorn = Math.max(F.pr[0][0][1], F.pl[0][0][1]), e = Math.min(F.pr[0][F.pr[0].length - 1][1], F.pl[0][F.pl[0].length - 1][1]);
    // Eine Nadelspitze am Bug zählt für die Verteilung nicht mit: Die Strecke beginnt, wo der Rumpf beidseits mindestens 8 breit ist
    let a = vorn; for (let u = vorn; u <= vorn + 150 && u < e - 300; u += 2) if (erster(F.pr, u) >= 8 && erster(F.pl, u) >= 8) { a = u; break; }
    const U = u => a + (u + 500) * (e - a) / 1000, oben = vorn - (e - vorn) / 50;
    const kasten = (x1, y1, x2, y2) => `M${r1(Z.X(x1))} ${r1(Z.Y(y1))}H${r1(Z.X(x2))}V${r1(Z.Y(y2))}H${r1(Z.X(x1))}Z`, beide = (x1, y1, x2, y2) => kasten(x1, y1, x2, y2) + kasten(-x2, y1, -x1, y2);
    const mitte = (y1, y2, anteil, min) => { const b = Math.max(min, hw((y1 + y2) / 2) * anteil); return kasten(-b, y1, b, y2); };
    // deckt: vom Rumpf gedeckte Breite einer Seite in der Höhe y, gezählt ab dem Abstand ab von der Mittellinie. flaeche: dasselbe über ein Band von y1 bis y2
    const deckt = (links, y, ab) => { const xs = schnitte(links ? F.pl : F.pr, hoehe(y)); let w = 0; for (let i = 0; i + 1 < xs.length; i += 2) w += Math.max(0, xs[i + 1] - Math.max(ab, xs[i])); return w; };
    const flaeche = (links, y1, y2, ab) => { y1 = Math.max(-500, y1); y2 = Math.min(500, y2); const n = Math.max(1, Math.round((y2 - y1) / 5)), h = (y2 - y1) / n; let f = 0; for (let i = 0; i < n; i++) f += deckt(links, y1 + (i + .5) * h, ab) * h; return Math.max(0, f); };
    const px = Z.s * Z.s, kb = Math.max(60, hw(U(0)));
    // Radar: der Bug samt Nadelspitze bis U(-425). Liegen darin weniger als 120 Pixel² Rumpf, reicht der Bereich weiter nach achtern, höchstens bis vor den Schild.
    let rad = U(-425), rf = flaeche(false, oben, rad, 0) + flaeche(true, oben, rad, 0);
    while (rf * px < 120 && rad + 5 <= U(-350)) { rf += flaeche(false, rad, rad + 5, 0) + flaeche(true, rad, rad + 5, 0); rad += 5; }
    // Waffen: je Seite die äußeren 45 % der Breite, 90 hoch. Liegen an der breitesten Stelle weniger als 90 Pixel² Rumpf darin, gilt die Höhe mit der größten Fläche.
    const waffen = y => { const r = Math.max(80, breite(F, y, false)), l = Math.max(80, breite(F, y, true)); return {y, r, l, f: Math.min(flaeche(false, y - 45, y + 45, r * .55), flaeche(true, y - 45, y + 45, l * .55))}; };
    let W = waffen(wy);
    if (W.f * px < 90) for (let y = -250; y <= 300; y += 10) { const k = waffen(y); if (k.f > W.f) W = k; }
    return {radr: kasten(-B, oben, B, rad), shld: mitte(U(-340), U(-265), .6, 30), pwr: mitte(U(-75), U(75), .3, 26), cool: beide(kb * .45, U(-55), kb * .8, U(55)),
      wpn: kasten(W.r * .55, W.y - 45, B, W.y + 45) + kasten(-B, W.y - 45, -W.l * .55, W.y + 45), qdrv: mitte(U(150), U(290), .3, 24), thr: kasten(-B, U(425), B, U(520))};
  }
  return {schluessel, form, zeichnung, zonen, seiten, keile, breite, pfad, ecken, zahl: KEYS.filter(k => typeof D[k] === 'object').length};
})();
