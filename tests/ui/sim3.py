import asyncio, sys
sys.argv=[sys.argv[0]]
exec(open('sim.py').read().split("async def run")[0])
async def one(b, name, delta):
    sc=SC[name]
    ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        await r.continue_()
    await pg.route("**/*",h)
    await pg.clock.set_system_time(D.datetime.now().replace(hour=9,minute=0))
    await pg.goto(BASE); await pg.wait_for_timeout(900)
    js={k:v for k,v in sc.items() if k not in("skip","desc")}
    await pg.evaluate(f"(sc)=>{{sc.skip=null; ({GEN})(sc)}}",js)
    await pg.reload(); await pg.wait_for_timeout(1500)
    await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
    await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(900)
    await pg.click("#w-add"); await pg.wait_for_timeout(500)
    for _ in range(abs(int(delta*10))): await pg.click(f'[data-step="w"] [data-d="{1 if delta>0 else -1}"]')
    await pg.click("#ws-save"); await pg.wait_for_timeout(1000)
    print(name, delta, "->", (await pg.inner_text("#sheet"))[:300].replace("\n"," | "), errs)
    await pg.screenshot(path=f"sim3-{name}.png")
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        await one(b,"fresh",0.8); await one(b,"lose_f",-0.3); await one(b,"gain_m",0.4); await one(b,"reached",-0.2)
        await b.close()
asyncio.run(main())
