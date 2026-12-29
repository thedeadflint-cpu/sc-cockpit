"""Test-Spielserver v2: echtes Proto, Passphrase, Aktionsliste und Aktionen, die den Zustand ändern."""
import json, math, os, sys, time, importlib, threading
from concurrent import futures
import grpc

# Port und Steuerdatei lassen sich umlegen, damit mehrere Läufe nebeneinander gehen (siehe pruefwerkzeug/stabil).
PORT = os.environ.get("MOCK_PORT", "2942")
CTL = os.environ.get("MOCK_CTL", "/tmp/mock_ctl.json")
# Steuerung „stall“: so viele Sekunden schweigt der Datenstrom. Mit „ganz“ antwortet das Spiel solange auf gar nichts,
# wie in einem langen Quantensprung oder beim Laden.
HALT = {"bis": 0.0, "ganz": False}

sys.path.insert(0, sys.argv[1])
PASS = sys.argv[2]
ACTIONS_JSON = sys.argv[3]
ACT_ENABLED = (sys.argv[4] if len(sys.argv) > 4 else "1") == "1"
protos, services = grpc.protos_and_services("sc/game/telemetry/v1/api.proto")
types = importlib.import_module("sc.game.telemetry.v1.types_pb2")
ACTS = json.load(open(ACTIONS_JSON))["actions"]

S = {"gear": False, "lights": True, "coupled": True, "esp": True, "gsafe": True, "cruise": False, "limiter": True,
     "prox": True, "stab": True, "core": True, "wind": False, "cmd": False, "grav": True, "pwr_eng": True, "pwr_wpn": True,
     "pwr_shd": True, "pwr": True, "mm": "SCM", "doors": "CLOSED", "lock": "LOCKED", "gimbal_locked": False, "stagger": False, "lag": True,
     "single": False, "fade": True, "prec": False, "mag": False, "landed": False, "vtol": False, "foot": False, "log": []}
LOCK = threading.Lock()
MAP = {"v_toggle_landing_system": "gear", "v_lights": "lights", "v_ifcs_vector_decoupling_toggle": "coupled",
       "v_ifcs_toggle_esp": "esp", "v_ifcs_toggle_gforce_safety": "gsafe", "v_ifcs_throttle_swap_mode": "cruise",
       "v_ifcs_speed_limiter_toggle": "limiter", "v_ifcs_proximity_assist_toggle": "prox", "v_ifcs_stability_toggle": "stab",
       "v_ifcs_core_toggle": "core", "v_ifcs_wind_compensation_toggle": "wind", "v_ifcs_command_toggle": "cmd",
       "v_ifcs_gravity_compensation_toggle": "grav", "v_power_toggle_thrusters": "pwr_eng", "v_power_toggle_weapons": "pwr_wpn",
       "v_power_toggle_shields": "pwr_shd", "v_power_toggle": "pwr", "v_weapon_gimbals_state_toggle": "gimbal_locked",
       "v_weapon_staggered_fire_toggle": "stagger", "v_weapon_pip_toggle_lead_lag": "lag",
       "v_weapon_pip_combination_type_toggle": "single", "v_weapon_pip_fade_toggle": "fade",
       "v_weapon_pip_prec_line_toggle": "prec", "v_weapon_ui_scale_toggle": "mag", "v_vtol_toggle": "vtol"}


def frame(seq, t):
    f = protos.TelemetryStreamResponse()
    f.header.sequence = seq
    f.header.game_time_unix_ms = int(time.time() * 1000)
    gs = S.get("gs")  # etwa FRONT_END oder LOADING: dann meldet das Spiel weder Figur noch Schiff
    f.game.state = getattr(types, "GAME_STATE_" + (gs or "IN_GAME"))
    if gs:
        return f
    f.game.game_mode = S.get("mode", "SC_Default")  # "EA_FreeFlight" usw.: Arena Commander
    d = f.game.debug
    d.fps = 70 + 6 * math.sin(t / 3); d.frame_time_ms = 1000 / d.fps; d.main_thread_ms = 9.5; d.render_thread_ms = 8.1; d.gpu_ms = 11.9
    d.vram.used_mb = 14200; d.vram.budget_mb = 23800; d.network.ping_ms = 40 + 4 * math.sin(t / 2); d.network.packet_loss_percent = 0.2
    d.network.bits_per_second_in = 182000; d.network.bits_per_second_out = 41000
    d.server.fps = 28 + 2 * math.sin(t / 5); d.server.min_frame_time_ms = 31.5; d.server.max_frame_time_ms = 88.0; d.server.hitch_count = 7 + int(t / 20)
    d.shard_id = "pub_euw1b_13459838_100"; d.shard_name = "pub_euw1b_13459838_100"; d.universe_time_unix_ms = int(time.time() * 1000) + 930 * 365 * 86400000
    a = f.actor
    v = a.vitals
    v.health.current, v.health.max = 92, 100; v.oxygen.current, v.oxygen.max = 0.99, 1
    v.hunger.current, v.hunger.max = 70, 100; v.thirst.current, v.thirst.max = 55, 100
    v.body_temperature.current, v.body_temperature.max = 36.8, 42; v.heart_rate = 80 + 5 * math.sin(t); v.pressure = 1; v.gravity = 1
    s = a.state
    s.uec_balance = S.get("bal", 1_284_550); s.player_name = "Basti_Test"
    for lid, name in [("Stanton", "Stanton"), ("Stanton4", "microTech"), ("NB", "New Babbage")]:
        ln = s.location.hierarchy.add(); ln.id = lid; ln.display_name = name
    with LOCK:
        arm = S.get("arm", True); loc = S.get("loc"); jur = S.get("jur", "UEE")
    s.location.armistice_zone = bool(arm)
    if loc is not None:  # anderer Ort: Liste von Namen, außen zuerst. Leere Liste: das Spiel nennt (noch) keinen Ort
        del s.location.hierarchy[:]
        for name in loc:
            ln = s.location.hierarchy.add(); ln.id = name.replace(" ", ""); ln.display_name = name
    if jur: s.location.jurisdiction.id = jur.replace(" ", ""); s.location.jurisdiction.display_name = jur  # "jur": "" lässt die Gerichtsbarkeit weg
    s.crime_stat = 0
    a.environment.external_temperature = 21; a.environment.breathable_atmosphere = True
    with LOCK:
        st = dict(S)
        ev = S.pop("ev", None)
    if ev:
        e = f.events.events.add(); e.type = getattr(types.GameEvent, "GAME_EVENT_TYPE_" + ev)
    if st.get("ctr"):
        s.tracked_contract.revision = 3; cd = s.tracked_contract.details; cd.contract_id = "c1"; cd.title = "Fracht nach Port Tressler"
        cd.giver_name = "Covalex Shipping"; cd.current_objective.text = "Liefere 12 SCU Titan ab"; cd.objectives_completed = 1; cd.objectives_total = 3
        cd.ends_at_unix_ms = int(time.time() * 1000) + 1500000
    if st["foot"]:
        s.locomotion = types.ACTOR_LOCOMOTION_STATE_ON_FOOT
        return f
    s.locomotion = types.ACTOR_LOCOMOTION_STATE_SEATED; s.crew_role = getattr(types, "ACTOR_CREW_ROLE_" + st.get("role", "PILOT")); s.seat_name = "pilot_seat" if st.get("role", "PILOT") == "PILOT" else "turret_seat"
    s.operator_mode = getattr(types, "ACTOR_OPERATOR_MODE_" + st.get("op","FLIGHT"))
    vs = f.vehicle.state
    vs.name = st.get("name", "Drake Cutlass Black"); vs.manufacturer = "Drake Interplanetary"; vs.type = getattr(types, "VEHICLE_TYPE_" + st.get("vtyp", "SPACESHIP"))
    vs.class_name = st.get("cls", "DRAK_Cutlass_Black")
    f.force_feedback.gunfire = 0.7 if st.get("op") == "COMBAT" else 0.0
    if st.get("misl"): pass
    vs.lights_enabled = st["lights"]
    vs.doors.open_state = types.VehicleDoorState.DOOR_OPEN_STATE_OPENED if st["doors"] == "OPENED" else types.VehicleDoorState.DOOR_OPEN_STATE_CLOSED
    vs.doors.lock_state = types.VehicleDoorState.DOOR_LOCK_STATE_LOCKED if st["lock"] == "LOCKED" else types.VehicleDoorState.DOOR_LOCK_STATE_UNLOCKED
    an = vs.annunciators
    for n in ["pwr", "wpn", "thr", "shld", "cool", "qdrv", "radr", "prox", "hit", "misl"]:
        setattr(an, n, types.VehicleAnnunciator.ANNUNCIATOR_STATE_NOMINAL)
    an.thr = types.VehicleAnnunciator.ANNUNCIATOR_STATE_MINOR_ON
    an.cool = types.VehicleAnnunciator.ANNUNCIATOR_STATE_MAJOR_ON
    for n, z in (st.get("ann") or {}).items():  # einzelne Warnleuchten setzen, etwa {"ann": {"thr": "MAJOR_ON", "cool": "NOMINAL"}}; {"ann": {}} stellt die Vorgabe wieder her
        setattr(an, n, getattr(types.VehicleAnnunciator, "ANNUNCIATOR_STATE_" + z))
    if st.get("misl") == 2: an.misl = types.VehicleAnnunciator.ANNUNCIATOR_STATE_MAJOR_FLASHING
    elif st.get("misl") == 1: an.misl = types.VehicleAnnunciator.ANNUNCIATOR_STATE_MINOR_ON
    fl = vs.flight
    fl.state.is_landed = st["landed"]
    fl.state.gear = types.VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED if st["gear"] else types.VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED
    fl.state.vtol = types.VEHICLE_COMPONENT_DEPLOYMENT_STATE_DEPLOYED if st["vtol"] else types.VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED
    se = fl.settings
    for fld, key in [("ifcs_coupled", "coupled"), ("ifcs_esp", "esp"), ("ifcs_g_safe", "gsafe"), ("ifcs_cruise_mode", "cruise"),
                     ("ifcs_speed_limiter", "limiter"), ("ifcs_proximity_assist", "prox"), ("ifcs_stability", "stab"),
                     ("ifcs_core", "core"), ("ifcs_wind_compensation", "wind"), ("ifcs_command_behaviour", "cmd"),
                     ("ifcs_gravity_compensation", "grav"), ("ifcs_proximity_assist_landing", "prox")]:
        getattr(se, fld).enabled = True; getattr(se, fld).active = st[key]
    ins = fl.instruments
    ins.speed = 0 if st["landed"] else 150 + 30 * math.sin(t / 4); ins.hydrogen_fuel = st.get("h2", 0.43); ins.quantum_fuel = st.get("qf", 0.38)  # {"h2": 0.98, "qf": 1.0}: Wasserstoff und Quantum-Treibstoff
    ins.g_meter.current = 1.0; ins.g_meter.max = 4.2; ins.boost.reserves = st.get("boost", 0.8)  # {"boost": 0.12}: Vorrat des Boosts
    ins.radar_altitude = 0.5 if st["landed"] else 600 + 40 * math.sin(t / 3); ins.heading = 0 if st.get("space") else (t * 5) % 360
    ins.vertical_speed_indicator = 0 if st["landed"] else 12 * math.cos(t / 3); ins.boost.output = 0.4; ins.boost.engaged = st.get("op") == "COMBAT"
    if not st.get("space"):
        ins.altitude = 120 if st["landed"] else 900 + 40 * math.sin(t / 3); ins.atmospheric_density = 1.1
    else:
        ins.radar_altitude = 3.4028234663852886e38  # so meldet es das echte Spiel im freien Raum
        ins.atmospheric_density = 0.00001
    p = vs.power
    on = st["pwr"]  # Kraftwerk (v_power_toggle oder {"pwr": false} in /tmp/mock_ctl.json): ohne Strom ist alles Übrige aus
    p.powerplants = on; p.engines = on and st["pwr_eng"]; p.weapons = on and st["pwr_wpn"]; p.coolers = on; p.life_support = on
    p.gravity_generators = on; p.sensors = on; p.shield_generators = on and st["pwr_shd"]; p.shield_emitters = on and st["pwr_shd"]
    vs.shields.level = st.get("shield", 0.7) if p.shield_generators else 0  # {"shield": 1.0}: Schild gesamt
    vs.shields.faces.extend(st.get("faces", [0.9, 0.4, 0.8, 0.7]) if p.shield_generators else [0, 0, 0, 0])
    vs.health = st.get("hull", 0.72)
    if st["mm"]:  # "SCM", "STEALTH", alles andere ist NAV; {"mm": ""} lässt den Flugmodus weg, wie bei einem Fahrzeug ohne
        vs.master_mode.mode = {"SCM": types.VEHICLE_MASTER_MODE_SCM, "STEALTH": types.VEHICLE_MASTER_MODE_STEALTH}.get(st["mm"], types.VEHICLE_MASTER_MODE_NAVIGATION)
        vs.master_mode.spooled = bool(st.get("spool", True))  # {"spool": false}: der Flugmodus wird nicht bereit
    q = vs.quantum_travel; q.state = getattr(types, "QUANTUM_TRAVEL_STATE_" + st.get("qt", "IDLE")); q.spool_ratio = 1.0 if st.get("qt") else 0.0
    if st.get("qt") in ("ALIGNING", "TRAVELING"):
        q.calibration_ratio = 0.6 if st["qt"] == "ALIGNING" else 1.0
        ziel = st.get("qziel", "ArcCorp")  # {"qziel": ""}: ein Ziel ohne Namen, das Spiel lässt das Feld dann weg
        if ziel: q.destination.id = ziel; q.destination.display_name = ziel
    if st.get("qt") == "TRAVELING":
        # ohne Angabe laufen Restzeit und Reststrecke in 184 s herunter. "qeta" (s) und "qweg" (m) setzen feste Werte,
        # eine negative Zahl lässt das Feld weg, null stellt den Ablauf wieder her
        eta, weg = st.get("qeta"), st.get("qweg")
        if eta is None: q.eta_seconds = max(0, 184 - t % 184)
        elif eta >= 0: q.eta_seconds = eta
        if weg is None: q.remaining_distance_m = 3.9e10 * (1 - (t % 184) / 184)
        elif weg >= 0: q.remaining_distance_m = weg
    if not st.get("wctl", True):  # {"wctl": false}: ein Platz ohne Waffensteuerung, der Waffenteil mit Waffen und Täuschkörpern fehlt im Paket
        return f
    w = f.weapons
    w.preset_name = "Alle Waffen"
    ws_ = w.settings
    ws_.gimbals_locked = st["gimbal_locked"]; ws_.staggered_fire = st["stagger"]; ws_.use_lag_pips = st["lag"]
    ws_.use_single_pips = st["single"]; ws_.use_fading_pips = st["fade"]; ws_.precision_lines = st["prec"]; ws_.magnified_ui = st["mag"]
    for nm in st.get("wpn", ["KLWE_LaserRepeater_S3_834300373229", "KLWE_LaserRepeater_S3_834300373230", "BEHR_LaserCannon_S4_834300373301", "BEHR_LaserCannon_S4_834300373302"]):
        x = w.weapons.add(); x.name = nm; x.is_powered = on and st["pwr_wpn"]; x.ready_to_fire = on and st["pwr_wpn"]; x.contained_in_preset = True
    cm = w.countermeasures.add(); cm.type = types.Countermeasures.COUNTERMEASURE_TYPE_DECOY; cm.amount = st.get("decoy", 20)  # {"decoy": 5, "noise": 0}: Bestand der Täuschkörper
    cm = w.countermeasures.add(); cm.type = types.Countermeasures.COUNTERMEASURE_TYPE_NOISE; cm.amount = st.get("noise", 4)
    return f


class Svc(services.GameTelemetryServiceServicer):
    def _auth(self, ctx):
        if dict(ctx.invocation_metadata()).get("authorization") != f"Bearer {PASS}":
            ctx.abort(grpc.StatusCode.UNAUTHENTICATED, "wrong passphrase")

    def _haengt(self, ctx):  # das ganze Spiel steht
        while HALT["ganz"] and time.time() < HALT["bis"] and ctx.is_active():
            time.sleep(0.05)

    def TelemetryStream(self, req, ctx):
        self._auth(ctx)
        self._haengt(ctx)
        seq, t0 = 0, time.time()
        while ctx.is_active():
            while time.time() < HALT["bis"] and ctx.is_active():
                time.sleep(0.05)
            seq += 1
            yield frame(seq, time.time() - t0)
            time.sleep(0.05)

    def ListTriggerableActions(self, req, ctx):
        self._auth(ctx)
        self._haengt(ctx)
        r = protos.ListTriggerableActionsResponse()
        for a in ACTS:
            x = r.actions.add(); x.action_name = a["action_name"]; x.category = a["category"]; x.holdable = bool(a.get("holdable"))
        return r

    def TriggerGameAction(self, req, ctx):
        self._auth(ctx)
        self._haengt(ctx)
        r = protos.TriggerGameActionResponse()
        name = req.action_name
        names = {a["action_name"] for a in ACTS}
        if not ACT_ENABLED:
            r.status = protos.TRIGGER_GAME_ACTION_STATUS_FAILED; r.message = "trigger actions disabled"; return r
        if name not in names:
            r.status = protos.TRIGGER_GAME_ACTION_STATUS_UNKNOWN_ACTION; return r
        with LOCK:
            S["log"].append(name)
            if name in MAP: S[MAP[name]] = not S[MAP[name]]
            elif name.startswith("v_master_mode_") and S.get("mmfest"): pass  # {"mmfest": true}: angenommen, aber ohne Wirkung
            elif name == "v_master_mode_set_nav": S["mm"] = "NAV"
            elif name == "v_master_mode_set_scm": S["mm"] = "SCM"
            elif name == "v_toggle_all_doors": S["doors"] = "CLOSED" if S["doors"] == "OPENED" else "OPENED"
            elif name == "v_toggle_all_doorlocks": S["lock"] = "UNLOCKED" if S["lock"] == "LOCKED" else "LOCKED"
            elif name == "v_flightready": pass
            elif name == "mobiglas": pass
            elif name == "v_emergency_exit": S["foot"] = True
            elif name in ("v_set_flight_mode","v_set_guns_mode","v_set_scan_mode","v_set_mining_mode","v_set_salvage_mode","v_set_refuel_mode","v_set_quantum_mode"):
                S["op"] = {"flight":"FLIGHT","guns":"COMBAT","scan":"SCANNING","mining":"MINING","salvage":"SALVAGE","refuel":"REFUEL","quantum":"QUANTUM_NAVIGATION"}[name[6:-5]]
            elif name.startswith("v_operator_mode_cycle_"):
                L = ["FLIGHT","COMBAT","MISSILE","SCANNING","MINING","SALVAGE","REFUEL","QUANTUM_NAVIGATION"]; i = L.index(S.get("op","FLIGHT"))
                S["op"] = L[(i + (-1 if name.endswith("back") else 1)) % len(L)]
            elif name.startswith("v_power_set_"):  # gezielt ein- oder ausschalten: v_power_set_on, v_power_set_weapons_off ...
                teile = name[len("v_power_set_"):].split("_")
                feld = {"": "pwr", "weapons": "pwr_wpn", "shields": "pwr_shd", "thrusters": "pwr_eng"}.get("_".join(teile[:-1]))
                if feld and teile[-1] in ("on", "off"): S[feld] = teile[-1] == "on"
            elif name == "v_open_all_doors": S["doors"] = "OPENED"
            elif name == "v_close_all_doors": S["doors"] = "CLOSED"
            elif name == "v_lock_all_doors": S["lock"] = "LOCKED"
            elif name == "v_unlock_all_doors": S["lock"] = "UNLOCKED"
        print("ACTION", name, req.hold_ms if req.HasField("hold_ms") else "", flush=True)
        r.status = protos.TRIGGER_GAME_ACTION_STATUS_OK
        return r


def control():  # Steuerung per Datei, um Szenarien umzuschalten (landed/foot)
    while True:
        time.sleep(0.1)
        if os.path.exists(CTL):
            try:
                cmd = json.load(open(CTL)); os.remove(CTL)
                if "stall" in cmd:
                    HALT["ganz"] = bool(cmd.pop("ganz", False)); HALT["bis"] = time.time() + float(cmd.pop("stall"))
                with LOCK: S.update(cmd)
                print("CTL", cmd, flush=True)
            except Exception as e:
                print("ctl err", e, flush=True)


threading.Thread(target=control, daemon=True).start()
server = grpc.server(futures.ThreadPoolExecutor(8))
services.add_GameTelemetryServiceServicer_to_server(Svc(), server)
server.add_insecure_port("127.0.0.1:" + PORT)
server.start()
print("mock game v2 on " + PORT, flush=True)
server.wait_for_termination()
