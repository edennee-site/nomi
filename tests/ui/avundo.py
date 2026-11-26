import asyncio
from playwright.async_api import async_playwright
AV="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k="
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]; bad=[]
        for lang in ["ru","en","kk","uz"]:
            pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2)).new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
            await pg.goto(f"http://localhost:8765/?demo&lang={lang}"); await pg.wait_for_timeout(2000)
            await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
            await pg.evaluate(f"__porsiya.state.profile.avatar='{AV}'; __porsiya.save(); __porsiya.show('profile')"); await pg.wait_for_timeout(700)
            await pg.click("#pr-name"); await pg.wait_for_timeout(700); await pg.click("#nm-ava"); await pg.wait_for_timeout(700)
            t=await pg.inner_text(".sheet"); print(lang, t.replace("\n"," / ")[:140])
            if lang=="ru": await pg.screenshot(path="/tmp/av_confirm.png")
            if await pg.evaluate("__porsiya.state.profile.avatar")!=AV: bad.append((lang,"удалилось до подтверждения"))
            await pg.click("#av-no"); await pg.wait_for_timeout(700)
            if not await pg.query_selector("#nm-in"): bad.append((lang,"Отмена не вернула окно Имя"))
            if await pg.evaluate("__porsiya.state.profile.avatar")!=AV: bad.append((lang,"Отмена удалила"))
            await pg.click("#nm-ava"); await pg.wait_for_timeout(700); await pg.click("#av-yes"); await pg.wait_for_timeout(900)
            if await pg.evaluate("__porsiya.state.profile.avatar")!="": bad.append((lang,"Удалить не удалило"))
            if await pg.evaluate("document.querySelector('.sheet.open, #sheet.open')"): bad.append((lang,"окно не закрылось"))
            # крестик в окне подтверждения: ничего не удаляет
            await pg.evaluate(f"__porsiya.state.profile.avatar='{AV}'; __porsiya.save()"); await pg.click("#pr-name"); await pg.wait_for_timeout(700); await pg.click("#nm-ava"); await pg.wait_for_timeout(700)
            await pg.evaluate("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(800)
            if await pg.evaluate("__porsiya.state.profile.avatar")!=AV: bad.append((lang,"закрытие удалило"))
            await pg.close()
        print("BAD",bad,"ERRS",errs); await b.close()
asyncio.run(main())
