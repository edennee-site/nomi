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
        def ok(n,c,i=""): res.append((n,bool(c))); print(("OK  " if c else "FAIL")+" "+n+" "+str(i))
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(800)
        chip=await ev("document.querySelector('#sheet .mchip')?.id"); sel="#"+chip
        await pg.click(sel); await pg.wait_for_timeout(400)
        ok("список открылся, стрелка повёрнута", await ev("!!document.querySelector('.menu.on')") and await ev(f"document.querySelector('{sel}').classList.contains('open')"))
        await pg.click(sel); await pg.wait_for_timeout(500)
        ok("повторный тап закрыл", not await ev("!!document.querySelector('.menu')") and not await ev(f"document.querySelector('{sel}').classList.contains('open')"))
        await pg.click(sel); await pg.wait_for_timeout(400); await pg.click(sel); await pg.wait_for_timeout(500); await pg.click(sel); await pg.wait_for_timeout(400)
        ok("третий тап снова открыл", await ev("!!document.querySelector('.menu.on')"))
        await pg.click(".menu button[data-m=dinner]"); await pg.wait_for_timeout(500)
        ok("выбор работает", await ev(f"document.querySelector('{sel}').dataset.v")=="dinner" and not await ev("!!document.querySelector('.menu')"))
        await pg.click(sel); await pg.wait_for_timeout(400)
        await ev("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(500)
        ok("назад закрывает только список", not await ev("!!document.querySelector('.menu')") and await ev("document.querySelector('#sheet').classList.contains('open')"))
        await pg.click(sel); await pg.wait_for_timeout(400)
        await ev("document.querySelector('#sheet .x').click()"); await pg.wait_for_timeout(60)
        ok("список исчезает вместе с окном сразу", not await ev("!!document.querySelector('.menu')"))
        await pg.wait_for_timeout(600)
        # тап мимо закрывает
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(800); await pg.click(sel); await pg.wait_for_timeout(400)
        await pg.mouse.click(200,300); await pg.wait_for_timeout(500)
        ok("тап мимо закрывает", not await ev("!!document.querySelector('.menu')") and not await ev(f"document.querySelector('{sel}').classList.contains('open')"))
        # кнопка мягко появляется при клавиатуре
        await pg.click("#h-man"); await pg.wait_for_timeout(700); await pg.focus("#m-n")
        await pg.set_viewport_size({"width":390,"height":514}); await pg.wait_for_timeout(60)
        a=await ev("[document.querySelector('#sh-foot').classList.contains('kbin'), getComputedStyle(document.querySelector('#sh-foot')).opacity]")
        await pg.wait_for_timeout(500)
        b2=await ev("[document.querySelector('#sh-foot').classList.contains('kbin'), getComputedStyle(document.querySelector('#sh-foot')).opacity, Math.round(document.querySelector('#sh-foot').getBoundingClientRect().bottom), innerHeight]")
        ok("кнопка проявляется и встаёт на место", a[0] and float(a[1])<1 and not b2[0] and b2[1]=="1" and b2[2]<=b2[3], (a,b2))
        await ev("document.activeElement.blur()"); await pg.set_viewport_size({"width":390,"height":844}); await pg.wait_for_timeout(500)
        print("FAILS",[n for n,c in res if not c],"ERRS",errs)
        await b.close()
asyncio.run(main())

