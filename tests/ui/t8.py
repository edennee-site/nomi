import asyncio
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":390,"height":844},has_touch=True)
    await pg.route("**/*googleapis*",lambda r:r.abort())
    await pg.goto("http://localhost:8765/?demo"); await pg.wait_for_timeout(1500)
    cdp=await pg.context.new_cdp_session(pg); await cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
    await pg.evaluate("""window.__f=[];(function l(t){window.__f.push(t);requestAnimationFrame(l)})(performance.now())""")
    async def m(name, js):
      await pg.evaluate("window.__f=[]"); await pg.evaluate(js); await pg.wait_for_timeout(900)
      f=await pg.evaluate("window.__f"); d=[f[i+1]-f[i] for i in range(len(f)-1)]
      print(f"{name}: frames={len(d)} max={max(d):.0f}ms >34ms={sum(1 for x in d if x>34)}")
    await m("open cal detail","document.querySelector('#c-cal').click()")
    await m("close","document.querySelector('#sh-close').click()")
    await m("open add","document.querySelector('#fab').click()")
    await m("tab search","document.querySelector('#h-man').click()")
    await m("close2","document.querySelector('#sh-close').click()")
    await m("select day","document.querySelectorAll('.day')[2].click()")
    await m("history","document.querySelector('.tab[data-tab=history]').click()")
    await m("30d","document.querySelector('[data-seg=range] button[data-v=month]').click()")
    await m("calendar","document.querySelector('.tab[data-tab=calendar]').click()")
    await m("prev month","document.querySelector('#cal-p').click()")
    await m("profile","document.querySelector('.tab[data-tab=profile]').click()")
    await m("today","document.querySelector('.tab[data-tab=today]').click()")
    await b.close()
asyncio.run(main())
