"""Deterministic adult-only 182-day diary/plan/snapshot checks in isolated browsers."""
import json, os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

BASE = os.environ.get("NOMI_TEST_URL", "http://localhost:8765")
N = int(os.environ.get("NOMI_LOSS_PROFILES", "120"))
RUN = r"""({seed,index}) => {
  let rng=(seed*123457+index*749453+1)>>>0;
  const R=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
  const between=(a,b)=>a+(b-a)*R(), rnd=x=>Math.round(x*10)/10, Native=window.Date;
  const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const plus=(d,n)=>{const x=new Native(+d);x.setDate(x.getDate()+n);return x;};
  const day=(d)=>plus(first,d), P=__porsiya;
  const first=new Native(2025+index%2, (index*3)%12, 8+index%13, 13), sex=index%2?"m":"f";
  const height=Math.round(between(sex==="f"?150:164,sex==="f"?180:196)), age=Math.round(between(19,73));
  const start=rnd(between(24,39)*(height/100)**2), goal=rnd(Math.max(start*.82,22*(height/100)**2)), model=index%8;
  let t=+first, actual=start;
  window.Date=class extends Native { constructor(...a){super(...(a.length?a:[t]));} static now(){return t;} };
  const errors=[], flags={}, add=(name,i,got)=>{flags[name]=(flags[name]||0)+1;if(errors.length<5)errors.push({name,i,got});};
  try {
    P.simTip({onboarded:true,profile:{name:"QA",age,height,sex,weight:start,goal:"lose",steps:index%4===0?6500:0,train:index%3===0?{n:3,min:60,type:"strength",days:[0,2,4]}:{n:0}},settings:{carry:index%2===0},days:{},weights:{[key(first)]:start},plan:{type:"lose",start,target:Math.min(start-.5,goal),startDate:key(first),pace:index%3}});
    const S=P.state;
    const entries=(i,ratio,nm,n)=>Array.from({length:n},(_,j)=>({id:i+":"+j,n:j?"Гречка":"Белковый обед",k:Math.round(nm.k*ratio/n),p:rnd(nm.p*between(.63,1.18)/n),f:rnd(nm.f*between(.65,1.25)/n),c:rnd(nm.c/n),meal:j?"dinner":"lunch",g:180,t:t+j*3600000}));
    let weeks=0,plans=0,coaches=0,logDays=0;
    for(let i=0;i<182;i++){
      const d=day(i); t=+d; const k=key(d);
      if(i>0 && i%(index%5+2)===0){S.weights[k]=rnd(Math.max(S.plan.target-1,actual+between(-.62,.62)));S.profile.weight=S.weights[k];}
      // Cases: steady, plateau, regain, chaotic, sparse logs, large observed deficit, weekend peaks, maintenance.
      actual=Math.max(S.plan.target-1,actual+(model===1?between(-.04,.04):model===2&&i>50?between(.08,.19):model===5?between(-.26,-.11):between(-.16,.06)));
      if(model===7&&i===84)S.plan.brk={from:k,to:key(day(i+7))};
      P.toToday();
      const n=P.calcNorm(), dn=P.dayNorm(k), nf=P.wk.nf(k), rawBmr=10*S.profile.weight+6.25*height-5*age+(sex==="f"?-161:5), floor=Math.ceil(Math.max(rawBmr*.9,sex==="f"?1200:1500)/10)*10;
      if(!Number.isFinite(dn)||!Number.isFinite(nf.p)||!Number.isFinite(nf.f)||!Number.isFinite(nf.c)||dn<floor||nf.k<floor) add("day norm",i,[dn,nf,floor]);
      let ratio=(model===5?.58:model===6&&(d.getDay()===0||d.getDay()===6)?1.37:between(.78,1.16));
      if(R()>(model===4?.62:.08)){S.days[k]=entries(i,ratio,{...nf,k:dn},model===4||R()<.28?1:2);logDays++;}
      if(i%7===6){
        const pi=P.planInfo(), firstWeight=S.plan.start, target=S.plan.target;
        if(!pi||!Number.isFinite(pi.done)||pi.done<0||pi.done>1||pi.reached!== (pi.done===1))add("plan progress",i,pi&&pi.done);
        if(pi?.forecast){
          plans++;
          const ms=pi.ms, last=ms.at(-1);
          if(!last||last.exp!==target||+last.d!==+pi.end||ms.some((x,j)=>!Number.isFinite(+x.d)||x.exp>firstWeight||x.exp<target||j>0&&(+x.d<=+ms[j-1].d||x.exp>ms[j-1].exp)))add("plan milestones",i,[ms?.length,pi.end,target]);
        } else if(pi&&(pi.stage!==null||pi.end!==null))add("unavailable forecast displayed",i,pi.end);
        const {wkc,wkp}=P.weekPair();
        for(const week of [wkc,wkp]){
          const [y,m,d]=week.w.split("-").map(Number), mon=new Native(y,m-1,d,13), keys=Array.from({length:7},(_,a)=>key(plus(mon,a))).filter(x=>x<=k&&S.days[x]?.length);
          const gotK=keys.map(x=>S.days[x].reduce((s,e)=>s+e.k,0)), gotP=keys.map(x=>Math.round(S.days[x].reduce((s,e)=>s+e.p,0)*10));
          const inNorm=keys.filter((x,j)=>{const n=P.dayNorm(x);return Math.abs(gotK[j]-n)<=n*.1;}).length;
          const expected=[keys.length, Math.round(gotK.reduce((a,b)=>a+b,0)/Math.max(1,keys.length)), Math.round(gotP.reduce((a,b)=>a+b,0)/(10*Math.max(1,keys.length))), inNorm];
          const actual=[week.days,week.avgK,week.avgP,week.inNorm];
          if(JSON.stringify(actual)!==JSON.stringify(expected))add("weekly totals",i,[week.w,expected,actual]);
          weeks++;
        }
        if(i%14===13){
          const advice=P.coachList(); coaches++;
          if(!Array.isArray(advice)||advice.some(x=>typeof x.t!=="string"||typeof x.x!=="string"||/NaN|undefined|Infinity/.test(x.t+" "+x.x)))add("broken coaching output",i,advice?.map(x=>x.key));
        }
      }
    }
    return {weeks,plans,coaches,logDays,errors,flags};
  } finally {window.Date=Native;}
}"""
zones = ("Asia/Tashkent", "America/Los_Angeles", "Pacific/Kiritimati")
with sync_playwright() as p:
    browser = p.chromium.launch()
    overall = {"day_checks": 0, "weekly_snapshots": 0, "plan_checks": 0, "advice_checks": 0}
    issues = {}
    for seed, zone in enumerate(zones, 71):
        pc = browser.new_context(timezone_id=zone, viewport={"width":390,"height":844})
        page = pc.new_page()
        page.route("**/*", lambda r: r.continue_() if urlsplit(r.request.url).netloc == urlsplit(BASE).netloc else r.abort())
        page.goto(BASE + "/?demo=1&lang=ru")
        page.wait_for_function("window.__porsiya?.weekPair")
        for index in range(N):
            x = page.evaluate(RUN, {"seed": seed, "index": index})
            overall["day_checks"] += 182
            for dst, src in [("weekly_snapshots","weeks"),("plan_checks","plans"),("advice_checks","coaches")]:
                overall[dst] += x[src]
            for k,v in x["flags"].items():
                if k not in issues:
                    print("FIRST", zone,index,json.dumps(x["errors"],ensure_ascii=False),flush=True)
                issues[k] = issues.get(k,0)+v
        print(zone,N,"profiles",flush=True)
        pc.close()
    browser.close()
print("COVERAGE",overall)
print("ISSUES",issues or "none")
assert not issues
