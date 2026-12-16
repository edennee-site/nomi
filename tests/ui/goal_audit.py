"""Synthetic checks of goal bounds, edited weights, stages, and training-day floor."""
import os
from datetime import datetime
from playwright.sync_api import sync_playwright

URL = os.getenv("NOMI_TEST_URL", "http://localhost:8765") + "/?demo=1&lang=ru"
checks = []

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(URL.split("/?")[0]) else r.abort())
    page.clock.set_fixed_time(datetime(2026, 4, 15, 12))
    page.goto(URL)
    page.wait_for_function("typeof __porsiya === 'object'")
    E = page.evaluate
    for typ, start, target, kg, date in [
        ("lose", 80, 78.1, 80, "2026-02-01"),
        ("gain", 75, 75.8, 75, "2026-02-01"),
        ("lose", 80, 79.5, 80, "2026-01-31"),
        ("gain", 75, 75.5, 75, "2026-01-31"),
    ]:
        timeline = E("""([type,start,target,kg,startDate]) => {
          const a=__porsiya,S=a.S();S.profile.goal=type;S.profile.sex="m";S.profile.weight=kg;
          S.profile.manual.on=false;S.plan={type,start,target,startDate,pace:1};S.weights={[startDate]:kg};
          const p=a.planInfo(), last=p.ms.at(-1);
          return [last.exp,last.d.getTime()===p.end.getTime(),p.ms.filter(m=>m.exp===target).length,p.stage.to];
        }""", [typ, start, target, kg, date])
        checks.append((f"{typ} final milestone", timeline[:3] == [target, True, 1], timeline))
    a = E("""() => {
      const a=__porsiya,S=a.S();S.weights={'2026-04-01':70,'2026-04-08':71,'2026-04-15':72};
      const prev=a.weightTrend().now; S.weights['2026-04-08']=73;
      return [prev,a.weightTrend().now];
    }""")
    checks.append(("historical correction changes trend", a[1]>a[0], a))
    a = E("""() => {
      const a=__porsiya,S=a.S();S.plan=null;S.profile.goal="lose";S.profile.sex="f";
      Object.assign(S.profile,{weight:45,height:150,age:40,steps:0,adapt:null,train:{n:3,min:60,type:"strength",days:[0,2,4]}});
      S.profile.manual.on=false;S.settings.carry=false;return [a.calcNorm().k,a.dayNorm("2026-04-16")];
    }""")
    checks.append(("rest-day recommendation stays above own floor", a[1]>=1200, a))
    E("""() => {
      const a=__porsiya,S=a.S();S.plan=null;S.profile.goal="lose";Object.assign(S.profile,{weight:50,height:170});
      S.weights={'2026-04-15':50};a.openGoal();
    }""")
    checks.append(("block goal when loss below own minimum", page.locator("#pe-save").is_disabled(), page.locator("#pe-sum").inner_text()))
    E("""() => {const a=__porsiya,S=a.S();a.closeSheet();S.profile.weight=75;S.profile.goal="lose";
      S.weights={'2026-04-01':75,'2026-04-08':75,'2026-04-15':75};S.plan={type:"lose",start:80,target:75,startDate:"2026-01-01",pace:1}; /* цель засчитывается по среднему весу (2.1.539) */
      a.openGoal();a.planCheck();}""")
    saved = E("JSON.stringify(__porsiya.S().plan)")
    page.locator('[data-pc="new"]').click()
    current = E("JSON.stringify(__porsiya.S().plan)")
    checks.append(("new-goal draft preserves completed goal", current == saved, current))
    page.locator("#sh-back").click()
    checks.append(("back from new-goal draft still offers next steps", page.locator('[data-pc="new"]').is_visible(), E("JSON.stringify(__porsiya.S().plan)")))
    page.locator('[data-pc="new"]').click()
    page.locator("#pe-save").click()
    submitted=E("(()=>{const p=__porsiya.S().plan;return [p.type,p.start,p.target,p.startDate]})()")
    checks.append(("save replaces old goal using current starting point", submitted == ["lose",75,71,"2026-04-15"], submitted))
    for typ, start, target, prior, recent in [
        ("lose",80,75,75,75.5), ("gain",70,75,75,74.5),
    ]:
        r=E("""([type,start,target,prior,recent]) => {
          const a=__porsiya,S=a.S();S.profile.goal=type;S.profile.manual.on=false;
          S.plan={type,start,target,startDate:"2026-01-01",pace:1};
          S.weights={"2026-03-25":prior,"2026-04-01":prior,"2026-04-08":prior,"2026-04-15":recent};
          let p=a.planInfo(); return [p.reached,p.ms.at(-1).ok,p.stage && p.stage.to,p.done];
        }""", [typ,start,target,prior,recent])
        checks.append((f"{typ} still active after rollback around target", r[0:2] == [False,False] and r[2] is not None and r[3]<1, r))
    for typ, start, target, current, edit in [
        ("lose",80,72,100,90), ("gain",80,87,65,74),
    ]:
        E("""([type,start,target,current]) => {
          const a=__porsiya,S=a.S();a.closeSheet();S.profile.goal=type;S.profile.weight=current;
          S.weights={"2026-04-15":current};S.plan={type,start,target,startDate:"2026-01-01",pace:1};
          a.openGoal();
        }""", [typ,start,target,current])
        page.locator("#pd-edit").click()
        page.locator('[data-step="target"] .val').click()
        page.keyboard.press("Control+a")
        page.keyboard.type(str(edit))
        page.keyboard.press("Enter")
        page.locator("#pe-save").click()
        res=E("(()=>{const p=__porsiya.S().plan;return [p.start,p.target,p.startDate]})()")
        checks.append((f"{typ} edit goal after rollback uses directionally valid starting weight", res == [current,edit,"2026-04-15"], res))
    for lang, expected in [
        ("ru","При текущей расчётной норме"), ("en","With your current calculated"),
        ("kk","Қазіргі есептелген"), ("uz","Hozirgi hisoblangan"),
    ]:
        page.goto(URL.replace("lang=ru", "lang="+lang))
        page.wait_for_function("typeof __porsiya === 'object'")
        E("""() => {const a=__porsiya,S=a.S();
          Object.assign(S.profile,{height:130,weight:45,age:90,sex:"f",steps:0,train:{n:0,min:0,type:"strength"},adapt:null,goal:"lose"});
          S.plan=null;S.weights={"2026-04-15":45};a.openGoal();
        }""")
        page.wait_for_timeout(160)
        warn=page.locator("#pe-sum").inner_text()
        checks.append((f"{lang} no loss ETA when minimum exceeds expenditure",page.locator("#pe-save").is_disabled() and expected in warn,warn))
    page.goto(URL)
    page.wait_for_function("typeof __porsiya === 'object'")
    before=E("""() => {const a=__porsiya,S=a.S();
      Object.assign(S.profile,{height:130,weight:45,age:90,sex:"f",steps:0,train:{n:0,min:0,type:"strength"},adapt:null,goal:"lose"});
      S.weights={"2026-03-01":45,"2026-04-01":44.9,"2026-04-15":45};
      S.plan={type:"lose",start:45,target:41,startDate:"2026-03-01",pace:1};
      a.refreshAll(); return JSON.stringify(S.plan);
    }""")
    calc=E("(()=>{const a=__porsiya,p=a.pinfo();return [p.forecast,p.end,p.expected,p.stage,p.ms.length,a.coachList().some(c=>/^(half|pace-)/.test(c.key))]})()")
    checks.append(("existing unforecastable plan exports no timeline or stage advice",calc == [False,None,None,None,0,False],calc))
    checks.append(("existing plan card describes missing estimate","Срок не рассчитан" in page.locator("#goal-open").inner_text(),page.locator("#goal-open").inner_text()))
    page.locator("#goal-open").click()
    checks.append(("details keep goal but hide ETA and disable recalc",page.locator("#pd-re").is_disabled() and "Финиш" not in page.locator("#sh-body").inner_text(),page.locator("#sh-body").inner_text()))
    E("__porsiya.planCheck()")
    checks.append(("existing plan check warns without nudging speed",page.locator("[data-pc]").count() == 1 and page.locator("[data-pc=ok]").is_visible() and "Срок не рассчитан" in page.locator("#sh-body").inner_text(),page.locator("#sh-body").inner_text()))
    E("__porsiya.planSlip()")
    checks.append(("cannot reschedule without valid estimate; old plan retained",E("JSON.stringify(__porsiya.S().plan)") == before,before))
    for kind, field, val in [
        ("invalid date","startDate","2026-99-99"),
        ("impossible calendar day","startDate","2026-02-30"),
        ("huge finite weight","target",1e99),
    ]:
        E("""([field,val])=>{const S=__porsiya.S(), s={...S};
          s.plan={type:"gain",start:45,target:55,startDate:"2026-04-01",pace:1,[field]:val};
          s.days["2026-04-15"]=[{id:"audit",n:"Audit apple",k:75,p:0,f:0,c:18}];
          localStorage.setItem("porsiya.demo",JSON.stringify(s));}""",[field,val])
        page.reload()
        page.wait_for_function("typeof __porsiya === 'object'")
        actual=E("(()=>{const s=__porsiya.S();return [s.plan==null,s.days['2026-04-15'][0].n,s.weights['2026-04-15']]})()")
        checks.append((f"discard {kind} only, keep diary and weight entries",actual == [True,"Audit apple",45],actual))
    rollback=E("""() => {const a=__porsiya,S=a.S();
      Object.assign(S.profile,{height:170,weight:75,age:35,sex:"m",goal:"lose"});
      S.plan={type:"lose",start:80,target:75,startDate:"2026-02-01",pace:1};
      S.weights={"2026-04-01":75,"2026-04-08":75,"2026-04-15":75};
      a.checkStage(); const first=a.pinfo().reached;
      S.weights["2026-04-15"]=75.4;
      a.checkStage(); const noise=a.pinfo().reached;
      S.weights={"2026-04-01":76.1,"2026-04-08":76.1,"2026-04-15":76.1};
      a.checkStage(); return [first,noise,a.pinfo().reached,a.pinfo().stage.to];
    }""")
    checks.append(("confirmed target survives scale noise but reopens on real rollback",rollback == [True,True,False,75],rollback))
    browser.close()

for name, ok, result in checks:
    print("OK" if ok else "FAIL", name, result)
assert all(ok for _,ok,_ in checks)
