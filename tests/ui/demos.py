import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for sc in ["adapt","gain","plateau","stage"]:
      ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=1); pg=await ctx.new_page(); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      await pg.route("**/*", lambda r: r.abort() if ("telegram.org" in r.request.url or "googleapis" in r.request.url or "gstatic" in r.request.url) else r.continue_())
      await pg.goto(f"http://localhost:8765/?demo={sc}"); await pg.wait_for_timeout(2500)
      ban=await pg.evaluate("(()=>{const b=document.querySelector('.ach-ban');return b&&b.innerText.replace(/\\n/g,' | ')})()")
      sm=(await pg.inner_text("#t-smart")).replace("\n"," | ")[:200]
      print(sc,"| url:",pg.url,"| banner:",ban,"| smart:",sm,"| ERR",errs)
      await pg.screenshot(path=f"demo-{sc}.png")
      el=await pg.query_selector("#t-smart .card")
      if el: await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(400); await pg.screenshot(path=f"demo-{sc}-card.png")
      await ctx.close()
    await b.close()
asyncio.run(main())
