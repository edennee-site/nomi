import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const src=readFileSync(new URL("../../app.js",import.meta.url),"utf8");
function part(a,b){const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j);}
const code=[
  part("  const kcalOnly =","  const totals ="),
  part("  const WK = {","  // демо-ссылки"),
  part("  const wkGoal =","  // испорченные или старые данные"),
  part("  function wkItem(","  const wkCircles"),
  part("  function sugarK(","  function clean("),
].join("\n")+"\n({wkPass,wkStats,wkAssign,wkFinish,wkItem,wkSavedItem,wkTodayLine,proteinStatus,unknownMacroKcal})";
const day=k=>new Date(k+"T12:00:00Z"), key=d=>d.toISOString().slice(0,10), shift=(d,n)=>new Date(+d+n*864e5);
const mon="2026-12-21", prev="2026-12-14", item={m:"pro",n:3};
const S={profile:{goal:"keep"},wk:{w:mon,lv:{},h:[],it:[]},days:{}};
const I18N={LANG:"ru"};
let today=mon;
const dayEntries=k=>S.days[k]||[];
const totals=k=>dayEntries(k).reduce((t,e)=>({k:t.k+e.k,p:t.p+e.p,f:t.f+e.f,c:t.c+e.c}),{k:0,p:0,f:0,c:0});
const wk=runInNewContext(code,{S,I18N,manualOn:()=>false,dayEntries,totals,dayNorm:()=>2000,normFor:()=>({f:68,p:120,c:230}),
  fromKey:day,dkey:key,addDays:shift,todayKey:()=>today,isLogged:k=>dayEntries(k).length>0,r0:Math.round,catOf:()=>"",esc:String,wkDn:String,fmt:String});
const unknown=(k=450)=>({id:"missing",meal:"snack",k,p:0,f:0,c:0});
const meals=(p=100,k=2000)=>Array.from({length:2},(_,j)=>({id:"m"+j,meal:"meal"+j,k:k/2,p:p/2,f:34,c:115,sr:.01}));
assert.equal(wk.proteinStatus([unknown()],100,108),"unknown");
assert.equal(wk.proteinStatus([unknown()],108,108),"ready");
assert.equal(wk.proteinStatus([unknown(32)],100,108),"unknown");
assert.equal(wk.proteinStatus([unknown(31)],100,108),"below");
assert.equal(wk.proteinStatus([{...unknown(),c:112.5}],100,108),"below");
assert.equal(wk.unknownMacroKcal([{...unknown(),k:0}]),0);
assert.equal(wk.proteinStatus([unknown()],100,0),"unset");

for (let i=1;i<=7;i++) S.days[key(shift(day(mon),-i))]=[...meals(70,1550),unknown()];
assert.equal(wk.wkStats(mon).avg.pro,null);
wk.wkAssign(mon,mon); assert(!S.wk.it.some((x)=>x.m==="pro"));
S.days["2026-12-20"]=meals(70);
assert.equal(wk.wkStats(mon).avg.pro,null,"a single confirmed shortage is not a pattern");
S.days["2026-12-19"]=meals(70);
wk.wkAssign(mon,mon);assert.equal(S.wk.it[0]?.m,"pro");

const yesterday="2026-12-20";
S.wk={w:prev,lv:{pro:{n:3,w:0,f:0}},h:[],it:[item],from:yesterday};
for(const [lang,word] of [["ru","Не хватает данных"],["en","not enough protein data"],["kk","дерек жеткіліксіз"],["uz","ma’lumot yetarli emas"]]){
 I18N.LANG=lang;today=yesterday;S.days[today]=[...meals(100,1550),unknown()];
 assert(wk.wkTodayLine(item,wk.wkItem(item),true).includes(word),lang);
 assert(!wk.wkPass("pro",today));assert(wk.wkPass("log",today));assert(wk.wkPass("kcal",today));
 S.days[today]=[...meals(125,1550),unknown()];assert(wk.wkPass("pro",today));
}
today=mon;
S.wk.from="2026-12-18"; S.days["2026-12-18"]=meals(125);S.days["2026-12-19"]=meals(125);S.days[yesterday]=[...meals(100,1550),unknown()];
const before=wk.wkSavedItem(S.wk,item);assert.equal(before.g,2);assert.equal(before.marks.at(-1),"unsure");
wk.wkFinish();assert.equal(S.wk.lv.pro.n,3);assert.equal(S.wk.lv.pro.f,0);
S.days[yesterday].pop();assert.equal(S.wk.h[0].it[0].marks.at(-1),"unsure","closed result retains snapshot");
assert.equal(wk.wkSavedItem(S.wk,item).marks.at(-1),"miss");
console.log("Protein: unknown vs true zero, bounds, no false assignment, known pass, stored history, unchanged kcal and four locales OK");
