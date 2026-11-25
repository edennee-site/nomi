# Обратный мост: ссылка в BotFather уже на новом адресе. Человек открывает новый адрес с пустым телефоном.
# H: дневник только на старом адресе → заглянули на старый, дневник ушёл на сервер, вернулись, всё на месте
# I: совсем новый человек → туда и обратно один раз, анкета, второй запуск без прыжка
# J: дневник уже на сервере → без прыжка   K: сервер молчит → без прыжка   L: на новом адресе уже есть дневник → без прыжка
import asyncio, json, sys
exec(open("sim100.py").read().split("async def main():")[0])
I=[]; ok=lambda n,c,i="": (print("ok",n) if c else I.append(f"{n} {i}"))
async def dev(b, uid, seed_old=None, down=False):
  d=Dev(uid,"A"); ctx=await b.new_context(viewport={"width":390,"height":844}); d.ctx=ctx
  init="window.NOMI_MOVE={from:'localhost',to:'%s'};window.NOMI_OLD='%s/';"%(NEW,OLD)
  if seed_old: init+="if(location.hostname==='localhost'&&!localStorage.getItem('seeded')){localStorage.setItem('porsiya.v1',%s);localStorage.setItem('seeded','1')}"%json.dumps(json.dumps(seed_old))
  await ctx.add_init_script(init)
  pg=await ctx.new_page(); d.pg=pg; nav=[]
  pg.on("pageerror",lambda e: d.errs.append(str(e)[:200]))
  pg.on("framenavigated",lambda f: f==pg.main_frame and nav.append(f.url.split("#")[0]))
  tg=tg_for(uid)
  async def h(r):
    u=r.request.url
    if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=tg); return
    if "googleapis" in u or "gstatic" in u: await r.abort(); return
    if "workers.dev" in u:
      if down: await r.abort(); return
      try: resp=await r.fetch(url=SRV+u.split("workers.dev",1)[1]); await r.fulfill(response=resp)
      except Exception: await r.abort()
      return
    await r.continue_()
  await pg.route("**/*",h)
  await pg.goto(NEW+"/?lang=ru#tgWebAppData=x&tgWebAppVersion=8.0"); await pg.wait_for_timeout(8000)
  return d, nav
cnt=lambda pg: pg.evaluate("Object.values(__porsiya.state.days).reduce((a,b)=>a+b.length,0)")
scr=lambda pg: pg.evaluate("document.querySelector('.screen.active')?.id||''")
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); await get_seed(b)
    n0=sum(len(v) for v in SEED["old"]["days"].values())
    d,nav=await dev(b,31001,SEED["old"])
    srv=[x for x in peek()["diary"] if x["uid"]==31001]
    ok("H: старый дневник: заглянули на старый адрес и вернулись", any("localhost" in u and "mvback=1" in u for u in nav) and "127.0.0.1" in d.pg.url, nav)
    ok("H: на новом адресе все записи и главный экран", await cnt(d.pg)==n0 and await scr(d.pg)=="s-today", (await cnt(d.pg), n0, await scr(d.pg)))
    ok("H: дневник на сервере", srv and srv[0]["rev"]>=1)
    ok("H: в адресе не осталось служебных пометок", "mv" not in d.pg.url.split("#")[0], d.pg.url[:80])
    nav.clear(); await d.pg.reload(); await d.pg.wait_for_timeout(4000)
    ok("H: повторный запуск без прыжка", not any("localhost" in u for u in nav), nav)
    ok("H: без ошибок", not d.errs, d.errs); await d.ctx.close()
    d,nav=await dev(b,31002,None)
    ok("I: новичок: один раз туда и обратно, анкета", sum("localhost" in u for u in nav)==1 and "127.0.0.1" in d.pg.url and await scr(d.pg)=="s-onboard", (nav, await scr(d.pg)))
    nav.clear(); await d.pg.reload(); await d.pg.wait_for_timeout(4000)
    ok("I: второй запуск без прыжка", not any("localhost" in u for u in nav), nav); await d.ctx.close()
    d,nav=await dev(b,31001,None)
    ok("J: дневник уже на сервере: без прыжка, записи загрузились", not any("localhost" in u for u in nav) and await cnt(d.pg)==n0, (nav, await cnt(d.pg))); await d.ctx.close()
    d,nav=await dev(b,31003,None,down=True)
    ok("K: сервер молчит: без прыжка, приложение открылось", not any("localhost" in u for u in nav) and await scr(d.pg)=="s-onboard", (nav, await scr(d.pg))); await d.ctx.close()
    d,nav=await dev(b,31004,None)
    await d.pg.evaluate("localStorage.setItem('porsiya.v1',%s);localStorage.removeItem('porsiya.v1.mvchk')"%json.dumps(json.dumps(SEED["fresh"]|{"onboarded":True})))
    nav.clear(); await d.pg.reload(); await d.pg.wait_for_timeout(5000)
    ok("L: дневник на новом адресе уже есть: без прыжка", not any("localhost" in u for u in nav) and await scr(d.pg)=="s-today", (nav, await scr(d.pg))); await d.ctx.close()
    await b.close()
  print("ISSUES", I or "none")
asyncio.run(m())
