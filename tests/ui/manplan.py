import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]; bad=[]
        for lang in ["ru","en","kk","uz"]:
            pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
            await pg.goto(f"http://localhost:8765/?demo&lang={lang}"); await pg.wait_for_timeout(2000)
            await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
            plan0=await pg.evaluate("JSON.stringify(__porsiya.state.plan)")
            if plan0=="null": bad.append((lang,"в демо нет цели")); 
            g=lambda: pg.evaluate("document.querySelector('#t-goal').innerHTML.trim().length")
            if await g()==0: bad.append((lang,"цель не видна без ручной"))
            # включаем ручную в профиле
            await pg.evaluate("__porsiya.show('profile')"); await pg.wait_for_timeout(700)
            await pg.click("#pm-t"); await pg.wait_for_timeout(500)
            sub=await pg.inner_text("#pr-plan .pl span"); print(lang,"строка:",sub)
            await pg.evaluate("__porsiya.show('today')"); await pg.wait_for_timeout(800)
            if await g()!=0: bad.append((lang,"цель видна при ручной"))
            if await pg.evaluate("JSON.stringify(__porsiya.state.plan)")!=plan0: bad.append((lang,"цель изменилась"))
            txt=await pg.inner_text("#app") if await pg.query_selector("#app") else await pg.inner_text("body")
            for w in ["Этап","этап","Stage","stage","Поставь цель","Пора взвеситься","Опережаешь","Отстаёшь","Идёшь по плану"]:
                if w in txt: bad.append((lang,"на главной есть",w))
            if lang=="ru": await pg.screenshot(path="/tmp/mp_home.png")
            # нажатие на Цель по весу в профиле
            await pg.evaluate("__porsiya.show('profile')"); await pg.wait_for_timeout(700)
            await pg.evaluate("document.querySelector('#pr-plan').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
            await pg.click("#pr-plan"); await pg.wait_for_timeout(800)
            body=await pg.inner_text(".sheet"); print(lang,"окно:",body.replace("\n"," / ")[:200])
            if lang=="ru": await pg.screenshot(path="/tmp/mp_sheet.png")
            await pg.click("#mg-no"); await pg.wait_for_timeout(600)
            if not await pg.evaluate("__porsiya.state.profile.manual.on"): bad.append((lang,"отмена выключила ручную"))
            await pg.click("#pr-plan"); await pg.wait_for_timeout(800); await pg.click("#mg-yes"); await pg.wait_for_timeout(1200)
            if await pg.evaluate("__porsiya.state.profile.manual.on"): bad.append((lang,"продолжить не выключил"))
            t2=await pg.inner_text(".sheet"); 
            if "Отмена" in t2 and "Продолжить" in t2 and lang=="ru": bad.append((lang,"окно цели не открылось"))
            print(lang,"после:",t2.replace("\n"," / ")[:100])
            await pg.evaluate("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(800)
            sub2=await pg.inner_text("#pr-plan .pl span")
            if sub2==sub: bad.append((lang,"строка не обновилась",sub2))
            if await pg.evaluate("document.querySelector('[data-seg=goal]').classList.contains('off')"): bad.append((lang,"режим остался бледным"))
            await pg.evaluate("__porsiya.show('today')"); await pg.wait_for_timeout(800)
            if await g()==0: bad.append((lang,"цель не вернулась"))
        print("BAD",bad,"ERRS",errs); await b.close()
asyncio.run(main())
