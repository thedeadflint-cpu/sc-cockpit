# SC Cockpit 5.23.0

A cockpit dashboard for Star Citizen 5.0. It reads the game's official telemetry on your PC and
shows it on a second monitor, tablet or phone. It is free, comes with its complete source code and speaks German
and English.

![Typ-79-C view: a flat panel in the style of old shipboard computers with flight display, ship data and quick commands](bilder/typ79c-en.webp)

<p>
  <img src="bilder/leitstand-en.webp" width="49%" alt="Leitstand view: a technical sheet with the system schematic of the ship, its top view and the flight values">
  <img src="bilder/klassik-en.webp" width="49%" alt="Classic view: flight instruments, shields, tanks, warning panel and contract in free windows">
</p>

Above: the Typ-79-C view. Below it: Leitstand on the left, Classic on the right. The pictures show the sample values
of the built-in demo. Click a picture to see it in full size.

**Download:** the latest version for Windows and Linux is at
https://github.com/thedeadflint-cpu/sc-cockpit/releases/latest. The `.zip` is for Windows, the `-Linux.tar.gz` for
Linux. Unpack it and carry on with “Quick start” right below.

**Linux:** see `README-LINUX.md` for starting, menu entry, firewall and differences. This guide is written for
Windows; views, profiles, trading and tablets work the same on Linux.

There are three views:

- **Typ-79-C** (since 5.9, redrawn in 5.10): a flat panel in the style of old shipboard computers with 3D graphics
  of its own, fine and dense, meant for a large second monitor in landscape or portrait, in twelve color schemes.
  See “Typ 79 view”.
- **Leitstand** (German for control room): a technical sheet with a system schematic, plus the same windows as
  the classic view.
- **Classic**: the look from version 4 with free windows. It is the default.

All show the same data. Classic and Leitstand can do the same; what Typ-79-C lacks is listed in its section.
When it opens, the dashboard asks which view you want (see “Choosing a view”). The MFD view and Typ-79-B were
removed in 5.9.1, Typ-79-A in 5.10.

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or
Cloud Imperium Games. It is free and for private, non-commercial use only.
Star Citizen, Roberts Space Industries and Cloud Imperium are trademarks of Cloud Imperium Rights LLC. Data use and contact: see “Privacy and contact”. No warranty: see “Disclaimer”.
The German guide `LIESMICH.md` is the more detailed one.

**Built with AI.** The source code, the guides and the drawings were created by Claude, an AI model made by Anthropic,
following the author's specifications and feedback. Testing is done against a rebuilt game and, by the author, with
the real game. What has been tested how is listed under “State of testing”. Where this guide says “I”, it is usually
the AI speaking: it does not have the real game and therefore states what it could not test.

**Security.** By default the dashboard can only be reached on your own PC. How the network mode for tablets is
protected, where its limits are, how to verify where a package comes from and how to report a vulnerability
privately is described in `SECURITY.md` in the repository:
https://github.com/thedeadflint-cpu/sc-cockpit/security/policy

**What is new** in each version is listed in the sections “New in …” further down, before “State of testing”, and in
`CHANGELOG.md`.


## Quick start

1. In the game under Options (Comms, FOIP, VR & Head Tracking) set:
   - Game Telemetry: Yes
   - Game Telemetry Actions: Yes (needed for dashboard keys to trigger anything)
   - Game Telemetry Debug Info: Yes (needed for server FPS, ping and PC values)
   - Local Services Access: Local Only
2. Double-click `SC-Cockpit.exe`.

The program appears as an icon in the notification area (next to the clock) and opens the
dashboard in a window of its own. With several monitors it takes the one in portrait, otherwise
the secondary one, and goes full screen there. You do not have to type a passphrase: the
program reads it from the game profile.

On the first start the dashboard shows the **setup** first (since 5.15.0): seven short steps through the five switches
that touch the rules of the game, your security or your data. These are the keys for game actions, the game's
`Game.log`, network mode, the prices from UEX and checking for updates. Each step says what the switch does and what
you should know about it. “Done” finishes it. After that you choose the view: Typ-79-C, Leitstand or Classic.

SC Cockpit reads equipment, injuries, purchases and sales and new blueprints from the game's `Game.log`. That is off
by default (since 5.15.0), because RSI has not expressly designated this file for tools. You switch it on in the setup
or later under Options, “Program”, “Evaluate the game's Game.log”.

On the very first start Windows will probably warn you (“Windows protected your PC”), because
the program is not signed. “More info” and “Run anyway” continue. The complete source code is
in the `quelltext` folder.

| Tray icon | Effect |
|---|---|
| Left click | open the dashboard or bring it to the front |
| Right click | menu: open dashboard, connect tablet, network mode, language, log, quit |


## Updates

When a new version is out, every view shows a button with its number at the top since 5.21.3, for example
“Update 5.22.0”: next to “Flight recorder” and “Options” in Classic and Leitstand, next to the clock in Typ-79-C. It stays until you update and opens the options at “Updates”. The tray menu offers to install it, too.
Nothing is installed until you click, and only on the PC: tablets and phones do not show the button. Settings, profiles and the ledger are kept. If the new version
does not start, the previous one comes back by itself; it also stays next to the program as `SC-Cockpit.exe.alt`.

The program asks `api.github.com` for the latest version at startup and then every three hours. It sends no data about you; like any
website, GitHub sees your IP address. Switch it off under Updates. A new installation only asks once the setup is
finished (since 5.15.0): that switch is offered there. When installing, it downloads the package from GitHub and, since
5.16.0, also asks GitHub for the package's provenance attestation. If GitHub only names an address for it, the program
downloads the attestation from there (a storage service of GitHub). It does not contact Sigstore's servers.

**Where the packages come from.** The downloaded package must match the checksum GitHub states. A version is only
published after the maintainer has approved the build on GitHub. Since 5.15.1, GitHub provides a signed
provenance attestation for every package. Since 5.16.0 the update function checks it itself before it unpacks the
package or starts anything from it: the package must provably come from the workflow “Version veröffentlichen” of this
repository, built from `main`, in an approved run, and carry the name of the version on offer. If anything does not
match, nothing is installed and the previous version keeps running. The attestation shows that a package was built on
GitHub from the public source code, not that it is free of faults. The program is not signed. Details and limits:
`SECURITY.md` in the repository.

**If the update reports something about the provenance attestation**, nothing was installed:

- “The provenance attestation of the new version could not be loaded”: GitHub could not be reached just then. Try
  again later.
- “There is no provenance attestation for this package” or “… could not be confirmed”: look at the page of the version
  for a note. Either the package is not the genuine one. Or your SC Cockpit is older than the keys used for signing
  today: it knows those from the day it was published and does not fetch new ones. In that case you get to the new
  version by hand once (next paragraph). The exact reason is in `sc-cockpit.log` next to the program.

**Updating by hand.** Download the new version from the releases page, quit the program and replace `SC-Cockpit.exe`
(Linux: `sc-cockpit`) with the file from the package. Settings and profiles are kept. With the GitHub command line tool
`gh` you can check the downloaded package yourself first:
`gh attestation verify SC-Cockpit-<version>.zip --repo thedeadflint-cpu/sc-cockpit`. If that fails as well, do not use
the package and report it (see “Privacy and contact”). Coming from 5.3 or older, this is the only way.

**Going back from 5.15.0 to 5.14.4 or older.** To go back by hand, quit the program, delete `SC-Cockpit.exe` and
rename `SC-Cockpit.exe.alt` to `SC-Cockpit.exe` (Linux: `sc-cockpit.alt` to `sc-cockpit`). Since 5.15.0 credentials
are stored encrypted in the settings, and older versions cannot read them. The old version reads the passphrase from
the game profile again. In network mode, tablets only get back in once you create a new key on the “Connect tablet”
page and connect them again. You set up Discord again. When the old version saves its settings, it discards the
encrypted values. None of this happens when the previous version comes back by itself because the new one does not
start: for the first 40 seconds the new version leaves the credentials the way the old one needs them.

All versions: https://github.com/thedeadflint-cpu/sc-cockpit/releases


## Language

You can switch in two places: the options of every view and the right-click menu of the tray icon.

| Setting | Effect |
|---|---|
| Automatic (default) | each device by its browser language: German, otherwise English |
| Deutsch, English | fixed for the program and all devices |

The language belongs to the program, not to a profile. All open displays switch at once.
Names of ships, weapons and items come from the game data and are English in both languages.
The names “Leitstand” and “Typ 79” stay as they are in English.


## Profiles

There are three profiles, named “Monitor”, “Tablet” and “Profile 3” by default. You can rename
them. A profile remembers the view and whether to ask for it at startup, the arrangement, the
windows (classic, Leitstand), colors, animations, pulse animation, picture glitch on hits, update rate, sounds,
the landing prompt setting and the pinned view. Classic and Leitstand keep their switches separately. The sheets
of the Leitstand are fixed; it has a window arrangement of its own only on narrow devices, where it stacks the windows.
Typ-79-C keeps the tab, color scheme, graphics quality, resolution, frame rate, screen noise, pulse animation, sounds,
lock and its notices in the profile.

- **Choose** a profile under Options, Profile in any view.
- **Saving** is automatic. Every change is in the profile at once.
- **Each device remembers its profile.** A new device starts with “Monitor” on the PC and with
  “Tablet” on the home network.
- **Two devices on the same profile** show the same. Change something on one and the other
  reloads and follows.
- **Copy to** puts the current profile over another one. **Reset** empties the current
  profile after a second press.

The profiles are in `profile.json` next to the program.

### Choosing a view

When it opens, the dashboard shows all three views side by side, each with a preview: Typ-79-C, Leitstand and
Classic (in this order since 5.14.4). Tap a card to open that view; the profile remembers it. Keys 1 to 3 do the
same: 1 for Typ-79-C, 2 for the Leitstand, 3 for the classic view. The view chosen last is marked “Default”, classic
out of the box. On a screen in portrait the cards show the views in portrait, on a phone they stand as a list below
each other.

- **Don’t ask again**: tick it, then choose. This profile starts with that view from now on.
- **Ask again**: Options, section View, “Ask for the view at startup”.
- **Switch later**: Options, section View. All three are next to each other, in the same place in every view and
  in the same order as the cards. In
  Typ-79-C the field “Menu” in the window “Account and network” opens the options.
- The question belongs to the profile, so monitor and tablet can start differently.
- After updating from 5.4 every profile asks until you tick “Don’t ask again”. Your previous view is the default;
  arrangements and switches are kept.
- If you had chosen MFD, Typ-79-A or Typ-79-B, the profile asks once more after the update, even with “Don’t ask
  again”, and says that this view no longer exists. The default is then the classic view.

| Address | Effect |
|---|---|
| `/klassik`, `/leitstand`, `/typ79c` | opens this view without asking and stores it in the profile |
| `/start` | shows the chooser even when the question is switched off |
| `/klassik?demo`, `/leitstand?demo`, `/typ79c?demo` | the view with sample data |
| `/mfd`, `/typ79a`, `/typ79b` | old addresses of the removed views: they lead to the chooser |

**Two devices, two views.** Tablets share one profile by default. If they should show different views, give each
its direct address, for example `/leitstand` on one and `/klassik` on the other. Each then keeps its view. The
profile holds the one opened last, which is what the plain start address shows.


## Missile warning, landing prompt, hits

**Missile warning.** When the game reports an incoming missile, a red bar appears at the top,
with a red glow around the whole screen, the defense hint and the
stock of Decoy and Noise. In the Leitstand the warning is an alert in the alert list and the hint is a card at the
bottom right of the sheet. A mere lock gives an amber notice without the glow.

The hint follows the countermeasures on board: it names Noise and Decoys only while some are left, otherwise it tells
you to evade. On a mere lock it says, since 5.15.2, “keep countermeasures ready” and “prepare to evade”; dropping
them comes only when the missile is inbound. If the game falls silent in the middle of a warning, the warning tone
stops after three seconds without data, and after ten seconds all views withdraw banner, red glow and warning light:
nobody knows any more whether the missile is still coming. When the game reports again and it is, the warning starts
anew. Typ-79-C shows the hint in the banner and writes the steps on the teletype, at most every 20 seconds.
Bar and hint blink once a second. Switch it off under Options, Notices, “Defense hint on missile warning”; the banner
of Typ-79-C then names only the stock.

**Landing prompt.** Two seconds after touchdown the dashboard asks whether service is due and names the reason: hull
below 99.5 %, hydrogen or quantum fuel below 90 % (hydrogen only while the ship is running, since 5.21.1),
countermeasures below stock, or a fault light. Classic and
Leitstand show a card. Since 5.13 Typ-79-C shows the same prompt as a yellow banner for eight seconds and writes the
reasons on the teletype, once per landing, at most once a minute and without keys.

| Setting | Effect |
|---|---|
| Only in armistice zones (default) | at stations, spaceports and landing zones |
| Everywhere after landing | also in the wilderness, as in 5.1 |
| Off | never |

The game does not report whether a landing pad offers services. It does report whether you
are in an armistice zone, and there they almost always exist. This is an approximation.

“Open mobiGlas” opens the mobiGlas, where you book the service. “Later” closes the prompt
until the next landing. The prompt appears in the pilot seat only.

**Pre-flight check.** Since 5.20, on the ground all three views show line by line whether the ship is ready for
takeoff, each line with a traffic light. The pre-flight check only displays: it sends nothing to the game and triggers
nothing. It is on by default. Switch, limits and references belong to the profile and so apply in all three views.

| Line | What it shows | Yellow | Red |
|---|---|---|---|
| Shields | level in percent | at 95 % or less | at 50 % or less, and when the shield generators are off |
| Hull | level in percent | at 99 % or less | at 75 % or less |
| Hydrogen | fill level in percent, “unknown” while the ship is off | at 90 % or less | at 25 % or less |
| Quantum | fill level in percent | at 90 % or less | at 20 % or less |
| Weapons | reported weapons against your reference, for example “6 / 6” | more weapons than in the reference | a weapon from the reference is missing |
| Decoys and Noise | supply against the reference, for example “14 / 48” | below the reference | at a quarter of the reference or less |
| Doors | “open” or “closed” | open | never |
| Systems | “on”, or what is off: power plant, thrusters, cooling | one of them is off | never |
| Warning lights | faults and notices on power, cooling, thrusters, weapons, shield generators and quantum drive | never | a fault |

- **Reference:** the game does not know what should be on board in weapons, decoys and noise. You save it yourself:
  when the ship stands the way you want to take off, tap “Save reference”. It records the weapons by kind and number
  and the number of decoys and noise. The reference applies per ship and seat, because a turret seat reports other
  weapons than the pilot seat. When the state matches the reference, it reads “Reference saved”. An existing reference
  is only replaced by a second tap within three and a half seconds (“Replace reference?”). A profile keeps 20
  references; after that the oldest one goes.
- **Without your own reference**, the stock supply from the ship data applies to decoys and noise (“Stock
  reference”). The same holds if you tap “Save reference” with empty launchers. The weapons stay unrated (“6, no
  ref.”). If SC Cockpit knows no stock supply for a ship, decoys and noise stay unrated as well.
- **Unrated** means: the line is shown but does not count as open. That is the case for everything the game does not
  report or that has no reference, and for a notice from the warning lights (“Notice: Weapons”). The game switches
  notices on without a recognizable reason too, see “Weapon messages”. A fault is red. If there are more than fit into
  the line, the rest is shown as a number: “Fault: Cooling, Thrusters, +2”. In Classic and Leitstand the mouse pointer
  on the line names them all.
- **Not by color alone:** in Classic and Leitstand green is a filled diamond, yellow an empty diamond, red a cross and
  “unrated” a dash. In Typ-79-C the line starts with “+”, “!”, “X” or “?”.
- **Classic:** on the ground the “Checklist” window shows the pre-flight check instead of the fixed list “Before
  takeoff”: at the top “Pre-flight check: 2 open” or “Pre-flight check: all clear”, below it the lines, in the window
  header the button “Save reference”. Next to it is what it compares against: “Reference from 2026-12-29”, “Stock
  reference” or “no reference saved”. In a narrow window this note gives way to the button. The window is hidden in
  the default arrangement. That is why the flight instruments have the new field “Pre-flight check” next to “Ground”,
  with “all clear” or the number of open lines and their names, the red ones first. A tap on the field shows and hides
  the checklist. The “Turret” tab does not have the window.
- **Leitstand:** the “Checklist” field on the “Flight” sheet shows the pre-flight check. On the “Leitstand” sheet it
  takes the place of the “Quantum” field while the ship is on the ground. The sheet switches one second after
  touchdown and back one second after takeoff. Next to the button “Save reference” there is no room for the note
  about the reference there.
- **Typ-79-C:** on the ground the pre-flight check is the first page of the panel with the ship data (sheets
  “Situation”, “Mining” and “Beam”); the ship data follows as the next page. At the top it reads “Pre-flight check”
  and “2 open” or “all clear”, at the bottom the note about the reference. The line “Save reference, tap” saves the
  reference. With “Lock controls” this line is locked too.
- **Notice on takeoff:** if you take off in the pilot seat while a line is red, a notice names once which one. Classic
  and Leitstand show the notice “Pre-flight check not clear”, Typ-79-C a yellow banner for seven seconds and the lines
  on the teletype, plus the notice tone if sounds are on. What counts is the last state on the ground. The notice only
  comes if the ship stood for five seconds before, at most once a minute, and not if the game was silent for more
  than ten seconds in between. Yellow lines do not trigger it.
- **Settings** (Options, “Pre-flight check”): switch the pre-flight check off altogether, switch off the notice on
  takeoff, deselect single lines, set the limits “yellow at” and “red at” per value, and forget single references
  again. “At” means: at this value or below; the whole number on the screen is compared. For decoys and noise the
  value is the share of the reference in percent, rounded down: with the default 99, anything below the reference is
  yellow. Red is never above yellow. “Reset limits” restores the defaults. The limits apply to the pre-flight check
  only. Switched off, or with no line selected, the checklist shows “Before takeoff” again, the field in the flight
  instruments is gone, the Leitstand keeps “Quantum”, and Typ-79-C shows the ship data right away.
- **What the pre-flight check does not know:** the game reports neither missile stock nor ammunition. It reports
  weapons, decoys and noise only at a seat with weapon control. At another seat these lines read “not reported”, and
  “Save reference” is missing. It reports the doors as one state for the whole vehicle. Notices and faults of the
  thrusters only count in SCM mode, see “Thruster messages”. The pre-flight check has not yet been tested with the
  real game: whether the game reports all weapons on the ground and whether the default limits fit will only show in
  flight.

**Picture glitch on hits.** When the hull loses 2 % or more at once, the picture jolts briefly; in Typ-79-C the
picture of the tube glitches briefly. This is a switch of its own, on by default, under Options, Animations. Since
5.13 it has the same name in all views (it was “Shake on hits” in Classic and Leitstand). If your system asks for
reduced motion, the switch is fixed to off and says why.

The dashboard never triggers anything by itself, not on a missile warning and not after
landing. Every action needs a key press from you. Self-destruct is blocked; eject, emergency
exit and jettisoning volatile cargo need a one-second hold.


**AFK reminder.** Off by default. After 8 minutes without detected input (adjustable) a card appears, with a sound
if you like. “Wave once” or “Ping once” sends exactly one command, and only when you tap it: RSI's telemetry license
forbids automation. Steering and walking are not detected as input. Whether this prevents the AFK kick is untested.

**Mining and salvage without power.** If you switch to mining or salvage mode while the power plant is still off,
the dashboard warns in red with “Power off” and offers “Switch power on”. If only weapon power is off, an amber
“Weapon power off” appears. The classic view shows it in the Mining or Salvage window and once as a notice, the
Leitstand in the Mining or Salvage field, on every sheet in the “Mode” field and in the alert list.
The warning only shows the state: power is switched on when you tap the key, one tap, one command. With sounds on,
a warning tone comes with the power plant case. Switch it off under Options, Notices. I could not confirm that mining
lasers and salvage heads depend on weapon power in the game, so the amber notice only states the fact and asks you to
check.

**Turret view.** In a gunner seat or turret, “Auto” switches to the Turret view. Since 5.19 it shows the reduced
combat view by default (see “Reduced combat view (test feature)”): ship and shields large, next to them hull, weapons
and flight mode, below them the journey with “Arrival in”, the destination and “Distance left”. With the reduced
combat view switched off, the familiar Turret view is back: the journey large, with shields, hull and weapons, and
without countermeasures or component status. Two exceptions since 5.6.1: if you switch to mining or salvage mode at
your seat, “Auto” shows Mining or Salvage even in a gunner seat. In the turret of a mining ship (MOLE, second seat of
the ROC-DS) “Auto” always shows Mining. I do not know for certain which mode the game reports there, so the ship
decides. Salvage ships such as the Reclaimer also have gun turrets: there it stays Turret until you switch to salvage
mode. **Armor** is shown as the stock value; the game does not report its current state, nor cooling as a percentage.

**Mining.** The game does not report the laser, the rock, its charge or the fitted modules. The Mining window and field
therefore show no values, only buttons: modules 1 to 3, switch laser mode (fracture or extract), speed
limiter slower and faster, and “Jettison volatile cargo” with a hold. There are always three module buttons: the
dashboard does not know how many modules your laser has, and a button without a module does nothing. I could not
check whether the game accepts the jettison from a turret.

**Thruster messages.** During a quantum jump the game reports thruster faults although nothing is broken. That came as
feedback from the game, I do not know the reason. Notices and faults of the thrusters therefore only count in SCM
mode. In NAV mode and during a quantum jump the warning light, the notice, the log, the checklist and the landing
prompt stay quiet about them, and for three more seconds after switching. A fault that persists appears as soon as you
switch to SCM mode. “Thrusters off” is always shown. Vehicles without a flight mode show the messages as before.

**Fault cleared.** When a view has reported a red fault in power, cooling, thrusters, weapons, shield generators or
quantum drive, since 5.22 it also tells you when the fault is over: “Fault cleared: Shield generators”. Classic and
Leitstand show a message and add a line to the damage list. Typ-79-C shows a narrow line below the graphic, writes it
on the teletype and, with sounds switched on, plays a short tone.
- The all-clear comes when the game has reported no fault for three seconds and the system is running. A system that
  is switched off does not count as fixed; the message then waits. Thrusters count only in SCM mode.
- If the light is still yellow, it adds “A notice remains: Weapons”. The game often reports the weapons in yellow
  although they are ready.
- If the same fault returns within a minute, the system then has to stay quiet for twenty seconds, so that a flickering
  light does not keep switching between the two messages. Leaving the ship or boarding another one clears everything.
- There is no all-clear for yellow notices. To switch it off: Options, Notices, “All-clear when a fault is fixed”.

**Travel to another star system.** When you fly through a jump point, for example from Nyx to Pyro, since 5.23 all three
views tell you: “In the jump tunnel” when you enter, “Nyx → Pyro” after you arrive and how long the transit took. If the
tunnel throws you out again, it says “Transit failed”.
- In the tunnel Classic, Leitstand and the sheet “Quantum” in Typ-79-C show when you will come out, roughly. In Typ-79-C
  and in Classic with the animation level “Full” the star streaks spin meanwhile. With “Reduce motion” the picture stands
  still.
- SC Cockpit reads the change of system from the location the game reports. There is no signal for the tunnel: it is
  recognized by the g-load jumping to about 204, the speed standing still and the quantum fuel falling.
- The remaining time is an estimate based on about 92 seconds per transit, rounded to five seconds. If it takes longer,
  it says “Exit is imminent”. If the entry was not seen, for example because you opened SC Cockpit inside the tunnel, it
  says “Duration unknown”.
- If you wake up in another system after dying, there is no message.
- Nobody feels the g-load of the tunnel. It does not count for the g display, the peak value and the curve in the flight
  recorder.
- To switch it off: Options, Notices, “Notice when the star system changes”. The display in the tunnel and the lines in
  the flight recorder stay. To see it: demo, showcases, “Jump tunnel” (shortened to 24 seconds there).

**Radar lock on us.** The game describes the light RADR only as “Radar / sensors”. Up to 5.21.1 it counted here as the
state of your own radar, and “Fault: Radar” appeared although everything on the ship worked. Very probably it means
something else: another radar has locked on to you. Since 5.21.2 all three views show it that way: the lamp lights up
yellow or red as the game reports it, and at most every 20 seconds the notice “Radar lock on us” appears. It no longer
counts toward the state of the ship.

- This reading is not yet confirmed with our own game. Two other projects arrived at it independently. A measurement
  log from a fight can settle it: it records every change of the lights.
- The game has no message of its own for a defective radar. Should the light mean that as well, “Radar lock on us”
  would appear then too. If the radar has no power, the systems still show it as “off”.

**Weapon messages.** The game turns its WPN warning light yellow even while all weapons report ready, during a quantum
jump as well as in normal flight in SCM mode. Two pictures from the game (F8C) show that, I do not know the reason. The
dashboard shows the notice just as the game reports it. “Check weapons” then only means that the yellow light is on in
the cockpit of the game. Whether a weapon is missing something is in the weapons list: it says “ready”, “not ready”
or “no power” for each weapon.

**Aborted quantum travel.** When a jump ends although the last report from the game still had at least five seconds
and 50 km to go, all views show a large red notice in the middle for three seconds: “Quantum travel aborted. Possible
interdiction”, with the remaining distance and the destination. With sounds on there is a warning tone, and the abort
is written to the log. The game does not report the reason: a Quantum Snare, an obstacle on the route and your own
abort in the game look the same to the dashboard. No notice appears when you end the jump from the dashboard, when
you leave the seat, or when the game was silent for more than ten seconds before. Only the device you pressed the
button on knows about it: a second device running SC Cockpit still shows the notice. Switch it off under Options,
Notices. This is only tested with the mock game: if the notice appears after a perfectly normal jump, switch it off
and report it.

**NAV mode does not become ready.** When the flight mode is NAV and the quantum drive is on, but the mode stays
unready far longer than the drive needs to spool (twice the spool time plus five seconds, at least 15 seconds), the
dashboard shows a subtle red “NAV mode not ready” with “Possible quantum dampening”: in the classic view in the notice
strip of the flight instruments, in the Leitstand in the strip above the header, in the alert list and as a mark at
the quantum drive. “NAV mode not reached” appears
when you choose NAV in the dashboard and the ship is still not in NAV mode six seconds later. This is an assumption:
telemetry has no signal for the victim of a dampener, and I could not check against the real game whether it keeps
the flight mode spooling. Switch it off under Options, Notices.

**Interdiction and EMP.** For Quantum Snare, Quantum Dampener and EMP the game reports nothing: not whether a device
is charging or running, and it accepts no commands for them. SC Cockpit therefore shows what the devices do in stock
condition, what the game reports around them, and a manual timer. All of this only appears in one of these ships:

| Ship | Device | Range | Times |
|---|---|---|---|
| RSI Mantis | Reynie QED, snare and dampener | snare 20 km, dampener 12 km | snare: charge 90 s, discharge 30 s, cooldown 1 s |
| RSI Scorpius Antares | Tidelock QD (dampener) and Magstrand EMP Generator | dampener 5 km, EMP 1,100 m | EMP: charge 22 s, cooldown 16 s |
| Aegis Sabre Raven EX | Vertine QD (dampener) | 4.75 km | |
| Mirai Guardian QI, also Wikelo Special | Captor QD (dampener) | 4.5 km | |
| Drake Cutlass Blue | Burke QD (dampener) | 4 km | |
| Aegis Vanguard Sentinel | REP-VS EMP Generator | 900 m | charge 26 s, cooldown 40 s |
| Aegis Avenger Warlock | REP-8 EMP Generator | 750 m | charge 20 s, cooldown 22 s |
| Anvil Hawk | TroMag Burst Generator | 750 m | charge 12 s, cooldown 12 s |
| Aegis Sabre Raven | 2 × TroMag Burst Generator | 600 m | charge 15 s, cooldown 12 s |
| Tumbril Cyclone AA | TroMag Burst Generator | 400 m | charge 12 s, cooldown 6 s |

- **Where:** Leitstand: a tab “Interdiction” (“EMP” on ships that only carry an EMP) with four fields: device, range
  as a top view, manual timer, “Before triggering”; in the system schematic the circuit Q9 carries the device. Classic
  view: the window “Interdiction and EMP” in Combat, in place of the missiles (show them again under Options, Windows).
- **Stock values** come from the 5.0 game data. These mounts are fixed, only the two EMPs of the Sabre Raven can be
  swapped: if you fitted something else there, the values are wrong.
- **The manual timer** only runs in the dashboard. Tap “Charging started” when you charge in the game, “Triggered”
  when you trigger, and “Switched off” when you switch the snare off. It counts down charging, discharging and
  cooldown by itself. The dampener has no charge time, its timer only shows since when it runs. The keys send nothing
  to the game. The state survives a reload of the page; another ship starts at zero.
- **Live from the game** are only weapon power, quantum drive, armistice zone and flight mode. Only the armistice
  zone is rated: the devices cannot be used there. Whether they depend on weapon power or flight mode I could not
  establish, so these values carry no rating.
- **“Check manually”** means the game does not report it. The snare checks 30 km around itself for armistice zones,
  the dampener 4 km; if that overlaps a zone, the device does not start. An EMP also hits your own wingmen.
- **“Auto” does not switch** to the Interdiction tab, because the game reports no mode for it. You choose it yourself.
- **Not covered:** ships you fit such a device to yourself, and point defense (PDC).

**Top view of the ship.** The game reports only the class name of the ship, not its shape. Since 5.7 SC Cockpit
therefore brings simplified outlines of its own: the contour from above, bow up, with a few lines. You find them in the
Leitstand on the “Leitstand” sheet (drawing with shield faces and hull), on the Combat sheet (field “Shield, top view”,
the ship in the ring of its shield faces) and on the Flight sheet (“Doors and hatches”), and in the classic view in
“Shields and damage” (with the areas of the systems) and “Doors and hatches” (with the door marks).

- **Ships with an outline of their own**, 232 of the 343 ships and vehicles in 69 drawings: Aegis Avenger, Eclipse,
  Gladius, Hammerhead, Idris, Reclaimer, Redeemer, Retaliator, Sabre, Vanguard. Anvil Arrow, Asgard, C8 Pisces, Carrack,
  F7 Hornet Mk I and Mk II, F8 Lightning, Paladin, Terrapin, Valkyrie. Argo MOLE, RAFT. C.O. Mustang, Nomad. Crusader
  Ares, Hercules, Intrepid, Mercury Star Runner, Spirit. Drake Buccaneer, Caterpillar, Corsair, Cutlass, Cutter, Golem,
  Herald, Ironclad, Vulture. Gatac Syulen. Greycat ROC. MISC Fortune, Freelancer, Hull A, Hull C, Prospector, Reliant,
  Starfarer, Starlancer. Mirai Fury, Guardian, Razor. Origin 100 and 300 series, 400i, 600i, 890 Jump. RSI Apollo,
  Aurora Mk I and Mk II, Constellation Mk IV, Mantis, Meteor, Perseus, Polaris, Scorpius, Ursa, Zeus Mk II. Tumbril
  Cyclone.
- **One drawing serves the whole series**, for example all Cutlass, all Constellation Mk IV, or C2, M2 and A2. Where
  variants differ clearly there are two: Hornet Mk I and Mk II, Sabre and Sabre Firebird (also for Peregrine and
  Raven), Freelancer and Freelancer MAX. Smaller differences are not drawn, such as the add-ons of the Super Hornet
  or the Mustang Gamma.
- **All others** keep the generic outline as before. The Leitstand then says “Schematic outline” below it instead of
  “Simplified outline”. That also applies to five variants whose shape does not fit their series: ROC-DS, Golem OX,
  Fury LX, Fury MX and Constellation Mk V Centaurus.
- **Simplified means** drawn by hand and by eye, not to scale. Length and beam next to it still come from the ship
  data. The areas of the systems in “Shields and damage” are placed schematically inside the outline, not where the
  components sit in the ship.
- No pictures or models from the game are included. The drawings are fan work without approval by Cloud Imperium,
  see `lizenzen\UMRISSE.txt` (in German).


**Damage on the ship outline.** Since 5.14 the top view in all three views shows the state of the ship as far as the
game reports it, and an estimate beyond that:

| What | Source | How it looks |
|---|---|---|
| Seven systems: radar, shield generator, power plant, cooling, weapons, quantum drive, thrusters | warning lights of the game | area inside the outline filled: orange for a notice, red for a fault. It flashes when the light in the game flashes. A system that is switched off has a dashed border in Leitstand and Typ-79-C. Since 5.21.2 the radar only knows “on” and “off”, see “Radar lock on us” |
| Hull as a whole | the game's value for the whole ship | border of the outline: in Classic and Leitstand orange below 50 and red below 25 percent, in Typ-79-C below 60 and below 35 percent. Classic adds cracks |
| Hit side: bow, stern, left, right | estimated | side hatched: orange once it has lost a tenth of its share of the hull, red from half. Below it says “Hit side estimated” |

- **Why estimated:** in its own hologram the game colors single parts such as a wing or the bow. It does not hand out
  that information, nor the direction of a hit or the state of the armor. It reports the hull as one number and the
  shield per face.
- **The rule:** when the hull drops, the loss counts toward the shield faces that dropped in the last one and a half
  seconds (the bigger the drop, the more) or are empty. If the game reports the shield drop shortly after the hull,
  the loss waits half a second for it. Without any clue, for example after a collision, with an unchanged shield or
  when all faces are empty, the loss stays without a side: then only the border shows it.
- **Two, one or four faces:** a ship with four shield faces shows four sides, one with two shows the front and the
  rear half. With a single face all around there is no side.
- **Repair:** when the hull rises again, all sides shrink in the same proportion. At 100 percent the picture is clear.
- **What the device remembers:** the sides belong to the device and to the ship class. They survive reloading the
  page, switching the view and leaving and re-entering the ship, as long as the browser stays open. Whatever happened
  to the hull in between counts without a side. A tablet that joins after the hit therefore shows less than one that
  was there.
- **Where it can be wrong:** when projectiles pass the shield without lowering it, or when the game reports shield and
  hull far apart in time. The rule has not been tested with the real game yet.
- **Switching it off:** Options, Appearance, “Damage on the ship outline”. “Systems only” shows just what the game
  reports. “Off” leaves the ship outline neutral; numbers, shield ring and the list of systems stay.
- The areas of the systems are placed schematically inside the outline, not where the components sit in the ship.

**Reduced combat view (test feature).** Since 5.17 the tabs “Combat” and “Turret” have a second version with a few
large values that can be read at a glance in a fight. Since 5.19 it is on by default, for existing profiles too. You
switch back to the familiar view in the menu: Options, “Test features”, switch off “Reduced combat view”. The switch
belongs to the profile and therefore applies in all three views. Switched off, everything is as it was before 5.17. If
you already used the switch in 5.17 or 5.18, your choice stays.

- **What it shows:** the ship stands large in the center inside its shield ring, with each shield face's level as a
  large number. Next to it are a few large values: the hull with its change over the last ten seconds (“−16% in 10 s”
  or “Stable”), the total shield (in Leitstand and Typ-79-C with the weakest side), “Weapons ready” (how many of the
  reported weapons report ready), flight mode, in Combat decoys and noise, in Turret the journey instead, and the
  boost as a bar. Added to that are the warning lights the game currently reports as a caution or a fault. In the
  Leitstand they are in the alerts on the left as always. The missile warner sits small beside it. The missile
  warning itself stays as it is. If the game is silent for more than ten seconds, a missile warning is withdrawn
  (since 5.15.2). The display then gives no all-clear: the missile warner says “No data” instead of “No threat”, and
  where there is no warning light to name, it also says “No data”.
- **Turret:** where Combat shows decoys and noise, Turret has shown the journey since 5.19: “Arrival in” with the
  destination below it and “Distance left”, with the state of the drive below it while aligning and during the jump.
  As in the familiar Turret view, everyone at a gun sees where the jump goes and how long it still takes. The game
  reports arrival and distance only during the jump, and the destination while aligning and during the jump and only
  if it has a name. Otherwise the fields show “—” and, without a jump, “no destination”. No limit colors these two
  fields.
- **Typ-79-C:** Combat and Turret then have an additional first sheet “Overview”. The familiar sheet (“Weapons” or
  “Turret”) stays as the second: a second tap on the tab or the sheet marker switches to it. While the overview is
  shown, the small missile warner stands in the window “Ship”, where the ship picture normally is. That way the ship
  is on the screen only once. At the top of the sheet is a line with the stock armament. During a missile warning the
  large banner lies on that line, so it covers none of the large values.
- **Leitstand:** the system schematic stays on the left. On the right are the fields “Shield” with the large top
  view, “Combat values”, “Missile defense” and “Boost”.
- **Classic:** Combat and Turret then have an arrangement of their own: a large “Shields and damage”, next to it
  “Missile defense” and the new window “Combat values”. All other windows start switched off there and can be shown in
  the options under “Windows”. The profile remembers selection and arrangement separately from the familiar one, which
  stays untouched. Messages appear in the free corner of the large window instead of over the middle of the screen. On
  a small screen such as a phone the three windows are stacked, with “Shields and damage” at its usual size.
- **Warning thresholds:** switched on, the options show five rows with two limits each. A value turns yellow once it
  drops to the first limit and red from the second:

  | Value | yellow at | red at |
  |---|---|---|
  | Shield per side, also “Shield total” | 40 % | 15 % |
  | Hull | 80 % | 40 % |
  | Decoys | 12 | 5 |
  | Noise | 2 | 0 |
  | Boost | 35 % | 15 % |

  “At” means: at this value or below. What is compared is the whole number shown on the screen. Red is never above
  yellow: if you push one limit past the other, the other moves along. “Reset limits” restores the defaults. The limits
  only color the reduced combat view. All other windows and sheets keep their fixed limits. On the boost bar two marks
  show where the limits are. Decoys and noise are shown in Combat only, so their limits have no effect in Turret.
- **Not color alone:** a yellow field also has a small filled square in its corner, a red one a thicker frame and a
  square that blinks about once a second. The number itself stands still. At the shield faces the number then has a
  colored background in the Leitstand, in Typ-79-C a square stands next to the name of the side, and in Classic the
  ring shows the level in segments as usual.
- **What no limit colors:** “Weapons ready”. How the game reports “ready” with heat or an empty capacitor has not been
  observed in the real game yet. The flight mode only turns yellow while NAV mode is still spooling.
- **Why a test feature:** arrangement and default limits have not been tried in the real game yet. That still holds
  now that it is the default since 5.19. The feature may change or be removed again in a later version. It brings no
  new sounds, and like every view it sends nothing to the game by itself.


## Flight recorder

Since 5.21 SC Cockpit keeps the last minutes of your own flight data: one reading per second, plus a list of events
with their time. After a death it shows what happened before. It works the same in all three views and always
records, even while its window is closed.

**Opening it.** In every view the button sits next to the buttons for the options and the lock:

| View | Button |
|---|---|
| Classic | “Flight recorder” in the header, to the left of “Options”. On a large screen in portrait format and in small landscape windows (tablet, phone held sideways) the button shows only its icon, the curve |
| Leitstand | the icon with the curve at the right of the tab bar, to the left of the lock |
| Typ-79-C | the field “Flight Recorder” in the window “Account and network”, to the left of “Lock” |

In every view also: Options, “Flight recorder”, “Open flight recorder”. “Close”, Esc or a tap next to the window
closes it again. The button only displays and sends nothing to the game, so it also works with the lock on.

**The window.** On the left is the list of events with their time, the newest at the bottom: warnings in yellow,
danger in red. To the right are 13 curves over the chosen length, each preceded by its name and latest reading:
speed, boost, G-load, altitude, hull, shield (dashed: the weakest shield face), gunfire, weapons ready,
countermeasures (decoys, dashed: noise), powered systems, health, server FPS and ping. Above the curves every event
has a mark at its moment: a dash for a note, a yellow triangle for a warning, a red diamond for danger. On a narrow
screen the list and the curves are stacked.

- **Cursor:** a tap on an event or into the curves holds that moment. The values in front of the curves then show the
  readings of that moment, with the time above them. With a mouse, moving over the curves is enough. “Release cursor”
  shows the latest state again, in the death recording the last one before the death.
- **Warning band:** if a missile is incoming while the window is open, the top of the window says so.
- **No data:** if the game has been silent for more than ten seconds, the top of the window says “No data”, and the
  subtitle says since when. This also applies in the middle of a missile warning: the warning band does not simply
  vanish then, because only the game can give the all-clear. When the game reports again, the gap is in the list
  (“Gap in the recording: 16 s”). While the window shows the recording up to the death, the band names the duration itself
  (“No data for 12 s”): it refers to the game at this moment, not to the recording.
- **Gaps:** where the game reports no value (on foot, in the menu), the curve has a gap. During quantum travel the
  speed is left out of its curve, it would flatten everything else. G-load and gunfire show the peak of each second,
  everything else the reading at the end of the second.
- **Covered window:** since 5.21.2 it also records while the game or another window lies over the cockpit. Until then
  that time was missing. If the browser stops the page completely (some do so after a few minutes to save power), a
  gap remains, and the list says so.

**What the list contains.** Missiles (locked on, incoming, all clear), “Radar lock on us”, hit warning and proximity warning, hull hits
with loss and remainder, repairs, shield faces below 30 % and collapsed, faults of the systems, weapons not ready and
ready again, decoys and noise released, power plant and engines off and on, flight mode, quantum travel with
destination, end or abort, jump tunnel and change of star system (since 5.23), landing and lift-off, hydrogen below 20 %, quantum fuel below 15 %, injuries, blood
oxygen, server FPS below 8, ping above 250 ms, entering and leaving a vehicle, “Incapacitated”, “Died” and appearing
in the universe. If no data arrives for more than ten seconds, that is listed too. What comes in bursts grows into
one line, for example “Hit warning, 4 times”.

- Of the systems' warning lights only the red faults count. As far as observed, the game also sets the yellow notices
  when nothing is wrong, for example on the weapons. They are therefore not in the list.
- “Radar lock on us” is not a fault: that is how SC Cockpit has read the light RADR since 5.21.2, see “Radar lock on
  us”. Several times with at most twenty seconds in between are one line (“Radar lock on us, 3 times”).
- In NAV mode weapons that are not ready do not count: the game reports them that way although nothing is wrong (since 5.22).
- A system that is just being switched on first lights up red in the game, the shield for up to seven seconds. It counts as
  “off” for that time, at most fifteen seconds and not after a hit (since 5.22, in all views).
- Systems briefly light up red while power is switched. A fault is therefore only listed once it
  has stood for five seconds, with the time it began. After a hit or hull loss within the last ten seconds it is
  listed at once (since 5.21.1).
- Hydrogen only counts while power plant and engines are running and the value stays low for three seconds: with the
  ship off, the game reports an almost empty tank, whatever is in it (since 5.21.1).
- “Countermeasures restocked” compares with the stock five seconds after boarding: until then the game is still
  counting it up (since 5.21.1).
- The list only contains what the game reports about your own ship and your own character. Who shot at you, with what
  and from where, the game does not report.

**After a death.** When your character dies, the state up to the death is kept as a recording of its own. The button
gets a mark at once, and as soon as the view's death scene is over, the window appears by itself with this recording:
the subtitle reads “Up to your death at …” with ship and place, the list gives each event's distance to the death,
and the last line is “Died”.

- Switch it off: the switch “Show after death” at the bottom of the window or in the options under “Flight recorder”.
  The mark on the button then stays until you have looked at the recording.
- If you do not touch the window that appeared, it closes by itself as soon as your character sits in a vehicle again
  after waking up.
- If the options or another window are open at that moment, nothing appears. The mark stays.
- In Typ-79-C the screen stays dark after the death scene until the game reports life again, and then powers on
  anew. During that time the window that appeared lies above the dark screen. Nothing on the screen itself can be
  tapped for that long, including the flight recorder's button: the options (key M) still open it.
- “Live” and “Last death” at the top of the window switch between the running recording and the death recording. It
  is kept until the next death, for one hour at most.

**Length.** Options, “Flight recorder”: 1 minute, 5 minutes (default) or 10 minutes. Anything older drops out. The
choice is stored in the profile and applies in all views.

**Saving.** “Save report” stores an HTML file: the curves as a picture, the events and all readings as tables. It
contains no scripts and loads nothing, any browser opens it. “Save image” stores the curves with the events as a PNG,
1600 pixels wide. Both go through your browser's download and end up in its download folder, the file name gives date
and time. The files name your ship and, for a death recording, the place, but not your character's name. Saved files
cannot be opened in the cockpit again.

**Where the recording stays.** In the browser's session storage on the device that shows the view. That is why it
survives reloading and switching the view. It ends when you close the browser tab or the window with the cockpit, and
at once with “Clear recording” in the options. If the browser brings back a closed tab, it can bring back this storage
too: even then nothing gets older than the chosen length, and the death recording no older than one hour. The program
itself stores none of it, and none of it goes to the network. Every device records for itself: a tablet that joins
later starts anew. Demo data is not kept beyond a reload.

**The small flight recorder** in the classic view (window “Flight recorder”) and in the Leitstand (sheet Quantum)
still shows four curves: speed, altitude, G-load and hull, since 5.21 over the whole chosen length. A tap on it opens
the large window.

With the real game the flight recorder ran for the first time on 30 December 2026: the recording and the recording up
to the death are right. Hits in combat have not occurred there yet: see “State of testing”.


## Options

Since 5.13 all three views have the same menu: a panel at the right edge, with the display still visible next to it.
In the classic view the button “Options” opens it, in the Leitstand the button with the three bars, in Typ-79-C the
field “Menu” in the window “Account and network” or the key M. Esc closes it, in Typ-79-C a second M does too. At the
top is a jump bar with all sections: a tap jumps there. Every change applies at once.

| Section | Content |
|---|---|
| Profile | choose, rename, copy, “Reset this profile” |
| Language | Automatic, Deutsch or English |
| View | Typ-79-C, Leitstand or Classic, plus “Ask for the view at startup” |
| Windows, Arrangement, Automatic switching | Classic and Leitstand only, see there |
| Appearance | color (Classic) or color scheme, graphics quality, resolution and anti-aliasing (Typ-79-C), then update rate or frame rate, “Set to economical”, “Damage on the ship outline” (Off, Systems only, Systems and hit side), sounds and “Toggle full screen” |
| Animations | Classic and Leitstand: level Off, Subtle or Full. Typ-79-C: “Reduce motion” and “Screen noise”. All: “Pulse animation” and “Picture glitch on hits” |
| Controls | “Tabs also switch the ship”, “Lock controls” |
| Notices | defense hint on missile warning, warning when mining or salvaging without power, warning when quantum travel is aborted, notice when NAV mode does not become ready, “All-clear when a fault is fixed” (see “Fault cleared”), “Notice when the star system changes” (see “Travel to another star system”), the prompt “Landed. Service?” (only in armistice zones, anywhere or off), AFK reminder |
| Pre-flight check | “Pre-flight check on the ground” (on by default), “Notice on takeoff with a red line”, a switch per line, per value the limits “yellow at” and “red at” with “Reset limits”, plus the list “Saved references” with “Forget this reference”. See “Pre-flight check” |
| Flight recorder | “Open flight recorder”, recording length (1, 5 or 10 minutes), “Show after death”, “Clear recording”, see “Flight recorder” |
| Test features | new and not yet proven in the real game: “Reduced combat view” (on by default since 5.19; switched off, Combat and Turret show the familiar view) and, while it is on, its warning thresholds (per value “yellow at” and “red at”, plus “Reset limits”). See “Reduced combat view (test feature)” |
| Connection and demo | the state of the connection in one sentence, on the PC the passphrase by hand, “Show demo data”, and in the demo showing death, a missile warning, a hit from the side and a ship with interdiction |
| Program, Discord, Updates | on the PC only: network mode (with a warning you confirm), full screen, opening the dashboard when the program starts, actions, “Evaluate the game's Game.log”, monitor, connect tablet, diagnostics, measurement log (off by default, stays on this PC, no names, balance or location), how the credentials are stored, “Open setup”, plus “Set up Discord” and the updates |
| Info | version, state of the game data, fonts and licenses |

Good to know:

- **Update rate** in Classic and Leitstand is how often the view fetches and draws new data (5, 10 or 20 times a
  second). **Frame rate** in Typ-79-C is how often the graphics compute a frame (15, 20 or 30 times). The line “Now:
  …” below it shows what is really happening at the moment.
- **“Set to economical”** sets everything to the most economical setting and lists what it changed. Classic and
  Leitstand: animations off, update rate 5. Typ-79-C: quality “Economical”, resolution at most Full HD, anti-aliasing
  off, frame rate 15, “Reduce motion” on, screen noise off, pulse animation off. “Undo” restores the previous state as
  long as the page stays open.
- **“Pulse animation”** (on by default): in Classic and Leitstand the heart next to the heart rate beats, and only at
  the level “Full”. In Typ-79-C the heart line runs in the window “Pilot”; switched off, it says “Heart line off”. The
  heart rate as a number stays in any case.
- **“Lock controls”**: keys send nothing to the game, the tabs stay free. The “Lock” buttons in the header of the page
  and on the screen of Typ-79-C are still there.
- **“Show demo data”** reloads the page in Classic and Leitstand, not in Typ-79-C. If the program itself runs in demo
  mode, the switch is fixed to on.
- **“Network mode”** (with a warning since 5.15.0): a tap on the switch first shows the warning that network mode is
  not encrypted. Only “Understood, switch on” switches it on. Switching it off needs no confirmation. See “Tablet and
  phone”.
- **“Evaluate the game's Game.log”** (since 5.15.0, off by default): switched on, SC Cockpit reads along in the game's
  log, for equipment and injuries under “On foot”, purchases and sales in the ledger, new blueprints and destroyed
  ships. Switched off, it opens neither the `Game.log` nor the game's older logs, not even for “Save diagnostics”. The
  switch takes effect at once, without a restart. If you come from an older version, your setting stays: reading was
  on there.
- **“Open setup”** shows the setup from the first start again, with your current settings. “Close” takes you back to
  the view.


## Classic view

As in version 4: the view bar with “Auto” at the top, the windows of the view below. The options are the same in all
views, see “Options”. Only Classic and Leitstand have the sections Windows (show and hide per view), Arrangement
(“Move windows” starts edit mode; in the Leitstand the sheets are fixed, and the two sections only explain why) and
Automatic switching (which views “Auto” may choose by itself). Whether a tap on a tab also switches the ship is under
“Controls” since 5.13.

**The figure under “On foot”** has been a hologram since 5.11: a person in a combat suit seen from the front, in the
chosen color, on a round glowing base. It is a flat picture and does not rotate. The labels point to head, torso, arms
and legs. An injured body part turns yellow (minor), orange (moderate) or red (severe), and a severely injured one
blinks as well. A body part without armor is drawn dimmer. SC Cockpit reads injuries and armor from the `Game.log` if “Evaluate the
game's Game.log” is switched on (Options, “Program”; off by default since 5.15.0). Otherwise the field says that
reading is switched off.
With the animation level “Full” a band of light travels through the figure, otherwise it stands still. The Leitstand
shows the same figure in its colors, Typ-79-C in the chosen color scheme. Where the drawing comes from is described
under “Licenses”.


## Leitstand view

The Leitstand has everything the classic view has: the same tabs from Flight to Inventory, the
same values, keys, options, cards and warnings. Since 5.6 every tab is a fixed sheet, drawn like a technical drawing:
frame, registration marks at every field, dot grid and title block. In front is the “Leitstand” tab with the overview.

**The main display** is on the left of every sheet, in portrait at the top: the header (ship with dimensions, role
and seat; location with jurisdiction; mode with the connection state), the tab bar, the alerts and the system
schematic (power plant, main switch and busbar with the circuits for coolers, shields, life support, thrusters,
weapons, sensors, gravity and quantum drive, with the tanks below; the circuit Q9 is a reserve and carries the device
on ships with a quantum disruptor or EMP). Only On foot, Trading and Inventory use the whole sheet and show their
largest field there instead.

**The fields of the tab** are on the right, in portrait at the bottom:

| Sheet | Fields |
|---|---|
| Leitstand | top view of the ship with shield faces and hull, polar plot of the shields, instruments, Quantum with drive and destination. On the ground the checklist with the pre-flight check takes the place of “Quantum” |
| Flight | instruments, flight control, doors and hatches, pilot, checklist (on the ground the pre-flight check) |
| Combat and Turret (default since 5.19: reduced combat view) | shield with a large top view of the ship in the ring of its shield faces, combat values (in Turret with arrival, destination and distance left instead of decoys and noise), missile defense, boost, state |
| Combat, familiar view (reduced combat view off) | weapons, top view of the ship in the ring of its shield faces, missiles, missile defense, state |
| Interdiction or EMP (only on these ships) | device with stock values, range as a top view, manual timer, “Before triggering”, state |
| Turret, familiar view (reduced combat view off) | weapons, polar plot of the shields, quantum drive with a large arrival time, state |
| Scan, Salvage, Refuel | the field of the mode with its drawing and buttons, instruments, state |
| Mining | the Mining field with its buttons, polar plot of the shields, instruments, state |
| Quantum | quantum drive, ship data, tanks, flight recorder, state |
| On foot | character and equipment, actions, environment, performance, server, session, account |
| Trading | trade potential, trading logs, finances, account |
| Inventory | blueprints, ships, account |

At the bottom right every sheet has the tracked contract and the title block, below them the row of keys: gear,
lights, doors, locks, shields, weapons, thrusters and quantum. The Flight sheet has flight mode and VTOL there instead
of shields and weapons, which you switch in the system schematic. “State” sums up hull, stock armor and shield, shield
with its charge rate, hydrogen with its range, quantum fuel and the last damage. “Account” shows balance, change
since start, jurisdiction, CrimeStat and armistice zone.

- **Auto** shows the “Leitstand” sheet in flight and otherwise follows the mode in the game. Switch this off under
  Options, Automatic switching, “Show the overview in flight”; Auto then shows the “Flight” sheet in flight.
- **Switching in the schematic**: tapping a circuit switches it where the game offers that. The main switch turns on
  with one tap and must be held to turn off.
- **The sheets are fixed.** Every value has its place, nothing can be moved or hidden. The classic view has movable
  windows.
- **Cards**: the landing prompt and the defense hint for a missile lie at the bottom right over contract and title
  block. On the Combat sheet the hint is in the “Missile defense” field.
- **Portrait and landscape** each have their own layout. The sheet is scaled as a whole. If it would get too small,
  it takes the full width and the page scrolls. “Always show the whole sheet” (Options, Appearance) never scrolls,
  at the price of smaller type.
- **Phones**: below 640 points of width only the “Leitstand” tab is a sheet. Flight to Inventory show their windows one
  below the other there, and “Auto” shows the Flight windows in flight.
- **Colors** are fixed: amber means caution, glowing red means fault. Shield faces turn amber below 60 % and red below
  25 %, the hull below 50 % and 25 %, the tanks at 40 % and 15 %.
- **Font**: B612, designed for cockpit displays. It ships with the program; nothing is loaded from the net.

The draft of the “Leitstand” sheet shows two situations, near a planet and in open space. Landscape, tablet, the
sheets Flight to Inventory and all other states
(landed, on foot, fault, no game) are derived from it.


## Typ 79 view (version 2)

Typ-79-C is a flat panel in the style of old shipboard computers: a narrow frame, turquoise lettering on black, fine
technical graphics. Instead of turquoise you can choose from eleven more color schemes (Options, Appearance). It is version 2 of the interface and sits next to Classic and Leitstand. It is drawn for a
large screen, that is a second monitor from Full HD up, in landscape or portrait. You operate it on the screen. The
two other devices of the series, Typ-79-A with a green picture tube and Typ-79-B with four picture tubes, are gone.

**Nine windows** are always on the screen; the sheet in the middle changes with the tab:

| Window | What you see |
|---|---|
| Ship | top view inside the shield ring, dimensions, mass, cargo, hull, shield, crew, speed and quantum range as stock values |
| Systems | the nine system groups with their state, below them the game's ten warning lights |
| Pilot | heart line, pulse, health, oxygen, body temperature, food, water |
| Environment | temperature and breathable air at your character's position, plus location, jurisdiction, CrimeStat, armistice zone, pressure, gravity, radiation |
| Sheet | the large graphic of the tab, next to it panels with lists and tiles, at the bottom the message line |
| Contract | teletype, objectives, time left, client and name of the tracked contract |
| Readings | the numbers and bars that belong to the sheet |
| Quick commands | sixteen commands of the sheet and the emergency exit |
| Account and network | balance, server, the game's frame rate, packet loss, session, state of the picture, plus Flight Recorder, Lock, Menu and Sound |

In landscape Ship, Systems, Pilot and Environment are on the left, Sheet and Contract in the middle, Readings, Quick
commands and Account on the right. In portrait the sheet is on top across the full width, the other windows below it
in two columns. The format changes by itself when you rotate the monitor or move the window.

**Tabs and sheets.** There are the same twelve tabs as in the other views. One tap selects a tab. If it has several
sheets, a second tap on the same tab turns to the next one, and the sheet marks at the top of the sheet select
directly.

| Tab | Sheets |
|---|---|
| Auto | follows the mode in the game |
| Flight | Situation: the flight instrument with compass ring, speed, altitude, climb rate, G load and boost; next to it assists and ship data, on the ground with the pre-flight check as the first page |
| Combat | Weapons: missile warner, ship weapons with stock values, firepower by range, missiles, countermeasures. On ships with a jamming device or EMP also Interdiction or EMP |
| Turret | Turret: like Combat, with the turret's commands |
| Scan | Scan |
| Mining | Mining |
| Salvage | Beam, with the commands for beam, modifiers, spacing and tractor beam |
| Refuel | Tanks |
| Quantum | Path: star streaks, destination, arrival, drive, spool and calibration; next to it drive data and trip and session |
| On foot | Body: the figure as a hologram with armor and injuries, next to it equipment and emotes; Environment |
| Trading | Routes, Log, Finances |
| Inventory | Blueprints, Ships |

Since 5.19 the sheet “Overview” of the reduced combat view comes first in Combat and Turret by default; the sheets
of the table follow as the second. It can be switched off under Options, “Test features”, see “Reduced combat view
(test feature)”.

**What the graphics show and what they do not:**

- **Flight**: the sheet “Situation” is a flight instrument, laid out like the one of the classic view and drawn in
  the style and the color scheme of the device. In the middle is the compass ring. Its rose turns with your heading,
  the marker at the top shows where you are flying. Inside the ring are the heading as a number, the flight mode,
  the speed large in m/s and small in km/h, and a speed bar with the mark for SCM. Two arcs in the ring: on the left
  the G load with a marker for the peak (yellow from 4 g, red from 7 g), on the right the boost reserve (yellow
  below 35, red below 15 percent). The tape of the height above ground runs on the left, the tape of the climb rate
  on the right. Four fields at the bottom: G load with peak, radar altitude, air density and boost. Below the ring
  is the celestial body you are near, otherwise “Open space”.
- **Flight in open space**: the game reports a heading only near a celestial body. In open space the rose stands
  still and dim, and a dash stands in place of the heading.
- **Stars behind the flight instrument**: they fly past the ship with your speed. When the ship stands still, so do
  the stars and the decorative ring that circles the instrument.
- **What the game reports about motion**: speed (without direction), heading, climb rate, altitude and height above
  ground. It does not report sideways or backward motion, pitch or roll, so the instrument does not show them. The
  flat grid of 5.10 to 5.11 is gone.
- **Weapons**: live, the game only reports name, power, readiness and weapon group for each weapon. Size, alpha
  damage, DPS, sustained DPS, range, projectile speed, rate of fire and damage type are stock values from the game
  data 5.0. The dashboard cannot detect modifications. The total and the chart “Firepower by range” apply to the
  selected weapon group, or to all weapons if there is none.
- **Small numbers** at the edges are real values, such as packet sequence, session time and date. What is only a
  drawing is labelled “Schematic”. What the game does not report is shown as a dash.

**Panels next to the graphic.** The tiles of the assists (coupling, G-safe, speed limiter, ESP and the others) and of
the emotes switch when tapped, one action per tap. Lists turn pages with the fields at their lower edge.

**Quick commands.** Every sheet has up to sixteen commands in the window “Quick commands”. A field shows the state as
far as the game reports it, and “N/A” when the command is not available right now.

- One tap triggers exactly one action. Typ-79-C never sends anything by itself.
- **Hold**: emergency exit and eject only trigger after you have pressed for one and a half seconds, “Jettison
  cargo” after one second. Let go earlier and nothing happens.
- **Lock**: with “Lock” on, commands, tiles and lists send nothing until you release it. Tabs, sheets and options
  stay free. This helps against accidental taps on a touch screen.
- **Menu** opens and closes the options, **Sound** switches the sounds. Both are next to the lock in the window
  “Account and network”.
- **Keyboard**: left and right arrow change the tab, up and down the sheet, M opens and closes the options, Esc closes
  them. No key of the keyboard sends a command to the game.

**What happens by itself:**

- **Power-on**: the picture starts up, the computer reports the version, the state of its data, the profile and the
  connection.
- **New contract**: it comes in as running text on the teletype in the window “Contract”. A tap on the teletype
  writes the tracked contract once more.
- **System lines**: when the teletype has nothing to report, it writes a dim line about once a minute, with a tag in
  front. Some are about the device itself (SYS, MEM, BUS, CLK, TTY, DBG, I/O), the others sound like the technology
  of Star Citizen (NAV, IFCS, AVI, MFD, HUD, MOBI, COMM, REG, ATC, SIG, LOG), such as “NAV · OM TABLE LOADED · 6
  MARKERS” or “MOBI · JOURNAL INDEXED · 48 ENTRIES”. There are 69 different ones. These lines are invented, and so
  are their numbers. They say nothing about your ship, your character, your contract or the connection and never
  appear in yellow or red. About a component that the display monitors, a line says at most that a series of
  measurements was filed (tag LOG), never how the component is doing. Lines about the technology of a ship only come
  while you sit in a vehicle. At most three of them stand below the real lines, and the next real message clears
  them away. None appear during power-on, during death, under a banner or with “Reduce motion”. They make no sound.
- **Who reports**: on the screen the device speaks. A fault is reported by “the onboard system”, an action is
  rejected by “the system”. In both cases this means what the game reports. Where the game does not report
  something, the screen says “not tracked” or “unknown”.
- **Quantum travel**: on the sheet “Path” fine star streaks start from the centre of the picture while aligning and
  get longer and faster during the jump. Without a jump the stars stand as dots. The centre shows the target marker,
  with destination and remaining distance below it.
- **Missile warner**: the ship is fixed in the window on the left. The sheets Combat and Turret therefore do not show
  it a second time, but a missile warner with a sweeping beam and your own position in the middle. The game does not
  report the direction of a missile.
- **Banners**: “Missile incoming” (red, the whole picture turns red and pulses once a second), “Missile locked on
  us” (a narrow yellow line), “Quantum travel aborted”, a fault in power, weapons, thrusters, shield generators,
  cooling or quantum drive, and the warning when mining or salvaging without power. When a fault is over, a narrow line
  in the color of the scheme follows (since 5.22, can be switched off). The warning lights in the
  window “Systems” light up as well. Notices, “Radar lock on us” and “NAV mode not ready” run as a line on the teletype. Yellow means
  notice, red means fault. Nothing blinks faster than once a second. A large banner never covers anything
  you can tap: lists and tables move down below it, and on Flight, Quantum, Scan, Mining, Salvage and Refuel it sits
  inside the graphic. The picture shown on death lies over the sheet, and whatever it covers cannot be tapped for
  that time.
- **Defense hint and service** (since 5.13): below “Missile incoming” and “Missile locked on us” the banner says what
  to do, depending on the stock of Decoy and Noise, and what is left on board. The teletype writes the single steps,
  at most every 20 seconds. After landing a yellow banner shows “Landed. Service?” for eight seconds with what is
  missing, and the teletype names the values: once per landing and at most once a minute. You book the service in the
  mobiGlas. Both are set under Options, Notices.
- **Temperature and breathable air**: in the window “Environment” the two fields turn yellow when it is colder than
  −20 or warmer than 40 °C at your character's position, or when the air is not breathable. The same reading is
  shown small in the header of the classic view and in the title block of the Leitstand. The game does not report a
  fire on board: the reading can be an indirect sign of one. It is untested whether the temperature really rises in
  a fire and whether the game reports the cabin's values while you are seated.
- **Death**: the heart line goes flat, the picture flickers red and collapses into a line and a dot. When you are
  alive again, the device powers on anew. The flicker is slow on purpose, at most two dips a second. If you are
  sensitive to flicker, switch on “Reduce motion”: the picture then stands still.
- **Without the game** the device shows the state of the connection, dashes instead of values and “N/A” on the
  commands. Trading and Inventory work all the same.

**Options** (field “Menu” or M): the same panel with the same sections as in the other views, see “Options”. Only
Typ-79-C has, under “Appearance”, the color scheme (turquoise and eleven more), the graphics quality (Automatic, High,
Medium, Economical), the resolution (Automatic, Full HD, WQHD, 4K), anti-aliasing and the system lines in the
teletype, and under “Animations” the switches “Reduce motion” and “Screen noise”. Windows, Arrangement and Automatic
switching do not exist here.

Good to know:

- **Color scheme** (turquoise by default): Turquoise, Classic, Hornet, Green, Lime, Blue, Indigo, Violet, Magenta, Ice,
  White or Sand. The scheme colors everything the screen draws, along with the afterglow of the screen, its glow on the
  housing and the lead color of options and notices. Each scheme is tuned so that lettering and lines are as bright
  and as readable as in turquoise. In Blue, Indigo, Violet and Magenta the bright lettering is slightly darker,
  otherwise it would be almost white. “Classic” has two tones like the classic view: light blue for lettering and
  frames, almost white values, gray-blue labels. “Hornet” (since 5.22) follows the cockpit of the F7A Hornet Mk II:
  light mint for values, lettering and frames, steel blue for labels and fine lines. Yellow and red belong to the warnings and look the same in every
  scheme, which is why there is no yellow, orange or red scheme. The profile remembers the choice, and it applies in
  landscape and portrait.
- **Graphics quality**: “Automatic” starts with the highest level and steps down when the picture runs too slowly
  for a few seconds. The profile remembers the level reached. If it still stutters, choose “Economical”. Which
  level applies is shown below the frame rate since 5.13. If two screens share a profile, “Automatic” uses the lower
  level for both.
- **Resolution**: the screen picture is drawn as finely as the screen can show it, at most in the chosen resolution.
  “Automatic” follows the graphics level: High draws up to 4K, Medium up to WQHD, Economical up to Full HD. Up to
  5.9.1 the screen picture had a fixed size of 2304 × 1224 pixels. A lower resolution eases the load on the computer
  and the graphics card, and the picture gets softer in return.
- **Anti-aliasing** (off by default): smooths the edges of the housing around the screen. The screen itself does not
  need it, its picture is sharp either way. Since 5.12 the smoothing is computed only when the housing changes, so
  it costs graphics memory but hardly any computing time. Up to 5.11 it was always on in the levels High and Medium
  and was one of the big costs. Switch it on if the edges of the frame look jagged to you.
- **Performance**: since 5.12.0 a window is repainted only when its content has changed, and only the changed places
  go to the graphics card. The 3D chain renders 30 instead of 60 frames per second (the content never changes more
  often), the housing is rendered in advance, and anti-aliasing is an option. Measured in the test browser without a
  graphics card, computing work per second of runtime on seven sheets at the level "High": in Full HD 83 to 87
  percent less than 5.10.2, in 4K 82 to 85 percent. The test browser computes the graphics on the processor, so the
  figures are good for comparison and say nothing about a graphics card: with a real one this is unmeasured. If it
  still does not run smoothly on a 4K screen, choose WQHD or Full HD.
- **Rest in the picture** (since 5.13.0): the graphics compute a frame only when it would look different from the last
  one, but at least one a second. In between the screen keeps showing the last frame. With the default settings this
  changes little, because screen noise, heart line, afterglow and the blinking cursor of the teletype change almost
  every frame. With “Reduce motion”, however, only one frame per data packet is computed, 10 instead of 30 a second,
  and about 2 without new data. Measured as above in Full HD: 3.3 to 5.1 instead of 13.3 to 16.6 seconds of computing
  work per second of runtime, 70 percent less than 5.12.0 on average. With the default settings a frame costs as much
  as in 5.12.0.
- **Frame rate** (30 by default): 30, 20 or 15 frames per second. Fewer frames ease the load on the computer and the
  graphics card; motion such as the heart line and the running text is less smooth in return. New data arrive ten
  times a second regardless. Below it you can read which graphics level applies, how many frames per second you get,
  how many of them were newly computed and how large the screen picture is.
- **Screen noise** (“On” by default): “On” shows noise, grain and a slight flicker in brightness, like a picture tube.
  “Reduced” shows noise and grain at 40 percent strength and does not flicker. “Off” shows none of it. Switching it
  off alone saves hardly any computing time; that is what “Reduce motion” is for.
- **Reduce motion**: no flicker, no collapsing picture, no afterglow, the screen noise stands still, the running text
  stands at once and writes no system lines, the stars, the star streaks and the search beam stand still, and so do
  the band of light of the figure under “On foot” and the decoration of the flight instrument. Compass rose, tapes and
  numbers keep following the values. If your operating system is set to reduce motion, this applies by itself.
- **“System lines in the teletype”** (on by default): switches the invented lines of the teletype off and on. Real
  messages always come.
- **“Tabs also switch the ship”** (off by default): a tap on Flight, Combat, Scan, Mining, Salvage, Refuel or
  Quantum then also sends the matching mode to the game, one action per tap.
- **Sounds** are off by default. They are calm, dark tones that swell and fade softly; the running text types with
  a dull, low thump per word. Switching them on plays a short sample. The browser only allows sound after your first
  tap on the page.
- **Large screen and WebGL 2**: on small screens (a phone, a small tablet) the picture is fitted as a whole and the
  lettering is hardly readable. A note at the bottom says so: Classic and Leitstand are the better choice there. If
  the browser cannot do WebGL 2, the page says so and offers Classic and Leitstand.
- **Fonts and graphics**: Michroma, Share Tech Mono, Oxanium, Saira Stencil One and the digit font SCSegment, plus
  the graphics library three.js. Everything ships with the program, nothing is loaded from the network.

What Typ-79-C cannot do: an arrangement of your own and operation with a screen reader. The prompt “Landed. Service?”
comes without keys here. Doors and locks each have one toggle; the single commands open, close, lock and unlock are in
Classic and Leitstand.


## Trading

Tap “Trading” at the top. It also works while the game is not running. Tap a route and choose “Save as
plan”. When you buy the goods in game, the plan fills in by itself; when you sell them, the log works
out profit, return and kaUEC/h, and the ledger records it. Trades without a plan are recorded too.

- **Trade routes**: your location and last flown ship are preselected. Filter by quantity, budget,
  systems, stock and demand; sort by profit, kaUEC/h, return, investment or distance. “On board” shows the best places
  to sell cargo you already carry.
- **Round trip and return cargo**: every route is calculated as a round trip, out with the goods and back to the
  purchase place. With “Return cargo” (button above the list, on by default) SC Cockpit looks at the destination for
  the goods that earn most back at the purchase place. The list then shows the profit there and back and names the
  return cargo with its share. It only counts if it raises the round trip's profit per hour, because loading and
  unloading a second time costs time. The route's window lists both cargoes, and “Save as plan” can save both plans.
  The money for the return cargo is what you have after selling the outbound cargo. The system filter applies to the
  destination; the way back always leads to the purchase place.
- **kaUEC/h** (thousand aUEC per hour) is an estimate for the whole round trip: profit there and back, divided by the
  flight time there and back plus 10 minutes for loading and unloading per cargo run, adjustable in the filters. An
  empty return counts as flight only. Flight times are calculated from the UEX distance and the speed and
  acceleration of the ship’s stock quantum drive, without takeoff, landing or jump points.
- **My routes, measured duration**: for every trade SC Cockpit detects in the `Game.log`, it measures the time from
  the purchase to the last sale. This includes loading, takeoff, flight, jump points, landing, waiting and breaks; the
  loading time alone cannot be derived from it. “My routes” (button next to the trade log) shows runs, typical time,
  typical profit and kaUEC/h per route and ship. Typical means the median of the latest 20 runs, so a single
  interruption barely shifts it. From three runs with the same ship, the trade routes use the measured duration on
  that leg instead of the estimate, and the number of runs follows kaUEC/h, for example “(12×)”. The empty return of a
  measured leg is estimated as the measured duration without the loading time from the filters. Measured legs usually
  show less kaUEC/h than legs never flown: the measurement includes takeoff, landing and waiting, which the estimate
  does not know. Only runs sold completely at one other place count; manual entries, runs with lost cargo and runs
  shorter than a minute or longer than three hours do not, and two goods on the same trip are one run. Switch off:
  filters, “Use the measured duration of my own routes”.
- **Filters for places, money, prices and containers**: the “Filters” button shows how many are active. “Only places
  with automatic loading and unloading” follows UEX (on 29.12.2026: all cities, most space stations, no outpost). “No
  places on planets and moons” leaves space stations and Levski. “Exclude a place” removes a place as purchase and as
  sale place from all routes, also for return cargo and cargo on board; one tap in a route's window does it, and the
  filters allow it again. “Minimum reserve” stays in your account, purchases use only the rest. “Prices no older
  than” drops prices reported longer ago than the chosen time (12 hours to 7 days). “Only containers of at least” 8,
  16, 24 or 32 SCU: UEX reports the container sizes per commodity and terminal. A route's quantity is always made up
  of containers both places trade (“Limited by: Container size” if cargo space stays free for that reason); with the
  filter only containers of the chosen size or larger count, which shortens loading by hand, and routes without sizes
  from UEX drop out. If the destination only takes smaller containers than the purchase place offers, the route's
  window warns.
- **Trade log**: planned, open, partly sold, completed or lost. “🐞 Bug” writes off vanished cargo as a
  loss at its purchase cost, and this can be undone.
- **Finances**: the game only reports the balance. SC Cockpit matches each change to a trade or a
  finished contract; uncertain matches carry a “?”, missions do not. Anything else, such as a repair, is listed as “Other expenses ?”; tap it to choose a category. LIVE
  and test versions of the game have separate ledgers.
- **Without the `Game.log`**: which goods you buy and sell where and at what price is only written in the game's
  `Game.log`. While “Evaluate the game's Game.log” is switched off (the default since 5.15.0, see “Options”),
  SC Cockpit does not detect purchases and sales by itself: the ledger then only records what changes in your
  balance, always in the ledger of the LIVE version, and you enter trades in the trade log by hand. Routes and prices
  from UEX are still there.

Prices come from [UEX](https://uexcorp.space) (`api.uexcorp.uk`), are reported by players and may be out
of date. They load only while you use the trading pages, at most once an hour, and no data about you is
sent. You can switch this off in the filters. The ledger is `handel.json` next to the program. Your
last location is kept too, so routes stay visible after a reconnect or restart.


## Inventory

Tap “Inventory” at the top. The tab exists in all views. It never appears by itself and also works while
the game is not running.
It shows two lists: your blueprints and your ships.

- **Blueprints**: the game offers no way to query which blueprints you own. It only writes a message to the
  `Game.log` at the moment you receive one. SC Cockpit reads these messages and searches the old logs in the
  `logbackups` folder once, both only while “Evaluate the game's Game.log” is switched on (off by default since
  5.15.0, see “Options”). Otherwise you add blueprints by hand. Search the list, filter it by group (armor, clothing, personal weapons, ship weapons,
  accessories, other) and sort it by name, date or group. Blueprints everyone has from the start, blueprints from
  sessions on another PC and those whose log has already been deleted are not detected: add them with “Add”.
  “Info” explains where the list comes from; on the PC it also offers “Read again” and “Clear list” (meant for
  the time after a wipe). The message is detected in English, German, French, Italian, Portuguese and Korean,
  and in the language of the language file you have installed.
- **Ships**: the game's own ship list cannot be read. SC Cockpit therefore keeps its own: every ship you pilot
  yourself is listed with the place where you last sat in it and whether it was landed. The `Game.log` adds
  whether it has been destroyed since, if SC Cockpit may evaluate it. Ships in which you are only a passenger or gunner do not count, nor do
  Arena Commander flights. The game does not report retrieving, storing, insuring or selling a ship, so the
  location may be out of date, and a replaced ship stays marked as destroyed until you pilot it again or tick it
  off. Tap a ship to change its location or note; “It is here” fills in your current location. Add ships you
  have not yet piloted while SC Cockpit was running with “Add”. Ships the ledger has known as flown since 5.3
  are listed from the start with an unknown location.
  There is one entry per ship type: SC Cockpit cannot tell two identical ships apart, because the game only
  reports the type. Add a second one by hand under a name of its own, for example “Cutlass Black 2”; its
  location then does not change by itself.

Both lists are kept in `inventar.json` next to the program, separately for the LIVE and test versions of the
game, with a backup from the last program start in `inventar.json.sicherung`. None of it is sent to the internet.


## Discord

See who is in your voice channel and who is speaking, switch mic and sound, leave the channel and share your
screen, from any connected device. It needs the Discord desktop app on the gaming PC. Off by default.

Set it up once, on the PC: “Set up Discord” under Options, then “Set up”. Create an
application in the [Discord Developer Portal](https://discord.com/developers/applications), add
`http://127.0.0.1` under “OAuth2”, “Redirects”, copy “Client ID” and “Client Secret” into SC Cockpit and confirm
the request in Discord. If Discord refuses, add yourself under “App Testers”. Without approval by Discord this only
works for the owner of the application and its testers, so everyone creates their own.

**Your application, your responsibility.** According to Discord's documentation, this interface is intended for
approved partners. By creating an application you accept
[Discord's developer terms](https://support-dev.discord.com/hc/articles/8562894815383) yourself and are responsible
for it towards Discord. If Discord sees a violation in an application, it can restrict or disable it. SC Cockpit only
controls your own Discord, and only on a tap in the cockpit.

**Screen sharing** is off by default (since 5.14.4). If you want it, tick “Offer screen sharing” during setup and
confirm the warning that appears. Discord does not document this command publicly, and its terms only provide for use
as documented: you switch screen sharing on at your own risk. A Discord update may break it. To switch it off again,
untick the box and save, or use “Delete access”.

When SC Cockpit closes, Discord resets settings changed by other programs: a mic you muted here may be live again.
Nothing from the game is sent to Discord. Client secret and sign-in are stored in `sc-cockpit.json` and
`discord-token.json` next to the program, since 5.15.0 encrypted and bound to your user account (see “Privacy and
contact”). Still, do not share these files. On another PC or in another account they cannot be read: there you enter
the client secret again and confirm the request in Discord once more.

## Performance

Classic and Leitstand only draw when a data packet arrives, and only what has changed. The new functions
of 5.2 cost nothing measurable. Measured on a test machine without a graphics card, 1080 ×
1920, 10 data packets per second, both versions alternating, CPU load of the whole browser
(one core is 100 %):

| | 5.2 | 5.1 |
|---|---|---|
| Classic, Subtle, in flight | 20.8 and 20.2 % | 21.0 and 19.7 % |
| Classic, Subtle, in quantum travel | 53.0 % | 53.5 and 55.1 % |
| Classic in English | 19.5 % | |

Leitstand (5.5), measured the same way, 22 seconds each, lowest and highest of two or three runs:

| | Main thread time per second | CPU load |
|---|---|---|
| Classic in flight | 59 to 68 ms | 25 to 29 % |
| Leitstand, sheet in flight | 44 to 50 ms | 18 to 20 % |
| Leitstand, windows of the Flight view | 64 ms | 23 % |
| Classic in quantum travel | 55 ms | 23 % |
| Leitstand in quantum travel (Auto shows the Quantum windows) | 46 ms | 18 % |
| Leitstand, sheet pinned, in quantum travel | 35 ms | 16 % |

The sheet costs less than the classic view: it has more elements but draws no gradients or shimmer. The numbers of
this table are from another day than the table above and only compare within the table.

The program itself needed 0.9 % and 16 MB. On the test machine the processor draws what your
graphics card draws, so the absolute numbers are different on your PC. If you want it even
lighter: update rate “Economical”, fewer windows, animation level “Off”.

**Since 5.13** the level “Full” costs less and looks as before. Classic: stars and needles are drawn at most 60 times
a second instead of with every frame of the monitor; a monitor with more than 80 hertz draws only every second, third
or fourth frame (48 a second at 144 hertz), and the loop only runs on sheets with flight instruments or the figure.
Leitstand: the decorative animations no longer trigger a new layout. Measured in the test browser, main thread time
per second at “Full”, 5.12.0 against 5.13.0: Flight 97 against 48 ms, Combat 84 against 14, On foot 61 against 42,
Quantum 149 against 35, Salvage 119 against 37, Refuel 136 against 101. Warnings blink at most once a second at every
level: the missile bar and the defense hint used to blink twice a second, the stall warning two and a half times. “Set
to economical” in the options sets animations and update rate to the most economical setting with one tap.

**Typ-79-C** works differently. Its picture is redrawn all the time, at no more than 30 frames per second (about 60 up
to 5.11; since 5.13 also 20 or 15 if you choose, and only when something has changed), and the graphics card adds
glow, scan lines and bloom. That costs more than the other views, but since 5.12 only a fraction of what it did. It
has not been measured with a graphics card: the test machine has none. What was measured there is under “Performance”
and “Rest in the picture” in “Typ 79 view”. If the game already runs at the limit on the same PC, tap “Set to
economical” in the options, run Typ-79-C on the second computer, or use one of the other views. While the window is
hidden, the browser draws nothing; only the flight recorder keeps running.


## Tablet and phone

1. Right-click the tray icon, “Connect tablet”. Choose “Switch network mode on” there, read the warning and confirm
   it with “Understood, switch on”.
2. Windows asks once whether SC Cockpit may be reachable on the private network: allow it.
3. Scan the QR code with the tablet.

The address contains a key. Without it nobody gets in, and requests from outside the home
network are rejected. The passphrase and the program settings can only be changed on the PC.
From the tablet you can change profiles and language, that is, only what concerns the display.

Network mode speaks plain, unencrypted HTTP inside your home network: the display, your button presses and the key travel
in plain text. Use it only in a network you trust, not in a guest or public Wi-Fi, and never forward the port to the
internet. “Create a new key” on the “Connect tablet” page locks out every device connected so far. Details:
`SECURITY.md` in the repository.

Since 5.15.0 SC Cockpit says so itself before switching on: the warning appears in the options of every view, on the
“Connect tablet” page and in the setup, and without “Understood, switch on” network mode stays off. The entry “Network
mode” in the tray menu now only switches it off. While network mode is off, it opens “Connect tablet” with the
warning. If network mode was already on before the update, it stays on without a question.


## What the game does not report

These are missing in the 5.0 telemetry and cannot be shown or controlled: player counts,
individual doors (only all together), the type of an incoming missile, launching
countermeasures, missile stock, mining and scan values, attitude (pitch, roll), repairing, the state of single hull
parts, the armor and the direction of a hit (see “Damage on the ship outline”),
whether a landing pad offers services, the shape of the ship (only its class name is reported, see “Top view of
the ship”), state and triggering of Quantum Snare, Quantum Dampener and EMP, point defense (PDC), and whether
someone pulls you out of a jump or blocks your drive (see “Aborted quantum travel” and “Interdiction and EMP”).
Armor and weapons on foot are read from the
`Game.log` if you switch that on (see “Options”). The game does not report which blueprints and ships you own at all; see “Inventory” for what
SC Cockpit shows instead. Ship, weapon and item values come from data version 5.0 LIVE (build 13468618) and are stock values.


## Troubleshooting

- **“WAITING FOR GAME” or “No game”**: the game is not running or “Game Telemetry” is off.
- **Passphrase rejected or missing**: enter the passphrase from the game options under Options,
  “Connection and demo” (on the PC only).
- **Keys are pale**: enable “Game Telemetry Actions” in the game.
- **Combat and Turret look different since 5.19**: the reduced combat view is now on by default. For the familiar
  view go to Options, “Test features” and switch off “Reduced combat view”. The choice applies to the profile in all
  three views. In Classic your own arrangement of the windows comes back with it.
- **The update reports something about the provenance attestation**: nothing was installed, the previous version keeps
  running. What the messages mean and how to update by hand is under “Updates”.
- **Stutters or dropouts**: switch on “Measurement log” (Options, Program, on the PC), play, then “Save measurement
  log”. The button is greyed out while there is no recording, and below it you see when the last one was made. Saving
  still works after the measurement log has been switched off. A line is added every five seconds: data packets, gaps, computing time, frame sequence of the displays. Since
  5.14.0 it also says under which conditions it measured: per display, how long the page was visible and had the
  focus, the size of window and screen, its quality settings (in Typ-79-C for example quality, resolution, frame rate,
  flicker) and how many frames it computed. On the PC the program records whether the game, its own cockpit window
  or something else was in front (under Windows and under Linux with X11, otherwise the entry is missing). It does
  not read which other program was in front. A stutter (`haenger`, `max_hang_ms`) only counts what held the page up
  while it was visible. The browser pauses a hidden page on its own, after some minutes completely: since 5.14.1 that
  is listed as `geschlafen_s` and is not a fault. While the game is not running, the lines give no game values, and
  the reason is written once (`strom_ende`) with the attempts counted (`versuche`). Since 5.21.2 every change of a warning light of the ship is
  written down (`leuchten`). Names, passphrase, balance,
  location and server are not in it. The files
  are in the folder `messung` next to the program, at most five of 4 MB each. Nothing is sent.
- **“No data” (Classic, Leitstand) or “GAME SILENT” (Typ 79)**: the game is not sending anything right now, for
  example during a long quantum jump. The last values stay; SC Cockpit waits up to three minutes. Since 5.15.2 the
  notice in Classic and Leitstand states the age of the last data (“Last data from the game 12 s ago.”); Typ-79-C
  shows it as “Data silent 12 S”.
- **Equipment, injuries, purchases or new blueprints are missing**: is “Evaluate the game's Game.log” switched on
  (Options, “Program”, on the PC)? Since 5.15.0 the switch is off by default. The views say so under “On foot”.
- **The setup appears at every start**: it only counts as finished once you press “Done” in the last step. Until then
  the start address on the PC shows it again.
- **Network mode cannot be switched on in the tray menu**: that is intended since 5.15.0. The entry opens “Connect
  tablet”, where you confirm the warning.
- **After a move the tablet no longer gets in, or Discord wants to be set up again**: the credentials are bound to
  your user account and this device (since 5.15.0). If you copy the folder to another PC, change the account or
  reinstall the system, SC Cockpit cannot read them there. It then creates a new network key and says so in the
  options under “Program”: connect tablets again through “Connect tablet”. It reads the passphrase from the game
  profile again, and you set up Discord again. If two user accounts use the same folder, this happens at every
  change: give each account a folder of its own.
- **Settings are gone after a restart**: should no longer happen. Check that a `profile.json`
  appears next to `SC-Cockpit.exe`. If you start the program straight from the ZIP, it runs
  from a temporary folder; it then keeps settings and profiles under `%APPDATA%\SC Cockpit`
  and takes them over once you unpack the ZIP into a folder of its own.
- **Wrong language**: Options, “Language”. “Automatic” follows the browser language.
- **Typ-79-C only shows a notice**: if the page says WebGL 2 is missing, this browser or graphics card cannot draw
  the 3D graphics: use Classic or Leitstand.
- **Typ-79-C is too small to read**: the view is drawn for a large screen. On a phone or a small tablet use Classic
  or Leitstand.
- **Typ-79-C stutters**: Options, Appearance, “Set to economical”. The button sets quality, resolution, frame rate,
  motion, screen noise and pulse animation to the most economical setting and lists what it changed. If that does not
  help, use one of the other views; they need far less computing power.
- **The MFD view, Typ-79-A or Typ-79-B is gone**: MFD and Typ-79-B were removed in 5.9.1, Typ-79-A in 5.10. The
  chooser shows the three views that exist. Your settings of the other views are unchanged.
- **The view chooser appears at every start**: tick “Don’t ask again” there and choose the view.
- **The chooser no longer appears but you want to switch**: Options, “View”, or the address `/start`.
- **Port in use**: change `port` in `sc-cockpit.json`.

Next to the program you will find `sc-cockpit.json` (program settings), `profile.json` (the
three profiles), `handel.json` (ledger), `inventar.json` (blueprints and ships), `sc-cockpit.log` (log)
and `browser-profil` (a browser profile used only for the dashboard). Since 5.15.0, passphrase, network key and
Discord access are stored encrypted in `sc-cockpit.json` under `geschuetzt`. If you enter a `passphrase` there by
hand, it applies, and the program stores it encrypted shortly after startup.


## New in 5.23.0

- **Travel between star systems.** After flying through a jump point all three views report your arrival, for example
  “Nyx → Pyro”, with the time spent in the jump tunnel. Entering the tunnel and a failed transit are reported, too, and
  are listed in the flight recorder. You can switch the notice off under Options, Notices. See “Travel to another star
  system”.
- **The animation spins in the tunnel.** In Typ-79-C and in Classic (level “Full”) the star streaks spin like a
  wormhole. All views show when you will come out, roughly.
- **No more 204 g.** The g-load the game reports in the tunnel no longer counts for display, peak value and curve.


## New in 5.22.1

- **Calmer quantum travel in Typ-79-C.** Fine, short star streaks instead of long, bright rays, at about half the
  previous speed. The center shows only the target marker, the destination and the remaining distance, and the streaks
  end above the four boxes with the values of the drive.


## New in 5.22.0

- **Color scheme “Hornet” for Typ-79-C.** Its hues were measured in the cockpit of the F7A Hornet Mk II: light mint for
  values, lettering and frames, steel blue for labels and fine lines. You find it under Options, Appearance.
- **“Fault cleared”.** All three views now also tell you when a red fault is over. You can switch this off under
  Options, Notices. See “Fault cleared”.
- **No false alarm when switching on.** While starting, the shield lights up red for five to seven seconds, and thrusters
  and weapons flash briefly as well. That used to count as a fault. Now such a system counts as “off” for that time. If
  it stays red for fifteen seconds or there was a hit in the last ten seconds, the fault is reported as usual.
- **No weapons line in NAV mode.** “Weapons: 6 of 6 not ready” is no longer listed there by the flight recorder.


## New in 5.21.3

- **A new version can no longer be missed.** All three views then show a button with its number at the top until
  you have updated. It used to be a tiny dot, and in Typ-79-C it was missing altogether. The program checks at startup
  and every three hours instead of once a day. It still installs nothing until you click.
- **“Save measurement log” is greyed out while there is nothing to save.** Otherwise the line below says when the last
  recording was made.
- **No invented gap in the flight recorder.** If the game had been closed while the cockpit was covered, coming back
  added “Gap in the recording” to the list. Real gaps are still listed.


## New in 5.21.2

- **“Radar lock on us” instead of “Fault: Radar”.** The light RADR very probably does not report that your radar is
  defective, but that another radar has locked on to you. That is its name in all three views now, and it no longer
  counts as a defect anywhere: not on the ship picture, not in maintenance and pre-flight check, not in the flight
  recorder. More under “Radar lock on us”.
- **The flight recorder keeps running while the window is covered.** When the game lies over the cockpit, it still
  records every second. A gap is now called “Gap in the recording” instead of “No data”.
- **The measurement log records every change of the warning lights.** After a fight you can then look up what a light
  means.


## New in 5.21.1

- **No more false lines when the ship is switched on or off.** The first recordings from the real game showed
  “Hydrogen below 20%”, red faults and “Countermeasures restocked” in the flight recorder although nothing was wrong.
  Hydrogen now only counts while the ship is running and after three seconds, a fault after five seconds (at once
  after a hit), and the stock of countermeasures gets five seconds to settle after boarding.
- **Pre-flight check and landing prompt:** with the ship off, the hydrogen line says “unknown” without a color,
  and the prompt leaves it out. The message “Hydrogen low” in Classic and in the Leitstand also only appears while the
  ship is running.
- The warning lights of the three views still show exactly what the game reports.


## New in 5.21.0

- **The flight recorder as a window of its own, in all three views.** The last minutes of your own flight data as 13
  curves, next to a list of events with their time: missiles, hits, shields, faults, quantum travel, landing and
  more. A tap on an event shows the values of that moment. Everything about it is under “Flight recorder”.
- **The button is in the same place everywhere,** next to options and lock: in Classic in the header, in the
  Leitstand on the right of the tab bar, in Typ-79-C in the window “Account and network”. It sends nothing to the
  game and therefore also works with the lock on.
- **After a death it appears by itself** and shows the recording up to the death as soon as the death scene is over.
  To switch this off: “Show after death” in the window or in the options. Then a mark on the button reminds you.
- **Selectable length:** options, “Flight recorder”: 1, 5 or 10 minutes. The default is 5.
- **Saving as a report or an image.** “Save report” stores an HTML file with curves, events and readings, “Save
  image” a PNG. Your character's name is not in them.
- **The small flight recorder** in Classic and in the Leitstand now shows the whole chosen length. Until now it
  was labelled “last 5 minutes” but only drew the last two. A tap on it opens the large window.
- **Your data:** only what the game reports about your own ship and your own character is recorded. The recording
  stays in the browser on your device, survives a reload, ends when the tab is closed and can be cleared at once in
  the options. The program stores none of it, and none of it goes to the network.
- **No all-clear without data:** if the game is silent for more than ten seconds, the window says “No data”. A
  missile warning does not silently vanish then.
- **Tested only with the rebuilt game.** How the real game times hits, shields and death will only show in a flight.

## New in 5.20.0

New: the pre-flight check. On the ground, all three views show line by line, each with a traffic light, whether the
ship is ready for takeoff. “Pre-flight check” above has the details.

- **Ten lines with a traffic light:** shields, hull, hydrogen, quantum, weapons, decoys, noise, doors, systems and
  warning lights, each green, yellow or red. The pre-flight check only displays and triggers nothing. It is on by
  default and can be switched off in the options under “Pre-flight check”.
- **Your own reference per ship and seat:** “Save reference” records which weapons and how many decoys and noise
  should be on board. After that it reads, for example, “Weapons 6 / 6”, “Decoys 14 / 48”, “Noise 0 / 5”. Without
  your own reference, the stock supply applies to decoys and noise, and the weapons stay unrated.
- **Where it is:** in Classic in the “Checklist” window and in short in the new “Pre-flight check” field in the flight
  instruments, in Leitstand in the “Checklist” field of the sheets “Leitstand” and “Flight”, in Typ-79-C as the first
  page of the ship data.
- **Adjustable:** every line can be deselected, and you set the limits for yellow and red per value yourself.
- **Notice on takeoff:** if you take off with a red line, a notice names once what was red. Can be switched off.
- **Changed:** on the ground the checklist of Classic and Leitstand shows the pre-flight check instead of the fixed
  list “Before takeoff”. On the “Leitstand” sheet the “Checklist” field takes the place of the “Quantum” field while
  on the ground. With the pre-flight check switched off, both are as before.
- **What it does not know:** the game reports neither missile stock nor ammunition. It reports weapons, decoys and
  noise only at a seat with weapon control. The pre-flight check has not yet been tested with the real game.

## New in 5.19.0

Combat and Turret show the reduced combat view by default. If you prefer the familiar view, switch back in the menu.

- **Reduced combat view on by default**, in all three views and for existing profiles too. Back to the familiar view:
  Options, “Test features”, switch off “Reduced combat view”. The switch belongs to the profile and therefore applies
  in all three views. If you already used it in 5.17 or 5.18, your choice stays.
- **Nothing is lost.** In Classic your own arrangement of Combat and Turret stays stored and comes back when you
  switch off. In Typ-79-C the familiar sheet stays available as the second one.
- **Turret with the journey.** In Turret the reduced view shows “Arrival in” with the destination and “Distance
  left” instead of decoys and noise. As in the familiar Turret view, everyone at a gun sees where the jump goes and
  how long it still takes. Combat still shows decoys and noise.
- **Still a test feature.** It has not been tried in the real game and may still change. The warning thresholds and
  their defaults stay, and sounds stay off by default. See “Reduced combat view (test feature)”.
- **Release text.** On GitHub and in Discord the text of a version now lists everything that has been added since
  the previous release. For 5.19.0 it therefore also contains 5.17.0, 5.16.0 and 5.15.2 in full: they were never
  released on their own and have been part of the program since 5.18.0.

## New in 5.18.0

Trading calculates the whole round trip with return cargo, learns from your own runs how long a route takes, and has
six new filters. “Trading” above has the details.

- **Return cargo.** For every route, SC Cockpit looks at the destination for the goods that earn most back at the
  purchase place. The list shows the profit there and back and names the return cargo with its share; kaUEC/h applies
  to the whole round trip. Return cargo only counts if it raises the round trip's profit per hour. “Save as plan” can
  save both plans. The “Return cargo” button above the list switches it off.
- **My routes.** For every trade, SC Cockpit measures the time from purchase to sale from the `Game.log`. The table
  “My routes” (next to the trade log) shows runs, typical time, typical profit and kaUEC/h per route and ship. Typical
  means the median of the latest 20 runs, so a single interruption distorts little.
- **Measured instead of estimated duration.** From three runs with the same ship, the trade routes use your measured
  duration on that leg. The number of runs then follows kaUEC/h, for example “(12×)”. Measured legs usually show less
  kaUEC/h than legs never flown: the measurement includes takeoff, landing and waiting, which the estimate does not
  know.
- **Six filters:** only places with automatic loading and unloading, no places on planets and moons, exclude single
  places (also with one tap in a route's window), a minimum reserve in your account, a maximum age of prices, only
  containers of at least 8, 16, 24 or 32 SCU. The “Filters” button shows how many are active.
- **Container sizes.** A route's quantity can always be made up of containers that both the purchase and the sale
  place trade according to UEX. If the destination only takes smaller containers than the purchase place offers, the
  route's window warns.
- **Changed:** the minutes for loading and unloading (10 by default) count per cargo run, previously once per round
  trip. Without return cargo the figure stays the same. After the update SC Cockpit loads the prices once anew
  because container sizes are added.
- **Limits:** only what the `Game.log` reports is measured; without “Evaluate the game's Game.log” (options, off by
  default) no run is added, and the table says so. Automatic loading, container sizes and prices are reported to UEX
  by players and may be wrong or out of date. None of this has been tested with the real game yet.

## New in 5.17.0

- **Reduced combat view as a test feature, in all three views.** Combat and Turret now also come in a version with a
  few large values: the ship large in the center inside its shield ring, next to it hull, shield, “Weapons ready”,
  flight mode, decoys, noise and boost, and the missile warner small beside it. It is off by default and found in the
  options under “Test features”. Typ-79-C gets a first sheet “Overview” for it, the Leitstand a sheet of its own next
  to the system schematic, Classic an arrangement of its own with the new window “Combat values”.
- **Adjustable warning thresholds.** At which value shield, hull, decoys, noise and boost turn yellow and at which
  they turn red is yours to set in the options. The limits only color the reduced combat view. All other displays stay
  as they are.
- **The hull shows how fast it is dropping.** Next to the number it shows the change over the last ten seconds there.
- **When the game is silent, Typ-79-C no longer gives an all-clear.** After ten seconds without data all views
  withdraw a missile warning (since 5.15.2). The missile warner of Typ-79-C then said “No threat”. Now it says “No
  data”, like the “Missile defense” window in Classic and Leitstand, until the game reports again.
- **What stays:** switched off, everything looks as before. There are no new sounds, and sounds stay off by default.
  The feature has not been tried in the real game yet, which is why it is called a test feature. See “Reduced combat
  view (test feature)”.

## New in 5.16.0

- **The update function checks the provenance attestation itself.** Until now it compared size and checksum with what
  GitHub states. Now, before installing, it also fetches the signed attestation for the package and checks it: built by
  the workflow “Version veröffentlichen” of this repository, from `main`, in an approved run, under the name of the
  version on offer. Only then does it unpack and start the new version for a trial run. While it checks, the “Updates”
  section shows “Checking where the package comes from…”.
- **If the attestation does not match, everything stays as it is.** The message says whether it could not be loaded,
  is missing or could not be confirmed. What to do then is under “Updates”.
- **No new library, no further server.** The check is the project's own source code using Go's standard library. The
  Sigstore keys it checks against come with the program as a fixed copy. Only GitHub is asked. Sigstore's official
  library serves as a cross-check in the tests and is not part of the program.
- **Takes effect from the update after this one.** You get to 5.16.0 through the update function of your current
  version, which does not check the attestation. From 5.16.0 on, the program checks every further update.
- **Before publishing**, two programs now check the new packages the way the update function does: the one just built
  and the one of the latest version so far. If either rejects them, no version is published.
- **What stays:** the program is still not signed, and the Windows warning on the first start remains. The attestation
  says where a package comes from, not whether it is free of faults. An SC Cockpit that has not been updated for a
  long time may at some point be unable to check newer attestations and then needs the manual way once. Limits of the
  check: `SECURITY.md` in the repository.

## New in 5.15.2

- **The total in the “Weapons” window counts every weapon.** In Classic and Leitstand, alpha, DPS and range counted
  only the first eight reported weapons. If the game reports more than eight, seven rows are now shown with “… and n
  more”, and the total covers all of them. Next to the name of the group you now see how many of its weapons are
  ready.
- **On a mere lock the advice says “keep ready”.** Until now the detailed list gave the same steps as for an inbound
  missile. Dropping countermeasures now comes only when the missile is inbound.
- **If the game falls silent in the middle of a missile warning,** the warning tone stops after three seconds, and
  after ten seconds all views withdraw the warning. Until now the tone in Classic and Leitstand kept sounding until
  the game reported again.
- **The “No data” notice states the age of the last data** (Classic and Leitstand).
- Sounds are still off by default.

## New in 5.15.1

- **Nothing changes in the program.** What is new is how a version comes about.
- **Provenance for the packages.** For the Windows and the Linux package, the build on GitHub stores a signed
  attestation: checksum, repository, commit and the workflow run that built it. With the GitHub command line tool `gh`
  you can check a downloaded package yourself; the command is under “Updates”. This shows where a package comes from,
  not that it is free of faults.
- **Publishing only after an approval.** The workflow that builds a version stops until the maintainer approves it on
  GitHub with their account. It verifies the provenance itself before it publishes.
- **What stays:** the Windows warning on the first start, because the program is still not signed. The update function
  checks size and checksum as before. Details and limits are in `SECURITY.md` in the repository.

## New in 5.15.0

- **Setup on the first start.** On the PC, SC Cockpit takes you once through the five switches that touch the rules of
  the game, your security or your data: keys for game actions, `Game.log`, network mode, prices from UEX and checking
  for updates. Each one says what it does, what you should know about it and where to read more, for example in RSI's
  terms for tools. Every change applies at once, “Done” finishes the setup, and then the view chooser follows as
  before. To open it again: Options, “Program”, “Open setup”. Tablets and phones do not see it.
- **If you already use an older version,** you see the setup once after the update, with your current settings. Only
  what you change yourself is changed.
- **`Game.log`: a visible switch, off by default.** “Evaluate the game's Game.log” is now in the options under
  “Program” and in the setup. On a new installation it is off: RSI has not expressly designated the file as an
  interface for tools, so you decide for yourself. Switched off, SC Cockpit opens neither the `Game.log` nor the
  game's older logs. Equipment and injuries under “On foot” then stay empty, you add blueprints by hand, the ledger
  only knows your balance, and destroyed ships are not detected. The switch takes effect at once. After an update,
  reading stays on until you switch it off.
- **Network mode only with a confirmed warning.** Before it is switched on, the warning says that network mode is not
  encrypted and who can listen in. Only “Understood, switch on” switches it on: in the options of all three views, on
  the “Connect tablet” page and in the setup. The tray menu now only switches it off and otherwise opens “Connect
  tablet”. If network mode is already on, it stays on. The transmission itself does not change; it is still
  unencrypted.
- **Credentials are stored encrypted in the settings.** This covers the network key, a passphrase entered by hand, the
  client secret and the sign-in for Discord. On Windows they are protected by the system's data protection interface
  (DPAPI), bound to your Windows account. On Linux, SC Cockpit encrypts them with a key made from the device's ID and
  your user account, and the files are readable for your account only. After the update the program converts the
  existing values by itself, about 40 seconds after startup. You do not have to enter anything again. The options show
  under “Program” how the credentials are stored.
- **What the protection does not do:** it helps when the files fall into other hands, for example through a backup, a
  cloud or a file passed on. It does not protect against programs running under your own account. And on another PC or
  in another account the values cannot be read: see “Troubleshooting”. If you go back to 5.14.4 or older by hand, read
  under “Updates” what has to be entered again.
- **New installations only ask GitHub for updates after the setup.** Existing ones check as before.

## New in 5.14.4

- **The chooser at startup in a new order.** The cards now come like this: Typ-79-C, Leitstand, Classic. Keys 1 to 3
  count like the cards, so 1 opens Typ-79-C and 3 the classic view. In the options, the three views under “View” are
  in the same order.
- **Screen sharing through Discord only on request.** It is off by default. If you tick “Offer screen sharing” during
  setup, you get a warning and have to confirm it: Discord does not document the command publicly, and you switch it
  on at your own risk. If you have already set up Discord, your setting stays as it is. The “Discord” section now
  also says that everyone accepts Discord's terms themselves with their own Discord application.
- **Everything else stays.** The default out of the box is still the classic view. If you have already chosen a view
  or ticked “Don’t ask again”, you will not notice anything.

## New in 5.14.3

- **Only your own equipment.** The `Game.log` can also contain equipment lines of other players. SC Cockpit has only
  ever shown your own, but kept the others in memory for a while. It now skips those lines entirely. The file from
  “Save diagnostics” used to evaluate all equipment lines, without giving names. It, too, now only lists what belongs
  to your own player.
- **Library updated.** `golang.org/x/sys` is now at 0.51.0. The previous version had a known vulnerability in a
  Windows function that SC Cockpit does not call. Building from source now needs Go 1.26.
- **German and English.** From this version on, the change list is written in both languages: under every version on
  GitHub and in the message in Discord. English is now also available for the project's own notices in the `lizenzen`
  folder, for the developer notes (`DEVELOPMENT.md`) and for the guides of the developer tools.
- **Built with AI.** The guide now says openly, right at the start, that SC Cockpit is built with AI.
- **Two small things.** The notice under Options, “Info” now says, like this guide, that the project is independent
  and neither endorsed nor supported by RSI or CIG. And in the “Set up Discord” form, the box “Offer screen sharing”
  is only ticked when the setting is on.

## New in 5.14.2

- **Notices only, nothing changes in the program.** The guides now say explicitly that the project is neither endorsed
  nor supported by Roberts Space Industries or Cloud Imperium Games. The sections “Privacy and contact” and
  “Disclaimer” are new. The same notice now follows every version on GitHub and the message in Discord.

## New in 5.14.1

- **The measurement log no longer reports a false stutter.** The browser pauses a hidden page. When it woke up, the
  whole sleep was written as a stutter. Now it is listed on its own as `geschlafen_s` (seconds asleep).
- **No stale game values while the game is not running.** The lines every five seconds give frame rate, graphics
  card and server only if the game reported them in those five seconds.
- **One entry instead of many while the game is missing.** The same reason is written once, the attempts are counted
  (`versuche`). Nothing changes in the views.

## New in 5.14.0

- **Damage on the ship outline, in all three views.** The top view of your ship shows which systems are faulty and on
  which side the hull took damage: the areas of the seven systems are colored by their warning light in the game, the
  side that was hit is hatched. In Classic in “Shields and damage”, in the Leitstand in the drawing and in the field
  “Shield, top view”, in Typ-79-C in the window “Ship”.
- **The hit side is an estimate.** The game reports only one value for the whole hull, no parts and no direction.
  SC Cockpit infers the side from the shield face that drops or is empty when the hull loses, and labels it “Hit side
  estimated”. See “Damage on the ship outline”.
- **Three levels in the options.** “Off”, “Systems only” (only what the game reports) and “Systems and hit side”
  (default). Options, Appearance.
- **Demo: “Hit from the side”.** Under the demo showcases, it plays the sequence in half a minute.
- **The measurement log says under which conditions it measured.** Per display: how long the page was visible and
  had the focus, the size of window and screen, its quality settings and how many frames it computed. On the PC also
  whether the game, the cockpit window or something else was in front. See “Troubleshooting”, stutters or dropouts.

What is still open with the real game is listed under “State of testing”.

## New in 5.13.0

- **One options menu for all three views.** Classic, Leitstand and Typ-79-C show the same panel at the right edge,
  with the same sections in the same order and a jump bar at the top. Typ-79-C used to have a window in the middle
  that covered the sheet. What only some views had, all have now, such as “Lock controls”, “Toggle full screen” and
  showing death, a missile warning or a ship with interdiction in the demo. See “Options”.
- **Typ-79-C: screen noise in three levels.** “On” as before, “Reduced” with 40 percent of the noise and grain and
  without flicker, “Off” with none of it. Options, Animations.
- **Pulse animation can be switched off, in all three views.** In Typ-79-C that is the heart line in the window
  “Pilot”, in Classic and Leitstand the beating heart. The heart rate stays as a number. Options, Animations.
- **“Set to economical” in all three views.** One button sets appearance and animations to the most economical
  setting, lists what it changed and offers “Undo”. Options, Appearance.
- **Typ-79-C: frame rate to choose, and identical frames are not computed again.** You can choose 30, 20 or 15 frames
  per second. In addition the device computes a frame only when it would look different from the last one: with
  “Reduce motion” that is 10 instead of 30 a second, and 70 percent less computing work in the test browser. See “Good
  to know” under “Typ 79 view”.
- **Typ-79-C: defense hint by stock and the prompt “Landed. Service?”.** Both as in the other views, here as a banner
  and on the teletype, switchable under Options, Notices.
- **Classic and Leitstand: “Full” costs less, warnings blink more calmly.** Stars and needles are drawn at most 60
  times a second, the sheets of the Leitstand need 26 to 83 percent less computing time at “Full”, and warnings blink
  at most once a second. Below the update rate the options show how many frames are really drawn right now. See
  “Performance”.
- **Fixes.** Classic, Combat: the window “Shields and damage” overflowed its frame on a hit. Leitstand, On foot,
  Trading and Inventory: the empty row of ship keys is hidden without a vehicle. Typ-79-C in portrait: below the last
  line of the teletype a stroke could be missing or a remnant could stay.

## New in 5.12.0

- **Typ-79-C needs far less performance, and the picture looks as before.** The device computes 30 instead of 60 frames per
  second (the content never changed more often), the housing is computed once and then only copied, and only what
  has changed is painted and sent to the graphics card. Measured in the test browser without a graphics card: in
  Full HD 83 to 87 percent less computing work than 5.10.2, in 4K 82 to 85 percent. With a real graphics card this is
  unmeasured. See “Performance” under “Typ 79 view”.
- **Typ-79-C, Flight: a flight instrument like in the classic view.** Instead of the grid, the sheet “Situation”
  shows a compass ring with a rose, inside it heading, flight mode and the speed in large digits, G load and boost
  as arcs, the tape of the height above ground on the left, the climb rate on the right, radar altitude and air
  density at the bottom. It is drawn in the style and the color scheme of the device. See “Typ 79 view”.
- **Typ-79-C: anti-aliasing as an option, off by default.** It smooths the edges of the housing and now costs
  hardly any computing time, only graphics memory. Options, Appearance.

## New in 5.11.0

- **On foot: the figure as a hologram, in all three views.** Under “On foot” there is a new figure: a person in a
  combat suit seen from the front, finely drawn and painted as a hologram, with light in horizontal lines on a round
  glowing base. It is flat and nothing rotates. Each view paints it in its own colors: Classic glowing in the chosen
  color, Leitstand sober with light lines, Typ-79-C in the chosen color scheme. It shows injuries and armor as
  before: an injured body part changes color, a severely injured one blinks, a place without armor is dimmer. See
  “Classic view”.
- **Typ-79-C: system lines only about once a minute, but more Star Citizen.** The invented lines of the teletype
  now come about once a minute instead of about four times, and each time there is only one message. There are 33
  new ones that sound like the technology of Star Citizen, such as “NAV · OM TABLE LOADED · 6 MARKERS”, “IFCS ·
  INERTIAL PLATFORM ALIGNED” or “COMM · SET TIME BASE · SKEW 3 MS”. They too are invented and pure set dressing. See
  “Typ 79 view”.

## New in 5.10.2

- **Typ-79-C: eleven color schemes.** Under Options, Appearance, “Color scheme” there are ten more colors to choose
  from besides turquoise: Classic, Green, Lime, Blue, Indigo, Violet, Magenta, Ice, White and Sand. Turquoise stays
  the stock color: if you change nothing, the device looks as before. “Classic” follows the classic view, with light
  blue for lettering and frames, almost white values and gray-blue labels. Yellow and red stay the colors of
  warnings in every scheme, which is why there is no yellow, orange or red scheme. The profile remembers the choice.
  See “Typ 79 view”.
- **Typ-79-C: system lines half as often, without the lines about the picture tube.** The invented lines of the
  teletype now come only half as often, about four instead of eight a minute. The lines with the tag CRT are gone.

## New in 5.10.1

- **Typ-79-C: the onboard system reports, not “the game”.** Messages and labels in operation now speak from the
  device's point of view. A fault reads “The onboard system reports a fault in this component.”, a rejected action
  “The system rejected the action”, and what is not reported is called “not tracked” or “unknown”. Texts for setting
  up and for the connection still name the game, because there you have to do something in the game. Classic and
  Leitstand stay as they are.
- **Typ-79-C: system lines in the teletype.** Between the real messages the teletype writes dim lines such as
  “MEM · BANK 3 VERIFIED · 8192 WORDS · OK” or “DBG · PC 4F2A · OPCODE 3C”. They are invented and pure set dressing:
  they are only about the imaginary device, never about the ship, and they always end well. Real messages clear them
  away. You can switch this off under Options, Appearance, “System lines in the teletype”. See “Typ 79 view”.

## New in 5.10

- **Typ-79-C is redrawn: finer and denser.** Smaller lettering, thinner lines, nine windows instead of eight.
  Flight, Combat, Quantum and the work sheets each fit on one screen: next to the graphic you find the assists to
  tap and the ship's data, and the window “Quick commands” holds sixteen commands instead of eight.
- **Flight with a flat grid.** A plane of grid lines lies below the ship. It moves with your speed, turns with your
  heading and gets finer with the height above ground; the mesh size is written next to it. In open space stars fly
  past, and they stand still when the ship stands still. The game reports speed, heading, climb rate and altitude.
  It does not report sideways or backward motion, pitch or roll, so the picture does not show them.
- **Combat with weapon values.** For each ship weapon size, alpha damage, DPS, sustained DPS, range, projectile
  speed, rate of fire and damage type as stock values, below them the total and the chart “Firepower by range”. The
  same screen holds the missile warner, the stock missiles and the countermeasures.
- **Quantum on one screen.** Path and drive are together. During the jump star streaks run from the centre of the
  picture towards you, instead of the tunnel of squares.
- **Portrait.** Typ-79-C also runs on a rotated monitor: the sheet on top, the windows below it in two columns.
- **Selectable resolution.** The picture is drawn as finely as the screen can show it, up to 4K. Under Options,
  Appearance you choose Automatic, Full HD, WQHD or 4K. For performance see “Typ 79 view”.
- **Temperature and breathable air on every screen**, small and always visible, in all three views: in the header of
  the classic view, in the title block of the Leitstand, in the window “Environment” of Typ-79-C. The reading turns
  yellow when it is colder than −20 or warmer than 40 °C at your character's position, or when the air is not
  breathable. The game does not report a fire on board: the reading can be an indirect sign of one. Whether the
  temperature really rises in a fire is untested.
- **Typ-79-A is gone.** Three views remain: Classic, Leitstand and Typ-79-C. If you had chosen Typ-79-A, or open the
  old bookmark (`/typ79a`), the chooser comes up and says so. Everything else in the profile is kept.
- **The chooser.** Three cards in one row, keys 1 to 3.
- **Tested in a test browser only**, with sample data and without a graphics card. What was measured there is how
  long painting the screen picture takes: in Full HD Typ-79-C needs 40 to 70 percent less time than 5.9.1, in WQHD
  20 to 60 percent less, in 4K between 40 percent less and 40 percent more depending on the sheet. How smoothly it
  runs on your machine only shows there.

## New in 5.9.1

- **MFD and Typ-79-B are gone.** Four views remain: Classic, Leitstand, Typ-79-A and Typ-79-C. If you had chosen one
  of the two, or open an old bookmark (`/mfd`, `/typ79b`), the chooser comes up and says so. Everything else in the
  profile is kept.
- **Quantum (Typ 79).** The tunnel of squares appears only when the jump comes: it opens while aligning and runs
  during the jump. At rest the field stays clear.
- **Typ-79-C no longer shows the ship twice.** The ship is fixed in the window on the left anyway. Combat and Turret
  now show a missile warner with a sweeping beam next to it. Scan, Mining and Salvage no longer show a second ship
  either.
- **New sounds (Typ 79).** Calm, dark tones that swell and fade softly, instead of clicks and beeps. The running
  text types with a dull, low thump per word. Sounds are still off by default.
- **The picture stands still (Typ 79).** It no longer tilts and leans with the mouse pointer.
- **The chooser.** Four cards, keys 1 to 4. On low screens (a small laptop, a tablet in landscape) they stand in one
  row, so nothing scrolls.

## New in 5.9

- **Typ 79, version 2 of the interface.** Three new views in the style of old shipboard computers, next to Classic,
  MFD and Leitstand: Typ-79-A (one green picture tube with a control panel), Typ-79-B (a bridge console with four
  picture tubes) and Typ-79-C (a flat screen with windows in teal). All twelve tabs, the same data, 3D graphics of
  their own with glowing screens. See “Typ 79 view”.
- **Teletype, banners, flatline.** A new contract comes in as running text. Missile, aborted quantum travel and
  faults appear as banners. When you die, the heart line goes flat, the picture flickers red and collapses.
- **The chooser at startup has six cards** in two groups: version 1 (Classic, MFD, Leitstand) and version 2 (Typ 79).
- **Tested in the test browser only**, with sample data and without a graphics card. How smoothly Typ 79 runs on
  your machine will only show there. You set the graphics quality under Options, Appearance.


## New in 5.8

- **Interdiction and EMP.** In a ship with a Quantum Snare, Quantum Dampener or EMP the dashboard shows what the
  devices do in stock condition: range, charge, discharge and cooldown times, distance to armistice zones. In the
  Leitstand this is a tab of its own that only appears on these ships, in the classic view a window in Combat, in the
  MFD view a page in Combat. Eleven ships are covered, from the Mantis to the Cyclone AA. See “Interdiction and EMP”.
- **Manual timer.** The game does not report whether a device is charging or running. Instead there is a timer you
  tap along with when you trigger in the game. It counts down charging, discharging and cooldown and sends nothing
  to the game.
- **Warning “Quantum travel aborted”.** When a jump ends early, a large red notice stands in the middle for three
  seconds, with a warning tone if sounds are on. That can be an interdiction; the game does not report the reason.
- **Notice “NAV mode not ready”.** When NAV mode stays unready far longer than the drive needs to spool, a subtle red
  notice appears. That can be a Quantum Dampener. This is untested against the real game.
- **Leitstand, system schematic:** on these ships the circuit Q9 (“Reserve”) carries the device with its ranges.


## New in 5.7

- **Top view of the ship you fly.** The ship views show your ship from above instead of a generic outline: in the
  Leitstand in the drawing and, new, on the Combat sheet, in the classic view in “Shields and damage” and “Doors and
  hatches”, in the MFD view on the SHIELD page. 69 drawings of my own cover 232 of the 343 ships and vehicles, all
  others keep the generic outline. See “Top view of the ship”.
- **Leitstand, Combat sheet:** the ship stands in the ring of its shield faces instead of the polar plot.
- **Leitstand on a phone:** the tabs Flight to Inventory show their windows again. Since 5.6 the page stayed empty
  below the tab bar there.


## New in 5.6.1

- **Mining shows buttons only.** The game does not report the laser, the rock or its charge. The “stock laser” values
  were therefore wrong as soon as another laser was fitted, and they are gone in all three views. The buttons stay:
  modules 1 to 3, switch laser mode, speed limiter and “Jettison volatile cargo” (hold).
- **In the turret of a mining ship**, such as the MOLE, “Auto” now shows Mining instead of Turret. See “Turret view”.
- **Thruster messages only in SCM mode.** In NAV mode and during a quantum jump the dashboard hides notices and faults
  of the thrusters. See “Thruster messages”.
- **Leitstand in English:** the label at the cooling loop no longer runs into the power plant box, and the latest
  message in the “State” field is translated.


## New in 5.6

- **Leitstand: every tab is a sheet.** Flight to Inventory are now drawn like the “Leitstand” sheet, with frame,
  registration marks, dot grid and title block. The main display with header, alerts and system schematic is always on
  the left, the fields of the tab are on the right. On foot, Trading and Inventory use the whole sheet. See
  “Leitstand view”.
- **Missiles are part of Combat**, in all three views. The “Missiles” tab is gone. When you switch to missile mode in
  the game, “Auto” shows the Combat view. In the classic view the “Missiles” window sits next to “Weapons” there; the
  “Performance” window is hidden in Combat by default (Options, “Windows”).


## New in 5.5

- **Leitstand**, the third view: ship, shields, power, flight values, tanks, alerts and keys on one sheet, plus all
  views from Flight to Inventory. See “Leitstand view”.
- **A chooser at startup** shows all three views with a preview. “Don’t ask again” fixes your choice.
- **Options are laid out the same way in all views.** In the MFD view the menu is now called “Options”.
- **Warning when mining or salvaging without power**, in all three views. It only shows the state and switches nothing.
- **“Inventory” tab** in all three views: your blueprints, as far as the game reports them, and SC Cockpit's own
  ship list with each ship's last known location. See “Inventory”.

From 5.4 you get here with one click: Options, “Updates”. Details (in German) in `CHANGELOG.md`.


## New in 5.4

- **One-click updates.** SC Cockpit offers future versions itself, see “Updates”. Coming from 5.3, update by hand once
  more: quit the program, replace `SC-Cockpit.exe` in the existing folder and start it.
- **Classic is the default view**, plus a new **Turret** view for gunners and stock armor values.
- **Trading:** kaUEC/h for the whole round trip with flight time both ways and adjustable loading time. Routes and
  ledger stay visible after a reconnect or restart.
- **Long sessions:** when the game goes silent during long quantum jumps the display holds and keeps counting instead
  of freezing. An optional measurement log helps to trace stutters afterwards.
- **AFK reminder** after 8 minutes without input, off by default. It only reminds and never sends anything by itself.
- **Discord** in the cockpit: see your voice channel, switch mic and sound, share your screen. Off by default, see “Discord”.

Details (in German) in `CHANGELOG.md`.


## New in 5.3

The **Trading** tab in both views: trade routes with prices from UEX, a trade log that fills itself
from the game, and a ledger. See “Trading”. To update, quit the program, replace `SC-Cockpit.exe` in
the existing folder and start it.


## New in 5.2.1

Three fixes: keys without effect when several passphrases are known, lost changes with two devices on
the same profile, and a newly chosen monitor being ignored in window mode. To update from 5.2, quit the
program, replace `SC-Cockpit.exe` in the existing folder and start it.


## New in 5.2

- **Three profiles** that survive a restart. A profile remembers the view (MFD or classic),
  the arrangement, the page selection or windows, color and all switches. They are saved in
  the program, no longer in the browser, immediately on every change.
- **English version** with a switch (Automatic, Deutsch, English).
- **Shake on hits** as a switch of its own next to the animations, in both views.
- MFD view:
  - **Arrange displays freely**: move, resize, add, remove. The fixed layouts stay the default.
  - SHIELD page: ship redrawn and centered in the shield ring.
  - NAV page: the journey as a beam from origin to destination, as in the classic view.
  - Prompt “Landed. Service?” as a card, as in the classic view.
- The landing prompt now appears only in armistice zones by default (see “Missile warning, landing prompt, hits”).

**Updating from 5.1:** quit the program (right-click the tray icon, Quit), replace
`SC-Cockpit.exe` in the existing folder, start it. Your 5.1 settings lived in the browser and
are taken over once into the device's profile. This only works in the existing folder, because
the dashboard's browser profile (`browser-profil`) is there.


## State of testing

This record has grown with the versions. The MFD view and Typ-79-B were removed in 5.9.1: what it says about them
applies to the versions up to 5.9.0. Typ-79-A was removed in 5.10: what it says about that device applies up to
5.9.1.

Tested against a rebuilt game with real mouse and touch input in a browser: profiles across
a fresh browser and a program restart, two devices with separate and with shared profiles,
free arrangement, landing prompt by place and setting, shake, language switching, takeover of
5.1 settings, and all 24 MFD pages and nine classic views in German and English for
untranslated text and overflow. The Windows program ran under Wine.

Trading (5.3) was tested the same way, 24 steps per view; 60 routes with real UEX prices of 22 December
2026 were recalculated independently without a difference.

Leitstand and the chooser (5.5): the Leitstand in 70 steps since 5.6 (every tab as a fixed sheet with its fields, missile mode on the Combat
sheet, cards for service and missile advice, sheet in portrait and landscape, on tablet and phone,
turret, armor, quantum travel, AFK reminder, trading with kaUEC/h and flight times, the power warning sends nothing by
itself and its button exactly one command, the main switch only switches off when held, lock, missile warning), the
chooser in 49 steps, and the stability check of 5.4 on all three views plus several devices in one profile showing
different views through the direct addresses (80 points). All older checks still pass, adapted to the new options
layout and the chooser where they use them. Not tested with the real game: I do not know whether mining lasers and
salvage heads depend on weapon power in the game, so the amber warning only states the condition.

Mining, turret and thrusters (5.6.1) were tested in 37 steps on all three views at once: in the turret of the MOLE and
on the second seat of the ROC-DS “Auto” shows Mining whatever mode the game reports there, salvage mode goes before the
gunner role, and the gun turrets of the Cutlass and the Reclaimer stay Turret. Mining has exactly its buttons and no
values in every view, one tap sends one command, and the jettison needs a hold. A thruster fault is shown in SCM mode,
not in NAV mode or during a quantum jump, and again three seconds after switching back, without a second log entry.
The yellow weapons notice is shown in every view as the game reports it, in NAV mode too. In the English Leitstand
the label at the cooling loop ends before the power plant box, and the latest message in the “State” field is English.
The checks of the classic, MFD and Leitstand views, the stability check (80 points) and the German/English pass over
all three views ran as well. Not tested with the real game: which mode it reports in the MOLE turret, whether it
accepts the module buttons and the jettison from a turret, and whether it reports thruster faults only during the jump
or in all of NAV mode.

The top view of the ship (5.7) was tested in 24 steps on all three views at once: the assignment of all 343 classes of
the ship data, the same in every view; each of the 69 drawings flown once and measured in all five fields (inside its
field and inside the shield ring); enough of every system area stays visible inside the outline in “Shields and
damage”; series, reference, excluded variant, unknown ship and switching back; unequal halves (Caterpillar); ground
vehicle; colors of hull and shield faces; on foot; Leitstand on a phone; no view sends a command while doing so. I laid
each drawing over its reference and measured it: they match by 88 to 99 %. Of 146 variants with a reference of their
own, 124 match the drawing of their series by at least 90 %, 11 are below 85 %, lowest the Super Hornet Mk I with
70 %. The checks of the classic, MFD and Leitstand views, mining, the chooser, the stability check (80 points) and the
German/English pass over all three views ran as well. The Leitstand check now requires every window to be really
visible on narrow devices: it had not noticed the empty Leitstand on phones in 5.6. Not tested with the real game: whether it reports every ship class under the name found in the game
data. With another name the generic outline stays. The outlines are drawn from pictures, not from the game.

Interdiction, EMP and the two warnings (5.8) were tested in 71 steps on all three views at once, each in a profile of
its own: without a device the display stays hidden and “Auto” never switches to it; all eleven ships with device names
and ranges, landscape and portrait; the device at circuit Q9 of the system schematic; the Leitstand tab bar with 14
tabs and the Discord button. The manual timer: tapping, reloading, leaving the seat, the lock, “Reset”, another ship,
running out by itself; it sends nothing to the game and writes nothing to the profile. Aborted quantum travel: the
large notice for three seconds in the middle, the tone only with sounds on, the log entry; no notice on a regular
arrival, when leaving the seat, in another ship, after a button of your own and with the warning switched off. “NAV
mode not ready”: after 15 seconds in its place in every view, switching it off and on, gone once the mode becomes
ready, nothing with the drive off; “not reached” after a button without effect. Also on a phone and in English, and
the missile list in Combat with every missile of the ship table at its largest count. The evaluation of the end of a
jump additionally runs through 31 cases without a browser, with a mocked clock. The checks
of the classic, MFD and Leitstand views, mining, the top view, the chooser, the stability check (80 points) and the
German/English pass over all three views ran as well, now including the Mantis, Scorpius Antares and Sabre Raven, the
aborted jump and the NAV notice. Six bugs turned up and are fixed. Four in the new display: a long device name was cut
off at circuit Q9, the window was too low on phones, the English Leitstand tab bar overflowed with the Discord button,
and the English MFD NAV page showed the notice half in German. Two older ones: the missile list cut off two-digit
counts (“1…” instead of “16×”, 78 ships) and the damage of the heaviest torpedoes and missiles, and the English
Leitstand wrote “3 weitere” with more than four alerts. Not tested with the real game: whether a perfectly normal jump ends without
the large notice (I do not know how exactly the game reports remaining time and distance at the end), whether a
dampener really keeps the flight mode spooling (an assumption), whether the game reports the eleven ships under the
class names of the game data, and whether the stock values apply like this in the game.

The Inventory tab (5.5) was tested the same way, 69 steps each in the classic and Leitstand views and 67 in the
MFD view: blueprints from the running `Game.log` and from old logs, entries by hand, clearing and reading again,
ships with their location, destruction according to the `Game.log`, a program restart, and running without the game.
The German/English pass over all pages of all three views includes the tab: no untranslated text, no overflow.

Typ 79, version 2 of the interface (5.9), was tested in the test browser without a graphics card and with the sample
data of the demo; the mock game did not run this time. Looked at on the picture: all 24 sheets and 13 pictures of the
events (missile warning, aborted jump, lock, teletype, death, options) per device, in German and in English, plus the
state without the game, “Reduce motion” and the three quality levels. A pointer test with a real pointer, 72 points
per device: every target can be hit, one tap sends exactly one action, emergency exit and eject only after holding,
nothing is sent while locked, a key under which the sheet changes triggers nothing, the keyboard never sends, and a
tab switches the ship only with the option for it. The chooser and switching views, 678 points: six cards at eleven
screen sizes in German and English, keys 1 to 6, “Don’t ask again”, switching from the options of every view in both
directions, fixed addresses, the notice without WebGL 2 and in portrait; also the options of Classic, MFD and
Leitstand with six views, wide and on a phone. English: no untranslated or half-translated text, nothing cut off; the
fonts contain every character used. In the program: the three addresses, delivery of all modules with their imports,
fonts, previews, profiles, nothing loaded from outside. Bugs found and fixed include: the chooser with six cards did
not fit small laptop screens without scrolling, the header said “On foot” without any data, “Heart rate” touched its
unit in English, long key names were cut on the console of Typ-79-B, with “Tabs also switch the ship” the arrow
keys would have sent the mode too, and with “Reduce motion” the running text still came line by line instead of at
once. The red flicker on death changed about ten times a second, faster than is considered safe for people sensitive
to light: it now dips at most twice a second (measured on all three devices; the missile alarm pulses once a second,
and with “Reduce motion” both stand still). The older checks of Classic, MFD and Leitstand with the mock game did not run this
time; in those views only what the options say and offer about the view has changed, which is covered above.

5.9.1 (MFD and Typ-79-B removed, tunnel only during the jump, missile warner in Typ-79-C, new sounds, fixed picture)
was tested the same way, in the test browser without a graphics card and with the sample data of the demo; the mock
game did not run. Looked at on the picture: Quantum at rest, while aligning and during the jump on both devices; in
Typ-79-C Combat with a missile incoming, Turret, Scan, Mining, Salvage and the Systems sheet, plus English and
“Reduce motion”. The pointer test as for 5.9, 72 points per device. The chooser and switching views, 744 points: four
cards at 15 screen sizes in German and English, keys 1 to 4, “Don’t ask again”, switching from the options of every
view, fixed addresses; old bookmarks (`/mfd`, `/typ79b`) and profiles naming a removed view end up at the chooser,
which says why. English: all 24 sheets and 13 events per device without untranslated, half-translated or shortened
text. Sounds: all eleven computed silently and measured; none clips, none is higher than the continuous tone, and
none has any share above 2000 Hz, where clicking would be. The running text thumps once per word: ten words, ten
separate thumps. I have not heard them: how they sound is for the ear to decide. Classic and Leitstand in German
and English: every tab switched through without the page reporting an error, the options offer the four views,
settings from 5.1 arrive in an empty profile, and leftovers of the MFD view in a profile do no harm. In the
program: the old addresses redirect to the chooser, and a profile naming a removed view asks again. One bug was
found and fixed: with four cards the chooser did not fit small laptop screens (1366 × 768) without scrolling; on
low screens the four cards now stand in one row. The older checks of Classic and Leitstand with the mock game did
not run again: in both views only what the options say and offer about the view has changed, and from 5.1 only the
settings of the classic view are taken over.

5.10.0 (Typ-79-C denser, in portrait and with a selectable resolution, Typ-79-A removed, temperature and breathable
air in all views) was tested the same way, in the test browser without a graphics card and with the sample data of
the demo; the mock game did not run. Looked at on the picture: all 17 sheets and 13 events of Typ-79-C in landscape
(1920 × 1080) and portrait (1080 × 1920), single sheets in 4K, Flight above a celestial body and in open space,
Quantum at rest and during the jump, the weapons table with four and with eighteen weapons, and the large banner on
every kind of sheet in both layouts. “Reduce motion” was measured on series of pictures: star streaks and grid stand
still, and the grid follows the altitude only in steps. The pointer test, 212 points each in landscape and portrait:
every spot can be hit, one tap sends exactly one action, emergency exit and ejection only after holding, nothing is
sent while locked, a button under which the sheet or the window format changes triggers nothing, and the keyboard
never sends. With the banner “Missile incoming” on every sheet of every tab: it stays inside the sheet's window and
nothing tappable lies underneath. List rows move with it and open their own entry at the new place, and a finger
resting on a row when the banner appears triggers nothing. Nothing can be hit underneath the picture shown on death.
Resolution and graphics in the options, 38 points on a 2560 × 1440 screen and on a 4K screen: “Automatic” follows the
screen and the graphics level, the fixed steps limit the picture, the line below names its size, and the profile
remembers the choice. The chooser and switching views, 605 points: three cards at 15 screen sizes in German and
English, keys 1 to 3, “Don’t ask again”, switching from the options of every view, fixed addresses; the old bookmark
`/typ79a` and profiles naming the removed view end up at the chooser, which says why; plus Typ-79-C on a rotated
monitor and its notice on small screens. English: all 30 pictures of Typ-79-C without untranslated, half-translated
or shortened text. The time spent painting the screen picture was measured against 5.9.1 on five sheets in Full HD,
WQHD and 4K; the figures are given with the options of Typ 79 under “Performance”. Classic and Leitstand: the small
reading of temperature and breathable air was looked at on the picture, in landscape and portrait. In the program:
the old address `/typ79a` redirects to the chooser, and a profile naming the removed view asks again. These bugs
were found and fixed: a button triggered when the window format changed under a resting finger; the large banner cut
tables and lists in the middle of a row and lay over fields that could still be tapped; with “Reduce motion” the
grid on Flight still turned with the heading; 27 English texts were missing; and in the classic view the new
temperature reading shortened the ship name on a rotated monitor. The older checks of Classic and Leitstand with the
mock game did not run again: in both views the small reading of temperature and breathable air is new, along with
what the options offer about the view.

5.10.1 (Typ-79-C: the onboard system reports, invented system lines in the teletype) was tested the same way, in the
test browser without a graphics card and with the sample data of the demo. The invented lines, 176 points: each of
the 44 lines was written out in both languages with its smallest, largest and drawn values (2502 versions). Each
carries its tag, none contains a word that sounds like a fault or that could be taken for a statement about the
ship, the character, the contract, the connection or the program, and the widest one fits on one row in portrait
(451 of 466 pixels). On the running device, in landscape and portrait: the lines are dim and stand only below the
real ones, at most four rows high, and trigger no sound. A real message clears them at once, even a half-written
one, and it then stays quiet for at least nine seconds. None appears during power-on, in the picture shown on death,
under a banner, with “Reduce motion” or with the switch off, and the profile remembers the switch. The new wording:
the fault in a component in banner and teletype, in landscape and portrait, was looked at on the picture in German
and English. All 17 new texts have their English version. English: all 32 pictures of Typ-79-C without
untranslated, half-translated or shortened text. The pointer test as for 5.10.0, 212 points each in landscape and
portrait. Resolution and graphics in the options, 38 points. The sounds were measured as for 5.9.1. The check of the
chooser (605 points) did not run: nothing about it has changed. The replies to a rejected or blocked action (“The
system rejected the action” and three more) do not occur in the demo: for these, only the text and its English
version were checked. This bug was found and fixed: one invented line (“Line idle”) could have been taken for a
statement about the connection, and it was replaced.

5.10.2 (Typ-79-C: eleven color schemes, system lines half as often and without the lines about the picture tube) was
tested the same way, in the test browser without a graphics card and with the sample data of the demo. The color
schemes, 100 points: turquoise is color for color as it was up to 5.10.1. Each of the ten new schemes is as bright as
turquoise in every role (contrast against black, at most 4 percent off). Only the three bright lettering colors are
darker in Blue, Indigo, Violet and Magenta, and they stay above 15, 10 and 8 to 1. No lettering or line color is
close to the warning yellow or the warning red (Sand comes closest to the yellow), the invented lines stay dimmer
than real ones, and any two schemes can be told apart. On the running device, in landscape and portrait: eleven
buttons under “Appearance”, a tap switches the screen, its afterglow, its glow and the options and is stored in the
profile. In every scheme the screen paints only with that scheme's colors, black, white, yellow and red (the check
listens to the colors set while painting). In Magenta this was checked on all 15 sheets and with a missile warning.
An unknown name in the profile falls back to turquoise, and reloading and portrait keep the scheme. The invented
lines, 161 points: each of the 36 lines was written out in both languages (2434 versions), none carries the tag CRT
any more, and the widest one fits on one row in portrait (451 of 466 pixels). Between two appearances there are 9.5
to 48 seconds, 21.5 on average. Counted on the running device: 77 lines in 20 minutes, that is 3.9 a minute (5.10.1:
about 8). The remaining behavior was checked as for 5.10.1, in landscape and portrait. English: all 32 pictures of
Typ-79-C without untranslated, half-translated or shortened text, and the chooser of the color schemes was looked at
on the picture. The pointer test as for 5.10.0, 212 points each in landscape and portrait. Resolution and graphics
in the options, 38 points (the notes for 5.10.0 and 5.10.1 said 40, which was a miscount and has been corrected).
Looked at on the picture: all eleven schemes on the “Flight” sheet, plus Combat with a
missile warning, On foot, the options and portrait. The check of the chooser (605 points) and the measurement of the
sounds did not run: nothing about them has changed. One tiny deviation in turquoise: the “Data” light on the housing
is now drawn in the dark color of the scheme when idle (#0e453f instead of #0e3a34).

5.11.0 (the figure under “On foot” as a hologram in all three views; Typ-79-C: system lines about once a minute and 33
new ones) was tested the same way, in the test browser without a graphics card and with the sample data of the demo.
The figure, 123 points (new tool `figur/figur.cjs`): Classic and Leitstand each in eight window sizes from 4K down to
a phone, also in portrait and at double and triple pixel density. The canvas covers its field pixel for pixel, the
figure stands completely inside the field, the six labels lie inside the window without covering each other, and their
dots sit on the body part (largest deviation 0.6 pixels). On Full HD: an injured body part stands in the color of its
severity, the same as the dot of its label, a leg all the way down to the foot. The severely injured one blinks once a
second, with animations “Off” in the rhythm of the page. A place without armor is dimmer, and Classic follows the
chosen color. With “Off” and “Subtle” the picture stands still, with “Full” the light band travels and only brightens,
and when the operating system asks for reduced motion it stands still even then. Typ-79-C in landscape and portrait:
the figure stands completely inside the field of the graphic, red exists only for a severely injured body part, it
lights up once a second, the light band moves only the figure, and with “Reduce motion” everything stands still. What
the figure costs: the standing picture is painted once and only again when size, color, injuries or armor change. With
“Full” one frame costs 0.3 ms on Full HD and 1.4 ms in 4K without a graphics card (Classic; Leitstand 0.1 and 0.5 ms),
painted twenty times a second. The drawing: the tool `quelltext/werkzeug/figur` reproduces the checked-in table byte
for byte from the MakeHuman base mesh. The invented lines, 236 points: each of the 69 entries was written out in both
languages with smallest, largest and drawn values. Every line carries its tag, none contains a word that sounds like a
fault or could be taken for a statement about pilot, mission, place or connection. A monitored component appears only
as a filed series of readings under LOG, and the widest line fits on one row in portrait (463 of 466 pixels). Over 400
appearances per language: one entry per appearance, none repeats within twenty appearances, and on foot no line about
a ship's technology comes up. Counted on the running device: 21 appearances in 20 minutes, that is 1.05 a minute
(5.10.2: about four lines a minute), with 52 to 65 seconds in between. After a real message the next line comes no
sooner than without it. The remaining behavior was checked as for 5.10.1, in landscape and portrait. The color
schemes, 102 points: as for 5.10.2, plus the figure in Magenta. It reaches the screen as a finished, tinted picture,
so the check reads its colors off the screen: without injuries only the hue of the scheme, with injuries also the red
and the yellow of the warnings. English: all 32 pictures of Typ-79-C without untranslated, half-translated or
shortened text. The pointer test as for 5.10.0, 212 points each in landscape and portrait. Resolution and graphics in
the options, 38 points. Looked at on the picture: “On foot” in all three views with and without injuries, plus the
teletype with the new lines. The check of the chooser (605 points) and the measurement of the sounds did not run:
nothing about them has changed. The older test scripts for Classic and Leitstand did not run either, this test stand
lacked parts they need (Playwright for Python, gRPC). In both views only the figure has changed, and the new tool
checks it. Two defects came out of the testing and were fixed: in Classic the light of the base washed out the color
of an injured leg (a red leg stood pale pink at the bottom), now the color stays clean down to the foot. And the light
band cost 9.8 ms per frame in 4K because it recomputed the whole figure every time. Now it computes only its own
strip.

5.12.0 (Typ-79-C: new flight display, about a sixth of the computing work, anti-aliasing as an option) was tested the
same way, in the test browser without a graphics card and with the sample data of the demo. Partial picture equals
full picture (new tool `typ79/teilbild.cjs`): the device paints and uploads as in operation, and after every frame the
check compares pixel for pixel whether the drawing equals a completely repainted picture and whether the graphics card
holds the same. 19 scenes with interventions (tap and hold, running text, short message, new mission, change of color
scheme, reduce motion on and off, figure with injuries), in landscape, in portrait and at double pixel density: 613
checks, 607 intermediate frames and 1824 texture comparisons each, no finding. Old against new: 24 sheets and scenes
of 5.10.2 and of the new state side by side, drawing against drawing. Outside the flight display everything stands as
before, except in places no eye can see: anti-aliased edge pixels of the warning ring differ by at most 7 of 255
levels and a few single pixels by similarly little, because the browser rasterizes a stroke slightly differently in a
field with straight bounds. Different on purpose: the flight display, the line with the frame rate, and the stars in
Quantum now come to a complete rest without a jump instead of trailing off endlessly. The finished picture with tube,
housing and bloom differs by one of 255 levels on average and is 0.6 percent darker (the bloom starts smaller).
Switching on and off, compared side by side at nine points of the motion: the same. The direct reading path of the
screen (new tool `typ79/schirmbild.cjs`): the same frame on both paths, in landscape, portrait and Full HD on four
sheets each. Not a single value differs, and the control with one changed value triggers on every sheet (200,000 to
500,000 values). Performance (new tool `typ79/messen.cjs`), computing work per second of runtime at the level “High”
on seven sheets: in Full HD 10 to 13 seconds instead of 78 to 83 with 5.10.2, in 4K 47 to 56 instead of 306 to 325.
In Full HD 6 to 32 million pixels a second go to the graphics card instead of 54, in 4K 28 to 128 instead of 214. With
anti-aliasing a frame costs the same, except when the housing is rendered again. The tables are in
`quelltext/v2/LIESMICH.md`. Anti-aliasing, resolution and graphics in the options, 48 points, five of them new: off by
default, the checkbox smooths only the picture of the housing, which is rendered again exactly once, and the choice is
kept in the profile. The pointer test as for 5.10.0, 212 points each in landscape and portrait. The color schemes, 102
points. The figure, 123 points. The invented lines, 236 points. English: all 34 pictures of Typ-79-C without
untranslated, half-translated or shortened text, new among them the flight display in open space and in NAV mode. The
tests in the program pass. Looked at on the picture: the flight display in landscape and portrait above ground, in
open space and in NAV mode. The two preview pictures of the chooser were taken again. The check of the chooser (605
points) and the measurement of the sounds did not run: nothing about them has changed. These defects came out of
testing the rebuild and were fixed: the tabs before the chosen one first had pointed instead of round corners,
because up to 5.11 a setting of the canvas carried over from window to window and the rebuild cleans that up. A stroke
one pixel wide at the bound of a field left a trace in the neighboring field, and a bound through the middle of a
slanted edge or a text made two pixels differ: these became the rules for fields. The screen read its picture through
the path for the reduced copies even in operation, which was the largest item without a graphics card. And two labels
of the flight display (“Open space”, “Radar alt”) had no English version.

5.13.0 (one options menu for all three views, screen noise in three levels, pulse animation, “Set to economical”,
Typ-79-C does not compute identical frames again) was tested the same way, in the test browser without a graphics card
and with the sample data of the demo. The menu in all three views: every switch and every choice, profile, language,
change of view, demo and showing, “Set to economical” with “Undo”, also from the tablet and in ten window sizes in
German and in English, no finding. Rest in the picture (new tool `typ79/ruhe.cjs`): the device runs in time as in
operation, and the check computes every skipped frame anyway and compares it value for value with the one shown. 41
cases (screen noise in three levels, then every sheet without noise and pulse animation and with “Reduce motion”,
among them missile alarm, death, an injury, switching off and on and interventions in mid-run), in landscape and
portrait: 7700 frames, 2614 of them skipped and compared, none would have looked different. The control with a small
real difference triggers in every case. With “Reduce motion” 31 of 90 frames are computed on sheets with data and 5 to
6 without data. The chosen frame rate holds on screens with 60 and 144 hertz. Partial picture equals full picture
(`typ79/teilbild.cjs`) with the new pieces: landscape, portrait and both at double pixel density, 2504 checks, 2398
intermediate frames and 7296 texture comparisons in total. One finding in portrait, fixed (see below), none after
that. The direct reading path of the screen (`typ79/schirmbild.cjs`): 12 comparisons, no value differs. Measured on
the picture of Typ-79-C: screen noise in three levels, heart line on and off, the field with packets and frame rate in
the window “Account and network” once a second, the defense hint in every case of stock, “Landed. Service?” in every
setting. Performance of Typ-79-C (`typ79/messen.cjs`, Full HD, level “High”, seven sheets, computing work per second
of runtime, 5.12.0 and 5.13.0 measured one after the other): with “Reduce motion” 3.3 to 5.1 instead of 13.3 to 16.6
seconds, 70 percent less on average. With the default settings 13.3 to 19.0 against 14.1 to 18.1 seconds, 3 percent
more on average and thus less than the variation between two runs. The test machine ran slower than during the
measurement for 5.12.0: only the figures of one session compare. Classic: pulse animation, blinking (no warning more
often than once a second), service card and defense advice in 54 cases as in 5.12.0, the line with the update rate,
the limit at “Full” at nine monitor rates from 60 to 360 hertz (60 stays 60, 144 becomes 48, 240 becomes 60), the
window “Shields and damage” in 1536 cases without overflow. Leitstand: 49 checks (pulse, blinking, key row without a
vehicle, pictures of the decorative animations without a visible difference); the computing times are under
“Performance”. As for 5.12.0 and without a finding: resolution and graphics 48 points, the pointer test 213 points
each in landscape and portrait (new: a second M closes the options), the chooser 606 points, color schemes 102, figure
123, invented lines 236, stability 58 points. English: all 34 pictures of Typ-79-C without untranslated,
half-translated or shortened text. The tests in the program pass. The measurement of the sounds did not run: nothing
about them has changed. These defects came out of testing and were fixed: in portrait the underline of the last
teletype line lay exactly on the bound of its field, so it was missing or stayed as a remnant (since 5.12.0).
Measuring a text width changed the font of the canvas, so every window was painted twice after new text. And the
windows followed a data packet spread over several frames instead of in the same frame.

5.14.1 (three corrections to the measurement log): prompted by three logs from real Windows with the real game
(5.13.0 and 5.14.0, two computers, just under four hours in total). They showed no other fault: no dropout of the game
above 0.2 seconds, no real stutter of a display, every visible display drew every data packet, Typ-79-C on the second device steady at 30
frames per second, and after a restart of the game the program reconnected on its own. The detection of the window
in front from 5.14.0 works under real Windows. The corrections are tested against the rebuilt game and in the test
browser. Stability of Classic and Leitstand now has 65 points, all passed; new: a hidden page stands still for five
seconds and is visible before its next measuring step runs, and the report gives no stutter and about five seconds of
sleep, while a real stutter of twelve seconds with the page visible is still listed as a stutter. Typ-79-C at the
running program: the same test with the same result (5.1 seconds of sleep, no stutter); a hidden page that the browser
only slows to one step per second reports neither sleep nor stutter. New test in the program (`TestMessOhneSpiel`):
the game breaks off, cannot be reached for 40 seconds, connects and stays silent, comes back; four reasons are
written once each, the 23 attempts are counted, no line without packets gives game values, the pause is right to a
tenth of a second. Also started the program without the game: one line `strom_ende`, then only lines every five
seconds with `versuche`. The tests in the program pass, the Windows program builds. The preview pictures of Typ-79-C
are retaken (they show the version number). The tests of the views themselves did not run: nothing changed in them.
The three corrections have not yet run under real Windows.

5.14.0 (damage on the ship outline in all three views, option in three levels), tested in the test browser without a
graphics card, with the sample data of the demo and against the rebuilt game. The rule without a browser (new tool
`schaden/schaden.cjs`, 72 points, with a set clock): a face drops and the hull loses, the shield is reported shortly
after the hull, empty faces, all faces empty, collision, two faces, one, none, repair, leaving and re-entering,
another ship, the three levels, the systems, the session storage. Over 4000 random packets the sum of all sides is
always the reported loss. The path from the game to the picture (new tool `schaden/ansichten.py`, 228 points):
Classic, Leitstand with the drawing and with the shield field, and Typ-79-C at the same time against the rebuilt game.
Every view shows the same side at the same level, with four, two and one shield face, with its own and with the
generic outline, after reloading the page, after leaving and re-entering, after a repair and in the gunner's seat. The
option was switched with real clicks in the menu. No page reports an error. Looked at on the picture: the three levels
in every view, German and English, Typ-79-C in landscape and portrait, the window “Shields and damage” of Classic in
six window sizes from 4K to a phone, and all 69 drawings with their areas and the wedges for four and for two faces:
the wedges cover every outline completely. Typ-79-C with the new scene “hit”: partial frame equals full frame in
landscape and portrait, 1316 checks, 1263 intermediate frames and 3840 texture comparisons without a finding. Rest in
the picture, 43 cases in landscape and portrait: 8060 frames, 2760 of them skipped and compared, none would look
different; with “Reduce motion” 18 of 90 frames are computed in combat with damage, so the window “Ship” is not
repainted all the time. As for 5.13.0 and without a finding: the pointer test in landscape and portrait, 213 points
each, the chooser 606 points, the color schemes 102. English: all 35
pictures of Typ-79-C (new: hit from the side) without untranslated, half-translated or shortened text. The tests in
the program pass, the Windows program builds. Measurement log: stability of Classic and Leitstand now 63 points, all
passed. New in it: every view reports window size, visibility and quality settings, and a page that was hidden for
three seconds reports three seconds less visibility. Typ-79-C and the level “Full” of Classic were looked at on the
running program: settings and frame counters are right. Which window is in front was tested under Linux on a test
display with staged windows (game, cockpit window, browser, another program, none). Resolution and graphics, the direct reading path of the screen, the
figure, the invented lines, the sounds and the performance measurement did not run: nothing about them has changed.
This defect came out of testing and was fixed: the sides were lost as soon as the page reloaded, for example because
a second device in the same profile changed an option. Now the browser remembers them for the session.

5.14.3 (equipment of other players is no longer remembered, library for Windows raised, change list and developer
texts in German and English), tested against the rebuilt game and in the test browser. Three new tests in the
program: 900 lines of another player leave nothing behind (`TestFremdeAusruestungBleibtDraussen`); the whole path
through reading the file (`TestAusruestungErstMitEigenemNamen`): no equipment without your own name, with it the file
has been re-read, a line that has only begun counts once it is complete, another character gets its own equipment;
the diagnostics never give a player name and count only your own lines (`TestDiagnoseNurEigeneZeilen`). Cross-check:
without the filter and without the re-read the tests fail. Trial run against the rebuilt game, 18 points: the
Game.log holds lines of your own and of another player. Without the game the page shows no equipment. As soon as the
game reports the name, your own armor and weapons are there and nothing of the other player. While running, a line of
another player changes nothing, one of your own appears. The diagnostics count 17 of 21 lines as your own. The data
stream of the equipment, the diagnostics and the program's log give no player name. Classic shows your own equipment
under “On foot”. Library `golang.org/x/sys` 0.51.0: the vulnerability check (`govulncheck`) reports nothing for Linux
and Windows, `go mod verify` confirms all modules, and the program builds with an unchanged `go.mod`, the way the
check on GitHub does it. Discord message: 15 tests of the script, new among them two cards for German and English, the
limit of 6000 characters per message even with long texts and addresses, and the text of this version from the change
list (both languages unshortened). That test now runs with every check on GitHub. The new notice under “Info” in the
options menu: in Classic, Leitstand and Typ-79-C (landscape and portrait) and at phone size, German and English,
complete and without overflow. The tests in the program pass, the Windows program builds, and the tests of the scripts
“Marke umsetzen” (moving a tag, 27 points) and “Alte Versionen verbergen” (hiding old versions, 38 points) pass. The
preview pictures of Typ-79-C are retaken (they show the version number). The tests of the views themselves did not
run: nothing changed in them. The check box “Offer screen sharing” was checked in the source only. The new rule has
not yet run with the real game and a real Game.log. The message has not been tried in Discord itself: two cards in
one message are first sent when this version is published.

5.14.4 (chooser at startup in the order Typ-79-C, Leitstand, Classic; screen sharing through Discord only on request),
tested in the test browser with the demo. The
chooser and switching views, 696 points (606 before), all passed: three cards at 15 screen sizes in German and
English. New in it, per size and language: the cards are named and placed in the new order, side by side from left to
right and on a phone from top to bottom, and with an empty profile the “Default” label and the focus are on the
classic view. Keys 1 to 3 open Typ-79-C, Leitstand and Classic. The options of each of the three views list them in
the same order, and switching works in both directions. As before: “Don’t ask again”, fixed addresses, removed views,
the notice without WebGL 2, a rotated monitor, small screens. The chooser was looked at in landscape and portrait in German and at
phone size in English. The tests in the program pass (the test of the chooser knows the new order), the
Windows program builds, the test of the Discord message passes. The preview pictures of Typ-79-C were taken again
(they show the version number). Screen sharing through Discord, 72 points, all passed: the “Set up Discord” form in
Classic, Leitstand and Typ-79-C and at phone size, in German and English. With a fresh profile the box is not ticked.
Ticking it shows the warning, and “Save and connect” rests until you confirm or decline; nothing runs over the edge.
Without the confirmation the program itself refuses to switch it on and gives the reason in the language of the page.
Screen sharing that is already on does not ask again, and “Delete access” switches it off. Two new tests in the
program cover the default with earlier settings and the confirmation. The warning was looked at in Classic in German
and at phone size in English. The checks of the views themselves did not run: apart from the “Set up Discord” form,
nothing about them has changed. Not tested under real Windows and not with the real Discord.

5.15.0 (credentials encrypted, network mode only with a confirmed warning, the switch for the `Game.log` off by
default, setup on the first start), tested in the test browser against the running program, with the tests in the
program and as a Windows program under Wine. The new test tool `pruefwerkzeug/einrichtung/einrichtung.cjs`, 480
points, all passed, starts the program itself in empty folders. New installation: the start address shows the setup
with seven steps, in German and English, at six window sizes without sideways scrolling. The switches are at their
defaults (`Game.log` and network mode off), and each takes effect in the program at once. Network mode only comes on
through “Understood, switch on”; “Do not switch on” leaves it off. While it is off nobody gets in from the home
network, afterwards only with the key. “Done” leads to the view chooser. Options in Classic, Leitstand and Typ-79-C,
each in German and English: the exact wording of the warning with both buttons, switching off without a question, the
switch “Evaluate the game's Game.log” (takes effect at once, and the view says under “On foot” that reading is off),
the line about the credentials, “Open setup” and the way back. The “Connect tablet” page: warning in two steps, also
at the address the tray menu opens. Update from 5.14.4 with invented credentials: the setup appears once with the
existing values and changes nothing. Tablets get in with the existing key and see no setup. During the first 40
seconds the credentials stay in plain text, and an update that is taken back in that time leaves version 5.14.4
everything (played through with the 5.14.4 program). After that they are encrypted in the file, which only your own
account may read, and after a restart the program still knows them. Version 5.14.4 also starts with the new file but
then no longer knows the credentials. The folder on another PC, simulated with values that cannot be opened here: the
program starts, creates a new network key, says so in the options and keeps the unreadable values until new ones
replace them. 28 new tests in the program cover the storage, the transition, the grace period, a foreign account, a
system without protection, a second folder and file modes; the confirmation and the same wording of the warning in
all places; the default and the switch of the `Game.log` including the diagnostics; the setup first, after an update,
its references, and the update check only afterwards. All tests of the program pass; an older inventory test expected
reading to be on by default and was adapted. Counter-check: the tests and the test tool found all 17 defects built in
on purpose, for example switching on without confirmation, `Game.log` on by default, plain text next to the encrypted
value, an ignored grace period, discarded unreadable values, the setup shown to tablets. As a Windows program under
Wine, 28 tests passed, among them storage and transition with the data protection interface (DPAPI). Wine only
imitates it: this does not show that Windows really binds the values to your account. Long sessions (`stabil.py`,
Classic and Leitstand) with the new defaults: 65 of 65 passed, run before the last text changes to the setup. The
Windows program builds, and the test of the Discord message passes; the message shortens the long text of this
version and links to GitHub. Looked at: steps of the setup in German and English, also at phone width, the warning in
the options of Typ-79-C, the “Program” section in the Leitstand, the “Connect tablet” page, the hints after a move.
The other checks of the views (Typ-79-C, chooser at startup, figure, damage) did not run: in the views themselves
only the note under “On foot” changed, and the options have new lines under “Program”. Three older test scripts with
fixed paths were adapted in text only.

5.15.1 (approval before publishing, provenance for both packages; nothing changed in the program). The test
`.github/freigabe/test_pruefen.sh`, 90 points, all passed, covers the script that checks the approval against a
rebuilt GitHub (set up, without rules, without reviewers, not answering, unreadable answer) and the workflows
themselves, job by job (write permission only behind the approval, the check as first command, the order build,
attest, verify, publish). It detected all 24 faults built in on purpose. The approval on the real GitHub was tried by
the author on 29.12.2026: a run of “Alte Versionen verbergen” with “Nur nachsehen” waited until he approved it, and
the log names the reviewer and the approval. The workflows were checked with `actionlint`, without findings, and the
tests in the program pass unchanged. The step that attests the packages and its verification had never run on GitHub
before this version. The workflow only publishes if both succeed: that this version exists means they did. I could
not run `gh attestation verify` myself from here. The checks of the views did not run: only the version number
changed in the program.

5.15.2 (weapon total, advice on a lock, silence during a missile warning, age of the last data). The new test
`pruefwerkzeug/stabil/warnung.py` with the rebuilt game, in German and English, 50 of 50 points passed: twelve
reported weapons give three times the total of four, seven rows and “… and 5 more”, “12 / 12 ready” and without
weapon power “0 / 12”; on a lock Classic, Leitstand and Typ-79-C say “keep ready”, inbound they say “drop”; the game
then stays silent for 22 seconds: after six seconds the tone is off and the notice states the age, after 13 seconds
banner, red glow, card and alert are gone in all three views, and when the game returns the warning starts anew. Long
sessions (`stabil.py`, Classic and Leitstand): 65 of 65 passed. The tests in the program pass. Looked at: the weapons
window with twelve weapons, the notice with the age in Classic and Leitstand in both languages, Typ-79-C on a lock.
Not run: the English overflow check of the windows (`pruefen_en.py`); the two new texts sit in places that already
hold longer ones. Not tested with the real game: whether it reports a lock as an amber and an inbound missile as a
red warning light the way the rebuilt game does, and how many weapons a seat really reports.

5.16.0 (the update function checks the provenance attestation itself). The tests in the program (`herkunft_test.go`,
`herkunft_laden_test.go`) all pass, under Linux and as a Windows program under Wine: the real attestation of 5.15.1
for both packages; 114 attestations generated for the tests, of which exactly the 12 valid ones are accepted
(rejected among others: another repository, a recreated repository of the same name, another workflow, another
branch, another or no environment, a self-hosted runner, a foreign certificate authority, an expired certificate, a
missing or wrong entry in one of the logs, a wrong signature, another checksum, the same file under another name);
287 mutilations of the real attestation, none of which is accepted; 21 situations of the service (attestation in
the answer, only as a packed file at an address, missing, failing, rate limited, unreadable, too large); the
`-herkunft` call in 13 cases; and the installation: a package with matching size and checksum but without a valid
attestation is neither unpacked nor started. Cross-check with Sigstore's official library (`sigstore-go` 1.4.2,
`pruefwerkzeug/herkunft-orakel`): 112 cases went to both. In none does the program accept something the library
rejects, and in 27 it is stricter. A real update against the real GitHub, from a program of this state numbered
5.15.0 to the published 5.15.1. Under Linux: attestation confirmed (the log names the run, the source commit and the
time of signing), program swapped, the new version runs and is byte for byte the program from the package. With the
Windows program under Wine: attestation confirmed, program swapped and also identical to the one from the package.
The restart afterwards does not happen under Wine, because the tray icon through which the program quits is missing
there; started by hand, the swapped program reports 5.15.1. With a rebuilt GitHub, under Linux and with the Windows
program under Wine: a working forged package with matching size and checksum (without an attestation: “There is no
provenance attestation for this package”, with the real attestation of the real package: “could not be confirmed”),
only a foreign attestation, a failing service (two attempts, then “could not be loaded”), and under Linux also a
rate-limiting GitHub and an address that delivers nothing. After each of these runs the program file was unchanged,
nothing new was in the folder, and the forged program had never been started (it would have left a trace). Also a
successful update where the attestation only exists as a packed file at an address, the way GitHub will deliver it
in future. The address never appears in the log with its signature. Looked at in Classic, Leitstand and Typ-79-C,
in German and English: “Checking where the package comes from…” and the long rejection appear in full in the
“Updates” section and in the notice of the view, and the buttons are locked meanwhile. Tests of the workflow
scripts, all passed: `test_programm_prueft.sh` (98 points), `test_vorversion_prueft.sh` (79),
`test_wurzel_pruefen.py` (14 tests), `.github/freigabe/test_pruefen.sh` (now 94). Of 20 faults built in on purpose
the tests detected 19; the twentieth revealed a superfluous line, which was removed. Both scripts ran once against
the real GitHub: the new program confirms both packages of 5.15.1 and rejects a copy extended by one byte, and the
question to the previous version correctly ends with “Niemand zu fragen” (nobody to ask), because 5.15.1 does not
check anything yet. The workflows were checked with `actionlint`, without findings. On GitHub, in the first run of
“Prüfen” on 29.12.2026, on a GitHub-hosted runner and without my access: the program confirms both packages of
5.15.1 in all three ways (attestation in the answer, loaded from the real storage and unpacked, from the network
without signing in) and rejects the altered package. The cross-check with the library passes there as well, and the
built-in trust data are at Sigstore's current state. All tests of the program pass,
and the Windows program builds. A trial build of the packages: both carry the new license notes, and the programs
from them (the Windows one under Wine) confirm a real package of 5.15.1 and reject an altered one. The preview
pictures of Typ-79-C were regenerated with the new number. On the combined state with 5.15.2, once after merging:
all tests of the program, the Windows build and the test `pruefwerkzeug/stabil/warnung.py` from 5.15.2 (50 of 50 in
both languages, no page errors in any of the three views). The other checks of the views did not run: the “Updates”
section gained one sentence and one status line, and both were looked at.

5.17.0 (reduced combat view as a test feature in all three views, adjustable warning thresholds), tested in the test
browser without a graphics card, with the sample data of the demo and against the rebuilt game. The rule without a
browser (new tool `gefecht/gefecht.cjs`, 134 points, with a set clock): off by default, the switch, the defaults of
the five warning thresholds, every limit exactly at the value, just above and just below including rounding, inputs
(empty, text, negative, too large, red above yellow), unusable profiles, “Reset limits”, the change of the hull over
ten seconds, another ship, no hull value. It detected all eleven faults built in on purpose. The path from the game to
the picture (new tool `gefecht/ansichten.py`, 132 points): Classic, Leitstand and Typ-79-C at the same time against
the rebuilt game, each in its own profile. Off by default, the switch with real clicks in the options, values exactly
at the limits (yellow and red in the same places in all three views, including frame and small square), own limits
from the input fields, “Reset limits”, the change of the hull and its way back to “Stable”, Turret, reloading the
page, leaving and re-entering, a ship with two shield faces, switching off. In addition the missile warning in the
reduced view: locked, inbound (state and advice stand completely inside the flat window), the game falls silent in the
middle of the warning, reports again, all-clear. No page reports an error. Looked at on the picture: calm, missile
incoming and hit in every view, landscape and portrait, Classic and Leitstand in English too. In addition in Classic
and Leitstand: no vehicle, no shield, one and two shield faces, a ship without a drawing of its own, Stealth, missing
values, Turret; in Classic a ship with a jamming device and window sizes from Full HD down to a phone. The options
with all inputs in every view. Typ-79-C with the three new scenes: partial frame equals full frame in landscape and
portrait, 1506 checks, 1456 intermediate frames and 4416 texture comparisons without a finding. Rest in the picture,
47 cases in landscape and portrait, four of them new: 8780 frames, 3017 of them skipped and compared, none would look
different. With “Reduce motion” 31 of 90 frames are computed on the new sheet, as on the familiar combat sheet, and 22
during a missile warning (20 in portrait). The pointer test in landscape and portrait, 246 points each, 33 of them
new: the switch with a real click in the options, two sheet markers, sixteen keys, one tap one action, the banner over
the header line, Turret and the input fields of the limits. English: all 38 pictures of Typ-79-C without untranslated,
half-translated or shortened text. The check first reported “IN 10 S” as untranslated: the text is the same in both
languages and is now in its list of such texts. As before and without a finding: the chooser 696 points, the color
schemes 102, damage on the ship outline 72 and 228 points, stability of Classic and Leitstand 65 points. The tests in
the program pass, the Windows program builds. Load in Typ-79-C (`typ79/messen.cjs`, Full HD, level “High”, computing
work per second of runtime, measured over two seconds, without a graphics card): the new sheet “Overview” needs 114 ms
for painting instead of 172 ms on the familiar sheet “Weapons” and uploads 16.0 instead of 25.8 million pixels to the
graphics (35 instead of 53 ms), during a missile warning 175 instead of 239 ms and 23.8 instead of 46.6 million (53
instead of 109 ms). The 3D chain is the same on both sheets (11.2 and 11.4 seconds, 15.4 and 15.8 during the warning)
and by far the largest part without a graphics card: in total both sheets lie within the variation of two runs. For
this the tool measures longer on request (`--dauer`): during an alarm the housing is recomputed eleven times per
second, in bursts once a second and the same on both sheets; its trigger, the pulsing glow of the screen and the lamp
on the frame, is untouched by this version. The usual 0.3 seconds caught none or two of them by chance. On the
combined state with 5.15.2 and 5.16.0, once after merging: all tests of the program, the Windows build, the rule
(`gefecht/gefecht.cjs`), the path from the game to the picture (`gefecht/ansichten.py`), the test
`pruefwerkzeug/stabil/warnung.py` from 5.15.2 (now 54 of 54 in both languages) and the stability of Classic and
Leitstand (65 points), all without a finding. A defect came out of this and is fixed: when the game fell silent in the
middle of a missile warning, Typ-79-C withdrew it after ten seconds (as since 5.15.2), and its missile warner then
said “No threat”, on the familiar sheet as in the reduced view; there Typ-79-C and Classic also said “No warning light
on”. Now it says “No data” during that time. Both tests check this too (hence 132 and 54 points) and ran once more
afterwards; the new point in `warnung.py` fails on the state before. The rule and the stability test ran before the
fix: it changes three labels that neither of them reads. The picture checks of Typ-79-C (partial frame, rest, pointer
test, English), the chooser, the color schemes and damage ran before merging and were not repeated afterwards. 5.15.2
changes what the views show when the game is silent (which does not occur in them), the total in Classic's weapons
window and the advice on a lock; its English version is in the dictionary of the Typ-79-C page, which was looked up.
5.16.0 adds one sentence and one line under “Updates” to the options. Resolution and graphics, the direct reading path
of the screen, the figure, the invented lines, the sounds and the setup did not run: nothing about them has changed.
These defects came out of testing and were fixed: in Typ-79-C the state of a shield side depended on color alone
during a missile warning, because the whole screen is red there; now a small square stands next to the name of the
side. In Classic the large version of “Shields and damage” lost against the rules of the Turret tab, and values such
as “12 / 12” became needlessly small. The rule took a missing value as the limit 0 (not reachable through the input
fields).

5.18.0 (trading: round trip with return cargo, measured duration of your own routes, six filters), tested in the test
browser against the running program, with the tests in the program and once against the real UEX prices. The new test
tool `pruefwerkzeug/handel/rundreise.py`, 152 points, all passed, starts the program itself with invented prices and
an invented ledger, without game and without internet, and checks Classic, Leitstand and Typ-79-C, each in German and
English. The list: the round trip's profit, the return cargo line with its share, the number of your own runs behind
kaUEC/h; the “Return cargo” button switches it off and on again for all routes, and “Filters” counts the active ones.
The route's window: outbound and return cargo with prices, quantities and containers, the round trip time, for a
measured leg the number of runs and the sentence about the estimated empty return, the warning when the destination
only takes smaller containers, and “Exclude sale place”. The “Filters” window: all new lines, excluding and
re-allowing places; filters set by hand take effect and are stored in the profile, “Defaults” resets everything. In
addition every filter on its own through the page: return cargo off, automatic loading and unloading only, no places
on planets and moons, a place excluded, prices no older than 24 hours, only containers of at least 16 SCU, minimum
reserve, illegal goods also as return cargo, measured duration off. “Save as plan” creates two plans with the tick
(there and back) and one without it. The “My routes” window: the table with the median of time and profit per route
and ship, and the note when the `Game.log` is not being read. At 390 and 320 points width all three windows fit, and
the table's values stand under the route with their names. Typ-79-C: the rows of the sheet, the keys “Return cargo”,
“Filters” and “My routes”, both windows. In English no German word remains in list and windows, and the program loads
nothing during the check. Six new tests in the program with 100 check points (`handel_routen_test.go`) cover reading
and packing container sizes, every filter, reserve and budget, return cargo (when it counts, its money, illegal goods,
the system filter), the round trip time (measured, estimated, only the opposite direction measured), which runs count,
the median and the limit of 20 runs, the whole way from `Game.log` lines, and the cache of older versions. All tests
of the program pass. Counter-check: 42 faults built into the calculation on purpose and 24 into the interface. Six of
them went unnoticed at first: unknown container sizes with the container filter, the limit of the latest 20 runs, the
sentence about the empty return, the container line in the route's window, the switch for the measured duration in the
“Filters” window, and the “Return cargo” button in Classic and Leitstand. Tests and test tool were extended for them
and now detect all 66. Once against the real UEX (29.12.2026): the program loaded 114 terminals and 2,597 prices into
the new cache; almost every price names container sizes, 51 terminals load automatically. The calculation took 2 to 14
milliseconds per request, also with “From anywhere” and a large freighter, and the filters reduced the hits plausibly.
Found and fixed on the way: with small quantities the route's window wrongly warned about containers being too small,
and the “My routes” table stuck out over the edge on phones. Long sessions (`stabil.py`, Classic and Leitstand): 65 of
65 passed, run before the last small changes (version number, one dictionary entry, the demo's sample data). The
operation test of Typ-79-C (`typ79/bedienung.cjs`), landscape and portrait, 213 of 213 each: the new keys can be hit
as well. The Windows program builds. Looked at: list, route window, filters and “My routes” in all three views, and
the phone width. On the combined state with 5.15.2, 5.16.0 and 5.17.0, once after merging: all tests of the program,
the Windows build, `handel/rundreise.py` (152 of 152), the operation test of Typ-79-C (landscape and portrait, 246 of
246 each, since 5.17.0 including the reduced combat view) and the stability of Classic and Leitstand (65 of 65), all
without a finding. The tests of the three other versions (`gefecht/gefecht.cjs`, `gefecht/ansichten.py`,
`stabil/warnung.py`, the provenance tests outside the program) ran on their state and were not repeated afterwards: in
the source of the views, trading and the three versions only meet in the line with the version number, and new names,
style rules and dictionary entries do not overlap. This was looked up. The preview pictures of Typ-79-C were generated
anew with the new number. The other checks of the views (painting in pieces and quiet state of Typ-79-C, chooser at
startup, figure, damage, setup) did not run: only the “Trading” tab and its windows changed.

5.19.0 (reduced combat view on by default, journey display in the reduced Turret view, release text with the included
versions), tested in the test browser without a graphics card, with the sample data of the demo and against the mock
game. The rule without a browser (`gefecht/gefecht.cjs`, 141 points, 134 until then): an empty profile is on. Only a
profile that says so explicitly is off, and only the switch writes that: setting and resetting limits never add it,
and whoever switched it off stays with that. Cross-check: with the rule up to 5.18.0 the test objects in 15 places.
The path from the game to the picture (`gefecht/ansichten.py`, 156 points, 132 until then, all passed; Classic,
Leitstand and Typ-79-C at the same time against the mock game, each in its own profile): with an empty profile Combat
and Turret show the reduced version, and the profile says nothing about it. Switched off with real clicks in the
options, Combat looks as it used to and stays that way after a reload. The journey display in Turret: without a jump a
dash and “no destination”, while aligning the destination, during the jump “3:04”, “ArcCorp” and “38.47 Gm” (Typ-79-C:
“03:04” and the distance with one decimal place), a destination without a name with more than an hour left, after
arrival the dash again. Every large value stays completely inside its field, and Combat keeps showing decoys and
noise. Measured in addition, because those steps only see one screen size: the reduced Turret view during a jump on
eleven screen sizes (Classic five from Full HD to a phone in portrait, Leitstand three, Typ-79-C three), in German and
English, each with six pairs of values from 59 seconds and 999.9 km to 100 hours and more than 12,000 Gm, 132
measurements in all. Three defects came out of this and are fixed: the Leitstand set time and distance with wide gaps
(“3: 04”, “38, 47”), and the unit touched the edge of the field. In Classic a very long distance (“1,234.56 Gm”) stuck
out of the field by 3 to 6 pixels at several sizes. In portrait Typ-79-C cut a long distance short with three dots;
now a value is never shortened there, the type gets smaller instead. After that everything fits. Only a distance that
does not exist in the game (12,345.67 Gm) ends 3 to 4 pixels before the edge of the field in the Leitstand instead of
keeping the usual distance. Tools that test the familiar version now switch the reduced one off explicitly and ran
that way: missile warning, weapon total and stale data (`stabil/warnung.py`, 54 of 54 in both languages) and damage on
the ship picture (`schaden/ansichten.py`, 228 of 228). Typ-79-C: operation test in landscape and portrait, 246 of 246
each (run before the journey display, which has no touchable spot). Color schemes 104 points, two of them new: the
first sheet of Combat and Turret is the overview, and the profile ends up as it was before. Painting in pieces with
the new scene `gefecht-turret-sprung`, in which a jump begins and ends in the middle of the run: all 24 scenes in
landscape (791 checks, 2,304 texture comparisons), six scenes on Combat and Turret in portrait (192 and 576) and two
at double pixel density (68 and 192), without a finding. Quiet state in landscape: all 47 cases and the frame rates
without a finding. The English version across all 38 pictures: nothing untranslated, nothing half-translated, nothing
shortened. All new visible texts are in the English dictionary (`texte_sammeln.py --fehlend`, compared with the state
of 5.18.0). Release text: new test `quelltext/werkzeug/test_version.py` (five tests: which versions a section brings
along, the headings, the error cases, the call and the step „Version prüfen“ against a simulated `gh`), plus
`test_melden.py` with 22 tests now (three new ones on the follow-up messages and their order). Cross-check: 16
deliberately built-in faults along this path were all noticed. The text for 5.19.0 lists 5.17.0, 5.16.0 and 5.15.2 in
full. In Discord that makes four messages (text of 2,910, 4,800, 3,193 and 3,787 characters), all unshortened and each
below the 6,000 characters Discord allows per message in total. The test of the approval
(`.github/freigabe/test_pruefen.sh`, 94 check points) still passes. All tests of the program pass, and the Windows
program can be built. The preview pictures of Typ-79-C were generated anew with the new number. Looked at: the Turret
view during a jump in all three views in Full HD, on a tablet in portrait and on a phone, in German and English, also
with very long values. Not run: the quiet state of Typ-79-C in portrait, the direct read path of the screen (in Combat
it now reads the overview instead of the table), the stability of Classic and Leitstand, trading, the chooser at
startup, resolution and graphics, the figure, the invented lines, the sounds and the setup: they do not touch Combat
and Turret, or only through the sheet that happens to be shown. The older scripts with fixed paths have been adapted
to the new default in text only (`up52.sh` switches the reduced version off in the profiles) and did not run.

5.20.0 (pre-flight check on the ground in all three views, your own reference per ship and seat), tested in the test
browser without a graphics card, with the demo's sample data and against the rebuilt game. The rule without a browser
(new tool `vorflug/vorflug.cjs`, 313 points, with a clock set by hand): on by default, reading stores nothing, every
limit exactly at the value, just above and below, unusable input and profiles, the reference per ship and seat, each
of the ten lines, deselected lines and the notice on takeoff (pilot seat only, red lines only, only after five seconds
on the ground, at most once a minute). Of 29 faults built in on purpose one went unnoticed at first (one noise less
than in the reference still counted as “Reference saved”); the test was extended for it and now detects all of them.
The path from the game to the picture (new tool `vorflug/ansichten.py`, 172 points each in German and English):
Classic, Leitstand and Typ-79-C at the same time against the rebuilt game, each in its own profile. An F7A Mk II with
a reference of 6 weapons, 48 decoys and 5 noise shows “14 / 48” in yellow and “0 / 5” in red everywhere when it has 14
decoys and no noise. In addition “Save reference” with a real click, the question before replacing and its expiry, own
limits from the input fields, deselecting single lines, a missing weapon, an open door, thrusters off, faults, takeoff
with a red line (exactly one notice) and landing, a reference of its own at the gunner seat, a seat without weapon
control, switching off and on, reloading. In every step no name and no value is cut off, and no page reports an error.
Eight faults built in on purpose were all detected, and the test fails on the state before the fixes below. Typ-79-C
with the new scenes on the ground: partial frame equals full frame in landscape, portrait and fine, 2367 checks, 2274
intermediate frames and 6912 texture comparisons without a finding. Rest in the picture, 49 cases in landscape and
portrait, two of them new: 9140 frames, 3139 of them skipped and compared, none would look different. The pointer test
in landscape and portrait, 252 points each, six of them new: the line “Save reference” can be hit, with the lock a tap
stores nothing, without it exactly one reference, and nothing goes to the game. Found and fixed on the way: in Classic
the default window cut off long values in “Systems”, and the note about the reference was missing next to the button.
Red and green were both a filled diamond, so only the color told them apart; red is now a cross. In English “no
reference” was too long for the narrow lines (“no ref.”), and from three faults at once the line “Warning lights” did
not fit. The rest is now shown as a number; all 254 possible lists were measured in the three views and both
languages. The picture checks of Typ-79-C ran before this last change: there it only changes texts. Looked at in all
three views, in German and English, Classic also on a screen turned to portrait. On the state merged with 5.19.0,
everything without a finding: the program tests, the Windows build, both view tests (pre-flight check 172 points per
language, reduced combat view 156), stability (65 points), the pointer test in landscape and six of the 25
partial-frame scenes in landscape. Not repeated on that state: the other scenes, portrait, fine resolution and the
rest in the picture.

5.21.0 (the flight recorder as a window of its own in all three views: event list, curves, the recording up to the
death, saving as a report and an image), tested in the test browser without a graphics card, with the sample data of
the demo and against the rebuilt game. The rule without a browser (new tool `flugschreiber/flugschreiber.cjs`, 355
points, with a set clock): the first packet and the first after a gap only note the state, one reading per second also
across a reload, every kind of event with its lock time, the hits of a burst as one line, changing the vehicle, the
game's event and health zero as one death, the recording up to the death with the last state before it, the session
storage with strict checking (sample data never gets in), for how long the game has been silent, and an entry in the
English dictionary for every text. The counter-check for it (new tool `flugschreiber/gegenprobe.cjs`): 83 faults built
into the rule on purpose, one after the other, and the test detects each of them. Its first version let 14 of 72
through, among them the hold time of the weapons message, the upper limit of the list, the order in the session
storage and a viewed recording that was only remembered later. 19 check points were added for this. The path from the
game to the window (new tool `flugschreiber/fenster.py`, 267 points: 82 per view plus 21 in English): Classic,
Leitstand and Typ-79-C side by side, each with a rebuilt game and a program of its own. The view's button with a real
mouse (in Typ-79-C the drawn spot), 13 curves with the game's values, closing with Esc and with a tap beside the
window, closing and reopening at once, the missile warning with its warning band, the game falling silent in the
middle of the warning and while the recording up to the death is open, events one after the other, the small flight
recorder, reload and change of view, the options, death with the window appearing after the death scene (not earlier
and not much later), saving as a report and an image, switch off, options open, already viewed, clearing, sample data
and a phone held upright. Nothing went to the game, no page reports an error, the character's name is neither in the
window nor in the report. Looked at on the picture: window, options, the recording up to the death and the upright
phone in every view, the window in English too, a saved image, and the readings of a saved report line by line against
its curves. Classic, header: measured against 5.15.1 in 33 window sizes and both languages (width of the page, room
for the ship name and the line below it, position of the buttons). The page gets wider nowhere, no button sticks out.
On large screens, landscape and portrait, and in small portrait windows nothing loses room; in small landscape windows
the line below the ship name loses at most 39 pixels (less in English). One thing remains: in a window of 700 × 600
pixels the ship name is cut off by about 20 pixels in both languages. Windows narrower than about 720 pixels and
higher than about 520 pixels already scroll sideways in 5.15.1. Typ-79-C: the pointer test in landscape and portrait,
259 points each, seven of them new (the button “Flight recorder” opens its window, also with the lock on, and sends
nothing; under the open window the screen cannot be hit). On the combined state with 5.19.0 and 5.20.0, once after
merging and all without a finding: the rule, the counter-check and the path from the game to the window (the numbers
above), the tests of the program and the Windows build; looked at on the picture: the window, the options with the two
new sections “Pre-flight check” and “Flight recorder”, the recording up to the death and the upright phone, all in
every view. Typ-79-C: the pointer test (above), partial frame equals full frame across all 25 scenes in landscape,
portrait and at fine resolution (2467 checks, 2368 intermediate frames, 7200 texture comparisons), rest in the picture
across all 49 cases in landscape and portrait (9140 frames, 3075 of them skipped and compared, plus the upper limit of
the frame rate), the direct reading path of the screen (twelve comparisons; it had not run since 5.19.0) and English
across all 39 pictures. The neighbors in the same menu and the same bundle: the pre-flight check (rule 313 points, all
three views 172 per language), the reduced combat view (rule 141, views 156), silent game and weapon total
(`stabil/warnung.py`, 54 in both languages), the stability of Classic and Leitstand (65 points) and trading
(`handel/rundreise.py`, 152 points). The backdrop (236 points) ran before merging and was not repeated afterwards. The
chooser, the setup, resolution and graphics, the color schemes, the sounds, the figure and damage on the ship outline
did not run: nothing about them has changed. These defects came out of testing and were fixed: when the window was
closed and reopened in the same instant, it stood there empty and did not carry on, because the browser reports the
closing late and the clean-up hit the new window; this showed in a single run of the browser test under load, could
then be reproduced on purpose, and the test now stages the case in every view. The warning band “Missile incoming”
vanished three seconds after the last data packet, which read like an all-clear; now it says “No data” after ten
seconds (the rule since 5.15.2). After a reload of the page a second reading came at once within the same second. Next
to the curves of the recording up to the death stood the last reading, a state up to one second old: the list already
named the last hit, the number beside it did not yet; now it shows the state from the last data packet before the
death. Whoever had already viewed the recording up to the death got it shown once more after the death scene. In
Classic the labelled button took the room of the character's name in portrait format and up to 165 pixels of the line
below the ship name in small landscape windows; there it now shows only its symbol. In the Leitstand the tab bar
overflowed in English with the Interdiction tab, the Discord button and the new button at the same time; it now fits
itself in two further steps. The classes of the window were at first named as briefly as classes of the views
themselves and got in each other's way; they now begin with `f-`.

5.21.1, false lines when the ship is switched on or off. The occasion: two flight recorder reports and two measurement
logs from the real game (30 December 2026, about ten minutes of flight in all, one ship). Without a finding: one reading
per second without a gap, the recording up to the death, two aborted quantum jumps, data after the death as well, the
update from 5.19.0 on real Windows. Wrong were three lines about hydrogen, seven faults and one “Countermeasures
restocked”. Tested: the rule of the flight recorder (`flugschreiber/flugschreiber.cjs`, now 380 points), including the
re-enacted sequence from the reports: the false lines stay away, the real ones are there. Its counter-check
(`flugschreiber/gegenprobe.cjs`): 97 built-in faults, each detected. Pre-flight check and landing prompt
(`vorflug/vorflug.cjs`, now 332 points). From the game to the picture: flight recorder (`flugschreiber/fenster.py`, now
273 points, two new ones per view: switching off and on with falling hydrogen and a brief red light adds no line, a
standing fault is listed after five seconds) and pre-flight check (`vorflug/ansichten.py`, now 176 points per language,
new with the ship switched off). Two defects came out of this and were fixed: Classic and Leitstand also reported
“Hydrogen low” while the ship was off. And next to “not reported” the word “Hydrogen” was cut off in Classic and in the
Leitstand; it now says “unknown”. Also silent game and weapon total (`stabil/warnung.py`, 54 points), the tests of the
program and the Windows build. The checks of the other parts did not run: nothing about them has changed. The five
seconds for a fault are an estimate: the reports only name its beginning, not its duration.

5.21.2, the radar light and the covered window. The occasion: “Fault: Radar” messages on a flight during which the radar
worked, plus two flight recorder reports and a measurement log from the real game (30 December 2026, about 28 minutes of
flight). Without a finding there: the data of the game, the second device and the correction for countermeasures from
5.21.1. Wrongly named was a gap of 1728 seconds: the game had been sending all the time, only the window was covered.
Tested without a browser: flight recorder (`flugschreiber/flugschreiber.cjs`, now 404 points), its counter-check
(`flugschreiber/gegenprobe.cjs`, 100 built-in faults, each detected), damage on the ship picture (`schaden/schaden.cjs`,
now 75 points), pre-flight check (`vorflug/vorflug.cjs`, 332 points). From the game to the picture: flight recorder
(`flugschreiber/fenster.py`, now 282 points, three new ones per view: the red radar light is called “Radar lock on us”
and colours no system, and with the window covered the recording goes on without a gap), pre-flight check
(`vorflug/ansichten.py`, 176 points per language), damage on the ship picture (`schaden/ansichten.py`, 228 points),
jumps, sustained load and covered page (`stabil/stabil.py`, 65 points), silent game and weapon total
(`stabil/warnung.py`, 54 points). One test step waited too briefly: without a graphics card Typ-79-C needs almost a
second per picture, and a hit just before the death reached the page only afterwards. With 5.21.1 it was the same. The
check now waits for the hit. Also the tests of the program, among them a new one for the warning lights in the
measurement log, and the Windows build.

5.21.3, update notice, measurement log and gap in the flight recorder. The occasion: feedback from a player and a flight
recorder report from the real game (31 December 2026) with a gap of 38 seconds although the game had been closed before.
New is `stabil/update.py` (108 points, German and English) with a rebuilt GitHub: the button appears in all three views
only with a new version and then stays, in eight window sizes from 800 × 1280 to 3840 × 2160; a click shows “Updates”
and installs nothing; after reloading the page it is there again; an even newer version changes the number. Also “Save measurement log” without, during and after a
recording. Flight recorder: the rules (`flugschreiber/flugschreiber.cjs`, now 408 points) and from the game to the
picture (`flugschreiber/fenster.py`, now 288 points, two new ones per view: uncovering the window while the game is
silent adds neither a gap nor a sample, and the real gap afterwards is listed). Jumps, sustained load and covered page
(`stabil/stabil.py`, 65 points), setup (`einrichtung/einrichtung.cjs`). Also the tests of the program, among them new
ones for the repeated check and the last recording, and the Windows build.

5.22.0, color scheme “Hornet” and the all-clear after a fault. Color schemes (`typ79/farben.cjs`, now 111 points): in
every role “Hornet” is as bright as turquoise, keeps its distance from the warning yellow and the warning red and can
be told apart from all others; turquoise is the closest. All-clear: the rule with a clock set by hand
(`entwarnung/entwarnung.cjs`, 21 points: waiting time, flicker, start-up, system switched off, missing lights, NAV mode, pause in
the data, leaving the ship, another ship) and the three views in the demo in German and English
(`entwarnung/ansichten.cjs`, 58 points, including the switch with a real click). False alarms: the shield starting up with
timings from a real recording (4.9 to 6.7 seconds) and the weapons in NAV mode (`flugschreiber/flugschreiber.cjs`, now 429
points; counter-check with 107 built-in faults, all detected); in the browser every view stays silent during 6.7 seconds of
red. Also the invented system lines next to a
fault and its all-clear (`typ79/kulisse.cjs`, only that part), the tests of the program and the Windows build.

5.22.1, calmer quantum travel in Typ-79-C: pictures of aligning, of the jump and without a jump. The partly redrawn
picture equals the fully redrawn one, in landscape, portrait and fine resolution (`typ79/teilbild.cjs`, only the quantum
scenes), and no skipped frame is missing (`typ79/ruhe.cjs`, only that part).

5.23.0, travel between star systems and the picture in the jump tunnel. The rule with a clock set by hand and sequences
modeled on the measurements of other projects (`reise/reise.cjs`, 58 points: entry, arrival, failed transit, entry not
seen, death, pause in the data, standing up, impact, quantum travel) and the three views in the demo in German and
English (`reise/ansichten.cjs`, 73 points: entry, spin, remaining time, arrival, flight recorder, g-load, switch). The
flight recorder (`flugschreiber/flugschreiber.cjs`, now 445 points; counter-check with 110 built-in faults, all detected)
and its window against the rebuilt game (`flugschreiber/fenster.py`, in German). Typ-79-C: in the tunnel the partly
redrawn picture equals the fully redrawn one, in landscape, portrait and fine resolution (`typ79/teilbild.cjs`), no
skipped frame is missing (`typ79/ruhe.cjs`, only that part), and the operation in landscape and portrait
(`typ79/bedienung.cjs`). Also the all-clear in all views, the tests of the program and the Windows build.

Not tested: the jump tunnel (5.23): whether the game reports the same values to you as in the measurements of others
(about 204 g, frozen speed, falling quantum fuel, about 92 seconds) and whether a transit takes equally long on every
route. The start-up (5.22): whether fifteen seconds are enough for large ships, too; only five start-ups have been
measured so far. The all-clear (5.22): whether three seconds suit every ship and how often the lights change in a real
fight. The radar light (5.21.2): that it means “another radar has locked on to us” rests on two other projects that
found this independently of each other. It is not confirmed in our own game; that is why the measurement log now records
every change of the lights. The covered window (5.21.2) in a real browser behind the real game: the check only tells the
page that it is covered. If a browser freezes the page completely, a gap remains, and the list calls it that. On the
evening of 30 December 2026 (still with 5.21.1) it froze the page on the gaming PC once after 28 minutes and once after
three, then for more than two hours. Since 5.21.2 the page holds a web lock, which according to Microsoft keeps Edge from
putting it to sleep. Tested is only that the page holds the lock, not that the browser goes by it. Also not
tested: the flight recorder (5.21) with the real game in combat: how it times hits and shields and whether the event
list is right then (so far only one death by self-destruct has been seen, after which data kept arriving); whether the
hold times from 5.21.1 are enough for every ship; what it reports for “Weapons ready” with heat or
an empty capacitor (the line “Weapons: x of y not ready”
comes from that); whether the window appears at the right time after the death scene and for how long the screen of
Typ-79-C stays dark afterwards. Also real tablets and phones (window sizes were tested in the test browser) and saving
in browsers other than Chrome. Also not tested: the pre-flight check (5.20) with the real game: whether it reports all
weapons on the ground and does so in every situation, what it really leaves out at a seat without weapon control,
whether “landed” arrives reliably in hangars and on landing pads, and whether the default limits fit (shields 95 and
50 percent, hull 99 and 75, hydrogen 90 and 25, quantum 90 and 20, decoys and noise 99 and 25 percent of the
reference). Also not tested: trading from 5.18 with the real game: whether the measured duration from a real
`Game.log` is right (I
staged the lines for purchase and sale; they are read as before), whether the game and UEX write the places in a way
that assigns a measured leg to its trading place (otherwise the estimate stays there), and whether what UEX says about
automatic loading and container sizes matches what the terminals in the game really offer. How well the estimated
empty return of a measured leg fits will only show in practice. Also not tested: the reduced combat view (5.17, on by
default since 5.19) with the real game: whether the arrangement delivers in a fight what it promises, and whether the
default limits fit (shield per side 40 and 15 percent, hull 80 and 40, decoys 12 and 5, noise 2 and 0, boost 35 and
15). Since 5.19 this includes the journey display in Turret: according to the interface the game reports the
destination only while aligning and during the jump, and time and distance left only during the jump. Whether it
reports this to a gunner the way it does to the pilot is open. Also open is what the game reports for “Weapons ready”
with heat or an empty capacitor, which is why no limit colors it. How much frame rate the new sheet of Typ-79-C costs
or saves on the gaming PC has not been measured with a real graphics card (without one it saves on painting and
uploading, not on the 3D chain). Also not tested: the release text with the included versions in the real workflow
(5.19): the step „Version prüfen“ will then ask GitHub for the last released version for the first time, and Discord
will get follow-up messages for the first time. Both were tested against simulations, not for real. Also not tested:
the provenance check when updating (5.16) under real Windows and the way it runs for you. The first update that is
really checked is the one from 5.16.0 to the version after it: versions before 5.16.0 do not check anything yet. Three
things were not possible from my test machine, because my access signs every request to GitHub and blocks two servers:
a request without signing in, the real storage GitHub will point to in future, and the comparison of the built-in
trust data with Sigstore's current state. They run in the workflow “Prüfen” on GitHub instead (see above). The program
rejects attestations in the successor of the transparency log (Rekor v2); there is none for this repository yet that
could show it. The new step in “Version veröffentlichen” runs for the first time with this version: that the version
exists means it passed. Also not tested: the new features of 5.15 under real Windows: whether the data protection
interface (DPAPI) protects and opens there as expected (under Wine it is only imitated), the update from a real 5.14.4
with real credentials and a connected tablet, the “Network mode” entry in the tray menu, and taking over a real
Discord sign-in. With the real game: whether everything else runs as usual without reading the `Game.log`, and whether
switching it on in the middle of a session brings equipment and trading at once (it does with the rebuilt game). Also
not tested: damage on the ship outline (5.14) with the real game: whether the estimated side matches what the hologram
in the game shows. Open are how the game reports shield and hull in time on a hit, whether ballistics hit the hull
without lowering the shield (then the loss stays without a side), in which order it reports two and four shield faces
(assumed: front, rear, left, right, as the shield ring has always shown them) and how many faces which ship has. Also
not tested: whether the measurement log recognizes the game in front under real Windows; that part was only compiled
for Windows, and under Linux the real game under Wine was not tried. Also not tested: the new features of 5.13 with a
real graphics card and the real game: how much the rest in the picture saves there, how “Reduced” looks on a real
screen, and whether the defense hint and “Landed. Service?” in Typ-79-C come at the right time with real values (the
rules are the same as in Classic and Leitstand). Also not tested: the rebuild of Typ-79-C (5.12) with a real graphics
card. How much more smoothly the picture runs there has not been measured, all figures come from the test browser,
which computes the graphics on the processor. The new flight display has not seen the real game yet: whether the
compass rose follows the heading calmly near a celestial body, and whether the game really reports no heading in open
space (a dash stands there then). Also not tested: the figure under “On foot” (5.11) with the real game. I set up
injuries and armor by hand instead of reading them from a real `Game.log` (how they are read has not changed), and how
the hologram looks and runs on a real tablet or phone and with a graphics card only your own look will show. Also not
tested: Typ 79 with the real game, on Windows and with a real graphics card. All that is known so far comes from a
tester's pictures of 27 December 2026: Typ-79-C runs with the real game, and display and tabs are right. Still open:
how smoothly the picture runs and how much performance it takes from the game. The commands take the same route as in
the other views, but from Typ 79 I have only triggered them against the demo. The new sounds have only been measured,
not heard. The new version of Typ-79-C (5.10) has not run with the real game or a real graphics card yet: how smoothly
the picture runs in 4K (only the painting time without a graphics card is measured), whether the game delivers usable
values for heading and climb rate in open space (without them the stars only pass straight ahead), whether the
temperature rises when there is a fire on board, and whether the game reports the cabin's values while you are seated.

Not testable without real Windows and the real game: the trade log with a real `Game.log` (the line
format comes from StarCargoTracker samples of October 2026), the Inventory tab with a real `Game.log` (the lines
for received blueprints and destroyed ships come from samples of other projects of December 2026), whether all
in-game location names match those of UEX, the tray icon and its menu, remembering
the window position (new, never run with a real Edge window), access from a tablet over a real
home network as a whole, the load with a graphics card, and why exactly the tester's settings
were lost. Two possible causes are removed and storage moved from the browser to the program.

The English texts are my own translation using the game's terms. No native speaker has
proofread them. The dictionary is `quelltext/ui/i18n/en.json`, one line per text.


## Building it yourself

In the `quelltext` folder: `bridge` is the program (Go 1.26 or newer), `bauen.bat` builds
`SC-Cockpit.exe`. `ui/klassik/klassik.html` is the classic view,
`ui/gemeinsam.js` the shared part (profiles, language, warning without power), `ui/start/start.html`
the chooser at startup, `ui/i18n/en.json` and the `en_*.json` files next to it the dictionary. The
Leitstand is generated from the classic view when building: `ui/leitstand` only holds what differs
(sheet, style, color table), so a new window in the classic view appears in the Leitstand by itself.
`v2` is version 2 of the interface, the device Typ-79-C: modules of their own without a bundler, on three.js
(WebGL 2); `v2/LIESMICH.md` (German) explains structure, rules and test tools.
`python ui/build.py` assembles everything for the program.


## Privacy and contact

SC Cockpit has no server of its own, no ads and no usage statistics. The author receives no data from you.

- **Game data** (telemetry, `Game.log`) stays on your PC. In network mode it is also shown on the devices you connect in
  your home network, and it travels there unencrypted (see “Tablet and phone”).
- **What SC Cockpit reads on your PC:** the telemetry the game itself offers. To find it, it looks for the game folder,
  on Windows also in the RSI Launcher's log, and reads the telemetry passphrase from your game profile
  (`attributes.xml`). It reads the `Game.log` and the game's older logs only while “Evaluate the game's Game.log” is
  switched on (off by default since 5.15.0). Independently of that, it looks at when the `Game.log` was last changed,
  to choose the most recently played channel between LIVE and PTU. It does not open the file for that.
- **Other players:** from the `Game.log`, SC Cockpit only evaluates what concerns you. It skips lines about other
  players' equipment without keeping anything (since 5.14.3).
- **Flight recorder** (since 5.21): the recording of the last minutes contains only your own flight data and the events
  derived from it. Its purpose is to show you what happened before a hit or a death. It lives in the browser's session
  storage on the device that shows the view, not in the program and not in the profile. Anything older than the chosen
  length (1, 5 or 10 minutes) drops out continuously, the recording up to the last death is kept for one hour at most.
  All of it ends when the browser tab is closed, and at once with “Clear recording”. Only what you save yourself as a
  report or an image reaches the disk. Those files stay until you delete them and do not name your character. None of
  it is sent to anyone.
- **Files:** settings, profiles, ledger, inventory, last location and logs are next to the program, or under `%APPDATA%\SC Cockpit`
  if it runs straight from the ZIP. They stay until you delete them. The log can contain addresses of devices in your home network.
- **Credentials:** network key, a passphrase entered by hand, client secret and sign-in for Discord have been stored
  encrypted in `sc-cockpit.json` and `discord-token.json` since 5.15.0: on Windows bound to your Windows account
  through the system's data protection interface (DPAPI), on Linux bound to the device's ID and your user account.
  This protects when the files fall into other hands, not against programs running under your own account. If a
  system offers no protection, they are stored in plain text as before, and the options say so under “Program”.
- **Internet:** GitHub is asked for updates and UEX for prices. Both see your IP address, as any website does, and both
  can be switched off, already in the setup on the first start. No game data is sent. When you install an update, the
  program also asks GitHub for the package's provenance attestation (since 5.16.0), naming only the package's checksum.
- **Discord** is contacted only if you set it up. Names from the voice channel are shown, not stored.

Questions, problems and privacy: https://github.com/thedeadflint-cpu/sc-cockpit/issues. Everything there is public, so do
not post logs, passphrases or other private data.

A security vulnerability does not belong there. Report it privately at
https://github.com/thedeadflint-cpu/sc-cockpit/security/advisories/new (see `SECURITY.md` in the repository).


## Disclaimer

SC Cockpit is a free hobby project. It is provided as is, and you use it at your own risk.

- **No warranty.** Nobody promises that the program runs without errors, works on your PC or is fit for a particular
  purpose. It is not signed and only partly tested with the real game, see “State of testing”.
- **Values can be wrong.** Trade prices are reported by players at UEX, flight times and hourly earnings are
  calculated, the data on ships, weapons and items are stock values from community data, and some things are
  estimates, such as the side that was hit. Do not rely on them alone in the game.
- **The game can change.** With any patch the telemetry and the `Game.log` may look different, and functions stop
  working. There is no claim to updates, support or the project being continued.
- **Your game account.** Cloud Imperium's terms apply to your account. Whether you use add-on programs such as this
  one is your own decision.
- **Liability.** The author is liable only for intent and gross negligence, and for defects only if they were
  fraudulently concealed. This is what German law provides for gifts (sections 521, 523 and 524 of the German Civil
  Code, BGB). Liability that cannot be excluded by law remains unaffected.


## Licenses

See the `lizenzen` folder: telemetry interface (Cloud Imperium, SDK license), fonts B612, B612 Mono,
Orbitron and Saira, for Typ 79 also Michroma, Oxanium, Saira Stencil One, Share Tech Mono and the digit font SCSegment
taken from DSEG7 (all SIL Open Font License), three.js for the graphics of Typ 79 (MIT), systray (Apache 2.0),
go-qrcode (MIT), golang.org/x/sys and Go (BSD), the Sigstore trust data for the provenance check (Apache 2.0,
`SIGSTORE.txt`). Reading trade lines follows StarCargoTracker (MIT). Prices: UEX. The program icon is drawn by myself. No graphics, logos or
icons from the game are used. The top views of the ships are simplified drawings of my own without approval by
Cloud Imperium (`UMRISSE.txt`). The figure under “On foot” is a drawing of my own: the combat suit is my own design,
the body shape comes from the public-domain base mesh of the MakeHuman project (CC0 1.0, `FIGUR.txt`, in German).
