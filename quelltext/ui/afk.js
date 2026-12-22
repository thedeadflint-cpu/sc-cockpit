// ---------------------------------------------------------------- Erinnerung gegen den AFK-Kick (gemeinsamer Teil beider Ansichten)
// Sie erinnert nur. RSI erlaubt über die Telemetrie nur Befehle, die der Spieler selbst auslöst, und verbietet Automatisierung.
// Darum gilt hier: kein Befehl aus einem Zeitgeber. Gesendet wird ausschließlich im Klick auf den Knopf der Karte, genau einer je Klick.
const AFK = (() => {
  const c = PROF.d.afk = Object.assign({an: false, min: 8, ton: true}, PROF.d.afk && typeof PROF.d.afk === 'object' ? PROF.d.afk : {});
  const grenze = v => { v = Math.round(+v); return v >= 1 ? Math.min(60, v) : 8; };
  const A = {c, host: null, seit: 0, offen: false};
  let sig = null, karte = null, ac = null;

  A.setze = o => { Object.assign(c, o); c.min = grenze(c.min); PROF.save(); A.neu(); };
  A.neu = () => { A.seit = Date.now(); if (A.offen) { A.offen = false; karte.hidden = true; } };
  // Zustände, die nur eine Eingabe des Spielers ändert: dann ist er da, und die Zeit beginnt von vorn.
  // Als Schütze oder Mitflieger zählen Modus, Fahrwerk und Licht nicht, die bedient der Pilot.
  A.spur = f => {
    const s = f.actor && f.actor.state || {}, v = f.vehicle && f.vehicle.state, r = String(s.crewRole || '');
    const pilot = v && !/GUNNER|CREW$/.test(r), st = pilot && v.flight && v.flight.state || {}, b = pilot && v.flight && v.flight.instruments && v.flight.instruments.boost;
    return [s.locomotion, s.seatName, s.operatorMode, r].concat(pilot ? [v.lightsEnabled, v.masterMode && v.masterMode.mode, st.gear, !!(b && b.engaged)] : []).join('|');
  };
  function ton() {
    if (!c.ton) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); [660, 880].forEach((hz, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .22; o.frequency.value = hz; g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.0001, t + .2); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .22); }); } catch (e) {}
  }
  function bauen() {
    const st = document.createElement('style');
    st.textContent = '#afk{position:fixed;left:50%;bottom:1.2em;transform:translateX(-50%);z-index:60;box-sizing:border-box;width:min(34em,94vw);padding:.9em 1.1em;font:clamp(14px,1.7vmin,24px)/1.4 system-ui,"Segoe UI",sans-serif;color:#eaf4f8;background:#0b151c;border:2px solid #ffb13b;border-radius:.4em;box-shadow:0 .5em 2em rgba(0,0,0,.7)}'
      + '#afk[hidden]{display:none}#afk b{display:block;font-size:1.25em;color:#ffb13b}#afk p{margin:.3em 0 .8em}#afk div{display:flex;gap:.6em;flex-wrap:wrap}#afk button{font:inherit;padding:.5em 1.1em;border:1px solid #ffb13b;border-radius:.25em;background:none;color:#ffb13b;cursor:pointer}#afk button.hp{background:#ffb13b;color:#1a0f00;font-weight:700}';
    document.head.appendChild(st);
    karte = document.createElement('div'); karte.id = 'afk'; karte.hidden = true; karte.setAttribute('role', 'alertdialog'); karte.setAttribute('aria-labelledby', 'afkT');
    document.body.appendChild(karte);
    karte.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a) A.host.act(b.dataset.a);
      A.neu();
    });
  }
  function zeigen() {
    if (!karte) bauen();
    const a = A.host.zuFuss() ? ['emote_wave', 'Einmal winken'] : ['v_invoke_ping', 'Einmal pingen'];
    karte.innerHTML = `<b id="afkT">${T('Noch da?')}</b><p>${Tf('Seit {0} Minuten hat SC Cockpit keine Eingabe von dir erkannt. Bewege dich kurz im Spiel, damit dich der Server nicht wegen Untätigkeit trennt.', c.min)}</p><div>`
      + (A.host.kann(a[0]) ? `<button type="button" class="hp" data-a="${a[0]}">${T(a[1])}</button>` : '') + `<button type="button">${T('Bin da')}</button></div>`;
    A.offen = true; karte.hidden = false; ton();
  }
  // Einmal je Sekunde von hier selbst. host liefert den Stand der jeweiligen Ansicht: {daten, zuFuss, kann, act}
  A.takt = () => {
    const f = c.an && A.host && A.host.daten();
    if (!f) { sig = null; A.neu(); return; } // ausgeschaltet, kein Spiel oder nicht im Universum
    const s = A.spur(f);
    if (s !== sig) { sig = s; A.neu(); return; }
    if (!A.offen && Date.now() - A.seit >= grenze(c.min) * 60000) zeigen();
  };
  A.start = host => { A.host = host; A.neu(); setInterval(A.takt, 1000); };
  return A;
})();
