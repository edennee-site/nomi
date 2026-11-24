import asyncio, json, random, sys
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
random.seed(int(sys.argv[1]) if len(sys.argv)>1 else 1)
STATE = """()=>{const sh=document.querySelector('#sheet'),sc=document.querySelector('#scrim');
 const open=sh.classList.contains('open'), scr=sc.classList.contains('open');
 const P=__porsiya; const cur=document.querySelector('.screen.active'); const issues=[];
 if(open!==scr) issues.push('scrim/sheet mismatch '+open+'/'+scr);
 if(open && !document.querySelector('#sh-body').children.length && !document.querySelector('#sh-body').textContent.trim()) issues.push('empty sheet');
 if(!open && document.body.style.overflow==='hidden') issues.push('body locked');
 if(!open && sh.style.transform && sh.style.transform!=='none' && sh.style.transform!=='') issues.push('sheet stuck transform '+sh.style.transform);
 if(document.querySelectorAll('.screen.active').length!==1) issues.push('active screens '+document.querySelectorAll('.screen.active').length);
 if(document.querySelectorAll('.menu').length>1) issues.push('menus '+document.querySelectorAll('.menu').length);
 if(document.querySelectorAll('.ach-ban').length>1) issues.push('banners '+document.querySelectorAll('.ach-ban').length);
 if(document.querySelectorAll('.coach').length>1) issues.push('coach x'+document.querySelectorAll('.coach').length);
 const tb=document.querySelector('#tabbar'); if(!open && cur && cur.id!=='s-onboard' && tb.classList.contains('hide')) issues.push('tabbar hidden');
 const bb=Telegram.WebApp.BackButton; const needBack = open || (cur && cur.id!=='s-today' && cur.id!=='s-onboard') || !!document.querySelector('.cam') || !!document.querySelector('.celeb');
 if(!!bb.shown!==needBack) issues.push('backbtn '+bb.shown+' need '+needBack+' on '+(cur&&cur.id));
 if(document.documentElement.scrollWidth>innerWidth+1) issues.push('hscroll');
 return issues;}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.on("console",lambda m: errs.append("console: "+m.text) if m.type=="error" and "Failed to load" not in m.text else None)
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if ("googleapis" in r.request.url or "gstatic" in r.request.url or "workers.dev" in r.request.url) else r.continue_()))
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(3000)
    cdp = await ctx.new_cdp_session(pg); await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
    await pg.evaluate("""()=>{window.__lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__lt.push(Math.round(e.duration)))).observe({entryTypes:['longtask']})}""")
    found={}
    def note(tag, iss):
      for i in iss: found.setdefault(i,[]).append(tag)
    async def tap(sel, wait=0):
      el=await pg.query_selector(sel)
      if el and await el.is_visible():
        try: await el.click(timeout=800, force=True)
        except Exception as e: pass
      if wait: await pg.wait_for_timeout(wait)
    back = lambda: pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()")
    async def drag(sel, dy, steps=8):
      await pg.evaluate("""([sel,dy,steps])=>new Promise(async res=>{const el=document.querySelector(sel);if(!el||!el.offsetParent)return res();const r=el.getBoundingClientRect();const x=r.left+30,y=r.top+10;
        const T=(type,yy)=>{const t=new Touch({identifier:7,target:el,clientX:x,clientY:yy});el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[t],changedTouches:[t]}));};
        T('touchstart',y);for(let i=1;i<=steps;i++){await new Promise(r=>requestAnimationFrame(r));T('touchmove',y+dy*i/steps);}T('touchend',y+dy);res();})""", [sel,dy,steps])
    actions = [
      ("dragsheet", lambda: drag("#sheet .sh-head", random.choice([60,250,500]), random.choice([3,8]))),
      ("swipeweek", lambda: drag(".week", 0)),
      ("tab", lambda: tap(f".tab[data-tab={random.choice(['today','history','calendar','profile'])}]")),
      ("fab", lambda: tap("#fab")),
      ("back", back),
      ("cal", lambda: tap("#c-cal")), ("pro", lambda: tap("#c-p")), ("fat", lambda: tap("#c-f")),
      ("streak", lambda: tap("#t-streak")), ("goal", lambda: tap("#t-goal")),
      ("scrim", lambda: tap("#scrim")), ("close", lambda: tap("#sh-close")),
      ("day", lambda: tap(f".week .day:nth-child({random.randint(1,7)}), .wk-d button:nth-child({random.randint(1,7)})")),
      ("scroll", lambda: pg.evaluate(f"window.scrollTo(0,{random.randint(0,2500)})")),
      ("wheel", lambda: pg.mouse.wheel(0, random.choice([-900,900,1800]))),
      ("hcam_gal", lambda: tap("#h-man")),
      ("stepper", lambda: tap("#sh-body [data-d='1']")),
      ("seg", lambda: tap("#s-profile .seg button:nth-child(2)")),
      ("trw", lambda: tap(".trw-b:nth-child(3)")),
      ("meal", lambda: tap("#sh-body .mchip")),
      ("menuitem", lambda: tap(".menu button:nth-child(2)")),
      ("retap", lambda: tap(".tab.on")),
    ]
    await pg.evaluate("""()=>{window.__opens=0;new MutationObserver(()=>{if(document.querySelector('#sheet').classList.contains('open'))window.__opens++}).observe(document.querySelector('#sheet'),{attributes:true,attributeFilter:['class']});window.__shows={};const o=__porsiya.show;}""")
    for rnd in range(6):
      seq=[]
      for i in range(70):
        name, fn = random.choice(actions); seq.append(name)
        await fn(); await pg.wait_for_timeout(random.choice([0,0,16,40,90,200]))
      await pg.wait_for_timeout(1200)
      iss = await pg.evaluate(STATE); note(f"r{rnd}:"+",".join(seq[-6:]), iss)
      # recover
      for _ in range(4): await back(); await pg.wait_for_timeout(250)
      await tap(".tab[data-tab=today]", 700)
      iss = await pg.evaluate(STATE); note(f"r{rnd}-recovered", iss)
    lt = await pg.evaluate("window.__lt")
    print("sheet opens:", await pg.evaluate("window.__opens"), "| entries today:", await pg.evaluate("(__porsiya.state.days[Object.keys(__porsiya.state.days).sort().pop()]||[]).length"))
    print("ISSUES:", json.dumps(found, ensure_ascii=False, indent=0)[:3000])
    print("long tasks >100ms:", sorted([x for x in lt if x>100])[-10:], "count>50:", len([x for x in lt if x>50]))
    print("ERR:", errs[:10]); await b.close()
asyncio.run(main())
