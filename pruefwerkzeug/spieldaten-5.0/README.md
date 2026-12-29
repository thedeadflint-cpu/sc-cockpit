# Game data for Star Citizen 5.0

Deutsch: [`LIESMICH.md`](LIESMICH.md), the more detailed version. Status: 22 December 2026.

This folder documents how the data tables were moved from game version 4.10.3 to 5.0. To use the tables in another
build, copy the three files from `daten/` to `quelltext/bridge/assets/daten/` and rebuild, or put the folder `daten`
next to the program.

## Content

- `daten/schiffe.json`, `daten/waffen.json`, `daten/items.json`: tables in the existing format
- `unterschiede-4.10.3-zu-5.0.csv`: every single change (2,173 lines)
- `werkzeug/angleichen_5.0.py`: alignment of the ship table, see below

## Source

- 5.0: https://github.com/Azharran/sc-unpacked-data, commit 750275f of 19 December 2026, game version 5.0 LIVE, build
  13468618
- The previous data set https://github.com/StarCitizenWiki/scunpacked-data was still at 4.10.3 (commit 997c6a2 of
  10 December 2026).
- Both are produced with the same tool (ScDataDumper) from the game files.

## What was checked

1. With `daten_bauen.py` the tables of 5.2 can be rebuilt byte for byte from the previous data set.
2. The 4.10.3 output of the new source matches the previous data set for all 189 weapons and 5,099 items. For the 332
   ships only the pilot DPS of 46 ships, the cargo of one ship and the flight values of one ship differ.
3. A second source for 5.0 (https://finder.cstone.space): 12 of 15 samples match; the other three showed stored pages
   from before the 5.0 release and count neither for nor against.
4. The patch notes (https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0) fit the tables: energy weapons about
   +145 %, ballistic weapons up to +116 %, missiles +145 %, size 1 shields +17 %.
5. A trial build with the new tables: Go tests passed, the Windows build works. Not tested with the real game.

Not confirmed independently: flight values, masses, hull values, cargo and quantum values of the ships.

## Alignments and gaps

- **Pilot DPS and alpha (52 ships):** the 5.0 source counts more turrets as pilot weapons than the previous tables.
  The values are converted to the previous way of counting.
- **Scorpius Wikelo Sneak Special:** speed and turn rates contain the deduction from 4.10.3.
- **Nomad Teach's Special:** cargo of 24 SCU added from the cargo grid of the game; the source omits it.
- **MPUV Cargo:** speed and turn rates are missing in the source and are 0.
- **45 item names kept from 4.10.3:** they are missing in the 5.0 export. `items.json` only contains names and kind,
  no numeric values.
- **11 ship classes are gone,** mostly special editions that no longer occur in the 5.0 game data.

## Rights

Neither data set contains a licence file, so there is no explicit permission to redistribute; that already applied to
the 4.10.3 data. The RSI terms of service prohibit disassembling the software and copying content without permission;
the fan kit FAQ prohibits commercial use. No rule was found that explicitly allows fan tools such values. This is not
legal advice. See also `lizenzen/DATEN.txt`.
