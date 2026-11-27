# Задание недели: два телефона (слияние S.wk) и испорченные данные (27.11)
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
I=[]; ok=lambda n,c,i="": (print("ok",n) if c else (I.append(f"{n} {i}"), print("FAIL",n,i)))
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e.stack)[:300]))
    async def h(r):
      if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&wk=1&lang=ru"); await pg.wait_for_timeout(2500)
    await pg.add_style_tag(content='.coach,.coach-wrap,.celeb{display:none!important}')
    M="""(a)=>{const S=__porsiya.wk.S(); const base=JSON.parse(JSON.stringify(S)); const L=Object.assign(JSON.parse(JSON.stringify(base)),{wk:a[0]}), R=Object.assign(JSON.parse(JSON.stringify(base)),{wk:a[1]}); if(a[0]===null) delete L.wk; if(a[1]===null) delete R.wk; return __porsiya.svMerge(L,R).wk||null}"""
    A={"w":"2026-11-23","from":"2026-11-23","it":[{"m":"fat","n":3}],"lv":{},"h":[],"st":0}
    B={"w":"2026-11-30","from":"2026-11-30","it":[{"m":"pro","n":2}],"lv":{},"h":[],"st":0}
    r=await pg.evaluate(M,[A,B]); ok("новее неделя на сервере побеждает", r and r["w"]=="2026-11-30")
    r=await pg.evaluate(M,[B,A]); ok("новее неделя на телефоне побеждает", r and r["w"]=="2026-11-30")
    C=dict(B,it=[{"m":"kcal","n":3}],rs="2026-11-23",res="2026-11-23",bx={"m":"fat","n":2,"from":"2026-12-02","nt":1})
    D=dict(B,it=[{"m":"pro","n":2}],res="2026-11-23",bx={"m":"fat","n":2,"from":"2026-12-02","nt":0})
    r=await pg.evaluate(M,[C,D]); ok("та же неделя: задание с сервера, отметки телефона сохранены", r and r["it"][0]["m"]=="pro" and r.get("rs")=="2026-11-23" and r["bx"]["nt"]==1, r)
    r=await pg.evaluate(M,[None,B]); ok("на телефоне задания нет → с сервера", r and r["w"]=="2026-11-30")
    r=await pg.evaluate(M,[A,None]); ok("на сервере нет → с телефона", r and r["w"]=="2026-11-23")
    # испорченные данные: ни ошибок, ни мусора, задание выдаётся заново
    BAD=['"мусор"','[]','5','{"lv":"x","h":"y","it":"z","w":"не дата"}','{"w":"2026-11-30","it":[{"m":"nope","n":3}]}','{"w":"2026-11-30","it":[{"m":"fat","n":"x"}],"h":[null,1,{"w":"2026-11-23","it":[]},{"w":"2026-11-23","it":[{"m":"fat","n":2,"g":1}]}],"lv":{"fat":{"n":99},"zz":{"n":2},"pro":null},"bx":{"m":"x"},"res":5}','{"w":null,"it":null,"h":[{"w":"2026-11-23","from":"bad","it":[{"m":"kcal","n":4,"g":2}],"ok":false}],"lv":{"kcal":{"n":"4","w":"1"}}}']
    for x in BAD:
      await pg.evaluate("(x)=>{const S=__porsiya.wk.S(); S.wk=JSON.parse(x); document.querySelector('#t-wk')._h=''; __porsiya.wk.render();}",x); await pg.wait_for_timeout(300)
      st=await pg.evaluate("__porsiya.wk.state()"); tx=await pg.inner_text("#t-wk")
      good=isinstance(st,dict) and isinstance(st.get("it"),list) and all(i["m"] in ["log","kcal","enough","pro","fat","sweet"] and 1<=i["n"]<=6 for i in st["it"]) and all(2<=v["n"]<=6 for v in st["lv"].values())
      ok("испорчено "+x[:40], good and not any(w in tx for w in ["undefined","NaN","null"]), json.dumps(st)[:200])
    ok("без ошибок страницы", not errs, errs)
    await b.close()
  print("ISSUES", I or "none")
asyncio.run(main())
