"""Adult weight-loss advice in isolated Chromium; no Telegram/backend calls."""
import os
from playwright.sync_api import sync_playwright
BASE=f"http://127.0.0.1:{os.getenv('NOMI_TEST_PORT','8765')}"
HOOK="""window.__porsiya.lossAudit = { pattern: patternInsight };"""
INIT=r"""
() => {
 const P=__porsiya, key=(i)=>{const d=new Date();d.setDate(d.getDate()-i);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
 const person=(steps,paused=false)=>{
   const S={onboarded:true,profile:{name:"Тест",sex:"f",age:34,height:168,weight:81,goal:"lose",
     train:{n:0,min:60,type:"mixed",days:[]},manual:{on:false}},weights:{},days:{},settings:{carry:false}};
   if(paused) S.plan={type:"lose",start:87,target:68,startDate:key(120),pace:1,brk:{from:key(4),to:key(-3)}};
   P.nomi.sim(S);
   for(let i=0;i<=28;i++){
     const k=key(i),d=new Date(k+"T12:00:00"),n=P.wk.nf(k),r=steps(i,d.getDay(),n);if(!r)continue;
     const [kr,pr,fr,N]=r,nk=P.dayNorm(k),K=kr*nk,p=pr*n.p,f=fr*n.f,c=Math.max(0,(K-4*p-9*f)/4);
     const m=["breakfast","lunch","dinner","snack"],names=["Творог 0%","Куриная грудка варёная","Салат с майонезом","Белый хлеб"];
     S.days[k]=Array.from({length:N},(_,j)=>({id:k+j,n:names[(i+j)%names.length],k:K/N,p:p/N,f:f/N,c:c/N,g:120,meal:m[j],t:+d+j*3600e3}));
     if(paused && i%3===0) S.weights[k]=81+i*.03;
   }
   return {S,R:P.nomi.sim(S)};
 };
 return {P,person,key};
}
"""
RUN=r"""
() => {
 const {P,person,key}=window.lossHarness, r={};
 const regular=(k,p=.98,f=.90,n=3)=>[k,p,f,n];
 const weekend=(wd)=>wd===0 || wd===6;
 person((i,wd)=>i>0 && regular(weekend(wd)?.98:.58));
 r.weekendsUnder=P.lossAudit.pattern();
 person((i,wd)=>i>0 && regular(weekend(wd)?1.33:.98));
 r.weekendsOver=P.lossAudit.pattern();
 person(i=>i>0 && regular(.4,.25,.25,1));
 r.partialCoach=P.coachList().find(x=>x.key==="prot")||null;
 person(i=>i>0 && regular(1.23,.46,1.05));
 r.overCoach=P.coachList().find(x=>x.key==="prot")||null;
 r.overPattern=P.lossAudit.pattern();
 person(i=>i>0 && regular(.96,.46,.9));
 r.ordinaryCoach=P.coachList().find(x=>x.key==="prot")||null;
 const mixed=person(i=>i>0 && regular(i<=7?1.14:.61,.95,i<=7?1.8:.8));
 r.mixed=mixed.R;
 const pa=person(i=>i>0 && regular(.72,.7,.85),true);
 r.pause=pa.R;
 const daily=(r)=> {const a=person(i=>i===0?regular(r,.5,.60):regular(.98,.9,.91));
   return P.simTip(a.S);
 };
 r.noBudget=daily(1.015);
 r.tightBudget=daily(.95);
 r.okBudget=daily(.70);
 return r;
}
"""

def main():
 with sync_playwright() as p:
  b=p.chromium.launch()
  pg=b.new_page(viewport={"width":390,"height":844})
  def route(r):
   if not r.request.url.startswith(BASE+"/"): return r.abort()
   if "/app.js?" not in r.request.url: return r.continue_()
   res=r.fetch()
   body=res.text()
   marker="  window.__porsiya.planSlip ="
   assert body.count(marker)==1
   return r.fulfill(response=res,body=body.replace(marker,HOOK+"\n"+marker))
  pg.route("**/*",route)
  pg.clock.set_fixed_time(__import__("datetime").datetime(2026,12,16,20))
  pg.goto(BASE+"/?demo=1&lang=ru")
  pg.wait_for_function("window.__porsiya?.lossAudit")
  pg.evaluate("window.lossHarness=("+INIT+")()")
  R=pg.evaluate(RUN)
  has_sub=lambda s: "Замени часть гарнира белковым" in s
  checks={
   "weekends below standard are not a reason to compensate": not R["weekendsUnder"] or "По выходным" not in R["weekendsUnder"]["t"],
   "true weekend excess remains without punitive compensating": "По выходным" in R["weekendsOver"]["t"] and "понедельник" not in R["weekendsOver"]["x"],
   "partial days are not protein-shortage evidence": not R["partialCoach"],
   "coach suggests swap when protein is low but calories high": R["overCoach"] and has_sub(R["overCoach"]["x"]) and "добавь" not in R["overCoach"]["x"],
   "home observation suggests swap on the same history": R["overPattern"] and has_sub(R["overPattern"]["x"]),
   "ordinary protein advice still works": R["ordinaryCoach"] and "добав" in R["ordinaryCoach"]["x"],
   "review does not urge cutting at patterned under-target history": R["mixed"]["mode"]!="over" and "снизить калории" not in R["mixed"]["act"]["s"],
   "maintenance pause does not display weight-loss feedback": R["pause"]["g"]=="keep" and R["pause"]["goal"] is None and "вес уходит" not in R["pause"]["act"]["s"],
   "no extra food instruction after budget exhausted": "Добери" not in R["noBudget"]["title"] and not R["noBudget"]["rows"],
   "suggested portions fit small remaining budget": all(x["k"]<=R["tightBudget"]["kN"]-R["tightBudget"]["t"]["k"]+1 for x in R["tightBudget"]["rows"]),
   "protein advice remains when budget exists": "Добери" in R["okBudget"]["title"],
  }
  pg.clock.set_fixed_time(__import__("datetime").datetime(2026,12,16,14))
  training=pg.evaluate(r"""() => {
    const {P,person}=window.lossHarness, out={};
    for(const [kind,weight,age,height] of [["zero",54.5,60,179],["positive",83,34,180]]){
      const {S}=person(i=>i===0?[.45,.6,.5,3]:[.95,.9,.9,3]);
      Object.assign(S.profile,{sex:"m",weight,age,height,train:{n:2,min:60,type:"cardio",days:[2,6]}});
      const d=P.simTip(S), c=P.coachList().find(x=>x.key.startsWith("train"));
      out[kind]=[d.title,d.text,c?.x||""];
    }
    return out;
  }""")
  checks["no zero-calorie training increase in either surface"]=training["zero"][0]!="Сегодня тренировка" and not training["zero"][2]
  num=lambda a: __import__("re").search(r"на (\d+) ккал",a)
  a,b=num(training["positive"][1]),num(training["positive"][2])
  checks["positive training adjustment agrees across surfaces"]=a and b and int(a[1])>0 and a[1]==b[1]
  pg.clock.set_fixed_time(__import__("datetime").datetime(2026,12,16,20))
  for locale in ("en","kk","uz"):
   pg.goto(BASE+f"/?demo=1&lang={locale}")
   pg.wait_for_function("window.__porsiya?.lossAudit && window.NOMI_DICT?.[window.NOMI_I18N?.LANG]")
   pg.evaluate("window.lossHarness=("+INIT+")()")
   local=pg.evaluate(RUN)
   for case,txt in (
      ("weekend",local["weekendsOver"]["x"]),
      ("pattern",local["overPattern"]["x"]),
      ("coach",local["overCoach"]["x"]),
      ("budget",local["noBudget"]["text"]),
   ):
    translated=pg.evaluate("s => NOMI_I18N.t(s)",txt)
    checks[f"localized {case} in {locale}"]=translated!=txt and not __import__("re").search("[А-Яа-яЁё]",translated) if locale!="kk" else translated!=txt and "Замени" not in translated
  for name,value in checks.items(): print("OK" if value else "FAIL",name)
  errors=[k for k,v in checks.items() if not v]
  print(f"{len(checks)} checks, ISSUES",errors or "none")
  assert not errors

if __name__=="__main__":
 main()
