import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},has_touch=True)).new_page(); errs=[]; F=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
        ev=pg.evaluate
        async def setup(day_off=0):
            await ev("""(off)=>{const S=__porsiya.state; S.my=[]; S.combos=[]; const d=new Date(); d.setDate(d.getDate()-off); const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); const t=+d;
              S.days[k]=[{id:'b1',n:'Каша',cat:'dish',g:250,k:220,p:8,f:5,c:38,meal:'breakfast',t:t-3e6},{id:'b2',n:'Банан',cat:'fruit',g:120,k:107,p:1,f:0,c:27,meal:'breakfast',t:t-3e6+1},
              {id:'s1',n:'Курт',cat:'dish',g:47,k:56,p:8,f:2,c:1,meal:'snack',t:t-6e4},{id:'l1',n:'Протеин',cat:'dish',q:2,k:230,p:46,f:2,c:6,meal:'lunch',t:t-2e6}]; localStorage.setItem('porsiya.demo',JSON.stringify(S)); return k}""", day_off)
            await pg.reload(); await pg.wait_for_timeout(1300); await ev("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
        clr=lambda: ev("document.querySelectorAll('.celeb,.ach-ban,.coach').forEach(e=>e.remove())")
        star=lambda m: ev(f"(()=>{{const b=document.querySelector('.mg-save[data-save={m}]'); return b? b.classList.contains('on'):'none'}})()")
        my=lambda: ev("JSON.stringify(__porsiya.state.my.map(x=>[x.n,x.g,Math.round(x.k)]))")
        def chk(c,msg):
            if not c: F.append(msg)
        await setup()
        # одиночное блюдо: вкл/выкл/отмена
        chk(await star("snack")==False,"snack star should be empty")
        await pg.click(".mg-save[data-save=snack]"); await pg.wait_for_timeout(500); await clr()
        chk(await star("snack")==True,"snack on after tap"); chk(await my()=='[["Курт",47,119]]',"my after add "+await my())
        await pg.click(".mg-save[data-save=snack]"); await pg.wait_for_timeout(400)
        chk(await star("snack")==False,"snack off"); chk(await my()=='[]',"my empty after remove")
        u=await pg.query_selector(".toast button"); chk(bool(u),"undo button"); 
        if u: await u.click(); await pg.wait_for_timeout(500)
        chk(await star("snack")==True,"undo restores star"); chk(await my()=='[["Курт",47,119]]',"undo restores my")
        # быстрый двойной тап
        await ev("document.querySelector('.mg-save[data-save=snack]').click(); document.querySelector('.mg-save[data-save=snack]')?.click()"); await pg.wait_for_timeout(500); await clr()
        n=await ev("__porsiya.state.my.filter(x=>x.n==='Курт').length"); chk(n<=1,"duplicates after double tap: "+str(n))
        # набор
        await pg.click(".mg-save[data-save=breakfast]"); await pg.wait_for_timeout(600)
        chk(await ev("!!document.querySelector('#cb-save')"),"combo sheet open")
        await pg.click("#cb-save"); await pg.wait_for_timeout(800); await clr()
        chk(await star("breakfast")==True,"breakfast filled after combo save"); chk(await ev("__porsiya.state.combos.length")==1,"1 combo")
        await pg.click(".mg-save[data-save=breakfast]"); await pg.wait_for_timeout(400)
        chk(await star("breakfast")==False,"combo removed"); chk(await ev("__porsiya.state.combos.length")==0,"0 combos")
        u=await pg.query_selector(".toast button")
        if u: await u.click(); await pg.wait_for_timeout(500)
        chk(await ev("__porsiya.state.combos.length")==1,"combo undo")
        # порция без граммов через карточку записи
        await pg.click(".item[data-id=l1]"); await pg.wait_for_timeout(700)
        chk(await ev("document.querySelector('#pe-fav').classList.contains('on')")==False,"pe-fav initially off")
        await pg.click("#pe-fav"); await pg.wait_for_timeout(900)
        chk(await ev("document.querySelector('#pe-fav').classList.contains('on')")==True,"pe-fav on")
        m=json.loads(await ev("JSON.stringify(__porsiya.state.my.find(x=>x.n==='Протеин'))"))
        chk(m and m['g']==0 and round(m['k'])==115,"portion saved per 1 portion: "+json.dumps(m))
        # переименование меняет состояние звезды
        print("overlays after first fav:", await ev("[...document.querySelectorAll('.celeb,.ach-ban,.toast')].map(e=>e.className+':'+getComputedStyle(e).opacity)"))
        await pg.fill("#pe-n","Протеин шоколадный"); await pg.wait_for_timeout(200)
        chk(await ev("document.querySelector('#pe-fav').classList.contains('on')")==False,"rename -> star off")
        print("fav state before 2nd:", await ev("[document.querySelector('#pe-fav').className, document.querySelector('#pe-n').value, (()=>{const r=document.querySelector('#pe-fav').getBoundingClientRect(); const e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2); const c=e&&e.closest('[class]'); return [Math.round(r.x),Math.round(r.y),e&&e.tagName, c&&c.className, e&&e.closest('#pe-fav')?'IN BUTTON':'NOT button', (e&&e.closest('.toast,.ach-ban,.celeb'))?.className]})()]"))
        await pg.wait_for_timeout(900)
        await pg.click("#pe-fav"); await pg.wait_for_timeout(400)
        print("after 2nd:", await ev("[JSON.stringify(__porsiya.state.my.map(x=>x.n)), !!document.querySelector('#pe-fav'), document.querySelector('#pe-fav')?.className, document.querySelector('#sh-title')?.textContent]"))
        chk(await ev("!!__porsiya.state.my.find(x=>x.n==='Протеин шоколадный')"),"renamed saved")
        await pg.click("#sh-close"); await pg.wait_for_timeout(700)
        # удаление из Моих блюд в окне добавления -> звезда гаснет
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(800)
        print("before add-sheet", F, await ev("[...document.querySelectorAll('#sh-body .fitem')].map(e=>e.innerText.split('\\n')[0])"))
        await pg.click("#sh-body .fitem >> nth=3", timeout=5000); await pg.wait_for_timeout(600)
        d=await pg.query_selector("#po-del"); chk(bool(d),"po-del exists")
        if d: await d.click(); await pg.wait_for_timeout(500)
        await pg.click("#sh-close"); await pg.wait_for_timeout(800)
        chk(await star("snack")==False,"star off after delete from my dishes: "+str(await star("snack")))
        # прошлый день
        await setup(3)
        await ev("(()=>{const d=new Date(); d.setDate(d.getDate()-3); const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); document.querySelector('[data-k=\"'+k+'\"],[data-day=\"'+k+'\"]')?.click();})()"); await pg.wait_for_timeout(700)
        s=await star("snack")
        if s!="none":
            await pg.click(".mg-save[data-save=snack]"); await pg.wait_for_timeout(400); chk(await star("snack")==True,"past day star")
        else: F.append("past day: couldn't select day (selector) — checked manually below")
        print("FAILS", F, "ERRS", errs)
        await b.close()
asyncio.run(main())
