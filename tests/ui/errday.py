# 2.1.445: окно «Распознавание временно недоступно» (фото и текст), снимки
import asyncio,sys
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
ISS=[]
async def run(lang,theme,tag):
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme,timezone_id="Asia/Tashkent"); pg=await ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto(f"http://localhost:8765/?demo=errday&lang={lang}"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(500)
    await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(800)
    await pg.click("#p-go"); await pg.wait_for_timeout(3200)
    t1=await pg.inner_text("#p-res"); r1=await pg.query_selector("#er-r")
    await pg.evaluate("document.querySelector('#p-res').scrollIntoView({block:'end'})"); await pg.wait_for_timeout(300)
    await pg.screenshot(path=f"/tmp/claude-0/day_photo_{tag}.png")
    print(tag,"photo:",t1.replace("\n"," | "),"retry",bool(r1),"errs",errs)
    if r1 or "13:00" not in t1 and lang=="ru": ISS.append(tag+" photo")
    await b.close()
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme,timezone_id="Asia/Tashkent"); pg=await ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.add_init_script("window.NOMI_TF=false")
    await pg.goto(f"http://localhost:8765/?demo=errday&lang={lang}"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(500)
    await pg.click("#h-txt"); await pg.wait_for_timeout(500)
    await pg.fill("#t-in","плов с бараниной 300 г"); await pg.wait_for_timeout(200)
    await pg.press("#t-in","Enter"); await pg.wait_for_timeout(2800)
    t2=await pg.inner_text("#p-res"); r2=await pg.query_selector("#er-r")
    await pg.screenshot(path=f"/tmp/claude-0/day_text_{tag}.png")
    print(tag,"text:",t2.replace("\n"," | "),"retry",bool(r2),"errs",errs)
    if r2: ISS.append(tag+" text")
    await b.close()
async def m():
  await run("ru","light","ru"); await run("ru","dark","rud"); await run("en","light","en")
  print("ISSUES",ISS or "none")
asyncio.run(m())
