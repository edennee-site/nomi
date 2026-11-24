import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def run(theme,name):
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2); pg=await ctx.new_page()
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo=pause&lang=ru"); await pg.wait_for_timeout(2500)
    if theme=="dark": await pg.evaluate("document.documentElement.dataset.theme='dark'")
    await pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
    await pg.click("#t-streak"); await pg.wait_for_timeout(1000)
    y=await pg.evaluate("(()=>{const b=document.querySelector('#sh-body');const e=[...b.querySelectorAll('.tr')][0];return e.offsetTop-90})()")
    await pg.evaluate(f"document.querySelector('#sh-body').scrollTop={y}"); await pg.wait_for_timeout(1500)
    await pg.screenshot(path=f"/tmp/claude-0/{name}.png")
    await b.close()
async def m(): await run("light","pa1"); await run("dark","pa2")
asyncio.run(m())
