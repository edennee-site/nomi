import asyncio, json
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
CNT = "(()=>{const d=__porsiya.state.days;const k=Object.keys(d).sort().pop();return (d[k]||[]).length})()"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev/recognize" in u: await asyncio.sleep(0.8); await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps({"items":[{"name":"Творог","category":"dairy","grams":200,"kcal":242,"protein":34,"fat":10,"carbs":6}]})); return
      if "googleapis" in u or "gstatic" in u or "workers.dev" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    # 1 photo add triple tap
    n0=await pg.evaluate(CNT)
    await pg.click("#fab"); await pg.wait_for_timeout(500); await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(800)
    await pg.click("#sh-foot .btn"); await pg.click("#sh-foot .btn", force=True); await pg.wait_for_timeout(2500)
    btn = await pg.query_selector("#sh-foot .btn:last-child")
    await pg.evaluate("(()=>{const b=document.querySelector('#sh-foot .btn:last-child');b.click();b.click();b.click();})()"); await pg.wait_for_timeout(1500)
    print("photo add x3 ->", await pg.evaluate(CNT)-n0, "entries (expect 1)")
    # 2 manual add double
    n0=await pg.evaluate(CNT)
    await pg.click("#fab"); await pg.wait_for_timeout(500); await pg.click("#h-man"); await pg.wait_for_timeout(600)
    print(" manual form:", (await pg.inner_text("#sh-body"))[:60].replace("\n"," | "))
    inp = await pg.query_selector("#sh-body input"); 
    if inp: await inp.fill("Тест")
    kc = await pg.query_selector("#sh-body input[inputmode=decimal], #sh-body input[inputmode=numeric]")
    if kc: await kc.fill("300")
    await pg.evaluate("(()=>{const b=document.querySelector('#sh-foot .btn:last-child');if(b){b.click();b.click();b.click();}})()"); await pg.wait_for_timeout(1500)
    print("manual add x3 ->", await pg.evaluate(CNT)-n0, "entries (expect 1)")
    # 3 weight save double
    await pg.evaluate("__porsiya.weightSheet()"); await pg.wait_for_timeout(600)
    await pg.evaluate("(()=>{const b=document.querySelector('#ws-save');b.click();b.click();})()"); await pg.wait_for_timeout(1200)
    print("weight double save: sheets open:", await pg.evaluate("document.querySelector('#sheet').classList.contains('open')"), "| title:", (await pg.inner_text("#sheet .sh-head"))[:30] if await pg.evaluate("document.querySelector('#sheet').classList.contains('open')") else "")
    await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(600)
    # 4 fab double then back
    await pg.evaluate("(()=>{const f=document.querySelector('#fab');f.click();f.click();})()"); await pg.wait_for_timeout(700)
    print("fab x2: open", await pg.evaluate("document.querySelector('#sheet').classList.contains('open')"))
    await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(100); await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(700)
    print("after double back: open", await pg.evaluate("document.querySelector('#sheet').classList.contains('open')"), "screen", await pg.evaluate("document.querySelector('.screen.active').id"))
    # 5 delete entry quickly twice (swipe delete / undo)
    print("ERR", errs); await b.close()
asyncio.run(main())
