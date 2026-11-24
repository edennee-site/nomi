import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
import sys
LANG=sys.argv[1] if len(sys.argv)>1 else 'ru'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=3,has_touch=True)).new_page(); errs=[]; mode={"r":"ok"}; seen=[]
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
        await pg.goto("http://localhost:8765/?demo=1&lang="+LANG); await pg.wait_for_timeout(1500)
        ev=pg.evaluate
        ev=pg.evaluate
        await ev("window.scrollTo(0,0)"); await pg.wait_for_timeout(400)
        el=await pg.query_selector("#c-cal"); await el.screenshot(path=f"qm_card_{LANG}.png")
        # тап по «?» открывает пояснение, а не подробности калорий
        await pg.click("#c-cal .qm[data-q=week]"); await pg.wait_for_timeout(900)
        t=await ev("document.querySelector('#sheet h3')?.textContent"); await pg.screenshot(path=f"qm_sheet_{LANG}.png")
        await pg.click("#qa-ok"); await pg.wait_for_timeout(1200)
        await pg.click("#c-cal .qm[data-q=left]"); await pg.wait_for_timeout(900)
        t2=await ev("document.querySelector('#sheet h3')?.textContent")
        await ev("document.querySelector('#scrim').click()"); await pg.wait_for_timeout(800)
        await pg.click("#c-cal .big"); await pg.wait_for_timeout(900)
        t3=await ev("document.querySelector('#sheet h3')?.textContent")
        ov=await ev("[...document.querySelectorAll('#c-cal .stats3 > div > span')].map(s=>s.scrollWidth<=s.clientWidth+1)")
        print(LANG, "заголовки:", t, "|", t2, "| тап по карточке:", t3, "| влезает:", ov, "ERRS", errs)
        await b.close()
asyncio.run(main())

