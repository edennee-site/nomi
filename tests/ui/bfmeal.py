# 2.1.442: с 11 до 12 без записанного завтрака по умолчанию «Завтрак»
import asyncio
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
ISSUES=[]
async def run(hh,mm,bf,want):
  async with async_playwright() as p:
    b=await p.chromium.launch(); ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.clock.install(time=f"2026-12-12T{hh:02d}:{mm:02d}:00")
    async def h(r):
      if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.clock.run_for(2500)
    m=await pg.evaluate("""(bf)=>{const S=__porsiya.wk.S(); const k=Object.keys(S.days).sort().pop(); const z=new Date(); const tk=new Date(z.getTime()-z.getTimezoneOffset()*6e4).toISOString().slice(0,10);
      S.days[tk]=(S.days[tk]||[]).filter(e=>e.meal!=='breakfast'); if(bf) S.days[tk].push({id:'bb',n:'Омлет',k:300,p:20,f:18,c:6,meal:'breakfast',t:Date.now()});
      return tk}""",bf)
    await pg.click(".fab"); await pg.clock.run_for(800)
    got=await pg.evaluate("document.querySelector('.mchip')?.innerText||''")
    ok=want in got; print(f"{hh}:{mm:02d} bf={bf} -> {got!r} {'ok' if ok else 'FAIL'}")
    if not ok: ISSUES.append((hh,mm,bf,got))
    if errs: ISSUES.append(errs[:2])
    await b.close()
async def m():
  for a in [(9,0,False,"Завтрак"),(11,22,False,"Завтрак"),(11,22,True,"Обед"),(11,59,False,"Завтрак"),(12,5,False,"Обед"),(17,0,False,"Ужин")]: await run(*a)
  print("ISSUES",ISSUES or "none")
asyncio.run(m())
