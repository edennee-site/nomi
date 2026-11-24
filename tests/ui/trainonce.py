import asyncio, datetime as D
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    ctx=await b.new_context(viewport={"width":390,"height":780}); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.abort() if ("telegram.org" in r.request.url or "googleapis" in r.request.url or "gstatic" in r.request.url) else r.continue_())
    t0=D.datetime.now().replace(hour=10,minute=0)
    await pg.clock.install(time=t0)
    await pg.goto("http://localhost:8765/?demo=train"); await pg.clock.run_for(4000)
    pick = "(()=>{const m=__porsiya.coachPick();return m&&m.key})()"
    print("day0 pop:", (await pg.inner_text(".coach")).split("\n")[0] if await pg.query_selector(".coach") else None)
    for d in (2,4,7,9):
      await pg.evaluate(f"(()=>{{const S=__porsiya.state;S.settings.coachDay=null;localStorage.setItem('porsiya.v1',JSON.stringify(S));}})()")
      await pg.clock.set_fixed_time(t0+D.timedelta(days=d)); await pg.reload(); await pg.wait_for_timeout(1500)
      print(f"day+{d}: next pick =", await pg.evaluate(pick))
    await pg.evaluate("(()=>{const S=__porsiya.state;S.profile.train.days=[1,3,5];localStorage.setItem('porsiya.v1',JSON.stringify(S));})()")
    print("days changed, pick (if training today):", await pg.evaluate(pick), "| list:", await pg.evaluate("__porsiya.coachList().map(m=>m.key).join(',')"))
    print("ERR", errs); await ctx.close(); await b.close()
asyncio.run(main())
