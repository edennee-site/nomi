import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
JS = """async(mode)=>{const sh=document.querySelector('#sheet');const hd=sh.querySelector('.sh-head');const r=hd.getBoundingClientRect();const x=r.left+40,y0=r.top+10;
 const mk=(id,y)=>new Touch({identifier:id,target:hd,clientX:x+id*30,clientY:y});
 const fire=(type,touches,changed)=>hd.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches,changedTouches:changed}));
 const f=()=>new Promise(r=>requestAnimationFrame(r)); const pos=()=>Math.round(new DOMMatrix(getComputedStyle(sh).transform).m42);
 const log=[];
 if(mode==='two'){ fire('touchstart',[mk(1,y0)],[mk(1,y0)]); for(let i=1;i<=10;i++){await f(); fire('touchmove',[mk(1,y0+i*5)],[mk(1,y0+i*5)]);} log.push(pos());
   // second finger lands much lower
   fire('touchstart',[mk(1,y0+50),mk(2,y0+300)],[mk(2,y0+300)]); await f(); fire('touchmove',[mk(1,y0+55),mk(2,y0+310)],[mk(1,y0+55),mk(2,y0+310)]); await f(); log.push(pos());
   fire('touchend',[mk(1,y0+55)],[mk(2,y0+310)]); await f(); log.push(pos(), document.querySelector('#sheet').classList.contains('open'));
   fire('touchmove',[mk(1,y0+60)],[mk(1,y0+60)]); await f(); log.push(pos()); fire('touchend',[],[mk(1,y0+60)]); await new Promise(r=>setTimeout(r,600)); log.push(pos(), sh.classList.contains('open')); }
 else { fire('touchstart',[mk(1,y0)],[mk(1,y0)]); for(let i=1;i<=6;i++){await f(); fire('touchmove',[mk(1,y0+i*30)],[mk(1,y0+i*30)]);} const t0=performance.now(); fire('touchend',[],[mk(1,y0+180)]);
   while(sh.classList.contains('open')||getComputedStyle(sh).visibility!=='hidden'){await f(); if(performance.now()-t0>1500)break;} log.push(Math.round(performance.now()-t0)); }
 return log;}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "workers.dev" in r.request.url) else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    await pg.click("#t-streak"); await pg.wait_for_timeout(900)
    print("two fingers [pos after 50px drag, after 2nd finger, after 2nd lifts, open, after move, final pos, open]:", await pg.evaluate(JS,"two"))
    print("fast swipe close ms:", await pg.evaluate(JS,"fast"))
    print("ERR", errs); await b.close()
asyncio.run(main())
