// Actual worker routes, two local mock phones, no network services.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {DatabaseSync} from "node:sqlite";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const repo=process.env.NOMI_TEST_ROOT || new URL("../..",import.meta.url).pathname;
const {default:w,_pick}=await import(pathToFileURL(repo+"/server/worker.js"));
const sq = new DatabaseSync(":memory:");
sq.exec(fs.readFileSync(repo+"/server/schema.sql", "utf8"));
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
const authentic = {g:"lose", n:10,o:0,u:0,overDays:0};
const outdated = {g:"lose", n:10,o:10,u:0,overDays:10};
assert.deepEqual(await req("diary",{op:"put",base:0,data:data(1)}),[200,{rev:1}]);
assert.deepEqual(await req("diary",{op:"put",base:1,data:data(2)}),[200,{rev:2}]);
const _s={...summary(2),goal:"lose",logged:true,k:1800,rh:21};
assert.equal((await req("sync",{..._s,weekRev:2,pat:authentic}))[0],200);
assert.equal((await req("sync",{..._s,weekRev:1,pat:outdated,rh:22}))[0],200);
assert.deepEqual(row().wkc,_s.wkc);
assert.equal(row().rh,22);
const evening={day:sun,dow:0,h:22};
const msg=_pick(row(),evening,0,300,{updated:Date.now()-3*3600e3});
console.log({retainedWeekRev:row().weekRev,actualPat:row().pat,utterance:msg});
assert.deepEqual(row().pat,authentic);
assert.doesNotMatch(msg || "",/Калории выше цели|дней выше нормы/);
console.log("ISSUES none");
