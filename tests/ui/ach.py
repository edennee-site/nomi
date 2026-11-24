import asyncio,sys
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def run(demo,theme,scroll,name):
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme); pg=await ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto(f"http://localhost:8765/?{demo}&lang=ru"); await pg.wait_for_timeout(2500)
    if theme=="dark": await pg.evaluate("document.documentElement.dataset.theme='dark'")
    await pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
    await pg.click("#t-streak"); await pg.wait_for_timeout(1000)
    await pg.evaluate(f"document.querySelector('#sh-body').scrollTop={scroll}"); await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f"/tmp/claude-0/{name}.png"); print(name,errs)
    await b.close()
async def m():
  await run("demo=pause","light",900,"m1"); await run("demo","light",900,"m2"); await run("demo=pause","dark",1500,"m3")
asyncio.run(m())
