import asyncio, sys
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,device_scale_factor=3); pg=await ctx.new_page()
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "workers.dev" in r.request.url) else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    await pg.click("#t-cal, .cal-card, [data-open=cal]") if await pg.query_selector("#t-cal") else await pg.click("#t-streak")
    await pg.wait_for_timeout(900)
    cdp = await ctx.new_cdp_session(pg); await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    res = await pg.evaluate("""async()=>{const sh=document.querySelector('#sheet');const hd=sh.querySelector('.sh-head');const r=hd.getBoundingClientRect();const x=r.left+40,y0=r.top+10;
      const T=(type,y)=>{const t=new Touch({identifier:1,target:hd,clientX:x,clientY:y});hd.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[t],changedTouches:[t]}));};
      const frames=[];let last=performance.now();T('touchstart',y0);
      for(let i=1;i<=60;i++){await new Promise(r=>requestAnimationFrame(r));const n=performance.now();frames.push(n-last);last=n;T('touchmove',y0+i*3);}
      T('touchend',y0+120); frames.sort((a,b)=>a-b); return {p50:frames[30].toFixed(1),p95:frames[57].toFixed(1),max:frames[59].toFixed(1)}}""")
    print(sys.argv[1] if len(sys.argv)>1 else "", res); await b.close()
asyncio.run(main())
