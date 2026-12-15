import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../../app.js',import.meta.url),'utf-8');
const start=app.indexOf('  const MACRO_COACH = {'), end=app.indexOf('  function openMacroDetail(k)',start);
assert(start>0 && end>start);
const section=app.slice(start,end);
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
return {coach:macroCoach, render:macroNomi, keys:Object.keys(MACRO_COACH), constants:MACRO_COACH};
`);
const day='2026-12-28', base={p:120,f:62,c:240,k:2000,effective:2000}, slots=['p','f','c'];
const ctx={day,norm:{...base},i18n:{LANG:'ru'},S:{profile:{weight:75,goal:'keep',train:{n:0}},days:{},normDays:{}},training:new Set};
const api=hooks(ctx);
const key=i=>new Date(Date.parse(day+'T12:00Z')-i*864e5).toISOString().slice(0,10);
const food=(n,p,f,c,meal='lunch',x={})=>({n,p,f,c,g:180,k:4*p+9*f+4*c,meal,cat:'dish',...x});
const two=(p,f,c,o={})=>[food(o.a||'Первое блюдо',p*.52,f*.48,c*.52,'lunch',o.aExtra),food(o.b||'Второе блюдо',p*.48,f*.52,c*.48,'dinner',o.bExtra)];
function reset() { ctx.S.profile.goal='keep';ctx.S.profile.train.n=0;ctx.S.profile.manual=null;ctx.S.days={};ctx.S.normDays={};ctx.training.clear();ctx.i18n.LANG='ru';ctx.norm={...base}; }
function fill(days, make, norm=base) { for(let i=1;i<=days;i++){ctx.S.days[key(i)]=make(i);if(norm)ctx.S.normDays[key(i)]={...norm};} }
const check=(k,w,d=day)=>{const a=api.coach(k,d);assert.equal(a.key,w,JSON.stringify(a));return a.text;};

reset(); for(const k of slots) check(k,'standard');
reset(); fill(14,()=>[food('Один ужин',40,50,75)]); for(const k of slots) check(k,'standard');
reset(); fill(14,()=>[food('Нет БЖУ',0,0,0,'breakfast',{k:1100}),food('Нет БЖУ',0,0,0,'lunch',{k:820})]);for(const k of slots)check(k,'standard');
reset();fill(14,()=>[...two(65,45,150),food('Без БЖУ',0,0,0,'snack',{k:780})]); assert.equal(api.coach('p').key,'standard');
reset();fill(2,()=>two(50,50,200));check('p','standard');
reset();fill(14,()=>two(55,55,215),null);assert(!api.coach('p').key.startsWith('pLow'));
reset();fill(14,()=>two(55,55,210),{...base,p:0});assert(!api.coach('p').key.startsWith('pLow'));
const egg='Омлет & зелень', wings='Куриные крылышки';
reset();fill(14,()=>[...two(54,46,205),food(egg,17,4,4,'breakfast',{cat:'egg'})]);
assert.match(check('p','pLow/familiar'),/«Омлет & зелень»/);
assert.match(api.render('p'),/Омлет &amp; зелень/);
reset();fill(14,()=>[...two(58,42,196),food(wings,16,16,2,'breakfast',{cat:'meat'})]);
assert.doesNotMatch(api.coach('p').text,/Куриные крылышки/);
reset();fill(14,()=>[...two(50,51,200),food(wings,18,5,8,'breakfast',{cat:'meat'})]);
assert.match(check('p','pLow/familiar'),/дневника: «Куриные крылышки»/);
ctx.S.days[day]=two(120,70,250);
assert.doesNotMatch(check('p','pLow/swap'),/Куриные крылышки|ещё одну порцию/);
reset();fill(14,()=>two(75,83,160));
assert.match(check('f','fHigh/noCut'),/не уменьшал/);
assert.doesNotMatch(api.coach('p').text,/вариант из дневника/);
reset();fill(14,()=>two(115,82,246,{a:'Соус сливочный'}));
check('f','fHigh/fatSauce');
reset();fill(14,()=>two(115,65,305,{a:'Сладкий напиток',aExtra:{sr:.65}}));check('c','cHigh/carbSweet');
reset();fill(14,()=>two(115,65,305,{a:'Сладкий напиток'}));assert.notEqual(api.coach('c').key,'cHigh/carbSweet');
reset();fill(14,()=>[...two(114,33,215),food('Форель',16,8,2,'snack',{cat:'fish'})]);
assert.match(check('f','fLow/familiar'),/Форель/);
reset();fill(14,i=>two(114,59,i<=9?175:225));ctx.S.profile.train.n=4;
for(let i=1;i<=9;i++)ctx.training.add(key(i));check('c','carbTrain');
ctx.training.clear();ctx.training.add(key(1));assert.notEqual(api.coach('c').key,'carbTrain');
reset();fill(14,i=>i<=7?two(117,63,221):two(76,64,210));check('p','improvement');
reset();fill(14,()=>[food('Яблоко',1,1,50,'lunch'),food('Рис с курицей',107,63,160,'dinner')]);check('p','evening');
reset();fill(14,()=>two(110,65,235,{a:'Два яйца',b:'Гречка с курицей'}));
const sourceCount=slots.filter(k=>['source','sourcePair'].includes(api.coach(k).key)).length;
assert(sourceCount>=1 && sourceCount<3);
reset();fill(14,i=>i===1?two(75,145,170):two(114,65,235));assert(!api.coach('f').key.startsWith('fHigh'));
reset();fill(14,()=>two(114,65,230),null);
const h=key(5), before=api.coach('f',h);
assert(['pastDish','pastMeal'].includes(before.key));
ctx.S.days[day]=two(45,160,65);ctx.S.days[key(2)]=two(15,100,200);ctx.norm={...base,k:4200};ctx.S.profile.goal='gain';
assert.deepEqual(api.coach('f',h),before);
assert.equal(api.coach('f','2027-01-02').key,'standard');
ctx.S.days[h]=[];assert.equal(api.coach('f',h).key,'standard');

assert(api.keys.length>=19);
for (const v of Object.values(api.constants)) {
  assert.equal(v.length,4);
  assert(!/[а-яё]/iu.test(v[1]+v[3]));
  assert(!/[a-z]/i.test(v[2].replace(/\{\w+\}/g,'')));
}
for(const lang of ['ru','en','kk','uz']){
 reset();ctx.i18n.LANG=lang;fill(14,()=>[...two(54,46,205),food(egg,17,4,4,'breakfast',{cat:'egg'})]);
 assert.match(check('p','pLow/familiar'),/«Омлет & зелень»/);
 const a=api.coach('p');assert.deepEqual(a,api.coach('p'));assert(!/\{(?:dish|macro|meal|other)\}/.test(a.text));
}
let seed=28742;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<1200;i++){
 reset();
 const dl=1+Math.floor(rand()*14), lang=['ru','en','kk','uz'][i%4];
 ctx.i18n.LANG=lang;ctx.S.profile.goal=['lose','keep','gain'][i%3];
 const p=40+130*rand(), f=25+100*rand(), c=75+245*rand(), name=i%4?'Овсянка':'Котлеты';
 fill(dl,()=>two(p+20*rand(),f+15*rand(),c+25*rand(),{a:name}), i%7?base:null);
 if(i%4===0)ctx.S.days[day]=two(110,74,250);
 for(const k of slots){
  const v=api.coach(k);assert(v.text.length>12 && v.text.length<450,v);
  assert(!/undefined|NaN|\{(?:dish|other|meal|macro)\}/.test(v.text),v);
  if (ctx.S.days[day]) assert(!v.key.endsWith('/familiar'),v);
  assert.deepEqual(v,api.coach(k));
 }
}
console.log('Personalization: targeted edge cases, 4 locales and 3,600 seeded card checks; ISSUES none');
