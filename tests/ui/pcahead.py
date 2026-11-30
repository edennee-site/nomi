from playwright.sync_api import sync_playwright
import sys
CASES=[("1_safe_lose","lose",42,0.7,1.0),("2_fast_lose","lose",30,1.2,1.0),("3_eat_lose","lose",42,0.7,0.8),("4_early_lose","lose",18,1.0,1.0),("1_safe_gain","gain",42,0.33,1.0),("3_eat_gain","gain",42,0.33,1.25)]
lang=sys.argv[1] if len(sys.argv)>1 else "ru"
with sync_playwright() as p:
  b=p.chromium.launch()
  for name,g,days,kgw,ef in CASES:
    pg=b.new_page(viewport={"width":390,"height":844},device_scale_factor=2,color_scheme="dark")
    pg.on("pageerror", lambda e: print("ERR", str(e)[:200]))
    pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); pg.wait_for_timeout(1500)
    r=pg.evaluate("""([g,days,kgw,ef])=>{const P=__porsiya; const key=(d)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      const now=new Date(); const ad=(n)=>{const d=new Date(now); d.setDate(d.getDate()+n); return d;};
      const w0=g==='lose'?80:72, sign=g==='lose'?-1:1;
      const prof={sex:'m',age:26,height:178,weight:w0,act:1.4,goal:g};
      const plan={type:g,start:w0,startDate:key(ad(-days)),target:g==='lose'?70:80,pace:1};
      const weights={}; for(let i=days;i>=0;i-=3){weights[key(ad(-i))]=Math.round((w0+sign*kgw*(days-i)/7)*10)/10;}
      P.simTip({v:1,onboarded:true,profile:prof,plan,days:{},weights,settings:{carry:false}});
      const nk=P.dayNorm(key(now)); const dd={};
      for(let i=1;i<=14;i++){const k=key(ad(-i)); dd[k]=[{id:'e'+i,n:'Блюдо',k:Math.round(nk*ef),p:100,f:60,c:200,g:300,meal:'lunch',t:+ad(-i),src:'manual'}];}
      P.simTip({v:1,onboarded:true,profile:prof,plan,days:dd,weights,settings:{carry:false}});
      return nk;}""",[g,days,kgw,ef])
    pg.click('.tab[data-tab="history"]'); pg.wait_for_timeout(600); pg.click('#w-add'); pg.wait_for_timeout(700)
    pg.evaluate("__porsiya.planCheck()"); pg.wait_for_timeout(700)
    t=pg.evaluate("(document.querySelector('#sh-body')||{}).innerText")
    print("==",name,"\n",t[:600] if t else t)
    pg.screenshot(path=f"/tmp/pc_{name}_{lang}.png"); pg.close()
  b.close()
