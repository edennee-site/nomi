import asyncio, datetime as D
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,device_scale_factor=2); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "googleapis" in u or "gstatic" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo=pause"); await pg.wait_for_timeout(3500)
    info="(()=>{const P=__porsiya,pi=P.planInfo();return {norm:P.calcNorm().k, tdee:P.calcNorm().tdee, end:pi.end.toISOString().slice(0,10), exp:+pi.expected.toFixed(2), stage:pi.stage&&[pi.stage.n,pi.stage.to,pi.stage.d.toISOString().slice(0,10)], diff:+pi.diff.toFixed(2), brk:P.state.plan.brk}})()"
    print("before", await pg.evaluate(info))
    print(" coach pop:", await pg.query_selector(".coach") is not None)
    if await pg.query_selector(".coach"): await pg.click(".coach-x"); await pg.wait_for_timeout(600)
    await pg.click("#sm-brk"); await pg.wait_for_timeout(1200)
    print("toast:", await pg.inner_text("#toast"))
    print("after", await pg.evaluate(info))
    print(" card:", (await pg.inner_text("#t-smart")).replace("\n"," | "))
    print(" kcal card:", (await pg.inner_text("#v-k")), "coachList:", await pg.evaluate("__porsiya.coachList().map(m=>m.key)"))
    el=await pg.query_selector("#t-smart .card"); await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(400); await el.screenshot(path="brk-card.png")
    await pg.reload(); await pg.wait_for_timeout(2500)
    print("reload", await pg.evaluate(info), "| card:", (await pg.inner_text("#t-smart"))[:40])
    await pg.click("#sm-brk-end"); await pg.wait_for_timeout(1200)
    print("ended", await pg.evaluate(info), "| toast:", await pg.inner_text("#toast"), "| card:", (await pg.inner_text("#t-smart"))[:60])
    # goal sheet renders
    await pg.click("#t-goal"); await pg.wait_for_timeout(900); print("goal sheet ok:", (await pg.inner_text("#sheet"))[:80].replace("\n"," | "))
    print("ERR", errs); await ctx.close(); await b.close()
asyncio.run(main())
