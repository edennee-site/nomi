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
                d=json.loads(r.request.post_data); seen.append(d); await asyncio.sleep(0.8)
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
        ev=pg.evaluate; res=[]
        probe="(()=>{const e=document.querySelector('#s-today .gap ~ div, #c-cal');return Math.round(e.getBoundingClientRect().top)})()"
        for y in [0, 400, 900]:
            await ev(f"window.scrollTo(0,{y})"); await pg.wait_for_timeout(300)
            y0=await ev("window.scrollY"); t0=await ev(probe)
            await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
            t1=await ev(probe); sy=await ev("window.scrollY")
            await pg.click("#h-man"); await pg.wait_for_timeout(600); await pg.focus("#m-n")
            # iPhone пытается прокрутить страницу при клавиатуре
            await ev("window.scrollTo(0, 300); document.scrollingElement.scrollTop=300"); await pg.wait_for_timeout(100)
            sy2=await ev("window.scrollY"); t2=await ev(probe)
            await pg.set_viewport_size({"width":390,"height":514}); await pg.wait_for_timeout(500)
            head_=await ev("Math.round(document.querySelector('#sheet .sh-head').getBoundingClientRect().top)")
            await ev("document.activeElement.blur()"); await pg.set_viewport_size({"width":390,"height":844}); await pg.wait_for_timeout(500)
            await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(900)
            y1=await ev("window.scrollY"); t3=await ev(probe)
            ok = abs(t0-t1)<=1 and sy2==0 and abs(t2-t0)<=1 and y1==y0 and abs(t3-t0)<=1
            print(f"прокрутка {y0}: фон до/при окне/после попытки {t0}/{t1}/{t2}, scrollY в окне {sy}/{sy2}, шапка окна при клаве {head_}, после закрытия scrollY {y1} фон {t3}", "OK" if ok else "ПЛОХО")
            res.append(ok)
        print("FAILS",[i for i,x in enumerate(res) if not x],"ERRS",errs)
        await b.close()
asyncio.run(main())

