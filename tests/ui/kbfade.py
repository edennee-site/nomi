# закрытие окна при открытой клавиатуре: растворение на месте; без клавиатуры: выезд вниз; следующее открытие обычное
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,has_touch=True)).new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            if u.endswith("/me") or u.endswith("/sync") or u.endswith("/log"): await r.fulfill(status=200,content_type="application/json",body='{}'); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
        ev=pg.evaluate; R=[]
        st="(()=>{const s=document.querySelector('#sheet'),c=getComputedStyle(s);return {fade:s.classList.contains('fade'),open:s.classList.contains('open'),op:+c.opacity,tr:c.transform,vis:c.visibility,top:Math.round(s.getBoundingClientRect().top)}})()"
        async def openMan():
            await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
            await ev("document.querySelector('#h-man')&&document.querySelector('#h-man').click()"); await pg.wait_for_timeout(700)
        # 1: с клавиатурой (фокус в поле), закрываем крестиком
        await openMan(); top0=(await ev(st))["top"]
        inp=await ev("!!document.querySelector('#sh-body input[type=text],#sh-body input:not([type])')")
        await pg.focus("#sh-body input:not([type=range]):not([type=checkbox]):not([type=file])")
        await pg.set_viewport_size({"width":390,"height":514}); await pg.wait_for_timeout(500)
        # как на iPhone: поле теряет фокус в момент касания, потом нажатие
        await ev("document.activeElement.blur()"); await ev("document.querySelector('#sh-close').click()")
        TB="document.querySelector('#tabbar').classList.contains('hide')"
        a=await ev(st); await pg.wait_for_timeout(300); m=await ev(st); tb1=await ev(TB)
        await pg.set_viewport_size({"width":390,"height":844}); await pg.wait_for_timeout(250); z=await ev(st); tb2=await ev(TB)
        R.append(("kb: сразу скрыто, без движения", a["fade"] and a["op"]==0 and a["vis"]=="hidden" and m["tr"] in ("none","matrix(1, 0, 0, 1, 0, 0)"), a,m,z))
        R.append(("kb: панель ждёт полную высоту", tb1 and not tb2, tb1, tb2))
        await pg.wait_for_timeout(1000)
        # 2: следующее открытие обычное (выезд, видимо, без fade)
        await openMan(); o=await ev(st)
        R.append(("reopen ok", o["open"] and not o["fade"] and o["op"]==1 and o["vis"]=="visible", o))
        # 3: без клавиатуры — выезд вниз
        await pg.wait_for_timeout(1500)
        await ev("document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(120); n=await ev(st)
        R.append(("no kb: slide", not n["fade"] and n["op"]==1 and n["tr"]!="none", n))
        await pg.wait_for_timeout(800)
        # 4: фокус в поле и закрытие (Android: фокус остаётся)
        await openMan(); await pg.focus("#sh-body input:not([type=range]):not([type=checkbox]):not([type=file])")
        await ev("document.querySelector('#sh-close').click()"); k=await ev(st)
        await pg.wait_for_timeout(300); tb3=await ev("document.querySelector('#tabbar').classList.contains('hide')")
        await pg.wait_for_timeout(800); tb4=await ev("document.querySelector('#tabbar').classList.contains('hide')")
        R.append(("focused: fade, панель по запасному таймеру", k["fade"] and tb3 and not tb4, k, tb3, tb4))
        await pg.wait_for_timeout(800)
        # 5: открыть другое окно без полей после fade
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700); q=await ev(st)
        R.append(("open after fade", q["open"] and not q["fade"] and q["op"]==1, q))
        await pg.wait_for_timeout(600); await ev("document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(120); w=await ev(st)
        R.append(("slide after fade", not w["fade"] and w["op"]==1, w))
        for r in R: print("OK " if r[1] else "FAIL", r[0], "" if r[1] else r[2:])
        print("ERRS", errs); await b.close()
asyncio.run(main())
