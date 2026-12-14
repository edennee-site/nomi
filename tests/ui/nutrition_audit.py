"""Diary totals, exact norms, dates, portion edits and weekly macro targets."""
import os
import re
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright

URL = os.environ.get("NOMI_TEST_URL", "http://localhost:8765")
raw = lambda s: int(re.sub(r"[^0-9]", "", s) or "0")
checks = []
def check(name, ok, actual):
    checks.append((name, ok, actual))
MON, TUE, THU, FRI = "2026-12-14", "2026-12-15", "2026-12-17", "2026-12-18"
def stamp(y,m,d,h=12,mm=0):
    return datetime(y,m,d,h,mm,tzinfo=timezone.utc)

with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width":390,"height":844}, reduced_motion="reduce", timezone_id="UTC")
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(URL+"/") else r.abort())
    page.clock.set_fixed_time(stamp(2026,12,18))
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(URL+"/?demo=1&lang=ru")
    page.wait_for_function("typeof __porsiya === 'object'")
    E = page.evaluate
    E("""() => {const a=__porsiya,S=a.S();
      a.closeSheet(); Object.assign(S.profile,{weight:90,height:178,age:30,sex:"m",steps:0,adapt:null,goal:"lose",train:{n:0,min:0,type:"strength"},manual:{on:false}});
      S.weights={"2026-11-01":90};S.days={};S.settings.carry=false;
      S.plan={type:"lose",start:90,target:82,startDate:"2026-11-01",pace:1,brk:{from:"2026-12-15",to:"2026-12-17"}};
    }""")
    norms=E("['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18'].map(k=>__porsiya.dayNorm(k))")
    check("past pause uses maintenance on its own days only",norms[1]==norms[2] and norms[1]>norms[0] and norms[0]==norms[3]==norms[4],norms)
    page.clock.set_fixed_time(stamp(2026,12,16))
    snapshot=E("['2026-12-14','2026-12-15','2026-12-17'].map(k=>__porsiya.dayNorm(k))")
    check("viewing during a pause does not alter other dates",snapshot == [norms[0],norms[1],norms[3]] and snapshot[0]<snapshot[1] and snapshot[0]==snapshot[2],snapshot)
    page.clock.set_fixed_time(stamp(2026,12,18))
    E("""() => {const a=__porsiya,S=a.S();
      a.closeSheet(); S.plan=null;
      Object.assign(S.profile,{weight:80,goal:"keep",train:{n:2,min:90,type:"cardio",days:[0,4]},manual:{on:false}});
      S.weights={"2026-12-14":70,"2026-12-18":80};S.days={};S.settings.carry=false;
      for(const day of ["2026-12-14","2026-12-15","2026-12-18"]){
        const n=a.calcNorm(),delta=day==="2026-12-15"? -220 : 540; S.days[day]=[{id:day,n:"Тест",meal:"lunch",k:n.k+delta,p:n.p,f:n.f,c:Math.round(n.c+delta/4),g:100,t:Date.now()}];
      }
      a.toToday();a.show('today',{force:true});document.querySelector('#c-c').click();
    }""")
    expect=E("(()=>{const a=__porsiya;const ds=['2026-12-14','2026-12-15','2026-12-18']; return ds.map(k=>a.S().days[k][0].c)})()")
    wk=E("document.querySelector('#mw').parentElement.querySelector('.c-head .muted').textContent")
    check("weekly carb goals include own training- and rest-day goals","3 из 3" in wk and expect[0]>expect[1],(wk,expect))
    E("""() => {const a=__porsiya;a.closeSheet();a.show('history',{force:true}); document.querySelector('#h-days [data-k="2026-12-14"]').click();document.querySelector('#c-p').click()}""")
    perkg=page.locator("#sh-body .stats3 .num").nth(1).text_content()
    want=E("(__porsiya.S().days['2026-12-14'][0].p/70).toFixed(1)").replace(".",",")
    check("old macro day uses its recorded per-kg denominator",float(want.replace(",", ".")) == float(perkg.split()[0].replace(",", ".")),(want,perkg))
    E("""() => {const a=__porsiya,S=a.S();a.closeSheet(); S.plan=null; S.days={};
      S.weights={};S.settings.carry=true; S.profile.manual={on:true,k:2000,p:140,f:60,c:200};
      const make=(id,k,p,f,c,g,meal)=>({id,n:id,meal,k,p,f,c,g,t:Date.now()});
      S.days["2026-12-14"]=[make("prev",3000,100,30,200,100,"lunch")];
      S.days["2026-12-18"]=[make("portion",330,12.3,4.3,51,150,"lunch"),make("plain",300,15.1,5.2,50,0,"snack")];
      a.toToday(); a.show("today",{force:true});a.editEntry("portion");
    }""")
    page.locator('[data-step=g] .val').click()
    page.keyboard.press("Control+a")
    page.keyboard.type("300")
    page.keyboard.press("Enter")
    E("document.querySelector('#pe-mb').click()")
    page.locator('input[data-pv=p]').fill("24,7")
    E("document.querySelector('#pe-save').click()")
    page.wait_for_timeout(250)
    expected=[960,39.8,13.8,152]
    stored=E("""()=>{const a=__porsiya.S().days['2026-12-18']; return ['k','p','f','c'].map(k=>Math.round(a.reduce((s,r)=>s+r[k],0)*10)/10)}""")
    check("doubling grams plus decimal comma keeps exact totals",stored==expected,stored)
    kday=raw(page.locator("#v-kn").inner_text()); today=[raw(page.locator("#cal-chip").inner_text()),*[raw(page.locator("#v-"+k).inner_text()) for k in "kpfc"]]
    E("document.querySelector('#c-cal').click()")
    page.wait_for_timeout(180)
    detail=[raw(page.locator("#sh-body .d-hero .chip").inner_text()),raw(page.locator("#sh-body .d-hero .big .num").inner_text()),raw(page.locator("#sh-body .d-hero .big .of").inner_text())]
    E("""() => {const a=__porsiya;a.closeSheet();a.show('history',{force:true});document.querySelector('#hbars [data-k="2026-12-18"]').click()}""")
    page.wait_for_timeout(250)
    hist=[raw(page.locator("#h-days [data-k='2026-12-18'] .pv2 span").inner_text()),raw(page.locator("#h-val").inner_text()),raw(page.locator("#h-nk").inner_text()),*[raw(page.locator("#h-mac ."+k).inner_text()) for k in "pfc"]]
    E("""() => {const a=__porsiya;a.show('calendar',{force:true});document.querySelector('#cal-grid [data-k="2026-12-18"]').click()}""")
    cal=[raw(page.locator("#cal-day .mtag.k").inner_text()),raw(page.locator("#cal-day .mid .num").inner_text()),*[raw(page.locator("#cal-day .mtag."+k).inner_text()) for k in "pfc"]]
    check("carry cap, exact rounded calories and macros agree on four surfaces", kday==1600 and today==[60,960,40,14,152] and detail==[60,960,1600] and hist==[60,960,1600,40,14,152] and cal==[60,960,40,14,152],(today,detail,hist,cal,kday))
    E("__porsiya.editEntry('portion'); document.querySelector('#pe-mb').click()")
    page.locator('input[data-pv=k]').fill("Infinity")
    E("document.querySelector('#pe-save').click()")
    finite=E("Number.isFinite(__porsiya.S().days['2026-12-18'][0].k)")
    check("numeric paste cannot introduce infinity",finite,finite)
    # Fresh draft at 23:59; old overlay may stay open after date changes.
    E("""()=>{const a=__porsiya;a.closeSheet();a.toToday();a.show('today',{force:true});a.openAdd('manual')}""")
    page.locator("#m-n").fill("До полуночи")
    page.locator("#m-k").fill("420")
    page.clock.set_fixed_time(stamp(2026,12,19,0,1))
    E("document.dispatchEvent(new Event('visibilitychange'))")
    E("document.querySelector('#m-add').click()")
    landed=E("Object.keys(__porsiya.S().days).find(d=>__porsiya.S().days[d].some(e=>e.n==='До полуночи'))")
    check("midnight retains the intended diary date",landed=="2026-12-18",landed)
    page.clock.set_fixed_time(stamp(2026,12,19))
    E("""()=>{const a=__porsiya,S=a.S();a.closeSheet();S.days={}; S.settings.carry=false;
      S.profile.manual={on:true,k:1200,p:10,f:10,c:10};
      S.days["2026-12-19"]=Array.from({length:55},(_,i)=>({id:"e"+i,n:"Порция",k:i===0?1206:0,p:0.1,f:0.1,c:0.1,g:1,meal:"lunch",t:Date.now()}));
      a.toToday();a.show('today',{force:true});
    }""")
    page.wait_for_timeout(200)
    tie=[*[raw(page.locator("#v-"+k).inner_text()) for k in "pfc"],raw(page.locator("#cal-chip").inner_text())]
    check("exact decimal ties round up (5.5 g and 100.5%)",tie==[6,6,6,101],tie)
    E("""() => {const a=__porsiya,S=a.S();
      const E=(k,i)=>({id:'th'+i,n:'Порог',k,p:0,f:0,c:0,g:100,meal:'lunch',t:Date.now()});
      for(let i=0;i<4;i++) S.days['2026-12-'+(14+i)]=[E([1079,1080,1320,1321][i],i)];
      a.show('history',{force:true});
    }""")
    colors=E("""()=>[14,15,16,17].map(d=>document.querySelector('#h-days [data-k="2026-12-'+d+'"] .pi').classList[1])""")
    check("90% and 110% inclusive, next kcal outside",colors==["t-n","t-cal","t-cal","t-pro"],colors)
    E("""()=>{const a=__porsiya,S=a.S();
      S.days["2026-12-19"]=[{id:"q",n:"Порция без граммов",q:1,g:0,k:120,p:10.5,f:2,c:5,meal:"lunch",t:Date.now()}];
      a.editEntry("q")
    }""")
    page.locator('[data-step=q] .val').click()
    page.keyboard.press("Control+a")
    page.keyboard.type("2.5")
    page.keyboard.press("Enter")
    E("document.querySelector('#pe-save').click()")
    portion=E("Object.values(__porsiya.S().days['2026-12-19']).map(({g,q,k,p,f,c})=>[g,q,k,p,f,c])[0]")
    check("portion without grams scales all nutrients at 2.5 portions",portion==[0,2.5,300,26.3,5,12.5],portion)
    E("""()=>{const a=__porsiya,S=a.S();
      S.days["2026-12-19"]=[{id:"r",n:"Проверяем точность",g:100,k:101,p:1.1,f:2.1,c:3.3,meal:"lunch",t:Date.now()}];
    }""")
    for grams in (50,100):
        E("__porsiya.editEntry('r')")
        page.locator('[data-step=g] .val').click()
        page.keyboard.press("Control+a")
        page.keyboard.type(str(grams))
        page.keyboard.press("Enter")
        E("document.querySelector('#pe-save').click()")
    restored=E("(()=>{const {g,k,p,f,c}=__porsiya.S().days['2026-12-19'][0];return [g,k,p,f,c]})()")
    check("save 100g -> 50g -> 100g does not accumulate rounding drift",restored==[100,101,1.1,2.1,3.3],restored)
    for when, click, src_date, dest_date, meal_type, other in [
        (stamp(2026,12,18,10,59), stamp(2026,12,18,11,1), "2026-12-17", "2026-12-18", "breakfast", "lunch"),
        (stamp(2026,12,18,23,59), stamp(2026,12,19,0,1), "2026-12-17", "2026-12-18", "snack", "lunch"),
    ]:
        page.clock.set_fixed_time(when)
        E("""([src,meal,other])=>{const a=__porsiya,S=a.S();
          a.closeSheet();
          S.days={[src]:[{id:"target",n:"Видимый приём",g:100,k:160,p:10.5,f:2,c:5,meal,t:Date.now()},{id:"other",n:"Другой приём",g:100,k:700,p:20,f:8,c:20,meal:other,t:Date.now()}]};
          a.toToday();a.show('today',{force:true});
        }""",[src_date,meal_type,other])
        assert page.locator("#rep-btn").is_visible()
        page.clock.set_fixed_time(click)
        E("document.querySelector('#rep-btn').click()")
        repeated=E("""d=>(__porsiya.S().days[d]||[]).map(({n,k,meal})=>[n,k,meal])""",dest_date)
        check(f"repeat keeps its rendered source across {meal_type} boundary",repeated==[["Видимый приём",160,meal_type]],repeated)
    check("no JavaScript exceptions",not errors,errors)
    browser.close()

for name, ok, actual in checks:
    print("OK" if ok else "FAIL", name, actual)
assert all(ok for _,ok,_ in checks)
