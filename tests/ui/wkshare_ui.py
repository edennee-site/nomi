import asyncio, sys, json, base64
import sys; sys.path.insert(0, __import__("os").path.dirname(__file__)); from wkshare_base import *
ISS=[]
def ck(c,m):
  if not c: ISS.append(m); print("FAIL",m)
CHK="""()=>{const P=__porsiya, S=P.wk.S(), d=P.ws.data(); if(!d) return {none:1};
 const mon=new Date(d.mon); const ks=[...Array(7)].map((_,i)=>{const x=new Date(mon); x.setDate(x.getDate()+i); return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')});
 let n=0,k=0,p=0,f=0,c=0; ks.forEach(key=>{const L=(S.days[key]||{}).entries||S.days[key]; const arr=Array.isArray(L)?L:(L&&L.e)||[]; });
 return {d, ks}}"""
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); errs=[]
    for th,lang in [("light","ru"),("dark","ru"),("light","en"),("light","kk"),("light","uz")]:
      pg=await page(b,th,url=f"?demo=1&lang={lang}"); pg.on("pageerror",lambda e: errs.append(str(e)))
      await pg.evaluate("document.querySelector('[data-tab=history]').click()"); await pg.wait_for_timeout(600)
      ck(await pg.query_selector("#ws-open") is not None,"кнопка в истории")
      await pg.screenshot(path=f"h_{th}_{lang}.png",clip={"x":0,"y":0,"width":390,"height":200})
      await pg.click("#ws-open"); await pg.wait_for_timeout(900)
      t=await pg.inner_text("#sheet"); print(lang,th,"|",t.replace("\n"," | ")[:400])
      ov=await pg.evaluate("(()=>{const c=document.querySelector('.ws-card').getBoundingClientRect();return [...document.querySelectorAll('.ws-card *')].filter(e=>!e.classList.contains('ws-art')&&e.tagName!=='IMG').some(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>c.right+1||r.left<c.left-1)})})()")
      ck(not ov,f"вылезание {lang} {th}")
      await pg.screenshot(path=f"s_{th}_{lang}.png")
      if th=="light":
        u=await pg.evaluate("(async()=>{const c=await __porsiya.ws.draw(); return c.toDataURL('image/png')})()")
        open(f"c_{lang}.png","wb").write(base64.b64decode(u.split(",")[1]))
    print("ERRS",errs[:3]); print("ISSUES",ISS or "none")
asyncio.run(m())
