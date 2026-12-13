import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page()
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo=plusok&lang=ru")
    await pg.wait_for_selector("#sh-body .pw-sp",timeout=8000,state="attached")
    print(await pg.evaluate("""async()=>{const out=[];const t0=performance.now();while(performance.now()-t0<2600){const hb=document.querySelector('#sheet .sh-head').getBoundingClientRect().bottom;let w=1e9,who='';for(const e of document.querySelectorAll('.pw-sp,.pw-tw')){if(+getComputedStyle(e).opacity<.05)continue;const g=e.getBoundingClientRect().top-hb;if(g<w){w=g;who=e.className}}out.push(Math.round(performance.now()-t0)+':'+Math.round(w)+who);await new Promise(r=>requestAnimationFrame(r));}return out.filter((x,i)=>i%10==0).join(' ')}"""))
    await b.close()
asyncio.run(m())
