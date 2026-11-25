import asyncio, sys
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=["--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--use-file-for-fake-video-capture=/tmp/bct/cam_pack.y4m"])
    for th in ["light","dark"]:
      for L in (["ru","en","kk","uz"] if th=="light" else ["ru"]):
        pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=th,permissions=["camera"])).new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
          u=r.request.url
          if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG.replace("colorScheme:'light'",f"colorScheme:'{th}'")); return
          if "googleapis" in u or "gstatic" in u: await r.abort(); return
          if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
          await r.continue_()
        await pg.route("**/*",h)
        await pg.goto(f"http://localhost:8765/?demo=1&lang={L}"); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
        await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelector('#sh-body').scrollTop=400"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f"/tmp/s_home_{L}_{th}.png")
        await pg.evaluate("NOMI_I18N.miss.clear()")
        await pg.evaluate("document.querySelector('#h-bar').click()"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=f"/tmp/s_scan_{L}_{th}.png")
        await pg.click("#bc-mb"); await pg.wait_for_timeout(700)
        await pg.screenshot(path=f"/tmp/s_man_{L}_{th}.png")
        print(L, th, "miss:", await pg.evaluate("[...NOMI_I18N.miss]"), errs)
        await pg.close()
    await b.close()
asyncio.run(main())
