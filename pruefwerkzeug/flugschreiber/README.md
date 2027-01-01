# Testing the flight recorder

Deutsch: [`LIESMICH.md`](LIESMICH.md), the more detailed version.

Since 5.21.0 SC Cockpit records the last minutes of the player's own flight data in all three views and shows them
as curves with an event list (`quelltext/ui/flugschreiber.js`, see `DEVELOPMENT.md`). Two tools test this: one tests
the rules without a browser, the other the whole path from the game to the window. A third one tests the test of the
rules. They are meant for every change to the flight recorder, the warning lights, the evaluation of quantum travel,
and for every new view.

All numbers and names in the tools are invented. None of them sends anything to a game.

## The rules: `flugschreiber.cjs`

    node pruefwerkzeug/flugschreiber/flugschreiber.cjs

Reads the building blocks `LEUCHTEN`, `QWARN`, `ABWEHR` and `FLUGSCHREIBER` from the source code and feeds them with
a clock of its own, without browser and without game. It only needs Node and takes less than a second. 445 check
points; at the end it prints `… bestanden, … fehlgeschlagen` (passed, failed), the return value is 0 or 1.

It covers: the first packet and the first after a gap only note the state; one reading per second and what stays empty
when; every kind of event with its lock time; entering, leaving and changing a vehicle; death and the recording that
is kept for it; the last state before the death, taken from the last data packet instead of the last reading
(`todwerte`, the window shows it next to the curves); the session storage (reload, still one reading per second across
it, demo data never stored, strict reading); for how long the game has been silent (`still`, the window turns that
into “No data”; packets from the menu do not count as data); “Radar lock on us” (yellow or red a notice, never a fault); a system starting
up (from “off” to red is no fault) and weapons in NAV mode;
the hidden page (the recorder gets every packet at once, nothing is drawn); and that every event and every fixed text of the window
has an entry in the English dictionary.

### Counter-check: `gegenprobe.cjs`

    node pruefwerkzeug/flugschreiber/gegenprobe.cjs

Tests the test: builds 110 faults, one after the other, into a copy of the rule (a threshold moved, a lock time
removed, a check of the session storage loosened, demo data in the storage …) and runs `flugschreiber.cjs` on each.
Every fault has to turn the test red. Takes about ten seconds; ends with 0 if all were detected, with 1 if one got
through. Every entry quotes its place in the source literally: whoever changes the rule changes the entry too,
otherwise the counter-check reports “Stelle nicht eindeutig” (place not unique) and ends with 2. A new rule gets an
entry here that breaks it; if that gets through, a check point is missing in `flugschreiber.cjs`. For this,
`flugschreiber.cjs` reads its source from the folder in the environment variable `FLUG_QUELLE`.

## The whole path: `fenster.py`

    python3 pruefwerkzeug/flugschreiber/fenster.py

Each view gets a rebuilt game and a program of its own in a folder of its own with free ports
(`pruefwerkzeug/stabil/aufbau.py`), so the views run side by side. 288 check points (89 per view plus 21 in the
English pass); without a graphics card a run takes about ten minutes. At the end it prints
`… bestanden, … fehlgeschlagen`, the return value is 0 or 1. The three views keep a machine with four cores busy:
do not run anything heavy next to it, otherwise the timings shift.

| Switch | Effect |
|---|---|
| `--ansicht NAME` | only this view, can be given several times: `klassik`, `leitstand`, `typ79c`. Default: all three |
| `--programm PATH` | test a finished program instead of building from `quelltext/bridge` |
| `--bilder FOLDER` | store screenshots of every station and the saved files (report and image) |
| `--ohne-englisch` | leave out the English pass |

Needed: Go, Python 3 with `playwright`, `grpcio`, `grpcio-tools`, `protobuf` and `Pillow`, and Google Chrome
(`/usr/bin/google-chrome`, otherwise the environment variable `CHROME`).

Per view it checks: recording with real data; the view's button opens the window (in Typ-79-C the test finds the drawn
spot with the pointer); Esc and a tap beside the window close it; closing and reopening in the same instant leaves a
filled window (the browser reports `close` late); missile warning with the warning band; the game falls silent in the
middle of that warning (after ten seconds the band says “No data” and the subtitle says since when, no all-clear in
the list; when the game reports again, the gap is in the list and the warning band is back); the small flight recorder
of Classic and Leitstand; events from the game one after the other; reload and change of view; the options section;
death (mark on the button, the window appears after the death scene and closes by itself, and a hit right before the
death shows in the list as well as in the value next to the curves); saving as report and image without the
character's name; the game falls silent while the recording up to the death is open (the band then names the duration
itself); switch off, options open, recording already viewed; clearing; demo data; nothing sent to the game; a narrow
screen; and for Typ-79-C that nothing appears by itself on the test stand (`window.PROBE`). The English pass opens
every view in English and looks for German leftovers.

Pitfalls are listed in the German guide. The most important ones: a test tool for Classic or Leitstand that stages a
death and then carries on sets `FLUG.c.tod = false` first, otherwise the window lies above the view after the death
scene. And Classic and Leitstand show their start screen for just under two seconds after every load, also above the
options: `bild()` waits until it is gone before it takes a picture.
