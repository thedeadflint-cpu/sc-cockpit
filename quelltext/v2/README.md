# Version 2: Typ 79

Deutsch: [`LIESMICH.md`](LIESMICH.md). The German file is the detailed reference (how a frame is produced,
performance, rules, sounds). This is a shorter English overview.

Typ-79-C is the second generation of the interface. The device runs in the same program as Classic and Leitstand
(version 1) but is built separately: its own page, its own modules, its own graphics engine on three.js (WebGL 2).
The two generations only share what the program serves and the common part of the page: profile, language, data
stream, trading, inventory, Discord, AFK reminder, updates (`ui/gemeinsam.js` and the modules next to it).

Typ-79-C (address `/typ79c`) is a flat screen in a narrow metal frame with nine windows, turquoise by default (twelve
colour schemes). It is operated on the screen and comes in two arrangements: landscape, and portrait for a rotated
monitor (9:16). It is drawn for a large screen from Full HD upwards. Content: twelve tabs (Auto, Flight, Combat,
Turret, Scan, Mining, Salvage, Refuel, Quantum, On foot, Trading, Inventory), together 15 sheets plus one on demand
for ships with a jamming device or EMP. With the test feature “Reduced combat view” (since 5.17.0, on by default
since 5.19.0) Combat and Turret get the sheet “Overview” in front (`BLATT_GEFECHT` in `blatt/blaetter.js`, drawn by
`GRAFIK.gefecht`; rule `GEFECHT` in `ui/gemeinsam.js`, see `DEVELOPMENT.md`). In Turret its two lower fields show the
journey instead of decoys and noise (“Arrival in” with the destination, “Distance left” with the state of the drive);
a large value is never shortened there, the type gets smaller instead.
Since 5.20.0 the pre-flight check (on by default) is the first page in front of the ship data while the ship is on the
ground, on the sheets that carry that panel (`listeSchiff` and `zeilenVorflug` in `blatt/blaetter.js`; rule `VORFLUG`
in `ui/gemeinsam.js`, see `DEVELOPMENT.md`). Its line “Save reference” is the only line of the panel that can be
tapped; it sends nothing to the game and is locked by “Lock controls”.

Typ-79-A and Typ-79-B, the two other devices of the series, were removed in 5.10 and 5.9.1.

## Files

| File | Task |
|---|---|
| `typ79.html`, `typ79.css` | the page. `build.py` inserts the common part, as for the other views |
| `haupt.js` | start-up: determine the device, start the engine, load fonts and tables, wire things up, keyboard |
| `kern/engine.js` | scene, camera, the precomputed picture of the housing, post-processing, quality levels, pointer |
| `kern/roehre.js`, `kern/shader.js` | the screen: the drawing (canvas) becomes a texture, only changed areas are uploaded |
| `kern/spur.js` | a drawing surface that records instead of painting; the device uses it to detect which window changed |
| `kern/zeichner.js` | drawing helpers: text, boxes, teletype, heart line, translation (`U`, `G`) |
| `kern/bauteile.js`, `kern/draht.js` | the housing as 3D bodies; vector graphics for the screen (ship outline, star field, quantum streaks, in the jump tunnel spinning) |
| `daten/modell.js`, `daten/demo.js` | turns a data packet of the game into the values `W` the device reads; demo packets without the game |
| `blatt/blaetter.js`, `blatt/grafik.js` | content of every tab and the graphics of the sheets |
| `regie.js` | keeps the display state `V` current and runs the sequences: switching on, teletype, warnings, death, sending |
| `kulisse.js`, `farben.js`, `ton.js` | invented system lines for the teletype, the colour schemes, the sounds (off by default) |
| `typ/basis.js`, `typ/c.js` | base of the device and the device Typ-79-C itself |
| `optionen.js` | registers Typ-79-C with the shared options menu (`OPT` in `ui/optionen.js`) |

three.js is included unchanged in `bridge/assets/v2/lib` (MIT, see `lizenzen/three.js-MIT.txt`), the fonts in
`bridge/assets/ui/f` (SIL OFL, `lizenzen/Schriften-Typ79-OFL.txt`). Nothing is loaded from the internet.

## Building and serving

There is no bundler. The browser loads the modules one by one (ES modules), three.js included.

- `python3 quelltext/ui/build.py` copies all `*.js` files from this folder to `bridge/assets/v2` and writes
  `bridge/assets/ui/typ79.html`. Both are checked in. The script aborts if a module loads anything other than a
  neighbour by relative path, if a file name does not fit (only lower-case letters, digits, dot, hyphen and
  underscore), or if the two files of three.js are not the expected ones (SHA-256).
- The program serves the page under `/typ79c` and the modules under `/v2/<version>/<path>.js` (`web.go`). The version
  number in the path makes sure that nobody gets old modules from the cache after an update.
- The page needs the program. It cannot be opened from a file, because browsers load modules only from a server.
- A new version of three.js: replace the two files and `LICENSE` in `bridge/assets/v2/lib`, update the checksums in
  `build.py` and in `lib/LIESMICH.md`, compare the licence text in `lizenzen/`, then look at the device, landscape and
  portrait.

## Rules in brief

- No view sends a command to the game on its own: one action per tap, dangerous things only with holding.
- The device shows what the game reports. The invented system lines of the teletype are marked by their own
  identifiers and matt colour, never sound like a fault, a pilot, a contract, a place or a connection, and can be
  switched off.
- Texts are German in the source code and are translated while drawing (`U`, `G`); the entries are in
  `ui/i18n/en_typ79.json`, see `ui/i18n/README.md`.
- Everything that blinks does so at most once per second, and the flicker on death dips at most twice per second.
  The limit protects photosensitive people.
- No state depends on colour alone. In the reduced combat view every conspicuous field and shield side carries a
  marker, because during a missile warning the whole screen is red. For the same reason every line of the pre-flight
  check starts with a sign: “+” fine, “!” yellow, “X” red, “?” unrated.
- No all-clear without data. If the game has been silent for more than ten seconds (`datenAlt()` in
  `daten/modell.js`), the missile warner and the warning-light line say “No data” instead of “No threat” and “No
  warning light on”.
- The flight recorder (since 5.21.0, `ui/flugschreiber.js`, see `DEVELOPMENT.md`) is fed by the director per real
  packet and per game event. Its button is the first of the four fields in the window “Account and network”
  (`knopf-flug`); it only displays and therefore also works with the lock on. Its window is a `dialog` of the page
  above the picture, styled in `typ79.css`.

The complete rules, the way a frame is produced (painting in pieces, uploading only changed areas, skipping frames
that would be identical) and the measured performance are in the German guide.

## Testing

Almost everything is in `pruefwerkzeug/typ79` and runs with Node and Playwright against the running program, for
example `sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc`. Call with `NODE_PATH=$(npm root -g)`. The tools
are listed in `pruefwerkzeug/README.md`. In addition `bridge/typ79_test.go` tests addresses, the serving of the
modules including their imports, fonts, preview pictures and the profile.

For test scripts the page exposes `window.TYP79` (`engine`, `regie`, `W`, `DEMO`, `bereit`). `window.FILM` stops the
clock: `engine.einzelbild(t)` draws exactly one frame at time `t`. Under `window.PROBE` the change of the hull in the
reduced combat view is fixed, to zero or to `PROBE.gang` (percentage points), because it depends on the real clock.
Likewise the flight recorder does not appear by itself after a death under `window.PROBE`, so that pictures stay
repeatable; `PROBE.flug = true` allows it.
The demo never stands on the ground: a test tool sets `TYP79.DEMO.D.gelandet = true` and `D.raum = false` for the
pre-flight check.

## What version 2 does not have

- the card “Landed. Service?” and the free arrangement of windows,
- operation for screen readers: the picture is a drawing, the keyboard only knows tabs, sheets and options,
- an arrangement for phones and small tablets: the page shows a pointer to Classic and Leitstand there,
- the four single door commands (open, close, lock, unlock): there are the toggles “Doors” and “Locks” with their
  state.

Version 2 is tested in the test browser with the sample data of the demo and without a graphics card. Not tested:
commands to the real game (the path through `/api/aktion` is the same as in version 1), performance on real graphics
cards, and Windows.
