# Советы на главной (coachList) и подсказка дня у 200 человек с данными за полгода: совет соответствует данным, без мусора в тексте,
# при ручной норме ни слова про цель, этапы, набор и дефицит; на en/kk/uz совет переведён. Запуск: python3 coachsim.py [людей] [зерно] [язык]
import sys
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 200; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1; LANG = sys.argv[3] if len(sys.argv) > 3 else "ru"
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
CHECK = r"""async (d)=>{const P=__porsiya; const out=[]; const tip=P.simTip(d); const S=P.state; const L=P.coachList();
 const tk=(()=>{const x=new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')})();
 const man=S.profile.manual&&S.profile.manual.on&&S.profile.manual.k>0;
 const all=L.map(c=>c.t+' '+c.x).concat([(tip.title||'')+' '+(tip.text||'')]);
 all.forEach(x=>{if(/NaN|undefined|Infinity|null|\[object/.test(x))out.push('мусор: '+x.slice(0,90))});
 L.forEach(c=>{
  if(man&&/этап|цел[ьи]|план|набор|дефицит|взвес|темп/i.test(c.t+' '+c.x))out.push('ручная норма, но совет: '+c.t);
  if(c.key==='weigh'){const lw=Object.keys(S.weights).sort().pop(); const dd=lw?Math.round((new Date(tk)-new Date(lw))/864e5):99; if(!S.plan||dd<7)out.push('взвеситься без причины '+dd);}
  if(c.key==='back'){const lk=Object.keys(S.days).filter(k=>k<tk&&S.days[k].length).sort().pop(); if(!lk)out.push('с возвращением без записей');}
  if(/^pace|^near/.test(c.key)&&!S.plan)out.push('темп без цели');
  if(c.key==='pato'||c.key==='patu'){const g=man?'man':S.plan?S.plan.type:S.profile.goal,lt=g==='lose'?.8:g==='gain'?.9:.85;let n=0,o=0,u=0;for(let i=1;i<=14;i++){const x=new Date();x.setDate(x.getDate()-i);const k=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');const E=S.days[k]||[];if(!E.length)continue;n++;const t=E.reduce((a,e)=>a+(+e.k||0),0),nk=P.dayNorm(k);if(t>nk*1.1)o++;else if(t<nk*lt&&new Set(E.map(e=>e.meal)).size>=2)u++;}
   const m=(c.t+' '+c.x).match(/^\S+ (\d+) (?:день|дня|дней) из последних 7 (выше|ниже)/)||(c.x.match(/^(\d+) (?:день|дня|дней) из последних 7 (выше|ниже)/)); const cnt=c.key==='pato'?o:u;
   if(cnt<5||n<6)out.push('про норму без причины '+c.key+' '+JSON.stringify({n,o,u}));
   if(!c.x.startsWith((c.key==='patu'?'Калории были ниже нормы ':'')+cnt+' '))out.push('число дней не совпадает '+c.key+' '+cnt+' '+c.x.slice(0,30));
   if(g!=='gain'&&/набор/.test(c.t+c.x)&&g!=='man')out.push('про набор не на наборе '+g);}
 });
 if(window.NOMI_I18N&&NOMI_I18N.LANG!=='ru'){for(const c of L){for(const x of [c.t,c.x]){const e=document.createElement('p');e.textContent=x;document.body.appendChild(e);await new Promise(r=>setTimeout(r,30));if(/[а-яё]/i.test(e.textContent)&&NOMI_I18N.LANG!=='kk')out.push('не переведено: '+x.slice(0,100));if(NOMI_I18N.LANG==='kk'&&e.textContent===x)out.push('не переведено: '+x.slice(0,100));e.remove();}}}
 const keys=L.map(c=>c.key); if(new Set(keys).size!==keys.length)out.push('совет дважды');
 return out.slice(0,4);}"""
ISS = 0
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://localhost:8765/?demo=1&lang={LANG}"); pg.wait_for_timeout(1500)
    for i in range(N):
        d = pg.evaluate(GEN, SEED * 10000 + i)
        try: r = pg.evaluate(CHECK, d)
        except Exception as e: r = ["исключение " + str(e)[:200]]
        if errs: r = r + ["ошибка " + errs[0][:200]]; errs.clear()
        if r:
            ISS += 1
            if ISS <= 15: print("BAD", i, r)
    b.close()
print("людей", N, "ISSUES", "none" if not ISS else ISS)
