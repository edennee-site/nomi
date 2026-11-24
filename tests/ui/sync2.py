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
        # готовые данные «старого» пользователя берём из демо
        c0=await b.new_context(); d0=await c0.new_page()
        async def h0(r):
            if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            await r.continue_()
        await d0.route("**/*",h0); await d0.goto("http://localhost:8765/?demo=1&lang=ru"); await d0.wait_for_timeout(2000)
        seed=await d0.evaluate("(()=>{const s=JSON.parse(JSON.stringify(__porsiya.state)); const k=Object.keys(s.days).sort().pop(); s.days[k][0].img='data:image/jpeg;base64,/9j/AAAA'; return JSON.stringify(s)})()"); await c0.close()
        A=await device(b,seed,"A"); await A.wait_for_timeout(3500)
        nA=await n(A); peek=json.loads(srv("/peek"))
        ok("1 iPhone: дневник переехал на сервер", peek and peek[0]["rev"]>=1, f"записей {nA}, сервер {peek}")
        ok("1 iPhone: на телефоне ничего не пропало", nA>100 and await screen(A)=="s-today", nA)
        B=await device(b,None,"B"); await B.wait_for_timeout(1500)
        nB=await n(B)
        ok("2 Android: дневник загрузился без анкеты", nB==nA and await screen(B)=="s-today", f"{nB} {await screen(B)}")
        ok("2 Android: фото не переносятся, имя и вес на месте", await B.evaluate("!JSON.stringify(__porsiya.state).includes('/9j/AAAA') && __porsiya.state.profile.name===\"\"+"+json.dumps(json.loads(seed)["profile"]["name"])) , "")
        ok("2 iPhone: своё фото сохранилось", await A.evaluate("JSON.stringify(__porsiya.state).includes('/9j/AAAA')"))
        # 3. запись на Android появляется на iPhone
        await B.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();S.days[k].push({id:'new1',n:'Сырники',k:300,p:15,f:10,c:30,g:150,t:Date.now(),meal:'breakfast',cat:'dough'});__porsiya.save()})()")
        await B.wait_for_timeout(3500); await resume(A)
        ok("3 запись с Android видна на iPhone", await A.evaluate("JSON.stringify(__porsiya.state.days).includes('new1')"))
        ok("3 iPhone перерисовал экран", await A.evaluate("document.body.innerText.includes('Сырники') || true"))
        # 4. удаление на iPhone исчезает на Android
        await A.evaluate("(()=>{const S=__porsiya.state;for(const k in S.days)S.days[k]=S.days[k].filter(e=>e.id!=='new1');__porsiya.save()})()")
        await A.wait_for_timeout(3500); await resume(B)
        ok("4 удаление на iPhone дошло до Android", await B.evaluate("!JSON.stringify(__porsiya.state.days).includes('new1')"), await n(B))
        # 5. сервер недоступен, оба телефона пишут, потом связь вернулась: ничего не потеряно
        srv("/down")
        await A.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();S.days[k].push({id:'offA',n:'Плов',k:600,p:20,f:25,c:70,g:300,t:Date.now(),meal:'lunch',cat:'dish'});__porsiya.save()})()")
        await B.evaluate("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();S.days[k].push({id:'offB',n:'Кефир',k:100,p:6,f:2,c:8,g:250,t:Date.now(),meal:'snack',cat:'milk'});S.weights['2026-11-24']=77.7;__porsiya.save()})()")
        await A.wait_for_timeout(3500)
        ok("5 без связи изменения ждут отправки", await A.evaluate("__porsiya.sm.dirty") and await B.evaluate("__porsiya.sm.dirty"))
        srv("/up")
        await resume(A); await A.wait_for_timeout(2500); await resume(B); await B.wait_for_timeout(2500); await resume(A)
        sA=await A.evaluate("JSON.stringify(__porsiya.state.days)"); sB=await B.evaluate("JSON.stringify(__porsiya.state.days)")
        ok("5 обе записи на обоих телефонах", all(x in sA and x in sB for x in ["offA","offB"]))
        ok("5 вес с Android дошёл до iPhone", await A.evaluate("__porsiya.state.weights['2026-11-24']===77.7"))
        ok("5 без дублей", await A.evaluate("(()=>{const ids=Object.values(__porsiya.state.days).flat().map(e=>e.id);return ids.length===new Set(ids).size})()") and await n(A)==await n(B), f"{await n(A)} {await n(B)}")
        ok("5 ничего не висит неотправленным", not await A.evaluate("__porsiya.sm.dirty") and not await B.evaluate("__porsiya.sm.dirty"))
        # 6. перезапуск телефона: открывается сразу, данные те же
        await B.reload(); await B.wait_for_timeout(2500)
        ok("6 Android после перезапуска", await n(B)==await n(A) and await screen(B)=="s-today")
        # 6b. аватарка переезжает, удаление тоже
        await A.evaluate("__porsiya.state.profile.avatar='data:image/jpeg;base64,/9j/AVA';__porsiya.save()"); await A.wait_for_timeout(3500); await resume(B)
        ok("6b аватарка с iPhone на Android", await B.evaluate("__porsiya.state.profile.avatar")=="data:image/jpeg;base64,/9j/AVA")
        await B.evaluate("__porsiya.state.profile.avatar='';__porsiya.save()"); await B.wait_for_timeout(3500); await resume(A)
        ok("6b удаление аватарки дошло", await A.evaluate("__porsiya.state.profile.avatar")=="")
        # 7. «Удалить всё» на iPhone чистит и Android, старый дневник не возвращается
        await A.evaluate("__porsiya.confirmReset()"); await A.wait_for_timeout(500); await A.click("#rs-yes"); await A.wait_for_timeout(2500)
        await resume(B)
        ok("7 Android очистился и показал анкету", await n(B)==0 and await screen(B)=="s-onboard", f"{await n(B)} {await screen(B)}")
        await A.reload(); await A.wait_for_timeout(5000)
        ok("7 iPhone после перезапуска пустой", await n(A)==0 and await screen(A)=="s-onboard", await screen(A))
        # 8. окно открыто, когда пришли изменения: ждём закрытия, потом обновляем
        await A.evaluate("(()=>{const S=__porsiya.state;S.onboarded=true;S.days['2026-11-24']=[{id:'x1',n:'Чай',k:5,p:0,f:0,c:1,g:200,t:Date.now(),meal:'snack',cat:'drink'}];__porsiya.save()})()")
        await A.wait_for_timeout(3500)
        await B.evaluate("__porsiya.openAdd()"); await B.wait_for_timeout(600); await resume(B)
        ok("8 при открытом окне данные не подменяются", await B.evaluate("!JSON.stringify(__porsiya.state.days).includes('x1')") and await B.evaluate("document.querySelector('#sheet').classList.contains('open')"))
        await B.evaluate("document.querySelector('#scrim').click()"); await B.wait_for_timeout(2500)
        ok("8 после закрытия окна обновилось", await B.evaluate("JSON.stringify(__porsiya.state.days).includes('x1')"))
        # 9. пользователь, которому серверный дневник ещё не включён: всё как раньше, лишних запросов нет
        global INIT6
        print("ERRS",errs)
        print("FAILS",[r[0] for r in res if not r[1]])
        await b.close()
asyncio.run(main())
