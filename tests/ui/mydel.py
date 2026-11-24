import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    await ctx.add_init_script("localStorage.setItem('nomi-lang','ru')")
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(700)
    names=lambda: pg.evaluate("[...document.querySelectorAll('#sh-body .fitem[data-mi] b')].map(x=>x.textContent)")
    print("before", await names())
    await pg.click("#sh-body .fitem[data-mi='0']"); await pg.wait_for_timeout(700)
    await pg.screenshot(path="/tmp/claude-0/mydel.png")
    print("title", await pg.inner_text("#sh-title"), "| del btn:", bool(await pg.query_selector("#po-del")))
    await pg.click("#po-del"); await pg.wait_for_timeout(800)
    print("after", await names(), "| toast:", await pg.inner_text("#toast"))
    await pg.click("#t-undo"); await pg.wait_for_timeout(700)
    print("undo", await names(), errs)
    await b.close()
asyncio.run(m())
