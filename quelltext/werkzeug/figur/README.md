# Figure under “On foot”: tool for regenerating it

Deutsch: [`LIESMICH.md`](LIESMICH.md).

The figure that all three views show as a hologram under “On foot” is a flat drawing seen from the front:
`quelltext/ui/figur.json`. There is no 3D body in the program, and nothing rotates (Basti's requirement of 28 December
2026). This tool generates the drawing. If you only build the program you do not need it: the finished table is in
the repository. It is needed when pose, build or combat suit are to change.

What the table contains and how it is painted is described in the header of `quelltext/ui/figur.js`. Origin and
rights: `lizenzen/FIGUR.txt`.

## Where the figure comes from

- **Body shape**: the base body of the MakeHuman project, public domain (CC0 1.0 Universal, `LICENSE.md` of the
  project, sections C and D). It is not in the repository and does not go into it. Whoever regenerates the figure
  downloads three files into a separate, empty folder outside the repository:

  | File | Address | sha256 (as of 28 December 2026) |
  |---|---|---|
  | `base.obj` | https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/3dobjs/base.obj | `8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c` |
  | `default.mhskel` | https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/rigs/default.mhskel | `99f179bce0aa850b45d4191a1d0d234c5851f881c057439470ded3bddf729a24` |
  | `default_weights.mhw` | https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/rigs/default_weights.mhw | `0f3641d651ae3d00ad6b4ccee43142edb109d3bd909d27d9e4139ef1beed8625` |

  The tool only reads these data (points, faces, bones, weights). It uses no program code from MakeHuman.
- **Combat suit**: helmet, visor, plates, slats, belt, backpack, pouches, holster and all panels are an original
  design of this project (`ruestung.py`). No model from the game, from a film or from third parties, and it stays that
  way: whoever changes the armour draws it themselves.

## Usage

```
python3 -I quelltext/werkzeug/figur/figur.py FOLDER
python3 quelltext/ui/build.py
```

`FOLDER` is the folder with the three files. The run writes `quelltext/ui/figur.json` and says at the end whether the
file changed. With `--ziel FILE` it writes somewhere else, for comparing. `build.py` checks the table and inserts it
into the three views.

It needs Python 3 with numpy, scipy, scikit-image and Pillow, about 5 GB of memory and about one minute of computing
time. With the same three files and the same library versions (Python 3.13, numpy 2.5, scipy 1.18, scikit-image 0.26,
Pillow 13.0) the result is, byte for byte, the table of the repository. Other versions may pack the greyscale image
differently: the file then changes without the figure changing visibly.

Downloaded files are foreign data. Hence the separate folder and the switch `-I`: Python then loads nothing from the
current folder and nothing from environment variables.

## Steps

| Step | File | What happens |
|---|---|---|
| 1 | `gitter.py`, `haltung.py` | read mesh, skeleton and weights. The base body stands with arms spread: lower the arms, close the legs slightly, shoulders and waist a little wider, pelvis a little narrower |
| 2 | `koerperfeld.py` | the body becomes a distance field on a grid with 2 mm cells (370 × 900 × 260 cells) |
| 3 | `baukasten.py`, `ruestung.py` | the combat suit: each plate is a shell over the smoothed body, bounded by a polygon of the front view. Plus freely shaped parts (helmet, backpack, pouches) and painted panels |
| 4 | `zeichnung.py` | front view. A fine map records for each point which part is in front (0.67 mm per point). Tiny islands are dropped, the borders become smoothed lines: weight 3 outline, 2 plate edge, 1 painted panel. The brightness results from light, edges and joints and becomes a small greyscale image (WebP) |

Units: decimetres, x to the right in the picture (that is the left side of the body), y upwards, the soles are at
y = −8.33. Body parts: 1 head, 2 torso, 3 left arm (on the right in the picture), 4 right arm, 5 left leg, 6 right
leg. The table contains integers, 200 units per decimetre, origin at the top left.

## Changing it

- **Pose and build**: the settings of `haltung()` in `haltung.py` (angles of upper and lower arm, legs, collarbone,
  hand) and the table `ys`/`ss` in it (width per height).
- **Armour**: `ruestung.py`. A plate is one call of `platte` with name, body part, polygon and thickness. `male` puts
  a panel on an existing plate (that only gives a fine line), `koerper` shapes a part freely.
- **Reference points of the labels**: `ANKER` in `zeichnung.py`. Classic and Leitstand use the body parts, Typ-79-C
  uses the armour slots.
- **Brightness**: `tonwert` in `zeichnung.py`.

After a change: run `build.py` and look at the figure in all three views, landscape and portrait, with and without
injury (Classic and Leitstand: `?view=fuss&demo=165`, Typ-79-C: `pruefwerkzeug/typ79/bild.cjs`). `build.py` rejects a
table above 120 KB because it is part of every view.
