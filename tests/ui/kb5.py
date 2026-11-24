import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
import sys
VW,VH,KB=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3])
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":VW,"height":VH},device_scale_factor=2,has_touch=True)).new_page(); errs=[]; mode={"r":"ok"}; seen=[]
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
        rep=[]
        INS="#sh-body input:not([type=file]):not([type=range]):not([type=checkbox]), #sh-body textarea"
        async def probe(name):
            await pg.wait_for_timeout(900)
            r=await ev("(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent).map(e=>{const b=e.getBoundingClientRect();return [e.id||e.className||e.dataset.k||'?',Math.round(b.top),Math.round(b.bottom)]}))("+repr(INS)+")")
            kb=VH-KB
            bad=[x for x in r if x[2]>kb-6]
            head_=await ev("document.querySelector('#sheet').getBoundingClientRect().top|0")
            print(f"{name:24} окно с {head_:4}, полей {len(r):2}, под клавиатурой: {[x[0] for x in bad] or 'нет'}")
            rep.append((name,bad))
        async def closeall():
            await ev("document.activeElement&&document.activeElement.blur()")
            if await ev("document.querySelector('#sheet').classList.contains('open')"): await ev("document.querySelector('#scrim').click()")
            await pg.wait_for_timeout(700)
        await pg.click("#h-txt"); await probe("Описать словами")
        await pg.click(".sheet .bk"); await pg.wait_for_timeout(600)
        await pg.click("#h-man"); await probe("Ввести вручную")
        await pg.click(".sheet .bk"); await pg.wait_for_timeout(600)
        if await ev("!!document.querySelector('#h-search')"):
            await pg.click("#h-search"); await probe("Найти блюдо")
        await closeall()
        eid=await ev("(()=>{const S=__porsiya.state,k=Object.keys(S.days).sort().pop();return S.days[k][0].id})()")
        await ev(f"__porsiya.editEntry('{eid}')"); await pg.wait_for_timeout(500)
        if await ev("!!document.querySelector('#pe-ed')"):
            await ev("(()=>{const b=[...document.querySelectorAll('#sh-body button, #sh-body .lnk, #sh-body [data-ed]')].find(x=>/Изменить|КБЖУ|Редакт/i.test(x.textContent));b&&b.click()})()")
        await probe("Карточка записи"); await closeall()
        await ev("__porsiya.nameSheet()"); await probe("Имя"); await closeall()
        print("ERRS",errs)
        await b.close()
asyncio.run(main())

