import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    ctx=await b.new_context(viewport={"width":390,"height":780},device_scale_factor=2); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.abort() if ("telegram.org" in r.request.url or "googleapis" in r.request.url or "gstatic" in r.request.url) else r.continue_())
    await pg.goto("http://localhost:8765/?demo=train"); await pg.wait_for_timeout(1500)
    await pg.evaluate("(()=>{const S=__porsiya.state;S.settings.theme='dark';S.settings.coachDay=null;localStorage.setItem('porsiya.v1',JSON.stringify(S));})()")
    await pg.reload(); await pg.wait_for_timeout(3800)
    await pg.screenshot(path="pop-dark.png"); print("goal:", (await pg.inner_text("#t-goal"))[:80].replace("\n"," | "), errs)
    await ctx.close(); await b.close()
asyncio.run(main())
