import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def go(lang,btn):
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.add_init_script("window.NOMI_TF=false")
    await pg.goto(f"http://localhost:8765/?demo=errday&lang={lang}"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(500); await pg.click("#h-txt"); await pg.wait_for_timeout(500)
    await pg.fill("#t-in","плов 300 г"); await pg.press("#t-in","Enter"); await pg.wait_for_timeout(2800)
    t=await pg.inner_text("#p-res")
    await pg.click(btn); await pg.wait_for_timeout(900)
    after=await pg.evaluate("[...document.querySelectorAll('.sheet')].map(s=>s.innerText.slice(0,60)).join(' ## ')")
    print(lang,btn,"|",t.replace("\n"," | "),"||",(after or "").replace("\n"," "),errs)
    await b.close()
async def m():
  await go("ru","#er-plus"); await go("ru","#er-s"); await go("kk","#er-s"); await go("uz","#er-s")
asyncio.run(m())
