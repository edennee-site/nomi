# Удаление смахиванием (2.1.275): смахнул — открылась корзина, запись на месте; удаление только нажатием на корзину; закрывается тапом/смахиванием вправо/касанием в другом месте
import asyncio, sys
from playwright.async_api import async_playwright
iss = []
def ck(c, m):
    print(("ok " if c else "BAD ") + m)
    if not c: iss.append(m)
SW = """async ([sel, dx]) => { const el = document.querySelector(sel); const r = el.getBoundingClientRect(); const x = r.left + r.width * 0.7, y = r.top + r.height / 2;
  const T = (cx) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: y });
  el.dispatchEvent(new TouchEvent("touchstart", { touches: [T(x)], bubbles: true, cancelable: true }));
  for (let i = 1; i <= 8; i++) { el.dispatchEvent(new TouchEvent("touchmove", { touches: [T(x + dx * i / 8)], bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 16)); }
  el.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [T(x + dx)], bubbles: true, cancelable: true })); }"""
async def m():
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, device_scale_factor=2); pg = await ctx.new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        async def h(r):
            if "telegram.org" in r.request.url or "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
            await r.continue_()
        import datetime; await pg.clock.install(time=datetime.datetime.now().replace(hour=15, minute=0)); await pg.clock.resume()  # демо пусто ночью
        await pg.route("**/*", h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
        await pg.add_style_tag(content='.coach,.coach-wrap{display:none!important}')
        n0 = await pg.evaluate("document.querySelectorAll('.item').length")
        first = await pg.evaluate("document.querySelector('.item').dataset.id")
        sel = f'.item[data-id="{first}"]'
        await pg.evaluate(f"document.querySelector('{sel}').scrollIntoView({{block:'center'}})"); await pg.wait_for_timeout(300)
        # 1. длинное смахивание не удаляет
        await pg.evaluate(SW, [sel, -300]); await pg.wait_for_timeout(700)
        ck(await pg.evaluate("document.querySelectorAll('.item').length") == n0, "длинное смахивание не удаляет")
        ck(await pg.evaluate(f"document.querySelector('{sel}').parentElement.classList.contains('open')"), "открылась корзина")
        await pg.screenshot(path="/tmp/swdel_open.png")
        # 2. тап по записи закрывает, окно записи не открывается
        await pg.evaluate(f"document.querySelector('{sel}').click()"); await pg.wait_for_timeout(500)
        ck(not await pg.evaluate(f"document.querySelector('{sel}').parentElement.classList.contains('open')"), "тап по записи закрыл")
        ck(not await pg.evaluate("document.querySelector('.sheet.show, .sheet.open')"), "окно записи не открылось")
        # 3. короткое смахивание — не открывается
        await pg.evaluate(SW, [sel, -25]); await pg.wait_for_timeout(500)
        ck(not await pg.evaluate(f"document.querySelector('{sel}').parentElement.classList.contains('open')"), "короткое не открывает")
        # 4. открыть и смахнуть вправо
        await pg.evaluate(SW, [sel, -120]); await pg.wait_for_timeout(500)
        await pg.evaluate(SW, [sel, 120]); await pg.wait_for_timeout(500)
        ck(not await pg.evaluate(f"document.querySelector('{sel}').parentElement.classList.contains('open')"), "смахивание вправо закрыло")
        # 5. открыть, коснуться другого места
        await pg.evaluate(SW, [sel, -120]); await pg.wait_for_timeout(500)
        await pg.evaluate("document.querySelector('.section-h').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}))"); await pg.wait_for_timeout(500)
        ck(not await pg.evaluate(f"document.querySelector('{sel}').parentElement.classList.contains('open')"), "касание в другом месте закрыло")
        # 6. две записи: открыть вторую — первая закрывается
        sel2 = await pg.evaluate("'.item[data-id=\"'+document.querySelectorAll('.item')[1].dataset.id+'\"]'")
        await pg.evaluate(SW, [sel, -120]); await pg.wait_for_timeout(400); await pg.evaluate(SW, [sel2, -120]); await pg.wait_for_timeout(500)
        ck(await pg.evaluate(f"document.querySelectorAll('.item-wrap.open').length") == 1, "открыта только одна")
        await pg.evaluate(SW, [sel2, 120]); await pg.wait_for_timeout(400)
        # 7. корзина удаляет, «Отменить» возвращает
        await pg.evaluate(SW, [sel, -120]); await pg.wait_for_timeout(500)
        box = await pg.evaluate(f"(()=>{{const r=document.querySelector('{sel}').parentElement.getBoundingClientRect();return [r.right-40, r.top+r.height/2]}})()")
        await pg.mouse.click(box[0], box[1]); await pg.wait_for_timeout(900)
        ck(await pg.evaluate(f"!document.querySelector('{sel}')"), "корзина удалила")
        ck(await pg.evaluate("document.querySelectorAll('.item').length") == n0 - 1, "удалена одна запись")
        await pg.evaluate("[...document.querySelectorAll('.toast button, .toast .undo, .toast [data-undo]')].forEach(b=>b.click())"); await pg.wait_for_timeout(700)
        ck(await pg.evaluate("document.querySelectorAll('.item').length") == n0, "«Отменить» вернула")
        # 8. обычный тап по записи открывает окно
        await pg.evaluate(f"document.querySelector('{sel}').click()"); await pg.wait_for_timeout(700)
        ck(await pg.evaluate("!!document.querySelector('#pe-del')"), "обычный тап открывает запись")
        ck(not errs, "без ошибок " + str(errs[:2]))
        await b.close()
    print("ISSUES", iss if iss else "none")
asyncio.run(m())
