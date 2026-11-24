# Крайние и испорченные данные профиля/дневника: ищем NaN, Infinity, undefined, отрицательные нормы и падения на всех экранах
import asyncio, json, sys, datetime as dt
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
T=dt.date.today(); K=lambda d: (T+dt.timedelta(days=d)).isoformat()
def base(**p):
  pr={"name":"Тест","avatar":"","sex":"m","age":26,"height":175,"weight":72,"goal":"keep","train":{"n":3,"min":60,"type":"strength"},"steps":0,"manual":{"on":False,"k":0,"p":0,"f":0,"c":0}}; pr.update(p)
  return {"v":2,"onboarded":True,"profile":pr,"days":{K(-i):[{"id":f"e{i}","n":"Каша","k":400,"p":20,"f":10,"c":50,"g":200,"meal":"b","t":1}] for i in range(0,10)},"weights":{K(-i*3):72-i*0.2 for i in range(10)},"my":[],"combos":[],"recent":[],"settings":{"theme":"auto","carry":True}}
C={}
C["min"]=base(weight=30,height=130,age=90,sex="f",goal="lose")
C["max"]=base(weight=250,height=220,age=14,goal="gain",train={"n":14,"min":180,"type":"cardio","days":[0,1,2,3,4,5,6]},steps=30000)
C["man0"]=base(manual={"on":True,"k":0,"p":0,"f":0,"c":0})
C["manbig"]=base(manual={"on":True,"k":99999,"p":9999,"f":9999,"c":9999})
C["manstr"]=base(manual={"on":True,"k":"2000","p":"","f":None,"c":"abc"})
x=base(); x["plan"]={"type":"lose","start":72,"startDate":K(-30),"target":72,"pace":1}; C["planeq"]=x
x=base(); x["plan"]={"type":"lose","start":72,"startDate":K(5),"target":60,"pace":2}; C["planfut"]=x
x=base(); x["plan"]={"type":"gain","start":72,"startDate":K(-400),"target":200,"pace":0}; C["planlong"]=x
x=base(); x["plan"]={"type":"lose","start":72,"startDate":K(-100),"target":50,"pace":9,"brk":{"from":K(-3),"to":K(4)}}; C["planbadpace"]=x
C["corrupt"]=base(age="25",weight=None,height=0,goal="zzz",train={"n":"3","min":None,"type":"yoga"},steps=-500)
x=base(); x["days"][K(0)]=[{"id":"a","n":"x","k":"300","p":None,"f":-5,"c":"NaN","meal":"zz"},{"id":"b","n":None,"k":-200,"p":1e9,"f":0,"c":0}]; C["badent"]=x
x=base(); x["weights"]={K(0):0,K(-1):"70",K(-2):None,K(-50):500}; C["badw"]=x
x=base(); x["days"][K(30)]=[{"id":"fut","n":"Будущее","k":500,"p":1,"f":1,"c":1}]; C["future"]=x
x=base(); x["days"]={}; x["weights"]={}; C["empty"]=x
x=base(); x["profile"]=None; C["noprof"]=x
x=base(); x["game"]={"frozen":"oops"}; C["badgame"]=x
BAD=["NaN","Infinity","undefined","null ","[object"]
async def run(name,state,b):
  ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=1); pg=await ctx.new_page()
  errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)[:120]))
  await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
  await pg.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(state))+")")
  await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1800)
  found=set()
  async def scan(where):
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    t=await pg.evaluate("document.body.innerText + ' ' + [...document.querySelectorAll('[style]')].map(e=>e.getAttribute('style')).join(' ')")
    for w in BAD:
      if w in t: i=t.index(w); found.add(f"{where}:{w}:{t[max(0,i-40):i+20]!r}")
    import re
    for m in re.finditer(r"(−|-)\s?\d[\d\s]*\s?ккал", await pg.evaluate("document.body.innerText")):
      ctxs=t[max(0,m.start()-30):m.end()]
      if "Сверх" not in ctxs and "Перебор" not in ctxs and "перебор" not in ctxs: found.add(f"{where}:neg:{ctxs!r}")
  async def close():
    await pg.evaluate("document.querySelector('.sheet .x, #sh-x') && document.querySelector('.sheet .x, #sh-x').click()"); await pg.wait_for_timeout(500)
    await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
  await scan("today")
  for sel in ["#c-k","#c-p",".qm"]:
    el=await pg.query_selector(sel)
    if el:
      try: await el.click(timeout=1500); await pg.wait_for_timeout(700); await scan("today"+sel); await close()
      except Exception as e: pass
  for tab in ["history","calendar","profile"]:
    await pg.evaluate(f"(document.querySelector('[data-tab=\"{tab}\"]')||{{click(){{}}}}).click()"); await pg.wait_for_timeout(900); await scan(tab)
    if tab=="profile":
      for r in ["#pr-norm","#pr-goal","#pr-plan","#p-norm","[data-p='pw']"]:
        el=await pg.query_selector(r)
        if el:
          try: await el.click(timeout=1500); await pg.wait_for_timeout(700); await scan("prof"+r); await close()
          except Exception: pass
    if tab=="history":
      for r in [".plan-card",".w-card","#h-plan","#wt-card"]:
        el=await pg.query_selector(r)
        if el:
          try: await el.click(timeout=1500); await pg.wait_for_timeout(700); await scan("hist"+r); await close()
          except Exception: pass
  print(name, "OK" if not found and not errs else "FAIL", sorted(found)[:6], errs[:3]); sys.stdout.flush()
  await ctx.close()
  return not found and not errs
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); bad=0
    for n,s in C.items():
      if len(sys.argv)>1 and n not in sys.argv[1:]: continue
      bad+= not await run(n,s,b)
    print("FAILS",bad); await b.close()
asyncio.run(main())
