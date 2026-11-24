import sys, asyncio
from playwright.async_api import async_playwright
W=int(sys.argv[1]) if len(sys.argv)>1 else 390
THEME=sys.argv[2] if len(sys.argv)>2 else "light"
OUT="/home/claude/ptest/v2/"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":W,"height":844},device_scale_factor=1,color_scheme=THEME,has_touch=True)
        pg=await ctx.new_page()
        errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        pg.on("console",lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.route("**/*googleapis*",lambda r:r.abort()); await pg.route("**/*gstatic*",lambda r:r.abort()); await pg.route("**/*telegram.org*",lambda r:r.abort())
        import datetime as _d; await pg.clock.set_system_time(_d.datetime.now().replace(hour=15,minute=0))
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(1500)
        t=f"{W}_{THEME}_"
        async def shot(n,full=True): await pg.screenshot(path=OUT+t+n+".png",full_page=full)
        await shot("today")
        ov=await pg.evaluate("document.documentElement.scrollWidth>innerWidth"); print("overflow",ov)
        await pg.click("#c-cal"); await pg.wait_for_timeout(1200); await shot("caldet",False)
        await pg.evaluate("document.querySelector('#sh-body').scrollTop=9999"); await pg.wait_for_timeout(500); await shot("caldet2",False)
        await pg.click("#sh-close"); await pg.wait_for_timeout(500)
        await pg.click("#c-p"); await pg.wait_for_timeout(1000); await shot("prodet",False)
        await pg.click("#sh-close"); await pg.wait_for_timeout(500)
        await pg.click("#fab"); await pg.wait_for_timeout(800); await shot("add",False); await pg.click("#mp-btn"); await pg.wait_for_timeout(600); await shot("addmeal",False); await pg.click("#mp-btn"); await pg.wait_for_timeout(400)
        await pg.click("#h-man"); await pg.wait_for_timeout(600); await shot("search",False); await pg.click("#sh-back"); await pg.wait_for_timeout(600)
        await pg.click("#sh-body .fitem >> nth=0"); await pg.wait_for_timeout(800); await shot("portion",False)
        await pg.click("#po-add"); await pg.wait_for_timeout(900)
        await pg.click(".day >> nth=0"); await pg.wait_for_timeout(600); await shot("otherday",False)
        await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(1500); await shot("history")
        await pg.click("[data-seg=range] button[data-v=month]"); await pg.wait_for_timeout(1200); await shot("history30",False)
        await pg.click(".tab[data-tab=calendar]"); await pg.wait_for_timeout(1000); await shot("calendar")
        await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(1000); await shot("profile")
        await pg.click(".prow[data-ed=pt]"); await pg.wait_for_timeout(800); await shot("train",False)
        await pg.click("#sh-close"); await pg.wait_for_timeout(400)
        print("errors",errs)
        await b.close()
asyncio.run(main())
