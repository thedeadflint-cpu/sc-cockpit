# Testing stability

Deutsch: [`LIESMICH.md`](LIESMICH.md), the more detailed version.

Since 5.4 SC Cockpit guarantees a number of things for long sessions. `stabil.py` tests them on every view without
knowing how the view is built. It is meant for every change to the data stream or to trading and for every new view.

    python3 pruefwerkzeug/stabil/stabil.py

The call builds the program from `quelltext/bridge`, starts the rebuilt game and SC Cockpit in a folder of their own
with free ports and cleans up afterwards. Several runs can run side by side; there are no fixed paths. A run takes a
good three minutes. At the end it prints `… bestanden, … fehlgeschlagen` (passed, failed); the return value is 0 or 1.

| Switch | Effect |
|---|---|
| `--teil sprung,handel,last,geraete` | only some parts (jump, trading, load, devices) |
| `--ansicht NAME` or `NAME=/address` | only these views, can be given several times. Default: `klassik` and `leitstand`. An address the program does not know is skipped |
| `--programm PATH` | test a finished program, for example an older version for comparison |
| `--bilder FOLDER` | store screenshots of every station |

Needed: Go, Python 3 with `playwright`, `grpcio`, `grpcio-tools`, `protobuf` and `Pillow`, and Google Chrome
(`/usr/bin/google-chrome`, otherwise the environment variable `CHROME`). For the trading part the program fetches
prices from UEX once and waits up to 150 seconds for them. Without internet access the test says so and does not
check the routes.

Since 5.15.2 `warnung.py` sits next to it, for the missile warning, the weapon total and old data, on the same base:

    python3 pruefwerkzeug/stabil/warnung.py [--programm PATH] [--bilder FOLDER] [--sprache de,en]

It checks in Classic, Leitstand and Typ-79-C: the total in the “Weapons” window counts every reported weapon, the
advice on a lock is “keep ready” and only inbound “drop”, and when the game falls silent during a warning the tone
stops after three seconds and the warning after ten, the notice states the age of the last data, and afterwards the
warning starts anew. Added in 5.17.0: while the game is silent, the missile warner of Typ-79-C says “No data”, and
“No threat” only returns once the game reports no missile any more. 27 points per language, a run takes about two
minutes.

Since 5.21.3 `update.py` checks the button “Update 5.x.y” and the button “Save measurement log” in all three views:

    python3 pruefwerkzeug/stabil/update.py [--bilder FOLDER] [--sprache de,en] [--ansicht klassik,leitstand,typ79c]

It builds the program with a rebuilt GitHub as its source and never asks the real one. 51 points per language, a good
minute and a half per language. Typ-79-C paints its field on the screen: the test finds it with the pointer. The pictures
(`--bilder`) show what it looks like.

## What is tested

- **Jump** (the ship is in quantum travel): the measurement log can be switched on in the menu of every view. The
  game answers nothing for 18 seconds: the display stays, is not dimmed, the arrival time keeps counting, the view
  says that the game is silent, and the program keeps reporting “connected”. The page itself hangs for 12 seconds:
  afterwards it evaluates only the newest state and does not catch up on old packets. A hidden page that stood still
  has slept, not hung (since 5.14.1). The file of the measurement log contains neither name, passphrase, location,
  server nor balance.
- **Trading**: location, routes, ship and ledger survive the main menu, a return without a reported location, a crash
  of the game and a restart of the program without the game. `handel.json.sicherung` is created before the first
  write, and a damaged ledger is read from it.
- **Load**: in quantum travel no view needs more than 1.5 times the load of the classic view in flight.
- **Several devices** in the same profile each open a different view through its fixed address. One reload after
  another device changed the profile is intended; after that no page may reload and nobody may write the profile for
  10 seconds.

Since 5.14.1 these are 65 points. Not tested here: real Windows, the real game, a graphics card and a run over hours.
The measurement log exists for that.

## A new view

It passes the test if it does what the existing ones do (see `ui/klassik/klassik.html` at `STROM.oeffne`):

1. Data stream only through `STROM.oeffne(address, {s, a, g, e, u, d, f, weg})` from `ui/gemeinsam.js`, no
   `EventSource` of its own. Supply all handlers.
2. In the handler `f` call `RESTZEIT.neu(f)` first. Once per second: if the state is “connected” and
   `RESTZEIT.stumm()` is greater than 2.5, the game is silent. Then call `RESTZEIT.weiter(lastPacket)`, redraw and say
   so. Do not dim anything.
3. Set `MESS.ansicht` and pass drawing errors to `MESS.fehler(e)`.
4. In the menu on the PC: the switch “Measurement log” (`/api/einstellungen`, field `messen`) and the download
   `/api/messung`.
5. Keep trading visible without a running game.
6. In quantum travel, move nothing permanently unless the user switches it on explicitly.

`TestAnsichtenNutzenGemeinsamenStrom` in `quelltext/bridge/stabil_test.go` additionally checks on every push that no
view opens a data stream of its own. Whether it actually works is only shown by `stabil.py`.

How the measuring works (probe in front of the page code, table `EIGENHEITEN` for views that differ) is described in
the German guide.

## Files

| File | Purpose |
|---|---|
| `stabil.py` | the test |
| `aufbau.py` | starts game and program in a folder of their own, also for your own scripts: `with Stand() as s: s.spiel_start(); s.programm_start(); s.spiel(qt="TRAVELING")`. The three profiles are empty as after a new installation; `Stand(profil=GEWOHNT)` starts with the reduced combat view switched off (on by default since 5.19.0), for tools that test the familiar version of Combat or Turret |
| `../home/claude/testing/mock_game3.py` | the rebuilt game |
