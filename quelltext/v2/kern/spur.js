/* Die Spur: eine Zeichenfläche, die nicht malt, sondern mitschreibt. Ein Fenster des Schirms malt zuerst hierher. Aus allem,
   was es dabei zeichnet (jeder Befehl, jede Farbe, jede Zahl), entsteht eine Kennung von zweimal 32 Bit. Ist sie dieselbe wie
   beim letzten Mal, steht das Fenster schon richtig auf dem Schirm, und nichts wird gemalt und nichts zur Grafikkarte geladen.
   Sonst spielt spiele() die mitgeschriebenen Befehle auf der echten Zeichenfläche ab.

   Die Spur kennt jeden Befehl und jede Eigenschaft der echten Zeichenfläche (sie liest sie beim Laden von deren Bauplan ab),
   und sie führt deren Zustand auf einer winzigen zweiten Fläche mit (schatten): Schrift, Sperrung, Farben, Verschiebung. So
   misst sie Textbreiten richtig, und gelesene Werte stimmen. Außerhalb einer Aufzeichnung misst sie nur und schreibt nichts mit.

   Was die Spur nicht leisten kann, weist sie laut zurück: Bildpunkte lesen (getImageData) und alles, was am Beschnitt vorbei malt
   (putImageData). Ein Bild von einer anderen Zeichenfläche (drawImage mit einem Canvas) kann seinen Inhalt ändern, ohne dass die
   Spur es merkt: Eine Aufzeichnung, die so etwas enthält, gilt als flüchtig, und ihr Fenster wird jedes Mal neu gemalt. Es sei denn,
   der Aufrufer hat den Stand der Fläche gemeldet (standVon). */
const BAUPLAN = CanvasRenderingContext2D.prototype;
const MISST = new Set(['measureText', 'getTransform', 'getLineDash', 'getContextAttributes', 'isContextLost', 'createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern', 'createImageData']);
const ZUSTAND = new Set(['save', 'restore', 'translate', 'rotate', 'scale', 'transform', 'setTransform', 'resetTransform', 'setLineDash']);
const GESPERRT = new Set(['getImageData', 'putImageData', 'isPointInPath', 'isPointInStroke', 'reset', 'drawFocusIfNeeded', 'scrollPathIntoView']);

const NAME = [], EIGEN = [];   // je Kennzahl: Name des Befehls oder der Eigenschaft, und ob es eine Eigenschaft ist
// Die Kennung: zwei unabhängige Prüfsummen über alles, was gezeichnet wird
let A = 0, B = 0;
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer), DINGE = new WeakMap(); let dingNr = 1;
const mi = v => {
  let k = Math.imul(v, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = Math.imul(k, 0x1b873593);
  A ^= k; A = (A << 13) | (A >>> 19); A = (Math.imul(A, 5) + 0xe6546b64) | 0;
  B = Math.imul(B ^ v, 0x01000193); B ^= B >>> 15;
};
const mw = v => {
  switch (typeof v) {
    case 'number': F64[0] = v; mi(U32[0]); mi(U32[1]); return;
    case 'string': mi(v.length + 0x51ed); for (let i = 0; i < v.length; i++) mi(v.charCodeAt(i)); return;
    case 'boolean': mi(v ? 0x7a11 : 0x7a10); return;
    case 'undefined': mi(0x7a12); return;
    default:
      if (v === null) { mi(0x7a13); return; }
      if (Array.isArray(v)) { mi(v.length + 0x3c00); for (let i = 0; i < v.length; i++) mw(v[i]); return; }
      { let nr = DINGE.get(v); if (!nr) { nr = dingNr++; DINGE.set(v, nr); } mi(nr + 0x10000); }   // Pfade, Bilder, Verläufe: dasselbe Ding, dieselbe Zahl
  }
};
const fest = v => Array.isArray(v) ? v.slice() : v;   // eine Liste (Strichmuster) als Abschrift merken: Der Aufrufer darf seine weiter ändern
const istFlaeche = v => (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement) || (typeof OffscreenCanvas !== 'undefined' && v instanceof OffscreenCanvas) || (typeof HTMLVideoElement !== 'undefined' && v instanceof HTMLVideoElement);

/* Wer ein Bild von einer eigenen Zeichenfläche malt und weiß, wann sich deren Inhalt ändert, sagt es hier: standVon(flaeche, kennung).
   Die Kennung (Text oder Zahl) steht für den Inhalt und geht in die Kennung der Aufzeichnung ein. Solange sie gleich bleibt, gilt
   das Bild als unverändert. Wer die Fläche neu bemalt, muss eine andere Kennung melden. */
const STAND = new WeakMap();
export function standVon(flaeche, kennung) { STAND.set(flaeche, kennung); }

export class Spur {
  constructor() {
    this.schatten = document.createElement('canvas').getContext('2d');
    this.ops = null; this.tief = 0; this.fluechtig = false; this.a = 0; this.b = 0;
    Object.preventExtensions(this);   // eine Eigenschaft, die die echte Zeichenfläche nicht kennt, fällt hier sofort auf
  }
  /* Aufzeichnung beginnen: Die Befehle kommen in die Liste ops (sie wird geleert). Jede Aufzeichnung beginnt im Grundzustand
     der Zeichenfläche mit dem Maßstab sx, sy, so wie spiele() sie später abspielt. */
  beginne(ops, sx, sy) {
    if (this.ops) this.ende();
    ops.length = 0; this.ops = ops; this.tief = 0; this.fluechtig = false; A = 0x2f6b1c4d; B = 0x811c9dc5;
    this.schatten.save(); this.schatten.setTransform(sx, 0, 0, sy, 0, 0);
  }
  // Aufzeichnung beenden. Die Kennung steht danach in a und b, fluechtig sagt, ob sie nichts taugt.
  ende() {
    if (!this.ops) return;
    for (let i = this.tief; i > 0; i--) { this.schatten.restore(); this.ops.push(K_RESTORE, 0); }   // was offen blieb, schließt die Aufzeichnung selbst
    this.schatten.restore(); this.ops = null; this.a = A; this.b = B;
  }
}

for (const name of Object.getOwnPropertyNames(BAUPLAN)) {
  if (name === 'constructor' || name === 'canvas') continue;
  const d = Object.getOwnPropertyDescriptor(BAUPLAN, name), k = NAME.length;
  if (typeof d.value === 'function') {
    if (GESPERRT.has(name)) { Object.defineProperty(Spur.prototype, name, { value() { throw new Error('Spur: ' + name + ' lässt sich nicht aufzeichnen'); } }); continue; }
    if (MISST.has(name)) { Object.defineProperty(Spur.prototype, name, { value(...a) { return this.schatten[name](...a); } }); continue; }
    NAME.push(name); EIGEN.push(false);
    const zustand = ZUSTAND.has(name), bild = name === 'drawImage';
    Object.defineProperty(Spur.prototype, name, { value(...a) {
      if (zustand) { if (this.ops) { if (name === 'save') this.tief++; else if (name === 'restore') { if (this.tief <= 0) return; this.tief--; } } this.schatten[name](...a); }
      const ops = this.ops; if (!ops) return;
      if (bild && istFlaeche(a[0])) { const st = STAND.get(a[0]); if (st === undefined) this.fluechtig = true; else mw(st); }
      mi(k); mi(a.length); ops.push(k, a.length);
      for (let i = 0; i < a.length; i++) { mw(a[i]); ops.push(fest(a[i])); }
    } });
  } else if (d.set) {
    NAME.push(name); EIGEN.push(true);
    Object.defineProperty(Spur.prototype, name, {
      get() { return this.schatten[name]; },
      set(v) { this.schatten[name] = v; const ops = this.ops; if (!ops) return; mi(k); mw(v); ops.push(k, fest(v)); }
    });
  } else if (d.get) Object.defineProperty(Spur.prototype, name, { get() { return this.schatten[name]; } });
}

const K_RESTORE = NAME.indexOf('restore');

// Eine Aufzeichnung auf der echten Zeichenfläche abspielen. Sie beginnt im Grundzustand und lässt ihn zurück.
export function spiele(c, ops) {
  c.save();
  try {
    for (let i = 0, n = ops.length; i < n;) {
      const k = ops[i++], name = NAME[k];
      if (EIGEN[k]) { c[name] = ops[i++]; continue; }
      const z = ops[i++];
      switch (z) {
        case 0: c[name](); break;
        case 1: c[name](ops[i]); break;
        case 2: c[name](ops[i], ops[i + 1]); break;
        case 3: c[name](ops[i], ops[i + 1], ops[i + 2]); break;
        case 4: c[name](ops[i], ops[i + 1], ops[i + 2], ops[i + 3]); break;
        case 5: c[name](ops[i], ops[i + 1], ops[i + 2], ops[i + 3], ops[i + 4]); break;
        case 6: c[name](ops[i], ops[i + 1], ops[i + 2], ops[i + 3], ops[i + 4], ops[i + 5]); break;
        default: c[name](...ops.slice(i, i + z));
      }
      i += z;
    }
  } finally { c.restore(); }
}
