"""Deterministic adult synthetic profile-days through actual Nomi planning/norm functions."""
import os, sys
from playwright.sync_api import sync_playwright

url=os.getenv("NOMI_TEST_URL","http://localhost:8765")+"/?demo=1&lang=ru"
count=int(sys.argv[1]) if len(sys.argv)>1 else 24
seeds=[int(s) for s in sys.argv[2:]] or [19,42,319]
source=r"""([seed,count])=>{
  const a=__porsiya, RealDate=window.Date, base=Date.UTC(2026,8,1,12), months=182;
  let now=base,state0=seed, cases=0, normChecks=0, forecasts=0, skips=0, ends=0, stalls=0, adaptations=0, paused=0, rapid=0, issues=[];
  function rnd(){ state0=(Math.imul(1664525,state0)+1013904223)>>>0; return state0/4294967296 }
  class Clock extends RealDate { constructor(...args){ super(...(args.length?args:[now])); } static now(){return now;} }
  const key=(n)=>new RealDate(base+n*864e5).toISOString().slice(0,10);
  const bad=(i,d,s)=>{if(issues.length<15) issues.push([i,d,s])};
  window.Date=Clock;
  try {
    for(let i=0;i<count;i++) {
      const S=a.S(), kind=i%8, sex=i%2?"f":"m", h=sex==="f"?150+rnd()*24:165+rnd()*25, age=20+Math.floor(rnd()*59);
      const w0=Math.round((h*h/10000)*(25+rnd()*10)*10)/10;
      let w=w0;
      const loss=Math.min(10,w0*.12), target=Math.round((w0-loss)*10)/10;
      const train=i%3===1?{n:3,min:40+(i%3)*20,type:"strength",days:[0,2,4]}:{n:0,min:0,type:"strength"};
      const hasPlan=i%7!==0, manual=i%13===0;
      Object.assign(S.profile,{sex,height:h,age,weight:w0,steps:i%4*2000,goal:"lose",train,manual:{on:manual,k:1875,p:140,f:60,c:170},adapt:null});
      S.weights={}; S.days={}; S.settings.carry=!manual&&i%4===1;
      S.plan=hasPlan?{type:"lose",start:w0,startDate:key(0),target,pace:i%3}:null;
      if(S.plan && i%4===0) {S.plan.brk={from:key(91),to:key(98)};S.plan.brks=[{from:key(22),to:key(27)}];}
      for(let d=0;d<months;d++) {
        now=base+d*864e5; const k=key(d); cases++;
        const inPause=!!(S.plan && ((22<=d && d<27) || (91<=d && d<98)) && i%4===0);
        if(!inPause && d>0) {
          const move=kind===0?-.045:kind===1?-.015:kind===2?-.19:kind===3?(27<d&&d<78?0:-.045):kind===4?(65<d&&d<105?.08:-.057):kind===5?.019:kind===6?(d%7>4?.16:-.055):-.034;
          w=Math.max(target-2,w+move);
        }
        if(!d || d%(kind===7?8:4)===0) {S.profile.weight=S.weights[k]=Math.round((w+(rnd()-.5)*(kind===2?.4:.9))*10)/10;}
        const norm=a.dayNorm(k), n=a.calcNorm(); normChecks++;
        if(!Number.isFinite(norm) || norm<=0 || n.p<0 || n.f<0 || n.c<0) bad(i,d,"finite nonnegative norms");
        if(manual ? norm!==1875 : norm+1<Math.max(sex==="f"?1200:1500,n.bmr*.9)) bad(i,d,"app norm minimum or manual mismatch");
        if((kind!==7 || d%3===0)&&rnd()>.09) {
          const total=Math.round(norm*(kind===5?1.25:kind===2?.84:.88+rnd()*.25));
          S.days[k]=[{id:k+"a",n:"a",meal:"breakfast",k:Math.round(total*.45),p:25,f:24,c:50},{id:k+"b",n:"b",meal:"dinner",k:total-Math.round(total*.45),p:45,f:43,c:60}];
        }
        if(S.plan && (d===65 || d===126) && i%5===1) a.planSlip();
        if(S.plan) {
          let p=a.pinfo(); if(d%4===0) {a.checkStage();p=a.pinfo();}
          if(!Number.isFinite(p.done)||p.done<0||p.done>1||p.reached!==(p.done===1)) bad(i,d,"progress range/finish");
          if(p.forecast) {
            forecasts++;
            if(!Number.isFinite(+p.end)||!Number.isFinite(p.expected)||p.expected> S.plan.start+1e-6||p.expected< S.plan.target-1e-6) bad(i,d,"date or expected direction");
            if(!p.ms.length||p.ms.some((m,j)=>j>0&&(m.exp>p.ms[j-1].exp||m.d<=p.ms[j-1].d))||p.ms.at(-1).exp!==S.plan.target||+p.ms.at(-1).d!==+p.end) bad(i,d,"milestones or target disagree");
            if(p.stage&&(p.stage.n<1||p.stage.n>p.ms.length||p.stage.frac<0||p.stage.frac>=1)) bad(i,d,"invalid active milestone");
          } else {
            skips++; if(p.end!==null||p.stage!==null) bad(i,d,"not forecastable but has timeline");
          }
          if(p.reached) ends++;
          if(inPause) paused++;
        }
        if(d%7===0){const p=a.plateauInfo(),k=a.adaptInfo(); if(p) stalls++;if(k) adaptations++;
          if((manual||inPause||S.plan&&a.pinfo().reached)&&(p||k)) bad(i,d,"stall/adaptation while manually set, paused or reached");
          if(a.coachList().some(c=>c.key==="fastw")) rapid++;
        }
      }
    }
  } finally {window.Date=RealDate;}
  return {cases,normChecks,forecasts,skips,ends,stalls,adaptations,paused,rapid,issues};
}"""
with sync_playwright() as pw:
    b=pw.chromium.launch()
    bad=0
    for seed in seeds:
        p=b.new_page(timezone_id="UTC",reduced_motion="reduce")
        p.route("**/*", lambda r:r.continue_() if r.request.url.startswith(url.split('/?')[0]+"/") else r.abort())
        p.goto(url); p.wait_for_function("typeof __porsiya === 'object'")
        out=p.evaluate(source,[seed,count]); print(seed,out,flush=True)
        bad+=len(out["issues"]);p.close()
    b.close()
assert not bad
