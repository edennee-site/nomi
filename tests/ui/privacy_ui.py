# Конфиденциальность в профиле: окно внутри приложения на 4 языках, без ссылок наружу, без вылезаний
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for L,th in [("ru","light"),("en","dark"),("kk","light"),("uz","dark")]:
      pg=await b.new_page(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=th); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG.replace("colorScheme:'light'",f"colorScheme:'{th}'")) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url else r.continue_()))
      await pg.goto(f"http://localhost:8765/?demo&lang={L}"); await pg.wait_for_timeout(1500)
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
      await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(800)
      await pg.evaluate("NOMI_I18N.miss.clear()")
      el=await pg.query_selector("#pr-priv"); await el.scroll_into_view_if_needed(); await el.click(); await pg.wait_for_timeout(900)
      await pg.screenshot(path=f"/tmp/ps_{L}.png")
      links=await pg.evaluate("__tgcalls.filter(x=>x.startsWith('link'))")
      ov=await pg.evaluate("(()=>{const W=innerWidth;return [...document.querySelectorAll('#sheet.open *')].filter(e=>e.getBoundingClientRect().right>W+1).length})()")
      await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(600)
      print(L, "miss:", await pg.evaluate("[...NOMI_I18N.miss]"), "links:", links, "overflow:", ov, "closed:", not await pg.evaluate("document.querySelector('#sheet').classList.contains('open')"), errs)
      await pg.close()
    await b.close()
asyncio.run(main())
