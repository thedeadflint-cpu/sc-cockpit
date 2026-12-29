// Einrichtung beim ersten Start, Warnung beim Einschalten des Netzmodus, Schalter für die Game.log und die geschützte Ablage der
// Zugangsdaten (alles seit 5.15.0), im Test-Browser (Node mit Playwright) und am laufenden Programm.
//
//   node einrichtung.cjs --programm=<sc-cockpit> [--vorher=<sc-cockpit 5.14.4>] [--port=18960] [--bilder=<ordner>] [--punktdichte=2]
//                        [--ohne-frist] [--teil=…]
//
// Das Skript startet das Programm selbst, jedes Mal in einem eigenen leeren Ordner unter dem temporären Verzeichnis, und beendet
// am Ende genau die Programme, die es gestartet hat. Es braucht kein Spiel.
//
// Geprüft wird:
//   1 Neue Installation: Die Startadresse zeigt die Einrichtung mit sieben Schritten, deutsch und englisch, in mehreren
//     Bildschirmgrößen ohne Rollen zur Seite. Die fünf Schalter stehen wie ab Werk (Game.log und Netzmodus aus) und wirken sofort.
//     Der Netzmodus geht nur über „Verstanden, einschalten“ an. „Fertig“ schließt ab, danach folgt die Auswahl der Ansicht.
//   2 Optionen in Klassik, Leitstand und Typ-79-C, deutsch und englisch: Warnung mit Bestätigung am Schalter „Netzmodus“,
//     Schalter „Game.log des Spiels auswerten“ samt Anzeige „ausgeschaltet“ in der Ansicht, Zeile zu den Zugangsdaten,
//     „Einrichtung öffnen“ und der Weg zurück.
//   3 Seite „Tablet verbinden“: zwei Schritte, mit ?frage=1 steht die Warnung gleich da, englische Fassung.
//   4 Umstieg von 5.14.4: Die Einrichtung erscheint einmal mit den bisherigen Einstellungen. Zugangsdaten stehen in den ersten
//     40 Sekunden weiter im Klartext in der Datei (falls das Update zurückgenommen wird), danach verschlüsselt, und das
//     Programm kennt sie weiter. Mit --ohne-frist entfällt das Warten auf die 40 Sekunden.
//   5 Mit --vorher (ein Programm der Version 5.14.4): Bricht das Update in der Frist ab, läuft die alte Version mit ihren
//     Zugangsdaten weiter. Nach der Frist startet sie mit der neuen Datei, kennt die Zugangsdaten aber nicht mehr.
//   6 Zugangsdaten aus einem anderen Benutzerkonto oder von einem anderen Gerät (gestellt durch unlesbare Werte in der
//     Datei): Das Programm startet, erzeugt einen neuen Netzschlüssel und sagt es in den Optionen. Die unlesbaren Werte
//     bleiben in der Datei, bis ein neuer sie ersetzt.
//
// Hat der Rechner eine Adresse aus einem Heimnetz (10.x, 172.16 bis 172.31, 192.168.x), fragt das Skript das Programm auch über
// diese Adresse, also so, wie es ein Tablet täte: Dort gibt es keine Einrichtung, und der bisherige Schlüssel muss weiter gelten.
// Ohne solche Adresse entfallen diese Punkte, das Skript sagt es dann.
//
// --bilder legt Bildschirmfotos ab. Mit --punktdichte=2 sind sie doppelt so fein, für Bilder, die jemand ansehen soll.
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const arg = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/s); return [m[1], m[2] === '' ? true : m[2]]; }));
if (!arg.programm) { console.error('Aufruf: node einrichtung.cjs --programm=<Pfad zu sc-cockpit> [--vorher=<5.14.4>] [--port=18960] [--bilder=<ordner>] [--punktdichte=2] [--ohne-frist] [--teil=neu,optionen,verbinden,bestand,fremd]'); process.exit(2); }

const PORT0 = +(arg.port || 18960);
const PUNKTDICHTE = Math.max(1, Math.min(3, +arg.punktdichte || 1)); // nur für die Schärfe der Bilder, die Maße der Seite bleiben
// --teil=neu,optionen,verbinden,bestand,fremd: nur diese Teile. Ohne Angabe alle.
const TEILE = new Set(String(typeof arg.teil === 'string' ? arg.teil : 'neu,optionen,verbinden,bestand,fremd').split(',').map(t => t.trim()));
const fehler = []; let punkte = 0;
const pruefe = (gut, text) => { punkte++; if (!gut) { fehler.push(text); console.log('  FEHLER: ' + text); } return gut; };
const warte = ms => new Promise(z => setTimeout(z, ms));
const laufend = [];

// Zugangsdaten des gestellten Bestands. Erfunden, nur für diesen Lauf.
const ALT = { schluessel: '0123456789abcdef01234567', passphrase: 'eins-zwei-drei-vier', geheim: 'GeheimAusDemPortal0123456789abcd' };

// starte das Programm in einem eigenen Ordner. vorher: Inhalt für sc-cockpit.json (Bestand) oder nichts (neue Installation).
async function starte(programm, port, { ordner, konfig, token, spiel } = {}) {
  ordner = ordner || fs.mkdtempSync(path.join(os.tmpdir(), 'scc-einr-'));
  const heim = path.join(ordner, 'heim'), daten = path.join(ordner, 'daten');
  fs.mkdirSync(heim, { recursive: true }); fs.mkdirSync(daten, { recursive: true });
  if (konfig) fs.writeFileSync(path.join(daten, 'sc-cockpit.json'), JSON.stringify({ port, ...konfig }, null, 2));
  if (token) fs.writeFileSync(path.join(daten, 'discord-token.json'), JSON.stringify(token));
  const env = { ...process.env, HOME: heim, XDG_CONFIG_HOME: path.join(heim, '.config'), APPDATA: path.join(heim, 'AppData') };
  if (spiel) env.SC_COCKPIT_SC = spiel; else delete env.SC_COCKPIT_SC;
  const kind = spawn(programm, ['-ordner', daten, '-port', String(port), '-kein-fenster'], { env, stdio: 'ignore' });
  const lauf = { kind, port, ordner, daten, basis: 'http://127.0.0.1:' + port, datei: n => path.join(daten, n) };
  laufend.push(lauf);
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(lauf.basis + '/api/info'); if (r.ok) { lauf.info = await r.json(); return lauf; } } catch (e) { /* noch nicht da */ }
    await warte(100);
  }
  throw new Error('Das Programm antwortet nicht: ' + programm + ' auf Port ' + port);
}
async function beende(lauf) {
  if (!lauf || lauf.aus) return;
  lauf.aus = true;
  const weg = new Promise(z => lauf.kind.once('exit', z));
  lauf.kind.kill('SIGTERM');
  await Promise.race([weg, warte(4000)]);
  if (lauf.kind.exitCode === null && lauf.kind.signalCode === null) { lauf.kind.kill('SIGKILL'); await Promise.race([weg, warte(2000)]); }
}
const lies = (lauf, name) => { try { return JSON.parse(fs.readFileSync(lauf.datei(name), 'utf8')); } catch (e) { return null; } };

// Adresse dieses Rechners in einem Heimnetz, falls er eine hat. Eine Anfrage an sie kommt für das Programm nicht „von diesem PC“.
const HEIMNETZ = (() => { for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)) return a.address; return null; })();
// vonAussen fragt das Programm wie ein Tablet im Heimnetz. code 0: keine Verbindung (Netzmodus aus: Das Programm hört dort nicht zu).
const vonAussen = (lauf, pfad, { cookie, body } = {}) => new Promise(z => {
  const r = http.request({ host: HEIMNETZ, port: lauf.port, path: pfad, method: body ? 'POST' : 'GET', localAddress: HEIMNETZ, timeout: 6000,
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) } }, a => {
    let t = ''; a.setEncoding('utf8'); a.on('data', d => { t += d; });
    a.on('end', () => z({ code: a.statusCode, text: t, cookie: (a.headers['set-cookie'] || []).map(c => c.split(';')[0]).join('; ') }));
  });
  r.on('error', e => z({ code: 0, text: String(e) })); r.on('timeout', () => r.destroy(new Error('keine Antwort')));
  if (body) r.write(JSON.stringify(body));
  r.end();
});
// Lässt das Programm ein Gerät mit diesem Schlüssel herein? Die Antwort auf die Adresse mit Schlüssel ist eine Weiterleitung samt Cookie.
const kommtRein = async (lauf, schluessel) => { const a = await vonAussen(lauf, '/?k=' + schluessel); return a.code === 303 && /^sck=/.test(a.cookie) ? a.cookie : null; };

(async () => {
  const start = process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {};
  const b = await chromium.launch(start);
  if (arg.bilder) fs.mkdirSync(arg.bilder, { recursive: true });
  const bild = async (p, name) => { if (arg.bilder) await p.screenshot({ path: path.join(arg.bilder, name + '.png'), fullPage: true }); };
  const neu = async (sprache, o = {}) => {
    const k = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: PUNKTDICHTE, locale: sprache === 'en' ? 'en-US' : 'de-DE', ...o });
    // Typ-79-C zeichnet im Test nur auf Zuruf: Die Probe braucht die Seite und ihre Optionen, nicht die Bilder
    await k.addInitScript(() => { window.FILM = { t: 0 }; window.PROBE = { halt: true, guete: 'sparsam' }; window.SCHNELL = true; });
    const p = await k.newPage();
    p.on('pageerror', e => { fehler.push('uncaught (' + p.url() + '): ' + String(e.stack || e).slice(0, 400)); });
    return { k, p };
  };
  // Auskunft des Programms, auch während es nach dem Umschalten des Netzmodus seinen Zugang neu öffnet
  const info = async (lauf, bis) => {
    let j = null;
    for (let i = 0; i < 60; i++) {
      try { const r = await fetch(lauf.basis + '/api/info'); if (r.ok) { j = await r.json(); if (!bis || bis(j)) return j; } } catch (e) { /* gleich noch einmal */ }
      await warte(100);
    }
    return j;
  };
  const text = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); return e ? e.textContent.trim() : null; }, sel);
  const sichtbar = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);

  const WARN = {
    de: 'Der Netzmodus überträgt unverschlüsselt. Im Heimnetz gehen die Anzeige, deine Tastendrücke und der Schlüssel im Klartext über das Netz. Wer im selben Netz mitlesen kann, kann den Schlüssel abfangen und das Cockpit dann selbst bedienen. Schalte ihn nur in einem Netz ein, dem du vertraust, nicht in einem Gäste- oder öffentlichen WLAN, und leite den Port nie ins Internet weiter.',
    en: 'Network mode is not encrypted. On the home network, the display, your button presses and the key travel in plain text. Anyone who can listen in on the same network can capture the key and then operate the cockpit themselves. Only switch it on in a network you trust, not on a guest or public Wi-Fi, and never forward the port to the internet.'
  };
  const TITEL = {
    de: ['Worum es geht', 'Tasten für Spielaktionen', 'Game.log des Spiels', 'Netzmodus für Tablet und Handy', 'Preise von UEX', 'Suche nach Updates', 'Deine Einstellungen'],
    en: ['What this is about', 'Keys for game actions', 'The game\'s Game.log', 'Network mode for tablet and phone', 'Prices from UEX', 'Checking for updates', 'Your settings']
  };
  const WORT = { de: { schritt: n => 'Schritt ' + n + ' von 7', los: 'Los geht es', weiter: 'Nächster Schritt', fertig: 'Fertig', ja: 'Verstanden, einschalten', nein: 'Nicht einschalten', kopf: 'Einrichtung', an: 'an', aus: 'aus' },
    en: { schritt: n => 'Step ' + n + ' of 7', los: 'Let\'s go', weiter: 'Next step', fertig: 'Done', ja: 'Understood, switch on', nein: 'Do not switch on', kopf: 'Setup', an: 'on', aus: 'off' } };
  // Deutsche Wörter, die in der englischen Fassung nirgends stehen dürfen (Eigennamen wie „Leitstand“ sind keine)
  const NUR_DEUTSCH = /\b(Schalter|Einrichtung|Netzmodus|Spiel|und|nicht|oder|Tasten|Anleitung|Zugangsdaten|Schritt|deine|Preise|Suche|wird|sind|der|die|das)\b/;

  // gestellter Spielordner mit einer Game.log: So meldet das Programm eingeschaltet „gelesen“ und ausgeschaltet „aus“
  const spiel = fs.mkdtempSync(path.join(os.tmpdir(), 'scc-spiel-'));
  fs.mkdirSync(path.join(spiel, 'LIVE'), { recursive: true });
  fs.writeFileSync(path.join(spiel, 'LIVE', 'Game.log'), '<2026-12-29T20:00:01.000Z> [Notice] <AttachmentReceived> Player[Ich] Attachment[klwe_pistol_energy_01_7001, klwe_pistol_energy_01, 7001] Status[persistent] Port[wep_sidearm] Elapsed[0.5]\r\n');

  try {
    // Zugangsdaten und Einstellungen, wie 5.14.4 sie abgelegt hat
    const bestandKonfig = { netzmodus: true, schluessel: ALT.schluessel, passphrase: ALT.passphrase, sc_ordner: spiel, oeffnen: 'nein', monitor: 'auto', aktionen: false, gamelog: true, spiel_host: '127.0.0.1', spiel_port: 2942,
      browser: '', vollbild: true, browser_optionen: [], sprache: 'auto', discord: true, discord_id: '123456789012345678', discord_geheim: ALT.geheim, discord_teilen: false, update_suche: false, messprotokoll: false };
    const bestandToken = { id: '123456789012345678', access_token: 'zugang-' + ALT.geheim, refresh_token: 'neu-' + ALT.geheim, ablauf: new Date(Date.now() + 5 * 86400000).toISOString(), teilen: false };
    let alt = null, altStart = 0;

    // ---------------------------------------------------------------- 4 (Beginn) Bestand aus 5.14.4 starten: Die Frist von 40 Sekunden läuft nebenher
    if (TEILE.has('bestand')) {
      console.log('Starte den Bestand aus 5.14.4 …');
      alt = await starte(arg.programm, PORT0 + 1, { konfig: bestandKonfig, token: bestandToken });
      altStart = Date.now();
      const roh0 = fs.readFileSync(alt.datei('sc-cockpit.json'), 'utf8');
      pruefe(alt.info.einrichtung === 'bestand', 'Bestand: Die Auskunft nennt „' + alt.info.einrichtung + '“ statt „bestand“');
      pruefe(alt.info.schutz && alt.info.schutz.stand === 'frist', 'Bestand: Gleich nach dem Start steht der Schutz auf „' + (alt.info.schutz && alt.info.schutz.stand) + '“ statt „frist“');
      pruefe(roh0.includes(ALT.schluessel) && roh0.includes(ALT.passphrase) && roh0.includes(ALT.geheim), 'Bestand: In der Frist stehen die Zugangsdaten nicht mehr im Klartext in der Datei (ein zurückgenommenes Update fände sie nicht)');
      pruefe(fs.readFileSync(alt.datei('discord-token.json'), 'utf8').includes(bestandToken.refresh_token), 'Bestand: In der Frist steht die Discord-Anmeldung nicht mehr im Klartext in der Datei');
      pruefe(alt.info.netz === true && alt.info.aktionen === false && alt.info.gamelog === true && alt.info.update && alt.info.update.auto === false, 'Bestand: Einstellungen haben sich beim Start geändert: ' + JSON.stringify({ netz: alt.info.netz, aktionen: alt.info.aktionen, gamelog: alt.info.gamelog }));
      pruefe(alt.info.passphrase === 'eingabe', 'Bestand: Das Programm kennt die gespeicherte Passphrase nicht mehr (Quelle: ' + alt.info.passphrase + ')');
      if (HEIMNETZ) {
        // wie ein Tablet im Heimnetz: Der bisherige Schlüssel gilt weiter, die Einrichtung gibt es dort nicht
        pruefe((alt.info.adressen || []).length > 0 && alt.info.adressen.every(a => a.endsWith('?k=' + ALT.schluessel)), 'Bestand: Die Adressen für das Tablet tragen nicht den bisherigen Schlüssel');
        pruefe((await vonAussen(alt, '/')).code === 403, 'Bestand: Ohne Schlüssel kommt ein Gerät aus dem Heimnetz herein');
        pruefe(await kommtRein(alt, 'f'.repeat(24)) === null, 'Bestand: Ein falscher Schlüssel kommt herein');
        const keks = await kommtRein(alt, ALT.schluessel);
        pruefe(keks !== null, 'Bestand: Das Tablet kommt mit dem bisherigen Schlüssel nicht mehr herein');
        if (keks) {
          const start = await vonAussen(alt, '/', { cookie: keks });
          pruefe(start.code === 200 && !start.text.includes('class="schritt"') && start.text.includes('id="wahl"'), 'Bestand: Das Tablet sieht statt der Auswahl der Ansicht etwas anderes (Code ' + start.code + '), solange am PC die Einrichtung offen ist');
          pruefe((await vonAussen(alt, '/einrichtung', { cookie: keks })).code === 404, 'Bestand: Das Tablet erreicht die Einrichtung');
          const ti = await vonAussen(alt, '/api/info', { cookie: keks }); let tj = {}; try { tj = JSON.parse(ti.text); } catch (e) { /* bleibt leer */ }
          pruefe(ti.code === 200 && tj.lokal === false && !('einrichtung' in tj) && !('schutz' in tj) && !('gamelog' in tj) && !('adressen' in tj) && !('passphrase' in tj), 'Bestand: Die Auskunft an das Tablet nennt Dinge, die nur den PC angehen: ' + Object.keys(tj).join(' '));
          pruefe((await vonAussen(alt, '/api/einstellungen', { cookie: keks, body: { eingerichtet: true } })).code === 403 && (await info(alt)).einrichtung === 'bestand', 'Bestand: Das Tablet kann die Einrichtung abschließen');
          pruefe((await vonAussen(alt, '/api/einstellungen', { cookie: keks, body: { gamelog: false } })).code === 403 && (await info(alt)).gamelog === true, 'Bestand: Das Tablet kann den Schalter für die Game.log umlegen');
        }
      } else console.log('  Hinweis: Dieser Rechner hat keine Adresse aus einem Heimnetz. Der Zugriff wie von einem Tablet ist nicht geprüft.');

      // ---------------------------------------------------------------- 5a (mit --vorher) Update bricht in der Frist ab: Die alte Version läuft mit ihren Zugangsdaten weiter
      if (arg.vorher) {
        console.log('Zurückgenommenes Update …');
        const ab = await starte(arg.programm, PORT0 + 2, { konfig: bestandKonfig, token: bestandToken });
        await warte(3000); // das neue Programm hat gespeichert, die Frist läuft noch
        await beende(ab);
        const z = await starte(arg.vorher, PORT0 + 2, { ordner: ab.ordner });
        pruefe(/^5\.14\./.test(z.info.v || ''), '--vorher ist keine 5.14: ' + z.info.v);
        pruefe(z.info.netz === true && z.info.passphrase === 'eingabe', 'Zurückgenommenes Update: Die alte Version hat Netzmodus oder Passphrase verloren (' + z.info.netz + ', ' + z.info.passphrase + ')');
        if (HEIMNETZ) pruefe(await kommtRein(z, ALT.schluessel) !== null, 'Zurückgenommenes Update: Das Tablet kommt bei der alten Version mit dem bisherigen Schlüssel nicht mehr herein');
        const k = lies(z, 'sc-cockpit.json');
        pruefe(k && k.schluessel === ALT.schluessel && k.passphrase === ALT.passphrase && k.discord_geheim === ALT.geheim, 'Zurückgenommenes Update: Die alte Version findet ihre Zugangsdaten nicht mehr in der Datei');
        const tk = lies(z, 'discord-token.json');
        pruefe(tk && tk.refresh_token === bestandToken.refresh_token, 'Zurückgenommenes Update: Die Discord-Anmeldung ist für die alte Version verloren');
        await beende(z);
      }
    }

    // ---------------------------------------------------------------- 1 Neue Installation
    const frisch = ['neu', 'optionen', 'verbinden'].some(t => TEILE.has(t)) ? await starte(arg.programm, PORT0, { spiel }) : null;
    if (TEILE.has('neu')) {
      console.log('Neue Installation …');
      const f0 = frisch.info;
      pruefe(f0.einrichtung === 'neu' && f0.gamelog === false && f0.netz === false && f0.aktionen === true && f0.uex === true && f0.update && f0.update.auto === true,
        'Neue Installation: Stand ab Werk ist ' + JSON.stringify({ e: f0.einrichtung, gamelog: f0.gamelog, netz: f0.netz, aktionen: f0.aktionen, uex: f0.uex, upd: f0.update && f0.update.auto }));
      pruefe(f0.schutz && ['geschuetzt', 'offen'].includes(f0.schutz.stand) && (f0.schutz.unlesbar || []).length === 0, 'Neue Installation: Schutz ' + JSON.stringify(f0.schutz));
      const k0 = lies(frisch, 'sc-cockpit.json');
      pruefe(k0 && k0.gamelog === false && k0.netzmodus === false && k0.eingerichtet === 0, 'Neue Installation: Datei ' + JSON.stringify(k0 && { gamelog: k0.gamelog, netzmodus: k0.netzmodus, eingerichtet: k0.eingerichtet }));
      if (HEIMNETZ) pruefe((await vonAussen(frisch, '/')).code === 0, 'Neue Installation: Das Programm ist ab Werk aus dem Heimnetz erreichbar');

      for (const sp of ['de', 'en']) {
        const { k, p } = await neu(sp), W = WORT[sp];
        await p.goto(frisch.basis + '/'); await p.waitForSelector('.schritt:not([hidden])');
        await p.waitForFunction(() => document.querySelector('#schutz').textContent !== '');
        pruefe(await text(p, 'h1') === W.kopf && await p.title() === W.kopf + ' – SC Cockpit', sp + ': Kopf „' + await text(p, 'h1') + '“, Titel „' + await p.title() + '“');
        pruefe(await p.evaluate(() => document.documentElement.lang) === sp, sp + ': Die Seite nennt ihre Sprache nicht');
        pruefe(!await sichtbar(p, '#zu') && !await sichtbar(p, '#bestand'), sp + ': Beim ersten Mal gibt es „Schließen“ oder den Hinweis für Bestandsnutzer');
        // alle sieben Schritte: Überschrift, Zähler, Knopf, Fokus auf der Überschrift, kein Rollen zur Seite
        for (let i = 0; i < 7; i++) {
          pruefe(await text(p, '.schritt:not([hidden]) h2') === TITEL[sp][i], sp + ', Schritt ' + (i + 1) + ': Überschrift „' + await text(p, '.schritt:not([hidden]) h2') + '“');
          pruefe(await text(p, '#stand') === W.schritt(i + 1), sp + ', Schritt ' + (i + 1) + ': Zähler „' + await text(p, '#stand') + '“');
          pruefe(await text(p, '#weiter') === (i === 0 ? W.los : i === 6 ? W.fertig : W.weiter), sp + ', Schritt ' + (i + 1) + ': Knopf „' + await text(p, '#weiter') + '“');
          pruefe(await sichtbar(p, '#zurueck') === (i > 0), sp + ', Schritt ' + (i + 1) + ': „Zurück“ ' + (i > 0 ? 'fehlt' : 'steht da'));
          if (i > 0) pruefe(await p.evaluate(() => document.activeElement === document.querySelector('.schritt:not([hidden]) h2')), sp + ', Schritt ' + (i + 1) + ': Der Fokus steht nicht auf der Überschrift');
          pruefe(await p.evaluate(() => document.querySelectorAll('#punkte li.ist').length === 1 && document.querySelectorAll('#punkte li.war').length) === i, sp + ', Schritt ' + (i + 1) + ': Die Leiste der Schritte stimmt nicht');
          if (sp === 'en') { const t = await p.evaluate(() => document.querySelector('main').innerText); const m = t.match(NUR_DEUTSCH); pruefe(!m, 'en, Schritt ' + (i + 1) + ': deutscher Text „' + (m && t.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, ' ')) + '“'); }
          for (const [w, h] of [[1600, 900], [1920, 1080], [1280, 720], [1080, 1920], [768, 1024], [390, 844]]) {
            await p.setViewportSize({ width: w, height: h });
            const m = await p.evaluate(() => ({ breit: document.documentElement.scrollWidth, fenster: innerWidth, raus: [...document.querySelectorAll('main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).length }));
            pruefe(m.breit <= m.fenster && m.raus === 0, sp + ', Schritt ' + (i + 1) + ', ' + w + ' × ' + h + ': Die Seite ist breiter als das Fenster (' + m.breit + ' > ' + m.fenster + ', ' + m.raus + ' Teile ragen hinaus)');
            if (i === 3 && (h > w || w === 1600)) await bild(p, 'einrichtung-netz-' + sp + '-' + w + 'x' + h);
          }
          await p.setViewportSize({ width: 1600, height: 900 });
          if (sp === 'de' || i === 2) await bild(p, 'einrichtung-' + sp + '-' + (i + 1));
          if (i < 6) await p.click('#weiter');
        }
        // Übersicht am Ende: fünf Schalter mit ihrem Stand, „Ändern“ springt zum Schritt
        const liste = await p.$$eval('#liste li', l => l.map(x => [x.querySelector('.name').textContent, x.querySelector('.wert').textContent]));
        pruefe(liste.length === 5 && liste.map(x => x[1]).join() === [W.an, W.aus, W.aus, W.an, W.an].join(), sp + ': Übersicht ' + JSON.stringify(liste));
        pruefe((await text(p, '#schutz') || '').length > 40, sp + ': Der Satz zu den Zugangsdaten fehlt');
        await p.click('#liste li:nth-child(2) [data-zu]');
        pruefe(await text(p, '.schritt:not([hidden]) h2') === TITEL[sp][2], sp + ': „Ändern“ bei der Game.log führt zu „' + await text(p, '.schritt:not([hidden]) h2') + '“');
        pruefe(await sichtbar(p, '#updneu') === false, sp + ': Hinweis des Update-Schritts steht im falschen Schritt');

        // Schalter Game.log: aus, an, aus. Das Programm folgt sofort.
        const gl = 'input[data-w="gamelog"]';
        pruefe(await p.isChecked(gl) === false, sp + ': Game.log steht in der Einrichtung nicht auf aus');
        await p.click(gl); pruefe((await info(frisch, j => j.gamelog === true)).gamelog === true && await p.isChecked(gl), sp + ': Game.log ließ sich nicht einschalten');
        await p.click(gl); pruefe((await info(frisch, j => j.gamelog === false)).gamelog === false && !await p.isChecked(gl), sp + ': Game.log ließ sich nicht ausschalten');
        // Tasten für Spielaktionen
        await p.click('#zurueck');
        const ak = 'input[data-w="aktionen"]';
        pruefe(await p.isChecked(ak) === true, sp + ': Tasten stehen in der Einrichtung nicht auf an');
        await p.click(ak); pruefe((await info(frisch, j => j.aktionen === false)).aktionen === false, sp + ': Tasten ließen sich nicht ausschalten');
        await p.click(ak); pruefe((await info(frisch, j => j.aktionen === true)).aktionen === true, sp + ': Tasten ließen sich nicht einschalten');
        // Netzmodus: Die Warnung steht im Schritt, eingeschaltet wird nur mit Bestätigung
        await p.click('#weiter'); await p.click('#weiter');
        const nz = 'input[data-w="netz"]';
        pruefe(await text(p, '#netzwarn') === WARN[sp], sp + ': Die Warnung im Schritt Netzmodus hat nicht den festgelegten Wortlaut: ' + await text(p, '#netzwarn'));
        pruefe(await p.isChecked(nz) === false && !await sichtbar(p, '#netzfrage'), sp + ': Netzmodus steht nicht auf aus, oder die Frage steht schon da');
        await p.click(nz);
        pruefe(await sichtbar(p, '#netzfrage') && !await p.isChecked(nz) && (await info(frisch)).netz === false, sp + ': Ein Tipp auf den Schalter hat den Netzmodus ohne Bestätigung eingeschaltet');
        pruefe(await text(p, '#netzja') === W.ja && await text(p, '#netznein') === W.nein && await p.evaluate(() => document.activeElement.id) === 'netzja', sp + ': Knöpfe der Bestätigung „' + await text(p, '#netzja') + '“ / „' + await text(p, '#netznein') + '“');
        await bild(p, 'einrichtung-netz-frage-' + sp);
        await p.click('#netznein');
        pruefe(!await sichtbar(p, '#netzfrage') && !await p.isChecked(nz) && (await info(frisch)).netz === false, sp + ': „Nicht einschalten“ hat eingeschaltet oder die Frage stehen lassen');
        await p.click(nz); await p.click('#weiter'); await p.click('#zurueck');
        pruefe(!await sichtbar(p, '#netzfrage') && (await info(frisch)).netz === false, sp + ': Nach dem Blättern steht die Frage noch da');
        await p.click(nz); await p.click('#netzja');
        pruefe((await info(frisch, j => j.netz === true)).netz === true, sp + ': „Verstanden, einschalten“ hat nicht eingeschaltet');
        await p.waitForFunction(q => document.querySelector(q).checked, nz);
        pruefe(!await sichtbar(p, '#netzfrage') && await sichtbar(p, '#netzan'), sp + ': Nach dem Einschalten steht die Frage noch da, oder der Hinweis auf „Tablet verbinden“ fehlt');
        await bild(p, 'einrichtung-netz-an-' + sp);
        await warte(500); // das Programm öffnet seinen Zugang neu
        if (HEIMNETZ) { // eingeschaltet: Aus dem Heimnetz kommt nur herein, wer den frisch erzeugten Schlüssel hat
          const ad = (await info(frisch, j => (j.adressen || []).length > 0)).adressen || [], key = ad.length ? ad[0].split('?k=')[1] || '' : '';
          let ohne = 0; for (let i = 0; i < 30 && (ohne = (await vonAussen(frisch, '/')).code) === 0; i++) await warte(100);
          pruefe(/^[0-9a-f]{16,}$/.test(key) && ohne === 403 && await kommtRein(frisch, key) !== null, sp + ': Nach dem Einschalten kommt ein Gerät mit dem Schlüssel nicht herein oder ohne ihn doch (ohne Schlüssel: ' + ohne + ', Schlüssel mit ' + key.length + ' Zeichen)');
        }
        await p.click(nz);
        pruefe((await info(frisch, j => j.netz === false)).netz === false && !await sichtbar(p, '#netzfrage'), sp + ': Ausschalten ging nicht ohne Frage');
        await p.waitForFunction(q => !document.querySelector(q).checked, nz); await warte(400);
        // Preise von UEX und Suche nach Updates
        await p.click('#weiter');
        const ux = 'input[data-w="uex"]';
        pruefe(await p.isChecked(ux) === true, sp + ': Preise von UEX stehen nicht auf an');
        await p.click(ux); pruefe((await info(frisch, j => j.uex === false)).uex === false, sp + ': Preise von UEX ließen sich nicht ausschalten');
        await p.click(ux); pruefe((await info(frisch, j => j.uex === true)).uex === true, sp + ': Preise von UEX ließen sich nicht einschalten');
        await p.click('#weiter');
        const up = 'input[data-w="update"]';
        pruefe(await sichtbar(p, '#updneu'), sp + ': Der Hinweis fehlt, dass eine neue Installation erst nach der Einrichtung sucht');
        if (await p.isEnabled(up)) {
          pruefe(await p.isChecked(up) === true, sp + ': Suche nach Updates steht nicht auf an');
          await p.click(up); pruefe((await info(frisch, j => j.update && j.update.auto === false)).update.auto === false, sp + ': Suche nach Updates ließ sich nicht ausschalten');
          await p.click(up); pruefe((await info(frisch, j => j.update && j.update.auto === true)).update.auto === true, sp + ': Suche nach Updates ließ sich nicht einschalten');
        } else pruefe(await sichtbar(p, '#updweg'), sp + ': Updates gibt es hier nicht, und der Hinweis dazu fehlt');
        // Verweise: Lizenztext aus dem Programm, Anleitung in der Sprache der Seite
        const verweise = await p.$$eval('.mehr a', l => l.map(a => a.href));
        pruefe(verweise.length >= 16 && verweise.every(h => /^https:\/\/(github\.com\/thedeadflint-cpu\/sc-cockpit\/|robertsspaceindustries\.com\/en\/tos$|uexcorp\.space\/?$|support-dev\.discord\.com\/)/.test(h) || h === frisch.basis + '/lizenz-cig.txt'), sp + ': unerwartete Verweise ' + JSON.stringify(verweise));
        pruefe(verweise.filter(h => h.includes('/blob/main/')).every(h => h.includes(sp === 'en' ? '/README.md' : '/LIESMICH.md')), sp + ': Die Verweise in die Anleitung führen in die falsche Sprache');
        const liz = await p.evaluate(() => fetch('/lizenz-cig.txt').then(r => r.text()));
        pruefe(liz.includes('Star Citizen Developer Terms and Licence'), sp + ': /lizenz-cig.txt liefert nicht die Bedingungen von RSI');
        await k.close();
      }
      // Noch nicht abgeschlossen: Die Einrichtung kommt wieder. Feste Adressen bleiben frei.
      {
        const { k, p } = await neu('de');
        await p.goto(frisch.basis + '/'); await p.waitForSelector('.schritt:not([hidden])');
        pruefe(await text(p, 'h1') === 'Einrichtung', 'Vor dem Abschluss zeigt die Startadresse nicht wieder die Einrichtung');
        pruefe(lies(frisch, 'sc-cockpit.json').eingerichtet === 0, 'Vor „Fertig“ gilt die Einrichtung schon als abgeschlossen');
        // Sprache umstellen und zurück
        await Promise.all([p.waitForNavigation(), p.click('#sprache')]); await p.waitForSelector('.schritt:not([hidden])');
        pruefe(await text(p, 'h1') === 'Setup' && await text(p, '#sprache') === 'Deutsch', 'Der Knopf „English“ stellt die Einrichtung nicht auf Englisch');
        await Promise.all([p.waitForNavigation(), p.click('#sprache')]); await p.waitForSelector('.schritt:not([hidden])');
        pruefe(await text(p, 'h1') === 'Einrichtung', 'Der Knopf „Deutsch“ stellt nicht zurück');
        await p.evaluate(() => fetch('/api/sprache', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ s: 'auto' }) }));
        // abschließen
        for (let i = 0; i < 6; i++) await p.click('#weiter');
        await Promise.all([p.waitForURL(u => u.pathname === '/' && u.search === '', { timeout: 15000 }).catch(() => {}), p.click('#weiter')]);
        pruefe(await p.waitForSelector('#wahl .karte', { timeout: 15000 }).then(() => true, () => false) && await p.$('.schritt') === null, '„Fertig“ führt nicht zur Auswahl der Ansicht, sondern nach ' + p.url());
        const j = await info(frisch);
        pruefe(j.einrichtung === 'fertig' && lies(frisch, 'sc-cockpit.json').eingerichtet === 1, 'Nach „Fertig“: Auskunft „' + j.einrichtung + '“, Datei ' + lies(frisch, 'sc-cockpit.json').eingerichtet);
        pruefe(j.gamelog === false && j.netz === false && j.aktionen === true && j.uex === true, 'Nach „Fertig“ stehen die Schalter anders als gewählt: ' + JSON.stringify({ gamelog: j.gamelog, netz: j.netz, aktionen: j.aktionen, uex: j.uex }));
        await p.goto(frisch.basis + '/'); await p.waitForSelector('#wahl .karte');
        pruefe(await p.$('.schritt') === null, 'Nach dem Abschluss zeigt die Startadresse noch die Einrichtung');
        await k.close();
      }
    } else if (frisch) { // ohne diesen Teil: die Einrichtung über die Schnittstelle abschließen, damit die Ansichten ohne sie öffnen
      await fetch(frisch.basis + '/api/einstellungen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eingerichtet: true }) });
    }

    // ---------------------------------------------------------------- 2 Optionen in allen drei Ansichten
    if (TEILE.has('optionen')) console.log('Optionen in den drei Ansichten …');
    const NETZ = '#optBody .orow[data-o="prog"][data-id="netz"]', GLOG = '#optBody .orow[data-o="prog"][data-id="gamelog"]';
    const an = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); return e ? e.classList.contains('on') && e.getAttribute('aria-checked') === 'true' : null; }, sel);
    const klick = async (p, sel) => { try { await p.click(sel, { timeout: 4000 }); } catch (e) { await p.evaluate(sel => document.querySelector(sel).click(), sel); } };
    const OEFFNE = { klassik: p => klick(p, '#optBtn'), leitstand: p => klick(p, '#lsMenu'), typ79c: async p => { await p.waitForFunction(() => window.TYP79 && window.TYP79.bereit === true, null, { timeout: 60000 }); await p.keyboard.press('m'); } };
    if (TEILE.has('optionen')) for (const sp of ['de', 'en']) for (const look of ['klassik', 'leitstand', 'typ79c']) {
      const wo = sp + ', ' + look, W = WORT[sp];
      const { k, p } = await neu(sp);
      await p.goto(frisch.basis + '/' + look);
      await OEFFNE[look](p); await p.waitForSelector('#opt.show ' + NETZ, { timeout: 30000 });
      // Netzmodus: Tipp zeigt die Warnung, der Schalter bleibt aus
      pruefe(await an(p, NETZ) === false && await p.$('#optNetzWarn') === null, wo + ': Netzmodus steht nicht auf aus, oder die Warnung steht schon da');
      await klick(p, NETZ);
      const warnDa = await p.waitForSelector('#optNetzWarn', { timeout: 8000 }).then(() => true, () => false);
      if (!pruefe(warnDa, wo + ': Ein Tipp auf den Schalter „Netzmodus“ zeigt keine Warnung (Netzmodus danach: ' + (await info(frisch)).netz + ')')) {
        // ohne Warnung ist der Rest dieser Ansicht nicht prüfbar: Netzmodus zurückstellen und weiter zur nächsten
        await fetch(frisch.basis + '/api/einstellungen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ netz: false }) }).catch(() => {});
        await warte(800); await k.close(); continue;
      }
      pruefe(await text(p, '#optNetzWarn') === WARN[sp], wo + ': Die Warnung in den Optionen hat nicht den festgelegten Wortlaut: ' + await text(p, '#optNetzWarn'));
      pruefe(await p.getAttribute('#optNetzWarn', 'role') === 'alert', wo + ': Vorleseprogramme erfahren von der Warnung nichts');
      pruefe(await an(p, NETZ) === false && (await info(frisch)).netz === false, wo + ': Ein Tipp auf den Schalter hat ohne Bestätigung eingeschaltet');
      pruefe(await text(p, '#optBody [data-o="netzja"]') === W.ja && await text(p, '#optBody [data-o="netznein"]') === W.nein, wo + ': Knöpfe der Bestätigung „' + await text(p, '#optBody [data-o="netzja"]') + '“ / „' + await text(p, '#optBody [data-o="netznein"]') + '“');
      const m = await p.evaluate(() => { const w = document.querySelector('#optNetzWarn').getBoundingClientRect(), o = document.querySelector('#optBody').getBoundingClientRect(); return w.width > 100 && w.left >= o.left - 1 && w.right <= o.right + 1 && document.querySelector('#optBody').scrollWidth <= document.querySelector('#optBody').clientWidth + 1; });
      pruefe(m, wo + ': Die Warnung passt nicht in die Leiste der Optionen');
      if (arg.bilder && sp === 'de') { // fürs Bild das Ende des Startbilds abwarten: Es liegt in Klassik und Leitstand über allem
        await p.waitForFunction(() => !document.getElementById('boot') || document.body.classList.contains('booted') || document.body.classList.contains('lowmotion'), null, { timeout: 8000 }).catch(() => {}); await warte(700);
        await p.evaluate(() => document.querySelector('#optNetzWarn').scrollIntoView({ block: 'center' })); await p.screenshot({ path: path.join(arg.bilder, 'optionen-warnung-' + look + '.png') });
      }
      await klick(p, '#optBody [data-o="netznein"]'); await p.waitForFunction(() => !document.querySelector('#optNetzWarn'));
      pruefe(await an(p, NETZ) === false && (await info(frisch)).netz === false, wo + ': „Nicht einschalten“ hat eingeschaltet');
      // schließen und wieder öffnen: Die Frage ist weg
      await klick(p, NETZ); await p.waitForSelector('#optNetzWarn'); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('#opt.show'));
      await OEFFNE[look](p); await p.waitForSelector('#opt.show ' + NETZ);
      pruefe(await p.$('#optNetzWarn') === null && (await info(frisch)).netz === false, wo + ': Nach dem Schließen der Optionen steht die Frage noch da');
      // bestätigen
      await klick(p, NETZ); await p.waitForSelector('#optNetzWarn'); await klick(p, '#optBody [data-o="netzja"]');
      pruefe((await info(frisch, j => j.netz === true)).netz === true, wo + ': „Verstanden, einschalten“ hat nicht eingeschaltet');
      await p.waitForFunction(sel => { const e = document.querySelector(sel); return e && e.classList.contains('on'); }, NETZ, { timeout: 15000 }).catch(() => {});
      pruefe(await an(p, NETZ) === true && await p.$('#optNetzWarn') === null, wo + ': Nach dem Einschalten steht der Schalter nicht auf an, oder die Warnung steht noch da');
      await warte(500); // das Programm öffnet seinen Zugang neu
      await klick(p, NETZ);
      pruefe((await info(frisch, j => j.netz === false)).netz === false, wo + ': Ausschalten ging nicht');
      await p.waitForFunction(sel => { const e = document.querySelector(sel); return e && !e.classList.contains('on'); }, NETZ, { timeout: 15000 }).catch(() => {});
      pruefe(await an(p, NETZ) === false && await p.$('#optNetzWarn') === null, wo + ': Ausschalten hat eine Frage gestellt oder den Schalter stehen lassen');
      await warte(500);

      // Game.log: ab Werk aus, die Ansicht sagt „ausgeschaltet“; eingeschaltet liest das Programm sofort
      pruefe(await an(p, GLOG) === false, wo + ': Game.log steht in den Optionen nicht auf aus');
      // Klassik und Leitstand: die beiden Hinweise unter „Zu Fuß“. Typ-79-C: der Satz, den das Blatt „Zu Fuß“ statt der Ausrüstung zeigt.
      // Hier läuft kein Spiel, und ohne Daten des Spiels zeichnen Klassik und Leitstand nichts. Darum ruft die Probe die beiden
      // Zeichenfunktionen der Seite selbst auf. Den Stand der Game.log hat die Seite über den Datenstrom vom Programm bekommen.
      const glText = async () => look === 'typ79c'
        ? p.evaluate(async v => { const m = await import('/v2/' + v + '/blatt/blaetter.js'); return [window.TYP79.W.glog && window.TYP79.W.glog.aus === true, m.ohneLog()]; }, frisch.info.v)
        : p.evaluate(() => { let panne = ''; try { renderChar({}); renderSlots(); } catch (e) { panne = 'Zeichnen scheitert: ' + e; }
          return [GL.aus === true, panne || document.getElementById('injNote').textContent, panne || (document.querySelector('#slots .srcNote') || {}).textContent || '']; });
      // wartet, bis die Ansicht den Stand der Game.log vom Programm bekommen hat
      const glWarte = aus => p.waitForFunction(([l, aus]) => l === 'typ79c' ? !!window.TYP79.W.glog && !!window.TYP79.W.glog.aus === aus : typeof GL === 'object' && !!GL.aus === aus, [look, aus], { timeout: 15000 }).catch(() => {});
      await glWarte(true);
      let g = await glText();
      const AUSW = sp === 'en' ? /switched off/i : /ausgeschaltet/i;
      pruefe(g[0] === true && g.slice(1).every(t => AUSW.test(t)), wo + ': Die Ansicht sagt bei ausgeschalteter Game.log nicht „ausgeschaltet“: ' + JSON.stringify(g));
      if (sp === 'en') pruefe(!g.slice(1).some(t => NUR_DEUTSCH.test(t)), wo + ': deutscher Text zur Game.log: ' + JSON.stringify(g.slice(1)));
      await klick(p, GLOG);
      pruefe((await info(frisch, j => j.gamelog === true)).gamelog === true, wo + ': Game.log ließ sich in den Optionen nicht einschalten');
      await glWarte(false);
      g = await glText();
      pruefe(g[0] === false && !g.slice(1).some(t => AUSW.test(t)), wo + ': Nach dem Einschalten sagt die Ansicht noch „ausgeschaltet“: ' + JSON.stringify(g));
      // eingeschaltet liest das Programm die gestellte Game.log sofort: Die Ansicht erfährt „gelesen“
      const gelesen = await p.waitForFunction(l => l === 'typ79c' ? !!(window.TYP79.W.glog && window.TYP79.W.glog.ok) : GL.ok === true, look, { timeout: 15000 }).then(() => true, () => false);
      pruefe(gelesen, wo + ': Nach dem Einschalten liest das Programm die Game.log nicht');
      pruefe(await an(p, GLOG) === true, wo + ': Der Schalter Game.log steht nach dem Einschalten nicht auf an');
      await klick(p, GLOG);
      pruefe((await info(frisch, j => j.gamelog === false)).gamelog === false, wo + ': Game.log ließ sich in den Optionen nicht ausschalten');
      await glWarte(true);
      g = await glText();
      pruefe(g[0] === true && g.slice(1).every(t => AUSW.test(t)), wo + ': Nach dem Ausschalten sagt die Ansicht nicht „ausgeschaltet“: ' + JSON.stringify(g));

      // Zugangsdaten und Einrichtung
      const st = await text(p, '#optSchutz');
      pruefe(st && st.length > 40 && (sp === 'en' ? /encrypted|plain text/.test(st) && !NUR_DEUTSCH.test(st) : /verschlüsselt|Klartext/.test(st)), wo + ': Zeile zu den Zugangsdaten: ' + st);
      if (sp === 'en') { const t = await p.evaluate(() => document.querySelector('#optBody').innerText); const mm = t.match(NUR_DEUTSCH); pruefe(!mm, wo + ': deutscher Text in den Optionen „' + (mm && t.slice(Math.max(0, mm.index - 30), mm.index + 40).replace(/\s+/g, ' ')) + '“'); }
      if (arg.bilder && sp === 'de') { await p.evaluate(() => document.querySelector('#optSchutz').scrollIntoView({ block: 'center' })); await p.screenshot({ path: path.join(arg.bilder, 'optionen-programm-' + look + '.png') }); }
      await Promise.all([p.waitForURL(u => u.pathname === '/einrichtung'), klick(p, '#optBody [data-o="einr"]')]);
      await p.waitForSelector('.schritt:not([hidden])'); await p.waitForFunction(() => !document.querySelector('#zu').hidden);
      pruefe(await text(p, 'h1') === W.kopf && await sichtbar(p, '#zu') && !await sichtbar(p, '#bestand') && !await sichtbar(p, '#updneu'), wo + ': „Einrichtung öffnen“ zeigt nicht die Einrichtung mit „Schließen“');
      await Promise.all([p.waitForURL(u => u.pathname === '/' && u.search === '?ansicht', { timeout: 15000 }).catch(() => {}), p.click('#zu')]);
      pruefe(new URL(p.url()).search === '?ansicht' && await p.$('.schritt') === null && await p.$('#wahl') === null, wo + ': „Schließen“ führt nicht zurück in die Ansicht, sondern nach ' + p.url());
      pruefe((await info(frisch)).einrichtung === 'fertig', wo + ': Das erneute Öffnen hat den Abschluss der Einrichtung zurückgenommen');
      await k.close();
    }

    // ---------------------------------------------------------------- 3 Seite „Tablet verbinden“
    if (TEILE.has('verbinden')) console.log('Seite „Tablet verbinden“ …');
    if (TEILE.has('verbinden')) for (const sp of ['de', 'en']) {
      const { k, p } = await neu(sp), W = WORT[sp];
      await p.goto(frisch.basis + '/verbinden');
      pruefe(await sichtbar(p, '#an') && !await sichtbar(p, '#warn'), sp + ', Tablet verbinden: Die Warnung steht schon da, oder der Knopf fehlt');
      await p.click('#an');
      pruefe(await sichtbar(p, '#warn') && (await text(p, '#warn') || '').includes(WARN[sp]) && await p.isDisabled('#an') && (await info(frisch)).netz === false, sp + ', Tablet verbinden: Der Knopf zeigt die Warnung nicht, oder er hat schon eingeschaltet');
      pruefe(await text(p, '#ja') === W.ja && await text(p, '#nein') === W.nein, sp + ', Tablet verbinden: Knöpfe „' + await text(p, '#ja') + '“ / „' + await text(p, '#nein') + '“');
      if (sp === 'en') { const t = await p.evaluate(() => document.body.innerText); const mm = t.match(NUR_DEUTSCH); pruefe(!mm, 'en, Tablet verbinden: deutscher Text „' + (mm && t.slice(Math.max(0, mm.index - 30), mm.index + 40)) + '“'); }
      await bild(p, 'verbinden-warnung-' + sp);
      await p.click('#nein');
      pruefe(!await sichtbar(p, '#warn') && await p.isEnabled('#an') && (await info(frisch)).netz === false, sp + ', Tablet verbinden: „Nicht einschalten“ hat eingeschaltet oder die Warnung stehen lassen');
      // aus dem Menü am Symbol: Die Warnung steht gleich da
      await p.goto(frisch.basis + '/verbinden?frage=1');
      pruefe(await sichtbar(p, '#warn') && await p.isDisabled('#an') && (await info(frisch)).netz === false, sp + ', Tablet verbinden mit ?frage=1: Die Warnung steht nicht gleich da');
      await Promise.all([p.waitForURL(u => u.pathname === '/verbinden' && u.search === '', { timeout: 15000 }), p.click('#ja')]);
      pruefe((await info(frisch, j => j.netz === true)).netz === true, sp + ', Tablet verbinden: „Verstanden, einschalten“ hat nicht eingeschaltet');
      await p.waitForSelector('#aus', { timeout: 15000 });
      pruefe(await p.$('#warn') === null && await p.$('#an') === null, sp + ', Tablet verbinden: Eingeschaltet steht die Warnung noch da');
      await Promise.all([p.waitForNavigation({ timeout: 15000 }), p.click('#aus')]);
      pruefe((await info(frisch, j => j.netz === false)).netz === false, sp + ', Tablet verbinden: Ausschalten ging nicht');
      await p.waitForSelector('#an'); await warte(400);
      await k.close();
    }
    // Die neue Installation hat keine Zugangsdaten im Klartext hinterlassen. Der Schlüssel, der beim Einschalten entstand, steht verschlüsselt da.
    if (frisch) {
      const k = lies(frisch, 'sc-cockpit.json'), s = (await info(frisch)).schutz;
      if (s.stand === 'geschuetzt') pruefe(k.schluessel === '' && k.passphrase === '' && k.geschuetzt && /^(dpapi|geraet):/.test(k.geschuetzt.schluessel || ''), 'Neue Installation: Der Netzschlüssel steht nicht verschlüsselt in der Datei');
      else pruefe(s.stand === 'offen', 'Neue Installation: Schutz steht auf ' + s.stand);
    }
    await beende(frisch);

    // ---------------------------------------------------------------- 4 Umstieg von 5.14.4: Einrichtung mit den bisherigen Einstellungen
    if (TEILE.has('bestand')) console.log('Umstieg von 5.14.4 …');
    if (TEILE.has('bestand')) {
      const { k, p } = await neu('de');
      await p.goto(alt.basis + '/'); await p.waitForSelector('.schritt:not([hidden])');
      await p.waitForFunction(() => !document.querySelector('#bestand').hidden);
      pruefe(await sichtbar(p, '#bestand') && !await sichtbar(p, '#zu'), 'Bestand: Der Hinweis „Du nutzt SC Cockpit schon“ fehlt');
      await bild(p, 'einrichtung-bestand');
      const stand = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('input[data-w]')].map(e => [e.dataset.w, e.checked])));
      pruefe(stand.aktionen === false && stand.gamelog === true && stand.netz === true && stand.update === false, 'Bestand: Die Schalter zeigen nicht die bisherigen Einstellungen: ' + JSON.stringify(stand));
      for (let i = 0; i < 5; i++) await p.click('#weiter');
      pruefe(!await sichtbar(p, '#updneu'), 'Bestand: Der Hinweis für neue Installationen steht im Update-Schritt');
      await p.click('#weiter');
      await Promise.all([p.waitForURL(u => u.pathname === '/' && u.search === ''), p.click('#weiter')]);
      const j = await info(alt);
      pruefe(j.einrichtung === 'fertig' && j.netz === true && j.aktionen === false && j.gamelog === true && j.update.auto === false, 'Bestand: Der Abschluss hat Einstellungen geändert: ' + JSON.stringify({ e: j.einrichtung, netz: j.netz, aktionen: j.aktionen, gamelog: j.gamelog }));
      await k.close();
    }
    if (TEILE.has('bestand') && !arg['ohne-frist']) {
      const rest = 46000 - (Date.now() - altStart);
      if (rest > 0) { console.log('Warte ' + Math.ceil(rest / 1000) + ' s auf das Ende der Frist …'); await warte(rest); }
      const j = await info(alt, x => x.schutz && x.schutz.stand !== 'frist');
      pruefe(j.schutz.stand === 'geschuetzt' && (j.schutz.unlesbar || []).length === 0, 'Bestand: Nach der Frist steht der Schutz auf ' + JSON.stringify(j.schutz));
      const roh = fs.readFileSync(alt.datei('sc-cockpit.json'), 'utf8'), k = JSON.parse(roh), tk = fs.readFileSync(alt.datei('discord-token.json'), 'utf8');
      pruefe(!roh.includes(ALT.schluessel) && !roh.includes(ALT.passphrase) && !roh.includes(ALT.geheim), 'Bestand: Nach der Frist stehen Zugangsdaten noch im Klartext in sc-cockpit.json');
      pruefe(k.schluessel === '' && k.passphrase === '' && !k.discord_geheim && k.geschuetzt && ['schluessel', 'passphrase', 'discord_geheim'].every(n => /^(dpapi|geraet):.{20,}/.test(k.geschuetzt[n] || '')), 'Bestand: Die geschützten Werte fehlen in der Datei: ' + JSON.stringify(Object.keys(k.geschuetzt || {})));
      pruefe(!tk.includes(ALT.geheim) && /"geschuetzt"/.test(tk), 'Bestand: Nach der Frist steht die Discord-Anmeldung noch im Klartext in discord-token.json');
      pruefe(j.netz === true && j.passphrase === 'eingabe', 'Bestand: Nach der Frist kennt das Programm Netzmodus oder Passphrase nicht mehr (' + j.netz + ', ' + j.passphrase + ')');
      if (HEIMNETZ) pruefe(await kommtRein(alt, ALT.schluessel) !== null && (j.adressen || []).every(a => a.endsWith('?k=' + ALT.schluessel)), 'Bestand: Nach der Frist kommt das Tablet mit dem bisherigen Schlüssel nicht mehr herein');
      if (process.platform !== 'win32') pruefe((fs.statSync(alt.datei('sc-cockpit.json')).mode & 0o077) === 0 && (fs.statSync(alt.datei('discord-token.json')).mode & 0o077) === 0, 'Bestand: Die Dateien mit Zugangsdaten sind für andere Benutzer lesbar');
      // Neustart: Die neue Version liest ihre geschützten Werte wieder
      await beende(alt);
      const wieder = await starte(arg.programm, PORT0 + 1, { ordner: alt.ordner });
      pruefe(wieder.info.schutz.stand === 'geschuetzt' && (wieder.info.schutz.unlesbar || []).length === 0 && wieder.info.einrichtung === 'fertig', 'Bestand: Nach dem Neustart steht der Schutz auf ' + JSON.stringify(wieder.info.schutz));
      pruefe(wieder.info.netz === true && wieder.info.passphrase === 'eingabe', 'Bestand: Nach dem Neustart kennt das Programm Netzmodus oder Passphrase nicht mehr (' + wieder.info.netz + ', ' + wieder.info.passphrase + ')');
      if (HEIMNETZ) pruefe(await kommtRein(wieder, ALT.schluessel) !== null, 'Bestand: Nach dem Neustart kommt das Tablet mit dem bisherigen Schlüssel nicht mehr herein');
      const tk2 = lies(wieder, 'discord-token.json');
      pruefe(tk2 && !tk2.access_token && !tk2.refresh_token && tk2.geschuetzt && Object.keys(tk2.geschuetzt).sort().join() === 'access_token,refresh_token' && tk2.id === bestandToken.id, 'Bestand: Die Discord-Anmeldung liegt nach dem Neustart nicht mehr vollständig und geschützt in der Datei');
      const roh2 = fs.readFileSync(wieder.datei('sc-cockpit.json'), 'utf8');
      pruefe(!roh2.includes(ALT.schluessel) && !roh2.includes(ALT.passphrase) && !roh2.includes(ALT.geheim), 'Bestand: Nach dem Neustart stehen Zugangsdaten wieder im Klartext in der Datei');
      await beende(wieder);
      // ---------------------------------------------------------------- 5b (mit --vorher) Zurück zur alten Version nach der Frist
      if (arg.vorher) {
        console.log('Alte Version mit der neuen Datei …');
        const z = await starte(arg.vorher, PORT0 + 1, { ordner: alt.ordner });
        pruefe(/^5\.14\./.test(z.info.v || ''), 'Die alte Version startet mit der neuen Datei nicht');
        // So steht es in der Anleitung unter „Updates“: Wer nach der Frist von Hand zurückgeht, trägt Zugangsdaten neu ein.
        pruefe(z.info.netz === true && z.info.passphrase === 'keine', 'Alte Version mit neuer Datei: erwartet war Netzmodus an und keine gespeicherte Passphrase, gemeldet ist ' + z.info.netz + ', ' + z.info.passphrase);
        if (HEIMNETZ) pruefe(await kommtRein(z, ALT.schluessel) === null, 'Alte Version mit neuer Datei: Der bisherige Schlüssel gilt dort noch, obwohl er verschlüsselt abgelegt ist');
        await beende(z);
      }
    }

    // ---------------------------------------------------------------- 6 Zugangsdaten aus einem anderen Konto oder von einem anderen Gerät
    if (TEILE.has('fremd')) {
      console.log('Zugangsdaten aus einem anderen Konto …');
      // Werte, die kein Konto öffnen kann: So sieht die Datei aus, wenn der Ordner auf einen anderen PC kopiert wurde
      const art = process.platform === 'win32' ? 'dpapi' : 'geraet';
      const muell = () => art + ':' + require('crypto').randomBytes(72).toString('base64');
      const fremdes = { schluessel: muell(), passphrase: muell(), discord_geheim: muell() };
      const fr = await starte(arg.programm, PORT0 + 3, { spiel,
        konfig: { netzmodus: true, schluessel: '', passphrase: '', sc_ordner: spiel, oeffnen: 'nein', monitor: 'auto', aktionen: true, gamelog: false, spiel_host: '127.0.0.1', spiel_port: 2942, browser: '', vollbild: true,
          browser_optionen: [], sprache: 'auto', discord: true, discord_id: '123456789012345678', discord_teilen: false, update_suche: false, messprotokoll: false, eingerichtet: 1, geschuetzt: fremdes },
        token: { id: '123456789012345678', access_token: '', refresh_token: '', ablauf: new Date(Date.now() + 5 * 86400000).toISOString(), teilen: false, geschuetzt: { access_token: muell(), refresh_token: muell() } } });
      const j0 = fr.info, offen = j0.schutz.stand === 'offen';
      pruefe(j0.einrichtung === 'fertig' && j0.netz === true && j0.passphrase === 'keine', 'Fremde Zugangsdaten: Das Programm startet nicht wie erwartet: ' + JSON.stringify({ e: j0.einrichtung, netz: j0.netz, pass: j0.passphrase }));
      pruefe((j0.schutz.unlesbar || []).slice().sort().join() === 'discord_geheim,passphrase,schluessel', 'Fremde Zugangsdaten: Als unlesbar gemeldet sind ' + JSON.stringify(j0.schutz.unlesbar));
      let k = lies(fr, 'sc-cockpit.json');
      pruefe(k && k.geschuetzt && k.geschuetzt.passphrase === fremdes.passphrase && k.geschuetzt.discord_geheim === fremdes.discord_geheim, 'Fremde Zugangsdaten: Unlesbare Werte sind aus der Datei verschwunden, obwohl nichts sie ersetzt hat');
      if (!offen) pruefe(k && k.schluessel === '' && k.geschuetzt.schluessel !== fremdes.schluessel && /^(dpapi|geraet):.{20,}/.test(k.geschuetzt.schluessel || ''), 'Fremde Zugangsdaten: Der neue Netzschlüssel steht nicht verschlüsselt in der Datei');
      if (HEIMNETZ) {
        const key = ((j0.adressen || [])[0] || '').split('?k=')[1] || '';
        pruefe(/^[0-9a-f]{16,}$/.test(key) && await kommtRein(fr, key) !== null, 'Fremde Zugangsdaten: Mit dem neuen Schlüssel kommt ein Gerät nicht herein');
      }
      for (const sp of ['de', 'en']) {
        const { k: ktx, p } = await neu(sp);
        await p.goto(fr.basis + '/klassik');
        await klick(p, '#optBtn'); await p.waitForSelector('#opt.show ' + NETZ, { timeout: 30000 });
        const neuTxt = await p.waitForSelector('#optKeyNeu', { timeout: 10000 }).then(e => e.textContent(), () => null);
        pruefe(neuTxt && (sp === 'en' ? /new one/i.test(neuTxt) && !NUR_DEUTSCH.test(neuTxt) : neuTxt.includes('Es gibt einen neuen')), sp + ', fremde Zugangsdaten: Der Hinweis auf den neuen Netzschlüssel fehlt in den Optionen: ' + neuTxt);
        const passTxt = await p.waitForSelector('#optPassWeg', { timeout: 15000 }).then(e => e.textContent(), () => null);
        pruefe(passTxt && (sp === 'en' ? !NUR_DEUTSCH.test(passTxt) : passTxt.includes('Trage sie neu ein')), sp + ', fremde Zugangsdaten: Der Hinweis auf die unlesbare Passphrase fehlt in den Optionen: ' + passTxt);
        pruefe(await an(p, NETZ) === true && await p.$('#optNetzWarn') === null, sp + ', fremde Zugangsdaten: Der Netzmodus ist nicht mehr an, oder er fragt nach einer Bestätigung');
        if (arg.bilder && sp === 'de') { await p.waitForFunction(() => document.body.classList.contains('booted') || document.body.classList.contains('lowmotion'), null, { timeout: 8000 }).catch(() => {}); await warte(700);
          await p.evaluate(() => document.querySelector('#optKeyNeu').scrollIntoView({ block: 'center' })); await p.screenshot({ path: path.join(arg.bilder, 'optionen-fremde-zugangsdaten.png') }); }
        await ktx.close();
      }
      // Eine neue Passphrase am PC ersetzt die unlesbare
      const r = await fetch(fr.basis + '/api/passphrase', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ p: 'neu-neu-neu-neu' }) });
      const j1 = await info(fr, x => x.passphrase === 'eingabe');
      k = lies(fr, 'sc-cockpit.json');
      pruefe(r.ok && j1.passphrase === 'eingabe' && !(j1.schutz.unlesbar || []).includes('passphrase'), 'Fremde Zugangsdaten: Eine neu eingetragene Passphrase gilt nicht: ' + JSON.stringify({ pass: j1.passphrase, unlesbar: j1.schutz.unlesbar }));
      if (!offen) pruefe(k.passphrase === '' && k.geschuetzt.passphrase !== fremdes.passphrase && !JSON.stringify(k).includes('neu-neu-neu-neu'), 'Fremde Zugangsdaten: Die neue Passphrase steht nicht verschlüsselt in der Datei');
      pruefe(k.geschuetzt && k.geschuetzt.discord_geheim === fremdes.discord_geheim, 'Fremde Zugangsdaten: Das unlesbare Client Secret ist beim Speichern verloren gegangen');
      // Neustart: Der neue Schlüssel und die neue Passphrase sind jetzt die eigenen, nur das Client Secret bleibt unlesbar
      const keyVor = ((j1.adressen || [])[0] || '').split('?k=')[1] || '';
      await beende(fr);
      const fr2 = await starte(arg.programm, PORT0 + 3, { ordner: fr.ordner, spiel });
      pruefe((fr2.info.schutz.unlesbar || []).join() === 'discord_geheim' && fr2.info.passphrase === 'eingabe' && fr2.info.netz === true, 'Fremde Zugangsdaten, nach dem Neustart: ' + JSON.stringify({ unlesbar: fr2.info.schutz.unlesbar, pass: fr2.info.passphrase, netz: fr2.info.netz }));
      if (HEIMNETZ) pruefe(keyVor !== '' && ((fr2.info.adressen || [])[0] || '').endsWith('?k=' + keyVor) && await kommtRein(fr2, keyVor) !== null, 'Fremde Zugangsdaten: Nach dem Neustart gilt der neue Schlüssel nicht mehr');
      await beende(fr2);
    }
  } catch (e) {
    fehler.push('Abbruch: ' + String(e.stack || e).slice(0, 900));
  } finally {
    for (const l of laufend) await beende(l);
    await b.close();
    for (const l of laufend) fs.rmSync(l.ordner, { recursive: true, force: true }); // die Ordner enthalten die erfundenen Zugangsdaten
    fs.rmSync(spiel, { recursive: true, force: true });
  }
  console.log(punkte + ' Prüfpunkte, ' + fehler.length + ' Fehler');
  for (const f of fehler) console.log(' - ' + f);
  process.exit(fehler.length ? 1 : 0);
})();
