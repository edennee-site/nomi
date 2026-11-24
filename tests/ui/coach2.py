import asyncio, json, datetime as D, sys
sys.argv=[sys.argv[0]]
exec(open('sim.py').read().split("async def run")[0])
BASEP=dict(sex="m",age=30,height=178,goal="lose",train=dict(n=0,min=0,type="strength"),steps=6000)
CASES={
 "gap": (dict(profile=BASEP, w0=84, w1=82.8, days=30, plan=dict(type="lose",target=78,pace=1), noise=0.06, weighEvery=3), "(S)=>{const P=__porsiya;Object.keys(S.days).sort().slice(-4).forEach(k=>delete S.days[k]);}"),
 "near": (dict(profile=BASEP, w0=80, w1=78.6, days=40, plan=dict(type="lose",target=78,pace=1), noise=0.06, weighEvery=3), None),
 "over3": (dict(profile=dict(BASEP,goal="keep"), w0=80, w1=80, days=30, plan=None, noise=0.06, weighEvery=3), "(S)=>{const pad=n=>String(n).padStart(2,'0'),dk=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;for(let i=1;i<=3;i++){const d=new Date();d.setDate(d.getDate()-i);S.days[dk(d)].forEach(e=>e.k=Math.round(e.k*1.3));}}"),
 "low": (dict(profile=BASEP, w0=84, w1=83, days=30, plan=dict(type="lose",target=76,pace=1), eat=0.7, noise=0.06, weighEvery=3), None),
 "lowgain": (dict(profile=dict(BASEP,goal="gain"), w0=66, w1=66.4, days=30, plan=dict(type="gain",target=72,pace=1), eat=0.82, noise=0.06, weighEvery=3), None),
 "noweigh": (dict(profile=BASEP, w0=84, w1=83, days=30, plan=dict(type="lose",target=76,pace=1), noise=0.06, weighEvery=3), "(S)=>{Object.keys(S.weights).sort().slice(-3).forEach(k=>delete S.weights[k]);}"),
 "prot": (dict(profile=BASEP, w0=84, w1=82.9, days=30, plan=dict(type="lose",target=76,pace=1), pro=0.6, noise=0.06, weighEvery=3), None),
 "noplan": (dict(profile=BASEP, w0=84, w1=83.5, days=20, plan=None, noise=0.06, weighEvery=3), None),
 "fresh2d": (dict(profile=BASEP, w0=84, w1=84, days=2, plan=dict(type="lose",target=76,pace=1), noise=0.06, weighEvery=3, todayFood=True), None),
 "ontrack": (dict(profile=BASEP, w0=84, w1=82.5, days=40, plan=dict(type="lose",target=76,pace=1), noise=0.06, weighEvery=3), None),
}
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for name,(sc,mod) in CASES.items():
      ctx=await b.new_context(viewport={"width":390,"height":844},has_touch=True); pg=await ctx.new_page(); errs=[]
      pg.on("pageerror",lambda e: errs.append(str(e)))
      async def h(r):
        u=r.request.url
        if "telegram.org" in u: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
        if "googleapis" in u or "gstatic" in u: await r.abort(); return
        await r.continue_()
      await pg.route("**/*",h)
      await pg.clock.set_system_time(D.datetime.now().replace(hour=11))
      await pg.goto(BASE); await pg.wait_for_timeout(900)
      await pg.evaluate(f"(sc)=>{{sc.skip=null; ({GEN})(sc); {'('+mod+')(__porsiya.state); localStorage.setItem(\"porsiya.v1\",JSON.stringify(__porsiya.state));' if mod else ''} }}",dict(sc))
      await pg.reload(); await pg.wait_for_timeout(3600)
      await pg.evaluate("document.querySelectorAll('.celeb').forEach(e=>e.remove())")
      L=await pg.evaluate("__porsiya.coachList().map(m=>m.key).join(',')")
      co=await pg.query_selector(".coach"); ct=(await co.inner_text()).replace("\n"," | ") if co else None
      sm=(await pg.inner_text("#t-smart")).split("\n")[0]
      print(f"## {name}: [{L}] card={sm!r}\n   POP: {ct}\n   ERR {errs}")
      await ctx.close()
    await b.close()
asyncio.run(main())
