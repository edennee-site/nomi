import asyncio, sys
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for L in ["ru","en","kk","uz"]:
      pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page()
      async def h(r):
        if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "workers.dev" in r.request.url: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h); await pg.goto(f"http://localhost:8765/?demo=1&lang={L}"); await pg.wait_for_timeout(2500)
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove());__porsiya.openAdd()"); await pg.wait_for_timeout(900)
      await pg.evaluate("[...document.querySelectorAll('.fitem')].filter(e=>!Object.keys(e.dataset).some(k=>/co/.test(k)))[0].click()"); await pg.wait_for_timeout(900)
      print(L, await pg.evaluate("[...document.querySelectorAll('[data-pm]')].map(b=>b.innerText.replace(/\\n/g,' '))"))
      el=await pg.query_selector(".presets"); await el.screenshot(path=f"/tmp/pre_{L}.png")
    await b.close()
asyncio.run(m())
