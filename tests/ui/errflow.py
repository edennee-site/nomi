import asyncio,sys
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def run(lang,theme,prem,tag):
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme); pg=await ctx.new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto(f"http://localhost:8765/?demo=err&lang={lang}"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await pg.click("#fab"); await pg.wait_for_timeout(500)
    await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(800)
    await pg.click("#p-go"); await pg.wait_for_timeout(3200)
    t1=await pg.inner_text("#p-res"); o1=await pg.query_selector("#er-plus")
    await pg.click("#er-r"); await pg.wait_for_timeout(3200)
    t2=await pg.inner_text("#p-res"); o2=await pg.query_selector("#er-plus")
    await pg.evaluate("document.querySelector('#p-res').scrollIntoView({block:'end'})"); await pg.wait_for_timeout(300)
    await pg.screenshot(path=f"/tmp/claude-0/err_{tag}.png")
    if o2: await pg.click("#er-plus"); await pg.wait_for_timeout(800); print(" sheet:", (await pg.inner_text("#sh-body"))[:40].replace("\n"," "))
    print(tag, "1:",t1.replace("\n"," | "), "offer",bool(o1)); print(tag,"2:",t2.replace("\n"," | "),"offer",bool(o2),"errs",errs)
    await b.close()
async def m():
  await run("ru","dark",0,"ru"); await run("en","light",0,"en"); await run("uz","light",0,"uz"); await run("kk","dark",0,"kk")
asyncio.run(m())
