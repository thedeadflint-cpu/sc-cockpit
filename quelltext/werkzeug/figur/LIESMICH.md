# Figur unter „Zu Fuß“: Werkzeug zum Neuerzeugen

English: [`README.md`](README.md)

Die Figur, die alle drei Ansichten unter „Zu Fuß“ als Hologramm zeigen, ist eine flache Zeichnung von vorn:
`quelltext/ui/figur.json`. Im Programm gibt es keinen 3D-Körper, und nichts dreht sich (Bastis Vorgabe vom 28.12.2026).
Dieses Werkzeug erzeugt die Zeichnung. Wer nur baut, braucht es nicht: Die fertige Tabelle liegt im Repository.
Gebraucht wird es, wenn sich Haltung, Statur oder Kampfanzug ändern sollen.

Was die Tabelle enthält und wie sie gemalt wird, steht im Kopf von `quelltext/ui/figur.js`. Herkunft und Rechte:
`lizenzen/FIGUR.txt`.

## Woher die Figur kommt

- **Körperform**: der Grundkörper des Projekts MakeHuman, gemeinfrei (CC0 1.0 Universal, `LICENSE.md` des Projekts,
  Abschnitte C und D). Er liegt nicht im Repository und kommt auch nicht hinein. Wer die Figur neu erzeugt, lädt drei
  Dateien in einen eigenen, leeren Ordner außerhalb des Repositorys:

  | Datei | Adresse | sha256 (Stand 28.12.2026) |
  |---|---|---|
  | `base.obj` | https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/3dobjs/base.obj | `8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c` |
  | `default.mhskel` | https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/rigs/default.mhskel | `99f179bce0aa850b45d4191a1d0d234c5851f881c057439470ded3bddf729a24` |
  | `default_weights.mhw` | https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/rigs/default_weights.mhw | `0f3641d651ae3d00ad6b4ccee43142edb109d3bd909d27d9e4139ef1beed8625` |

  Das Werkzeug liest nur diese Daten (Punkte, Flächen, Knochen, Gewichte). Programmcode von MakeHuman benutzt es nicht.
- **Kampfanzug**: Helm, Visier, Platten, Lamellen, Gürtel, Rucksack, Taschen, Holster und alle Felder sind ein eigener
  Entwurf dieses Projekts (`ruestung.py`). Kein Vorbild aus dem Spiel, aus einem Film oder von Dritten, und das bleibt
  so: Wer die Rüstung ändert, zeichnet selbst.

## Aufruf

```
python3 -I quelltext/werkzeug/figur/figur.py ORDNER
python3 quelltext/ui/build.py
```

`ORDNER` ist der Ordner mit den drei Dateien. Der Lauf schreibt `quelltext/ui/figur.json` und sagt am Ende, ob sich
die Datei geändert hat. Mit `--ziel DATEI` schreibt er woandershin, zum Vergleichen. `build.py` prüft die Tabelle und
setzt sie in die drei Ansichten ein.

Braucht Python 3 mit numpy, scipy, scikit-image und Pillow, rund 5 GB Arbeitsspeicher und etwa eine
Minute Rechenzeit. Mit denselben drei Dateien und denselben Fassungen der Bibliotheken (Python 3.13, numpy 2.5,
scipy 1.18, scikit-image 0.26, Pillow 13.0) kommt Byte für Byte die Tabelle des Repositorys heraus. Andere Fassungen
können das Graubild anders packen: Dann ändert sich die Datei, ohne dass sich die Figur sichtbar ändert.

Geladene Dateien sind fremde Daten. Darum der eigene Ordner und der Schalter `-I`: Python lädt dann nichts aus dem
aktuellen Ordner und nichts aus Umgebungsvariablen.

## Ablauf

| Schritt | Datei | Was geschieht |
|---|---|---|
| 1 | `gitter.py`, `haltung.py` | Gitter, Skelett und Gewichte lesen. Der Grundkörper steht mit ausgebreiteten Armen: Arme senken, Beine leicht schließen, Schultern und Taille etwas breiter, Becken etwas schmaler |
| 2 | `koerperfeld.py` | Der Körper wird ein Abstandsfeld auf einem Gitter mit 2 mm Maschenweite (370 × 900 × 260 Zellen) |
| 3 | `baukasten.py`, `ruestung.py` | Der Kampfanzug: jede Platte eine Schale über dem geglätteten Körper, begrenzt durch ein Vieleck der Vorderansicht. Dazu frei geformte Teile (Helm, Rucksack, Taschen) und aufgemalte Felder |
| 4 | `zeichnung.py` | Ansicht von vorn. Eine feine Karte hält je Punkt fest, welches Bauteil vorn liegt (0,67 mm je Punkt). Winzige Inseln fallen weg, die Grenzen werden zu geglätteten Linien: Gewicht 3 Umriss, 2 Plattenkante, 1 aufgemaltes Feld. Die Helligkeit entsteht aus Licht, Kanten und Fugen und wird ein kleines Graubild (WebP) |

Maße: Dezimeter, x nach rechts im Bild (das ist die linke Körperseite), y nach oben, die Sohlen stehen bei y = −8,33.
Körperteile: 1 Kopf, 2 Torso, 3 linker Arm (im Bild rechts), 4 rechter Arm, 5 linkes Bein, 6 rechtes Bein. In der
Tabelle stehen ganze Zahlen, 200 Einheiten je Dezimeter, Ursprung oben links.

## Ändern

- **Haltung und Statur**: die Vorgaben von `haltung()` in `haltung.py` (Winkel von Ober- und Unterarm, Beinen,
  Schlüsselbein, Hand) und die Tabelle `ys`/`ss` darin (Breite je Höhe).
- **Rüstung**: `ruestung.py`. Eine Platte ist ein Aufruf von `platte` mit Name, Körperteil, Vieleck und Stärke. `male`
  legt ein Feld auf eine vorhandene Platte (das gibt nur eine feine Linie), `koerper` formt ein Teil frei.
- **Bezugspunkte der Beschriftungen**: `ANKER` in `zeichnung.py`. Die Körperteile nutzen Klassik und Leitstand, die
  Plätze der Rüstung nutzt Typ-79-C.
- **Helligkeit**: `tonwert` in `zeichnung.py`.

Was sich bewährt hat: Platten als Schalen über dem geglätteten Körper statt Kugeln und Ellipsoiden (die sehen nach
Spielzeug aus). Die Linien aus der feinen Karte ziehen, nicht aus dem Gitter mit 2 mm, sonst wackeln sie in der
Vergrößerung. Eine steile Kurve für die Helligkeit (hoch 1,5), sonst wirkt die Figur wie eine volle Fläche statt
durchscheinend.

Nach einer Änderung: `build.py` laufen lassen und die Figur in allen drei Ansichten ansehen, quer und hochkant, mit
und ohne Verletzung (Klassik und Leitstand: `?view=fuss&demo=165`, Typ-79-C: `pruefwerkzeug/typ79/bild.cjs`).
`build.py` lehnt eine Tabelle über 120 KB ab, weil sie in jeder Ansicht steckt.
