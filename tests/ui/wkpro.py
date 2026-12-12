# 2.1.444: задание по белку показывает саму норму, засчитывается с 90%
import re
exec(open('/home/claude/ptest/wkfirst.py').read().split('async def m():')[0])
SET4="""(o)=>{const W=__porsiya.wk,S=W.S(); const key=(d)=>{const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4);return z.toISOString().slice(0,10)};
 const now=new Date(), wd=(now.getDay()+6)%7, mon=key(new Date(+now-wd*864e5)), tk=key(now);
 S.profile.goal='keep'; S.profile.manual.on=false; S.plan=null; S.days={}; S.settings.fs=null; S.settings.carry=false;
 S.wk={w:mon,from:mon,it:[{m:'pro',n:3}],h:[{w:key(new Date(+now-(wd+7)*864e5)),from:key(new Date(+now-(wd+7)*864e5)),ok:true,it:[{m:'log',n:2,g:2}]}],lv:{},st:0,bx:null,res:null,rs:1};
 S.days[tk]=[{id:'a',n:'Курица',k:600,p:Math.round(o.np*o.f*0.5),f:10,c:20,meal:'lunch',t:Date.now()},{id:'b',n:'Творог',k:600,p:Math.round(o.np*o.f*0.5),f:10,c:20,meal:'dinner',t:Date.now()}];
 W.render(); return 1}"""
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
    await pg.evaluate("(()=>{window.__off=0;const now=new Date(); const wd=(now.getDay()+6)%7; window.__off=((3-wd+7)%7)*864e5;})()")
    await pg.evaluate(SET4,{"np":0,"f":0}); await pg.wait_for_timeout(400)
    np=int(re.sub(r"\D","",N(await pg.inner_text("#c-p")).split("из")[1].split("г")[0]))
    print("norm p", np)
    for f,want in [(0.6,"из"),(0.94,"День уже засчитан"),(1.05,"белка уже хватает")]:
      await pg.evaluate(SET4,{"np":np,"f":f}); await pg.wait_for_timeout(500)
      tx=N(await pg.inner_text("#t-wk")); print(f, "|", tx.replace("\n"," | ")[:220])
      ck(want in tx, f"{f}: {want}")
      if f==0.6: ck(str(np) in re.sub(r"\D","",tx.split("Сегодня")[-1]), "0.6: показана сама норма")
    await pg.click("#wk-open"); await pg.wait_for_timeout(700)
    sh=N(await pg.inner_text(".sheet")); ck(f"Около" in sh and "белка" in sh, "в окне «Около N г белка»"); print("SHEET", sh.replace("\n"," | ")[:300])
    if errs: ISSUES.append(errs[:3])
    print("ISSUES",ISSUES or "none"); await b.close()
asyncio.run(m())
