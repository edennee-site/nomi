import asyncio, datetime as D, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},has_touch=True)).new_page(); errs=[]; R=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.clock.set_system_time(D.datetime.now().replace(hour=13))
        await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1500)
        await pg.click("[data-goal=lose]"); await pg.wait_for_timeout(300); await pg.click("#ob-next"); await pg.wait_for_timeout(900)
        for _ in range(3): await pg.click("#ob-next"); await pg.wait_for_timeout(400)
        await pg.click("#ob-done"); await pg.wait_for_timeout(1500); await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
        st=lambda js: pg.evaluate(js)
        cnt=lambda: st("Object.values(__porsiya.state.days).flat().length")
        # 1 manual with grams + save to my dishes
        await pg.click("#fab"); await pg.wait_for_timeout(600); await pg.click("#h-man"); await pg.wait_for_timeout(600)
        await pg.fill("#m-n","Сырники домашние"); await pg.fill("#m-g","180"); await pg.fill("#m-p","20"); await pg.fill("#m-f","12"); await pg.fill("#m-c","30"); await pg.dispatch_event("#m-c","input")
        R.append(("manual btn", await pg.inner_text("#m-add")))
        await pg.click("#m-add"); await pg.wait_for_timeout(900); await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
        R.append(("entries after manual", await cnt(), await st("JSON.stringify(__porsiya.state.my.map(m=>[m.n,m.g,Math.round(m.k)]))")))
        # 2 manual without grams (portion)
        await pg.click("#fab"); await pg.wait_for_timeout(600); await pg.click("#h-man"); await pg.wait_for_timeout(600)
        await pg.fill("#m-n","Протеиновый батончик"); await pg.fill("#m-k","210"); await pg.dispatch_event("#m-k","input"); await pg.click("#m-save"); await pg.click("#m-add"); await pg.wait_for_timeout(900)
        await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
        # 3 my dish one tap -> portion sheet with stepper x2
        await pg.click("#fab"); await pg.wait_for_timeout(600)
        items=await st("[...document.querySelectorAll('#sh-body .fitem')].map(e=>e.innerText.split('\\n')[0])"); R.append(("my dishes in add", items))
        await pg.click("#sh-body .fitem >> nth=0"); await pg.wait_for_timeout(700)
        R.append(("portion sheet", (await pg.inner_text("#sh-title")), await pg.inner_text("#sh-foot")))
        add_btn=await pg.query_selector("#po-add") or await pg.query_selector("#sh-foot .btn")
        await add_btn.click(); await pg.wait_for_timeout(900); await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
        R.append(("entries", await cnt(), await st("JSON.stringify(Object.values(__porsiya.state.days).flat().map(e=>[e.n,e.g,e.q,Math.round(e.k),e.meal]))")))
        # 4 delete entry with undo
        n0=await cnt()
        await pg.eval_on_selector(".item","e=>e.scrollIntoView({block:'center'})"); await pg.click(".item >> nth=0"); await pg.wait_for_timeout(700)
        await pg.click("#pe-del"); await pg.wait_for_timeout(600); R.append(("after delete", await cnt(), await pg.inner_text("#toast")))
        await pg.click("#t-undo"); await pg.wait_for_timeout(600); R.append(("after undo", await cnt(), n0))
        # 5 weight
        await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(900); await pg.click("#w-add"); await pg.wait_for_timeout(600)
        for _ in range(5): await pg.click('[data-step="w"] [data-d="-1"]')
        await pg.click("#ws-save"); await pg.wait_for_timeout(900)
        R.append(("weights", await st("JSON.stringify(__porsiya.state.weights)"), "sheet open:", await st("document.querySelector('#sheet').classList.contains('open')")))
        while await st("document.querySelector('#sheet').classList.contains('open')"): await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(500)
        # 6 plan create via today goal card
        await pg.click(".tab[data-tab=today]"); await pg.wait_for_timeout(900)
        await pg.click("#goal-open"); await pg.wait_for_timeout(800)
        R.append(("plan sheet", (await pg.inner_text("#sh-body"))[:160].replace("\n"," | ")))
        save=await pg.query_selector("#pe-save") or await pg.query_selector("#sh-foot .btn")
        await save.click(); await pg.wait_for_timeout(900); await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
        R.append(("plan", await st("JSON.stringify(__porsiya.state.plan)")))
        while await st("document.querySelector('#sheet').classList.contains('open')"): await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(500)
        R.append(("goal card", (await pg.inner_text("#t-goal"))[:160].replace("\n"," | ")))
        # 7 past day add
        await pg.click(".week .day >> nth=0"); await pg.wait_for_timeout(600)
        sel=await st("document.querySelector('.week .day.sel').dataset.k")
        await pg.click("#fab"); await pg.wait_for_timeout(600); await pg.click("#h-man"); await pg.wait_for_timeout(500)
        await pg.fill("#m-n","Гречка"); await pg.fill("#m-k","300"); await pg.dispatch_event("#m-k","input"); await pg.click("#m-add"); await pg.wait_for_timeout(900)
        R.append(("past day", sel, await st(f"JSON.stringify((__porsiya.state.days['{sel}']||[]).map(e=>[e.n,e.meal]))")))
        for r in R: print(*r)
        print("ERR", errs); await b.close()
asyncio.run(main())
