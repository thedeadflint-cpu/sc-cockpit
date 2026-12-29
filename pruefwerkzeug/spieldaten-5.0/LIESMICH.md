# Spieldaten für Star Citizen 5.0

English: [`README.md`](README.md) (kürzer gefasst)

Stand 22.12.2026. Eingebaut in `5.2.1-daten-5.0/SC-Cockpit-5.2.1-Daten-5.0.zip`. Die Originaldateien von SC Cockpit 5.2 sind unverändert. Für eine andere Fassung die drei Dateien aus `daten/` nach `quelltext/bridge/assets/daten/` kopieren und neu bauen, oder den Ordner `daten` neben das Programm legen. Im Menü der MFD-Ansicht nennt der Text in `ui/src/boot.js:37` und `ui/i18n/en.json` noch die alte Quelle.

## Inhalt

- `daten/schiffe.json`, `daten/waffen.json`, `daten/items.json`: Tabellen im bisherigen Format
- `unterschiede-4.10.3-zu-5.0.csv`: jede einzelne Änderung (2.173 Zeilen, öffnet in Excel)
- `werkzeug/angleichen_5.0.py`: Angleichung der Schiffstabelle, siehe unten

## Quelle

- 5.0: https://github.com/Azharran/sc-unpacked-data, Commit 750275f vom 19.12.2026, Spielstand 5.0 LIVE, Build 13468618
- Der bisherige Datensatz https://github.com/StarCitizenWiki/scunpacked-data steht weiter auf 4.10.3 (Commit 997c6a2 vom 10.12.2026).
- Beide entstehen mit demselben Werkzeug (ScDataDumper) aus den Spieldateien. Die französische Quelle ist ein kleines Projekt einer einzelnen Person.

## Was geprüft wurde

1. Mit `daten_bauen.py` lassen sich die Tabellen aus 5.2 bytegenau aus dem bisherigen Datensatz nachbauen.
2. Die 4.10.3-Ausgabe der neuen Quelle stimmt bei allen 189 Waffen und 5.099 Gegenständen mit dem bisherigen Datensatz überein. Bei den 332 Schiffen weichen nur die Piloten-DPS von 46 Schiffen, die Fracht eines Schiffs und die Flugwerte eines Schiffs ab.
3. Zweite Quelle für 5.0, https://finder.cstone.space: 12 von 15 Stichproben stimmen. Waffen: CF-337 Panther, Mantis GT-220, Omnisky IX, Revenant. Raketen: Ignite II, Arrester III, Tempest II, Dominator II. Schilde: GUARD, HAVEN, Shimmer, Guardian. Die übrigen drei (M7A, FR-66, Citadel) zeigten genau die alten 4.10.3-Werte; abgerufen wurden dort gespeicherte Seiten von vor dem 5.0-Start. Sie zählen weder dafür noch dagegen.
4. Patchnotes laut https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0: Energiewaffen etwa +145 % (Tabelle: Median +145 %), ballistische Waffen bis +116 % (Median +116 %), Raketen +145 % (alle 25 verglichenen +145 %), Schilde Größe 1 +17 % (passt).
5. Die Seite citadelsc.com nennt „5.0.0“, zeigt für die Gladius Dunlevy aber noch alte Werte. Sie widerspricht damit den Patchnotes und wurde nicht verwendet.

Nicht unabhängig bestätigt: Flugwerte, Massen, Rumpfwerte, Fracht und QT-Werte der Schiffe. EverArk zeigt dieselben 5.0-Werte, nutzt aber dieselbe Art Export.

6. Probebau mit den neuen Tabellen in einer Kopie: Go-Tests bestanden, Windows-Bau gelingt. Nicht getestet wurde mit dem echten Spiel.

## Angleichungen und Lücken

- **Piloten-DPS und -Alpha (52 Schiffe):** Die 5.0-Quelle zählt mehr Geschütztürme zu den Pilotenwaffen als die bisherigen Tabellen. Die Werte sind auf die bisherige Zählweise umgerechnet. Gegenprobe: Dieselbe Regel trifft bei 4.10.3 alle 46 abweichenden Schiffe. Für sieben neue Schiffe ist die Zählweise vom Grundmodell oder einem bauähnlichen Fahrzeug übernommen. Beispiel F7A Hornet Mk II: 3.828 nach bisheriger Zählweise, 9.186 nach der Quelle.
- **Scorpius Wikelo Sneak Special:** Tempo und Drehraten enthalten den Abzug aus 4.10.3. Die Grundwerte sind in 5.0 gleich, der Abzug selbst ist für 5.0 nicht prüfbar.
- **Nomad Teach's Special:** Fracht 24 SCU aus dem Frachtraster des Spiels ergänzt, die Quelle lässt sie aus.
- **MPUV Cargo:** Tempo und Drehraten fehlen in der Quelle und stehen auf 0. Laut Star Citizen Wiki wurden die MPUV zu einem Rumpf mit Modulen zusammengelegt.
- **45 Gegenstandsnamen aus 4.10.3 behalten:** Sie fehlen im 5.0-Export, etwa ORC-mkX Arms (XenoThreat v2). Ohne sie würde das Programm diese Teile in der Rüstungsanzeige nicht erkennen, und ein Test des Programms schlug fehl. In `items.json` stehen nur Namen und Art, keine Zahlenwerte.
- **11 Schiffsklassen entfallen,** überwiegend Sondereditionen, die in den 5.0-Spieldaten nicht mehr vorkommen.

## Rechte

Beide Datensätze enthalten keine Lizenzdatei. Eine ausdrückliche Erlaubnis zur Weitergabe gibt es also nicht, das galt aber schon für die 4.10.3-Daten. Die Nutzungsbedingungen von RSI (https://robertsspaceindustries.com/en/tos) verbieten das Zerlegen der Software und das Kopieren von Inhalten ohne Erlaubnis; das Fankit-FAQ verbietet kommerzielle Nutzung. Eine Regel, die Fan-Werkzeugen solche Werte ausdrücklich erlaubt, wurde nicht gefunden. Das ist keine Rechtsberatung.
