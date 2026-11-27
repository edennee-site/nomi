# Задание недели на en/kk/uz: обходит все состояния карточки, окна задания, итогов и «Задание недели выполнено» и ищет непереведённое.
# python3 wklang.py <lang> [print]  → печатает MISS: ключи и CYR: остатки кириллицы на экране (для kk кириллица — норма, там смотрим только MISS)
import asyncio, json, sys
exec(open('/home/claude/ptest/wktask.py').read().split("async def m():")[0])
from playwright.async_api import async_playwright
EAT="""(o)=>{const W=__porsiya.wk,S=W.S(); const d=new Date(); const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4); const k=z.toISOString().slice(0,10);
 const nk=__porsiya.dayNorm(k), nf=W.nf(k); const f=o.f?nf.f*0.9:nf.f*1.4; const kk=o.k===false?nk*1.3:nk;
 S.days[k]=[{id:k+'a',n:'Курица',k:kk*0.5,p:nf.p*0.5,f:f*0.5,c:nf.c*0.5,meal:'lunch',t:Date.now()},{id:k+'b',n:'Гречка',k:kk*0.5,p:nf.p*0.5,f:f*0.5,c:nf.c*0.5,meal:'dinner',t:Date.now()+1}]; W.render();}"""
# частично съедено сегодня (EAT f/k: в норме или перебор)
LANG=sys.argv[1] if len(sys.argv)>1 else "en"
TOP=["log","kcal","enough","pro","fat","sweet"]
async def m():
  miss=set(); cyr=set(); errs=[]
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for goal in ["lose","gain"]:
      pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page()
      pg.on("pageerror",lambda e: errs.append(str(e)[:200]))
      await pg.add_init_script(TIME)
      async def h(r):
        if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h); await pg.goto(f"http://localhost:8765/?demo=1&wk=1&lang={LANG}"); await pg.wait_for_timeout(2200)
      await pg.add_style_tag(content='.coach,.coach-wrap,.celeb{display:none!important}')
      async def scan(sel):
        t=await pg.evaluate("(s)=>[...document.querySelectorAll(s)].map(e=>e.innerText).join('\\n')",sel)
        if LANG!="kk":
          for ln in t.split("\n"):
            if any('а'<=c.lower()<='я' or c in 'ёЁ' for c in ln): cyr.add(ln.strip())
      for back,dow in ([(28,3),(7,1)] if goal=="lose" else [(28,3)]):
        await pg.evaluate("(d)=>{window.__off=((d-((new Date().getDay()+6)%7)+7)%7)*864e5}",dow)
        await pg.evaluate(GEN,{"goal":goal,"back":back,"log":[1,1,1,1,1,0,1],"fat":[1,0,1,0,1,1,0],"kc":[1,1,0,1,0,1,1],"pro":[1,0,1,1,0,1,0]})
        await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(200)
        for tod in [None,"ok"]:
          if tod: await pg.evaluate(EAT,{"f":tod=="ok","k":tod=="ok"})
          for mm in TOP:
            for n in [1,2,5]:
              await pg.evaluate("(a)=>{const w=__porsiya.wk.S().wk; w.fx='x'; w.it=[{m:a[0],n:a[1]}]; w.bx=null; document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}",[mm,n]); await pg.wait_for_timeout(120)
              await scan("#t-wk")
              if n==2:
                await pg.evaluate("document.querySelector('#wk-open')&&document.querySelector('#wk-open').click()"); await pg.wait_for_timeout(450); await scan("#sheet"); await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(350)
            # дополнительное: основное выполнено (n=0 невозможно, берём 1 и сегодняшнюю запись) + окно «выполнено»
            await pg.evaluate("(m)=>{const w=__porsiya.wk.S().wk; const o=m==='fat'?'pro':'fat'; w.it=[{m:o,n:1}]; w.bx={m,n:2,from:w.w,nt:1}; document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}",mm); await pg.wait_for_timeout(150); await scan("#t-wk")
            await pg.evaluate("__porsiya.wk.bxNote()"); await pg.wait_for_timeout(450); await scan("#sheet"); await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(300)
            await pg.evaluate("document.querySelector('#wk-open')&&document.querySelector('#wk-open').click()"); await pg.wait_for_timeout(400); await scan("#sheet"); await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(300)
          # два задания, без задания
          await pg.evaluate("()=>{const w=__porsiya.wk.S().wk; w.it=[{m:'kcal',n:3},{m:'fat',n:4}]; w.bx=null; document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}"); await pg.wait_for_timeout(150); await scan("#t-wk")
          await pg.evaluate("__porsiya.wk.bxNote()"); await pg.wait_for_timeout(300); await pg.evaluate("()=>{const w=__porsiya.wk.S().wk; w.bx={m:'pro',n:2,from:w.w,nt:0}; }"); await pg.evaluate("__porsiya.wk.bxNote()"); await pg.wait_for_timeout(450); await scan("#sheet"); await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(300)
          await pg.evaluate("()=>{const w=__porsiya.wk.S().wk; w.it=[]; w.bx=null; document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}"); await pg.wait_for_timeout(150); await scan("#t-wk")
        # итоги
        for pm in TOP:
          for kind in ["exact","more","all","two","fail","failsame","failother","none"]:
            js={"exact":"h={w:pw,from:pw,it:[{m:pm,n:3,g:3}],ok:true,bx:null}; w.it=[{m:nx,n:3}];",
                "more":"h={w:pw,from:pw,it:[{m:pm,n:2,g:5}],ok:true,bx:null}; w.it=[{m:pm,n:3}];",
                "all":"h={w:pw,from:pw,it:[{m:pm,n:2,g:3}],ok:true,bx:{m:nx,n:2,g:2}}; w.it=[{m:nx,n:2}];",
                "two":"h={w:pw,from:pw,it:[{m:pm,n:2,g:3},{m:nx,n:2,g:2}],ok:true,bx:null}; w.it=[{m:nx,n:4}];",
                "fail":"h={w:pw,from:pw,it:[{m:pm,n:4,g:1}],ok:false,bx:null}; w.it=[{m:pm,n:3}]; w.lv={}; w.lv[pm]={n:3,w:0,f:1};",
                "failsame":"h={w:pw,from:pw,it:[{m:pm,n:2,g:0}],ok:false,bx:null}; w.it=[{m:pm,n:2}]; w.lv={}; w.lv[pm]={n:2,w:0,f:1};",
                "failother":"h={w:pw,from:pw,it:[{m:pm,n:3,g:1}],ok:false,bx:null}; w.it=[{m:nx,n:2}]; w.lv={}; w.lv[pm]={n:2,w:0,f:1};",
                "none":"h={w:pw,from:pw,it:[{m:pm,n:2,g:4}],ok:true,bx:null}; w.it=[];"}[kind]
            nx = "kcal" if pm!="kcal" else "fat"
            await pg.evaluate("(a)=>{const pm=a[0], nx=a[1]; const w=__porsiya.wk.S().wk; const d=new Date(w.w+'T12:00:00'); d.setDate(d.getDate()-7); const pw=new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); let h; "+js+" w.h=[h]; w.res=pw; w.rs=null; w.st=a[2]; __porsiya.closeSheet(); __porsiya.wk.result();}",[pm,nx,3 if kind=="more" else 0]); await pg.wait_for_timeout(500)
            await scan("#sheet"); await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(300)
      ms=await pg.evaluate("[...window.NOMI_I18N.miss]"); miss|=set(ms)
      await pg.close()
    await b.close()
  for k in sorted(miss): print("MISS:",k)
  for k in sorted(cyr): print("CYR:",k)
  print("errs",errs[:3]); print("COUNT miss",len(miss),"cyr",len(cyr))
asyncio.run(m())
