/* Eine Bildröhre: Ihr Bild wird als gewöhnliche Zeichnung (Canvas) in logischen Bildpunkten gemalt. Die Grafikkarte
   lässt es nachleuchten und zeigt es hinter gewölbtem Glas, mit Zeilenraster, Rauschen, Störungen und dem Zusammenfallen
   beim Ausschalten. Berührbare Stellen des Bildes heißen Flächen.

   Zur Grafikkarte geht nur, was neu gemalt wurde: neu() meldet das ganze Bild, neuTeil() einen Ausschnitt. Die Röhre hat zwei
   Körper derselben Form: mesh zeigt das Bild und liegt in der Szene der Schirme (engine.schirme), loch ist sein Platzhalter im
   Bild des Gehäuses und gehört in die Gruppe des Geräts.

   Ruhe: leuchte() meldet der Engine, ob der Schirm anders aussehen kann als im Bild davor. Das ist so, solange etwas neu gemalt
   wurde, das Nachleuchten noch ausklingt, sich ein Wert des Shaders geändert hat oder etwas von der Zeit abhängt (Krisseln,
   Störung). Sonst rechnet die Engine kein neues Bild (siehe „Ruhe“ in engine.js). */
import * as THREE from '../lib/three.module.js';
import { VS_VOLL, VS_SCHIRM, FS_SCHIRM, FS_LOCH, FS_NACHLEUCHTEN } from './shader.js';
import { RUHIG, klemme } from './engine.js';

const weich = t => t * t * (3 - 2 * t);
const stueck = (t, a, b) => klemme((t - a) / (b - a), 0, 1);

/* Takt des Flackerns, für alle Röhren eines Geräts derselbe. Ein Einbruch dauert 0,08 bis 0,16 s, danach bleibt das Bild
   0,42 bis 0,9 s hell. Zwischen zwei Einbrüchen liegt also mindestens eine halbe Sekunde, das sind höchstens zwei je Sekunde.
   Die Grenze ist Absicht: Schnelleres Flackern großer, zumal roter Flächen kann bei lichtempfindlichen Menschen Anfälle
   auslösen (üblicher Richtwert: höchstens drei Wechsel je Sekunde). */
const FLACKER = { bis: 0, tief: 0 };
function flackerTief(t) {
  const F = FLACKER;
  if (t >= F.bis || t < F.bis - 1) { // die zweite Bedingung fängt eine zurückgestellte Uhr ab
    if (F.tief) { F.tief = 0; F.bis = t + 0.42 + Math.random() * 0.48; }
    else { F.tief = 0.35 + Math.random() * 0.4; F.bis = t + 0.08 + Math.random() * 0.08; }
  }
  return F.tief;
}

export class Roehre {
  /* o: w, h = Glas in Bühnen-Einheiten. bild = [Breite, Höhe] in logischen Bildpunkten. scharf = Canvas-Punkte je logischem Punkt.
     folgt = [kleinster, größter Wert für scharf]: Das Bild bekommt so viele Punkte, wie das Glas am Bildschirm hat, und liegt
     Punkt auf Punkt (nur für flache Schirme: stich 0, woelb 0). beiGroesse() meldet dem Gerät, dass das Bild neu angelegt wurde.
     stich = Wölbung in Einheiten. ecke, rand. abkling = Sekunden je Farbkanal. maske = Streifenmaske 0..1. grund = Farbe des Restleuchtens.
     zeile = Abstand der Rasterzeilen in Bildschirmpunkten. strahl = Unschärfe des Strahls in Bildpunkten, zittern = Zeilenzittern in Ruhe. */
  constructor(engine, o) {
    this.e = engine; this.o = o = { scharf: 2, folgt: null, stich: 24, ecke: 40, rand: 0.035, abkling: [0.05, 0.09, 0.05], maske: 0, grund: 0x0c3a1c, zeile: 3, rasterTiefe: 0.2, rausch: 0.05, glas: 1, hell: 2.0, schwarz: 0.05, woelb: 1, brumm: 0.05, strahl: 1.3, zittern: 0.0005, ...o };
    const [bw, bh] = o.bild; this.bw = bw; this.bh = bh;
    this.cv = document.createElement('canvas'); this.ctx = this.cv.getContext('2d', { alpha: false });
    this.tex = null; this.quelle = null; this.rt = null; this.akt = 0; this.platz = new THREE.Vector3(); this.beiGroesse = null;
    this.teile = []; this.kasten = new THREE.Box2(); this.ziel = new THREE.Vector2(); this.mipImmer = true; this.beruehrt = false; this.geladen = { ganz: 0, teile: 0, punkte: 0 };
    this.matNach = engine.mat(FS_NACHLEUCHTEN, { tNeu: null, tAlt: null, uAbkling: new THREE.Vector3(), uAbklingLang: new THREE.Vector3(), uLang: new THREE.Vector4(2, 2, 2, 2) });
    this.langZeit = 1.2;
    const g = new THREE.PlaneGeometry(o.w, o.h, 40, 30), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (o.w / 2), v = p.getY(i) / (o.h / 2); p.setZ(i, -o.stich * (u * u + v * v) / 2); }
    g.computeVertexNormals();
    const U = v => ({ value: v });
    this.u = {
      tBild: U(null), uAufl: U(new THREE.Vector2(1, 1)), uGroesse: U(new THREE.Vector2(o.w, o.h)), uEcke: U(o.ecke), uRand: U(o.rand),
      uZeit: U(0), uHell: U(0), uRaster: U(240), uRasterTiefe: U(o.rasterTiefe), uMaske: U(o.maske), uMaskeN: U(300), uEin: U(new THREE.Vector2(1, 1)), uBlitz: U(1),
      uStoer: U(0), uRollen: U(0), uRausch: U(o.rausch), uFlimm: U(1), uRot: U(0), uGlas: U(o.glas), uBrumm: U(o.brumm), uSchwarz: U(o.schwarz), uGrund: U(new THREE.Color(o.grund)), uWoelb: U(o.woelb),
      uStrahl: U(o.strahl), uZittern: U(o.zittern), tHaus: U(null), uBildAufl: U(new THREE.Vector2(1, 1))
    };
    this.#bild(Math.round(bw * o.scharf), Math.round(bh * o.scharf));
    // Der Schirm malt sich in das fertige Bild des Gehäuses: Er zählt dort dazu, wo es ihn frei lässt (tHaus), und braucht keine Tiefenprüfung
    const schirm = fein => new THREE.ShaderMaterial({ vertexShader: VS_SCHIRM, fragmentShader: FS_SCHIRM, uniforms: this.u, defines: fein ? { FEIN: '' } : {}, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
    /* Zwei Fassungen desselben Shaders. matFein liest das Bild geradewegs in voller Größe und ist die Fassung für den Betrieb, wenn
       das Bild Punkt auf Punkt liegt. mat sucht zu jedem Punkt die passende verkleinerte Kopie: Das braucht es nur, solange das
       Bild kleiner erscheint, als es gezeichnet ist (mip in leuchte), und kostet ohne Grafikkarte mehr als der ganze Rest des Bildes. */
    this.mat = schirm(false); this.matFein = schirm(true);
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false;
    this.mesh.userData.griff = { triff: t => this.#triff(t) };
    this.matLoch = new THREE.ShaderMaterial({ vertexShader: VS_SCHIRM, fragmentShader: FS_LOCH, uniforms: { uGroesse: this.u.uGroesse, uEcke: this.u.uEcke }, blending: THREE.NoBlending });
    this.loch = new THREE.Mesh(g, this.matLoch);
    engine.schirme.add(this.mesh); engine.ziele.push(this.mesh); engine.roehren.push(this);
    // beide Fassungen gleich übersetzen lassen, damit der Wechsel am Ende des Einschaltens nicht stockt
    this.mesh.material = this.matFein; engine.renderer.compile(engine.schirme, engine.kamera); this.mesh.material = this.mat; engine.renderer.compile(engine.schirme, engine.kamera);
    this.flaechen = []; this.decke = null; this.schmutz = true; this.an = false; this.anim = null; this.stoer = { bis: 0, von: 0, staerke: 0 }; this.rot = 0; this.hell = o.hell;
    this.licht = null; this.lichtStark = 0;
    // Ruhe: wie viel vom alten Bild höchstens noch nachleuchtet (klingt, im Feld des langen Nachleuchtens klingtLang), und die Werte des Shaders vom letzten Bild
    this.klingt = 0; this.klingtLang = 0; this.nachlauf = false; this.lang = null; this.mipWar = false; this.lief = false; this.frisch = true;
    this.uNamen = Object.keys(this.u).filter(k => k[0] === 'u' && k !== 'uZeit'); this.uAlt = [];
    this.passe();
  }

  // Bild in cw × ch Punkten anlegen: Zeichenfläche, Textur und die beiden Speicher des Nachleuchtens. Meldet, ob sich die Größe geändert hat.
  #bild(cw, ch) {
    if (this.tex && cw === this.cv.width && ch === this.cv.height) return false;
    this.cv.width = cw; this.cv.height = ch; this.sx = cw / this.bw; this.sy = ch / this.bh;
    this.ctx.setTransform(this.sx, 0, 0, this.sy, 0, 0); this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, this.bw, this.bh);
    if (this.tex) this.tex.dispose(); // eine Textur behält ihre Größe: für die neue Größe eine neue
    /* Die Zeichnung liegt ungestürzt in der Textur, ihre erste Zeile ist die oberste (flipY aus, der Shader des Nachleuchtens liest sie
       gestürzt). Nur so ist ein Ausschnitt eindeutig: Soll der Browser beim Hochladen stürzen, wählen manche den Ausschnitt vor dem
       Stürzen und manche danach. */
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.flipY = false;
    // Dieselbe Zeichnung als Quelle für Ausschnitte: Diese zweite Textur wird nie selbst geladen, darum nimmt die Engine beim Kopieren ihr Bild
    this.quelle = new THREE.CanvasTexture(this.cv); this.quelle.colorSpace = THREE.NoColorSpace; this.quelle.generateMipmaps = false; this.quelle.flipY = false;
    this.teile.length = 0;
    this.matNach.uniforms.tNeu.value = this.tex;
    if (this.rt) for (const z of this.rt) z.setSize(cw, ch);
    else { const zo = { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true }; this.rt = [this.e.ziel(cw, ch, zo), this.e.ziel(cw, ch, zo)]; }
    this.u.tBild.value = this.rt[this.akt].texture; this.u.uAufl.value.set(cw, ch); this.schmutz = true;
    return true;
  }
  // Lage des Glases auf der Bühne (Vektor aus stelle)
  setze(ort) { this.platz.copy(ort); this.mesh.position.copy(ort); this.passe(); }
  #gleiche() { this.loch.position.copy(this.mesh.position); this.loch.scale.copy(this.mesh.scale); this.e.hausNeu(); }

  /* Größe am Monitor hat sich geändert. Folgt das Bild dem Bildschirm, bekommt es so viele Punkte, wie das Glas dort belegt, und
     Lage und Größe des Glases rücken um Bruchteile eines Bildpunkts zurecht: So fällt jeder Punkt des Bildes genau auf einen
     des Bildschirms, und feine Schrift bleibt scharf. Danach Zeilenraster und Maske neu bemessen (grob genug, dass kein Moiré entsteht). */
  passe() {
    const o = this.o, e = this.e, m = e.massstab * e.abstand / (e.abstand - this.platz.z);   // Bildpunkte je Einheit in der Tiefe des Glases
    if (o.folgt) {
      const pw = o.w * (1 - o.rand) * m, ph = o.h * (1 - o.rand) * m, s = klemme(pw / this.bw, o.folgt[0], o.folgt[1]), genau = s === pw / this.bw;
      const cw = Math.round(genau ? pw : this.bw * s), ch = Math.round(genau ? ph : this.bh * s), neu = this.#bild(cw, ch);
      let dx = 0, dy = 0;
      if (genau) { const links = e.bw / 2 + this.platz.x * m - cw / 2, oben = e.bh / 2 - this.platz.y * m - ch / 2; dx = (Math.round(links) - links) / m; dy = (oben - Math.round(oben)) / m; }
      this.mesh.scale.set(genau ? cw / pw : 1, genau ? ch / ph : 1, 1); this.mesh.position.set(this.platz.x + dx, this.platz.y + dy, this.platz.z);
      /* Verkleinerte Kopien des Bildes (Mipmaps) braucht der Schirm nur, solange das Bild kleiner erscheint, als es gezeichnet ist:
         beim Ein- und Ausschalten (leuchte) und in einem Fenster, das für die kleinste Zeichnung zu klein ist. Liegt das Bild
         Punkt auf Punkt, liest der Shader nur die volle Größe (er fragt mit 0,72 Punkten Abstand), und die Kopien blieben ungenutzt. */
      this.mipImmer = cw * 0.72 > pw || ch * 0.72 > ph;
      if (neu && this.beiGroesse) this.beiGroesse();
    }
    this.#gleiche();
    const px = o.h * (1 - o.rand) * m;
    this.u.uRaster.value = Math.max(60, Math.round(px / o.zeile));
    this.u.uMaskeN.value = Math.max(80, Math.round(o.w * m / 3));
  }
  // Das ganze Bild ist neu gemalt
  neu() { this.schmutz = true; this.teile.length = 0; }
  // Ein Ausschnitt ist neu gemalt: x, y, w, h in Punkten der Zeichenfläche
  neuTeil(x, y, w, h) { if (!this.schmutz && w > 0 && h > 0) this.teile.push([x, y, w, h]); }

  // ---- Flächen zum Antippen, in logischen Bildpunkten
  // Entfernte Stellen gelten als losgelassen: Ein Finger, der beim Wechsel des Blatts noch auf dem Schirm liegt, löst nichts mehr aus
  leereFlaechen(gruppe) { const bleibt = []; for (const f of this.flaechen) { if (gruppe && f.gruppe !== gruppe) bleibt.push(f); else f.gedrueckt = false; } this.flaechen = bleibt; }
  flaeche(id, x, y, w, h, klick, gruppe = '') { const f = { id, x, y, w, h, gruppe, klick, gedrueckt: false, runter: () => { f.gedrueckt = true; this.beruehrt = true; }, hoch: innen => { const war = f.gedrueckt; f.gedrueckt = false; this.beruehrt = true; if (war && innen && f.klick) f.klick(f); } }; this.flaechen.push(f); return f; }
  #triff(t) {
    if (!t.uv || !this.an) return null;
    const o = this.o; let qx = (t.uv.x * 2 - 1) / (1 - o.rand), qy = (t.uv.y * 2 - 1) / (1 - o.rand);
    const k = 1 + 0.016 * o.woelb * (qx * qx + qy * qy); qx *= k; qy *= k;
    const x = (qx * 0.5 + 0.5) * this.bw, y = (1 - (qy * 0.5 + 0.5)) * this.bh;
    if (this.decke && this.decke(x, y)) return null;   // dort liegt etwas über dem Bild (Warnbanner, Todesbild): Was darunter steht, ist nicht zu sehen und nicht zu berühren
    for (let i = this.flaechen.length - 1; i >= 0; i--) { const f = this.flaechen[i]; if (x >= f.x && x <= f.x + f.w && y >= f.y && y <= f.y + f.h) return f; }
    return null;
  }

  // ---- Zustände
  ein(sofort = false) { this.an = true; this.anim = sofort || RUHIG.matches ? null : { art: 'ein', t: 0, dauer: 0.72 }; if (!this.anim) this.#setze(1, 1, 1, 1); }
  aus(sofort = false) { this.anim = sofort || RUHIG.matches ? null : { art: 'aus', t: 0, dauer: 1.5 }; if (!this.anim) { this.an = false; this.#setze(1, 1, 1, 0); } return new Promise(r => { this.nachAus = r; if (!this.anim) r(); }); }
  stoerung(staerke = 1, sek = 0.28) { if (RUHIG.matches) return; this.stoer = { von: this.e.zeit, bis: this.e.zeit + sek, staerke }; }
  // Ein Feld des Bildes leuchtet länger nach (x, y, w, h in logischen Punkten). Ohne Angabe: keines mehr.
  langesNachleuchten(x, y, w, h, sek = 1.2) {
    this.klingt = 1;   // was gerade noch nachleuchtet, klingt ab jetzt nach der neuen Regel aus
    if (x === undefined) { this.matNach.uniforms.uLang.value.set(2, 2, 2, 2); this.lang = null; this.klingtLang = 0; return; }
    this.matNach.uniforms.uLang.value.set(x / this.bw, 1 - (y + h) / this.bh, (x + w) / this.bw, 1 - y / this.bh); this.langZeit = sek; this.lang = [x, y, x + w, y + h]; this.klingtLang = 1;
  }
  #setze(sx, sy, blitz, hell) { this.u.uEin.value.set(sx, sy); this.u.uBlitz.value = blitz; this.u.uHell.value = hell * this.hell; this.pegel = hell; }

  /* ---- je Bild: Effekte fortschreiben, Nachleuchten rechnen. Meldet, ob der Schirm danach anders aussehen kann als im Bild davor.
     Das Nachleuchten wird nur gerechnet, solange es etwas zu tun hat: nach jedem Hochladen, bis vom alten Bild nichts mehr übrig
     sein kann. Die Rechnung im Shader ist neu = max(Zeichnung, alt × Abklingen − 0,0012). Der Rest über der Zeichnung ist nach
     einem Hochladen höchstens 1 und fällt mit jedem Durchlauf wie hier mitgerechnet (klingt, mit einem Promille Zugabe für die
     Rundung der Grafikkarte). Ist er bei null, steht genau die Zeichnung im Speicher, und jeder weitere Durchlauf ergäbe dasselbe.
     Am Prüfstand (FILM) und ohne Gleitkomma-Speicher läuft das Nachleuchten wie früher mit jedem Bild. */
  leuchte(dt, t) {
    const u = this.u, o = this.o, e = this.e, ruhig = RUHIG.matches; u.uZeit.value = ruhig ? 0 : t;
    // Krisseln (Optionen): Stärke des Rauschens, und nur in voller Stärke flimmert die Helligkeit
    u.uRausch.value = o.rausch * e.krissel; u.uFlimm.value = e.krissel >= 1 ? 1 : 0;
    if (this.anim) {
      const a = this.anim; a.t += dt; const s = klemme(a.t / a.dauer, 0, 1);
      if (a.art === 'aus') {
        const sy = 1 - weich(stueck(s, 0, 0.2)) * 0.994, sx = 1 - weich(stueck(s, 0.5, 0.86)) * 0.986;
        this.#setze(sx, sy, 1 + stueck(s, 0, 0.2) * 3.5 + stueck(s, 0.5, 0.86) * 5, 1 - stueck(s, 0.86, 1));
        if (s >= 1) { this.anim = null; this.an = false; this.#setze(1, 1, 1, 0); if (this.nachAus) { this.nachAus(); this.nachAus = null; } }
      } else {
        const sx = 0.02 + weich(stueck(s, 0, 0.14)) * 0.98, auf = weich(stueck(s, 0.3, 0.82)), sy = 0.006 + auf * 1.034 - weich(stueck(s, 0.82, 1)) * 0.04;
        this.#setze(sx, sy, 1 + (1 - auf) * 5, stueck(s, 0, 0.08));
        if (s >= 1) { this.anim = null; this.#setze(1, 1, 1, 1); }
      }
    } else if (this.an) u.uHell.value = this.hell * (this.pegel === undefined ? 1 : this.pegel);
    // Flackern (beim Tod): Das Bild bricht in unregelmäßigen Abständen kurz ein, auf allen Röhren im selben Takt
    if (this.flacker && !ruhig) u.uHell.value *= 1 - this.flacker * flackerTief(t);
    const st = this.stoer; u.uStoer.value = t < st.bis ? st.staerke * (1 - (t - st.von) / (st.bis - st.von)) : (this.dauerStoer || 0);
    u.uRot.value = this.rot;
    if (this.licht) this.licht.intensity = this.lichtStark * (this.an || this.anim ? klemme(u.uHell.value / this.hell, 0, 1.6) : 0) * (1 + this.rot * 0.4);
    const geladen = this.#lade();
    const mip = this.mipImmer || !!this.anim, mipNeu = mip !== this.mipWar; this.mipWar = mip; for (const z of this.rt) z.texture.mipmapsAutoUpdate = mip;
    this.mesh.material = mip ? this.mat : this.matFein;
    const immer = !e.halb || !!window.FILM, offen = this.klingt > 0 || this.klingtLang > 0;
    const lauf = immer || geladen || offen || this.nachlauf || (mip && mipNeu);   // die verkleinerten Kopien entstehen mit dem Durchlauf: Darum einer, sobald der Schirm sie braucht
    if (lauf) {
      const n = this.matNach.uniforms, k = o.abkling, f = ruhig || this.ohneNachleuchten ? 0 : 1;
      n.uAbkling.value.set(f * Math.exp(-dt / k[0]), f * Math.exp(-dt / k[1]), f * Math.exp(-dt / k[2]));
      n.uAbklingLang.value.setScalar(f * Math.exp(-dt / this.langZeit));
      n.tAlt.value = this.rt[this.akt].texture; this.akt = 1 - this.akt;
      e.durchlauf(this.matNach, this.rt[this.akt]);
      u.tBild.value = this.rt[this.akt].texture;
      if (f) {
        this.klingt = this.klingt > 0 ? this.klingt * Math.exp(-dt / Math.max(k[0], k[1], k[2])) * 1.001 - 0.00119 : 0;
        this.klingtLang = this.klingtLang > 0 && this.lang ? this.klingtLang * Math.exp(-dt / this.langZeit) * 1.001 - 0.00119 : 0;
        this.nachlauf = offen && this.klingt <= 0 && this.klingtLang <= 0;   // ausgeklungen: ein Durchlauf zur Sicherheit, dann ist Ruhe
      } else { this.klingt = 0; this.klingtLang = 0; this.nachlauf = false; }   // ohne Nachleuchten steht nach einem Durchlauf genau die Zeichnung da
    }
    // Hängt das Bild gerade von der Zeit ab? Krisseln, Flimmern, eine Störung, Brummstreifen und Zeilenzittern sehen in jedem Bild anders aus.
    const laeuft = !ruhig && (u.uRausch.value > 0 || u.uFlimm.value > 0 || u.uStoer.value > 0 || u.uBrumm.value > 0 || u.uZittern.value > 0);
    const gleich = this.#werteGleich(), anders = immer || lauf || mipNeu || !gleich || laeuft || laeuft !== this.lief || this.frisch;
    this.lief = laeuft; this.frisch = false;
    return anders;
  }
  // Die Werte des Schirm-Shaders (ohne Zeit und Bilder) mit denen vom letzten Bild vergleichen und merken
  #werteGleich() {
    const A = this.uAlt; let i = 0, gleich = true;
    for (const name of this.uNamen) {
      const v = this.u[name].value;
      if (typeof v === 'number') { if (A[i] !== v) { A[i] = v; gleich = false; } i++; continue; }
      const a = v.isColor ? v.r : v.x, b = v.isColor ? v.g : v.y, c = v.isColor ? v.b : 0;
      if (A[i] !== a || A[i + 1] !== b || A[i + 2] !== c) { A[i] = a; A[i + 1] = b; A[i + 2] = c; gleich = false; }
      i += 3;
    }
    return gleich;
  }

  /* Die Zeichnung zur Grafikkarte bringen: ganz oder nur die neu gemalten Ausschnitte. Sind die Ausschnitte zusammen größer
     als das halbe Bild, geht es ganz. Meldet, ob etwas hochgeladen wurde. Danach leuchtet das alte Bild dort nach (klingt), im
     Feld des langen Nachleuchtens nur, wenn der Ausschnitt es berührt. */
  #lade() {
    const T = this.teile, H = this.cv.height, G = this.geladen, L = this.lang; let neu = false;
    if (!this.schmutz && T.length) { let summe = 0; for (const q of T) summe += q[2] * q[3]; if (summe > this.cv.width * H * 0.5) this.schmutz = true; }
    if (this.schmutz) { this.tex.needsUpdate = true; this.schmutz = false; G.ganz++; G.punkte += this.cv.width * H; neu = true; this.klingt = 1; this.klingtLang = L ? 1 : 0; }
    else for (const [x, y, w, h] of T) {
      this.kasten.min.set(x, y); this.kasten.max.set(x + w, y + h); this.ziel.set(x, y);
      this.e.renderer.copyTextureToTexture(this.quelle, this.tex, this.kasten, this.ziel); G.teile++; G.punkte += w * h;
      neu = true; this.klingt = 1;
      if (L && x < L[2] * this.sx && x + w > L[0] * this.sx && y < L[3] * this.sy && y + h > L[1] * this.sy) this.klingtLang = 1;
    }
    T.length = 0;
    return neu;
  }
  // Was das Gehäuse von dieser Röhre sieht: ihren Schein, in Stufen von einem halben Prozent, und seine Farbe
  hausKennung() { const l = this.licht; return l ? Math.round(l.intensity / (this.lichtStark || 1) * 200) + '#' + l.color.getHex() : ''; }

  weg() {
    const e = this.e; e.roehren.splice(e.roehren.indexOf(this), 1); e.ziele.splice(e.ziele.indexOf(this.mesh), 1); e.schirme.remove(this.mesh); e.hausNeu();
    this.leereFlaechen();   // was gerade gedrückt ist, gilt als losgelassen: Nach einem Umbau des Geräts löst ein liegender Finger nichts aus
    if (this.nachAus) { this.nachAus(); this.nachAus = null; }   // wer auf das Ausschalten wartet, wartet sonst ewig
    this.rt[0].dispose(); this.rt[1].dispose(); this.tex.dispose(); this.quelle.dispose(); this.mat.dispose(); this.matFein.dispose(); this.matLoch.dispose(); this.matNach.dispose(); this.mesh.geometry.dispose();
  }
}
