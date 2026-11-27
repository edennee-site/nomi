# Задание недели: все состояния карточки и окон × 2 ширины × 2 темы. Ищет вылезания за края, обрезанный текст, мусор; снимки в /tmp/wkui
import asyncio, json, os, sys
exec(open('/home/claude/ptest/wktask.py').read().split("async def m():")[0])
from playwright.async_api import async_playwright
os.makedirs("/tmp/wkui", exist_ok=True)
CHK="""(sel)=>{const out=[]; document.querySelectorAll(sel).forEach(box=>{const B=box.getBoundingClientRect(); if(!B.width) return;
  box.querySelectorAll('*').forEach(e=>{const r=e.getBoundingClientRect(); if(!r.width||!r.height) return; const cs=getComputedStyle(e); if(cs.position==='fixed'||cs.visibility==='hidden'||cs.opacity==='0') return;
    if(r.right>B.right+1.5||r.left<B.left-1.5) out.push('край '+(e.className||e.tagName)+' '+(e.textContent||'').trim().slice(0,30));
    if(e.children.length===0 && e.scrollWidth>e.clientWidth+1 && cs.overflow!=='visible') out.push('обрезано '+(e.className||e.tagName)+' '+(e.textContent||'').trim().slice(0,30)); });
  const t=box.innerText; if(/undefined|NaN|null|Infinity|\\$\\{/.test(t)) out.push('мусор '+t.slice(0,60)); }); return out;}"""
STATES=[
 ("one",   "w.it=[{m:'fat',n:3}]; w.bx=null;"),
 ("one5",  "w.it=[{m:'pro',n:5}]; w.bx=null;"),
 ("log",   "w.it=[{m:'log',n:2}]; w.bx=null;"),
 ("sweet", "w.it=[{m:'sweet',n:4}]; w.bx=null;"),
 ("enough","w.it=[{m:'enough',n:6}]; w.bx=null;"),
 ("two",   "w.it=[{m:'kcal',n:3},{m:'fat',n:4}]; w.bx=null;"),
 ("bonus", "w.it=[{m:'fat',n:1}]; w.bx={m:'pro',n:2,from:w.w,nt:1};"),
 ("bonusdone","w.it=[{m:'fat',n:1}]; w.bx={m:'pro',n:1,from:w.w,nt:1};"),
 ("lost",  "w.it=[{m:'kcal',n:6}]; w.bx=null;"),
 ("none",  "w.it=[]; w.bx=null;"),
]
async def m():
  issues=[]
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for W,H in [(360,640),(390,844)]:
      for theme in ["light","dark"]:
        ctx=await b.new_context(viewport={"width":W,"height":H},device_scale_factor=2,color_scheme=theme); pg=await ctx.new_page(); errs=[]
        pg.on("pageerror",lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script(TIME)
        async def h(r):
          if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG.replace("colorScheme:'light'","colorScheme:'%s'"%theme)); return
          if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
          await r.continue_()
        await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&wk=1&lang=ru"); await pg.wait_for_timeout(2200)
        await pg.add_style_tag(content='.coach,.coach-wrap,.celeb{display:none!important}')
        await pg.evaluate("window.__off=((3-((new Date().getDay()+6)%7)+7)%7)*864e5")  # четверг
        await pg.evaluate(GEN,{"goal":"lose","back":28,"log":[1]*7,"fat":[1,0,1,0,1,1,0],"kc":[1,1,0,1,0,1,1],"pro":[1,0,1,1,0,1,0]})
        await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(300)
        for name,js in STATES:
          await pg.evaluate("()=>{const w=__porsiya.wk.S().wk; w.fx='x'; "+js+" document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}"); await pg.wait_for_timeout(350)
          r=await pg.evaluate(CHK,"#t-wk .card"); issues+= [f"{W}{theme} {name} карточка: {x}" for x in r]
          el=await pg.query_selector('#t-wk .card')
          if el:
            await el.scroll_into_view_if_needed(); bb=await el.bounding_box()
            if W==390: await pg.screenshot(path=f"/tmp/wkui/{theme}_{name}_card.png",clip={"x":0,"y":bb["y"]-10,"width":W,"height":bb["height"]+20})
          elif name!="none": issues.append(f"{W}{theme} {name}: нет карточки")
          # окно задания
          op=await pg.evaluate("(()=>{const o=document.querySelector('#wk-open')||document.querySelector('#t-wk .wk-ln[data-i]'); if(o){o.click(); return 1} return 0})()")
          if op:
            await pg.wait_for_timeout(700); r=await pg.evaluate(CHK,"#sheet"); issues+=[f"{W}{theme} {name} окно: {x}" for x in r]
            if W==390 and name in ("one","bonus","two","log"): await pg.screenshot(path=f"/tmp/wkui/{theme}_{name}_sheet.png")
            await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(500)
        # итоги: выполнено, все задания, не задалось, новая неделя без задания
        RES=[("res_ok","h={w:pw,from:pw,it:[{m:'fat',n:2,g:3}],ok:true,bx:null}; w.it=[{m:'pro',n:3}];"),
             ("res_all","h={w:pw,from:pw,it:[{m:'fat',n:2,g:3}],ok:true,bx:{m:'pro',n:2,g:2}}; w.it=[{m:'kcal',n:3}];"),
             ("res_fail","h={w:pw,from:pw,it:[{m:'kcal',n:4,g:1}],ok:false,bx:null}; w.it=[{m:'kcal',n:3}]; w.lv={kcal:{n:3,w:0,f:1}};"),
             ("res_none","h={w:pw,from:pw,it:[{m:'fat',n:2,g:5}],ok:true,bx:null}; w.it=[];")]
        for name,js in RES:
          await pg.evaluate("()=>{const w=__porsiya.wk.S().wk; const d=new Date(w.w+'T12:00:00'); d.setDate(d.getDate()-7); const pw=new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); let h; "+js+" w.h=[h]; w.res=pw; w.rs=null; w.st=2; __porsiya.closeSheet(); __porsiya.wk.result();}"); await pg.wait_for_timeout(900)
          r=await pg.evaluate(CHK,"#sheet"); issues+=[f"{W}{theme} {name}: {x}" for x in r]
          if W==390: await pg.screenshot(path=f"/tmp/wkui/{theme}_{name}.png")
          await pg.evaluate("__porsiya.closeSheet()"); await pg.wait_for_timeout(500)
        issues+=[f"{W}{theme} ошибка {e}" for e in errs]
        await ctx.close()
    await b.close()
  for x in issues[:40]: print("FAIL",x)
  print("ISSUES", issues or "none")
asyncio.run(m())
