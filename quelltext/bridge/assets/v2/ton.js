/* Töne der Version 2: kurze Rechtecktöne wie aus einem alten Terminal. Ab Werk aus. Browser lassen Ton erst nach einem Tipp
   auf die Seite zu, deshalb weckt der erste Tipp die Tonausgabe. Ein Ton, der bis dahin fällig war, wird nicht nachgeholt. */
export const TON = {
  an: false, ctx: null,
  schalte(an) {
    this.an = !!an;
    if (this.an && !this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.an = false; } }
    if (this.ctx && this.an) this.ctx.resume().catch(() => {});
  },
  wecke() { if (this.an && this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },
  piep(freq = 1100, lang = 0.03, art = 'square', laut = 0.03, ab = 0) {
    if (!this.an || !this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + ab;
    o.type = art; o.frequency.value = freq; g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.0001, t + lang);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + lang + 0.02);
  },
  taste() { this.piep(880 + Math.random() * 500, 0.022, 'square', 0.018); },          // ein Zeichen der Laufschrift
  druck(gut = true) { this.piep(gut ? 980 : 300, gut ? 0.05 : 0.12, 'square', 0.03); }, // Taste gedrückt, Befehl angenommen oder abgelehnt
  blatt() { this.piep(520, 0.05, 'square', 0.03); },
  klack() { this.piep(140, 0.05, 'square', 0.05); },                                   // Röhre schaltet
  hinweis() { this.piep(700, 0.12, 'square', 0.03); },
  alarm() { this.piep(660, 0.18, 'sawtooth', 0.05); this.piep(440, 0.25, 'sawtooth', 0.05, 0.2); },
  dauerton(sek = 2.6) { this.piep(1000, sek, 'sine', 0.035); }
};
addEventListener('pointerdown', () => TON.wecke(), true);
