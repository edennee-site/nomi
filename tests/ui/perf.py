import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page()
        cdp=await ctx.new_cdp_session(pg); await cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
        await pg.route("**/*",lambda r: r.abort() if any(x in r.request.url for x in ["googleapis","gstatic","telegram.org"]) else r.continue_())
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(3000)
        t=await pg.evaluate("JSON.stringify(performance.getEntriesByType('paint').map(e=>[e.name,Math.round(e.startTime)]).concat([['dcl',Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd)]]))")
        lt=await pg.evaluate("new Promise(r=>{let s=0;new PerformanceObserver(l=>{l.getEntries().forEach(e=>s+=e.duration)}).observe({type:'longtask',buffered:true});setTimeout(()=>r(s),100)})")
        print(t, "longtasks ms:", lt); await b.close()
asyncio.run(main())
