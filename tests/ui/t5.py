import asyncio, json
from playwright.async_api import async_playwright
BASE="http://localhost:8765/"
TG_STUB="""
window.__tgcalls=[];const store={};
const ev={};
window.Telegram={WebApp:{initData:'',initDataUnsafe:{user:{first_name:'Эдем',username:'edennee'}},platform:'ios',colorScheme:'light',version:'8.0',
 isVersionAtLeast:v=>true,ready(){},expand(){},disableVerticalSwipes(){},setHeaderColor(c){__tgcalls.push('hdr '+c)},setBackgroundColor(){},setBottomBarColor(){},
 onEvent(n,f){ev[n]=f},openLink(u){__tgcalls.push('link '+u)},
 BackButton:{_f:null,shown:false,onClick(f){this._f=f},show(){this.shown=true},hide(){this.shown=false}},
 HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},
 contentSafeAreaInset:{top:0},
 CloudStorage:{setItem(k,v,cb){store[k]=v;cb&&cb(null,true)},getItem(k,cb){cb(null,store[k]||'')},getItems(ks,cb){const o={};ks.forEach(k=>o[k]=store[k]||'');cb(null,o)},getKeys(cb){cb(null,Object.keys(store))},removeItems(ks,cb){ks.forEach(k=>delete store[k]);cb&&cb(null,true)}}}};
"""
async def run():
    async with async_playwright() as p:
        b=await p.chromium.launch(); errs=[]
        ctx=await b.new_context(viewport={"width":390,"height":844})
        pg=await ctx.new_page()
        pg.on("pageerror",lambda e: errs.append("PE "+str(e)))
        pg.on("console",lambda m: errs.append(m.text) if m.type=="error" and "ERR_FAILED" not in m.text else None)
        mode={"g":"ok"}
        async def h(r):
            u=r.request.url
            if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG_STUB); return
            if "generativelanguage" in u:
                if mode["g"]=="429": await r.fulfill(status=429,content_type="application/json",body='{"error":{"message":"quota"}}'); return
                if mode["g"]=="badkey": await r.fulfill(status=400,content_type="application/json",body='{"error":{"message":"API key not valid"}}'); return
                if mode["g"]=="garbage": await r.fulfill(status=200,content_type="application/json",body='{"candidates":[{"content":{"parts":[{"text":"oops"}]}}]}'); return
                if mode["g"]=="empty": await r.fulfill(status=200,content_type="application/json",body=json.dumps({"candidates":[{"content":{"parts":[{"text":'{"items":[]}'}]}}]})); return
                await r.fulfill(status=200,content_type="application/json",body=json.dumps({"candidates":[{"content":{"parts":[{"text":'{"items":[{"name":"Гречка","emoji":"🥣","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":42}]}'}]}}]})); return
            if "googleapis" in u or "gstatic" in u: await r.abort(); return
            await r.continue_()
        await pg.route("**/*",h)
        await pg.goto(BASE); await pg.wait_for_timeout(2500)
        print("onboard visible:", await pg.is_visible("#s-onboard.active"))
        name=await pg.input_value("#ob-name") if await pg.query_selector("#ob-name") else None
        await pg.click("[data-goal=gain]"); await pg.wait_for_timeout(300); await pg.click("#ob-next"); await pg.wait_for_timeout(900)
        for i in range(3): await pg.click("#ob-next"); await pg.wait_for_timeout(500)
        await pg.click("#ob-done"); await pg.wait_for_timeout(1200)
        print("greeting:", await pg.inner_text("#s-today h1"))
        print("back hidden on today:", not await pg.evaluate("Telegram.WebApp.BackButton.shown"))
        # empty history
        await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(1200)
        print("back shown on history:", await pg.evaluate("Telegram.WebApp.BackButton.shown"))
        print("history empty text:", "статистика" in (await pg.inner_text("#h-days")))
        await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(800)
        print("back -> today:", await pg.is_visible("#s-today.active"))
        # photo with no key
        await pg.click("#fab"); await pg.wait_for_timeout(500)
        await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(1000)
        print("noservice alert:", "скоро заработает" in await pg.inner_text("#p-res"))
        await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(600); await pg.evaluate("Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(600)
        print("sheet closed by back:", not await pg.evaluate("document.querySelector('#sheet').classList.contains('open')"))
        # set key via profile + test key
        await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(900)
        print("key row hidden:", not await pg.query_selector("#pr-key"))
        await pg.evaluate("__porsiya.state.settings.key='AIzaTEST'")
        # theme switch
        await pg.click("[data-seg=theme] [data-v=dark]"); await pg.wait_for_timeout(500)
        print("theme:", await pg.evaluate("document.documentElement.dataset.theme"))
        await pg.click("[data-seg=goal] [data-v=lose]"); await pg.wait_for_timeout(600)
        print("norm after lose:", await pg.evaluate("__porsiya.state.profile.goal"))
        # manual norm
        await pg.click("#pm-t"); await pg.wait_for_timeout(500)
        await pg.fill("[data-m=k]","2500"); await pg.dispatch_event("[data-m=k]","change"); await pg.wait_for_timeout(600)
        print("manual k:", await pg.evaluate("__porsiya.state.profile.manual"))
        await pg.screenshot(path="t5-prof-dark.png", full_page=True)
        # photo error modes
        for m in ["429","badkey","garbage","empty","ok"]:
            mode["g"]=m
            await pg.click("#fab"); await pg.wait_for_timeout(500)
            await pg.set_input_files("#f-gal","plate.jpg"); await pg.wait_for_timeout(900)
            await pg.click("#p-go"); await pg.wait_for_timeout(1600)
            t=await pg.inner_text("#p-res"); print(m,"->",t[:90].replace("\n"," "))
            if m=="ok":
                await pg.click("#r-add"); await pg.wait_for_timeout(1600); await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
            else:
                await pg.click("#sh-close"); await pg.wait_for_timeout(600)
        print("entries:", await pg.evaluate("Object.values(__porsiya.state.days).flat().length"))
        print("cloud keys:", await pg.evaluate("new Promise(r=>Telegram.WebApp.CloudStorage.getKeys((e,k)=>r(k)))"))
        # weight
        await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(1000)
        await pg.click("#w-add"); await pg.wait_for_timeout(500)
        await pg.click('[data-step="w"] [data-d="-1"]'); await pg.click("#ws-save"); await pg.wait_for_timeout(800)
        print("weights:", await pg.evaluate("__porsiya.state.weights"))
        await pg.screenshot(path="t5-hist-dark.png", full_page=True)
        # re-onboard and reset
        await pg.click(".tab[data-tab=profile]"); await pg.wait_for_timeout(800)
        await pg.click("#d-reset"); await pg.wait_for_timeout(500); await pg.click("#rs-yes"); await pg.wait_for_timeout(1000)
        print("after reset onboard:", await pg.is_visible("#s-onboard.active"), "theme kept:", await pg.evaluate("__porsiya.state.settings.theme"))
        print("ERRORS:", errs)
        await b.close()
asyncio.run(run())
