"""CPU-Profil einer Seite: prof51.py URL [Sekunden] – zeigt die Funktionen mit der meisten Eigenzeit."""
import asyncio, sys, json, collections
from playwright.async_api import async_playwright
url = sys.argv[1]; secs = float(sys.argv[2]) if len(sys.argv) > 2 else 8
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width": 1080, "height": 1920}); pg = await ctx.new_page()
        await pg.goto(url); await pg.wait_for_timeout(5000)
        cdp = await ctx.new_cdp_session(pg); await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", {"interval": 200}); await cdp.send("Profiler.start")
        await asyncio.sleep(secs)
        prof = (await cdp.send("Profiler.stop"))["profile"]
        nodes = {n["id"]: n for n in prof["nodes"]}; dts = prof["timeDeltas"]; self_t = collections.Counter()
        for sid, dt in zip(prof["samples"], dts):
            cf = nodes[sid]["callFrame"]; self_t[(cf["functionName"] or "(anonym)", cf["lineNumber"] + 1)] += dt
        total = sum(dts)
        print("Gesamt %.0f ms in %.0f s" % (total / 1000, secs))
        for (fn, ln), t in self_t.most_common(28):
            print("  %6.1f ms/s  %-28s Zeile %d" % (t / 1000 / secs, fn, ln))
        await b.close()
asyncio.run(main())
