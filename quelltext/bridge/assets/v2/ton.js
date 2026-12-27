/* Töne der Version 2: Klappern, Relais, Rauschen und raue Summer wie aus einem alten Bordrechner, keine reinen Pieptöne.
   Alles entsteht im Browser (Web Audio) aus Rauschen und einfachen Schwingungen, es gibt keine Aufnahmen.
   - Ein Ton besteht aus kurzen Rauschstößen (stoss) und rauen Schwingungen mit gleitender Tonhöhe (schwing).
   - Alles läuft durch einen „Lautsprecher“ (Hochpass, Tiefpass, leichte Sättigung): So klingt es nach einem kleinen Gerät.
   - Tonhöhe und Lautstärke fallen jedes Mal ein wenig anders aus, wie bei einem mechanischen Teil.
   Ab Werk aus. Browser lassen Ton erst nach einem Tipp auf die Seite zu, deshalb weckt der erste Tipp die Tonausgabe.
   Ein Ton, der bis dahin fällig war, wird nicht nachgeholt. ab ist bei jedem Ton der Abstand zu jetzt in Sekunden. */
const zuf = (a, b) => a + Math.random() * (b - a);
const SATZ = /[.,:;!?·…\-–]/;
export const TON = {
  an: false, ctx: null, aus: null, rauschen: null,
  schalte(an) {
    this.an = !!an;
    if (this.an && !this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.an = false; } }
    if (this.ctx && this.an) { this.baue(); this.ctx.resume().catch(() => {}); }
  },
  wecke() { if (this.an && this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },
  // Hörprobe beim Einschalten: eine kurze Zeile Laufschrift mit Wagenanschlag. Wartet, bis der Browser die Tonausgabe freigibt.
  probe() {
    const c = this.ctx; if (!this.an || !c) return;
    const spiele = () => { if (!this.bereit()) return; this.druck(true); for (let i = 0; i < 12; i++) this.zeichen(i === 5 ? ' ' : 'x', 0.22 + i / 30); this.zeichen('\n', 0.22 + 12 / 30); };
    if (c.state === 'running') spiele(); else c.resume().then(spiele).catch(() => {});
  },
  bereit() { return !!(this.an && this.ctx && this.ctx.state === 'running' && this.aus); },
  // Ausgang (Hochpass, Tiefpass, Sättigung, Gesamtlautstärke) und ein Vorrat an Rauschen, einmal je Tonausgabe
  baue() {
    const c = this.ctx; if (!c || (this.aus && this.aus.context === c)) return;
    const hp = c.createBiquadFilter(), tp = c.createBiquadFilter(), ws = c.createWaveShaper(), g = c.createGain();
    hp.type = 'highpass'; hp.frequency.value = 150; hp.Q.value = 0.7; tp.type = 'lowpass'; tp.frequency.value = 5200; tp.Q.value = 0.8;
    const n = 1024, kurve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; kurve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); }
    ws.curve = kurve; g.gain.value = 0.9; hp.connect(tp); tp.connect(ws); ws.connect(g); g.connect(c.destination); this.aus = hp;
    const lang = Math.round(c.sampleRate * 1.5), puffer = c.createBuffer(1, lang, c.sampleRate), d = puffer.getChannelData(0);
    for (let i = 0; i < lang; i++) d[i] = Math.random() * 2 - 1;
    this.rauschen = puffer;
  },
  // Rauschstoß: gefiltertes Rauschen mit hartem Anschlag und kurzem Ausklang. f2 lässt den Filter gleiten.
  stoss(ab, { f = 2400, f2 = 0, q = 2, lang = 0.012, laut = 0.1, typ = 'bandpass' } = {}) {
    const c = this.ctx, t = c.currentTime + ab, quelle = c.createBufferSource(), fi = c.createBiquadFilter(), g = c.createGain();
    quelle.buffer = this.rauschen; fi.type = typ; fi.Q.value = q; fi.frequency.setValueAtTime(f, t); if (f2) fi.frequency.exponentialRampToValueAtTime(f2, t + lang);
    g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.0001, t + lang);
    quelle.connect(fi); fi.connect(g); g.connect(this.aus); quelle.start(t, Math.random() * 1.2, lang + 0.03);
  },
  // Raue Schwingung: Die Tonhöhe gleitet von f nach f2. verstimmt setzt zwei leicht verschiedene Schwingungen übereinander, halten hält die Lautstärke bis kurz vor Schluss.
  schwing(ab, { f = 440, f2 = 0, lang = 0.1, laut = 0.05, art = 'square', an = 0.002, verstimmt = 0, halten = false } = {}) {
    const c = this.ctx, t = c.currentTime + ab, g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + an); if (halten) g.gain.setValueAtTime(laut, t + lang - Math.min(0.5, lang * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + lang);
    for (const v of verstimmt ? [-verstimmt, verstimmt] : [0]) {
      const o = c.createOscillator(); o.type = art; o.frequency.setValueAtTime(f * (1 + v), t); if (f2) o.frequency.exponentialRampToValueAtTime(f2 * (1 + v), t + lang);
      o.connect(g); o.start(t); o.stop(t + lang + 0.03);
    }
    g.connect(this.aus);
  },

  /* Ein Zeichen der Laufschrift: der Anschlag als heller Rauschstoß, darunter ein kurzes Zirpen des Rechners, ab und zu ein tieferes Klappern.
     Satzzeichen schlagen tiefer an, Leerzeichen bleiben still. '\n' ist das Zeilenende: Der Wagen schlägt an. */
  zeichen(z = 'x', ab = 0) {
    if (!this.bereit() || z === ' ') return;
    if (z === '\n') { this.stoss(ab, { f: 520, q: 0.9, lang: 0.05, laut: 0.24, typ: 'lowpass' }); this.stoss(ab + 0.014, { f: 1500, q: 3, lang: 0.022, laut: 0.1 }); return; }
    const f = SATZ.test(z) ? zuf(1250, 1650) : zuf(2300, 3900);
    this.stoss(ab, { f, q: zuf(2.5, 5), lang: zuf(0.008, 0.013), laut: zuf(0.15, 0.22) });
    this.schwing(ab, { f: f * 0.5, f2: f * 0.42, lang: 0.018, laut: 0.022 });
    if (Math.random() < 0.18) this.stoss(ab + 0.004, { f: zuf(600, 900), q: 1.5, lang: 0.02, laut: 0.08 });
  },
  // Taste gedrückt: dumpfer Tastenhub und Kontakt. Angenommen: Das Relais zieht an. Abgelehnt: zwei raue Summer.
  druck(gut = true, ab = 0) {
    if (!this.bereit()) return;
    this.stoss(ab, { f: 900, q: 0.9, lang: 0.03, laut: 0.36, typ: 'lowpass' }); this.stoss(ab + 0.002, { f: 3200, q: 4, lang: 0.008, laut: 0.12 });
    if (gut) { this.stoss(ab + 0.07, { f: 2600, q: 5, lang: 0.012, laut: 0.14 }); this.schwing(ab + 0.07, { f: 1850, f2: 1740, lang: 0.045, laut: 0.04, art: 'triangle' }); }
    else for (const d of [0.06, 0.2]) this.schwing(ab + d, { f: 150, f2: 135, lang: 0.11, laut: 0.055, art: 'sawtooth', an: 0.004, verstimmt: 0.012 });
  },
  // Reiter, Blatt oder Seite gewechselt: Relais und ein kurzes Wischen
  blatt(ab = 0) { if (!this.bereit()) return; this.stoss(ab, { f: 1800, q: 2, lang: 0.02, laut: 0.3 }); this.stoss(ab + 0.012, { f: 900, f2: 2600, q: 6, lang: 0.09, laut: 0.14 }); },
  // Schweres Relais: Eine Röhre schaltet, das Schiff bekommt einen Treffer
  klack(ab = 0) {
    if (!this.bereit()) return;
    this.stoss(ab, { f: 500, q: 0.8, lang: 0.09, laut: 0.24, typ: 'lowpass' }); this.schwing(ab, { f: 190, f2: 90, lang: 0.12, laut: 0.1, art: 'sine' }); this.stoss(ab + 0.004, { f: 2100, q: 3, lang: 0.012, laut: 0.1 });
  },
  // Hinweis: zwei kurze, raue Rufe mit hartem Anschlag, die Tonhöhe fällt ab
  hinweis(ab = 0) {
    if (!this.bereit()) return;
    for (const d of [0, 0.13]) { this.stoss(ab + d, { f: 2400, q: 4, lang: 0.012, laut: 0.1 }); this.schwing(ab + d, { f: 1120, f2: 830, lang: 0.085, laut: 0.03, verstimmt: 0.014 }); this.stoss(ab + d, { f: 1000, q: 1.2, lang: 0.07, laut: 0.03 }); }
  },
  // Alarm: zwei Stöße einer rauen Hupe, die Tonhöhe sackt ab
  alarm(ab = 0) {
    if (!this.bereit()) return;
    for (const d of [0, 0.34]) { this.schwing(ab + d, { f: 470, f2: 400, lang: 0.27, laut: 0.11, art: 'sawtooth', an: 0.012, verstimmt: 0.015 }); this.stoss(ab + d, { f: 1200, q: 0.8, lang: 0.2, laut: 0.035 }); }
  },
  // Abgebrochener Quantensprung: drei abfallende Hupstöße
  abbruch(ab = 0) {
    if (!this.bereit()) return;
    for (let i = 0; i < 3; i++) { const d = ab + i * 0.4; this.schwing(d, { f: 620, f2: 330, lang: 0.3, laut: 0.11, art: 'sawtooth', an: 0.01, verstimmt: 0.012 }); this.stoss(d, { f: 900, q: 0.8, lang: 0.16, laut: 0.035 }); }
  },
  // Neuer Auftrag: ein kurzer Datenstoß, schnelle Töne in wechselnder Höhe wie von einem Rechner, der eine Sendung annimmt
  auftrag(ab = 0) {
    if (!this.bereit()) return;
    for (let i = 0; i < 12; i++) { const d = ab + i * 0.04, f = zuf(900, 2700); this.schwing(d, { f, f2: f * zuf(0.9, 1.1), lang: 0.03, laut: 0.022, an: 0.003, verstimmt: 0.01 }); this.stoss(d, { f: zuf(2400, 3600), q: 5, lang: 0.008, laut: i % 3 ? 0.04 : 0.09 }); }
  },
  // Tod: der Dauerton der Herzlinie
  dauerton(sek = 2.6, ab = 0) { if (!this.bereit()) return; this.schwing(ab, { f: 980, lang: sek, laut: 0.012, art: 'sine', an: 0.01, halten: true, verstimmt: 0.0015 }); }
};
addEventListener('pointerdown', () => TON.wecke(), true);
