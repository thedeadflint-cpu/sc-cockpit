/* Demo der Version 2: erzeugt Datenpakete in der Form des Spiels, ganz ohne Spiel. So lassen sich alle Reiter ansehen und
   vorführen. Wie in den anderen Ansichten fliegt die Demo eine Drake Cutlass Black; für Bergbau, Bergung und Tanken setzt
   sie das passende Schiff ein. Tasten wirken nur auf diese Demo-Werte, an das Spiel geht nichts. */
const BASIS = { op: 'FLIGHT', rolle: 'PILOT', fuss: false, gelandet: false, fahrwerk: 'RETRACTED', licht: true, tuer: 'CLOSED', schloss: 'LOCKED', mm: 'SCM', strom: true, trieb: true, waffen: true, schild: true,
  klasse: 'DRAK_Cutlass_Black', name: 'Drake Cutlass Black', qt: 'IDLE', raum: false, rakete: 0, tot: false,
  ifcs: { ifcsCoupled: 1, ifcsEsp: 1, ifcsGSafe: 1, ifcsCruiseMode: 0, ifcsSpeedLimiter: 1, ifcsProximityAssist: 1, ifcsStability: 1, ifcsCore: 1, ifcsWindCompensation: 0, ifcsCommandBehaviour: 0, ifcsGravityCompensation: 1 },
  ws: { gimbalsLocked: false, staggeredFire: false, useLagPips: true, useSinglePips: false, useFadingPips: true, precisionLines: false, magnifiedUi: false, fallbackConvergenceDistance: false } };
const SZENEN = {
  flug: {}, kampf: { op: 'COMBAT', raum: true, rakete: 1 }, turret: { op: 'TURRET', rolle: 'GUNNER', raum: true }, scan: { op: 'SCANNING', raum: true },
  bergbau: { op: 'MINING', klasse: 'MISC_Prospector', name: 'MISC Prospector' }, bergung: { op: 'SALVAGE', klasse: 'DRAK_Vulture', name: 'Drake Vulture', raum: true },
  tanken: { op: 'REFUEL', klasse: 'MISC_Starfarer', name: 'MISC Starfarer', raum: true }, quantum: { op: 'QUANTUM_NAVIGATION', qt: 'TRAVELING', mm: 'NAVIGATION', raum: true },
  fuss: { fuss: true }, inter: { op: 'COMBAT', klasse: 'RSI_Mantis', name: 'RSI Mantis', raum: true }
};
// Ausrüstung, wie das Programm sie aus der Game.log liest (Ereignis g)
export const DEMO_GLOG = { ok: true, spieler: true, namen: true, slots: { helm: { n: 'Morozov-SH Helmet Aftershock' }, torso: { n: 'ORC-mkV Core Imperial' }, arme: { n: 'ORC-mkX Arms (XenoThreat v2)' }, beine: { n: 'ORC-mkV Legs Black' }, unter: { n: 'Odyssey II Undersuit Black/Blue' }, ruck: { n: 'Aril Backpack' } },
  waffen: [{ n: 'P4-AR Rifle', ort: 'Hand' }, { n: 'Arclight Pistol', ort: 'Holster' }, { n: 'Killshot Rifle', ort: 'Rücken 2' }, { n: 'MaxLift Tractor Beam', ort: 'Rücken 3' }, { n: 'Pyro RYT Multi-Tool', ort: 'Werkzeug 1' }],
  sonst: [{ n: 'MedPen (Hemozal)', anz: 2 }, { n: 'OxyPen', anz: 1 }], verletzt: {} };

const OP = { v_set_flight_mode: 'FLIGHT', v_set_guns_mode: 'COMBAT', v_set_scan_mode: 'SCANNING', v_set_mining_mode: 'MINING', v_set_salvage_mode: 'SALVAGE', v_set_refuel_mode: 'REFUEL', v_set_quantum_mode: 'QUANTUM_NAVIGATION' };
const IFCS = { v_ifcs_vector_decoupling_toggle: 'ifcsCoupled', v_ifcs_toggle_esp: 'ifcsEsp', v_ifcs_toggle_gforce_safety: 'ifcsGSafe', v_ifcs_throttle_swap_mode: 'ifcsCruiseMode', v_ifcs_speed_limiter_toggle: 'ifcsSpeedLimiter', v_ifcs_proximity_assist_toggle: 'ifcsProximityAssist',
  v_ifcs_stability_toggle: 'ifcsStability', v_ifcs_core_toggle: 'ifcsCore', v_ifcs_wind_compensation_toggle: 'ifcsWindCompensation', v_ifcs_command_toggle: 'ifcsCommandBehaviour', v_ifcs_gravity_compensation_toggle: 'ifcsGravityCompensation' };
const WS = { v_weapon_gimbals_state_toggle: 'gimbalsLocked', v_weapon_staggered_fire_toggle: 'staggeredFire', v_weapon_pip_toggle_lead_lag: 'useLagPips', v_weapon_pip_combination_type_toggle: 'useSinglePips', v_weapon_pip_fade_toggle: 'useFadingPips', v_weapon_pip_prec_line_toggle: 'precisionLines', v_weapon_ui_scale_toggle: 'magnifiedUi' };

export const DEMO = {
  D: {}, t0: 0, szene: '', treffer: 0, reise: 0,
  // Szene zu einem Reiter: Die Demo stellt Schiff, Modus und Lage passend ein
  stelle(reiter) {
    const id = SZENEN[reiter] ? reiter : 'flug'; if (id === this.szene && this.t0) return;
    const tot = this.D.tot; this.szene = id; this.D = Object.assign(JSON.parse(JSON.stringify(BASIS)), SZENEN[id]); this.D.tot = !!tot; this.t0 = this.t0 || Date.now(); this.sz = Date.now();
    this.reise = 0; if (typeof QWARN === 'object') { QWARN.leer(); REISE.leer(); } // der Wechsel der Szene ist kein abgebrochener Sprung
  },
  // Tasten in der Demo: schalten die Demo-Werte um
  aktion(a) {
    const D = this.D;
    if (OP[a]) D.op = OP[a];
    else if (IFCS[a]) D.ifcs[IFCS[a]] = D.ifcs[IFCS[a]] ? 0 : 1;
    else if (WS[a]) D.ws[WS[a]] = !D.ws[WS[a]];
    else switch (a) {
      case 'v_toggle_landing_system': D.fahrwerk = D.fahrwerk === 'DEPLOYED' ? 'RETRACTED' : 'DEPLOYED'; break;
      case 'v_lights': D.licht = !D.licht; break;
      case 'v_power_toggle': D.strom = !D.strom; break;
      case 'v_power_set_on': D.strom = true; break;
      case 'v_power_toggle_thrusters': D.trieb = !D.trieb; break;
      case 'v_power_toggle_weapons': D.waffen = !D.waffen; break;
      case 'v_power_set_weapons_on': D.waffen = true; break;
      case 'v_power_toggle_shields': D.schild = !D.schild; break;
      case 'v_flightready': D.strom = D.trieb = D.schild = true; break;
      case 'v_toggle_all_doors': D.tuer = D.tuer === 'OPENED' ? 'CLOSED' : 'OPENED'; break;
      case 'v_open_all_doors': D.tuer = 'OPENED'; break;
      case 'v_close_all_doors': D.tuer = 'CLOSED'; break;
      case 'v_toggle_all_doorlocks': D.schloss = D.schloss === 'LOCKED' ? 'UNLOCKED' : 'LOCKED'; break;
      case 'v_lock_all_doors': D.schloss = 'LOCKED'; break;
      case 'v_unlock_all_doors': D.schloss = 'UNLOCKED'; break;
      case 'v_master_mode_cycle': D.mm = D.mm === 'SCM' ? 'NAVIGATION' : 'SCM'; if (D.mm === 'SCM') D.qt = 'IDLE'; break;
      case 'v_master_mode_set_nav': D.mm = 'NAVIGATION'; break;
      case 'v_master_mode_set_scm': D.mm = 'SCM'; D.qt = 'IDLE'; break;
      case 'v_toggle_qdrive_engagement': if (D.qt === 'TRAVELING') D.qt = 'IDLE'; else { D.qt = 'TRAVELING'; D.mm = 'NAVIGATION'; this.sz = Date.now(); } break;
      case 'v_operator_mode_cycle_forward': case 'v_operator_mode_cycle_back': D.op = D.op === 'MISSILE' ? 'COMBAT' : 'MISSILE'; break;
    }
  },
  sterbe() { this.D.tot = true; }, lebe() { this.D.tot = false; },
  paket() {
    const D = this.D, t = (Date.now() - this.t0) / 1000, s = Math.sin, av = v => ({ enabled: true, active: !!v }), jetzt = Date.now();
    // Raketenwarnung der Kampfszene: 10 s Ruhe, 6 s „erfasst“, 8 s „im Anflug“. rakFest (0, 1, 2) hält sie für Prüfbilder fest.
    const rak = this.rakFest != null ? this.rakFest : D.rakete ? ((t % 24) > 16 ? 2 : (t % 24) > 10 ? 1 : 0) : 0;
    const f = {
      header: { sequence: 4512 + Math.round(t * 10), gameTimeUnixMs: jetzt },
      game: { state: 'GAME_STATE_IN_GAME', menuOpen: false, gameMode: 'SC_Default', debug: { fps: 74 + 8 * s(t / 4), frameTimeMs: 13.5,
        network: { pingMs: 38 + 6 * Math.abs(s(t / 7)), packetLossPercent: 0.2 }, server: { fps: 28 + 1.5 * s(t / 6) }, shardId: 'pub_euw1b_13459838_100', shardName: 'pub_euw1b_13459838_100' } },
      actor: {
        vitals: { health: { current: D.tot ? 0 : 87, max: 100 }, oxygen: { current: 0.98, max: 1 }, hunger: { current: 62, max: 100 }, thirst: { current: 38, max: 100 }, bodyTemperature: { current: 36.9, max: 42 },
          heartRate: D.tot ? 0 : (rak === 2 ? 126 : 84) + 5 * s(t * 0.7), gravity: D.raum ? 0 : 0.38, pressure: D.raum ? 0 : 0.11, intoxicationLevel: 0 },
        state: { locomotion: D.fuss ? 'ACTOR_LOCOMOTION_STATE_ON_FOOT' : 'ACTOR_LOCOMOTION_STATE_SEATED', crewRole: D.fuss ? 'ACTOR_CREW_ROLE_UNSPECIFIED' : 'ACTOR_CREW_ROLE_' + D.rolle, seatName: D.fuss ? '' : D.rolle === 'GUNNER' ? 'turret_seat' : 'pilot_seat',
          uecBalance: 1284550, crimeStat: 0, playerName: 'Demo_Pilot',
          location: { hierarchy: [{ id: 'Stanton', displayName: 'Stanton' }, { id: 'Stanton2', displayName: 'Crusader' }, { id: 'Stanton2b', displayName: 'Daymar' }], jurisdiction: { id: 'CRUS', displayName: 'Crusader Industries' }, armisticeZone: D.gelandet || D.fuss },
          trackedContract: { revision: 3, details: { contractId: 'demo-1', title: 'Medizinische Fracht nach Port Tressler', giverName: 'Covalex Shipping', currentObjective: { text: 'Liefere die Kisten an das Frachtdeck von Port Tressler' }, objectivesCompleted: 2, objectivesTotal: 5, endsAtUnixMs: this.t0 + 2442000 } } },
        environment: { externalTemperature: D.fuss ? -8 : 21.5 + 0.4 * s(t / 40), ambientRadiationRate: 0, breathableAtmosphere: !D.fuss }   // an Bord die Kabine, zu Fuß der Mond Daymar
      }
    };
    if (D.fuss) return f;
    f.actor.state.operatorMode = 'ACTOR_OPERATOR_MODE_' + D.op;
    const sprung = D.qt === 'TRAVELING', ph = ((jetzt - this.sz) / 1000) % 412, hoehe = 4587 + 380 * s(t / 14);
    const ins = { speed: D.gelandet || D.tot ? 0 : sprung ? 2.4e7 : 168 + 22 * s(t / 5) + 6 * s(t * 1.3), hydrogenFuel: Math.max(0.05, 0.81 - t * 0.00012), quantumFuel: 0.64, gMeter: { current: 1.1 + 0.7 * Math.abs(s(t / 2.3)), max: 6.8 },
      boost: { engaged: D.op === 'COMBAT', output: 0.4, reserves: 0.84 + 0.08 * s(t / 9), critical: false }, radarAltitude: D.raum ? 0 : D.gelandet ? 0.5 : hoehe - 1350 + 60 * s(t / 3),
      verticalSpeedIndicator: D.gelandet || D.raum ? 0 : 27 * Math.cos(t / 14), atmosphericDensity: D.raum ? 0 : 0.071, heading: (78 + t * 1.6 + 5 * s(t / 3.1) + 360) % 360 };   // auch im freien Raum: Die Demo dreht langsam, so ziehen die Sterne quer
    if (!D.raum) ins.altitude = D.gelandet ? 1237 : hoehe;
    const set = { ifcsProximityAssistLanding: av(1) }; for (const k in D.ifcs) set[k] = av(D.ifcs[k]);
    const N = 'ANNUNCIATOR_STATE_NOMINAL', schild = D.strom && D.schild;
    /* Vorführen „Treffer“: Die linke Schildfläche fällt und geht aus, der Rumpf verliert in drei Schritten, dann fällt die vordere
       Fläche und der Rumpf verliert noch einmal. Nach 40 Sekunden ist das Schiff wieder heil. tr: Sekunden seit Beginn, -1 ohne.
       trefferFest (Sekunden) hält den Ablauf für Prüfbilder an einer Stelle fest. */
    const tr = this.trefferFest != null ? this.trefferFest : this.treffer && jetzt - this.treffer < 40000 ? (jetzt - this.treffer) / 1000 : -1;
    const flaechen = tr < 0 ? [0.98, 0.9 - 0.1 * Math.abs(s(t / 6)), 0.95, 0.93] : [tr > 7 ? 0.38 : 0.98, 0.9, tr < 1 ? 0.95 : Math.max(0, 0.6 - (tr - 1) * 0.3), 0.93];
    const rumpf = tr < 2 ? 0.97 : tr < 3.5 ? 0.9 : tr < 5 ? 0.84 : tr < 8 ? 0.78 : 0.72;
    f.vehicle = { state: { name: D.name, className: D.klasse, manufacturer: '', type: 'VEHICLE_TYPE_SPACESHIP', lightsEnabled: D.licht,
      doors: { openState: 'DOOR_OPEN_STATE_' + D.tuer, lockState: 'DOOR_LOCK_STATE_' + D.schloss },
      annunciators: { pwr: D.strom ? N : 'ANNUNCIATOR_STATE_OFF', wpn: !D.waffen ? 'ANNUNCIATOR_STATE_OFF' : tr > 5 ? 'ANNUNCIATOR_STATE_MAJOR_ON' : N, thr: D.trieb ? 'ANNUNCIATOR_STATE_MINOR_ON' : 'ANNUNCIATOR_STATE_OFF', shld: schild ? N : 'ANNUNCIATOR_STATE_OFF', cool: N, qdrv: N, radr: N, prox: N, hit: tr >= 2 && tr < 9 ? 'ANNUNCIATOR_STATE_MAJOR_FLASHING' : N,
        misl: rak === 2 ? 'ANNUNCIATOR_STATE_MAJOR_FLASHING' : rak === 1 ? 'ANNUNCIATOR_STATE_MINOR_ON' : N },
      flight: { state: { isLanded: D.gelandet, gear: 'VEHICLE_COMPONENT_DEPLOYMENT_STATE_' + D.fahrwerk, vtol: 'VEHICLE_COMPONENT_DEPLOYMENT_STATE_RETRACTED' }, settings: set, instruments: ins },
      power: { powerplants: D.strom, engines: D.strom && D.trieb, weapons: D.strom && D.waffen, coolers: D.strom, lifeSupport: D.strom, gravityGenerators: D.strom, sensors: D.strom, shieldGenerators: schild, shieldEmitters: schild },
      shields: { level: schild ? flaechen.reduce((a, b) => a + b, 0) / 4 : 0, faces: schild ? flaechen : [0, 0, 0, 0] }, health: rumpf,
      masterMode: { mode: 'VEHICLE_MASTER_MODE_' + D.mm, spooled: true },
      quantumTravel: sprung ? { state: 'QUANTUM_TRAVEL_STATE_TRAVELING', spoolRatio: 1, calibrationRatio: 1, destination: { id: 'PortTressler', displayName: 'Port Tressler' }, etaSeconds: 412 - ph, remainingDistanceM: 4.39e10 * (1 - ph / 412) }
        : { state: 'QUANTUM_TRAVEL_STATE_' + D.qt, spoolRatio: D.mm === 'NAVIGATION' ? 1 : 0, calibrationRatio: 0 } } };
    const wn = D.klasse === 'DRAK_Cutlass_Black' ? ['KLWE_LaserRepeater_S3_834300373229', 'KLWE_LaserRepeater_S3_834300373230', 'BEHR_LaserCannon_S4_834300373301', 'BEHR_LaserCannon_S4_834300373302'] : [];
    f.weapons = { settings: D.ws, presetIndex: 0, presetName: wn.length ? 'Alle Waffen' : '', weapons: wn.map(n => ({ name: n, isPowered: D.strom && D.waffen, readyToFire: D.strom && D.waffen, containedInPreset: true })),
      countermeasures: [{ type: 'COUNTERMEASURE_TYPE_DECOY', amount: 20 }, { type: 'COUNTERMEASURE_TYPE_NOISE', amount: 4 }] };
    // Vorführen „Sprungtunnel“ (REISE.demo im gemeinsamen Teil der Seite): von Nyx nach Pyro
    if (this.reise && !REISE.demo(f, (jetzt - this.reise) / 1000)) { this.reise = 0; this.sz = jetzt; REISE.leer(); QWARN.leer(); }
    return f;
  }
};
