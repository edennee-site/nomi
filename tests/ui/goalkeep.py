# смена режима в профиле при цели по весу: окно-предупреждение; «Отмена»/крестик ничего не меняют, «Сменить» сбрасывает цель
import asyncio, sys
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); R=[]
        for lang in ["ru","en","kk","uz"]:
            pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page(); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            async def h(r):
                u=r.request.url
                if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
                if "workers.dev" in u or "googleapis" in u: await r.fulfill(status=200,body='{}'); return
                await r.continue_()
            await pg.route("**/*",h); await pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); await pg.wait_for_timeout(1500)
            ev=pg.evaluate
            pl0=await ev("JSON.stringify(__porsiya.state.plan)"); typ=await ev("__porsiya.state.plan.type")
            await ev("document.documentElement.dataset.theme='dark'")
            await ev("__porsiya.show('profile')"); await pg.wait_for_timeout(700)
            seg=lambda v: ev(f"document.querySelector('[data-seg=goal] button[data-v={v}]').click()")
            on=lambda: ev("document.querySelector('[data-seg=goal] button.on').dataset.v")
            await seg("keep"); await pg.wait_for_timeout(700)
            t=await ev("document.querySelector('#sheet.open #sh-body')?document.querySelector('#sh-title').textContent+' | '+document.querySelector('#sh-body').innerText:''")
            if lang=="ru": await pg.screenshot(path="/tmp/goal_confirm.png")
            R.append((lang+" окно-предупреждение", bool(t), t.replace("\n"," ")))
            R.append((lang+" цель ещё на месте", await ev("JSON.stringify(__porsiya.state.plan)")==pl0))
            await ev("document.querySelector('#gs-no').click()"); await pg.wait_for_timeout(700)
            R.append((lang+" «Отмена»: цель и режим на месте", await ev("JSON.stringify(__porsiya.state.plan)")==pl0 and await on()==typ and await ev(f"__porsiya.state.profile.goal==='{typ}'"), await on()))
            await seg("lose" if typ=="gain" else "gain"); await pg.wait_for_timeout(700)
            await ev("document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(700)
            R.append((lang+" крестик: цель и режим на месте", await ev("JSON.stringify(__porsiya.state.plan)")==pl0 and await on()==typ, await on()))
            await seg("keep"); await pg.wait_for_timeout(700)
            await ev("document.querySelector('#gs-yes').click()"); await pg.wait_for_timeout(700)
            R.append((lang+" «Сменить»: цель сброшена, режим новый", await ev("!__porsiya.state.plan && __porsiya.state.profile.goal==='keep'") and await on()=="keep"))
            if lang=="ru": await pg.screenshot(path="/tmp/goal_after.png")
            await seg(typ); await pg.wait_for_timeout(500)
            R.append((lang+" без цели смена режима без окна", not await ev("document.querySelector('#sheet').classList.contains('open')") and await ev(f"__porsiya.state.profile.goal==='{typ}'")))
            if lang!="ru":
                miss=await ev("[...(NOMI_I18N.miss||[])].filter(x=>/цел|удал|Запис|Сменить/.test(x))")
                R.append((lang+" перевод", not miss, miss))
            R.append((lang+" без ошибок", not errs, errs))
            await pg.close()
        for r in R: print("OK " if r[1] else "FAIL", r[0], "" if r[1] else r[2:])
        await b.close()
asyncio.run(main())
