# 16 «пользователей» одновременно: каждый в своём окне быстро и хаотично жмёт новое (Gemini, тарифы, оплата, лимиты) и старое
import asyncio, json, random, sys, time
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0].replace("initData:''","initData:'query_id=1&user=x&hash=abc'")
TG=TG.replace("CloudStorage:", "openInvoice(l,cb){window.__inv=(window.__inv||0)+1;setTimeout(()=>cb(window.__invSt||'paid'),150+Math.random()*500)},CloudStorage:")
STATE=open("/home/claude/ptest/stress.py").read().split('STATE = """')[1].split('"""')[0]
EXTRA="""()=>{const is=[];const t=[...document.querySelectorAll('#sh-body .tier')];
 if(t.length){const s=t.filter(x=>x.classList.contains('sel'));if(s.length!==1)is.push('tier sel '+s.length);
  const foot=document.querySelector('#sh-foot');const btn=foot.querySelector('#pm-buy,button[disabled]');const on=t.find(x=>x.dataset.tier==='pro').querySelector('.t-now');
  const want=s[0]&&s[0].dataset.tier==='pro'&&!on; if(!!btn!==want && !(btn&&btn.querySelector('.spin')))is.push('foot mismatch sel='+(s[0]&&s[0].dataset.tier)+' btn='+!!btn);}
 if(document.querySelectorAll('#hs-box .ai-card').length>1)is.push('dup ai card');
 if(document.querySelectorAll('#pr-prem-box .ai-card').length>1)is.push('dup profile ai');
 return is;}"""
N=int(sys.argv[1]) if len(sys.argv)>1 else 16; STEPS=int(sys.argv[2]) if len(sys.argv)>2 else 160
async def user(b, k, report):
  rnd=random.Random(k)
  ME={"premium":False,"owner":False,"until":0,"limit":5,"left":rnd.choice([1,2,5]),"stars":100,"free":5,"max":50,"ready":True}
  inv=[0]; inflight=[0]; maxin=[0]; rec=[0]; tiers=[0]; lim=[0]
  ctx=await b.new_context(viewport={"width":rnd.choice([320,375,390,430]),"height":800},has_touch=True,is_mobile=True,color_scheme=rnd.choice(["light","dark"]))
  pg=await ctx.new_page(); errs=[]; found={}
  pg.on("pageerror",lambda e: errs.append(str(e)))
  async def h(r):
    u=r.request.url; H={"Access-Control-Allow-Origin":"*"}
    if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
    if "workers.dev/" in u:
      await asyncio.sleep(rnd.random()*0.6)
      if u.endswith("/me"): await r.fulfill(status=200,content_type="application/json",headers=H,body=json.dumps(ME)); return
      if u.endswith("/invoice"):
        inv[0]+=1; inflight[0]+=1; maxin[0]=max(maxin[0],inflight[0]); await asyncio.sleep(0.2); inflight[0]-=1
        if rnd.random()<0.15: await r.fulfill(status=502,content_type="application/json",headers=H,body='{"error":"invoice"}'); return
        await r.fulfill(status=200,content_type="application/json",headers=H,body='{"link":"https://t.me/$x"}'); return
      if u.endswith("/recognize"):
        rec[0]+=1
        if rnd.random()<0.12: await r.fulfill(status=502,content_type="application/json",headers=H,body='{"error":"upstream"}'); return
        if ME["left"]<=0: await r.fulfill(status=429,content_type="application/json",headers=H,body=json.dumps({"error":"daily_limit" if ME["premium"] else "free_limit","limit":ME["limit"],"premium":ME["premium"]})); return
        ME["left"]-=1
        await r.fulfill(status=200,content_type="application/json",headers=H,body=json.dumps({"items":[{"name":"Рис","grams":200,"kcal":260,"protein":5,"fat":1,"carbs":56}],"left":ME["left"],"limit":ME["limit"],"premium":ME["premium"]})); return
      await r.fulfill(status=200,content_type="application/json",headers=H,body="{}"); return
    if "googleapis" in u or "gstatic" in u: await r.abort(); return
    await r.continue_()
  await pg.route("**/*",h)
  await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(1500)
  st=await pg.evaluate("localStorage.getItem('porsiya.demo')")
  await pg.evaluate("s=>{localStorage.setItem('porsiya.v1',s);sessionStorage.clear()}",st)
  await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(2200)
  await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
  if k%3==0: await pg.emulate_media(reduced_motion="reduce")
  cdp=await ctx.new_cdp_session(pg); await cdp.send("Emulation.setCPUThrottlingRate",{"rate":rnd.choice([1,2,4])})
  async def tap(sel):
    el=await pg.query_selector(sel)
    if el:
      try: await el.click(timeout=600,force=True)
      except Exception: pass
  async def fab():
    await tap("#fab")
  async def photo():
    if await pg.query_selector("#h-cam") or await pg.query_selector("#h-gal"):
      try: await pg.set_input_files("#f-gal","/home/claude/ptest/plate.jpg")
      except Exception: pass
  def paid_now():
    ME.update(premium=True,until=int(time.time()*1000)+30*864e5,limit=50,left=50)
  acts=[
    ("fab",fab),("photo",photo),("recognize",lambda: tap("#p-go")),("retry",lambda: tap("#er-r")),("add",lambda: tap("#r-add")),
    ("retake",lambda: tap("#p-retake")),("plan-note",lambda: tap("#p-plan")),("h-ai",lambda: tap("#h-ai")),("h-plus",lambda: tap("#h-plus")),("er-p",lambda: tap("#er-p")),
    ("tier-pro",lambda: tap("[data-tier=pro]")),("tier-free",lambda: tap("[data-tier=free]")),("buy",lambda: tap("#pm-buy")),("buy2",lambda: pg.evaluate("()=>{const b=document.querySelector('#pm-buy');if(b){b.click();b.click();b.click()}}")),
    ("close",lambda: tap("#sh-close")),("scrim",lambda: tap("#scrim")),("back",lambda: pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()")),
    ("tab-prof",lambda: tap(".tab[data-tab=profile]")),("tab-today",lambda: tap(".tab[data-tab=today]")),("pr-ai",lambda: tap("#pr-ai")),
    ("inv-cancel",lambda: pg.evaluate("window.__invSt='cancelled'")),("inv-paid",lambda: pg.evaluate("window.__invSt='paid'")),
    ("server-paid",lambda: (paid_now(), pg.evaluate("0"))[1]),("new-day",lambda: (ME.update(left=ME["limit"]), pg.evaluate("0"))[1]),
    ("burn",lambda: (ME.update(left=0), pg.evaluate("0"))[1]),
  ]
  async def flow_photo():
    await fab(); await pg.wait_for_timeout(rnd.choice([0,120,400])); await photo(); await pg.wait_for_timeout(rnd.choice([50,300]))
    await tap("#p-go"); await pg.wait_for_timeout(rnd.choice([0,200,900,1600]))
    await tap(rnd.choice(["#r-add","#p-retake","#er-r","#er-p","#sh-close"]))
  async def flow_buy():
    await tap(rnd.choice(["#h-ai","#pr-ai","#h-plus","#p-plan","#er-p"])); await pg.wait_for_timeout(rnd.choice([0,150,500]))
    await tap("[data-tier=pro]"); await pg.wait_for_timeout(rnd.choice([0,60,300])); await tap(rnd.choice(["#pm-buy","[data-tier=free]","#sh-close"]))
  acts += [("flow-photo",flow_photo),("flow-buy",flow_buy)]
  W=[4,4,4,2,2,2,2,3,2,2,4,4,3,2,3,2,3,3,3,3,1,1,1,1,1,14,8]
  for i in range(STEPS):
    name,fn=rnd.choices(acts,W)[0]
    # «оплачено» в Telegram: сервер узнаёт о платеже
    try: await fn()
    except Exception as e: pass
    if name in("buy","buy2","flow-buy"): 
      st_=await pg.evaluate("window.__invSt||'paid'")
      if st_=="paid": paid_now()
    await pg.wait_for_timeout(rnd.choice([0,30,80,200,450]))
    try:
      iss=await pg.evaluate(STATE)+await pg.evaluate(EXTRA)
    except Exception as e: iss=["eval "+str(e)[:60]]
    for x in iss: found.setdefault(x,[]).append(name)
    if await pg.query_selector("#sh-body .tier"): tiers[0]+=1
    if await pg.query_selector("#h-plus"): lim[0]+=1
  # покой и финальная проверка
  for _ in range(4): await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(600)
  await pg.wait_for_timeout(1200)
  fin=await pg.evaluate(STATE)+await pg.evaluate(EXTRA)
  report[k]={"errs":errs[:5],"issues":{x:v[-6:] for x,v in found.items()},"final":fin,"inv":inv[0],"maxInflight":maxin[0],"prem":ME["premium"],"rec":rec[0],"tiers":tiers[0],"lim":lim[0]}
  await ctx.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); report={}
    sem=asyncio.Semaphore(8)
    async def run(k):
      async with sem: await user(b,k,report)
    await asyncio.gather(*[run(k) for k in range(N)])
    bad=0
    for k,r in sorted(report.items()):
      flag = r["errs"] or r["issues"] or r["final"] or r["maxInflight"]>1
      bad+=bool(flag)
      if flag: print(k, json.dumps(r,ensure_ascii=False)[:600])
    print("rec",sum(r["rec"] for r in report.values()),"tier-steps",sum(r["tiers"] for r in report.values()),"limit-screens",sum(r["lim"] for r in report.values()))
    print(f"users {N}, with problems {bad}; invoices total {sum(r['inv'] for r in report.values())}, premium at end {sum(r['prem'] for r in report.values())}")
    await b.close()
asyncio.run(main())
