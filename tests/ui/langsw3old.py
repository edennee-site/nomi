# смена языка в разных ситуациях: язык Telegram, новый пользователь, открытые окна, другие вкладки, ошибка при запуске
import asyncio, json, random
from playwright.async_api import async_playwright
BASE=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0].replace("initData:''","initData:'query_id=1&user=x&hash=abc'")
ME='{"premium":false,"owner":false,"until":0,"limit":5,"left":5,"stars":100,"free":5,"max":50,"ready":true}'
CHK="""()=>{const a=document.querySelector('.screen.active');const h=a&&a.querySelector('h1');const r=h?h.getBoundingClientRect():{top:-1,bottom:-1};return {inview:r.bottom>0&&r.top<innerHeight,sy:Math.round(scrollY),lang:document.documentElement.lang,boot:document.documentElement.classList.contains('boot'),id:a&&a.id,len:a?a.innerText.trim().length:0,vis:a?getComputedStyle(a).opacity:0,ru:/[А-Яа-яЁё]{3,}/.test(a?a.innerText:'')&&document.documentElement.lang!=='ru'&&document.documentElement.lang!=='kk'}}"""
async def run(b, lc, fresh, actions, tag):
  TG=BASE.replace("username:'edennee'","username:'edennee',language_code:'%s'"%lc)
  ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]; logs=[]
  pg.on("pageerror",lambda e: errs.append(str(e)[:120]))
  async def h(r):
    u=r.request.url
    if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
    if "workers.dev/log" in u: logs.append(r.request.post_data); await r.fulfill(status=200,body="ok",headers={"Access-Control-Allow-Origin":"*"}); return
    if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=ME); return
    if "google" in u: await r.abort(); return
    await r.continue_()
  await pg.route("**/*",h)
  if not fresh:
    await pg.goto("http://localhost:8766/?demo&lang=ru"); await pg.wait_for_timeout(1500)
    st=await pg.evaluate("localStorage.getItem('porsiya.demo')")
    await pg.evaluate("s=>{localStorage.clear();localStorage.setItem('porsiya.v1',s);sessionStorage.clear()}",st)
  else:
    await pg.goto("http://localhost:8766/?lang=ru"); await pg.evaluate("()=>{localStorage.clear();sessionStorage.clear()}")
  await pg.goto("http://localhost:8766/"); await pg.wait_for_timeout(2500)
  res=[("start",await pg.evaluate(CHK))]
  if fresh:
    # анкета на языке Telegram до конца
    await pg.click('[data-goal="lose"]'); await pg.wait_for_timeout(300)
    for _ in range(6):
      n=await pg.query_selector("#ob-next")
      if not n: break
      await n.click(); await pg.wait_for_timeout(700)
    d=await pg.query_selector("#ob-done")
    if d: await d.click(); await pg.wait_for_timeout(1500)
    res.append(("onboarded",await pg.evaluate(CHK)))
  for a in actions:
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    if a.startswith("tab:"): await pg.click(f".tab[data-tab={a[4:]}]"); await pg.wait_for_timeout(600); continue
    if a=="fab": await pg.click("#fab"); await pg.wait_for_timeout(600); continue
    if a=="crash":
      await pg.add_init_script("window.__crash=1")
      await pg.evaluate("localStorage.setItem('porsiya.v1', localStorage.getItem('porsiya.v1').replace('\"days\":{','\"days\":{\"bad\":5,'))")
      await pg.reload(); await pg.wait_for_timeout(3000); res.append(("crash",await pg.evaluate(CHK))); continue
    # смена языка через профиль (сначала закрываем открытые окна)
    for _ in range(3): await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(350)
    await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(600)
    await pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); await pg.wait_for_timeout(300)
    await pg.click("#pr-lang"); await pg.wait_for_timeout(500)
    await pg.click(f"#sh-body [data-lang={a}]"); await pg.wait_for_timeout(2600)
    res.append((a,await pg.evaluate(CHK)))
  bad=[(t,r) for t,r in res if (not r["inview"] and r["id"]!="s-profile") or r["boot"] or r["len"]<20 or float(r["vis"])<0.9 or r["ru"]]
  print(tag, "OK" if not bad and not errs else "PROBLEM", bad, errs[:3], ("logs:"+str(logs)[:300]) if logs else "")
  await ctx.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    await run(b,"ru",False,["en","kk","uz","ru"],"existing ru-telegram, cycle")
    await run(b,"kk",False,["tab:history","fab","en","tab:calendar","auto"],"existing kk-telegram, auto back")
    await run(b,"uz",True,["ru","uz"],"new user uz-telegram")
    await run(b,"en",True,["kk","en"],"new user en-telegram")
    await run(b,"de",True,["auto"],"new user de-telegram")
    await run(b,"ru",False,["en","crash"],"broken data after switch")
    await b.close()
asyncio.run(main())
