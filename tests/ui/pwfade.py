import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo=plusok&lang=ru")
    await pg.wait_for_selector("#sh-body .pw-cf .stp-cf",timeout=8000,state="attached")
    n0=await pg.evaluate("document.querySelectorAll('.pw-cf .stp-cf').length")
    await pg.wait_for_timeout(800); await pg.screenshot(path="/tmp/claude-0/pw4mid.png")
    await pg.wait_for_timeout(1500)
    n1=await pg.evaluate("document.querySelectorAll('.pw-cf .stp-cf').length")
    print("confetti at start",n0,"after 2.3s",n1,errs)
    await pg.screenshot(path="/tmp/claude-0/pw4end.png")
    await b.close()
asyncio.run(m())
