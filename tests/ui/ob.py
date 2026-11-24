import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
CHK = """() => [...document.querySelectorAll('#s-onboard .nrow:not(.col), #s-onboard .trow')].map(r=>{const a=r.children[0], b=r.children[1]; const ra=a.getBoundingClientRect(), rb=b?b.getBoundingClientRect():null; const ns=a.querySelector('.ns'); return {t:a.innerText.replace(/\\n/g,' / '), overlap: (a.scrollWidth>a.clientWidth+1) || (rb? ra.right>rb.left+1 : false), nsLines: ns? Math.round(ns.getBoundingClientRect().height/ parseFloat(getComputedStyle(ns).lineHeight||16)) : 0, ofl: r.scrollWidth>r.clientWidth+1}}).filter(x=>x.overlap||x.ofl||x.nsLines>1)"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for w in (320,375,390,430):
      ctx=await b.new_context(viewport={"width":w,"height":780},has_touch=True,device_scale_factor=2); pg=await ctx.new_page(); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "googleapis" in u or "gstatic" in u or "workers.dev" in u: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h)
      await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1500)
      bad=[]
      await pg.click('[data-goal="gain"]'); await pg.wait_for_timeout(300); await pg.click("#ob-next"); await pg.wait_for_timeout(900)
      for st in range(1,6):
        bad += await pg.evaluate(CHK); bad += await pg.evaluate("() => [...document.querySelectorAll('#s-onboard .nrow.col')].filter(r=>r.scrollWidth>r.clientWidth+1).map(r=>'col-ofl:'+r.innerText.slice(0,20))")
        await pg.screenshot(path=f"ob-{w}-{st}.png")
        nxt = await pg.query_selector("#ob-next")
        if not nxt: break
        if st==3:
          v = await pg.query_selector('[data-step="tmin"] .val')
          if v:
            await v.click(); await pg.wait_for_timeout(300); await pg.screenshot(path=f"ob-{w}-edit.png")
            box = await pg.evaluate("(()=>{const v=document.querySelector('[data-step=tmin] .val');return v.getBoundingClientRect().height})()")
            print(w,"edit val height", box)
            await pg.keyboard.press("Enter"); await pg.wait_for_timeout(200)
          await pg.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        await nxt.click(); await pg.wait_for_timeout(900)
      await pg.wait_for_timeout(600)
      print(w, "overlaps:", bad, "| final scrollY:", await pg.evaluate("scrollY"), "| res:", (await pg.inner_text("#s-onboard"))[:40].replace("\n"," "), errs)
      await ctx.close()
    await b.close()
asyncio.run(main())
