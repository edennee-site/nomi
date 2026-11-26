import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]; bad=[]
        for lang in ["ru","en","kk","uz"]:
          for theme in (["light","dark"] if lang=="ru" else ["light"]):
            pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme)).new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
            await pg.goto(f"http://localhost:8765/?demo&lang={lang}"); await pg.wait_for_timeout(2000)
            await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
            await pg.evaluate("__porsiya.state.profile.manual.on=false; __porsiya.save(); __porsiya.show('profile')"); await pg.wait_for_timeout(800)
            st=lambda: pg.evaluate("[document.querySelector('[data-seg=goal]').classList.contains('off'), document.querySelector('#pr-gnote').hidden, getComputedStyle(document.querySelector('[data-seg=goal]')).pointerEvents]")
            s0=await st();
            if s0[0] or not s0[1]: bad.append((lang,"выкл: бледный",s0))
            await pg.click("#pm-t"); await pg.wait_for_timeout(500)
            s1=await st()
            if not s1[0] or s1[1] or s1[2]!="none": bad.append((lang,"вкл: не бледный",s1))
            g0=await pg.evaluate("__porsiya.state.profile.goal")
            await pg.evaluate("document.querySelector('[data-seg=goal] button:not(.on)').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
            await pg.click("[data-seg=goal] button:not(.on)", force=True); await pg.wait_for_timeout(500)
            if await pg.evaluate("__porsiya.state.profile.goal")!=g0 or not await pg.evaluate("__porsiya.state.profile.manual.on"): bad.append((lang,"нажатие сработало"))
            note=await pg.inner_text("#pr-gnote"); print(lang,theme,"|",note)
            await pg.evaluate("document.querySelector('#pr-gnote').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300)
            await pg.screenshot(path=f"/tmp/mso_{lang}_{theme}.png")
            # перезагрузка с включённой ручной: сразу бледный
            await pg.reload(); await pg.wait_for_timeout(2000); await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove()); __porsiya.show('profile')"); await pg.wait_for_timeout(700)
            s2=await st()
            if not s2[0] or s2[1]: bad.append((lang,"после перезапуска",s2))
            await pg.click("#pm-t"); await pg.wait_for_timeout(500); s3=await st()
            if s3[0] or not s3[1]: bad.append((lang,"выключили: остался бледный",s3))
            # режим снова переключается
            await pg.click("[data-seg=goal] button[data-v=keep]"); await pg.wait_for_timeout(600)
            if await pg.evaluate("document.querySelector('#sheet.open, .sheet.open')"): await pg.click("#gs-no"); await pg.wait_for_timeout(500)
        print("BAD",bad,"ERRS",errs); await b.close()
asyncio.run(main())
