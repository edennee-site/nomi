# Переезд на новый адрес: старый адрес сначала сохраняет дневник на сервер, потом переводит; тема и язык переезжают;
# при сбое сервера остаёмся; без настройки переводим сразу; на новом адресе язык и тема берутся из дневника; без MOVE ничего не происходит
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0].replace("initData:''","initData:'user=%7B%22id%22%3A5%7D&hash=x'")
OLD="http://localhost:8765"; NEW="http://127.0.0.1:8765"
INIT="if(sessionStorage.getItem('mv')==='1') window.NOMI_MOVE={from:'localhost',to:'%s'};"%NEW
I=[]; ok=lambda n,c,i="": (print("ok",n) if c else I.append(f"{n} {i}"))
async def scen(b, name, seed, srv_mode="ok", srv_init=None, move=True, srv_after=None):
  ctx=await b.new_context(viewport={"width":390,"height":844})
  await ctx.add_init_script(INIT)
  pg=await ctx.new_page(); errs=[]; store={"rev":0,"gz":None,"data":None}; calls=[]
  if srv_init: store.update(srv_init)
  pg.on("pageerror",lambda e: errs.append(str(e)[:200]))
  async def h(r):
    u=r.request.url
    if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
    if "googleapis" in u or "gstatic" in u: await r.abort(); return
    if u.endswith("/diary"):
      b_=json.loads(r.request.post_data or "{}"); calls.append((b_.get("op"), r.request.headers.get("origin")))
      if srv_mode=="down": await r.fulfill(status=500,content_type="application/json",body='{}'); return
      if b_.get("op")=="get":
        j={"rev":store["rev"]}
        if store["gz"]: j["gz"]=store["gz"]
        elif store["data"]: j["data"]=store["data"]
        await r.fulfill(status=200,content_type="application/json",body=json.dumps(j)); return
      if b_.get("op")=="put":
        if b_.get("base")!=store["rev"]:
          j={"rev":store["rev"]}; 
          if store["gz"]: j["gz"]=store["gz"]
          elif store["data"]: j["data"]=store["data"]
          await r.fulfill(status=409,content_type="application/json",body=json.dumps(j)); return
        store["rev"]+=1; store["gz"]=b_.get("gz") if isinstance(b_.get("gz"),str) else None; store["data"]=b_.get("data")
        await r.fulfill(status=200,content_type="application/json",body=json.dumps({"rev":store["rev"]})); return
    if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
    await r.continue_()
  await pg.route("**/*",h)
  await pg.goto(OLD+"/?lang=ru#tgWebAppData=abc&tgWebAppVersion=8.0"); await pg.wait_for_timeout(2500)
  if srv_after: store.update(srv_after)
  if seed: await pg.evaluate(seed)
  if move: await pg.evaluate("sessionStorage.setItem('mv','1')")
  await pg.wait_for_timeout(3000); n_before=len(calls)
  await pg.evaluate("location.reload()"); await pg.wait_for_timeout(7000)
  res={"url":pg.url,"calls":calls,"after":calls[n_before:],"errs":errs,"store_rev":store["rev"]}
  try:
    res["cur"]=await pg.evaluate("document.querySelector('section.active, .screen.active, [id^=s-].active')?.id||''")
    res["n"]=await pg.evaluate("Object.values(__porsiya.state.days).reduce((a,d)=>a+d.length,0)")
    res["theme"]=await pg.evaluate("__porsiya.state.settings.theme"); res["lang"]=await pg.evaluate("NOMI_I18N.LANG")
    res["hashTg"]=await pg.evaluate("Telegram.WebApp.initData")
  except Exception as e: res["ex"]=str(e)[:100]
  await ctx.close(); return res
SEED="""(()=>{const S=__porsiya.state; S.onboarded=true; S.profile=Object.assign(S.profile,{name:'Эдем',sex:'m',age:26,height:180,weight:75,goal:'lose'}); S.settings.theme='dark';
 const d=new Date(),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 S.days[k]=[{id:'a1',n:'Плов',g:300,k:500,p:20,f:20,c:60,meal:'lunch',t:Date.now()},{id:'a2',n:'Чай',g:200,k:2,p:0,f:0,c:0,meal:'lunch',t:Date.now()}];
 __porsiya.save(); localStorage.setItem('nomi-lang','en'); localStorage.removeItem('porsiya.v1.srv');})()"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    r=await scen(b,"A",SEED)
    ok("A: переехал на новый адрес", r["url"].startswith(NEW), r)
    ok("A: дневник сначала ушёл со старого адреса, потом забран на новом", any(c[0]=="put" and c[1]==OLD for c in r["calls"]) and any(c[0]=="get" and c[1]==NEW for c in r["calls"]), r["calls"])
    ok("A: на новом адресе 2 записи, тема тёмная, язык английский", r.get("n")==2 and r.get("theme")=="dark" and r.get("lang")=="en", r)
    ok("A: адрес очищен от служебных меток, данные Telegram на месте", "mvt" not in r["url"] and "mvl" not in r["url"] and "tgWebAppData" in r["url"] and r.get("hashTg"), r["url"])
    ok("A: без ошибок", not r["errs"], r["errs"])
    r=await scen(b,"B",SEED,srv_mode="down")
    ok("B: сервер не ответил → остались на старом адресе, приложение работает", r["url"].startswith(OLD) and r.get("n")==2 and r.get("cur")=="s-today", r)
    r=await scen(b,"C",None)
    ok("C: без настройки → сразу на новый адрес, анкета", r["url"].startswith(NEW) and r.get("cur")=="s-onboard" and not any(c[0]=="put" for c in r["calls"]), r)
    import datetime
    k=datetime.date.today().isoformat()
    srvF={"rev":9,"gz":None,"data":{"onboarded":True,"profile":{"name":"Эдем","sex":"m","age":26,"height":180,"weight":75,"goal":"lose"},"days":{k:[{"id":"b1","n":"Яйцо","g":60,"k":90,"p":7,"f":6,"c":0,"meal":"breakfast","t":1}]},"weights":{},"settings":{"theme":"dark"},"my":[],"combos":[],"recent":[]}}
    r=await scen(b,"F",SEED.replace("localStorage.removeItem('porsiya.v1.srv');","localStorage.setItem('porsiya.v1.srv',JSON.stringify({rev:2,dirty:true}));"),srv_after=srvF)
    ok("F: на сервере новее (другой телефон): объединили, потом переехали, 3 записи", r["url"].startswith(NEW) and r.get("n")==3, r)
    # G: дневник уже на сервере и без изменений: со старого адреса переход сразу, без отправки
    SEED_G=SEED.replace("localStorage.removeItem('porsiya.v1.srv');","")
    r=await scen(b,"G",SEED_G)
    ok("G: уже синхронизирован → переход без отправки", r["url"].startswith(NEW) and not any(c[0]=="put" and c[1]==OLD for c in r["after"]), r["after"])
    r=await scen(b,"D",SEED,move=False)
    ok("D: переезд не включён → остаёмся", r["url"].startswith(OLD) and r.get("n")==2, r["url"])
    # E: сразу на новый адрес (ссылка из BotFather), дневник на сервере с языком kk и светлой темой
    srv={"rev":3,"data":{"onboarded":True,"profile":{"name":"X","sex":"f","age":30,"height":165,"weight":60,"goal":"keep"},"days":{},"weights":{},"settings":{"theme":"light","lang":"kk"},"my":[],"combos":[],"recent":[]}}
    ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page()
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "googleapis" in u or "gstatic" in u: await r.abort(); return
      if u.endswith("/diary"): await r.fulfill(status=200,content_type="application/json",body=json.dumps(srv)); return
      if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto(NEW+"/#tgWebAppData=abc"); await pg.wait_for_timeout(6000)
    st=await pg.evaluate("[NOMI_I18N.LANG, __porsiya.state.settings.theme, __porsiya.state.onboarded]")
    ok("E: новый адрес напрямую: язык и тема из дневника на сервере", st==["kk","light",True], st)
    await ctx.close(); await b.close()
  print("ISSUES", I or "none")
asyncio.run(main())
