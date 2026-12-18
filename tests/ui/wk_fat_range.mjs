import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const src = readFileSync(new URL("../../app.js", import.meta.url), "utf8");
const part = (a,b) => {
  const i=src.indexOf(a), j=src.indexOf(b,i);
  assert(i>=0 && j>i);
  return src.slice(i,j);
};
const legacy={m:"fat",n:2}, current={...legacy,fr:2}, next={...legacy,fr:3};
const mon="2026-12-14", today="2026-12-17", wed="2026-12-16";
const state={wk:{w:mon,it:[legacy],lv:{},h:[]},profile:{goal:"keep"},days:{}};
const I18N={LANG:"ru"};
let fat=68, now=today, selection;
const date=k=>new Date(k+"T12:00:00Z"), key=d=>d.toISOString().slice(0,10);
const dayEntries=k=>state.days[k]||[];
const totals=k=>dayEntries(k).reduce((a,x)=>({k:a.k+x.k,p:a.p+(x.p||0),f:a.f+(x.f||0)}),{k:0,p:0,f:0});
const write=(k, f, kcal=2000)=>{state.days[k]=[{meal:"lunch",k:kcal/2,p:80,f,sr:.05},{meal:"dinner",k:kcal/2,p:60,f:0,sr:.05}]};
const code=[
  part("  const kcalOnly =","  const totals ="),
  part("  const WK = {","  // демо-ссылки"),
  part("  const wkGoal =","  // статистика за последние"),
  part("  function wkPool(","  function wkFinish()"),
  part("  function wkItem(","  const wkCircles"),
  part("  function wkGoalTxt(","  const WK_TIP"),
  part("  function wkSum(","  // час вечернего"),
  part("  function sugarK(","  function clean(")
].join("\n")+"\n({wkPass,wkItem,wkGot,wkSum,wkSavedItem,wkTodayLine,wkGoalTxt,wkAssign,wkBonus,wkNewItem,wkFatRule})";
const wk=runInNewContext(code,{S:state,I18N,wkOn:()=>true,manualOn:()=>false,wkStats:()=>selection,
  dayEntries,totals,fromKey:date,todayKey:()=>now,dkey:key,addDays:(d,n)=>new Date(+d+86400000*n),
  fmt:String,esc:String,wkDn:String,r0:Math.round,dayNorm:()=>2000,normFor:()=>({f:fat,p:132}),catOf:()=>""});
for (const [f,k,pass] of [[0,2000,false],[5,2000,false],[40.8,2000,false],[44.19,2000,false],[44.2,2000,true],[68,2000,true],[74.8,2000,true],[74.81,2000,false],[60,1399,false],[60,1400,true]]) {
  write(today,f,k);
  assert.equal(wk.wkPass("fat",today,true),pass,'new task '+f+'/'+k);
}
for(const m of ["log","kcal","enough","pro","sweet"]) {
  write(today,35);
  assert.equal(wk.wkPass(m,today),true);
  assert.equal(wk.wkPass(m,today,true),true);
}
write(today,5);write(wed,5);
assert.equal(wk.wkItem(legacy).g,1);
assert.equal(wk.wkItem(current).g,0);
assert.equal(wk.wkSavedItem(state.wk,legacy).g,2);
assert.equal(wk.wkSavedItem(state.wk,current).g,0);
assert.equal(wk.wkSavedItem(state.wk,current).fr,2);
assert.equal(wk.wkSavedItem(state.wk,legacy).fr,undefined);
assert.equal(wk.wkFatRule(JSON.parse(JSON.stringify(current))),2);
state.wk.it=[current];
assert.equal(wk.wkSum(false).it[0].g,0);
assert.equal(wk.wkSum(true).it[0].g,0);
write(today,60);
assert.equal(wk.wkSum(false).it[0].g,0);
assert.equal(wk.wkSum(true).it[0].g,1);
now="2026-12-18";
assert.equal(wk.wkItem(current).g,1);
assert.equal(wk.wkItem(current).marks[3],"ok");
now=today;fat=0;
assert.equal(wk.wkPass("fat",today,true),false);
fat=68;
const status={done:false,need:2};
for(const [lang,todayText,ok] of [["ru","Жиры сегодня","Жиры пока в норме"],["en","Fat today","Fat is in range"],["kk","Бүгінгі май","Май мөлшері әзірге нормада"],["uz","Bugungi yog‘","Yog‘ hozircha me’yorda"]]) {
  I18N.LANG=lang;
  write(today,5);
  assert(wk.wkTodayLine(current,status,true).includes(todayText));
  assert(!wk.wkTodayLine(current,status,true).includes(ok));
  assert(wk.wkTodayLine(legacy,status,true).includes(todayText));
  write(today,60,1200);
  assert(wk.wkTodayLine(current,status,true).includes(todayText));
  write(today,60,1400);
  assert(wk.wkTodayLine(current,status,true).includes(ok));
  assert(wk.wkGoalTxt("fat",true)[0].includes("65–110%"));
}
I18N.LANG="ru";
const unknown = kcal => state.days[today].push({meal:"snack",k:kcal,p:0,f:0,c:0});
write(today,60,1500);unknown(150);
assert.equal(wk.wkPass("fat",today,true),false);
assert(wk.wkTodayLine(current,status,true).includes("Не хватает данных по жирам."));
assert.equal(wk.wkPass("fat",today),true,"preserve previously issued task");
assert(!wk.wkTodayLine(legacy,status,true).includes("пока в норме"));
write(today,60,1500);unknown(133.2);
assert.equal(wk.wkPass("fat",today,true),true,"upper limit still guaranteed");
write(today,60,1500);unknown(133.3);
assert.equal(wk.wkPass("fat",today,true),false,"possible slight exceedance");
write(today,40,1500);unknown(36);
assert(!wk.wkTodayLine(current,status,true).includes("Не хватает данных"),"even all unknown calories as fat leave the day below the cutoff");
write(today,40,1500);unknown(40);
assert(wk.wkTodayLine(current,status,true).includes("Не хватает данных"),"unknown fat can change the lower result");
write(today,80,1500);unknown(200);
assert(wk.wkTodayLine(current,status,true).includes("больше нормы"),"known excess stays excess");
write(today,60,1750);unknown(250);
assert.equal(wk.wkPass("fat",today,true),false);
assert.equal(wk.wkPass("kcal",today),true,"kcal-only records still count towards calorie goals");
assert.equal(wk.wkPass("enough",today),true);
write(today,60,1500);state.days[today].push({meal:"snack",k:300,c:75,p:0,f:0});
assert.equal(wk.wkPass("fat",today,true),true,"a genuine recorded zero fat with other known macros is not missing");
for (const [f,k,pass] of [[40.7,2000,false],[40.8,2000,true],[43,2000,true],[74.8,2000,true],[74.9,2000,false],[43,1399,false],[43,1400,true]]) {
  write(today,f,k);
  assert.equal(wk.wkPass("fat",today,wk.wkFatRule(next)),pass);
}
assert.equal(wk.wkFatRule(JSON.parse(JSON.stringify(next))),3);
write(today,43);write(wed,43);
assert.equal(wk.wkItem(current).g,0);
assert.equal(wk.wkItem(next).g,1);
assert.equal(wk.wkSavedItem(state.wk,next).fr,3);
assert.equal(wk.wkSavedItem(state.wk,next).g,2);
state.wk.it=[next];
assert.equal(wk.wkSum(false).it[0].g,1);
assert.equal(wk.wkSum(true).it[0].g,2);
for(const [lang,ok] of [["ru","Условия на сегодня выполнены"],["en","Today’s conditions are met"],["kk","Бүгінгі шарттар орындалды"],["uz","Bugungi shartlar bajarildi"]]) {
  I18N.LANG=lang;
  assert(wk.wkTodayLine(next,status,true).includes(ok));
  assert(wk.wkGoalTxt("fat",3)[0].includes("60–110%"));
  assert(wk.wkGoalTxt("fat",2)[0].includes("65–110%"));
}
I18N.LANG="ru";
selection={avg:{log:5,kcal:7,pro:7,fat:1,sweet:7}};
wk.wkAssign(mon,today);
assert.equal(state.wk.it[0].m,"fat");
assert.equal(state.wk.it[0].fr,3);
state.wk.it=[{m:"kcal",n:2}];
assert.equal(wk.wkBonus().fr,3);
assert.equal(wk.wkBonus().from,"2026-12-18");
fat=0;
wk.wkAssign(mon,today);
assert.equal(state.wk.it.length,0);
assert.notEqual(wk.wkBonus()?.m,"fat");
console.log("OK: fat boundaries, calorie gate, legacy/current progress, snapshots, four languages, new and bonus assignment");
