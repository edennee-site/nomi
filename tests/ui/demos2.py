import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for sc,w,th in [("adapt",390,"dark"),("gain",390,"light"),("stage",390,"light"),("stage",320,"dark")]:
      ctx=await b.new_context(viewport={"width":w,"height":780},device_scale_factor=2,color_scheme=th); pg=await ctx.new_page(); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      await pg.route("**/*", lambda r: r.abort() if ("telegram.org" in r.request.url or "googleapis" in r.request.url or "gstatic" in r.request.url) else r.continue_())
      await pg.goto(f"http://localhost:8765/?demo={sc}"); await pg.wait_for_timeout(3500)
      if sc=="stage":
        await pg.screenshot(path=f"stg-{w}-{th}.png")
        print(sc,w,(await pg.inner_text(".celeb")).replace("\n"," | "))
        await pg.click("#stg-goal"); await pg.wait_for_timeout(1000)
        print("  after goal:", (await pg.inner_text("#sheet"))[:60].replace("\n"," | "), "celeb left:", await pg.query_selector(".celeb") is not None)
        await pg.reload(); await pg.wait_for_timeout(2500); print("  reload celeb again:", await pg.query_selector(".celeb") is not None)
      else:
        el=await pg.query_selector("#t-smart .card"); await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(300); await el.screenshot(path=f"ad-{sc}.png")
        print(sc,(await el.inner_text()).replace("\n"," | "))
      print("  ERR",errs); await ctx.close()
    await b.close()
asyncio.run(main())
