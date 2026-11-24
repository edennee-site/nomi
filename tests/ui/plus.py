import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def steppers(pg, label):
    for st in await pg.query_selector_all("[data-step]"):
        if not await st.is_visible(): continue
        f = await st.get_attribute("data-step")
        v0 = await (await st.query_selector("[data-v]")).inner_text()
        await st.scroll_into_view_if_needed()
        plus = await st.query_selector('button[data-d="1"]'); minus = await st.query_selector('button[data-d="-1"]')
        await plus.tap(); await pg.wait_for_timeout(150)
        v1 = await (await st.query_selector("[data-v]")).inner_text()
        await minus.tap(); await pg.wait_for_timeout(150)
        v2 = await (await st.query_selector("[data-v]")).inner_text()
        # also check hit target: what element is at plus center
        hit = await pg.evaluate("(el)=>{const r=el.getBoundingClientRect();const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el.contains(e)}", plus)
        print(f"  {label} {f}: {v0} -> + {v1} -> - {v2} | hit={hit}" + ("   <<< PROBLEM" if v1==v0 or not hit else ""))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for w in (390,320):
      ctx=await b.new_context(viewport={"width":w,"height":780},has_touch=True,is_mobile=True,device_scale_factor=2); pg=await ctx.new_page(); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "googleapis" in u or "gstatic" in u or "workers.dev" in u: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h)
      await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1500)
      print(" step0 next disabled before choice:", await pg.evaluate("document.querySelector('#ob-next') && document.querySelector('#ob-next').disabled"))
      await pg.tap('[data-goal="gain"]'); await pg.wait_for_timeout(300); await pg.tap("#ob-next"); await pg.wait_for_timeout(900)
      await pg.tap("#ob-back"); await pg.wait_for_timeout(700)
      print(" back on step0: next visible:", await pg.is_visible("#ob-next"), "| selected:", await pg.evaluate("[...document.querySelectorAll('[data-goal].on')].map(x=>x.dataset.goal)"))
      await pg.tap('[data-goal="lose"]'); await pg.wait_for_timeout(300); await pg.tap('[data-goal="gain"]'); await pg.wait_for_timeout(300)
      print(" still on step0 after taps:", await pg.is_visible('[data-goal]'))
      await pg.tap("#ob-next"); await pg.wait_for_timeout(900)
      for st in range(1,4):
        await steppers(pg, f"w{w} step{st}")
        if st==3:
          for th in ("light","dark"):
            await pg.evaluate(f"document.documentElement.dataset.theme='{th}'"); await pg.wait_for_timeout(200)
            await pg.evaluate("window.scrollTo(0,0)"); await pg.screenshot(path=f"foot-{w}-{th}.png")
        await pg.tap("#ob-next"); await pg.wait_for_timeout(900)
      await pg.wait_for_timeout(1500)
      print(" result shown:", (await pg.inner_text("#s-onboard"))[:30].replace("\n"," "))
      # result -> start
      btn = await pg.query_selector("#ob-start, #ob-go, .ob-res .btn")
      if btn: await btn.tap(); await pg.wait_for_timeout(1500)
      await pg.tap(".tab[data-tab=profile]"); await pg.wait_for_timeout(1000)
      ed = await pg.query_selector('[data-ed="pt"]')
      print(" profile edit btn:", bool(ed))
      if ed:
        await ed.tap(); await pg.wait_for_timeout(1000); await pg.screenshot(path=f"pt-{w}.png"); await steppers(pg, f"w{w} profile")
      print(" ERR", errs); await ctx.close()
    await b.close()
asyncio.run(main())
