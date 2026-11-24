import asyncio, datetime as D
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,record_video_dir="vid",record_video_size={"width":390,"height":844}); pg=await ctx.new_page()
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.clock.set_system_time(D.datetime.now().replace(hour=15))
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
        for t in ["history","calendar","profile","today"]: await pg.click(f".tab[data-tab={t}]"); await pg.wait_for_timeout(900)
        await pg.click("#c-cal"); await pg.wait_for_timeout(900); await pg.click("#sh-close"); await pg.wait_for_timeout(700)
        await pg.click("#t-streak"); await pg.wait_for_timeout(900); await pg.click("#sh-close"); await pg.wait_for_timeout(700)
        await pg.click("#fab"); await pg.wait_for_timeout(900); await pg.click("#sh-close"); await pg.wait_for_timeout(700)
        await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(800)
        await pg.click("[data-seg=theme] [data-v=dark]"); await pg.wait_for_timeout(1200)
        await pg.click("[data-ed=pa]"); await pg.wait_for_timeout(800); await pg.click("#sh-close"); await pg.wait_for_timeout(700)
        await pg.click(".tab[data-tab=today]"); await pg.wait_for_timeout(1000)
        await ctx.close(); await b.close()
asyncio.run(main())
