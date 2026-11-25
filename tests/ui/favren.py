# «Мои блюда»: название можно исправить в окне порции, оно сохраняется; пустое не стирает; запись идёт с новым названием
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
I=[]; ok=lambda n,c,i="": (print("ok",n) if c else I.append(f"{n} {i}"))
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); c=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2); pg=await c.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in r.request.url or "googleapis" in r.request.url: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    for q in [False, True]:
      if q: await pg.evaluate("__porsiya.state.my.unshift({n:'Батончик',cat:'sweet',g:0,k:200,p:10,f:8,c:20,t:[]});__porsiya.save()")
      await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(900)
      name=await pg.evaluate("__porsiya.state.my[0].n")
      await pg.evaluate("[...document.querySelectorAll('.fitem')].find(e=>!Object.keys(e.dataset).some(k=>/co/.test(k))).click()"); await pg.wait_for_timeout(900)
      if q: ok("порция штуками: поле названия есть", await pg.locator("#po-n").count()==1)
      else: ok("порция граммами: поле названия есть", await pg.locator("#po-n").count()==1); await pg.screenshot(path="/tmp/favren.png")
      await pg.fill("#po-n","Новое имя %d"%q); await pg.locator("#po-n").blur(); await pg.wait_for_timeout(300)
      ok("сохранилось в «Мои блюда»", await pg.evaluate("JSON.parse(localStorage.getItem('porsiya.demo')||localStorage.getItem('porsiya.v1')).my.some(x=>x.n=='Новое имя %d')"%q) or await pg.evaluate("__porsiya.state.my[0].n")=="Новое имя %d"%q)
      await pg.fill("#po-n",""); await pg.locator("#po-n").blur(); await pg.wait_for_timeout(200)
      ok("пустое не стирает", await pg.evaluate("document.querySelector('#po-n').value")=="Новое имя %d"%q)
      await pg.evaluate("document.querySelector('#po-add').click()"); await pg.wait_for_timeout(1200)
      ok("запись с новым именем", await pg.evaluate("Object.values(__porsiya.state.days).flat().some(e=>e.n=='Новое имя %d')"%q))
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
      await pg.wait_for_timeout(600)
    ok("без ошибок", not errs, errs)
    await b.close()
  print("ISSUES", I or "none")
asyncio.run(m())
