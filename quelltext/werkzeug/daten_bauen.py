#!/usr/bin/env python3
"""SC Cockpit 5: baut die Tabellen waffen.json, schiffe.json, items.json und waren.json.

Quelle ist der Community-Datensatz https://github.com/StarCitizenWiki/scunpacked-data
(ships.json, ship-items.json, fps-items.json und, für waren.json, resources/commodities.json).

    python daten_bauen.py <Ordner mit den Dateien> "<Stand>" [Zielordner]

Mit --geraete entsteht nichts neu: Die vorhandene schiffe.json im Zielordner bekommt nur die Angaben zu EMP und
Quantum-Störgerät je Schiff ("emp", "qig"), alles andere bleibt, wie es ist. Dafür genügen ships.json und ship-items.json.
So lassen sich Tabellen ergänzen, die nach dem Bau von Hand angeglichen wurden (pruefwerkzeug/spieldaten-5.0).

    python daten_bauen.py <Ordner mit den Dateien> "<Stand>" [Zielordner] --geraete

Die Werte sind Erwartungswerte laut Spieldaten, keine Messung aus dem Spiel.
"""
import json, re, sys
from pathlib import Path

NUR_GERAETE = "--geraete" in sys.argv
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
SRC = Path(ARGS[0]); STAND = ARGS[1] if len(ARGS) > 1 else "?"
OUT = Path(ARGS[2]) if len(ARGS) > 2 else Path(__file__).resolve().parent.parent / "bridge" / "assets" / "daten"
OUT.mkdir(parents=True, exist_ok=True)
load = lambda n: json.loads((SRC / n).read_text(encoding="utf-8"))
norm = lambda s: re.sub(r"[^a-z0-9]+", "", (s or "").lower())
real = lambda s: bool(s) and "PLACEHOLDER" not in s and not s.startswith("@")
num = lambda v, d=0: round(float(v or 0), d) if d else int(round(float(v or 0)))

def kind(dmg):
    d = {k: v for k, v in (dmg or {}).items() if isinstance(v, (int, float)) and v > 0}
    return {"Physical": "B", "Energy": "E", "Distortion": "D"}.get(max(d, key=d.get), "") if d else ""

items = load("ship-items.json")
guns, by_name, missiles, lasers, cms, qdrv, emps, qigs = {}, {}, {}, {}, {}, {}, {}, {}
zahl = lambda v: num(v) if float(v or 0) == int(float(v or 0)) else num(v, 2)  # 20 bleibt 20, 1.5 bleibt 1.5
for it in items:
    s = it.get("stdItem") or {}; cls = (s.get("ClassName") or "").lower(); name = s.get("Name"); typ = it.get("type")
    if cls and typ == "QuantumDrive":  # auch Antriebe ohne Namen, sie stecken in Schiffen
        q = (s.get("QuantumDrive") or {}).get("StandardJump") or {}
        qdrv[cls] = [num(float(q.get(k) or 0) / 1000) for k in ("StageOneAccelRate", "StageTwoAccelRate")]
    if not cls or not real(name): continue
    if typ == "WeaponGun":
        w = s.get("Weapon") or {}; dm = w.get("Damage") or {}; am = s.get("Ammunition") or {}
        if num(dm.get("AlphaTotal"), 1) <= 0 and num(dm.get("DpsTotal"), 1) <= 0: continue
        # [Name, Größe, Alpha, DPS, Dauer-DPS, Reichweite m, Projektil m/s, Schuss/min, Schadensart]
        guns[cls] = [name, s.get("Size", 0), num(dm.get("AlphaTotal"), 1), num(dm.get("DpsTotal") or dm.get("Burst"), 1),
                     num(dm.get("Sustained") or dm.get("DpsTotal"), 1), num(w.get("EffectiveRange") or am.get("Range")),
                     num(am.get("Speed")), num(w.get("RateOfFire")), kind(dm.get("Alpha"))]
        by_name.setdefault(norm(name), cls)
    elif typ == "Missile":
        m = s.get("Missile") or {}; tg = m.get("Targeting") or {}
        missiles[cls] = [name, s.get("Size", 0), {"Infrared": "IR", "Electromagnetic": "EM", "CrossSection": "CS"}.get(tg.get("TrackingSignalType"), "?"),
                         num(m.get("DamageTotal")), num(tg.get("LockRangeMax")), num((m.get("GCS") or {}).get("LinearSpeed"))]
    elif typ == "WeaponMining":
        ml = s.get("MiningLaser") or {}; md = ml.get("Modifiers") or {}
        slots = sum(1 for p in s.get("Ports") or [] if isinstance(p, dict) and "consumable" in (p.get("PortName") or "").lower())
        lasers[cls] = {"n": name.replace(" Mining Laser", ""), "s": s.get("Size", 0), "opt": num(ml.get("OptimalRange")), "max": num(ml.get("MaximumRange")),
                       "inst": num(md.get("Instability")), "res": num(md.get("Resistance")), "win": num(md.get("OptimalChargeWindow")), "slots": slots}
    elif typ == "WeaponDefensive":
        wd = s.get("WeaponDefensive") or {}
        cms[cls] = ("D" if wd.get("Type") == "Flare" else "N", int(wd.get("Capacity") or 0))
    elif typ == "EMP":
        # r: Radius in m, rmin: Radius ohne Abschwächung, lad/ausl/kuehl: Laden, Auslösen, Abklingen in s, dist: Distortion-Schaden
        e = s.get("Emp") or {}
        if num(e.get("EmpRadius")) > 0:
            emps[cls] = {"n": name, "s": s.get("Size", 0), "r": num(e.get("EmpRadius")), "rmin": num(e.get("MinEmpRadius")), "lad": zahl(e.get("ChargeTime")),
                         "ausl": zahl(e.get("UnleashTime")), "kuehl": zahl(e.get("CooldownTime")), "dist": num(e.get("DistortionDamage"))}
    elif typ == "QuantumInterdictionGenerator":
        # damp: Reichweite des Dampeners in m, snare: Radius der Snare in m (0 = das Gerät hat keine), lad/entl/kuehl/akt: Laden, Entladen,
        # Abklingen und Anlauf der Snare in s, zs/zd: so nah an einer Sperrzone arbeiten Snare und Dampener nicht mehr (m)
        q = s.get("QuantumInterdictionGenerator") or {}; jm = q.get("Jammer") or {}; pu = q.get("Pulse") or {}
        sn = num(pu.get("RadiusMeters") or q.get("InterdictionRange"))
        if num(jm.get("JammerRange") or q.get("JammingRange")) > 0:
            qigs[cls] = {"n": name, "damp": num(jm.get("JammerRange") or q.get("JammingRange")), "snare": sn if sn > 100 else 0, "lad": zahl(pu.get("ChargeTimeSecs")),
                         "entl": zahl(pu.get("DischargeTimeSecs")), "kuehl": zahl(pu.get("CooldownTimeSecs")), "akt": zahl(pu.get("ActivationPhaseDurationSeconds")),
                         "zs": num(pu.get("GreenZoneCheckRange")), "zd": num(jm.get("GreenZoneCheckRange"))}

DOOR = [("rear", "Heck"), ("back", "Heck"), ("ramp", "Rampe"), ("cargo", "Fracht"), ("left", "links"), ("right", "rechts"), ("front", "Bug"), ("nose", "Bug"),
        ("top", "oben"), ("bottom", "unten"), ("side", "Seite"), ("lift", "Lift"), ("elevator", "Lift"), ("ladder", "Leiter"), ("dock", "Andockring"), ("airlock", "Schleuse")]
def door(hp):
    h = hp.lower().replace("hardpoint_", "")
    if re.search(r"rack|locker|storage|catwalk", h): return None
    found = list(dict.fromkeys(de for k, de in DOOR if k in h))
    return " ".join(found) or "Tür"
def walk(ports):
    for p in ports or []:
        yield p
        yield from walk(p.get("Loadout"))

ships = {}
for sh in load("ships.json"):
    cls = sh.get("ClassName"); name = sh.get("Name")
    if not cls or not real(name): continue
    ifcs = (sh.get("FlightCharacteristics") or {}).get("IFCS") or {}; prop = sh.get("Propulsion") or {}; qt = sh.get("QuantumTravel") or {}; wy = sh.get("Weaponry") or {}
    msl, doors, lz, cm, caps, qacc, emp, qig = {}, [], [], [0, 0], set(), None, None, None
    for p in walk(sh.get("Loadout")):
        t = p.get("Type") or ""; c = (p.get("ClassName") or "").lower()
        if t.startswith("Missile.") and c in missiles: msl[c] = msl.get(c, 0) + 1
        elif c in qdrv: qacc = qacc or qdrv[c]
        elif t.startswith("Door."):
            d = door(p.get("HardpointName", ""))
            if d: doors.append(d)
        elif t.startswith("WeaponMining"):
            caps.add("mining")
            if c in lasers: lz.append(lasers[c])
        elif t.startswith("MiningController"): caps.add("mining")
        elif t.startswith("SalvageHead"): caps.add("salvage")
        elif t.startswith("WeaponDefensive") and c in cms: cm[0 if cms[c][0] == "D" else 1] += cms[c][1]
        elif t.startswith("EMP") and c in emps:  # anz: so viele gleiche Geräte; fest: der Platz lässt sich nicht umrüsten
            if emp: emp["anz"] += 1
            else: emp = {**emps[c], "anz": 1, "fest": not p.get("Editable")}
        elif t.startswith("QuantumInterdictionGenerator") and c in qigs: qig = qig or dict(qigs[c])
        elif "refuel" in c or "Refuel" in t: caps.add("refuel")
    mf = sh.get("Manufacturer") if isinstance(sh.get("Manufacturer"), dict) else {}
    rec = {"n": name, "m": mf.get("Code", ""), "role": sh.get("Role") or "", "crew": sh.get("Crew") or 0, "l": num(sh.get("Length"), 1), "w": num(sh.get("Width"), 1),
           "mass": num(sh.get("MassTotal") or sh.get("Mass")), "cargo": num(sh.get("Cargo")), "scm": num(ifcs.get("ScmSpeed")), "boost": num(ifcs.get("BoostSpeedForward")),
           "max": num(ifcs.get("MaxSpeed")), "pyr": [num(ifcs.get("Pitch")), num(ifcs.get("Yaw")), num(ifcs.get("Roll"))], "h2": num(prop.get("FuelCapacity")),
           "qf": num(qt.get("FuelCapacity")), "qrange": num(float(qt.get("Range") or 0) / 1e9, 1), "qspool": num(qt.get("SpoolTime"), 1), "hull": num(sh.get("Health")), "armor": num((sh.get("Armor") or {}).get("Health")),
           "shield": num(sh.get("ShieldHp")), "msl": [[*missiles[c][:5], n, missiles[c][5]] for c, n in msl.items()], "cm": cm, "doors": doors, "caps": sorted(caps),
           # nur für die klassische Ansicht: Quantum-Tempo in km/s, Schaden der Pilotenwaffen ab Werk; in "msl" steht hinten das Raketentempo in m/s
           "qspeed": num(float(qt.get("Speed") or 0) / 1000), "dps": num(wy.get("PilotDps")), "alpha": num(wy.get("PilotAlpha"))}
    if lz: rec["laser"] = lz[0]; rec["lasers"] = len(lz)
    if qacc and rec["qspeed"]: rec["qacc"] = qacc  # Beschleunigung des Quantumantriebs in km/s², Anfang und Ende
    if emp: rec["emp"] = emp   # EMP ab Werk
    if qig: rec["qig"] = qig   # Quantum-Störgerät ab Werk: Dampener, bei der Mantis auch Snare
    ships[cls.lower()] = rec

if NUR_GERAETE:  # nur die Geräte in die vorhandene Tabelle eintragen
    ziel = OUT / "schiffe.json"; alt = json.loads(ziel.read_text(encoding="utf-8")); n = 0
    for k, r in alt["d"].items():
        for f in ("emp", "qig"):
            r.pop(f, None)
            if f in ships.get(k, {}): r[f] = ships[k][f]; n += 1
    ziel.write_text(json.dumps(alt, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("schiffe.json:", n, "Geräte in", sum(1 for r in alt["d"].values() if "emp" in r or "qig" in r), "Schiffen ergänzt")
    sys.exit(0)

ART = {"Char_Armor_Helmet": "helm", "Char_Armor_Torso": "torso", "Char_Armor_Arms": "arme", "Char_Armor_Legs": "beine", "Char_Armor_Undersuit": "unter", "Suit": "unter",
       "Char_Armor_Backpack": "ruck", "Char_Clothing_Backpack": "ruck", "WeaponPersonal": "waffe", "FPS_Consumable": "verb", "Grenade": "verb", "FPS_Deployable": "verb",
       "WeaponAttachment": "anbau", "MobiGlas": "anbau", "Char_Clothing_Hat": "k_helm", "Char_Clothing_Torso_0": "k_torso", "Char_Clothing_Torso_1": "k_torso",
       "Char_Clothing_Torso_2": "k_torso", "Char_Clothing_Legs": "k_beine", "Char_Clothing_Hands": "k_arme", "Char_Clothing_Feet": "k_fuss"}
fps = {}
for it in load("fps-items.json"):
    art = ART.get(it.get("type")); name = (it.get("stdItem") or {}).get("Name") or it.get("name")
    if art and real(name) and it.get("className"): fps[it["className"].lower()] = [name.strip(), art]

# Handelswaren: Kennung im Spielprotokoll -> Name (resources/commodities.json, darf fehlen)
waren = {}
if (SRC / "commodities.json").exists():
    for it in load("commodities.json"):
        if real(it.get("Name")): waren[it["UUID"].lower()] = re.sub(r"<[^>]*>", "", it["Name"]).strip()

meta = {"stand": STAND, "quelle": "StarCitizenWiki/scunpacked-data"}
for fn, data in (("waffen.json", {"k": guns, "n": by_name}), ("schiffe.json", {"d": ships}), ("items.json", {"d": fps}), ("waren.json", {"d": waren})):
    if fn == "waren.json" and not waren: continue
    (OUT / fn).write_text(json.dumps({"meta": meta, **data}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(fn, (OUT / fn).stat().st_size // 1024, "KB")
print(len(guns), "Waffen,", len(ships), "Schiffe,", len(fps), "Gegenstände")
