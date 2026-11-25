# Производительность: дневник за год (6 блюд в день, у части миниатюры), время открытия и вкладок,
# долгие задачи, рост памяти после 30 кругов по вкладкам и окнам, переполнение localStorage (записи не теряются).
import asyncio, json, sys, datetime as dt, base64, io, random
from playwright.async_api import async_playwright
from PIL import Image
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
T=dt.date.today(); K=lambda d:(T-dt.timedelta(days=d)).isoformat()
def thumb(seed):
  im=Image.new("RGB",(120,120),(seed*37%255,seed*91%255,seed*13%255)); b=io.BytesIO(); im.save(b,"JPEG",quality=72); return "data:image/jpeg;base64,"+base64.b64encode(b.getvalue()).decode()
TH=[thumb(i) for i in range(20)]
def diary(days, img_days):
  D={}; W={}
  for d in range(days):
    D[K(d)]=[{"id":f"e{d}_{i}","n":random.choice(["Гречка","Курица","Омлет","Творог","Салат","Рис","Банан"]),"k":300+i*20,"p":20,"f":10,"c":30,"g":200,"meal":"bldbsd"[i],"t":i,**({"img":TH[(d+i)%20]} if d<img_days else {})} for i in range(6)]
    if d%3==0: W[K(d)]=80-d*0.01
  return {"v":2,"onboarded":True,"profile":{"name":"Тест","sex":"m","age":30,"height":180,"weight":80,"goal":"lose","train":{"n":3,"min":60,"type":"strength"},"steps":0,"manual":{"on":False,"k":0,"p":0,"f":0,"c":0}},"days":D,"weights":W,"my":[],"combos":[],"recent":[],"settings":{"theme":"auto"},"plan":{"type":"lose","start":83.6,"startDate":K(360),"target":75,"pace":1}}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=["--enable-precise-memory-info","--js-flags=--expose-gc"]); I=[]
    ctx=await b.new_context(viewport={"width":390,"height":844}); pg=await ctx.new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)[:150]))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    st=diary(365, int(sys.argv[1]) if len(sys.argv)>1 else 30); s=json.dumps(st); print("размер дневника", len(s)//1024, "КБ")
    await pg.add_init_script("if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('porsiya.v1',"+json.dumps(s)+")}")
    await pg.evaluate("0")
    await pg.goto("http://localhost:8765/?lang=ru"); 
    t0=await pg.evaluate("performance.now()"); await pg.wait_for_selector(".top h1"); await pg.wait_for_timeout(1500)
    nav=await pg.evaluate("(()=>{const n=performance.getEntriesByType('navigation')[0];return Math.round(n.domContentLoadedEventEnd)})()")
    await pg.evaluate("window.__lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})")
    print("DOMContentLoaded мс", nav)
    times={}
    for t in ["history","calendar","profile","today"]*2:
      a=await pg.evaluate(f"(()=>{{const a=performance.now();document.querySelector('.tab[data-tab={t}]').click();return a}})()")
      await pg.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
      times.setdefault(t,[]).append(round(await pg.evaluate("performance.now()")-a))
      await pg.wait_for_timeout(400)
    print("вкладки мс", times)
    if max(max(v) for v in times.values())>400: I.append(f"медленная вкладка {times}")
    lt=await pg.evaluate("__lt"); print("долгие задачи после загрузки", lt)
    # память: 30 кругов
    async def heap(): await pg.evaluate("window.gc&&gc()"); return await pg.evaluate("performance.memory.usedJSHeapSize/1048576")
    h0=await heap()
    for i in range(30):
      for t in ["history","calendar","profile","today"]: await pg.evaluate(f"document.querySelector('.tab[data-tab={t}]').click()"); await pg.wait_for_timeout(60)
      await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(120); await pg.evaluate("Telegram.WebApp.BackButton._f&&Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(120)
    await pg.wait_for_timeout(1500); h1=await heap(); print(f"память {h0:.1f} → {h1:.1f} МБ")
    if h1-h0>15: I.append(f"растёт память {h0:.1f}->{h1:.1f}")
    nt=await pg.evaluate("(()=>{let n=0;const id=setTimeout(()=>{},0);clearTimeout(id);return id})()"); print("таймеров создано всего", nt)
    # переполнение: забиваем localStorage мусором, затем добавляем запись
    await pg.evaluate("(()=>{let i=0;for(const sz of [100000,10000,1000,100,10,1]){try{for(;;i++)localStorage.setItem('junk'+i,'x'.repeat(sz))}catch(e){}};return i})()")
    await pg.evaluate("__porsiya.openAdd()"); await pg.wait_for_timeout(500); await pg.click("#h-man"); await pg.wait_for_timeout(400)
    await pg.fill("#m-n","Запись при полной памяти"); await pg.fill("#m-k","123"); await pg.click("#sh-foot .btn"); await pg.wait_for_timeout(1500)
    saved=await pg.evaluate("(()=>{try{return localStorage.getItem('porsiya.v1').includes('Запись при полной памяти')}catch(e){return 'err '+e}})()")
    tst=await pg.evaluate("(document.querySelector('#toast')||{}).textContent")
    print("сохранилось при полной памяти:", saved, "| тост:", tst)
    if saved is not True and "Память" not in (tst or ""): I.append("запись молча не сохранилась при полной памяти")
    print("errs", errs); print("ISSUES", I or "none")
    await b.close()
asyncio.run(main())
