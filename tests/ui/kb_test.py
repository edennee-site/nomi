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
        await pg.click("#h-txt"); await pg.wait_for_timeout(700)
        await pg.fill("#t-in","гречка 200 г"); await pg.click("#p-re"); await pg.wait_for_timeout(1500)
        ev=pg.evaluate
        # 1) поле наверху видно: во время появления клавиатуры прокрутка не должна прыгать
        await ev("document.activeElement.blur()"); await pg.wait_for_timeout(200)
        await ev("document.querySelector('#sh-body').scrollTop=0")
        await pg.tap("#t-in"); await pg.wait_for_timeout(100)
        await ev("document.querySelector('#sh-body').scrollTop=180"); await pg.wait_for_timeout(60)
        a=await ev("document.querySelector('#sh-body').scrollTop")
        await pg.wait_for_timeout(900)
        b2=await ev("document.querySelector('#sh-body').scrollTop")
        typ=await ev("document.querySelector('#sheet').classList.contains('typing')")
        # 2) человек сам листает во время блокировки: не мешаем
        await ev("document.activeElement.blur()"); await pg.wait_for_timeout(200); await ev("document.querySelector('#sh-body').scrollTop=0")
        await pg.tap("#t-in"); await pg.wait_for_timeout(100)
        await ev("document.querySelector('#sh-body').dispatchEvent(new TouchEvent('touchmove',{bubbles:true,touches:[]}))")
        await ev("document.querySelector('#sh-body').scrollTop=120"); await pg.wait_for_timeout(100)
        c=await ev("document.querySelector('#sh-body').scrollTop")
        # 3) поле внизу под «клавиатурой» (маленький экран): после паузы плавно поднимается
        await ev("document.activeElement.blur()"); await pg.wait_for_timeout(200)
        await pg.set_viewport_size({"width":390,"height":420}); await pg.wait_for_timeout(400)
        await ev("document.querySelector('#sh-body').scrollTop=0")
        ok=await ev("(()=>{const t=[...document.querySelectorAll('#sh-body input:not([type=file]):not([type=range]), #sh-body textarea')].pop(); t.focus({preventScroll:true}); return t.id||t.className})()")
        await pg.wait_for_timeout(1500)
        vis=await ev("(()=>{const t=document.activeElement,r=t.getBoundingClientRect(),b=document.querySelector('#sh-body').getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom),Math.round(b.bottom)]})()")
        await ev("document.activeElement.blur()"); await pg.wait_for_timeout(300)
        typ2=await ev("document.querySelector('#sheet').classList.contains('typing')")
        print("lock",a,"after",b2,"typing",typ,"user scroll",c,"field",ok,vis,"typing after blur",typ2)
        print("ERRS",errs)
        await b.close()
asyncio.run(main())

