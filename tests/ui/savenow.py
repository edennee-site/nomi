# окно с полями: «Сохранить/Добавить» внизу закрывает сразу; крестик и окна без полей как раньше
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
        st="(()=>{const s=document.querySelector('#sheet');return {now:s.classList.contains('now'),open:s.classList.contains('open'),vis:getComputedStyle(s).visibility,tr:getComputedStyle(s).transform}})()"
        # 1. карточка записи: правка названия и «Сохранить»
        await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(800)
        pin=await ev("document.querySelector('#sheet').classList.contains('pin')")
        await ev("const i=document.querySelector('#sh-body input:not([type=range])'); if(i) i.focus()")
        await ev("[...document.querySelectorAll('#sh-foot button')].find(b=>/Сохранить/.test(b.textContent)).click()"); await pg.wait_for_timeout(30); a=await ev(st)
        R.append(("Сохранить: сразу", pin and a["now"] and a["vis"]=="hidden", pin, a))
        await pg.wait_for_timeout(700)
        # 2. снова открыть: обычный выезд
        await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(100); o=await ev(st)
        R.append(("открытие с анимацией", o["open"] and not o["now"] and o["tr"]!="none", o))
        await pg.wait_for_timeout(800)
        # 3. крестик: выезд вниз
        await ev("document.querySelector('#sh-close').click()"); await pg.wait_for_timeout(100); c=await ev(st)
        R.append(("крестик: анимация", not c["now"] and c["vis"]=="visible", c))
        await pg.wait_for_timeout(800)
        # 4. окно без полей с кнопкой внизу (пояснение «?»): как раньше
        await ev("document.querySelector('.qm').click()"); await pg.wait_for_timeout(800)
        await ev("document.querySelector('#sh-foot button').click()"); await pg.wait_for_timeout(60); q=await ev(st)
        R.append(("окно без полей: анимация", not q["now"] and q["vis"]=="visible", q))
        await pg.wait_for_timeout(800)
        # 5. «Ввести вручную» → «Добавить»
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700); await ev("document.querySelector('#h-man').click()"); await pg.wait_for_timeout(700)
        await pg.fill("#sh-body input:not([type=range]):not([type=checkbox])", "Тест"); 
        await ev("document.querySelectorAll('#sh-body input[inputmode]').forEach((i,n)=>{i.value=n?'5':'100'; i.dispatchEvent(new Event('input',{bubbles:true}))})")
        await ev("document.querySelector('#sh-foot .btn:not(.ghost), #sh-foot button').click()"); await pg.wait_for_timeout(30); m=await ev(st)
        R.append(("Добавить: сразу", m["now"] and m["vis"]=="hidden", m))
        TB="document.querySelector('#tabbar').classList.contains('hide')"
        await pg.wait_for_timeout(800)
        # 6. с клавиатурой: панель ждёт полную высоту
        await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(800)
        await pg.focus("#sh-body input:not([type=range])"); await pg.set_viewport_size({"width":390,"height":514}); await pg.wait_for_timeout(400)
        await ev("document.activeElement.blur()"); await ev("[...document.querySelectorAll('#sh-foot button')].find(b=>/Сохранить/.test(b.textContent)).click()")
        await pg.wait_for_timeout(300); t1=await ev(TB)
        await pg.set_viewport_size({"width":390,"height":700}); await pg.wait_for_timeout(250); tm=await ev(TB)
        await pg.set_viewport_size({"width":390,"height":844}); await pg.wait_for_timeout(250); t2=await ev(TB)
        R.append(("клавиатура: панель только при полной высоте", t1 and tm and not t2, t1, tm, t2))
        await pg.wait_for_timeout(600)
        # 7. фокус есть, высота не меняется: панель по запасному таймеру
        await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(800)
        await pg.focus("#sh-body input:not([type=range])")
        await ev("[...document.querySelectorAll('#sh-foot button')].find(b=>/Сохранить/.test(b.textContent)).click()")
        await pg.wait_for_timeout(100); t3=await ev(TB)
        R.append(("фокус, высота полная: панель сразу", not t3, t3))
        await pg.wait_for_timeout(600)
        # 7б. высота так и не вернулась: запасной таймер 1,5 с
        await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(800)
        await pg.focus("#sh-body input:not([type=range])"); await pg.set_viewport_size({"width":390,"height":514}); await pg.wait_for_timeout(300)
        await ev("[...document.querySelectorAll('#sh-foot button')].find(b=>/Сохранить/.test(b.textContent)).click()")
        await pg.wait_for_timeout(1000); t4=await ev(TB); await pg.wait_for_timeout(700); t4b=await ev(TB)
        R.append(("запасной таймер", t4 and not t4b, t4, t4b))
        await pg.set_viewport_size({"width":390,"height":844}); await pg.wait_for_timeout(500)
        # 8. без клавиатуры: панель сразу
        await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(800)
        await ev("[...document.querySelectorAll('#sh-foot button')].find(b=>/Сохранить/.test(b.textContent)).click()"); await pg.wait_for_timeout(30); t5=await ev(TB)
        R.append(("без клавиатуры: панель сразу", not t5, t5))
        # 9. пока ждём, открыли новое окно: панель не появляется поверх
        await pg.wait_for_timeout(600)
        await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(800)
        await pg.focus("#sh-body input:not([type=range])")
        await ev("[...document.querySelectorAll('#sh-foot button')].find(b=>/Сохранить/.test(b.textContent)).click()")
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(1200); t6=await ev(TB)
        R.append(("новое окно: панель скрыта", t6, t6))
        # 10. как на iPhone: высота уже полная, а видимая часть ещё старая и сдвинута; панель ждёт её
        await pg.wait_for_timeout(1500)
        await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();__porsiya.editEntry(S.days[k][0].id)})()"); await pg.wait_for_timeout(800)
        await ev("window.__vv=new EventTarget(); __vv.height=innerHeight; __vv.offsetTop=0; Object.defineProperty(window,'visualViewport',{value:__vv,configurable:true})")
        await pg.focus("#sh-body input:not([type=range])"); await pg.set_viewport_size({"width":390,"height":514}); await ev("__vv.height=514"); await pg.wait_for_timeout(300)
        await ev("document.activeElement.blur()"); await ev("[...document.querySelectorAll('#sh-foot button')].find(b=>/Сохранить/.test(b.textContent)).click()")
        await pg.set_viewport_size({"width":390,"height":844}); await ev("__vv.offsetTop=330; __vv.dispatchEvent(new Event('resize'))"); await pg.wait_for_timeout(300); v1=await ev(TB)
        await ev("__vv.height=844; __vv.offsetTop=0; __vv.dispatchEvent(new Event('resize'))"); await pg.wait_for_timeout(200); v2=await ev(TB)
        R.append(("iPhone: ждёт видимую часть", v1 and not v2, v1, v2))
        for r in R: print("OK " if r[1] else "FAIL", r[0], "" if r[1] else r[2:])
        print("ERRS", errs); await b.close()
asyncio.run(main())
