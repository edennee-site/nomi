# новички «как настоящие»: анкета через интерфейс (язык × пол × цель), первая еда вручную, цель по весу, все вкладки, вес;
# ищем ошибки, NaN/undefined/Infinity, непереведённое (en/uz), мужской род у женщин (ru)
import asyncio, sys, re, itertools
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
LANGS=(sys.argv[1] if len(sys.argv)>1 else "ru,en,kk,uz").split(",")
BAD=re.compile(r"NaN|undefined|Infinity|\[object")
MASC=re.compile(r"\b(съел|записал|добавил|набрал|сбросил|начал|недоел|переел|потерял|взвесился)\b")
async def one(b, lang, sex, goal, R):
    name=f"{lang}/{sex}/{goal}"
    ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "workers.dev" in u or "googleapis" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
        await r.continue_()
    await pg.route("**/*",h)
    await pg.goto(f"http://localhost:8765/?lang={lang}"); await pg.evaluate("localStorage.clear();sessionStorage.clear()")
    await pg.goto(f"http://localhost:8765/?lang={lang}"); await pg.wait_for_timeout(1500)
    ev=pg.evaluate; W=lambda ms=500: pg.wait_for_timeout(ms)
    fails=[]
    def chk(c,msg):
        if not c: fails.append(msg)
    try:
        await ev(f"document.querySelector('[data-goal={goal}]').click()"); await W(300)
        for step in range(12):
            if await ev("!!document.querySelector('#ob-done')"): break
            if await ev("!!document.querySelector('#ob-name')"):
                await pg.fill("#ob-name","Тест")
                await ev(f"(()=>{{const b=document.querySelector('[data-seg=sex] button[data-v={sex}]');if(b&&!b.classList.contains('on'))b.click()}})()")
            await ev("document.querySelector('#ob-next') && document.querySelector('#ob-next').click()"); await W(1000)
        await W(900)
        txt=await ev("document.body.innerText"); chk(not BAD.search(txt),"результат анкеты: "+(BAD.search(txt).group(0) if BAD.search(txt) else ""))
        await ev("document.querySelector('#ob-done').click()"); await W(1500)
        chk(await ev("__porsiya.state.onboarded===true"),"не завершилась анкета")
        chk(await ev(f"__porsiya.state.profile.sex==='{sex}' && __porsiya.state.profile.goal==='{goal}'"),"пол/цель не сохранились")
        chk(await ev("__porsiya.state.settings.carry===true"),"у нового баланс недели должен быть включён")
        # первая еда вручную
        await ev("document.querySelector('#fab').click()"); await W(800)
        await ev("document.querySelector('#h-man').click()"); await W(800)
        await pg.fill("#m-n","Гречка"); await pg.fill("#m-k","250"); await pg.fill("#m-p","9"); await pg.fill("#m-f","3"); await pg.fill("#m-c","50")
        await ev("document.querySelector('#sh-foot .btn').click()"); await W(1500)
        n=await ev("Object.values(__porsiya.state.days).reduce((a,d)=>a+d.length,0)"); chk(n==1,f"записей {n}")
        # цель по весу для набора/похудения
        if goal!="keep":
            await ev("__porsiya.openGoal()"); await W(900)
            if await ev("!!document.querySelector('#pe-save')"): await ev("document.querySelector('#pe-save').click()"); await W(1200)
            chk(await ev(f"!!__porsiya.state.plan && __porsiya.state.plan.type==='{goal}'"),"цель по весу не создалась")
            await ev("document.querySelector('#sh-close') && document.querySelector('#sheet').classList.contains('open') && document.querySelector('#sh-close').click()"); await W(700)
        # вес
        await ev("__porsiya.weightSheet()"); await W(800)
        await ev("document.querySelector('#sh-foot .btn').click()"); await W(1000)
        # все вкладки
        for tab in ["history","calendar","profile","today"]:
            await ev(f"document.querySelector('.tab[data-tab={tab}]').click()"); await W(900)
            t=await ev("document.querySelector('.screen.active') ? document.querySelector('.screen.active').innerText : document.body.innerText")
            m=BAD.search(t); chk(not m, f"{tab}: {m.group(0) if m else ''}")
            if lang=="ru" and sex=="f":
                mm=MASC.search(t); chk(not mm, f"{tab}: мужской род у женщины «{mm.group(0) if mm else ''}»")
            if lang in ("en","uz"):
                cy=re.findall(r"[А-Яа-яЁё]{3,}", t); cy=[c for c in cy if c not in ("Тест","Гречка")]
                chk(not cy, f"{tab}: не переведено {cy[:5]}")
        chk(not errs, f"ошибки {errs[:2]}")
    except Exception as e:
        fails.append("исключение "+str(e)[:200])
    R.append((name, fails)); await ctx.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); R=[]
        combos=list(itertools.product(LANGS,["m","f"],["gain","lose","keep"]))
        sem=asyncio.Semaphore(4)
        async def run(c):
            async with sem: await one(b,*c,R)
        await asyncio.gather(*[run(c) for c in combos])
        bad=[r for r in R if r[1]]
        for r in sorted(R): print("OK " if not r[1] else "FAIL", r[0], "" if not r[1] else r[1])
        print("ISSUES", len(bad)); await b.close()
asyncio.run(main())
