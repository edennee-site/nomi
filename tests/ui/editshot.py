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
    async def open_(name):
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove());__porsiya.openAdd()"); await pg.wait_for_timeout(900)
      await pg.evaluate("[...document.querySelectorAll('.fitem')].find(e=>e.innerText.split('\\n')[0].trim()==%r).click()"%name); await pg.wait_for_timeout(900)
    await open_("Сырники"); await pg.click("#po-n"); await pg.wait_for_timeout(400); await pg.screenshot(path="/tmp/ed1.png")
    await pg.evaluate("document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(700)
    await open_("Завтрак"); await pg.wait_for_timeout(300); await pg.screenshot(path="/tmp/ed2.png")
    await pg.click("#cb-n"); await pg.fill("#cb-n","Мой завтрак"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
    print("rename set:", await pg.evaluate("__porsiya.state.combos[0].n"), "| title:", await pg.inner_text("#sh-title"))
    await pg.fill("#cb-n","  "); await pg.locator("#cb-n").blur(); await pg.wait_for_timeout(200)
    print("empty keeps:", await pg.evaluate("document.querySelector('#cb-n').value"))
    await pg.evaluate("document.querySelector('#cb-add').click()"); await pg.wait_for_timeout(1200)
    print("added:", await pg.evaluate("Object.values(__porsiya.state.days).flat().filter(e=>e.src=='combo').slice(-3).map(e=>e.n+':'+(e.g||('q'+e.q))+':'+e.k)"))
    print("errs",errs); await b.close()
asyncio.run(m())
