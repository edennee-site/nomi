// Проверяем каждый вид всплывающего совета, цифры и переводы без браузера.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read = (p) => fs.readFileSync(new URL('../../'+p, import.meta.url), 'utf8');
const source = read('app.js');
const fn = source.slice(source.indexOf('  function coachList() {'), source.indexOf('  function coachPick()'));
const all = [];
const day = '2026-12-15', today = new Date(day);
const days = (n, k, p = 130) => Array.from({length:n}, () => ({t:{k,p},nm:{k:2000,p:130}}));
const plan = {type:'lose',target:70,start:80,startDate:'2026-11-01'};
const pi = {reached:false,tw:75,cur:75,wk:3,trend:true,wrong:false,diff:0};
const plural = (n,a,b,c) => n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c;
function make(o = {}) {
  const S = {profile:{goal:o.goal||'keep',train:{days:[2]}},plan:o.plan||null,days:o.logged||{},settings:{coach:o.cd||{}},weights:o.weights||{}};
  const ctx = {S, todayKey:()=>day, fromKey:k=>new Date(k), normFor:()=>({k:2250}), manualOn:()=>!!o.manual, planInfo:()=>o.pi||pi, brkOn:()=>!!o.brk,
    recentDays:n=>n===7?(o.r7||[]):(o.r14||[]), isLogged:k=>o.logged?Object.prototype.hasOwnProperty.call(o.logged,k):true, /* 2.1.496: «С возвращением» только пока сегодня пусто */ normPat:()=>o.pat||{n:0}, wRate:()=>o.wr||null, trainSet:()=>!!o.train, isTrainDay:()=>!!o.train, trainDelta:()=>250,
    plural, fmt:n=>String(n), dec:n=>String(n).replace('.',','), r0:Math.round, r1:n=>Math.round(n*10)/10, $:()=>null, myProteinFoods:()=>o.food?[{n:'Творог 5%'}]:[], I18N:{LANG:'ru'}, window:{}, fmtDY:()=> '15 января 2027', weightDates:()=>Object.keys(o.weights||{}).sort(), dayIndex:k=>Date.parse(k+'T00:00:00Z')/864e5, trainRest:()=>({plus:250,rest:-50}), reviewDay:(L,k,nk)=>nk>0&&k>=nk*0.35, dayNorm:()=>2250, totals:()=>({k:2000,p:130}), recentEat:()=>null, dayEntries:k=>(o.logged||{})[k]||[],
    Date:class extends Date{constructor(...a){super(...(a.length?a:[today.getTime()+10*3600000]))}}};
  const macro=source.slice(source.indexOf("  const kcalOnly ="),source.indexOf("  const totals ="));
  const res=vm.runInNewContext(macro+fn+'\ncoachList()',ctx);
  all.push(...res);
  return res;
}
function message(o,key,expected){
  const m=make(o).find(m=>m.key.startsWith(key));
  assert.ok(m,key);
  if(expected) assert.equal(m.t,expected,key);
  return m;
}
for(const g of ['lose','gain','keep','man']){
  let m=message({goal:g,pat:{n:12,o:6,u:0,od:490,g}},'pato','Калории часто выше нормы');
  assert.match(m.x,/6 дней из последних 14 калории были выше нормы, в среднем на 490 ккал/);
  m=message({goal:g,pat:{n:12,o:0,u:6,ud:490,g}},'patu','Калории часто ниже нормы');
  assert.match(m.x,/Калории были ниже нормы 6 дней из последних 14, в среднем на 490 ккал/);
  message({goal:g,pat:{n:8,o:4,u:4,g,sw:{lo:4,hi:4}}},'patsw','Калории сильно колеблются');
}
message({logged:{'2026-12-09':[]}},'back','С возвращением в дневник');
message({plan,pi:{...pi,tw:70.5}},'near','Цель по весу близко');
for(const manual of [false,true]){
  message({wr:{pct:-1.1,kgw:-1.2},manual},'fastw','Вес уходит очень быстро');
  message({wr:{pct:0.7,kgw:0.6},manual},'fastw','Вес растёт очень быстро');
}
message({train:true},'train','Сегодня тренировка');
message({plan,weights:{'2026-12-01':1}},'weigh','Пора взвеситься');
message({plan},'weigh','Пора взвеситься');
for(const type of ['lose','gain']){
  let p={...plan,type};
  message({plan:p,pi},'pace-ok','Вес меняется по плану');
  message({plan:p,pi:{...pi,diff:1.2}},'pace-up','Вес меняется быстрее плана');
  for(const r14 of [[],days(12,type==='lose'?2200:1800),days(12,2000)])
    message({plan:p,pi:{...pi,diff:-1.2},r14},'pace-down','Вес меняется медленнее плана');
}
message({plan,pi:{...pi,stage:{to:74,frac:0.6,d:today}}},'half','Половина этапа плана позади');
message({goal:'lose',r7:days(7,2000,80)},'prot','Белок ниже нормы за неделю');
message({goal:'gain',r7:days(7,2000,80),food:true},'prot','Белок ниже нормы за неделю');
message({r7:days(7,2000)},'week','Калории чаще всего в норме');
message({goal:'lose'},'noplan','Поставь цель по весу');
assert.equal(make({pat:{n:5,o:5,g:'keep'}}).some(m=>m.key==='pato'),false);
assert.equal(make({brk:true,pat:{n:12,o:6,g:'keep'}}).some(m=>m.key==='pato'),false);
assert.equal(make({cd:{patsw:'2026-12-20'},pat:{n:12,o:6,g:'keep'}}).some(m=>m.key==='pato'),false);
assert.match(read('styles.css'),/\.coach\s*\{[^}]*\bborder:\s*0\s*;/);
for(const lang of ['en','kk','uz']){
  const ctx=vm.createContext({window:{},location:{search:'?lang='+lang},document:{documentElement:{}},localStorage:{getItem:()=>null}});
  vm.runInContext(read('i18n.js'),ctx);
  vm.runInContext(read('dict-'+lang+'.js'),ctx);
  vm.runInContext(read('foods.js'),ctx);
  const translate=ctx.window.NOMI_I18N.t;
  for(const m of all) for(const part of [m.t,m.x]){
    let tr=translate(part);
    assert.notEqual(tr,part,lang+': '+part+' ('+[...ctx.window.NOMI_I18N.miss].at(-1)+')');
    if(lang!=='kk') assert.doesNotMatch(tr,/[А-Яа-яЁё]/,lang+': '+tr);
  }
}
console.log('Coach notifications: all titles, scenarios, translations and border tested.');
