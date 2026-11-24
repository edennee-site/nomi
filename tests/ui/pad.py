import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":390,"height":800})
    await pg.route("**/*", lambda r: r.abort() if ("telegram.org" in r.request.url or "googleapis" in r.request.url or "gstatic" in r.request.url) else r.continue_())
    await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1200)
    print(await pg.evaluate("(()=>{const s=document.querySelector('#s-onboard'),o=s.querySelector('.ob');const cs=getComputedStyle(s),co=getComputedStyle(o);return [s.className, cs.padding, co.padding, document.body.scrollHeight, getComputedStyle(document.body).paddingBottom]})()"))
    await b.close()
asyncio.run(main())
