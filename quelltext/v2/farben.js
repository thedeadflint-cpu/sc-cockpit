/* Farbschemata des Flachschirms Typ-79-C, wählbar unter Optionen, Darstellung (seit 5.10.2). Türkis ist die Farbe ab Werk und
   unverändert der Stand bis 5.10.1. Die elf anderen sind daraus abgeleitet.

   Ein Schema besteht aus zehn Rollen, von der hellsten zur dunkelsten: weiss (Glanzlichter, gedrückte Stellen), hell (Werte),
   klar (Namen, normale Schrift), satt (Rahmen und kräftige Linien), mittel (Beschriftung, die erfundenen Systemzeilen), matt
   (Unbelegtes), dunkel und fein (zarte Linien, Raster), flaeche (gefüllte Felder) und tinte (Schrift auf gefüllten Feldern).
   Dazu grund (das Restleuchten des Schirms) und licht (sein Schein auf dem Gehäuse).

   Regeln, damit jedes Schema so gut lesbar ist wie Türkis (pruefwerkzeug/typ79/farben.cjs rechnet sie nach):
   - Jede Rolle hat dieselbe Leuchtdichte wie in Türkis, nur der Farbton wechselt. Ausnahme: In Blau, Indigo, Violett und
     Magenta sind hell, klar und satt etwas dunkler, weil diese Töne sonst zu Weiß verblassen. Ihr Kontrast zu Schwarz bleibt
     über 8 zu 1.
   - Gelb und Rot gehören den Warnungen (warn und rot in typ/c.js) und sind in jedem Schema dieselben. Darum gibt es kein
     Schema in Gelb, Bernstein, Orange oder Rot, und jedes Schema hält Abstand zu beiden Farben.
   - Klassik lehnt sich an die klassische Ansicht an: deren Cyan (#52d9ff) für Schrift und Rahmen, fast weiße Werte,
     graublaue Beschriftung.
   - Hornet (seit 5.22.0) lehnt sich an das Cockpit der Anvil F7A Hornet Mk II an. Die Farbtöne sind an einem Bild aus dem Spiel gemessen:
     helles Mint für Werte, Schrift und Rahmen (dort #b1fedd und #3bf2a6), gedämpftes Stahlblau für Beschriftung und feine Linien (dort
     #39737a), blaugraues Restleuchten wie auf ihren Bildschirmen (dort #2c494f). Die Helligkeit je Rolle folgt der ersten Regel.
   Die Namen stehen deutsch hier und werden wie alle Texte der Optionen übersetzt (i18n/en.json, en_typ79.json). */
export const ROLLEN = ['weiss', 'hell', 'klar', 'satt', 'mittel', 'matt', 'dunkel', 'fein', 'flaeche', 'tinte'];
const S = (id, name, farben, grund, licht) => ({ id, name, f: Object.fromEntries(farben.split(' ').map((h, i) => [ROLLEN[i], '#' + h])), grund: '#' + grund, licht: '#' + licht });
export const SCHEMATA = [
  S('tuerkis', 'Türkis', 'e9fffb a8ffee 56ecd2 2cc4ae 1e9486 176e64 0e453f 0a2f2b 1b8779 021412', '0b3530', '5ff2d6'),
  S('klassik', 'Klassik', 'f5fcff d9f3ff 8ce1fe 34bee5 5d8aa4 46667b 184159 122c3e 23839e 091219', '173143', 'a0e5fe'),
  S('hornet', 'Hornet', 'ecfff4 c1fcdb 86e9ba 46c58b 598c92 40696f 2a4145 1b2c30 3a8668 081311', '183338', '86efc0'),
  S('gruen', 'Grün', 'ecfff0 bdfecc 72ee96 51c575 3d9558 2c6f41 1b4528 12301b 36884f 051509', '14351e', '79f39c'),
  S('limette', 'Limette', 'f3fdeb d5fbb4 aee678 8cbe58 698f41 4d6b30 30421d 202e13 5f823a 0c1305', '253316', 'b4ec7d'),
  S('blau', 'Blau', 'f8fbff d2e3fe 8fbafd 6ca4fc 4c84db 3862a3 223d68 162a47 4578c9 061122', '1a2f50', '97bffd'),
  S('indigo', 'Indigo', 'f9faff dce0fe abaffd 9698fc 7979e0 5a5aa7 37386a 252649 6e6fcd 0f0f23', '2b2b52', 'b1b5fd'),
  S('violett', 'Violett', 'fbf9ff eadcfe caa6fd bd8bfc 9c70d3 74539e 493364 312244 8f65c1 160d20', '38274e', 'ceabfd'),
  S('magenta', 'Magenta', 'fff9fc fed9f1 fd9bde f478cf c263a6 914a7b 5c2e4e 3f1f35 b25a97 1d0a17', '47223c', 'fda2e0'),
  S('eis', 'Eis', 'f6fbff e1f1ff b5dafb 92b4d2 6e889f 516576 323f4a 222b32 647c91 0c1116', '263039', 'bedffe'),
  S('weiss', 'Weiß', 'fbfbfa efefeb d6d6d1 b0afab 858581 636360 3e3d3c 2a2a28 797975 111110', '2f2f2e', 'dcdbd7'),
  S('sand', 'Sand', 'fdfbf3 f8efd2 e3d5aa bcaf88 8e8466 69624b 433d2f 2d291f 81785d 13110b', '322e23', 'e9dab0')
];
// Das Schema zu einer Kennung. Eine unbekannte Kennung (oder keine) gibt die Farbe ab Werk.
export const schema = id => SCHEMATA.find(s => s.id === id) || SCHEMATA[0];
