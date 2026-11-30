import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True); pg=await ctx.new_page(); errs=[]; F=[]; mode={"story":500}
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            if u.endswith("/story"): await r.fulfill(status=mode["story"],content_type="application/json",body='{"error":"x"}' if mode["story"]!=200 else '{"url":"https://n/story/0123456789abcdef.jpg"}'); return
            if u.endswith("/log"): await r.fulfill(status=200,body="ok"); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.goto("http://localhost:8765/?demo=wrap&lang=ru"); await pg.wait_for_timeout(1500)
        ev=pg.evaluate
        cnt=lambda: ev("document.querySelectorAll('.wrap').length")
        # 1) много открытий/закрытий подряд
        await ev("document.querySelector('.wr-x').click()"); await pg.wait_for_timeout(700)
        for k in range(15):
            await ev("__porsiya.openWrap(__porsiya.lastWrap())"); await pg.wait_for_timeout(120)
            await ev("document.querySelector('.wrap .wr-x')?.click()"); await pg.wait_for_timeout(560)
        if await cnt(): F.append("wraps left after 15 cycles: "+str(await cnt()))
        # двойное открытие одновременно не должно дать два окна
        await ev("__porsiya.openWrap(__porsiya.lastWrap()); __porsiya.openWrap(__porsiya.lastWrap())"); await pg.wait_for_timeout(400)
        if await cnt()!=1: F.append("double open -> "+str(await cnt()))
        # 2) быстрые тапы вперёд-назад
        for k in range(40): await pg.mouse.click(350 if k%3 else 40, 420); await pg.wait_for_timeout(30)
        on=await ev("[...document.querySelectorAll('.wrap .wr-s')].filter(s=>s.classList.contains('on')).length")
        if on!=1: F.append("active slides after fast taps: "+str(on))
        # 3) пауза удержанием
        await ev("document.querySelector('.wrap').__x=1")
        await pg.mouse.click(40,420); await pg.mouse.click(40,420); await pg.mouse.click(40,420); await pg.mouse.click(40,420); await pg.mouse.click(40,420); await pg.mouse.click(40,420); await pg.mouse.click(40,420); await pg.mouse.click(40,420); await pg.mouse.click(40,420)
        idx0=await ev("[...document.querySelectorAll('.wrap .wr-s')].findIndex(s=>s.classList.contains('on'))")
        await pg.mouse.move(200,420); await pg.mouse.down(); await pg.wait_for_timeout(7500)
        idx1=await ev("[...document.querySelectorAll('.wrap .wr-s')].findIndex(s=>s.classList.contains('on'))"); paused=await ev("document.querySelector('.wrap').classList.contains('paused')")
        await pg.mouse.up(); await pg.wait_for_timeout(300)
        if idx0!=idx1 or not paused: F.append(f"hold pause failed {idx0}->{idx1} paused={paused}")
        # автопролистывание идёт после отпускания
        await pg.wait_for_timeout(7000)
        idx2=await ev("[...document.querySelectorAll('.wrap .wr-s')].findIndex(s=>s.classList.contains('on'))")
        if idx2<=idx1: F.append(f"no auto-advance after release {idx1}->{idx2}")
        # 4) свайп вниз закрывает
        await pg.mouse.move(200,300); await pg.mouse.down(); await pg.mouse.move(200,500,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(1300)
        if await cnt(): F.append("swipe down didn't close")
        # 5) кнопка Назад Telegram
        await ev("__porsiya.openWrap(__porsiya.lastWrap())"); await pg.wait_for_timeout(400)
        bb=await ev("typeof Telegram.WebApp.BackButton.__cb==='function' || !!window.__tgBack")
        await ev("(window.__tgBackCbs||[]).forEach(f=>f())")
        await pg.wait_for_timeout(600)
        # после закрытия: другие экраны работают (stageBusy сброшен)
        if await cnt(): await ev("document.querySelector('.wrap .wr-x').click()"); await pg.wait_for_timeout(600)
        busy=await ev("(()=>{try{__porsiya.coachPop(true);return 'ok'}catch(e){return String(e)}})()")
        # 6) «Поделиться»: сервер 500 -> тост, кнопка снова активна
        await ev("Telegram.WebApp.shareToStory=(u,o)=>{window.__st=(window.__st||0)+1}; Telegram.WebApp.isVersionAtLeast=()=>true; if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'")
        await ev("__porsiya.openWrap(__porsiya.lastWrap())"); await pg.wait_for_timeout(300)
        for k in range(9): await pg.mouse.click(350,420); await pg.wait_for_timeout(80)
        await pg.wait_for_timeout(1500)
        await pg.click("#wr-share"); await pg.click("#wr-share"); await pg.wait_for_timeout(2500)
        t=await ev("document.querySelector('.toast')?.textContent||''"); dis=await ev("document.querySelector('#wr-share').disabled"); lbl=await ev("document.querySelector('#wr-share').textContent")
        if "Не получилось" not in t or dis or "Поделиться" not in lbl: F.append(f"share fail handling: toast={t!r} disabled={dis} label={lbl!r}")
        # 7) сервер ок -> один вызов шеринга даже при двойном тапе
        mode["story"]=200; await pg.wait_for_timeout(3500)
        await ev("window.__st=0; const b=document.querySelector('#wr-share'); b.click(); b.click(); setTimeout(()=>b.click(),30)"); await pg.wait_for_timeout(2500)
        st=await ev("window.__st")
        if st!=1: F.append("shareToStory calls: "+str(st))
        await ev("document.querySelector('#wr-close2').click()"); await pg.wait_for_timeout(600)
        # 8) после закрытия анимация фона остановлена
        await ev("(()=>{window.__raf=0; const o=window.requestAnimationFrame.bind(window); window.requestAnimationFrame=function(f){window.__raf++; return o(f)}; return 0})()"); await pg.wait_for_timeout(1500)
        r=await ev("window.__raf")
        if r>30: F.append("rAF keeps running after close: "+str(r))
        print("FAILS", F, "ERRS", errs, "coach:", busy)
        await b.close()
asyncio.run(main())
