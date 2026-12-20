# 2.1.669: пауза задания недели. Строка в окне, окно паузы, карточка на главной, «Продолжить», новая неделя без итогов,
# лесенка и серия не меняются, статистика не считает дни паузы, бот не пишет про задание, слияние двух телефонов.
import asyncio, sys
exec(open("/home/claude/ptest/wktask.py").read().split("async def m():")[0])
from playwright.async_api import async_playwright
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); errs=[]
    for W,H in [(390,844),(360,640)]:
      pg=await (await b.new_context(viewport={"width":W,"height":H},device_scale_factor=2)).new_page(); pg.on("pageerror",lambda e: errs.append(str(e)))
      await pg.add_init_script(TIME)
      async def h(r):
        if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h); await pg.goto("http://127.0.0.1:8765/?demo=1&wk=1&lang=ru"); await pg.wait_for_timeout(2200)
      await pg.add_style_tag(content='.coach,.coach-wrap,.celeb{display:none!important}')
      await pg.evaluate("window.__off=((2-((new Date().getDay()+6)%7)+7)%7)*864e5")  # среда
      await pg.evaluate(GEN,{"goal":"lose","back":28,"log":[1]*7,"fat":[1,0,1,0,1,1,0],"kc":[1,1,0,1,0,1,1],"pro":[1,0,1,1,0,1,0]})
      await pg.evaluate("(()=>{const S=__porsiya.wk.S(); S.wk=null})()")
      await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(400)
      st=await pg.evaluate("JSON.parse(JSON.stringify(__porsiya.wk.state()))")
      ck(st and st.get("it"),"задание выдано")
      await pg.click("#t-wk #wk-open, #t-wk .wk-ln[data-i]"); await pg.wait_for_timeout(700)
      ck(await pg.query_selector("#wk-pz") is not None,"строка паузы в окне")
      await pg.click("#wk-pz"); await pg.wait_for_timeout(600)
      t=N(await pg.inner_text("#sheet")); ck("Пауза до конца недели" in t and "Выполнено" in t,"окно паузы: "+t[:80])
      n=await pg.evaluate("document.querySelectorAll('#sh-body .wk-cd .pz').length"); ck(n==5,f"5 дней паузы со среды: {n}")
      if W==390: await pg.screenshot(path="/tmp/pz/t_p2.png")
      await pg.click("#pz-no"); await pg.wait_for_timeout(500); ck(await pg.query_selector("#wk-pz") is not None,"Отмена вернула окно задания")
      await pg.click("#wk-pz"); await pg.wait_for_timeout(500); await pg.click("#pz-yes"); await pg.wait_for_timeout(800)
      c=N(await pg.inner_text("#t-wk")); ck("Задание на паузе" in c and "Продолжить задание" in c,"карточка паузы: "+c[:60])
      ck(await pg.evaluate("document.querySelectorAll('#t-wk .wk-tl .pz').length")==5,"на линии 5 дней паузы")
      if W==390:
        await pg.evaluate("document.querySelector('#t-wk').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(300); await pg.screenshot(path="/tmp/pz/t_p3.png")
      ok=await pg.evaluate("(()=>{const r=document.querySelector('#t-wk .card').getBoundingClientRect(); return [...document.querySelectorAll('#t-wk .card *')].every(e=>{const b=e.getBoundingClientRect(); return !b.width||(b.right<=r.right+1&&b.left>=r.left-1)})})()")
      ck(ok,"карточка без вылезаний")
      sm=await pg.evaluate("(()=>{const S=__porsiya.wk.S(); return null})()")
      # продолжить и снова пауза
      await pg.click("#wk-pzgo"); await pg.wait_for_timeout(500)
      ck("Задание на паузе" not in N(await pg.inner_text("#t-wk")),"Продолжить вернуло задание")
      await pg.evaluate("(()=>{const S=__porsiya.wk.S(); S.wk.pz=new Date(Date.now()).toISOString().slice(0,10); S.wk.pzAt=Date.now()})()")
      lv0=await pg.evaluate("JSON.stringify(__porsiya.wk.S().wk.lv)"); st0=await pg.evaluate("__porsiya.wk.S().wk.st")
      # следующая неделя
      await pg.evaluate("window.__off+=6*864e5"); await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(500)
      w2=await pg.evaluate("JSON.parse(JSON.stringify(__porsiya.wk.S().wk))")
      last=w2["h"][-1]
      ck(last.get("pz") and not w2.get("pz"),"история с паузой, пауза снята")
      ck(json.dumps(w2["lv"],sort_keys=True)==json.dumps(json.loads(lv0),sort_keys=True),"лесенка не изменилась")
      ck(w2["st"]==st0,"серия не изменилась")
      ck(not w2.get("res"),"итогов за паузу нет")
      ck(w2["w"]>last["w"] and w2.get("it") is not None,"новое задание выдано")
      ck("Задание на паузе" not in N(await pg.inner_text("#t-wk")),"новая неделя без паузы")
      await pg.wait_for_timeout(3200); ck(not await pg.evaluate("document.querySelector('#sheet.open')"),"окно итогов не всплыло")
    print("ERRS",errs[:3]); print("ISSUES", ISSUES or "none")
import json
asyncio.run(m())
