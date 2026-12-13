import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for v in ("","2","3"):
      for th in ("light","dark"):
        pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=th)).new_page()
        errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
        await pg.goto(f"http://localhost:8765/?demo=plusok{v}&lang=ru")
        await pg.wait_for_selector("#sh-body .pw",timeout=8000)
        await pg.evaluate(f"document.documentElement.dataset.theme='{th}'")
        cls=await pg.evaluate("document.querySelector('.pw-cf').className+' sp:'+document.querySelectorAll('.pw-sp').length+' rg:'+document.querySelectorAll('.pw-rg').length+' cf:'+document.querySelectorAll('.pw-cf .stp-cf').length")
        await pg.wait_for_timeout(750)
        await pg.screenshot(path=f"/tmp/claude-0/pwv{v or 1}_{th}.png",clip={"x":0,"y":380,"width":390,"height":260})
        await pg.wait_for_timeout(2500)
        left=await pg.evaluate("[...document.querySelectorAll('.pw-sp,.pw-rg,.pw-gl,.pw-cf .stp-cf')].filter(e=>+getComputedStyle(e).opacity>.02).length")
        print(v or 1, th, cls, "visible after 3s:", left, errs)
        await pg.close()
    await b.close()
asyncio.run(m())
