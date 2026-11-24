import asyncio, json
from playwright.async_api import async_playwright
BASE="http://localhost:8765/"
FAKE={"candidates":[{"content":{"parts":[{"text":json.dumps({"items":[{"name":"Плов с бараниной","emoji":"🍛","grams":320,"kcal":680,"protein":20,"fat":34,"carbs":72},{"name":"Салат ачичук","emoji":"🥗","grams":150,"kcal":55,"protein":1.5,"fat":3,"carbs":6}]},ensure_ascii=False)}]}}]}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":375,"height":812},device_scale_factor=1)
        pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def handler(r):
            u=r.request.url
            if "generativelanguage" in u:
                await asyncio.sleep(2.5)
                await r.fulfill(status=200,content_type="application/json",body=json.dumps(FAKE)); return
            if "googleapis" in u or "gstatic" in u or "telegram.org" in u: await r.abort(); return
            await r.continue_()
        await pg.route("**/*", handler)
        await pg.goto(BASE+"?demo"); await pg.wait_for_timeout(1500)
        await pg.evaluate("()=>{const s=JSON.parse(localStorage.getItem('porsiya.v1'));s.settings.key='TEST';localStorage.setItem('porsiya.v1',JSON.stringify(s))}")
        await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.click("#nav-add"); await pg.wait_for_timeout(600)
        await pg.screenshot(path="p0.png")
        await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path="p1.png")
        await pg.wait_for_timeout(2600)
        await pg.screenshot(path="p2.png")
        await pg.click('[data-step="g0"] [data-d="1"]'); await pg.wait_for_timeout(300)
        await pg.click("#r-add"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path="p3.png")
        # week tap previous day
        days=await pg.query_selector_all(".week .day")
        await days[3].click(); await pg.wait_for_timeout(1200)
        await pg.screenshot(path="p4.png")
        # empty state day far back via history? test reset
        await pg.click("#nav-profile"); await pg.wait_for_timeout(900)
        await pg.click("#d-reset"); await pg.wait_for_timeout(500)
        await pg.screenshot(path="p5.png")
        await pg.click("#rs-yes"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path="p6.png")
        print("ERR",errs)
        await b.close()
asyncio.run(main())
