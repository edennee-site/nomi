# 2.1.441: дополнительное задание считается со следующего дня после выполнения основного
exec(open('/home/claude/ptest/wkfirst.py').read().split('async def m():')[0])
SET2="""(o)=>{const W=__porsiya.wk,S=W.S(); const key=(d)=>{const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4);return z.toISOString().slice(0,10)};
 const now=new Date(), wd=(now.getDay()+6)%7, mon=key(new Date(+now-wd*864e5)), tk=key(now), yk=key(new Date(+now-864e5));
 S.profile.goal='keep'; S.profile.manual.on=false; S.plan=null; S.days={}; S.settings.fs=null;
 const two=(i)=>[{id:'a'+i,n:'Омлет',k:400,p:20,f:18,c:6,meal:'breakfast',t:Date.now()},{id:'b'+i,n:'Гречка',k:500,p:20,f:8,c:60,meal:'lunch',t:Date.now()}];
 S.days[tk]=two(1); S.days[yk]=two(2);
 S.wk={w:mon,from:mon,it:[{m:'log',n:2}],h:[{w:key(new Date(+now-(wd+7)*864e5)),from:key(new Date(+now-(wd+7)*864e5)),ok:true,it:[{m:'log',n:2,g:2}]}],lv:{},st:0,bx:null,res:null,rs:1};
 W.render(); return {mon,tk}}"""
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
    for dow,name in [(3,"Чт"),(4,"Пт"),(5,"Сб"),(6,"Вс")]:
      await pg.evaluate(f"(()=>{{window.__off=0;const now=new Date(); const wd=(now.getDay()+6)%7; window.__off=(({dow}-wd+7)%7)*864e5; }})()")
      r=await pg.evaluate(SET2,{}); await pg.wait_for_timeout(600)
      st=await pg.evaluate("__porsiya.wk.state()"); tx=N(await pg.inner_text("#t-wk"))
      bx=st.get("bx"); print(name,bx,"|",tx.replace("\n"," | ")[:200])
      if dow>=5: ck(not bx, name+": дополнительного нет")
      else:
        ck(bx and bx["from"]>r["tk"], name+": доп. со следующего дня")
        ck(bx and bx["n"]<=(6-dow)-1 or (bx and bx["n"]==1), name+": дней не больше оставшихся")
        ck("Начнётся завтра" in tx, name+": на карточке «Начнётся завтра»")
        ck("Выполнено 0 из" in tx, name+": сегодня не засчитано")
    if errs: ISSUES.append(errs[:3])
    print("ISSUES",ISSUES or "none"); await b.close()
asyncio.run(m())
