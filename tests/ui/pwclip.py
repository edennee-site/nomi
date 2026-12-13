import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for run in range(5):
      pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page()
      await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
      await pg.goto("http://localhost:8765/?demo=plusok&lang=ru")
      await pg.wait_for_selector("#sh-body .pw-cf .stp-cf",timeout=8000,state="attached")
      worst=await pg.evaluate("""async()=>{const body=document.getElementById('sh-body');let w=1e9;const t0=performance.now();while(performance.now()-t0<2400){const bt=document.querySelector('#sheet .sh-head').getBoundingClientRect().bottom;for(const e of document.querySelectorAll('.pw-cf .stp-cf')){if(+getComputedStyle(e).opacity<.05)continue;w=Math.min(w,e.getBoundingClientRect().top-bt);}await new Promise(r=>requestAnimationFrame(r));}return w}""")
      print("min gap below header px:",round(worst,1))
      if run==0:
        pass
      await pg.close()
    await b.close()
asyncio.run(m())
