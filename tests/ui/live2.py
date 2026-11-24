import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0].replace("initData:''","initData:'query_id=1&user=x&hash=abc'").replace("username:'edennee'","username:'edennee',language_code:'ru'")
ME='{"premium":true,"owner":false,"until":1798038495000,"limit":50,"left":49,"stars":100,"free":5,"max":50,"ready":true}'
TXT="()=>[...document.querySelectorAll('.screen.active, #tabbar')].map(e=>e.innerText).join('|')"
RU="()=>{const out=[];const w=document.createTreeWalker(document.body,4);let x;while(x=w.nextNode()){const p=x.parentElement;if(!p||p.closest('[data-notr],script,style,textarea'))continue;if(/[А-Яа-яЁё]{2,}/.test(x.nodeValue)&&p.getClientRects().length)out.push(x.nodeValue.trim())}return out.slice(0,8)}"
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)[:150]))
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=ME); return
      if "google" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo&lang=ru"); await pg.wait_for_timeout(1500)
    st=await pg.evaluate("localStorage.getItem('porsiya.demo')")
    await pg.evaluate("s=>{localStorage.clear();localStorage.setItem('porsiya.v1',s);sessionStorage.clear()}",st)
    await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(2500)
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove()); window.__mark=1")
    await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(700)
    ru0=await pg.evaluate(TXT)
    for L in ["en","kk","uz","en","ru"]:
      await pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); await pg.wait_for_timeout(250)
      y0=await pg.evaluate("scrollY")
      await pg.click("#pr-lang"); await pg.wait_for_timeout(500)
      t0=await pg.evaluate("performance.now()")
      await pg.click(f"#sh-body [data-lang={L}]"); await pg.wait_for_timeout(900)
      r=await pg.evaluate("()=>({lang:document.documentElement.lang,mark:window.__mark,y:Math.round(scrollY),row:document.querySelector('#pr-lang .pv').innerText,sheet:document.querySelector('#sheet').classList.contains('open')})")
      left=await pg.evaluate(RU) if L in("en","uz") else []
      print(L, r, "scroll before", y0, "| ru left:", left)
      if L=="ru":
        now=await pg.evaluate(TXT); import difflib
        a=ru0.split("\n"); bb=now.split("\n"); print(" diff:", [d for d in difflib.unified_diff(a,bb,lineterm="",n=0) if d[:1] in "+-" and d[:3] not in("+++","---")][:12])
    # после смены: другие экраны и окна в новом языке
    await pg.click("#pr-lang"); await pg.wait_for_timeout(400); await pg.click("#sh-body [data-lang=en]"); await pg.wait_for_timeout(700)
    for t in ["today","history","calendar"]:
      await pg.click(f".tab[data-tab={t}]"); await pg.wait_for_timeout(600)
      print(t, "ru left:", await pg.evaluate(RU))
    await pg.click("#fab"); await pg.wait_for_timeout(700); print("add sheet ru left:", await pg.evaluate(RU))
    await pg.click("#h-ai"); await pg.wait_for_timeout(700); print("gemini sheet ru left:", await pg.evaluate(RU))
    print("errs", errs)
    await b.close()
asyncio.run(m())
