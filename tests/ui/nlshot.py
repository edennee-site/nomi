import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for demo,th,L in [("1","light","ru"),("plus","dark","en"),("1","light","kk")]:
      pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=th)).new_page(); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG.replace("colorScheme:'light'",f"colorScheme:'{th}'")); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h)
      await pg.goto(f"http://localhost:8765/?demo={demo}&lang={L}"); await pg.wait_for_timeout(2200)
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
      await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(1000)
      await pg.screenshot(path=f"/tmp/nl_{demo}_{L}_add.png")
      await pg.evaluate("document.querySelector('#h-ai').click()"); await pg.wait_for_timeout(1200)
      await pg.screenshot(path=f"/tmp/nl_{demo}_{L}_plus.png")
      print(demo,L,"miss",await pg.evaluate("[...NOMI_I18N.miss]"),errs)
      await pg.close()
    await b.close()
asyncio.run(main())
