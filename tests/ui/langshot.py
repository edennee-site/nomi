import asyncio, sys
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
L=sys.argv[1] if len(sys.argv)>1 else "en"
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    await ctx.add_init_script(f"localStorage.setItem('nomi-lang','{L}')")
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(3000)
    await pg.screenshot(path=f"/tmp/claude-0/l_{L}_today.png")
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    for t in ["history","calendar","profile"]:
      await pg.click(f".tab[data-tab={t}]"); await pg.wait_for_timeout(900); await pg.screenshot(path=f"/tmp/claude-0/l_{L}_{t}.png")
    await pg.click("#fab"); await pg.wait_for_timeout(800); await pg.screenshot(path=f"/tmp/claude-0/l_{L}_add.png")
    print(L, "miss:", await pg.evaluate("[...NOMI_I18N.miss].slice(0,40)"), errs)
    await b.close()
asyncio.run(m())
