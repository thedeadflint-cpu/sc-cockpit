"""Bildschirmfoto und Layoutprüfung für SC Cockpit 5.
Aufruf: shot5.py URL BREITE HÖHE DPR NAME[:MODUS[:js]] ...   (MODUS = data-m der Ansichtstaste, '-' = keine)"""
import asyncio, sys, json
from playwright.async_api import async_playwright

base, W, H, dpr = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4])
jobs = [a.split(":", 2) for a in sys.argv[5:]]
CHECK = """() => {
  const out = {mfds: [], over: [], clash: []};
  for (const m of document.querySelectorAll('.mfd')) {
    const svg = m.querySelector('svg'), title = svg.querySelector('[data-r=ht]').textContent;
    out.mfds.push(title);
    const vis = e => { for (let p = e; p && p !== svg; p = p.parentNode) { const c = p.getAttribute && p.getAttribute('class') || ''; if (/(^| )off( |$)/.test(c)) return false; } return getComputedStyle(e).display !== 'none'; };
    const ts = [...svg.querySelectorAll('text')].filter(e => e.textContent && vis(e)).map(e => { const b = e.getBBox(); return {s: e.textContent, x: b.x, y: b.y, w: b.width, h: b.height, clip: !!e.closest('[clip-path]')}; });
    for (const t of ts) if (!t.clip && (t.x < -1 || t.x + t.w > 1001)) out.over.push(title + ': ' + t.s + ' [' + Math.round(t.x) + '..' + Math.round(t.x + t.w) + ']');
    for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
      const a = ts[i], b = ts[j]; if (a.clip || b.clip) continue;
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > 4 && oy > 8) out.clash.push(title + ': "' + a.s + '" / "' + b.s + '"');
    }
  }
  out.scroll = document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1;
  out.lay = typeof LAY !== 'undefined' ? LAY.id : '';
  out.mode = typeof ST !== 'undefined' ? ST.mode : '';
  out.sz = (() => { const r = document.querySelector('.mfd svg').getBoundingClientRect(); return Math.round(Math.min(r.width / 1000, r.height / 1080) * 100) / 100; })();
  return out;
}"""

async def one(b, name, mode, js):
    mob = W < 900 or H < 500
    ctx = await b.new_context(viewport={"width": W, "height": H}, device_scale_factor=dpr, is_mobile=mob, has_touch=mob)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:300])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
    await pg.goto(base); await pg.wait_for_timeout(1500)
    if mode and mode != '-':
        await pg.click(f'#modes button[data-m="{mode}"]'); await pg.wait_for_timeout(300)
    if js:
        await pg.evaluate(js)
    await pg.wait_for_timeout(1800)
    await pg.screenshot(path=f"{name}.png")
    info = await pg.evaluate(CHECK)
    print(name, info["lay"], info["mode"], "x%.2f" % info["sz"], info["mfds"], "| über Rand:", info["over"][:6], "| Kollision:", info["clash"][:8], "| scroll" if info["scroll"] else "", "| FEHLER: %s" % errs[:4] if errs else "")
    await ctx.close()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-proxy-server"])
        for i in range(0, len(jobs), 3):
            await asyncio.gather(*[one(b, j[0], j[1] if len(j) > 1 else '', j[2] if len(j) > 2 else '') for j in jobs[i:i + 3]])
        await b.close()
asyncio.run(main())
