// Bilder der drei Ansichten für den Einstieg von LIESMICH.md und README.md: schreibt bilder/<ansicht>-<sprache>.webp
// (klassik, leitstand, typ79c; de und en; je 1600 × 900). Die Bilder zeigen die Beispielwerte der Demo.
//
//   node anleitungsbilder.cjs [http://127.0.0.1:8942]
//
// Das Programm muss mit Demodaten laufen und die Sprache auf „Automatisch“ stehen (so ist es in einem frischen Ordner):
//   sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc
// Braucht Node mit Playwright wie die Werkzeuge in typ79/ (NODE_PATH=$(npm root -g)).
//
// Klassik und Leitstand wie in home/claude/testing/vorschau.py: Die Demo läuft als Film, der Hinweis „Demomodus“ steht
// zwölf Sekunden, das Bild entsteht danach. Typ-79-C nimmt typ79/bild.cjs auf, Blatt „Flug“, wie typ79/vorschau.py.
// Die Sprache folgt der Sprache des Browsers. Nacheinander, nie zugleich: Zwei Seiten desselben Profils laden sich
// gegenseitig neu.
//
// Neu erzeugen, wenn sich das Aussehen einer Ansicht sichtbar ändert. Die Versionsnummer in den Bildern darf
// zurückliegen: Jede neue Fassung der sechs Bilder legt rund ein Megabyte in den Verlauf.
// Danach „python3 .github/discord/bild.py --link“ laufen lassen: Es setzt aus den englischen Bildern das Bild der
// Link-Vorschau des Repositorys neu zusammen (bilder/link-vorschau.png, wird auf GitHub von Hand hochgeladen).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');

const basis = (process.argv[2] || 'http://127.0.0.1:8942').replace(/\/$/, '');
const ziel = path.join(__dirname, '..', 'bilder');
const B = 1600, H = 900, GUETE = 0.82;
// Der Pilot der Demo soll in den Bildern keinen echten Namen tragen (wie in vorschau.py).
const NAME = /basti(_test)?/ig;

(async () => {
  fs.mkdirSync(ziel, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'anleitungsbilder-'));
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {});
  // PNG zu WebP: Das kann der Browser selbst, so braucht das Werkzeug nichts außer Playwright.
  const wandler = await (await b.newContext()).newPage();
  const webp = async (png, name) => {
    const daten = await wandler.evaluate(async ([quelle, guete]) => {
      const bild = await createImageBitmap(await (await fetch(quelle)).blob());
      const c = new OffscreenCanvas(bild.width, bild.height);
      c.getContext('2d').drawImage(bild, 0, 0);
      const puffer = await (await c.convertToBlob({ type: 'image/webp', quality: guete })).arrayBuffer();
      let s = ''; const u = new Uint8Array(puffer);
      for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
      return btoa(s);
    }, ['data:image/png;base64,' + png.toString('base64'), GUETE]);
    const datei = path.join(ziel, name + '.webp');
    fs.writeFileSync(datei, Buffer.from(daten, 'base64'));
    console.log(`${path.relative(process.cwd(), datei)}: ${B} × ${H}, ${Math.round(fs.statSync(datei).size / 1024)} KB`);
  };

  for (const sprache of ['de', 'en']) {
    for (const ansicht of ['klassik', 'leitstand']) {
      const k = await b.newContext({ viewport: { width: B, height: H }, deviceScaleFactor: 1, locale: sprache === 'en' ? 'en-US' : 'de-DE' });
      const p = await k.newPage();
      const fehler = [];
      p.on('pageerror', e => fehler.push(String(e).slice(0, 300)));
      await p.goto(`${basis}/${ansicht}?demo=6`);
      await p.waitForTimeout(14000);
      const rest = await p.evaluate(muster => {
        const rx = new RegExp(muster, 'ig');
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) if (rx.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(rx, m => m === m.toUpperCase() ? 'DEMO_PILOT' : 'Demo_Pilot');
        return [new RegExp(muster, 'i').test(document.body.innerText), document.documentElement.lang];
      }, NAME.source);
      if (fehler.length) throw new Error(`${ansicht} (${sprache}): Fehler in der Seite: ${fehler[0]}`);
      if (rest[0]) throw new Error(`${ansicht} (${sprache}): Der Name des Demo-Piloten steht noch im Bild.`);
      if (rest[1] !== sprache) throw new Error(`${ansicht}: Die Seite zeigt „${rest[1]}“ statt „${sprache}“. Steht die Sprache des Programms auf „Automatisch“?`);
      await webp(await p.screenshot(), `${ansicht}-${sprache}`);
      await k.close();
    }
    const png = path.join(tmp, `typ79c-${sprache}.png`);
    execFileSync(process.execPath, [path.join(__dirname, 'typ79', 'bild.cjs'), png, `--adresse=${basis}/typ79c`, '--profil=1', `--b=${B}`, `--h=${H}`,
      `--sprache=${sprache}`, '--schnell', '--t=4', '--guete=hoch', "--vor=zeige('flug', 'lage')", '--nach=1.5'], { stdio: 'inherit' });
    await webp(fs.readFileSync(png), `typ79c-${sprache}`);
  }
  await b.close();
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch(e => { console.error(e.message || e); process.exit(1); });
