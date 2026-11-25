import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for lang in ["ru","en","kk","uz"]:
          for sex in ["m","f"]:
            pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page(); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            async def h(r):
                u=r.request.url
                if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
                if "googleapis" in u or "gstatic" in u: await r.abort(); return
                if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
                await r.continue_()
            await pg.route("**/*",h)
            await pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); await pg.wait_for_timeout(1500)
            ev=pg.evaluate
            await ev(f"(()=>{{const S=__porsiya.state;S.profile.sex='{sex}';S.settings.carry=true;__porsiya.save&&__porsiya.save();}})()")
            await ev("__porsiya.go?__porsiya.go('today'):0"); await pg.wait_for_timeout(300)
            await ev("location.reload()"); await pg.wait_for_timeout(1800); await ev(f"NOMI_I18N.relang('{lang}')"); await pg.wait_for_timeout(800)
            st=await ev("[...document.querySelectorAll('.qm')].map(q=>q.dataset.st).join(',')")
            q=await ev("(()=>{const q=[...document.querySelectorAll('.qm')].find(q=>q.dataset.st==='carry');if(q){q.click();return 1}return 0})()")
            await pg.wait_for_timeout(700)
            t=await ev("document.querySelector('#sh-body').innerText")
            if lang=="ru" and sex=="f": await pg.screenshot(path="/tmp/carry_f.png")
            print(lang,sex,st,q,"|",t.replace("\n"," / "),"ERR",errs)
            await pg.close()
        await b.close()
asyncio.run(main())
