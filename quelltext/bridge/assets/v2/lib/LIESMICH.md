# three.js

Grafikbibliothek der Ansicht Typ-79-C (Version 2 der Oberfläche, Quelltext unter `quelltext/v2/`). English below.

- Version 0.188.0, Lizenz MIT (`LICENSE` in diesem Ordner, auch unter `lizenzen/three.js-MIT.txt`)
- Quelle: Paket `three` von npm (https://registry.npmjs.org/three/-/three-0.188.0.tgz), Ordner `build/`
- Beide Dateien sind unverändert. `three.module.js` lädt `three.core.js` aus demselben Ordner.

Prüfsummen (SHA-256), `quelltext/ui/build.py` vergleicht sie bei jedem Bau:

    39285d39d35cc2200d6f702a4ecdd72289ee905fdc47efee823b3b254221e25d  three.module.js
    d1b39908842386771ba74ea324af1e0e9778f9c3667a95fb2e4bef07038519a7  three.core.js

Die Dateien liegen nur hier und nicht noch einmal unter `quelltext/v2/`: Das Programm liefert sie aus diesem Ordner
aus (`/v2/<Version>/lib/…`), und die Module der Version 2 holen sie über `../lib/three.module.js`. Für eine neuere
Fassung beide Dateien ersetzen, die Prüfsummen hier und in `build.py` nachtragen und die Ansichten prüfen.

## English

Graphics library of the Typ-79-C view (version 2 of the interface, source code under `quelltext/v2/`).

- Version 0.188.0, MIT licence (`LICENSE` in this folder, also under `lizenzen/three.js-MIT.txt`)
- Source: the npm package `three` (https://registry.npmjs.org/three/-/three-0.188.0.tgz), folder `build/`
- Both files are unchanged. `three.module.js` loads `three.core.js` from the same folder.

`quelltext/ui/build.py` compares the SHA-256 checksums listed above on every build. The files exist only here and not
a second time under `quelltext/v2/`: the program serves them from this folder (`/v2/<version>/lib/…`), and the modules
of version 2 fetch them through `../lib/three.module.js`. For a newer version, replace both files, update the
checksums here and in `build.py`, and check the view.
