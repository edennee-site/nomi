# «На рабочий стол»: Telegram говорит added / unsupported / missed / молчит / нет проверки
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
I=[]; ok=lambda n,c,i="": (print("ok",n) if c else I.append(f"{n} {i}"))
async def case(b, st, plat='android', wait=2200):
  pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
  pg.on("pageerror",lambda e: errs.append(str(e)))
  extra=("window.__blur=1;" if st=="blur" else "")+("" if st=="none" else ("Telegram.WebApp.checkHomeScreenStatus=function(cb){window.__chk=1;%s};"%("" if st=="silent" else "setTimeout(()=>cb('%s'),100)"%st)))
  inject="Telegram.WebApp.platform='%s';Telegram.WebApp.version='8.0';Telegram.WebApp.isVersionAtLeast=()=>true;Telegram.WebApp.initData='x=1';Telegram.WebApp.addToHomeScreen=function(){window.__add=(window.__add||0)+1;if(window.__blur)setTimeout(()=>window.dispatchEvent(new Event(\'blur\')),200)};"%plat+extra
  async def h(r):
    if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG+";"+inject); return
    if "workers.dev" in r.request.url or "googleapis" in r.request.url: await r.fulfill(status=200,content_type="application/json",body="{}"); return
    await r.continue_()
  await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
  await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove());__porsiya.show('profile')"); await pg.wait_for_timeout(700)
  await pg.evaluate("document.querySelector('#pr-home').click()"); await pg.wait_for_timeout(wait)
  add=await pg.evaluate("window.__add||0"); sheet=await pg.evaluate("document.querySelector('#sh-title')?.textContent||''"); open_=await pg.evaluate("!!document.querySelector('.sheet.open, #sheet.open')")
  toast=await pg.evaluate("[...document.querySelectorAll('.toast')].map(t=>t.innerText).join('|')")
  return add, open_ and sheet, toast, errs
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    r=await case(b,"added"); ok("уже добавлен: сообщение, без повторного добавления", r[0]==0 and "уже есть" in r[2], r)
    r=await case(b,"missed"); ok("не добавлен: системное добавление", r[0]==1 and not r[1], r)
    r=await case(b,"unknown"); ok("неизвестно: системное добавление", r[0]==1 and not r[1], r)
    r=await case(b,"unsupported"); ok("не умеет: инструкция", r[0]==0 and r[1]=="На рабочий стол", r)
    r=await case(b,"silent"); ok("молчит: через 1,5 с инструкция", r[0]==0 and r[1]=="На рабочий стол", r)
    r=await case(b,"none"); ok("нет проверки: системное добавление", r[0]==1, r)
    r=await case(b,"silent","ios",400); ok("iPhone: вызывается добавление Telegram, инструкции пока нет", r[0]==1 and not r[1], r)
    r=await case(b,"silent","ios",2200); ok("iPhone: Telegram ничего не открыл → через 1,5 с инструкция", r[0]==1 and r[1]=="На рабочий стол", r)
    r=await case(b,"blur","ios",2200); ok("iPhone: Telegram открыл Safari (приложение ушло в фон) → инструкции нет", r[0]==1 and not r[1], r)
    await b.close()
  print("ISSUES", I or "none")
asyncio.run(m())
