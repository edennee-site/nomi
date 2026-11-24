import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
CHK = "[...document.querySelectorAll('.seg')].filter(s=>s.offsetParent).map(s=>{const b=[...s.querySelectorAll('button')];return {n:s.dataset.seg,pad:b.map(x=>{const r=document.createRange();r.selectNodeContents(x);const t=r.getBoundingClientRect(),bb=x.getBoundingClientRect();return Math.round(t.left-bb.left)}),ofl:b.some(x=>x.scrollWidth>x.clientWidth+1)}})"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for w in (320,390):
      pg=await b.new_page(viewport={"width":w,"height":800},device_scale_factor=2)
      await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "workers.dev" in r.request.url) else r.continue_()))
      await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
      await pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
      await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(900)
      await pg.click('[data-ed="pt"]'); await pg.wait_for_timeout(900)
      await pg.click('[data-seg="ttype"] button[data-v="mixed"]'); await pg.wait_for_timeout(700)
      print(w, await pg.evaluate(CHK))
      el = await pg.query_selector('[data-seg="ttype"]'); await el.screenshot(path=f"seg-{w}.png")
      await pg.close()
    await b.close()
asyncio.run(main())
