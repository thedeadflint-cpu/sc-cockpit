// Zwei Vorschaubilder aus den Bildern der drei Ansichten (bilder/, erzeugt von anleitungsbilder.cjs), in der Reihenfolge
// der Startauswahl: Typ-79-C, Leitstand, Klassik.
//
//   node vorschaubilder.cjs
//
// bilder/discord-vorschau.webp, 1600 breit: das Bild über der Versionsmeldung in Discord (.github/discord/melden.py). Ein
//   Bild statt dreien, weil Discord ein einzelnes Bild einer Karte ganz zeigt und mehrere nach eigenem Maß beschneidet.
//   Deutsche Bilder, wie die erste Karte der Meldung.
// bilder/link-vorschau.jpg, 1280 × 640: das Bild der Link-Vorschau des Repositorys. Discord, Reddit und andere zeigen es,
//   wenn jemand die Adresse des Repositorys teilt. GitHub nimmt es nur von Hand an: Settings, General, „Social preview“,
//   Edit, Upload an image (PNG, JPG oder GIF unter 1 MB); eine Schnittstelle dafür gibt es nicht. Englisch, weil eine
//   geteilte Adresse nur ein Bild haben kann.
//
// Neu erzeugen, wenn sich die Bilder der Ansichten ändern; das Link-Bild danach auch neu hochladen.
// Braucht Node mit Playwright wie die Werkzeuge in typ79/ (NODE_PATH=$(npm root -g)).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const wurzel = path.join(__dirname, '..');
const daten = (datei, art) => `data:${art};base64,` + fs.readFileSync(path.join(wurzel, datei)).toString('base64');
const schrift = n => daten(`quelltext/bridge/assets/ui/f/${n}.woff2`, 'font/woff2');
const bild = (n, sprache, titel) => `<figure><img src="${daten(`bilder/${n}-${sprache}.webp`, 'image/webp')}"><figcaption>${titel}</figcaption></figure>`;

const stil = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: T; src: url(${schrift('orbitron')}); font-weight: 400 900; }
@font-face { font-family: S; src: url(${schrift('saira-a')}); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
body { overflow: hidden; color: #e6f4f7; font-family: S, sans-serif;
  background: linear-gradient(#ffffff08 1px, transparent 1px) 0 0 / 40px 40px, linear-gradient(90deg, #ffffff08 1px, transparent 1px) 0 0 / 40px 40px,
    radial-gradient(1200px 520px at 30% 0%, #12384a, #071018 70%) #071018; }
img { display: block; width: 100%; border: 1px solid #2fb7c688; border-radius: 6px; box-shadow: 0 14px 40px #000c; }
figcaption { font: 600 19px/1 S, sans-serif; letter-spacing: 3px; text-transform: uppercase; color: #8fd3df; margin-top: 13px; text-align: center; }
`;

const link = stil + `body { width: 1280px; height: 640px; }
header { position: absolute; left: 64px; top: 58px; }
h1 { font: 800 78px/1 T, sans-serif; letter-spacing: 6px; }
h1 b { color: #2fb7c6; font-weight: 800; }
h2 { font: 500 33px/1.2 S, sans-serif; margin-top: 20px; color: #bfe6ee; }
p { font: 400 22px/1.2 S, sans-serif; margin-top: 12px; color: #86a6b0; letter-spacing: .5px; }
main { position: absolute; left: 46px; right: 46px; bottom: 44px; display: flex; gap: 24px; }
figure { flex: 1; }
</style>
<header><h1><b>SC</b> COCKPIT</h1><h2>Second-screen dashboard for Star Citizen</h2>
<p>Windows · Linux · free · full source included · unofficial fan project</p></header>
<main>${bild('typ79c', 'en', 'Typ-79-C')}${bild('leitstand', 'en', 'Leitstand')}${bild('klassik', 'en', 'Classic')}</main>`;

// Oben das erste Bild in voller Breite, darunter die zwei anderen: so sind alle drei ganz zu sehen, und das Bild füllt
// die Fläche, die Discord einem Bild in einer Karte gibt (höchstens 400 × 300 Punkte), fast aus.
const discord = stil + `body { width: 1600px; padding: 26px 28px 24px; }
main { display: flex; flex-wrap: wrap; gap: 22px 24px; }
figure { flex: 1 1 40%; }
figure:first-child { flex-basis: 100%; }
figcaption { font-size: 26px; margin-top: 16px; }
</style>
<main>${bild('typ79c', 'de', 'Typ-79-C')}${bild('leitstand', 'de', 'Leitstand')}${bild('klassik', 'de', 'Klassik')}</main>`;

(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--headless=new', '--no-sandbox'] } : {});
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 })).newPage();
  const lade = async (seite, breite, hoehe, schriften) => {
    await p.setViewportSize({ width: breite, height: hoehe });
    await p.setContent(seite);
    await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
    if (!await p.evaluate(s => s.every(x => document.fonts.check(x)), schriften)) throw new Error('Die Schriften sind nicht geladen.');
  };
  const melde = (datei, breite, hoehe) => console.log(`${path.relative(process.cwd(), datei)}: ${breite} × ${hoehe}, ${Math.round(fs.statSync(datei).size / 1024)} KB`);

  await lade(link, 1280, 640, ['800 78px T', '600 19px S']);
  let ziel = path.join(wurzel, 'bilder', 'link-vorschau.jpg');
  fs.writeFileSync(ziel, await p.screenshot({ type: 'jpeg', quality: 92 }));
  if (fs.statSync(ziel).size >= 1000 * 1024) throw new Error('bilder/link-vorschau.jpg ist zu groß, GitHub nimmt nur Bilder unter 1 MB.');
  melde(ziel, 1280, 640);

  await lade(discord, 1600, 900, ['600 26px S']);
  const hoehe = await p.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
  await p.setViewportSize({ width: 1600, height: hoehe });
  const png = await p.screenshot();
  // PNG zu WebP im Browser, wie in anleitungsbilder.cjs
  const webp = await p.evaluate(async quelle => {
    const bitmap = await createImageBitmap(await (await fetch(quelle)).blob());
    const c = new OffscreenCanvas(bitmap.width, bitmap.height);
    c.getContext('2d').drawImage(bitmap, 0, 0);
    const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality: 0.82 })).arrayBuffer());
    let s = '';
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    return btoa(s);
  }, 'data:image/png;base64,' + png.toString('base64'));
  ziel = path.join(wurzel, 'bilder', 'discord-vorschau.webp');
  fs.writeFileSync(ziel, Buffer.from(webp, 'base64'));
  melde(ziel, 1600, hoehe);
  await b.close();
})().catch(e => { console.error(e.message || e); process.exit(1); });
