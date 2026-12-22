"""Klassik-Ansicht aufnehmen und prüfen. kshot.py URL B H DPR NAME[:js] ..."""
import asyncio, sys, json
from playwright.async_api import async_playwright
base, W, H, dpr = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4])
jobs = [a.split(":", 1) for a in sys.argv[5:]]
CHECK = """() => ({view: typeof view!=='undefined'?view:'', lay: typeof layoutName!=='undefined'?layoutName:'', an: typeof AN!=='undefined'?AN:'',
  over: [...document.querySelectorAll('#canvas .pnl')].filter(e => e.scrollHeight > e.clientHeight + 3 || e.scrollWidth > e.clientWidth + 3).map(e => e.id + ':' + (e.scrollHeight - e.clientHeight) + '/' + (e.scrollWidth - e.clientWidth)),
  n: document.querySelectorAll('#canvas .pnl').length, pill: (document.getElementById('pillTxt')||{}).textContent, scroll: document.documentElement.scrollHeight > innerHeight + 2})"""
async def one(b, name, js):
    mob = W < 900 or H < 500
    ctx = await b.new_context(viewport={"width": W, "height": H}, device_scale_factor=dpr, is_mobile=mob, has_touch=mob)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
    await pg.goto(base); await pg.wait_for_timeout(2500)
    if js: await pg.evaluate(js)
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f"{name}.png", full_page=mob)
    info = await pg.evaluate(CHECK)
    print(name, json.dumps(info, ensure_ascii=False), ("FEHLER: %s" % errs[:4]) if errs else "")
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        for i in range(0, len(jobs), 3): await asyncio.gather(*[one(b, j[0], j[1] if len(j) > 1 else '') for j in jobs[i:i + 3]])
        await b.close()
asyncio.run(main())
