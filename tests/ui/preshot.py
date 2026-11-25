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
    await pg.evaluate("""document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove());
      __porsiya.state.combos.unshift({id:'cbt',n:'Овсянка + Банан + Протеин',items:[{n:'Овсяная каша на молоке',cat:'grain',g:250,k:220,p:8,f:5,c:35},{n:'Банан',cat:'fruit',g:120,k:107,p:1,f:0,c:27},{n:'Протеин',cat:'shaker',g:0,k:115,p:23,f:1,c:2}]});__porsiya.save();__porsiya.openAdd()""")
    await pg.wait_for_timeout(900)
    await pg.evaluate("[...document.querySelectorAll('.fitem')].find(e=>e.innerText.includes('Сырники')).click()"); await pg.wait_for_timeout(900)
    await pg.screenshot(path="/tmp/pre1.png")
    for lab,want in [("½ порции","75"),("Порция","150")]:
      await pg.evaluate("[...document.querySelectorAll('[data-pm]')].find(b=>b.textContent.trim()=='%s').click()"%lab); await pg.wait_for_timeout(200)
      print(lab, await pg.inner_text('[data-step="g"] [data-v]'))
    await pg.evaluate("document.querySelectorAll('[data-pm]')[2].click()"); await pg.wait_for_timeout(200); print("x1,5", await pg.inner_text('[data-step="g"] [data-v]'), await pg.evaluate("document.querySelectorAll('[data-pm]')[2].classList.contains('on')"))
    await pg.evaluate("document.querySelector('#sh-back').click()"); await pg.wait_for_timeout(800)
    await pg.evaluate("[...document.querySelectorAll('.fitem')].find(e=>e.innerText.includes('Овсянка + Банан')).click()"); await pg.wait_for_timeout(900)
    print(await pg.inner_text("#sh-body")); await pg.screenshot(path="/tmp/pre2.png")
    for th in ["dark"]:
      pass
    print("errs",errs); await b.close()
asyncio.run(m())
