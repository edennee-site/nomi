import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"])
    ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,permissions=["camera"]); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "workers.dev" in r.request.url) else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(600)
    await pg.click("#h-cam"); await pg.wait_for_timeout(1500)
    print("cam live:", await pg.evaluate("!!document.querySelector('.cam.live')"), "back shown:", await pg.evaluate("Telegram.WebApp.BackButton.shown"))
    await pg.screenshot(path="cam.png")
    await pg.click(".cam-s"); await pg.wait_for_timeout(1500)
    print("cam closed:", not await pg.evaluate("!!document.querySelector('.cam')"), "| photo screen:", await pg.evaluate("!!document.querySelector('#pv img')"))
    # back button closes camera
    await pg.click("#p-retake"); await pg.wait_for_timeout(600); await pg.click("#h-cam"); await pg.wait_for_timeout(1200)
    await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(500)
    print("back closes cam:", not await pg.evaluate("!!document.querySelector('.cam')"), "sheet still open:", await pg.evaluate("document.querySelector('#sheet').classList.contains('open')"))
    print("ERR", errs); await b.close()
    # denied permission -> fallback to file input
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page()
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "workers.dev" in r.request.url) else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove()); document.querySelector('#f-cam').addEventListener('click',()=>window.__fc=1)")
    await pg.click("#fab"); await pg.wait_for_timeout(600); await pg.click("#h-cam"); await pg.wait_for_timeout(2000)
    print("fallback to file input:", await pg.evaluate("window.__fc===1"), "cam gone:", not await pg.evaluate("!!document.querySelector('.cam')"))
    await b.close()
asyncio.run(main())
