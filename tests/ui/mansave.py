import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in r.request.url: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
    n0=await pg.evaluate("__porsiya.state.my.length")
    async def add(name, toggle):
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove());__porsiya.openAdd()"); await pg.wait_for_timeout(800)
      await pg.evaluate("document.querySelector('#h-man').click()"); await pg.wait_for_timeout(600)
      on=await pg.evaluate("document.querySelector('#m-save .toggle').classList.contains('on')")
      await pg.fill("#m-n",name); await pg.fill("#m-k","300")
      if toggle: await pg.evaluate("document.querySelector('#m-save').click()")
      await pg.evaluate("document.querySelector('#m-add').click()"); await pg.wait_for_timeout(1200); return on
    on=await add("Разовое",False); n1=await pg.evaluate("__porsiya.state.my.length")
    await add("Любимое",True); n2=await pg.evaluate("__porsiya.state.my.length")
    print("по умолчанию выключено:", not on, "| разовое не сохранилось:", n1==n0, "| включил → сохранилось:", n2==n0+1, "| ошибки:", errs)
    await b.close()
asyncio.run(m())
