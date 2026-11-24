import asyncio
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
SETUP = open("stage.py").read().split('SETUP = r"""')[1].split('"""')[0].replace("localStorage.setItem","S.plan.ms={sig:[S.plan.type,S.plan.start,S.plan.startDate,S.plan.target,S.plan.pace].join('|'),n:0}; S.game=null; localStorage.setItem")
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for plan in ["lose","gain"]:
      ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,device_scale_factor=2); pg=await ctx.new_page(); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h)
      await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1000)
      su=SETUP if plan=="lose" else SETUP.replace("goal:'lose'","goal:'gain'").replace("type:'lose',start:80","type:'gain',start:80").replace("target:72","target:88").replace("80-i*0.03","80+i*0.03")
      await pg.evaluate(su); await pg.reload(); await pg.wait_for_timeout(2500)
      await pg.evaluate("document.querySelectorAll('.ach-ban').forEach(e=>e.remove())")
      print(plan,"celeb at load:", await pg.query_selector(".celeb") is not None)
      if await pg.query_selector(".celeb"): await pg.click("#stg-ok"); await pg.wait_for_timeout(900)
      tgt = await pg.evaluate("__porsiya.planInfo().stage.to"); print(" next stage to", tgt)
      await pg.evaluate("__porsiya.weightSheet()"); await pg.wait_for_timeout(800)
      sel = '#sh-body [data-d="-1"]' if plan=="lose" else '#sh-body [data-d="1"]'
      cur=await pg.inner_text("#sh-body [data-v]"); print(" sheet start", cur)
      n = round(abs(float(cur.replace(",","."))-(tgt-0.2 if plan=="lose" else tgt+0.2))*10)
      for _ in range(n): await pg.click(sel)
      await pg.click("#ws-save"); await pg.wait_for_timeout(1500)
      print(" celeb:", (await pg.inner_text(".celeb")).replace("\n"," | ") if await pg.query_selector(".celeb") else None)
      print(" banner visible during celeb:", await pg.query_selector(".ach-ban") is not None, "| back btn:", await pg.evaluate("Telegram.WebApp.BackButton.isVisible"))
      await pg.screenshot(path=f"stg2-{plan}.png")
      await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(1500)
      print(" after back: celeb", await pg.query_selector(".celeb") is not None, "| sheet open:", await pg.evaluate("document.querySelector('#sheet').classList.contains('open')"), "| banner:", await pg.evaluate("(()=>{const b=document.querySelector('.ach-ban');return b&&b.innerText.replace(/\\n/g,' ')})()"))
      print(" ERR",errs); await ctx.close()
    await b.close()
asyncio.run(main())
