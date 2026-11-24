import asyncio, sys, datetime as D
sys.argv=[sys.argv[0]]
exec(open('sim.py').read().split("async def run")[0])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.clock.set_system_time(D.datetime.now().replace(hour=14))
        await pg.goto(BASE); await pg.wait_for_timeout(900)
        sc=dict(SC["lose_f"]); sc["days"]=400; sc["w1"]=66; sc["plan"]=dict(type="lose",target=62,pace=1); js={k:v for k,v in sc.items() if k not in("skip","desc")}
        await pg.evaluate(f"(sc)=>{{sc.skip=(i)=>i%9===4; ({GEN})(sc)}}",js)
        size=await pg.evaluate("localStorage.getItem('porsiya.v1').length")
        cdp=await ctx.new_cdp_session(pg); await cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
        await pg.reload(); await pg.wait_for_timeout(3000)
        await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
        t=await pg.evaluate("(()=>{const P=__porsiya;let t0=performance.now();P.gameStats();const a=performance.now()-t0;t0=performance.now();P.achList();const b=performance.now()-t0;t0=performance.now();P.streakInfo();return [a,b,performance.now()-t0].map(Math.round)})()")
        print("storage chars", size, "gameStats/achList/streak ms (4x cpu):", t)
        for tab in ["history","calendar","profile","today"]:
            t0=await pg.evaluate("performance.now()"); await pg.click(f".tab[data-tab={tab}]"); await pg.wait_for_timeout(50)
            print(tab, "switch+50ms long tasks?")
        lt=await pg.evaluate("new Promise(r=>{let s=[];new PerformanceObserver(l=>{l.getEntries().forEach(e=>s.push(Math.round(e.duration)))}).observe({type:'longtask',buffered:true});setTimeout(()=>r(s),100)})")
        print("long tasks:", sorted(lt)[-8:], "ERR", errs)
        t0=await pg.evaluate("performance.now()"); await pg.click("#t-streak"); await pg.wait_for_timeout(1200)
        await b.close()
asyncio.run(main())
