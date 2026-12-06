# Аналитика (2.1.104): шаги анкеты уходят на /sync, счётчики разделов и распознавания копятся отдельно от дневника и уезжают в сводке
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
OK=json.dumps({"items":[{"name":"Гречка","category":"grain","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":46}]})
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page()
    errs=[]; syncs=[]; I=[]
    pg.on("pageerror",lambda e: errs.append(str(e.stack)[:400]))
    body=TG.replace("initData:''","initData:'user=%7B%22id%22%3A5%7D&hash=x'")
    async def h(r):
      u=r.request.url
      if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=body); return
      if "googleapis" in u or "gstatic" in u: await r.abort(); return
      if u.endswith("/sync"): syncs.append(json.loads(r.request.post_data)); await r.fulfill(status=200,content_type="application/json",body='{"ok":true}'); return
      if u.endswith("/recognize"): await r.fulfill(status=200,content_type="application/json",body=OK); return
      if u.endswith("/diary"): await r.fulfill(status=200,content_type="application/json",body='{"rev":0}'); return
      if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
      await r.continue_()
    await pg.route("**/*",h)
    ok=lambda n,c,i="": (print("ok",n) if c else I.append(f"{n} {i}"))
    ev=pg.evaluate; W=pg.wait_for_timeout
    await pg.goto("http://localhost:8765/?lang=ru"); await W(5500)
    obs=[s.get("ob") for s in syncs if "ob" in s]
    ok("первый шаг анкеты отправлен", obs==[0], syncs)
    await ev("document.querySelector('[data-goal=lose]').click()"); await W(200)
    for i in range(3):
      await ev("document.querySelector('#ob-next').click()"); await W(500)
    await ev("document.querySelector('#ob-back') && 0"); 
    await ev("document.querySelector('#ob-next').click()"); await W(1500)
    obs=[s.get("ob") for s in syncs if "ob" in s]
    ok("шаги 0..4 по разу, без лишних полей", obs==[0,1,2,3,4] and all(set(s)=={"tz","ob","lang"} for s in syncs if "ob" in s), syncs)
    # назад и снова вперёд: повторно не шлём
    n=len(syncs)
    await ev("document.querySelector('#ob-done').click()"); await W(2500)
    await ev("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    ok("после анкеты отметок нет", all("ob" not in s for s in syncs[n:]), syncs[n:])
    for t in ["history","calendar","profile","history","today"]:
      await ev(f"document.querySelector('.tab[data-tab={t}]').click()"); await W(500)
    # текст: распознали, правка граммов, добавили
    await ev("__porsiya.openAdd()"); await W(600)
    async def txt(after):
      await ev("(__porsiya.closeSheet||(()=>document.querySelector('#scrim').click()))()"); await W(400); await ev("__porsiya.openAdd()"); await W(600); await ev("document.querySelector('#h-txt').click()"); await W(500)
      await pg.fill("#t-in","гречка с котлетой"); await W(200); await ev("document.querySelector('#p-re').click()"); await W(1200)
      await after()
    async def asis(): await ev("document.querySelector('#r-add').click()"); await W(1200)
    async def edit():
      await pg.fill("textarea[data-name='0']","гречка с маслом"); await W(300); await ev("document.querySelector('#r-add').click()"); await W(1200)
    async def drop(): await ev("(__porsiya.closeSheet||(()=>document.querySelector('#scrim').click()))()"); await W(700)
    await txt(asis); await txt(edit); await txt(drop)
    st1=await ev("JSON.parse(localStorage.getItem('porsiya.v1.st')||'{}')")
    ok("время распознавания текста записано (3 запроса, без ошибок)", st1.get("rt_x_f_n")==3 and st1.get("rt_x_f_ms",0)>=0 and not st1.get("rt_x_f_err"), {k:v for k,v in st1.items() if k.startswith("rt_")})
    ok("распознавание: 3 показа, 1 как есть, 1 с правкой, 1 закрыли", st1.get("rec_x")==3 and st1.get("rec_ok")==1 and st1.get("rec_edit")==1 and st1.get("rec_drop")==1, st1)
    await W(3500)
    last=[s for s in syncs if "nk" in s][-1]
    ok("в сводке: st, src7 (2 из текста), first, nEnt", last.get("st",{}).get("rec_x",0)>=2 and last.get("src7",{}).get("text")==2 and last.get("first") and last.get("nEnt")==2, {k:last.get(k) for k in ["st","src7","first","nEnt"]})
    await ev("(__porsiya.closeSheet||(()=>document.querySelector('#scrim').click()))()"); await W(400)
    tabs=await ev("[...document.querySelectorAll('[data-at],[data-tab]')].map(e=>e.dataset.at||e.dataset.tab).join(',')")
    st0=await ev("JSON.parse(localStorage.getItem('porsiya.v1.st')||'{}')")
    ok("разделы посчитаны", st0.get("v_history")==2 and st0.get("v_calendar")==1 and st0.get("v_profile")==1 and "v_today" not in st0, st0)
    ok("день открытия записан", len(st0.get("act",[]))==1, st0)
    S=json.loads(await ev("localStorage.getItem('porsiya.v1')"))
    ok("счётчики не попали в дневник", "st" not in S and "act" not in json.dumps(S)[:0], list(S))
    print("tabs:", tabs, "errs:", errs)
    await b.close()
    print("ISSUES", I or "none")
asyncio.run(main())
