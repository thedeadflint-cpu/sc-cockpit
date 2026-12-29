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
4. On the first start the dashboard shows the setup (since 5.15.0): seven short steps through the switches that touch
   the rules of the game, your security or your data. Evaluating the `Game.log` is off by default; switch it on there
   or later in the options.
5. Other devices: right-click the tray icon or the menu entry, “Connect tablet”, choose “Switch network mode on” and
   confirm the warning with “Understood, switch on” (since 5.15.0), then open the address there. Network mode is not
   encrypted: see “Tablet and phone” in `README.md`. The tray entry “Network mode” only switches it off.

Firewall: open port 8942/TCP for your home network, e.g. `sudo ufw allow from 192.168.0.0/16 to any port 8942 proto tcp` or
`sudo firewall-cmd --permanent --add-port=8942/tcp && sudo firewall-cmd --reload`.

- Own window: Chrome, Edge, Brave, Vivaldi or Chromium. Otherwise the default browser opens.
- Tray icon: KDE shows it; GNOME needs the AppIndicator extension. Quit without it: menu entry, the “Connect tablet” page, or `-beenden`.
- Wayland: the window uses XWayland so it can be placed. If blurry, set `"browser_optionen": ["--ozone-platform=wayland"]` in `sc-cockpit.json`.
- Game not found: set `sc_ordner` in `sc-cockpit.json` to the `StarCitizen` folder or the Wine prefix.
- Credentials (since 5.15.0): the network key, a passphrase entered by hand and the Discord access are stored
  encrypted in `sc-cockpit.json` and `discord-token.json` (AES-256-GCM). The key is not stored: it is derived on every
  use from the device's ID (`/etc/machine-id`) and your user account, and both files are readable for your account
  only. This protects when a file falls into other hands (backup, cloud folder, a folder passed on). It does not
  protect against programs running under your account or against root, because any program may read the device's ID.
  The desktop keyring (GNOME Keyring, KWallet) would be stronger, but it is missing on some systems and asks for a
  password at startup when you log in automatically. On another device, in another account or after reinstalling the
  system the values cannot be read: see “Troubleshooting” in `README.md`. Without a device ID the values stay in plain
  text as before, and the options say so under “Program”.

Tested with a simulated game on X11 only; not with the real game, KDE, GNOME or Wayland.
