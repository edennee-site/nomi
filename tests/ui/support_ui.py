# Поддержка в профиле: подписи на 4 языках, «Отмена» закрывает, «Написать» сначала шлёт /support, потом открывает чат бота и закрывает приложение
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for L,th in [("ru","light"),("en","dark"),("kk","light"),("uz","dark")]:
      pg=await b.new_page(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=th); errs=[]; ev=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      body=TG.replace("colorScheme:'light'",f"colorScheme:'{th}'").replace("initData:''","initData:'user=%7B%22id%22%3A5%7D&hash=x'")+";Telegram.WebApp.openTelegramLink=u=>__tgcalls.push('tlink '+u);Telegram.WebApp.close=()=>__tgcalls.push('close');"
      async def h(r, *_ , ev=ev):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=body); return
        if u.endswith("/support"): ev.append(("support",json.loads(r.request.post_data)["lang"])); await asyncio.sleep(0.5); await r.fulfill(status=200,content_type="application/json",body='{"ok":true}'); return
        if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
        await r.continue_()
      await pg.route("**/*",h)
      await pg.goto(f"http://localhost:8765/?lang={L}"); await pg.wait_for_timeout(1500)
      await pg.evaluate("__porsiya.state.onboarded=true;__porsiya.save();location.reload()"); await pg.wait_for_timeout(2000)
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
      await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(700)
      await pg.evaluate("NOMI_I18N.miss.clear()")
      el=await pg.query_selector("#pr-sup"); await el.scroll_into_view_if_needed(); label=await el.inner_text(); await el.click(); await pg.wait_for_timeout(900)
      await pg.screenshot(path=f"/tmp/sup_{L}.png")
      await pg.click("#sp-no"); await pg.wait_for_timeout(600)
      closed=not await pg.evaluate("document.querySelector('#sheet').classList.contains('open')")
      await el.click(); await pg.wait_for_timeout(900); await pg.click("#sp-go"); await pg.wait_for_timeout(1500)
      calls=await pg.evaluate("__tgcalls.filter(x=>/tlink|close/.test(x))")
      print(L, label.replace("\n"," | "), "| отмена закрыла:", closed, "| /support:", ev, "| потом:", calls, "| miss:", await pg.evaluate("[...NOMI_I18N.miss]"), errs)
      await pg.close()
    await b.close()
asyncio.run(main())
