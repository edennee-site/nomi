import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def run(theme,lang):
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme); pg=await ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto(f"http://localhost:8765/?demo=over&lang={lang}"); await pg.wait_for_timeout(3000)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    el=await pg.query_selector("#c-p"); await el.scroll_into_view_if_needed(); await pg.evaluate("window.scrollBy(0,180)"); await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f"/tmp/claude-0/over_{theme}_{lang}.png")
    print(theme,lang,[await pg.inner_text(s) for s in ["#s-p","#s-c","#s-f"]],errs)
    await b.close()
async def m():
  await run("dark","ru"); await run("light","ru"); await run("light","en"); await run("dark","uz")
asyncio.run(m())
