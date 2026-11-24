import asyncio, json
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":390,"height":844},device_scale_factor=1); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev/recognize" in u: await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps({"items":[{"name":"Творог 5%","category":"dairy","grams":200,"kcal":242,"protein":34,"fat":10,"carbs":6},{"name":"Сгущёнка","category":"sweet","grams":30,"kcal":96,"protein":2,"fat":2,"carbs":16}]})); return
      if "googleapis" in u or "gstatic" in u or "workers.dev" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(600)
    await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(1000)
    await pg.click("#sh-foot .btn"); await pg.wait_for_timeout(2500)
    print("meal chip:", await pg.inner_text("#rs-meal"))
    el0=await pg.query_selector("#rs-meal"); await el0.scroll_into_view_if_needed()
    await pg.evaluate("document.querySelector('#rs-meal').scrollIntoView({block:'end'})"); await pg.wait_for_timeout(300)
    await pg.click("#rs-meal"); await pg.wait_for_timeout(500)
    print("menu rect:", await pg.evaluate("(()=>{const r=document.querySelector('.menu').getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom),innerHeight, document.querySelector('.menu').classList.contains('up')]})()"))
    await pg.screenshot(path="menu.png")
    await pg.click('.menu [data-m="snack"]'); await pg.wait_for_timeout(400)
    el=await pg.query_selector(".res-meal"); await el.scroll_into_view_if_needed(); await pg.screenshot(path="meal.png")
    await pg.click("#sh-foot .btn"); await pg.wait_for_timeout(1500)
    print("saved meals:", await pg.evaluate("(()=>{const d=__porsiya.state.days;const k=Object.keys(d).sort().pop();return d[k].slice(-2).map(e=>[e.n,e.meal])})()"))
    print("ERR", errs); await b.close()
asyncio.run(main())
