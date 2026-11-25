# совет «Пора взвеситься»: 7+ дней без веса, текст, повтор через 7 дней, старая отметка «навсегда» снимается; ?weigh=1 открывает окно веса
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def page(b, url, lang="ru"):
    pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
        await r.continue_()
    await pg.route("**/*",h); await pg.goto(url); await pg.wait_for_timeout(1700); return pg, errs
PREP="""(d=>{const S=__porsiya.state;const t=new Date();t.setDate(t.getDate()-d);const lk=t.toISOString().slice(0,10);Object.keys(S.weights).forEach(k=>{if(k>lk)delete S.weights[k]});
 const L=__porsiya.coachList();const cd=S.settings.coach=S.settings.coach||{};L.forEach(m=>{if(m.key!=='weigh')cd[m.key]='2999-01-01'});S.settings.coachDay='';return L.map(m=>m.key)})"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); R=[]
        for lang in ["ru","en","kk","uz"]:
            pg,errs=await page(b,f"http://localhost:8765/?demo=1&lang={lang}")
            ev=pg.evaluate
            keys=await ev(PREP+"(9)")
            await ev("__porsiya.state.settings.coach.weigh='2126-01-01'") # старая отметка «навсегда»
            await ev("__porsiya.coachPop(true)"); await pg.wait_for_timeout(900)
            t=await ev("(document.querySelector('.coach')||{}).innerText||''")
            R.append((lang+" совет виден (старая отметка снята)", "weigh" in keys and len(t)>10, t.replace("\n"," / ")))
            if lang=="ru": R.append(("ru текст", "дней назад. Желательно утром натощак, так норма будет точнее." in t and "Последний вес записан" in t, t))
            cd=await ev("__porsiya.state.settings.coach.weigh")
            import datetime; exp=(datetime.date.today()+datetime.timedelta(days=7)).isoformat()
            R.append((lang+" повтор через 7 дней", cd==exp, cd))
            await ev("document.querySelector('#co-act').click()"); await pg.wait_for_timeout(1000)
            st=await ev("document.querySelector('#sh-title').textContent")
            R.append((lang+" кнопка открывает окно веса", await ev("document.querySelector('#sheet').classList.contains('open')"), st))
            if lang!="ru":
                miss=await ev("(window.NOMI_I18N.miss||[]).filter?NOMI_I18N.miss.filter(x=>/вес|натощак/.test(x)):[...(NOMI_I18N.miss||[])].filter(x=>/вес|натощак/.test(x))")
                R.append((lang+" перевод", not miss, miss))
            R.append((lang+" без ошибок", not errs, errs))
            await pg.close()
        # 6 дней → совета нет
        pg,errs=await page(b,"http://localhost:8765/?demo=1&lang=ru"); ev=pg.evaluate
        await ev(PREP+"(5)"); w=await ev("__porsiya.coachList().some(m=>m.key==='weigh')")
        R.append(("5 дней → нет совета", not w, w)); await pg.close()
        # ?weigh=1 в настоящем режиме открывает окно веса
        pg,errs=await page(b,"http://localhost:8765/?lang=ru")
        await pg.evaluate("localStorage.setItem('porsiya.v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('porsiya.demo')||'{}'),{})))")
        ok=await pg.evaluate("!!JSON.parse(localStorage.getItem('porsiya.v1')||'{}').onboarded")
        if not ok:
            await pg.close(); pg,errs=await page(b,"http://localhost:8765/?demo=1&lang=ru")
            dd=await pg.evaluate("JSON.stringify(__porsiya.state)"); await pg.close()
            pg,errs=await page(b,"http://localhost:8765/?lang=ru")
            await pg.evaluate("d=>localStorage.setItem('porsiya.v1',d)", dd)
        await pg.goto("http://localhost:8765/?lang=ru&weigh=1"); await pg.wait_for_timeout(2200)
        t=await pg.evaluate("document.querySelector('#sheet').classList.contains('open')?document.querySelector('#sh-title').textContent:''")
        R.append(("?weigh=1 → окно веса", t=="Вес сегодня", t, errs))
        await pg.goto("http://localhost:8765/?lang=ru"); await pg.wait_for_timeout(2000)
        t=await pg.evaluate("document.querySelector('#sheet').classList.contains('open')")
        R.append(("без ?weigh → окна нет", not t, t))
        for r in R: print("OK " if r[1] else "FAIL", r[0], "" if r[1] else r[2:])
        await b.close()
asyncio.run(main())
