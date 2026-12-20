import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../app.js',import.meta.url),'utf-8');
const start=app.indexOf('  const MACRO_COACH = {'), end=app.indexOf('  function openMacroDetail(k)',start);
assert(start>0 && end>start);
const section=app.slice(app.indexOf("  const kcalOnly ="),app.indexOf("  const totals =")) + app.slice(start,end);
const hooks=new Function('ctx',`
const todayKey=()=>ctx.day, fromKey=k=>new Date(k+"T12:00:00Z"), dkey=d=>d.toISOString().slice(0,10),
 addDays=(d,n)=>new Date(+d+n*864e5), I18N=ctx.i18n, S=ctx.S, MEALS=[{id:"breakfast",n:"Завтрак"},{id:"lunch",n:"Обед"},{id:"dinner",n:"Ужин"},{id:"snack",n:"Перекус"}],
 tr=x=>x, esc=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"),
 dayEntries=d=>S.days[d]||[], pastNorm=d=>d<ctx.day ? S.normDays[d] : null,
 normFor=d=>pastNorm(d)||ctx.norm, dayNorm=d=>pastNorm(d)?.effective||ctx.norm.k,
 totals=d=>dayEntries(d).reduce((a,e)=>{for(const k of ['k','p','f','c'])a[k]+=Number(e[k]||0);return a},{k:0,p:0,f:0,c:0}),
 trainSet=()=>!!S.profile.train.n, isTrainDay=d=>ctx.training.has(d), manualOn=()=>!!S.profile.manual?.on,
 brkOn=()=>false, nameKey=n=>n.toLowerCase().trim(), nameOf=L=>L[0]?.n,
 sugarK=L=>L.reduce((n,e)=>n+e.k*(e.sr||0),0), selDay=ctx.day;
${section}
return {coach:macroCoach, render:macroNomi, keys:Object.keys(MACRO_COACH), constants:MACRO_COACH, advice:MACRO_COACH_ADVICE, guide:MACRO_COACH_GUIDE, pastMixed:MACRO_COACH_PAST_MIXED, ruAction:MACRO_RU_ACTION, ruDays:macroRuDays, quiet:macroQuietRu};
`);
const day='2026-12-28', base={p:120,f:62,c:240,k:2000,effective:2000}, slots=['p','f','c'];
const ctx={day,norm:{...base},i18n:{LANG:'ru'},S:{profile:{weight:75,goal:'keep',train:{n:0}},days:{},normDays:{}},training:new Set};
const api=hooks(ctx);
const key=i=>new Date(Date.parse(day+'T12:00Z')-i*864e5).toISOString().slice(0,10);
const food=(n,p,f,c,meal='lunch',x={})=>({n,p,f,c,g:180,k:4*p+9*f+4*c,meal,cat:'dish',...x});
const two=(p,f,c,o={})=>[food(o.a||'Первое блюдо',p*.52,f*.48,c*.52,'lunch',o.aExtra),food(o.b||'Второе блюдо',p*.48,f*.52,c*.48,'dinner',o.bExtra)];
function reset() { ctx.S.plan=null;ctx.day=day;ctx.S.profile.goal='keep';ctx.S.profile.train.n=0;ctx.S.profile.manual=null;ctx.S.days={};ctx.S.normDays={};ctx.training.clear();ctx.i18n.LANG='ru';ctx.norm={...base}; }
function fill(days, make, norm=base) { for(let i=1;i<=days;i++){ctx.S.days[key(i)]=make(i);if(norm)ctx.S.normDays[key(i)]={...norm};} }
const check=(k,w,d=day)=>{const a=api.coach(k,d);assert.equal(a.key,w,JSON.stringify(a));return a.text;};

let cases=0;
function verify(fn){fn();cases++;}
verify(()=>{
  reset();fill(7,i=>two(120,70,i===1?285:i<=3?200:240));
  assert.equal(check("c","cMixed"),"С углеводами было по-разному: в один день их было больше нормы, а два дня не хватало. В норме 4 дня из 7.");
});
verify(()=>{
  reset();fill(6,i=>two(120,70,i<=2?285:i===3?200:240));
  assert.equal(check("c","cMixed"),"С углеводами было по-разному: 2 дня их было больше нормы, а в один день не хватало. В норме 3 дня из 6.");
});
verify(()=>{
  reset();fill(6,i=>two(i<=3?120:85,70,240));
  const text=check("p","pMixed");
  assert.match(text,/3 дня из 6/);
  assert.doesNotMatch(text,/больше половины/i);
  assert.match(text,/что помогло добрать белок/);
});
verify(()=>{reset();for(const k of slots)check(k,'standard')});
verify(()=>{reset();fill(7,()=>[food('Один ужин',140,80,175)]);for(const k of slots)check(k,'standard')});
verify(()=>{reset();fill(7,()=>two(20,20,60));for(const k of slots)check(k,'standard')});
verify(()=>{reset();fill(7,()=>[food('Нет БЖУ',0,0,0,'breakfast',{k:1100}),food('Нет БЖУ',0,0,0,'lunch',{k:820})]);for(const k of slots)check(k,'standard')});
verify(()=>{reset();fill(7,()=>[...two(100,45,215),food('Без БЖУ',0,0,0,'snack',{k:220})]);for(const k of slots)check(k,'standard')});
verify(()=>{reset();fill(7,()=>[...two(100,45,215),food('Неверные БЖУ',900,0,0,'snack',{k:12})]);for(const k of slots)check(k,'standard')});
verify(()=>{reset();fill(3,()=>two(60,70,230));for(const k of slots)check(k,'standard')});
verify(()=>{reset();fill(14,i=>i<=3?two(60,90,200):i<=7?[]:two(60,90,200));for(const k of slots)check(k,'standard')});
verify(()=>{reset();fill(7,()=>two(120,62,240));for(const k of slots)check(k,k+'Perfect');assert.equal(new Set(slots.map(k=>api.coach(k).text)).size,3)});
verify(()=>{reset();fill(7,()=>[...two(125,45,215),food('Только ккал',0,0,0,'snack',{k:450})]);check('p','pPerfect');check('f','standard');check('c','standard')});
verify(()=>{reset();fill(7,()=>[...two(100,65,220),food('Только ккал',0,0,0,'snack',{k:12})]);check('p','pLow')});
verify(()=>{reset();fill(7,()=>two(175,62,240));assert.doesNotMatch(check('p','pPerfect'),/выше|меньше|сократи/)});
verify(()=>{reset();fill(7,()=>two(100,80,200));check('p','pLow');check('f','fHigh');check('c','cLow')});
verify(()=>{reset();fill(7,()=>two(100,45,275));check('f','fLow');check('c','cHigh')});
verify(()=>{reset();fill(7,i=>two(i<=2?140:i===7?25:100,62,248));check('p','pLow')});
verify(()=>{reset();fill(7,i=>two(120,i<=3?80:i<=6?45:62,240));check('f','fMixed')});
verify(()=>{reset();fill(7,i=>two(120,62,i===1?370:240));check('c','cNear')});
verify(()=>{reset();fill(7,i=>two(120,80,i%2?202:274));check('c','cMixed')});
verify(()=>{reset();fill(7,()=>two(108,72,204),{...base,f:60});for(const k of slots)check(k,k==='p'?'pOk':k+'Perfect')});
verify(()=>{reset();fill(7,()=>two(108,48,268.8),{...base,f:60});for(const k of slots)check(k,k==='p'?'pOk':k+'Perfect')});
verify(()=>{reset();fill(7,()=>two(107.9,72.1,268.9),{...base,f:60});check('p','pLow');check('f','fHigh');check('c','cHigh')});
verify(()=>{reset();fill(7,()=>two(120,62,230)); for(let i=1;i<=7;i++)ctx.S.normDays[key(i)].c=i%2?240:215;check('c','cPerfect');ctx.norm={...base,c:400};check('c','cPerfect')});
verify(()=>{reset();fill(7,()=>two(100,80,200),null);check('p','pLow');check('f','fHigh')});
verify(()=>{reset();fill(7,i=>i<=4?two(120,62,240):two(70,85,200));for(let i=5;i<=7;i++)delete ctx.S.normDays[key(i)];assert.doesNotMatch(check('p','pRecorded'),/текущие настройки/)});
verify(()=>{reset();fill(7,()=>two(100,80,200),{...base,p:0});check('p','standard');check('f','fHigh')});
verify(()=>{reset();fill(7,()=>[...two(105,62,240),food('Неизвестно',0,0,0,'snack',{k:20})]);check('p','standard');check('f','fPerfect')});
verify(()=>{reset();fill(7,()=>[...two(80,62,240),food('Неизвестно',0,0,0,'snack',{k:20})]);check('p','pLow')});
verify(()=>{reset();fill(7,()=>two(110,80,200));const before=api.coach('f');ctx.S.days[day]=two(1,900,1);assert.deepEqual(api.coach('f'),before)});
verify(()=>{reset();fill(14,i=>i<=4?two(120,95,209):two(120,62,240));const h=key(5),before=api.coach('f',h);assert.equal(before.key,'fPerfect');ctx.S.days[day]=two(45,160,65);ctx.S.days[key(2)]=two(15,100,200);ctx.norm={...base,k:4200};ctx.S.profile.goal='gain';assert.deepEqual(api.coach('f',h),before);check('f','standard','2027-01-02')});
verify(()=>{reset();fill(14,()=>two(120,62,240),null);check('f','standard',key(4));});
verify(()=>{reset();fill(7,()=>two(120,62,240),{...base,k:4000,effective:1800});for(const k of slots)check(k,'standard')});

verify(()=>{reset();fill(21,()=>two(120,62,240));const text=new Set();
  for(let i=0;i<7;i++){ctx.day=key(i);text.add(check('p','pPerfect',ctx.day));}
  assert.equal(text.size,3);assert(text.has('Белка хватало каждый день. Мышцы скажут спасибо!'));
});
verify(()=>{reset();fill(7,()=>two(119,62,240));assert.doesNotMatch(check('p','pOk'),/каждый день|всю неделю|закрываешь/)});
verify(()=>{reset();fill(7,i=>i===1?two(80,90,280):two(120,62,240));for(const k of slots)check(k,k+'Near')});
verify(()=>{reset();fill(6,()=>two(120,62,240));for(const k of slots)assert.doesNotMatch(check(k,k==='p'?'pRecorded':k+'Ok'),/каждый день|всю неделю/)});
function usingAdvice(k){const v=api.coach(k);return api.ruAction[v.key]?.some(x=>v.text.endsWith(x))||false;}
verify(()=>{reset();fill(7,()=>two(85,61,215));assert(usingAdvice('p'));ctx.S.days[day]=two(140,72,250);assert(!usingAdvice('p'))});
verify(()=>{reset();fill(7,()=>two(80,100,230));assert(!usingAdvice('p'));assert(!usingAdvice('f'));ctx.S.days[day]=two(120,95,240);assert(usingAdvice('f'))});
verify(()=>{reset();fill(7,()=>two(90,81,150));assert(!usingAdvice('f'));});
verify(()=>{reset();fill(7,()=>two(115,45,223));ctx.S.profile.goal='lose';assert(!usingAdvice('f'));ctx.S.profile.goal='gain';assert(usingAdvice('f'));});
verify(()=>{reset();fill(7,()=>two(115,35,229));ctx.S.plan={type:'lose'};assert(usingAdvice('f'));});
verify(()=>{reset();fill(7,()=>two(100,80,200),null);assert.doesNotMatch(check('p','pLow'),/настройки|сохранённ/);assert(!usingAdvice('p'));});
verify(()=>{reset();fill(14,()=>two(80,90,202));const v=api.coach('p',key(4));assert.equal(v.key,'pLow');assert(!api.ruAction.pLow.some(x=>v.text.endsWith(x)));});
const matchesSentences=s=>(s.match(/[.!?](?: |$)/g)||[]).length;
for (const [group, min] of [[api.constants,3],[api.advice,2]]) {
 const seen=[new Set(),new Set(),new Set(),new Set()];
 for (const bank of Object.values(group)) {
  assert(bank.length>=min);
  for(const v of bank){
   assert.equal(v.length,4);assert(!/[а-яё]/iu.test(v[1]+v[3]));assert(!/[a-z]/i.test(v[2]));
   for(let l=0;l<4;l++){assert(!seen[l].has(v[l]),v[l]);seen[l].add(v[l]);assert(matchesSentences(v[l])>=(['pMixed','fMixed','cMixed'].some(k=>Object.is(api.constants[k],bank))?1:min-1),v[l]);}
  }
 }
}
verify(()=>{reset();fill(7,i=>i<=4?two(145,70,215):two(89,70,215));const v=check('p','pMixed');assert.match(v,/[34] дня из 7/);assert.doesNotMatch(v,/перебор|урежь|съешь ещё/)});
verify(()=>{reset();fill(7,()=>two(150,62,240));assert.match(check('p','pPerfect'),/отлично|идеально|так держать|хватало каждый день/i)});
verify(()=>{reset();fill(5,()=>two(150,62,240));assert.doesNotMatch(check('p','pRecorded'),/всю неделю|выше нормы/)});
verify(()=>{reset();fill(7,i=>two(120,i<=3?80:i<=6?45:62,i%2?202:274));for(const k of ['f','c']){const v=check(k,k+'Mixed');assert.match(v,/(?:один день|[134] (?:день|дня|дней)(?: из 7)?)/)}});
verify(()=>{reset();fill(14,i=>i%2?two(145,62,240):two(80,62,240));const v=check('p','pMixed',key(3));assert.match(v,/[34] дня из 7/);assert.doesNotMatch(v,/сегодня/);});
verify(()=>{
 const maps=Array.from({length:4},()=>new Map());
 for(const bank of [api.constants,api.advice,api.guide,api.pastMixed])for(const [key,variants] of Object.entries(bank))for(const v of variants)for(let l=0;l<4;l++){
  for(const sentence of v[l].normalize('NFKC').toLowerCase().split(/[.!?](?: |$)/).map(x=>x.replace(/[^\p{L}\p{N}]+/gu,' ').trim()).filter(Boolean)){
   const earlier=maps[l].get(sentence);
   assert(!earlier || earlier===key[0],[l,key,earlier,sentence]);
   maps[l].set(sentence,key[0]);
  }
 }
});
verify(()=>{
  assert.deepEqual([1,2,3,4,5,6,7].map(api.ruDays),['1 день','2 дня','3 дня','4 дня','5 дней','6 дней','7 дней']);
  assert.match(api.quiet('p',{p:118}),/четыре приёма пищи.+30 г/);
  assert.doesNotMatch(api.quiet('p',{}),/NaN|undefined/);
});
verify(()=>{
  reset();fill(7,()=>two(114,62,240));
  const v=check('p','pOk');assert.match(v,/почти (?:хватает|закрыта)|совсем чуть-чуть/);
  assert.doesNotMatch(v,/добрать|каждый день|всю неделю/);
});
verify(()=>{
  reset();fill(7,i=>two(i<=2?125:i<=4?114:92,62,240));
  const v=check('p','pMixed');assert.match(v,/Белок в норме 2 дня из 7/);
  assert.match(v,/Ещё 2 дня его было почти достаточно/);
  assert.match(v,/остальные дни заметно меньше/);
  assert.equal((v.match(/из 7/g)||[]).length,1);
});
verify(()=>{
  reset();fill(7,i=>two(120,i<=3?80:45,i<=4?200:275));
  for(const k of ['f','c']){const v=check(k,k+'Mixed');assert.match(v,/3 дня из 7/);assert.doesNotMatch(v,/0 из|0 дней|в норме/);}
});
verify(()=>{
  reset();fill(7,i=>two(120,i===1?80:i<=4?45:62,i<=3?275:i===4?200:240));
  assert.match(check('f','fMixed'),/Жиры скачут: один день больше нормы, а иногда меньше/);
  assert.match(check('c','cMixed'),/С углеводами было по-разному: 3 дня их было больше нормы, а в один день не хватало/);
});
verify(()=>{
  reset();fill(6,i=>two(120,i<=3?80:62,240));
  assert.match(check('f','fMixed'),/3 дня из 6/);
  assert.doesNotMatch(check('f','fMixed'),/7 дней|0 дней/);
});
verify(()=>{
  reset();fill(7,i=>two(i<=4?124:85,60,215));
  const v=check('p','pMixed');assert.match(v,/Белок в норме 4 дня из 7/);
  assert(api.ruAction.pLow.some(x=>v.endsWith(x)));
  ctx.S.days[day]=two(140,72,240);
  assert(!api.ruAction.pLow.some(x=>check('p','pMixed').endsWith(x)));
});
console.log(Object.values(api.constants).flat().length+' base phrasings and '+Object.values(api.advice).flat().length+' optional suggestions per language');
let seed=28742;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const observed=new Set();
for(let i=0;i<2400;i++){
 reset();
 const dl=1+Math.floor(rand()*14), lang=['ru','en','kk','uz'][i%4];
 ctx.i18n.LANG=lang;ctx.S.profile.goal=['lose','keep','gain'][i%3];
 const p=40+130*rand(), f=25+100*rand(), c=75+245*rand();
 const malicious='<script>Еда & имя</script>';
 fill(dl,()=>two(p+20*rand(),f+15*rand(),c+25*rand(),{a:malicious}), i%7?base:null);
 for(let j=1;j<=dl;j++){
    if(rand()<.08)delete ctx.S.days[key(j)];
    if(rand()<.08)delete ctx.S.normDays[key(j)];
    if(ctx.S.normDays[key(j)] && rand()<.2)ctx.S.normDays[key(j)].c+=55;
 }
 if(i%4===0)ctx.S.days[day]=two(110,74,250);
 for(const k of slots){
  const v=api.coach(k);observed.add(v.key);assert(v.text.length>12 && v.text.length<260,v);
  assert(!/undefined|NaN|Infinity|<script>|\{\w+\}/.test(v.text),v);
  assert.deepEqual(v,api.coach(k));
  if(lang==='ru') assert((v.text.match(/(?:из (?:последних )?|за (?:эти |последние )?|среди )[4-7] дней/giu)||[]).length<=1,v);
  if(v.key!=='standard'){assert.match(api.render(k),/^<span data-notr>/);assert(matchesSentences(v.text)>=2,v);assert.doesNotMatch(v.text,/настройки|сохранённ/);if(lang!=='ru'||!/(Mixed|Low|High)$/.test(v.key))assert.doesNotMatch(v.text,/\d/);}
 }
}
for(const k of ['pLow','fLow','cLow','fHigh','cHigh','pMixed','fMixed','cMixed','standard'])assert(observed.has(k),[...observed]);
console.log('Weekly macros: '+cases+' edge cases, four locales and 7,200 seeded card checks; ISSUES none');
