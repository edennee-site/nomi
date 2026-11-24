import asyncio, datetime as D
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def mk(b, w=390, th="light"):
    ctx=await b.new_context(viewport={"width":w,"height":740},has_touch=True,device_scale_factor=2,color_scheme=th); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "googleapis" in u or "gstatic" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); return ctx,pg,errs
has = lambda pg: pg.evaluate("!!document.querySelector('.coach')")
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    ctx,pg,errs=await mk(b)
    # weigh scenario: train demo then remove recent weights
    await pg.goto("http://localhost:8765/?demo=behind"); await pg.wait_for_timeout(1500)
    await pg.evaluate("(()=>{const S=__porsiya.state;Object.keys(S.weights).sort().slice(-4).forEach(k=>delete S.weights[k]);S.settings.coachDay=null;localStorage.setItem('porsiya.v1',JSON.stringify(S));})()")
    await pg.reload(); await pg.wait_for_timeout(3500)
    print("1 pop shown:", await has(pg), (await pg.inner_text(".coach")).split("\n")[0] if await has(pg) else "")
    await pg.click("#co-act"); await pg.wait_for_timeout(1000)
    print("2 action -> sheet:", (await pg.inner_text("#sheet .sh-head"))[:30], "| pop gone:", not await has(pg))
    await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(700)
    await pg.reload(); await pg.wait_for_timeout(3500)
    print("3 reload same day pop:", await has(pg))
    await pg.evaluate("__porsiya.state.settings.coach={}; __porsiya.coachPop(true)"); await pg.wait_for_timeout(900)
    print("4 forced next tip:", (await pg.inner_text(".coach")).split("\n")[0] if await has(pg) else None)
    await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(700)
    print("5 tab switch closes:", not await has(pg))
    await pg.click(".tab[data-tab=today]"); await pg.wait_for_timeout(700)
    await pg.evaluate("__porsiya.state.settings.coach={}; __porsiya.coachPop(true)"); await pg.wait_for_timeout(900)
    print("6 forced again:", (await pg.inner_text(".coach")).split("\n")[0] if await has(pg) else None)
    box = await (await pg.query_selector(".coach")).bounding_box() if await has(pg) else None
    if box:
      await pg.screenshot(path="pop-390.png")
      cx, cy = box["x"]+box["width"]/2, box["y"]+20
      await pg.touchscreen.tap(cx, cy)  # tap shouldn't close
      await pg.evaluate(f"""(()=>{{const el=document.querySelector('.coach');const t=(type,y)=>el.dispatchEvent(new TouchEvent(type,{{bubbles:true,touches:type==='touchend'?[]:[new Touch({{identifier:1,target:el,clientX:{cx},clientY:y}})],changedTouches:[new Touch({{identifier:1,target:el,clientX:{cx},clientY:y}})]}}));t('touchstart',{cy});t('touchmove',{cy+40});t('touchmove',{cy+90});t('touchend',{cy+90});}})()""")
      await pg.wait_for_timeout(700); print("7 swipe closes:", not await has(pg))
    await pg.evaluate("__porsiya.state.settings.coach={}; __porsiya.coachPop(true)"); await pg.wait_for_timeout(900)
    if await has(pg):
      await pg.click(".coach-x"); await pg.wait_for_timeout(700); print("8 X closes:", not await has(pg))
    await pg.evaluate("__porsiya.state.settings.coach={}; __porsiya.coachPop(true)"); await pg.wait_for_timeout(900)
    await pg.click("#t-streak"); await pg.wait_for_timeout(800); print("9 opening sheet closes pop:", not await has(pg))
    await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(700)
    print("cooldowns:", await pg.evaluate("JSON.stringify(__porsiya.state.settings.coach)"), "day:", await pg.evaluate("__porsiya.state.settings.coachDay"))
    print("ERR", errs); await ctx.close()
    for w,th in [(320,"dark"),(430,"light")]:
      ctx,pg,errs=await mk(b,w,th)
      await pg.goto("http://localhost:8765/?demo=train"); await pg.wait_for_timeout(3800)
      await pg.screenshot(path=f"pop-{w}-{th}.png"); print(w,th,"pop:",await has(pg),"ERR",errs); await ctx.close()
    await b.close()
asyncio.run(main())
