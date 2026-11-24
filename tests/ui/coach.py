import asyncio, datetime as D, sys
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
SC = sys.argv[1:] or ["adapt","gain","plateau","stage","train","behind","pause"]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for sc in SC:
      for th in ["light"]:
        ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,device_scale_factor=2,color_scheme=th); pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
          u=r.request.url
          if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
          if "googleapis" in u or "gstatic" in u: await r.abort(); return
          await r.continue_()
        await pg.route("**/*",h)
        await pg.clock.install(time=D.datetime.now().replace(hour=10,minute=0))
        await pg.goto(f"http://localhost:8765/?demo={sc}"); await pg.clock.run_for(4500)
        if await pg.query_selector(".celeb"): print(" [stage celeb shown]"); await pg.click("#stg-ok"); await pg.clock.run_for(2500)
        await pg.clock.run_for(300); await pg.wait_for_timeout(900)
        co = await pg.query_selector(".coach")
        ct = (await co.inner_text()).replace("\n"," | ") if co else None
        sm = (await pg.inner_text("#t-smart")).replace("\n"," | ")[:300]
        L = await pg.evaluate("__porsiya.coachList().map(m=>m.key).join(',')")
        print(f"## {sc}: list=[{L}]\n  POP: {ct}\n  CARD: {sm}\n  ERR {errs}")
        await pg.screenshot(path=f"coach-{sc}.png")
        await ctx.close()
    await b.close()
asyncio.run(main())
