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
        def st(): return ev("(()=>{const q=s=>document.querySelector(s),r=s=>{const e=q(s);if(!e)return null;const b=e.getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom)]};return {vh:innerHeight,sheet:r('#sheet'),head:r('#sh-title'),field:r('#t-in')||r('#sh-body input:not([type=file]):not([type=range])'),btn:r('#p-re')}})()")
        bad=[]
        async def check(name, shot):
            await pg.focus("#t-in") if await ev("!!document.querySelector('#t-in')") else await pg.focus("#sh-body input:not([type=file]):not([type=range])")
            # Android: при клавиатуре окно Telegram становится ниже
            await pg.set_viewport_size({"width":390,"height":844-330}); await pg.wait_for_timeout(1300)
            a=await st(); await pg.screenshot(path=shot)
            ok = a["sheet"][0]>=0 and a["head"][0]>=0 and a["field"][1]<=a["vh"]
            print(f"{name:22} android {a} {'ok' if ok else 'ПЛОХО'}")
            if not ok: bad.append(name)
            await ev("document.activeElement.blur()"); await pg.set_viewport_size({"width":390,"height":844}); await pg.wait_for_timeout(900)
            a=await st(); print(f"{name:22} после закрытия {a}")
        await pg.click("#h-txt"); await pg.wait_for_timeout(900)
        await check("Описать словами","and_text.png")
        await pg.fill("#t-in","гречка 200 г"); await pg.click("#p-re"); await pg.wait_for_timeout(1600)
        await check("Описать (результат)","and_res.png")
        await pg.click(".sheet .bk"); await pg.wait_for_timeout(700)
        await pg.click("#h-man"); await pg.wait_for_timeout(900)
        await check("Ввести вручную","and_man.png")
        print("BAD",bad,"ERRS",errs)
        await b.close()
asyncio.run(main())

