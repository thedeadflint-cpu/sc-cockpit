// Der Schirm von Typ-79-C liest sein Bild im Betrieb geradewegs in voller Größe (matFein in kern/roehre.js, Schalter FEIN im
// Shader), beim Ein- und Ausschalten über verkleinerte Kopien (mat). Diese Prüfung rechnet denselben Augenblick auf beiden Wegen und
// vergleicht das Bild der Szene vor dem Überstrahlen als Gleitkommazahlen: quer, hochkant und in feiner Auflösung, je vier Blätter.
// Dazu eine Gegenprobe (zweimal derselbe Weg) und eine Kontrolle (der Strahl einen Viertelpunkt unschärfer muss auffallen).
//
//   node schirmbild.cjs [--adresse=http://127.0.0.1:8942] [--profil=3]
//
// Ende mit 1, wenn es einen Befund gibt.
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox'] }); let schlecht = 0;
  for (const [bw, bh, dpr] of [[1280, 720, 1], [720, 1280, 1], [1280, 720, 1.5]]) {
    const k = await b.newContext({ viewport: { width: bw, height: bh }, deviceScaleFactor: dpr, locale: 'de-DE' });
    await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
    const p = await k.newPage(); p.on('pageerror', e => console.log('uncaught', String(e.stack || e).slice(0, 500)));
    await p.addInitScript(() => { window.PROBE = { halt: true, guete: 'hoch' }; window.SCHNELL = true; });
    await p.goto(basis + '/typ79c'); await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 120000 });
    const e = await p.evaluate(async () => {
      const E = TYP79.engine, R = TYP79.regie, D = TYP79.DEMO, gl = E.renderer.getContext(); clearInterval(R.demoUhr); E.selbstSparen = null;
      let zeit = E.zeit + 0.5, nr = 0; const vor = () => { zeit += 1 / 30; if (nr++ % 3 === 0) R.paket(D.paket()); };
      const flink = n => { for (let i = 0; i < n; i++) { vor(); const dt = Math.min(0.1, zeit - E.letzte); E.letzte = zeit; E.zeit = zeit; E.bildNr++; for (const f of E.vorBild) f(zeit, dt); } };
      flink(240); window.SCHNELL = false; await new Promise(r => setTimeout(r, 300)); const aus = [];
      const lese = () => { const w = E.bw, h = E.bh, f = new Float32Array(w * h * 4), alt = gl.getParameter(gl.FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.FRAMEBUFFER, E.renderer.properties.get(E.rtSzene).__webglFramebuffer); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, f); gl.bindFramebuffer(gl.FRAMEBUFFER, alt); return f; };
      for (const seite of ['flug', 'kampf', 'trading', 'fuss']) {
        R.reiter(seite); flink(45); const r = R.akt.r; r.ein(true); for (let i = 0; i < 5; i++) { vor(); E.bild(zeit); }
        const fein = r.matFein, hatFein = r.mesh.material === fein;
        // Stand einfrieren: keine Aufgaben vor dem Bild, kein Nachleuchten. So rechnet jedes der drei Bilder aus genau denselben Eingaben.
        const vb = E.vorBild, nr0 = E.bildNr; E.vorBild = []; r.leuchte = () => {}; window.FILM = { t: zeit, teilweise: true };
        r.mesh.material = fein; E.bild(zeit); const a = lese();     // Betrieb: matFein
        r.mesh.material = r.mat; E.bild(zeit); const g = lese();    // derselbe Augenblick über die verkleinerten Kopien
        r.mesh.material = fein; E.bild(zeit); const a2 = lese();    // Gegenprobe: noch einmal matFein
        r.u.uStrahl.value += 0.25; E.bild(zeit); const k = lese(); r.u.uStrahl.value -= 0.25;   // Kontrolle: Sieht die Prüfung einen kleinen echten Unterschied (Strahl einen Viertelpunkt unschärfer)?
        let nk = 0; for (let i = 0; i < a.length; i++) if (a[i] !== k[i]) nk++;
        const gerechnet = E.bildNr - nr0 - 1; window.FILM = null; E.vorBild = vb; delete r.leuchte;
        let n = 0, max = 0, n2 = 0, max2 = 0, hell = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - g[i]); if (d > 0) { n++; if (d > max) max = d; } const d2 = Math.abs(a[i] - a2[i]); if (d2 > 0) { n2++; if (d2 > max2) max2 = d2; } if (a[i] > hell) hell = a[i]; }
        aus.push({ seite, bild: [E.bw, E.bh], zeichnung: [r.cv.width, r.cv.height], mipImmer: r.mipImmer, feinImBetrieb: hatFein, bilderGerechnet: gerechnet, andereWerte: n, groessterUnterschied: max, gegenprobeAndere: n2, gegenprobeMax: max2, kontrolleAndere: nk, hellsterWert: +hell.toFixed(2) });
      }
      return aus;
    });
    for (const x of e) { console.log(JSON.stringify(x)); if (!x.feinImBetrieb || x.bilderGerechnet !== 3 || !x.kontrolleAndere || x.groessterUnterschied > 0.004) schlecht++; }
    await p.waitForTimeout(2600); await k.close();
  }
  console.log(schlecht ? schlecht + ' Befunde' : 'ohne Befund (Grenze: 0,004 je Farbwert, das ist ein Tausendstel der hellsten Stelle)'); await b.close(); process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
