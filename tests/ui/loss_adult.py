"""Weight-loss plan regressions on synthetic adult accounts. No external calls."""
import os
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright

url=os.getenv("NOMI_TEST_URL","http://localhost:8765")+"/?demo=1&lang=ru"
check=[]
def case(name, actual, expected):
    check.append((name,actual==expected,actual,expected))
def time(y,m,d,h=12):
    return datetime(y,m,d,h,tzinfo=timezone.utc)
def attach(b, dt, tz="UTC"):
    pg=b.new_page(timezone_id=tz)
    pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url.split('/?')[0]+"/") else r.abort())
    pg.clock.set_fixed_time(dt)
    pg.goto(url)
    pg.wait_for_function("typeof __porsiya === 'object'")
    return pg

with sync_playwright() as pw:
    b=pw.chromium.launch()
    p=attach(b,time(2026,9,15))
    E=p.evaluate
    E("""()=>{const a=__porsiya,S=a.S(); a.closeSheet();
      S.profile.sex="m";Object.assign(S.profile,{height:178,age:43,weight:96,steps:0,goal:"lose",adapt:null,manual:{on:false},train:{n:0,min:0,type:"strength"}});
      S.weights={"2026-01-01":100,"2026-09-15":96}; S.days={}; S.settings={...S.settings,carry:false,brkSkip:null,adaptSkip:null,platSkip:null};
      S.plan={type:"lose",start:100,startDate:"2026-01-01",target:75,pace:0,brk:{from:"2026-02-10",to:"2026-02-17"}};
      a.toToday(); a.show("today",{force:true});
    }""")
    first=E("()=>{const a=__porsiya,q=a.pinfo();return [a.dayNorm('2026-02-12'),q.end.toJSON().slice(0,10),q.ms[0].d.toJSON().slice(0,10),q.expected]}")
    case("pause never shifts already-due first milestone",first[2],"2026-02-01")
    E("document.querySelector('#sm-brk').click()")
    second=E("()=>{const a=__porsiya,q=a.pinfo();return [a.dayNorm('2026-02-12'),a.dayNorm('2026-09-15'),q.end.toJSON().slice(0,10),q.ms[0].d.toJSON().slice(0,10),q.expected]}")
    case("both recorded maintenance breaks keep their diary norm",[second[0],second[1]],[first[0],first[0]])
    case("second break extends ETA by seven additional days",(datetime.fromisoformat(second[2])-datetime.fromisoformat(first[1])).days,7)
    p.clock.set_fixed_time(time(2026,9,18))
    during=E("__porsiya.pinfo().expected")
    case("weight forecast freezes on each day of active maintenance",during,second[4])
    E("__porsiya.toToday(); __porsiya.refreshAll(); document.querySelector('#sm-brk-end').click()")
    ended=E("()=>{const a=__porsiya,q=a.pinfo();return [a.dayNorm('2026-02-12'),a.dayNorm('2026-09-17'),a.dayNorm('2026-09-18'),q.end.toJSON().slice(0,10)]}")
    case("early end retains both periods and resets norm only on end date",[ended[0],ended[1],ended[2]<ended[1],(datetime.fromisoformat(ended[3])-datetime.fromisoformat(first[1])).days],[first[0],first[0],True,3])
    E("""()=>{const a=__porsiya,S=a.S();S.profile.weight=75; S.plan={type:"lose",start:100,startDate:"2026-01-01",target:75,pace:1};
       S.weights={"2026-01-01":100,"2026-08-01":75,"2026-08-31":75,"2026-09-05":75,"2026-09-12":75,"2026-09-18":75};
       a.refreshAll();
    }""")
    case("settled at goal is not classified as stalled",E("()=>[__porsiya.pinfo().reached, !!__porsiya.plateauInfo()]"),[True,False])
    E("""()=>{const a=__porsiya,S=a.S();S.profile.weight=90;S.plan={type:"lose",start:100,startDate:"2026-01-01",target:75,pace:1};
      S.weights={"2026-08-01":95,"2026-09-01":91,"2026-09-12":90.5,"2026-09-18":90,"2026-10-01":70};
      a.refreshAll();}""")
    q=E("()=>{const p=__porsiya.pinfo();return [p.cur,p.reached,p.tw]}")
    case("future sync weights cannot inject current success or interpolate before date",[q[0],q[1],q[2]>=90],[90,False,True])
    E("""()=>{const a=__porsiya,S=a.S();S.profile.weight=96; S.plan={type:"lose",start:100,startDate:"2026-01-01",since:"2026-08-15",target:75,pace:1};
      S.weights={"2026-08-15":96,"2026-09-18":96};S.days={};
      a.toToday();a.refreshAll();}""")
    case("reprojected start doesn't offer break before 12 genuine weeks",E("!!__porsiya.breakInfo()"),False)
    E("""()=>{const a=__porsiya,S=a.S();S.profile.weight=96;S.plan={type:"lose",start:100,startDate:"2026-01-01",target:75,pace:1};
      S.weights={"2026-01-01":100,"2026-07-01":104,"2026-08-21":104,"2026-08-28":102,"2026-09-04":100,"2026-09-11":98,"2026-09-18":96};
      S.days={};a.openGoal();a.planCheck();}""")
    case("recent rapid loss trumps cumulatively behind plan",E("""()=>[__porsiya.pinfo().diff < -0.6,document.querySelector('.pc-hero b').textContent,[...document.querySelectorAll('[data-pc]')].map(e=>e.dataset.pc)]"""),[True,"Вес уходит очень быстро",["ok"]])
    E("""()=>{const a=__porsiya,S=a.S();S.profile.weight=96;S.plan={type:"lose",start:100,startDate:"2026-01-01",target:75,pace:1,
      brk:{from:"2026-09-15",to:"2026-09-22"}};S.weights={"2026-01-01":100,"2026-09-18":96};
      a.planCheck();}""")
    case("active maintenance isn't presented as lag or deficit",E("""()=>[document.querySelector('.pc-hero b').textContent,[...document.querySelectorAll('[data-pc]')].map(e=>e.dataset.pc)]"""),["Неделя на поддержании",["ok"]])
    adjustment=E("""()=>{const a=__porsiya,S=a.S(); S.settings.carry=true;
      S.days["2026-09-14"]=[{id:"carry",n:"Приём",k:3000,p:40,f:40,c:100,meal:"lunch",t:Date.now()}];
      S.profile.train={n:3,min:60,type:"strength",days:[0,2,4]};
      a.closeSheet(); a.toToday();a.refreshAll();
      const values=[a.dayNorm("2026-09-18"),document.querySelector('#t-smart p').textContent.match(/[0-9\u2060\u2009 ]+(?= ккал)/)[0].replace(/[^0-9]/g,"")];
      S.settings.carry=false; return [values[0]===a.dayNorm("2026-09-18"),+values[1]===a.dayNorm("2026-09-18")];}""")
    case("maintenance suspends carry and shows actual training-day norm",adjustment,[True,True])
    E("""()=>{const a=__porsiya,S=a.S();S.profile.manual={on:true,k:1800,p:100,f:60,c:180};a.refreshAll()}""")
    case("manual norm hides existing maintenance controls",E("""()=>[__porsiya.dayNorm("2026-09-18"),!!document.querySelector('#sm-brk-end')]"""),[1800,False])
    E("""()=>{const a=__porsiya,S=a.S();a.closeSheet();
      Object.assign(S.profile,{manual:{on:false},goal:"lose",weight:96,train:{n:3,min:120,type:"cardio",days:[0,2,4]}});
      S.settings.carry=false;S.plan={type:"lose",start:100,startDate:"2026-01-01",target:75,pace:1};S.weights={"2026-01-01":100,"2026-09-18":96};S.days={};
      for(const day of [5,6,8,10,12,13,15,17]){
        const k="2026-09-"+String(day).padStart(2,"0");
        S.days[k]=[{id:k,n:"Еда",g:100,k:a.dayNorm(k),p:100,f:60,c:100,meal:"lunch",t:Date.now()}];
      }
      a.planCheck();
    }""")
    case("logged rest days compare with their respective targets",E("document.querySelector('.pc-hero p').textContent.includes('Калории в норме')"),True)
    E("""()=>{const a=__porsiya,S=a.S();for(const day of Object.values(S.days)) day[0].k*=0.7;a.planCheck()}""")
    case("low diary calories are not described as within norm or invitation to replan",E("""()=>[document.querySelector('.pc-hero p').textContent.startsWith('В дневнике меньше калорий'),[...document.querySelectorAll('[data-pc]')].map(x=>x.dataset.pc)]"""),[True,["ok"]])
    v=E("""()=>{const a=__porsiya,S=a.S();a.closeSheet();
      S.profile.weight=90; S.plan={type:"lose",start:100,startDate:"2026-01-01",target:75,pace:1};
      S.weights={"2026-09-01":90,"2026-10-01":70};a.toToday();a.refreshAll();
      const due=!!document.querySelector("#goal-open [data-weigh]"), tip=a.coachList().some(c=>c.key==="weigh");a.weightSheet();
      return [due,tip,document.querySelector('[data-step="w"] [data-v]').textContent];
    }""")
    case("future weight does not prefill today or suppress weighing reminders",v,[True,True,"90"])
    p.close()

    p=attach(b,time(2027,4,3),"Europe/Berlin")
    p.evaluate("""()=>{const a=__porsiya,S=a.S();S.plan=null;S.profile.goal="lose";S.profile.weight=84;
      S.weights={"2027-03-05":92,"2027-03-20":90,"2027-03-27":87,"2027-04-03":84};S.settings.carry=false;S.days={};
      a.refreshAll();}""")
    case("14 local days spanning DST qualify rapid-loss trend",p.evaluate("__porsiya.coachList().some(x=>x.key==='fastw')"),True)
    p.close()
    b.close()

for name, ok, actual, expected in check:
    print("OK" if ok else "FAIL",name,actual,expected)
assert all(c[1] for c in check)
