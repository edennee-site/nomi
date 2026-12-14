# «Описать словами» с базой без нейросети (2.1.429): python3 tfui.py
# Простое описание считается сразу без запроса на сервер; сложное уходит на /recognize; без пробы (NOMI_TF=false) всё как раньше.
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,has_touch=True)).new_page(); errs=[]; seen=[]; issues=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            if u.endswith("/recognize"):
                seen.append(json.loads(r.request.post_data)); await asyncio.sleep(0.5)
                await r.fulfill(status=200,content_type="application/json",body=json.dumps({"items":[{"name":"ИИ-блюдо","category":"dish","grams":300,"kcal":450,"protein":20,"fat":15,"carbs":50}]})); return
            if u.endswith("/me") or u.endswith("/sync") or u.endswith("/log"): await r.fulfill(status=200,content_type="application/json",body='{}'); return
            await r.continue_()
        await pg.route("**/*",h)
        async def run(lang, tf, text):
            await pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"+("&tf=1" if tf else "")); await pg.wait_for_timeout(1300)
            ev=pg.evaluate
            await ev("if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'")
            if not tf: await ev("window.NOMI_TF=false")
            await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(900)
            await pg.click("#h-txt"); await pg.wait_for_timeout(500)
            n0=len(seen)
            await pg.fill("#t-in",text); await pg.click("#p-re")
            t0=await ev("performance.now()")
            await pg.wait_for_selector(".res-item, .alert",timeout=8000)
            dt=await ev("performance.now()")-t0
            names=await ev("[...document.querySelectorAll('.res-item textarea')].map(x=>x.value)")
            sumk=await ev("document.querySelector('#r-sum') && document.querySelector('#r-sum').textContent")
            return names, len(seen)-n0, dt, sumk
        # 1: проба, простое описание: без сервера и сразу
        n,req,dt,k=await run("ru",1,"гречка 200 г, 2 яйца, кофе с молоком")
        print("ru простое", n, "запросов", req, "мс", round(dt), "итого", k)
        if n!=["Гречка варёная","Яйцо","Кофе с молоком"] or req!=0: issues.append("простое ru")
        if dt>700: issues.append("медленно %d"%dt)
        await pg.screenshot(path="/tmp/tfui_ru.png")
        # добавление записи
        await pg.click("#r-add"); await pg.wait_for_timeout(700)
        src=await pg.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();return S.days[k].slice(-3).map(e=>[e.n,e.src,e.g,e.k,e.ok])})()")
        print("записи", src)
        if [x[1] for x in src]!=["text"]*3 or src[0][2]!=200: issues.append("запись")
        # 2: проба, сложное: к нейросети
        n,req,dt,k=await run("ru",1,"гречка с котлетой")
        print("ru сложное", n, "запросов", req)
        if n!=["ИИ-блюдо"] or req!=1: issues.append("сложное ru")
        # 3: без пробы простое всё равно к нейросети
        n,req,dt,k=await run("ru",0,"банан")
        print("без пробы", n, "запросов", req)
        if n!=["ИИ-блюдо"] or req!=1: issues.append("без пробы")
        # 4: английский интерфейс
        n,req,dt,k=await run("en",1,"2 bananas and a glass of milk")
        print("en", n, "запросов", req, k)
        if n!=["Banana","Milk"] or req!=0: issues.append("en")
        await pg.screenshot(path="/tmp/tfui_en.png")
        # 5: узбекский
        n,req,dt,k=await run("uz",1,"guruch 200 gramm, ikki tuxum")
        print("uz", n, "запросов", req, k)
        if n!=["Qaynatilgan guruch","Tuxum"] or req!=0: issues.append("uz")
        # 6: обычный запуск без флагов (выпуск для всех): простое без сервера
        await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1300)
        await pg.evaluate("if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'")
        await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(900)
        await pg.click("#h-txt"); await pg.wait_for_timeout(500); n0=len(seen)
        await pg.fill("#t-in","творог 5% 200 г"); await pg.click("#p-re"); await pg.wait_for_selector(".res-item",timeout=8000)
        nm=await pg.evaluate("[...document.querySelectorAll('.res-item textarea')].map(x=>x.value)")
        print("для всех", nm, "запросов", len(seen)-n0)
        if nm!=["Творог 5%"] or len(seen)!=n0: issues.append("для всех")
        # Дробное количество не должно тихо превращаться в целую порцию.
        for text in ("½ банана", "яблоко -100 г"):
            n,req,dt,k=await run("ru",1,text)
            print("в запасной путь", text, n, "запросов", req)
            if n!=["ИИ-блюдо"] or req!=1: issues.append("неверное количество: "+text)
        n,req,dt,k=await run("ru",1,"молоко .5 л")
        g=await pg.evaluate("window.TFOOD.match('молоко .5 л', 'ru')?.items[0].grams")
        print("дробь без нуля", n, "запросов", req, "граммов", g)
        if n!=["Молоко"] or req!=0 or g!=500: issues.append("потеряна десятичная точка")
        if errs: issues.append("ошибки "+"; ".join(errs[:3]))
        print("ISSUES", issues or "none")
        await b.close()
asyncio.run(main())
