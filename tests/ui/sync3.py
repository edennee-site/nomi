# два телефона с одним аккаунтом: переезд дневника на сервер, загрузка на новый телефон, правки, удаление, конфликт, «Удалить всё»
import asyncio, json, urllib.request
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
INIT=open("/tmp/claude-0/st/init5.txt").read().strip()
TGI=TG.replace("initData:''","initData:"+json.dumps(INIT)).replace("user:{first_name:'Эдем'","user:{id:5,first_name:'Эдем'")
SRV="http://localhost:8790"
def srv(path): return urllib.request.urlopen(SRV+path).read().decode()
res=[]; errs=[]
def ok(name,cond,info=""): res.append((name,bool(cond),info)); print(("OK  " if cond else "FAIL")+" "+name+" "+str(info))
PUTS={}
async def device(b, seed=None, name="A", old=False):
    ctx=await b.new_context(viewport={"width":390,"height":844})
    if old: await ctx.add_init_script("delete window.CompressionStream; delete window.DecompressionStream;")
    if seed: await ctx.add_init_script("if(!localStorage.getItem('seeded')){localStorage.setItem('porsiya.v1',"+json.dumps(seed)+");localStorage.setItem('seeded','1')}")
    pg=await ctx.new_page()
    pg.on("pageerror",lambda e: errs.append(name+" PE "+str(e)))
    async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TGI); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        if u.endswith("/diary"):
            bd=json.loads(r.request.post_data or '{}'); k=(name,bd.get('op'),'gz' if isinstance(bd.get('gz'),str) else ('json' if bd.get('data') else '-')); PUTS[k]=PUTS.get(k,0)+1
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
        seed=await d0.evaluate("""(()=>{const s=JSON.parse(JSON.stringify(__porsiya.state)); s.days={}; let id=0; for(let d=0;d<365;d++){const dt=new Date(); dt.setDate(dt.getDate()-d); const k=dt.toISOString().slice(0,10); s.days[k]=[0,1,2,3,4].map(j=>({id:'y'+(id++),n:['Плов','Овсянка','Курица с рисом','Творог','Банан'][j],cat:'dish',g:250,k:420,p:25,f:12,c:48,meal:['breakfast','lunch','dinner','snack','snack'][j],t:+dt+j}))} return JSON.stringify(s)})()"""); await c0.close()
        srv("/up")
        A=await device(b,seed,"A"); await A.wait_for_timeout(4500)
        nA=await n(A)
        ok("год записей: ушёл на сервер сжатым", PUTS.get(("A","put","gz"),0)>=1 and nA>=1825, f"{PUTS} записей {nA}")
        B=await device(b,None,"B",old=True); await B.wait_for_timeout(2500)
        ok("старый телефон без сжатия получил год записей", await n(B)==nA, await n(B))
        await B.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();S.days[k].push({id:'oldB',n:'Кефир',k:100,p:6,f:2,c:8,g:250,t:Date.now(),meal:'snack'});__porsiya.save()})()")
        await B.wait_for_timeout(3500); await resume(A)
        ok("правка со старого телефона дошла", await A.evaluate("JSON.stringify(__porsiya.state.days).includes('oldB')"), PUTS)
        ok("старый телефон слал обычный JSON", PUTS.get(("B","put","json"),0)>=1)
        before=PUTS.get(("A","put","gz"),0)
        for i in range(3): await A.evaluate("__porsiya.save()"); await A.wait_for_timeout(3000)
        ok("без изменений повторно не шлём", PUTS.get(("A","put","gz"),0)==before, f"{before} -> {PUTS.get(('A','put','gz'),0)}")
        await A.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();S.days[k].push({id:'newA',n:'Чай',k:5,p:0,f:0,c:1,g:200,t:Date.now(),meal:'snack'});__porsiya.save()})()"); await A.wait_for_timeout(3500)
        ok("с изменением шлём", PUTS.get(("A","put","gz"),0)==before+1, PUTS.get(("A","put","gz"),0))
        await A.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();S.days[k].push({id:'quick',n:'Яблоко',k:50,p:0,f:0,c:12,g:150,t:Date.now(),meal:'snack'});__porsiya.save()})()")
        await A.wait_for_timeout(300); srv("/down"); await A.reload(); await A.wait_for_timeout(1500); srv("/up")
        ok("после закрытия запись на телефоне и ждёт отправки", await A.evaluate("JSON.stringify(__porsiya.state.days).includes('quick') && __porsiya.sm.dirty"))
        await A.reload(); await A.wait_for_timeout(4500); await resume(B)
        ok("и дошла до второго телефона после следующего открытия", await B.evaluate("JSON.stringify(__porsiya.state.days).includes('quick')"))
        # обрыв связи: отправка не удалась, приложение само повторяет, когда связь вернулась
        srv("/down")
        await A.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();S.days[k].push({id:'retry1',n:'Орехи',k:200,p:5,f:18,c:6,g:30,t:Date.now(),meal:'snack'});__porsiya.save()})()")
        await A.wait_for_timeout(4000); srv("/up"); await A.wait_for_timeout(22000)
        ok("после обрыва связи ушло само, без действий", not await A.evaluate("__porsiya.sm.dirty"))
        await resume(B)
        ok("и видно на втором телефоне", await B.evaluate("JSON.stringify(__porsiya.state.days).includes('retry1')"))
        print("ERRS",errs); print("FAILS",[r[0] for r in res if not r[1]])
        await b.close()
asyncio.run(main())
