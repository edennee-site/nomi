import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0].replace("initData:''","initData:'query_id=1&user=x&hash=abc'")
TG=TG.replace("CloudStorage:", "openInvoice(l,cb){window.__inv=l;setTimeout(()=>cb(window.__invSt||'paid'),300)},CloudStorage:")
ME={"premium":False,"owner":False,"until":0,"limit":5,"left":1,"stars":100,"free":3,"max":50,"ready":True}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for theme in ["light","dark"]:
          ME.update(premium=False,left=1,limit=3)
          ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme=theme)
          await ctx.add_init_script(f"localStorage.setItem('x','1')"); pg=await ctx.new_page(); errs=[]
          pg.on("pageerror",lambda e: errs.append(str(e)))
          async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
            if u.startswith("https://api.test/") or u.startswith("https://nomi.eden-nee-mail.workers.dev/"):
                H={"Access-Control-Allow-Origin":"*"}
                if u.endswith("/me"): await r.fulfill(status=200,content_type="application/json",headers=H,body=json.dumps(ME)); return
                if u.endswith("/invoice"):
                    ME.update(premium=True,until=1798038495000,limit=50,left=49); await r.fulfill(status=200,content_type="application/json",headers=H,body='{"link":"https://t.me/$x"}'); return
                if u.endswith("/recognize"):
                    if ME["left"]<=0 and not ME["premium"]: await r.fulfill(status=429,content_type="application/json",headers=H,body='{"error":"free_limit","limit":3,"premium":false}'); return
                    ME["left"]-=1
                    await r.fulfill(status=200,content_type="application/json",headers=H,body=json.dumps({"items":[{"name":"Рис","grams":300,"kcal":480,"protein":32,"fat":12,"carbs":60}],"left":ME["left"],"limit":ME["limit"],"premium":ME["premium"]})); return
                await r.fulfill(status=200,content_type="application/json",headers=H,body="{}"); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            await r.continue_()
          await pg.route("**/*",h)
          await pg.add_init_script("window.NOMI_API='https://api.test'")
          await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(2000)
          st=await pg.evaluate("localStorage.getItem('porsiya.demo')")
          await pg.evaluate("s=>{localStorage.setItem('porsiya.v1',s);sessionStorage.clear()}",st)
          await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(2500)
          await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
          await pg.click("#fab"); await pg.wait_for_timeout(600)
          await pg.screenshot(path=f"/tmp/claude-0/pr_home_{theme}.png"); print(theme,"home:", (await pg.inner_text("#hs-box")).replace("\n"," | "))
          await pg.screenshot(path=f"/tmp/claude-0/pr_add_{theme}.png")
          await pg.set_input_files("#f-gal","/home/claude/ptest/plate.jpg"); await pg.wait_for_timeout(900); await pg.screenshot(path=f"/tmp/claude-0/pr_photo_{theme}.png"); print(" plan note:", (await pg.inner_text("#p-plan")).replace("\n"," | "))
          await pg.click("#p-go"); await pg.wait_for_timeout(1500)
          print(" after rec ok:", (await pg.inner_text("#p-res"))[:40].replace("\n"," "))
          await pg.click("#p-retake"); await pg.wait_for_timeout(500)
          print(" home now:", (await pg.inner_text("#hs-box")).replace("\n"," | "))
          # left 0 -> camera opens premium
          await pg.screenshot(path=f"/tmp/claude-0/pr_out_{theme}.png"); await pg.click("#h-ai"); await pg.wait_for_timeout(1700); await pg.screenshot(path=f"/tmp/claude-0/pr_info_{theme}.png"); print(" info:", await pg.inner_text("#sh-title")); await pg.click("#pm-buy") if 0 else None; await pg.mouse.click(200,60); await pg.wait_for_timeout(800); await pg.click("#fab"); await pg.wait_for_timeout(700); await pg.click("#h-plus"); await pg.wait_for_timeout(700)
          print(" cam ->", await pg.inner_text("#sh-title"))
          await pg.screenshot(path=f"/tmp/claude-0/pr_sheet_{theme}.png")
          print(" foot before:", repr(await pg.inner_text("#sh-foot"))); await pg.click("[data-tier=pro]"); await pg.wait_for_timeout(500); await pg.screenshot(path=f"/tmp/claude-0/pr_sel_{theme}.png"); print(" foot after:", repr(await pg.inner_text("#sh-foot"))); await pg.click("#pm-buy"); await pg.wait_for_timeout(4000)
          print(" after pay title/toast:", await pg.evaluate("document.querySelector('.toast')&&document.querySelector('.toast').innerText"), await pg.evaluate("window.__inv"))
          await pg.evaluate("document.querySelectorAll('.coach').forEach(e=>e.remove())")
          await pg.click("[data-tab=profile]") if await pg.query_selector("[data-tab=profile]") else None
          await pg.wait_for_timeout(800)
          await pg.evaluate("document.querySelector('.screen.on, #s-profile').scrollTop=0"); el=await pg.query_selector("#pr-prem-box")
          print(" profile box:", el and (await el.inner_text()).replace("\n"," | "))
          if el: await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(300); await pg.screenshot(path=f"/tmp/claude-0/pr_prof_{theme}.png")
          await pg.click("#pr-ai"); await pg.wait_for_timeout(900); await pg.screenshot(path=f"/tmp/claude-0/pr_sheet_on_{theme}.png")
          await pg.click("[data-tier=free]", force=True); await pg.wait_for_timeout(300); print(" sel after free click:", await pg.evaluate("[...document.querySelectorAll('.tier.sel')].map(t=>t.dataset.tier)")); print(" prem sheet foot:", repr(await pg.inner_text("#sh-foot")), (await pg.inner_text("#sh-body"))[-90:].replace("\n"," "))
          print(" errs", errs); await ctx.close()
        await b.close()
asyncio.run(main())
