"""Vorflugcheck in allen drei Ansichten am nachgebauten Spiel, einmal deutsch und einmal englisch.

    python3 pruefwerkzeug/vorflug/ansichten.py [--bilder ORDNER] [--programm PFAD] [--sprache de|en]

Die Regel selbst (Schalter, Schwellen, Soll je Schiff und Sitz, jede Zeile, Hinweis beim Abheben) prüft vorflug.cjs ohne Browser
und mit gestellter Uhr. Hier geht es um den Weg vom Spiel bis ins Bild: Das Test-Spiel meldet ein Schiff am Boden, das Programm
reicht es durch, und Klassik, Leitstand und Typ-79-C zeigen dieselben Zeilen mit derselben Wertung, jede Ansicht in ihrem
eigenen Profil:

- ab Werk an, beim Laden steht nichts im Profil; ohne eigenes Soll gilt für Decoys und Noise der Bestand ab Werk
- das Feld „Vorflugcheck“ der Klassik: ein Tipp zeigt und verbirgt das Fenster „Checkliste“
- „Soll merken“ mit echtem Klick (Typ-79-C: die Zeile antippen), danach das Beispiel aus dem Wunsch: Decoys 14 / 48 gelb,
  Noise 0 / 5 rot
- eine eigene Grenze aus dem Eingabefeld der Optionen färbt sofort um, „Grenzen zurücksetzen“ stellt die Vorgabe wieder her;
  die Eingabefelder tragen eigene Kennungen, auch neben denen der reduzierten Kampfansicht
- eine Zeile abwählen und wieder wählen
- Waffe fehlt, Tür offen, Triebwerke aus, Störung der Kühlung
- ein vorhandenes Soll ersetzt erst der zweite Druck: Die Nachfrage verfällt nach dreieinhalb Sekunden, ohne dass sich etwas ändert
- Abheben mit einer roten Zeile: genau ein Hinweis (Klassik und Leitstand als Meldung, Typ-79-C als Banner und im Fernschreiber),
  in der Luft ist der Check weg (Klassik: Feld weg, Fenster zeigt „Im Flug“; Leitstand: Quantumantrieb statt Checkliste;
  Typ-79-C: wieder die Schiffsdaten), nach der Landung steht er wieder da
- das gemerkte Soll in den Optionen, vergessen mit Nachfrage
- ausschalten und einschalten, die Seite neu laden
- eigenes Soll je Sitz (Schützensitz), ein Platz ohne Waffensteuerung, alle Zeilen abgewählt
- Leitstand: Das Blatt „Flug“ zeigt den Check ebenfalls

Typ-79-C zeichnet auf eine Fläche: Dort liest die Prüfung mit, was die Tafel zuletzt gezeichnet hat (Zeichen, Name, Wert und
Farbe jeder Zeile).

Aufbau und Voraussetzungen wie stabil/stabil.py (Go, Python mit playwright, grpcio, grpcio-tools, protobuf, Pillow; der
Browser aus der Umgebungsvariable CHROME). Ein Lauf dauert je Sprache rund zwei Minuten. Rückgabewert 1 bei einem Befund."""
import argparse, asyncio, os, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "stabil"))
from aufbau import Stand  # noqa: E402

CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
SECHS = ["BEHR_LaserCannon_S4_834300373301", "BEHR_LaserCannon_S4_834300373302", "KLWE_LaserRepeater_S3_834300373303", "KLWE_LaserRepeater_S3_834300373304",
         "KLWE_LaserRepeater_S3_834300373305", "KLWE_LaserRepeater_S3_834300373306"]
HEIL = {"thr": "NOMINAL", "cool": "NOMINAL"}
# Das Beispiel aus dem Wunsch: eine F7A Mk II am Boden. Ab Werk trägt sie 96 Decoys und 10 Noise (schiffe.json).
F7A = dict(cls="ANVL_Hornet_F7A_Mk2", name="Anvil F7A Hornet Mk II", role="PILOT", foot=False, space=False, op="FLIGHT", mm="NAV", landed=True, gear=True, doors="CLOSED",
           pwr=True, pwr_eng=True, pwr_wpn=True, pwr_shd=True, wpn=SECHS, hull=1.0, shield=1.0, faces=[1, 1, 1, 1], h2=0.98, qf=1.0, ann=HEIL, wctl=True)
SCHLUESSEL = "anvl_hornet_f7a_mk2|PILOT"
VORGABE = {"schild": [95, 50], "rumpf": [99, 75], "h2": [90, 25], "qt": [90, 20], "decoy": [99, 25], "noise": [99, 25]}

# ---------------------------------------------------------------- Texte: deutsch geschrieben, englisch wie sie dastehen sollen
EN = {"Schilde": "Shields", "Rumpf": "Hull", "Wasserstoff": "Hydrogen", "Quantum": "Quantum", "Waffen": "Weapons", "Decoys": "Decoys", "Noise": "Noise", "Türen": "Doors",
      "Anlagen": "Systems", "Warnleuchten": "Warning lights", "geschlossen": "closed", "offen": "open", "an": "on", "keine": "none", "aus": "off", "nicht gemeldet": "not reported", "unbekannt": "unknown",
      "kein Soll gemerkt": "no reference saved", "Soll ab Werk": "Stock reference", "Soll merken": "Save reference", "Soll gemerkt": "Reference saved", "Soll ersetzen?": "Replace reference?",
      "alles klar": "all clear", "Vorflugcheck": "Pre-flight check", "Vorflugcheck: alles klar": "Pre-flight check: all clear", "Vorflugcheck offen": "Pre-flight check not clear",
      "antippen": "tap", "noch einmal tippen": "tap again", "Soll": "Reference", "gemerkt": "saved", "aus: Triebwerke": "off: Thrusters", "Störung: Kühlung": "Fault: Cooling",
      "Störung: Energie, Kühlung, +3": "Fault: Power, Cooling, +3",
      "Dieses Soll vergessen": "Forget this reference", "Wirklich vergessen?": "Really forget?", "Noch kein Soll gemerkt.": "No reference saved yet.",
      "Grenzen zurücksetzen": "Reset limits"}
SPRACHE = "de"


def tx(s):
    """Ein deutscher Text der Prüfung in der Sprache des Laufs."""
    if SPRACHE == "de":
        return s
    if s in EN:
        return EN[s]
    m = re.fullmatch(r"(\d+) %", s)
    if m:
        return m.group(1) + "%"
    m = re.fullmatch(r"(\d+), kein Soll", s)
    if m:
        return m.group(1) + ", no ref."   # die kurze Fassung: „no reference“ schnitte das schmale Feld ab
    m = re.fullmatch(r"Vorflugcheck: (\d+) offen", s)
    if m:
        return f"Pre-flight check: {m.group(1)} open"
    m = re.fullmatch(r"(\d+) offen", s)
    if m:
        return m.group(1) + " open"
    m = re.fullmatch(r"Soll vom (.+)", s)
    if m:
        return "Reference from " + m.group(1)
    if re.fullmatch(r"\d+ / \d+", s):
        return s
    raise KeyError("Der Prüfung fehlt der englische Text zu: " + s)


class Lage:
    """Was alle drei Ansichten zu einem Zustand zeigen sollen. zeilen: [(Name, Wert, Stufe)] deutsch, Stufe -1 ohne Wertung,
    0 in Ordnung, 1 gelb, 2 rot. knopf: None (kein Knopf), 'merken', 'gemerkt' oder 'frage'."""

    def __init__(self, zeilen, notiz, knopf):
        self.zeilen = [[tx(n), tx(w), s] for n, w, s in zeilen]
        self.offen, self.rot = sum(1 for z in zeilen if z[2] > 0), sum(1 for z in zeilen if z[2] == 2)
        self.farbe = 2 if self.rot else 1 if self.offen else 0
        self.kopf = tx(f"Vorflugcheck: {self.offen} offen" if self.offen else "Vorflugcheck: alles klar")
        self.neben = tx(f"{self.offen} offen" if self.offen else "alles klar")
        kurz = [z[0] + " " + z[1] for z in self.zeilen if z[2] == 2] + [z[0] + " " + z[1] for z in self.zeilen if z[2] == 1]   # rote Zeilen zuerst
        self.chip = (self.neben + ": " + ", ".join(kurz)) if self.offen else self.neben
        self.notiz = tx(notiz)
        self.knopf = knopf

    def fenster(self):
        knopf = None if self.knopf is None else {"text": tx({"merken": "Soll merken", "gemerkt": "Soll gemerkt", "frage": "Soll ersetzen?"}[self.knopf]),
                                                "an": self.knopf == "gemerkt", "frage": self.knopf == "frage", "sichtbar": True}
        return {"da": True, "kopf": self.kopf, "farbe": self.farbe, "notiz": self.notiz, "zeilen": self.zeilen, "alt": 0, "knopf": knopf, "passt": True, "gekuerzt": []}

    def klassik(self):
        # Im Fenster mit drei Spalten steht die Angabe zum Soll auch neben dem Knopf da und ist nicht gekürzt.
        return {"ansicht": "flight", "fenster": {**self.fenster(), "notizDa": True}, "chip": {"da": True, "text": self.chip, "stufe": self.farbe}}

    def leitstand(self, blatt="sheet"):
        # Das Feld des Leitstands ist schmal: Neben dem Knopf „Soll merken“ hat die Angabe zum Soll dort keinen Platz.
        return {"ansicht": blatt, "feld": True, "quant": False, "fenster": {**self.fenster(), "notizDa": self.knopf is None}}

    def typ79c(self):
        reihen = [["?+!X"[s + 1], n, w, s] for n, w, s in self.zeilen]
        if self.knopf == "gemerkt":
            reihen.append(["+", tx("Soll"), tx("gemerkt"), 0])
        elif self.knopf == "merken":
            reihen.append([">", tx("Soll merken"), tx("antippen"), 0])
        elif self.knopf == "frage":
            reihen.append([">", tx("Soll ersetzen?"), tx("noch einmal tippen"), 1])
        return {"ansicht": "flug", "blatt": "lage", "check": True, "kopf": tx("Vorflugcheck"), "neben": self.neben, "fuss": self.notiz, "seite": 0, "zeilen": reihen, "gemalt": True}

    def soll(self, art):
        return {"klassik": self.klassik, "leitstand": self.leitstand, "typ79c": self.typ79c}[art]()


def grund(waffen, decoys, noise, tuer=("geschlossen", 0), anlagen=("an", 0), leuchten=("keine", 0), h2=("98 %", 0), ohne=()):
    """Die zehn Zeilen des Beispielschiffs, Schilde, Rumpf und Tanks voll. waffen, decoys, noise, h2: (Wert, Stufe). ohne: abgewählte Zeilen."""
    z = [("Schilde", "100 %", 0), ("Rumpf", "100 %", 0), ("Wasserstoff",) + h2, ("Quantum", "100 %", 0), ("Waffen",) + waffen, ("Decoys",) + decoys, ("Noise",) + noise,
         ("Türen",) + tuer, ("Anlagen",) + anlagen, ("Warnleuchten",) + leuchten]
    return [x for x in z if x[0] not in ohne]


# ---------------------------------------------------------------- Lesen, was die Seiten zeigen
# Schalter, Schwellen und Soll, wie die Seite sie kennt (in jeder Ansicht derselbe Baustein VORFLUG). profil: was im Profil steht.
REGEL = """() => ({ an: VORFLUG.an(), ab: VORFLUG.ab(), vorgabe: VORFLUG.istVorgabe(), s: Object.fromEntries(VORFLUG.SCHWELLEN.map(v => [v[0], VORFLUG.schwelle(v[0])])),
  ohne: VORFLUG.ZEILEN.filter(q => !VORFLUG.zeile(q[0])).map(q => q[0]), soll: VORFLUG.liste().map(e => [e.key, e.waffen, e.d, e.n]),
  profil: PROF.d.vorflug === undefined ? null : JSON.stringify(PROF.d.vorflug), heute: DATUM(VORFLUG.tag(Date.now())) })"""

# Das Fenster „Checkliste“ (Klassik und, als Feld im Blatt, Leitstand): Kopf mit Farbe, Notiz, Zeilen, Knopf, und ob jede Zeile ganz im Fenster steht
FENSTER = """(() => { const $ = id => document.getElementById(id), F = $('chk'), da = !!F && !!F.getClientRects().length, st = e => e.classList.contains('bad') ? 2 : e.classList.contains('warn') ? 1 : e.classList.contains('ok') ? 0 : -1, k = $('chkSoll');
  const c = $('chkHead').style.color, farbe = c.includes('--red') ? 2 : c.includes('--amber') ? 1 : c.includes('--green') ? 0 : -1, q = da ? F.getBoundingClientRect() : null;
  return { da, kopf: $('chkHead').textContent.trim(), farbe, notiz: $('chkNote').textContent.trim(), notizDa: (n => !!n.getClientRects().length && n.scrollWidth <= n.clientWidth)($('chkNote')),
    zeilen: [...document.querySelectorAll('#chkList .ck.vf')].map(e => [e.querySelector('span').textContent.trim(), e.querySelector('b').textContent.trim(), st(e)]),
    alt: document.querySelectorAll('#chkList .ck:not(.vf)').length,
    gekuerzt: [...document.querySelectorAll('#chkList .ck.vf')].filter(e => [e.querySelector('span'), e.querySelector('b')].some(x => x.scrollWidth > x.clientWidth)).map(e => e.querySelector('span').textContent.trim()),
    knopf: $('chkActs').hidden ? null : { text: k.textContent.trim(), an: k.classList.contains('on'), frage: k.classList.contains('frage'), sichtbar: !!k.getClientRects().length },
    passt: da && [...document.querySelectorAll('#chkList .ck'), $('chkHead')].every(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left >= q.left - 1 && r.right <= q.right + 1 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1; }) }; })()"""
MELDUNG = "{ rufe: window.__vfToast || [], da: [...document.querySelectorAll('#toasts .toast')].map(t => t.textContent.trim()) }"

KLASSIK = """() => { const c = document.getElementById('cVf');
  return { ansicht: view, fenster: __FENSTER__, meldung: __MELDUNG__,
    chip: { da: c.style.display !== 'none' && !!c.getClientRects().length, text: c.querySelector('b').textContent.trim(), stufe: c.classList.contains('bad') ? 2 : c.classList.contains('warn') ? 1 : c.classList.contains('on') ? 0 : -1 } }; }"""
LEITSTAND = """() => { const sicht = id => { const e = document.getElementById(id); return !!e && !e.hidden && !!e.getClientRects().length; };
  return { ansicht: view, fenster: __FENSTER__, meldung: __MELDUNG__, feld: sicht('lsG_chk'), quant: sicht('lsQuant') }; }"""
KLASSIK, LEITSTAND = (x.replace("__FENSTER__", FENSTER).replace("__MELDUNG__", MELDUNG) for x in (KLASSIK, LEITSTAND))
# Meldungen mitschreiben: Sie verschwinden nach wenigen Sekunden von selbst
TOAST_HAKEN = "() => { if (window.__vfToast) return; const alt = window.toast, L = window.__vfToast = []; window.toast = function (...a) { L.push(a.map(String)); return alt.apply(this, a); }; }"

# Typ-79-C: mitlesen, was die Tafeln zeichnen (jede Prüfung des Bilds zeichnet sie in eine Spur, auch wenn sich nichts geändert hat),
# und was in den Fernschreiber geht. Ein inverses Feld schreibt seinen Text über dieselbe Funktion, es braucht keine eigene Mitschrift.
T79_HAKEN = """() => { const r = TYP79.regie, A = r.akt; if (A.__vf) return; const H = A.__vf = { ops: null, P: null, meld: [] }, Z = A.Z; let lauf = null;
  const altT = Z.text; Z.text = function (...a) { if (lauf) lauf.push([String(a[2]), a[3] ? a[3].farbe : null]); return altT.apply(this, a); };
  const alt = A.maleTafeln; A.maleTafeln = function (c, Z2, Sp, P, t) { lauf = []; try { return alt.call(this, c, Z2, Sp, P, t); } finally { H.ops = lauf; H.P = P; lauf = null; } };
  const altM = r.melde; r.melde = function (zeilen, art) { H.meld.push((Array.isArray(zeilen) ? zeilen : [zeilen]).map(x => typeof x === 'string' ? x : String(x.t))); return altM.call(this, zeilen, art); }; }"""
# Die Tafel mit den Schiffsdaten: Kopf, Nebentext und Fuß der Liste, und die Zeilen der gezeigten Seite, so wie sie gemalt sind:
# [Zeichen, Name, Wert, Stufe nach der Farbe des Namens]. Gemalt wird je Zeile erst das Zeichen, dann der Wert, dann der Name.
T79C = """() => { const r = TYP79.regie, V = r.V, H = r.akt.__vf, T = V.T ? V.T.schiff : null, B = r.bannerStand(r.uhr());
  const aus = { ansicht: V.seite, blatt: V.def ? V.def.id : '', banner: B ? { art: B.art, titel: B.titel, text: B.text } : null, meld: H ? H.meld : [], check: false, kopf: '', neben: '', fuss: '', seite: 0, seiten: 0, zeilen: [], gemalt: false, daten: 0 };
  if (!T || !T.L || !H || !H.ops || !H.P) return aus;
  const P = H.P, st = f => f === P.rot ? 2 : f === P.warn ? 1 : f === P.matt ? -1 : 0, ops = H.ops, L = T.L, zu = T.zu, gr = s => String(s == null ? '' : s).toUpperCase();
  Object.assign(aus, { kopf: L.kopf || '', neben: L.neben || '', fuss: L.fuss || '', seite: zu.ab | 0, seiten: zu.seiten | 0, check: (L.zeilen || []).some(z => z.marke !== undefined) && (zu.ab | 0) === 0 });
  let a = -1; ops.forEach((o, i) => { if (o[0] === gr(L.kopf)) a = i; });   // der Kopf dieser Tafel: Davor steht die Tafel der Flugsteuerung
  aus.gemalt = a >= 0 && (!L.neben || ops.some(o => o[0] === gr(L.neben))) && (!L.fuss || ops.slice(a).some(o => o[0] === gr(L.fuss)));
  for (let i = a + 1; a >= 0 && i < ops.length; i++) {
    if (ops[i][0] === '<') break;   // die Knöpfe zum Blättern: Hier beginnt der Fuß
    if ('?+!X>'.includes(ops[i][0]) && ops[i][0].length === 1 && i + 2 < ops.length) { aus.zeilen.push([ops[i][0], ops[i + 2][0], ops[i + 1][0], st(ops[i + 2][1])]); i += 2; }
    else if (ops[i][0]) aus.daten++;   // Zeilen ohne Zeichen: die Schiffsdaten
  }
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


def gleich(ist, soll):
    """Vergleicht, was die Ansicht zeigt, mit dem Soll. Nur genannte Schlüssel zählen, Texte ohne Rücksicht auf Groß und Klein."""
    if callable(soll):
        return bool(soll(ist))
    if isinstance(soll, dict):
        return isinstance(ist, dict) and all(gleich(ist.get(k), v) for k, v in soll.items())
    if isinstance(soll, list):
        return isinstance(ist, list) and len(ist) == len(soll) and all(gleich(a, b) for a, b in zip(ist, soll))
    if isinstance(soll, str):
        return isinstance(ist, str) and " ".join(ist.upper().split()) == " ".join(soll.upper().split())
    return ist == soll and type(ist) is type(soll)


def abweichung(ist, soll, pfad=""):
    """Die erste Stelle, an der ist und soll auseinandergehen, als lesbare Zeile."""
    if isinstance(soll, dict) and isinstance(ist, dict):
        for k, v in soll.items():
            if not gleich(ist.get(k), v):
                return abweichung(ist.get(k), v, pfad + "." + k)
    if isinstance(soll, list) and isinstance(ist, list) and len(ist) == len(soll):
        for i, (a, b) in enumerate(zip(ist, soll)):
            if not gleich(a, b):
                return abweichung(a, b, pfad + f"[{i}]")
    return f"{pfad or 'alles'}: {ist!r} statt {soll!r}" if not callable(soll) else f"{pfad}: {ist!r}"


def bedienung(was):
    """Eine Bedienung der Seite. Scheitert sie (der Knopf fehlt, die Seite antwortet nicht), ist das ein Befund, und der Lauf geht weiter."""
    def huelle(f):
        async def neu(self, *a, **k):
            try:
                return await f(self, *a, **k)
            except Exception as e:
                self.b.pruefe(f"{self.name}: {was}", False, (str(e).splitlines() or [type(e).__name__])[0][:200])
                try:
                    await self.pg.evaluate("() => OPT.zu()")
                except Exception:
                    pass
                return None
        return neu
    return huelle


class Seite:
    def __init__(self, name, pfad, art, profil, b):
        self.name, self.pfad, self.art, self.profil, self.b = name, pfad, art, profil, b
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
        """Wartet auf die ersten Daten des Schiffs und hängt die Mitschriften ein."""
        try:
            if self.art == "typ79c":
                await self.pg.wait_for_function("() => typeof VORFLUG === 'object' && window.TYP79 && TYP79.bereit === true && !!TYP79.W.f && !!TYP79.W.sd", timeout=90000)
                await self.pg.evaluate(T79_HAKEN)
                await self.pg.evaluate("() => { const r = TYP79.regie; if (r.E.seite !== 'flug') r.reiter('flug'); }")
            else:
                await self.pg.wait_for_function("() => typeof VORFLUG === 'object' && typeof F === 'object' && !!F && !!F.vehicle && !!shipRec", timeout=90000)
                await self.pg.evaluate(TOAST_HAKEN)
                await self.pg.evaluate("w => pickView(w)", "sheet" if self.art == "leitstand" else "flight")
        except Exception:
            b.pruefe(f"{self.name}: Seite zeigt Daten", False, "nach 90 s kein Schiff")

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

    @bedienung("„Soll merken“ drücken")
    async def soll_knopf(self):
        """„Soll merken“ drücken: in Klassik und Leitstand der Knopf im Kopf der Checkliste, in Typ-79-C die Zeile der Tafel."""
        if self.art == "typ79c":
            await self.pg.evaluate("() => { const t = TYP79.regie.V.T.schiff, j = t.L.zeilen.findIndex(z => z.klick); if (j >= 0) TYP79.regie.feld('schiff:z' + j); }")
        else:
            await self.pg.locator("#chkSoll").click(timeout=5000)

    async def menue(self, tun):
        await self.pg.evaluate("() => OPT.auf('vorflug')")
        await self.pg.wait_for_timeout(300)
        ergebnis = await tun()
        await self.pg.wait_for_timeout(300)
        await self.pg.evaluate("() => OPT.zu()")
        return ergebnis

    @bedienung("Schalter in den Optionen")
    async def schalter(self, o, kennung):
        """Ein Schalter des Abschnitts „Vorflugcheck“ mit einem echten Klick im Menü."""
        await self.menue(lambda: self.pg.locator(f'#optBody .orow[data-o="{o}"][data-id="{kennung}"]').click(timeout=5000))

    @bedienung("Eingabefeld einer Grenze in den Optionen")
    async def schwelle(self, k, grenze, wert):
        """Eine Grenze ins Eingabefeld tippen, wie es ein Nutzer tut."""
        async def tun():
            feld = self.pg.locator(f"#optZ_vf_{k}_{grenze}")
            await feld.fill(str(wert))
            await feld.dispatch_event("change")
        await self.menue(tun)

    @bedienung("Knopf in den Optionen")
    async def knopf(self, o, mal=1):
        """Ein Knopf des Abschnitts, mal-mal gedrückt (Nachfrage). Antwort: die Beschriftung nach jedem Druck davor."""
        async def tun():
            texte = []
            for _ in range(mal):
                k = self.pg.locator(f'#optBody button[data-o="{o}"]').first
                texte.append((await k.text_content()).strip())
                await k.click(timeout=5000)
                await self.pg.wait_for_timeout(250)
            return texte
        return await self.menue(tun)

    @bedienung("Optionen lesen")
    async def lies(self, js):
        """Den Abschnitt „Vorflugcheck“ öffnen und mit js etwas daraus lesen."""
        return await self.menue(lambda: self.pg.evaluate(js))

    @bedienung("Tipp auf das Feld „Vorflugcheck“")
    async def feld_tipp(self):
        await self.pg.locator("#cVf").click(timeout=5000)
        await self.pg.wait_for_timeout(500)
        d = await self.bild()
        return bool(d and d["fenster"]["da"])


async def lauf(sprache, arg, b):
    global SPRACHE
    SPRACHE = sprache
    bilder = Path(arg.bilder) / sprache if arg.bilder else None
    if bilder:
        bilder.mkdir(parents=True, exist_ok=True)
    from playwright.async_api import async_playwright
    print(f"\n======== Sprache: {sprache}", flush=True)
    async with async_playwright() as p:
        with Stand(arg.programm, sprache=sprache) as stand:
            stand.spiel_start()
            stand.programm_start()
            stand.spiel(decoy=96, noise=10, **F7A)
            browser = await p.chromium.launch(executable_path=CHROME, args=["--no-proxy-server"])
            seiten = [await s.oeffne(browser, stand) for s in (
                Seite("Klassik", "/klassik", "klassik", 1, b),
                Seite("Leitstand", "/leitstand", "leitstand", 2, b),
                Seite("Typ-79-C", "/typ79c", "typ79c", 3, b))]
            for s in seiten:
                await s.bereit(b)
            klassik, leitstand, typ79c = seiten
            heute = (await klassik.regel() or {}).get("heute", "")

            async def schritt(titel, lage=None, regel=None, je=None, extra=None, warte=10.0, nur=None):
                """Wartet, bis jede Ansicht den Sollstand zeigt (höchstens warte Sekunden), und prüft dann die Einzelheiten.
                lage: was alle Ansichten zeigen sollen (Lage). je[art] ersetzt das Soll einer Ansicht, extra(s, d) prüft weiter."""
                print("\n== " + titel, flush=True)
                for s in nur or seiten:
                    ziel = (je or {}).get(s.art) or (lage.soll(s.art) if lage else {})
                    d = None
                    for _ in range(int(warte / 0.2)):
                        d = await s.bild()
                        if gleich(d, ziel):
                            break
                        await asyncio.sleep(0.2)
                    ok = b.pruefe(f"{s.name}: Anzeige", gleich(d, ziel), abweichung(d, ziel) if d is not None else "die Seite antwortet nicht")
                    if regel is not None:
                        r = await s.regel()
                        b.pruefe(f"{s.name}: Schalter, Schwellen, Soll", gleich(r, regel), abweichung(r, regel) if r is not None else "die Seite antwortet nicht")
                    if extra and ok:
                        await extra(s, d)
                    if bilder:
                        await s.pg.screenshot(path=str(bilder / f"{titel.split(' ')[0]}-{s.art}.png"))

            ab_werk = {"an": True, "ab": True, "vorgabe": True, "s": VORGABE, "ohne": [], "soll": []}
            gemerkt = {**ab_werk, "soll": [[SCHLUESSEL, 6, 48, 5]]}

            # ---- 01 ab Werk
            L = Lage(grund(("6, kein Soll", -1), ("96 / 96", 0), ("10 / 10", 0)), "Soll ab Werk", "merken")
            fenster_zu = await klassik.bild()
            anfangs_da = bool(fenster_zu and fenster_zu["fenster"]["da"])
            await schritt("01 ab Werk: der Check ist an, voller Bestand ab Werk ist alles klar, im Profil steht nichts", L, regel={**ab_werk, "profil": None},
                          je={"klassik": {"ansicht": "flight", "chip": {"da": True, "text": L.chip, "stufe": 0}}})

            # ---- 02 unter dem Bestand ab Werk
            stand.spiel(decoy=48, noise=5)
            L = Lage(grund(("6, kein Soll", -1), ("48 / 96", 1), ("5 / 10", 1)), "Soll ab Werk", "merken")
            await schritt("02 halber Bestand ab Werk: Decoys und Noise gelb", L, je={"klassik": {"ansicht": "flight", "chip": {"da": True, "text": L.chip, "stufe": 1}}})

            # ---- 03 Klassik: das Feld blendet das Fenster ein und aus
            print("\n== 03 Klassik: ein Tipp auf das Feld „Vorflugcheck“ zeigt und verbirgt das Fenster „Checkliste“", flush=True)
            folge = [anfangs_da, await klassik.feld_tipp(), await klassik.feld_tipp()]
            b.pruefe("Klassik: Fenster wechselt mit jedem Tipp", folge == [anfangs_da, not anfangs_da, anfangs_da], folge)
            if not anfangs_da:   # für alles Weitere steht das Fenster da
                await klassik.feld_tipp()
            await schritt("03b alle drei Ansichten zeigen dieselben Zeilen", L)

            # ---- 04 Soll merken
            for s in seiten:
                await s.soll_knopf()
            L = Lage(grund(("6 / 6", 0), ("48 / 48", 0), ("5 / 5", 0)), "Soll vom " + heute, "gemerkt")

            async def gemerkt_meldung(s, d):
                if s.art != "typ79c":
                    b.pruefe(f"{s.name}: Meldung „Soll gemerkt“", ["Soll gemerkt", "", "good"] in d["meldung"]["rufe"], d["meldung"])
            await schritt("04 „Soll merken“: der Zustand ist das Soll, alles klar", L, regel=gemerkt, extra=gemerkt_meldung)

            # ---- 05 das Beispiel aus dem Wunsch
            stand.spiel(decoy=14, noise=0)
            BEISPIEL = Lage(grund(("6 / 6", 0), ("14 / 48", 1), ("0 / 5", 2)), "Soll vom " + heute, "merken")
            await schritt("05 das Beispiel: Decoys 14 / 48 gelb, Noise 0 / 5 rot", BEISPIEL, regel=gemerkt)

            # ---- 06 eigene Grenze, zurücksetzen, Kennungen der Eingabefelder
            for s in seiten:
                await s.schwelle("decoy", "gelb", 20)
            L = Lage(grund(("6 / 6", 0), ("14 / 48", 0), ("0 / 5", 2)), "Soll vom " + heute, "merken")
            await schritt("06 eigene Grenze „Decoys gelb ab 20“: 14 / 48 ist in Ordnung", L, regel={**gemerkt, "vorgabe": False, "s": {**VORGABE, "decoy": [20, 20]}})
            print("\n== 06b Eingabefelder: eigene Kennungen, auch neben der reduzierten Kampfansicht", flush=True)
            for s in seiten:
                await s.pg.evaluate("() => GEFECHT.schalte(true)")
                doppelt = await s.lies("""() => { const ids = [...document.querySelectorAll('#optBody [id]')].map(e => e.id), d = ids.filter((x, i) => ids.indexOf(x) !== i);
                    const n = document.querySelectorAll('#optBody input[id^="optZ_"]').length; GEFECHT.schalte(false); return { doppelt: d, felder: n }; }""")
                b.pruefe(f"{s.name}: keine Kennung doppelt, 22 Zahlenfelder (zehn der Kampfansicht, zwölf des Vorflugchecks)", doppelt == {"doppelt": [], "felder": 22}, doppelt)
            for s in seiten:
                texte = await s.knopf("vfschwellen0")
                b.pruefe(f"{s.name}: Knopf „Grenzen zurücksetzen“", texte == [tx("Grenzen zurücksetzen")], texte)
            await schritt("06c zurückgesetzt: wieder gelb", BEISPIEL, regel=gemerkt)

            # ---- 07 Zeile abwählen
            for s in seiten:
                await s.schalter("vfzeile", "noise")
            L = Lage(grund(("6 / 6", 0), ("14 / 48", 1), ("0 / 5", 2), ohne=("Noise",)), "Soll vom " + heute, "merken")
            await schritt("07 Zeile „Noise“ abgewählt: neun Zeilen, eine offen", L, regel={**gemerkt, "ohne": ["noise"]})
            for s in seiten:
                await s.schalter("vfzeile", "noise")
            await schritt("07b wieder gewählt", BEISPIEL, regel=gemerkt)

            # ---- 08 Waffe fehlt, Tür offen, Triebwerke aus, Störung. Mit den Triebwerken fällt der gemeldete Wasserstoff wie im echten
            # Spiel (Aufnahme vom 30.12.2026): Die Zeile steht dann ohne Wertung da und zählt nicht mit (seit 5.21.1).
            stand.spiel(wpn=SECHS[:5], doors="OPENED", pwr_eng=False, h2=0.13, ann={**HEIL, "cool": "MAJOR_ON"})
            SCHLECHT = Lage(grund(("5 / 6", 2), ("14 / 48", 1), ("0 / 5", 2), tuer=("offen", 1), anlagen=("aus: Triebwerke", 1), leuchten=("Störung: Kühlung", 2), h2=("unbekannt", -1)), "Soll vom " + heute, "merken")
            await schritt("08 Waffe fehlt, Tür offen, Triebwerke aus, Störung der Kühlung: sechs offen, drei davon rot, Wasserstoff ohne Wertung", SCHLECHT, regel=gemerkt)

            # ---- 09 Soll ersetzen: erst die Nachfrage
            FRAGE = Lage(grund(("5 / 6", 2), ("14 / 48", 1), ("0 / 5", 2), tuer=("offen", 1), anlagen=("aus: Triebwerke", 1), leuchten=("Störung: Kühlung", 2), h2=("unbekannt", -1)), "Soll vom " + heute, "frage")
            for s in seiten:   # je Ansicht für sich: Die Nachfrage verfällt nach dreieinhalb Sekunden
                await s.soll_knopf()
                await schritt(f"09 {s.name}: der erste Druck fragt nach, das Soll bleibt", FRAGE, regel=gemerkt, warte=3.0, nur=[s])
            await asyncio.sleep(4)
            await schritt("09b Nachfrage verfallen: nichts geändert", SCHLECHT, regel=gemerkt)
            for s in seiten:
                await s.soll_knopf()
                await s.pg.wait_for_timeout(300)
                await s.soll_knopf()
            stand.spiel(doors="CLOSED", pwr_eng=True, h2=0.98, ann=HEIL)
            ersetzt = {**ab_werk, "soll": [[SCHLUESSEL, 5, 14, 0]]}
            # Ein gemerktes Soll von 0 Noise gilt nicht als Soll: Dann zählt wieder der Bestand ab Werk
            NEU = Lage(grund(("5 / 5", 0), ("14 / 14", 0), ("0 / 10", 2)), "Soll vom " + heute, "gemerkt")
            KNAPP = "Wasserstoff knapp"   # eigene Meldung von Klassik und Leitstand

            async def nie_knapp(s, d):
                if s.art != "typ79c":
                    b.pruefe(f"{s.name}: abgeschaltetes Schiff, keine Meldung „{KNAPP}“", not any(m[0] == KNAPP for m in d["meldung"]["rufe"]), d["meldung"]["rufe"])
            await schritt("09c zweiter Druck ersetzt das Soll: fünf Waffen, 14 Decoys; Noise 0 zählt gegen den Bestand ab Werk", NEU, regel=ersetzt, extra=nie_knapp)

            # ---- 10 Abheben mit roter Zeile
            await asyncio.sleep(5.5)   # das Schiff muss fünf Sekunden gestanden haben (es steht seit Beginn, die Wartezeit sichert das ab)
            vorher = {}   # so viele Meldungen gab es je Ansicht schon
            for s in seiten:
                d = await s.bild() or {}
                vorher[s.art] = len(d.get("meld", [])) if s.art == "typ79c" else len(d.get("meldung", {}).get("rufe", []))
            stand.spiel(landed=False, gear=False)
            titel = "Vorflugcheck offen"

            async def hinweis(s, d):
                if s.art == "typ79c":
                    neu = [m for m in d["meld"][vorher[s.art]:] if m and m[0] == tx(titel)]
                    b.pruefe(f"{s.name}: genau eine Meldung im Fernschreiber, sie nennt die rote Zeile", len(neu) == 1 and neu[0][1:] == ["Noise 0 / 10"], d["meld"][vorher[s.art]:])
                else:
                    neu = [m for m in d["meldung"]["rufe"][vorher[s.art]:] if m[0] == titel]
                    b.pruefe(f"{s.name}: genau eine Meldung, sie nennt die rote Zeile", neu == [[titel, "Noise 0 / 10", "warn"]], d["meldung"]["rufe"][vorher[s.art]:])
            sichtbar = lambda liste: any(t.upper().startswith(tx(titel).upper()) and "NOISE 0 / 10" in t.upper() for t in liste)   # noqa: E731
            await schritt("10 Abheben mit roter Zeile: ein Hinweis", je={
                "klassik": {"meldung": {"da": sichtbar}}, "leitstand": {"meldung": {"da": sichtbar}},
                "typ79c": {"banner": {"art": "warn", "titel": tx(titel), "text": "Noise 0 / 10."}}}, extra=hinweis)
            LUFT = {"klassik": {"ansicht": "flight", "chip": {"da": False}, "fenster": {"da": True, "zeilen": [], "alt": lambda n: n > 0, "knopf": None, "kopf": lambda t: not t.upper().startswith(tx("Vorflugcheck").upper())}},
                    "leitstand": {"ansicht": "sheet", "feld": False, "quant": True},
                    "typ79c": {"blatt": "lage", "check": False, "kopf": "Anvil F7A Hornet Mk II", "zeilen": [], "daten": lambda n: n > 10, "gemalt": True}}
            await schritt("10b in der Luft: kein Check mehr, Klassik zeigt „Im Flug“, Leitstand den Quantumantrieb, Typ-79-C die Schiffsdaten", je=LUFT)
            stand.spiel(h2=0.15)   # jetzt läuft das Schiff: Der Wert zählt, sobald er drei Sekunden steht
            for s in seiten:
                if s.art == "typ79c":
                    continue
                for _ in range(40):
                    rufe = (await s.bild() or {}).get("meldung", {}).get("rufe", [])
                    if any(m[0] == KNAPP for m in rufe):
                        break
                    await asyncio.sleep(0.2)
                b.pruefe(f"{s.name}: laufendes Schiff mit wenig Wasserstoff, genau eine Meldung „{KNAPP}“", [m for m in rufe if m[0] == KNAPP] == [[KNAPP, "noch 15 %", "warn"]], rufe)

            async def kein_zweiter(s, d):
                rufe = d["meld"][vorher[s.art]:] if s.art == "typ79c" else d["meldung"]["rufe"][vorher[s.art]:]
                b.pruefe(f"{s.name}: es bleibt bei einem Hinweis", sum(1 for m in rufe if m and m[0] in (titel, tx(titel))) == 1, rufe)

            # ---- 11 wieder am Boden
            stand.spiel(landed=True, gear=True, h2=0.98)
            await schritt("11 gelandet: der Check steht wieder da", NEU, regel=ersetzt, extra=kein_zweiter)

            # ---- 12 gemerktes Soll in den Optionen, vergessen mit Nachfrage
            print("\n== 12 Optionen: das gemerkte Soll steht da und lässt sich mit Nachfrage vergessen", flush=True)
            for s in seiten:
                zeile = await s.lies("() => [...document.querySelectorAll('#optBody p.vfsoll')].map(p => p.textContent.trim())")
                soll_text = (f"Soll für Anvil F7A Hornet Mk II, Pilotensitz: 5 Waffen, 14 Decoys, 0 Noise, gemerkt am {heute}" if SPRACHE == "de"
                             else f"Reference for Anvil F7A Hornet Mk II, pilot seat: 5 weapons, 14 decoys, 0 noise, saved on {heute}")
                b.pruefe(f"{s.name}: Zeile des gemerkten Solls", zeile == [soll_text], zeile)
                texte = await s.knopf("vfsoll", 1)
                await s.pg.wait_for_timeout(4000)   # die Nachfrage verfällt
                r = await s.regel()
                b.pruefe(f"{s.name}: ein einzelner Druck vergisst nichts", texte == [tx("Dieses Soll vergessen")] and r is not None and r["soll"] == ersetzt["soll"], [texte, r and r["soll"]])
                texte = await s.knopf("vfsoll", 2)
                leer = await s.lies("() => { const e = document.getElementById('optVfLeer'); return e ? e.textContent.trim() : null; }")
                b.pruefe(f"{s.name}: zweiter Druck nach „Wirklich vergessen?“ vergisst das Soll", texte == [tx("Dieses Soll vergessen"), tx("Wirklich vergessen?")] and leer == tx("Noch kein Soll gemerkt."), [texte, leer])
            OHNE = Lage(grund(("5, kein Soll", -1), ("14 / 96", 2), ("0 / 10", 2)), "Soll ab Werk", "merken")
            await schritt("12b ohne eigenes Soll: wieder gegen den Bestand ab Werk", OHNE, regel=ab_werk)

            # ---- 13 ausschalten, einschalten
            for s in seiten:
                await s.schalter("vorflug", "an")
            AUS = {"klassik": {"ansicht": "flight", "chip": {"da": False}, "fenster": {"da": True, "zeilen": [], "alt": 8, "knopf": None, "kopf": lambda t: not t.upper().startswith(tx("Vorflugcheck").upper())}},
                   "leitstand": {"ansicht": "sheet", "feld": False, "quant": True},
                   "typ79c": {"blatt": "lage", "check": False, "kopf": "Anvil F7A Hornet Mk II", "zeilen": [], "daten": lambda n: n > 10}}
            await schritt("13 ausgeschaltet: Klassik zeigt die feste Liste „Vor dem Start“, Leitstand den Quantumantrieb, Typ-79-C die Schiffsdaten", je=AUS, regel={**ab_werk, "an": False})
            for s in seiten:
                await s.schalter("vorflug", "an")
            await schritt("13b eingeschaltet: der Check steht wieder da", OHNE, regel=ab_werk)

            # ---- 14 neu laden
            for s in seiten:
                await s.pg.reload()
            for s in seiten:
                await s.bereit(b)
            await schritt("14 Seite neu geladen: derselbe Stand", OHNE, regel=ab_werk)

            # ---- 15 eigenes Soll je Sitz
            stand.spiel(role="GUNNER")
            await schritt("15 Schützensitz: ohne eigenes Soll", OHNE, regel=ab_werk)
            for s in seiten:
                await s.soll_knopf()
            SITZ = Lage(grund(("5 / 5", 0), ("14 / 14", 0), ("0 / 10", 2)), "Soll vom " + heute, "gemerkt")
            await schritt("15b Soll am Schützensitz gemerkt", SITZ, regel={**ab_werk, "soll": [["anvl_hornet_f7a_mk2|GUNNER", 5, 14, 0]]})
            stand.spiel(role="PILOT")
            await schritt("15c Pilotensitz: Das Soll des Schützensitzes gilt hier nicht", OHNE, regel={**ab_werk, "soll": [["anvl_hornet_f7a_mk2|GUNNER", 5, 14, 0]]})

            # ---- 16 Platz ohne Waffensteuerung
            stand.spiel(wctl=False)
            STUMM = Lage(grund(("nicht gemeldet", -1), ("nicht gemeldet", -1), ("nicht gemeldet", -1)), "Soll ab Werk", None)
            await schritt("16 Platz ohne Waffensteuerung: Waffen, Decoys und Noise „nicht gemeldet“, kein Knopf", STUMM)
            stand.spiel(wctl=True)

            # ---- 17 alle Zeilen abgewählt
            for s in seiten:
                await s.pg.evaluate("() => { for (const [k] of VORFLUG.ZEILEN) VORFLUG.setzeZeile(k, false); }")
                await s.schalter("vfzeile", "schild")   # ein echter Klick wählt eine Zeile, der zweite wählt sie wieder ab: Danach ist keine mehr gewählt
                await s.schalter("vfzeile", "schild")
            await schritt("17 alle Zeilen abgewählt: wie ausgeschaltet", je=AUS, regel={"an": True, "ohne": ["schild", "rumpf", "h2", "qt", "waffen", "decoy", "noise", "tuer", "anlagen", "leuchten"]})
            for s in seiten:
                await s.pg.evaluate("() => { for (const [k] of VORFLUG.ZEILEN) VORFLUG.setzeZeile(k, true); }")
                await s.schalter("vfzeile", "noise")
                await s.schalter("vfzeile", "noise")
            await schritt("17b alle wieder gewählt", OHNE)

            # ---- 17c lange Werte: ein Schiff, zu dem es keinen Bestand ab Werk gibt, mit zwölf Waffen und dreistelligem Vorrat, dazu
            # Störungen an allen Anlagen (die der Triebwerke ruht im NAV-Modus, die Radarleuchte zählt nicht). Kein Feld darf etwas davon abschneiden: Von fünf
            # Störungen stehen zwei Namen da, der Rest als Zahl.
            alle = {k: "MAJOR_ON" for k in ("pwr", "cool", "thr", "wpn", "shld", "qdrv", "radr")}
            stand.spiel(cls="XXXX_Pruefstand_Mk9", name="Prüfstand Mk IX", wpn=[f"KLWE_LaserRepeater_S3_8343003735{i:02d}" for i in range(12)], decoy=120, noise=24, ann=alle)
            LANG = Lage(grund(("12, kein Soll", -1), ("120, kein Soll", -1), ("24, kein Soll", -1), leuchten=("Störung: Energie, Kühlung, +3", 2)), "kein Soll gemerkt", "merken")
            await schritt("17c Schiff ohne Bestand ab Werk, zwölf Waffen, fünf Störungen: jeder Wert steht überall ganz da", LANG)
            stand.spiel(cls=F7A["cls"], name=F7A["name"], wpn=SECHS[:5], decoy=14, noise=0, ann=HEIL)
            await schritt("17d zurück im Beispielschiff", OHNE)

            # ---- 18 Leitstand, Blatt „Flug“
            await leitstand.pg.evaluate("() => pickView('flight')")
            await schritt("18 Leitstand, Blatt „Flug“: das Feld „Checkliste“ zeigt den Check", je={"leitstand": {"ansicht": "flight", "feld": True, "fenster": OHNE.fenster()}}, nur=[leitstand])

            print("\n== Meldungen der Seiten", flush=True)
            for s in seiten:
                b.pruefe(f"{s.name}: keine Fehler in der Seite", not s.fehler, s.fehler[:4])
            await browser.close()


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bilder")
    ap.add_argument("--programm")
    ap.add_argument("--sprache", choices=["de", "en"])
    arg = ap.parse_args()
    b = Bericht()
    for sprache in ([arg.sprache] if arg.sprache else ["de", "en"]):
        await lauf(sprache, arg, b)
    print(f"\n{b.gut} bestanden, {b.schlecht} fehlgeschlagen", flush=True)
    return 1 if b.schlecht else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
