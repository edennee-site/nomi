import asyncio
from playwright.async_api import async_playwright
AV="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k="
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]; bad=[]
        pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
        await pg.goto("http://localhost:8765/?demo&lang=ru"); await pg.wait_for_timeout(2000)
        await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
        await pg.evaluate(f"__porsiya.state.profile.avatar='{AV}'; __porsiya.save(); __porsiya.show('profile')"); await pg.wait_for_timeout(700)
        await pg.click("#pr-name"); await pg.wait_for_timeout(700); await pg.click("#nm-ava"); await pg.wait_for_timeout(700)
        if await pg.evaluate("__porsiya.state.profile.avatar")!="": bad.append("не удалилось")
        print("тост:", await pg.inner_text("#toast") if await pg.query_selector("#toast") else "?")
        await pg.click("#t-undo"); await pg.wait_for_timeout(600)
        if await pg.evaluate("__porsiya.state.profile.avatar")!=AV: bad.append("не вернулось")
        imgs=await pg.evaluate("[...document.querySelectorAll('img')].filter(i=>i.src.startsWith('data:image/jpeg')).length"); print("img на экране:",imgs)
        # второе удаление без отмены
        await pg.click("#pr-name"); await pg.wait_for_timeout(700); await pg.click("#nm-ava"); await pg.wait_for_timeout(5500)
        if await pg.evaluate("__porsiya.state.profile.avatar")!="": bad.append("второе удаление")
        print("BAD",bad,"ERRS",errs); await b.close()
asyncio.run(main())
