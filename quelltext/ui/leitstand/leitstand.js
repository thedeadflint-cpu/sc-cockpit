/* ======================================================================
   Leitstand: die Blätter. Jeder Reiter ist ein festes Blatt, das im Ganzen
   skaliert wird. Links (im Hochformat oben) steht bei allen Schiffsblättern
   die Hauptanzeige: Kopf, Reiter, Meldetafel und Anlagenschema. Rechts
   (unten) stehen die Felder des Reiters. Gebaut wird jedes Feld einmal;
   danach ändert die Anzeige nur, was sich geändert hat. Das Blatt lädt
   nichts nach und sendet nichts. Tasten lösen genau eine Aktion je Klick
   aus, über denselben Weg wie die Fenster (data-act).
   Maße und Farben stammen aus dem Entwurf (Hochformat 1080 × 1920); das
   Querformat ordnet dieselben Felder in zwei Spalten an.
   ====================================================================== */
LS = (() => {
  const BG = "#0A2029", FELD = "#0E2A35", RASTER = "#1F4753", LINE = "#D8F3EC", MID = "#86BFC1", STILL = "#3E6B75", PAPER = "#CDE8E0", AMBER = "#FFB347", GLUT = "#FF6A3C", FLOW = "#62E6F2";
  const MASS = {hoch: [1080, 1920], quer: [2092, 1054]};
  /* Die Blätter. z: Zeilen [Höhe, [Feld, x, Breite]…] im Block des Reiters (988 breit, 854 hoch, im Querformat 884: dort wachsen
     die Abstände; "*" nimmt den Rest). l: Felder [Feld, x, y, Breite, Höhe], die an die Stelle von Meldetafel und Anlagenschema
     treten (988 × 724). Ein Feld „f:name“ zeigt das Fenster name der klassischen Ansicht, auf das Maß des Blatts gebracht:
     So hat jeder Wert und jeder Knopf der Fenster seinen festen Platz, und was dort dazukommt, erscheint auch hier.
     Jedes Feld bekommt Passermarken an den Ecken. */
  const FUSS = k => [176, [k, 0, 330], ["auf", 342, 330], ["schrift", 684, 304]];
  const SEITEN = {
    sheet: {z: [[392, ["riss", 0, 566], ["polar", 578, 410]], [262, ["inst", 0, 988]], FUSS("quant")]},
    flight: {z: [[262, ["inst", 0, 988]], [248, ["f:ifcs", 0, 566], ["f:doors", 578, 410]], [140, ["f:pil", 0, 988]], FUSS("f:chk")]},
    combat: {z: [[392, ["f:weap", 0, 566], ["lage", 578, 410]], [262, ["f:msl", 0, 566], ["f:threat", 578, 410]], FUSS("zust")]}, // Lage: das geflogene Schiff von oben in seinen Schilden
    // Interdiction und EMP: nur auf Schiffen mit Quantum-Störgerät oder EMP (gemeinsam.js: GERAET). Geräte ab Werk, Reichweiten, eigene Uhr, Prüfliste.
    inter: {z: [[392, ["geraet", 0, 566], ["ringe", 578, 410]], [262, ["uhr", 0, 566], ["check", 578, 410]], FUSS("zust")]},
    turret: {z: [[392, ["f:weap", 0, 566], ["polar", 578, 410]], [262, ["f:qt", 0, 988]], FUSS("zust")]},
    scan: {z: [[392, ["f:scan", 0, 988]], [262, ["inst", 0, 988]], FUSS("zust")]},
    mining: {z: [[392, ["f:mine", 0, 566], ["polar", 578, 410]], [262, ["inst", 0, 988]], FUSS("zust")]}, // Bergbau ist ein Tastenfeld: daneben stehen die Schilde
    salvage: {z: [[392, ["f:salv", 0, 988]], [262, ["inst", 0, 988]], FUSS("zust")]},
    refuel: {z: [[392, ["f:refuel", 0, 988]], [262, ["inst", 0, 988]], FUSS("zust")]},
    nav: {z: [[160, ["f:qt", 0, 988]], [262, ["f:spec", 0, 566], ["f:fuel", 578, 410]], [220, ["f:rec", 0, 988]], FUSS("zust")]},
    foot: {l: [["f:char", 0, 0, 988, 724]], z: [[240, ["f:act", 0, 988]], [120, ["f:env", 0, 988]], [150, ["f:perf", 0, 566], ["f:srv", 578, 410]], [120, ["f:log", 0, 988]], FUSS("konto")]},
    trade: {l: [["f:trp", 0, 0, 988, 724]], z: [[306, ["f:trl", 0, 988]], [348, ["f:trf", 0, 988]], FUSS("konto")]},
    inv: {l: [["f:bpl", 0, 0, 988, 724]], z: [["*", ["f:flt", 0, 988]], FUSS("konto")]}};
  /* Reduzierte Kampfansicht (Testfunktion, GEFECHT in gemeinsam.js): Eingeschaltet zeigen Kampf und Turret dieses Blatt statt ihres
     gewohnten. Links bleiben Meldetafel und Anlagenschema. Rechts steht das Fahrzeug groß in seinen Schildflächen, daneben sechs große
     Werte, darunter flach die Raketenabwehr und der Boost. Gelb und Rot folgen in diesen Feldern den Warnschwellen aus den Optionen. */
  const GEF = {z: [[500, ["rklage", 0, 566], ["rkwerte", 578, 410]], [154, ["f:threat", 0, 566], ["rkboost", 578, 410]], FUSS("zust")]};
  /* Vorflugcheck (VORFLUG in gemeinsam.js): Steht das Schiff am Boden, zeigt die Übersicht unten links die Checkliste mit dem
     Vorflugcheck statt des Quantumantriebs, der am Boden nichts zu melden hat. Nach dem Abheben steht der Antrieb wieder da.
     Wann gewechselt wird, entscheidet die Ansicht (decideView in klassik.html) und sagt es mit boden(an): erst wenn der Zustand
     eine Sekunde hält, damit das Blatt nicht mit jeder Meldung umbaut. */
  const BODEN = {z: [SEITEN.sheet.z[0], SEITEN.sheet.z[1], FUSS("f:chk")]};
  let amBoden = false; const boden = an => { amBoden = !!an; };
  const blattVon = v => (v === "combat" || v === "turret") && GEFECHT.an() ? GEF : v === "sheet" && amBoden ? BODEN : SEITEN[v];
  const REM = 10;
  /* Karten über dem Blatt: die Nachfrage „Gelandet. Wartung?“ und der Abwehrhinweis der klassischen Ansicht. Auf den Blättern liegen sie
     unten rechts über Auftrag und Schriftfeld (zusammen 646 Pixel breit), wo sie am wenigsten verdecken. */
  const KARTEN = ["svc", "thrCard"], KARTE_B = 646; // so viele Pixel des Blatts misst ein rem der gezeigten Fenster: so groß wie in der klassischen Ansicht auf 1080 Punkten Breite
  const MELD = [["pwr", "PWR", LX("Energie", "Power")], ["wpn", "WPN", "Waffen"], ["thr", "THR", "Schub"], ["shld", "SHLD", "Schild"], ["cool", "COOL", "Kühlung"],
                ["qdrv", "QDRV", "Quantum"], ["radr", "RADR", "Erfasst"], ["prox", "PROX", "Nähe"], ["hit", "HIT", "Treffer"], ["misl", "MISL", "Rakete"]];
  // Abgänge Q1 bis Q10: [Kürzel, Titel, Feld in vehicle.state.power, Meldung in annunciators, Aktion]. Links fünf, rechts fünf.
  const ABG = [["cool", "Kühler", "coolers", "cool", ""], ["shg", "Schildgenerator", "shieldGenerators", "shld", "v_power_toggle_shields"], ["she", "Schildemitter", "shieldEmitters", "shld", ""],
               ["life", "Lebenserhaltung", "lifeSupport", "", ""], ["thr", "Triebwerke", "engines", "thr", "v_power_toggle_thrusters"],
               ["wpn", "Waffen", "weapons", "wpn", "v_power_toggle_weapons"], ["sens", "Sensoren", "sensors", "radr", ""], ["grav", "Schwerkraft", "gravityGenerators", "", ""],
               ["res", "Reserve", "", "", ""], ["qd", "Quantumantrieb", "", "qdrv", ""]];
  const REIHEN = [196, 278, 360, 442, 524];
  // Acht Tasten je Blatt. Das Blatt Flug zeigt Flugmodus und VTOL statt Schilde und Waffen (vierte Angabe: 1 = nur dort, 0 = dort nicht).
  const TASTEN = [["mm", LX("Flugmodus", "Mode"), "v_master_mode_cycle", 1], ["gear", LX("Fahrwerk", "Gear"), "v_toggle_landing_system"], ["vtol", "VTOL", "v_vtol_toggle", 1], ["licht", "Licht", "v_lights"], ["tuer", "Türen", "v_toggle_all_doors"],
                  ["schloss", "Schlösser", "v_toggle_all_doorlocks"], ["shd", "Schilde", "v_power_toggle_shields", 0], ["wpn", "Waffen", "v_power_toggle_weapons", 0], ["thr", "Triebwerke", "v_power_toggle_thrusters"], ["qm", "Quantum", "v_set_quantum_mode"]];
  // Rollen stehen in der Schiffstabelle englisch. Im deutschen Blatt stehen sie deutsch, unbekannte bleiben, wie sie sind.
  const ROLLE = {"Anti-Air": "Flugabwehr", "Anti-Vehicle": "Fahrzeugabwehr", "Bomber": "Bomber", "Cargo": "Fracht", "Cleaning": "Reinigung", "Combat": "Kampf", "Corvette": "Korvette", "Destroyer": "Zerstörer",
    "Dropship": "Landungsschiff", "Expedition": "Expedition", "Fabrication": "Fertigung", "Frigate": "Fregatte", "Generalist": "Allrounder", "Gun Ship": "Kanonenboot", "Gunship": "Kanonenboot",
    "Heavy Bomber": "Schwerer Bomber", "Heavy Dropship": "Schweres Landungsschiff", "Heavy Fighter": "Schwerer Jäger", "Heavy Freight": "Schwerer Frachter", "Heavy Gunship": "Schweres Kanonenboot",
    "Heavy Refueling": "Schwerer Tanker", "Heavy Salvage": "Schwere Bergung", "Heavy Tank": "Schwerer Panzer", "Interceptor": "Abfangjäger", "Interdiction": "Abfangschiff", "Light Carrier": "Leichter Träger",
    "Light Fighter": "Leichter Jäger", "Light Freight": "Leichter Frachter", "Light Mining": "Leichter Bergbau", "Light Refueling": "Leichter Tanker", "Light Salvage": "Leichte Bergung",
    "Light Science": "Leichte Forschung", "Light Tank": "Leichter Panzer", "Luxury Touring": "Luxusreisen", "Medical": "Medizin", "Medium Data": "Mittlerer Datentransport", "Medium Fighter": "Mittlerer Jäger",
    "Medium Freight": "Mittlerer Frachter", "Medium Mining": "Mittlerer Bergbau", "Medium Salvage": "Mittlere Bergung", "Mining": "Bergbau", "Modular": "Modular", "Passenger": "Passagiere",
    "Pathfinder": "Erkunder", "Racing": "Rennen", "Recovery": "Abschleppen", "Reporting": "Berichterstattung", "Snub Carrier": "Beiboot-Träger", "Snub Fighter": "Beiboot-Jäger", "Starter": "Einsteiger",
    "Stealth Bomber": "Tarnbomber", "Stealth Fighter": "Tarnjäger", "Touring": "Reisen", "Transport": "Transport"};
  /* Allgemeine Umrisse für Fahrzeuge ohne eigenen Umriss in der Tabelle (umrisse.js): halbes Fahrzeug, wird gespiegelt.
     Eigene Zeichnungen, kein Abbild eines bestimmten Schiffs. y0, y1 und halb nennen die gezeichnete Länge und halbe Breite,
     damit der Umriss auf das Seitenverhältnis des Fahrzeugs gebracht werden kann. */
  const UMRISS = {
    schiff: {y0: -236, y1: 222, halb: 246, fy: 104, hx: 92,
      rumpf: "M0 -236L10 -228L22 -176L30 -128L50 -104L56 -52L60 -36L118 -6L236 104L246 160L220 176L150 134L104 150L108 206L92 222L56 222L48 190L24 190L20 212L0 212",
      linien: "M0 -200L12 -190L18 -146L12 -116L0 -110M0 -160H16M30 -128L24 -60L38 8L48 190M56 -52L40 20M118 -6L104 150M176 48L150 134M236 104L220 176M106 128L150 112L212 150M58 222L62 240H86L90 222",
      arme: "M144 36H156V16H144ZM150 16V-48M196 84H204V136H196ZM182 72H190V124H182Z", flamme: "M66 248V262M74 248V272M82 248V262",
      mitte: "M0 42L15.6 51V69L0 78L-15.6 69V51ZM-12 100H12V132H-12Z", bug: -214},
    boden: {y0: -228, y1: 228, halb: 246, fy: -150, hx: 150,
      rumpf: "M0 -228L96 -228L150 -196L164 -150L164 172L140 216L96 228L0 228",
      linien: "M0 -170H120L140 -120V-40H0M0 40H140V170H0M164 -150H206V-64H164M164 84H206V170H164M206 -150H246V-64H206M206 84H246V170H206",
      arme: "M40 -120H100V-70H40Z", flamme: "", mitte: "M-30 -10H30V26H-30ZM0 -10V-96", bug: -206}};
  let root = null, blatt = null, lage = "", massstab = 1, rollt = false, zaehler = 0, frisch = true, leer = null, seite = "sheet", haupt = true, da = new Set();
  const FELDER = {}; // die gebauten Felder des Blatts
  const E = {};
  const el = id => E[id] || (E[id] = document.getElementById("ls" + id));
  // Dezimalkomma, Punkt und Doppelpunkt zwischen Ziffern rücken in der Festbreitenschrift enger zusammen
  const eng = s => esc(s).replace(/(\d)([,.:])(?=\d)/g, '$1<span class="eg">$2</span>');
  // Setzer: schreiben nur, wenn sich der Wert geändert hat
  // passend = [größte, kleinste Schrift in Pixel]: Der Text schrumpft, bis er in sein Feld passt.
  function fasse(e, passend) { let fs = passend[0]; e.style.fontSize = ""; while (e.scrollWidth > e.clientWidth + 1 && fs > passend[1]) { fs--; e.style.fontSize = fs + "px"; } }
  function tx(id, t, passend) { const e = el(id); if (e && e._t !== t) { e._t = t; e.textContent = T(t); if (passend) fasse(e, passend); } }
  function nm(id, t) { const e = el(id); if (e && e._t !== t) { e._t = t; e.innerHTML = eng(T(t)); } }
  function ht(id, h) { const e = el(id); if (e && e._t !== h) { e._t = h; e.innerHTML = h; } }
  function kl(id, k) { const e = el(id); if (e && e._k !== k) { e._k = k; e.setAttribute("class", k); } }
  function at(id, a, v) { const e = el(id), kk = "_a" + a; if (e && e[kk] !== v) { e[kk] = v; e.setAttribute(a, v); } }
  function sty(id, p, v) { const e = el(id), kk = "_s" + p; if (e && e[kk] !== v) { e[kk] = v; e.style.setProperty(p, v); } }
  function zeig(id, an) { const e = el(id); if (!e || e._h === !an) return false; e._h = !an; e.toggleAttribute("hidden", !an); return true; } // als Attribut: an SVG-Elementen gibt es die Eigenschaft hidden nicht
  function balken(id, v, art) { const e = el(id); if (!e) return; const w = v === undefined ? "0%" : (clamp01(v) * 100).toFixed(1) + "%", k = art || ""; if (e._w !== w) { e._w = w; e.style.width = w; } if (e._k !== k) { e._k = k; e.className = k; } }
  const proz = v => v === undefined ? "—" : NF0.format(clamp01(v) * 100) + " %";
  const stufe = v => { const s = en(v, "ANNUNCIATOR_STATE_"); return s.startsWith("MAJOR") ? 2 : s.startsWith("MINOR") ? 1 : s === "OFF" ? -1 : s === "NOMINAL" ? 0 : -2; };
  const blinkt = v => en(v, "ANNUNCIATOR_STATE_").endsWith("FLASHING");

  /* ---------- Bausteine ---------- */
  const A = (x, y, w, h, kls, innen, mehr = "") => `<div class="la${kls ? " " + kls : ""}"${mehr} style="left:${x}px;top:${y}px${w != null ? `;width:${w}px` : ""}${h != null ? `;height:${h}px` : ""}">${innen}</div>`;
  const reiter = (t, zusatz) => `<div class="ltab"><span>${t}</span>${zusatz ? `<span class="mo">${zusatz}</span>` : ""}</div>`;
  const bar = id => `<div class="lbar"><i id="ls${id}"></i></div>`;
  const kv = (a, id) => `<div class="kv"><span class="u">${a}</span><span id="ls${id}">—</span></div>`;
  const kv3 = (a, id) => `<div class="kv k3z"><span class="u">${a}</span><span class="dt" id="ls${id}D"></span><span id="ls${id}">—</span></div>`; // mit Zusatz vor dem Wert
  const marke = (x, y, id) => `<svg class="la ltri" id="lsT_${id}" hidden role="img" width="26" height="24" viewBox="0 0 26 24" style="left:${x}px;top:${y}px"><path d="M13 2L25 23H1Z" stroke="${BG}" stroke-width="1.5" stroke-linejoin="round"/><text x="13" y="20" font-size="12" font-weight="700" text-anchor="middle" fill="${BG}"></text></svg>`;

  function rahmen(l, felder) {
    const [W, H] = MASS[l]; let m = "";
    for (const [x, y, w, h] of felder) for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) m += `M${cx - 6} ${cy}H${cx + 6}M${cx} ${cy - 6}V${cy + 6}`;
    return `<svg aria-hidden="true" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none"><rect x="10" y="10" width="${W - 20}" height="${H - 20}" stroke="${MID}" stroke-width="2"/><rect x="34" y="34" width="${W - 68}" height="${H - 68}" stroke="${MID}"/>`
      + `<path d="M10 58V10H58M${W - 58} 10H${W - 10}V58M${W - 10} ${H - 58}V${H - 10}H${W - 58}M58 ${H - 10}H10V${H - 58}" stroke="${LINE}" stroke-width="4" stroke-linecap="square"/><path d="${m}" stroke="${LINE}"/></svg>`;
  }

  function kopf() {
    const bahn = `<svg aria-hidden="true" width="46" height="46" viewBox="0 0 46 46" fill="none"><circle cx="23" cy="23" r="21" stroke="${STILL}"/><circle cx="23" cy="23" r="13" stroke="${MID}" stroke-dasharray="2 3"/><circle cx="23" cy="23" r="3.5" fill="${LINE}"/><circle cx="37.8" cy="8.2" r="4.5" fill="${FELD}" stroke="${LINE}" stroke-width="1.5"/><circle cx="37.8" cy="8.2" r="1.5" fill="${FLOW}"/></svg>`;
    return A(0, 0, 500, 92, "lpap kS", `<div class="k1"><b class="u" id="lsArt">Schiff</b><span id="lsMasse"></span></div><div id="lsName" class="u">Kein Fahrzeug</div><div class="k3 mo"><span id="lsRolle" class="u"></span><span class="pl u" id="lsCrew" hidden></span><span class="pl u" id="lsLand" hidden>Gelandet</span></div>`)
      + A(512, 0, 280, 92, "lpl kO", `<div class="ko"><div class="lb">Standort</div><div id="lsOrt" class="u">—</div></div>${bahn}<div class="k3 mo"><span id="lsPfad" class="u"></span><span class="pl2 u" id="lsJur" hidden></span></div>`)
      + A(804, 0, 184, 92, "lpl kM", `<div class="k1 lb"><span>Modus</span><span id="lsLive" class="lv"><i></i><span id="lsLiveT">Starte</span></span></div><div id="lsModus" class="u">—</div><div class="k3 mo"><span class="pm" id="lsMM" hidden></span><span id="lsMMs" class="u"></span></div>`, ' id="lsKM"');
  }

  function leisteBau() {
    const ic = 'aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
    const t = [["auto", "Auto"], ...VIEWS.map(v => [v[0], v[1]])].map(([v, l]) => `<button type="button" class="lt" data-v="${v}"${v === "inter" ? " hidden" : ""}>${l}</button>`).join("");
    return `<div class="ltabs">${t}</div><div class="ltr"><button type="button" class="lt lu" id="lsUpd" hidden><b id="lsUpdV"></b><span class="mo">Update</span></button><button type="button" class="lt ld" id="lsDc" hidden aria-label="Discord"><svg ${ic} width="18" height="18"><path d="M9 4h6v8a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4"/></svg><span class="mo" id="lsDcN"></span></button>`
      + `<button type="button" class="lt lm" id="lsRec" aria-label="Flugschreiber" title="Flugschreiber: die letzten Minuten als Kurven und Ereignisliste"><svg ${ic} width="20" height="20"><path d="M3 16l5-6 4 3 5-8 4 5M3 21h18"/></svg></button>`
      + `<button type="button" class="lt lm" id="lsSperre" aria-label="Bedienung sperren" title="Bedienung sperren"><svg ${ic} width="18" height="18"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg></button>`
      + `<button type="button" class="lt lm" id="lsMenu" aria-label="Optionen" title="Optionen"><svg ${ic} width="20" height="20"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>`;
  }

  const meldBau = () => MELD.map(([k, code, l]) => `<div class="lme n" id="lsA_${k}"><div><span class="mc">${code}</span><i></i></div><span class="ml mo u">${l}</span></div>`).join("");

  function schemaBau() {
    const sch = (cx, cy) => `<path class="dr" d="M${cx - 22} ${cy}H${cx - 12}M${cx + 12} ${cy}H${cx + 22}"/><path class="b zu" d="M${cx - 12} ${cy}H${cx + 12}"/><path class="b auf" d="M${cx - 12} ${cy}L${cx + 9} ${cy - 11}"/><circle class="k" cx="${cx - 12}" cy="${cy}" r="4"/><circle class="k" cx="${cx + 12}" cy="${cy}" r="4"/>`;
    const pumpe = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="11.5" fill="${FELD}" stroke="${LINE}" stroke-width="2"/><path d="M${cx + (r ? -4 : 4)} ${cy - 6.5}L${cx + (r ? 6 : -6)} ${cy}L${cx + (r ? -4 : 4)} ${cy + 6.5}Z" fill="${LINE}"/>`;
    const ventil = (cx, cy) => `<path d="M${cx - 12} ${cy - 8}L${cx} ${cy}L${cx - 12} ${cy + 8}ZM${cx + 12} ${cy - 8}L${cx} ${cy}L${cx + 12} ${cy + 8}Z" fill="${FELD}" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/>`;
    let s = `<svg class="la" aria-hidden="true" width="988" height="656" viewBox="0 0 988 656" fill="none" style="left:0;top:0">`;
    s += `<g id="lsQ0" class="fd na"><path class="dr" d="M494 110V129M494 153V164"/><path class="b zu" d="M494 129V153"/><path class="b auf" d="M494 153L483 132"/><circle class="k" cx="494" cy="129" r="4"/><circle class="k" cx="494" cy="153" r="4"/></g>`;
    REIHEN.forEach((y, i) => {
      s += `<g id="lsQ${i + 1}" class="fd na"><path class="dr l" d="M490 ${y}H454M410 ${y}H358"/><path class="pf" d="M351 ${y}l8 -4v8Z"/>${sch(432, y)}</g><path class="mw" d="M150 ${y}H130"/>`;
      s += `<g id="lsQ${i + 6}" class="fd na"><path class="dr l" d="M498 ${y}H534M578 ${y}H630"/><path class="pf" d="M637 ${y}l-8 -4v8Z"/>${sch(556, y)}</g><path class="mw" d="M838 ${y}H858"${i === 3 ? ' id="lsMw_res" hidden' : ""}/>`;
    });
    s += "</svg>";
    /* Fließende Leitungen (Treibstoff, Kühlkreis). Jedes gerade Stück ist ein Ausschnitt (.fs) mit einem eigenen kleinen Bild, das um eine
       Musterlänge länger ist als der Ausschnitt. In der Stufe „Voll“ schiebt der Browser dieses Bild als Ganzes weiter (leitstand.css: lsfl,
       lsfr, lsfo, lsfu); das erledigt die Grafikkarte. Bis 5.12 lief das Muster über stroke-dashoffset im großen Bild des Schemas: Das
       rechnet der Browser selbst, 60-mal je Sekunde, und vermisst dabei jedes Mal das Blatt.
       stueck: von (x1, y1) nach (x2, y2) in Flussrichtung, b breit, per = Länge des Strichmusters, s0 = Weg vom Anfang der Leitung bis
       hierher (damit das Muster über die Ecke hinweg stimmt), v und n = Überstand an Anfang und Ende (an einer Ecke die halbe Breite). */
    const stueck = (x1, y1, x2, y2, b, per, s0, v, n) => {
      const quer = y1 === y2, r = Math.sign(quer ? x2 - x1 : y2 - y1), lang = Math.abs(quer ? x2 - x1 : y2 - y1) + v + n, P = 18, d = b + 2, c = d / 2, L = lang + P;
      const ab = (((s0 - v - P) % per) + per) % per; // Stand des Musters am Anfang des Strichs
      const x = quer ? Math.min(x1 - r * v, x2 + r * n) : x1 - c, y = quer ? y1 - c : Math.min(y1 - r * v, y2 + r * n);
      const weg = quer ? (r > 0 ? `M0 ${c}H${L}` : `M${L} ${c}H0`) : (r > 0 ? `M${c} 0V${L}` : `M${c} ${L}V0`);
      return `<div class="la fs" style="left:${x}px;top:${y}px;width:${quer ? lang : d}px;height:${quer ? d : lang}px"><svg class="la fg${quer ? (r > 0 ? "r" : "l") : (r > 0 ? "u" : "o")}" aria-hidden="true" width="${quer ? L : d}" height="${quer ? d : L}" fill="none" style="left:${quer && r > 0 ? -P : 0}px;top:${!quer && r > 0 ? -P : 0}px"><path class="fz" d="${weg}" stroke-dashoffset="${ab}"/></svg></div>`;
    };
    const klein = (x, y, w, h, innen) => `<svg class="la" aria-hidden="true" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" fill="none" style="left:${x}px;top:${y}px">${innen}</svg>`; // ein Ausschnitt des Schemas als eigenes Bild
    s += `<div id="lsFh" class="fl">${stueck(372, 604, 250, 604, 4, 18, 0, 0, 2)}${stueck(250, 604, 250, 567, 4, 18, 122, 2, 0)}${klein(240, 549, 20, 20, '<path class="pf" d="M250 551l-8 16h16Z"/>')}</div>`;
    s += `<div id="lsFq" class="fl">${stueck(616, 604, 738, 604, 4, 18, 0, 0, 2)}${stueck(738, 604, 738, 567, 4, 18, 122, 2, 0)}${klein(728, 549, 20, 20, '<path class="pf" d="M738 551l-8 16h16Z"/>')}</div>`;
    s += `<div id="lsKk" class="kk">${stueck(217, 170, 217, 54, 2, 9, 0, 0, 1)}${stueck(217, 54, 355, 54, 2, 9, 116, 1, 0)}${stueck(364, 82, 283, 82, 2, 9, 0, 0, 1)}${stueck(283, 82, 283, 161, 2, 9, 81, 1, 0)}`
      + `${klein(353, 48, 12, 12, '<path class="pf" d="M363 54l-8 -4v8Z"/>')}${klein(277, 159, 12, 12, '<path class="pf" d="M283 169l-4 -8h8Z"/>')}</div>`;
    // Pumpen und Ventile liegen über den Leitungen
    s += klein(276, 590, 74, 28, pumpe(336, 604, 0) + ventil(290, 604)) + klein(638, 590, 74, 28, pumpe(652, 604, 1) + ventil(698, 604));
    const karte = (x, y, k, titel) => A(x, y - 26, 200, 52, "lc na", `<i class="lamp"></i><span class="ct mo"><b id="lsCt_${k}">${titel}</b><br><span id="lsCs_${k}" class="u">—</span></span>`, ` id="lsC_${k}"`);
    const feld = (x, y, innen, mehr) => A(x, y - 26, 114, 52, "lmf mo", innen, mehr);
    // Q9 trägt auf Schiffen mit Quantum-Störgerät oder EMP das Gerät: Sein Messfeld nennt die Reichweiten ab Werk und steht nur dann da.
    const mg = i => `<div class="mr" id="lsMr_res${i}"><span class="u" id="lsM_res${i}n"></span><span id="lsM_res${i}" class="mv">—</span></div>`;
    const mz = (a, id) => `<div class="mr"><span class="u">${a}</span><span id="ls${id}" class="mv">—</span></div>`;
    const flaeche = i => `<div class="lfc" id="lsFc${i}"><div><i id="lsFb${i}"></i></div><span id="lsFn${i}"></span></div>`;
    const links = [mz("Meldung", "M_coolk") + `<span id="lsM_cool" class="mv u">—</span>`, mz("Ab Werk", "M_shHp") + bar("M_sh"), `<div class="lfs">${[0, 1, 2, 3].map(flaeche).join("")}</div>`, mz("O₂", "M_o2") + bar("M_o2b"), mz("Boost", "M_bo") + bar("M_bob")];
    const rechts = [mz("Bereit", "M_wr") + mz("Täuschk.", "M_cm"), mz("Radar", "M_radr") + mz(LX("Nähe", "Prox."), "M_prox"), mz("Feld", "M_g") + bar("M_gb"), mg(0) + mg(1), mz("Spule", "M_sp") + mz("Kalibr.", "M_ka")];
    let h = A(12, 556, 964, 92, "lband", "") + A(490, 164, 8, 368, "lbus na", "", ' id="lsBus"') + s;
    REIHEN.forEach((y, i) => {
      h += karte(150, y, ABG[i][0], ABG[i][1]) + feld(16, y, links[i]) + A(412, y - 33, 40, 16, "ltag mo", "Q" + (i + 1));
      h += karte(638, y, ABG[i + 5][0], ABG[i + 5][1]) + feld(858, y, rechts[i], i === 3 ? ' id="lsMf_res" hidden' : "") + A(536, y - 33, 40, 16, "ltag mo", "Q" + (i + 6));
      h += marke(337, y - 39, ABG[i][0]) + marke(825, y - 39, ABG[i + 5][0]);
      for (const [n, cx] of [[i, 432], [i + 5, 556]]) if (ABG[n][4]) h += `<button type="button" class="la lq" data-act="${ABG[n][4]}" style="left:${cx - 26}px;top:${y - 16}px;width:52px;height:30px" title="${ABG[n][1]} schalten" aria-label="${ABG[n][1]} schalten"></button>`;
    });
    // Das Kraftwerk-Zeichen: Außenring und Kern stehen, nur der Strichring dazwischen dreht sich. Er ist ein eigenes Bild über dem Zeichen,
    // damit ihn die Grafikkarte dreht (leitstand.css: .rt). Als Kreis im selben Bild musste der Browser das Zeichen in jedem Bild neu malen.
    const reaktor = `<span class="rk"><svg aria-hidden="true" width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="currentColor"><circle cx="22" cy="22" r="20" stroke-width="2"/><circle cx="22" cy="22" r="6" fill="currentColor" stroke="none"/></svg>`
      + `<svg class="rt" aria-hidden="true" width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="currentColor"><circle cx="22" cy="22" r="13.5" stroke-width="3" stroke-dasharray="10 11.2"/></svg></span>`;
    h += A(364, 26, 260, 84, "lc na", `${reaktor}<span class="ct mo"><b>Kraftwerk</b><br><span id="lsCs_pp" class="u">—</span></span>`, ' id="lsC_pp"') + marke(611, 13, "pp");
    h += `<button type="button" class="la lq" id="lsQ0b" data-act="v_power_toggle" data-confirm="1500" style="left:472px;top:115px;width:44px;height:52px" title="Hauptschalter: zum Ausschalten gedrückt halten" aria-label="Hauptschalter: zum Ausschalten gedrückt halten"><i class="hp"></i></button>`;
    h += A(372, 564, 112, 80, "ltank", `<span class="mo"><b>Wasserstoff</b><br><span id="lsH2">—</span></span>`, ' id="lsTh"') + A(504, 564, 112, 80, "ltank", `<span class="mo"><b>Quantum</b><br><span id="lsQf">—</span></span>`, ' id="lsTq"');
    h += A(322, 571, 28, 16, "ltag mo", "P1") + A(276, 574, 28, 16, "ltag mo", "V1") + A(638, 571, 28, 16, "ltag mo", "P2") + A(684, 574, 28, 16, "ltag mo", "V2") + A(434, 133, 34, 16, "ltag mo", "Q0") + A(512, 133, 130, 16, "ltag li mo u", "Sammelschiene");
    h += A(222, 30, 140, 16, "mo u", "", ' id="lsKkT"') + A(24, 562, 120, 18, "lb", "Treibstoff");
    h += A(16, 44, 190, 76, "labg", `<span class="lb">Abgänge</span><div><div><b class="mo" id="lsNein">—</b><span class="mo u">Ein</span></div><div><b class="mo dm" id="lsNaus">—</b><span class="mo u">Aus</span></div><div><b class="mo dm">1</b><span class="mo u" id="lsNres">Reserve</span></div></div>`);
    const probe = (f, w, d) => `<svg aria-hidden="true" width="44" height="8" viewBox="0 0 44 8"><path d="M0 4H44" stroke="${f}" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ""} fill="none"/></svg>`;
    h += A(760, 26, 212, 98, "lleg", [[LINE, 2, "", LX("Energie", "Power")], [PAPER, 4, "12 6", "Treibstoff"], [FLOW, 2, "2 7", "Kühlung"], [MID, 1, "2 3", "Messwert"]].map(([f, w, d, t]) => `<div>${probe(f, w, d)}<span>${t}</span></div>`).join(""));
    return reiter("Anlagenschema") + h;
  }

  function rissBau() {
    return `<svg id="lsRissS" class="la gl" role="img" width="566" height="392" viewBox="0 0 566 392" style="left:0;top:0"></svg>` + reiter("Riss", "Draufsicht")
      + A(140, 28, 100, 14, "rw", "", ' id="lsBreite"') + A(14, 366, 180, 14, "mo dm u", "Umriss schematisch", ' id="lsRissU"') + A(198, 348, 182, 14, "mo dm u lau", "", ' id="lsRissT"') + A(0, 370, 60, 14, "dm", "", ' id="lsStab"')
      + A(384, 36, 170, null, "rr", `<span class="lb">Rumpf</span><span class="mo g40" id="lsRumpf">—</span><div class="kvs mo">${kv("Ab Werk", "HullHp")}${kv("Panzerung", "Armor")}</div>`)
      + A(384, 152, 170, null, "", `<table class="lmt mo"><thead><tr><th scope="col" style="width:16%">Nr</th><th scope="col">Meldung</th></tr></thead><tbody id="lsMl"></tbody></table>`)
      + A(384, 278, 170, null, "rb mo", `<span class="lb">Bestand</span>${kv("Decoy", "Decoy")}${kv("Noise", "Noise")}<span class="lb" style="margin-top:6px">Raketen ab Werk</span><span id="lsMsl">—</span>`);
  }

  function polarBau() {
    const cx = 205, cy = 206, R = 132; let p = "";
    for (const r of [33, 66, 99]) p += `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="${STILL}"/>`;
    p += `<circle cx="${cx}" cy="${cy}" r="${R}" stroke="${MID}" stroke-width="1.2" stroke-dasharray="6 5"/><circle cx="${cx}" cy="${cy}" r="139" stroke="${MID}" stroke-width="7" stroke-dasharray="1.5 ${(2 * Math.PI * 139 / 72 - 1.5).toFixed(3)}" transform="rotate(-90 ${cx} ${cy})"/>`;
    let sp = "", t = "";
    for (let k = 0; k < 12; k++) { const a = k * 30 * Math.PI / 180; sp += `M${(cx + 12 * Math.sin(a)).toFixed(1)} ${(cy - 12 * Math.cos(a)).toFixed(1)}L${(cx + R * Math.sin(a)).toFixed(1)} ${(cy - R * Math.cos(a)).toFixed(1)}`;
      if (k % 3) t += `<text x="${(cx + 157 * Math.sin(a)).toFixed(1)}" y="${(cy - 157 * Math.cos(a) + 4).toFixed(1)}">${String(k * 30).padStart(3, "0")}</text>`; }
    p += `<path d="${sp}" stroke="${STILL}"/><g id="lsSek"></g>`;
    for (const [r, l] of [[33, "25"], [66, "50"], [99, "75"]]) t += `<text x="${(cx + r * .707 + 2).toFixed(1)}" y="${(cy + r * .707 + 13).toFixed(1)}" paint-order="stroke" stroke="${BG}" stroke-width="4" stroke-linejoin="round" fill="${LINE}">${l}</text>`;
    p += `<g class="mo" font-size="12" text-anchor="middle" fill="${MID}">${t}</g><circle cx="${cx}" cy="${cy}" r="4" fill="${BG}" stroke="${LINE}" stroke-width="1.5"/>`;
    // Der Suchzeiger ist ein eigenes Bild über dem Diagramm: So dreht ihn die Grafikkarte. Als Strich im Diagramm selbst musste der Browser
    // 60-mal je Sekunde das ganze Diagramm samt Leuchtschein neu malen. Er beginnt am Rand des Mittelpunkts, der sonst über ihm lag.
    const zeiger = `<svg class="la sw" aria-hidden="true" width="296" height="296" viewBox="${cx - 148} ${cy - 148} 296 296" fill="none" style="left:${cx - 148}px;top:${cy - 148}px"><path d="M${cx} ${cy - 5}V${cy - R}" stroke="${FLOW}" stroke-width="1.5" opacity=".85"/></svg>`;
    const fl = (x, y, w, i, kls) => A(x, y, w, null, "lpf mo " + kls, `<span class="u" id="lsPn${i}"></span><b id="lsPv${i}"></b>`, ` id="lsPf${i}"`);
    return `<svg id="lsPolarS" class="la gl" role="img" width="410" height="392" viewBox="0 0 410 392" fill="none" style="left:0;top:0">${p}</svg>` + zeiger + reiter("Schild", "Polardiagramm")
      + fl(cx - 70, cy - 174, 140, 0, "q") + fl(cx - 70, cy + 148, 140, 1, "q") + fl(cx - 205, cy - 17, 62, 2, "s") + fl(cx + 143, cy - 17, 62, 3, "s")
      + marke(cx + 52, cy + 144, "f1") + marke(cx + 52, cy - 178, "f0") + marke(cx - 186, cy - 42, "f2") + marke(cx + 162, cy - 42, "f3")
      + A(290, 30, 110, null, "pg", `<span class="lb">Gesamt</span><b class="mo" id="lsShG">—</b><span class="mo dm" id="lsShHp"></span>`);
  }

  /* Lage: das Fahrzeug von oben, um es herum seine Schildflächen. Steht auf dem Blatt Kampf an der Stelle des Polardiagramms;
     Beschriftung und Marken sitzen wie dort. */
  function lageBau() {
    const cx = 205, cy = 206, fl = (x, y, w, i, kls) => A(x, y, w, null, "lpf mo " + kls, `<span class="u" id="lsLn${i}"></span><b id="lsLv${i}"></b>`, ` id="lsLf${i}"`);
    return `<svg id="lsLageS" class="la gl" role="img" width="410" height="392" viewBox="0 0 410 392" fill="none" style="left:0;top:0"><g id="lsLaR"></g><g id="lsLaS"></g></svg>` + reiter("Schild", "Draufsicht")
      + fl(cx - 70, cy - 174, 140, 0, "q") + fl(cx - 70, cy + 148, 140, 1, "q") + fl(cx - 205, cy - 17, 62, 2, "s") + fl(cx + 143, cy - 17, 62, 3, "s")
      + marke(cx + 52, cy + 144, "g1") + marke(cx + 52, cy - 178, "g0") + marke(cx - 186, cy - 42, "g2") + marke(cx + 162, cy - 42, "g3")
      + A(290, 30, 110, null, "pg", `<span class="lb">Gesamt</span><b class="mo" id="lsLaG">—</b><span class="mo dm" id="lsLaHp"></span>`)
      + A(14, 350, 100, null, "mo dm u lau", "", ' id="lsLaU"') // zweizeilig, damit die Unterschrift neben der Fläche „Heck“ Platz hat
      + A(296, 350, 100, null, "mo dm u lau", "", ' id="lsLaT"'); // geschätzte Trefferseite (SCHADEN), nur solange eine Seite schraffiert ist
  }

  /* Reduzierte Kampfansicht (Testfunktion): dieselbe Zeichnung wie „Lage“, nur groß. Die Werte der Flächen stehen groß am Ring. */
  const LAGE = {k: "La", cx: 205, cy: 206, R: 136, hoch: 240, weit: 124, achse: 126, dick: 10, nr: 2}, RKLAGE = {k: "Rk", cx: 283, cy: 258, R: 186, hoch: 330, weit: 170, achse: 174, dick: 14, nr: 3, gef: true};
  function rklageBau() {
    const {cx, cy, R} = RKLAGE, fl = (x, y, w, i, kls) => A(x, y, w, null, "rkf mo " + kls, `<span class="u" id="lsRkn${i}"></span><b id="lsRkv${i}"></b>`, ` id="lsRkf${i}"`);
    return `<svg id="lsRkBild" class="la gl" role="img" width="566" height="500" viewBox="0 0 566 500" fill="none" style="left:0;top:0"><g id="lsRkR"></g><g id="lsRkS"></g></svg>` + reiter("Schild", "Draufsicht")
      + fl(cx - 110, cy - R - 46, 220, 0, "q") + fl(cx - 110, cy + R + 12, 220, 1, "q") + fl(2, cy - 28, cx - R - 12, 2, "s") + fl(cx + R + 10, cy - 28, 566 - cx - R - 12, 3, "s")
      + A(14, 468, 190, null, "mo dm u lau", "", ' id="lsRkU"') + A(362, 468, 190, null, "mo dm u lau re", "", ' id="lsRkT"'); // geschätzte Trefferseite (SCHADEN), nur solange eine Seite schraffiert ist
  }
  // Sechs große Werte. Störung: Rahmen und Zahl in Glut, dazu blinkt das kleine Feld in der Ecke. Die Zahl selbst steht immer.
  function rkwerteBau() {
    const kachel = (n, i) => `<div class="rkk n" id="lsRkk${i}"><span class="lb" id="lsRkl${i}">${n}</span><b class="mo" id="lsRkw${i}">—</b><span class="rks" id="lsRks${i}"></span><i></i></div>`;
    return reiter("Kampfwerte", "Testfunktion") + A(14, 38, 382, 448, "rkg", ["Rumpf", "Schild gesamt", "Waffen bereit", "Flugmodus", "Decoys", "Noise"].map(kachel).join(""));
  }
  // Boost: Balken mit den Marken der beiden Warnschwellen
  const rkboostBau = () => reiter("Boost") + A(14, 36, 382, null, "rkb", `<div class="rkz"><div class="kvs mo">${kv("Zustand", "RkBs")}${kv("Abgabe", "RkBo")}</div><b class="mo" id="lsRkBv">—</b></div>${bar("RkBb")}<div class="rkm"><i id="lsRkB1"></i><i id="lsRkB2"></i></div>`, ' id="lsRkB"');

  function flugBau() {
    const band = id => `<svg id="ls${id}" class="la mo" aria-hidden="true" width="64" height="216" viewBox="0 0 64 216" style="left:10px;top:34px"></svg>`;
    const gross = (einheit, id, zeilen) => A(84, 40, 130, null, "fz1 mo", `<span class="dm" id="ls${id}u">${einheit}</span><span class="g52" id="ls${id}">—</span><div class="kvs">${zeilen}</div>`);
    const p1 = band("TpV") + reiter("Tempo") + gross("m/s", "V", kv("SCM", "Scm") + kv("Max", "Vmax") + `<div class="nah zus">${kv("Boost", "Bo1")}${bar("Bo1b")}</div><div class="raum zus">${kv("Kopplung", "Kop")}${kv("Tempolimit", "Lim")}</div>`);
    const p2 = `<div class="nah">${band("TpH")}${reiter("Höhe")}${gross("m", "Alt", kv("Radar", "Ralt") + kv("Steigen", "Vsi") + kv("Luft", "Rho"))}</div>`
      + `<div class="raum">${band("TpB")}${reiter("Boost")}${gross("Reserve %", "Bo2", kv("Abgabe", "BoOut") + kv("Zustand", "BoSt"))}</div>`;
    const cx = 113, cy = 112, R = 72; let gr = "", kl_ = "";
    for (let b = 0; b < 360; b += 5) { const a = b * Math.PI / 180, r1 = R - (b % 30 === 0 ? 11 : b % 10 === 0 ? 7 : 4), d = `M${(cx + r1 * Math.sin(a)).toFixed(1)} ${(cy - r1 * Math.cos(a)).toFixed(1)}L${(cx + R * Math.sin(a)).toFixed(1)} ${(cy - R * Math.cos(a)).toFixed(1)}`; if (b % 30 === 0) gr += d; else kl_ += d; }
    const rose = `<svg class="la" role="img" aria-label="Kursrose" width="226" height="200" viewBox="0 0 226 200" fill="none" style="left:0;top:0"><circle cx="${cx}" cy="${cy}" r="${R}" fill="${FELD}" stroke="${LINE}" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="${R - 34}" stroke="${STILL}" stroke-dasharray="3 4"/>`
      + `<g id="lsRose"><path d="${gr}" stroke="${LINE}" stroke-width="1.5"/><path d="${kl_}" stroke="${MID}"/></g><g font-size="14" font-weight="700" text-anchor="middle" fill="${LINE}">${[0, 1, 2, 3].map(i => `<text id="lsRb${i}">${[LX("N", "N"), LX("O", "E"), "S", "W"][i]}</text>`).join("")}</g><path d="M${cx} ${cy - R + 2}l-7 -12h14Z" fill="${FLOW}"/></svg>`;
    const p3 = `<div class="nah">${rose}${reiter("Kurs")}${A(cx - 40, cy - 15, 80, 30, "mo g24", "—", ' id="lsHdg"')}${A(14, 202, 198, null, "kvs mo", kv("G-Kraft", "G1") + bar("G1b"))}</div>`
      + `<div class="raum"><svg id="lsGd" class="la mo" role="img" aria-label="G-Kraft" width="226" height="204" viewBox="0 0 226 204" fill="none" style="left:0;top:0"></svg>${reiter("G-Kraft")}${A(53, 162, 120, 30, "mo g24", "—", ' id="lsG2"')}${A(14, 206, 198, null, "kvs mo", kv("Höchstwert", "Gmax") + kv("G-Safe", "Gsafe"))}</div>`;
    const x0 = 44, y0 = 44, pw = 216, ph = 106, g2y = 196, g2h = 46; let netz = "";
    for (let i = 0; i < 7; i++) netz += `M${(x0 + pw * i / 6).toFixed(1)} ${y0}V${y0 + ph}`;
    for (let i = 0; i < 4; i++) netz += `M${x0} ${(y0 + ph * i / 3).toFixed(1)}H${x0 + pw}`;
    const p4 = `<svg class="la mo" role="img" aria-label="Verlauf von Tempo und G-Kraft über 60 Sekunden" width="274" height="262" viewBox="0 0 274 262" fill="none" style="left:0;top:0"><path d="${netz}" stroke="${RASTER}"/><rect x="${x0}" y="${y0}" width="${pw}" height="${ph}" stroke="${STILL}"/>`
      + `<polygon id="lsVa" fill="${LINE}" fill-opacity=".08"/><polyline id="lsVl" stroke="${LINE}" stroke-width="2" stroke-linejoin="round"/><circle id="lsVp" r="4" fill="${FLOW}" cx="-9" cy="-9"/>`
      + `<path d="M${x0} ${g2y + g2h}H${x0 + pw}M${x0} ${g2y}V${g2y + g2h}" stroke="${STILL}"/><polyline id="lsGl" stroke="${MID}" stroke-width="1.5" stroke-linejoin="round"/><circle id="lsGp" r="3.5" fill="${FLOW}" cx="-9" cy="-9"/>`
      + `<g font-size="12" fill="${MID}"><g text-anchor="end">${[0, 1, 2].map(i => `<text id="lsVy${i}" x="${x0 - 6}" y="${[y0 + 10, y0 + ph / 2 + 4, y0 + ph - 2][i]}"></text>`).join("")}</g><text x="${x0}" y="${y0 + ph + 16}">-60 s</text><text x="${x0 + pw / 2}" y="${y0 + ph + 16}" text-anchor="middle">-30 s</text><text class="u" x="${x0 + pw}" y="${y0 + ph + 16}" text-anchor="end">${LX("JETZT", "NOW")}</text></g></svg>`
      + reiter("Verlauf", "60 s") + A(150, 27, 112, 14, "mo dm re", "", ' id="lsVe"') + A(8, 178, 120, 14, "mo dm u", "G-Kraft");
    return A(0, 0, 226, 262, "lsp", p1) + A(238, 0, 226, 262, "lsp", p2) + A(476, 0, 226, 262, "lsp", p3) + A(714, 0, 274, 262, "lsp", p4);
  }

  function quantBau() {
    const zl = (a, id, b) => `<div class="qz"><span class="u" id="ls${id}n">${a}</span>${b ? bar(id + "b") : "<span></span>"}<span id="ls${id}">—</span></div>`;
    return reiter("Quantum") + A(14, 36, 302, null, "qk", `<div><span class="lb">Antrieb</span><b class="u" id="lsQs">—</b></div><div class="re"><span class="lb">Ziel</span><b class="mo u" id="lsQz">—</b></div>`)
      + A(14, 92, 302, null, "qr mo", zl("Spule", "Qsp", 1) + zl("Kalibrierung", "Qka", 1) + zl("Treibstoff", "Qtr", 1) + `<div class="qz frei"><span class="u" id="lsQzeitn">Spulzeit</span><span id="lsQweg"></span><span id="lsQzeit">—</span></div>`);
  }
  const aufBau = () => `<div class="au1"><span class="lb2 u" id="lsAk">Verfolgter Auftrag</span><span id="lsAt">Kein Auftrag verfolgt</span><span id="lsAz"></span></div><div class="au2 mo"><span id="lsAq"></span><span id="lsAr"></span></div>`;
  function schriftBau() {
    const z = (a, id, kls, innen) => `<div class="${kls}"><span class="lb">${a}</span><span${id ? ` id="ls${id}"` : ""}>${innen}</span></div>`;
    return z("Benennung", "Ben", "s1", "Anlagenschema Schiff") + z("Stand", "Stand", "s2", "—") + z("Blatt", "Bl", "s3", "1 / 1") + z("Server", "Srv", "s4", "—") + z("Ping", "Ping", "s4", "—") + z("Profil", "Prof", "s5", "—")
      // schmale Zeile auf jedem Blatt: Temperatur und Atemluft am Platz der Figur
      + `<div class="s6" title="Temperatur und Atemluft am Platz deiner Figur, wie das Spiel sie meldet"><span id="lsTemp">—</span><span id="lsLuft">—</span></div>`;
  }
  /* Zustand: was Riss und Tankfenster sonst zeigen, in einem kleinen Feld für die Blätter ohne Riss */
  function zustBau() {
    return reiter("Zustand") + A(14, 34, 150, null, "rr", `<span class="lb">Rumpf</span><span class="mo g40" id="lsZr">—</span>`)
      + A(176, 36, 140, null, "kvs mo", kv("Ab Werk", "ZrHp") + kv("Panzerung", "ZrAr") + kv("Schild", "ZrSh"))
      + A(14, 97, 302, null, "kvs kve mo", kv3("Schild", "Zs") + kv3("Wasserstoff", "Zh") + kv3("Quantum", "Zq") + `<div class="zd dm" id="lsZd"></div>`);
  }
  /* Konto und Gesetz: der Teil des Fensters „Ort und Gesetz“, der nicht schon im Kopf des Blatts steht */
  function kontoBau() {
    return reiter("Konto", "aUEC") + A(14, 34, 302, null, "rr", `<span class="lb">Kontostand</span><span class="mo g40" id="lsKo">—</span>`)
      + A(14, 97, 302, null, "kvs kve mo", kv("Seit Start", "KoD") + kv("Gerichtsbarkeit", "KoJ") + kv("CrimeStat", "KoC") + kv("Zone", "KoZ"));
  }

  /* Interdiction und EMP: die vier Felder des Reiters für Schiffe mit Quantum-Störgerät oder EMP (gemeinsam.js: GERAET, UHR). Die Felder
     stehen fest und haben Plätze für zwei Geräte; was das Schiff nicht hat, bleibt verborgen. Das Spiel meldet für diese Geräte nichts
     und nimmt für sie keine Befehle an: Die Felder zeigen die Werte ab Werk und die eigene Uhr. Deren Tasten (data-uhr, data-uhr0)
     schalten nur die Uhr weiter und senden nichts ans Spiel. */
  function geraetBau() {
    const block = (i, x) => A(x, 40, 255, null, "gb", `<div class="gbk"><span class="lb" id="lsGk${i}"></span><span class="mo u" id="lsGn${i}"></span></div><span class="lb" id="lsGl${i}"></span>`
      + `<div class="mo g40"><span id="lsGw${i}">—</span><span class="ge" id="lsGe${i}"></span></div><div class="kvs mo">${[0, 1, 2, 3, 4].map(j => `<div class="kv" id="lsGz${i}_${j}" hidden><span class="u" id="lsGz${i}_${j}n"></span><span id="lsGz${i}_${j}v"></span></div>`).join("")}</div>`, ` id="lsGb${i}"`);
    const kachel = j => `<div><span class="u" id="lsGv${j}n"></span><b class="mo u" id="lsGv${j}">—</b></div>`;
    return `<div class="ltab"><span id="lsGerT">Interdiction</span></div><div class="la mo u dm gq">Werte ab Werk</div>` + block(0, 14) + block(1, 297)
      + A(14, 268, 538, null, "gv", `<span class="lb">Live vom Spiel</span><div class="gvk">${[0, 1, 2, 3].map(kachel).join("")}</div><div class="gh">Ob das Gerät gerade lädt oder läuft, meldet das Spiel nicht. Dafür ist die eigene Uhr da.</div>`);
  }
  const ringeBau = () => `<svg id="lsRingS" class="la gl" role="img" width="410" height="392" viewBox="0 0 410 392" fill="none" style="left:0;top:0"></svg>` + reiter("Reichweite", "Draufsicht") + `<div class="la mo u dm rn">Schiff nicht maßstäblich</div>`;
  function uhrBau() {
    const taste = (k, mehr) => `<button type="button" class="lk" id="lsUk${k}"${mehr}><i id="lsUkl${k}"></i><b id="lsUkb${k}">—</b><span class="mo u" id="lsUks${k}"></span></button>`;
    return `<div class="ltab"><span>Eigene Uhr</span><span class="mo" id="lsUhrT"></span></div>` + A(14, 38, 538, null, "ut", `<div class="us">${[0, 1, 2, 3, 4].map(i => `${i ? `<i id="lsUp${i}" hidden>›</i>` : ""}<span class="u" id="lsUs${i}" hidden></span>`).join("")}</div>`
      + `<div class="uz mo"><span class="lb" id="lsUd"></span><b id="lsUz">—</b><span class="dm" id="lsUv"></span></div><div class="lbar"><i id="lsUb"></i></div>`
      + `<div class="uk">${taste(0, "")}${taste(1, " hidden")}<button type="button" class="lk" id="lsUk2" data-uhr0="*"><i></i><b>Auf null</b><span class="mo u">Uhr zurücksetzen</span></button></div>`
      + `<div class="gh">Die Uhr läuft nur hier: Tippe mit, wenn du im Spiel auslöst.</div>`);
  }
  function checkBau() {
    const zeile = i => `<div class="cz" id="lsCr${i}" hidden><i></i><span id="lsCn${i}"></span><b class="mo u" id="lsCv${i}"></b></div>`;
    return reiter("Vor dem Auslösen") + A(14, 34, 382, null, "", [0, 1, 2, 3, 4, 5].map(zeile).join("") + `<div class="cg u"><span><i class="v"></i>live vom Spiel</span><span><i></i>musst du selbst prüfen</span></div>`);
  }

  const tastenBau = () => TASTEN.map(([k, l, a]) => `<button type="button" class="lk" id="lsK_${k}" data-act="${a}"${k === "mm" ? ' data-alt="master"' : ""}><i id="lsKl_${k}"></i><b>${l}</b><span class="mo u" id="lsKs_${k}">—</span></button>`).join("");
  // Die Felder: [Kennung im Blatt, Klassen, Bau, Passermarken (fehlt: an den vier Ecken des Felds)]
  const BAU = {riss: ["Riss", "lsp", rissBau], polar: ["Polar", "lsp", polarBau], lage: ["Lage", "lsp", lageBau], inst: ["Flug", "frei", flugBau, [[0, 0, 226, 262], [238, 0, 226, 262], [476, 0, 226, 262], [714, 0, 274, 262]]],
    quant: ["Quant", "lsp", quantBau], auf: ["Auf", "lauf leer", aufBau, []], schrift: ["Schrift", "lsf mo", schriftBau], zust: ["Zust", "lsp", zustBau], konto: ["Konto", "lsp", kontoBau],
    geraet: ["Ger", "lsp", geraetBau], ringe: ["Ring", "lsp", ringeBau], uhr: ["Uhr", "lsp", uhrBau], check: ["Chk", "lsp", checkBau],
    rklage: ["RkLage", "lsp", rklageBau], rkwerte: ["RkWerte", "lsp", rkwerteBau], rkboost: ["RkBoost", "lsp", rkboostBau]};
  const OHNE = {log: "Sitzung"}; // Fenster ohne eigene Titelzeile: Hier setzt das Blatt den Reiter
  function feld(name) {
    if (FELDER[name]) return FELDER[name];
    const g = name.startsWith("f:") ? name.slice(2) : "", e = document.createElement("div"); let f;
    if (g) { e.className = "la lf lsp gast"; e.id = "lsG_" + g; e.innerHTML = (OHNE[g] ? trHTML(reiter(OHNE[g])) : "") + '<div class="gw"></div>'; f = {e, gast: g, gw: e.lastChild}; }
    else { const [id, kls, bau, marken] = BAU[name]; e.className = "la lf " + kls; e.id = "ls" + id; e.innerHTML = trHTML(bau()); f = {e, marken}; }
    e.hidden = true; blatt.appendChild(e); return FELDER[name] = f;
  }

  /* ---------- Zeichnungen, die von den Daten abhängen ---------- */
  /* Der Umriss des Fahrzeugs: der eigene aus der Tabelle (umrisse.js), sonst der allgemeine, auf das Seitenverhältnis des Fahrzeugs
     gebracht. R und L sind die rechte und die linke Hälfte (beide in positiven x, die linke wird gespiegelt gezeichnet),
     hr und hl ihre größte Breite, fy und fyl die Höhe dieser Stelle, hx der rechte Rand am Heck. */
  function umriss(vs, sd) {
    const typ = vs ? en(vs.type, "VEHICLE_TYPE_") : "", l = sd && num(sd.l) || 0, w = sd && num(sd.w) || 0, F = vs ? RISS.form(vs.className) : null;
    if (F) return {bild: F.key + "|" + l + "|" + w, eigen: true, l, w, y0: F.y0, y1: F.y1, halb: F.halb, hr: F.hr, hl: F.hl, fy: F.fy, fyl: F.fyl, hx: F.hx, bug: F.bug, pr: 8.7, R: F.R, L: F.L, mitte: F.mitte};
    const U = UMRISS[typ === "GROUND" ? "boden" : "schiff"], lang = U.y1 - U.y0, v = l && w ? Math.min(1.1, w / l) : typ === "GROUND" ? .55 : .7, k = v * lang / (2 * U.halb), P = d => RISS.pfad(d, k, 1, 0, 0);
    const h = {rumpf: P(U.rumpf), linien: P(U.linien), arme: P(U.arme), flamme: P(U.flamme)};
    return {bild: (vs ? typ : "-") + "|" + l + "|" + w, eigen: false, l, w, y0: U.y0, y1: U.y1, halb: U.halb * k, hr: U.halb * k, hl: U.halb * k, fy: U.fy, fyl: U.fy, hx: U.hx * k, bug: U.bug, pr: 4, R: h, L: h, mitte: P(U.mitte)};
  }
  // Das Fahrzeug als Gruppe einer Zeichnung: Nullpunkt des Umrisses bei (cx, cy), s Pixel je Maß. Die Striche behalten ihre Stärke.
  function schiffG(U, cx, cy, s, rand) {
    const sw = n => (n / s).toFixed(2), halb = h => `<path d="${h.rumpf}" fill="${FELD}" stroke="${rand || LINE}" stroke-width="${sw(2)}"/><path d="${h.linien}" stroke="${MID}" stroke-width="${sw(1.1)}"/>`
      + (h.arme ? `<path d="${h.arme}" stroke="${LINE}" stroke-width="${sw(1.4)}"/>` : "") + (h.flamme ? `<path d="${h.flamme}" stroke="${MID}" stroke-width="${sw(1.6)}"/>` : "");
    return `<g transform="translate(${cx} ${cy.toFixed(1)}) scale(${s.toFixed(4)})" stroke-linejoin="round"><g>${halb(U.R)}</g><g transform="scale(-1 1)">${halb(U.L)}</g>`
      + `<path d="${U.mitte}" stroke="${LINE}" stroke-width="${sw(1.2)}"/><circle cx="0" cy="${U.bug}" r="${U.pr}" fill="${LINE}"/></g>`;
  }
  /* Schaden am Schiffsbild (SCHADEN in gemeinsam.js): die sieben Anlagen in der Farbe ihrer Warnleuchte und, in der Stufe „voll“,
     die geschätzte Trefferseite als Schraffur. Alles liegt über dem Fahrzeug und ist an seinem Rumpf beschnitten. Die Bereiche
     der Anlagen sind dieselben wie in der klassischen Ansicht (RISS.zonen): schematisch, nicht die Lage der Bauteile.
     Der allgemeine Umriss wird dafür auf das Maß der Tabelle gebracht (Länge 1000, Mitte null). nr unterscheidet die Felder. */
  function schadenG(U, vs, cx, cy, s, sb, nr) {
    if (!sb || !vs) return "";
    let F, f = 1, my = 0;
    if (U.eigen) F = RISS.form(vs.className);
    else { f = 1000 / (U.y1 - U.y0); my = (U.y0 + U.y1) / 2; const q = RISS.ecken(U.R.rumpf).map(a => [a[0] * f, (a[1] - my) * f]); let fx = 1, fy = 0; for (const a of q) if (a[0] > fx) { fx = a[0]; fy = a[1]; } F = {pr: [q], pl: [q], halb: fx, fy}; }
    const Z = {F, s: s / f, X: u => cx + u * s / f, Y: u => cy + (u / f + my) * s}, zo = RISS.zonen(Z), se = RISS.seiten(Z, sb.n), id = "lsSc" + nr;
    const muster = (st, farbe, dick) => `<pattern id="${id}m${st}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${farbe}" fill-opacity=".16"/><rect width="7" height="${dick}" fill="${farbe}" fill-opacity=".85"/></pattern>`;
    let h = `<defs><clipPath id="${id}"><path d="${RISS.pfad(U.R.rumpf, s, s, cx, cy)}"/><path d="${RISS.pfad(U.L.rumpf, -s, s, cx, cy)}"/></clipPath>${muster(1, AMBER, 2.4)}${muster(2, GLUT, 3)}</defs><g clip-path="url(#${id})">`;
    for (const q of sb.seiten) if (q.st) h += `<path d="${se[q.k]}" fill="url(#${id}m${q.st})"/>`;
    for (const k of SCHADEN.ANLAGEN) { const a = sb.an[k], farbe = a.st === 2 ? GLUT : AMBER;
      h += a.st ? `<path${a.blink ? ' class="bl"' : ""} d="${zo[k]}" fill="${farbe}" fill-opacity="${a.st === 2 ? ".5" : ".38"}" stroke="${farbe}" stroke-width="1.4"/>`
        : `<path d="${zo[k]}" stroke="${a.aus ? STILL : MID}" stroke-width="1"${a.aus ? ' stroke-dasharray="3 3"' : ' stroke-opacity=".7"'}/>`; }
    return h + "</g>";
  }
  let rissBild = null;
  function rissZeichne(vs, sd) {
    const U = umriss(vs, sd), sb = SCHADEN.bild(CFG.schaden), bild = U.bild + "|" + (sb ? sb.kenn : ""); if (bild === rissBild) return; rissBild = bild;
    const cx = 190, cy = 208, lang = U.y1 - U.y0, l = U.l, w = U.w, s = Math.min(266 / lang, 290 / (2 * U.halb)), f1 = n => n.toFixed(1);
    const X = u => cx + u * s, Y = u => cy + u * s, nase = Y(U.y0), heck = Y(U.y1), wl = X(-U.hl), wr = X(U.hr), pxm = l ? lang * s / l : 0;
    let h = `<path d="M${cx} 58V384" stroke="${MID}" stroke-dasharray="14 4 2 4"/>`, stab = "", stabX = 0, spant = "";
    if (pxm && w) {
      h += `<path d="M${cx + 8} ${f1(nase)}H358M${f1(X(U.hx) + 6)} ${f1(heck)}H358M${f1(wl)} ${f1(Y(U.fyl) - 6)}V40M${f1(wr)} ${f1(Y(U.fy) - 6)}V40" stroke="${MID}" stroke-width=".8"/>`
        + `<path d="M352 ${f1(nase)}V${f1(heck)}M${f1(wl)} 48H${f1(wr)}" stroke="${LINE}" stroke-width="1.2"/><path d="M352 ${f1(nase)}l-4 10h8ZM352 ${f1(heck)}l-4 -10h8ZM${f1(wl)} 48l10 -4v8ZM${f1(wr)} 48l-10 -4v8Z" fill="${LINE}"/>`;
      const m = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(n => n * pxm >= 30) || 500; stabX = 262 + m * pxm; stab = NF0.format(m) + " m";
      h += `<path d="M262 376V384H${f1(stabX)}V376" stroke="${LINE}" stroke-width="1.2"/><text transform="translate(369 ${Math.round((nase + heck) / 2)}) rotate(-90)" text-anchor="middle" font-size="12" letter-spacing=".6" fill="${LINE}">${esc(NF1.format(l))} m</text>`;
    }
    for (let q = 1; q < 8; q++) spant += `M${cx - 5} ${f1(nase + (heck - nase) * q / 8)}H${cx + 5}`;
    h += schiffG(U, cx, cy, s) + schadenG(U, vs, cx, cy, s, sb, 1) + `<path d="${spant}" stroke="${MID}"/>`;
    const svg = el("RissS"); svg.setAttribute("fill", "none"); svg.innerHTML = h; svg.setAttribute("class", "la gl" + (vs ? "" : " blass"));
    svg.setAttribute("aria-label", pxm && w ? Tf("Draufsicht, Länge {0} m, Breite {1} m", NF1.format(l), NF1.format(w)) : T("Draufsicht"));
    nm("Breite", pxm && w ? NF1.format(w) + " m" : ""); nm("Stab", stab); if (stab) el("Stab").style.left = Math.round(stabX + 8) + "px";
    tx("RissU", U.eigen ? "Umriss vereinfacht" : "Umriss schematisch"); tx("RissT", sb && sb.da ? "Trefferseite geschätzt" : "");
  }
  /* Lage: das Fahrzeug mittig, so groß, dass es mit allem, was zu seiner Zeichnung gehört (beim allgemeinen Umriss auch Linien,
     Arme und Triebwerksstrahl), ganz im Ring der Schildflächen liegt. Der Rand des Rumpfs trägt die Farbe seines Zustands.
     Jede Schildfläche ist ein Bogen im Ring: Er ist so lang, wie die Fläche geladen ist, und schrumpft zur Mitte der Fläche. */
  // G: Maße und Kennung des Felds (LAGE auf dem Blatt Kampf, RKLAGE groß in der reduzierten Kampfansicht). Dort färben die
  // Warnschwellen aus den Optionen (GEFECHT) Rumpfrand und Flächen, und nur eine Fläche in Rot blinkt. Sonst gelten die festen Grenzen.
  function lageZeichne(G, vs, sd, fl, hp) {
    const {cx, cy, R} = G, U = umriss(vs, sd), sb = SCHADEN.bild(CFG.schaden), rs = !sb || hp === undefined ? 0 : G.gef ? GEFECHT.stufe("rumpf", hp * 100) : hp < .25 ? 2 : hp < .5 ? 1 : 0;
    const rand = rs === 2 ? GLUT : rs ? AMBER : "", bild = U.bild + "|" + rand + "|" + (sb ? sb.kenn : "");
    if (bild !== G.bild) { G.bild = bild;
      const pkt = RISS.ecken(U.mitte); for (const h of [U.R, U.L]) for (const d of [h.rumpf, h.linien, h.arme, h.flamme]) pkt.push(...RISS.ecken(d));
      let oben = U.y0, unten = U.y1, weit = 1; for (const q of pkt) { oben = Math.min(oben, q[1]); unten = Math.max(unten, q[1]); }
      const mid = (oben + unten) / 2; for (const q of pkt) weit = Math.max(weit, Math.hypot(q[0], q[1] - mid));
      const s = Math.min(G.hoch / (unten - oben), G.weit / weit);
      el(G.k + "S").innerHTML = `<path d="M${cx} ${cy - G.achse}V${cy + G.achse}" stroke="${MID}" stroke-dasharray="14 4 2 4"/>` + schiffG(U, cx, cy - mid * s, s, rand) + schadenG(U, vs, cx, cy - mid * s, s, sb, G.nr);
      tx(G.k + "U", U.eigen ? "Umriss vereinfacht" : "Umriss schematisch"); tx(G.k + "T", sb && sb.da ? "Trefferseite geschätzt" : ""); }
    const n = fl.length, st = fl.map(roh => { const v = clamp01(roh); return G.gef ? GEFECHT.stufe("schild", v * 100) : v < .25 ? 2 : v < .6 ? 1 : 0; });
    const ring = fl.map((v, i) => Math.round(clamp01(v) * 200) + (G.gef ? ":" + st[i] : "")).join(","); if (ring === G.ring) return; G.ring = ring;
    const halb = n === 4 ? 43 : n === 2 ? 88 : 180, mitte = [0, 180, 270, 90], pt = (a, r) => `${(cx + r * Math.sin(a * Math.PI / 180)).toFixed(1)} ${(cy - r * Math.cos(a * Math.PI / 180)).toFixed(1)}`, d = G.dick;
    const bogen = (a1, a2) => a2 - a1 >= 359.9 ? `M${pt(0, R)}A${R} ${R} 0 1 1 ${pt(180, R)}A${R} ${R} 0 1 1 ${pt(0, R)}` : `M${pt(a1, R)}A${R} ${R} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${pt(a2, R)}`;
    let h = n ? "" : `<circle cx="${cx}" cy="${cy}" r="${R}" stroke="${STILL}" stroke-width="1.2" stroke-dasharray="6 5"/>`;
    fl.slice(0, 4).forEach((roh, i) => { const v = clamp01(roh), warn = st[i], f = warn === 2 ? GLUT : warn ? AMBER : LINE, m = mitte[i];
      h += `<path d="${bogen(m - halb, m + halb)}" stroke="${RASTER}" stroke-width="${d}"/>`;
      if (halb < 180) h += `<path d="M${pt(m - halb, R - d * .8)}L${pt(m - halb, R + d * .8)}M${pt(m + halb, R - d * .8)}L${pt(m + halb, R + d * .8)}" stroke="${MID}"/>`;
      if (v > .004) h += `<path${(G.gef ? warn === 2 : warn) ? ' class="bl"' : ""} d="${bogen(m - halb * v, m + halb * v)}" stroke="${f}" stroke-width="${warn ? d : d * .6}"/>`; });
    el(G.k + "R").innerHTML = h;
  }
  /* Reduzierte Kampfansicht (Testfunktion): Schiff, sechs Werte und Boost, mit jedem Datenpaket. Ob Waffen bereit sind, färbt keine
     Schwelle: Wie das Spiel „bereit“ bei Hitze oder leerem Kondensator meldet, ist am echten Spiel nicht beobachtet. */
  function rkZeige(c) {
    const vs = c.vs, sd = vs ? shipRec : null, ins = vs ? c.ins : null, sh = get(vs, "shields"), lvl = num(get(sh, "level")), faces = sh ? (sh.faces || []).map(Number) : [], nf = faces.length, hp = num(get(vs, "health"));
    const art = st => st === 2 ? " x" : st === 1 ? " w" : "", zahl = (t, einheit) => eng(t) + (einheit ? `<small>${einheit}</small>` : "");
    lageZeichne(RKLAGE, vs, sd, faces, hp); kl("RkBild", "la gl" + (vs ? "" : " blass"));
    for (let i = 0; i < 4; i++) { const hat = i < nf; zeig("Rkf" + i, hat || (i === 0 && !!vs)); if (!hat) { if (i === 0) { tx("Rkn0", vs ? "Kein Schild" : ""); ht("Rkv0", ""); kl("Rkv0", ""); } continue; }
      const v = clamp01(faces[i]) * 100; tx("Rkn" + i, nf === 1 ? "Rundum" : FNAME[0][i]); ht("Rkv" + i, zahl(NF0.format(v), "%")); kl("Rkv" + i, art(GEFECHT.stufe("schild", v)).trim()); }
    // t: Wert als Text, einheit: klein dahinter, st: Stufe nach den Warnschwellen, sub: Zeile darunter (fertig übersetzt), subKl: deren Farbe.
    // Lange Werte stehen kleiner, damit sie in der Kachel bleiben. Eine Längeneinheit („Gm“) zählt dabei als ein Zeichen mehr.
    const kachel = (i, t, einheit, st, sub, subKl) => { const z = t.length + (einheit.length > 1 ? 1 : 0); ht("Rkw" + i, zahl(t, t === "—" ? "" : einheit)); kl("Rkk" + i, "rkk" + (t === "—" ? " n" : art(st)) + (z > 7 ? " ll" : z > 5 ? " l" : "")); roh("Rks" + i, sub || ""); kl("Rks" + i, "rks" + (subKl || "")); };
    const gang = hp === undefined ? null : GEFECHT.rumpfGang(); // Veränderung über die letzten zehn Sekunden
    kachel(0, hp === undefined ? "—" : NF0.format(clamp01(hp) * 100), "%", hp === undefined ? 0 : GEFECHT.stufe("rumpf", clamp01(hp) * 100), gang === null ? "" : gang <= -1 ? T("−" + Math.abs(gang) + " % in 10 s") : gang >= 1 ? T("+" + gang + " % in 10 s") : T("Stabil"), gang !== null && gang <= -1 ? " w" : "");
    let schwach = -1; if (nf > 1) faces.slice(0, 4).forEach((v, i) => { if (schwach < 0 || v < faces[schwach]) schwach = i; });
    kachel(1, sh ? NF0.format(clamp01(lvl) * 100) : "—", "%", sh ? GEFECHT.stufe("schild", clamp01(lvl) * 100) : 0, !vs ? "" : !sh ? T("Kein Schild") : schwach >= 0 && faces[schwach] < .995 ? T("Schwächste Seite") + ": " + T(FNAME[0][schwach]) : "");
    const liste = vs && c.w ? (c.w.weapons || []) : [], ohne = liste.filter(x => !x.isPowered).length;
    kachel(2, liste.length ? liste.filter(x => x.readyToFire).length + " / " + liste.length : "—", "", 0, !liste.length ? "" : ohne ? ohne + " " + T("ohne Strom") : opMode(c) === "MISSILE" ? T("Raketenmodus aktiv") : "");
    const mm = get(vs, "masterMode"), modus = mm ? en(mm.mode, "VEHICLE_MASTER_MODE_") : "", nav = modus === "NAVIGATION"; // gelb nur, solange der NAV-Modus noch spult
    kachel(3, mm ? T(TXT.mm[modus] || "—") : "—", "", nav && !mm.spooled ? 1 : 0, nav ? T(mm.spooled ? "Bereit" : "Spult") : "");
    // Die zwei unteren Werte: in Kampf die Gegenmaßnahmen, in Turret die Reise, wie in der gewohnten Turret-Ansicht (ohne Meldung des Spiels „—“, ohne Schwellen)
    const turm = seite === "turret"; tx("Rkl4", turm ? "Ankunft in" : "Decoys"); tx("Rkl5", turm ? "Reststrecke" : "Noise");
    if (turm) {
      const q = get(vs, "quantumTravel"), qs = q ? en(q.state, "QUANTUM_TRAVEL_STATE_") : "", los = qs === "ALIGNING" || qs === "TRAVELING", ziel = get(q, "destination"), weg = q && q.remainingDistanceM !== undefined ? fmtDist(num(q.remainingDistanceM)).split(" ") : ["—"], TU = vs ? REISE.tunnel : null;
      kachel(4, TU ? reiseRest() : q && q.etaSeconds !== undefined ? fmtDur(num(q.etaSeconds)) : "—", "", 0, TU ? TU.nach || TU.ziel : ziel ? String(ziel.displayName || ziel.id || "") : q && !los ? T("Kein Ziel") : "");
      kachel(5, weg[0], weg[1] || "", 0, TU ? T("Im Tunnel") : los ? T(QT[qs]) : "");
    } else {
      const cm = vs ? cmCounts(c.w) : {};
      kachel(4, cm.d === undefined ? "—" : String(cm.d), "", GEFECHT.stufe("decoy", cm.d), ""); kachel(5, cm.n === undefined ? "—" : String(cm.n), "", GEFECHT.stufe("noise", cm.n), "");
    }
    const bo = get(ins, "boost"), res = bo ? clamp01(num(bo.reserves)) : undefined, bs = res === undefined ? 0 : GEFECHT.stufe("boost", res * 100);
    ht("RkBv", res === undefined ? "—" : zahl(NF0.format(res * 100), "%")); kl("RkB", "la rkb" + art(bs)); balken("RkBb", res, art(bs).trim());
    tx("RkBs", !bo ? "—" : bo.critical ? "Kritisch" : bo.engaged ? "Aktiv" : "Bereit"); kl("RkBs", bo && bo.critical ? "u x" : "u"); nm("RkBo", bo ? proz(num(bo.output)) : "—");
    GEFECHT.schwelle("boost").forEach((g, i) => { sty("RkB" + (i + 1), "left", g + "%"); zeig("RkB" + (i + 1), g > 0 && g < 100); });
  }
  let polBild = "";
  function polarZeichne(fl) {
    const n = fl.length, bild = fl.map(v => Math.round(clamp01(v) * 200)).join(","); if (bild === polBild) return; polBild = bild;
    const cx = 205, cy = 206, R = 132, halb = n === 4 ? 43 : n === 2 ? 88 : 180, mitte = [0, 180, 270, 90]; let h = "";
    fl.slice(0, 4).forEach((roh, i) => { const v = clamp01(roh), r = Math.max(3, v * R), warn = v < .25 ? 2 : v < .6 ? 1 : 0, f = warn === 2 ? GLUT : warn ? AMBER : LINE, fo = warn ? .3 : .16;
      if (halb === 180) { h += `<circle cx="${cx}" cy="${cy}" r="${r.toFixed(1)}" fill="${f}" fill-opacity="${fo}" stroke="${f}" stroke-width="2.5"${warn ? ' class="bl"' : ""}/>`; return; }
      const a1 = (mitte[i] - halb) * Math.PI / 180, a2 = (mitte[i] + halb) * Math.PI / 180, pt = (a, rr) => `${(cx + rr * Math.sin(a)).toFixed(1)} ${(cy - rr * Math.cos(a)).toFixed(1)}`;
      let hat = ""; for (let q = 1; q < 4; q++) { const rr = r * q / 4; hat += `M${pt(a1, rr)}A${rr.toFixed(1)} ${rr.toFixed(1)} 0 0 1 ${pt(a2, rr)}`; }
      const d = `M${cx} ${cy}L${pt(a1, r)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${pt(a2, r)}Z`;
      h += `<path d="${d}" fill="${f}" fill-opacity="${fo}"/><path d="${hat}" stroke="${f}" opacity=".45"/><path${warn ? ' class="bl"' : ""} d="${d}" stroke="${f}" stroke-width="2.5" stroke-linejoin="round"/>`; });
    el("Sek").innerHTML = h;
  }
  // Senkrechtes Band 64 × 216 mit Zeiger in der Mitte. Gezeichnet wird neu, wenn der Zeiger um ein halbes Pixel gewandert ist.
  function band(id, wert, jePx, gross, klein, vmin, vmax, text) {
    const e = el(id), bild = wert === undefined ? "-" : Math.round(wert / jePx * 2) + "|" + jePx + "|" + text; if (!e || e._b === bild) return; e._b = bild;
    const H = 216, m = 108, ax = 54; let dg = "", dk = "", t = "";
    if (wert !== undefined) for (let i = Math.ceil((wert - m * jePx) / klein); i * klein <= wert + m * jePx; i++) {
      const v = i * klein, y = m - (v - wert) / jePx; if (y < 4 || y > H - 4 || (vmin !== undefined && v < vmin) || (vmax !== undefined && v > vmax)) continue;
      if (Math.abs(v / gross - Math.round(v / gross)) < 1e-6) { dg += `M${ax - 12} ${y.toFixed(1)}H${ax}`; if (Math.abs(y - m) > 16) t += `<text x="${ax - 16}" y="${(y + 4).toFixed(1)}">${Math.round(v * 10) / 10}</text>`; }
      else dk += `M${ax - 6} ${y.toFixed(1)}H${ax}`; }
    const oben = vmax !== undefined && wert !== undefined ? Math.max(2, m - (vmax - wert) / jePx) : 2, unten = vmin !== undefined && wert !== undefined ? Math.min(H - 2, m - (vmin - wert) / jePx) : H - 2;
    e.innerHTML = `<path d="M${ax} ${oben.toFixed(1)}V${unten.toFixed(1)}" stroke="${wert === undefined ? STILL : LINE}" stroke-width="1.5" fill="none"/><path d="${dg}" stroke="${LINE}" stroke-width="1.5" fill="none"/><path d="${dk}" stroke="${MID}" fill="none"/><g font-size="12" text-anchor="end" fill="${MID}">${t}</g>`
      + (wert === undefined ? "" : `<path d="M${ax - 2} ${m}l-9 -9h-39v18h39Z" fill="${PAPER}"/><text class="ng" x="${ax - 14}" y="${m + 4}" font-size="12" font-weight="700" text-anchor="end" fill="${BG}">${esc(text)}</text>`);
  }
  // Rundinstrument für die G-Kraft mit Schleppzeiger für den Höchstwert. Die Skala reicht bis 6 g, bei höheren Werten bis 12 g.
  let gEnde = 0, gBild = "";
  const GM = [113, 114, 74];
  function gPunkt(v, r) { const a = (-135 + clamp01(v / gEnde) * 270) * Math.PI / 180; return [GM[0] + r * Math.sin(a), GM[1] - r * Math.cos(a)]; }
  function gSkala(ende) {
    gEnde = ende; gBild = ""; const [cx, cy, R] = GM, [x1, y1] = gPunkt(0, R), [x2, y2] = gPunkt(ende, R); let gr = "", kn = "", t = "";
    for (let i = 0; i <= 12; i++) { const v = i * ende / 12, a = gPunkt(v, R - (i % 2 ? 6 : 11)), b = gPunkt(v, R), d = `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`; if (i % 2) kn += d; else gr += d;
      if (i % 4 === 0) { const [x, y] = gPunkt(v, R - 24); t += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${v}</text>`; } }
    el("Gd").innerHTML = `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}A${R} ${R} 0 1 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${LINE}" stroke-width="1.5"/><path id="lsGpk" stroke="${STILL}" stroke-width="4"/><path d="${gr}" stroke="${LINE}" stroke-width="1.5"/><path d="${kn}" stroke="${MID}"/>`
      + `<g font-size="12" text-anchor="middle" fill="${MID}">${t}</g><path id="lsGpz" fill="${FLOW}"/><path id="lsGn" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="6" fill="${BG}" stroke="${LINE}" stroke-width="2"/>`;
    delete E.Gpk; delete E.Gpz; delete E.Gn;
  }
  function gZeiger(g, spitze) {
    const ende = Math.max(Math.abs(g || 0), spitze || 0) > 6 ? 12 : 6; if (ende !== gEnde) gSkala(ende);
    const bild = g === undefined ? "-" : Math.round(Math.abs(g) * 40) + "|" + Math.round((spitze || 0) * 40); if (bild === gBild) return; gBild = bild;
    const [cx, cy, R] = GM;
    if (g === undefined) { at("Gn", "d", ""); at("Gpk", "d", ""); at("Gpz", "d", ""); return; }
    const [nx, ny] = gPunkt(Math.abs(g), R - 16); at("Gn", "d", `M${cx} ${cy}L${nx.toFixed(1)} ${ny.toFixed(1)}`);
    if (spitze === undefined || spitze <= 0) { at("Gpk", "d", ""); at("Gpz", "d", ""); return; }
    const p = Math.min(spitze, gEnde), [ax, ay] = gPunkt(0, R - 3), [bx, by] = gPunkt(p, R - 3), w = (-135 + p / gEnde * 270) * Math.PI / 180, [tx_, ty] = gPunkt(p, R + 2);
    at("Gpk", "d", `M${ax.toFixed(1)} ${ay.toFixed(1)}A${R - 3} ${R - 3} 0 ${p / gEnde * 270 > 180 ? 1 : 0} 1 ${bx.toFixed(1)} ${by.toFixed(1)}`);
    at("Gpz", "d", `M${tx_.toFixed(1)} ${ty.toFixed(1)}L${(cx + (R + 14) * Math.sin(w - .1)).toFixed(1)} ${(cy - (R + 14) * Math.cos(w - .1)).toFixed(1)}L${(cx + (R + 14) * Math.sin(w + .1)).toFixed(1)} ${(cy - (R + 14) * Math.cos(w + .1)).toFixed(1)}Z`);
  }
  /* Verlauf über 60 Sekunden: Die Anzeige schreibt zweimal je Sekunde Tempo und G-Kraft mit. Das Spiel liefert keinen Verlauf. */
  const HV = [], HG = []; let hZeit = 0, hNeu = true;
  function merke(c) {
    const t = performance.now(); if (t - hZeit < 500) return; hZeit = t;
    const ins = c && c.vs ? c.ins : null; HV.push(ins ? num(ins.speed) : undefined); HG.push(gLast(ins));
    if (HV.length > 121) { HV.shift(); HG.shift(); } hNeu = true;
  }
  function verlauf() {
    if (!hNeu) return; hNeu = false;
    const x0 = 44, y0 = 44, pw = 216, ph = 106, g2y = 196, g2h = 46, n = HV.length, X = i => x0 + pw * (120 - (n - 1 - i)) / 120;
    const zug = (werte, lo, hi, oben, hoch) => { let d = "", fl = "", an = -1, lx = 0, ly = 0;
      werte.forEach((v, i) => { if (v === undefined) { if (an >= 0) fl += `L${X(i - 1).toFixed(1)} ${oben + hoch}Z`; an = -1; return; }
        const x = X(i), y = oben + (hi - Math.max(lo, Math.min(hi, v))) / (hi - lo) * hoch; d += (an < 0 ? "M" : "L") + x.toFixed(1) + " " + y.toFixed(1);
        if (an < 0) { fl += `M${x.toFixed(1)} ${oben + hoch}L${x.toFixed(1)} ${y.toFixed(1)}`; an = i; } else fl += `L${x.toFixed(1)} ${y.toFixed(1)}`; lx = x; ly = y; });
      if (an >= 0) fl += `L${X(n - 1).toFixed(1)} ${oben + hoch}Z`;
      return [d, fl, werte[n - 1] === undefined ? null : [lx, ly]]; };
    const vv = HV.filter(v => v !== undefined), gg = HG.filter(v => v !== undefined).map(Math.abs);
    let lo = vv.length ? Math.min(...vv) : 0, hi = vv.length ? Math.max(...vv) : 100;
    if (hi - lo < 40) { const m = (hi + lo) / 2; lo = m - 20; hi = m + 20; }
    const schritt = hi - lo > 4000 ? 1000 : hi - lo > 400 ? 100 : 10; lo = Math.max(0, Math.floor((lo - (hi - lo) * .08) / schritt) * schritt); hi = Math.ceil((hi + (hi - lo) * .08) / schritt) * schritt;
    const km = hi >= 10000, zahl = v => km ? NF0.format(v / 1000) : String(Math.round(v));
    const [d1, f1, p1] = zug(HV, lo, hi, y0, ph);
    at("Vl", "d", d1); at("Va", "d", f1); at("Vp", "cx", p1 ? p1[0].toFixed(1) : "-9"); at("Vp", "cy", p1 ? p1[1].toFixed(1) : "-9");
    nm("Vy0", zahl(hi)); nm("Vy1", zahl((hi + lo) / 2)); nm("Vy2", zahl(lo)); tx("Ve", km ? "Tempo km/s" : "Tempo m/s");
    const gh = Math.max(2, gg.length ? Math.ceil(Math.max(...gg)) : 2), [d2, , p2] = zug(HG.map(v => v === undefined ? undefined : Math.abs(v)), 0, gh, g2y, g2h);
    at("Gl", "d", d2); at("Gp", "cx", p2 ? p2[0].toFixed(1) : "-9"); at("Gp", "cy", p2 ? p2[1].toFixed(1) : "-9");
  }

  /* ---------- Interdiction und EMP ---------- */
  // Farbe der Stufe, auf der die eigene Uhr steht: lädt auf (Bernstein), aktiv (Fluss), klingt ab (still). Das Wort der Stufe steht immer dabei.
  const UKL = {lad: "zw", aktiv: "zf", entl: "zs", kuehl: "zs"}, KURZM = {snare: "Snare", damp: "Damp.", emp: "EMP"};
  // Geräte: je Gerät ein Block mit dem, was es ab Werk leistet. Hat das Schiff nur ein Gerät, stehen im zweiten Block seine Raketen ab Werk.
  function geraetZeige(g, vs, a, sd) {
    tx("GerT", g ? g.titel : "Interdiction");
    for (let i = 0; i < 2; i++) {
      const art = g ? g.arten[i] : "", rak = g && i === 1 && !art ? (sd && sd.msl) || [] : null; let zeilen = [];
      zeig("Gb" + i, !!g);
      if (art) { const w = GERAET.werte(g, art), [zahl, einheit] = GERAET.teile(w.gross[1]);
        tx("Gk" + i, GERAET.NAME[art]); roh("Gn" + i, GERAET.name(g, art)); tx("Gl" + i, w.gross[0]); nm("Gw" + i, zahl); roh("Ge" + i, einheit); zeilen = w.zeilen; }
      else if (rak) { tx("Gk" + i, "Raketen ab Werk"); roh("Gn" + i, ""); tx("Gl" + i, "Anzahl"); nm("Gw" + i, String(rak.reduce((n, m) => n + (m[1] || 0), 0))); roh("Ge" + i, "");
        zeilen = rak.slice(0, 5).map(m => [String(m[0]).replace(/ Missile$/, ""), `${m[1]}× S${m[3]} ${m[2]}`, 1]); } // Namen aus dem Spiel bleiben, wie sie sind
      for (let j = 0; j < 5; j++) { const z = zeilen[j], id = "Gz" + i + "_" + j; zeig(id, !!z); if (!z) continue; if (z[2]) roh(id + "n", z[0]); else tx(id + "n", z[0]); nm(id + "v", z[1]); }
    }
    GERAET.live(vs, get(a, "state")).forEach(([n, v, st], j) => { tx("Gv" + j + "n", n); tx("Gv" + j, v, [14, 10]); kl("Gv" + j, "mo u" + (st ? " w" : "")); });
  }
  /* Reichweiten: die Geräte als Ringe um das Schiff, im Maßstab zueinander. Das Schiff selbst ist viel kleiner, als es hier steht.
     Läuft ein Gerät laut eigener Uhr, ist sein Ring kräftiger und trägt das Wort dazu. */
  let ringBild = null;
  function ringeZeige(g, vs, sd) {
    const U = umriss(vs, sd), lauf = g ? g.arten.map(a => UHR.stand(a).s === "aktiv" ? 1 : 0).join("") : "", bild = U.bild + "|" + (g ? shipKey : "") + "|" + lauf + "|" + LANG; if (bild === ringBild) return; ringBild = bild;
    const cx = 205, cy = 206, R = 150, ringe = g ? g.arten.map(a => [a, GERAET.reichweite(g, a)]).sort((x, y) => y[1] - x[1]) : [], max = ringe.length ? ringe[0][1] : 0;
    let h = `<path d="M${cx} ${cy - 168}V${cy + 168}M${cx - 168} ${cy}H${cx + 168}" stroke="${RASTER}" stroke-dasharray="2 6"/>`, t = "", eng_ = R;
    ringe.forEach(([a, m], i) => { const rad = R * m / max, f = a === "damp" ? AMBER : FLOW, an = UHR.stand(a).s === "aktiv"; eng_ = Math.min(eng_, rad);
      h += `<circle cx="${cx}" cy="${cy}" r="${rad.toFixed(1)}" stroke="${f}" stroke-width="${an ? 3.4 : i ? 1.6 : 2.2}"${a === "damp" ? ' stroke-dasharray="7 5"' : ""} fill="${f}" fill-opacity="${an ? .16 : .05}"/>`;
      t += `<text x="${cx}" y="${(cy - rad - 7).toFixed(1)}" fill="${f}">${esc(GERAET.KURZ[a].toUpperCase() + " " + GERAET.m(m) + (an ? " / " + T("Aktiv").toUpperCase() : ""))}</text>`; });
    const lang = Math.max(U.y1 - U.y0, 2 * U.halb), s = Math.max(18, Math.min(46, eng_ * .9)) / lang;
    h += schiffG(U, cx, cy - (U.y0 + U.y1) / 2 * s, s);
    if (max) { const stab = [50, 100, 200, 500, 1000, 2000, 5000, 10000].filter(n => R * n / max <= 40).pop() || 50, px = R * stab / max;
      h += `<path d="M24 366V372H${(24 + px).toFixed(1)}V366" stroke="${LINE}" stroke-width="1.2"/>`; t += `<text x="24" y="358" text-anchor="start" font-weight="400" letter-spacing=".8" fill="${MID}">${esc(stab >= 1000 ? NF0.format(stab / 1000) + " km" : NF0.format(stab) + " m")}</text>`; }
    const svg = el("RingS"); svg.innerHTML = h + `<g class="mo" font-size="11.5" font-weight="700" letter-spacing="1.2" text-anchor="middle" paint-order="stroke" stroke="${BG}" stroke-width="5" stroke-linejoin="round">${t}</g>`;
    svg.setAttribute("class", "la gl" + (g ? "" : " blass")); svg.setAttribute("aria-label", T("Reichweite") + (ringe.length ? ": " + ringe.map(([a, m]) => GERAET.KURZ[a] + " " + GERAET.m(m)).join(", ") : ""));
  }
  /* Eigene Uhr: Sie gehört dem ersten Gerät des Schiffs (Snare, sonst EMP, sonst Dampener). Hat das Schiff ein zweites, bekommt es eine
     eigene Taste, die auch seinen Stand nennt. Läuft mit jedem Zeichnen mit, damit ein Tipp sofort wirkt. */
  function uhrZeige(c) {
    const vs = c.vs, g = vs ? GERAET.von(shipRec) : null; if (g) UHR.fuer(vs.className || vs.name, g);
    const a0 = g ? g.arten[0] : "", a1 = g && g.arten[1] || "", st = g ? UHR.stand(a0) : null, st1 = a1 ? UHR.stand(a1) : null, f = st && UKL[st.s] || "";
    roh("UhrT", g ? GERAET.KURZ[a0] : "");
    for (let i = 0; i < 5; i++) { const w = st && st.stufen[i]; zeig("Us" + i, !!w); if (i) zeig("Up" + i, !!w); if (w) { kl("Us" + i, "u" + (i === st.i ? " an" + (f ? " " + f : "") : "")); tx("Us" + i, w, [11, 8]); } }
    nm("Uz", st ? UHR.zeit(st) : "—"); kl("Uz", f); nm("Uv", st && st.dauer ? "/ " + UHR.von(st) : ""); tx("Ud", st ? UHR.dazu(st) : ""); balken("Ub", st ? st.anteil : undefined, f);
    const sperr = (id, aus) => { const b = el(id); if (b && b.disabled !== aus) b.disabled = aus; };
    at("Uk0", "data-uhr", a0); tx("Ukb0", st ? st.knopf || "Läuft ab" : "—"); roh("Uks0", g ? GERAET.KURZ[a0] : ""); kl("Ukl0", !st || st.s === "ruhe" ? "" : st.s === "lad" ? "w" : "an"); sperr("Uk0", !st || !st.knopf);
    zeig("Uk1", !!st1);
    if (st1) { at("Uk1", "data-uhr", a1); tx("Ukb1", st1.knopf || "Läuft ab"); roh("Uks1", GERAET.KURZ[a1] + " " + T(st1.wort) + (st1.s === "ruhe" ? "" : " " + UHR.zeit(st1)), [11, 9]); kl("Ukl1", st1.s === "ruhe" ? "" : st1.s === "lad" ? "w" : "an"); sperr("Uk1", !st1.knopf); }
    sperr("Uk2", !g || g.arten.every(a => UHR.stand(a).s === "ruhe"));
  }
  // Vor dem Auslösen: was das Spiel dazu meldet (gefülltes Quadrat) und was der Spieler selbst prüfen muss (leeres Quadrat)
  function checkZeige(g, vs, a) {
    const z = g ? GERAET.vorher(g, vs, get(a, "state")) : [];
    for (let i = 0; i < 6; i++) { const r = z[i]; zeig("Cr" + i, !!r); if (!r) continue; kl("Cr" + i, "cz " + r[2] + (r[3] ? " w" : "")); tx("Cv" + i, r[1]); tx("Cn" + i, r[0], [13, 10]); } // erst der Wert, dann die Bezeichnung: Sie passt sich in den Platz ein, der bleibt
  }

  /* ---------- Werte eintragen ---------- */
  // Namen aus dem Spiel werden nie übersetzt.
  function roh(id, t, passend) { const e = el(id); if (!e || e._t === t) return; e._t = t; e.textContent = t; if (passend) fasse(e, passend); }
  const schalt = v => !v || !v.enabled ? "—" : v.active ? "Ein" : "Aus";

  // Fluginstrumente: mit jedem Datenpaket
  function schnell(c) {
    const vs = c.vs, ins = vs ? c.ins : null, sd = vs ? shipRec : null;
    const sp = ins ? num(ins.speed) : undefined, alt = ins ? num(ins.altitude) : undefined, nah = alt !== undefined && Math.abs(alt) < 1e6;
    kl("Flug", "la lf " + (nah ? "nahe" : "frei"));
    // Im Grenzbereich (der Knüppel rüttelt) steht das statt der Einheit über dem Tempo, wie in der klassischen Ansicht über den Instrumenten
    const grenz = !!ins && (num(get(c.f, "forceFeedback.stickShaker")) || 0) > .25; kl("Vu", grenz ? "dm x" : "dm");
    if (sp === undefined || sp >= 9999.5) { nm("V", sp === undefined ? "—" : NF0.format(sp / 1000)); tx("Vu", grenz ? "Grenzbereich" : sp === undefined ? "m/s" : "km/s"); band("TpV", undefined, .5, 20, 10, 0, undefined, ""); }
    else { const r = String(Math.round(sp)); nm("V", r); tx("Vu", grenz ? "Grenzbereich" : "m/s"); band("TpV", sp, .5, 20, 10, 0, undefined, r); }
    kl("V", "g52" + (el("V")._t.length > 4 ? " eng" : ""));
    const b = get(ins, "boost"), res = b ? clamp01(num(b.reserves)) : undefined, g = gLast(ins), gmax = gSpitze(ins);
    if (nah) {
      const km = Math.abs(alt) >= 10000, w = km ? alt / 1000 : alt, weit = Math.abs(alt) >= 100000;
      nm("Alt", km ? (weit ? NF0 : NF1).format(w) : String(Math.round(alt))); tx("Altu", km ? "km" : "m"); kl("Alt", "g52" + (el("Alt")._t.length > 4 ? " eng" : ""));
      band("TpH", w, km ? (weit ? .2 : .02) : 2, km ? (weit ? 10 : 1) : 100, km ? (weit ? 5 : .5) : 50, undefined, undefined, km ? (weit ? NF0 : NF1).format(w) : String(Math.round(alt)));
      const ra = num(ins.radarAltitude), vsi = num(ins.verticalSpeedIndicator) || 0, v = Math.abs(vsi) < .05 ? 0 : vsi, rho = num(ins.atmosphericDensity);
      nm("Ralt", ra === undefined || Math.abs(ra) >= 1e6 ? "—" : fmtDist(ra)); nm("Vsi", (v > 0 ? "+" : "") + NF0.format(v) + " m/s"); if (rho >= .0005) nm("Rho", NF2.format(rho) + " kg/m³"); else tx("Rho", "Vakuum");
      nm("Bo1", proz(res)); balken("Bo1b", res, b && b.critical ? "x" : "");
      const hdg = num(ins.heading);
      if (hdg === undefined) { nm("Hdg", "—"); } else {
        const k = Math.round(hdg * 2) / 2, e = el("Rose"); nm("Hdg", String(Math.round(hdg) % 360).padStart(3, "0") + "°");
        if (e._w !== k) { e._w = k; e.setAttribute("transform", `rotate(${-k} 113 112)`);
          for (let i = 0; i < 4; i++) { const a = (i * 90 - k) * Math.PI / 180, t = el("Rb" + i); t.setAttribute("x", (113 + 50 * Math.sin(a)).toFixed(1)); t.setAttribute("y", (112 - 50 * Math.cos(a) + 5).toFixed(1)); } } }
      nm("G1", g === undefined ? "—" : NF1.format(g) + " g" + (gmax !== undefined ? " / " + T("Max") + " " + NF1.format(gmax) : "")); balken("G1b", g === undefined ? undefined : Math.abs(g) / (Math.max(Math.abs(g), gmax || 0) > 6 ? 12 : 6), Math.abs(g) >= 7 ? "x" : Math.abs(g) >= 4 ? "w" : "");
    } else {
      const set = get(c.fl, "settings"); tx("Kop", schalt(get(set, "ifcsCoupled"))); tx("Lim", schalt(get(set, "ifcsSpeedLimiter")));
      nm("Bo2", res === undefined ? "—" : NF0.format(res * 100)); band("TpB", res === undefined ? undefined : res * 100, .5, 20, 10, 0, 100, res === undefined ? "" : NF0.format(res * 100));
      nm("BoOut", b ? proz(num(b.output)) : "—"); tx("BoSt", !b ? "—" : b.critical ? "Kritisch" : b.engaged ? "Aktiv" : "Bereit"); kl("BoSt", b && b.critical ? "u x" : "u");
      gZeiger(vs ? g : undefined, gmax); nm("G2", g === undefined ? "—" : NF1.format(g) + " g"); nm("Gmax", gmax === undefined ? "—" : NF1.format(gmax) + " g"); tx("Gsafe", schalt(get(set, "ifcsGSafe")));
    }
    nm("Scm", sd && sd.scm ? NF0.format(sd.scm) : "—"); nm("Vmax", sd && sd.max ? NF0.format(sd.max) : "—");
    verlauf();
  }

  const MTXT = {pwr: ["Energie prüfen", "Energie Störung"], wpn: ["Waffen prüfen", "Waffen Störung"], thr: ["Schub prüfen", "Schub Störung"], shld: ["Schild prüfen", "Schild Störung"], cool: ["Kühler prüfen", "Kühler Störung"],
    qdrv: ["Quantum prüfen", "Quantum Störung"], radr: ["Radar erfasst uns", "Radar erfasst uns"], prox: ["Nähe Hinweis", "Nähe Warnung"], hit: ["Treffer Hinweis", "Treffer Warnung"], misl: ["Rakete Hinweis", "Rakete im Anflug"]};
  const MORT = {pwr: "pp", cool: "cool", thr: "thr", shld: "shg", wpn: "wpn", qdrv: "qd"}; // radr steht an keiner Anlage: Ein fremdes Radar erfasst uns (LEUCHTEN)
  const MODUS = {INACTIVE: "Kein Modus", FLIGHT: "Flug", COMBAT: "Kampf", TURRET: "Turret", MISSILE: "Raketen", SCANNING: "Scan", MINING: "Bergbau", SALVAGE: "Bergung", REFUEL: "Tanken", QUANTUM_NAVIGATION: "Quantum", UNSPECIFIED: "—"};
  const QT = {OFF: "Aus", IDLE: "Bereit", ALIGNING: "Richtet aus", TRAVELING: "Im Sprung", TUNNEL: "Im Tunnel", COOLDOWN: "Kühlt ab", UNSPECIFIED: "—"};
  const FNAME = [["Vorn", "Heck", "Links", "Rechts"], [LX("V", "F"), LX("H", "B"), "L", "R"]];
  const zwei = n => String(n).padStart(2, "0");

  // Alles Übrige: etwa dreimal je Sekunde
  function langsam(c) {
    const vs = c.vs, a = c.a, f = c.f, ins = vs ? c.ins : null, sd = vs ? shipRec : null, an = LEUCHTEN.meld(vs), anB = LEUCHTEN.bau(vs), pw = get(vs, "power"), fs = get(c.fl, "state"); // Triebwerksmeldungen nur im SCM-Modus (gemeinsam.js)
    const typ = vs ? en(vs.type, "VEHICLE_TYPE_") : "", opm = a ? en(get(a, "state.operatorMode"), "ACTOR_OPERATOR_MODE_") : "UNSPECIFIED", crew = en(get(a, "state.crewRole"), "ACTOR_CREW_ROLE_");
    const ger = sd ? GERAET.von(sd) : null; if (ger) UHR.fuer(vs.className || vs.name, ger); // Schiff mit Quantum-Störgerät oder EMP: Q9 im Anlagenschema und das Blatt „Interdiction“
    /* Kopf */
    tx("Art", typ === "GROUND" || typ === "GRAVLEV" ? "Fahrzeug" : "Schiff");
    roh("Name", vs ? (vs.name || vs.className || T("Unbekanntes Fahrzeug")) : T("Kein Fahrzeug"), [30, 15]);
    nm("Masse", sd && sd.l && sd.w ? `${NF1.format(sd.l)} × ${NF1.format(sd.w)} m / ${NF1.format((sd.mass || 0) / 1000)} t / ${NF0.format(sd.cargo || 0)} SCU` : "");
    roh("Rolle", sd && sd.role ? (LANG === "en" ? sd.role : sd.role.split(" / ").map(r => ROLLE[r] || r).join(" / ")) : vs ? T(TXT.vtype[typ] || "") : "");
    zeig("Crew", !!vs && crew !== "UNSPECIFIED"); tx("Crew", TXT.role[crew] || ""); zeig("Land", !!(vs && fs && fs.isLanded));
    const hier = (get(a, "state.location.hierarchy") || []).map(x => x.displayName || x.id).filter(Boolean), jur = get(a, "state.location.jurisdiction");
    roh("Ort", hier.length ? hier[hier.length - 1] : a ? T("Ort unbekannt") : "—", [24, 13]);
    // Der Pfad weicht der Gerichtsbarkeit: Passt er nicht ganz daneben, fällt vorn ein Glied weg. Passt keins, steht die Gerichtsbarkeit allein.
    const pf = hier.slice(Math.max(0, hier.length - 3), -1), jn = jur ? String(jur.displayName || jur.id || "") : "", pe = el("Pfad"), pk = pf.join(" › ") + "\n" + jn;
    zeig("Jur", !!jn); roh("Jur", jn);
    if (pe && pe._pk !== pk) { pe._pk = pk; let i = 0; do roh("Pfad", pf.slice(i).join(" › ")); while (pe.scrollWidth > pe.clientWidth + 1 && ++i <= pf.length); }
    const mm = get(vs, "masterMode"), gap = vs && (opm === "MINING" || opm === "SALVAGE") && CFG.pwWarn !== 0 ? powerGap(vs) : "";
    // Fehlt im Bergbau oder bei der Bergung die Energie, gehört die Zeile unter dem Modus der Warnung allein: Neben „SCM“ passt sie nicht ganz hinein.
    tx("Modus", !a ? "—" : !vs ? "Zu Fuß" : opm !== "MINING" && opm !== "SALVAGE" && crew === "GUNNER" ? "Turret" : (MODUS[opm] || "—"), [30, 16]); // der Schütze am Bergbaulaser ist im Bergbau
    zeig("MM", !!mm && !gap); roh("MM", mm ? T(TXT.mm[en(mm.mode, "VEHICLE_MASTER_MODE_")] || "—") : ""); tx("MMs", gap === "pp" ? "Energie aus" : gap === "wp" ? "Waffen aus" : mm ? (mm.spooled ? "Bereit" : "Spult") : ""); kl("MMs", "u" + (gap === "pp" ? " px" : gap ? " pw" : ""));
    kl("KM", "la lpl kM" + (gap === "pp" ? " x" : gap ? " w" : ""));
    const q = get(vs, "quantumTravel"), qs = q ? en(q.state, "QUANTUM_TRAVEL_STATE_") : null, sh = get(vs, "shields"), lvl = num(get(sh, "level")), faces = sh ? (sh.faces || []).map(Number) : [], nf = faces.length;
    const h2 = ins ? num(ins.hydrogenFuel) : undefined, qf = ins ? num(ins.quantumFuel) : undefined, hp = num(get(vs, "health"));
    if (haupt) {
    /* Meldetafel */
    for (const [k] of MELD) { const s = an ? stufe(an[k]) : -2; kl("A_" + k, "lme" + (s === 2 ? " x" : s === 1 ? " w" : s === -1 ? " ab" : s === 0 ? "" : " n") + (an && blinkt(an[k]) ? " bl" : "")); }
    /* Anlagenschema */
    const pp = pw ? !!pw.powerplants : null, sPwr = an ? stufe(an.pwr) : 0;
    kl("Q0", "fd" + (pp === null ? " na" : pp ? "" : " off")); kl("Bus", "la lbus" + (pp ? "" : " na")); kl("C_pp", "la lc " + (pp === null ? "na" : sPwr === 2 ? "alarm" : sPwr === 1 ? "warn" : pp ? "paper" : "dim"));
    tx("Cs_pp", pp === null ? "—" : sPwr === 2 ? "Störung" : sPwr === 1 ? "Prüfen" : pp ? "Ein / Schalter zu" : "Aus / Schalter offen");
    // Hauptschalter: Ausschalten verlangt Halten, Einschalten genügt ein Tipp
    { const b = el("Q0b"), aus = pp === false; if (b._c !== aus) { b._c = aus; b.toggleAttribute("data-confirm", !aus); if (!aus) b.setAttribute("data-confirm", "1500");
        const t = T(aus ? "Hauptschalter: Energie einschalten" : "Hauptschalter: zum Ausschalten gedrückt halten"); b.title = t; b.setAttribute("aria-label", t); } }
    let ein = 0, aus = 0;
    ABG.forEach(([k, , pk, ak], i) => {
      if (k === "res") {
        /* Q9 ist auf den meisten Schiffen frei. Auf Schiffen mit Quantum-Störgerät oder EMP trägt der Abgang das Gerät: Name, Reichweiten ab Werk
           und der Stand der eigenen Uhr. Die Zuleitung bleibt gestrichelt, weil das Spiel für das Gerät weder Strom noch Zustand meldet. */
        zeig("Mf_res", !!ger); zeig("Mw_res", !!ger); tx("Nres", ger ? "Gerät" : "Reserve");
        // die zweite Zeile des Kastens: Ein langer Gerätename („2 × TroMag Burst Generator“) bekommt eine kleinere Schrift, statt abgeschnitten
        // zu werden. Gemessen wird am Text selbst und auf Bruchteile genau (ein halbes Pixel zu viel setzt schon die drei Punkte), und erst,
        // sobald der Kasten zu sehen ist: Auf den Blättern ohne Anlagenschema hat er keine Breite.
        const zeile = (t, name) => { const e = el("Cs_res"); if (!e) return; if (e._t !== t) { e._t = t; e._f = 0; e.textContent = name ? t : T(t); }
          if (!e._f && e.parentNode.clientWidth) { e._f = 1; const p = e.parentNode; let fs = 12; p.style.fontSize = ""; while (e.getBoundingClientRect().width > p.getBoundingClientRect().width && fs > 9) p.style.fontSize = --fs + "px"; } };
        if (!ger) { kl("Q9", "fd na"); kl("C_res", "la lc hatch"); tx("Ct_res", "Reserve"); zeile("Nicht belegt"); return; }
        const u = UHR.kurz(ger), mz = ger.arten.length > 1 ? ger.arten.map(x => [KURZM[x], GERAET.m(GERAET.reichweite(ger, x))]) : ger.emp ? [["EMP", GERAET.m(ger.emp.r)], ["Laden", GERAET.s(ger.emp.lad)]] : [[KURZM.damp, GERAET.m(ger.qig.damp)]];
        kl("Q9", "fd ug"); kl("C_res", "la lc norm"); tx("Ct_res", ger.kurz); zeile(u[2] === "ruhe" ? GERAET.name(ger, ger.arten[0]) : u[0] + " " + T(u[1]), 1);
        for (let n = 0; n < 2; n++) { zeig("Mr_res" + n, !!mz[n]); if (mz[n]) { tx("M_res" + n + "n", mz[n][0]); nm("M_res" + n, mz[n][1]); } }
        return; }
      const s = anB && ak ? stufe(anB[ak]) : 0; let o, sub;
      if (k === "qd") { o = !q ? null : !(qs === "OFF" || s === -1); sub = !vs ? "—" : !q ? "Kein Antrieb" : o ? (QT[qs] || "—") : "Aus"; }
      else { o = pw ? !!pw[pk] : null; sub = o === null ? "—" : o ? "Ein" : "Aus"; }
      if (o !== null && s === 2) sub = o ? "Störung" : "Aus / Störung"; else if (o !== null && s === 1) sub = !o ? "Aus / Prüfen" : k === "thr" ? "Schub prüfen" : "Prüfen";
      kl("Q" + (i + 1), "fd" + (o === null ? " na" : o ? "" : " off")); kl("C_" + k, "la lc " + (o === null ? (k === "qd" && vs ? "hatch" : "na") : s === 2 ? "alarm" : s === 1 ? "warn" : o ? "norm" : "dim")); tx("Cs_" + k, sub);
      if (o) ein++; else if (o === false) aus++;
    });
    nm("Nein", pw ? String(ein) : "—"); nm("Naus", pw ? String(aus) : "—");
    const sCool = an ? stufe(an.cool) : -2, kuehlt = pw ? !!pw.coolers : null;
    roh("M_coolk", sCool > 0 ? "COOL" : "—"); kl("M_coolk", "mv" + (sCool === 2 ? " x" : sCool === 1 ? " w" : "")); tx("M_cool", sCool === 2 ? "Kritisch" : sCool === 1 ? "Hinweis" : sCool === -1 ? "Aus" : sCool === 0 ? "Keine" : "—"); kl("M_cool", "mv u" + (sCool === 2 ? " x" : sCool === 1 ? " w" : ""));
    kl("Kk", "kk" + (kuehlt === null ? " na" : sCool === 2 || !kuehlt ? " steht" : " laeuft")); tx("KkT", kuehlt === null ? "" : sCool === 2 || !kuehlt ? "Kühlkreis steht" : "Kühlkreis läuft"); kl("KkT", "la mo u" + (kuehlt === null ? "" : sCool === 2 || !kuehlt ? " x" : " fl"));
    nm("M_shHp", sd && sd.shield ? NF0.format(sd.shield) : "—"); balken("M_sh", sh ? lvl : undefined, lvl < .15 ? "x" : lvl < .4 ? "w" : "");
    for (let i = 0; i < 4; i++) { const v = faces[i]; zeig("Fc" + i, i < Math.max(1, nf)); if (i >= Math.max(1, nf)) continue;
      tx("Fn" + i, nf === 1 ? "∅" : FNAME[1][i]); sty("Fb" + i, "height", v === undefined ? "0px" : Math.round(clamp01(v) * 24) + "px"); kl("Fc" + i, "lfc" + (v === undefined ? " n" : v < .25 ? " x" : v < .6 ? " w" : "")); }
    const ox = get(a, "vitals.oxygen"), o2 = ox && num(ox.max) ? num(ox.current) / num(ox.max) : undefined; nm("M_o2", proz(o2)); balken("M_o2b", o2, o2 < .3 ? "x" : o2 < .6 ? "w" : "");
    const bo = get(ins, "boost"), res = bo ? clamp01(num(bo.reserves)) : undefined; nm("M_bo", proz(res)); balken("M_bob", res, bo && bo.critical ? "x" : "");
    const waffen = get(c.w, "weapons") || [], cm = (get(c.w, "countermeasures") || []).reduce((n, x) => n + (num(x.amount) || 0), 0);
    nm("M_wr", c.w && vs ? waffen.filter(x => x.readyToFire).length + " / " + waffen.length : "—"); nm("M_cm", c.w && vs && (c.w.countermeasures || []).length ? String(cm) : "—");
    const wort = s => s === 2 ? "Alarm" : s === 1 ? "Hinweis" : s === -1 ? "Aus" : s === 0 ? "Frei" : "—", farbe = s => "mv u" + (s === 2 ? " x" : s === 1 ? " w" : "");
    for (const k of ["radr", "prox"]) { const s = an ? stufe(an[k]) : -2; tx("M_" + k, k === "radr" && s > 0 ? "Erfasst" : wort(s)); kl("M_" + k, farbe(s)); }
    const grav = num(get(a, "vitals.gravity")); nm("M_g", grav === undefined || !vs ? "—" : NF1.format(grav) + " g"); balken("M_gb", grav === undefined || !vs ? undefined : grav / 4, "");
    nm("M_sp", q ? proz(num(q.spoolRatio)) : "—"); nm("M_ka", q ? proz(num(q.calibrationRatio)) : "—");
    const tank = (id, tid, v) => { nm(id, proz(v)); kl(tid, "la ltank" + (v === undefined ? " n" : v <= .15 ? " x" : v <= .4 ? " w" : "")); sty(tid, "--f", v === undefined ? "0%" : Math.round(clamp01(v) * 100) + "%"); };
    tank("H2", "Th", h2); tank("Qf", "Tq", qf);
    kl("Fh", "fl" + (h2 === undefined ? " na" : pw && pw.engines ? " an" : "")); kl("Fq", "fl" + (qf === undefined ? " na" : q && (qs === "ALIGNING" || qs === "TRAVELING") ? " an" : ""));
    }
    /* Riss, Meldeliste, Marken. Ohne Riss steht die Liste nicht auf dem Blatt: Dann tragen die Marken ein Ausrufezeichen statt der Nummer. */
    const mitRiss = da.has("riss");
    if (mitRiss) {
    rissZeichne(vs, sd);
    nm("Rumpf", proz(hp)); kl("Rumpf", "mo g40" + (hp === undefined ? "" : hp < .25 ? " x" : hp < .5 ? " w" : ""));
    nm("HullHp", sd && sd.hull ? NF0.format(sd.hull) + " HP" : "—"); nm("Armor", sd && sd.armor ? NF0.format(sd.armor) + " HP" : "—");
    const cc = cmCounts(c.w); nm("Decoy", vs && cc.d !== undefined ? String(cc.d) : "—"); nm("Noise", vs && cc.n !== undefined ? String(cc.n) : "—");
    roh("Msl", sd && sd.msl && sd.msl.length ? Object.entries(sd.msl.reduce((o, m) => { o[m[3]] = (o[m[3]] || 0) + (m[1] || 0); return o; }, {})).map(([g, n]) => `${n}× S${g}`).join(" / ") : vs && sd ? T("keine") : "—");
    }
    const ml = [];
    if (gap) ml.push([gap === "pp" ? (opm === "MINING" ? "Bergbau ohne Strom" : "Bergung ohne Strom") : "Waffenenergie aus", gap === "pp" ? 2 : 1, gap === "pp" ? "pp" : "wpn"]);
    if (an) for (const lv of [2, 1]) for (const [k] of MELD) if (stufe(an[k]) === lv) ml.push([MTXT[k][lv - 1], lv, MORT[k] || ""]);
    { const qn = vs ? QWARN.navKurz() : ""; if (qn) ml.push([qn, 2, "qd"]); } // der NAV-Modus wird nicht bereit (gemeinsam.js: QWARN): Marke am Quantumantrieb
    if (sh && pw && !pw.shieldGenerators) ml.push(["Schild aus", 1, "shg"]);
    else if (nf > 1) faces.slice(0, 4).forEach((v, i) => { if (v < .6) ml.push([T("Schild") + " " + T(FNAME[0][i]) + " " + T(proz(v)), v < .25 ? 2 : 1, "f" + i, 1]); });
    else if (nf === 1 && faces[0] < .6) ml.push([T("Schild") + " " + T(proz(faces[0])), faces[0] < .25 ? 2 : 1, "f0", 1]);
    ml.sort((x, y) => y[1] - x[1]); // Störungen vor Hinweisen, sonst in der Reihenfolge von oben
    const orte = {}; ml.forEach(([, lv, ort], i) => { if (ort && !orte[ort]) orte[ort] = [i + 1, lv]; });
    const zeilen = ml.length > 4 ? ml.slice(0, 3) : ml;
    // „3 weitere“ und „Meldung 2“ gehen fertig zusammengesetzt an T: Ihre Einträge im Wörterbuch stehen mit {0#} (nur Zahlen), die findet Tf an der Vorlage nicht
    if (mitRiss) ht("Ml", !vs ? `<tr class="dm"><th scope="row">—</th><td>—</td></tr>` : !ml.length ? `<tr class="dm"><th scope="row">—</th><td>${esc(T("Keine"))}</td></tr>`
      : zeilen.map(([t, lv, , fertig], i) => `<tr class="${lv === 2 ? "x" : "w"}"><th scope="row">${i + 1}</th><td>${eng(fertig ? t : T(t))}</td></tr>`).join("") + (ml.length > 4 ? `<tr class="dm"><th scope="row">+</th><td>${esc(T((ml.length - 3) + " weitere"))}</td></tr>` : ""));
    for (const k of ["pp", "cool", "shg", "she", "life", "thr", "wpn", "sens", "grav", "res", "qd", "f0", "f1", "f2", "f3", "g0", "g1", "g2", "g3"]) { const o = orte[k[0] === "g" ? "f" + k[1] : k], e = el("T_" + k); if (!e) continue; const bild = o ? o.join() + mitRiss : "";
      if (e._b !== bild) { e._b = bild; e.toggleAttribute("hidden", !o); if (o) { e.lastChild.textContent = mitRiss ? o[0] : "!"; e.firstChild.setAttribute("fill", o[1] === 2 ? GLUT : AMBER); e.setAttribute("aria-label", mitRiss ? T("Meldung " + o[0]) : T(o[1] === 2 ? "Störung" : "Hinweis")); } } }
    /* Schild */
    if (da.has("polar")) {
    polarZeichne(faces); nm("ShG", sh ? proz(lvl) : "—"); nm("ShHp", sd && sd.shield ? NF0.format(sd.shield) + " HP" : ""); kl("PolarS", "la gl" + (sh ? "" : " blass"));
    for (let i = 0; i < 4; i++) { const da = i < nf; zeig("Pf" + i, da || (i === 0 && !!vs)); if (!da) { if (i === 0) { tx("Pn0", vs ? "Kein Schild" : ""); nm("Pv0", ""); } continue; }
      tx("Pn" + i, nf === 1 ? "Rundum" : FNAME[0][i]); nm("Pv" + i, proz(faces[i])); kl("Pv" + i, faces[i] < .25 ? "x" : faces[i] < .6 ? "w" : ""); }
    }
    /* Lage: Fahrzeug und Schildflächen auf dem Blatt Kampf */
    if (da.has("lage")) {
    lageZeichne(LAGE, vs, sd, faces, hp); nm("LaG", sh ? proz(lvl) : "—"); nm("LaHp", sd && sd.shield ? NF0.format(sd.shield) + " HP" : ""); kl("LageS", "la gl" + (vs ? "" : " blass"));
    for (let i = 0; i < 4; i++) { const da = i < nf; zeig("Lf" + i, da || (i === 0 && !!vs)); if (!da) { if (i === 0) { tx("Ln0", vs ? "Kein Schild" : ""); nm("Lv0", ""); } continue; }
      tx("Ln" + i, nf === 1 ? "Rundum" : FNAME[0][i]); nm("Lv" + i, proz(faces[i])); kl("Lv" + i, faces[i] < .25 ? "x" : faces[i] < .6 ? "w" : ""); }
    }
    /* Interdiction und EMP */
    if (da.has("geraet")) geraetZeige(ger, vs, a, sd);
    if (da.has("ringe")) ringeZeige(ger, vs, sd);
    if (da.has("check")) checkZeige(ger, vs, a);
    /* Quantum */
    if (da.has("quant")) {
    const ziel = get(q, "destination"), unterwegs = qs === "TRAVELING" || qs === "ALIGNING", TU = vs ? REISE.tunnel : null;
    tx("Qs", TU ? QT.TUNNEL : q ? (QT[qs] || "—") : vs ? "Kein Antrieb" : "—"); roh("Qz", TU ? TU.nach || TU.ziel || "—" : ziel ? String(ziel.displayName || ziel.id || "") : q ? T("Kein Ziel") : "—"); kl("Qz", "mo u" + (ziel || TU ? " da" : ""));
    nm("Qsp", q ? proz(num(q.spoolRatio)) : "—"); balken("Qspb", q ? num(q.spoolRatio) : undefined, ""); nm("Qka", q ? proz(num(q.calibrationRatio)) : "—"); balken("Qkab", q ? num(q.calibrationRatio) : undefined, "");
    const qk = qf === undefined ? "" : qf <= .15 ? "x" : qf <= .4 ? "w" : ""; nm("Qtr", proz(qf)); balken("Qtrb", qf, qk); kl("Qtr", qk); kl("Qtrn", "u" + (qk ? " " + qk : ""));
    tx("Qzeitn", TU ? "Austritt in etwa" : unterwegs && q.etaSeconds !== undefined ? "Ankunft in" : "Spulzeit"); nm("Qweg", unterwegs && q.remainingDistanceM !== undefined ? fmtDist(num(q.remainingDistanceM)) : "");
    nm("Qzeit", TU ? reiseRest() : unterwegs && q.etaSeconds !== undefined ? fmtDur(num(q.etaSeconds)) : sd && sd.qspool ? NF1.format(sd.qspool) + " s" : "—");
    }
    /* Zustand: Rumpf, Schild und Tanks auf den Blättern ohne Riss */
    if (da.has("zust")) {
      nm("Zr", proz(hp)); kl("Zr", "mo g40" + (hp === undefined ? "" : hp < .25 ? " x" : hp < .5 ? " w" : ""));
      nm("ZrHp", sd && sd.hull ? NF0.format(sd.hull) + " HP" : "—"); nm("ZrAr", sd && sd.armor ? NF0.format(sd.armor) + " HP" : "—"); nm("ZrSh", sd && sd.shield ? NF0.format(sd.shield) + " HP" : "—");
      // Laden und Fallen des Schilds und die Reichweite des Wasserstoffs aus dem Verlauf der letzten Sekunden, wie in den Fenstern
      let zug = "", weit = "";
      if (sh && hist.sh.length > 6) { const [t0, v0] = hist.sh[0], [t1, v1] = hist.sh[hist.sh.length - 1], rate = (v1 - v0) / ((t1 - t0) / 1000); if (rate > .002 || rate < -.004) zug = (rate > 0 ? "+" : "−") + NF1.format(Math.abs(rate) * 100) + " %/s"; }
      if (h2 !== undefined && hist.h2.length > 8) { const [t0, v0] = hist.h2[0], [t1, v1] = hist.h2[hist.h2.length - 1], rate = (v0 - v1) / ((t1 - t0) / 1000); if (rate > 2e-6) weit = fmtDur(v1 / rate); }
      const aus = !!(sh && pw && !pw.shieldGenerators), sk = !sh ? "" : aus || lvl < .15 ? "x" : lvl < .4 ? "w" : "", hk = h2 === undefined ? "" : h2 <= .15 ? "x" : h2 <= .4 ? "w" : "", qk = qf === undefined ? "" : qf <= .15 ? "x" : qf <= .4 ? "w" : "";
      nm("Zs", sh ? proz(lvl) : vs ? T("Kein Schild") : "—"); kl("Zs", sk); nm("ZsD", aus ? T("Aus") : zug); kl("ZsD", "dt" + (aus || zug.startsWith("−") ? " w" : ""));
      nm("Zh", proz(h2)); kl("Zh", hk); nm("ZhD", weit ? Tf("reicht {0}", weit) : ""); nm("Zq", qf === undefined && ins ? T("Kein Tank") : proz(qf)); kl("Zq", qk);
      const d = sess.dmg[0]; roh("Zd", d ? TF.format(new Date(d.t)) + " " + T(d.text) : vs ? T("Keine Schäden in dieser Sitzung") : "");
    }
    /* Konto und Gesetz */
    if (da.has("konto")) {
      const st = get(a, "state"), bal = num(get(st, "uecBalance")), d = bal && sess.uec0 !== undefined ? bal - sess.uec0 : undefined, cs = num(get(st, "crimeStat")) || 0;
      nm("Ko", bal ? NF0.format(bal) : "—"); nm("KoD", d === undefined ? "—" : (d > 0 ? "+" : "") + NF0.format(d)); kl("KoD", d < 0 ? "w" : "");
      roh("KoJ", a ? (jn || T("keine")) : "—"); nm("KoC", !a ? "—" : cs > 0 ? String(cs) : T("sauber")); kl("KoC", cs > 0 ? "u x" : "u");
      tx("KoZ", !a ? "—" : get(a, "state.location.armisticeZone") ? "Waffenruhe" : "keine"); kl("KoZ", "u");
    }
    /* Auftrag */
    const tc = get(a, "state.trackedContract"), det = get(tc, "details");
    kl("Auf", "la lf lauf" + (det ? "" : " leer"));
    if (det) { tx("At", det.title || "Auftrag"); tx("Az", get(det, "currentObjective.text") || ""); // wie in den Fenstern: Texte des Spiels bleiben, die der Demo finden ihre Übersetzung
      const fertig = num(det.objectivesCompleted) || 0, alle = num(det.objectivesTotal) || 0, endet = num(det.endsAtUnixMs), jetzt = num(get(f, "header.gameTimeUnixMs")) || Date.now(); let k = "";
      if (alle && alle <= 8) for (let i = 0; i < alle; i++) k += `<i${i < fertig ? ' class="voll"' : ""}></i>`;
      ht("Aq", alle ? `${k}<b>${fertig} / ${alle}</b>` : ""); ht("Ar", endet ? `${esc(T("RESTZEIT"))} <b${endet - jetzt < 300000 ? ' class="eil"' : ""}>${eng(fmtDur((endet - jetzt) / 1000))}</b>` : "");
    } else { tx("At", tc ? "Auftrag wird geladen" : "Kein Auftrag verfolgt"); tx("Az", ""); ht("Aq", ""); ht("Ar", ""); }
    /* Schriftfeld */
    const dbg = get(f, "game.debug"), uni = num(get(dbg, "universeTimeUnixMs")), zeit = new Date(uni || Date.now() - new Date().getTimezoneOffset() * 60000);
    tx("Ben", seite === "inter" && ger ? ger.titel : seite !== "sheet" ? VIEWS.find(x => x[0] === seite)[2] : typ === "GROUND" || typ === "GRAVLEV" ? "Anlagenschema Fahrzeug" : "Anlagenschema Schiff");
    { const bl = VIEWS.filter(x => x[0] !== "inter" || ger || seite === "inter"); nm("Bl", (bl.findIndex(x => x[0] === seite) + 1) + " / " + bl.length); } // das Blatt „Interdiction“ zählt nur mit, solange es in der Leiste steht
    nm("Stand", `${zeit.getUTCFullYear()}-${zwei(zeit.getUTCMonth() + 1)}-${zwei(zeit.getUTCDate())} / ${zwei(zeit.getUTCHours())}:${zwei(zeit.getUTCMinutes())}:${zwei(zeit.getUTCSeconds())}`);
    const sfps = num(get(dbg, "server.fps")), ping = num(get(dbg, "network.pingMs")); nm("Srv", sfps === undefined ? "—" : NF0.format(sfps) + " FPS"); nm("Ping", ping === undefined ? "—" : NF0.format(ping) + " ms");
    roh("Prof", PROF.name(PROF.n));
    { // Schwellen wie im Fenster „Pilot“ der klassischen Ansicht: Bernstein unter -20 und über 40 °C und wenn die Luft nicht atembar ist
      const env = get(a, "environment"), ext = num(get(env, "externalTemperature"));
      nm("Temp", !env || ext === undefined ? "—" : NF1.format(ext) + " °C"); kl("Temp", env && (ext < -20 || ext > 40) ? "w" : "");
      tx("Luft", !env ? "—" : env.breathableAtmosphere ? "Luft atembar" : "Luft nicht atembar"); kl("Luft", env && !env.breathableAtmosphere ? "w" : ""); }
    /* Tasten */
    const taste = (k, text, lampe) => { tx("Ks_" + k, text); kl("Kl_" + k, lampe); };
    const gear = fs && fs.gear !== undefined ? en(fs.gear, "VEHICLE_COMPONENT_DEPLOYMENT_STATE_") : null, tuer = get(vs, "doors"), offen = tuer && en(tuer.openState, "DOOR_OPEN_STATE_"), zu = tuer && en(tuer.lockState, "DOOR_LOCK_STATE_");
    taste("gear", gear ? TXT.dep[gear] : "—", gear === "DEPLOYED" ? "an" : gear && gear !== "RETRACTED" && gear !== "UNSPECIFIED" ? "w" : "");
    taste("licht", vs ? (vs.lightsEnabled ? "An" : "Aus") : "—", vs && vs.lightsEnabled ? "an" : "");
    taste("tuer", tuer ? ({OPENED: "Offen", CLOSED: "Zu"}[offen] || "—") : "—", offen === "OPENED" ? "w" : "");
    taste("schloss", tuer ? ({LOCKED: "Verriegelt", UNLOCKED: "Offen"}[zu] || "—") : "—", zu === "LOCKED" ? "an" : "");
    for (const [k, pk] of [["shd", "shieldGenerators"], ["wpn", "weapons"], ["thr", "engines"]]) taste(k, pw ? (pw[pk] ? "Ein" : "Aus") : "—", pw && pw[pk] ? "an" : "");
    taste("qm", vs ? (opm === "QUANTUM_NAVIGATION" ? "Modus ein" : "Modus aus") : "—", opm === "QUANTUM_NAVIGATION" ? "an" : "");
    if (seite === "flight") { const vtol = fs && fs.vtol !== undefined ? en(fs.vtol, "VEHICLE_COMPONENT_DEPLOYMENT_STATE_") : null;
      taste("mm", mm ? (TXT.mm[en(mm.mode, "VEHICLE_MASTER_MODE_")] || "—") : "—", !mm ? "" : mm.spooled ? "an" : "w"); taste("vtol", vtol ? TXT.dep[vtol] : "—", vtol === "DEPLOYED" ? "an" : ""); }
    // Ohne Fahrzeug zeigen die Tasten des Schiffs nur Striche. Auf den Blättern, auf denen man üblicherweise zu Fuß ist, bleibt die Reihe dann weg.
    zeig("Tasten", !!vs || !(seite === "foot" || seite === "trade" || seite === "inv"));
    /* Leiste: Discord und Sperre */
    // Knopf und Zahl der Leute im Kanal nehmen den Reitern Platz weg: erst beides setzen, dann die Reiter neu einpassen. Die Zahl ändert sich auch, während der Knopf steht.
    const d = typeof DC === "object" && DC && DC.st, dn = d && d.phase === "bereit" && d.kanal ? String((d.leute || []).length) : "", dz = el("DcN"), dneu = !!dz && dz._t !== dn;
    nm("DcN", dn); if (zeig("Dc", !!(d && d.an)) || dneu) leisteFasse();
    kl("Sperre", "lt lm" + (controlsLocked ? " on" : ""));
    ht("Marke", eng(Tf("SC Cockpit {0} / Leitstand", VERSION) + (demo ? " / Demo" : "")));
  }

  /* ---------- Blatt, Lage und Maßstab ---------- */
  function bauen() {
    root = document.createElement("div"); root.id = "ls";
    root.innerHTML = trHTML(`<div id="lsS"><div id="lsB"><div class="la" id="lsRahmen"></div><div class="la" id="lsKopf">${kopf()}</div><div class="la" id="lsLeiste">${leisteBau()}</div><div class="la" id="lsMeld">${meldBau()}</div>`
      + `<div class="la lsp" id="lsSchema">${schemaBau()}</div><div class="la" id="lsTasten">${tastenBau()}</div><div class="la" id="lsKarten"><div class="gw"></div></div><div class="la mo u" id="lsMarke"></div><div class="la ltab" id="lsHinweis" hidden><span id="lsHk"></span><span class="mo" id="lsHt"></span></div></div></div>`);
    $("stash").appendChild(root); blatt = root.querySelector("#lsB");
    for (const k of ["riss", "polar", "inst", "quant", "auf", "schrift"]) feld(k); // die Felder der Übersicht gleich, alle anderen beim ersten Zeigen
    root.addEventListener("click", e => {
      const t = e.target.closest(".lt[data-v]"); if (t) { pickView(t.dataset.v, t); return; }
      if (e.target.closest("#lsUpd")) OPT.auf("updates");
      else if (e.target.closest("#lsMenu")) { if ($("opt").classList.contains("show")) closeOpt(); else openOpt(); }
      else if (e.target.closest("#lsDc")) DC.oeffnen();
      else if (e.target.closest("#lsSperre")) $("lockBtn").click();
      else if (e.target.closest("#lsRec")) FLUG.um();
    });
    if (FLUG.wartet) root.querySelector("#lsRec").classList.add("neu"); // eine Aufnahme „bis zum Tod“ wartet noch (die Markierung setzt sonst recMarke der Klassik)
    // Hauptschalter: Das Loslassen nach dem Halten ist kein neuer Tipp. Der Schalter stellt nach dem Ausschalten auf „Tipp genügt“ um,
    // während der Finger noch darauf liegt. Ohne diese Sperre schaltete das Loslassen das Kraftwerk gleich wieder ein.
    const q0 = root.querySelector("#lsQ0b");
    q0.addEventListener("pointerdown", () => { q0._halt = q0.hasAttribute("data-confirm"); }, true);
    q0.addEventListener("click", e => { if (q0._halt) { q0._halt = false; e.stopPropagation(); e.preventDefault(); } }, true);
    // Liegt ein Update bereit, steht der Knopf dafür auch in der Leiste des Blatts, zweizeilig wie eine Lampe der Meldetafel. Die Reiter rücken zusammen.
    const melde = UPD.onMeldung; UPD.onMeldung = function (m, k) { melde.call(this, m, k); if (SCC.lokal && m) lsUpdate(m.neu); };
    gSkala(6); leer = {f: null, a: null, vs: null, fl: null, ins: null, w: null};
  }
  // Passt das Blatt lesbar auf diesen Bildschirm? Auf sehr schmalen Geräten zeigt „Auto“ stattdessen die Fenster der Ansicht Flug.
  const passt = () => innerWidth >= 640;
  /* Das Blatt wird im Ganzen skaliert. Passt es im Hoch- oder Querformat nicht mehr lesbar auf den Bildschirm
     (unter 72 Prozent), nimmt es die volle Breite und die Seite rollt. Mit „Blatt immer ganz zeigen“ rollt nichts,
     dann gilt das Format, in dem das Blatt größer wird. */
  function passe() {
    const w = innerWidth, h = innerHeight, mq = Math.min(w / MASS.quer[0], h / MASS.quer[1]), mh = Math.min(w / MASS.hoch[0], h / MASS.hoch[1]);
    let l = "hoch", m = mh; rollt = false;
    if (CFG.blattGanz) { if (mq > mh) { l = "quer"; m = mq; } }
    else if (w > h && mq >= .72) { l = "quer"; m = mq; }
    else if (mh < .72) { m = Math.max(.6, Math.min(1, w / MASS.hoch[0])); rollt = true; }
    if (l !== lage) { lage = l; ordne(); }
    massstab = m; const [W, H] = MASS[l], s = root.firstChild.style;
    s.width = Math.round(W * m) + "px"; s.height = Math.round(H * m) + "px"; blatt.style.transform = `scale(${m.toFixed(4)})`; root.classList.toggle("rollt", rollt);
    /* Die Fenster rechnen in rem, das am Bildschirm hängt. Im Feld gilt das Maß des Blatts: Die Hülle ist so viel größer,
       wie sie danach verkleinert wird, damit ein rem des Fensters REM Pixel des Blatts misst. */
    const k = REM / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 10);
    for (const n of da) { const f = FELDER[n]; if (!f.gast) continue; const g = f.gw.style; g.width = (f.w / k).toFixed(2) + "px"; g.height = (f.h / k).toFixed(2) + "px"; g.transform = `scale(${k.toFixed(5)})`; }
    const kw = el("Karten").firstChild.style; kw.width = (KARTE_B / k).toFixed(2) + "px"; kw.transform = `scale(${k.toFixed(5)})`;
  }
  // Wo die Felder eines Blatts liegen: [[Feld, x, y, Breite, Höhe]…]
  function felderVon(v, l) {
    const S = blattVon(v), quer = l === "quer", bx = quer ? 1058 : 46, by = quer ? 46 : 942, bh = quer ? 884 : 854, n = S.z.length, aus = [];
    for (const [k, x, y, w, h] of S.l || []) aus.push([k, 46 + x, 206 + y, w, h]);
    const fest = S.z.reduce((sum, z) => sum + (z[0] === "*" ? 0 : z[0]), 0), frei = S.z.some(z => z[0] === "*");
    const luft = n < 2 ? 0 : frei ? (quer ? Math.min(27, 12 + 30 / (n - 1)) : 12) : (bh - fest) / (n - 1); let y = by;
    for (const [h0, ...fs] of S.z) { const h = h0 === "*" ? bh - fest - luft * (n - 1) : h0;
      for (const [k, x, w] of fs) aus.push([k, bx + x, Math.round(y), w, h]); y += h + luft; }
    return aus;
  }
  // Das Blatt des Reiters aufbauen: Felder an ihren Platz, die übrigen weg, Passermarken an jede Ecke
  function ordne() {
    const neu = new Set(), kreuze = []; haupt = !blattVon(seite).l;
    for (const [k, x, y, w, h] of felderVon(seite, lage)) { const f = feld(k), s = f.e.style; neu.add(k); f.w = w; f.h = h;
      s.left = x + "px"; s.top = y + "px"; s.width = w + "px"; s.height = h + "px";
      for (const [mx, my, mw, mh] of f.marken || [[0, 0, w, h]]) kreuze.push([x + mx, y + my, mw, mh]); }
    for (const k in FELDER) FELDER[k].e.hidden = !neu.has(k);
    da = neu; el("Meld").hidden = el("Schema").hidden = !haupt; if (haupt) kreuze.unshift([46, 274, 988, 656]);
    blatt.className = lage; blatt.dataset.s = seite; blatt.toggleAttribute("data-g", blattVon(seite) === GEF); el("Rahmen").innerHTML = rahmen(lage, kreuze); // data-g: reduzierte Kampfansicht
    for (const [k, , , nur] of TASTEN) el("K_" + k).hidden = nur !== undefined && (nur === 1) !== (seite === "flight");
    const quer = lage === "quer", ks = el("Karten").style; ks.left = (quer ? 1058 : 46) + 342 + "px"; ks.top = (quer ? 930 : 1796) + "px"; ks.width = KARTE_B + "px";
  }
  // Welche Fenster der klassischen Ansicht ein Blatt zeigt
  const fenster = v => { const S = SEITEN[v] && blattVon(v); return !S ? [] : [...(S.l || []), ...S.z.flatMap(z => z.slice(1))].map(f => f[0]).filter(k => k.startsWith("f:")).map(k => k.slice(2)); };
  // Jeder Reiter ist ein Blatt. Nur auf sehr schmalen Geräten bleiben Flug bis Inventar bei den Fenstern untereinander.
  const istBlatt = v => v === "sheet" || (!!SEITEN[v] && passt());
  // Der Knopf für eine neue Version, ihre Nummer oben
  function lsUpdate(neu) {
    const k = el("Upd"), v = neu || ""; if (k.hidden === !v && (!v || el("UpdV").textContent === v)) return;
    k.hidden = !v; el("UpdV").textContent = v; k.title = v ? Tf("Version {0} ist da, installiert ist {1}.", v, SCC.v) : ""; leisteFasse();
  }
  // Die Reiter rücken zusammen, bis alle in die Zeile passen (längere Wörter im Englischen, Discord-Knopf daneben)
  // Reiter in die Leiste einpassen: erst den Innenabstand verkleinern, reicht das nicht (Interdiction-Reiter, Discord und Flugschreiber
  // zugleich, englische Namen), die Sperrung der Schrift weglassen (.eng) und zuletzt die Schrift eine Stufe kleiner setzen (.eng2)
  function leisteFasse() {
    const t = root.querySelector(".ltabs"); if (!t.isConnected) return;
    const eng = () => t.scrollWidth > t.clientWidth + 1;
    let p = 10; t.classList.remove("eng", "eng2"); t.style.setProperty("--tp", p + "px");
    while (eng() && p > 2) t.style.setProperty("--tp", --p + "px");
    if (eng()) t.classList.add("eng");
    if (eng()) t.classList.add("eng2");
  }
  function einbauen(cv, v) {
    seite = SEITEN[v] ? v : "sheet"; lage = ""; cv.appendChild(root); passe();
    for (const n of da) { const f = FELDER[n]; if (f.gast) f.gw.appendChild($(f.gast)); }
    for (const id of KARTEN) el("Karten").firstChild.appendChild($(id));
    leisteFasse(); frisch = true; for (const id of ["Name", "Ort", "Modus"]) { const e = el(id); if (e) e._t = null; } hNeu = true; } // Name, Ort und Modus: ihre Schrift wird am sichtbaren Blatt neu eingepasst
  // Zeigt ein schmales Gerät wieder die Fenster, gehören die Karten zurück über die Instrumente
  function zurueck() { const vor = $("notice"); for (const id of KARTEN) if ($(id).parentNode !== vor.parentNode) vor.parentNode.insertBefore($(id), vor); }
  function zeige(c) {
    if (!root.isConnected) return;
    c = c || leer; if (da.has("inst")) schnell(c); if (da.has("rklage")) rkZeige(c);
    if (frisch || ++zaehler % 3 === 0) { frisch = false; langsam(c); }
    if (da.has("uhr")) uhrZeige(c);
  }
  // gv: der Reiter, den das Spiel gerade meint. vm: die Wahl des Spielers („auto“ oder ein Reiter). g: das Gerät des besetzten Schiffs (GERAET.von)
  // oder null: Nur mit Gerät steht der Reiter „Interdiction“ in der Leiste, und er heißt nach dem Gerät („Interdiction“ oder „EMP“).
  function leiste(gv, vm, g) {
    let neu = false;
    root.querySelectorAll(".lt[data-v]").forEach(b => { const v = b.dataset.v, k = "lt" + (v === view ? " on" : "") + (v === "auto" && vm === "auto" ? " auto" : "") + (v === gv && v !== "auto" ? " live" : ""); if (b.className !== k) b.className = k;
      if (v === "inter") { if (b.hidden !== !g) { b.hidden = !g; neu = true; } if (g && b._t !== g.reiter) { b._t = g.reiter; b.textContent = T(g.reiter); neu = true; } } });
    if (neu) leisteFasse();
  }
  // Zustand der Verbindung: Lampe im Feld „Modus“, dazu bei Bedarf ein Hinweis in der Kopfzeile des Blatts
  function verbindung(st, txt, kopfzeile, text, art) {
    tx("LiveT", txt); kl("Live", "lv " + (st === "connected" ? "ok" : st === "demo" ? "demo" : st === "connecting" || st === "starting" ? "" : art === "err" ? "x" : "w"));
    zeig("Hinweis", !!kopfzeile); tx("Hk", kopfzeile || ""); tx("Ht", text || ""); kl("Hinweis", "la ltab" + (art === "err" ? " x" : art === "info" ? "" : " w"));
  }
  bauen();
  return {einbauen, zeige, merke, leiste, verbindung, passt, passe, fenster, istBlatt, zurueck, boden};
})();
