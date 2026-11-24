import asyncio, sys
sys.argv=[sys.argv[0]]
exec(open('sim.py').read().split("async def run")[0])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for theme in ["light","dark"]:
            ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True); pg=await ctx.new_page()
            async def h(r):
                u=r.request.url
                if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG.replace("colorScheme:'light'",f"colorScheme:'{theme}'")); return
                if "googleapis" in u or "gstatic" in u: await r.abort(); return
                await r.continue_()
            await pg.route("**/*",h)
            await pg.clock.set_system_time(D.datetime.now().replace(hour=21,minute=0))
            await pg.goto(BASE); await pg.wait_for_timeout(900)
            sc=dict(SC["gain_m"]); sc["todayFood"]=True; js={k:v for k,v in sc.items() if k not in("skip","desc")}
            await pg.evaluate(f"(sc)=>{{sc.skip=null; ({GEN})(sc)}}",js)
            await pg.reload(); await pg.wait_for_timeout(1500)
            await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
            await pg.click("#t-streak"); await pg.wait_for_timeout(1000)
            for i in range(4):
                await pg.screenshot(path=f"rw-{theme}-{i}.png")
                await pg.evaluate("document.querySelector('#sh-body').scrollBy(0,650)"); await pg.wait_for_timeout(500)
            await ctx.close()
        await b.close()
asyncio.run(main())
