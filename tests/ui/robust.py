# Устойчивость: нет интернета, медленный и падающий сервер, Telegram 6.0 (без половины функций), открытие вне Telegram,
# пустой initData, испорченные данные на телефоне, ссылки startapp/wrap, «назад», сворачивание. Все ошибки должны уходить в /log.
import asyncio, json, sys
from playwright.async_api import async_playwright
TG8=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
# Telegram 6.0: нет CloudStorage, BackButton, HapticFeedback, disableVerticalSwipes, contentSafeAreaInset, shareToStory, openInvoice
TG6="""window.__tgcalls=[];window.Telegram={WebApp:{initData:'query_id=1&user=%7B%22id%22%3A5%7D&hash=x',initDataUnsafe:{user:{id:5,first_name:'Эдем',language_code:'ru'}},platform:'android',colorScheme:'dark',version:'6.0',
 isVersionAtLeast:v=>parseFloat(v)<=6.0,ready(){},expand(){},onEvent(){},setHeaderColor(){},setBackgroundColor(){},themeParams:{}}};"""
I=[]
async def run(b, name, url="?lang=ru", tg=TG8, api="ok", ls=None, delay=0, start=None, steps=True):
  ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]; logs=[]
  pg.on("pageerror",lambda e: errs.append(str(e)[:150]))
  async def h(r):
    u=r.request.url
    if "telegram.org" in u:
      if tg is None: await r.abort(); return
      body=tg if start is None else tg+f";Telegram.WebApp.initDataUnsafe.start_param={json.dumps(start)};"
      await r.fulfill(status=200,content_type="application/javascript",body=body); return
    if "googleapis" in u or "gstatic" in u: await r.abort(); return
    if "workers.dev" in u:
      if u.endswith("/log"): logs.append(r.request.post_data); await r.fulfill(status=200,body="{}"); return
      if delay: await asyncio.sleep(delay)
      if api=="down": await r.abort(); return
      if api=="500": await r.fulfill(status=500,content_type="text/plain",body="Internal Error"); return
      if api=="diary" and u.endswith("/diary"):
        d={"v":2,"onboarded":True,"profile":{"name":"С сервера","sex":"m","age":30,"height":180,"weight":80,"goal":"keep"},"days":{"2026-11-20":[{"id":"s1","n":"Серверная каша","k":300,"p":10,"f":5,"c":50,"g":200,"meal":"b","t":1}]},"weights":{},"my":[],"combos":[],"recent":[],"settings":{}}
        await r.fulfill(status=200,content_type="application/json",body=json.dumps({"rev":5,"data":d})); return
      if api=="html": await r.fulfill(status=200,content_type="text/html",body="<html>captcha</html>"); return
      await r.fulfill(status=200,content_type="application/json",body="{}"); return
    await r.continue_()
  await pg.route("**/*",h)
  if ls is not None: await pg.add_init_script(f"if(!sessionStorage.x){{sessionStorage.x=1;{ls}}}")
  await pg.goto("http://localhost:8765/"+url); await pg.wait_for_timeout(5000 if delay else 2500)
  state=await pg.evaluate("(()=>{const a=document.querySelector('.screen.active');return [a&&a.id, document.documentElement.classList.contains('boot'), document.body.innerText.length]})()")
  bad = not state[0] or state[1] or state[2]<50
  if steps and not bad:
    try:
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
      for t in ["history","calendar","profile","today"]:
        await pg.evaluate(f"(document.querySelector('.tab[data-tab={t}]')||{{click(){{}}}}).click()"); await pg.wait_for_timeout(300)
      await pg.evaluate("window.__porsiya&&__porsiya.openAdd&&__porsiya.openAdd()"); await pg.wait_for_timeout(500)
      await pg.evaluate("(window.Telegram&&Telegram.WebApp.BackButton&&Telegram.WebApp.BackButton._f)?Telegram.WebApp.BackButton._f():0"); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
      await pg.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(300)
      await pg.evaluate("Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(800)
    except Exception as e: errs.append("step "+str(e)[:100])
  ok = not bad and not errs
  print(name, "OK" if ok else "FAIL", state, errs[:3], "logs:", len(logs)); sys.stdout.flush()
  if not ok: I.append(name)
  await ctx.close(); return pg
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    await run(b,"обычный запуск")
    await run(b,"сервер недоступен", api="down")
    await run(b,"сервер 500", api="500")
    await run(b,"сервер отдаёт html", api="html")
    await run(b,"медленный сервер 12 с", delay=12)
    await run(b,"Telegram 6.0", tg=TG6)
    await run(b,"Telegram 6.0 демо", tg=TG6, url="?demo&lang=uz")
    await run(b,"вне Telegram (скрипт не загрузился)", tg=None)
    await run(b,"вне Telegram демо", tg=None, url="?demo")
    for nm,ls in [("мусор в дневнике","localStorage.setItem('porsiya.v1','{мусор')"),("null","localStorage.setItem('porsiya.v1','null')"),("массив","localStorage.setItem('porsiya.v1','[]')"),
                  ("число","localStorage.setItem('porsiya.v1','123')"),("строка","localStorage.setItem('porsiya.v1','\"abc\"')"),
                  ("days=строка","localStorage.setItem('porsiya.v1',JSON.stringify({onboarded:true,days:'x',weights:[1,2],my:{},combos:null,settings:5,profile:{manual:null,train:'x'}}))"),
                  ("мусор в srv и языке","localStorage.setItem('porsiya.v1.srv','{bad');localStorage.setItem('nomi-lang','zz');localStorage.setItem('porsiya.v1',JSON.stringify({onboarded:true}))")]:
      await run(b,"испорчено: "+nm, ls=ls)
    for sp in ["demo","demo_plus","demo_err","demo_limit","demo_gain","demo_pause","demo_over","demo_adapt","demo_plateau","demo_stage","demo_train","demo_behind","demo_wrap","wrap","мусор<script>","x"*300]:
      await run(b,"startapp="+sp[:20], start=sp, steps=False)
    await run(b,"?wrap=1 без данных", url="?wrap=1")
    await run(b,"?demo=неизвестно", url="?demo=zzz")
    # повреждённый дневник на телефоне при живой копии на сервере: должен вернуться серверный, а не анкета
    ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page()
    async def h2(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG8.replace("initData:''","initData:'user=%7B%22id%22%3A5%7D&hash=x'")); return
      if u.endswith("/diary"):
        d={"v":2,"onboarded":True,"profile":{"name":"С сервера","sex":"m","age":30,"height":180,"weight":80,"goal":"keep"},"days":{"2026-11-20":[{"id":"s1","n":"Серверная каша","k":300,"p":10,"f":5,"c":50,"g":200,"meal":"b","t":1}]},"weights":{},"my":[],"combos":[],"recent":[],"settings":{}}
        await r.fulfill(status=200,content_type="application/json",body=json.dumps({"rev":5,"data":d})); return
      if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{"diary":true}'); return
      if "google" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h2)
    await pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('porsiya.v1','{мусор');localStorage.setItem('porsiya.v1.srv',JSON.stringify({rev:5,dirty:false}))}")
    await pg.goto("http://localhost:8765/?lang=ru"); await pg.wait_for_timeout(4000)
    st=await pg.evaluate("[document.querySelector('.screen.active').id, (window.__porsiya&&__porsiya.state.profile.name)||'']")
    print("повреждённый дневник + сервер:", st)
    if st!=["s-today","С сервера"]: I.append("повреждённый дневник не восстановился с сервера")
    await ctx.close()
    print("FAILS", I or "none")
    await b.close()
asyncio.run(main())
