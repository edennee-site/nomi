# 200 человек × полгода: разные режимы, ручная норма, цели, тренировки, перенос недели, пропуски, старые форматы данных.
# Все вкладки и основные окна: без NaN/undefined/Infinity, без ошибок, нормы и цифры в разумных пределах.
import sys, re
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 200; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1
GEN = r"""(seed)=>{let s=seed; const R=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648}; const pick=a=>a[Math.floor(R()*a.length)];
 const key=dt=>dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
 const old=R()<.25; const goal=pick(['gain','lose','keep']); const sex=pick(['m','f']);
 const d={onboarded:R()<.95,profile:{name:pick(['Аня','Bob','Тимур','',null]),sex,age:pick([16,25,40,70,'33']),height:pick([150,175,199,'180']),weight:pick([45,72,110,'80.5']),goal},
   days:{},weights:{},my:[],combos:[]};
 if(old){d.profile.activity=Math.floor(R()*4);} else {d.v=2;d.profile.train={n:pick([0,2,3,5,7]),min:pick([30,60,90]),type:pick(['strength','cardio','mixed'])};d.settings={carry:R()<.5,theme:pick(['auto','dark','light'])};d.profile.steps=pick([0,5000,12000]);}
 if(R()<.2)d.profile.manual={on:true,k:pick([0,1500,2500,'2000']),p:pick([0,100,150]),f:60,c:200};
 if(R()<.5&&!(d.profile.manual&&d.profile.manual.on&&R()<.5)){const st=d.profile.weight*1;const t=goal==='lose'?st-pick([3,10,20]):goal==='gain'?st+pick([2,8]):st;const sd=new Date();sd.setDate(sd.getDate()-Math.floor(R()*170));d.plan={type:goal==='keep'?'lose':goal,start:st,startDate:key(sd),target:t,pace:pick([0,1,2,'1'])};}
 const skip=R()*.6, eats=1+Math.floor(R()*5); let id=0;
 for(let back=180;back>=0;back--){const dt=new Date();dt.setDate(dt.getDate()-back);const k=key(dt); if(R()<skip)continue;
  if(R()<.15)d.weights[k]=old&&R()<.3?String(d.profile.weight*1+(R()-.5)*3):d.profile.weight*1+(R()-.5)*3;
  const n=1+Math.floor(R()*eats);
  for(let i=0;i<n;i++){const kk=Math.floor(R()*900);dt.setHours(6+i*3,10);const e={id:'e'+(id++),n:pick(['Гречка','Курица грудка','Плов','Торт','Кофе 3 в 1','Omelette','','Вкусняшка']),k:old&&R()<.2?String(kk):kk,p:R()*40,f:R()*30,c:R()*90,meal:pick(['breakfast','lunch','dinner','snack',undefined]),t:+dt};
   if(R()<.7)e.g=pick([50,150,300]); else e.q=pick([1,.5,2]); if(R()<.3)e.src=pick(['photo','text','barcode','manual']); if(R()<.02)e.k=null; if(R()<.01)e.p=-5;
   (d.days[k]=d.days[k]||[]).push(e);}
  if(R()<.005) d.days[k].push(null);
 }
 for(let i=0;i<Math.floor(R()*8);i++)d.my.push({n:'Моё '+i,g:R()<.5?100:undefined,k:200,p:10,f:5,c:20});
 if(R()<.3)d.combos.push({id:'c1',n:'Завтрак',items:[{n:'Каша',g:200,k:200,p:6,f:4,c:30},{n:'Кофе',k:5,p:0,f:0,c:1}]});
 if(R()<.3)d.game={fz:1,frozen:R()<.5?{}:[],fzAward:'',v:3,seen2:{}};
 return d;}"""
CHECK = r"""async (d)=>{const P=__porsiya; const out=[]; const t=x=>new Promise(r=>setTimeout(r,x));
 P.simTip(d); P.save(); P.refreshAll();
 const scan=(w)=>{const txt=document.body.innerText; const m=txt.match(/NaN|undefined|Infinity|\[object|null ккал|-\d+ ккал/); if(m)out.push(w+': '+m[0]+' … '+txt.slice(Math.max(0,txt.indexOf(m[0])-40),txt.indexOf(m[0])+20).replace(/\n/g,' '));};
 for(const tab of ['today','history','calendar','profile']){P.show(tab); await t(60); scan(tab);}
 P.show('today'); await t(30);
 for(const sel of ['#t-streak','#c-cal','#c-p','#c-c','#c-f']){const el=document.querySelector(sel); if(!el)continue; el.click(); await t(450); if(!document.querySelector('#sh-body').innerText.trim())out.push('пустое окно '+sel); scan('окно '+sel); const x=document.querySelector('#sh-close'); if(x)x.click(); else document.querySelector('.scrim')&&document.querySelector('.scrim').click(); await t(400);}
 if(P.state.onboarded){P.openGoal(); await t(450); scan('цель'); const x=document.querySelector('#sh-close'); if(x)x.click(); await t(400);}
 const S=P.state; const nm=P.calcNorm(); if(!(nm.k>=800&&nm.k<=6000))out.push('норма '+nm.k);
 if(S.plan){const pi=P.planInfo(); if(pi&&pi.ms&&pi.ms.some(m=>!isFinite(m.w)))out.push('этап NaN');}
 return out.slice(0,4);}"""
ISS = 0
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(1500)
    for i in range(N):
        d = pg.evaluate(GEN, SEED * 10000 + i)
        try:
            r = pg.evaluate(CHECK, d)
        except Exception as e:
            r = ["исключение " + str(e)[:200]]
        if errs: r = r + ["ошибка " + errs[0][:200]]; errs.clear()
        if r:
            ISS += 1
            if ISS <= 12: print("BAD", i, r)
    b.close()
print("людей", N, "ISSUES", "none" if not ISS else ISS)
