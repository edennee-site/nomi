# Смена языка на лету: после переключения каждая вкладка должна выглядеть так же, как при запуске сразу на этом языке.
# Цепочка ru→kk→en→uz→ru, сравниваем текст экранов.
import asyncio, datetime as D, difflib, re
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
TABS=["today","history","calendar","profile"]
async def page(b):
  pg=await b.new_page(viewport={"width":390,"height":844}); errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)[:120]))
  await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
  await pg.clock.set_fixed_time(D.datetime(2026,11,25,15,0,0)); return pg, errs
async def texts(pg):
  out={}
  for t in TABS:
    await pg.evaluate(f"document.querySelector('.tab[data-tab={t}]').click()"); await pg.wait_for_timeout(700)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach,.toast').forEach(e=>e.remove())")
    out[t]=re.sub(r"[\d\u2060\u2009]+","#",await pg.evaluate("document.querySelector('.screen.active').innerText")) # демо-данные слегка случайны, сравниваем только текст
  await pg.evaluate("document.querySelector('.tab[data-tab=profile]').click()"); await pg.wait_for_timeout(500)
  return out
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); I=[]
    ref={}
    for L in ["kk","en","uz","ru"]:
      pg,e=await page(b); await pg.goto(f"http://localhost:8765/?demo&lang={L}"); await pg.wait_for_timeout(1500); ref[L]=await texts(pg); await pg.close()
    pg,errs=await page(b); await pg.goto("http://localhost:8765/?demo&lang=ru"); await pg.wait_for_timeout(1500)
    for L in ["kk","en","uz","ru"]:
      await pg.evaluate("document.querySelector('.tab[data-tab=profile]').click()"); await pg.wait_for_timeout(600)
      await pg.evaluate(f"(()=>{{NOMI_I18N.setLang('{L}');NOMI_I18N.relang('{L}')}})()"); await pg.wait_for_timeout(800)
      got=await texts(pg)
      for t in TABS:
        if got[t]!=ref[L][t]:
          d=[x for x in difflib.unified_diff(ref[L][t].splitlines(),got[t].splitlines(),lineterm="",n=0) if x[:1] in "+-" and x[:3] not in ("+++","---")]
          if d: I.append(f"{L}/{t}: {d[:6]}")
    print("errs",errs); print("ISSUES", I or "none")
    await b.close()
asyncio.run(main())
