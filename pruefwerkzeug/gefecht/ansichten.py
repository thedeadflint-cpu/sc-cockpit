"""Reduzierte Kampfansicht (Testfunktion) in allen drei Ansichten am nachgebauten Spiel.

    python3 pruefwerkzeug/gefecht/ansichten.py [--bilder ORDNER] [--programm PFAD]

Die Regeln selbst (Schalter, Warnschwellen, Stufe eines Werts, Veränderung des Rumpfs) prüft gefecht.cjs ohne Browser und mit
gestellter Uhr. Hier geht es um den Weg vom Spiel bis ins Bild: Das Test-Spiel meldet Rumpf, Schildflächen, Täuschkörper und
Boost, das Programm reicht sie durch, und Klassik, Leitstand und Typ-79-C zeigen dasselbe, jede Ansicht in ihrem eigenen Profil:

- ab Werk an (seit 5.19.0): Kampf zeigt die reduzierte Ansicht, alle Werte unauffällig, im Profil steht dazu nichts
- der Schalter unter Optionen, Testfunktionen, mit echten Klicks: Ausgeschaltet sieht Kampf aus wie gewohnt, und das bleibt
  nach dem Neuladen so (im Profil steht „aus“). Wieder eingeschaltet kommt die reduzierte Ansicht zurück
- Werte genau auf den Vorgaben der Schwellen: gelb und rot an denselben Stellen in allen drei Ansichten, samt der Zeichen,
  die nicht an der Farbe hängen (Rahmen, kleines Feld)
- eigene Schwellen aus den Eingabefeldern färben sofort um, „Grenzen zurücksetzen“ stellt die Vorgaben wieder her
- der Rumpf verliert: Die Veränderung über zehn Sekunden steht da und geht danach auf „Stabil“ zurück
- Turret zeigt dieselbe Ansicht, unten aber die Reise statt der Gegenmaßnahmen: Ziel, Ankunft und Reststrecke beim Ausrichten,
  im Sprung und danach. Andere Reiter bleiben, wie sie sind
- die Seite neu laden, aussteigen und wieder einsteigen, ein Schiff mit zwei Schildflächen
- eine Rakete erfasst das Schiff und fliegt an: Raketenabwehr, kleiner Warner und die Zeile „Warnleuchten“ sagen es, der Rat
  hat im flachen Fenster Platz, die großen Werte bleiben lesbar
- das Spiel verstummt mitten in der Warnung (Regel seit 5.15.2): Nach zehn Sekunden ist die Warnung zurückgenommen, und statt
  „Keine Bedrohung“ oder „Keine Warnleuchte an“ steht „Keine Daten“. Meldet es sich wieder, beginnt die Warnung von vorn;
  Entwarnung steht erst da, wenn das Spiel sie meldet
- ausschalten: Kampf sieht wieder aus wie immer, die festen Grenzen gelten

Typ-79-C zeichnet auf eine Fläche: Dort liest die Prüfung mit, was das Blatt zuletzt gezeichnet hat (Texte, Rahmen, Felder mit
ihren Farben).

Aufbau und Voraussetzungen wie stabil/stabil.py (Go, Python mit playwright, grpcio, grpcio-tools, protobuf, Pillow; der
Browser aus der Umgebungsvariable CHROME). Ein Lauf dauert rund drei Minuten. Rückgabewert 1 bei einem Befund."""
import argparse, asyncio, os, re, sys, time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "stabil"))
from aufbau import Stand  # noqa: E402

CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
HEIL = {"ann": {"thr": "NOMINAL", "cool": "NOMINAL"}}
VORGABE = {"schild": [40, 15], "rumpf": [80, 40], "decoy": [12, 5], "noise": [2, 0], "boost": [35, 15]}

# Schalter und Schwellen, wie die Seite sie kennt (in jeder Ansicht derselbe Baustein GEFECHT)
# roh: was dazu im Profil steht (null: kein Eintrag, es gilt die Vorgabe „an“; 0: ausdrücklich aus; 1: ausdrücklich an)
REGEL = ("() => { const g = PROF.d.gefecht; return { an: GEFECHT.an(), s: Object.fromEntries(GEFECHT.SCHWELLEN.map(v => [v[0], GEFECHT.schwelle(v[0])])), vorgabe: GEFECHT.istVorgabe(), "
         "roh: g && typeof g === 'object' && 'an' in g ? g.an : null }; }")

# Raketenabwehr in Klassik und Leitstand: Stufe, Banner, Zustand, Rat, und ob Zustand und Rat ganz im Fenster stehen
WARN = """(() => { const $ = id => document.getElementById(id), F = $('threat'), zu = $('thrState'), sl = $('gefSl'), rat = [...document.querySelectorAll('#thrAdv li')], ks = F ? [F, F.querySelector('.body') || F].map(e => e.getBoundingClientRect()) : [];
  const drin = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && ks.every(q => r.left >= q.left - 1 && r.right <= q.right + 1 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1); };
  return { stufe: TH.level, banner: $('missile').classList.contains('show'), rot: document.body.classList.contains('red'), karte: !!$('thrCard') && $('thrCard').classList.contains('show'), zustand: zu ? zu.textContent.trim() : '',
    rat: rat.map(e => e.textContent.trim()), passt: !!F && !!zu && [zu, ...rat].every(drin), leuchten: sl ? [...sl.querySelectorAll('span')].map(e => e.textContent.trim()) : [],
    ohne: sl && sl.querySelector('em') ? sl.querySelector('em').textContent.trim() : '' }; })()"""

# Steht ein großer Wert ganz in seiner Kachel? Gemessen wird der Text samt Einheit, nicht sein Kasten.
GANZ = "((K, w) => { const g = document.createRange(), q = K.getBoundingClientRect(); g.selectNodeContents(w); const r = g.getBoundingClientRect(); return r.width > 0 && r.left >= q.left && r.right <= q.right && r.top >= q.top - 1 && r.bottom <= q.bottom + 1; })"

KLASSIK = """() => { const $ = id => document.getElementById(id), farbe = f => f === '#ff3d4d' ? 2 : f === '#ffb13b' ? 1 : 0;
  const stil = e => { const c = e.style.color; return c.includes('--red') ? 2 : c.includes('--amber') ? 1 : 0; }, kl = e => e.classList.contains('x') ? 2 : e.classList.contains('w') ? 1 : 0;
  const wert = id => $(id).children[1].textContent.trim();
  return { ansicht: view, gefecht: document.body.classList.contains('gefecht'), fenster: [...MOUNTED].sort().join(','), gross: $('def').classList.contains('gross'),
    sichtbar: !!$('gef').offsetParent, leer: $('gk_d').classList.contains('n'),
    seiten: [0, 1, 2, 3].map(i => $('fp' + i).textContent.trim() ? farbe($('fp' + i).getAttribute('fill')) : null),
    kacheln: { rumpf: stil($('hull')), schild: stil($('shTot')), waffen: kl($('gk_w')), modus: kl($('gk_m')), decoy: kl($('gk_d')), noise: kl($('gk_n')) }, boost: kl($('gefB')),
    text: { rumpf: $('hull').textContent.trim(), waffen: wert('gk_w'), modus: wert('gk_m'), decoy: wert('gk_d'), noise: wert('gk_n'), boost: $('gefBv').textContent.trim() },
    unten: ['gk_d', 'gk_n'].map(i => [0, 1, 2].map(n => $(i).children[n].textContent.trim())), ganz: ['gk_w', 'gk_m', 'gk_d', 'gk_n'].every(i => __GANZ__($(i), $(i).children[1])),
    gang: $('hullGang').textContent.trim(), marken: [1, 2].map(i => $('gefB' + i).hidden ? null : $('gefB' + i).style.left), warn: __WARN__ }; }""".replace("__WARN__", WARN).replace("__GANZ__", GANZ)

LEITSTAND = """() => { const $ = id => document.getElementById(id), kl = e => e.classList.contains('x') ? 2 : e.classList.contains('w') ? 1 : 0, da = e => !!e && !!e.getClientRects().length;
  const B = $('lsB'), g = !!B && B.hasAttribute('data-g'), aus = { ansicht: view, gefecht: g, lage: da($('lsLage')), sichtbar: da($('lsRkBild')), schema: da(document.querySelector('#lsB [id^="lsSch"], #lsB #lsRiss, #lsB svg')) };
  if (!g || !$('lsRkk0')) return aus;
  const zahl = id => $(id).textContent.trim();
  return Object.assign(aus, { leer: $('lsRkk4').classList.contains('n'),
    seiten: [0, 1, 2, 3].map(i => $('lsRkf' + i).hasAttribute('hidden') || !zahl('lsRkv' + i) ? null : kl($('lsRkv' + i))),
    kacheln: { rumpf: kl($('lsRkk0')), schild: kl($('lsRkk1')), waffen: kl($('lsRkk2')), modus: kl($('lsRkk3')), decoy: kl($('lsRkk4')), noise: kl($('lsRkk5')) }, boost: kl($('lsRkB')),
    text: { rumpf: zahl('lsRkw0'), waffen: zahl('lsRkw2'), modus: zahl('lsRkw3'), decoy: zahl('lsRkw4'), noise: zahl('lsRkw5'), boost: zahl('lsRkBv') },
    unten: [4, 5].map(i => ['lsRkl', 'lsRkw', 'lsRks'].map(n => zahl(n + i))), ganz: [0, 1, 2, 3, 4, 5].every(i => __GANZ__($('lsRkk' + i), $('lsRkw' + i))),
    gang: zahl('lsRks0'), marken: [1, 2].map(i => $('lsRkB' + i).hasAttribute('hidden') ? null : $('lsRkB' + i).style.left), warn: __WARN__ }); }""".replace("__WARN__", WARN).replace("__GANZ__", GANZ)

# Typ-79-C: mitlesen, was das Blatt zeichnet. Jede Prüfung des Bilds zeichnet es in eine Spur, auch wenn sich nichts geändert hat.
# Dazu die Texte des kleinen Raketenwarners im Fenster „Schiff“ (warner) und die inversen Felder des Blatts (inv: Warnleuchten).
T79_HAKEN = """() => { const A = TYP79.regie.akt; if (A.__gef) return; const L = A.__gef = { fertig: null, P: null, g: '', warner: [], inv: [] }, Z = A.Z; let lauf = null, inv = null, wt = null;
  for (const k of ['text', 'kasten', 'flaeche', 'kreis']) { const alt = Z[k]; Z[k] = function (...a) { if (lauf) lauf.push([k, ...a]); if (wt && k === 'text') wt.push(String(a[2])); return alt.apply(this, a); }; }
  const altInv = Z.invers; Z.invers = function (...a) { if (inv) inv.push(String(a[4])); if (wt) wt.push(String(a[4])); return altInv.apply(this, a); };
  const altW = A.maleWarner; A.maleWarner = function (...a) { wt = []; try { return altW.apply(this, a); } finally { L.warner = wt; wt = null; } };
  const alt = A.maleGrafik; A.maleGrafik = function (c, Z2, R, P, t, eigen) { lauf = []; inv = []; try { return alt.call(this, c, Z2, R, P, t, eigen); } finally { L.fertig = lauf; L.inv = inv; L.P = P; L.g = this.V.def ? this.V.def.g : ''; lauf = null; inv = null; } }; }"""
T79C = """() => { const r = TYP79.regie, V = r.V, L = r.akt.__gef, B = r.bannerStand(r.uhr()), aus = { ansicht: V.seite, blatt: V.def ? V.def.id : '', gefecht: !!V.def && V.def.g === 'gefecht', blaetter: (V.blaetter || []).length };
  aus.warn = { stufe: TYP79.W.leuchten.misl || 0, laeuft: r.akt.warnerLaeuft(), banner: B ? B.art : null, titel: B ? B.titel : '', rot: TYP79.W.leuchten.misl === 2, warner: L ? L.warner : [], lampen: [] };
  if (!L || !L.fertig || L.g !== 'gefecht' || !aus.gefecht) return aus;
  const P = L.P, st = f => f === P.rot ? 2 : f === P.warn ? 1 : 0, ops = L.fertig, txt = i => ops[i] && ops[i][0] === 'text';
  const NAMEN = { 'RUMPF': 'rumpf', 'SCHILD GESAMT': 'schild', 'WAFFEN BEREIT': 'waffen', 'FLUGMODUS': 'modus', 'DECOY': 'decoy', 'NOISE': 'noise', 'ANKUNFT IN': 'ankunft', 'RESTSTRECKE': 'weg' }, SEITEN = { 'VORN': 0, 'HECK': 1, 'LINKS': 2, 'RECHTS': 3 };
  Object.assign(aus, { seiten: [null, null, null, null], kacheln: {}, text: {}, form: {}, marke: [null, null, null, null], gang: '', boost: null, leer: false, ruhebild: false, alle: [], unten: [] });
  const vor = i => { for (let j = i - 1; j >= 0; j--) if (txt(j)) return j; return -1; }, nach = i => { for (let j = i + 1; j < ops.length; j++) if (txt(j)) return j; return -1; };
  for (let i = 0; i < ops.length; i++) { const o = ops[i];
    if (o[0] === 'text') { const s = String(o[3]); aus.alle.push(s);
      if (s in SEITEN) { const n = s === 'HECK' ? vor(i) : nach(i), m = ops[i + 1]; aus.seiten[SEITEN[s]] = n < 0 ? null : st(ops[n][4].farbe); aus.marke[SEITEN[s]] = m && (m[0] === 'flaeche' || m[0] === 'kasten') ? m[0] : null; }
      if (s === 'BOOST') { let n = nach(i); if (n >= 0 && String(ops[n][3]) === 'AKTIV') n = nach(n); if (n >= 0) { aus.boost = st(ops[n][4].farbe); aus.text.boost = String(ops[n][3]); } }
      if (/ IN 10 S$/.test(s) || s === 'STABIL') aus.gang = s; }
    if (o[0] === 'kasten' && txt(i + 1) && NAMEN[ops[i + 1][3]]) { const k = NAMEN[ops[i + 1][3]]; let j = i + 2, marke = null; while (ops[j] && !txt(j)) { marke = ops[j][0]; j++; }
      if (ops[j]) { aus.kacheln[k] = st(ops[j][4].farbe); aus.text[k] = String(ops[j][3]); aus.form[k] = { rahmen: st(o[5]), dick: o[6] || 1, marke };
        // die zwei unteren Felder: Name, Wert mit Einheit (gleiche Grundlinie), Zusatzzeile darunter
        if (['decoy', 'noise', 'ankunft', 'weg'].includes(k)) { let wert = String(ops[j][3]), sub = ''; for (let n = j + 1; txt(n) && ops[n][3] !== 'BOOST'; n++) if (ops[n][2] === ops[j][2]) wert += ' ' + ops[n][3]; else sub += ops[n][3]; aus.unten.push([String(ops[i + 1][3]), wert, sub]); } } } }
  aus.leer = aus.text.decoy === '--'; aus.ruhebild = !Object.keys(aus.kacheln).length;   // ohne Fahrzeug zeichnet das Gerät sein Ruhebild statt des Blatts
  const wl = aus.alle.indexOf('WARNLEUCHTEN'); aus.warn.lampen = [...(L.inv || []), ...(wl < 0 ? [] : aus.alle.slice(wl + 1))];   // die Zeile „Warnleuchten“ steht am Ende des Blatts
  return aus; }"""


class Bericht:
    def __init__(self):
        self.gut = self.schlecht = 0

    def pruefe(self, name, ok, einzelheit=""):
        if ok:
            self.gut += 1
        else:
            self.schlecht += 1
        print(("  ok      " if ok else "  FEHLER  ") + name + (" · " + str(einzelheit) if einzelheit != "" and not ok else ""), flush=True)
        return ok


def zahl(text):
    """Die Zahl am Anfang eines Werts („80 %“, „80%24.106 HP“, „80“), None ohne Zahl."""
    m = re.match(r"\s*(\d+)", text or "")
    return int(m.group(1)) if m else None


class Seite:
    def __init__(self, name, pfad, art, profil):
        self.name, self.pfad, self.art, self.profil = name, pfad, art, profil
        self.fehler = []

    async def oeffne(self, browser, stand):
        gross = {"width": 1280, "height": 720} if self.art == "typ79c" else {"width": 1920, "height": 1080}
        self.ctx = await browser.new_context(viewport=gross, locale="de-DE")
        await self.ctx.add_cookies([{"name": "scp", "value": str(self.profil), "url": stand.adresse}])
        self.pg = await self.ctx.new_page()
        self.pg.on("pageerror", lambda e: self.fehler.append(str(e)[:300]))
        self.pg.on("console", lambda m: self.fehler.append(m.text[:300]) if m.type == "error" and "Failed to load resource" not in m.text and "net::ERR" not in m.text else None)
        await self.pg.goto(stand.adresse + self.pfad)
        return self

    async def bereit(self, b):
        try:
            await self.pg.wait_for_function("() => typeof GEFECHT === 'object' && typeof SCHADEN === 'object' && SCHADEN.hp !== null && (!window.TYP79 || TYP79.bereit === true)", timeout=90000)
            if self.art == "typ79c":
                await self.pg.evaluate(T79_HAKEN)
                await self.reiter("kampf")
        except Exception:
            b.pruefe(f"{self.name}: Seite zeigt Daten", False, "nach 90 s kein Rumpfwert")

    async def reiter(self, welcher):
        """Reiter wählen: kampf, turret oder flug."""
        if self.art == "typ79c":
            await self.pg.evaluate("w => { const r = TYP79.regie; if (r.E.seite !== w) r.reiter(w); }", welcher)
        else:
            await self.pg.evaluate("w => pickView(w)", {"kampf": "combat", "turret": "turret", "flug": "flight"}[welcher])

    async def regel(self):
        try:
            return await self.pg.evaluate(REGEL)
        except Exception:  # die Seite lädt gerade neu
            return None

    async def bild(self):
        try:
            return await self.pg.evaluate({"klassik": KLASSIK, "leitstand": LEITSTAND, "typ79c": T79C}[self.art])
        except Exception:
            return None

    async def menue(self, tun):
        await self.pg.evaluate("() => OPT.auf('test')")
        await self.pg.wait_for_timeout(300)
        await tun()
        await self.pg.wait_for_timeout(300)
        await self.pg.evaluate("() => OPT.zu()")

    async def schalter(self):
        """Der Schalter „Reduzierte Kampfansicht“ mit einem echten Klick im Menü."""
        await self.menue(lambda: self.pg.locator('#optBody .orow[data-id="gefecht"]').click(timeout=5000))

    async def schwelle(self, k, grenze, wert):
        """Eine Grenze ins Eingabefeld tippen, wie es ein Nutzer tut."""
        async def tun():
            feld = self.pg.locator(f"#optZ_{k}_{grenze}")
            await feld.fill(str(wert))
            await feld.dispatch_event("change")
        await self.menue(tun)

    async def zurueck(self):
        await self.menue(lambda: self.pg.locator('#optBody button[data-o="schwellen0"]').click(timeout=5000))


def passt(d, soll):
    """Vergleicht, was die Ansicht zeigt, mit dem Soll. Nur genannte Schlüssel zählen. Zahlen werden aus dem Text gelesen."""
    if d is None:
        return False
    for k, v in soll.items():
        if k == "kacheln":
            if any((d.get("kacheln") or {}).get(n) != s for n, s in v.items()):
                return False
        elif k == "zahl":
            if any(zahl((d.get("text") or {}).get(n)) != z for n, z in v.items()):
                return False
        elif k == "text":
            if any(((d.get("text") or {}).get(n) or "").upper() != t.upper() for n, t in v.items()):
                return False
        elif k == "unten":   # die zwei unteren Kacheln: [[Name, Wert, Zusatzzeile], …], ohne Leerzeichen und Groß- und Kleinschreibung verglichen
            glatt = lambda q: [[re.sub(r"\s", "", t).upper().replace("--", "—") for t in z] for z in q or []]
            if glatt(d.get("unten")) != glatt(v):
                return False
        elif k == "gang":
            if (d.get("gang") or "").upper().replace(" ", "") != v.upper().replace(" ", ""):
                return False
        elif k == "warn":   # ein Wert oder eine Probe (Funktion) je Schlüssel
            ist = d.get("warn") or {}
            if any(not w(ist.get(n)) if callable(w) else ist.get(n) != w for n, w in v.items()):
                return False
        elif d.get(k) != v:
            return False
    return True


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bilder")
    ap.add_argument("--programm")
    arg = ap.parse_args()
    bilder = Path(arg.bilder) if arg.bilder else None
    if bilder:
        bilder.mkdir(parents=True, exist_ok=True)
    from playwright.async_api import async_playwright
    b = Bericht()
    async with async_playwright() as p:
        with Stand(arg.programm) as stand:
            stand.spiel_start()
            stand.programm_start()
            stand.spiel(foot=False, landed=False, space=True, op="COMBAT", role="PILOT", cls="DRAK_Cutlass_Black", name="Drake Cutlass Black", mm="SCM",
                        hull=1.0, faces=[1, 1, 1, 1], decoy=20, noise=4, boost=0.8, **HEIL)
            browser = await p.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])
            seiten = [await s.oeffne(browser, stand) for s in (
                Seite("Klassik", "/klassik?view=combat", "klassik", 1),
                Seite("Leitstand", "/leitstand?view=combat", "leitstand", 2),
                Seite("Typ-79-C", "/typ79c", "typ79c", 3))]
            for s in seiten:
                await s.bereit(b)

            async def schritt(titel, soll, regel=None, je=None, extra=None, warte=8.0):
                """Wartet, bis jede Ansicht den Sollstand zeigt (höchstens warte Sekunden), und prüft dann die Einzelheiten.
                soll gilt für alle Ansichten, je[art] ergänzt es für eine, extra(s, d) prüft weiter."""
                print("\n== " + titel, flush=True)
                for s in seiten:
                    ziel = {**soll, **((je or {}).get(s.art) or {})}
                    d = None
                    for _ in range(int(warte / 0.2)):
                        d = await s.bild()
                        if passt(d, ziel):
                            break
                        await asyncio.sleep(0.2)
                    ok = b.pruefe(f"{s.name}: Anzeige", passt(d, ziel), {"soll": ziel, "ist": d})
                    if regel is not None:
                        r = await s.regel()
                        b.pruefe(f"{s.name}: Schalter und Schwellen", r is not None and all(r.get(k) == v for k, v in regel.items()), r)
                    if extra and ok:
                        extra(s, d)
                    if bilder:
                        await s.pg.screenshot(path=str(bilder / f"{titel.split(' ')[0]}-{s.art}.png"))

            AUS = {"klassik": {"gefecht": False, "fenster": "ann,ctr,def,hero,loc,log,msl,pil,srv,threat,weap", "gross": False, "sichtbar": False},
                   "leitstand": {"gefecht": False, "lage": True, "sichtbar": False}, "typ79c": {"gefecht": False, "blatt": "waffen", "blaetter": 1}}
            AN = {"klassik": {"gefecht": True, "fenster": "def,gef,threat", "gross": True, "sichtbar": True}, "leitstand": {"gefecht": True, "lage": False, "sichtbar": True},
                  "typ79c": {"gefecht": True, "blatt": "gefecht", "blaetter": 2}}
            ruhig = {"rumpf": 0, "schild": 0, "waffen": 0, "modus": 0, "decoy": 0, "noise": 0}

            # Seit 5.19.0 ab Werk an (Basti, 29.12.2026): Ein Profil, das den Schalter nie berührt hat, zeigt die reduzierte Ansicht.
            # Zur gewohnten kommt man nur über den Schalter im Menü; dann steht „aus“ im Profil und bleibt auch nach dem Neuladen.
            heil = {"seiten": [0, 0, 0, 0], "kacheln": ruhig, "boost": 0, "zahl": {"rumpf": 100, "decoy": 20, "noise": 4, "boost": 80}, "text": {"waffen": "4 / 4", "modus": "SCM"}, "gang": "Stabil"}
            await schritt("01 ab Werk an: reduzierte Ansicht, alles unauffällig, im Profil steht nichts", heil, regel={"an": True, "s": VORGABE, "vorgabe": True, "roh": None}, je=AN)

            for s in seiten:
                await s.schalter()
            await schritt("02 im Menü ausgeschaltet: Kampf wie gewohnt", {}, regel={"an": False, "s": VORGABE, "vorgabe": True, "roh": 0}, je=AUS)

            for s in seiten:
                await s.pg.reload()
                await s.bereit(b)
            await schritt("03 Seite neu geladen: bleibt bei der gewohnten Ansicht", {}, regel={"an": False, "s": VORGABE, "vorgabe": True, "roh": 0}, je=AUS)

            for s in seiten:
                await s.schalter()
            await schritt("04 wieder eingeschaltet: reduzierte Ansicht, alles unauffällig", heil, regel={"an": True, "s": VORGABE, "vorgabe": True, "roh": 1}, je=AN)

            def form(s, d):
                if s.art == "typ79c":
                    f = d["form"]
                    b.pruefe(f"{s.name}: rote Felder mit doppeltem Rahmen, gelbe mit einfachem", f["noise"]["dick"] == 2 and f["noise"]["rahmen"] == 2 and f["decoy"]["dick"] == 1 and f["decoy"]["rahmen"] == 1 and f["rumpf"]["rahmen"] == 1, f)
                    b.pruefe(f"{s.name}: kleines Feld in jedem auffälligen Feld, in keinem anderen", all((f[k]["marke"] is not None) == (k in ("rumpf", "decoy", "noise")) for k in f), f)
                    b.pruefe(f"{s.name}: kleines Feld neben jeder auffälligen Schildseite", [m is not None for m in d["marke"]] == [True, True, False, True], d["marke"])
                else:
                    b.pruefe(f"{s.name}: Marken der Boost-Schwellen bei 35 % und 15 %", d["marken"] == ["35%", "15%"], d["marken"])
            stand.spiel(faces=[0.4, 0.15, 0.41, 0.16], hull=0.8, decoy=12, noise=0, boost=0.15)
            grenze = {"seiten": [1, 2, 0, 1], "kacheln": {"rumpf": 1, "schild": 0, "waffen": 0, "modus": 0, "decoy": 1, "noise": 2}, "boost": 2, "zahl": {"rumpf": 80, "decoy": 12, "noise": 0, "boost": 15}}
            await schritt("05 Werte genau auf den Vorgaben: gelb und rot an denselben Stellen", grenze, extra=form)

            for s in seiten:
                await s.schwelle("rumpf", "gelb", 70)
                await s.schwelle("decoy", "rot", 12)
                await s.schwelle("schild", "gelb", 50)
                await s.schwelle("boost", "rot", 10)
            eigen = {"schild": [50, 15], "rumpf": [70, 40], "decoy": [12, 12], "noise": [2, 0], "boost": [35, 10]}
            await schritt("06 eigene Schwellen färben sofort um", {"seiten": [1, 2, 1, 1], "kacheln": {"rumpf": 0, "decoy": 2, "noise": 2}, "boost": 1}, regel={"an": True, "s": eigen, "vorgabe": False},
                          extra=lambda s, d: b.pruefe(f"{s.name}: Marken der Boost-Schwellen bei 35 % und 10 %", d["marken"] == ["35%", "10%"], d["marken"]) if s.art != "typ79c" else None)

            for s in seiten:
                await s.zurueck()
            await schritt("07 Grenzen zurücksetzen: wie zuvor", grenze, regel={"an": True, "s": VORGABE, "vorgabe": True})

            await schritt("08 Rumpf steht seit über zehn Sekunden: stabil", {"gang": "Stabil"}, warte=14.0)
            stand.spiel(hull=0.6)
            await schritt("09 Rumpf fällt auf 60 %: Veränderung steht da", {"gang": "−20 % in 10 s", "zahl": {"rumpf": 60}, "kacheln": {"rumpf": 1}})
            stand.spiel(hull=0.4)
            await schritt("10 Rumpf fällt auf 40 %: rot", {"gang": "−40 % in 10 s", "zahl": {"rumpf": 40}, "kacheln": {"rumpf": 2}})

            # Turret: dieselbe Ansicht. Statt Decoys und Noise steht dort die Reise (Bastis Wunsch vom 22.12.2026: Turret mit Reiseanzeige, ohne Gegenmaßnahmen).
            # Das Spiel meldet Ziel, Restzeit und Reststrecke nur beim Ausrichten und im Sprung, ein Ziel ohne Namen gar nicht.
            TURM = {"klassik": {**AN["klassik"], "ansicht": "turret", "ganz": True}, "leitstand": {**AN["leitstand"], "ansicht": "turret", "ganz": True}, "typ79c": {"gefecht": True, "blatt": "gefechtTurm", "ansicht": "turret"}}

            def reise(klassik, leitstand=None, typ79c=None):
                """Soll je Ansicht: aufgebaut wie Kampf, unten (Ankunft, Ziel, Reststrecke, Zustand des Antriebs). Ohne Angabe gilt, was für Klassik gilt."""
                werte = {"klassik": klassik, "leitstand": leitstand or klassik, "typ79c": typ79c or leitstand or klassik}
                return {art: {**TURM[art], "unten": [["Ankunft in", an, ziel], ["Reststrecke", weg, antrieb]]} for art, (an, ziel, weg, antrieb) in werte.items()}
            for s in seiten:
                await s.reiter("turret")
            await schritt("11 Turret zeigt dieselbe Ansicht, unten die Reise", {"kacheln": {"rumpf": 2, "waffen": 0}, "seiten": [1, 2, 0, 1]}, je=reise(("—", "kein Ziel", "—", "")))
            stand.spiel(qt="ALIGNING")
            await schritt("11a der Antrieb richtet aus: Ziel, noch keine Zeit", {}, je=reise(("—", "ArcCorp", "—", "Ausrichten"), ("—", "ArcCorp", "—", "Richtet aus")))
            stand.spiel(qt="TRAVELING", qeta=184, qweg=3.847e10)
            await schritt("11b im Sprung: Ankunft, Ziel und Reststrecke", {"kacheln": {"rumpf": 2}},
                          je=reise(("3:04", "ArcCorp", "38,47 Gm", "Im Sprung"), typ79c=("03:04", "ArcCorp", "38,5 Mio. km", "Im Sprung")))
            stand.spiel(qziel="", qeta=4000, qweg=9.5e8)
            await schritt("11c Ziel ohne Namen, noch über eine Stunde: kein falsches „kein Ziel“", {}, je=reise(("1:06:40", "", "950,00 Mm", "Im Sprung"), typ79c=("1:06:40", "", "950,0 Tsd. km", "Im Sprung")))
            stand.spiel(qziel="ArcCorp", qeta=0, qweg=0)   # angekommen, damit das Ende des Sprungs nicht als Abbruch gilt
            await asyncio.sleep(1.5)
            stand.spiel(qt="IDLE", qeta=None, qweg=None)
            await schritt("11d angekommen: wieder ohne Werte", {}, je=reise(("—", "kein Ziel", "—", "")))
            for s in seiten:
                await s.reiter("flug")
            await schritt("12 Flug bleibt, wie er ist", {"gefecht": False}, je={"klassik": {"ansicht": "flight", "sichtbar": False}, "leitstand": {"ansicht": "flight", "sichtbar": False}, "typ79c": {"ansicht": "flug"}})
            for s in seiten:
                await s.reiter("kampf")
            await schritt("13 zurück in Kampf, nach über zehn Sekunden wieder stabil, unten wieder die Gegenmaßnahmen", {"gang": "Stabil", "kacheln": {"rumpf": 2, "decoy": 1, "noise": 2}}, warte=14.0,
                          je={art: {**AN[art], "unten": [["Decoy" if art == "typ79c" else "Decoys", "12", ""], ["Noise", "0", ""]]} for art in AN})

            for s in seiten:
                await s.pg.reload()
                await s.bereit(b)
            await schritt("14 Seite neu geladen: Schalter und Ansicht bleiben", {"seiten": [1, 2, 0, 1], "kacheln": {"rumpf": 2, "decoy": 1, "noise": 2}, "boost": 2}, regel={"an": True, "s": VORGABE}, je=AN)

            stand.spiel(foot=True)
            await schritt("15 ausgestiegen: keine Werte", {}, je={"klassik": {"gefecht": True, "leer": True}, "leitstand": {"gefecht": True, "leer": True}, "typ79c": {"gefecht": True, "ruhebild": True}})
            await asyncio.sleep(1.0)
            stand.spiel(foot=False, hull=1.0, faces=[0.1, 0.9], decoy=5, noise=3, boost=0.36, mm="NAV", spool=False)
            for s in seiten:
                await s.reiter("kampf")
            await schritt("16 wieder eingestiegen, zwei Schildflächen, NAV spult", {"kacheln": {"rumpf": 0, "modus": 1, "decoy": 2, "noise": 0}, "boost": 0, "zahl": {"decoy": 5, "noise": 3, "boost": 36}, "text": {"modus": "NAV"}},
                          je={"klassik": {"seiten": [2, 0, None, None]}, "leitstand": {"seiten": [2, 0, None, None]}, "typ79c": {"seiten": [2, 0, None, None]}})

            stand.spiel(hull=0.6, faces=[1, 1, 1, 1], decoy=20, noise=4, boost=0.8, mm="SCM", spool=True)
            await schritt("17 vier Flächen, Rumpf 60 %: gelb nach der Schwelle", {"seiten": [0, 0, 0, 0], "kacheln": {"rumpf": 1, "modus": 0, "decoy": 0}, "zahl": {"rumpf": 60}})

            # ---------------------------------------------------------------- Raketenwarnung in der reduzierten Ansicht
            # Zusammen mit der Regel aus 5.15.2: Verstummt das Spiel mitten in der Warnung, ist sie nach zehn Sekunden zurückgenommen
            # (LEUCHTEN.alt). Dann steht „Keine Daten“ da und keine Entwarnung: Die gibt nur das Spiel.
            HALTEN, WERFEN, STUMM_S = "Noch keine Rakete im Anflug: Täuschkörper bereithalten.", "Decoys in kurzen Stößen auswerfen.", 26
            werte = {"zahl": {"rumpf": 60, "decoy": 20, "noise": 4, "boost": 80}}   # die großen Werte stehen in jeder Lage weiter da

            def hat(text):
                return lambda liste: text in (liste or [])

            def gleich(ist, soll):
                return (ist or "").strip().lower() == soll.lower()

            def misl(w):
                return any(t.startswith("MISL") for t in w["lampen"])

            def t79(stufe, text, **mehr):   # Typ-79-C zeichnet den Warner erst mit dem nächsten Bild neu: auf seinen Text mit warten
                return {"typ79c": {"warn": {"stufe": stufe, "warner": hat(text), **mehr}}}

            def erfasst(s, d):
                w = d["warn"]
                if s.art == "typ79c":
                    b.pruefe(f"{s.name}: kleiner Warner sagt „Rakete erfasst uns“ und bewegt sich", w["laeuft"], w)
                    b.pruefe(f"{s.name}: schmale Warnzeile, kein Rotalarm", w["banner"] == "warn" and not w["rot"], w)
                    b.pruefe(f"{s.name}: Zeile „Warnleuchten“ nennt die Rakete", misl(w), w["lampen"])
                else:
                    b.pruefe(f"{s.name}: Raketenabwehr sagt „Rakete erfasst uns“ und rät zum Bereithalten", gleich(w["zustand"], "Rakete erfasst uns") and HALTEN in w["rat"] and WERFEN not in w["rat"], w)
                    b.pruefe(f"{s.name}: Zustand und Rat stehen ganz im Fenster", w["passt"], w)
                    b.pruefe(f"{s.name}: kein Banner, kein roter Schein", not w["banner"] and not w["rot"], w)
                    if s.art == "klassik":
                        b.pruefe(f"{s.name}: Zeile „Warnleuchten“ nennt die Rakete", w["leuchten"] == ["Rakete"], w)
            stand.spiel(misl=1)
            await schritt("18 Rakete erfasst uns: Warnung ohne Alarm", {"gefecht": True, "warn": {"stufe": 1}, **werte}, je=t79(1, "RAKETE ERFASST UNS"), extra=erfasst)

            def anflug(s, d):
                w = d["warn"]
                if s.art == "typ79c":
                    b.pruefe(f"{s.name}: kleiner Warner sagt „Rakete im Anflug“ und bewegt sich", w["laeuft"], w)
                    b.pruefe(f"{s.name}: rotes Banner und Rotalarm", w["banner"] == "rot" and w["rot"], w)
                    b.pruefe(f"{s.name}: Zeile „Warnleuchten“ nennt die Rakete", misl(w), w["lampen"])
                else:
                    b.pruefe(f"{s.name}: Raketenabwehr sagt „Rakete im Anflug“ und rät zum Auswerfen", gleich(w["zustand"], "Rakete im Anflug") and WERFEN in w["rat"] and HALTEN not in w["rat"], w)
                    b.pruefe(f"{s.name}: Zustand und Rat stehen ganz im Fenster", w["passt"], w)
                    b.pruefe(f"{s.name}: roter Schein" + (" und Banner" if s.art == "klassik" else ""), w["rot"] and (w["banner"] or s.art != "klassik"), w)
                    if s.art == "klassik":
                        b.pruefe(f"{s.name}: Zeile „Warnleuchten“ nennt die Rakete", w["leuchten"] == ["Rakete"], w)
            stand.spiel(misl=2)
            await schritt("19 Rakete im Anflug: Alarm, die großen Werte stehen weiter da", {"gefecht": True, "warn": {"stufe": 2}, **werte}, je=t79(2, "RAKETE IM ANFLUG"), extra=anflug)

            def stumm(s, d):
                w = d["warn"]
                if s.art == "typ79c":
                    b.pruefe(f"{s.name}: kleiner Warner sagt „Keine Daten“ statt „Keine Bedrohung“ und steht still", "KEINE BEDROHUNG" not in w["warner"] and not w["laeuft"], w)
                    b.pruefe(f"{s.name}: kein Banner zur Rakete, kein Rotalarm", "RAKETE" not in w["titel"].upper() and not w["rot"], w)
                    b.pruefe(f"{s.name}: Zeile „Warnleuchten“ sagt „Keine Daten“", "KEINE DATEN" in w["lampen"] and "KEINE WARNLEUCHTE AN" not in w["lampen"] and not misl(w), w["lampen"])
                else:
                    b.pruefe(f"{s.name}: Raketenabwehr sagt „Keine Daten“", gleich(w["zustand"], "Keine Daten"), w)
                    b.pruefe(f"{s.name}: kein Banner, kein roter Schein", not w["banner"] and not w["rot"], w)
                    if s.art == "klassik":
                        b.pruefe(f"{s.name}: Zeile „Warnleuchten“ sagt „Keine Daten“", w["leuchten"] == [] and w["ohne"] == "Keine Daten", w)
            stand.spiel(stall=STUMM_S)
            t0 = time.time()
            await schritt("20 das Spiel verstummt mitten in der Warnung: nach zehn Sekunden weder Warnung noch Entwarnung", {"gefecht": True, "warn": {"stufe": 0}, **werte}, je=t79(0, "KEINE DATEN"), extra=stumm, warte=16.0)

            def wieder(s, d):
                w = d["warn"]
                if s.art == "typ79c":
                    b.pruefe(f"{s.name}: Banner, Rotalarm und Leuchte sind wieder da", w["banner"] == "rot" and w["rot"] and misl(w), w)
                else:
                    b.pruefe(f"{s.name}: Raketenabwehr sagt wieder „Rakete im Anflug“, roter Schein", gleich(w["zustand"], "Rakete im Anflug") and w["rot"], w)
                    if s.art == "klassik":
                        b.pruefe(f"{s.name}: Zeile „Warnleuchten“ nennt die Rakete wieder", w["leuchten"] == ["Rakete"], w)
            await schritt("21 das Spiel meldet sich wieder, die Rakete kommt noch: Die Warnung beginnt von vorn", {"gefecht": True, "warn": {"stufe": 2}, **werte}, je=t79(2, "RAKETE IM ANFLUG", laeuft=True), extra=wieder,
                          warte=max(8.0, STUMM_S - (time.time() - t0) + 12.0))

            def entwarnt(s, d):
                w = d["warn"]
                if s.art == "typ79c":
                    b.pruefe(f"{s.name}: kleiner Warner sagt „Keine Bedrohung“ und steht still, kein Banner zur Rakete", not w["laeuft"] and "RAKETE" not in w["titel"].upper() and not w["rot"], w)
                    b.pruefe(f"{s.name}: Zeile „Warnleuchten“ sagt „Keine Warnleuchte an“", "KEINE WARNLEUCHTE AN" in w["lampen"] and "KEINE DATEN" not in w["lampen"] and not misl(w), w["lampen"])
                else:
                    b.pruefe(f"{s.name}: Raketenabwehr sagt „Keine Bedrohung“, kein roter Schein", gleich(w["zustand"], "Keine Bedrohung") and not w["rot"] and not w["banner"], w)
                    if s.art == "klassik":
                        b.pruefe(f"{s.name}: Zeile „Warnleuchten“ sagt „Keine Warnleuchte an“", w["leuchten"] == [] and w["ohne"] == "Keine Warnleuchte an", w)
            stand.spiel(misl=0)
            await schritt("22 das Spiel meldet keine Rakete mehr: Entwarnung", {"gefecht": True, "warn": {"stufe": 0}, **werte}, je=t79(0, "KEINE BEDROHUNG"), extra=entwarnt)

            for s in seiten:
                await s.schalter()

            def fest(s, d):
                if s.art == "klassik":
                    b.pruefe(f"{s.name}: Rumpf 60 % nach den festen Grenzen unauffällig", d["kacheln"]["rumpf"] == 0, d["kacheln"])
            await schritt("23 ausgeschaltet: Kampf wie immer, feste Grenzen", {}, regel={"an": False, "s": VORGABE, "vorgabe": True}, je=AUS, extra=fest)
            for s in seiten:
                await s.reiter("turret")
            await schritt("24 ausgeschaltet: Turret wie immer", {"gefecht": False}, je={"klassik": {"ansicht": "turret", "sichtbar": False}, "leitstand": {"ansicht": "turret", "sichtbar": False}, "typ79c": {"ansicht": "turret", "blatt": "turm"}})

            print("\n== Meldungen der Seiten", flush=True)
            for s in seiten:
                b.pruefe(f"{s.name}: keine Fehler in der Seite", not s.fehler, s.fehler[:4])
            await browser.close()
    print(f"\n{b.gut} bestanden, {b.schlecht} fehlgeschlagen", flush=True)
    return 1 if b.schlecht else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
