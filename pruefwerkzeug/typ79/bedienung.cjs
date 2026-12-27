// Bedienprobe der Version 2 (Typ 79) mit echten Zeigern, im Test-Browser (Node mit Playwright).
//
//   node bedienung.cjs [--adresse=http://127.0.0.1:8942] [--geraete=abc] [--profil=3]
//
// Geprüft wird je Gerät, was die Lizenz der Fan-Werkzeuge und die eigene Vorsicht verlangen: Ein Tipp löst genau eine Aktion aus,
// gefährliche Aktionen (Notausstieg, Schleudersitz, Fracht abwerfen) nur nach dem Halten, mit Sperre sendet nichts, und eine Taste,
// unter der das Blatt wechselt, löst nichts mehr aus. Dazu: Reiter, Blätter, Menü und die Tastatur.
// Die Stellen zum Antippen sucht die Probe selbst: Sie fährt mit dem Zeiger ein Raster ab und merkt sich, was die Engine dort trifft.
// Gedrückt und losgelassen wird danach mit der echten Maus des Test-Browsers. Die Uhr der Engine stellt die Probe von Hand,
// so dauern Haltezeiten genau so lang wie verlangt. Aktionen gehen dabei nicht ans Spiel: Das Programm läuft mit Beispieldaten.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const REITER = ['auto', 'flug', 'kampf', 'turret', 'scan', 'bergbau', 'bergung', 'tanken', 'quantum', 'fuss', 'trading', 'inventar'];
// Wie die Stellen je Gerät heißen: A und B haben Tasten am Gehäuse, C zeichnet alles auf den Schirm
const NAMEN = {
  a: { taste: i => 'taste-f' + (i + 1), not: 'taste-not', sperre: 'taste-sperre', menue: 'taste-menue', ton: 'taste-ton', reiter: id => 'ordner-' + id },
  b: { taste: i => 'taste-f' + (i + 1), not: 'taste-not', sperre: 'taste-sperre', menue: 'taste-menue', ton: 'taste-ton', reiter: id => 'taste-p-' + id },
  c: { taste: i => 'taste-' + i, not: 'not', sperre: 'knopf-sperre', menue: 'knopf-menue', ton: 'knopf-ton', reiter: id => 'reiter-' + id }
};

(async () => {
  const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {});
  let schlecht = 0;
  for (const g of String(arg.geraete || 'abc')) {
    const N = NAMEN[g]; if (!N) continue;
    const k = await b.newContext({ viewport: { width: 800, height: 450 }, locale: 'de-DE' });
    await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
    const p = await k.newPage();
    const fehler = []; let punkte = 0;
    const pruefe = (gut, text) => { punkte++; if (!gut) fehler.push(text); };
    p.on('console', m => { if (m.type() === 'error' && !/GPU stall due to ReadPixels/.test(m.text())) fehler.push('Konsole: ' + m.text().slice(0, 300)); });
    p.on('pageerror', e => fehler.push('uncaught: ' + String(e.stack || e).slice(0, 600)));
    await p.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; });
    await p.goto(basis + '/typ79' + g);
    await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
    await p.waitForFunction(() => window.TYP79.W.status !== 'starting' || window.TYP79.W.demo, null, { timeout: 5000 }).catch(() => fehler.push('Kein Status vom Programm'));
    // Helfer in der Seite. Die Seite verbietet eval, ein eingefügtes Skript ist erlaubt.
    await p.addScriptTag({ content: `
      window.zeige = (seite, blatt) => { const r = TYP79.regie; if (r.E.seite !== seite) r.reiter(seite); if (blatt) { r.blattWahl[r.V.seite] = blatt; r.stand(); } };
      window.GESENDET = []; { const r = TYP79.regie, alt = r.sende.bind(r); r.sende = (name, o) => { window.GESENDET.push([name, o && o.confirm ? 1 : 0]); return alt(name, o); }; }
      // Raster mit dem Zeiger abfahren: Was trifft die Engine wo? Ergebnis: Mitte jeder Stelle in Bildpunkten der Seite
      window.suche = schritt => { const c = document.getElementById('bild'), q = c.getBoundingClientRect(), E = TYP79.engine, M = new Map();
        for (let y = q.top + 1; y < q.bottom; y += schritt) for (let x = q.left + 1; x < q.right; x += schritt) {
          c.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }));
          const s = E.schwebt; if (!s || !s.id) continue; let m = M.get(s.id); if (!m) M.set(s.id, m = { n: 0, x: 0, y: 0 }); m.n++; m.x += x; m.y += y; }
        c.dispatchEvent(new PointerEvent('pointerleave', {}));
        return Object.fromEntries([...M].map(([id, m]) => [id, { x: m.x / m.n, y: m.y / m.n, n: m.n }])); };` });
    let jetzt = 0;
    const weiter = async sek => { await p.evaluate(async ({ von, bis }) => { const E = window.TYP79.engine, luft = () => new Promise(r => setTimeout(r, 0)); for (let t = von + 0.1; t < bis - 1e-9; t += 0.1) { E.einzelbild(t); await luft(); } E.einzelbild(bis); await luft(); }, { von: jetzt, bis: jetzt + sek }); jetzt += sek; };
    const fuehre = async js => { await p.addScriptTag({ content: 'window.__vor = 0; (async () => {' + js + '\n})().then(() => { window.__vor = 1; }, e => { window.__vor = String(e && e.stack || e); });' }); await p.waitForFunction(() => window.__vor, null, { timeout: 20000 }); const r = await p.evaluate(() => window.__vor); if (r !== 1) fehler.push('Skript: ' + r); };
    const lies = () => p.evaluate(() => { const r = window.TYP79.regie; return { seite: r.E.seite, sicht: r.V.seite, blatt: r.V.blattNr, sperre: !!r.E.sperre, n: window.GESENDET.length, letzte: window.GESENDET[window.GESENDET.length - 1] || null, offen: !!document.querySelector('dialog[open]'), tasten: r.V.tasten.map((t, i) => t ? { n: t.n, halten: t.halten || 0, frei: t.frei !== false, f: !!(r.V.def.tasten[i] && r.V.def.tasten[i].f) } : null) }; });
    let ort = {};
    const suche = async () => { ort = await p.evaluate(() => window.suche(4)); };
    const stelle = id => { const o = ort[id]; if (!o) { fehler.push('Stelle „' + id + '“ nicht gefunden'); return null; } return o; };
    const druecke = async id => { const o = stelle(id); if (!o) return false; await p.mouse.move(o.x, o.y); await p.mouse.down(); return true; };
    const tippe = async id => { if (!await druecke(id)) return; await weiter(0.2); await p.mouse.up(); await weiter(0.3); };

    await weiter(4); await p.evaluate(() => { window.SCHNELL = false; });
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche();
    // 1 Alle Stellen sind da und zu treffen
    for (let i = 0; i < 8; i++) pruefe(!!ort[N.taste(i)], 'Schnellbefehl ' + (i + 1) + ' ist nicht zu treffen');
    for (const id of [N.not, N.sperre, N.menue, N.ton]) pruefe(!!ort[id], 'Stelle „' + id + '“ ist nicht zu treffen');
    for (const id of REITER) pruefe(!!ort[N.reiter(id)], 'Reiter „' + id + '“ ist nicht zu treffen');
    for (let i = 0; i < 4; i++) pruefe(!!ort['blatt-' + i], 'Blatt ' + (i + 1) + ' von Flug ist nicht zu treffen');
    let s = await lies(); const start = s.n;
    pruefe(s.seite === 'flug' && s.sperre === false, 'Ausgangslage: Reiter ' + s.seite + ', Sperre ' + s.sperre);
    // 2 Ein Tipp, eine Aktion
    const frei = s.tasten.findIndex(t => t && !t.halten && !t.f && t.frei);
    pruefe(frei >= 0, 'Flug hat keinen einfachen Schnellbefehl');
    if (frei >= 0) {
      await tippe(N.taste(frei)); s = await lies(); pruefe(s.n === start + 1, 'Ein Tipp auf „' + s.tasten[frei].n + '“ sendet ' + (s.n - start) + ' Aktionen statt einer');
      pruefe(s.letzte && s.letzte[1] === 0, 'Ein einfacher Tipp wurde als bestätigte Aktion gesendet');
      await weiter(1.0); s = await lies(); pruefe(s.n === start + 1, 'Nach dem Tipp folgt von selbst eine weitere Aktion');
    }
    // 3 Notausstieg: kurz gedrückt nichts, gehalten genau einmal
    let vor = (await lies()).n;
    if (await druecke(N.not)) { await weiter(0.6); await p.mouse.up(); await weiter(0.3); }
    s = await lies(); pruefe(s.n === vor, 'Notausstieg löst schon nach 0,6 Sekunden aus');
    if (await druecke(N.not)) { await weiter(1.3); s = await lies(); pruefe(s.n === vor, 'Notausstieg löst schon nach 1,3 Sekunden aus'); await weiter(0.5); }
    s = await lies(); pruefe(s.n === vor + 1 && s.letzte && s.letzte[0] === 'v_emergency_exit' && s.letzte[1] === 1, 'Notausstieg nach 1,8 Sekunden Halten: ' + (s.n - vor) + ' Aktionen, zuletzt ' + JSON.stringify(s.letzte));
    await weiter(1.2); s = await lies(); pruefe(s.n === vor + 1, 'Notausstieg sendet beim Weiterhalten noch einmal'); await p.mouse.up(); await weiter(0.3);
    s = await lies(); pruefe(s.n === vor + 1, 'Notausstieg sendet beim Loslassen noch einmal');
    // 4 Schnellbefehl mit Haltezeit (Schleudersitz auf dem Blatt „Schiff“)
    await fuehre("zeige('flug', 'schiff')"); await weiter(1.2); await suche(); s = await lies();
    const halt = s.tasten.findIndex(t => t && t.halten > 0);
    pruefe(halt >= 0, 'Das Blatt „Schiff“ hat keinen Schnellbefehl mit Haltezeit');
    if (halt >= 0) {
      const ms = s.tasten[halt].halten; vor = s.n;
      await tippe(N.taste(halt)); s = await lies(); pruefe(s.n === vor, '„' + s.tasten[halt].n + '“ löst schon bei einem Tipp aus');
      if (await druecke(N.taste(halt))) { await weiter(ms / 1000 - 0.3); s = await lies(); pruefe(s.n === vor, '„' + s.tasten[halt].n + '“ löst vor Ablauf der Haltezeit aus'); await weiter(0.6); }
      s = await lies(); pruefe(s.n === vor + 1 && s.letzte && s.letzte[1] === 1, '„' + s.tasten[halt].n + '“ nach dem Halten: ' + (s.n - vor) + ' Aktionen, zuletzt ' + JSON.stringify(s.letzte));
      await weiter(1.0); await p.mouse.up(); await weiter(0.3); s = await lies(); pruefe(s.n === vor + 1, '„' + s.tasten[halt].n + '“ sendet beim Weiterhalten oder Loslassen noch einmal');
      // 5 Das Blatt wechselt unter dem Finger: Die gehaltene Taste löst nichts mehr aus
      vor = s.n;
      if (await druecke(N.taste(halt))) { await weiter(0.5); await fuehre("TYP79.regie.reiter('quantum')"); await weiter(ms / 1000 + 0.6); await p.mouse.up(); await weiter(0.3); }
      s = await lies(); pruefe(s.n === vor, 'Gehaltene Taste sendet, obwohl das Blatt unter dem Finger gewechselt hat (' + (s.n - vor) + ')');
    }
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche(); s = await lies(); vor = s.n;
    if (frei >= 0 && await druecke(N.taste(frei))) { await weiter(0.2); await fuehre("TYP79.regie.reiter('quantum')"); await weiter(0.5); await p.mouse.up(); await weiter(0.3); }
    s = await lies(); pruefe(s.n === vor, 'Getippte Taste sendet, obwohl das Blatt unter dem Finger gewechselt hat (' + (s.n - vor) + ')');
    // 6 Sperre: Tasten und Notausstieg senden nichts, Reiter bleiben frei
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche();
    await tippe(N.sperre); s = await lies(); pruefe(s.sperre === true, 'Ein Tipp auf die Sperre sperrt nicht'); vor = s.n;
    if (frei >= 0) { await tippe(N.taste(frei)); s = await lies(); pruefe(s.n === vor, 'Mit Sperre sendet ein Schnellbefehl'); }
    if (await druecke(N.not)) { await weiter(1.9); await p.mouse.up(); await weiter(0.3); }
    s = await lies(); pruefe(s.n === vor, 'Mit Sperre löst der Notausstieg aus');
    await tippe(N.reiter('kampf')); s = await lies(); pruefe(s.seite === 'kampf', 'Mit Sperre lässt sich der Reiter nicht wechseln (' + s.seite + ')');
    await weiter(1.0); await suche();
    await tippe(N.sperre); s = await lies(); pruefe(s.sperre === false, 'Ein zweiter Tipp auf die Sperre gibt nicht frei');
    pruefe(s.n === vor, 'Sperren, Reiter wechseln und Freigeben haben etwas gesendet');
    // 7 Reiter und Blätter: zweiter Tipp auf denselben Reiter blättert, die Blattmarken wählen direkt
    const b0 = s.blatt; await tippe(N.reiter('kampf')); s = await lies(); pruefe(s.seite === 'kampf' && s.blatt !== b0, 'Zweiter Tipp auf den Reiter blättert nicht (Blatt ' + s.blatt + ')');
    await weiter(0.8); await suche();
    if (ort['blatt-0']) { await tippe('blatt-0'); s = await lies(); pruefe(s.blatt === 0, 'Tipp auf die erste Blattmarke zeigt Blatt ' + (s.blatt + 1)); } else pruefe(false, 'Blattmarken von Kampf sind nicht zu treffen');
    await tippe(N.reiter('auto')); s = await lies(); pruefe(s.seite === 'auto', 'Reiter „Auto“ lässt sich nicht wählen (' + s.seite + ')');
    pruefe(s.n === vor, 'Reiter und Blätter haben etwas gesendet');
    // 8 Menü und Tastatur
    await weiter(0.8); await suche();
    await tippe(N.menue); s = await lies(); pruefe(s.offen, 'Die Menütaste öffnet die Optionen nicht');
    await p.keyboard.press('Escape'); await weiter(0.3); s = await lies(); pruefe(!s.offen, 'Escape schließt die Optionen nicht');
    await fuehre("zeige('flug', 'lage')"); await weiter(0.8);
    await p.keyboard.press('ArrowRight'); await weiter(0.3); s = await lies(); pruefe(s.seite === 'kampf', 'Pfeil rechts wechselt nicht zum nächsten Reiter (' + s.seite + ')');
    await p.keyboard.press('ArrowLeft'); await weiter(0.3); s = await lies(); pruefe(s.seite === 'flug', 'Pfeil links wechselt nicht zurück (' + s.seite + ')');
    const b1 = s.blatt; await p.keyboard.press('ArrowDown'); await weiter(0.3); s = await lies(); pruefe(s.blatt === b1 + 1, 'Pfeil runter blättert nicht (Blatt ' + s.blatt + ')');
    await p.keyboard.press('ArrowUp'); await weiter(0.3); s = await lies(); pruefe(s.blatt === b1, 'Pfeil hoch blättert nicht zurück (Blatt ' + s.blatt + ')');
    await p.keyboard.press('m'); await weiter(0.3); s = await lies(); pruefe(s.offen, 'Die Taste M öffnet die Optionen nicht');
    // Mit offenen Optionen bleibt die Tastatur beim Dialog: Pfeile wechseln den Reiter nicht
    await p.keyboard.press('ArrowRight'); await weiter(0.3); s = await lies(); pruefe(s.seite === 'flug', 'Hinter den offenen Optionen wechselt der Reiter');
    await p.keyboard.press('Escape'); await weiter(0.3);
    // Keine Taste der Tastatur löst eine Aktion des Spiels aus
    for (const t of ['Enter', ' ', '1', '2', 'f', 'e', 'F1', 'F8']) await p.keyboard.press(t);
    await weiter(0.5); s = await lies(); pruefe(s.n === vor && !s.offen, 'Eine Taste der Tastatur hat etwas gesendet oder geöffnet');
    // 9 Option „Reiter schalten auch das Schiff um“. Diesen Weg gibt es nur mit echten Spieldaten, deshalb stellt die Probe für diesen
    //   Abschnitt die Lage eines verbundenen Spiels nach (im Flugmodus, Modus-Aktionen erlaubt), hält die Beispieldaten an
    //   und fängt das Senden ab. Am Ende schaltet sie die Beispieldaten wieder ein.
    await fuehre(`const r = TYP79.regie, W = TYP79.W; window.__lage = { sende: r.sende, akte: r.akte, tab: r.E.tabAkt };
      clearInterval(r.demoUhr); r.demo = () => {};
      r.sende = (name, o) => { window.GESENDET.push([name, o && o.confirm ? 1 : 0]); };
      r.akte = new Set(['v_set_flight_mode', 'v_set_guns_mode', 'v_set_scan_mode', 'v_set_quantum_mode']);
      Object.defineProperty(W, 'demo', { get: () => false, set: () => {}, configurable: true });
      W.ok = true; W.zuFuss = false; W.op = 'FLIGHT'; r.E.tabAkt = true; r.E.sperre = false; r.E.seite = 'flug'; r.stand();`);
    await weiter(0.8); await suche(); s = await lies(); const m0 = s.n;
    await p.keyboard.press('ArrowRight'); await weiter(0.3); s = await lies();
    pruefe(s.seite === 'kampf' && s.n === m0, 'Mit „Reiter schalten auch das Schiff um“ sendet die Pfeiltaste (' + (s.n - m0) + ' Aktionen, Reiter ' + s.seite + ')');
    await p.keyboard.press('ArrowLeft'); await weiter(0.3); s = await lies(); pruefe(s.seite === 'flug' && s.n === m0, 'Pfeil zurück sendet mit dieser Option etwas');
    await tippe(N.reiter('kampf')); s = await lies();
    pruefe(s.seite === 'kampf' && s.n === m0 + 1 && s.letzte && s.letzte[0] === 'v_set_guns_mode' && s.letzte[1] === 0, 'Tipp auf den Reiter Kampf sendet nicht genau den Modus Kampf (' + (s.n - m0) + ' Aktionen, zuletzt ' + (s.letzte && s.letzte[0]) + ')');
    await weiter(1.0); s = await lies(); pruefe(s.n === m0 + 1, 'Nach dem Moduswechsel folgt von selbst eine weitere Aktion');
    // Ist das Spiel schon in dem Modus, sendet der Reiter nichts
    await fuehre("TYP79.W.op = 'SCANNING'"); await tippe(N.reiter('scan')); s = await lies(); pruefe(s.seite === 'scan' && s.n === m0 + 1, 'Reiter Scan sendet, obwohl das Spiel schon im Scan-Modus ist');
    // Mit Sperre wechselt nur die Anzeige
    await fuehre("TYP79.regie.E.sperre = true; TYP79.regie.stand()"); await weiter(0.3);
    await tippe(N.reiter('quantum')); s = await lies(); pruefe(s.seite === 'quantum' && s.n === m0 + 1, 'Mit Sperre sendet der Reiter Quantum einen Modus');
    // Ohne die Option sendet kein Reiter
    await fuehre("TYP79.regie.E.sperre = false; TYP79.regie.E.tabAkt = false; TYP79.regie.stand()"); await weiter(0.3);
    await tippe(N.reiter('flug')); s = await lies(); pruefe(s.seite === 'flug' && s.n === m0 + 1, 'Ohne die Option sendet der Reiter Flug einen Modus');
    await fuehre(`const r = TYP79.regie, W = TYP79.W, L = window.__lage; r.sende = L.sende; r.akte = L.akte; r.E.tabAkt = L.tab;
      delete W.demo; W.demo = false; delete r.demo; r.demo(true);`);
    await weiter(0.5); s = await lies(); pruefe(await p.evaluate(() => window.TYP79.W.demo === true && window.TYP79.W.ok === true), 'Nach dem Abschnitt laufen die Beispieldaten nicht wieder');
    await fuehre("zeige('auto')");
    console.log('Typ-79-' + g.toUpperCase() + ': ' + punkte + ' Prüfpunkte, ' + (fehler.length ? fehler.length + ' Fehler\n  ' + fehler.join('\n  ') : 'alles in Ordnung') + ' · gesendet in der Probe: ' + s.n);
    schlecht += fehler.length;
    await k.close();
  }
  await b.close();
  process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
