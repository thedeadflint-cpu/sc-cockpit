/* Optionen von Typ-79-C. Das Menü selbst steht im gemeinsamen Teil der Seite (ui/optionen.js) und ist in allen Ansichten
   dasselbe: eine Leiste am rechten Rand, geöffnet mit der Taste „Menü“ des Geräts oder mit M. Hier steht nur, wie diese
   Ansicht ihre Schalter liest und setzt, und was nur sie hat: Farbschema, Güte der Grafik, Auflösung, Kantenglättung,
   Bewegung, Krisseln und Systemzeilen. Die Texte stehen deutsch im Quelltext und werden beim Zeichnen übersetzt. */
import { RUHIG, AUFL, GUETE } from './kern/engine.js';
import { W, DATEN } from './daten/modell.js';
import { TON } from './ton.js';
import { SCHEMATA } from './farben.js';

const AUFL_NAME = { fhd: 'Full HD', wqhd: 'WQHD', uhd: '4K' };
// Krisseln des Bildschirms: was die drei Stufen zeigen (Stärke: KRISSEL in regie.js)
const KRISSEL_TEXT = {
  voll: 'An: Rauschen, Korn und ein leichtes Flimmern der Helligkeit, wie bei einer Bildröhre.',
  halb: 'Reduziert: Rauschen und Korn mit 40 Prozent der Stärke, kein Flimmern.',
  aus: 'Aus: kein Rauschen, kein Korn, kein Flimmern. Ändert sich auf den Schirmen nichts, rechnet die Grafik dann auch kein neues Bild.'
};

export function starteOptionen(regie, engine, look) {
  const r = regie, e = engine, E = r.E;
  const feld = (name, h) => ({ h, ist: () => E[name] !== false, setze: an => r.setze({ [name]: an }) }); // Schalter, die ab Werk an sind
  const zeile = (name, t, h) => ({ a: 'schalter', o: 'cfg', id: name, t, h, ist: () => !!E[name], setze: an => r.setze({ [name]: an }) });
  const stufe = () => ({ hoch: T('Hoch'), mittel: LX('Mittel', 'Medium'), sparsam: T('Sparsam') }[e.guete] || e.guete);
  const text = t => ({ a: 'text', t });

  function eigen(a) {
    if (a === 'darstellung') return [
      { a: 'titel', t: 'Farbschema' },
      { a: 'wahl', o: 'farbe', t: 'Farbschema', von: SCHEMATA.map(s => [s.id, s.name, s.f.klar]), ist: () => E.farbe, setze: v => r.setze({ farbe: v }) },
      text('Türkis ist die Farbe ab Werk. Gelb und Rot bleiben in jedem Schema die Farben der Warnungen.'),
      { a: 'titel', t: 'Güte der Grafik' },
      { a: 'wahl', o: 'guete', t: 'Güte der Grafik', roh: true, von: [['auto', T('Automatisch')], ['hoch', T('Hoch')], ['mittel', LX('Mittel', 'Medium')], ['sparsam', T('Sparsam')]], ist: () => E.guete || 'auto', setze: v => r.setze({ guete: v }) },
      text('Automatisch beginnt mit der höchsten Stufe und stellt sich sparsamer, wenn das Bild einige Sekunden lang zu langsam läuft.'),
      { a: 'titel', t: 'Auflösung' },
      { a: 'wahl', o: 'aufl', t: 'Auflösung', roh: true, von: [['auto', T('Automatisch')], ['fhd', 'Full HD'], ['wqhd', 'WQHD'], ['uhd', '4K']], ist: () => (AUFL[E.aufl] ? E.aufl : 'auto'), setze: v => r.setze({ aufl: v }) },
      text('Das Bild wird so fein gezeichnet, wie der Bildschirm es zeigen kann, höchstens in der gewählten Auflösung. Automatisch richtet sich nach der Stufe der Grafik: Hoch zeichnet bis 4K, Mittel bis WQHD, Sparsam bis Full HD. Eine kleinere Auflösung entlastet die Grafikkarte, das Bild wird dafür weicher.'),
      zeile('glatt', 'Kantenglättung', 'glättet die Kanten des Gehäuses, braucht mehr Grafikspeicher')];
    if (a === 'darstellung2') return [{ a: 'schalter', o: 'cfg', id: 'kulisse', t: 'Systemzeilen in der Laufschrift', ...feld('kulisse', 'erfundene Prüf- und Debug-Zeilen des Geräts zwischen den Meldungen, reine Kulisse') }];
    if (a === 'animationen') return [
      { a: 'schalter', o: 'cfg', id: 'ruhig', t: 'Bewegung reduzieren', h: RUHIG.geraet ? 'an, weil dein System reduzierte Bewegung verlangt' : 'kein Flackern, kein Zusammenfallen der Röhre, Laufschrift steht sofort',
        ist: () => RUHIG.geraet || !!E.ruhig, setze: an => r.setze({ ruhig: an }), fest: RUHIG.geraet }, // das Gerät selbst verlangt weniger Bewegung
      { a: 'titel', t: 'Krisseln des Bildschirms' },
      { a: 'wahl', o: 'krissel', t: 'Krisseln des Bildschirms', von: [['voll', 'An'], ['halb', 'Reduziert'], ['aus', 'Aus']], ist: () => r.krissel(), setze: v => r.setze({ krissel: v }) },
      text(KRISSEL_TEXT[r.krissel()])];
    return [];
  }

  // Stellt alles auf die sparsamste Fassung. Antwort: was sich geändert hat, und der Weg zurück.
  function sparsam() {
    const alt = {}, neu = {}, was = [];
    const stelle = (name, ist, soll, t) => { if (ist === soll) return; alt[name] = E[name]; neu[name] = soll; was.push(t); };
    stelle('guete', E.guete, 'sparsam', 'Güte der Grafik Sparsam');
    if (E.aufl === 'wqhd' || E.aufl === 'uhd') stelle('aufl', E.aufl, 'fhd', 'Auflösung Full HD'); // „Automatisch“ zeichnet mit der Stufe Sparsam ohnehin nur bis Full HD
    stelle('glatt', !!E.glatt, false, 'Kantenglättung aus');
    stelle('bildrate', r.bildrate(), 15, 'Bildrate 15 pro Sekunde');
    if (!RUHIG.geraet) stelle('ruhig', !!E.ruhig, true, 'Bewegung reduziert');
    stelle('krissel', r.krissel(), 'aus', 'Krisseln aus');
    stelle('puls', E.puls !== false, false, 'Puls-Animation aus');
    if (was.length) r.setze(neu);
    return { was, zurueck: () => r.setze(alt) };
  }

  UPD.hinweis = (t, schlecht) => r.melde(t, schlecht ? 'warn' : 'hell');
  OPT.start({
    look, eigen, sparsam,
    sage: (t, schlecht) => r.kurz(t, schlecht ? 'warn' : ''),
    zustand: () => W.status,
    // Beim Ausschalten verschwindet auch der Zusatz ?demo der Adresse: Sonst brächte ein Neuladen die Demo zurück
    demo: { ist: () => W.demo, setze: an => { r.demo(an); if (!an && new URLSearchParams(location.search).has('demo')) history.replaceState(null, '', location.pathname); }, zeige: was => r.demoZeige(was) },
    bildrate: {
      titel: LX('Bildrate', 'Frame rate'), von: [[15, 'Sparsam, 15 pro Sekunde'], [20, 'Normal, 20'], [30, 'Flüssig, 30']], ist: () => r.bildrate(), setze: v => r.setze({ bildrate: +v }),
      h: 'So oft rechnet die Grafik ein neues Bild. Neue Daten kommen unabhängig davon zehnmal je Sekunde.',
      // Was gerade gilt: Stufe, Takt, wirklich gerechnete Bilder, Größe des Bildes und die Grenze, die es deckelt
      gerade: () => Tf('Gerade: Stufe {0}, {1} Bilder je Sekunde, davon {2} neu gerechnet, Bild {3} × {4} Punkte (Grenze {5})', stufe(), Math.round(e.fpsMess.wert), Math.round(e.fpsMess.neu), e.bw, e.bh, AUFL_NAME[AUFL[e.aufl] ? e.aufl : GUETE[e.guete].aufl])
    },
    ton: { h: 'Tasten, Laufschrift und Warnungen', ist: () => TON.an, setze: an => r.setze({ ton: an }) },
    puls: feld('puls', 'die Herzlinie im Fenster Pilot'),
    // Mit reduzierter Bewegung gibt es keine Bildstörung: Der Schalter zeigt dann „aus“ und sagt, warum
    treffer: { get h() { return RUHIG.geraet ? 'aus, weil dein System reduzierte Bewegung verlangt' : RUHIG.matches ? 'aus, solange „Bewegung reduzieren“ an ist' : ''; },
      ist: () => E.ruck !== false && !RUHIG.matches, setze: an => r.setze({ ruck: an }), fest: () => RUHIG.matches },
    tab: { ist: () => !!E.tabAkt, setze: an => r.setze({ tabAkt: an }) },
    sperre: { ist: () => !!E.sperre, setze: an => r.setze({ sperre: an }) },
    abwehr: feld('abwehr'), energie: feld('pw'), qab: feld('qab'), navh: feld('navh'), behoben: feld('behoben'), reise: feld('reise'),
    wartung: { ist: () => r.wartung(), setze: v => r.setze({ wartung: v }) },
    schaden: { ist: () => SCHADEN.stufe(E.schaden), setze: v => r.setze({ schaden: v }) },
    // Testfunktion „Reduzierte Kampfansicht“ (GEFECHT): Schalter und Warnschwellen setzt die Leiste selbst. Eingeschaltet steht ihr Blatt vorn.
    gefecht: { neu: was => { if (was === 'an') { delete r.blattWahl.kampf; delete r.blattWahl.turret; } r.stand(); } },
    vorflug: { wo: 'erste Seite bei den Schiffsdaten, die Daten folgen als nächste Seite', neu: () => { r.tafelSig = ''; r.stand(); } },
    ueber: () => Tf('SC Cockpit {0}. Schiffs-, Waffen- und Gegenstandsdaten: Stand {1}, aus {2}.', SCC.v, DATEN.stand || T('unbekannt'), DATEN.quelle || T('unbekannt')),
    schriften: 'Schriften: Michroma, Share Tech Mono, Saira Stencil One, Oxanium (SIL Open Font License). Grafik: three.js (MIT-Lizenz).'
  });
}
