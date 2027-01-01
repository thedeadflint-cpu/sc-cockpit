// ---------------------------------------------------------------- Optionen: ein Menü für alle Ansichten
// Klassik, Leitstand und Typ-79-C zeigen dieselben Optionen: eine Leiste am rechten Rand mit denselben Abschnitten in derselben
// Reihenfolge, denselben Namen und einer Sprungleiste obenauf. Was es in den Optionen gibt, steht nur hier. Jede Ansicht meldet
// sich mit OPT.start(ansicht) an und sagt damit, wie ihre Schalter gelesen und gesetzt werden und welche Zeilen nur sie hat
// (Fenster und Farbe der Klassik, Güte der Grafik von Typ-79-C). Hier steht auch nur das Gerüst der Leiste (was neben- und
// untereinander steht, was rollt); Farben, Schriften und Maße gibt das Stylesheet der Ansicht.
//
// Die Ansicht übergibt:
//   look                  'klassik', 'leitstand' oder 'typ79c'
//   sage(text, schlecht)  kurze Rückmeldung in der Ansicht, wenn die Leiste schon zu ist (der Text ist fertig übersetzt)
//   zustand()             Zustand der Verbindung zum Spiel, wie ihn das Programm meldet (connected, game_offline, …)
//   demo                  {ist(), fest(), setze(an), zeige(was)}: Demo-Daten; zeige führt 'tod', 'rakete', 'treffer', 'reise' oder 'inter' vor
//   eigen(abschnitt)      Zeilen, die nur diese Ansicht hat, für: fenster, anordnung, auto, darstellung (oben), darstellung2 (unten),
//                         animationen, verbindung
//   ton, puls, treffer, tab, sperre, abwehr, energie, qab, navh, behoben, reise    je {ist(), setze(an)}, dazu nach Bedarf h (Hinweis) und fest
//   bildrate              {von: [[wert, name]], ist(), setze(wert), gerade(), h, titel}
//   wartung               {ist(), setze(wert)} mit 'zone', 'immer' oder 'aus'
//   schaden               {ist(), setze(wert)} mit 'aus', 'anlagen' oder 'voll': Schaden am Schiffsbild (SCHADEN in gemeinsam.js)
//   gefecht               {neu(was)}: Die Ansicht kennt die reduzierte Kampfansicht (Testfunktion, GEFECHT in gemeinsam.js). Schalter
//                         und Warnschwellen liest und setzt die Leiste selbst; danach ruft sie neu('an') oder neu('schwelle')
//   vorflug               {wo, neu(was)}: Die Ansicht zeigt den Vorflugcheck (VORFLUG in gemeinsam.js). wo sagt in einem Satz, wo er
//                         in dieser Ansicht steht. Schalter, Zeilen, Grenzen und gemerktes Soll liest und setzt die Leiste selbst;
//                         danach ruft sie neu('an'), neu('zeile'), neu('schwelle') oder neu('soll')
//   sparsam()             stellt die Ansicht auf ihre sparsamste Fassung; Antwort {was: [Texte], zurueck()}
//   vollbild()            schaltet das Vollbild um (fehlt es, tut es die Leiste selbst)
//   ueber()               erster Absatz unter „Info“ (fertig übersetzt), schriften: Satz zu den Schriften der Ansicht
//   offen(an)             wird gerufen, wenn die Leiste auf- oder zugeht
//
// Eine Zeile ist ein Objekt, a nennt ihre Art. Texte stehen deutsch darin und werden beim Zeichnen übersetzt; mit roh bleiben sie,
// wie sie sind (Namen von Profilen, fertige Sätze). o und id stehen als data-o und data-id am Element (für Prüfskripte).
//   {a: 'text', t}                 Absatz. live: Funktion, die den Text jede Sekunde neu liefert; kl: Klasse (ostat, warn);
//                                  alarm: Vorleseprogramme sagen ihn an, sobald er erscheint
//   {a: 'titel', t}                Zwischenüberschrift
//   {a: 'schalter', o, id, t, h, ist, setze, fest}    Schalter mit Hinweis h; fest: zeigt nur an
//   {a: 'wahl', o, t, von: [[wert, name, farbe]], ist, setze}    eine Auswahl aus Knöpfen; t nennt sie für Vorleseprogramme
//   {a: 'knoepfe', von: [{o, id, t, tu, frage, aus, href, neu, laden}]}    Knöpfe und Verweise; frage: Text für den zweiten,
//                                  bestätigenden Druck; aus: gesperrt; href mit neu (neues Fenster) oder laden (Datei speichern)
//   {a: 'liste', o, t, von: [[wert, name]], ist, setze, still, knopf: {t, tu}}    Auswahlliste; mit knopf wirkt erst dessen Druck,
//                                  still: t nur für Vorleseprogramme
//   {a: 'eingabe', o, t, art, ist, setze, platz, min, max, knopf: {t, tu}}    Eingabefeld, art 'zahl' für Zahlen
//   {a: 'zahlen', o, id, t, von: [{id, t, min, max, ist, setze}]}    mehrere Zahlenfelder in einer Zeile unter einem Namen
// setze und tu dürfen ein Promise liefern; danach wird neu gezeichnet. Die Antwort false heißt: nicht neu zeichnen (die Seite
// wechselt ohnehin) und eine angefangene Eingabe stehen lassen.
const OPT = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const post = (url, body) => fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}).then(r => r.json());
  // Abschnitte in der Reihenfolge der Leiste: Kennung, Überschrift, kurzer Name für die Sprungleiste
  const ABSCHNITTE = [['profil', 'Profil'], ['sprache', 'Sprache'], ['ansicht', 'Ansicht'], ['fenster', 'Fenster'], ['anordnung', 'Anordnung'], ['auto', 'Automatischer Wechsel', 'Wechsel'],
    ['darstellung', 'Darstellung'], ['animationen', 'Animationen'], ['bedienung', 'Bedienung'], ['hinweise', 'Hinweise'], ['vorflug', 'Vorflugcheck'], ['flug', 'Flugschreiber'], ['test', 'Testfunktionen', 'Test'],
    ['verbindung', 'Verbindung und Demo', 'Verbindung'],
    ['programm', 'Programm'], ['discord', 'Discord'], ['updates', 'Updates'], ['info', 'Info']];
  const ANSICHTEN = [['typ79c', 'Typ-79-C'], ['leitstand', 'Leitstand'], ['klassik', 'Klassisch']]; // dieselbe Reihenfolge wie die Karten der Auswahl beim Start
  const STATUS = {connected: 'Verbunden mit dem Spiel.', game_offline: 'Wartet auf das Spiel.', need_passphrase: 'Keine Passphrase gefunden.', auth_failed: 'Das Spiel hat die Passphrase abgelehnt.',
    no_passphrase_yet: 'Das Spiel hat noch keine Passphrase erzeugt.', schema_mismatch: 'Die Daten passen nicht zur Spielversion.', bridge_offline: 'Das Programm SC Cockpit ist nicht erreichbar.',
    bridge_down: 'Das Programm SC Cockpit ist nicht erreichbar.', starting: 'Startet.', connecting: 'Startet.', stalled: 'Die Verbindung steht, aber das Spiel sendet gerade nichts.',
    error: 'Die Verbindung zum Spiel meldet einen Fehler.', demo: 'Demo-Daten aktiv.'};
  const MERK = 'sccOpt'; // sessionStorage: Die Leiste war offen, als die Seite neu geladen wurde (Sprache, Demo), und geht danach wieder auf
  const CSS = `#opt{position:fixed;right:0;top:0;bottom:0;z-index:58;display:none;flex-direction:column;cursor:default}
#opt.show{display:flex}
#opt,#opt *{box-sizing:border-box}
#optHead{flex:none;display:flex;align-items:center;justify-content:space-between}
#optNav{flex:none;display:flex;flex-wrap:wrap}
#optNav button{font:inherit;cursor:pointer}
#optBody{position:relative;flex:1 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain}
#optBody h4:focus{outline:0}
#optSag{position:absolute;left:0;right:0;bottom:0;margin:0;display:none}
#optSag.show{display:block}
#opt .orow{display:flex;align-items:center;justify-content:space-between;width:100%;margin:0;font:inherit;color:inherit;text-align:left;text-transform:none;letter-spacing:inherit;background:none;border:0;border-radius:0;cursor:pointer}
#opt .orow>span{flex:1 1 auto;min-width:0}
#opt .orow small{display:block}
#opt .orow u{flex:none;text-decoration:none}
#opt .orow.fest{cursor:default}
#opt .ochips,#opt .obtns{display:flex;flex-wrap:wrap;align-items:center}
#opt .ochip{display:flex;align-items:center;cursor:pointer}
#opt .ochip i{flex:none;display:block}
#opt .ofeld>label{display:block}
#opt .obtns>input,#opt .obtns>select{flex:1 1 12em;min-width:0;max-width:100%}
#opt .obtns>input[type=number]{flex:0 1 6em}
#opt .ozahl>span{flex:1 1 9em;min-width:0}
#opt .ozahl>input[type=number]{flex:0 1 5em}
#opt a.btn{text-decoration:none}`;

  let A = null;             // die Ansicht, die sich angemeldet hat
  let el = null, nav = null, body = null, sag = null, schliess = null;
  let zeilen = [];          // die Zeilen des Menüs, data-z am Element ist ihr Platz hier
  let bild = '', navBild = ''; // was gerade im Dokument steht (nur bei Änderung wird neu eingesetzt)
  let info = null;          // Antwort von /api/info: was nur das Programm weiß (Netzmodus, Monitore, Passphrase)
  let uhr = 0, sagUhr = 0, frageUhr = 0;
  let frage = '';           // Kennung des Knopfs, der auf den bestätigenden zweiten Druck wartet
  let spar = null;          // Ergebnis von „Sparsam einstellen“: {text, zurueck}
  let vergiss = '';         // Eingabefeld, dessen Knopf gerade gewirkt hat: Es zeigt wieder den gespeicherten Wert
  let vonWo = null;         // was vor dem Öffnen den Fokus hatte
  let wieder = null;        // nach dem Neuladen: dieselbe Stelle wieder zeigen
  let festBis = 0;          // nach einem Sprung bleibt dessen Knopf markiert, bis von Hand gerollt wird
  let ziel = '';            // Abschnitt, mit dem die Leiste aufgehen soll (er kann erst mit der Antwort des Programms entstehen)
  let netzFrage = false;    // der Schalter „Netzmodus“ wurde angetippt: Die Warnung steht da und wartet auf die Bestätigung

  const offen = () => !!el && el.classList.contains('show');
  const eigen = t => (A.eigen && A.eigen(t)) || [];
  const text = (t, o) => Object.assign({a: 'text', t}, o);
  const titel = t => ({a: 'titel', t});
  const schalter = (o, id, t, z, h) => z ? {a: 'schalter', o, id, t, h: z.h || h, ist: z.ist, setze: z.setze, fest: typeof z.fest === 'function' ? z.fest() : z.fest} : null;

  function sage(t, schlecht) {
    if (!offen()) { if (A.sage) A.sage(t, schlecht); return; }
    sag.textContent = t; sag.className = schlecht ? 'show warn' : 'show';
    clearTimeout(sagUhr); sagUhr = setTimeout(() => { sag.className = ''; sag.textContent = ''; }, 5000);
  }
  function holeInfo() {
    if (SCC.ohne) return;
    fetch('/api/info').then(r => r.json()).then(j => { info = j; if (j.update) UPD.setze(j.update); zeichne(); }).catch(() => {});
  }
  // Was in „Verbindung und Demo“ oben steht: der Zustand in einem Satz, am PC dazu die Herkunft der Passphrase und die gefundenen Kanäle
  function statusText() {
    let t = A.demo && A.demo.ist() ? T(STATUS.demo) : T(STATUS[A.zustand()] || A.zustand());
    if (info && info.lokal) {
      const q = {profil: 'Passphrase aus dem Spielprofil gelesen.', eingabe: 'Passphrase von Hand eingetragen.'}[info.passphrase];
      if (q) t += ' ' + T(q);
      if (info.kanaele && info.kanaele.length) t += ' ' + T('Gefunden:') + ' ' + info.kanaele.join(', ') + '.';
    }
    return t;
  }
  // Zugangsdaten, die an ein anderes Konto oder Gerät gebunden und hier nicht lesbar sind (Programm, schutz.go)
  const unlesbar = was => !!(info && info.schutz && (info.schutz.unlesbar || []).indexOf(was) >= 0);
  function sparsam() {
    const r = A.sparsam() || {was: []};
    spar = r.was.length ? {text: Tf('Geändert: {0}.', r.was.map(T).join(', ')), zurueck: r.zurueck} : {text: T('Alles steht schon auf der sparsamsten Fassung.')};
  }
  function vollbild() {
    if (A.vollbild) A.vollbild(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
    return false;
  }

  // Die Zeilen eines Abschnitts. Ein leerer Abschnitt entfällt samt seinem Knopf in der Sprungleiste.
  function abschnitt(id) {
    const lokal = !!(info && info.lokal);
    switch (id) {
      case 'profil': {
        const n = PROF.n, pn = [1, 2, 3].map(i => PROF.name(i));
        return [
          text('Ein Profil merkt sich die Ansicht und ihre Einstellungen: Fenster, Anordnung, Farben und Schalter. Jede Änderung wird sofort im Programm gespeichert und übersteht den Neustart. Jedes Gerät merkt sich sein Profil.'),
          {a: 'wahl', o: 'prof', t: 'Profil', roh: true, von: pn.map((l, i) => [i + 1, l]), ist: () => PROF.n, setze: v => { PROF.select(+v); return false; }},
          {a: 'eingabe', o: 'pren', eid: 'optPName', t: 'Name dieses Profils', ist: () => SCC.namen[n - 1] || '', platz: pn[n - 1], rohPlatz: true, max: 24,
            knopf: {t: 'Umbenennen', tu: v => PROF.rename(n, v).then(() => sage(T('Profil umbenannt')), () => { sage(T('Nicht gespeichert'), 1); return false; })}},
          {a: 'liste', o: 'pcopy', eid: 'optPCopy', t: 'Dieses Profil kopieren nach', roh: true, von: [1, 2, 3].filter(i => i !== n).map(i => [i, pn[i - 1]]),
            knopf: {t: 'Kopieren', tu: v => PROF.flush().then(() => PROF.copy(n, +v)).then(() => sage(Tf('Profil kopiert nach „{0}“', PROF.name(+v))), () => sage(T('Nicht gespeichert'), 1))}},
          {a: 'knoepfe', von: [{o: 'preset', t: 'Dieses Profil zurücksetzen', frage: 'Wirklich zurücksetzen?', tu: () => { clearTimeout(PROF.timer); PROF.timer = 0; PROF.reset(n); return false; }}]}];
      }
      case 'sprache':
        return [{a: 'liste', o: 'lang', eid: 'optLang', t: 'Sprache des Programms', still: true, roh: true, von: [['auto', T('Automatisch (Sprache des Browsers)')], ['de', 'Deutsch'], ['en', 'English']],
          ist: () => SCC.sprache || 'auto', setze: v => { merke(); PROF.flush(); PROF.setLang(v); return false; }}];
      case 'ansicht':
        return [
          text('Alle Ansichten zeigen dieselben Daten: klassisch und Leitstand, dazu der Flachschirm Typ-79-C mit eigener Grafik. Die Wahl gehört zum Profil.'),
          {a: 'wahl', o: 'look', t: 'Ansicht', von: ANSICHTEN, ist: () => A.look, setze: v => { if (SCC.ohne) return; PROF.d.look = v; PROF.save(); PROF.go(); return false; }},
          {a: 'schalter', o: 'wahl', id: 'wahl', t: 'Beim Start nach der Ansicht fragen', h: 'zeigt alle Ansichten zur Auswahl', ist: () => PROF.d.wahl !== 0, setze: an => { PROF.d.wahl = an ? 1 : 0; PROF.save(); }}];
      case 'fenster': case 'anordnung': case 'auto':
        return eigen(id);
      case 'darstellung': {
        const z = [...eigen('darstellung')], b = A.bildrate;
        if (b) {
          z.push(b.titel ? {a: 'titel', t: b.titel, roh: true} : titel('Bildrate'), {a: 'wahl', o: 'hz', t: 'Bildrate', von: b.von, ist: b.ist, setze: b.setze});
          if (b.h) z.push(text(b.h));
          if (b.gerade) z.push({a: 'text', eid: 'optRate', kl: 'ostat', live: b.gerade});
        }
        if (A.sparsam) {
          z.push({a: 'knoepfe', von: [{o: 'spar', t: 'Sparsam einstellen', tu: sparsam}, spar && spar.zurueck ? {o: 'sparz', t: 'Rückgängig', tu: () => { spar.zurueck(); spar = {text: T('Zurückgestellt auf den Stand davor.')}; }} : null]});
          z.push(spar ? {a: 'text', eid: 'optSpar', kl: 'ostat', t: spar.text, roh: true} : text('Stellt Darstellung und Animationen auf die sparsamste Fassung und nennt, was sich dabei geändert hat.'));
        }
        if (A.schaden) z.push(titel('Schaden am Schiffsbild'), {a: 'wahl', o: 'schaden', t: 'Schaden am Schiffsbild', von: SCHADEN.STUFEN, ist: A.schaden.ist, setze: A.schaden.setze},
          text('„Nur Anlagen“ färbt, was das Spiel meldet: gestörte Anlagen und den Zustand des Rumpfs. Mit Trefferseite ist auch die Seite schraffiert, auf der der Rumpf Schaden nahm. Sie ist geschätzt, denn das Spiel meldet nur einen Wert für den ganzen Rumpf: Die Seite folgt aus der Schildfläche, die dabei fällt oder leer ist.'));
        z.push(...eigen('darstellung2'), schalter('cfg', 'sound', 'Töne', A.ton));
        if (document.fullscreenEnabled) z.push({a: 'knoepfe', von: [{o: 'voll', t: 'Vollbild umschalten', tu: vollbild}]});
        return z;
      }
      case 'animationen':
        return [...eigen('animationen'), schalter('cfg', 'puls', 'Puls-Animation', A.puls), schalter('cfg', 'shake', 'Bildstörung bei Treffern', A.treffer, 'das Bild zuckt kurz bei Rumpfschaden')];
      case 'bedienung':
        return [
          schalter('cfg', 'tabAct', 'Reiter schalten auch das Schiff um', A.tab, 'ein Tipp auf Flug, Kampf, Scan und die anderen sendet den passenden Modus an das Spiel'),
          schalter('cfg', 'sperre', 'Bedienung sperren', A.sperre, 'Tasten senden nichts an das Spiel, die Reiter bleiben frei'),
          text('Jede Taste löst genau eine Aktion aus, und nur durch deinen Tipp. Notausstieg, Schleudersitz und Fracht abwerfen brauchen einen gehaltenen Druck.')];
      case 'hinweise':
        return [
          schalter('cfg', 'thrCard', 'Abwehrhinweis bei Raketenwarnung', A.abwehr, 'sagt, was zu tun ist und welche Gegenmaßnahmen an Bord sind'),
          schalter('cfg', 'pwWarn', 'Warnung bei Bergbau und Bergung ohne Energie', A.energie, 'zeigt nur an, schaltet nichts'),
          schalter('cfg', 'qtAb', 'Warnung bei abgebrochenem Quantensprung', A.qab, 'großer roter Hinweis für drei Sekunden, mögliche Interdiction'),
          schalter('cfg', 'navH', 'Hinweis, wenn der NAV-Modus nicht bereit wird', A.navh, 'mögliche Quantum-Sperre'),
          schalter('cfg', 'behoben', 'Entwarnung, wenn eine Störung behoben ist', A.behoben, 'meldet, wenn eine rot gemeldete Anlage wieder läuft'),
          schalter('cfg', 'reise', 'Hinweis beim Wechsel des Sternsystems', A.reise, 'meldet auch Einflug in den Sprungtunnel und gescheiterten Durchflug'),
          ...(A.wartung ? [titel('Nachfrage „Gelandet. Wartung?“'),
            {a: 'wahl', o: 'svc', t: 'Nachfrage „Gelandet. Wartung?“', von: [['zone', 'Nur in Waffenruhezonen'], ['immer', 'Überall nach der Landung'], ['aus', 'Aus']], ist: A.wartung.ist, setze: A.wartung.setze},
            text('Ob ein Landeplatz Wartung anbietet, meldet das Spiel nicht. Waffenruhezonen sind Stationen, Raumhäfen und Landezonen, dort gibt es sie fast immer.')] : []),
          titel('AFK-Erinnerung'),
          text('Nur eine Erinnerung: Karte und Ton, wenn SC Cockpit länger keine Eingabe von dir erkennt. Von selbst drückt SC Cockpit nichts, denn Automatik verbieten die Regeln von RSI. Ob Winken oder Ping vor dem Kick schützt, ist nicht belegt. Sicher ist, dich selbst zu bewegen.'),
          {a: 'schalter', o: 'afk', id: 'an', t: 'AFK-Erinnerung', ist: () => AFK.c.an, setze: an => AFK.setze({an})},
          {a: 'schalter', o: 'afk', id: 'ton', t: 'Ton zur AFK-Erinnerung', ist: () => AFK.c.ton, setze: ton => AFK.setze({ton})},
          {a: 'eingabe', o: 'afkmin', eid: 'optAfk', art: 'zahl', t: 'Erinnern nach Minuten', min: 1, max: 60, ist: () => AFK.c.min, setze: v => AFK.setze({min: v})}];
      case 'vorflug': {
        // Vorflugcheck: am Boden eine Zeile je Prüfpunkt mit Ampel. Die Regel steht in gemeinsam.js (VORFLUG), die Ansicht zeigt nur an.
        const v = A.vorflug;
        if (!v) return [];
        const z = [
          text('Am Boden zeigt der Vorflugcheck Zeile für Zeile, ob das Schiff startklar ist. Er zeigt nur an und löst nichts aus. Raketenvorrat und Munition meldet das Spiel nicht, Waffen und Täuschkörper nur an einem Platz mit Waffensteuerung.'),
          {a: 'schalter', o: 'vorflug', id: 'an', t: 'Vorflugcheck am Boden', h: v.wo, ist: () => VORFLUG.an(), setze: an => { VORFLUG.schalte(an); v.neu('an'); }}];
        if (!VORFLUG.an()) return z;
        const SITZ = {PILOT: 'Pilotensitz', GUNNER: 'Schützensitz', CREW: 'Besatzung'}, soll = VORFLUG.liste();
        z.push({a: 'schalter', o: 'vorflug', id: 'ab', t: 'Hinweis beim Abheben mit roter Zeile', h: 'nennt einmal, was beim Start noch rot war', ist: () => VORFLUG.ab(), setze: an => { VORFLUG.schalteAb(an); v.neu('an'); }},
          titel('Zeilen des Vorflugchecks'),
          ...VORFLUG.ZEILEN.map(([k, name]) => ({a: 'schalter', o: 'vfzeile', id: k, t: name, ist: () => VORFLUG.zeile(k), setze: an => { VORFLUG.setzeZeile(k, an); v.neu('zeile'); }})),
          titel('Grenzen des Vorflugchecks'),
          text('Ein Wert wird gelb, sobald er auf die erste Grenze fällt, und rot ab der zweiten. Bei Decoys und Noise zählt der Anteil am Soll: Mit 99 ist alles unter dem Soll gelb.'),
          ...VORFLUG.SCHWELLEN.map(([k, name, einheit, , , max]) => ({a: 'zahlen', o: 'vfschwelle', id: 'vf_' + k, roh: true, t: T(name) + ' ' + T(einheit),
            von: [['gelb', 'gelb ab'], ['rot', 'rot ab']].map(([id, t], i) => ({id, t, min: 0, max, ist: () => VORFLUG.schwelle(k)[i], setze: w => { VORFLUG.setze(k, i, w); v.neu('schwelle'); }}))})),
          {a: 'knoepfe', von: [{o: 'vfschwellen0', t: 'Grenzen zurücksetzen', aus: VORFLUG.istVorgabe(), tu: () => { VORFLUG.zurueck(); v.neu('schwelle'); }}]},
          titel('Gemerktes Soll'),
          text('Was an Waffen, Decoys und Noise an Bord sein soll, merkst du je Schiff und Sitz mit „Soll merken“ am Vorflugcheck. Ohne eigenes Soll gilt für Decoys und Noise der Bestand ab Werk, die Waffen bleiben ohne Wertung.'));
        if (!soll.length) z.push(text('Noch kein Soll gemerkt.', {eid: 'optVfLeer'}));
        for (const e of soll) z.push(
          text(Tf('Soll für {0}, {1}: {2} Waffen, {3} Decoys, {4} Noise, gemerkt am {5}', e.name, T(SITZ[e.sitz] || 'Pilotensitz'), e.waffen, e.d, e.n, e.tag ? DATUM(e.tag) : '–'), {roh: true, kl: 'vfsoll'}),
          {a: 'knoepfe', von: [{o: 'vfsoll', id: e.key, t: 'Dieses Soll vergessen', frage: 'Wirklich vergessen?', tu: () => { VORFLUG.vergiss(e.key); v.neu('soll'); }}]});
        return z;
      }
      case 'flug':
        // Der Flugschreiber (flugschreiber.js) ist für alle Ansichten derselbe, seine Einstellungen gelten je Profil
        return [
          text('Hält die letzten Minuten deiner eigenen Flugdaten fest: Kurven für Tempo, Schild, Rumpf und mehr, dazu eine Liste der Ereignisse mit Uhrzeit. Was älter ist, fällt heraus.'),
          {a: 'knoepfe', von: [{o: 'flug', id: 'auf', t: 'Flugschreiber öffnen', tu: () => { zu(); FLUG.auf(); return false; }}]},
          titel('Dauer der Aufzeichnung'),
          {a: 'wahl', o: 'flugdauer', t: 'Dauer der Aufzeichnung', von: [[60, '1 Minute'], [300, '5 Minuten'], [600, '10 Minuten']], ist: () => FLUG.c.dauer, setze: dauer => FLUG.setze({dauer})},
          {a: 'schalter', o: 'flug', id: 'tod', t: 'Nach dem Tod einblenden', h: 'zeigt die Aufnahme bis zum Tod, sobald die Todesszene vorbei ist', ist: () => FLUG.c.tod, setze: tod => FLUG.setze({tod})},
          text('Die Aufzeichnung enthält nur deine eigenen Daten. Sie bleibt auf diesem Gerät im Sitzungsspeicher des Browsers, wird nirgendwohin gesendet und endet, wenn du den Browser-Tab mit dem Cockpit schließt. Auf die Festplatte kommt nur, was du im Flugschreiber selbst speicherst.'),
          {a: 'knoepfe', von: [{o: 'flug', id: 'leer', t: 'Aufzeichnung leeren', frage: 'Wirklich leeren?', tu: () => { FLUG.leere(); sage(T('Aufzeichnung geleert')); }}]}];
      case 'test': {
        // Testfunktionen: neu und am echten Spiel noch nicht erprobt. Bisher eine: die reduzierte Kampfansicht. Sie ist seit 5.19.0
        // ab Werk an (Basti, 29.12.2026); ihr Schalter hier ist der Weg zurück zur gewohnten Fassung von Kampf und Turret.
        const g = A.gefecht;
        if (!g) return [];
        const z = [
          text('Testfunktionen sind neu und am echten Spiel noch nicht erprobt. Sie können sich mit einer späteren Version ändern oder wieder entfallen.'),
          {a: 'schalter', o: 'test', id: 'gefecht', t: 'Reduzierte Kampfansicht', h: 'Kampf und Turret zeigen das Schiff mit seinen Schilden groß in der Mitte, daneben wenige große Werte und klein den Raketenwarner. Ab Werk an: Ausgeschaltet zeigen beide wieder die gewohnte Ansicht.',
            ist: () => GEFECHT.an(), setze: an => { GEFECHT.schalte(an); g.neu('an'); }}];
        if (GEFECHT.an()) z.push(titel('Warnschwellen der reduzierten Kampfansicht'),
          text('Ein Wert wird gelb, sobald er auf die erste Grenze fällt, und rot ab der zweiten. Die Grenzen färben nur die reduzierte Kampfansicht, alle anderen Anzeigen bleiben, wie sie sind.'),
          ...GEFECHT.SCHWELLEN.map(([k, name, einheit, , , max]) => ({a: 'zahlen', o: 'schwelle', id: k, roh: true, t: T(name) + (einheit ? ' ' + einheit : ''),
            von: [['gelb', 'gelb ab'], ['rot', 'rot ab']].map(([id, t], i) => ({id, t, min: 0, max, ist: () => GEFECHT.schwelle(k)[i], setze: v => { GEFECHT.setze(k, i, v); g.neu('schwelle'); }}))})),
          {a: 'knoepfe', von: [{o: 'schwellen0', t: 'Grenzen zurücksetzen', aus: GEFECHT.istVorgabe(), tu: () => { GEFECHT.zurueck(); g.neu('schwelle'); }}]});
        return z;
      }
      case 'verbindung': {
        const z = [{a: 'text', eid: 'optConn', kl: 'ostat', status: true, live: statusText}], d = A.demo;
        if (info && info.temp) z.push(text('Das Programm läuft aus einem temporären Ordner, vermutlich direkt aus dem Archiv. Entpacke es in einen eigenen Ordner und starte es von dort.', {kl: 'warn'}));
        if (lokal && unlesbar('passphrase') && ['need_passphrase', 'auth_failed'].indexOf(A.zustand()) >= 0)
          z.push(text('Die gespeicherte Passphrase stammt von einem anderen Benutzerkonto oder Gerät und ist hier nicht lesbar. Trage sie neu ein.', {kl: 'warn', eid: 'optPassWeg'}));
        if (lokal) z.push(
          {a: 'eingabe', o: 'pass', eid: 'optPass', t: 'Telemetrie-Passphrase aus dem Spiel', platz: 'wort-wort-wort', max: 128, ist: () => '',
            knopf: {t: 'Speichern', tu: v => post('/api/passphrase', {p: v}).then(j => { sage(T(j.ok ? 'Passphrase gespeichert, verbinde neu' : j.grund || 'Nicht gespeichert'), !j.ok); if (j.ok) holeInfo(); return !!j.ok; }, () => { sage(T('Nicht gespeichert'), 1); return false; })}},
          text('Normalerweise liest SC Cockpit sie selbst aus dem Spielprofil. Nur eintragen, wenn die Verbindung abgelehnt wird. Du findest sie im Spiel unter Optionen, Comms, FOIP, VR & Head Tracking.'));
        if (d) {
          const prog = !!(info && info.demo); // das Programm selbst läuft im Demo-Modus: Dann gibt es nichts abzuschalten
          z.push({a: 'schalter', o: 'demo', id: 'demo', t: 'Demo-Daten zeigen', h: prog ? 'an, weil SC Cockpit im Demo-Modus gestartet wurde' : 'Beispieldaten ohne Spiel', ist: d.ist, setze: d.setze, fest: prog || !!(d.fest && d.fest())});
          z.push(...eigen('verbindung'));
          if (d.ist() && d.zeige) z.push(titel('In der Demo vorführen'),
            {a: 'knoepfe', von: [['tod', 'Tod'], ['rakete', 'Raketenwarnung'], ['treffer', 'Treffer von der Seite'], ['reise', 'Sprungtunnel'], ['inter', 'Schiff mit Interdiction']].map(([w, t]) => ({o: 'vor', id: w, t, tu: () => { zu(); d.zeige(w); return false; }}))});
        }
        return z;
      }
      case 'programm': {
        if (!lokal) return [];
        // Die Antwort ist der neue Stand des Programms. Lehnt es ab (Netzmodus ohne Bestätigung), nennt es den Grund.
        const stelle = b => post('/api/einstellungen', b).then(j => { if (j && j.app) info = j; else sage(T((j && j.grund) || 'Einstellung nicht gespeichert'), 1); }, () => sage(T('Einstellung nicht gespeichert'), 1));
        const prog = (id, t, h) => ({a: 'schalter', o: 'prog', id, t, h, ist: () => !!info[id], setze: an => stelle({[id]: an})});
        const z = [
          // Einschalten nur mit bestätigter Warnung: Der Tipp auf den Schalter zeigt sie, erst „Verstanden, einschalten“ schaltet
          {a: 'schalter', o: 'prog', id: 'netz', t: 'Netzmodus', h: 'für Tablet und Handy im Heimnetz', ist: () => !!info.netz,
            setze: an => { netzFrage = an; if (!an) return stelle({netz: false}); }}];
        if (netzFrage && !info.netz) z.push({a: 'text', eid: 'optNetzWarn', kl: 'warn', alarm: true, t: NETZWARNUNG},
          {a: 'knoepfe', von: [{o: 'netzja', t: 'Verstanden, einschalten', tu: () => { netzFrage = false; return stelle({netz: true, bestaetigt: true}); }}, {o: 'netznein', t: 'Nicht einschalten', tu: () => { netzFrage = false; }}]});
        if (unlesbar('schluessel') && info.netz) z.push(text('Der gespeicherte Netzschlüssel stammt von einem anderen Benutzerkonto oder Gerät und war hier nicht lesbar. Es gibt einen neuen: Verbinde Tablets und Handys neu.', {kl: 'warn', eid: 'optKeyNeu'}));
        z.push(
          prog('vollbild', 'Im Vollbild öffnen'),
          {a: 'schalter', o: 'oeffnen', id: 'oeffnen', t: 'Dashboard beim Programmstart öffnen', ist: () => info.oeffnen !== 'nein', setze: an => stelle({oeffnen: an ? 'app' : 'nein'})},
          prog('aktionen', 'Tasten dürfen Spielaktionen auslösen'),
          prog('gamelog', 'Game.log des Spiels auswerten', 'für Ausrüstung, Verletzungen, Handel und Blueprints'),
          text('Die Game.log ist das Protokoll, das das Spiel auf deinem PC schreibt. SC Cockpit liest daraus nur, was deine eigene Figur betrifft. RSI hat die Datei nicht ausdrücklich als Schnittstelle für Werkzeuge freigegeben, darum ist der Schalter ab Werk aus. Ausgeschaltet öffnet SC Cockpit sie nicht.'),
          {a: 'liste', o: 'monitor', eid: 'optMon', t: 'Monitor für das Dashboard', roh: true, ist: () => String(info.monitor || 'auto'), setze: v => stelle({monitor: v}),
            von: [['auto', T('Automatisch (hochkant bevorzugt)')], ...(info.monitore || []).map(m => [String(m.i), 'Monitor ' + m.i + ': ' + m.w + ' × ' + m.h + (m.haupt ? ', ' + T('Hauptmonitor') : '')])]},
          {a: 'knoepfe', von: [{t: 'Tablet verbinden', href: '/verbinden', neu: true}, {t: 'Diagnose speichern', href: '/api/diagnose', laden: true}]},
          text('Die Diagnose zeigt, was aus der Game.log erkannt wurde. Sie enthält keine Passphrase und keine Spielernamen.'),
          prog('messen', 'Messprotokoll', 'für die Suche nach Hängern'),
          text('Schreibt alle paar Sekunden mit, wie flüssig Spiel und Anzeigen laufen. Bleibt auf diesem PC, ohne Namen, Kontostand und Ort.'),
          {a: 'knoepfe', von: [{t: 'Messprotokoll speichern', href: '/api/messung', laden: true, aus: !info.messung}]},
          {a: 'text', eid: 'optMess', roh: true, t: MESSTEXT(info)},
          titel('Zugangsdaten'),
          {a: 'text', eid: 'optSchutz', kl: info.schutz && info.schutz.stand === 'offen' ? 'warn' : 'ostat', t: SCHUTZTEXT(info.schutz), roh: true},
          titel('Einrichtung'),
          text('Führt noch einmal durch die Schalter, die die Regeln des Spiels, deine Sicherheit oder deine Daten berühren.'),
          {a: 'knoepfe', von: [{o: 'einr', t: 'Einrichtung öffnen', tu: () => { const f = PROF.flush(); (f && f.then ? f : Promise.resolve()).then(() => { location.href = '/einrichtung'; }); return false; }}]});
        return z;
      }
      case 'discord':
        return lokal ? [text('Sprachkanal, Mikrofon und Bildschirm teilen im Cockpit bedienen.'), {a: 'knoepfe', von: [{o: 'discord', t: 'Discord einrichten', tu: () => { zu(); DC.oeffnen(); return false; }}]}] : [];
      case 'updates': {
        const st = UPD.st;
        if (!st || !st.aktiv) return [];
        return [
          {a: 'text', eid: 'optUpd', kl: 'ostat', status: true, live: () => UPD.st ? UPD.text(UPD.st) : ''},
          {a: 'knoepfe', von: [st.neu ? {o: 'updinst', t: 'Jetzt aktualisieren', aus: !!st.phase, tu: () => { UPD.hole({tu: 'installieren'}); return false; }} : null,
            {o: 'updsuch', t: 'Nach Updates suchen', aus: !!st.phase, tu: () => { UPD.hole({tu: 'suchen'}); return false; }}, st.seite ? {t: 'Was ist neu?', href: st.seite, neu: true} : null]},
          {a: 'schalter', o: 'updauto', id: 'auto', t: 'Beim Start und alle drei Stunden nach Updates suchen', h: 'Gefragt wird bei GitHub, Daten über dich werden nicht gesendet', ist: () => !!(UPD.st && UPD.st.auto), setze: an => { UPD.hole({auto: an}); return false; }},
          text('Vor dem Einbau prüft das Programm den Herkunftsnachweis des Pakets.'),
          text('Einstellungen, Profile und Kassenbuch bleiben bei einem Update erhalten.')];
      }
      case 'info':
        return [
          text(A.ueber(), {roh: true}),
          text('Inoffizielles, unabhängiges Fan-Werkzeug, von Roberts Space Industries und Cloud Imperium Games weder gebilligt noch unterstützt. Nur für den privaten, nicht kommerziellen Gebrauch. Telemetrie bleibt auf diesem PC und im Heimnetz.'),
          text(A.schriften), text('Die Lizenztexte liegen im Ordner „lizenzen“ neben dem Programm.')];
    }
    return [];
  }

  // Eine Zeile als HTML. i ist ihr Platz in zeilen, f die Kennung für den Fokus (sie bleibt gleich, auch wenn Zeilen dazukommen).
  function zeile(z, i) {
    const d = ' data-z="' + i + '"' + (z.o ? ' data-o="' + esc(z.o) + '"' : ''), f = (z.o || 'z' + i) + '/', tx = t => esc(z.roh ? t : T(t));
    switch (z.a) {
      case 'titel': return '<h5>' + tx(z.t) + '</h5>';
      case 'text': return '<p' + (z.eid ? ' id="' + z.eid + '"' : '') + (z.kl ? ' class="' + z.kl + '"' : '') + (z.alarm ? ' role="alert"' : '') + (z.live ? ' data-live="' + i + '"' + (z.status ? ' role="status"' : '') : '') + '>' + (z.live ? '' : tx(z.t)) + '</p>';
      case 'schalter': {
        const an = !!z.ist();
        return '<button type="button" class="orow' + (an ? ' on' : '') + (z.fest ? ' fest' : '') + '" role="switch" aria-checked="' + an + '"' + (z.fest ? ' aria-disabled="true"' : '') + d + ' data-id="' + esc(z.id) + '" data-f="' + esc(f + z.id) + '"><span>'
          + tx(z.t) + (z.h ? '<small>' + tx(String(z.h).trim()) + '</small>' : '') + '</span><u></u></button>';
      }
      case 'wahl': {
        const ist = String(z.ist());
        return '<div class="ochips" role="group" aria-label="' + esc(T(z.t)) + '">' + z.von.map(([w, n, farbe], k) => {
          const an = String(w) === ist;
          return '<button type="button" class="ochip' + (an ? ' on' : '') + '" aria-pressed="' + an + '"' + d + ' data-w="' + k + '" data-id="' + esc(w) + '" data-f="' + esc(f + w) + '">' + (farbe ? '<i style="background:' + esc(farbe) + '"></i>' : '') + tx(n) + '</button>';
        }).join('') + '</div>';
      }
      case 'knoepfe':
        z.von = z.von.filter(Boolean);
        return '<div class="obtns">' + z.von.map((k, j) => {
          if (k.href && !k.aus) return '<a class="btn always" href="' + esc(k.href) + '"' + (k.neu ? ' target="_blank" rel="noopener"' : '') + (k.laden ? ' download' : '') + '>' + esc(T(k.t)) + '</a>';
          const kenn = (k.o || 'z' + i) + '/' + (k.id == null ? j : k.id);
          return '<button type="button" class="btn always" data-z="' + i + '" data-k="' + j + '"' + (k.o ? ' data-o="' + esc(k.o) + '"' : '') + (k.id != null ? ' data-id="' + esc(k.id) + '"' : '') + ' data-f="' + esc(kenn) + '"' + (k.aus ? ' disabled' : '') + '>'
            + esc(T(k.frage && frage === kenn ? k.frage : k.t)) + '</button>';
        }).join('') + '</div>';
      case 'liste': {
        const ist = z.ist ? String(z.ist()) : null, id = z.eid || 'optL' + i;
        const feld = '<select id="' + id + '"' + d + ' data-f="' + esc(f) + '"' + (z.still ? ' aria-label="' + esc(T(z.t)) + '"' : '') + '>' + z.von.map(([w, n]) => '<option value="' + esc(w) + '"' + (String(w) === ist ? ' selected' : '') + '>' + tx(n) + '</option>').join('') + '</select>'
          + (z.knopf ? '<button type="button" class="btn always"' + d + ' data-k="0" data-f="' + esc(f + 'k') + '">' + esc(T(z.knopf.t)) + '</button>' : '');
        return '<div class="ofeld">' + (z.still ? '' : '<label for="' + id + '">' + esc(T(z.t)) + '</label>') + '<div class="obtns">' + feld + '</div></div>';
      }
      case 'eingabe': {
        const id = z.eid || 'optE' + i, zahl = z.art === 'zahl', lab = '<label for="' + id + '">' + esc(T(z.t)) + '</label>';
        const feld = '<input id="' + id + '"' + d + ' data-f="' + esc(f) + '" type="' + (zahl ? 'number' : 'text') + '"'
          + (zahl ? ' inputmode="numeric" step="1"' + (z.min != null ? ' min="' + z.min + '"' : '') + (z.max != null ? ' max="' + z.max + '"' : '') : ' autocomplete="off" spellcheck="false"' + (z.max ? ' maxlength="' + z.max + '"' : ''))
          + ' value="' + esc(z.ist ? z.ist() : '') + '"' + (z.platz ? ' placeholder="' + esc(z.rohPlatz ? z.platz : T(z.platz)) + '"' : '') + (z.knopf ? ' data-halt="1"' : '') + '>';
        if (zahl) return '<div class="obtns">' + lab + feld + '</div>';
        return '<div class="ofeld">' + lab + '<div class="obtns">' + feld + (z.knopf ? '<button type="button" class="btn always"' + d + ' data-k="0" data-f="' + esc(f + 'k') + '">' + esc(T(z.knopf.t)) + '</button>' : '') + '</div></div>';
      }
      case 'zahlen':
        return '<div class="obtns ozahl" role="group" aria-label="' + tx(z.t) + '" data-id="' + esc(z.id) + '"><span>' + tx(z.t) + '</span>' + z.von.map((u, k) => {
          const id = 'optZ_' + z.id + '_' + u.id;
          return '<label for="' + esc(id) + '">' + esc(T(u.t)) + '</label><input id="' + esc(id) + '"' + d + ' data-w="' + k + '" data-id="' + esc(z.id + '/' + u.id) + '" data-f="' + esc(f + z.id + '/' + u.id) + '" type="number" inputmode="numeric" step="1"'
            + (u.min != null ? ' min="' + u.min + '"' : '') + (u.max != null ? ' max="' + u.max + '"' : '') + ' value="' + esc(u.ist()) + '">';
        }).join('') + '</div>';
    }
    return '';
  }

  // Zeichnet das Menü. Die Zeilen entstehen jedes Mal neu aus dem, was gerade gilt; ins Dokument kommt das Ergebnis nur, wenn
  // es sich geändert hat. So bleibt die Leiste richtig, wenn sich etwas von außen ändert (Sperre am Gerät, Update, Demo),
  // und eine offene Auswahlliste klappt nicht ohne Grund zu.
  function zeichne() {
    if (!offen()) return;
    const neu = [], S = [];
    let h = '';
    for (const [id, name, kurz] of ABSCHNITTE) {
      const z = abschnitt(id).filter(Boolean);
      if (!z.length) continue;
      S.push([id, kurz || name]);
      h += '<section data-s="' + id + '"><h4 tabindex="-1"><span>' + esc(T(name)) + '</span></h4>';
      for (const x of z) h += zeile(x, neu.push(x) - 1);
      h += '</section>';
    }
    zeilen = neu;
    if (h !== bild) {
      const roll = body.scrollTop, akt = document.activeElement, fokus = akt && body.contains(akt) ? akt.dataset.f : null, halt = {};
      for (const f of body.querySelectorAll('input[data-halt]')) if (f.id !== vergiss && f.value !== f.defaultValue) halt[f.id] = f.value; // angefangene Eingaben
      body.innerHTML = bild = h;
      for (const id in halt) { const f = document.getElementById(id); if (f) f.value = halt[id]; }
      body.scrollTop = roll;
      if (fokus != null) { const n = [...body.querySelectorAll('[data-f]')].find(x => x.dataset.f === fokus); if (n) n.focus({preventScroll: true}); }
    }
    if (vergiss) { // der Knopf dieses Felds hat gewirkt, oder die Auswahl ließ sich nicht speichern: Es zeigt wieder, was gilt
      const f = document.getElementById(vergiss);
      if (f && f.tagName === 'SELECT') { for (const o of f.options) o.selected = o.defaultSelected; } else if (f && f.value !== f.defaultValue) f.value = f.defaultValue;
      vergiss = '';
    }
    const nh = S.map(([id, name]) => '<button type="button" data-nav="' + id + '">' + esc(T(name)) + '</button>').join('');
    if (nh !== navBild) { nav.innerHTML = navBild = nh; spaehe(); }
    live();
  }
  // Zeilen, deren Text sich laufend ändert (Verbindung, Bildrate, Update): nur der Text, nichts sonst
  function live() {
    for (const p of body.querySelectorAll('[data-live]')) {
      const z = zeilen[+p.dataset.live];
      let t = '';
      try { t = String((z && z.live && z.live()) || ''); } catch (e) { /* die Zeile bleibt leer */ }
      if (p.textContent !== t) p.textContent = t;
    }
  }
  // Sprungleiste: der Abschnitt, der gerade oben steht, ist markiert
  function markiere(id) {
    for (const b of nav.children) {
      const an = b.dataset.nav === id;
      if (an === b.classList.contains('on')) continue;
      b.classList.toggle('on', an);
      if (an) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    }
  }
  function spaehe() {
    if (performance.now() < festBis) return;
    let akt = '';
    for (const s of body.children) { if (s.offsetTop <= body.scrollTop + 12) akt = s.dataset.s; else break; }
    if (body.lastElementChild && body.scrollTop + body.clientHeight >= body.scrollHeight - 2) akt = body.lastElementChild.dataset.s; // ganz unten: der letzte
    markiere(akt || (body.firstElementChild ? body.firstElementChild.dataset.s : ''));
  }
  function springe(id) {
    const s = body.querySelector('section[data-s="' + id + '"]');
    if (!s) return;
    body.scrollTop = s.offsetTop;
    festBis = performance.now() + 400; markiere(id);
    s.firstElementChild.focus({preventScroll: true}); // von hier führt die Tabulatortaste in den Abschnitt
  }

  // Führt aus, was eine Zeile tut, und zeichnet danach neu
  function tu(f, feld) {
    let r;
    try { r = f(); } catch (e) { console.error(e); }
    if (r === false) return;
    if (r && typeof r.then === 'function') r.then(ok => { if (ok !== false && feld) vergiss = feld; zeichne(); }, () => zeichne());
    else { if (feld) vergiss = feld; zeichne(); }
  }
  function klick(e) {
    const t = e.target.closest('[data-z]');
    if (!t || t.tagName === 'SELECT' || t.tagName === 'INPUT') return;
    const z = zeilen[+t.dataset.z];
    if (!z) return;
    if (z.a === 'schalter') { if (!z.fest) tu(() => z.setze(!z.ist())); }
    else if (z.a === 'wahl') { const w = z.von[+t.dataset.w]; if (w && String(w[0]) !== String(z.ist())) tu(() => z.setze(w[0])); }
    else if (z.a === 'knoepfe') {
      const k = z.von[+t.dataset.k];
      if (!k || k.aus) return;
      if (k.frage) { // der erste Druck fragt nach, der zweite binnen dreieinhalb Sekunden bestätigt
        clearTimeout(frageUhr);
        if (frage !== t.dataset.f) { frage = t.dataset.f; frageUhr = setTimeout(() => { frage = ''; zeichne(); }, 3500); zeichne(); return; }
        frage = '';
      }
      tu(k.tu);
    } else if (z.knopf && t.dataset.k) {
      const feld = t.parentNode.querySelector('input,select');
      tu(() => z.knopf.tu(feld.value), feld.id);
    }
  }
  function wechsel(e) {
    const t = e.target, zl = t.dataset && t.dataset.z != null ? zeilen[+t.dataset.z] : null, z = zl && zl.a === 'zahlen' ? zl.von[+t.dataset.w] : zl; // mehrere Felder in einer Zeile: jedes setzt für sich
    if (z && !z.knopf && z.setze && (t.tagName === 'SELECT' || t.tagName === 'INPUT')) tu(() => z.setze(t.value), t.id);
  }
  function taste(e) {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    const k = e.target.parentNode.querySelector('button[data-k]'); // Eingabe mit Knopf: die Eingabetaste drückt ihn
    if (k) { e.preventDefault(); k.click(); }
  }

  // Merkt, dass die Leiste offen ist und wo sie steht: Nach dem Neuladen der Seite (Sprache, Demo) geht sie dort wieder auf.
  function merke() {
    try {
      const akt = document.activeElement, f = akt && body.contains(akt) ? akt : null;
      sessionStorage.setItem(MERK, JSON.stringify({t: Date.now(), roll: body.scrollTop, f: f ? f.dataset.f : null, y: f ? f.getBoundingClientRect().top - body.getBoundingClientRect().top : 0}));
    } catch (e) { /* dann bleibt sie nach dem Neuladen eben zu */ }
  }
  // Nach dem Neuladen: dasselbe Element wieder an dieselbe Stelle rücken. Gilt, bis die Antwort des Programms da ist (sie bringt Zeilen dazu).
  function richte() {
    if (!wieder) return;
    const n = wieder.f != null ? [...body.querySelectorAll('[data-f]')].find(x => x.dataset.f === wieder.f) : null;
    if (n) { body.scrollTop += n.getBoundingClientRect().top - body.getBoundingClientRect().top - wieder.y; n.focus({preventScroll: true}); }
    else body.scrollTop = wieder.roll || 0;
  }

  function auf(abschn) {
    if (!el) return;
    if (!offen()) {
      vonWo = document.activeElement;
      if (A.offen) A.offen(true);
      el.classList.add('show'); bild = ''; frage = ''; netzFrage = false;
      zeichne();
      clearInterval(uhr); uhr = setInterval(zeichne, 1000);
      ziel = abschn || '';
      if (!SCC.ohne) fetch('/api/info').then(r => r.json()).then(j => { info = j; if (j.update) UPD.setze(j.update); zeichne(); richte(); if (ziel) springe(ziel); }).catch(() => {}).then(() => { wieder = null; ziel = ''; });
      schliess.focus({preventScroll: true});
    }
    if (abschn) springe(abschn);
  }
  function zu() {
    if (!offen()) return;
    const drin = el.contains(document.activeElement);
    el.classList.remove('show'); clearInterval(uhr); uhr = 0; wieder = null; netzFrage = false;
    if (drin) { if (vonWo && vonWo !== document.body && document.contains(vonWo) && vonWo.focus) vonWo.focus({preventScroll: true}); else document.activeElement.blur(); }
    vonWo = null;
    if (A.offen) A.offen(false);
  }

  function start(ansicht) {
    A = ansicht;
    const st = document.createElement('style'); st.textContent = CSS; document.head.insertBefore(st, document.head.querySelector('style')); // vor dem Stylesheet der Ansicht: Das hat bei gleichem Gewicht das letzte Wort
    el = document.createElement('aside'); el.id = 'opt'; el.setAttribute('aria-label', T('Optionen'));
    el.innerHTML = '<div id="optHead"><b>' + esc(T('Optionen')) + '</b><button class="btn sm always" id="optClose" type="button">' + esc(T('Schließen')) + '</button></div>'
      + '<nav id="optNav" aria-label="' + esc(T('Abschnitte')) + '"></nav><div id="optBody"></div><p id="optSag" role="status"></p>';
    document.body.appendChild(el);
    nav = el.querySelector('#optNav'); body = el.querySelector('#optBody'); sag = el.querySelector('#optSag'); schliess = el.querySelector('#optClose');
    schliess.addEventListener('click', zu);
    nav.addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (b) springe(b.dataset.nav); });
    body.addEventListener('click', klick); body.addEventListener('change', wechsel); body.addEventListener('keydown', taste);
    body.addEventListener('scroll', spaehe, {passive: true});
    for (const ev of ['wheel', 'touchmove', 'pointerdown']) body.addEventListener(ev, () => { festBis = 0; }, {passive: true});
    for (const ev of ['dblclick', 'contextmenu']) el.addEventListener(ev, e => e.stopPropagation()); // gehört der Leiste, nicht der Ansicht darunter (Vollbild per Doppelklick)
    // Esc schließt die Leiste. Ein offener Dialog (Trading, Inventar) ist zuerst dran.
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && offen() && !e.defaultPrevented && !document.querySelector('dialog[open]')) { e.preventDefault(); zu(); } });
    UPD.zeig = () => zeichne();
    PROF.hooks.push(() => zeichne()); // ein anderes Gerät hat ein Profil umbenannt
    try {
      const m = JSON.parse(sessionStorage.getItem(MERK) || 'null');
      sessionStorage.removeItem(MERK);
      if (m && Date.now() - m.t < 20000) setTimeout(() => { wieder = m; auf(); richte(); }, 0); // erst, wenn die Ansicht fertig gestartet ist
    } catch (e) { /* ohne Merker bleibt die Leiste zu */ }
  }

  return {start, auf, zu, um: () => (offen() ? zu() : auf()), neu: zeichne, merke, sage, get offen() { return offen(); }, get info() { return info; }};
})();
