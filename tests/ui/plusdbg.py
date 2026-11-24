import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    ctx=await b.new_context(viewport={"width":390,"height":780},has_touch=True,is_mobile=True); pg=await ctx.new_page()
    pg.on("console", lambda m: print("console:", m.text))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "googleapis" in u or "gstatic" in u or "workers.dev" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1500)
    await pg.tap('[data-goal="gain"]'); await pg.wait_for_timeout(900)
    for _ in range(2): await pg.tap("#ob-next"); await pg.wait_for_timeout(900)
    print(await pg.evaluate("document.querySelector('[data-step=tn]').outerHTML.slice(0,300)"))
    await pg.evaluate("""document.querySelectorAll('[data-step=tn] button').forEach(b=>['pointerdown','pointerup','click','touchstart'].forEach(ev=>b.addEventListener(ev,e=>console.log(ev, b.dataset.d))))""")
    await pg.tap('[data-step=tn] button[data-d="1"]'); await pg.wait_for_timeout(300)
    print("after tap:", await pg.inner_text('[data-step=tn] [data-v]'))
    await pg.click('[data-step=tn] button[data-d="1"]'); await pg.wait_for_timeout(300)
    print("after click:", await pg.inner_text('[data-step=tn] [data-v]'))
    await ctx.close(); await b.close()
asyncio.run(main())
