# два телефона с одним аккаунтом: переезд дневника на сервер, загрузка на новый телефон, правки, удаление, конфликт, «Удалить всё»
import asyncio, json, urllib.request
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
INIT=open("/tmp/claude-0/st/init6.txt").read().strip()
TGI=TG.replace("initData:''","initData:"+json.dumps(INIT)).replace("user:{first_name:'Эдем'","user:{id:6,first_name:'Эдем'")
SRV="http://localhost:8790"
def srv(path): return urllib.request.urlopen(SRV+path).read().decode()
res=[]; errs=[]; CALLS=[]
def ok(name,cond,info=""): res.append((name,bool(cond),info)); print(("OK  " if cond else "FAIL")+" "+name+" "+str(info))
async def device(b, seed=None, name="A"):
    ctx=await b.new_context(viewport={"width":390,"height":844})
    if seed: await ctx.add_init_script("if(!localStorage.getItem('seeded')){localStorage.setItem('porsiya.v1',"+json.dumps(seed)+");localStorage.setItem('seeded','1')}")
    pg=await ctx.new_page()
    pg.on("pageerror",lambda e: errs.append(name+" PE "+str(e)))
    async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TGI); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        if u.endswith("/diary"):
            CALLS.append(1)
            try:
                resp=await r.fetch(url=SRV+"/diary"); await r.fulfill(response=resp)
            except Exception as e: await r.abort()
            return
        if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
        await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?lang=ru"); await pg.wait_for_timeout(2500)
    return pg
async def n(pg): return await pg.evaluate("Object.values(__porsiya.state.days).reduce((a,b)=>a+b.length,0)")
async def screen(pg): return await pg.evaluate("document.querySelector('.screen.active')?.id")
async def resume(pg):
    await pg.evaluate("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    await pg.wait_for_timeout(5200)
    await pg.evaluate("Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    await pg.wait_for_timeout(1500)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        c0=await b.new_context(); d0=await c0.new_page()
        async def h0(r):
            if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            await r.continue_()
        await d0.route("**/*",h0); await d0.goto("http://localhost:8765/?demo=1&lang=ru"); await d0.wait_for_timeout(2000)
        seed=await d0.evaluate("JSON.stringify(__porsiya.state)"); await c0.close()
        A=await device(b,seed,"A"); await A.wait_for_timeout(2000)
        nA=await n(A)
        for i in range(3):
            await A.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();S.days[k].push({id:'o'+Date.now(),n:'Чай',k:5,p:0,f:0,c:1,g:200,t:Date.now(),meal:'snack',cat:'drink'});__porsiya.save()})()")
            await A.wait_for_timeout(3000)
        await resume(A)
        ok("выключено: данные на месте", await n(A)==nA+3 and await screen(A)=="s-today", await n(A))
        ok("выключено: один запрос и тишина", len(CALLS)==1, len(CALLS))
        ok("выключено: на сервере ничего", all(r["uid"]!=6 for r in json.loads(srv("/peek"))), srv("/peek"))
        print("ERRS",errs); print("FAILS",[r[0] for r in res if not r[1]])
        await b.close()
asyncio.run(main())

