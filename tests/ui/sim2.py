import asyncio, sys
sys.argv=[sys.argv[0]]
exec(open('sim.py').read().split("async def run")[0])
SC2=dict(SC["lose_f"]); SC2["todayFood"]=True
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for theme in ["light","dark"]:
            ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,color_scheme=theme); pg=await ctx.new_page(); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            async def h(r):
                u=r.request.url
                if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
                if "googleapis" in u or "gstatic" in u: await r.abort(); return
                await r.continue_()
            await pg.route("**/*",h)
            await pg.clock.set_system_time(D.datetime.now().replace(hour=20,minute=0))
            await pg.goto(BASE); await pg.wait_for_timeout(1000)
            js={k:v for k,v in SC2.items() if k not in("skip","desc")}
            await pg.evaluate(f"(sc)=>{{sc.skip=null; ({GEN})(sc)}}",js)
            await pg.reload(); await pg.wait_for_timeout(1800)
            await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
            await pg.screenshot(path=f"s2-today-{theme}.png",full_page=True)
            for m in ["p","c","f"]:
                el=await pg.query_selector(f"#c-{m}")
                if not el: print("no macro el",m); continue
                await el.click(); await pg.wait_for_timeout(1000)
                await pg.screenshot(path=f"s2-{m}-{theme}.png")
                print(m, (await pg.inner_text("#sheet"))[:400].replace("\n"," | "))
                await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(700)
            print(theme,"ERR",errs); await ctx.close()
        await b.close()
asyncio.run(main())
