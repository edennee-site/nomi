import asyncio
from playwright.async_api import async_playwright
BASE="http://localhost:8765/"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        for w,h in [(320,640),(375,812),(430,932)]:
            for theme in ["light","dark"]:
                ctx=await b.new_context(viewport={"width":w,"height":h},color_scheme=theme)
                pg=await ctx.new_page()
                pg.on("pageerror",lambda e: errs.append(str(e)))
                await pg.route("**/*", lambda r: r.abort() if any(x in r.request.url for x in ["googleapis","gstatic","telegram.org"]) else r.continue_())
                await pg.goto(BASE+"?demo"); await pg.wait_for_timeout(1500)
                ov=await pg.evaluate("()=>document.documentElement.scrollWidth>innerWidth")
                await pg.screenshot(path=f"w{w}-{theme}-today.png")
                await pg.click("#nav-history"); await pg.wait_for_timeout(1300)
                ov2=await pg.evaluate("()=>document.documentElement.scrollWidth>innerWidth")
                await pg.screenshot(path=f"w{w}-{theme}-hist.png")
                await pg.click("#nav-profile"); await pg.wait_for_timeout(1000)
                ov3=await pg.evaluate("()=>document.documentElement.scrollWidth>innerWidth")
                await pg.click("#nav-add"); await pg.wait_for_timeout(600)
                await pg.screenshot(path=f"w{w}-{theme}-add.png")
                print(w,theme,"overflow",ov,ov2,ov3)
                await ctx.close()
        print("errs",errs); await b.close()
asyncio.run(main())
