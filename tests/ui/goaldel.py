# сброс цели по весу только с подтверждением: «Удалить цель», анкета заново с другим режимом; отмена у «Пересчитать» и удаления набора
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); R=[]
        async def newpg(lang="ru"):
            pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            async def h(r):
                u=r.request.url
                if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
                if "workers.dev" in u or "googleapis" in u: await r.fulfill(status=200,body='{}'); return
                await r.continue_()
            await pg.route("**/*",h); await pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); await pg.wait_for_timeout(1500); return pg,errs
        W=lambda pg,ms=700: pg.wait_for_timeout(ms)
        pg,errs=await newpg(); ev=pg.evaluate
        pl0=await ev("JSON.stringify(__porsiya.state.plan)")
        # «Удалить цель»: подтверждение, отмена, удаление
        await ev("__porsiya.openGoal()"); await W(pg,900)
        await ev("document.querySelector('#pd-del').click()"); await W(pg)
        t=await ev("document.querySelector('#sh-title').textContent")
        R.append(("Удалить цель → окно", t=="Удалить цель?" and await ev("JSON.stringify(__porsiya.state.plan)")==pl0, t))
        await ev("document.querySelector('#pd-no').click()"); await W(pg)
        R.append(("Отмена → назад к цели, цель на месте", await ev("!!document.querySelector('#pd-del')") and await ev("JSON.stringify(__porsiya.state.plan)")==pl0))
        # «Пересчитать» с отменой
        await ev("document.querySelector('#pd-re').click()"); await W(pg)
        t=await ev("document.querySelector('#sh-title').textContent")
        R.append(("Пересчитать → окно, план не тронут", t in ("Пересчитать план?","Recalculate the plan?","Жоспарды қайта есептейміз бе?","Reja qayta hisoblansinmi?") and await ev("JSON.stringify(__porsiya.state.plan)")==pl0, t))
        await pg.screenshot(path=f"/tmp/n3/re_ru.png")
        await ev("document.querySelector('#pr-no').click()"); await W(pg)
        R.append(("Пересчитать → Отмена: назад, план тот же", await ev("!!document.querySelector('#pd-re')") and await ev("JSON.stringify(__porsiya.state.plan)")==pl0))
        await ev("document.querySelector('#pd-re').click()"); await W(pg); await ev("document.querySelector('#pr-yes').click()"); await W(pg,400)
        ch=await ev("__porsiya.state.plan.startDate"); R.append(("Пересчитать → старт сегодня", await ev("JSON.stringify(__porsiya.state.plan)")!=pl0, ch))
        await ev("document.querySelector('#t-undo').click()"); await W(pg,500)
        R.append(("Пересчитать → Отменить возвращает старт", await ev("JSON.stringify(__porsiya.state.plan)")==pl0, ch))
        await ev("document.querySelector('#pd-del').click()"); await W(pg); await ev("document.querySelector('#pd-yes').click()"); await W(pg)
        R.append(("Удалить → цели нет", await ev("!__porsiya.state.plan")))
        R.append(("ошибок нет 1", not errs, errs)); await pg.close()
        # анкета заново с другим режимом
        pg,errs=await newpg(); ev=pg.evaluate; typ=await ev("__porsiya.state.plan.type")
        async def runOb(goal):
            await ev("__porsiya.startOnboarding()"); await W(pg,800)
            await ev(f"document.querySelector('[data-goal={goal}]').click()"); await W(pg,300)
            for _ in range(8):
                if await ev("!!document.querySelector('#ob-done')"): break
                await ev("document.querySelector('#ob-next') && document.querySelector('#ob-next').click()"); await W(pg,1000)
            await W(pg,900)
        await runOb("keep")
        await ev("document.querySelector('#ob-done').click()"); await W(pg)
        t=await ev("document.querySelector('#sheet').classList.contains('open')?document.querySelector('#sh-title').textContent:''")
        R.append(("анкета с другим режимом → окно", t=="Сменить цель?", t))
        await ev("document.querySelector('#gs-no').click()"); await W(pg)
        R.append(("Отмена → цель на месте, анкета открыта", await ev("!!__porsiya.state.plan && !!document.querySelector('#ob-done')")))
        await ev("document.querySelector('#ob-done').click()"); await W(pg); await ev("document.querySelector('#gs-yes').click()"); await W(pg,1200)
        R.append(("Сменить → цель сброшена, режим keep", await ev("!__porsiya.state.plan && __porsiya.state.profile.goal==='keep'")))
        R.append(("ошибок нет 2", not errs, errs)); await pg.close()
        # анкета заново с тем же режимом: без окна
        pg,errs=await newpg(); ev=pg.evaluate; typ=await ev("__porsiya.state.plan.type")
        await runOb(typ); await ev("document.querySelector('#ob-done').click()"); await W(pg)
        R.append(("тот же режим → без окна, цель на месте", await ev("!!__porsiya.state.plan && !document.querySelector('#sheet').classList.contains('open')")))
        # удаление набора с отменой
        cid=await ev("(__porsiya.state.combos[0]||{}).id")
        if cid:
            n0=await ev("__porsiya.state.combos.length")
            await ev("__porsiya.openAdd()"); await W(pg,700); await ev(f"__porsiya.comboSheet('{cid}')"); await W(pg,700)
            await ev("document.querySelector('#cb-del').click()"); await W(pg,400)
            n1=await ev("__porsiya.state.combos.length"); await ev("document.querySelector('#t-undo').click()"); await W(pg,400)
            R.append(("набор: удалить и Отменить", n1==n0-1 and await ev("__porsiya.state.combos.length")==n0, n0, n1))
        R.append(("ошибок нет 3", not errs, errs)); await pg.close()
        for r in R: print("OK " if r[1] else "FAIL", r[0], "" if r[1] else r[2:])
        await b.close()
asyncio.run(main())
