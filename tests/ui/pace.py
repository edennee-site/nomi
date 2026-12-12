import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lang in ("ru","en","kk","uz"):
      pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page()
      errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
      await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
      await pg.goto(f"http://localhost:8765/?demo=gain&lang={lang}"); await pg.wait_for_timeout(2500)
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
      el=await pg.query_selector("#t-goal [role=button], #t-goal .card, #t-goal")
      await el.click(); await pg.wait_for_timeout(900)
      t=await pg.evaluate("[...document.querySelectorAll('.sheet .card-s')].map(e=>e.innerText).find(s=>/кг|kg/.test(s))||''")
      print(lang, t, errs)
    await b.close()
asyncio.run(m())
