import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e))); logs=[]
    pg.on("request", lambda r: logs.append(r.post_data) if r.url.endswith("/log") else None)
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("window.addEventListener('unhandledrejection',e=>window.__ur=(window.__ur||0)+1)")
    for s in ["dark","light","dark","light"]:
      await pg.emulate_media(color_scheme=s); await pg.wait_for_timeout(30)
    await pg.wait_for_timeout(1500)
    print("unhandled:", await pg.evaluate("window.__ur||0"), "theme:", await pg.evaluate("document.documentElement.dataset.theme"), errs)
    await b.close()
asyncio.run(m())
