import asyncio, sys
from playwright.async_api import async_playwright
BASE="http://localhost:8765/"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for theme in ["light","dark"]:
            ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=1,color_scheme=theme)
            pg=await ctx.new_page()
            errs=[]
            pg.on("console",lambda m: errs.append(m.type+": "+m.text) if m.type in("error","warning") else None)
            pg.on("pageerror",lambda e: errs.append("PAGEERR "+str(e)))
            await pg.route("**/*", lambda r: r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "telegram.org" in r.request.url) else r.continue_())
            # onboarding
            await pg.goto(BASE); await pg.wait_for_timeout(1800)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-ob0.png")
            await pg.click("[data-goal=gain]"); await pg.click("#ob-next"); await pg.wait_for_timeout(600)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-ob1.png")
            await pg.click("#ob-next"); await pg.wait_for_timeout(500)
            await pg.click("#ob-next"); await pg.wait_for_timeout(500)
            await pg.click("[data-act='2']"); await pg.click("#ob-next"); await pg.wait_for_timeout(1600)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-ob-res.png")
            await pg.click("#ob-done"); await pg.wait_for_timeout(1400)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-today-empty.png")
            # demo data
            await pg.goto(BASE+"?demo"); await pg.wait_for_timeout(2000)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-today.png", full_page=True)
            # add via search
            await pg.click("#nav-add"); await pg.wait_for_timeout(700)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-add-photo.png")
            await pg.click("#h-search"); await pg.wait_for_timeout(500)
            await pg.fill("#q","плов"); await pg.wait_for_timeout(400)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-search.png")
            await pg.click(".fitem"); await pg.wait_for_timeout(800)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-portion.png")
            await pg.click("#po-add"); await pg.wait_for_timeout(1200)
            # manual
            await pg.click("#nav-add"); await pg.wait_for_timeout(600)
            await pg.click("#h-man"); await pg.wait_for_timeout(400)
            await pg.fill("#m-n","Суп мамин"); await pg.fill("#m-k","250"); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-manual.png")
            await pg.click("#m-add"); await pg.wait_for_timeout(1000)
            # edit an item
            await pg.click(".item"); await pg.wait_for_timeout(700)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-edit.png")
            await pg.click("#pe-del"); await pg.wait_for_timeout(900)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-afterdel.png")
            # history
            await pg.click("#nav-history"); await pg.wait_for_timeout(1800)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-history.png", full_page=True)
            await pg.click("[data-seg=range] [data-v=month]"); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-history-month.png")
            await pg.click("#w-add"); await pg.wait_for_timeout(600)
            await pg.click("#ws-save"); await pg.wait_for_timeout(1200)
            # profile
            await pg.click("#nav-profile"); await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-profile.png", full_page=True)
            await pg.click("#pm-t"); await pg.wait_for_timeout(500)
            await pg.click("[data-ed=pact]"); await pg.wait_for_timeout(600)
            await pg.screenshot(path=f"/home/claude/ptest/{theme}-editact.png")
            await pg.click("#ep-save"); await pg.wait_for_timeout(600)
            print(theme, "ERRORS:", errs[:20])
            await ctx.close()
        await b.close()
asyncio.run(main())
