"""Live-Test SC Cockpit 5 gegen das Mock-Spiel: Tasten, Felder, Halten, Seitenwahl, Ansichtswechsel, Demo, Ausfall."""
import asyncio, json, os, subprocess, sys, time
from playwright.async_api import async_playwright
URL = "http://127.0.0.1:8942/"
def mock_log(): return open("/tmp/mock3.log").read()
def ctl(d):
    json.dump(d, open("/tmp/mock_ctl.json", "w")); time.sleep(1.0)
res = []
def ok(name, cond, extra=""):
    res.append(cond); print(("OK   " if cond else "FEHLER "), name, extra)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width": 1080, "height": 1920})
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
        await pg.goto(URL); await pg.wait_for_timeout(1800)
        st = await pg.evaluate("({m: ST.mode, s: ST.state, n: MFDS.length, acts: ST.acts.size, ship: M.name})")
        ok("verbunden, Flugansicht", st["m"] == "FLUG" and st["s"] == "connected" and st["acts"] == 190, str(st))
        # 1 Taste LICHT auf der Flugseite
        n0 = mock_log().count("ACTION v_lights")
        await pg.locator(".mfd").nth(0).locator('[data-k="2"]').click(); await pg.wait_for_timeout(700)
        ok("Taste LICHT löst v_lights aus", mock_log().count("ACTION v_lights") == n0 + 1)
        ok("Taste zeigt neuen Zustand", await pg.evaluate("MFDS[0].kst[2]") == 0, "(Licht jetzt aus)")
        # 2 Feld auf der IFCS-Seite
        await pg.locator('.mfd [data-a="v_ifcs_toggle_esp"]').click(); await pg.wait_for_timeout(700)
        ok("IFCS-Feld schaltet ESP", "ACTION v_ifcs_toggle_esp" in mock_log())
        ok("ESP zeigt AUS", (await pg.evaluate("MFDS[4].pg.querySelector('[data-r=r1t]').textContent")) == "AUS")
        # 3 Seitenwahl, bleibt nach Neuladen
        await pg.locator(".mfd").nth(5).locator('[data-k="0"]').click(); await pg.wait_for_timeout(200)
        await pg.locator(".mfd").nth(5).locator('[data-p="srv"]').click(); await pg.wait_for_timeout(300)
        ok("Seitenwahl setzt SERVER", await pg.evaluate("MFDS[5].pid") == "srv")
        await pg.reload(); await pg.wait_for_timeout(1500)
        ok("Auswahl bleibt nach Neuladen", await pg.evaluate("MFDS[5].pid") == "srv")
        # 4 Ansicht folgt dem Spiel
        ctl({"op": "MINING", "cls": "MISC_Prospector", "name": "MISC Prospector"}); await pg.wait_for_timeout(600)
        ok("Bergbaumodus wechselt die Ansicht", await pg.evaluate("ST.mode") == "BERGBAU")
        # seit 5.6.1 nur Tasten: immer MODUL 1 bis 3 und LASER-ART, keine Werte des Lasers ab Werk, keine Einstellung der Modulplätze
        ok("Bergbau: Tasten MODUL 1 bis 3 und LASER-ART", await pg.evaluate("MFDS[0].kst.slice(1).join('')") == "00003", await pg.evaluate("MFDS[0].kst.join('')"))
        ok("Seite BERGBAU ohne Laserwerte und Modulplätze", await pg.evaluate("MFDS[0].pid=='bergbau' && !MFDS[0].pg.querySelector('[data-f]') && !/AB WERK|PLÄTZE|OPTIMAL/.test(MFDS[0].pg.textContent)"), await pg.evaluate("MFDS[0].pg.textContent"))
        await pg.locator(".mfd").nth(0).locator('[data-k="2"]').click(); await pg.wait_for_timeout(600)
        ok("MODUL 2 löst consumable2 aus", "ACTION v_mining_use_consumable2" in mock_log())
        # 5 gefährliche Aktion: kurz tippen nichts, halten löst aus
        box = await pg.locator(".mfd").nth(0).locator('[data-a="v_jettison_volatile_cargo"]').bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
        await pg.mouse.move(x, y); await pg.mouse.down(); await pg.wait_for_timeout(300); await pg.mouse.up(); await pg.wait_for_timeout(500)
        ok("kurzes Tippen wirft nichts ab", "v_jettison_volatile_cargo" not in mock_log())
        await pg.mouse.down(); await pg.wait_for_timeout(1500); await pg.mouse.up(); await pg.wait_for_timeout(500)
        ok("Halten wirft Fracht ab", "ACTION v_jettison_volatile_cargo" in mock_log())
        # 6 Modus-Feld in der Kopfzeile
        ctl({"op": "FLIGHT"}); await pg.wait_for_timeout(600)
        await pg.click('#modes button[data-m="SCAN"]'); await pg.wait_for_timeout(300)
        await pg.locator(".mfd").nth(0).locator('[data-f="mode"]').click(); await pg.wait_for_timeout(900)
        ok("Modus-Feld schaltet Scanmodus", "ACTION v_set_scan_mode" in mock_log() and await pg.evaluate("M.op") == "SCANNING")
        ctl({"op": "COMBAT"}); await pg.wait_for_timeout(500)
        ok("fest gewählte Ansicht bleibt", await pg.evaluate("ST.mode") == "SCAN")
        await pg.click('#modes button[data-m="AUTO"]'); await pg.wait_for_timeout(500)
        ok("Auto folgt wieder dem Spiel", await pg.evaluate("ST.mode") == "KAMPF")
        # 7 zu Fuß und zurück, gelandet
        ctl({"foot": True}); await pg.wait_for_timeout(500)
        ok("zu Fuß", await pg.evaluate("ST.mode") == "FUSS" and (await pg.evaluate("MFDS[0].b.E.ht.textContent")) == "AUSRÜSTUNG")
        ok("Rüstung aus Game.log", (await pg.evaluate("MFDS[0].pg.querySelector('[data-r=s2]').textContent")).startswith("ORC-mkV Core"))
        ctl({"foot": False, "op": "FLIGHT", "landed": True, "gear": True}); await pg.wait_for_timeout(500)
        ok("gelandet zeigt Boden", await pg.evaluate("ST.mode") == "BODEN")
        ctl({"landed": False, "gear": False}); await pg.wait_for_timeout(300)
        # 8 Demo an und aus
        await pg.click("#bmenu"); await pg.wait_for_timeout(300); await pg.click("#odemo"); await pg.wait_for_timeout(700)
        ok("Demo läuft", await pg.evaluate("ST.demo && M.ast.playerName") == "Demo_Pilot" and (await pg.inner_text("#clive")) == "DEMO")
        await pg.click("#odemo"); await pg.wait_for_timeout(1800)
        ok("Demo aus, wieder live", await pg.evaluate("!ST.demo && M.ast.playerName") == "Basti_Test" and (await pg.inner_text("#clive")) == "LIVE")
        info = await pg.evaluate("ST.info")
        ok("Menü kennt Passphrasen-Quelle", info and info.get("passphrase") == "profil" and info.get("lokal") is True)
        await pg.keyboard.press("Escape")
        # 9 Spiel fällt aus und kommt wieder
        pid = int(open("/tmp/mock3.pid").read()); os.kill(pid, 9); await pg.wait_for_timeout(3500)
        ok("Spiel weg: Wartebild", await pg.evaluate("!M.ok && SB[0]") == "WARTE AUF SPIEL", await pg.evaluate("ST.state"))
        await pg.screenshot(path="/tmp/s5/warte.png")
        sp = subprocess.Popen(["python3", "/home/claude/testing/mock_game3.py", "/home/claude/sc-cockpit/proto", "pilot-vanguard-missile", "/home/claude/untrusted/repos/Sokren_sc-telemetry-deck/schema/actions.json", "1"], stdout=open("/tmp/mock3.log", "w"), stderr=subprocess.STDOUT, cwd="/home/claude/testing")
        open("/tmp/mock3.pid", "w").write(str(sp.pid)); await pg.wait_for_timeout(6000)
        ok("Spiel wieder da: live", await pg.evaluate("M.ok && ST.state") == "connected")
        ok("keine Skriptfehler", not errs, str(errs[:3]))
        await b.close()
    print("ERGEBNIS: %d von %d bestanden" % (sum(res), len(res)))
asyncio.run(main())
