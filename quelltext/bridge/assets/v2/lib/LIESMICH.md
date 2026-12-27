# three.js

Grafikbibliothek der Ansichten Typ-79-A, Typ-79-B und Typ-79-C (Version 2 der Oberfläche, Quelltext unter `quelltext/v2/`).

- Version 0.188.0, Lizenz MIT (`LICENSE` in diesem Ordner, auch unter `lizenzen/three.js-MIT.txt`)
- Quelle: Paket `three` von npm (https://registry.npmjs.org/three/-/three-0.188.0.tgz), Ordner `build/`
- Beide Dateien sind unverändert. `three.module.js` lädt `three.core.js` aus demselben Ordner.

Prüfsummen (SHA-256), `quelltext/ui/build.py` vergleicht sie bei jedem Bau:

    39285d39d35cc2200d6f702a4ecdd72289ee905fdc47efee823b3b254221e25d  three.module.js
    d1b39908842386771ba74ea324af1e0e9778f9c3667a95fb2e4bef07038519a7  three.core.js

Die Dateien liegen nur hier und nicht noch einmal unter `quelltext/v2/`: Das Programm liefert sie aus diesem Ordner
aus (`/v2/<Version>/lib/…`), und die Module der Version 2 holen sie über `../lib/three.module.js`. Für eine neuere
Fassung beide Dateien ersetzen, die Prüfsummen hier und in `build.py` nachtragen und die Ansichten prüfen.
