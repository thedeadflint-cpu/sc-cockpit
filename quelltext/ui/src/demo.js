// ---------------------------------------------------------------- Demo: erzeugt Datenpakete im Format der Brücke, ganz ohne Spiel
const DS = {};
const DEMO_BASE = {op: 'FLIGHT', role: 'PILOT', foot: false, landed: false, gear: 'RETRACTED', lights: true, doors: 'CLOSED', lock: 'LOCKED', mm: 'SCM', pp: true, eng: true, wpn: true, shd: true, cls: 'DRAK_Cutlass_Black', name: 'Drake Cutlass Black', qt: 'IDLE', space: false, misl: 0,
  ifcs: {ifcsCoupled: 1, ifcsEsp: 1, ifcsGSafe: 1, ifcsCruiseMode: 0, ifcsSpeedLimiter: 1, ifcsProximityAssist: 1, ifcsStability: 1, ifcsCore: 1, ifcsWindCompensation: 0, ifcsCommandBehaviour: 0, ifcsGravityCompensation: 1},
  ws: {gimbalsLocked: false, staggeredFire: false, useLagPips: true, useSinglePips: false, useFadingPips: true, precisionLines: false, magnifiedUi: false, fallbackConvergenceDistance: false}};
const DEMO_SCN = {
  FLUG: {}, KAMPF: {op: 'COMBAT', space: true, misl: 1}, TURRET: {op: 'TURRET', role: 'GUNNER', qt: 'TRAVELING', mm: 'NAVIGATION', space: true}, SCAN: {op: 'SCANNING', space: true},
  BERGBAU: {op: 'MINING', cls: 'MISC_Prospector', name: 'MISC Prospector'}, BERGUNG: {op: 'SALVAGE', cls: 'DRAK_Vulture', name: 'Drake Vulture', space: true},
  TANKEN: {op: 'REFUEL', cls: 'MISC_Starfarer', name: 'MISC Starfarer', space: true}, QT: {op: 'QUANTUM_NAVIGATION', qt: 'TRAVELING', mm: 'NAVIGATION', space: true},
  BODEN: {landed: true, gear: 'DEPLOYED', doors: 'OPENED', lock: 'UNLOCKED'}, FUSS: {foot: true}
};
// Für Vorführung und Prüfung, als Zusatz in der Adresse: schiff=<Klassenname> setzt in den Szenen mit der Cutlass ein anderes Schiff aus den
// Schiffsdaten, abbruch lässt einen Sprung acht Sekunden nach dem Wechsel der Szene vorzeitig enden, navsperre lässt den NAV-Modus nicht bereit werden.
const DEMO_Q = new URLSearchParams(location.search);
function demoScene(mode) { Object.assign(DS, JSON.parse(JSON.stringify(DEMO_BASE)), DEMO_SCN[mode] || {}); DS.t0 = DS.t0 || Date.now(); DS.sz = Date.now(); QWARN.leer(); } // der Wechsel der Szene ist kein abgebrochener Sprung
const DEMO_GLOG = {ok: true, spieler: true, namen: true, slots: {helm: {n: 'Morozov-SH Helmet Aftershock'}, torso: {n: 'ORC-mkV Core Imperial'}, arme: {n: 'ORC-mkX Arms (XenoThreat v2)'}, beine: {n: 'ORC-mkV Legs Black'}, unter: {n: 'Odyssey II Undersuit Black/Blue'}, ruck: {n: 'Aril Backpack'}},
  waffen: [{n: 'P4-AR Rifle', ort: 'Hand'}, {n: 'Arclight Pistol', ort: 'Holster'}, {n: 'Killshot Rifle', ort: 'Rücken 2'}, {n: 'MaxLift Tractor Beam', ort: 'Rücken 3'}, {n: 'Pyro RYT Multi-Tool', ort: 'Werkzeug 1'}],
  sonst: [{n: 'MedPen (Hemozal)', anz: 2}, {n: 'OxyPen', anz: 1}], verletzt: {'Left arm': {sev: 'Minor', tier: 3, at: 0}}};

function demoFrame() {
  const t = (Date.now() - DS.t0) / 1000, s = Math.sin, av = v => ({enabled: true, active: !!v});
  const f = {
    header: {sequence: Math.round(t * 20), gameTimeUnixMs: Date.now()},
    game: {state: 'GAME_STATE_IN_GAME', menuOpen: false, gameMode: 'SC_Default', debug: {fps: 72 + 6 * s(t / 3), frameTimeMs: 13.9, mainThreadMs: 9.5, renderThreadMs: 8.1, gpuMs: 11.9, vram: {usedMb: 14200, budgetMb: 23800},
      network: {pingMs: 42 + 5 * s(t / 2), packetLossPercent: 0.2, bitsPerSecondIn: 182000, bitsPerSecondOut: 41000}, server: {fps: 27 + 3 * s(t / 5), minFrameTimeMs: 31.5, maxFrameTimeMs: 88, hitchCount: 7 + Math.floor(t / 20)},
      universeTimeUnixMs: Date.now() + 930 * 365.25 * 864e5, shardId: 'pub_euw1b_13459838_100', shardName: 'pub_euw1b_13459838_100'}},
    actor: {
      vitals: {health: {current: 92, max: 100}, oxygen: {current: 0.99, max: 1}, hunger: {current: 70, max: 100}, thirst: {current: 55, max: 100}, bodyTemperature: {current: 36.8, max: 42}, heartRate: 80 + 5 * s(t), gravity: 1, pressure: 1, intoxicationLevel: 0},
      state: {locomotion: DS.foot ? 'ACTOR_LOCOMOTION_STATE_ON_FOOT' : 'ACTOR_LOCOMOTION_STATE_SEATED', crewRole: DS.foot ? 'ACTOR_CREW_ROLE_UNSPECIFIED' : 'ACTOR_CREW_ROLE_' + DS.role, seatName: DS.foot ? '' : DS.role === 'GUNNER' ? 'turret_seat' : 'pilot_seat', uecBalance: 1284550, crimeStat: 0, playerName: 'Demo_Pilot',
        location: {hierarchy: [{id: 'Stanton', displayName: 'Stanton'}, {id: 'Stanton4', displayName: 'microTech'}, {id: 'NB', displayName: 'New Babbage'}], jurisdiction: {id: 'UEE', displayName: 'UEE'}, armisticeZone: DS.landed || DS.foot},
        trackedContract: {revision: 3, details: {contractId: 'c1', title: 'Fracht nach Port Tressler', giverName: 'Covalex Shipping', currentObjective: {text: 'Liefere 12 SCU Titan am Frachtdeck von Port Tressler ab'}, objectivesCompleted: 1, objectivesTotal: 3, endsAtUnixMs: DS.t0 + 1500000}}},
      environment: {externalTemperature: DS.space ? -120 : 21, ambientRadiationRate: 0, breathableAtmosphere: !DS.space}
    }
  };
  if (DS.foot) return f;
  if (DEMO_Q.has('abbruch') && DS.qt === 'TRAVELING' && Date.now() - DS.sz > 8000) DS.qt = 'IDLE';
  const wunsch = (DEMO_Q.get('schiff') || '').toLowerCase(), rec = wunsch && DS.cls === DEMO_BASE.cls ? SD.d[wunsch] : null, sperre = DEMO_Q.has('navsperre') && DS.qt === 'IDLE';
  f.actor.state.operatorMode = 'ACTOR_OPERATOR_MODE_' + DS.op;
  const trav = DS.qt === 'TRAVELING', v = DS.landed ? 0 : trav ? 2.4e7 : 150 + 30 * s(t / 4), ph = t % 184;
  const ins = {speed: v, hydrogenFuel: 0.43, quantumFuel: 0.38, gMeter: {current: 1 + 0.4 * s(t / 2), max: 4.2}, boost: {engaged: DS.op === 'COMBAT', output: 0.4, reserves: 0.6 + 0.3 * s(t / 6), critical: false},
    radarAltitude: DS.space ? 0 : DS.landed ? 0.5 : 600 + 40 * s(t / 3), verticalSpeedIndicator: DS.landed || DS.space ? 0 : 12 * Math.cos(t / 3), atmosphericDensity: DS.space ? 0 : 1.1, heading: DS.space ? 0 : (t * 5) % 360};
  if (!DS.space) ins.altitude = DS.landed ? 120 : 900 + 40 * s(t / 3);
  const set = {ifcsSpacebreakEnablesBoost: false, advancedHudEnabledScm: true, advancedHudEnabledNav: false, advancedHudLabels: true, coursePrediction: true, ifcsGSafeDisabledByBoost: false, flightLightAmplification: false, ifcsProximityAssistLanding: av(1)};
  for (const k in DS.ifcs) set[k] = av(DS.ifcs[k]);
  const N = 'ANNUNCIATOR_STATE_NOMINAL';
  f.vehicle = {state: {name: rec ? rec.n : DS.name, className: rec ? wunsch : DS.cls, manufacturer: '', type: 'VEHICLE_TYPE_SPACESHIP', lightsEnabled: DS.lights,
    doors: {openState: 'DOOR_OPEN_STATE_' + DS.doors, lockState: 'DOOR_LOCK_STATE_' + DS.lock},
    annunciators: {pwr: N, wpn: DS.wpn ? N : 'ANNUNCIATOR_STATE_OFF', thr: 'ANNUNCIATOR_STATE_MINOR_ON', shld: DS.shd ? N : 'ANNUNCIATOR_STATE_OFF', cool: 'ANNUNCIATOR_STATE_MAJOR_ON', qdrv: N, radr: N, prox: N, hit: N,
      misl: DS.misl && (t % 24) > 16 ? 'ANNUNCIATOR_STATE_MAJOR_FLASHING' : DS.misl && (t % 24) > 10 ? 'ANNUNCIATOR_STATE_MINOR_ON' : N},
    flight: {state: {isLanded: DS.landed, gear: 'VEHICLE_COMPONENT_DEPLOYMENT_STATE_' + DS.gear, vtol: 'VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED'}, settings: set, instruments: ins},
    power: {powerplants: DS.pp, engines: DS.pp && DS.eng, weapons: DS.pp && DS.wpn, coolers: DS.pp, lifeSupport: DS.pp, gravityGenerators: DS.pp, sensors: DS.pp, shieldGenerators: DS.pp && DS.shd, shieldEmitters: DS.pp && DS.shd},
    shields: {level: DS.pp && DS.shd ? 0.7 : 0, faces: DS.pp && DS.shd ? [0.9, 0.4 + 0.2 * s(t / 4), 0.8, 0.7] : [0, 0, 0, 0]}, health: 0.72,
    masterMode: {mode: 'VEHICLE_MASTER_MODE_' + (sperre ? 'NAVIGATION' : DS.mm), spooled: !sperre},
    quantumTravel: trav ? {state: 'QUANTUM_TRAVEL_STATE_TRAVELING', spoolRatio: 1, calibrationRatio: 1, destination: {id: 'ArcCorp', displayName: 'ArcCorp'}, etaSeconds: 184 - ph, remainingDistanceM: 3.9e10 * (1 - ph / 184)} : {state: 'QUANTUM_TRAVEL_STATE_' + DS.qt, spoolRatio: 0, calibrationRatio: 0}}};
  const wn = DS.cls === 'DRAK_Cutlass_Black' && !rec ? ['KLWE_LaserRepeater_S3_834300373229', 'KLWE_LaserRepeater_S3_834300373230', 'BEHR_LaserCannon_S4_834300373301', 'BEHR_LaserCannon_S4_834300373302'] : [];
  f.weapons = {settings: DS.ws, presetIndex: 0, presetName: wn.length ? 'Alle Waffen' : '', weapons: wn.map(n => ({name: n, isPowered: DS.wpn, readyToFire: DS.wpn, containedInPreset: true})),
    countermeasures: [{type: 'COUNTERMEASURE_TYPE_DECOY', amount: 20}, {type: 'COUNTERMEASURE_TYPE_NOISE', amount: 4}]};
  return f;
}
const DEMO_OP = {v_set_flight_mode: 'FLIGHT', v_set_guns_mode: 'COMBAT', v_set_scan_mode: 'SCANNING', v_set_mining_mode: 'MINING', v_set_salvage_mode: 'SALVAGE', v_set_refuel_mode: 'REFUEL', v_set_quantum_mode: 'QUANTUM_NAVIGATION'};
const DEMO_IFCS = {v_ifcs_vector_decoupling_toggle: 'ifcsCoupled', v_ifcs_toggle_esp: 'ifcsEsp', v_ifcs_toggle_gforce_safety: 'ifcsGSafe', v_ifcs_throttle_swap_mode: 'ifcsCruiseMode', v_ifcs_speed_limiter_toggle: 'ifcsSpeedLimiter', v_ifcs_proximity_assist_toggle: 'ifcsProximityAssist',
  v_ifcs_stability_toggle: 'ifcsStability', v_ifcs_core_toggle: 'ifcsCore', v_ifcs_wind_compensation_toggle: 'ifcsWindCompensation', v_ifcs_command_toggle: 'ifcsCommandBehaviour', v_ifcs_gravity_compensation_toggle: 'ifcsGravityCompensation'};
const DEMO_WS = {v_weapon_gimbals_state_toggle: 'gimbalsLocked', v_weapon_staggered_fire_toggle: 'staggeredFire', v_weapon_pip_toggle_lead_lag: 'useLagPips', v_weapon_pip_combination_type_toggle: 'useSinglePips', v_weapon_pip_fade_toggle: 'useFadingPips', v_weapon_pip_prec_line_toggle: 'precisionLines', v_weapon_ui_scale_toggle: 'magnifiedUi'};
function demoAct(a) {
  if (DEMO_OP[a]) DS.op = DEMO_OP[a];
  else if (DEMO_IFCS[a]) DS.ifcs[DEMO_IFCS[a]] = !DS.ifcs[DEMO_IFCS[a]];
  else if (DEMO_WS[a]) DS.ws[DEMO_WS[a]] = !DS.ws[DEMO_WS[a]];
  else switch (a) {
    case 'v_toggle_landing_system': DS.gear = DS.gear === 'DEPLOYED' ? 'RETRACTED' : 'DEPLOYED'; break;
    case 'v_lights': DS.lights = !DS.lights; break;
    case 'v_power_toggle': DS.pp = !DS.pp; break;
    case 'v_power_set_on': DS.pp = true; break;
    case 'v_power_set_off': DS.pp = false; break;
    case 'v_power_set_weapons_on': DS.wpn = true; break;
    case 'v_power_set_weapons_off': DS.wpn = false; break;
    case 'v_power_toggle_thrusters': DS.eng = !DS.eng; break;
    case 'v_power_toggle_weapons': DS.wpn = !DS.wpn; break;
    case 'v_power_toggle_shields': DS.shd = !DS.shd; break;
    case 'v_master_mode_cycle': DS.mm = DS.mm === 'SCM' ? 'NAVIGATION' : 'SCM'; break;
    case 'v_master_mode_set_nav': DS.mm = 'NAVIGATION'; break;
    case 'v_master_mode_set_scm': DS.mm = 'SCM'; break;
    case 'v_toggle_all_doors': DS.doors = DS.doors === 'OPENED' ? 'CLOSED' : 'OPENED'; break;
    case 'v_open_all_doors': DS.doors = 'OPENED'; break;
    case 'v_close_all_doors': DS.doors = 'CLOSED'; break;
    case 'v_toggle_all_doorlocks': DS.lock = DS.lock === 'LOCKED' ? 'UNLOCKED' : 'LOCKED'; break;
    case 'v_lock_all_doors': DS.lock = 'LOCKED'; break;
    case 'v_unlock_all_doors': DS.lock = 'UNLOCKED'; break;
    case 'v_toggle_qdrive_engagement': DS.qt = DS.qt === 'TRAVELING' ? 'IDLE' : 'TRAVELING'; break;
  }
}
let demoTimer = 0;
function startDemo() {
  ST.demo = true; HD.setDemo(true);
  demoScene(ST.pin || 'FLUG');
  ST.glog = DEMO_GLOG; ST.glogV++;
  clearInterval(demoTimer);
  demoTimer = setInterval(() => { if (!document.hidden) onFrame(demoFrame()); }, Math.round(1000 / CFG.hz));
  lastTop = 0;
  onFrame(demoFrame());
}
function stopDemo() {
  clearInterval(demoTimer); ST.demo = false; HD.setDemo(false); ST.glog = null; ST.glogV++;
  offline.apply(null, STATE_TXT.starting);
  connect();
}
