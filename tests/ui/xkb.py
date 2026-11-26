# крестик / тап мимо окна при открытой клавиатуре: окно исчезает сразу, как после «Сохранить»; без клавиатуры с анимацией
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},has_touch=True)).new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if u.endswith("/me") or u.endswith("/sync") or u.endswith("/log"): await r.fulfill(status=200,content_type="application/json",body='{}'); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
        ev=pg.evaluate; R=[]
        st="(()=>{const s=document.querySelector('#sheet');return {now:s.classList.contains('now'),vis:getComputedStyle(s).visibility}})()"
        ent="(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"
        async def case(name, focus, shrink, target, expect_now):
            await ev(ent); await pg.wait_for_timeout(800)
            if focus: await ev("document.querySelector('#sh-body input:not([type=range])').focus()")
            if shrink: await pg.set_viewport_size({"width":390,"height":480}); await pg.wait_for_timeout(200)
            if target=="x": await pg.click("#sh-close")
            else: await pg.mouse.click(195, 20)
            await pg.wait_for_timeout(40); a=await ev(st)
            ok = (a["now"] and a["vis"]=="hidden") if expect_now else (not a["now"] and a["vis"]=="visible")
            R.append((name, ok, a))
            if shrink: await pg.set_viewport_size({"width":390,"height":844})
            await pg.wait_for_timeout(1700)
            tb=await ev("!document.querySelector('#tabbar').classList.contains('hide')")
            R.append((name+": панель вкладок вернулась", tb, None))
        await case("крестик, поле в фокусе", True, False, "x", True)
        await case("крестик, экран сжат клавиатурой", False, True, "x", True)
        await case("крестик, без клавиатуры", False, False, "x", False)
        await case("тап мимо окна, поле в фокусе", True, False, "scrim", True)
        await case("тап мимо окна, без клавиатуры", False, False, "scrim", False)
        # окно без полей (пояснение «?») с фокусом нигде: обычная анимация
        await ev("document.querySelector('.qm').click()"); await pg.wait_for_timeout(800); await pg.click("#sh-close"); await pg.wait_for_timeout(40); q=await ev(st)
        R.append(("окно без полей: анимация", not q["now"] and q["vis"]=="visible", q)); await pg.wait_for_timeout(800)
        # после мгновенного закрытия следующее открытие с обычной анимацией
        await ev(ent); await pg.wait_for_timeout(80); o=await ev("(()=>{const s=document.querySelector('#sheet');return {now:s.classList.contains('now'),tr:getComputedStyle(s).transform}})()")
        R.append(("следующее открытие с анимацией", not o["now"] and o["tr"]!="none", o))
        for r in R: print("OK " if r[1] else "BAD", r[0], r[2] if not r[1] else "")
        print("FAILS", [r[0] for r in R if not r[1]], "ERRS", errs); await b.close()
asyncio.run(main())
