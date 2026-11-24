import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
import sys
VH=int(sys.argv[1]) if len(sys.argv)>1 else 844; KB=int(sys.argv[2]) if len(sys.argv)>2 else 330
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":VH},device_scale_factor=2,has_touch=True)).new_page(); errs=[]; mode={"r":"ok"}; seen=[]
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
        await ev("if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'")
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(700)
        await pg.screenshot(path="tx0.png")
        res=[]
        INS="#sh-body input:not([type=file]):not([type=range]):not([type=checkbox]), #sh-body textarea"
        async def check(name, sel, shot):
            await pg.wait_for_timeout(800)
            q=lambda: ev("(s=>{const h=document.querySelector('#sheet .sh-head')||document.querySelector('#sheet'),f=document.querySelector(s),b=document.querySelector('#sh-body').getBoundingClientRect();const r=f.getBoundingClientRect();return {head:Math.round(h.getBoundingClientRect().top),ft:Math.round(r.top),fb:Math.round(r.bottom),bb:Math.round(b.bottom),vh:innerHeight}})("+repr(sel)+")")
            a=await q()
            await pg.focus(sel)
            await pg.set_viewport_size({"width":390,"height":VH-KB}); await pg.wait_for_timeout(900)
            b_=await q(); await pg.screenshot(path=shot)
            await ev("document.activeElement.blur()"); await pg.set_viewport_size({"width":390,"height":VH}); await pg.wait_for_timeout(900)
            c=await q()
            ok = abs(a["head"]-b_["head"])<=2 and abs(a["head"]-c["head"])<=2 and b_["fb"]<=b_["vh"] and b_["ft"]>=b_["head"]
            print(f"{name:22} шапка {a['head']}→{b_['head']}→{c['head']}  поле {b_['ft']}-{b_['fb']} экран {b_['vh']}  {'OK' if ok else 'ПЛОХО'}")
            res.append(ok)
        await pg.click("#h-txt"); await check("Описать словами","#t-in","p1.png")
        await pg.click(".sheet .bk"); await pg.wait_for_timeout(600)
        await pg.click("#h-man"); await check("Вручную: название","#m-n","p2.png"); await check("Вручную: углеводы","#m-c","p3.png")
        await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(700)
        await ev("__porsiya.nameSheet()"); await check("Имя","#nm-in","p4.png")
        await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(700)
        eid=await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();return S.days[k][0].id})()")
        await ev(f"__porsiya.editEntry('{eid}')"); await pg.wait_for_timeout(600); await ev("document.querySelector('#pe-mb').click()")
        await check("Карточка: ккал","#pe-ed input","p5.png")
        await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(700)
        await ev("__porsiya.openAdd()"); await pg.wait_for_timeout(800)
        top=await ev("[document.querySelector('#sheet').style.top, document.querySelector('#sheet').classList.contains('pin')]")
        print("Добавить еду (главная) не закреплена:", top)
        res.append(top==["",False])
        print("FAILS",[i for i,x in enumerate(res) if not x],"ERRS",errs)
        await b.close()
asyncio.run(main())

