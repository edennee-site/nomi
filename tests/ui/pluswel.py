import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lang in ("ru","en","kk","uz"):
      pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page()
      errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
      await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
      await pg.goto(f"http://localhost:8765/?demo=plusok&lang={lang}"); await pg.wait_for_timeout(1500)
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
      await pg.wait_for_timeout(300)
      if lang=="ru": await pg.screenshot(path="/tmp/claude-0/pw_mid.png")
      await pg.wait_for_timeout(1800)
      t=await pg.evaluate("document.querySelector('#sh-body .pw')?.innerText.replace(/\\n+/g,' | ')")
      print(lang,t,errs)
      if lang=="ru": await pg.screenshot(path="/tmp/claude-0/pw_end.png")
      ok=await pg.query_selector("#pw-ok")
      if ok: await ok.click(); await pg.wait_for_timeout(700); print(" closed:", not await pg.evaluate("document.getElementById('sheet').classList.contains('open')"))
      await pg.close()
    await b.close()
asyncio.run(m())
