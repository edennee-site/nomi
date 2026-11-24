import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    pg=await b.new_page(viewport={"width":390,"height":844},device_scale_factor=2)
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "workers.dev" in r.request.url) else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(600)
    await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(1200)
    # emulate keyboard: shrink viewport like Telegram iOS does
    await pg.set_viewport_size({"width":390,"height":480}); await pg.wait_for_timeout(200)
    await pg.focus("#p-hint"); await pg.wait_for_timeout(1300)
    vis = await pg.evaluate("(()=>{const t=document.querySelector('#p-hint').getBoundingClientRect(),b=document.querySelector('#sh-body').getBoundingClientRect();return {t:[Math.round(t.top),Math.round(t.bottom)],body:[Math.round(b.top),Math.round(b.bottom)],vh:innerHeight,typing:document.querySelector('#sheet').classList.contains('typing'),prev:Math.round(document.querySelector('.preview').getBoundingClientRect().height)}})()")
    print(vis); await pg.screenshot(path="kb.png")
    await pg.keyboard.type("творог с медом"); await pg.wait_for_timeout(300)
    await pg.evaluate("document.activeElement.blur()"); await pg.set_viewport_size({"width":390,"height":844}); await pg.wait_for_timeout(800)
    print("after blur typing:", await pg.evaluate("document.querySelector('#sheet').classList.contains('typing')"), "prev h:", await pg.evaluate("Math.round(document.querySelector('.preview').getBoundingClientRect().height)"))
    await b.close()
asyncio.run(main())
