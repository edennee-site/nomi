# 2.1.443: задание «Добирай норму» показывает саму норму, засчитывается с 90%
import re
exec(open('/home/claude/ptest/wkfirst.py').read().split('async def m():')[0])
SET3="""(o)=>{const W=__porsiya.wk,S=W.S(); const key=(d)=>{const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4);return z.toISOString().slice(0,10)};
 const now=new Date(), wd=(now.getDay()+6)%7, mon=key(new Date(+now-wd*864e5)), tk=key(now);
 S.profile.goal='gain'; S.profile.manual.on=false; S.plan=null; S.days={}; S.settings.fs=null; S.settings.carry=false;
 S.wk={w:mon,from:mon,it:[{m:'enough',n:3}],h:[{w:key(new Date(+now-(wd+7)*864e5)),from:key(new Date(+now-(wd+7)*864e5)),ok:true,it:[{m:'log',n:2,g:2}]}],lv:{},st:0,bx:null,res:null,rs:1};
 W.render(); const nk=__porsiya.dayNorm(tk);
 S.days[tk]=[{id:'a',n:'Гречка',k:Math.round(nk*o.f*0.5),p:20,f:10,c:60,meal:'lunch',t:Date.now()},{id:'b',n:'Курица',k:Math.round(nk*o.f*0.5),p:40,f:10,c:0,meal:'dinner',t:Date.now()}];
 W.render(); return {nk:Math.round(nk)}}"""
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
    for f,want in [(0.8,"из"),(0.93,"День уже засчитан"),(1.02,"калорий уже хватает")]:
      r=await pg.evaluate(SET3,{"f":f}); await pg.wait_for_timeout(500)
      tx=N(await pg.inner_text("#t-wk")); print(f, r, "|", tx.replace("\n"," | ")[:220])
      ck(want in tx, f"{f}: {want}")
      if f==0.8: ck(str(r["nk"]) in re.sub(r"\D","",tx.split("Сегодня")[-1]), "0.8: показана сама норма")
    await pg.click("#wk-open"); await pg.wait_for_timeout(700)
    sh=N(await pg.inner_text(".sheet")); print("SHEET", sh.replace("\n"," | ")[:400]); ck("Около" in sh, "в окне «Около N ккал»")
    if errs: ISSUES.append(errs[:3])
    print("ISSUES",ISSUES or "none"); await b.close()
asyncio.run(m())
