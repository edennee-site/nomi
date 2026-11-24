import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0].replace("initData:''","initData:'query_id=1&user=x&hash=abc'")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); got=[]
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if u.startswith("https://api.test/"):
                got.append((u, r.request.headers.get("x-init-data"), r.request.post_data[:300]))
                if u.endswith("/recognize"):
                    await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body=json.dumps({"items":[{"name":"Рис с курицей","category":"dish","grams":300,"kcal":480,"protein":32,"fat":12,"carbs":60}]})); return
                await r.fulfill(status=200,content_type="application/json",headers={"Access-Control-Allow-Origin":"*"},body="{}"); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.add_init_script("window.NOMI_API='https://api.test'")
        await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
        await pg.click("#fab"); await pg.wait_for_timeout(500)
        await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(800)
        await pg.fill("#p-hint","рис с курицей"); await pg.dispatch_event("#p-hint","input")
        await pg.click("#p-go"); await pg.wait_for_timeout(1500)
        print("res:", (await pg.inner_text("#p-res"))[:80].replace("\n"," "))
        await pg.click("#r-add"); await pg.wait_for_timeout(2500)
        for g in got: print(g[0], g[1], g[2][:200] if "recognize" not in g[0] else g[2][-60:])
        await b.close()
asyncio.run(main())
