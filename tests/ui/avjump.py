import asyncio
from playwright.async_api import async_playwright
AV="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k="
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); bad=[]; errs=[]
        for H in [844,667]:
            pg=await (await b.new_context(viewport={"width":390,"height":H},device_scale_factor=2)).new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
            await pg.goto("http://localhost:8765/?demo&lang=ru"); await pg.wait_for_timeout(2000)
            await pg.evaluate(f"document.querySelectorAll('.celeb').forEach(e=>e.remove()); __porsiya.state.profile.avatar='{AV}'; __porsiya.save(); __porsiya.show('profile')"); await pg.wait_for_timeout(700)
            geo="(()=>{const r=document.querySelector('#sheet').getBoundingClientRect();return [Math.round(r.top),Math.round(r.height)]})()"
            await pg.click("#pr-name"); await pg.wait_for_timeout(900); g0=await pg.evaluate(geo)
            await pg.evaluate("document.activeElement && document.activeElement.blur()")
            # снимаем позицию окна по кадрам во время перехода
            await pg.evaluate("window.__tr=[]; (function f(t0){const r=document.querySelector('#sheet').getBoundingClientRect(); window.__tr.push([Math.round(r.top),Math.round(r.height)]); if(performance.now()-t0<900) requestAnimationFrame(()=>f(t0));})(performance.now())")
            await pg.click("#nm-ava"); await pg.wait_for_timeout(1000)
            tr1=await pg.evaluate("window.__tr"); g1=await pg.evaluate(geo)
            if H==844: await pg.screenshot(path="/tmp/avj_confirm.png")
            await pg.evaluate("window.__tr=[]; (function f(t0){const r=document.querySelector('#sheet').getBoundingClientRect(); window.__tr.push([Math.round(r.top),Math.round(r.height)]); if(performance.now()-t0<900) requestAnimationFrame(()=>f(t0));})(performance.now())")
            await pg.click("#av-no"); await pg.wait_for_timeout(1000)
            tr2=await pg.evaluate("window.__tr"); g2=await pg.evaluate(geo)
            tops=set(x[0] for x in tr1+tr2); hs=set(x[1] for x in tr1+tr2)
            print(H,"Имя",g0,"подтверждение",g1,"назад",g2,"разные top за переход:",sorted(tops),"высоты:",sorted(hs))
            if len(tops)>1 or len(hs)>1 or g0!=g1 or g0!=g2: bad.append(H)
            if not await pg.query_selector("#nm-in"): bad.append("нет окна Имя после отмены")
            if await pg.evaluate("__porsiya.state.profile.avatar")!=AV: bad.append("удалилось")
            # назад стрелкой
            await pg.click("#nm-ava"); await pg.wait_for_timeout(700); await pg.evaluate("document.querySelector('#sh-back') && document.querySelector('#sh-back').click()"); await pg.wait_for_timeout(700)
            if not await pg.query_selector("#nm-in"): bad.append("стрелка назад")
            await pg.click("#nm-ava"); await pg.wait_for_timeout(700); await pg.click("#av-yes"); await pg.wait_for_timeout(800)
            if await pg.evaluate("__porsiya.state.profile.avatar")!="": bad.append("не удалилось")
            await pg.close()
        print("BAD",bad,"ERRS",errs); await b.close()
asyncio.run(main())
