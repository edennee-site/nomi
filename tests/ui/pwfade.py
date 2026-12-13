import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page()
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo=plusok&lang=ru")
    await pg.wait_for_selector("#sh-body .pw.go",timeout=8000)
    for t in (300,900,2500):
      await pg.wait_for_timeout(t if t==300 else t-(300 if t==900 else 900))
      ops=await pg.evaluate("[...document.querySelectorAll('.pw-cf i')].map(e=>+getComputedStyle(e).opacity)")
      print(t, round(sum(ops)/len(ops),2), max(ops))
    await b.close()
asyncio.run(m())
