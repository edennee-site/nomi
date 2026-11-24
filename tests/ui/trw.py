import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for w in (320,390):
      pg=await b.new_page(viewport={"width":w,"height":800},device_scale_factor=2)
      await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "workers.dev" in r.request.url) else r.continue_()))
      await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1200)
      await pg.click('[data-goal="gain"]'); 
      for _ in range(3): await pg.click("#ob-next"); await pg.wait_for_timeout(700)
      print(w, await pg.evaluate("[...document.querySelectorAll('.trow')].map(r=>[r.innerText.split('\\n')[0], r.clientWidth, r.scrollWidth, r.children[0].offsetWidth, r.children[1].offsetWidth])"))
      await pg.evaluate("window.scrollTo(0,9999)"); await pg.wait_for_timeout(300); await pg.screenshot(path=f"act-{w}.png")
    await b.close()
asyncio.run(main())
