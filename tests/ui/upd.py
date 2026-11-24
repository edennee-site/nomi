import asyncio
from playwright.async_api import async_playwright
real=open('/home/claude/nomi/index.html').read()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(); n={"c":0}; errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u or "googleapis" in u or "gstatic" in u: await r.abort(); return
      if r.request.resource_type=="document":
        n["c"]+=1
        body = real.replace("window.NOMI_V = 117","window.NOMI_V = 100") if n["c"]==1 else real
        await r.fulfill(status=200, content_type="text/html", body=body); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/#tgWebAppData=x"); await pg.wait_for_timeout(2500)
    print("docs loaded:", n["c"], "url:", pg.url, "V:", await pg.evaluate("window.NOMI_V"), errs)
    await pg.reload(); await pg.wait_for_timeout(1500); print("after reload docs:", n["c"])
    await b.close()
asyncio.run(main())
