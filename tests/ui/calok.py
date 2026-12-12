import asyncio
from playwright.async_api import async_playwright
TG=open("t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
JS="""()=>{const P=__porsiya; const S=JSON.parse(JSON.stringify(P.S())); const r0=P.simTip(JSON.parse(JSON.stringify(S))); const N=r0.nm;
 const t=new Date(); const pad=n=>String(n).padStart(2,'0'); const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 S.days={}; S.weights=[]; S.plan=null; for(let i=1;i<=19;i++){const d=new Date(t); d.setDate(d.getDate()-i); const k=key(d); const K=N.k, Pp=N.p;
  S.days[k]=[{id:'a'+i,n:'Гречка',k:K/2,p:Pp/2,f:N.f/2,c:N.c/2,g:200,meal:'breakfast',t:d.getTime()},{id:'b'+i,n:'Курица',k:K/2,p:Pp/2,f:N.f/2,c:N.c/2,g:200,meal:'lunch',t:d.getTime()+1}];}
 S.settings.patSeen={}; S.settings.carry=false; const r=P.simTip(S); return {r:JSON.stringify(r).slice(0,400), nd:Object.keys(P.S().days).length, s:JSON.stringify(P.S().days[Object.keys(P.S().days)[0]]).slice(0,200), h:new Date().getHours()};}"""
async def m():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,timezone_id="Asia/Tashkent")).new_page()
    errs=[]; pg.on("pageerror",lambda e: errs.append(str(e)))
    await pg.route("**/*", lambda r: r.fulfill(status=200,content_type="application/javascript",body=TG) if "telegram.org" in r.request.url else (r.abort() if "workers.dev" in r.request.url or "google" in r.request.url else r.continue_()))
    await pg.goto("http://localhost:8765/?demo=1&lang=ru"); await pg.wait_for_timeout(2500)
    print(await pg.evaluate(JS))
    await pg.evaluate("document.querySelectorAll('.celeb,.coach').forEach(e=>e.remove())")
    await pg.evaluate("__porsiya.wk.render()"); await pg.wait_for_timeout(500)
    h=await pg.inner_html('#t-ins'); print('calok' in h, errs)
    el=await pg.query_selector('#t-ins .card')
    if el: await el.screenshot(path='/tmp/claude-0/calok.png')
    await b.close()
asyncio.run(m())
