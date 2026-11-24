import asyncio, datetime as D
from playwright.async_api import async_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
SETUP = r"""() => { const P=__porsiya,S=P.state; const pad=n=>String(n).padStart(2,'0'),dk=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
 const now=new Date(), sd=new Date(now); sd.setDate(sd.getDate()-40);
 Object.assign(S.profile,{sex:'m',age:30,height:180,goal:'lose',weight:80,train:{n:2,min:45,type:'mixed'},steps:6000}); S.onboarded=true;
 S.plan={type:'lose',start:80,startDate:dk(sd),target:72,pace:1}; S.weights={}; S.days={};
 for(let i=0;i<=40;i+=5){const d=new Date(sd);d.setDate(d.getDate()+i); S.weights[dk(d)]=80-i*0.03;}
 for(let i=0;i<=40;i++){const d=new Date(sd);d.setDate(d.getDate()+i);S.days[dk(d)]=[{id:'a'+i,n:'Обед',cat:'dish',g:300,k:1900,p:120,f:60,c:200,meal:'lunch',t:+d}];}
 localStorage.setItem('porsiya.v1',JSON.stringify(S)); }"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for th in ("light","dark"):
      ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True,color_scheme=th); pg=await ctx.new_page(); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h)
      await pg.goto("http://localhost:8765/"); await pg.wait_for_timeout(1000)
      await pg.evaluate(SETUP); await pg.reload(); await pg.wait_for_timeout(2000)
      await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
      pi=await pg.evaluate("(()=>{const pi=__porsiya.planInfo();return {ms:pi.ms.map(m=>[m.exp,m.ok]),stage:pi.stage&&[pi.stage.n,pi.stage.to], plms:__porsiya.state.plan.ms}})()")
      print(th,"before",pi)
      async def weigh(w):
        await pg.evaluate(f"(()=>{{const S=__porsiya.state;const d=new Date();const k=d.toISOString().slice(0,10);const pad=n=>String(n).padStart(2,'0');const kk=`${{d.getFullYear()}}-${{pad(d.getMonth()+1)}}-${{pad(d.getDate())}}`;S.weights[kk]={w};S.profile.weight={w};__porsiya.show('today',{{force:true}});}})()")
        await pg.wait_for_timeout(1500)
        return await pg.evaluate("(()=>{const b=document.querySelector('.ach-ban');return b?b.innerText.replace(/\\n/g,' | '):null})()")
      print(" weigh 77.5 ->",await weigh(77.5))
      await pg.screenshot(path=f"/home/claude/ptest/stage-{th}.png")
      await pg.wait_for_timeout(5500)
      print(" weigh 78.6 ->",await weigh(78.6)); await pg.wait_for_timeout(5000)
      print(" weigh 77.4 (re-pass) ->",await weigh(77.4)); await pg.wait_for_timeout(5000)
      print(" weigh 75.1 ->",await weigh(75.1))
      ban=await pg.query_selector(".ach-ban")
      if ban:
        await ban.click(); await pg.wait_for_timeout(1000); print(" click opens:", (await pg.inner_text("#sheet"))[:120].replace("\n"," | "))
      print(" ERR",errs); await ctx.close()
    await b.close()
asyncio.run(main())
