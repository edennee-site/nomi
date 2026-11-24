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
        await ev("if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'")
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
        await pg.screenshot(path="tx0.png")
        res=[]
        for name,open_ in [("Имя","__porsiya.nameSheet()"),("Добавить","__porsiya.openAdd()")]:
            await ev(open_); await pg.wait_for_timeout(900)
            await ev("(()=>{const i=document.querySelector('#sh-body input, #sh-body textarea'); if(i) i.focus(); else document.querySelector('#sh-body').dispatchEvent(new FocusEvent('focusin',{bubbles:true}))})()")
            t0=await ev("document.querySelector('#sheet').getBoundingClientRect().top")
            await pg.set_viewport_size({"width":390,"height":514})
            tr=await ev("new Promise(r=>{const o=[];const st=performance.now();(function f(){if(o.length||1)o.push(Math.round(document.querySelector('#sheet').getBoundingClientRect().top));if(performance.now()-st<450)requestAnimationFrame(f);else r(o)})()})")
            await pg.wait_for_timeout(300)
            fin=await ev("[document.querySelector('#sheet').getBoundingClientRect().top|0, document.querySelector('#sheet').style.transition, document.querySelector('#sheet').style.transform]")
            await ev("document.activeElement&&document.activeElement.blur(); document.querySelector('#sh-body').dispatchEvent(new FocusEvent('focusout',{bubbles:true}))")
            await pg.set_viewport_size({"width":390,"height":844})
            tr2=await ev("new Promise(r=>{const o=[];const st=performance.now();(function f(){if(o.length||1)o.push(Math.round(document.querySelector('#sheet').getBoundingClientRect().top));if(performance.now()-st<450)requestAnimationFrame(f);else r(o)})()})")
            await pg.wait_for_timeout(300)
            fin2=await ev("document.querySelector('#sheet').getBoundingClientRect().top|0")
            # плавно: первый кадр около старого места, без скачков больше 60px между кадрами
            steps=[abs(a-b) for a,b in zip(tr,tr[1:])]; steps2=[abs(a-b) for a,b in zip(tr2,tr2[1:])]
            ok= abs(tr[1]-t0)<45 and max(steps[1:])<90 and max(steps2[1:])<90 and fin[1]=="" and fin[2]=="" and abs(fin2-t0)<3
            print(name, "до",int(t0),"путь вверх",tr[::4],"итог",fin,"| вниз",tr2[::4],"итог",fin2,"OK" if ok else "ПЛОХО")
            res.append(ok)
            await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(700)
        print("FAILS",[i for i,x in enumerate(res) if not x],"ERRS",errs)
        await b.close()
asyncio.run(main())

