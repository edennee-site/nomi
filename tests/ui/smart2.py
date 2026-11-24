import asyncio, sys, json, datetime as D
sys.argv=[sys.argv[0]]
exec(open('sim.py').read().split("async def run")[0])
CASES={
 "adapt_lose": dict(profile=dict(sex="m",age=30,height=178,goal="lose",train=dict(n=3,min=60,type="strength"),steps=6000), w0=84, w1=84, days=35, plan=dict(type="lose",target=78,pace=1), eat=1.0, noise=0.06, weighEvery=3),
 "adapt_gain_fast": dict(profile=dict(sex="m",age=24,height=180,goal="gain",train=dict(n=4,min=60,type="strength"),steps=5000), w0=66, w1=68.2, days=35, plan=dict(type="gain",target=74,pace=1), eat=1.0, noise=0.06, weighEvery=3),
 "underlog": dict(profile=dict(sex="f",age=28,height=165,goal="lose",train=dict(n=2,min=45,type="mixed"),steps=7000), w0=70, w1=70.1, days=35, plan=dict(type="lose",target=64,pace=1), eat=1.0, noise=0.06, weighEvery=3),
 "lose_fast": dict(profile=dict(sex="m",age=30,height=178,goal="lose",train=dict(n=3,min=60,type="strength"),steps=6000), w0=84, w1=80.5, days=35, plan=dict(type="lose",target=76,pace=1), eat=1.0, noise=0.06, weighEvery=3),
 "lose_slow": dict(profile=dict(sex="m",age=30,height=178,goal="lose",train=dict(n=3,min=60,type="strength"),steps=6000), w0=84, w1=83.2, days=35, plan=dict(type="lose",target=76,pace=2), eat=1.0, noise=0.06, weighEvery=3),
 "gain_flat": dict(profile=dict(sex="m",age=24,height=180,goal="gain",train=dict(n=4,min=60,type="strength"),steps=5000), w0=66, w1=66, days=35, plan=dict(type="gain",target=72,pace=1), eat=1.0, noise=0.06, weighEvery=3),
 "keep_up": dict(profile=dict(sex="f",age=30,height=168,goal="keep",train=dict(n=2,min=45,type="mixed"),steps=7000), w0=62, w1=63.4, days=35, plan=None, eat=1.0, noise=0.06, weighEvery=3),
 "keep_down": dict(profile=dict(sex="f",age=30,height=168,goal="keep",train=dict(n=2,min=45,type="mixed"),steps=7000), w0=62, w1=60.6, days=35, plan=None, eat=1.0, noise=0.06, weighEvery=3),
 "on_track": dict(profile=dict(sex="f",age=32,height=165,goal="lose",train=dict(n=2,min=45,type="mixed"),steps=7000), w0=78, w1=76.2, days=35, plan=dict(type="lose",target=68,pace=1), eat=1.0, noise=0.06, weighEvery=3),
 "few_weights": dict(profile=dict(sex="m",age=30,height=178,goal="lose",train=dict(n=0,min=0,type="strength"),steps=0), w0=90, w1=90, days=35, plan=dict(type="lose",target=82,pace=1), eat=1.0, noise=0.06, weighEvery=20),
}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for name,sc in CASES.items():
            ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,device_scale_factor=2); pg=await ctx.new_page(); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            async def h(r):
                u=r.request.url
                if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
                if "googleapis" in u or "gstatic" in u: await r.abort(); return
                await r.continue_()
            await pg.route("**/*",h)
            await pg.clock.set_system_time(D.datetime.now().replace(hour=14))
            await pg.goto(BASE); await pg.wait_for_timeout(900)
            js=dict(sc); skip="(i)=>i%5===2||i%5===4" if name=="underlog" else "null"
            await pg.evaluate(f"(sc)=>{{sc.skip={skip}; ({GEN})(sc)}}",js)
            await pg.reload(); await pg.wait_for_timeout(1600)
            await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
            info=await pg.evaluate("""(()=>{const P=__porsiya;const n=P.calcNorm();const pi=P.planInfo();return {norm:n.k,tdee:n.tdee,adapt:P.adaptInfo&&P.adaptInfo(),plateau:P.plateauInfo&&P.plateauInfo(),trend:P.weightTrend&&P.weightTrend()&&+P.weightTrend().perWeek.toFixed(2),diff:pi&&+pi.diff.toFixed(2),cur:pi&&pi.cur,tw:pi&&+pi.tw.toFixed(2)}})()""")
            smart=await pg.inner_text("#t-smart")
            print(f"\n## {name}", json.dumps(info,ensure_ascii=False)); print("  card:", smart.replace("\n"," | ")[:420])
            el=await pg.query_selector("#t-smart .card")
            if el: await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(300); await el.screenshot(path=f"smart-{name}.png")
            if name=="adapt_lose": pass
            if await pg.query_selector("#sm-ok"):
                k0=info["norm"]; await pg.click("#sm-ok"); await pg.wait_for_timeout(800)
                print("  applied:", k0, "->", await pg.evaluate("__porsiya.calcNorm().k"), "| toast:", await pg.inner_text("#toast"), "| card after:", (await pg.inner_text("#t-smart"))[:60])
                await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(900)
                print("  profile:", await pg.inner_text("#pr-tdee"))
                await pg.click("#pr-unadapt"); await pg.wait_for_timeout(600); print("  reset ->", await pg.evaluate("__porsiya.calcNorm().k"))
                await pg.click(".tab[data-tab=today]"); await pg.wait_for_timeout(800)
            await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(1500)
            wc=await pg.query_selector("#w-card"); await wc.scroll_into_view_if_needed(); await pg.wait_for_timeout(1800); await wc.screenshot(path=f"wcard-{name}.png")
            print("  weight meta:", (await pg.inner_text("#w-card .w-meta")).replace("\n"," | "), "| trend line:", await pg.query_selector(".wtrend") is not None)
            print("  ERR", errs); await ctx.close()
        await b.close()
asyncio.run(main())
