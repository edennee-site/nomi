import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]; bad=[]
        for lang in ["ru","en","kk","uz"]:
            pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page()
            pg.on("pageerror",lambda e:errs.append(str(e)))
            await pg.goto(f"http://localhost:8765/?demo&lang={lang}"); await pg.wait_for_timeout(2200)
            await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
            await pg.evaluate("__porsiya.show('profile')"); await pg.wait_for_timeout(700)
            await pg.click("#d-redo"); await pg.wait_for_timeout(700)
            t=await pg.inner_text("#sh-title"); body=await pg.inner_text(".sheet")
            ob=await pg.evaluate("!!document.querySelector('#ob-next, .ob')")
            print(lang, "|", t, "|", body.replace("\n"," / ")[:160], "| анкета уже открыта:", ob)
            if ob: bad.append(lang+" сразу анкета")
            if lang=="ru": await pg.screenshot(path="/tmp/redo_ru.png")
            await pg.click("#rd-no"); await pg.wait_for_timeout(600)
            if await pg.evaluate("!!document.querySelector('#ob-next')"): bad.append(lang+" отмена открыла анкету")
            await pg.click("#d-redo"); await pg.wait_for_timeout(700); await pg.click("#rd-yes"); await pg.wait_for_timeout(1000)
            if not await pg.evaluate("!!document.querySelector('#ob-next')"): bad.append(lang+" начать не открыло анкету")
        print("BAD",bad,"ERRS",errs); await b.close()
asyncio.run(main())
