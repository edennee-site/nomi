import crypto from "node:crypto";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
import worker from "../../server/worker.js";
const A = 7522707503, token = "local-signed-voice-fixture";
function auth(id) {
  const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now()/1000)), user: JSON.stringify({id}) });
  const h = crypto.createHmac("sha256","WebAppData").update(token).digest();
  p.set("hash",crypto.createHmac("sha256",h).update([...p.entries()].sort().map(([k,v])=>k+"="+v).join("\n")).digest("hex"));
  return p.toString();
}
function wav(seconds=1) {
  const n=seconds*32000+44,b=Buffer.alloc(n);
  b.write("RIFF");b.writeUInt32LE(n-8,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);
  b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(n-44,40);
  return b;
}
const PAID=321, GIFT=654, EXPIRED=987, VIP=555;
const grants={
  [PAID]:{until:Date.now()+86400000,paid_until:Date.now()+86400000},
  [GIFT]:{until:Date.now()+86400000,paid_until:0},
  [EXPIRED]:{until:Date.now()-86400000,paid_until:Date.now()-86400000},
};
const used=new Map(), calls=[], reserves=[], geminis=[];
let cfError=null;
const stamp=()=>new Date().toISOString().slice(0,10);
const env={BOT_TOKEN:token,OWNER_IDS:String(A),VIP_IDS:String(VIP),OPENROUTER_KEY:"fixture",ALLOW_ORIGIN:"https://app.invalid",AI:{async run(model,args){
  calls.push([model,args]);if (cfError) throw cfError;
  return {text:"Плов 230 г и айран. Последнее блюдо: яблоко."};
}},DB:{prepare(q){
  if (q.startsWith("SELECT until, paid_until FROM premium")) return {bind(id){return {async first(){return grants[id]||null;}};}};
  if (/^(CREATE TABLE|ALTER TABLE|UPDATE premium)/.test(q)) return {async run(){return {};}};
  assert.match(q,/^INSERT INTO usage .*n \+ excluded\.n <= \? RETURNING n$/);
  return {bind(uid,day,sec,cap){assert.equal(uid,String(A));reserves.push([day,sec,cap]);return {async first(){
     const next=(used.get(day)||0)+sec;if(next>cap)return null;used.set(day,next);return {n:next};
  }};}};
}}};
globalThis.fetch=async(url,opts)=>{
  assert.match(url,/openrouter\.ai\/api\/v1\/chat\/completions/);
  assert.equal(opts.headers.Authorization,"Bearer fixture");
  geminis.push(JSON.parse(opts.body));
  return Response.json({choices:[{message:{content:"Резерв: 250 мл кефира"}}]});
};
function req({id=A,body=wav(),mime="audio/wav",noauth=false,headers={},...o}={}){
  return worker.fetch(new Request("https://test.invalid/voice/transcribe",{method:"POST",headers:{"X-Init-Data":noauth?"":auth(id),"Content-Type":mime,...headers},body,...o}),env);
}
assert.equal((await req({noauth:true})).status,401);
for(const id of [123,130085913,EXPIRED]){
  const r=await req({id});
  assert.equal(r.status,403);
  assert.equal((await r.json()).error,"voice_plus");
}
assert.equal((await req({mime:"text/plain"})).status,415);
assert.equal((await req({body:Buffer.alloc(16044)})).status,400);
assert.equal((await req({body:wav(121),headers:{"Content-Length":String(121*32000+44)}})).status,413);
assert.equal((await req({body:wav(121)})).status,400);
assert.equal((await req({body:Buffer.from("broken gzip"),mime:"application/gzip"})).status,400);
assert.equal((await req({body:gzipSync(wav(121)),mime:"application/gzip"})).status,400);
assert.equal(calls.length,0);assert.equal(reserves.length,0);assert.equal(geminis.length,0);
let r=await req({id:PAID,body:wav(120)});assert.equal(r.status,200);assert.equal(r.headers.get("Cache-Control"),"no-store");
assert.match((await r.json()).text,/Последнее блюдо: яблоко/);
const [name,args]=calls[0];assert.equal(name,"@cf/openai/whisper-large-v3-turbo");
assert.equal(args.language,"ru");assert.equal(args.task,"transcribe");
assert.deepEqual(Buffer.from(args.audio,"base64"),wav(120));assert.equal(reserves.at(-1)[1],120);
const wave=wav(11);
for(let i=44;i<wave.length;i+=2)wave.writeInt16LE(Math.floor(Math.sin(i*.31)*8000),i);
const packed=gzipSync(wave);
assert.ok(packed.length<wave.length);
r=await req({id:GIFT,body:packed,mime:"application/gzip"});
assert.equal(r.status,200);
assert.deepEqual(Buffer.from(calls.at(-1)[1].audio,"base64"),wave);
assert.equal(reserves.at(-1)[1],11);
assert.equal((await req({id:VIP})).status,200);
assert.equal((await req({id:A})).status,200);
cfError=new Error("invalid model input");
assert.equal((await req()).status,503);assert.equal(geminis.length,0);
cfError=new Error("AiError: 3036: account limited");
r=await req({id:PAID,body:wav(90)});assert.equal(r.status,200);assert.match((await r.json()).text,/250 мл/);
assert.equal(geminis[0].model,"google/gemini-3.1-flash-lite");
assert.deepEqual(Buffer.from(geminis[0].messages[1].content[0].input_audio.data,"base64"),wav(90));
assert.equal(geminis[0].provider.data_collection,"deny");
used.set("fbv:or:"+stamp(),599);
assert.equal((await req({id:GIFT,body:wav(2)})).status,429);assert.equal(geminis.length,1);
cfError=null;used.set("fbv:cf:"+stamp(),12000);used.delete("fbv:or:"+stamp());
const old=calls.length;
assert.equal((await req()).status,200);assert.equal(calls.length,old);assert.equal(geminis.length,2);
assert.ok(reserves.every(([day])=>day.startsWith("fbv:")));
const pre=await worker.fetch(new Request("https://test.invalid/voice/transcribe",{method:"OPTIONS"}),env);
assert.equal(pre.headers.get("X-Nomi-Voice-Protocol"),"3");
console.log("Signed active paid/gift/VIP/owner; Free, expired, and unsigned blocked before quota; 120s WAV verified, quota-only Gemini fallback, separate atomic budget, no food calls; ISSUES none");
