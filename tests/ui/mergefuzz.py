# Слияние двух телефонов: тысячи случайных правок с обеих сторон от общей версии.
# Добавленное с любой стороны не теряется, удалённое не возвращается, правка не откатывается, ничего не дублируется.
import sys
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 300
JS = r"""(seed)=>{const P=__porsiya; let s=seed; const R=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648}; const pick=a=>a[Math.floor(R()*a.length)];
 const C=x=>JSON.parse(JSON.stringify(x)); let id=0; const day=()=>'2026-'+String(6+Math.floor(R()*6)).padStart(2,'0')+'-'+String(1+Math.floor(R()*28)).padStart(2,'0');
 const ent=()=>({id:'b'+seed+'_'+(id++),n:pick(['Гречка','Курица','Омлет','Суп']),g:100+Math.floor(R()*200),k:100+Math.floor(R()*500),p:10,f:5,c:20,meal:'lunch',t:1000+id});
 const base={v:2,onboarded:true,ep:R()<.2?5:0,profile:{name:'A',sex:'m',age:30,height:180,weight:80,goal:'keep'},days:{},weights:{},my:[],combos:[],settings:{}};
 for(let i=0;i<30+Math.floor(R()*200);i++){const d=day();(base.days[d]=base.days[d]||[]).push(ent());}
 for(let i=0;i<20;i++)base.weights[day()]=70+Math.floor(R()*20);
 for(let i=0;i<5;i++)base.my.push({n:'Моё'+i,g:100,k:100,p:1,f:1,c:1});
 const exp={add:new Set(),del:new Set(),edit:new Map(),wadd:{},wdel:new Set(),madd:new Set(),mdel:new Set()};
 const all=d=>Object.values(d.days).flat();
 const mutate=(d,tag)=>{const n=Math.floor(R()*15);
  for(let i=0;i<n;i++){const r=R(); const es=all(d);
   if(r<.35){const e=ent();e.id=tag+e.id;const k=day();(d.days[k]=d.days[k]||[]).push(e);exp.add.add(e.id);}
   else if(r<.55&&es.length){const e=pick(es); if(exp.add.has(e.id)||exp.edit.has(e.id)||exp.del.has(e.id))continue; Object.values(d.days).forEach(a=>{const j=a.indexOf(e);if(j>=0)a.splice(j,1)}); exp.del.add(e.id);}
   else if(r<.75&&es.length){const e=pick(es); if(exp.add.has(e.id)||exp.del.has(e.id)||exp.edit.has(e.id))continue; e.k=e.k+1+Math.floor(R()*50); e.n=e.n+' '+tag; exp.edit.set(e.id,e.k);}
   else if(r<.85){const k=day(); if(exp.wdel.has(k)||exp.wadd[k]!=null||base.weights[k]!=null)continue; d.weights[k]=60+Math.floor(R()*30); exp.wadd[k]=d.weights[k];}
   else if(r<.92){const ks=Object.keys(d.weights).filter(k=>base.weights[k]!=null&&!exp.wdel.has(k)); if(!ks.length)continue; const k=pick(ks); delete d.weights[k]; exp.wdel.add(k);}
   else {const nm='Своё'+tag+i; d.my.push({n:nm,g:100,k:50,p:1,f:1,c:1}); exp.madd.add(nm);} }};
 const L=C(base), S=C(base); mutate(L,'L'); mutate(S,'S');
 P.sm.b=P.svFp(base);
 const out=P.svMerge(C(L),C(S)); const bad=[];
 const ids=all(out).map(e=>e.id); const set=new Set(ids);
 if(ids.length!==set.size) bad.push('дубли '+(ids.length-set.size));
 exp.add.forEach(i=>{if(!set.has(i))bad.push('потеряна новая '+i)});
 exp.del.forEach(i=>{if(set.has(i))bad.push('вернулась удалённая '+i)});
 exp.edit.forEach((k,i)=>{const e=all(out).find(x=>x.id===i); if(!e)bad.push('пропала исправленная '+i); else if(e.k!==k)bad.push('правка откатилась '+i)});
 all(base).forEach(e=>{if(!exp.del.has(e.id)&&!set.has(e.id))bad.push('пропала нетронутая '+e.id)});
 Object.entries(exp.wadd).forEach(([k,v])=>{if(out.weights[k]!==v)bad.push('вес не дошёл '+k)});
 exp.wdel.forEach(k=>{if(out.weights[k]!=null)bad.push('вес вернулся '+k)});
 Object.keys(base.weights).forEach(k=>{if(!exp.wdel.has(k)&&out.weights[k]==null)bad.push('пропал вес '+k)});
 const myn=new Set(out.my.map(x=>x.n)); exp.madd.forEach(n=>{if(!myn.has(n))bad.push('пропало своё блюдо '+n)});
 if(!out.onboarded)bad.push('сброшена настройка');
 // день записи на месте
 Object.entries(out.days).forEach(([k,a])=>a.forEach(e=>{const src=all(L).concat(all(S)).find(x=>x.id===e.id); if(!src)bad.push('запись из ниоткуда '+e.id)}));
 return bad.slice(0,6);}"""
ISS = 0
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8765/?demo=1"); pg.wait_for_timeout(1500)
    for i in range(N):
        r = pg.evaluate(JS, 1000 + i)
        if r: ISS += 1; print("BAD", i, r) if ISS < 15 else None
    if errs: print("ERR", errs[:3]); ISS += 1
    b.close()
print("случаев", N, "ISSUES", "none" if not ISS else ISS)
