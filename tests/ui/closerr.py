import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,has_touch=True)).new_page(); errs=[]; mode={"r":"ok"}; seen=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            if u.endswith("/recognize"):
                d=json.loads(r.request.post_data); seen.append(d); await asyncio.sleep(1.5)
                if mode["r"]=="ok": await r.fulfill(status=200,content_type="application/json",body=json.dumps({"items":[{"name":"Гречка","category":"grain","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":46},{"name":"Яйцо варёное","category":"egg","grams":110,"kcal":170,"protein":14,"fat":12,"carbs":1}]}))
                elif mode["r"]=="empty": await r.fulfill(status=200,content_type="application/json",body='{"items":[]}')
                elif mode["r"]=="limit": await r.fulfill(status=429,content_type="application/json",body='{"error":"text_limit"}')
                else: await r.fulfill(status=429,content_type="application/json",body='{"error":"busy"}')
                return
            if u.endswith("/me") or u.endswith("/sync") or u.endswith("/log"): await r.fulfill(status=200,content_type="application/json",body='{}'); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
        ev=pg.evaluate
        await ev("if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'")
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
        await pg.screenshot(path="tx0.png")
        out=[]
        for m in ["busy","limit","ok"]:
            mode["r"]=m
            await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
            await pg.click("#h-txt"); await pg.wait_for_timeout(600)
            await pg.fill("#t-in","гречка 200 г"); await pg.click("#p-re"); await pg.wait_for_timeout(300)
            await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(500)
            await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(2200)
            await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(500)
            out.append((m, await ev("document.querySelector('#sheet').classList.contains('open')")))
            # то же, но уход назад на главную окна
            await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
            await pg.click("#h-txt"); await pg.wait_for_timeout(600)
            await pg.fill("#t-in","гречка 200 г"); await pg.click("#p-re"); await pg.wait_for_timeout(300)
            await pg.click(".sheet .bk"); await pg.wait_for_timeout(2500)
            out.append((m+" back", await ev("document.querySelector('.sheet .bk')?.offsetParent? 'sub':'home'")))
            await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(700)
        print(out)
        print("ERRS",errs)
        await b.close()
asyncio.run(main())

