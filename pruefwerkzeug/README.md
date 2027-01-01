# SC Cockpit: test tools

Deutsch: [`LIESMICH.md`](LIESMICH.md). The German file is the detailed reference: it lists every script with its
number of steps and its switches. This is a shorter English overview.

Scripts and test data used to test SC Cockpit. They are not needed to use the program.

## Two generations of tools

**Tools without fixed paths** (current): `stabil/`, `typ79/`, `figur/`, `schaden/`, `gefecht/`, `einrichtung/`,
`vorflug/` and `flugschreiber/`. They either start the program themselves in a folder of their own with free ports
(`stabil/`, `schaden/ansichten.py`, `gefecht/ansichten.py`, `einrichtung/`, `vorflug/ansichten.py`,
`flugschreiber/fenster.py`), or they run against a running program with demo data, for example:

    sc-cockpit -demo -kein-fenster -port 8942 -ordner /tmp/scc

No actions go to a game in that case. The Node tools need Node with Playwright (`NODE_PATH=$(npm root -g)`), the
Python tools Python 3 with `playwright`, `grpcio`, `grpcio-tools`, `protobuf` and `Pillow`.

**Older scripts with fixed paths** (`home/claude/...`, `tmp/...`). They date from version 5.2.1 and expect the content
of this folder where its name says: `home/claude/...` under `/home/claude/...`, `tmp/...` under `/tmp/...`. In
addition: the source code (folder `quelltext`) under `/home/claude/sc5`, Go 1.26 or newer under `/usr/local/go/bin`,
Node, and Google Chrome under `/usr/bin/google-chrome`.

`FRISCH=1 MOCK=1 /home/claude/testing/up52.sh` builds all pages and the program and starts the rebuilt game and the
program (settings in `/tmp/sc5run`, port 8942, game folder `/tmp/fakesc4/StarCitizen`). `FRISCH=1` clears the
profiles, `MOCK=1` restarts the test game, `SPRACHE=en` sets English, `LOOK=leitstand` switches all profiles to the
Leitstand, `WAHL=1` keeps the selection at start. Start with `FRISCH=1` before every test script: the scripts assume
empty profiles and leave settings behind.

Since 5.19.0 the reduced combat view is on by default: an empty profile shows the reduced version in Combat and
Turret. `up52.sh` switches it off in the profiles (`"gefecht": {"an": 0}`) so that the scripts with fixed paths find
the familiar version they were written for; `GEFECHT=1` keeps it on. The tools with a set-up of their own that mean
the familiar version (`stabil/warnung.py`, `schaden/ansichten.py`) start with `Stand(profil=GEWOHNT)` from
`stabil/aufbau.py`. The tools in `typ79/` switch inside the page (`GEFECHT.schalte(false)` or `true`) and delete the
entry `gefecht` from the profile at the end: without an entry the profile is in its factory state.

The MFD view was removed in 5.9.1. Some of the older scripts still contain steps for it and report errors at those
steps; the German guide names them. For 5.9.1 and later, testing was done with the tools without fixed paths and with
the tests inside the program.

## The tools

| File | Purpose |
|---|---|
| `stabil/stabil.py` | stability per view: the game is silent during quantum travel, the page hangs, measurement log, trading after a restart, load, several devices in one profile. See `stabil/README.md` |
| `home/claude/testing/mock_game3.py` | the rebuilt game (telemetry on port 2942). It is controlled through `/tmp/mock_ctl.json`; the keys are listed in the German guide. Port and control file can be moved with `MOCK_PORT` and `MOCK_CTL` |
| `typ79/bild.cjs` | Typ-79-C: stills with a clock set by hand, one by one or as a sequence (`blaetter.json`, `ereignisse.json`), with switches for screen size, language, quality level, “Reduce motion” and colour scheme |
| `typ79/englisch.py` | English version of Typ-79-C across all pictures: reports untranslated, half-translated and shortened texts |
| `typ79/bedienung.cjs` | operating test of Typ-79-C with a real pointer, landscape and portrait: one tap sends exactly one action, dangerous actions only after holding, nothing is sent while locked. Since 5.21.0 also the flight recorder's button: it opens its window even while locked and sends nothing |
| `typ79/aufloesung.cjs`, `start.cjs` | options “Resolution” and “Graphics”; selection at start in 15 screen sizes with the order of its cards (since 5.14.4: Typ-79-C, Leitstand, Classic), switching between the views, removed views |
| `typ79/kulisse.cjs`, `farben.cjs`, `ton.cjs` | the invented system lines of the teletype, the twelve colour schemes, the sounds |
| `typ79/teilbild.cjs`, `schirmbild.cjs`, `ruhe.cjs`, `messen.cjs` | partial painting equals full painting (25 scenes; since 5.19.0 with the journey in the reduced Turret view), the screen's direct read path, frames that need no recomputation, performance |
| `typ79/vorschau.py`, `home/claude/testing/vorschau.py` | generate the preview pictures of the selection at start (Typ-79-C; Classic and Leitstand) |
| `anleitungsbilder.cjs` | generates the six pictures at the start of `LIESMICH.md` and `README.md` (folder `bilder`) from the demo: three views, German and English. Afterwards run `python3 .github/discord/bild.py --link`: it rebuilds the picture for the link preview of the repository from the English pictures |
| `figur/figur.cjs` | the figure under “On foot” as a hologram in all three views |
| `schaden/schaden.cjs`, `schaden/ansichten.py` | the rule “damage on the ship picture” without browser and game, and the path from the game to the picture in all three views |
| `gefecht/gefecht.cjs`, `gefecht/ansichten.py` | 5.17.0: the rule of the reduced combat view (a test feature: switch, warning thresholds, change of the hull) without browser and game, 134 points, and the path from the game to the picture in all three views against the rebuilt game, 132 points, including the missile warning and a game that falls silent in the middle of it. For it the rebuilt game knows the keys `boost`, `decoy` and `noise`. Since 5.19.0: on by default and off only with an explicit `an: 0` in the profile (141 points), and in all three views the journey in the reduced Turret view: no jump, aligning, travelling, a destination without a name, more than an hour left, arrival, and every value stays inside its field (156 points). For it the rebuilt game knows the key `qziel` (name of the destination; empty: a destination without a name) |
| `vorflug/vorflug.cjs`, `vorflug/ansichten.py` | 5.20.0: the rule of the pre-flight check (switches, limits, the reference per ship and seat, each of the ten lines, long lists of faults, the notice on takeoff) without browser and game, 313 points, and the path from the game to the picture in all three views against the rebuilt game, 172 points per language, once in German and once in English (`--sprache en`): a ship on the ground, “Save reference” with a real click, the example from the request (decoys 14 / 48 yellow, noise 0 / 5 red), own limits from the options, takeoff with a red line, the gunner seat, a seat without weapon control, and in every step that no name and no value of a line is cut off. For it the rebuilt game knows the keys `h2`, `qf`, `shield` and `wctl`. Run the view test on its own, it is sensitive to timing |
| `entwarnung/entwarnung.cjs`, `entwarnung/ansichten.cjs` | 5.22.0: the rule of the all-clear after a fault without browser and game (21 points), and the three views in the demo, German and English (58 points) |
| `reise/reise.cjs`, `reise/ansichten.cjs` | 5.23.0: the rule for travel between star systems and the jump tunnel without browser and game (58 points), and entry, tunnel, arrival and switch in the three views in the demo, German and English (73 points; `--nur` and `--sprachen` split the run) |
| `einrichtung/einrichtung.cjs` | 5.15.0, 480 check points: setup on the first start, network mode warning, the switch for the `Game.log` and the protected storage of credentials, in the test browser against the running program. The tool starts the program itself in empty folders of its own, stops exactly those programs at the end and needs no game: `node einrichtung.cjs --programm=<sc-cockpit> [--vorher=<sc-cockpit 5.14.4>] [--teil=neu,optionen,verbinden,bestand,fremd]`. Parts: new installation; options in all three views in German and English; the “Connect tablet” page; settings as left by 5.14.4 (plain text during the first 40 seconds, encrypted afterwards, with `--vorher` also the update that is taken back and the old version with the new file); values that cannot be opened here, as after copying the folder to another PC. With a private address on the machine it also asks the way a tablet would |
| `regeln.sh` | runs all JavaScript tests that need neither a browser nor the game (`gefecht.cjs`, `schaden.cjs`, `vorflug.cjs`, `entwarnung.cjs`, `reise.cjs`, `flugschreiber.cjs`, `gegenprobe.cjs`): `bash pruefwerkzeug/regeln.sh`, about 20 seconds. Runs on every push and before every version. A new tool without a browser belongs in the list there |
| `herkunft-orakel/` | 5.16.0: cross-check for the provenance check (`quelltext/bridge/herkunft.go`). A small Go program that verifies an attestation with the official library `sigstore-go`, without network. The test `TestHerkunftOrakel` presents the same cases to it and to the program, valid and forged ones (112 as of 5.16.0), and fails if the program accepts something the library rejects. Build and run: `(cd pruefwerkzeug/herkunft-orakel && go build -o /tmp/herkunft-orakel .)`, then in `quelltext/bridge` `SCC_ORAKEL=/tmp/herkunft-orakel go test -count=1 -run '^TestHerkunftOrakel$' -v .`. A Go module of its own: building it downloads the library (Apache 2.0) and about 65 further modules; they are not included and not part of the program. Runs on every push (`pruefen.yml`). See `DEVELOPMENT.md`, “The program checks the provenance attestation” |
| `handel/rundreise.py` | 5.18.0, 152 check points: trading with return cargo, the measured duration of your own routes and the six filters, in Classic, Leitstand and Typ-79-C, in German and English. The tool builds the program (or takes `--programm`), starts it in a folder of its own with a free port and creates prices (as `uex-cache.json` with invented numbers) and ledger itself: no game, no internet. It checks the list, the “Return cargo” button above it, the windows “Route”, “Filters” and “My routes”, every filter on its own through the page, excluding and re-allowing a place, “Save as plan” with and without return cargo, the keys of Typ-79-C, the windows at 390 and 320 points width, no German word in English, and that the program loads nothing meanwhile. Needs Python with `playwright` and Chrome (`CHROME`), Go for the build. `--teil klassik,leitstand,typ79c,handy` selects parts, `--bilder FOLDER` stores screenshots. If a step cannot be carried out (for example a button that no longer exists), the tool reports it as a failure and goes on with the other views |
| `flugschreiber/flugschreiber.cjs`, `flugschreiber/gegenprobe.cjs`, `flugschreiber/fenster.py` | 5.21.0: the rule of the flight recorder without browser and game (404 check points), its counter-check (100 faults built in on purpose, each has to turn the test red), and the path from the rebuilt game to the window in all three views, in German and English (282 check points, among them the game falling silent in the middle of a missile warning: “No data” instead of an all-clear). See `flugschreiber/README.md` |
| `home/claude/testing/*.py`, `tmp/t52/*.py` | older operating tests (5.2 to 5.8): views, Leitstand, trading, inventory, mining, outlines, interdiction and EMP, English against German |
| `home/claude/testing/qwarn58.js` | evaluation of the end of a jump and of the flight mode (`QWARN`) with a clock set by hand, without browser |
| `tmp/fakesc4` | rebuilt game folder with the passphrase `pilot-vanguard-missile` and a Game.log. The passphrase belongs to the rebuilt game |

The tests inside the program run with `go vet ./... && go test ./...` in `quelltext/bridge`.

Since 5.15.0 the start address on the PC shows the setup first, reading the `Game.log` is off by default, and network
mode can only be switched on with a confirmation. Whoever sets up a program for a test therefore writes
`"eingerichtet": 1` and, if the test needs the `Game.log`, `"gamelog": true` into `sc-cockpit.json`, and switches
network mode on with `{"netz": true, "bestaetigt": true}`. With `-demo` the setup does not appear. `stabil/aufbau.py`
is set up that way (run for 5.15.0), and so are, in text only, the three scripts with fixed paths that write their own
settings: `home/claude/testing/up52.sh`, `linux/netz.sh` and `linux/gui.sh`. These three were not run for 5.15.0. A
tool reads the network key on the PC from `adressen` in `/api/info`: in the file it is encrypted.

Under Wine, a call needs an existing `/run/user/<user id>`, otherwise the wineserver aborts.

## Third-party files

- `home/claude/sc-cockpit/proto`: telemetry interface of the game (Cloud Imperium, SDK licence, see `lizenzen` in the
  main package).
- `home/claude/untrusted/repos/Sokren_sc-telemetry-deck/schema/actions.json`: list of game actions from the project
  sc-telemetry-deck by Sokren, Mozilla Public License 2.0 (the licence text is next to it). Unchanged.

Not included: the Wine environment for trial runs of the Windows program and the raw data for the data tables
(StarCitizenWiki/scunpacked-data).
