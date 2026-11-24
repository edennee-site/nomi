import asyncio
from playwright.async_api import async_playwright
BASE="http://localhost:8765/"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for theme in ["light","dark"]:
            ctx=await b.new_context(viewport={"width":390,"height":844},color_scheme=theme,has_touch=True)
            pg=await ctx.new_page(); errs=[]
            pg.on("pageerror",lambda e: errs.append(str(e)))
            pg.on("console",lambda m: errs.append(m.text) if m.type=="error" and "ERR_FAILED" not in m.text else None)
            await pg.route("**/*", lambda r: r.abort() if any(x in r.request.url for x in ["googleapis","gstatic","telegram.org"]) else r.continue_())
            import datetime as _d; await pg.clock.set_system_time(_d.datetime.now().replace(hour=14,minute=0))
            await pg.goto(BASE+"?demo"); await pg.wait_for_timeout(1800)
            await pg.screenshot(path=f"i-{theme}.png", full_page=True)
            # swipe first item
            box=await pg.eval_on_selector(".item","e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [r.x+r.width-20,r.y+r.height/2]}")
            await pg.wait_for_timeout(300)
            await pg.evaluate("""([x,y])=>{const el=document.elementFromPoint(x,y).closest('.item');
              const t=(type,cx)=>{const tp=new Touch({identifier:1,target:el,clientX:cx,clientY:y});el.dispatchEvent(new TouchEvent(type,{touches:type==='touchend'?[]:[tp],changedTouches:[tp],bubbles:true}));};
              t('touchstart',x); for(let i=1;i<=12;i++) t('touchmove',x-i*12); t('touchend',x-144);}""", box)
            await pg.wait_for_timeout(900)
            await pg.screenshot(path=f"sw-{theme}.png")
            # type grams in portion
            await pg.click("#fab"); await pg.wait_for_timeout(500)
            await pg.click("#sh-body .fitem >> nth=0"); await pg.wait_for_timeout(600)
            await pg.click('[data-step="g"] .val'); await pg.keyboard.press("Control+A"); await pg.keyboard.type("250"); await pg.keyboard.press("Enter"); await pg.wait_for_timeout(400)
            txt=await pg.inner_text("#po-add")
            print(theme,"btn:",txt)
            await pg.screenshot(path=f"ty-{theme}.png")
            print(theme,"errs",errs)
            await ctx.close()
        await b.close()
asyncio.run(main())
