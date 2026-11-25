import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def run(w,h,ver,resize=None):
    tgs=TG.replace("version:'8.0',","version:'%s',lockOrientation(){__tgcalls.push('lock '+innerWidth+'x'+innerHeight)},"%ver).replace("isVersionAtLeast:v=>true","isVersionAtLeast:v=>parseFloat(v)<=parseFloat('%s')"%ver)
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":w,"height":h})).new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def hh(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=tgs); return
            if "workers.dev" in u or "googleapis" in u: await r.fulfill(status=200,body='{}'); return
            await r.continue_()
        await pg.route("**/*",hh); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
        if resize: await pg.set_viewport_size({"width":resize[0],"height":resize[1]}); await pg.wait_for_timeout(500)
        c=await pg.evaluate("__tgcalls.filter(x=>x.startsWith('lock'))"); print(w,h,ver,resize,c,errs); await b.close()
asyncio.run(run(390,844,"8.0")); asyncio.run(run(844,390,"8.0")); asyncio.run(run(844,390,"8.0",(390,844))); asyncio.run(run(390,844,"7.10"))
