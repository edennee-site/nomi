# Задание недели: большая симуляция (27.11). Люди с разными привычками и целями живут полгода по дням через настоящую логику:
# выдача задания, лесенка, «остаёмся/другая тема», второе задание, неделя без задания, дополнительное, итоги, тексты карточки и окон.
# Запуск: python3 wksim.py [людей] [зерно]   (сервер http.server 8765 из корня репозитория)
import asyncio, json, sys, random
from playwright.async_api import async_playwright
TG=open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
TIME="""(()=>{const R=Date;class FD extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+(window.__off||0))} static now(){return R.now()+(window.__off||0)}};window.Date=FD;})();"""
N=int(sys.argv[1]) if len(sys.argv)>1 else 40; SEED=int(sys.argv[2]) if len(sys.argv)>2 else 1
SIM=r"""async (P)=>{
const W=__porsiya.wk, S=W.S(), out={issues:[], weeks:0, done:0, none:0, two:0, bonus:0, bonusDone:0, n:{}, m:{}, stay:0, staySame:0, switchAfterOk:0, okWeeks:0};
let seed=P.seed; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const bad=(msg)=>{ if(out.issues.length<12) out.issues.push(P.id+': '+msg); };
const key=(d)=>{const z=new Date(d.getTime()-d.getTimezoneOffset()*6e4);return z.toISOString().slice(0,10)};
S.settings.carry=false; S.profile.goal=P.goal; S.profile.sex=P.sex; S.profile.manual.on=!!P.manual; if(P.manual){S.profile.manual.k=2200;S.profile.manual.p=140;S.profile.manual.f=70;S.profile.manual.c=240;}
S.plan=null; S.days={}; S.wk=null; S.weights={};
// старт: понедельник через P.startShift дней (первое задание выдаётся с середины недели, если shift>0)
const base=new Date(); base.setHours(12,0,0,0); const wd=(base.getDay()+6)%7; const off0=((7-wd)%7+7+P.startShift)*864e5;
const prob=Object.assign({},P.prob); // вероятность «прошёл» по теме
const goalTopics=P.manual?["kcal","pro","fat","sweet"]:({lose:["kcal","fat","pro","sweet"],gain:["enough","pro","fat","sweet"],keep:["kcal","pro","fat","sweet"]})[P.goal];
let prevH=0, lastIt=null, lastW=null, lastTwo=false;
const texts=[];
for(let d=0; d<P.days; d++){
  window.__off=off0+d*864e5 - (Date.now()-+new Date());  // полдень дня d
  window.__off=off0+d*864e5;
  const now=new Date(), k=key(now), dow=(now.getDay()+6)%7;
  // утро: синхронизация (смена недели)
  const st0=JSON.stringify(S.wk);
  W.sync(); const st1=JSON.stringify(S.wk); W.sync();
  if(JSON.stringify(S.wk)!==st1){ const a=JSON.parse(st1), b=S.wk; const df=Object.keys(Object.assign({},a,b)).filter(x=>JSON.stringify(a[x])!==JSON.stringify(b[x])).map(x=>x+':'+JSON.stringify(a[x]).slice(0,60)+'→'+JSON.stringify(b[x]).slice(0,60)); bad('sync не идемпотентен '+k+' '+df.join(' | ')); }
  const w=S.wk;
  if(dow===0 || d===0){
    // новая неделя (или первый день)
    if(!Array.isArray(w.it)) { bad('нет it '+k); break; }
    const left=7-dow;
    if(w.it.length===0){ out.none++;
      // без задания можно, только если записи частые
      if(P.logP<0.5) bad('без задания у редко записывающего '+k);
    }
    w.it.forEach((x)=>{ out.n[x.n]=(out.n[x.n]||0)+1; out.m[x.m]=(out.m[x.m]||0)+1;
      if(!(x.n>=1 && x.n<=6)) bad('n вне 1..6: '+x.n);
      if(x.n>left) bad('n больше оставшихся дней '+x.n+'>'+left);
      if(x.m!=="log" && !goalTopics.includes(x.m)) bad('тема не для цели '+x.m+' '+P.goal);
      const T=document.createElement('div'); });
    if(w.it.length>1){ out.two++; if(lastTwo) bad('два задания две недели подряд '+k); }
    if(w.it.length>2) bad('больше двух заданий');
    lastTwo=w.it.length>1;
    // правило «не вышло → та же тема легче; вышло → другая тема»
    const h=w.h[w.h.length-1];
    if(h && w.h.length>prevH && w.it.length){
      out.weeks++; if(h.ok) out.okWeeks++;
      const fm=(h.it.find(x=>x.g<x.n)||h.it[0]), pm=fm.m, cm=w.it[0].m;
      if(!h.ok && pm!=="log" && cm!=="log" && goalTopics.includes(pm)){ out.stay++; if(cm===pm){ out.staySame++; if(w.it[0].n>fm.n) bad('после неудачи стало сложнее '+pm+' '+fm.n+'→'+w.it[0].n); } }
      if(h.ok && h.it.some(x=>x.m===cm) && cm!=="log") out.switchAfterOk++;
      if(w.res!==h.w) bad('итоги не той недели '+w.res+' '+h.w);
      h.it.forEach((x)=>{ if(!(x.g>=0&&x.g<=7)) bad('g вне 0..7'); if((x.g>=x.n)!==(h.it.every(y=>y.g>=y.n)?true:(x.g>=x.n))) {} });
      if(h.ok!==h.it.every(x=>x.g>=x.n)) bad('ok не совпадает с днями');
    }
    prevH=w.h.length;
    { let c=0,mx=0; w.h.forEach(x=>{ c=x.ok?c+1:0; if(c>mx) mx=c; }); if(!((w.best||0)>=w.st)) bad('best<st '+w.best+' '+w.st); if((w.best||0)<mx) bad('best меньше серии в истории '+w.best+' '+mx);
      const a=__porsiya.fx.achList().find(x=>x.id==='wkser'); if(!a || a.val!==(w.best||0)) bad('достижение wkser '+(a&&a.val)+' best '+w.best);
      if(w.st>0 && !(w.h.length && w.h[w.h.length-1].ok)) bad('серия без выполненной прошлой недели'); }
    Object.entries(w.lv).forEach(([m,L])=>{ if(!(L.n>=2&&L.n<=6)) bad('лесенка вне 2..6 '+m+' '+L.n); });
    if(/как и нужно было|а нужно было/.test('')){}
    if(w.h.length>26) bad('история длиннее 26');
    // итоги прошлой недели: окно открывается, тексты без мусора
    if(w.res && w.rs!==w.res && dow===0){ document.querySelectorAll('.coach-x').forEach(b=>b.click()); __porsiya.closeSheet(); await new Promise(r=>setTimeout(r,0)); W.result(); await new Promise(r=>setTimeout(r,0)); const sh=document.querySelector('#sheet.on, .sheet.on'); const tx=(document.querySelector('#sh-body')||{}).innerText||'';
      if(/undefined|NaN|null|Infinity/.test(tx)) bad('мусор в итогах '+tx.slice(0,80)); if(!tx) bad('итоги не открылись '+k+' rs='+w.rs+' res='+w.res+' h='+JSON.stringify(w.h.map(x=>x.w)));
      texts.push('ИТОГИ '+tx.replace(/\s+/g,' ').slice(0,160)); __porsiya.closeSheet(); }
  }
  // день: еда по привычкам
  const logged = rnd()<P.logP;
  if(logged){
    const nk=__porsiya.dayNorm(k), nf=W.nf(k), cur=(w.it||[]).map(x=>x.m).concat(w.bx?[w.bx.m]:[]);
    const p=(m)=>Math.min(0.97,prob[m]+(cur.includes(m)?P.focus:0));
    const kOk=rnd()<p(P.goal==='gain'&&!P.manual?'enough':'kcal'), fOk=rnd()<p('fat'), pOk=rnd()<p('pro'), sOk=rnd()<p('sweet');
    let kk = kOk ? nk*(0.95+rnd()*0.1) : (P.goal==='gain'&&!P.manual? nk*(0.6+rnd()*0.3) : (rnd()<0.5? nk*(0.62+rnd()*0.2): nk*(1.15+rnd()*0.3)));
    const f = fOk ? Math.min(nf.f*(0.6+rnd()*0.45), kk/9*0.35) : nf.f*(1.2+rnd()*0.5);
    const pr = pOk ? nf.p*(0.92+rnd()*0.3) : nf.p*(0.4+rnd()*0.4);
    const sugar = sOk ? nk*0.04*rnd() : nk*(0.12+rnd()*0.15);
    const meals = rnd()<0.85 ? ['breakfast','lunch','dinner'] : ['lunch'];
    const L=[]; const t0=+new Date(k+'T08:00:00');
    const rest=Math.max(0, kk - pr*4 - f*9 - sugar);
    meals.forEach((ml,i)=>L.push({id:k+'m'+i, n:['Овсянка','Курица с рисом','Творог'][i]||'Еда', meal:ml, t:t0+i*3600e3, k:kk*(1/meals.length), p:pr/meals.length, f:f/meals.length, c:rest/4/meals.length, sr: i===0 ? Math.min(1, sugar/Math.max(1,kk/meals.length)) : 0}));
    S.days[k]=L;
  }
  // вечер: карточка на главной и окно задания (раз в 3 дня), проверка текстов
  if(d%3===2 || dow===6){
    W.render(); await new Promise(r=>setTimeout(r,0));
    const c=document.querySelector('#t-wk'); const tx=c?c.innerText:'';
    if(/undefined|NaN|null|Infinity/.test(tx)) bad('мусор в карточке '+tx.slice(0,80));
    if((w.it||[]).length && !tx) bad('нет карточки при задании '+k);
    const t=tx.replace(/\s+/g,' ');
    (t.match(/хотя бы (\d)/g)||[]).forEach(x=>{ if(+x.slice(-1)>3) bad('«хотя бы» при 4+ днях: '+t.slice(0,80)); });
    (t.match(/норме (\d) д|меру (\d) д|еду (\d) д|калорий (\d) д|белок (\d) д/g)||[]).forEach(x=>{ const n=+x.match(/\d/)[0]; if(n<=3) bad('без «хотя бы» при '+n+' днях: '+t.slice(0,80)); });
    // «Выполнено g из n» не больше n и не меньше 0
    (t.match(/Выполнено (\d+) из (\d+)/g)||[]).forEach(x=>{ const [a,b]=x.match(/\d+/g).map(Number); if(a<0||b<1||b>7) bad('счёт '+x); });
    if(w.bx){ out._bx=(out._bx||0)+1; if(w.it.some(x=>x.m===w.bx.m)) bad('дополнительное той же темы'); if(!(w.bx.n>=1&&w.bx.n<=6)) bad('доп n '+w.bx.n); }
    const op=document.querySelector('#wk-open');
    if(op && d%9===2){ op.click(); await new Promise(r=>setTimeout(r,0)); const sh=(document.querySelector('#sh-body')||{}).innerText||''; if(/undefined|NaN|null|Infinity/.test(sh)) bad('мусор в окне '+sh.slice(0,80)); if(!/Почему именно|Цель\s+на\s+день/.test(sh)) bad('окно задания пустое'); __porsiya.closeSheet(); }
    if(d%21===2) texts.push('КАРТОЧКА '+t.slice(0,160));
  }
  if(dow===6 && w.bx){ out.bonus++; if(w.h && 0){} }
}
out.texts=texts.slice(0,4);
return out;}"""
async def main():
  random.seed(SEED)
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await (await b.new_context(viewport={"width":390,"height":844})).new_page(); errs=[]
    pg.on("pageerror",lambda e: errs.append(str(e.stack)[:300]))
    await pg.add_init_script(TIME)
    async def h(r):
      if "telegram.org" in r.request.url: await r.fulfill(status=200,content_type="application/javascript",body=TG); return
      if "workers.dev" in r.request.url or "gstatic" in r.request.url: await r.abort(); return
      await r.continue_()
    await pg.route("**/*",h); await pg.goto("http://localhost:8765/?demo=1&wk=1&lang=ru"); await pg.wait_for_timeout(2500)
    await pg.add_style_tag(content='.coach,.coach-wrap,.celeb{display:none!important}')
    await pg.evaluate("window.__porsiya.closeSheet()")
    TYPES={"ideal":(0.95,dict(kcal=.9,enough=.9,fat=.9,pro=.9,sweet=.95,log=.95)),"weak_fat":(0.9,dict(kcal=.8,enough=.8,fat=.3,pro=.8,sweet=.9,log=.9)),
      "chaos":(0.6,dict(kcal=.3,enough=.3,fat=.3,pro=.3,sweet=.5,log=.6)),"rare":(0.3,dict(kcal=.5,enough=.5,fat=.5,pro=.5,sweet=.5,log=.5)),
      "learner":(0.85,dict(kcal=.4,enough=.4,fat=.4,pro=.4,sweet=.6,log=.8)),"sweet":(0.9,dict(kcal=.7,enough=.7,fat=.7,pro=.7,sweet=.15,log=.9))}
    agg={}; issues=[]; ex=[]
    for i in range(N):
      t=random.choice(list(TYPES)); logP,prob=TYPES[t]
      P=dict(id=f"{t}#{i}",seed=random.randint(1,2**30),goal=random.choice(["lose","gain","keep"]),sex=random.choice(["m","f"]),manual=random.random()<0.12,
             startShift=random.randint(0,6),days=random.choice([56,90,182]),logP=logP,prob=prob,focus=random.choice([0,0.15,0.3]))
      r=await pg.evaluate(SIM,P)
      issues+=r["issues"]
      for k in ["weeks","okWeeks","none","two","stay","staySame","switchAfterOk","_bx"]:
        agg.setdefault(t,{}).setdefault(k,0); agg[t][k]+=r.get(k,0) or 0
      agg.setdefault("_n",{});
      for k,v in r["n"].items(): agg["_n"][k]=agg["_n"].get(k,0)+v
      if i<3: ex+=r["texts"]
    print("По типам (недель, выполнено, без задания, два задания, после неудачи та же тема из случаев, после удачи та же тема, дополнительных):")
    for t,v in agg.items():
      if t.startswith("_"): continue
      print(f"  {t:9} недель {v['weeks']:4}  выполнено {v['okWeeks']*100//max(1,v['weeks']):3}%  без задания {v['none']:3}  два {v['two']:3}  остались {v['staySame']}/{v['stay']}  повтор после удачи {v['switchAfterOk']}  доп {v['_bx']}")
    print("Дней в задании:", dict(sorted(agg["_n"].items())))
    for e in ex: print("  ", e)
    for x in issues[:40]: print("FAIL", x)
    print("errs", errs[:5])
    print("ISSUES", (issues+errs) or "none")
    await b.close()
asyncio.run(main())
