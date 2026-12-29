/* Töne der Version 2: ruhig und dunkel, wie von einem Messgerät. Nichts klickt, nichts zirpt.
   Vorbild ist der Dauerton der Herzlinie: Zwei fast gleiche Sinusschwingungen liegen übereinander, ihr kleiner Abstand lässt
   den Ton in ruhigen Pulsen an- und abschwellen (Schwebung). So sind hier die Töne gebaut, bis auf den Schlag. Basti am
   27.12.2026 zur Fassung davor, die klapperte und zirpte: „zu klicky und niedlich, das muss cooler und dunkler werden“, der
   Dauerton „ist cool“. Alles entsteht im Browser (Web Audio) aus Sinusschwingungen, es gibt keine Aufnahmen.
   - puls: weiche Pulse auf fester Tonhöhe. Jeder Puls schwillt aus der Stille an und wieder ab.
   - schlag: ein dumpfer, tiefer Schlag (Relais, Treffer). Mit ihm schreibt auch die Laufschrift, ein Schlag je Wort. Basti hat
     ihn dafür am 27.12.2026 an der zweiten Hörprobe gewählt: Nach dem Klang der Laufschrift gefragt, nannte er „Sekunde 17-18“,
     dort stand dieser Schlag.
   - Die Tonhöhen der Pulse sind Bruchteile der Tonhöhe des Dauertons (die Hälfte, ein Drittel, ein Viertel, zwei Drittel,
     drei Viertel): So passen sie zueinander, und kein Ton liegt höher als der Dauerton.
   - Dringendes ist ein Zweiklang, der sich reibt, und pulst schneller. Je ruhiger der Anlass, desto langsamer und leiser.
   Ab Werk aus. Browser lassen Ton erst nach einem Tipp auf die Seite zu, deshalb weckt der erste Tipp die Tonausgabe.
   Ein Ton, der bis dahin fällig war, wird nicht nachgeholt. ab ist bei jedem Ton der Abstand zu jetzt in Sekunden. */
const F = 980; // Tonhöhe des Dauertons in Hz
const LAUT_WORT = 0.09; // Schlag der Laufschrift. Der Schlag einer Röhre hat 0.15, das sind gut 4 dB mehr.
export const TON = {
  an: false, ctx: null, aus: null,
  schalte(an) {
    this.an = !!an;
    if (this.an && !this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.an = false; } }
    if (this.ctx && this.an) { this.baue(); this.ctx.resume().catch(() => {}); }
  },
  wecke() { if (this.an && this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },
  // Hörprobe beim Einschalten: der Ton einer Taste, dann eine kurze Zeile Laufschrift. Wartet, bis der Browser die Tonausgabe freigibt.
  probe() {
    const c = this.ctx; if (!this.an || !c) return;
    const spiele = () => { if (!this.bereit()) return; this.druck(true); this.zeile('xxx xxx xx xxxxxxx', 0.25); };
    if (c.state === 'running') spiele(); else c.resume().then(spiele).catch(() => {});
  },
  bereit() { return !!(this.an && this.ctx && this.ctx.state === 'running' && this.aus); },
  // Ausgang, einmal je Tonausgabe: Hochpass und Tiefpass begrenzen den Bereich, eine leichte Sättigung gibt lauten Tönen etwas Wärme
  baue() {
    const c = this.ctx; if (!c || (this.aus && this.aus.context === c)) return;
    const hp = c.createBiquadFilter(), tp = c.createBiquadFilter(), ws = c.createWaveShaper(), g = c.createGain();
    hp.type = 'highpass'; hp.frequency.value = 60; hp.Q.value = 0.7; tp.type = 'lowpass'; tp.frequency.value = 5200; tp.Q.value = 0.8;
    const n = 1024, kurve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; kurve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); }
    ws.curve = kurve; g.gain.value = 0.9; hp.connect(tp); tp.connect(ws); ws.connect(g); g.connect(c.destination); this.aus = hp;
  },
  /* n weiche Pulse der Länge takt (Sekunden) auf der Tonhöhe f. Dahinter stehen zwei Sinusschwingungen im Abstand 1/takt,
     die zweite gegenläufig: Ihre Summe ist am Anfang und am Ende jedes Pulses still und dazwischen ein reiner Ton.
     f2 legt einen zweiten Ton dazu (Zweiklang). laut ist der Ausschlag einer einzelnen Schwingung. */
  puls(ab, { f = F / 2, f2 = 0, takt = 0.2, n = 1, laut = 0.012 } = {}) {
    const c = this.ctx, t = c.currentTime + ab, ende = t + n * takt, g = c.createGain(), gegen = c.createGain();
    g.gain.value = laut; gegen.gain.value = -1; gegen.connect(g); g.connect(this.aus);
    for (const ton of f2 ? [f, f2] : [f]) for (const seite of [1, -1]) {
      const o = c.createOscillator(); o.frequency.value = ton + seite * 0.5 / takt; o.connect(seite > 0 ? g : gegen); o.start(t); o.stop(ende);
    }
  },
  // Dumpfer, tiefer Schlag: Die Tonhöhe sackt schnell ab. Der Einsatz dauert einige Millisekunden, damit nichts klickt.
  schlag(ab, { f = 120, f2 = 58, lang = 0.16, laut = 0.15 } = {}) {
    const c = this.ctx, t = c.currentTime + ab, g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + 0.006); g.gain.setTargetAtTime(0, t + 0.006, lang / 4);
    for (const [vielfach, anteil] of [[1, 1], [2, 0.3]]) { // der Oberton trägt den Schlag auf kleinen Lautsprechern
      const o = c.createOscillator(), og = c.createGain(); og.gain.value = anteil;
      o.frequency.setValueAtTime(f * vielfach, t); o.frequency.exponentialRampToValueAtTime(f2 * vielfach, t + lang * 0.6);
      o.connect(og); og.connect(g); o.start(t); o.stop(t + lang * 2 + 0.02);
    }
    g.connect(this.aus);
  },

  /* Laufschrift (kern/zeichner.js, Fernschreiber): Mit dem ersten Zeichen jedes Wortes fällt ein dumpfer, tiefer Schlag. Es ist
     derselbe wie beim Schalten einer Röhre (klack), nur leiser, weil er sich mit jedem Wort wiederholt. Zwischen den Wörtern
     ist es still. Die Länge des Wortes (dauer, in Sekunden) ändert den Klang nicht. */
  wort(ab = 0, dauer = 0.1) { if (this.bereit() && dauer > 0) this.schlag(ab, { laut: LAUT_WORT }); },
  // Eine ganze Zeile Laufschrift auf einmal, im Tempo des Fernschreibers (Hörprobe). Vom Text zählen nur die Längen der Wörter.
  zeile(text, ab = 0, cps = 30) {
    let i = 0;
    for (const w of text.split(' ')) { const n = [...w].length; if (n) this.wort(ab + i / cps, n / cps); i += n + 1; }
  },
  // Taste gedrückt. Angenommen: ein kurzer, tiefer Puls. Abgelehnt: zwei Pulse eines Zweiklangs, der sich reibt.
  druck(gut = true, ab = 0) {
    if (!this.bereit()) return;
    if (gut) this.puls(ab, { f: F / 3, takt: 0.07, laut: 0.016 });
    else this.puls(ab, { f: F / 3, f2: F / 3 * 1.0595, takt: 0.13, n: 2, laut: 0.013 });
  },
  // Reiter, Blatt oder Seite gewechselt: ein sehr kurzer, leiser Puls
  blatt(ab = 0) { if (this.bereit()) this.puls(ab, { f: F / 2, takt: 0.045, laut: 0.008 }); },
  // Eine Röhre schaltet, das Schiff bekommt einen Treffer: ein dumpfer Schlag
  klack(ab = 0) { if (this.bereit()) this.schlag(ab); },
  // Hinweis: zwei ruhige Pulse
  hinweis(ab = 0) { if (this.bereit()) this.puls(ab, { f: F * 2 / 3, takt: 0.17, n: 2, laut: 0.016 }); },
  // Alarm: vier schnelle Pulse eines Zweiklangs im Tritonus
  alarm(ab = 0) { if (this.bereit()) this.puls(ab, { f: F / 2, f2: F / 2 * Math.SQRT2, takt: 0.12, n: 4, laut: 0.022 }); },
  // Abgebrochener Quantensprung: drei langsame, tiefe Pulse eines Zweiklangs im Tritonus
  abbruch(ab = 0) { if (this.bereit()) this.puls(ab, { f: F / 4, f2: F / 4 * Math.SQRT2, takt: 0.36, n: 3, laut: 0.026 }); },
  // Neuer Auftrag: drei ruhige Pulse, dann schreibt die Laufschrift
  auftrag(ab = 0) { if (this.bereit()) this.puls(ab, { f: F * 3 / 4, takt: 0.26, n: 3, laut: 0.016 }); },
  // Tod: der Dauerton der Herzlinie. Zwei Sinusschwingungen knapp neben 980 Hz, der Ton pulst ruhig, rund dreimal je Sekunde.
  dauerton(sek = 2.6, ab = 0) {
    if (!this.bereit()) return;
    const c = this.ctx, t = c.currentTime + ab, g = c.createGain(), laut = 0.012;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + 0.01); g.gain.setValueAtTime(laut, t + sek - Math.min(0.5, sek * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, t + sek);
    for (const v of [-0.0015, 0.0015]) { const o = c.createOscillator(); o.frequency.value = F * (1 + v); o.connect(g); o.start(t); o.stop(t + sek + 0.03); }
    g.connect(this.aus);
  }
};
addEventListener('pointerdown', () => TON.wecke(), true);
