import asyncio, datetime as D
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":320,"height":700},device_scale_factor=2)).new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/*",lambda r: r.abort() if any(x in r.request.url for x in ["googleapis","gstatic","telegram.org"]) else r.continue_())
        await pg.clock.set_system_time(D.datetime.now().replace(hour=15))
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(1500)
        await pg.evaluate("""(()=>{document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove()); const S=__porsiya.state; const k=Object.keys(S.days).sort().pop();
          S.days[k].push({id:'x1',n:'Очень длинное название домашнего блюда с курицей, рисом и овощами по-узбекски',cat:'dish',g:650,k:2980,p:140,f:120,c:310,meal:'dinner',t:Date.now()});
          S.days[k].push({id:'x2',n:'Плов',cat:'dish',g:0,q:2.5,k:1650,p:50,f:80,c:180,meal:'snack',t:Date.now()});
          __porsiya.show('today',{force:true})})()""")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path="edge1.png", full_page=True)
        await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(1200); await pg.screenshot(path="edge2.png", full_page=True)
        print(errs); await b.close()
asyncio.run(main())
