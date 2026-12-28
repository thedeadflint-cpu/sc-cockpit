/* Die Engine: eine 3D-Szene (three.js) mit festem Blick auf das Gerät, dahinter die Nachbearbeitung wie durch eine Kamera
   (Überstrahlen, Farbsäume, Randabschattung, Korn). Die Bühne misst 1600 × 900 Einheiten und liegt bei z = 0,
   x nach rechts, y nach oben, der Nullpunkt in der Mitte. Bauteile ragen dem Betrachter entgegen (z > 0).
   Ein Gerät, das auch hochkant gebaut ist (kannHoch), bekommt in einem hohen Fenster die Bühne 900 × 1600.

   Gehäuse: Die Kamera steht fest, und am Gehäuse ändert sich selten etwas. Darum wird es nicht mit jedem Bild gerechnet,
   sondern einmal in ein eigenes Bild (rtHaus) und erst wieder, wenn sich sein Licht oder eine seiner Flächen ändert (hausNeu,
   hausKennung der Röhren). Der Schirm steht darin als Platzhalter ohne Deckung (FS_LOCH). Mit jedem Bild wird das Gehäuse nur
   kopiert, und die Schirme (eigene Szene: schirme) malen sich dort hinein, wo es sie frei lässt. Die Kantenglättung (glatt)
   gilt dem Bild des Gehäuses: Sie kostet darum nur dann Rechenzeit, wenn es neu entsteht.

   Ruhe: Ein Bild, das Punkt für Punkt dem vorigen gliche, wird nicht gerechnet. Der Bildschirm zeigt dann weiter das letzte.
   Neu gerechnet wird, wenn eine Röhre es verlangt (leuchte in roehre.js: neu gemalt, Nachleuchten klingt aus, ein Wert des
   Shaders hat sich geändert, Krisseln oder Störung laufen), wenn das Gehäuse neu entsteht, wenn das Korn des Schlussbilds
   läuft, wenn sich Größe oder Einstellungen ändern (muss), am Prüfstand (FILM) immer, und sonst einmal je Sekunde. */
import * as THREE from '../lib/three.module.js';
import { VS_VOLL, FS_HELL, FS_RUNTER, FS_HOCH, FS_SCHLUSS, FS_KOPIE } from './shader.js';

export const BUEHNE = { w: 1600, h: 900 };
// Ruhig: Das Gerät verlangt weniger Bewegung, oder sie ist in den Optionen abgestellt (aus). Dann steht alles ohne Animation.
const WENIGER = matchMedia('(prefers-reduced-motion: reduce)');
export const RUHIG = { aus: false, get matches() { return this.aus || WENIGER.matches; }, get geraet() { return WENIGER.matches; } };
export const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const FOV = 20, RAD = Math.PI / 180, LUFT = 1.012;   // LUFT: etwas Rand um die Bühne. Die Kamera steht fest: Das Bild kippt und schwenkt nicht.
const QUER = [1600, 900], ABSTAND = (QUER[1] / 2) * LUFT / Math.tan(FOV / 2 * RAD);

/* Auflösungen zur Wahl: lange und kurze Seite des Bildes in Bildpunkten. Gerechnet wird in der Auflösung des Bildschirms,
   höchstens in der gewählten. „Automatisch“ nimmt die Grenze der Gütestufe. */
export const AUFL = { fhd: [1920, 1080], wqhd: [2560, 1440], uhd: [3840, 2160] };
/* Gütestufen: höchste Auflösung der Automatik und Stufen des Überstrahlens (ab einem Viertel der Bildgröße). Die Bildrate
   ist eine eigene Wahl (fps der Engine, Optionen): 30, 20 oder 15 Bilder je Sekunde, ab Werk 30. Mehr als 30 lohnt nicht:
   Der Schirm malt höchstens so oft neu (typ/c.js). */
export const GUETE = {
  hoch: { aufl: 'uhd', stufen: 5 },
  mittel: { aufl: 'wqhd', stufen: 4 },
  sparsam: { aufl: 'fhd', stufen: 3 },
};
const KORN = 0.032;   // Stärke des Korns im Schlussbild bei vollem Krisseln

export class Engine {
  constructor(canvas, rahmen) {
    this.canvas = canvas; this.rahmen = rahmen || canvas.parentElement;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    r.setClearColor(0x000000, 1);
    this.halb = !!(r.extensions.get('EXT_color_buffer_float') || r.extensions.get('EXT_color_buffer_half_float'));
    this.typ = this.halb ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.szene = new THREE.Scene();
    this.schirme = new THREE.Scene();   // die Schirme der Röhren: Sie werden mit jedem Bild gerechnet, das Gehäuse nicht
    this.kamera = new THREE.PerspectiveCamera(FOV, 16 / 9, 200, 9000);
    this.kamera.position.set(0, 0, ABSTAND);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false;
    this.quadSzene = new THREE.Scene(); this.quadSzene.add(this.quad);
    this.quadKamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.guete = 'mittel'; this.aufl = 'auto'; this.glatt = false; this.hausAlt = true; this.hausKs = ''; this.hausBilder = 0; this.kannHoch = false; this.hoch = false; this.beiFormat = null; this.abstand = ABSTAND;
    this.roehren = []; this.vorBild = []; this.ziele = [];
    // fps: Obergrenze der Bildrate. krissel: Stärke von Rauschen und Korn, 1 = voll (setzeKrissel). muss: Das nächste Bild wird in jedem Fall gerechnet.
    this.fps = 30; this.krissel = 1; this.muss = true; this.neuZeit = 0; this.kornLief = false; this.filmAlt = [];
    // Bildrate: wert = Takte je Sekunde, neu = davon wirklich gerechnete Bilder
    this.zeit = 0; this.letzte = 0; this.bildNr = 0; this.gerechnet = 0; this.fpsMess = { n: 0, k: 0, t: 0, wert: 30, neu: 30, langsam: 0 };
    this.matHell = this.mat(FS_HELL, { tBild: null, uHalb: new THREE.Vector2(), uSchwelle: 0.62, uKnie: 0.5 });
    this.matRunter = this.mat(FS_RUNTER, { tBild: null, uHalb: new THREE.Vector2() });
    this.matHoch = this.mat(FS_HOCH, { tBild: null, tDazu: null, uHalb: new THREE.Vector2(), uStreu: 1, uAnteil: 1 });
    this.matKopie = this.mat(FS_KOPIE, { tBild: null });
    this.matSchluss = this.mat(FS_SCHLUSS, { tSzene: null, tBluete: null, uBluete: 0.62, uKorn: KORN, uVignette: 0.42, uSaum: 0.0035, uZeit: 0, uBelichtung: 1, uAufl: new THREE.Vector2(1, 1) });
    this.film = this.matSchluss.uniforms;
    this.strahl = new THREE.Raycaster(); this.zeiger = new THREE.Vector2();
    this.#zeigerEin();
    this.passe();
    // Wo der Browser sie nennt, zählt die Größe des Rahmens in echten Bildpunkten des Bildschirms: Dann liegt das Bild Punkt auf Punkt
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(es => { const d = es[0] && es[0].devicePixelContentBoxSize && es[0].devicePixelContentBoxSize[0]; this.geraetPx = d ? [d.inlineSize, d.blockSize] : null; this.passe(); });
      try { ro.observe(this.rahmen, { box: 'device-pixel-content-box' }); } catch (e) { ro.observe(this.rahmen); }
    }
    addEventListener('resize', () => this.passe());
    // Nach einer Pause zeigt der Bildschirm nicht sicher noch das letzte Bild: Das nächste wird gerechnet. Nach einem Verlust der
    // Grafik sind auch die Bilder im Grafikspeicher fort: Gehäuse und Zeichnungen entstehen neu.
    document.addEventListener('visibilitychange', () => { this.muss = true; });
    addEventListener('pageshow', () => { this.muss = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.muss = true; this.hausAlt = true; for (const q of this.roehren) q.neu(); });
  }

  mat(fs, uniforms, vs = VS_VOLL) {
    const u = {}; for (const k in uniforms) u[k] = { value: uniforms[k] };
    return new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  }
  ziel(w, h, opt = {}) {
    return new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: this.typ, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...opt });
  }
  durchlauf(material, ziel) { this.quad.material = material; this.renderer.setRenderTarget(ziel); this.renderer.render(this.quadSzene, this.quadKamera); }

  setzeGuete(name) { if (!GUETE[name]) return; this.guete = name; this.passe(true); }
  // Auflösung: 'auto' (die des Bildschirms, höchstens die der Gütestufe) oder eine feste Obergrenze aus AUFL
  setzeAufloesung(name) { this.aufl = AUFL[name] ? name : 'auto'; this.passe(true); }
  // Kantenglättung des Gehäuses (vierfach). Ab Werk aus.
  setzeGlatt(an) { if (this.glatt === !!an) return; this.glatt = !!an; this.passe(true); }
  // Am Gehäuse hat sich etwas geändert (eine Leuchtfläche, ein Umbau): Sein Bild entsteht mit dem nächsten Bild neu
  hausNeu() { this.hausAlt = true; }
  // Krisseln: Stärke von Rauschen (jede Röhre liest sie in leuchte) und Korn, 0 bis 1. Das Flimmern der Helligkeit gibt es nur bei 1.
  setzeKrissel(f) { this.krissel = klemme(+f || 0, 0, 1); this.film.uKorn.value = KORN * this.krissel; this.muss = true; }

  /* Größe des Bildes an den Rahmen anpassen. Die Bühne bleibt ganz sichtbar, ein breiteres Fenster zeigt mehr vom Raum.
     Gerechnet wird in den Bildpunkten des Bildschirms, höchstens in der gewählten Auflösung. */
  passe(neu = false) {
    const w = Math.max(2, this.rahmen.clientWidth), h = Math.max(2, this.rahmen.clientHeight), G = GUETE[this.guete];
    const dw = window.devicePixelRatio || 1, gp = this.geraetPx, voll = gp && Math.abs(gp[0] - w * dw) < 2 && Math.abs(gp[1] - h * dw) < 2 ? gp : [w * dw, h * dw];
    const grenze = AUFL[this.aufl] || AUFL[G.aufl], f = Math.min(1, grenze[0] / Math.max(voll[0], voll[1]), grenze[1] / Math.min(voll[0], voll[1]));
    const bw = Math.max(2, Math.round(voll[0] * f)), bh = Math.max(2, Math.round(voll[1] * f)), hoch = this.kannHoch && w < h;
    if (!neu && bw === this.bw && bh === this.bh && hoch === this.hoch) return;
    const wechsel = hoch !== this.hoch; this.hoch = hoch;
    BUEHNE.w = hoch ? QUER[1] : QUER[0]; BUEHNE.h = hoch ? QUER[0] : QUER[1];
    this.bw = bw; this.bh = bh; this.dpr = bw / w;
    this.renderer.setPixelRatio(1); this.renderer.setSize(bw, bh, false);
    this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
    // Die Kamera steht in festem Abstand. Ihr Blickwinkel öffnet sich so weit, dass die Bühne in Höhe und Breite ins Bild passt.
    const asp = w / h, k = this.kamera, tan = Math.max(BUEHNE.h / 2, BUEHNE.w / 2 / asp) * LUFT / ABSTAND;
    k.aspect = asp; k.fov = 2 * Math.atan(tan) / RAD;
    k.updateProjectionMatrix();
    this.massstab = bh / 2 / (ABSTAND * tan);   // Bildpunkte je Bühnen-Einheit
    for (const z of [this.rtSzene, this.rtHaus, ...(this.rtRunter || []), ...(this.rtHoch || [])]) z && z.dispose();
    this.rtSzene = this.ziel(bw, bh);
    this.rtHaus = this.ziel(bw, bh, { depthBuffer: true, samples: this.glatt ? 4 : 0 }); this.hausAlt = true; this.muss = true;
    // Überstrahlen: Die erste Stufe hat ein Viertel der Bildgröße, jede weitere die Hälfte der vorigen. Bis 5.10 begann es bei
    // der halben Größe: Die feinste Stufe von damals fehlt, ihr Gewicht trägt jetzt die erste (1 + 0,8).
    this.rtRunter = []; this.rtHoch = [];
    let sw = bw >> 1, sh = bh >> 1;
    for (let i = 0; i < G.stufen; i++) { sw = Math.max(2, sw >> 1); sh = Math.max(2, sh >> 1); this.rtRunter.push(this.ziel(sw, sh)); if (i < G.stufen - 1) this.rtHoch.push(this.ziel(sw, sh)); }
    const roh = [1.8, 0.62, 0.48, 0.38, 0.3].slice(0, G.stufen), sum = roh.reduce((a, b) => a + b, 0); this.gewichte = roh.map(v => v / sum);
    this.film.uAufl.value.set(bw, bh);
    if (wechsel && this.beiFormat) this.beiFormat(hoch);   // das Gerät baut sich für das andere Format neu
    for (const r of this.roehren) r.passe();
  }

  // Raum, der sich in Lack, Kunststoff und Tasten spiegelt: dunkel, mit wenigen weichen Lichtflächen
  umgebung({ decke = 0xbfd4ff, deckeStark = 3.2, seite = 0xffd0a0, seiteStark = 1.1 } = {}) {
    const raum = new THREE.Scene();
    const kiste = new THREE.Mesh(new THREE.BoxGeometry(40, 24, 40), new THREE.MeshBasicMaterial({ color: 0x06080a, side: THREE.BackSide }));
    raum.add(kiste);
    const feld = (farbe, stark, w, h, pos, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(stark), side: THREE.DoubleSide })); m.position.set(...pos); m.rotation.set(...rot); raum.add(m); };
    feld(decke, deckeStark, 14, 3.2, [0, 10.5, 9], [Math.PI / 2, 0, 0]);
    feld(decke, deckeStark * 0.5, 5, 2.2, [-11, 9, 14], [Math.PI / 2, 0, 0]);
    feld(seite, seiteStark, 4, 7, [-18, 1, 8], [0, Math.PI / 2, 0]);
    feld(0x9fb6c8, 0.5, 18, 5, [0, -2, 19], [0, 0, 0]);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const rt = pm.fromScene(raum, 0.035);
    if (this.raumZiel) this.raumZiel.dispose(); this.raumZiel = rt;
    this.szene.environment = rt.texture; this.szene.environmentIntensity = 1; this.hausAlt = true;
    pm.dispose(); kiste.geometry.dispose();
  }

  // ---- Zeiger: Tasten und Schirme treffen
  #zeigerEin() {
    const c = this.canvas; let gedrueckt = null;
    const triff = ev => {
      const b = c.getBoundingClientRect();
      this.zeiger.set((ev.clientX - b.left) / b.width * 2 - 1, -((ev.clientY - b.top) / b.height * 2 - 1));
      this.strahl.setFromCamera(this.zeiger, this.kamera);
      const t = this.strahl.intersectObjects(this.ziele, false)[0];
      if (!t) return null;
      const g = t.object.userData.griff; if (!g) return null;
      return g.triff ? g.triff(t) : g;
    };
    c.addEventListener('pointerdown', ev => { const g = triff(ev); if (!g) return; gedrueckt = g; g.runter && g.runter(); try { c.setPointerCapture(ev.pointerId); } catch (e) { /* ohne Belang */ } ev.preventDefault(); });
    const los = ev => { const g = gedrueckt; gedrueckt = null; if (!g) return; const jetzt = ev.type === 'pointerup' ? triff(ev) : null; g.hoch && g.hoch(jetzt === g || (jetzt && g.id && jetzt.id === g.id)); };
    c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los);
    c.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse') return; const g = triff(ev); c.style.cursor = g && !g.stumm ? 'pointer' : 'default'; if (this.schwebt !== g) { this.schwebt && this.schwebt.schweb && this.schwebt.schweb(false); this.schwebt = g; g && g.schweb && g.schweb(true); } });
    c.addEventListener('pointerleave', () => { this.schwebt && this.schwebt.schweb && this.schwebt.schweb(false); this.schwebt = null; });
  }

  // ---- Bildschleife
  start() {
    if (this.raf) return;
    const tick = ms => { this.raf = requestAnimationFrame(tick); this.bild(ms / 1000); };
    this.raf = requestAnimationFrame(tick);
  }
  halt() { cancelAnimationFrame(this.raf); this.raf = 0; }

  bild(jetzt) {
    const film = !!window.FILM;
    if (film) jetzt = window.FILM.t;
    else if (jetzt - this.letzte < 1 / this.fps - 0.004) return; // Obergrenze der Bildrate: Bei 30 bekommt ein Bildschirm mit 60 Hz jedes zweite Bild, einer mit 144 Hz jedes fünfte
    const dt = klemme(jetzt - this.letzte, 0, 0.1); this.letzte = jetzt; this.zeit = jetzt; this.bildNr++;
    for (const f of this.vorBild) f(jetzt, dt);
    // Ruhe (siehe Kopf): Sieht das Bild aus wie das vorige, wird es nicht gerechnet
    let neu = this.muss || film || jetzt - this.neuZeit >= 1 || jetzt < this.neuZeit; this.muss = false;
    for (const r of this.roehren) if (r.leuchte(dt, jetzt)) neu = true;
    const R = this.renderer;
    // Gehäuse: nur neu, wenn sich sein Licht (der Schein der Schirme) oder eine seiner Flächen geändert hat
    let ks = ''; for (const r of this.roehren) ks += r.hausKennung() + '|';
    if (this.hausAlt || ks !== this.hausKs) { this.hausAlt = false; this.hausKs = ks; this.hausBilder++; R.setRenderTarget(this.rtHaus); R.render(this.szene, this.kamera); neu = true; }
    // Schlussbild: Das Korn sieht in jedem Bild anders aus, solange es läuft. Sonst zählt, ob sich einer seiner Werte geändert hat.
    const f = this.film, korn = f.uKorn.value > 0 && !RUHIG.matches, A = this.filmAlt, werte = [f.uBluete.value, f.uKorn.value, f.uVignette.value, f.uSaum.value, f.uBelichtung.value];
    if (korn || korn !== this.kornLief || werte.some((v, i) => v !== A[i])) neu = true;
    this.kornLief = korn; this.filmAlt = werte;
    if (neu) { this.neuZeit = jetzt; this.gerechnet++; this.zeichne(jetzt); }
    // Bildrate messen: Takte und gerechnete Bilder. Zu langsam ist die Grafik, wenn die Takte nicht mehr nachkommen.
    const m = this.fpsMess; m.n++; m.t += dt; if (neu) m.k++;
    if (m.t >= 1) { m.wert = m.n / m.t; m.neu = m.k / m.t; m.langsam = m.wert < this.fps * 0.62 ? m.langsam + 1 : 0; m.n = 0; m.k = 0; m.t = 0; if (m.langsam >= 4 && this.selbstSparen && !film) { m.langsam = 0; this.selbstSparen(); } }
  }
  // Das Bild rechnen: das Gehäuse als Kopie, darauf die Schirme, soweit es sie frei lässt, dann Überstrahlen und Schlussbild
  zeichne(jetzt) {
    const R = this.renderer;
    this.matKopie.uniforms.tBild.value = this.rtHaus.texture; this.durchlauf(this.matKopie, this.rtSzene);
    for (const r of this.roehren) { r.u.tHaus.value = this.rtHaus.texture; r.u.uBildAufl.value.set(this.bw, this.bh); }
    R.autoClear = false; R.setRenderTarget(this.rtSzene); R.render(this.schirme, this.kamera); R.autoClear = true;
    // Überstrahlen
    const dn = this.rtRunter, up = this.rtHoch, n = dn.length;
    let u = this.matHell.uniforms; u.tBild.value = this.rtSzene.texture; u.uHalb.value.set(1 / this.bw, 1 / this.bh);
    this.durchlauf(this.matHell, dn[0]);
    for (let i = 1; i < n; i++) { u = this.matRunter.uniforms; u.tBild.value = dn[i - 1].texture; u.uHalb.value.set(0.5 / dn[i].width, 0.5 / dn[i].height); this.durchlauf(this.matRunter, dn[i]); }
    let klein = dn[n - 1]; const gw = this.gewichte;
    for (let i = n - 2; i >= 0; i--) { u = this.matHoch.uniforms; u.tBild.value = klein.texture; u.tDazu.value = dn[i].texture; u.uStreu.value = i === n - 2 ? gw[n - 1] : 1; u.uAnteil.value = gw[i]; u.uHalb.value.set(0.5 / klein.width, 0.5 / klein.height); this.durchlauf(this.matHoch, up[i]); klein = up[i]; }
    const f = this.film; f.tSzene.value = this.rtSzene.texture; f.tBluete.value = klein.texture; f.uZeit.value = RUHIG.matches ? 0 : jetzt;
    this.durchlauf(this.matSchluss, null);
  }
  einzelbild(t) { window.FILM = { t }; this.bild(t); }
}
