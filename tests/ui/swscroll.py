import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); c=await b.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=2)
    pg=await c.new_page(); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
    it=pg.locator(".item").nth(1); await it.scroll_into_view_if_needed(); await pg.evaluate("window.scrollBy(0,-200)"); await pg.wait_for_timeout(300)
    bx=await it.bounding_box(); y0=await pg.evaluate("scrollY")
    s=await c.new_cdp_session(pg); x=bx["x"]+bx["width"]-40; y=bx["y"]+bx["height"]/2
    await s.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
    for i in range(1,16):
      await s.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x-i*8,"y":y-i*4}]}); await pg.wait_for_timeout(16)
    await s.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]}); await pg.wait_for_timeout(500)
    y1=await pg.evaluate("scrollY"); op=await pg.evaluate("!!document.querySelector('.item-wrap.open')")
    print("scroll moved", y1-y0, "open", op)
    await b.close()
asyncio.run(main())
