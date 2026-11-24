import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def run(theme):
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme); pg=await ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    import json
    REC=json.dumps({"items":[{"name":"Бутерброд с творожным сыром и красной рыбой на ржаном хлебе","grams":180,"kcal":350,"protein":18,"fat":14,"carbs":36},{"name":"Чай","grams":200,"kcal":2,"protein":0,"fat":0,"carbs":0}],"left":4,"limit":5})
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG)
      elif "workers.dev" in u and "/recognize" in u: await r.fulfill(status=200,content_type="application/json",body=REC,headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*"})
      elif "workers.dev" in u or "google" in u: await r.abort()
      else: await r.continue_()
    await pg.route("**/*", h)
    await pg.goto("http://localhost:8765/?demo&lang=ru"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(500)
    await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(800)
    await pg.click("#p-go"); await pg.wait_for_timeout(4500); print((await pg.inner_text("#p-res"))[:300])
    t=pg.locator("[data-name='0']")
    await t.click(); await pg.keyboard.type(" и укропом"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(300)
    await t.scroll_into_view_if_needed(); await pg.evaluate("document.querySelector('#sh-body').scrollTop-=120")
    await pg.wait_for_timeout(400)
    await pg.screenshot(path=f"/tmp/claude-0/ln_{theme}.png")
    print(theme, await t.evaluate("e=>[e.value,e.clientHeight,e.scrollHeight, document.activeElement===e]"), errs)
    await b.close()
async def m(): await run("light")
asyncio.run(m())
