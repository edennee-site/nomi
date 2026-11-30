# 2.1.314: «Сверка с целью» при опережении — кнопка «Пересчитать план» только в безопасных случаях
from playwright.sync_api import sync_playwright
import random, sys
random.seed(int(sys.argv[1]) if len(sys.argv)>1 else 1)
iss=[]; cnt={}
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844})
  pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(1500)
  for it in range(160):
    g=random.choice(["lose","gain"]); days=random.choice([10,14,18,22,28,35,42,56]); w0=random.choice([60,72,85,100])
    kgw=round(random.uniform(0,1.6 if g=="lose" else 0.8),2); ef=random.choice([0.75,0.85,0.95,1.0,1.05,1.15,1.3]); pace=random.choice([0,1,2])
    r=pg.evaluate("""([g,days,kgw,ef,w0,pace])=>{const P=__porsiya; const key=(d)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      const now=new Date(); const ad=(n)=>{const d=new Date(now); d.setDate(d.getDate()+n); return d;}; const sign=g==='lose'?-1:1;
      const prof={sex:'m',age:30,height:178,weight:w0,act:1.4,goal:g}; const plan={type:g,start:w0,startDate:key(ad(-days)),target:w0+sign*15,pace};
      const weights={}; for(let i=days;i>=0;i-=3){weights[key(ad(-i))]=Math.round((w0+sign*kgw*(days-i)/7)*10)/10;}
      P.simTip({v:1,onboarded:true,profile:prof,plan,days:{},weights,settings:{carry:false}}); const nk=P.dayNorm(key(now)); const dd={};
      for(let i=1;i<=14;i++){const k=key(ad(-i)); dd[k]=[{id:'e'+i,n:'Блюдо',k:Math.round(nk*ef),p:100,f:60,c:200,g:300,meal:'lunch',t:+ad(-i),src:'manual'}];}
      P.simTip({v:1,onboarded:true,profile:prof,plan,days:dd,weights,settings:{carry:false}});
      const pi=P.planInfo(); P.planCheck();
      const head=(document.querySelector('.pc-hero b')||{}).textContent||'', txt=(document.querySelector('.pc-hero p')||{}).textContent||'';
      const acts=[...document.querySelectorAll('[data-pc]')].map(b=>b.dataset.pc+':'+b.textContent);
      return {head,txt,acts,wk:pi.wk,diff:pi.diff};}""",[g,days,kgw,ef,w0,pace])
    if not r["head"].startswith("Впереди"): continue
    pct=kgw/w0*100; lim=1 if g=="lose" else 0.5
    acts=" ".join(r["acts"]); kind=("shift" if "shift:" in acts else "fast" if "быстрее безопасного" in r["txt"] else "eat" if "За последние" in r["txt"] else "plain")
    cnt[kind]=cnt.get(kind,0)+1
    tag=f"{g} days {days} kgw {kgw} ({pct:.2f}%/нед) ef {ef} pace {pace}: {kind} | {acts}"
    eatOff = (g=="lose" and ef<0.9) or (g=="gain" and ef>1.1)
    if kind=="shift":
      if days<21: iss.append("пересчёт раньше 3 недель: "+tag)
      if abs(ef-1)>0.1: iss.append("пересчёт при калориях не в норме: "+tag)
      if pct>lim*1.08: iss.append("пересчёт при опасном темпе: "+tag)
    if kind=="eat" and not eatOff: iss.append("«ест не по норме» при норме: "+tag)
    if eatOff and kind!="eat": iss.append("ест не по норме, но не сказано: "+tag)
    if kind=="fast" and pct<lim*0.85: iss.append("«слишком быстро» при безопасном темпе: "+tag)
    if "Замедлить" in acts and pace==0: iss.append("замедлить при самом медленном темпе: "+tag)
    if "ok:Продолжить" in acts: iss.append("осталась «Продолжить»: "+tag)
  b.close()
print("COUNT", cnt); print("ISSUES", "\n".join(iss) if iss else "none")
