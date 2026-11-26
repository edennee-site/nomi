# Полгода записей у многих людей: каждое достижение (этап) показывается один раз и только когда этап выполнен
import json, random, sys
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 40; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1
JS = """(cfg)=>{const P=__porsiya; let s=cfg.seed; const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648};
 const d={v:2,onboarded:true,profile:{name:'U',sex:rnd()<.5?'m':'f',age:20+Math.floor(rnd()*40),height:160+Math.floor(rnd()*30),weight:55+Math.floor(rnd()*40),goal:['gain','lose','keep'][Math.floor(rnd()*3)],train:{n:3,min:60,type:'strength'},manual:{on:rnd()<.15,k:2000,p:120,f:60,c:220}},days:{},weights:{},my:[],combos:[],settings:{carry:rnd()<.5}};
 P.simTip(d); const S=P.state; S.game={fz:0,frozen:[],fzAward:'',v:3}; P.fx.checkAch();
 const key=(dt)=>dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
 const shown={}, bad=[]; let id=0, banners=0, ents=0; const skip=rnd()*.4, photo=rnd();
 const names=['Гречка','Курица','Омлет','Творог','Банан','Суп','Рис','Рыба','Салат','Йогурт','Каша','Хлеб','Яблоко','Сыр','Паста','Плов','Пицца','Торт'];
 for(let back=180;back>=0;back--){const dt=new Date();dt.setDate(dt.getDate()-back);const k=key(dt); if(rnd()<skip) continue;
  if(rnd()<.2){S.weights[k]=S.profile.weight+(rnd()-.5);}
  const n=1+Math.floor(rnd()*5);
  for(let i=0;i<n;i++){const kk=150+Math.floor(rnd()*600);dt.setHours(7+i*3,10);(S.days[k]=S.days[k]||[]).push({id:'e'+(id++),n:names[Math.floor(rnd()*names.length)]+(rnd()<.3?' '+Math.floor(rnd()*50):''),g:200,k:kk,p:kk*.07,f:kk*.03,c:kk*.1,meal:['breakfast','lunch','dinner','snack'][i%4],src:rnd()<photo?'photo':'manual',t:+dt}); ents++;
   if(rnd()<.03) S.my.push({n:'Моё '+id,g:100,k:200,p:10,f:5,c:20});
   P.save(); const a=P.fx.checkAch(); if(!a) continue; banners++;
   const L=P.fx.achList(); const t=L.find(x=>x.id===a.id);
   const kk2=a.id+':'+a.st; if(shown[kk2]) bad.push('повтор '+kk2+' на записи '+ents); shown[kk2]=1;
   if(!t||t.st<a.st) bad.push('не выполнено '+kk2+' val '+(t&&t.val)); }
 }
 // повторный запуск и «подмена» данных копией с сервера: показанное не повторяется
 const again=P.fx.checkAch(); if(again) bad.push('после конца снова '+again.id+':'+again.st);
 return {banners,ents,bad:bad.slice(0,5),nb:bad.length,photos:Object.values(S.days).flat().filter(e=>e.src==='photo').length}}"""
ISS = 0
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(1500)
    tot = 0
    for u in range(N):
        r = pg.evaluate(JS, {"seed": SEED * 1000 + u})
        tot += r["banners"]
        if r["nb"]: ISS += r["nb"]; print("BAD", u, r["bad"])
    print("людей", N, "баннеров всего", tot)
    if errs: print("ERR", errs[:3]); ISS += 1
    b.close()
print("ISSUES", "none" if not ISS else ISS)
