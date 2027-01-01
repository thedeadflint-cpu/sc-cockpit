# Developing SC Cockpit

Deutsch: [`ENTWICKLUNG.md`](ENTWICKLUNG.md). The German file is the reference; this is its translation. Names in the
source code, file names, switches and the workflows under Actions are German and are quoted here as they are.

| Folder | Content |
|---|---|
| `quelltext/bridge` | the program (Go), for Windows and Linux |
| `quelltext/ui` | version 1 of the interface (Classic, Leitstand) and the selection at start, dictionary `i18n`, build script `build.py` |
| `quelltext/v2` | version 2 of the interface: the device Typ-79-C on its own graphics engine, see `quelltext/v2/README.md` |
| `quelltext/werkzeug` | tools: generate game data, find missing translations |
| `pruefwerkzeug` | rebuilt game and test scripts, see `pruefwerkzeug/README.md` |
| `lizenzen`, guides, `CHANGELOG.md` | belong in the finished package (`paket.sh`) |
| `bilder`, `SECURITY.md` | for GitHub only: pictures at the start of the guides and in the text of every version, picture for the link preview, security notes and how to report. Not in the package |

## Making changes

1. After changes in `quelltext/ui` or `quelltext/v2`, always run `python3 quelltext/ui/build.py`. The five generated
   pages in `quelltext/bridge/assets/ui` and the modules in `quelltext/bridge/assets/v2` are checked in; on a conflict
   there, simply rebuild.
2. In `quelltext/bridge`: `go vet ./... && go test ./...` (Go 1.26 or newer)
3. New German texts need an entry in `quelltext/ui/i18n`. Two traps: an entry with `{0#}` (numbers only) is found by
   `T` on the fully assembled text, `Tf` on the template with `{0}` does not find it. And translate texts written in
   CAPITALS first, then capitalise: `T(text).toUpperCase()`.
4. After changes to the data stream, to trading or to a view: `python3 pruefwerkzeug/stabil/stabil.py`. It checks on
   Classic and Leitstand what has applied to long sessions since 5.4, see `pruefwerkzeug/stabil/README.md`. It does
   not know Typ-79-C yet; for that there is `pruefwerkzeug/typ79`. After changes to the missile warning, the
   “Weapons” window or the connection notice also run `python3 pruefwerkzeug/stabil/warnung.py` (all three views,
   German and English). After changes to the update notice, the header of a view or the button “Save measurement log”
   run `python3 pruefwerkzeug/stabil/update.py`.
5. After changes to `herkunft.go`, `herkunft_laden.go`, to `version.yml` or to the environment `freigabe`: read “The
   program checks the provenance attestation” first. It says what locks every program from 5.16.0 on out of updates.
6. After changes to the trade routes, their filters or the windows of the trading tab, also run
   `python3 pruefwerkzeug/handel/rundreise.py` (all three views, German and English, without game and without internet).

Patches against a package apply in the main folder with `git apply -p1`.

## German and English

Everything that users and visitors read exists in both languages (Basti on 29 December 2026: “mach gern immer alles
auf deutsch und englisch”). Whoever changes one version changes the other in the same commit.

| What | German | English |
|---|---|---|
| Guides | `LIESMICH.md`, `LIESMICH-LINUX.md` | `README.md`, `README-LINUX.md` |
| Developer notes | `ENTWICKLUNG.md` | `DEVELOPMENT.md` |
| Guides of the tools | `LIESMICH.md` in the folder | `README.md` next to it, shorter |
| Change list | `CHANGELOG.md`, per version the part `### Deutsch` | the same section, part `### English` |
| The project's own notices in `lizenzen` | at the top of the file | below, after the line “English” |
| Security notes | `SECURITY.md`, part “Deutsch” | the same file, part “English” |
| Pictures at the start of the guides | `bilder/*-de.webp` | `bilder/*-en.webp` |
| Interface | text in the source code | dictionary `quelltext/ui/i18n` |
| Texts of the program outside the pages | text in the source code | table `txEN` in `bridge/profile.go` |
| Notice under every version | `HINWEIS` in `werkzeug/version.py` and `.github/discord/melden.py` | in the same sentence |
| Pull requests | text | short English version below |

The German version is the more detailed one. These stay German: comments and names in the source code, commit
messages, the program's log, the names of files, fields and switches, and the workflows under Actions.

## The views

| View | Source | Page |
|---|---|---|
| Classic (`klassik`) | `ui/klassik/klassik.html` | `klassik.html` |
| Leitstand | `ui/klassik/klassik.html` and `ui/leitstand` | `leitstand.html` |
| Typ-79-C | `v2` | `typ79.html`, plus the modules in `bridge/assets/v2` |
| Selection at start | `ui/start/start.html` | `start.html` |
| Setup on the first start | `ui/einrichtung/einrichtung.html` | `einrichtung.html` |

### Version 2: Typ 79

- Since 5.9 there is, besides Classic and Leitstand (version 1), version 2 named Typ 79, since 5.10 as one device:
  Typ-79-C, landscape and portrait. It runs in the same program but is built separately: its own page, its own
  modules without a bundler, its own graphics engine on three.js (WebGL 2). Structure, rules, performance, test tools
  and what version 2 cannot do yet are described in `quelltext/v2/LIESMICH.md` (short English version: `README.md`
  there).
- Both versions share the common part of the page (`ui/gemeinsam.js`, `ui/umrisse.js`, trading, inventory, Discord).
  Rules that live there (`PLATZ`, `LEUCHTEN`, `GERAET`, `UHR`, `QWARN`, `ENTWARNUNG`, `REISE`, `RISS`, `FLUGSCHREIBER`) therefore also apply to Typ 79. A new
  rule of this kind belongs there as well and not in a single view.
- A new value, a new button or a new tab has to be entered separately in version 2 (`v2/daten/modell.js`,
  `v2/blatt/blaetter.js`). Nothing from the classic source appears there by itself.
- The selection at start shows three cards in one row, since 5.14.4 in the order Typ-79-C, Leitstand, Classic. The
  order is that of the cards in `ui/start/start.html`; keys 1 to 3 count accordingly, and the options list the views
  in the same order (`ANSICHTEN` in `ui/optionen.js`). Whoever changes it changes both places and `ANSICHTEN` in
  `pruefwerkzeug/typ79/start.cjs`. The default out of the box does not depend on the order: without an entry in the
  profile the classic view applies (`look` in `profile.go`, `vorgabe` in `start.html`).
- The program knows the views `klassik`, `leitstand` and `typ79c` (`profile.go`, `web.go`); a new view needs an entry
  there, in the selection and in the options of all views. If the texts wrap more often than expected and a few points of height are missing, `passe()` in `start.html`
  shows up to a quarter less of the pictures at the bottom. A window counts as portrait from 4:5: there the cards show
  the tall preview pictures, and on a phone the row becomes a list.
- The MFD view and Typ-79-B are gone since 5.9.1, Typ-79-A since 5.10.0. Their addresses `/mfd`, `/typ79b` and
  `/typ79a` redirect to the selection at start (`/start?weg=mfd`), and a profile that had chosen one of them is asked
  again at the next start, even with “Don’t ask again” (`ansicht` in `profile.go`). In both cases the selection names
  the reason (`FORT` in `start.html`). Settings of the MFD view stay unused in the profile (`mfd`). The entries in
  CAPITALS in `i18n/en.json` come from the MFD view and stay: Typ 79 falls back on them (`U` in
  `v2/kern/zeichner.js`).
- Whatever is on every screen in all views needs a fixed place in each. Since 5.10 this applies to temperature and
  breathable air where the figure is: in Classic in the header, on the right in the line below the ship name
  (`#envMini`, `renderEnvMini`), in the Leitstand in the title block at the bottom right (`#lsTemp`, `#lsLuft`), in
  Typ-79-C in the window “Environment”. The thresholds are the same everywhere as in the environment tile of Classic:
  yellow below −20 and above 40 °C and for air that is not breathable, no red, a dash without data. In Classic such
  an item must not take room from the ship name: next to the status mark and the clock it shortened the name on a
  monitor in portrait. When space is tight, the line to its left now shortens, and on a phone it gets a line of its
  own.

### Version 1: Classic and Leitstand

- The Leitstand is generated from the classic source. `build.py` sets `LOOK` to `"leitstand"` there, swaps the colours
  according to `ui/leitstand/farben.json` and appends `leitstand.css` and `leitstand.js`.
- Since 5.6 every tab in the Leitstand is a fixed sheet (`leitstand.js`, table `SEITEN`). A sheet has the main display
  on the left (header, tab bar, messages, system schematic) and rows of fields on the right. A field is either drawn
  (`riss`, `lage`, `polar`, `inst`, `quant`, `zust`, `konto`, `auf`, `schrift`) or a window of the classic view
  (`f:<id>`). Windows hang in a wrapper `.gw` that is scaled so that one rem of the window measures ten pixels of the
  sheet (`REM`, `passe`). The classic drawing routines fill them unchanged; they are listed in `MOUNTED`.
- A new window or a new tab of the classic view (`VIEWS`, `TPL_H`, `TPL_Q`) appears in the Leitstand by itself only on
  narrow devices (below 640 points it shows the windows one below the other). For the sheet you enter the window in
  `SEITEN` and check whether it fits its field (`leitstand55.py`, `pruefen_en.py`) and whether the tab bar still has
  room. Without an entry in `SEITEN` the tab shows the windows on wide devices too.
- The windows “Flight instruments”, “Shields and damage”, “Warning panel and power”, “Location and law” and
  “Contract” are on no sheet: their values and buttons are shown by header, messages, system schematic, instruments,
  status, account, contract and the row of buttons. The cards “Landed. Service?” and the countermeasure hint lie above
  the sheet (`KARTEN`).
- Rules of the sheet in `leitstand.css` do not apply inside the windows: general selectors such as `#ls button`
  therefore carry `:where(:not(.gw *))`. What a window needs differently on the sheet is under “Fenster als Felder des
  Blatts”.
- Missiles have belonged to Combat since 5.6. Classic and Leitstand show the window “Missiles” in the Combat view. The
  old parameter `?view=missile` leads to Combat.
- What concerns only one of the two hangs on `LOOK` or on the object `LS` in the classic source.
- Shared things belong in `ui/gemeinsam.js` (profiles, language, data stream, warning without power), so that Typ 79
  gets them too.
- Since 5.6.1 rules that all views share are there as well. `PLATZ.arbeit` says whether a seat is mining or salvage:
  the mode of the seat takes precedence over the role gunner, and a turret on a ship with `caps` “mining” counts as
  mining. `LEUCHTEN` returns the warning lights the way the views show them: advisories and faults of the thrusters
  count as unremarkable in NAV mode and in quantum travel, plus three seconds afterwards. `LEUCHTEN.neu` runs once per
  data packet, `LEUCHTEN.meld` returns the warning lights. Whoever reads the warning lights takes `LEUCHTEN.meld` and
  not `annunciators` directly. Another rule of this kind belongs there as well. The real game switches on the yellow
  weapons advisory even with weapons ready. It still stays as the game reports it: Basti decided that on 24 December
  2026.
- Since 5.22.0 `LEUCHTEN` knows the start-up (`anlauf()`): in the real game a light goes from “off” to red first and then
  to unremarkable when a system is switched on, for 4.9 to 6.7 seconds on the shield (five start-ups in the measurement
  log of 31 December 2026 and 1 January 2027). For that time `meld` and `bau` return “off”. Red counts after `ANLAUF` (15
  seconds), after a hit or hull loss in the last ten seconds, and always if “off” was not seen before. Yellow is untouched.
- Since 5.21.2 the light `radr` is called “Radar lock on us” and is not a state of the ship's own radar. The game's
  schema only says “Radar / sensors”. In favor of this reading are a session in which the light came on again and
  again while everything on the ship worked, and two other projects that arrived at it independently (ScMon, pull
  request 18, and Wingman AI, pull request 603). It is not confirmed with our own game: only a measurement log from a
  fight will show that. A radar that really is defective would currently also appear as “Radar lock on us”.
  `LEUCHTEN.meld` passes the light on unchanged for rows of lamps and messages, `LEUCHTEN.erfasst` says whether it is
  lit, and whoever asks for the state of the systems takes `LEUCHTEN.bau`: there `radr` only says whether the radar is
  off.
- A hidden page draws nothing and keeps the last packet (`STROM`). Since 5.21.2 `STROM` still hands every packet to
  `FLUG.verdeckt(f)`, so that the flight recorder has no gap, right in the event and without a timer: on a hidden page
  the browser slows timers down to once per second. Only after a pause of two seconds does it wait for a timer, so
  that the newest of the packets that piled up counts. The page also holds a shared lock all the time
  (`navigator.locks`, name `sc-cockpit-wach`): according to Microsoft, Edge does not put such pages to sleep; Chrome
  spares them only if the lock holds others up. Whether it works shows in `geschlafen_s` in the measurement log.
  Without a secure origin (home network without https) `navigator.locks` does not exist. When the page becomes visible,
  it draws the packet it kept. If the flight recorder already has it, `STROM` says so with `FLUG.kennt(f)` since 5.21.3,
  and `FLUG.neu` does not record it a second time. That packet can be of any age.
- Since 5.6.1 mining shows only buttons, because the game reports neither laser nor rock, charge or modules. No view
  reads the fields `laser` and `lasers` in `schiffe.json` any more. Stock values do not belong there again: they are
  wrong as soon as the player fits something else.
- Since 5.7 the ship views show the vehicle being flown from above. The game reports only the class name
  (`vehicle.state.className`); the shape comes from `ui/umrisse.json`. `build.py` checks the table and inserts it into
  `ui/umrisse.js` (building block `RISS`), which is part of all views. Whoever draws a vehicle asks
  `RISS.form(klasse)` and `RISS.zeichnung(form, cx, cy, lang, breit, kreis)`: without an entry `null` comes back, and
  each view draws its generic outline as before. These draw: `umriss`, `rissZeichne` and `lageZeichne` in
  `leitstand.js` (fields `riss` and `lage`), `defV4` and `renderDoors` in `klassik.html`, in version 2
  `v2/blatt/grafik.js` and `v2/kern/draht.js`.
- The table has one entry per ship series. The key is the beginning of the class name, in lower case and up to an
  underscore (`drak_cutlass` applies to `DRAK_Cutlass_Black`, not to `drak_cutlassx`); the longest match wins. A text
  as value refers to another key (`"orig_350r": "orig_300i"`), an empty text excludes a variant whose shape does not
  fit the series. The dimensions are in the header of `umrisse.js`: y from 0 (bow) to 1000 (stern), x from the centre
  line; `r` right half, `l` left half only for unequal halves, `t` detached parts, `d` and `m` lines. The drawing keeps
  its own proportions: length and width from `schiffe.json` are partly counted differently (folded wings, landing
  gear) and would only distort it.
- A new outline: one line in `umrisse.json`, then `python3 quelltext/werkzeug/umrisse.py` (counts, and reports keys
  that no vehicle of the ship data reaches), `python3 quelltext/werkzeug/umrisse.py blatt.svg` (all drawings on one
  sheet to look at) and `pruefwerkzeug/home/claude/testing/umriss57.py`. The drawings are original work done by eye.
  Images, renderings or models from the game or from third parties do not go into the repository, not even as a
  reference or an intermediate state, and nothing is traced by machine (`lizenzen/UMRISSE.txt`).
- Since 5.11 all views show the same figure as a hologram under “On foot”: a flat picture from the front, no 3D body,
  nothing rotates (Basti's requirement of 28 December 2026). The drawing is in `ui/figur.json` (lines, areas of the
  six body parts, reference points of the labels, a small greyscale image of the brightness). `build.py` checks the
  table and inserts it into `ui/figur.js` (building block `FIGUR`), which is part of all views. `FIGUR` knows no
  colour: each view passes in its colours and determines size and place. `FIGUR.bild` paints the figure once into an
  image of its own (rows, lines, glow), `FIGUR.sockel` the illuminated base, `FIGUR.band` lays the travelling band of
  light over it, `FIGUR.punkt(name)` gives the reference points of the labels. These paint: `holoBaue` and `holoMale`
  in `klassik.html` (area `#dollHolo`, the severely injured body part blinks in `#dollPuls`, the labels lie above as
  SVG), in version 2 `hologramm` and `koerper` in `v2/blatt/grafik.js`. The still image is only created anew when
  size, colour, injuries or armour change. In Classic and Leitstand something moves only at the level “Full” (the
  band of light), in Typ-79-C nothing with “Reduce motion”. The band of light computes and paints only the strip it is
  currently in, and `holoMale` resets only this strip at the next frame (in 4K without a graphics card 1.7 instead of
  9.8 ms per frame). The colour of an injury is a statement and stays pure: an injured body part gets no brightening
  from below (`rein` in `FIGUR.bild`), and `holoBaue` removes the light of the base behind it (`FIGUR.form`). Without
  that, a red injured leg looked pale pink at the bottom in Classic.
- Regenerating the figure: `quelltext/werkzeug/figur` (procedure and addresses in the `README.md` there). The body
  shape comes from the public-domain base body of MakeHuman (CC0 1.0), the combat suit is an original design. Only the
  drawing goes into the repository, not the base body (`lizenzen/FIGUR.txt`).
- `RISS.zonen` places the areas of the systems for “Shields and damage” into the outline. They are clipped at the
  contour, so they follow the stretch on which the hull covers the centre line, and two of them (radar, weapons) the
  area that remains after clipping. `umriss57.py` measures this for every drawing.
- Damage on the ship picture (since 5.14.0): the rule exists once in `ui/gemeinsam.js` (`SCHADEN`) and applies to all
  three views. Each calls `SCHADEN.neu(fahrzeug, demo)` once per data packet, right after `LEUCHTEN.neu`, and draws
  what `SCHADEN.bild(stufe)` returns: the seven systems with level, “off” and “blinking” (from `LEUCHTEN.meld` and
  `power`), the hull, and at the level `voll` the lost share per side with its level. `kenn` changes exactly when a
  redraw is needed. For the hull the game reports only `health` for the whole ship. The side is therefore an estimate
  from the shield faces, and each view writes “Hit side estimated” next to it as long as a side is hatched. How the
  estimate works is described in the header of the building block; the thresholds are constants there (`SPANNE`,
  `WARTE`, `FALL`, `LEER`, `HINWEIS`, `ROT`). Reported things are filled, estimated things are hatched: this
  separation also applies to any further view. The sides are kept in the browser's session storage (`sccSchaden`, per
  class, nothing in the profile, nothing from the demo). `RISS.seiten(Z, n)` gives the wedges for four or two faces of
  a drawing, `RISS.keile` the same for a rectangle (generic outline of Classic). Clipping happens at the contour. The
  option is called `schaden` in all profiles (`aus`, `anlagen`, `voll`; without an entry `voll`). The demo shows a
  sequence under “Hit from the side” (Classic and Leitstand: `demoZeige('treffer')` jumps to the hit scene of the
  demo; Typ-79-C: `DEMO.treffer`, for test pictures `DEMO.trefferFest`). The rule is tested without a browser with
  `pruefwerkzeug/schaden/schaden.cjs`, the path from the game to the picture with `schaden/ansichten.py`.
- Reduced combat view (since 5.17.0, a test feature; on by default since 5.19.0): the switch, the warning thresholds
  and the change of the hull exist once in `ui/gemeinsam.js` (`GEFECHT`) and apply to all three views. The profile
  holds `gefecht = {an: 0|1, s: {id: [yellow, red]}}`; if a limit is missing or makes no sense, the default from
  `GEFECHT.SCHWELLEN` applies. The view is on as long as the profile does not explicitly hold `an: 0`
  (`GEFECHT.an()`). Only the switch in the options writes that: a profile without an entry shows the reduced version,
  and whoever used the switch in 5.17 or 5.18 keeps their choice. Test tools that mean the familiar version of Combat
  or Turret therefore switch it off explicitly (`Stand(profil=GEWOHNT)` in `pruefwerkzeug/stabil/aufbau.py`, in the
  page `GEFECHT.schalte(false)`) and restore the factory state at the end by deleting the entry. Each view calls
  `GEFECHT.neu(fahrzeug)` once per data packet and, when drawing, asks `GEFECHT.stufe(id, value)` (0 inconspicuous, 1
  yellow, 2 red; what is compared is the rounded number shown on the screen) and `GEFECHT.rumpfGang()` (percentage
  points over the last ten seconds). The thresholds only colour the reduced view; all other windows keep their fixed
  limits. No threshold colours “Weapons ready”: what `readyToFire` reports with heat or an empty capacitor has not
  been observed in the real game. No state depends on colour alone: a conspicuous field gets a marker that blinks at
  most once a second when red, in Typ-79-C every shield side does too (during a missile warning the whole screen is
  red there). Where the views show it: Classic has templates of its own for Combat and Turret (`TPL_H` and `TPL_Q`,
  `combatG` and `turretG`; `vk(view)` gives the key under which selection and arrangement are also stored in the
  profile), the window `gef` (“Combat values”, `renderGef`) and the large version of “Shields and damage”
  (`#def.gross`, set by `gefOrt()` as long as the window is large enough for it; then the messages also appear in its
  free corner). The Leitstand shows the sheet `GEF` instead of the sheets Combat and Turret (`blattVon`, fields
  `rklage`, `rkwerte`, `rkboost`). Typ-79-C has the sheet `gefecht` (“Overview”, in Turret `gefechtTurm`) before the
  familiar one, drawn by `GRAFIK.gefecht`; in Turret the two lower fields have shown the journey instead of decoys and
  noise since 5.19.0 (“Arrival in” with the destination, “Distance left” with the state of the drive, without
  thresholds; Classic and Leitstand tell the two apart by the tab in `renderGef` and `rkZeige`, Typ-79-C by the sheet
  `gefechtTurm`). A large value is never shortened there but set smaller; while it is shown, the window “Ship” holds
  the small missile warner (`tausch()` in `typ/c.js`), and the large banner lies over the sheet's header line
  (`GEFECHT_KOPF`). If the game is silent for more than ten seconds (`LEUCHTEN.alt()`, since 5.15.2), no display gives
  an all-clear: where “No threat” or “No warning light on” would otherwise stand, it says “No data” (Classic and
  Leitstand in `renderThreat` and `renderGef`, Typ-79-C through `datenAlt()` in `daten/modell.js`, also in the missile
  warner of the familiar sheet). The options (`ui/optionen.js`, section “Test features”) set the switch and the
  thresholds themselves and then call the view's `gefecht.neu('an')` or `gefecht.neu('schwelle')`. The English texts
  are in `ui/i18n/en_gefecht.json`. In the test tools (`window.PROBE`) `rumpfGang()` is fixed, to `PROBE.gang` or to
  zero, so that every picture stays repeatable. The rule is tested without a browser with
  `pruefwerkzeug/gefecht/gefecht.cjs`, the path from the game to the picture with `gefecht/ansichten.py`. A further
  test feature gets its switch in the same section.
- Pre-flight check (since 5.20.0, on by default): the rule is in one place, `ui/gemeinsam.js` (`VORFLUG`), and
  applies to all three views. It only displays. The profile holds `vorflug = {an: 0|1, ab: 0|1, z: {id: 0}, s: {id:
  [yellow, red]}, soll: {key: {t, name, w, d, n}}}`, and of that only what the player changed. Reading never writes to
  the profile; otherwise two devices would reload each other. `VORFLUG.pruefe(packet, stockData)` has no memory and
  returns `{zeilen: [{k, n, w, s}], zahl, offen, rot, soll, sollTag, kann, gleich}`: id, name and value in German
  (the view translates when it shows them), level 0 in order, 1 yellow, 2 red, -1 unrated. The key of a reference is
  the ship's class in lower case and the seat (`anvl_hornet_f7a_mk2|PILOT`, `|GUNNER`, `|CREW`). The reference holds
  the weapons as a sorted list `[class, count]`; the serial number at the end of the reported name
  (`BEHR_LaserCannon_S4_834300373301`) is dropped because it changes from ship to ship. A saved reference of zero
  decoys or noise does not count as a reference; the stock supply applies then (`cm` in `schiffe.json`). Every view
  calls `VORFLUG.neu(packet, stockData)` once per data packet. At the moment of takeoff it answers with the red lines
  of the last state on the ground: in the pilot seat only, after five seconds of standing, at most once a minute and
  not after ten seconds without data. Where the views show the check: Classic paints it in `renderChk` into the
  window `chk` (rows `.ck.vf` with the classes `ok`, `warn`, `bad` and `nv`). When the window has three columns,
  “Systems” and “Warning lights” get two each and the doors move behind the systems: that way ten lines fit into four
  rows and no value is cut off. `chkKnopf` sets the button “Save reference”, `renderChips` the field `cVf` in the
  flight instruments; a tap on it shows and hides the window. The Leitstand shows the same window as the field
  `f:chk` on the “Flight” sheet and, while the ship is on the ground, on the “Leitstand” sheet in place of the
  “Quantum” field (`BODEN` and `boden()` in `leitstand.js`; `decideView` in `klassik.html` switches as soon as
  “landed” has held for one second). Typ-79-C puts it as the first page before the ship data (`listeSchiff` and
  `zeilenVorflug` in `v2/blatt/blaetter.js`, rows with `marke`; the row “Save reference” carries `klick`); the notice
  on takeoff comes from `regie.js` as a banner and on the teletype. The options (`ui/optionen.js`, section
  “Pre-flight check”) set everything themselves and then call the view's `vorflug.neu(what)`. Their number fields are
  called `optZ_vf_<id>_gelb` and `_rot` so that they do not collide with those of the reduced combat view: the menu
  builds all sections at once. No state depends on color alone: filled diamond, empty diamond, cross and dash, in
  Typ-79-C “+”, “!”, “X” and “?”. The English texts are in `ui/i18n/en_vorflug.json`. In a line's value “kein Soll”
  is the short “no ref.” there, because the narrow fields cut off the long form. `VORFLUG.namen` shortens lists to 32
  characters at most (`BREIT`): as many names as fit, the rest as a number; the whole list is in `voll`. The rule is
  tested without a browser with `pruefwerkzeug/vorflug/vorflug.cjs`, the path from the game to the picture with
  `vorflug/ansichten.py`.
- Flight recorder (since 5.21.0): `ui/flugschreiber.js`, in the shared part of all three views (`build.py` appends
  the file to the bundle with trading, inventory and options). Two building blocks: `FLUGSCHREIBER` is the rule
  without a window and without the profile (one reading per second in the order of `FELDER`, events as
  `{t, k, a, p}`, the recording up to the death, the session storage `sccFlug`), `FLUG` is the window above the view
  (`dialog#flug`), the appearing after a death and the saving. The rules for events are in `pruefe()` and described in
  the head of the file: the first packet and the first after a gap only note the state, of the warning lights only
  red faults count, anything that can flutter has a lock time, and what comes in bursts grows into one line. The text
  of an event is only built when it is shown (`TEXT`), in the language of the view.
  - Switching the ship on or off is no event of its systems (since 5.21.1, after recordings from the real game). A
    fault waits in `z.rot` until it has stood for `STEHT` (five seconds) and then enters the list with the time it
    began; `melde()` therefore inserts sorted by time. If a hit or hull loss is at most `SCHLAG` (ten seconds) ago, it
    is listed at once. Hydrogen only counts while `laeuft()` holds and it stays low for `TIEF` (three seconds).
    Weapons that are not ready do not count in NAV mode (since 5.22.0). `cmVoll` rests until `z.cmBis` (`SETZT`, five seconds after boarding).
  - No all-clear without data, as in the views themselves (`LEUCHTEN.alt`, `datenAlt()`): `FLUGSCHREIBER.still(jetzt)`
    says for how long the game has been silent (menu and loading screen do not count as data). Above `STILLE` (ten
    seconds, the same limit as `LEUCHTEN.STILL`) the window shows the band “No data” (`.f-m.f-alt`) instead of the
    warning band “Missile incoming”, and the subtitle says since when. With the recording up to the death, the
    subtitle belongs to the death: there the band names the duration itself (“No data for 12 s”), so that nobody
    takes “No data” to refer to the recording.
  - Next to the curves stands the last reading, with the recording up to the death however `tod.w`: the state from the
    last data packet before the death in the form of a reading (`todwerte()`). The last reading can be a second old
    and would then contradict the list, which already names the last hit. If the ship data ended within the ten
    seconds before the death, the last values of that ship apply, which the recording also names. `w[0]` is the time
    of that state. It does not go into the curves, they keep one reading per second.
  - The browser reports the closing of the window (`close`) late. If the window is reopened in the same instant (the
    timer after the death scene meets the tap on “Close”), the event only arrives afterwards: the clean-up in this
    event therefore checks `dlg.open` first and leaves a window alone that is already open again. Whoever adds
    something there keeps to this.
  - A view connects like this: per data packet `FLUG.neu(f, demo)` after `LEUCHTEN.neu` and `QWARN.neu`, per game
    event `FLUG.ereignis(art, demo)` (live only, not for replayed ones), its button calls `FLUG.um()`, and once
    `FLUG.start({verzug, knopf, selbst})`: `verzug()` gives the length of its death scene in milliseconds,
    `knopf(wartet)` sets the mark on the button. In every view the button is the first one next to lock and options
    (Classic `#recBtn`, Leitstand `#lsRec`, Typ-79-C the area `knopf-flug` in the window “Account and network”). It
    only displays and therefore also works with the lock on. In Classic it shows only its icon in the layouts
    `L-mquer` and `L-hoch` (`#recBtn span` is hidden there): there the header shares its width with the ship name and
    the line below it, and with its label the button took that line's room (measured against 5.15.1 in 33 window
    sizes).
  - What the flight recorder never does: send anything to the game, write anything to the network or the profile
    (which only holds `flugschreiber.dauer` and `flugschreiber.tod`), put demo data into the session storage, write
    the character's name into a saved file, read a saved file back in. The last one is deliberate: another player's
    file would show someone else's telemetry, and CIG's terms only allow displaying a player's own data
    (`lizenzen/Telemetrie-SDK-LICENSE-CIG.txt`, sections 4 and 5). The session storage is read strictly (`lade`):
    anything that does not have exactly the expected shape stays out. Names from the game (ship, place, destination)
    always pass through `esc`, in the window and in the report.
  - Appearance: `flugschreiber.js` brings the skeleton and the measures, colors and font come from the view's
    stylesheet through `--f-bg`, `--f-fg`, `--f-ak`, `--f-dm`, `--f-ln`, `--f-rt` and `--f-ge` (`body #flug{…}` in
    `klassik.html`, `leitstand.css`, `typ79.css`). The window's classes start with `f-`, because the views have short
    classes of their own without a prefix. A color that Classic newly introduces for the window needs an entry in
    `leitstand/farben.json`, otherwise `build.py` warns.
  - The small flight recorder of Classic (window `rec`) and Leitstand (field `f:rec`) reads its four curves from
    `FLUGSCHREIBER.reihe(feld, 120)`. `QWARN.abZahl` counts every detected abort, even with the warning switched off:
    the flight recorder turns it into “Quantum travel aborted”.
  - Test stands: in the test tools of Typ-79-C (`window.PROBE`) the window does not appear by itself after a death,
    so that every picture stays repeatable (`selbst` in `v2/haupt.js`, `PROBE.flug = true` allows it). A test tool for
    Classic or Leitstand that stages a death and then carries on sets `FLUG.c.tod = false` first. The rule is tested
    without a browser with `pruefwerkzeug/flugschreiber/flugschreiber.cjs`, the path from the game to the window with
    `pruefwerkzeug/flugschreiber/fenster.py`.
- Since 5.8, ships with a quantum jamming device (snare, dampener) or EMP have a display of their own. Which ships
  those are and what their stock devices do is in `schiffe.json` (fields `qig` and `emp`). `werkzeug/daten_bauen.py`
  reads both from the game data; with `--geraete` it only enters these two fields into the existing table and leaves
  everything else alone. Stock values are acceptable here, unlike for mining: the mounts are fixed. Only the two EMPs
  of the Sabre Raven can be refitted (`fest: false`); the display says so. The game reports nothing for these devices
  and does not let them be switched: no telemetry field, no triggerable action.
- The logic is in `ui/gemeinsam.js` and applies to all views. `GERAET.von(schiff)` returns the devices of the occupied
  ship or `null`, plus names, stock values (`werte`), the ranges for the drawing, what the game reports around them
  (`live`: flight mode, quantum drive, weapon power, armistice zone) and the list “Before triggering” (`vorher`).
  `UHR` is the project's own timer per device: the player taps when they charge, trigger or switch off in the game,
  and the timer counts down the stock charge time, discharge and cooldown. It sends nothing to the game and writes
  nothing into the profile; its state is in `sessionStorage` and applies to this ship and this browser session. What
  the game does not report is shown as “Check manually” and is not guessed.
- `QWARN` (also `gemeinsam.js`) detects two things about your own quantum drive for which the game has no signal.
  Abort: the state leaves `TRAVELING` although at least five seconds and 50 km were still open after the last report.
  The cause cannot be told apart (snare, obstacle, your own abort in the game), so the banner says “Quantum travel
  aborted” with the addition “Possible interdiction”. NAV stuck: the flight mode is NAV, the drive is on and free, but
  `masterMode.spooled` does not become true for clearly longer than the drive needs to spool (`qspool` from the ship
  data); or the player chose NAV from here and the mode does not change. That a dampener holds the mode like this is
  an assumption and not verified against the real game. Each view calls `QWARN.neu` once per real data packet (not for
  extrapolated ones), reports its own buttons with `QWARN.gesendet` and `QWARN.wirkte` (an abort shortly after one of
  your own buttons stays without a warning) and shows only what `QWARN` returns. Both warnings have a switch in the
  section “Notices” in all views and are on by default. The sound for the banner (`ALARMTON.sprung`) follows the
  switch for the warning sounds.
- `ENTWARNUNG` (also `gemeinsam.js`, since 5.22.0) decides when a reported fault is over. Every view calls
  `ENTWARNUNG.neu(vs)` once per data packet after `LEUCHTEN.neu`, and `ENTWARNUNG.melde(k)` when it has actually reported
  a red fault. The answer names the systems that are clear now. Waiting times and exceptions are described at the module.
  Typ-79-C then lifts its 20-second lock for that system, so that a relapse is reported at once and an outdated
  all-clear never stays. Switch `behoben` in all views, on by default.
- `REISE` (also `gemeinsam.js`, since 5.23.0) recognizes travel between star systems. The change is read from the first
  entry of `actor.state.location.hierarchy`, which has to stand for one second. Death up to two minutes before, the main
  menu and gaps of more than 30 seconds report none. The game has no signal for the jump tunnel (`quantumTravel` stays
  IDLE): it is recognized by more than 150 g, a frozen speed and falling `quantumFuel`; if the jolt was not seen, only by
  the latter two. If the beginning of the standstill was not seen either, there is no remaining time (`genau: false`). The numbers (204 g, about 92 s, 0.28 % fuel per
  second, thrown out after 31 s) come from measurements by other projects and are not verified in our own game.
  Every view calls `REISE.neu(f)` once per data packet, before `QWARN.neu` and before anything that reads g-load or the
  drive. The answer is `null` or an event (`ein` entry, `an` arrival, `ab` failed); `REISE.text(e)` returns finished
  sentences. While the tunnel lasts it is in `REISE.tunnel`. G values pass through `REISE.g()` and `REISE.spitze()`.
  Switch `reise` in all views, on by default; it only concerns the notice. The spin: in `v2/kern/draht.js`
  (`Sprungsterne`, `wirbel` and `dreh`), in Classic `sternWirbel`. Showcase: `REISE.demo(f, s)` turns demo packets into
  the flight from Nyx to Pyro.
- Where the display is. Classic: window `idev` in Combat. In the templates it has a `"g"` instead of the 0 (window
  only on device ships, initially on there) and the missiles have an `"ng"` (initially on, initially off only on
  device ships); `isVis` and `visWahl` evaluate that, and the player's own choice takes precedence. Leitstand: tab
  `inter` behind Combat (`SEITEN.inter` with the fields `geraet`, `ringe`, `uhr`, `check`). `LS.leiste` shows it only
  while you sit in such a ship and names it after the device (“Interdiction” or “EMP”). “Auto” never switches there,
  because the game reports no mode for it; a stored choice counts as “Auto” without a device (`modus()`) and is not
  overwritten. In the system schematic the outlet Q9 (`res`) carries the device with the state of the project's own
  timer; on other ships it stays a reserve.
- To look at it without the game, the demo of Classic and Leitstand knows `?schiff=<class name>` (for example
  `rsi_mantis`), `?abbruch` (the jump ends early) and `?navsperre` (NAV does not become ready). The Leitstand opens
  the tab with `?view=inter`. This is tested with `pruefwerkzeug/home/claude/testing/geraete58.py`.
- Since 5.13.0 the options are one shared menu for all three views: the building block `OPT` in `ui/optionen.js` (bar
  at the right edge, jump bar, sections in a fixed order: Profile, Language, View, Windows, Arrangement, Automatic
  switching, Appearance, Animations, Controls, Notices, Pre-flight check, Flight recorder, Test features, Connection
  and demo, Program, Discord, Updates, Info). Each
  view registers with `OPT.start` and supplies only what it has itself and how its values are read and set: Classic
  and Leitstand in `ui/klassik/klassik.html` (`optEigen`), Typ-79-C in `v2/optionen.js` (Windows, Arrangement and
  Automatic switching are missing there). A switch that all should have goes into `ui/optionen.js`, its English texts
  into `ui/i18n/en_optionen.json`. What “Set to economical” sets is stated by each view itself (`sparsam`). The rules
  for the countermeasure hint and for “Landed. Service?” exist once in `ui/gemeinsam.js` (`ABWEHR`, `WARTUNG`) and
  apply to all three. Nothing rates hydrogen straight from the packet, but through `WARTUNG.h2(vs, ins)` (since
  5.21.1): `undefined` while the ship is off or a low value has not yet stood for three seconds.
- The preview pictures of the selection (`bridge/assets/ui/v`) show the demo of each view. When the look of a view or
  the version number changes, `pruefwerkzeug/home/claude/testing/vorschau.py` regenerates them, the two of Typ-79-C
  (landscape and portrait) `pruefwerkzeug/typ79/vorschau.py`.
- The pictures at the start of `LIESMICH.md` and `README.md` are in the folder `bilder`, one per view in German and
  one in English. `pruefwerkzeug/anleitungsbilder.cjs` generates all six from the demo; it aborts if the name of the
  demo pilot would be visible in a picture. Regenerate them when the look of a view changes visibly. The version
  number in the pictures may lag behind: every new set adds about one megabyte to the history. The folder does not
  belong in the package, the pictures are seen on GitHub. The start of both guides stays short: what it is,
  pictures, download, the three views, the notices, then the quick start right away.
- The same six pictures appear in two more places, always in the order of the selection at start (Typ-79-C,
  Leitstand, Classic). In the text of every version on GitHub, `version.py --notizen` puts them side by side in small
  size under `### Deutsch` and under `### English`; the addresses point to the tag of the version. From the three
  English ones, `.github/discord/bild.py` composes a picture with the lettering “SC COCKPIT”, using a headless Chrome
  and no network (English, because a picture can only have one language). It serves twice. For the message in
  Discord, `melden.py` generates it anew for every version, with the version number after the lettering; that file
  is not checked in, and `pruefen.yml` tries on every push whether generating works. Without the version number it is
  `bilder/link-vorschau.png`, the link preview of the repository: `python3 .github/discord/bild.py --link` writes the
  file, GitHub accepts it by hand only (Settings, General, “Social preview”, Edit, “Upload an image”). Discord, Reddit
  and others show it when someone shares the address of the repository; Discord remembers a preview for about half
  an hour. When the pictures of the views change, run `--link` again and upload again.
- The fixed addresses `/klassik`, `/leitstand` and `/typ79c` store their view in the profile via `PROF.merkeAnsicht`,
  and only when the page was opened, not when it reloads. If a page wrote into the profile on every load, two devices
  of the same profile with different views would reload each other endlessly (`pruefwerkzeug/stabil/stabil.py`, part
  `geraete`). The same applies to everything else that a page writes into the profile on its own when loading.
- No view sends a command to the game on its own: one action per tap, dangerous things only with holding.
- Operating tests: `pruefwerkzeug/tmp/t52/leitstand55.py` (Leitstand), plus the older ones for Classic. The selection
  at start and switching between all three views is tested by `pruefwerkzeug/typ79/start.cjs`, the device Typ-79-C by
  `pruefwerkzeug/typ79/bedienung.cjs`. Which ones exist, what they need and which older scripts still contain steps
  for the removed MFD view is in `pruefwerkzeug/LIESMICH.md` (short English version: `README.md` there).

### Game.log: only your own player

The `Game.log` can contain lines about other players. The program keeps, shows and writes nothing of that (telemetry
licence, section 4: no data of other players). For equipment this means since 5.14.3 (`bridge/gamelog.go`): `handle`
skips every equipment line that does not carry your own name. The name comes from telemetry (`hub.playerName`). As
long as it is missing, the program keeps no equipment at all and only notes that lines are open. As soon as the name
is known or changes, `nachlesen` goes through the already read lines of the open file once more, for equipment and
injuries only; trading and inventory do not read along. `Report` (“Save diagnostics”) likewise lists only your own
lines and, without a running game, takes the name from the login line of the file. Whoever evaluates a further kind of
line follows the same rule. Tests: `TestFremdeAusruestungBleibtDraussen` and `TestAusruestungErstMitEigenemNamen` in
`stabil_test.go`.

### Game.log: the switch (since 5.15.0)

The program reads the `Game.log` only while `gamelog` in `sc-cockpit.json` is on. The default is off (`loadConfig` in
`bridge/main.go`). Whoever comes from an older version keeps on: every version writes all values to the file at
startup, so it contains `"gamelog": true`.

- `gamelogLauf` (`bridge/gamelog.go`) ties the reading to the switch. It starts and stops at once when the switch is
  flipped (`gamelogWecken`), without a restart. When switching off, it waits until the running reader has really
  ended and then tells trading and inventory (`logAus`).
- Off means off: “Save diagnostics” (`/api/diagnose`), starting with `-gamelog-test` and re-reading the older logs for
  the inventory do not open a file then either. Whoever builds a new place that opens the `Game.log` or the older logs
  asks `conf().GameLog` first (as `logAn` does in `handel.go` and `inventar.go`).
- The only exception is `find.go`: it looks at when the `Game.log` was last changed, to choose the most recently
  played channel between LIVE and PTU. It does not open the file. The manuals say the same.
- The views learn the state from the data stream (`g.aus`) and show a note under “On foot” instead of empty fields
  (`GL.aus` in `ui/klassik/klassik.html`, `ohneLog` in `v2/blatt/blaetter.js`). The options on the PC read `gamelog`
  from `/api/info`.
- Tests in `einrichtung_test.go`: `TestGameLogAbWerkAus`, `TestGameLogSchalterWirktSofort`, `TestDiagnoseOhneGameLog`.

### Setup on the first start (since 5.15.0)

The page `ui/einrichtung/einrichtung.html` takes the user on the PC once through the switches that touch the rules of
the game, security or data: keys for game actions, `Game.log`, network mode, prices from UEX, checking for updates.
Pure display options do not belong there.

- **When it appears:** `einrichtungFaellig` (`bridge/main.go`). On the PC the start address shows it before the view
  chooser as long as `eingerichtet` in `sc-cockpit.json` is lower than `einrichtungStand`. Not with `-demo`, not with
  `/?ansicht` or `/?demo`, not under the fixed addresses `/klassik`, `/leitstand`, `/typ79c`, and never for tablets
  and phones (`/einrichtung` answers them with 404). “Done” in the last step sets `eingerichtet`.
- **For whom:** `einrichtungArt` says `neu` (no settings file found), `bestand` (settings of an earlier version) or
  `fertig` (opened again from the options). The page always shows the current values, and every switch takes effect
  at once through the same calls as the options. It changes nothing by itself.
- **A new switch everybody should see once:** add a step to the page and raise `einrichtungStand`. The setup then
  appears once more for everybody after the update.
- **Internet:** a new installation only asks GitHub for updates once the setup is finished (`wartetAufEinrichtung`,
  used in `update.go`). Existing installations check as before.
- **References:** the page links RSI's terms, which the program ships itself (`/lizenz-cig.txt`), the providers'
  pages and sections of the manuals on GitHub (`data-anl="<German section>|<English section>"`).
  `TestEinrichtungVerweise` requires these sections to exist in `LIESMICH.md` and `README.md`. Whoever renames a
  heading there that the setup points to changes the reference as well.
- **By hand:** writing `"eingerichtet": 1` into the file skips the setup. The test tools do that
  (`pruefwerkzeug/stabil/aufbau.py`); otherwise they would get the setup instead of the view at the start address.
- Tests: `TestEinrichtungZuerst`, `TestEinrichtungNachUpdate`, `TestEinrichtungVerweise`,
  `TestUpdateSucheWartetAufEinrichtung`. In the test browser: `pruefwerkzeug/einrichtung/einrichtung.cjs`.

### Network mode: warning with confirmation (since 5.15.0)

Network mode is not encrypted. It can only be switched on with a confirmed warning, and the program checks that, not
the page: `/api/einstellungen` rejects `"netz": true` without `"bestaetigt": true` with 409 (`netzOhneJa` in
`bridge/web.go`). If network mode is already on, no second confirmation is needed. Switching off always works.

- The warning appears in three places: in the options of all views (`ui/optionen.js`, `#optNetzWarn`), in the setup
  and on the “Connect tablet” page (`connectPage` in `web.go`, generated by the program). The tray menu only switches
  off (`netzAus`) and otherwise opens “Connect tablet”.
- The wording exists twice, because the “Connect tablet” page works without the user interface: `netzWarnung` in
  `web.go` (English in `txEN`, `bridge/profile.go`) and `NETZWARNUNG` in `ui/gemeinsam.js` (English in
  `ui/i18n/en_einrichtung.json`). `TestNetzWarnungGleich` requires the two German and the two English versions to
  match. Whoever changes the text changes all four and rebuilds the user interface.
- By hand: writing `"netzmodus": true` into the file switches it on without a warning. That is accepted; the file
  belongs to the user.
- Tests: `TestNetzNurMitBestaetigung`, `TestNetzAusOhneFrage`, `TestVerbindenSeiteWarnt`, `TestNetzWarnungGleich`.

### Credentials: protected storage (since 5.15.0)

Four values are credentials: the network key, a telemetry passphrase entered by hand, the client secret of the user's
own Discord application (all in `sc-cockpit.json`) and the sign-in for Discord (`discord-token.json`). They are stored
encrypted in the file; in memory they stay as they are. They are converted only when reading and writing
(`bridge/schutz.go`; the whole design is described at the top of that file).

| System | File | Method |
|---|---|---|
| Windows | `schutz_windows.go` | the system's data protection interface (DPAPI), bound to the Windows account, never prompting |
| Linux | `schutz_unix.go` | AES-256-GCM, key from `/etc/machine-id` and the number of the user account (HKDF-SHA256), file mode 0600 |

- **In the file:** the former fields `schluessel`, `passphrase` and `discord_geheim` stay empty; the values are under
  `geschuetzt`, each prefixed with the name of the method (`dpapi:…` or `geraet:…`). If one of the former fields holds
  plain text (older version or entered by hand), it applies and is stored protected.
- **Nobody locks themselves out:** a value that cannot be opened counts as absent and stays in the file until a new one
  replaces it (`verwahrt`). If a value cannot be protected, it is written in plain text as before. And plain text from
  an older version stays plain text for `schutzFrist` (40 seconds) after startup: that is how long the previous
  version waits after an update to see whether the new one comes up (`update.go`, 30 seconds), and it could not read
  the protected values. Whoever changes one of the two times keeps the grace period longer than the wait.
- **A new secret value:** add it to `geheimFelder` (`schutz.go`); it then goes through the same storage. Files with
  credentials are written only by `schreibeVertraulich` (write next to it, then rename, 0600).
- **For the user interface:** `schutz` in `/api/info` (on the PC only) gives `art`, `stand` (`geschuetzt`, `frist`,
  `offen`) and `unlesbar`. `SCHUTZTEXT` in `ui/gemeinsam.js` turns that into a sentence.
- **For test tools:** the network key is no longer readable in the file. On the PC, `adressen` in `/api/info` contains
  it. A test file may still carry the values in plain text; after the grace period the program rewrites them.
- **Limits** are described in `SECURITY.md`: the protection helps when the files leave the PC, not against programs
  under the same account. The desktop keyring (Secret Service) and `systemd-creds` would be stronger on Linux but do
  not suit every machine: the keyring is missing on some systems and asks for a password when the user logs in
  automatically, and `systemd-creds` can encrypt for individual accounts only from systemd 256 on.
- Tests: `schutz_test.go` (both systems, with a simulated foreign account), `schutz_unix_test.go`,
  `schutz_windows_test.go` (runs only on Windows or Wine). In the test browser,
  `pruefwerkzeug/einrichtung/einrichtung.cjs` plays through the update from 5.14.4, the update that is taken back and
  the folder on another PC.

### Trading: round trip, return cargo, my routes (since 5.18.0)

The trade routes are calculated by `routen` in `bridge/handel_uex.go`, the measured runs by `fahrten` and `strecken`
in `bridge/handel.go`. The windows for all three views are in `ui/handel.js` (`H.filter`, `H.route`, `H.strecken`).
Rules when changing them:

- **Round trip.** Every route is A to B and back to A. Loaded, a leg takes as long as the player has measured it with
  the selected ship (from `fahrtAb` runs, median of the latest `fahrtFenster`), otherwise way plus loading time. The
  way without loading is the quantum flight, or the measurement without the loading time if the leg or its opposite
  direction is measured (at least the flight). An empty return counts the way only. This keeps loaded and empty legs
  within one loading time of each other; if you change it, check `TestRueckfracht` and `TestEigeneRouten`.
- **Return cargo** only counts if it raises the round trip's profit per hour (or the duration is unknown). It is
  bought at the place of the destination and sold at the place of the purchase, not necessarily at the same terminal.
  The system filter does not apply to it, all other filters do. Money for its purchase: balance plus the outbound
  profit minus the reserve; a fixed budget applies per purchase.
- **Place filters** (automatic loading, not on planets and moons, excluded places) and the maximum age apply to
  purchase, sale, return cargo and cargo on board. A place is `name|system` (`uexTerminal.ort`).
- **Containers.** `gemeinsam` returns the sizes both purchase and sale trade, `packen` the largest quantity that can
  be made up of them. `kiste` in the answer is the largest common size, whatever the quantity. If UEX names the sizes
  for only one of the two places, they apply to both. Without any sizes the quantity stays unchanged; only the filter
  “Only containers of at least” drops such routes.
- **A new UEX field** in the cache: raise `uexFassung`. A cache with a lower version stays valid until the new one
  has arrived and is then loaded once completely (`TestUEXFassung`). Test tools that write their own cache set `"V"`
  to the current version, otherwise the program loads real prices over it.
- **A new filter** needs: a field in `routenFilter`, a default in `VORGABE`, a field in the request (`laden`), a line
  in the window (`H.filter`), the count in `H.aktiv` (if it hides routes or limits quantities), an English text.
  `VORGABE` also applies to profiles from older versions: what is on there is on for everyone after the update.
- **My routes.** Only what the `Game.log` reported counts (not `Hand`), sold completely at one other place, without
  lost cargo, between `fahrtMin` and `fahrtMax`. Purchases made before the first cargo of the same leg was sold
  belong to the same run. For the trade routes, the place from the ledger must match exactly one UEX trading place
  (`terminalsAn`), otherwise the estimate stays.
- **Testing:** `pruefwerkzeug/handel/rundreise.py` creates prices (as a cache) and ledger itself and checks the list,
  the windows, every filter on its own, the plan with return cargo, phone width and the English texts. Tests in the
  program: `handel_routen_test.go`.

### Measurement log

The measurement log (`bridge/messung.go`, building block `MESS` in `ui/gemeinsam.js`) writes lines in JSONL format
into the folder `messung`. Times are local time of the PC without a zone.

- `start`: version, system, cores, since 5.14.0 `monitore` (width `b`, height `h`, `haupt`), as far as the system
  reports them.
- `takt`, every five seconds from the program: packets of the game, largest gap, computing time, connected displays,
  state of the game (`spiel_fps`, `gpu_ms` and more from `game.debug`; these are the most recently reported values,
  not a mean over the interval, and since 5.14.1 they are only present if the game reported them in this interval).
  Since 5.14.0 `vorn` (`spiel`, `cockpit`, `anderes`) and `spiel_vorn_s`, the seconds of this line with the game in
  the foreground. Both are missing where this cannot be determined (Wayland without X, other systems). `cockpit` means
  only the program's own app window; as a tab of a normal browser the cockpit counts as `anderes`, and then `fokus`
  of the display says whether it was in front. The function `vordergrund` exists per system in `sys_windows.go`,
  `x11_linux.go` and `sys_other.go`. It only compares and never records which other program is in front.
- `strom_ende`: the connection to the game ended or was not established, with `grund`. If the game is missing, this
  happens every two seconds. Since 5.14.1 the same reason is written once and only again when it changes
  (`messung.stromEnde`). How often it happened is counted by `versuche`: in every `takt` line for its interval, in
  `spiel_wieder_da` since the last packet of the game.
- `spiel_stumm` (one second without a packet, with the last state of the game) and `spiel_wieder_da` (`pause_s`,
  `versuche`; since 5.14.1 without the state, which would still be the one from before the pause).
- `leuchten` (since 5.21.2): a warning light of the ship has changed. `neu` names only the lights that changed with
  their new state (`{"radr":"MINOR_ON"}`), with `modus` (flight mode) and `qt` (quantum drive). After boarding and
  after switching the log on, all of them are listed once. It is written with the packet the program evaluates: while
  no display is watching, that is one per second.
- `anzeige`, every ten seconds per browser: `pakete`, `bilder` (packets drawn), `haenger`, `max_hang_ms`. Since 5.14.0
  `sek` (length of the interval; much more than 10 means the browser had frozen the page), `sichtbar_s`, `fokus_s`,
  `fokus`, `breite`, `hoehe`, `dpr`, `schirm_b`, `schirm_h`, `vollbild` and `guete`.
- `guete` comes from the view: it sets `MESS.lage` to a function that returns a few short values. Classic and
  Leitstand: `anim`, `hz`, `ruhig`, `puls`, `schleife`, `takte`. Typ-79-C: `guete` (the level in effect),
  `guete_wahl`, `aufl`, `glatt`, `bildrate`, `ruhig`, `krissel`, `puls`, `bild_b`, `bild_h` (computed pixels), `takte`
  (passes of the frame loop since the last report) and `bilder_3d` (frames computed among them). The function resets
  counters on every call. The program filters (`messGüte`): at most 16 entries, names from lower-case letters, digits
  and underscore, values only a number, yes/no or one word of up to 16 characters. Free text cannot get into the file
  this way. A new view sets `MESS.ansicht` and `MESS.lage`.
- Stutter and sleep (since 5.14.1): `MESS.tick` runs every 250 ms and measures how much later than planned. A delay
  only counts as a stutter if the page was continuously visible since the previous step. If it was hidden or has only
  just become visible again (`weg`), the browser slowed or froze it: delays of more than two seconds then count
  towards `geschlafen_s`. Up to 5.14.0 the whole pause of a window waking up was written to the file as a stutter;
  such lines can be recognised there by `sek` far above 10 and a small `sichtbar_s`.

## Publishing a new version

1. In `CHANGELOG.md`, create a section for the new version at the top, for example
   `## 5.5 (DD.MM.YYYY), gegenüber 5.4`, and finish it. It has two parts: `### Deutsch` with the German text, then
   `### English` with the English one. Subheadings carry four hash signs (`#### Neu`, `#### New`). `version.py
   --notizen` aborts if a part is missing. The section becomes the text of the version on GitHub and the message in
   Discord. There each language gets its own card. Together both are shown in full up to 4800 characters (`PAAR_MAX`
   in `.github/discord/melden.py`); otherwise they are shortened: each part keeps at least half and refers to GitHub.
   Only the first card carries the address of the version in its title, the second gives it in a field of its own:
   Discord combines cards with the same address into one, and the text of the second can get lost in the process.
   With a preview picture (the lettering with the version number and the three views, `bild.py`), a picture card
   sits above both: it carries title and address, and the text cards are then titled „Was neu ist“ and “What's new”.
   The picture is sent as an attachment, Discord stores it itself. If it cannot be generated or Discord rejects the
   message with the picture, it goes out without a picture as it did up to 5.14.3. In the text of the version on
   GitHub, each language shows the three views; `melden.py` takes these lines out again for Discord. This is how long
   the two texts get, first those of the new version, then those of every included one:

   ```
   python3 quelltext/werkzeug/version.py --notizen --seit 5.18.0 | python3 -c "import sys; sys.path.insert(0, '.github/discord'); import melden; print([(v[0] or 'neu', len(melden.text(v[2])), len(melden.text(v[3]))) for v in melden.versionen(sys.stdin.read())])"
   ```

   Included versions (since 5.19.0): the text of a version lists in full every version that has been added since the
   last release and never appeared on its own. `version.py --notizen --seit 5.18.0` puts their sections below its
   own, per language under `#### Auch in dieser Version: 5.17.0 (29.12.2026)` and `#### Also in this version: …`,
   newest first and with their subheadings one level lower. The workflow “Version veröffentlichen” asks GitHub for
   the last released version itself. Nobody writes a paragraph „Auch in dieser Version“ by hand any more. If a
   version is to be listed although it was already part of a released one (like 5.17.0, 5.16.0 and 5.15.2 for
   5.19.0), the line `Im Versionstext auch / Also in the release text: 5.17.0, 5.16.0, 5.15.2` goes between the
   heading of the section and `### Deutsch`. In Discord every included version gets a message of its own with two
   cards after the main message (“Also in SC Cockpit 5.19.0: 5.17.0 (29.12.2026)”); only the main message is pinned.
   The 4800 characters therefore apply per section, and an old section is no longer touched.

   In `LIESMICH.md` and `README.md`, a section “Neu in …” and “New in …” is added: directly above the newest one so
   far. These sections are no longer at the start but after „Wenn etwas nicht geht“ and “Troubleshooting”, before
   „Stand der Prüfung“ and “State of testing”. The start holds the introduction and the quick start.
2. `python3 quelltext/werkzeug/version.py 5.5.0` sets the number in all places, since 5.14.3 also in the heading of
   `LIESMICH.md` and `README.md`. If the number gets longer or shorter in the process (5.9.1 to 5.10.0), the script
   regenerates the Windows resource and needs the tool `rsrc` for that, see the header of the script. Check in, bring
   to `main`.
3. On GitHub under Actions, start “Version veröffentlichen”. The run stops and waits for the approval: on the page of
   the run “Review deployments”, tick `freigabe`, “Approve and deploy”. After that it tests, builds both packages,
   attests their provenance, has the new program and the one of the latest version so far check the packages, and
   creates tag and release (see “Approval and provenance” and “The program checks the provenance attestation”).

From then on, every SC Cockpit from 5.4 offers the version. `./paket.sh` builds the same packages into `dist/` for
trying out.

Package names, the folder name inside and the tag `v5.4.0` are agreed with `quelltext/bridge/update.go`. A version
that loses the switch `-version` or `/api/info` could no longer be installed by update.

The program checks 15 seconds after startup and then every three hours (`updateTakt`, since 5.21.3), even if a new version
is already announced. Each view shows the notice in its own style: Classic with `#updBtn` (`UPD.knopf`), the
Leitstand with `#lsUpd` in the row of tabs (`lsUpdate`), Typ-79-C paints a field into its header (`V.neu`, `maleKopf`). Test runs set `updateAPI` and `updateTaktText` when building (`-ldflags -X`).

The script for the message in Discord is tested without network against a rebuilt Discord:
`python3 .github/discord/test_melden.py`. The test also checks whether the section of the current version in
`CHANGELOG.md` has both languages, and since 5.14.3 it runs on every push (`pruefen.yml`). Since 5.19.0 the text of
the version is tested by `python3 quelltext/werkzeug/test_version.py`: which versions a section brings along, the
headings, the error cases and the step „Version prüfen“ from `version.yml` against a simulated `gh`. It runs on
every push as well.

### Approval and provenance

Since 5.15.1 (29.12.2026), “Version veröffentlichen” publishes nothing unless the maintainer approves the run on
GitHub, and it attests the provenance of both packages.

**Approval.** The job is bound to the environment `freigabe` (`environment:` in `version.yml`). GitHub holds it until
a reviewer entered there approves it with their account on the page of the run. A run can still be started through
the API (`workflow_dispatch`); it then waits just the same. “Alte Versionen verbergen” is bound to the environment as
well, even with “Nur nachsehen” (look only): otherwise hidden versions could be brought back without approval.
“Marke umsetzen” is bound to it too, although since 29.12.2026 the rule for tags in the repository no longer allows
moving a tag anyway. So the rule is: only a job behind the approval has write permissions. In every workflow the
permissions are set on the job; above the jobs there is `permissions: {}` or read only. “Prüfen” and
“Discord-Meldung” may only read on GitHub.

The owner of the repository sets the environment up once, under Settings, Environments
(`https://github.com/thedeadflint-cpu/sc-cockpit/settings/environments`):

1. “New environment”, name `freigabe` (exactly like this, lower case), “Configure environment”.
2. Tick “Required reviewers” and enter your own account. “Prevent self-review” stays off: otherwise nobody can approve
   a run they started themselves, and with a single maintainer that would be every run.
3. Untick “Allow administrators to bypass configured protection rules”. Otherwise GitHub offers the button “Start all
   waiting jobs” next to the approval.
4. Under “Deployment branches and tags” choose “Selected branches and tags” and add a rule for the branch `main`.
5. “Save protection rules”.

If a workflow refers to an environment that does not exist, GitHub creates it by itself, without any protection, and
the run would go through without approval. That is why the first step of all three workflows is
`.github/freigabe/pruefen.sh`: it queries the environment and aborts if nobody is listed under “Required reviewers” or
the query fails. In the log it names the reviewers and who approved the run. The script is tested without network
against a rebuilt `gh`: `bash .github/freigabe/test_pruefen.sh`. The test also looks into the workflows: every job
with a write permission is bound to the environment, runs on `main` only and calls the check as its first command,
there is no write permission above the jobs, and `version.yml` attests and verifies before it publishes. It runs on
every push (`pruefen.yml`). A new workflow with a write permission and no approval turns it red.

The limit: whoever may write to the repository can change a workflow or add one of their own that is not bound to the
environment. The token of a workflow may create releases as soon as the workflow asks for it, on another branch too.
So the approval prevents accidental and unapproved runs of the intended path. It is not a lock against everyone who
may write. `SECURITY.md` says the same.

**Provenance.** After the build, `actions/attest` creates an attestation for both files in `dist/` (SLSA build
provenance, signed through Sigstore, stored in the repository under Actions, “Attestations”). For this the job needs
the permissions `id-token: write` and `attestations: write`. The run then verifies both packages with
`gh attestation verify` in the strict form from `SECURITY.md` (only this workflow, only from `main`), up to four times
15 seconds apart. If the attestation or the verification fails, nothing is published. Whoever renames the file
`version.yml` adjusts the call in the run and in `SECURITY.md`, and locks every program from 5.16.0 on out of updates
(next section).

Users check a downloaded package like this (stated in `SECURITY.md`, `LIESMICH.md` and `README.md`):

```
gh attestation verify SC-Cockpit-<version>.zip --repo thedeadflint-cpu/sc-cockpit
```

Since 5.16.0 the update function checks the attestation as well, with the project's own source code (next section).
For immutable versions GitHub also stores an attestation of its own (visible through the API under
`attestations/sha256:<checksum>`; the program asks for provenance statements only and does not see it). The matching
command `gh release verify-asset` did not find it for v5.15.0 on 29.12.2026 (“no attestations found for tag”,
gh 2.89.0): it looks for the commit ID as SHA-1, and this repository counts with SHA-256. That is why the guide does
not mention it.

State 29.12.2026: the test of the script and the check of the workflows with `actionlint` have passed. The approval
has been tried on the real GitHub (“Alte Versionen verbergen” with “Nur nachsehen”: the run waited, and the log names
reviewer and approval). The attestation step and its verification run on GitHub for the first time with 5.15.1.

### Test run, fixed commits, required check

**JavaScript tests.** Since 30.12.2026 the tests that need neither a browser nor the game run on every push
(`pruefen.yml`) and before every version is built (`version.yml`): reduced combat view, damage on the ship picture,
pre-flight check, all-clear, travel between star systems, flight recorder and its counter-check. Both workflows call `bash pruefwerkzeug/regeln.sh`; it needs only
Node and about 20 seconds. A new tool without a browser belongs in the list there, otherwise the run turns red. The tests
with a browser and the rebuilt game are still run by hand.

**Fixed commits.** The workflows call third-party actions (`actions/checkout`, `actions/setup-go`, `actions/attest`) by the
full ID of a commit, with the version as a comment behind it. A tag like `v7` could be moved, a commit cannot.
`.github/dependabot.yml` has Dependabot look for new versions once a week and open a pull request. GitHub does not report
vulnerabilities for actions with a fixed ID, so these pull requests are the only hint of a new state. The workflow for
Discord gets only the two secrets it uses. `.github/freigabe/test_pruefen.sh` turns red if an action is bound to a tag or a
workflow passes on all secrets.

**Required check on `main`.** If “Require status checks to pass” with the check `pruefen` is switched on in the rule for
`main`, GitHub accepts only a commit there whose test run is already green. When merging locally, the merge commit
therefore goes to the working branch first and to `main` after the green run:

```
git checkout <branch> && git fetch origin main
git checkout -B zusammen origin/main && git merge --no-ff <branch>
git push origin zusammen:<branch>    # the test run starts
git push origin zusammen:main        # only when it is green
```

The check also depends on GitHub and Sigstore (provenance of the latest version, trust data). If either is down, `main`
stays closed for that long. “Require a pull request” stays off, otherwise this path would not work.

### The program checks the provenance attestation (since 5.16.0)

Since 5.16.0 the update function installs a package only if its provenance attestation is valid (`einbauen` in
`update.go`): after downloading, before unpacking and before the trial run. What users see of this is in `README.md`
under “Updates”; what is checked and where the limits are is in `SECURITY.md`.

**How it is built.**

- `herkunft_laden.go` asks GitHub for the attestations for the checksum of the downloaded package
  (`/repos/<repository>/attestations/sha256:<checksum>?per_page=30&predicate_type=provenance`), without signing in and
  without naming an API version: without one, GitHub answers with the oldest version it still supports, and it
  rejects a pinned version once that version has ended (410). Up to version 2022-11-28 the attestation is in the
  answer (`bundle`); from 2026-03-10 on there is only an address (`bundle_url`) where it is stored packed with Snappy.
  The program handles both and carries its own unpacker for that.
- `herkunft.go` checks without network and with Go's standard library only. The header of the file describes every
  step and where the check is stricter than Sigstore's library: form of the attestation (Sigstore bundle 0.3, DSSE,
  in-toto Statement v1, SLSA Provenance v1), certificate against the certificate authority, entry in the certificate
  transparency log, entry in the transparency log (Rekor v1: signed time and proof against a signed state of the
  log), signature, statements in the certificate, name and checksum of the package.
- `herkunft/trusted_root.json` is the copy of Sigstore's trust data. It is embedded in the program
  (`lizenzen/SIGSTORE.txt`).
- The four messages for users are at the top of `herkunft_laden.go`, their translation in
  `quelltext/ui/i18n/en_update.json`. On purpose they do not name the reason more precisely. That is in the log.
- No library in the program: `sigstore-go` would bring about 65 modules and roughly 11 MB. It is only in the test
  tool `pruefwerkzeug/herkunft-orakel`.

**What is fixed.** The program accepts only what is signed exactly like this (`herkunftVorgabe` in `herkunft.go`):

| Statement in the certificate | Value | follows from |
|---|---|---|
| Issuer of the identity | `https://token.actions.githubusercontent.com` | GitHub Actions |
| Workflow that signs, and workflow that was started | `.github/workflows/version.yml` of this repository at `refs/heads/main` | name and place of the file |
| Repository | `https://github.com/thedeadflint-cpu/sc-cockpit`, number `1507864780` | name and fixed number at GitHub |
| Branch | `refs/heads/main` | `if:` on the job |
| Runner | `github-hosted` | `runs-on: ubuntu-latest` |
| Environment | `freigabe` | `environment:` on the job |

Other fields in the certificate do not count. The fields the certificate authority (Fulcio) knew on 29.12.2026
(numbers 8 to 24, `fulcioBekannt` in `herkunft.go`) must be readable. Whatever it adds later is skipped by the
program, whatever its form: this way a new field does not lock older programs out.

These values are inside every program from 5.16.0 on and can no longer be changed there. Whoever renames the
workflow, moves the attestation into another workflow or a job without the environment, renames the environment,
switches to self-hosted runners, or renames, transfers or recreates the repository locks all of these programs out
of updating by click: they report “could not be confirmed” and need the manual way once. The test
`TestHerkunftFestgelegt` keeps these values and `version.yml` together and turns red otherwise. Whoever continues
the repository under their own name and publishes their own versions points `updateRepo` (`update.go`) and these
values at themselves.

**Refreshing the trust data.** The step “Vertrauensdaten für den Herkunftsnachweis sind auf dem Stand von Sigstore”
in `pruefen.yml` turns red as soon as Sigstore changes its data, and names what is new or gone
(`.github/herkunft/wurzel_pruefen.py`). Then:

1. Get the new file: `targets/trusted_root.json` from https://github.com/sigstore/root-signing. Compare it with a
   second source that verifies Sigstore's signatures: the first line of `gh attestation trusted-root` must have the
   same content.
2. Look at what has changed. A key with an end date or a new entry is the usual case. If the key of
   `rekor.sigstore.dev` or the certificate authority is suddenly missing, find out why first.
3. Replace `quelltext/bridge/herkunft/trusted_root.json` unmodified. Enter the checksum in `wurzelSumme`
   (`herkunft_test.go`) and in `lizenzen/SIGSTORE.txt`, there also the date. If `TestHerkunftWurzel` counts other
   logs or authorities than before, adjust the numbers there.
4. `go test ./...` and the cross-check (below). `TestHerkunftEcht` must still pass: then the real attestation of
   5.15.1 is valid with the new data too.
5. Publish soon. The new copy only helps programs that already have it when the first attestation with a new key is
   created. How much time lies in between is up to Sigstore.

**Tests.** In `quelltext/bridge`: `herkunft_test.go` (the real attestation of 5.15.1 and its falsifications, plus a
rebuilt certificate authority with its own logs for everything that cannot be staged on the real attestation) and
`herkunft_laden_test.go` (answers from GitHub, unpacker, the call `-herkunft`, integration into the update). The test
data are in `testdata/herkunft`. The cross-check presents the same cases to the library `sigstore-go` and fails if
the program accepts something the library rejects:

```
(cd pruefwerkzeug/herkunft-orakel && go build -o /tmp/herkunft-orakel .)
cd quelltext/bridge && SCC_ORAKEL=/tmp/herkunft-orakel go test -count=1 -run '^TestHerkunftOrakel$' -v .
```

Without `SCC_ORAKEL` the test skips itself. The oracle is a Go module of its own and downloads the library when it
is built (about 65 modules). It is not part of the program and is not in any package.

**Checking by hand.** `sc-cockpit -herkunft <package file>` checks a file the way the update would and exits with 0
(confirmed), 1 (not confirmed) or 2 (cannot be checked, for example because something could not be loaded). With
`-nachweis <file>` the answer from GitHub comes from a file. On Windows the program shows nothing while doing so (it
has no console); only the exit code counts.

**Workflows.** `pruefen.yml` has four steps for this: the tests of the three scripts in `.github/herkunft`, the
cross-check with the library, the program from this state against the packages of the latest published version on
the real GitHub (`programm_prueft.sh --neueste`: with the attestation in the answer, from the address named, and
without signing in, plus a modified package that must be rejected), and the comparison of the trust data.
`version.yml` calls two scripts after attesting and before publishing:

- `programm_prueft.sh --mild`: the program from the new package checks both new packages.
- `vorversion_prueft.sh`: the program from the latest version so far checks them as well. Before that, the new
  program confirms where that version comes from; otherwise its program is not run. A published version before
  5.16.0 does not check anything yet, so the question does not arise.

If either program rejects, nothing is published. This way, something is noticed before publishing that otherwise
only the users would notice: a version that cannot be installed by click.

**If “Update-Funktion erkennt den Nachweis an” fails.** Nothing has been published then, and a new run needs a new
approval. The log of the step names the reason the program found.

- The workflow or the environment was changed: undo it (see “What is fixed”).
- `actions/attest` issues something in a new release that the program does not know, for example an entry in the
  successor of the transparency log (Rekor v2). Then pin the step in `version.yml` to the state that attested
  5.15.1: `uses: actions/attest@1e69f48acb82d1966a394da916b4c1698aa569d6`. Extend the check in a later version, and
  only lift the pin once that version has spread.
- Sigstore signs with a key the copy does not know: refresh the trust data. That helps the new program, not the
  programs users already have.
- Only the latest version so far rejects, and there is no other way: enter the number of the new version in
  `.github/herkunft/bruch`. The run then publishes anyway and warns. The changelog and “Updates” in the guides must
  say that older versions have to download the new one by hand once. The entry applies to this one number only, and
  the test tolerates no other number there.

**Open.** The program knows only Rekor v1 and does not read timestamps from a timestamp authority. The trust data
already name the successor (Rekor v2); on 29.12.2026 GitHub did not use it for its attestations yet. Before GitHub
switches, the check needs both, and the version with it must have spread beforehand. Fetching the trust data
themselves through TUF, as `gh` does, would be the way to prepare old programs for new keys. That is not built: it
would need more source code for TUF and a connection to one more server.

State 29.12.2026: the tests and the cross-check pass (114 cases, 112 of them also went to the library; in 27 the
program is stricter, in none more lenient). A real update from a program of this state to the published 5.15.1 ran
under Linux and with the Windows program under Wine, plus forged packages and failing services against a rebuilt
GitHub. What remained open is listed in `README.md` under “State of testing”.

### Moving a tag (“Marke umsetzen”)

Pull requests are merged locally with git, not with the button on GitHub: the button writes the real e-mail address of
the account into the merge as long as “Keep my email addresses private” is off there. If it happens anyway and `main`
is then replaced by a commit with identical content, the tag of a version published in the meantime still points to
the replaced commit. That is what happened with `v5.9.0`.

For this there is “Marke umsetzen” under Actions (`.github/workflows/marke-umsetzen.yml`, script
`.github/marke/umsetzen.sh`), to be started by hand on `main`. The run waits for the approval (“Review deployments”,
“Approve and deploy”). Without input it goes through all version tags; with
“Nur nachsehen” (look only) it changes nothing and says what would happen. A tag whose commit is on `main` stays.
Otherwise it looks on `main` for the commit with exactly the same content, among several for the one with the same
parents, and moves the tag there. If it finds none or it remains ambiguous, it changes nothing and ends with an error.
The release and its packages stay as they are: they hang on the name of the tag, and the update function only asks
for the newest release.

The script is tested without network against a rebuilt repository: `bash .github/marke/test_umsetzen.sh`. The test
runs on every push (`pruefen.yml`).

### Hiding old versions (“Alte Versionen verbergen”)

Under Actions there is “Alte Versionen verbergen” (`.github/workflows/versionen-verbergen.yml`, script
`.github/versionen/verbergen.sh`), to be started by hand on `main`. Like “Version veröffentlichen”, the run waits for
the approval (“Review deployments”, “Approve and deploy”). It sets all published versions except the newest back to
draft. Their texts and packages are then only visible to those who may write to the repository. Whoever
follows an old link, for example from a message in Discord, only sees the tag with the two source code archives there;
the packages answer “not found”. The tags with their source code and the whole history stay public. The newest version
always stays, because the update function only asks for it.

With “Nur nachsehen” (only look) it changes nothing and says what would happen. The action “zurueckholen” (bring back)
makes hidden versions public again, all of them or the one in the field “version”. It does not declare any of them the
newest and triggers no message in Discord. Brought back by hand via “Publish release”, GitHub would propose the old
version as the newest and Discord would announce it once more.

Only the versions up to 5.14.1 can be hidden. Since “Immutable releases” was switched on in the repository, that is
from 5.14.2 on, every new version is immutable: packages and tag are protected against replacement, which the update
function relies on, and GitHub refuses to set such a version back to draft (answer 422). The script skips these
versions and names them. If one is asked for explicitly, it ends with an error. Only deleting them by hand under
Releases makes them unavailable, and that is final. “zurueckholen” has been final since then, too: a version that is
brought back becomes immutable when it is published and cannot be hidden again. The script warns about that. Switching
the protection off again in the settings does not change this: what is immutable stays immutable.

The script is tested without network against a rebuilt `gh`: `bash .github/versionen/test_verbergen.sh`. The test runs
on every push (`pruefen.yml`).

## Earlier states

| Version | Commit |
|---|---|
| 5.2.0 | cf900e0 |
| 5.2.1 | 9da4ca9 |
| 5.3.0 Windows | 1946c96 |
| 5.3.0 Linux | 2ae30d8 |

## Never check in

`sc-cockpit.json` (passphrase, network key, Discord access), `discord-token.json`, `profile.json`, `handel.json`,
`inventar.json`, logs and real `Game.log` files. This still holds since 5.15.0, although the credentials in them are
encrypted: the protection has limits, see `SECURITY.md`. `.gitignore` blocks the usual names, including the temporary
files `sc-cockpit.json.neu` and `discord-token.json.neu`. The passphrase in the test tools belongs to the rebuilt game.
