// Bedienprobe der Version 2 (Typ-79-C) mit echten Zeigern, im Test-Browser (Node mit Playwright).
//
//   node bedienung.cjs [--adresse=http://127.0.0.1:8942] [--lagen=qh] [--profil=3]
//
// Geprüft wird in beiden Anordnungen (q = quer, h = hochkant), was die Lizenz der Fan-Werkzeuge und die eigene Vorsicht verlangen:
// Ein Tipp löst genau eine Aktion aus, gefährliche Aktionen (Notausstieg, Schleudersitz) nur nach dem Halten, mit Sperre sendet
// nichts, und eine Stelle, unter der das Blatt oder das Format wechselt, löst nichts mehr aus. Das große Warnbanner verdeckt
// nichts Berührbares (Listen rücken darunter), was das Todesbild verdeckt, ist nicht zu treffen. Dazu: Reiter, Blätter, die Tafel „Assistenten“ neben der Grafik, Menü und die Tastatur,
// und die reduzierte Kampfansicht (Testfunktion) mit ihrem Schalter in den Optionen.
// Der Knopf „Flugschreiber“ zeigt nur an: Er öffnet sein Fenster auch mit Sperre und sendet nichts.
// Die Stellen zum Antippen sucht die Probe selbst: Sie fährt mit dem Zeiger ein Raster ab und merkt sich, was die Engine dort trifft.
// Gedrückt und losgelassen wird danach mit der echten Maus des Test-Browsers. Die Uhr der Engine stellt die Probe von Hand,
// so dauern Haltezeiten genau so lang wie verlangt. Aktionen gehen dabei nicht ans Spiel: Das Programm läuft mit Beispieldaten.
// Das Programm muss laufen, zum Beispiel: sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
const { chromium } = require('playwright');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
const REITER = ['auto', 'flug', 'kampf', 'turret', 'scan', 'bergbau', 'bergung', 'tanken', 'quantum', 'fuss', 'trading', 'inventar'];
// Die zwei Anordnungen: Name, Breite und Höhe des Fensters. Als hochkant gilt dem Gerät ein Fenster, das höher ist als breit.
const LAGEN = { q: ['quer', 1280, 720], h: ['hochkant', 720, 1280] };
// Wie die Stellen heißen: Typ-79-C zeichnet alles auf den Schirm
const N = { taste: i => 'taste-' + i, not: 'not', flug: 'knopf-flug', sperre: 'knopf-sperre', menue: 'knopf-menue', ton: 'knopf-ton', reiter: id => 'reiter-' + id, feld: i => 'feld-ifcs:z' + i };

(async () => {
  const basis = String(arg.adresse || 'http://127.0.0.1:8942').replace(/\/$/, '');
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {});
  let schlecht = 0;
  for (const g of String(arg.lagen || 'qh')) {
    const lage = LAGEN[g]; if (!lage) continue;
    const andere = LAGEN[g === 'q' ? 'h' : 'q'], hoch = g === 'h';
    const k = await b.newContext({ viewport: { width: lage[1], height: lage[2] }, locale: 'de-DE' });
    await k.addCookies([{ name: 'scp', value: String(arg.profil || 3), url: basis }]);
    const p = await k.newPage();
    const fehler = []; let punkte = 0;
    const pruefe = (gut, text) => { punkte++; if (!gut) fehler.push(text); };
    p.on('console', m => { if (m.type() === 'error' && !/GPU stall due to ReadPixels/.test(m.text())) fehler.push('Konsole: ' + m.text().slice(0, 300)); });
    p.on('pageerror', e => fehler.push('uncaught: ' + String(e.stack || e).slice(0, 600)));
    await p.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; });
    await p.goto(basis + '/typ79c');
    await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 });
    await p.waitForFunction(() => window.TYP79.W.status !== 'starting' || window.TYP79.W.demo, null, { timeout: 5000 }).catch(() => fehler.push('Kein Status vom Programm'));
    // Helfer in der Seite. Die Seite verbietet eval, ein eingefügtes Skript ist erlaubt.
    await p.addScriptTag({ content: `
      window.zeige = (seite, blatt) => { const r = TYP79.regie; if (r.E.seite !== seite) r.reiter(seite); if (blatt) { r.blattWahl[r.V.seite] = blatt; r.stand(); } };
      window.warte = ms => new Promise(r => setTimeout(r, ms));
      window.GESENDET = []; { const r = TYP79.regie, alt = r.sende.bind(r); r.sende = (name, o) => { window.GESENDET.push([name, o && o.confirm ? 1 : 0]); return alt(name, o); }; }
      // Raster mit dem Zeiger abfahren: Was trifft die Engine wo? Ergebnis: Mitte jeder Stelle in Bildpunkten der Seite
      window.suche = schritt => { const c = document.getElementById('bild'), q = c.getBoundingClientRect(), E = TYP79.engine, M = new Map();
        for (let y = q.top + 1; y < q.bottom; y += schritt) for (let x = q.left + 1; x < q.right; x += schritt) {
          c.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true }));
          const s = E.schwebt; if (!s || !s.id) continue; let m = M.get(s.id); if (!m) M.set(s.id, m = { n: 0, x: 0, y: 0 }); m.n++; m.x += x; m.y += y; }
        c.dispatchEvent(new PointerEvent('pointerleave', {}));
        return Object.fromEntries([...M].map(([id, m]) => [id, { x: m.x / m.n, y: m.y / m.n, n: m.n }])); };` });
    // Die Testfunktion „Reduzierte Kampfansicht“ gehört zum Profil und ist seit 5.19.0 ab Werk an. Die Abschnitte 1 bis 12 prüfen die
    // gewohnte Ansicht, darum steht sie hier aus, mit den Schwellen der Vorgabe. Abschnitt 13 schaltet sie mit einem echten Klick
    // ein und wieder aus. Am Ende steht das Profil des Prüfstands wieder wie ab Werk (ohne Eintrag, also an).
    await p.evaluate(() => { if (GEFECHT.an() || !GEFECHT.istVorgabe()) { GEFECHT.zurueck(); GEFECHT.schalte(false); window.TYP79.regie.stand(); } });
    let jetzt = 0;
    const weiter = async sek => { await p.evaluate(async ({ von, bis }) => { const E = window.TYP79.engine, luft = () => new Promise(r => setTimeout(r, 0)); for (let t = von + 0.1; t < bis - 1e-9; t += 0.1) { E.einzelbild(t); await luft(); } E.einzelbild(bis); await luft(); }, { von: jetzt, bis: jetzt + sek }); jetzt += sek; };
    const fuehre = async js => { await p.addScriptTag({ content: 'window.__vor = 0; (async () => {' + js + '\n})().then(() => { window.__vor = 1; }, e => { window.__vor = String(e && e.stack || e); });' }); await p.waitForFunction(() => window.__vor, null, { timeout: 20000 }); const r = await p.evaluate(() => window.__vor); if (r !== 1) fehler.push('Skript: ' + r); };
    const lies = () => p.evaluate(() => { const r = window.TYP79.regie, T = r.V.T && r.V.T.ifcs; return { seite: r.E.seite, sicht: r.V.seite, blatt: r.V.blattNr, blaetter: r.V.blaetter.length, sperre: !!r.E.sperre, hoch: !!window.TYP79.engine.hoch, n: window.GESENDET.length, letzte: window.GESENDET[window.GESENDET.length - 1] || null, offen: !!document.querySelector('#opt.show, dialog[open]'), flug: typeof FLUG === 'object' && FLUG.offen === true,
      tasten: r.V.tasten.map((t, i) => t ? { n: t.n, halten: t.halten || 0, frei: t.frei !== false, f: !!(r.V.def.tasten[i] && r.V.def.tasten[i].f) } : null), felder: T && T.L && T.L.zeilen ? T.L.zeilen.map(x => (x && x.a) || '') : [] }; });
    let ort = {};
    const suche = async () => { ort = await p.evaluate(() => window.suche(6)); };
    const stelle = id => { const o = ort[id]; if (!o) { fehler.push('Stelle „' + id + '“ nicht gefunden'); return null; } return o; };
    const druecke = async id => { const o = stelle(id); if (!o) return false; await p.mouse.move(o.x, o.y); await p.mouse.down(); return true; };
    const tippe = async id => { if (!await druecke(id)) return; await weiter(0.2); await p.mouse.up(); await weiter(0.3); };
    // Das Fenster bekommt das andere Format: Das Gerät baut sich neu. Danach liegen die Stellen woanders.
    const drehe = async zu => { await p.setViewportSize({ width: zu[1], height: zu[2] }); await p.waitForTimeout(400); await weiter(1.2); await suche(); };

    await weiter(4); await p.evaluate(() => { window.SCHNELL = false; });
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche();
    let s = await lies(); const start = s.n;
    pruefe(s.hoch === hoch, 'Das Gerät steht nicht in der Anordnung ' + lage[0]);
    // 1 Alle Stellen sind da und zu treffen
    for (let i = 0; i < 16; i++) pruefe(!!ort[N.taste(i)], 'Schnellbefehl ' + (i + 1) + ' ist nicht zu treffen');
    for (const id of [N.not, N.flug, N.sperre, N.menue, N.ton, 'schreiber']) pruefe(!!ort[id], 'Stelle „' + id + '“ ist nicht zu treffen');
    for (const id of REITER) pruefe(!!ort[N.reiter(id)], 'Reiter „' + id + '“ ist nicht zu treffen');
    pruefe(s.blaetter === 1 && !ort['blatt-0'], 'Flug zeigt Blattmarken, obwohl es nur ein Blatt hat (' + s.blaetter + ')');
    pruefe(s.felder.length === 14, 'Die Tafel „Assistenten“ hat ' + s.felder.length + ' Felder statt 14');
    for (let i = 0; i < s.felder.length; i++) pruefe(!!ort[N.feld(i)], 'Feld ' + (i + 1) + ' der Assistenten ist nicht zu treffen');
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
    // 4 Schnellbefehl mit Haltezeit (Schleudersitz, unter den sechzehn Befehlen von Flug)
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche(); s = await lies();
    const halt = s.tasten.findIndex(t => t && t.halten > 0), ms = halt >= 0 ? s.tasten[halt].halten : 0, haltName = halt >= 0 ? s.tasten[halt].n : '';
    pruefe(halt >= 0, 'Flug hat keinen Schnellbefehl mit Haltezeit');
    if (halt >= 0) {
      vor = s.n;
      await tippe(N.taste(halt)); s = await lies(); pruefe(s.n === vor, '„' + haltName + '“ löst schon bei einem Tipp aus');
      if (await druecke(N.taste(halt))) { await weiter(ms / 1000 - 0.3); s = await lies(); pruefe(s.n === vor, '„' + haltName + '“ löst vor Ablauf der Haltezeit aus'); await weiter(0.6); }
      s = await lies(); pruefe(s.n === vor + 1 && s.letzte && s.letzte[1] === 1, '„' + haltName + '“ nach dem Halten: ' + (s.n - vor) + ' Aktionen, zuletzt ' + JSON.stringify(s.letzte));
      await weiter(1.0); await p.mouse.up(); await weiter(0.3); s = await lies(); pruefe(s.n === vor + 1, '„' + haltName + '“ sendet beim Weiterhalten oder Loslassen noch einmal');
      // 5 Das Blatt wechselt unter dem Finger: Die gehaltene Taste löst nichts mehr aus
      await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche(); vor = (await lies()).n;
      if (await druecke(N.taste(halt))) { await weiter(0.5); await fuehre("TYP79.regie.reiter('quantum')"); await weiter(ms / 1000 + 0.6); await p.mouse.up(); await weiter(0.3); }
      s = await lies(); pruefe(s.n === vor, 'Gehaltene Taste sendet, obwohl das Blatt unter dem Finger gewechselt hat (' + (s.n - vor) + ')');
    }
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche(); s = await lies(); vor = s.n;
    if (frei >= 0 && await druecke(N.taste(frei))) { await weiter(0.2); await fuehre("TYP79.regie.reiter('quantum')"); await weiter(0.5); await p.mouse.up(); await weiter(0.3); }
    s = await lies(); pruefe(s.n === vor, 'Getippte Taste sendet, obwohl das Blatt unter dem Finger gewechselt hat (' + (s.n - vor) + ')');
    // 6 Tafel „Assistenten“ neben der Lage: Ein Tipp auf ein Feld mit Aktion löst genau diese eine aus
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche(); s = await lies(); vor = s.n;
    const feld = s.felder.findIndex(a => a), feldAkt = feld >= 0 ? s.felder[feld] : '';
    pruefe(feld >= 0, 'Die Tafel „Assistenten“ hat kein Feld mit Aktion');
    if (feld >= 0) {
      await tippe(N.feld(feld)); s = await lies();
      pruefe(s.n === vor + 1 && s.letzte && s.letzte[0] === feldAkt && s.letzte[1] === 0, 'Ein Tipp auf Feld ' + (feld + 1) + ' der Assistenten: ' + (s.n - vor) + ' Aktionen, zuletzt ' + JSON.stringify(s.letzte) + ' statt ' + feldAkt);
      await weiter(1.0); s = await lies(); pruefe(s.n === vor + 1, 'Nach dem Tipp auf ein Feld der Assistenten folgt von selbst eine weitere Aktion');
    }
    // 7 Sperre: Tasten, Felder und Notausstieg senden nichts, Reiter bleiben frei
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche();
    await tippe(N.sperre); s = await lies(); pruefe(s.sperre === true, 'Ein Tipp auf die Sperre sperrt nicht'); vor = s.n;
    if (frei >= 0) { await tippe(N.taste(frei)); s = await lies(); pruefe(s.n === vor, 'Mit Sperre sendet ein Schnellbefehl'); }
    if (feld >= 0) { await tippe(N.feld(feld)); s = await lies(); pruefe(s.n === vor, 'Mit Sperre sendet ein Feld der Assistenten'); }
    if (halt >= 0 && await druecke(N.taste(halt))) { await weiter(ms / 1000 + 0.4); await p.mouse.up(); await weiter(0.3); s = await lies(); pruefe(s.n === vor, 'Mit Sperre löst „' + haltName + '“ aus'); }
    if (await druecke(N.not)) { await weiter(1.9); await p.mouse.up(); await weiter(0.3); }
    s = await lies(); pruefe(s.n === vor, 'Mit Sperre löst der Notausstieg aus');
    await tippe(N.reiter('kampf')); s = await lies(); pruefe(s.seite === 'kampf', 'Mit Sperre lässt sich der Reiter nicht wechseln (' + s.seite + ')');
    await weiter(1.0); await suche();
    // Der Flugschreiber zeigt nur an: Sein Knopf öffnet das Fenster auch mit Sperre, gesendet wird nichts
    await tippe(N.flug); s = await lies(); pruefe(s.flug === true && s.n === vor, 'Mit Sperre öffnet der Knopf „Flugschreiber“ sein Fenster nicht oder sendet etwas (offen ' + s.flug + ', ' + (s.n - vor) + ' Aktionen)');
    await p.keyboard.press('Escape'); await weiter(0.3); s = await lies(); pruefe(s.flug === false && !s.offen, 'Escape schließt den Flugschreiber nicht');
    await tippe(N.sperre); s = await lies(); pruefe(s.sperre === false, 'Ein zweiter Tipp auf die Sperre gibt nicht frei');
    pruefe(s.n === vor, 'Sperren, Reiter wechseln und Freigeben haben etwas gesendet');
    // 8 Reiter und Blätter. Trading hat drei Blätter: Ein zweiter Tipp auf denselben Reiter blättert, die Blattmarken wählen direkt
    await tippe(N.reiter('trading')); s = await lies(); pruefe(s.seite === 'trading' && s.blaetter === 3, 'Reiter „Trading“ lässt sich nicht wählen oder hat nicht drei Blätter (' + s.seite + ', ' + s.blaetter + ')');
    await fuehre("zeige('trading', 'routen')"); await weiter(1.0); await suche();
    for (let i = 0; i < 3; i++) pruefe(!!ort['blatt-' + i], 'Blattmarke ' + (i + 1) + ' von Trading ist nicht zu treffen');
    await tippe(N.reiter('trading')); s = await lies(); pruefe(s.seite === 'trading' && s.blatt === 1, 'Zweiter Tipp auf den Reiter blättert nicht (Blatt ' + (s.blatt + 1) + ')');
    await weiter(0.8);
    if (ort['blatt-2']) { await tippe('blatt-2'); s = await lies(); pruefe(s.blatt === 2, 'Tipp auf die dritte Blattmarke zeigt Blatt ' + (s.blatt + 1)); }
    if (ort['blatt-0']) { await tippe('blatt-0'); s = await lies(); pruefe(s.blatt === 0, 'Tipp auf die erste Blattmarke zeigt Blatt ' + (s.blatt + 1)); }
    await tippe(N.reiter('auto')); s = await lies(); pruefe(s.seite === 'auto', 'Reiter „Auto“ lässt sich nicht wählen (' + s.seite + ')');
    pruefe(s.n === vor, 'Reiter und Blätter haben etwas gesendet');
    // 9 Flugschreiber, Menü und Tastatur. Der Flugschreiber liegt als Fenster über dem Schirm: Solange er offen ist, trifft der Zeiger
    //   an keiner Taste mehr den Schirm darunter (gefragt wird die Seite, getippt wird dort nicht: im Fenster liegen eigene Knöpfe).
    await weiter(0.8); await suche();
    await tippe(N.flug); s = await lies(); pruefe(s.flug === true && s.n === vor, 'Der Knopf „Flugschreiber“ öffnet sein Fenster nicht oder sendet etwas (offen ' + s.flug + ', ' + (s.n - vor) + ' Aktionen)');
    const drunter = await p.evaluate(orte => orte.filter(o => { const e = document.elementFromPoint(o.x, o.y); return !e || !e.closest('#flug'); }).length,
      [N.not, N.flug, N.sperre, N.menue, N.ton, ...Array.from({ length: 16 }, (_, i) => N.taste(i))].map(id => ort[id]).filter(Boolean));
    pruefe(drunter === 0, 'Unter dem offenen Flugschreiber ist der Schirm an ' + drunter + ' Stellen noch zu treffen');
    await p.keyboard.press('Escape'); await weiter(0.3); s = await lies(); pruefe(s.flug === false && !s.offen && s.n === vor, 'Escape schließt den Flugschreiber nicht');
    await tippe(N.menue); s = await lies(); pruefe(s.offen, 'Die Menütaste öffnet die Optionen nicht');
    await p.keyboard.press('Escape'); await weiter(0.3); s = await lies(); pruefe(!s.offen, 'Escape schließt die Optionen nicht');
    await fuehre("zeige('flug', 'lage')"); await weiter(0.8);
    await p.keyboard.press('ArrowRight'); await weiter(0.3); s = await lies(); pruefe(s.seite === 'kampf', 'Pfeil rechts wechselt nicht zum nächsten Reiter (' + s.seite + ')');
    await p.keyboard.press('ArrowLeft'); await weiter(0.3); s = await lies(); pruefe(s.seite === 'flug', 'Pfeil links wechselt nicht zurück (' + s.seite + ')');
    // Flug hat ein Blatt: Pfeil runter ändert dort nichts. Geblättert wird auf Trading.
    await p.keyboard.press('ArrowDown'); await weiter(0.3); s = await lies(); pruefe(s.seite === 'flug' && s.blatt === 0, 'Pfeil runter ändert auf Flug etwas (' + s.seite + ', Blatt ' + (s.blatt + 1) + ')');
    await fuehre("zeige('trading', 'routen')"); await weiter(0.8); s = await lies();
    const b1 = s.blatt; await p.keyboard.press('ArrowDown'); await weiter(0.3); s = await lies(); pruefe(s.blatt === b1 + 1, 'Pfeil runter blättert nicht (Blatt ' + (s.blatt + 1) + ')');
    await p.keyboard.press('ArrowUp'); await weiter(0.3); s = await lies(); pruefe(s.blatt === b1, 'Pfeil hoch blättert nicht zurück (Blatt ' + (s.blatt + 1) + ')');
    await fuehre("zeige('flug', 'lage')"); await weiter(0.8);
    await p.keyboard.press('m'); await weiter(0.3); s = await lies(); pruefe(s.offen, 'Die Taste M öffnet die Optionen nicht');
    // Mit offenen Optionen bleibt die Tastatur bei der Leiste: Pfeile wechseln den Reiter nicht. Ein zweites M schließt sie wieder.
    await p.keyboard.press('ArrowRight'); await weiter(0.3); s = await lies(); pruefe(s.seite === 'flug', 'Hinter den offenen Optionen wechselt der Reiter');
    await p.keyboard.press('m'); await weiter(0.3); s = await lies(); pruefe(!s.offen, 'Ein zweites M schließt die Optionen nicht');
    // Keine Taste der Tastatur löst eine Aktion des Spiels aus
    for (const t of ['Enter', ' ', '1', '2', 'f', 'e', 'F1', 'F8']) await p.keyboard.press(t);
    await weiter(0.5); s = await lies(); pruefe(s.n === vor && !s.offen, 'Eine Taste der Tastatur hat etwas gesendet oder geöffnet');
    // 10 Option „Reiter schalten auch das Schiff um“. Diesen Weg gibt es nur mit echten Spieldaten, deshalb stellt die Probe für diesen
    //    Abschnitt die Lage eines verbundenen Spiels nach (im Flugmodus, Modus-Aktionen erlaubt), hält die Beispieldaten an
    //    und fängt das Senden ab. Am Ende schaltet sie die Beispieldaten wieder ein.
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
    // 11 Das Fenster wechselt das Format (gedrehter Monitor, Fenster umgezogen): Das Gerät baut sich neu, der Stand bleibt.
    //    Liegt dabei ein Finger auf einer Taste, löst er nichts aus, auch wenn dieselbe Taste danach wieder unter ihm liegt.
    await fuehre("zeige('flug', 'lage')"); await weiter(1.2); await suche(); s = await lies(); vor = s.n;
    if (frei >= 0 && await druecke(N.taste(frei))) {
      await weiter(0.2); await drehe(andere);
      const o = ort[N.taste(frei)]; pruefe(!!o, 'Nach dem Formatwechsel ist Schnellbefehl ' + (frei + 1) + ' nicht zu treffen'); if (o) await p.mouse.move(o.x, o.y);
      await weiter(0.2); await p.mouse.up(); await weiter(0.3);
    }
    s = await lies(); pruefe(s.n === vor, 'Eine Taste sendet, obwohl das Format unter dem Finger gewechselt hat (' + (s.n - vor) + ')');
    pruefe(s.hoch === !hoch, 'Das Gerät hat die Anordnung nicht gewechselt'); pruefe(s.seite === 'flug', 'Nach dem Formatwechsel steht ein anderer Reiter (' + s.seite + ')');
    for (let i = 0; i < 16; i++) pruefe(!!ort[N.taste(i)], 'Nach dem Formatwechsel ist Schnellbefehl ' + (i + 1) + ' nicht zu treffen');
    for (const id of [N.not, N.flug, N.sperre, N.menue, N.ton, ...REITER.map(N.reiter)]) pruefe(!!ort[id], 'Nach dem Formatwechsel ist die Stelle „' + id + '“ nicht zu treffen');
    if (frei >= 0) { await tippe(N.taste(frei)); s = await lies(); pruefe(s.n === vor + 1, 'Nach dem Formatwechsel sendet ein Tipp ' + (s.n - vor) + ' Aktionen statt einer'); }
    // und zurück, diesmal mit einer gehaltenen Taste: Die Haltezeit läuft nicht über den Umbau hinweg weiter
    vor = (await lies()).n;
    if (halt >= 0 && await druecke(N.taste(halt))) {
      await weiter(0.5); await drehe(lage);
      const o = ort[N.taste(halt)]; if (o) await p.mouse.move(o.x, o.y);
      await weiter(ms / 1000 + 0.6); await p.mouse.up(); await weiter(0.3);
    } else await drehe(lage);
    s = await lies(); pruefe(s.n === vor, '„' + haltName + '“ löst aus, obwohl das Format unter dem Finger gewechselt hat (' + (s.n - vor) + ')');
    pruefe(s.hoch === hoch, 'Das Gerät steht am Ende nicht wieder in der Anordnung ' + lage[0]);
    // 12 Das große Warnbanner (Rakete im Anflug) verdeckt nichts, was sich antippen lässt: Listen, Tabellen und Blätter aus Text
    //    rücken darunter zusammen, über einer Grafik liegt es in der Grafik. In einer Liste rücken die Zeilen mit: Wo vorher die
    //    erste Zeile stand, ist mit Banner nichts zu treffen, jede gezeigte Zeile ist an ihrem neuen Platz zu treffen, ein Tipp
    //    dort öffnet genau ihren Eintrag, und ein Finger, der beim Erscheinen des Banners auf einer Zeile liegt, löst nichts aus.
    //    Danach auf jedem Blatt jedes Reiters: Das Banner steht ganz im Fenster des Blatts, und keine berührbare Stelle liegt
    //    darunter. Das Todesbild liegt über dem Blatt: Was es verdeckt, ist nicht zu treffen.
    const trifft = (x, y) => p.evaluate(({ x, y }) => { document.getElementById('bild').dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, pointerType: 'mouse', bubbles: true })); const f = window.TYP79.engine.schwebt; return (f && f.id) || ''; }, { x, y });
    const offen = () => p.evaluate(() => { const d = document.querySelector('dialog[open]'); return d ? d.textContent.replace(/\s+/g, ' ') : ''; });
    const zu = async () => { await p.evaluate(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); }); await weiter(0.3); };
    const klick = async o => { await p.mouse.move(o.x, o.y); await p.mouse.down(); await weiter(0.2); await p.mouse.up(); await weiter(0.3); };
    // Lage des Banners: steht es groß, liegt es ganz im Fenster des Blatts, welche Stellen liegen darunter, macht das Blatt ihm Platz
    const banner = () => p.evaluate(() => { const A = window.TYP79.regie.akt, I = A.bannerInfo, q = A.bannerOrt(), F = A.L.F.blatt;
      return { gross: !!(I && !I.klein), platz: A.bannerPlatz(), g: (A.V.def && A.V.def.g) || '', innen: q.x >= F.x && q.y >= F.y && q.x + q.w <= F.x + F.w && q.y + q.h <= F.y + F.h,
        unter: A.r.flaechen.filter(f => f.x < q.x + q.w && f.x + f.w > q.x && f.y < q.y + q.h && f.y + f.h > q.y).map(f => f.id) }; });
    // Die gezeigten Zeilen der Liste des Blatts: Name der Stelle und des Eintrags, der dort steht
    const gezeigt = () => p.evaluate(() => { const r = window.TYP79.regie, z = r.V.zu, L = r.V.L || {}, ab = (z.ab | 0) * (z.n || 0), n = Math.min((L.zeilen || []).length - ab, z.n || 0), P = [];
      for (let j = 0; j < n; j++) P.push({ id: 'feld-z' + (z.je ? Math.floor(j / z.je) * z.reihen + j % z.je : j), name: String((L.zeilen[ab + j].z || [''])[0]) }); return P; });
    const passt = (text, name) => text.toLowerCase().includes(name.toLowerCase());
    await fuehre("TYP79.DEMO.rakFest = 0; zeige('inventar', 'plaene'); await warte(1500)"); await weiter(5.5); await suche();
    const zeilen = Object.keys(ort).filter(id => /^feld-z\d+$/.test(id)).map(id => ({ id, x: ort[id].x, y: ort[id].y }));
    let reihe = await gezeigt();
    pruefe(reihe.length >= 6 && reihe.every(q => !!ort[q.id]), 'Inventar zeigt ' + reihe.length + ' Zeilen, zu treffen sind davon ' + reihe.filter(q => !!ort[q.id]).length);
    const alt0 = ort['feld-z0'], alt1 = ort['feld-z1'], name0 = reihe.length ? reihe[0].name : '';
    pruefe(!(await banner()).gross, 'Ausgangslage: Über dem Inventar steht schon ein Banner');
    if (alt0 && alt1) {
      // Der Finger liegt auf der zweiten Zeile, dann erscheint das Banner
      vor = (await lies()).n;
      await p.mouse.move(alt1.x, alt1.y); await p.mouse.down(); await weiter(0.2);
      await fuehre("TYP79.DEMO.stelle('kampf'); TYP79.DEMO.rakFest = 2; await warte(400)"); await weiter(1.0);
      let z = await banner();
      pruefe(z.gross && z.platz > 0, 'Das Banner „Rakete im Anflug“ steht nicht über dem Inventar, oder das Blatt macht ihm keinen Platz');
      await p.mouse.up(); await weiter(0.3);
      pruefe(!await offen() && (await lies()).n === vor, 'Ein Finger, der beim Erscheinen des Banners auf einer Zeile liegt, löst beim Loslassen etwas aus');
      await zu();
      pruefe(z.innen && !z.unter.length, 'Inventar: Das Banner ragt aus dem Fenster oder liegt über berührbaren Stellen (' + z.unter.join(', ') + ')');
      // Die Zeilen sind unter das Banner gerückt
      await suche(); reihe = await gezeigt();
      pruefe(reihe.length >= 6 && reihe.every(q => !!ort[q.id]), 'Mit Banner zeigt Inventar ' + reihe.length + ' Zeilen, zu treffen sind davon ' + reihe.filter(q => !!ort[q.id]).length);
      pruefe(reihe.length > 0 && reihe[0].name === name0, 'Mit Banner beginnt die Liste mit einem anderen Eintrag');
      pruefe(!!ort['feld-z0'] && ort['feld-z0'].y > alt0.y + 20, 'Mit Banner steht die erste Zeile nicht tiefer als vorher');
      pruefe(await trifft(alt0.x, alt0.y) === '', 'Wo ohne Banner die erste Zeile stand, ist mit Banner etwas zu treffen');
      vor = (await lies()).n; await klick(alt0);
      pruefe(!await offen() && (await lies()).n === vor, 'Ein Tipp auf das Banner löst etwas aus');
      await zu();
      // Ein Tipp auf eine Zeile an ihrem neuen Platz öffnet ihren Eintrag: die erste, die letzte der linken Spalte, die letzte überhaupt
      for (const q of [reihe[0], reihe[Math.ceil(reihe.length / 2) - 1], reihe[reihe.length - 1]]) {
        if (!q || !ort[q.id]) { pruefe(false, 'Mit Banner fehlt die Stelle einer gezeigten Zeile'); continue; }
        await klick(ort[q.id]); const text = await offen();
        pruefe(passt(text, q.name), 'Mit Banner öffnet der Tipp auf „' + q.name + '“ ' + (text ? 'einen anderen Eintrag: ' + text.slice(0, 60) : 'nichts'));
        await zu();
      }
      // Ohne Banner steht alles wieder am alten Platz
      await fuehre("TYP79.DEMO.rakFest = 0; await warte(400)"); await weiter(1.0);
      z = await banner();
      pruefe(!z.gross && z.platz === 0, 'Das Banner steht noch, obwohl keine Rakete mehr anfliegt');
      pruefe(await trifft(alt0.x, alt0.y) === 'feld-z0', 'Ohne Banner ist die erste Zeile nicht wieder an ihrem Platz zu treffen');
      await klick(alt0); const text = await offen();
      pruefe(passt(text, name0), 'Ohne Banner öffnet der Tipp auf die erste Zeile nicht ihren Eintrag');
      await zu();
    }
    // Jedes Blatt jedes Reiters mit demselben Alarm: Das Banner steht im Fenster, und nichts Berührbares liegt darunter
    const arten = {};
    for (const seite of REITER.slice(1)) {
      await fuehre("zeige('" + seite + "'); TYP79.DEMO.stelle('kampf'); TYP79.DEMO.rakFest = 2; await warte(300)"); await weiter(0.8);
      const n = (await lies()).blaetter;
      for (let i = 0; i < n; i++) {
        if (i) { await fuehre('TYP79.regie.blatt(' + i + '); await warte(200)'); await weiter(0.8); }
        const z = await banner(); arten[z.g] = 1;
        pruefe(z.gross && z.innen && !z.unter.length, 'Reiter ' + seite + ', Blatt ' + (i + 1) + ': ' + (!z.gross ? 'Das Banner steht nicht' : !z.innen ? 'Das Banner ragt aus dem Fenster des Blatts' : 'Unter dem Banner liegen berührbare Stellen: ' + z.unter.join(', ')));
      }
      if (n > 1) { await fuehre('TYP79.regie.blatt(0); await warte(200)'); await weiter(0.4); }
    }
    // Das Blatt der Störgeräte gibt es nur mit einem Schiff, das eines trägt
    await fuehre("TYP79.regie.demoZeige('inter'); TYP79.DEMO.rakFest = 2; await warte(600)"); await weiter(1.0);
    { const z = await banner(); arten[z.g] = 1; pruefe(z.g === 'geraet' && z.gross && z.platz > 0 && z.innen && !z.unter.length, 'Blatt der Störgeräte: ' + JSON.stringify(z)); }
    pruefe(['flug', 'kampf', 'scan', 'arbeit', 'tank', 'quantum', 'koerper', 'liste', 'geraet'].every(g => arten[g]), 'Nicht jede Art von Blatt kam mit Banner vor: ' + Object.keys(arten).join(', '));
    // Flug mit demselben Alarm: Das Banner liegt in der Grafik, die Felder der Assistenten und die Schnellbefehle bleiben zu treffen
    await fuehre("zeige('flug', 'lage'); TYP79.DEMO.stelle('kampf'); TYP79.DEMO.rakFest = 2; await warte(400)"); await weiter(1.0); await suche(); s = await lies();
    pruefe((await banner()).gross, 'Das Banner „Rakete im Anflug“ steht in Flug nicht');
    pruefe(s.felder.length === 14, 'Mit Banner hat die Tafel „Assistenten“ ' + s.felder.length + ' Felder statt 14');
    for (let i = 0; i < s.felder.length; i++) pruefe(!!ort[N.feld(i)], 'Mit Banner ist Feld ' + (i + 1) + ' der Assistenten nicht zu treffen');
    for (let i = 0; i < 16; i++) pruefe(!!ort[N.taste(i)], 'Mit Banner ist Schnellbefehl ' + (i + 1) + ' nicht zu treffen');
    // 13 Reduzierte Kampfansicht (Testfunktion, seit 5.17.0, seit 5.19.0 ab Werk an): Kampf und Turret bekommen ein erstes Blatt „Übersicht“. Der Schalter
    //    sitzt in den Optionen und wird dort mit einem echten Klick gestellt. Das Blatt hat dieselben sechzehn Schnellbefehle wie
    //    die Tabelle, ein Tipp löst genau eine Aktion aus, die Blattmarken wählen direkt, und das große Banner liegt über der
    //    Kopfzeile des Blatts: ganz im Fenster, über keiner berührbaren Stelle, und nichts rückt.
    const gefecht = () => p.evaluate(() => { const r = window.TYP79.regie; return { an: GEFECHT.an(), blatt: (r.V.def && r.V.def.id) || '', g: (r.V.def && r.V.def.g) || '', tasten: r.V.tasten.map(t => t ? t.n : '').join('|') }; });
    const schalter = async () => { await p.evaluate(() => OPT.auf('test')); await p.waitForTimeout(300); await p.click('#optBody .orow[data-id="gefecht"]'); await p.waitForTimeout(300); await p.evaluate(() => OPT.zu()); await weiter(0.8); };
    const stellen = () => p.evaluate(() => window.TYP79.regie.akt.r.flaechen.map(f => f.id + ':' + Math.round(f.x) + ',' + Math.round(f.y)).sort().join(' '));
    const felder = () => p.evaluate(() => { OPT.auf('test'); const z = document.querySelector('#optBody .orow[data-id="gefecht"]'), n = document.querySelectorAll('#optBody section[data-s="test"] input[id^="optZ_"]').length; OPT.zu(); return z ? n : -1; });   // nur dieser Abschnitt: Der Vorflugcheck hat eigene Zahlenfelder
    await fuehre("TYP79.DEMO.rakFest = 0; zeige('kampf', 'waffen'); await warte(300)"); await weiter(1.0); await suche();
    let gz = await gefecht(); s = await lies(); const tabelle = gz.tasten;
    pruefe(!gz.an && gz.blatt === 'waffen' && s.blaetter === 1 && !ort['blatt-0'], 'Ausgangslage: Kampf hat ohne die Testfunktion nicht genau ein Blatt (' + JSON.stringify(gz) + ', ' + s.blaetter + ')');
    pruefe(await felder() === 0, 'Optionen, Testfunktionen: Der Schalter fehlt, oder die Schwellen stehen schon da, obwohl er aus ist');
    await weiter(0.4); await schalter(); await suche(); gz = await gefecht(); s = await lies(); vor = s.n;
    pruefe(gz.an && gz.g === 'gefecht' && gz.blatt === 'gefecht' && s.seite === 'kampf' && s.blaetter === 2 && s.blatt === 0, 'Nach dem Einschalten zeigt Kampf nicht die Übersicht als erstes von zwei Blättern: ' + JSON.stringify(gz) + ', Blatt ' + (s.blatt + 1) + ' von ' + s.blaetter);
    pruefe(gz.tasten === tabelle, 'Die Übersicht hat andere Schnellbefehle als die Tabelle');
    for (let i = 0; i < 16; i++) pruefe(!!ort[N.taste(i)], 'Übersicht: Schnellbefehl ' + (i + 1) + ' ist nicht zu treffen');
    for (let i = 0; i < 2; i++) pruefe(!!ort['blatt-' + i], 'Übersicht: Blattmarke ' + (i + 1) + ' ist nicht zu treffen');
    const freiK = s.tasten.findIndex(t => t && !t.halten && !t.f && t.frei);
    pruefe(freiK >= 0, 'Die Übersicht hat keinen einfachen Schnellbefehl');
    if (freiK >= 0) { await tippe(N.taste(freiK)); s = await lies(); pruefe(s.n === vor + 1 && s.letzte && s.letzte[1] === 0, 'Übersicht: Ein Tipp auf „' + s.tasten[freiK].n + '“ sendet ' + (s.n - vor) + ' Aktionen statt einer'); vor = s.n; }
    await tippe('blatt-1'); gz = await gefecht(); pruefe(gz.blatt === 'waffen', 'Tipp auf die zweite Blattmarke zeigt nicht die Tabelle (' + gz.blatt + ')');
    await weiter(0.6); await tippe('blatt-0'); gz = await gefecht(); pruefe(gz.blatt === 'gefecht', 'Tipp auf die erste Blattmarke zeigt nicht die Übersicht (' + gz.blatt + ')');
    await weiter(0.6); const ohneBanner = await stellen();
    await fuehre("TYP79.DEMO.stelle('kampf'); TYP79.DEMO.rakFest = 2; await warte(400)"); await weiter(1.0);
    { const z = await banner(); pruefe(z.g === 'gefecht' && z.gross && z.innen && !z.unter.length, 'Übersicht mit Raketenalarm: ' + JSON.stringify(z));
      pruefe(z.platz === 0, 'Die Übersicht rückt unter das Banner, obwohl es über ihrer Kopfzeile liegen soll (Platz ' + z.platz + ')');
      pruefe(await stellen() === ohneBanner, 'Mit Banner liegen die berührbaren Stellen der Übersicht woanders als ohne'); }
    await fuehre("TYP79.DEMO.rakFest = 0; await warte(300)"); await weiter(0.8);
    await fuehre("zeige('turret')"); await weiter(1.0); gz = await gefecht(); s = await lies();
    pruefe(gz.g === 'gefecht' && gz.blatt === 'gefechtTurm' && s.blaetter === 2, 'Turret zeigt mit der Testfunktion nicht die Übersicht: ' + JSON.stringify(gz));
    pruefe(await felder() === 10, 'Optionen, Testfunktionen: Mit dem Schalter stehen nicht zehn Eingabefelder für die Schwellen da');
    await fuehre("zeige('kampf')"); await weiter(0.8);
    await schalter(); await suche(); gz = await gefecht(); s = await lies();
    pruefe(!gz.an && gz.blatt === 'waffen' && s.blaetter === 1 && !ort['blatt-0'], 'Nach dem Ausschalten hat Kampf nicht wieder genau ein Blatt: ' + JSON.stringify(gz) + ', ' + s.blaetter);
    pruefe(s.n === vor, 'Schalter, Blattmarken und Banner der Übersicht haben etwas gesendet (' + (s.n - vor) + ')');
    // Vorflugcheck am Boden (seit 5.20.0): Die Tafel mit den Schiffsdaten zeigt ihn als erste Seite. Die Zeile „Soll merken“ ist mit dem
    // echten Zeiger zu treffen. Ein Tipp merkt das Soll und sendet nichts, mit Sperre geschieht nichts. Die Demo steht sonst nie am Boden.
    const vfLies = () => p.evaluate(() => { const t = window.TYP79.regie.V.T.schiff, z = t && t.L && t.L.zeilen ? t.L.zeilen : [], j = z.findIndex(x => x && x.klick), zu = t ? t.zu : {};
      return { kopf: t && t.L ? String(t.L.kopf || '') : '', j, id: j < 0 ? '' : 'feld-schiff:z' + (zu.je ? Math.floor(j / zu.je) * zu.reihen + j % zu.je : j), seite: zu.ab | 0, soll: VORFLUG.liste().length, n: window.GESENDET.length }; });
    const vfLeer = () => p.evaluate(() => { VORFLUG.zurueck(); for (const e of VORFLUG.liste()) VORFLUG.vergiss(e.key); });
    await vfLeer();
    await fuehre("zeige('flug', 'lage'); TYP79.DEMO.D.raum = false; TYP79.DEMO.D.gelandet = true; await warte(700)"); await weiter(1.2); await suche();
    let vf = await vfLies(); vor = vf.n;
    pruefe(vf.j >= 0 && vf.seite === 0 && vf.soll === 0, 'Vorflugcheck am Boden: Die Tafel mit den Schiffsdaten zeigt keine Zeile „Soll merken“ auf ihrer ersten Seite (' + JSON.stringify(vf) + ')');
    pruefe(!!vf.id && !!ort[vf.id], 'Vorflugcheck: Die Zeile „Soll merken“ ist nicht zu treffen (' + vf.id + ')');
    if (vf.id && ort[vf.id]) {
      await tippe(N.sperre); await tippe(vf.id); pruefe((await vfLies()).soll === 0, 'Vorflugcheck: Mit Sperre merkt ein Tipp auf „Soll merken“ das Soll');
      await tippe(N.sperre); await tippe(vf.id); vf = await vfLies();
      pruefe(vf.soll === 1, 'Vorflugcheck: Ein Tipp auf „Soll merken“ merkt kein Soll (' + vf.soll + ')');
      pruefe(vf.n === vor, 'Vorflugcheck: „Soll merken“ hat etwas ans Spiel gesendet (' + (vf.n - vor) + ')');
      pruefe(vf.j < 0, 'Vorflugcheck: Nach dem Merken ist die Zeile noch antippbar, obwohl der Zustand dem Soll entspricht');
    }
    await vfLeer(); await fuehre("TYP79.DEMO.D.gelandet = false; await warte(400)"); await weiter(0.8);
    // Todesbild über der Liste: Was es verdeckt, ist nicht zu treffen
    await fuehre("TYP79.DEMO.rakFest = null; zeige('inventar', 'plaene'); await warte(600)"); await weiter(1.5);
    await fuehre("TYP79.regie.demoZeige('tod'); await warte(400)"); await weiter(1.0);
    pruefe(await p.evaluate(() => !!window.TYP79.regie.akt.todAn), 'Das Todesbild steht nicht');
    const unter = []; for (const z of zeilen) if (await trifft(z.x, z.y) === '') unter.push(z);
    pruefe(unter.length >= 1 && unter.length < zeilen.length, 'Unter dem Todesbild liegen ' + unter.length + ' von ' + zeilen.length + ' Zeilen (erwartet: einige, nicht alle)');
    vor = (await lies()).n;
    if (unter.length) await klick(unter[0]);
    pruefe(!await offen() && (await lies()).n === vor, 'Ein Tipp auf eine Zeile unter dem Todesbild löst etwas aus');
    await zu();
    s = await lies();
    await fuehre("zeige('auto')");
    console.log('Typ-79-C ' + lage[0] + ': ' + punkte + ' Prüfpunkte, ' + (fehler.length ? fehler.length + ' Fehler\n  ' + fehler.join('\n  ') : 'alles in Ordnung') + ' · gesendet in der Probe: ' + s.n);
    schlecht += fehler.length;
    await p.evaluate(async () => { if (PROF.d.gefecht !== undefined) { delete PROF.d.gefecht; PROF.save(); await PROF.flush(); } });   // wieder wie ab Werk
    await k.close();
  }
  await b.close();
  process.exit(schlecht ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
