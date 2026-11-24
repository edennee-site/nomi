import asyncio, sys
sys.argv=[sys.argv[0]]
exec(open('sim.py').read().split("async def run")[0])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True); pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.clock.set_system_time(D.datetime.now().replace(hour=12,minute=0))
        await pg.goto(BASE); await pg.wait_for_timeout(900)
        sc=dict(SC["lose_f"]); sc["days"]=20; js={k:v for k,v in sc.items() if k not in("skip","desc")}
        await pg.evaluate(f"(sc)=>{{sc.skip=(i)=>i===19; ({GEN})(sc); const S=__porsiya.state; S.game={{fz:1,frozen:[],fzAward:'',v:3,seen2:null}}; localStorage.setItem('porsiya.v1',JSON.stringify(S));}}",js)
        await pg.reload(); await pg.wait_for_timeout(1500)
        print("streak:", await pg.evaluate("JSON.stringify(__porsiya.streakInfo())"), "frozen:", await pg.evaluate("JSON.stringify(__porsiya.state.game.frozen)"))
        await pg.screenshot(path="sim4.png")
        await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
        await pg.click("#t-streak"); await pg.wait_for_timeout(900); await pg.screenshot(path="sim4b.png")
        print((await pg.inner_text("#sheet"))[:250].replace("\n"," | "), errs)
        await b.close()
asyncio.run(main())
