import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0].replace("initData:''","initData:'query_id=1&user=x&hash=abc'")
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]; logs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    pg.on("console",lambda m: logs.append(m.text) if m.type in("error","warning") else None)
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body='{"premium":false,"owner":false,"until":0,"limit":5,"left":5,"stars":100,"free":5,"max":50,"ready":true}'); return
      if "google" in u: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(1800)
    st=await pg.evaluate("localStorage.getItem('porsiya.demo')")
    await pg.evaluate("s=>{localStorage.clear();localStorage.setItem('porsiya.v1',s);sessionStorage.clear()}",st)
    await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(2500)
    async def state(tag):
      r=await pg.evaluate("()=>({lang:document.documentElement.lang, active:(document.querySelector('.screen.active')||{}).id, txt:((document.querySelector('.screen.active')||{}).innerText||'').length, title:(document.querySelector('.screen.active h1')||{}).textContent})")
      print(tag, r)
    await state("start")
    for L in ["en","kk","uz","ru","en","auto","ru"]:
      await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
      await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(700)
      await pg.click("#pr-lang"); await pg.wait_for_timeout(600)
      await pg.click(f"#sh-body [data-lang={L}]")
      await pg.wait_for_timeout(3000)
      await state("after "+L)
    print("errs", errs, logs[:5])
    await b.close()
asyncio.run(m())
