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
        dis=await ev("document.querySelector('#p-re').disabled")
        await pg.fill("#t-in","гречка 200 г, 2 яйца"); await pg.wait_for_timeout(200)
        dis2=await ev("document.querySelector('#p-re').disabled")
        await pg.screenshot(path="tx1.png")
        await pg.click("#p-re"); await pg.wait_for_timeout(300); await pg.screenshot(path="tx2.png"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path="tx3.png")
        res=await ev("[...document.querySelectorAll('.res-item textarea')].map(e=>e.value)")
        foot=await ev("document.querySelector('#sh-foot').innerText")
        # изменили текст -> Пересчитать
        await pg.fill("#t-in","гречка 200 г, 3 яйца"); await pg.wait_for_timeout(200); foot2=await ev("document.querySelector('#sh-foot').innerText")
        await pg.fill("#t-in","гречка 200 г, 2 яйца")
        await pg.click("#r-add"); await pg.wait_for_timeout(900)
        added=await ev("JSON.stringify(Object.values(__porsiya.state.days).flat().filter(e=>e.src==='text').map(e=>[e.n,e.g,Math.round(e.k)]))")
        # пусто
        mode["r"]="empty"; await ev("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove()); __porsiya.openAdd()"); await pg.wait_for_timeout(600); await pg.click("#h-txt"); await pg.wait_for_timeout(500)
        await pg.fill("#t-in","привет как дела"); await pg.click("#p-re"); await pg.wait_for_timeout(1500); empty=await ev("document.querySelector('#p-res').innerText.slice(0,60)"); await pg.screenshot(path="tx4.png")
        # лимит
        mode["r"]="limit"; await pg.fill("#t-in","плов"); await pg.click("#p-re"); await pg.wait_for_timeout(1500); lim=await ev("document.querySelector('#p-res').innerText.slice(0,200)"); await pg.screenshot(path="tx5.png"); plusb=await ev("!!document.querySelector('#er-plus')"); print("plus button:", plusb)
        await pg.click("#er-s"); await pg.wait_for_timeout(600); title=await ev("document.querySelector('#sh-title').textContent")
        # перегрузка
        mode["r"]="busy"; await pg.click("#sh-back"); await pg.wait_for_timeout(600); await pg.click("#h-txt"); await pg.wait_for_timeout(500)
        await pg.fill("#t-in","плов"); await pg.click("#p-re"); await pg.wait_for_timeout(1500); busy=await ev("document.querySelector('#p-res').innerText.slice(0,120)")
        print("disabled empty:",dis,"after text:",dis2); print("results:",res,"| foot:",foot,"| changed foot:",foot2); print("added:",added); print("empty:",empty); print("limit:",lim,"-> title:",title); print("busy:",busy); print("sent:",seen[:1]); print("ERRS",errs)
        await b.close()
asyncio.run(main())
