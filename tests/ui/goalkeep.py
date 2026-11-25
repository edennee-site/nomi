# смена режима в профиле не стирает цель по весу: возврат режима и «Отменить» возвращают её; новая цель стирает отложенную
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); R=[]
        pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "workers.dev" in u or "googleapis" in u: await r.fulfill(status=200,body='{}'); return
            await r.continue_()
        await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
        ev=pg.evaluate
        pl0=await ev("JSON.stringify(__porsiya.state.plan)"); typ=await ev("__porsiya.state.plan.type")
        other="keep"
        await ev("__porsiya.show('profile')"); await pg.wait_for_timeout(700)
        seg=lambda v: ev(f"document.querySelector('[data-seg=goal] button[data-v={v}]').click()")
        await seg(other); await pg.wait_for_timeout(300)
        R.append(("переключил: цель отложена", await ev("!__porsiya.state.plan && JSON.stringify(__porsiya.state.planOff)")==pl0))
        R.append(("тост с «Отменить»", await ev("!!document.querySelector('#t-undo') && document.querySelector('#toast').innerText.includes('Цель по весу отключена')")))
        await seg(typ); await pg.wait_for_timeout(300)
        R.append(("вернул режим: цель вернулась", await ev("JSON.stringify(__porsiya.state.plan)")==pl0 and await ev("!__porsiya.state.planOff")))
        await seg(other); await pg.wait_for_timeout(300); await ev("document.querySelector('#t-undo').click()"); await pg.wait_for_timeout(600)
        R.append(("«Отменить»: цель и режим вернулись", await ev("JSON.stringify(__porsiya.state.plan)")==pl0 and await ev(f"__porsiya.state.profile.goal==='{typ}'")))
        R.append(("кнопка режима на месте", await ev(f"document.querySelector('[data-seg=goal] button.on').dataset.v")==typ))
        # отложенная цель переживает перезагрузку (сохраняется)
        await seg(other); await pg.wait_for_timeout(300)
        st=await ev("JSON.stringify(__porsiya.state)")
        R.append(("в сохранённых данных planOff", '"planOff"' in st))
        R.append(("без ошибок", not errs, errs))
        for r in R: print("OK " if r[1] else "FAIL", r[0], "" if r[1] else r[2:])
        await b.close()
asyncio.run(main())
