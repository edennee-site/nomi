// Actual worker routes, two local mock phones, no network services.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import fs from "node:fs";
import w, {_pick} from "./wk.mjs";
const sq = new DatabaseSync(":memory:");
sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = {
  prepare(sql) {
    const st = sq.prepare(sql); let args=[];
    const o={bind(...a){args=a;return o;}, async first(){return st.get(...args)??null;}, async run(){st.run(...args);return {};}, async all(){return {results:st.all(...args)};}};
    return o;
  }, async batch(l) { for (const s of l) await s.run(); }
};
globalThis.fetch = async () => { throw new Error("network disabled"); };
const env={BOT_TOKEN:"fake",DB,DIARY_IDS:"*",APP_URL:"https://a.test/"};
const uid=31;
const p=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id:uid,first_name:"QA"})});
const sec=crypto.createHmac("sha256","WebAppData").update(env.BOT_TOKEN).digest();
p.set("hash",crypto.createHmac("sha256",sec).update([...p].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join("\n")).digest("hex"));
const req=async(path,b)=>{
  const r=await w.fetch(new Request("https://a.test/"+path,{method:"POST",headers:{"X-Init-Data":p.toString()},body:JSON.stringify(b)}),env);
  return [r.status,await r.json()];
};
const sun="2027-01-03", mon="2027-01-04", wk="2026-12-28", E={day:mon,dow:1,h:10};
const data=(g)=>({days:{[sun]:[{id:"a",n:"Meal",k:g===2?1800:800}]}});
const summary=(g)=>({day:sun,tz:300,nk:1800,last:sun,lang:"ru",wkc:{w:wk,days:3,inNorm:2,avgK:1800,avgP:100,t:[{m:"fat",n:2,g,ok:g>=2?1:0,bx:0}]}});
const row=()=>JSON.parse(sq.prepare("SELECT summary FROM users WHERE uid=?").get(uid).summary);
const text=()=>_pick(row(),E);
const header = async (path, method) => (await w.fetch(new Request("https://a.test/"+path,{method}),env)).headers.get("X-Nomi-Week-Revision");
assert.equal(await header("sync","OPTIONS"), "1");
assert.equal(await header("sync","GET"), null);
assert.equal(await header("diary","OPTIONS"), null);
assert.deepEqual(await req("diary",{op:"put",base:0,data:data(1)}),[200,{rev:1}]);
assert.equal((await req("sync",summary(1)))[0],200);
assert.match(text(),/выполнено 1 из 2 дней/); // legacy before the first confirmed snapshot
assert.deepEqual(await req("diary",{op:"put",base:1,data:data(2)}),[200,{rev:2}]);
assert.equal((await req("sync",{...summary(2),weekRev:2}))[0],200);
assert.match(text(),/Задание недели выполнено/);
// Old phone still sends reminder settings and a summary before its pending diary save.
for (const weekRev of [undefined,1,-42,"99",1.2]) {
  assert.equal((await req("sync",{...summary(1),day:"2026-12-30",rh:22,logged:true,weekRev}))[0],200);
  assert.equal(row().day,"2026-12-30");
  assert.equal(row().rh,22);
  assert.equal(row().logged,true);
  assert.equal(row().weekDay,sun);
  assert.equal(row().weekRev,2);
  assert.match(text(),/Задание недели выполнено/);
}
assert.equal((await req("diary",{op:"put",base:1,data:data(1)}))[0],409);
// A new confirmed edit that genuinely removes the qualifying day is allowed and can clear a bonus.
assert.deepEqual(await req("diary",{op:"put",base:2,data:data(1)}),[200,{rev:3}]);
assert.equal((await req("sync",{...summary(1),weekRev:3,wk:null}))[0],200);
assert.equal(row().wk,null);
assert.match(text(),/выполнено 1 из 2 дней/);
assert.equal((await req("sync",{...summary(2),weekRev:2}))[0],200); // prior delayed network request
assert.match(text(),/выполнено 1 из 2 дней/);
assert.equal((await req("sync",{...summary(1),weekRev:3}))[0],200); // retry same accepted snapshot
assert.equal(row().weekRev,3);
assert.match(text(),/выполнено 1 из 2 дней/);
// Existing old but valid weekly metadata doesn't prevent accounts without server diary from sending normally.
env.DIARY_IDS="";
assert.equal((await req("sync",{...summary(2),weekRev:9}))[0],200);
assert.equal(row().weekRev,undefined);
assert.match(text(),/Задание недели выполнено/);
sq.prepare("UPDATE users SET summary = ? WHERE uid = ?").run("{broken",uid);
assert.equal((await req("sync",summary(1)))[0],200);
assert.match(text(),/выполнено 1 из 2 дней/);
console.log("ISSUES none");
