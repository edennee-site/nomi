# тумблер «Учитывать баланс недели»: новым включён, у старых без поля выключен, явный выбор сохраняется
import asyncio, json
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
async def run(b, pre):
    pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e)))
    async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        if "workers.dev" in u: await r.fulfill(status=200,content_type="application/json",body='{}'); return
        await r.continue_()
    await pg.route("**/*",h)
    await pg.goto("http://localhost:8765/?lang=ru")
    if pre is not None: await pg.evaluate("d=>localStorage.setItem('porsiya.v1',JSON.stringify(d))", pre)
    else: await pg.evaluate("localStorage.clear()")
    await pg.goto("http://localhost:8765/?lang=ru"); await pg.wait_for_timeout(1500)
    v=await pg.evaluate("JSON.parse(localStorage.getItem('porsiya.v1')||'{}').settings")
    st=await pg.evaluate("__porsiya.state.settings.carry")
    await pg.close(); return st, errs
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); R=[]
        R.append(("новый", (await run(b,None))[0]==True))
        R.append(("старый без поля", (await run(b,{"onboarded":True,"settings":{"theme":"dark"},"days":{}}))[0]==False))
        R.append(("старый carry false", (await run(b,{"onboarded":True,"settings":{"theme":"dark","carry":False},"days":{}}))[0]==False))
        R.append(("старый carry true", (await run(b,{"onboarded":True,"settings":{"theme":"dark","carry":True},"days":{}}))[0]==True))
        R.append(("совсем старый без settings", (await run(b,{"onboarded":True,"days":{}}))[0]==False))
        for r in R: print("OK " if r[1] else "FAIL", r[0])
        await b.close()
asyncio.run(main())
