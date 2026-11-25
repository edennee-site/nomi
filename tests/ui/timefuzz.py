# Время и даты: полночь и Новый год при открытом приложении, крайние часовые пояса, переход на летнее время.
# Ищем NaN/undefined/Invalid Date, ошибки и проверяем, что «сегодня» переключилось.
import asyncio, sys, datetime as D
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
BAD=["NaN","Infinity","undefined","Invalid Date","[object"]
CASES=[("Asia/Tashkent","2026-12-31T23:59:20",True),("Asia/Tashkent","2027-01-31T23:59:20",True),("Pacific/Kiritimati","2026-11-25T23:59:20",True),
       ("Pacific/Pago_Pago","2026-11-25T23:59:20",True),("America/St_Johns","2027-03-14T01:59:20",False),("Europe/Berlin","2027-03-28T01:59:20",False),
       ("Europe/Berlin","2026-10-25T02:30:00",False),("Asia/Kathmandu","2027-02-28T23:59:20",True),("America/Adak","2026-11-01T00:59:20",False)]
async def run(b,tz,iso,mid):
  ctx=await b.new_context(viewport={"width":390,"height":844},timezone_id=tz); pg=await ctx.new_page(); errs=[]; I=[]
  pg.on("pageerror",lambda e: errs.append(str(e)[:150]))
  await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
  await pg.clock.install(time=await pg.evaluate(f"0") or 0)
  # время задаём как местное в нужном поясе: считаем через сам браузер
  await pg.goto("about:blank")
  ms=await pg.evaluate(f"""(()=>{{const [d,t]="{iso}".split("T"),[Y,M,Dd]=d.split("-").map(Number),[h,m,s]=t.split(":").map(Number);
     let x=Date.UTC(Y,M-1,Dd,h,m,s); for(let i=0;i<3;i++){{const o=new Date(x);const lo=Date.UTC(o.getFullYear(),o.getMonth(),o.getDate(),o.getHours(),o.getMinutes(),o.getSeconds());x+=Date.UTC(Y,M-1,Dd,h,m,s)-lo}} return x}})()""")
  await pg.clock.set_fixed_time(ms) if False else None
  await ctx.close(); ctx=await b.new_context(viewport={"width":390,"height":844},timezone_id=tz); pg=await ctx.new_page()
  pg.on("pageerror",lambda e: errs.append(str(e)[:150]))
  await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
  await pg.clock.install(time=ms/1000)
  await pg.goto("http://localhost:8765/?demo&lang=ru"); await pg.clock.run_for(2500)
  await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
  async def scan(w):
    t=await pg.evaluate("document.body.innerText")
    for x in BAD:
      if x in t: i=t.index(x); I.append(f"{w}:{x}:{t[max(0,i-40):i+15]!r}")
  h0=await pg.evaluate("document.querySelector('.top h1').textContent")
  await scan("today0")
  if mid:
    await pg.clock.run_for(130000); await pg.wait_for_timeout(400)
    h1=await pg.evaluate("document.querySelector('.top h1').textContent")
    tk=await pg.evaluate("(()=>{const d=new Date();return d.getDate()})()")
    if h1==h0 or not h1.startswith(str(tk)): I.append(f"день не сменился {h0!r}→{h1!r} (сейчас {tk})")
    sel=await pg.evaluate("(()=>{const e=document.querySelector('.day.sel, .wd.sel, [aria-current]');return e?e.textContent:''})()")
  for tab in ["history","calendar","profile","today"]:
    await pg.evaluate(f"document.querySelector('.tab[data-tab={tab}]').click()"); await pg.clock.run_for(900); await scan(tab)
    if tab=="calendar":
      for _ in range(14): await pg.evaluate("(document.querySelector('.cm-p, #cal-prev, [aria-label=\"Предыдущий месяц\"]')||{click(){}}).click()"); await pg.clock.run_for(120)
      await scan("cal-back")
      for _ in range(16): await pg.evaluate("(document.querySelector('.cm-n, #cal-next, [aria-label=\"Следующий месяц\"]')||{click(){}}).click()"); await pg.clock.run_for(120)
      await scan("cal-fwd")
  # неделя назад и вперёд на «Сегодня»
  for _ in range(6): await pg.evaluate("(document.querySelector('#wk-prev, .wk-prev')||{click(){}}).click()"); await pg.clock.run_for(150)
  await scan("week-back")
  st=await pg.evaluate("(()=>{const P=__porsiya;return [JSON.stringify(P.streakInfo()), JSON.stringify(P.planInfo() && P.planInfo().stage), JSON.stringify(P.weightTrend())]})()")
  for s in st:
    if "null"!=s and any(x in s for x in ["NaN","Infinity"]): I.append("calc:"+s[:120])
  if len(sys.argv)>1 and sys.argv[1]=="shot": await pg.evaluate("document.querySelector('.tab[data-tab=today]').click()"); await pg.clock.run_for(800); await pg.screenshot(path=f"/tmp/tz_{tz.replace('/','_')}_{iso[:10]}.png")
  print(tz, iso, "OK" if not I and not errs else "FAIL", I[:5], errs[:3]); sys.stdout.flush()
  await ctx.close(); return not I and not errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); bad=0
    for c in CASES: bad+= not await run(b,*c)
    print("FAILS",bad); await b.close()
asyncio.run(main())
