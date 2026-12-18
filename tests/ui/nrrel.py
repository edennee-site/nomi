# 2.1.643: карта аппетита и письмо от Nomi у всех: 4 языка × 2 темы × 2 ширины, без ошибок, без непереведённого, без вылезаний
import asyncio, sys, os
from playwright.async_api import async_playwright
LET = "Эдем, ты записывал еду все 7 дней, и серия уже 25 дней. В норме 5 дней, а неделю назад было 3. Видно, что получается всё лучше, продолжай в том же духе!"
CYR = __import__("re").compile("[А-Яа-яЁё]")
async def run(p, lang, theme, w, I, shot):
    b = await p.chromium.launch(); ctx = await b.new_context(viewport={"width": w, "height": 800}, device_scale_factor=2, color_scheme=theme, locale="ru-RU")
    pg = await ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.add_init_script("window.NOMI_LETTER=%r" % LET)
    await pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); await pg.wait_for_timeout(2500)
    if theme == "dark": await pg.evaluate("document.documentElement.dataset.theme='dark'")
    await pg.click("#t-ava"); await pg.wait_for_timeout(1300)
    tag = f"{lang}/{theme}/{w}"
    if await pg.locator(".nr-ap").count() != 1: I.append(tag + " нет карты")
    if await pg.locator(".nr-lt").count() != 1: I.append(tag + " нет письма")
    await pg.evaluate("document.querySelector('.nr-ap').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(1800)
    if "go" not in (await pg.evaluate("document.querySelector('.nr-ap').className")): I.append(tag + " анимация не запустилась")
    op = await pg.evaluate("getComputedStyle(document.querySelector('.nr-ap-c i:last-child')).opacity")
    if float(op) < 0.99: I.append(tag + " квадраты не проявились " + op)
    over = await pg.evaluate("""[...document.querySelectorAll('.nr-ap *, .nr-lt *')].filter(e=>{const r=e.getBoundingClientRect(), c=e.closest('.card').getBoundingClientRect(); return r.width && (r.right>c.right+0.5 || r.left<c.left-0.5)}).map(e=>e.className||e.tagName).slice(0,3)""")
    if over: I.append(tag + " вылезает " + str(over))
    if lang != "ru":
        txt = await pg.evaluate("[...document.querySelectorAll('.nr-ap, .nr-lt .card-t, .nr-lt .card-s, .nr-lt-sig, .nr-lt-more')].map(e=>e.innerText).join(' | ')")
        bad = [t for t in txt.split(" | ") if CYR.search(t) and lang != "kk"]
        if bad: I.append(tag + " не переведено: " + bad[0][:80])
        if lang == "kk" and ("Карта аппетита" in txt or "Читать" in txt or "С заботой" in txt): I.append(tag + " не переведено (kk)")
    await pg.evaluate("document.querySelector('.nr-lt').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(500)
    if await pg.locator(".nr-lt-more").is_visible(): await pg.click(".nr-lt-more"); await pg.wait_for_timeout(600)
    if not await pg.evaluate("document.querySelector('.nr-lt').classList.contains('open')"): I.append(tag + " письмо не раскрылось")
    if shot:
        await pg.evaluate("document.querySelector('.nr-ap').scrollIntoView({block:'start'})"); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f"/tmp/nrrel_{lang}_{theme}_{w}.png")
    if errs: I.append(tag + " ошибки " + errs[0][:100])
    await b.close()
async def main():
    I = []
    async with async_playwright() as p:
        for lang in ["ru", "en", "kk", "uz"]:
            for theme in ["light", "dark"]:
                for w in [360, 390]:
                    await run(p, lang, theme, w, I, w == 390)
    print("ISSUES", "; ".join(I) if I else "none")
asyncio.run(main())
