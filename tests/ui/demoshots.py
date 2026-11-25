import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in r.request.url: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
    for i,name in enumerate(["Завтрак","Протеиновый батончик","Сырники"]):
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove());__porsiya.openAdd()"); await pg.wait_for_timeout(900)
      await pg.evaluate("[...document.querySelectorAll('.fitem')].find(e=>e.innerText.split('\\n')[0].trim()==%r).click()"%name); await pg.wait_for_timeout(900)
      print(name, (await pg.inner_text("#sh-body")).replace("\n"," | ")[:160]); await pg.screenshot(path=f"/tmp/dv{i}.png")
      await pg.evaluate("document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(700)
    print("errs",errs); await b.close()
asyncio.run(m())
