"""5.2.1: zwei Geräte im selben Profil, eines verpasst eine Änderung (Ruhezustand). Beide Ansichten."""
import asyncio, json
from playwright.async_api import async_playwright
OK = []; BAD = []
def chk(name, cond, info=""):
    (OK if cond else BAD).append(name); print(("ok   " if cond else "FEHL ") + name + (("  " + str(info)[:400]) if info != "" and not cond else ""), flush=True)
async def page(b):
    ctx = await b.new_context(viewport={"width": 1080, "height": 1920}, locale="de-DE"); pg = await ctx.new_page(); pg.errs = []; pg.lad = 0
    pg.on("pageerror", lambda e: pg.errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and "409" not in m.text and pg.errs.append(m.text[:300]))
    def lad(_): pg.lad += 1
    pg.on("load", lad)
    await pg.goto("http://127.0.0.1:8942/"); await pg.wait_for_timeout(2200); return pg
SETZ = {"mfd": "([k,v])=>{ CFG[k]=v; saveCfg(); }", "klassik": "([k,v])=>{ KD.test=KD.test||{}; KD.test[k]=v; PROF.save(); }"}
LIES = "fetch('/api/profil?n=1').then(r=>r.json()).then(j=>j.daten)"
async def fall(b, art):
    A, B = await page(b), await page(b)
    es = "ES" if art == "mfd" else "es"
    teil = lambda d: d.get("mfd", {}) if art == "mfd" else d.get("klassik", {}).get("test", {})
    # 1: B schläft, A ändert, B ändert noch vor dem Wiederverbinden
    await B.evaluate(f"{es}.close()"); await A.evaluate(SETZ[art], ["fs", "cyan"]); await A.wait_for_timeout(900)
    await B.evaluate(SETZ[art], ["ruck", True]); await B.wait_for_timeout(2500)
    d = teil(await A.evaluate(LIES)); chk(f"{art}: Änderung von A übersteht eine veraltete Eingabe an B", d.get("fs") == "cyan", d)
    chk(f"{art}: B zeigt danach den Stand von A", teil(await B.evaluate("PROF.d")).get("fs") == "cyan")
    # B kann danach normal ändern, A zieht nach
    await B.evaluate(SETZ[art], ["ruck", True]); await A.wait_for_timeout(2500)
    d = teil(await A.evaluate("PROF.d")); chk(f"{art}: nächste Eingabe an B gilt und kommt bei A an", d.get("fs") == "cyan" and d.get("ruck") is True, d)
    # 2: B schläft, A ändert, B wacht auf und verbindet sich neu
    await B.evaluate(f"{es}.close()"); await A.evaluate(SETZ[art], ["fs", "gruen"]); await A.wait_for_timeout(900)
    await B.evaluate("connect()"); await B.wait_for_timeout(2500)
    d = teil(await B.evaluate("PROF.d")); chk(f"{art}: B zieht beim Aufwachen nach", d.get("fs") == "gruen" and d.get("ruck") is True, d)
    # 3: schnelle Folge am selben Gerät und kein Neuladen in Schleife
    la, lb = A.lad, B.lad
    for i in range(8): await A.evaluate("([k,v])=>{ (" + SETZ[art] + ")([k,v]); PROF.flush(); }", ["hz" if art == "mfd" else "z", [5, 10, 20][i % 3]])
    await A.wait_for_timeout(1500); d = teil(await A.evaluate(LIES))
    chk(f"{art}: acht schnelle Änderungen: die letzte gilt, A lädt nicht neu", d.get("hz" if art == "mfd" else "z") == 10 and A.lad == la, (d, A.lad - la))
    await A.wait_for_timeout(2500); n = B.lad; await A.wait_for_timeout(2500); chk(f"{art}: keine Ladeschleife", B.lad == n and A.lad == la, (B.lad, n))
    chk(f"{art}: keine Skriptfehler", not A.errs and not B.errs, (A.errs, B.errs))
    if art == "mfd": await A.evaluate("PROF.d.look='klassik'; PROF.save()"); await A.wait_for_timeout(1200)
    await A.context.close(); await B.context.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        await fall(b, "mfd"); await fall(b, "klassik"); await b.close()
    print(f"\n{len(OK)} bestanden, {len(BAD)} fehlgeschlagen", BAD or "")
asyncio.run(main())
