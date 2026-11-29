# 2.1.305: в первую неделю невыполнимое задание выдаётся заново с сегодняшнего дня (владелец: новая анкета, а сразу «неделя не задалась»)
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
TIME="""(()=>{const R=Date;class FD extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+(window.__off||0))} static now(){return R.now()+(window.__off||0)}};window.Date=FD;})();"""
ISSUES=[]
N=lambda x: x.replace("\xa0"," ")
def ck(c,msg):
  if not c: ISSUES.append(msg); print("  FAIL",msg)
SET="""(o)=>{const W=__porsiya.wk,S=W.S(); const key=(d)=>{const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4);return z.toISOString().slice(0,10)};
 const now=new Date(), wd=(now.getDay()+6)%7, mon=key(new Date(+now-wd*864e5)), tk=key(now), from=key(new Date(+now-o.fromBack*864e5));
 S.profile.goal='keep'; S.profile.manual.on=false; S.plan=null; S.days={}; S.settings.fs=null;
 if(o.today) S.days[tk]=[{id:'t1',n:'Омлет',k:300,p:20,f:18,c:6,meal:'breakfast',t:Date.now()}];
 S.wk={w:mon,from:from,it:[{m:'log',n:o.n}],h:o.hist?[{w:key(new Date(+now-(wd+7)*864e5)),from:key(new Date(+now-(wd+7)*864e5)),ok:true,it:[{m:'log',n:2,g:2}]}]:[],lv:{},st:0,bx:null,res:null,rs:1};
 W.render(); return {mon,tk,from}}"""
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); errs=[]
    pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.add_init_script(TIME)
    async def h(r):
      if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2200)
    await pg.add_style_tag(content='.coach,.coach-wrap{display:none!important}')
    async def setday(dow):
      await pg.evaluate(f"(()=>{{const now=new Date(); const wd=(now.getDay()+6)%7; window.__off=(window.__off||0)+(({dow}-wd+7)%7)*864e5; }})()")
    await setday(6)  # воскресенье
    # A: первая неделя, задание с субботы на 2 дня, суббота пустая → выдать заново с сегодня
    r=await pg.evaluate(SET,{"fromBack":1,"n":2,"today":True,"hist":False}); await pg.wait_for_timeout(500)
    st=await pg.evaluate("__porsiya.wk.state()"); tx=N(await pg.inner_text("#t-wk"))
    print("A:",st["from"],st["it"],"|",tx.replace("\n"," | ")[:160])
    ck(st["from"]==r["tk"] and st["it"][0]["n"]==1,"A: задание выдано заново с сегодня на 1 день")
    ck("не задалась" not in tx,"A: нет «не задалась»")
    # B: не первая неделя → как раньше («не задалась»)
    r=await pg.evaluate(SET,{"fromBack":6,"n":3,"today":True,"hist":True}); await pg.wait_for_timeout(500)
    st=await pg.evaluate("__porsiya.wk.state()"); tx=N(await pg.inner_text("#t-wk"))
    print("B:",st["from"],st["it"],"|",tx.replace("\n"," | ")[:160])
    ck(st["from"]==r["from"] and "не задалась" in tx,"B: обычная неделя не перевыдаётся")
    # C: первая неделя, ещё выполнимо (среда, с понедельника 2 дня) → не трогаем
    await pg.evaluate("window.__off=0"); await setday(2)
    r=await pg.evaluate(SET,{"fromBack":2,"n":2,"today":False,"hist":False}); await pg.wait_for_timeout(500)
    st=await pg.evaluate("__porsiya.wk.state()")
    print("C:",st["from"],st["it"])
    ck(st["from"]==r["from"] and st["it"][0]["n"]==2,"C: выполнимое задание не трогаем")
    if errs: ISSUES.append(errs[:3])
    print("ISSUES",ISSUES or "none"); await b.close()
asyncio.run(m())
