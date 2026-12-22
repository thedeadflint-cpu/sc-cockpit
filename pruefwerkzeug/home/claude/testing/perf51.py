"""Lastmessung mit optionalem Skript vor dem Laden: perf51.py NAME URL [init-js] [localStorage-Schlüssel=JSON ...]"""
import asyncio, sys, json, time, psutil
from playwright.async_api import async_playwright
name, url = sys.argv[1], sys.argv[2]
init = sys.argv[3] if len(sys.argv) > 3 else ""
import os
WARM, WIN = int(os.environ.get("WARM", 7)), int(os.environ.get("WIN", 25))
def cpu_by_type(root):
    out = {}
    try: procs = [root] + root.children(recursive=True)
    except psutil.Error: return out
    for p in procs:
        try:
            cl = " ".join(p.cmdline()); t = p.cpu_times(); typ = "browser"
            for k in ("renderer", "gpu-process", "utility"):
                if "--type=" + k in cl: typ = k
            out[typ] = out.get(typ, 0) + t.user + t.system
        except psutil.Error: pass
    return out
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        ctx = await b.new_context(viewport={"width": 1080, "height": 1920})
        if init: await ctx.add_init_script(init)
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto(url); await pg.wait_for_timeout(WARM * 1000)
        me = psutil.Process()
        root = [c for c in me.children(recursive=True) if "chrome" in c.name().lower()][0]
        while root.parent() and "chrome" in root.parent().name().lower(): root = root.parent()
        cdp = await ctx.new_cdp_session(pg); await cdp.send("Performance.enable")
        async def metrics(): return {m["name"]: m["value"] for m in (await cdp.send("Performance.getMetrics"))["metrics"]}
        m0, c0, t0 = await metrics(), cpu_by_type(root), time.time()
        await asyncio.sleep(WIN)
        m1, c1, dt = await metrics(), cpu_by_type(root), time.time() - t0
        d = lambda k: m1[k] - m0[k]
        cpu = {k: round((c1.get(k, 0) - c0.get(k, 0)) * 100 / dt, 1) for k in c1}
        print("%-34s Hauptthread %6.1f ms/s | Skript %5.1f | Layout %5.1f (%4.1f/s) | Stil %5.1f | CPU Seite %5.1f %% Zeichnen %5.1f %% Summe %6.1f %% | Knoten %d %s" % (
            name, d("TaskDuration") * 1000 / dt, d("ScriptDuration") * 1000 / dt, d("LayoutDuration") * 1000 / dt, d("LayoutCount") / dt, d("RecalcStyleDuration") * 1000 / dt,
            cpu.get("renderer", 0), cpu.get("gpu-process", 0), sum(cpu.values()), int(m1["Nodes"]), ("FEHLER " + str(errs[:2])) if errs else ""))
        await b.close()
asyncio.run(main())
