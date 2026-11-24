import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,has_touch=True)).new_page(); errs=[]; mode={"r":"ok"}; seen=[]
        pg.on("pageerror",lambda e: errs.append(str(e)))
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            if u.endswith("/recognize"):
                d=json.loads(r.request.post_data); seen.append(d); await asyncio.sleep(0.8)
                if mode["r"]=="ok": await r.fulfill(status=200,content_type="application/json",body=json.dumps({"items":[{"name":"Гречка","category":"grain","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":46},{"name":"Яйцо варёное","category":"egg","grams":110,"kcal":170,"protein":14,"fat":12,"carbs":1}]}))
                elif mode["r"]=="empty": await r.fulfill(status=200,content_type="application/json",body='{"items":[]}')
                elif mode["r"]=="limit": await r.fulfill(status=429,content_type="application/json",body='{"error":"text_limit"}')
                else: await r.fulfill(status=429,content_type="application/json",body='{"error":"busy"}')
                return
            if u.endswith("/me") or u.endswith("/sync") or u.endswith("/log"): await r.fulfill(status=200,content_type="application/json",body='{}'); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(1500)
        ev=pg.evaluate
        ev=pg.evaluate; out=[]
        async def titles():
            await ev("__porsiya.show('today',{force:true})"); await pg.wait_for_timeout(700)
            r=[]
            for q in ["left","week"]:
                lbl=await ev(f"document.querySelector('#c-cal .qm[data-q={q}]').previousElementSibling.textContent")
                await pg.click(f"#c-cal .qm[data-q={q}]"); await pg.wait_for_timeout(800)
                t=await ev("document.querySelector('#sheet h3').textContent")
                r.append((lbl,t)); await pg.click("#qa-ok"); await pg.wait_for_timeout(1100)
            return r
        out.append(("обычно", await titles()))
        await ev("(()=>{const S=__porsiya.state,d=new Date(),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');(S.days[k]=S.days[k]||[]).push({id:'big',n:'Торт',k:3000,p:1,f:1,c:1,g:500,t:Date.now(),meal:'snack',cat:'sweet'});__porsiya.save()})()")
        out.append(("перебор дня", await titles()))
        await ev("(()=>{const S=__porsiya.state;const mon=new Date();mon.setDate(mon.getDate()-((mon.getDay()+6)%7));for(let d=new Date(mon);d.toDateString()!==new Date().toDateString();d.setDate(d.getDate()+1)){const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');(S.days[k]=S.days[k]||[]).push({id:'w'+k,n:'Пицца',k:4000,p:1,f:1,c:1,g:500,t:d.getTime(),meal:'lunch',cat:'fast'})}__porsiya.save()})()")
        out.append(("перебор недели", await titles()))
        await ev("__porsiya.state.settings.carry=true;__porsiya.save()")
        out.append(("перенос", await titles()))
        await ev("(()=>{const S=__porsiya.state;S.settings.carry=false;const mon=new Date();mon.setDate(mon.getDate()-((mon.getDay()+6)%7));for(let d=new Date(mon);d.toDateString()!==new Date().toDateString();d.setDate(d.getDate()+1)){const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');delete S.days[k]}__porsiya.save()})()")
        out.append(("нет прошлых дней", await titles()))
        for o in out: print(o)
        ok = all(l==t for _,r in out for l,t in r)
        print("FAILS",[] if ok else ["mismatch"],"ERRS",errs)
        el=await pg.query_selector("#c-cal .stats3"); await el.screenshot(path="qm_icons.png")
        await b.close()
asyncio.run(main())

