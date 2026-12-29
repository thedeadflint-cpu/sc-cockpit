# English version of the interface

Deutsch: [`LIESMICH.md`](LIESMICH.md).

`en.json` is the dictionary German → English for all views. The key is the German text exactly as it appears in the
source code. The build script (`ui/build.py`) inserts the file into all pages; it is only read when English is
selected.

- Simple entries: `"Fahrwerk": "Landing gear"`. Texts written in CAPITALS also find the entry in normal spelling
  (`FAHRWERK` becomes `LANDING GEAR`); a separate entry in capitals takes precedence.
- Patterns for composed texts: `"Rumpftreffer −{0#} %": "Hull hit −{0} %"`. `{0}` stands for any text (it is
  translated itself), `{0#}` for numbers only.
- The entries in CAPITALS come from the MFD view that existed up to 5.9.0. They stay because Typ 79 falls back on them
  (see below). Two lines of a button label are separated there by a vertical bar: `"FLUG-|BEREIT": "FLIGHT|READY"`.

The texts of the shared options menu (`ui/optionen.js`, since 5.13.0) are in `en_optionen.json`, those of the reduced
combat view (test feature, since 5.17.0) for all three views in `en_gefecht.json`, those of the pre-flight check
(since 5.20.0) including its section in the options in `en_vorflug.json`. In a line's value of the pre-flight check
“kein Soll” is shortened there to “no ref.”: the narrow fields cut the long form off. It is written out in the note
beside the button (“kein Soll gemerkt”, “no reference saved”).

What is still missing is shown by `python3 werkzeug/texte_sammeln.py --fehlend` (searches the source code for German
texts without an entry; it also reports names and identifiers, which need none).

## Version 2 (Typ 79)

The entries of the Typ 79 devices are in `en_typ79.json`. Like all `en*.json` files it is inserted into every page;
the build script aborts if two files translate the same key differently.

- Version 2 draws its texts and translates them with `U(text)` and `G(text)` from `v2/kern/zeichner.js`. If `U` finds
  no entry in normal spelling, it takes the one in capitals from the former MFD view and writes it like the German
  text. A word that already exists there therefore needs no second entry.
- No new entry “capitalised at the start” if the text already exists in lower case with a different meaning: `T`
  finds both spellings for texts in capitals, and the other view would get the wrong one (`mittel` means “moderate”
  in trading and “Medium” as a quality level).
- If a German word already has a different meaning in the dictionary, or the English one would be too long for its
  place, the translation is in the code: `LX('Puls', 'Pulse')`.
- No entries that begin with `{0}`: they become patterns for all views and translate texts halfway there. Numbers go
  through `{0#}` on the fully assembled text (`"{0#} Gesten": "{0} emotes"`).
- English texts are often longer. The drawing code first reduces the spacing of a text with `max`, then its size, and
  finally shortens it with “…”. `python3 pruefwerkzeug/typ79/englisch.py` reports what stayed untranslated, what is
  half translated and what was reduced or shortened.
