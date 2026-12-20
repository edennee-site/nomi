import asyncio
import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); from wkshare_base import *
ISS=[]
def ck(c,m):
  if not c: ISS.append(m); print("FAIL",m)
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await page(b,"light",url="?demo=1&lang=ru")
    keys=await pg.evaluate("(()=>{const d=__porsiya.ws.data();const r=[];for(let i=-1;i<7;i++){const x=new Date(d.mon);x.setDate(x.getDate()+i);r.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0'))}return r})()")
    pre,wk=keys[0],keys[1:]
    W="(o)=>{const S=__porsiya.wk.S(); for(const k of Object.keys(S.weights)) if(k>=o.a&&k<=o.b) delete S.weights[k]; for(const k of Object.keys(S.weights)) if(o.nobefore && k<o.a) delete S.weights[k]; Object.assign(S.weights,o.set); return __porsiya.ws.data().dw}"
    ck(await pg.evaluate(W,{"a":pre,"b":wk[6],"set":{},"nobefore":False}) is None or True,"")
    r=await pg.evaluate(W,{"a":wk[0],"b":wk[6],"set":{},"nobefore":False}); ck(r is None,f"нет взвешиваний в неделе → без строки: {r}")
    r=await pg.evaluate(W,{"a":pre,"b":wk[6],"set":{pre:80,wk[3]:79.4},"nobefore":False}); ck(r is None,f"до недели 80, в неделе 79,4 → без строки: {r}")
    r=await pg.evaluate(W,{"a":pre,"b":wk[6],"set":{wk[1]:80,wk[5]:80.3},"nobefore":True}); ck(r==0.3,f"только в неделе 80 → 80,3: {r}")
    r=await pg.evaluate(W,{"a":pre,"b":wk[6],"set":{wk[2]:80},"nobefore":True}); ck(r is None,f"одно взвешивание без прошлого → без строки: {r}")
    r=await pg.evaluate(W,{"a":pre,"b":wk[6],"set":{pre:83,wk[2]:80,wk[5]:80},"nobefore":False}); ck(r==0,f"без изменений → 0: {r}")
    # дата будущей недели не попадает
    rng=await pg.evaluate("[__porsiya.ws.range(new Date(2026,10,30),new Date(2026,11,6)),__porsiya.ws.range(new Date(2026,11,7),new Date(2026,11,13))]")
    ck(rng==["30 ноября – 6 декабря","7–13 декабря"],f"даты {rng}")
    # нет записей
    await pg.evaluate("(ks)=>{const S=__porsiya.wk.S(); ks.forEach(k=>delete S.days[k])}",wk)
    ck(await pg.evaluate("__porsiya.ws.data()") is None,"нет записей → null")
    await pg.evaluate("document.querySelector('[data-tab=history]').click()"); await pg.wait_for_timeout(500)
    await pg.click("#ws-open"); await pg.wait_for_timeout(600)
    ck(not await pg.evaluate("document.querySelector('#sheet.open')"),"окно не открылось без записей")
    t=await pg.evaluate("document.querySelector('.toast')&&document.querySelector('.toast').textContent"); ck(t and "записей нет" in t,f"тост {t}")
    print("ISSUES",ISS or "none")
asyncio.run(m())
