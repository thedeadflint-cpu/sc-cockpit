# SC Cockpit 5.4 for Linux

This project is unofficial and independent. It is neither endorsed nor supported by Roberts Space Industries or
Cloud Imperium Games.
Data use and contact: see “Privacy and contact” in `README.md`. No warranty: see “Disclaimer” there.

Runs on the PC you play Star Citizen on and shows the cockpit there and on any device in your home network (second PC,
tablet, phone), which only needs a browser. Views, profiles and trading: see `README.md`.

1. Unpack into a permanent folder, e.g. `~/SC-Cockpit`.
2. In the game options (Comms, FOIP, VR & Head Tracking) set Game Telemetry, Game Telemetry Actions and Game Telemetry
   Debug Info to Yes, Local Services Access to Local Only.
3. Start `./sc-cockpit`. Add it to the application menu with `./sc-cockpit -menueeintrag`.
4. Other devices: right-click the tray icon or the menu entry, “Connect tablet”, turn on network mode, open the address there.

Firewall: open port 8942/TCP for your home network, e.g. `sudo ufw allow from 192.168.0.0/16 to any port 8942 proto tcp` or
`sudo firewall-cmd --permanent --add-port=8942/tcp && sudo firewall-cmd --reload`.

- Own window: Chrome, Edge, Brave, Vivaldi or Chromium. Otherwise the default browser opens.
- Tray icon: KDE shows it; GNOME needs the AppIndicator extension. Quit without it: menu entry, the “Connect tablet” page, or `-beenden`.
- Wayland: the window uses XWayland so it can be placed. If blurry, set `"browser_optionen": ["--ozone-platform=wayland"]` in `sc-cockpit.json`.
- Game not found: set `sc_ordner` in `sc-cockpit.json` to the `StarCitizen` folder or the Wine prefix.

Tested with a simulated game on X11 only; not with the real game, KDE, GNOME or Wayland.
