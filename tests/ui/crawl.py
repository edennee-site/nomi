import asyncio, sys, json, datetime as D
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
W=int(sys.argv[1]) if len(sys.argv)>1 else 390; TH=sys.argv[2] if len(sys.argv)>2 else "light"; LANG=sys.argv[3] if len(sys.argv)>3 else "ru"; DEMO=sys.argv[5] if len(sys.argv)>5 else ""; HH=int(sys.argv[4]) if len(sys.argv)>4 else 800
TG=TG.replace("colorScheme:'light'",f"colorScheme:'{TH}'")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":W,"height":HH},has_touch=True); pg=await ctx.new_page(); errs=[]; issues=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.clock.set_system_time(D.datetime.now().replace(hour=15))
        await pg.goto(f"http://localhost:8765/?demo={DEMO}&lang={LANG}"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove()); const S=__porsiya.state; S.profile.train.days=[0,2,4]; S.profile.train.n=3")
        back=lambda: pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()")
        isOpen=lambda: pg.evaluate("document.querySelector('#sheet').classList.contains('open')")
        bshown=lambda: pg.evaluate("Telegram.WebApp.BackButton.shown")
        async def overflow(where):
            r=await pg.evaluate("""(()=>{const W=innerWidth;const bad=[];document.querySelectorAll('.screen.active *, #sheet.open *').forEach(e=>{const b=e.getBoundingClientRect(); if(b.width>0&&b.right>W+1&&getComputedStyle(e).position!=='fixed'&&!e.closest('.chips.scroll,.week,.hs,.wdays,[style*=overflow]')) bad.push((e.className||e.tagName)+':'+Math.round(b.right))}); return [document.documentElement.scrollWidth>W, bad.slice(0,4)]})()""")
            if r[0] or r[1]: issues.append(f"overflow@{where}: {r}")
        for tab in ["today","history","calendar","profile"]:
            await pg.evaluate("document.querySelector('#sheet').classList.contains('open') && 0")
            await pg.click(f".tab[data-tab={tab}]"); await pg.wait_for_timeout(900)
            if tab!="today" and not await bshown(): issues.append(f"back hidden on {tab}")
            await overflow(tab)
            n=await pg.evaluate("""(()=>{document.querySelectorAll('[data-cr]').forEach(e=>e.removeAttribute('data-cr'));const els=[...document.querySelectorAll('.screen.active button, .screen.active [role=button]')].filter(e=>e.offsetParent&&!e.closest('.tabbar')&&!e.matches('#wk-today,.day,.cd,[data-seg] button,.trw-b,#d-reset,[data-del],.wk-month,.cm-p,.cm-n,#wr-ban')); els.forEach((e,i)=>e.setAttribute('data-cr',i)); return els.length})()""")
            for i in range(n):
                el=await pg.query_selector(f".screen.active [data-cr='{i}']")
                if not el: continue
                label=(await el.inner_text())[:30].replace("\n"," ") or await el.get_attribute("id") or await el.get_attribute("class")
                try:
                    await el.scroll_into_view_if_needed(timeout=2000); await el.click(timeout=2000)
                except Exception as e:
                    issues.append(f"{tab}: click fail {label}"); continue
                await pg.wait_for_timeout(700)
                if await isOpen():
                    t=(await pg.inner_text("#sh-title"))
                    if not await bshown(): issues.append(f"back hidden in sheet {t}")
                    await overflow(f"sheet {t}")
                    # inner sheet buttons one level
                    m=await pg.evaluate("""(()=>{const els=[...document.querySelectorAll('#sh-body button.prow, #sh-body .tr, #sh-body button.mrow')].filter(e=>e.offsetParent&&!e.matches('.danger')); els.forEach((e,i)=>e.setAttribute('data-cr2',i)); return els.length})()""")
                    for j in range(min(m,6)):
                        e2=await pg.query_selector(f"[data-cr2='{j}']")
                        if not e2: break
                        try: await e2.click(timeout=1500)
                        except Exception: continue
                        await pg.wait_for_timeout(600)
                        t2=await pg.inner_text("#sh-title") if await isOpen() else "-"
                        await overflow(f"sheet {t}>{t2}")
                        if await isOpen() and t2!=t:
                            await back(); await pg.wait_for_timeout(600)
                            t3=await pg.inner_text("#sh-title") if await isOpen() else "closed"
                            if t3 not in (t,"closed"): issues.append(f"back from {t2} went to {t3}")
                            if t3=="closed": break
                    for _ in range(3):
                        if await isOpen(): await back(); await pg.wait_for_timeout(600)
                    if await isOpen(): issues.append(f"sheet {t} not closed by back")
                    await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
                act=await pg.evaluate("document.querySelector('.screen.active').id")
                if act!=f"s-{tab}":
                    if act=="s-onboard": issues.append(f"{tab}: '{label}' opened onboarding"); await pg.evaluate("__porsiya.state.onboarded=true")
                    while await isOpen(): await back(); await pg.wait_for_timeout(500)
                    await pg.evaluate(f"__porsiya.show('{tab}',{{force:true}})"); await pg.wait_for_timeout(600)
                    await pg.evaluate("""(()=>{document.querySelectorAll('[data-cr]').forEach(e=>e.removeAttribute('data-cr'));const els=[...document.querySelectorAll('.screen.active button, .screen.active [role=button]')].filter(e=>e.offsetParent&&!e.closest('.tabbar')&&!e.matches('#wk-today,.day,.cd,[data-seg] button,.trw-b,#d-reset,[data-del],.wk-month,.cm-p,.cm-n,#wr-ban')); els.forEach((e,i)=>e.setAttribute('data-cr',i));})()""")
            if tab!="today":
                await back(); await pg.wait_for_timeout(600)
                if await pg.evaluate("document.querySelector('.screen.active').id")!="s-today": issues.append(f"back from {tab} not to today")
        print("MISS:",json.dumps(await pg.evaluate("[...NOMI_I18N.miss]"),ensure_ascii=False))
        print(W,TH,"ISSUES:",json.dumps(issues,ensure_ascii=False,indent=0)); print("ERR:",errs)
        await b.close()
asyncio.run(main())
