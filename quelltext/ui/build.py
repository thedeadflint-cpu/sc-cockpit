"""Setzt die MFD-Oberfläche aus src/ zu einer Datei zusammen (bridge/assets/ui/index.html)
und legt die klassische Ansicht (klassik/klassik.html, eine einzelne Datei) daneben."""
import pathlib

here = pathlib.Path(__file__).parent
src = here / "src"
html = (src / "index.html").read_text(encoding="utf-8")
css = (src / "style.css").read_text(encoding="utf-8")
import json

# Wörterbuch Deutsch -> Englisch (i18n/en.json) und der gemeinsame Teil beider Ansichten
en = {}
for f in sorted((here / "i18n").glob("en*.json")):
    for k, v in json.loads(f.read_text(encoding="utf-8")).items():
        if k in en and en[k] != v:
            raise SystemExit(f"Wörterbuch: „{k}“ steht zweimal mit verschiedener Übersetzung ({en[k]!r} / {v!r})")
        en[k] = v
# Eine Übersetzung darf nicht selbst ein deutscher Schlüssel mit anderem Ergebnis sein, sonst würde doppelt übersetzt.
for k, v in en.items():
    if v in en and en[v] != v and "{0" not in k:
        raise SystemExit(f"Wörterbuch: „{k}“ wird zu „{v}“, und das ist selbst ein Schlüssel")
gem_src = (here / "gemeinsam.js").read_text(encoding="utf-8")
assert gem_src.count('/*I18N*/"{}"') == 1
# als Zeichenkette eingesetzt: der Browser liest sie nur im Englischen (JSON.parse), im Deutschen kostet sie nichts
gem = gem_src.replace('/*I18N*/"{}"', json.dumps(json.dumps(en, ensure_ascii=False, separators=(",", ":")), ensure_ascii=False).replace("</", "<\\/"))
handel = (here / "handel.js").read_text(encoding="utf-8") + "\n" + (here / "afk.js").read_text(encoding="utf-8")  # Trading und AFK-Erinnerung: gemeinsame Teile beider Ansichten
discord = (here / "discord.js").read_text(encoding="utf-8")  # Discord: Bedienfeld beider Ansichten
js = gem + "\n" + discord + "\n" + handel + "\n" + "\n".join((src / n).read_text(encoding="utf-8") for n in ["core.js", "frei.js", "pages1.js", "pages2.js", "seiten_handel.js", "demo.js", "boot.js"])
assert "</script" not in js.lower()
out = html.replace("/*CSS*/", css).replace("/*JS*/", js)
target = here.parent / "bridge" / "assets" / "ui" / "index.html"
target.write_text(out, encoding="utf-8")
print(f"{target} geschrieben, {len(out.encode()) // 1024} KB")

klassik = (here / "klassik" / "klassik.html").read_text(encoding="utf-8").replace("/*GEMEINSAM*/", gem).replace("/*HANDEL*/", discord + "\n" + handel)
assert "/*HANDEL*/" not in klassik
assert "/*I18N*/" not in out and "/*I18N*/" not in klassik
ktarget = target.with_name("klassik.html")
ktarget.write_text(klassik, encoding="utf-8")
print(f"{ktarget} geschrieben, {len(klassik.encode()) // 1024} KB")
