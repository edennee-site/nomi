import asyncio, sys
from playwright.async_api import async_playwright
lang=sys.argv[1]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":390,"height":844})
    await pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); await pg.wait_for_timeout(1500)
    keys=set(); bad=set()
    for goal in ["lose","keep","gain","man"]:
      for tr in [0,1]:
        for sc in [(1,1,1),(0.6,1,1),(1,1.4,1),(1,1,1.5),(1,1,0.5),(0.3,0.3,0.3),(1,1.5,1)]:
          for k in "pcf":
            r=await pg.evaluate("""([goal,tr,sc,k])=>{const S=__porsiya.S(); const B=JSON.stringify(S);
              S.profile.goal=goal==='man'?'keep':goal; S.plan=null; S.profile.manual.on=goal==='man';
              S.profile.train.n=tr?3:0;S.profile.train.days=tr?[1,3,5]:[];
              for(const d in S.days){S.days[d].forEach(e=>{e.p*=sc[0];e.c*=sc[1];e.f*=sc[2]; if(sc[1]>1.3) e.sr=0.3;})}
              const L=[].concat(__porsiya.nomi.mac(k)); const out=L.map(t=>{const d=document.createElement('div');d.textContent=t;document.body.appendChild(d);return d});
              return new Promise(res=>setTimeout(()=>{const R=out.map(d=>d.textContent);out.forEach(d=>d.remove());const o=JSON.parse(B);for(const x in o)S[x]=o[x];res(R)},30))}""",[goal,tr,list(sc),k])
            for t in r:
              if any('Ѐ'<=ch<='ӿ' for ch in t) and lang!='kk': bad.add(t)
              keys.add(t)
    m=await pg.evaluate("Array.from(window.NOMI_I18N.miss||[])")
    for x in sorted(set(m)): print("MISS", x)
    for x in sorted(bad): print("CYR", x)
    if '-v' in sys.argv:
      for x in sorted(keys): print("  ", x)
    await b.close()
asyncio.run(main())
