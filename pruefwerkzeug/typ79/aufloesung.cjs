// Optionen der Version 2 (Typ-79-C): die Auswahl „Auflösung“ und „Güte der Grafik“ und der Schalter „Kantenglättung“, im Test-Browser (Node mit Playwright).
//
//   node aufloesung.cjs [--adresse=http://127.0.0.1:8942] [--profil=3] [--bilder=<ordner>]
//
// Geprüft wird auf einem Bildschirm mit 2560 × 1440 Punkten und auf einem 4K-Bildschirm (1920 × 1080 mit Skalierung 200 %):
// „Automatisch“ folgt dem Bildschirm und der Stufe der Grafik (hoch bis 4K, mittel bis WQHD, sparsam bis Full HD), die festen
// Stufen begrenzen das Bild, der markierte Knopf und das Profil folgen der Wahl, und die Zeile „Gerade: …“ nennt die Größe.
// Die Kantenglättung ist ab Werk aus, der Schalter schaltet sie nur für das vorab gerechnete Bild des Gehäuses, das dafür einmal neu entsteht.
// --bilder legt je Bildschirm ein Bild der Optionen ab. Überschreibt die Darstellung im gewählten Profil und stellt sie am Ende
// auf „Automatisch“ zurück. Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
(async () => {
  const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {}); let schlecht = 0;
  const pruefe = (gut, text) => { console.log((gut ? 'ok      ' : 'FEHLER  ') + text); if (!gut) schlecht++; };
  for (const [w, h, dpr, name] of [[2560, 1440, 1, 'WQHD-Bildschirm'], [1920, 1080, 2, '4K-Bildschirm mit Skalierung 200 %']]) {
    const k = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, locale: 'de-DE' });
    await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
    const p = await k.newPage(); const fehler = [];
    p.on('pageerror', e => fehler.push(String(e.stack || e).slice(0, 300)));
    await p.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: '' }; window.SCHNELL = true; });
    await p.goto(basis + '/typ79c');
    await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
    await p.evaluate(() => { TYP79.regie.setze({ guete: 'hoch', aufl: 'auto' }); TYP79.engine.einzelbild(1); });
    const lies = () => p.evaluate(() => { const e = TYP79.engine, r = TYP79.regie.akt.r; return { bw: e.bw, bh: e.bh, guete: e.guete, aufl: e.aufl, cv: [r.cv.width, r.cv.height], prof: PROF.d.t79.aufl, gp: PROF.d.t79.guete, zeile: (document.getElementById('optRate') || {}).textContent || '', an: [...document.querySelectorAll('#optBody .ochip[data-o="aufl"].on')].map(x => x.dataset.id).join(','), anG: [...document.querySelectorAll('#optBody .ochip[data-o="guete"].on')].map(x => x.dataset.id).join(',') }; });
    // Die Leiste der Optionen zeichnet sich nach jedem Klick neu. Die Zeile „Gerade: …“ unter der Bildrate nennt die Größe des Bildes.
    const waehle = async (o, v) => { await p.click('#optBody .ochip[data-o="' + o + '"][data-id="' + v + '"]'); await p.evaluate(() => { TYP79.engine.einzelbild(TYP79.engine.zeit + 0.1); OPT.neu(); }); };
    const GLATT = '#optBody .orow[data-o="cfg"][data-id="glatt"]';
    await p.evaluate(() => OPT.auf('darstellung')); await p.waitForSelector('#opt.show .ochip[data-o="aufl"]', { timeout: 5000 });
    let s = await lies(); const voll = [w * dpr, h * dpr];
    console.log('--- ' + name + ': ' + JSON.stringify(s));
    pruefe(s.bw === voll[0] && s.bh === voll[1], name + ', Automatisch und Hoch: Bild ' + s.bw + ' × ' + s.bh + ' (Bildschirm ' + voll.join(' × ') + ')');
    pruefe(s.an === 'auto' && s.anG === 'hoch', 'Markiert sind Automatisch und Hoch (' + s.an + ', ' + s.anG + ')');
    for (const [v, grenze] of [['fhd', [1920, 1080]], ['wqhd', [2560, 1440]], ['uhd', [3840, 2160]], ['auto', [3840, 2160]]]) {
      await waehle('aufl', v); s = await lies();
      const soll = [Math.min(voll[0], grenze[0]), Math.min(voll[1], grenze[1])];
      pruefe(s.bw === soll[0] && s.bh === soll[1], 'Auflösung ' + v + ': Bild ' + s.bw + ' × ' + s.bh + ' (Soll ' + soll.join(' × ') + '), Schirmbild ' + s.cv.join(' × '));
      pruefe(s.an === v && s.prof === v, 'Auflösung ' + v + ': markiert ' + s.an + ', im Profil ' + s.prof);
      pruefe(s.zeile.includes(s.bw + ' × ' + s.bh), 'Die Zeile „Gerade“ nennt die Größe: ' + s.zeile);
    }
    // Automatisch folgt der Stufe der Grafik
    for (const [g, grenze] of [['mittel', [2560, 1440]], ['sparsam', [1920, 1080]], ['hoch', [3840, 2160]]]) {
      await waehle('guete', g); s = await lies();
      const soll = [Math.min(voll[0], grenze[0]), Math.min(voll[1], grenze[1])];
      pruefe(s.bw === soll[0] && s.bh === soll[1] && s.guete === g, 'Grafik ' + g + ' mit Auflösung Automatisch: Bild ' + s.bw + ' × ' + s.bh + ' (Soll ' + soll.join(' × ') + ')');
    }
    // Feste Auflösung gilt unabhängig von der Stufe
    await waehle('aufl', 'uhd'); await waehle('guete', 'sparsam'); s = await lies();
    pruefe(s.bw === Math.min(voll[0], 3840) && s.guete === 'sparsam', 'Sparsam mit fester Auflösung 4K: Bild ' + s.bw + ' × ' + s.bh);
    // Kantenglättung: ab Werk aus. Der Schalter glättet nur das vorab gerechnete Bild des Gehäuses, das Profil merkt ihn.
    const glatt = async () => { await p.evaluate(() => TYP79.engine.einzelbild(TYP79.engine.zeit + 0.1)); return p.evaluate(() => { const e = TYP79.engine; return { an: e.glatt, haus: e.rtHaus.samples, szene: e.rtSzene.samples, haken: document.querySelector('#optBody .orow[data-o="cfg"][data-id="glatt"]').classList.contains('on'), prof: PROF.d.t79.glatt, bilder: e.hausBilder, gl: e.renderer.getContext().getError() }; }); };
    let q0 = await glatt();
    pruefe(q0.an === false && q0.haus === 0 && q0.szene === 0 && !q0.haken && !q0.prof, 'Kantenglättung ab Werk aus (Engine ' + q0.an + ', Gehäusebild ' + q0.haus + ' Proben, Schalter ' + (q0.haken ? 'an' : 'aus') + ')');
    await p.click(GLATT); let q1 = await glatt();
    pruefe(q1.an === true && q1.haus === 4 && q1.szene === 0 && q1.haken && q1.prof === true && q1.gl === 0, 'Schalter an: Das Bild des Gehäuses hat ' + q1.haus + ' Proben je Punkt, das Bild der Szene ' + q1.szene + ', im Profil ' + q1.prof);
    pruefe(q1.bilder === q0.bilder + 1, 'Das Gehäuse ist dafür genau einmal neu gerechnet worden (' + (q1.bilder - q0.bilder) + ' mal)');
    const q2 = await glatt(); pruefe(q2.bilder === q1.bilder, 'Mit dem nächsten Bild entsteht es nicht noch einmal');
    await p.click(GLATT); const q3 = await glatt();
    pruefe(q3.an === false && q3.haus === 0 && !q3.haken && q3.prof === false && q3.gl === 0, 'Schalter aus: wieder ohne Glättung, im Profil ' + q3.prof);
    await waehle('aufl', 'auto'); await waehle('guete', 'auto');
    if (arg.bilder) await p.screenshot({ path: String(arg.bilder).replace(/\/$/, '') + '/optionen-' + w * dpr + 'x' + h * dpr + '.png' });
    await p.waitForTimeout(1500);   // das Profil speichert verzögert: erst danach schließen, sonst bleibt ein Zwischenstand stehen
    pruefe(!fehler.length, 'keine Fehler der Seite' + (fehler.length ? ': ' + fehler[0] : ''));
    await k.close();
  }
  await b.close();
  console.log(schlecht ? schlecht + ' FEHLER' : 'alles in Ordnung');
  process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
