import asyncio, datetime as D
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},has_touch=True)).new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        await pg.route("**/*",lambda r: r.abort() if any(x in r.request.url for x in ["googleapis","gstatic","telegram.org"]) else r.continue_())
        await pg.clock.set_system_time(D.datetime.now().replace(hour=15,minute=0))
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(1500)
        await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
        await pg.eval_on_selector(".item","e=>e.scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
        await pg.click(".item >> nth=0"); await pg.wait_for_timeout(900)
        await pg.screenshot(path="ed1.png")
        await pg.click("#pe-mb"); await pg.wait_for_timeout(500)
        await pg.fill("[data-pv=k]","400"); await pg.dispatch_event("[data-pv=k]","input")
        await pg.fill("[data-pv=p]","20"); await pg.dispatch_event("[data-pv=p]","input")
        await pg.fill("#pe-n","Овсянка на воде"); await pg.wait_for_timeout(300)
        await pg.screenshot(path="ed2.png")
        await pg.click('[data-step="g"] [data-d="1"]'); await pg.wait_for_timeout(300)
        print("after +10g:", await pg.input_value("[data-pv=k]"), await pg.input_value("[data-pv=p]"))
        await pg.click("#pe-save"); await pg.wait_for_timeout(800)
        print(await pg.evaluate("JSON.stringify(Object.values(__porsiya.state.days).flat().find(e=>e.n.includes('воде')))"), errs)
        await b.close()
asyncio.run(main())
