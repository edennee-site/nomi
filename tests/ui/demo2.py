import asyncio
from playwright.async_api import async_playwright
TG0 = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
TGD = TG0.replace("initDataUnsafe:{user:{first_name:'Эдем'","initDataUnsafe:{start_param:'demo',user:{first_name:'Эдем'")
SEGCHK = "[...document.querySelectorAll('.seg')].filter(s=>s.offsetParent).map(s=>{const b=[...s.querySelectorAll('button')];const w=b.map(x=>Math.round(x.getBoundingClientRect().width));return {n:s.dataset.seg,w,ofl:b.some(x=>x.scrollWidth>x.clientWidth+1),k:Math.round(s.querySelector('.knob').getBoundingClientRect().width)}})"
async def page(b, tg, w=390):
    ctx=await b.new_context(viewport={"width":w,"height":844},has_touch=True,device_scale_factor=2); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=tg); return
      if "googleapis" in u or "gstatic" in u or "workers.dev" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); return ctx,pg,errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    # 1) real user with data in main key, then open with start_param demo
    ctx,pg,errs=await page(b,TG0)
    await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1000)
    await pg.evaluate("localStorage.setItem('porsiya.v1', JSON.stringify({onboarded:true, profile:{name:'REAL'}, days:{'2026-01-01':[{id:'x',n:'real',k:1,p:0,f:0,c:0,meal:'lunch',t:1}]}}))")
    await ctx.route("**/*", lambda r: r.continue_())
    await pg.unroute("**/*")
    async def h2(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TGD); return
      if "googleapis" in u or "gstatic" in u or "workers.dev" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h2)
    await pg.reload(); await pg.wait_for_timeout(3500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
    print("demo name:", await pg.evaluate("__porsiya.state.profile.name"), "| days:", await pg.evaluate("Object.keys(__porsiya.state.days).length"), "| plan:", await pg.evaluate("JSON.stringify(__porsiya.state.plan)"))
    print("real untouched:", await pg.evaluate("JSON.parse(localStorage.getItem('porsiya.v1')).profile.name"))
    print("goal card:", (await pg.inner_text("#t-goal"))[:90].replace("\n"," | "))
    await pg.screenshot(path="demo-tg-today.png")
    await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(1500); await pg.screenshot(path="demo-tg-hist.png", full_page=True)
    await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(1200); print("profile segs:", await pg.evaluate(SEGCHK))
    await pg.click('[data-ed="pt"]'); await pg.wait_for_timeout(900)
    for t in ["cardio","mixed","strength"]:
      await pg.click(f'[data-seg="ttype"] button[data-v="{t}"]') if await pg.query_selector(f'[data-seg="ttype"] button[data-v="{t}"]') else None
    print("ttype seg:", await pg.evaluate(SEGCHK))
    print("ERR", errs); await ctx.close()
    for w in (320,):
      ctx,pg,errs=await page(b,TG0,w); await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
      await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(1000); print(w,"profile segs:", await pg.evaluate(SEGCHK))
      await pg.click('[data-ed="pt"]'); await pg.wait_for_timeout(900); print(w,"ttype:", await pg.evaluate(SEGCHK)); await pg.screenshot(path="seg-320.png")
      print("ERR",errs); await ctx.close()
    await b.close()
asyncio.run(main())
