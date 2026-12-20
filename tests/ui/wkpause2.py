# 2.1.674: пауза задания недели, крайние случаи: задание выполнено задним числом во время паузы (пауза снимается сама,
# неделя удачная с итогами), из двух заданий одно выполнено (засчитывается в лесенку), бот на паузе не пишет про задание.
import asyncio, sys, json
exec(open("/home/claude/ptest/wktask.py").read().split("async def m():")[0])
from playwright.async_api import async_playwright
async def setup(b):
  pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
  await pg.add_init_script(TIME)
  async def h(r):
    if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
    if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
    await r.continue_()
  await pg.route("**/*",h); await pg.goto("http://127.0.0.1:8765/?demo=1&wk=1&lang=ru"); await pg.wait_for_timeout(2200)
  await pg.evaluate("window.__off=((2-((new Date().getDay()+6)%7)+7)%7)*864e5")  # среда
  await pg.evaluate(GEN,{"goal":"lose","back":28,"log":[1]*7,"fat":[1,0,1,0,1,1,0],"kc":[1,1,0,1,0,1,1],"pro":[1,0,1,1,0,1,0]})
  await pg.evaluate("(()=>{const S=__porsiya.wk.S(); S.wk=null})()"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(300)
  return pg,errs
SETIT="(it)=>{const S=__porsiya.wk.S(); S.wk.it=it.map(x=>Object.assign({},x)); S.wk.from=S.wk.w; S.wk.bx=null; S.wk.h=S.wk.h.filter(h=>h.w<S.wk.w); S.wk.lv={}; S.wk.pz=new Date(Date.now()+(window.__off||0)).toISOString().slice(0,10); S.wk.pzAt=Date.now()}"
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); E=[]
    # 1. выполнено задним числом во время паузы
    pg,errs=await setup(b); E+=errs
    await pg.evaluate(SETIT,[{"m":"log","n":6}]); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(300)
    ck(await pg.evaluate("__porsiya.wk.pz()"),"1: пауза включена")
    ck("Задание на паузе" in N(await pg.inner_text("#t-wk")),"1: карточка паузы")
    sm=await pg.evaluate("__porsiya.wk.sum()"); ck(sm and sm.get("pz")==1 and sm.get("it")==[],"1: бот на паузе без задания")
    await pg.evaluate("(()=>{__porsiya.wk.S().wk.it[0].n=2})()"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(300)
    ck(not await pg.evaluate("__porsiya.wk.pz()"),"1: выполнено, паузы нет")
    ck("Задание на паузе" not in N(await pg.inner_text("#t-wk")),"1: карточка не на паузе")
    await pg.evaluate("window.__off+=5*864e5"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(400)
    w=await pg.evaluate("JSON.parse(JSON.stringify(__porsiya.wk.S().wk))"); last=w["h"][-1]
    ck(last.get("ok") and not last.get("pz"),f"1: неделя удачная, без паузы в истории {last}")
    ck(w.get("res")==last["w"],"1: итоги недели будут показаны")
    ck((w["lv"].get("log") or {}).get("w")==1,f"1: лесенка засчитала удачу {w['lv']}")
    ck(not w.get("pz"),"1: пауза снята")
    # 2. два задания, одно выполнено
    pg,errs=await setup(b); E+=errs
    await pg.evaluate(SETIT,[{"m":"log","n":2},{"m":"kcal","n":6}]); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(300)
    ck(await pg.evaluate("__porsiya.wk.pz()"),"2: пауза включена (одно не выполнено)")
    st0=await pg.evaluate("__porsiya.wk.S().wk.st")
    await pg.evaluate("window.__off+=5*864e5"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(400)
    w=await pg.evaluate("JSON.parse(JSON.stringify(__porsiya.wk.S().wk))"); last=w["h"][-1]
    ck(last.get("pz"),"2: неделя на паузе в истории")
    ck((w["lv"].get("log") or {}).get("w")==1,f"2: выполненное засчитано {w['lv']}")
    ck(not (w["lv"].get("kcal") or {}).get("f"),f"2: невыполненное без неудачи {w['lv']}")
    ck(w["st"]==st0 and not w.get("res"),"2: серия та же, итогов нет")
    pr=await pg.evaluate("__porsiya.wk.pair()"); ck(pr["wkp"]["t"]==[],f"2: бот в итогах прошлой недели без задания {pr['wkp']['t']}")
    # 3. было дополнительное, основное «развыполнилось» (удалил еду), пауза; потом основное снова выполнено
    pg,errs=await setup(b); E+=errs
    await pg.evaluate(SETIT,[{"m":"log","n":2}])
    await pg.evaluate("(()=>{const W=__porsiya.wk.S().wk; W.pz=null; W.bx={m:'kcal',n:2,from:W.w,nt:1}; W.it[0].n=6})()"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(300)
    await pg.click("#wk-open") if await pg.query_selector("#wk-open") else await pg.click("#t-wk .card"); await pg.wait_for_timeout(500)
    ck(await pg.query_selector("#wk-pz") is not None,"3: можно поставить на паузу, когда основное не выполнено")
    await pg.click("#wk-pz"); await pg.wait_for_timeout(500); await pg.click("#pz-yes"); await pg.wait_for_timeout(700)
    ck(await pg.evaluate("__porsiya.wk.pz()"),"3: пауза включена")
    ck("Дополнительное" not in N(await pg.inner_text("#t-wk")),"3: на паузе дополнительного не видно")
    await pg.evaluate("(()=>{__porsiya.wk.S().wk.it[0].n=2})()"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(300)
    ck(not await pg.evaluate("__porsiya.wk.pz()"),"3: основное снова выполнено, паузы нет")
    await pg.evaluate("window.__off+=5*864e5"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(400)
    w=await pg.evaluate("JSON.parse(JSON.stringify(__porsiya.wk.S().wk))"); last=w["h"][-1]
    ck(last.get("ok") and not last.get("pz"),f"3: неделя засчитана {last.get('ok')} {last.get('pz')}")
    # 4. пауза, неделя закончилась, понедельник ещё до пересчёта: бот не пишет про задание
    pg,errs=await setup(b); E+=errs
    await pg.evaluate(SETIT,[{"m":"log","n":6}])
    sm=await pg.evaluate("__porsiya.wk.sum()"); ck(sm and sm.get("it")==[],"4: сводка без задания на паузе")
    await pg.evaluate("window.__off+=5*864e5")
    pr=await pg.evaluate("__porsiya.wk.pair()"); ck(pr["wkp"]["t"]==[],f"4: в понедельник до пересчёта прошлая неделя без задания {pr['wkp']['t']}")
    await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(400)
    pr=await pg.evaluate("__porsiya.wk.pair()"); ck(pr["wkp"]["t"]==[],"4: и после пересчёта тоже")
    await pg.wait_for_timeout(3000); ck(not await pg.evaluate("document.querySelector('#sheet.open')"),"4: окно итогов за паузу не всплыло")
    print("ERRS",E[:3]); print("ISSUES", ISSUES or "none")
asyncio.run(m())
