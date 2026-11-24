import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = { prepare(sql) { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); return {}; }, async all() { return { results: st.all(...args) }; } }; return o; } };
let gemOk = false, orCalls = 0, orOk = true;
globalThis.fetch = async (u, o = {}) => {
  if (u.includes("generativelanguage")) return gemOk ? new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"items":[{"name":"g","grams":1,"kcal":1,"protein":1,"fat":1,"carbs":1}]}' }] } }] })) : new Response('{"error":{"status":"RESOURCE_EXHAUSTED"}}', { status: 429 });
  if (u.includes("openrouter")) { orCalls++; return orOk ? new Response(JSON.stringify({ model: "or", choices: [{ message: { content: '{"items":[{"name":"or","grams":1,"kcal":1,"protein":1,"fat":1,"carbs":1}]}' } }] })) : new Response("err", { status: 500 }); }
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", FALLBACK_DAILY: "3", OWNER_IDS: "" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const rec = async (id) => { const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify({ image: "AAAA" }) }), env); const j = await r.json(); return r.status + ":" + (j.items ? j.items[0].name : j.error); };
const out = [];
for (let i = 0; i < 5; i++) out.push(await rec(10 + i));          // 3 запасных, потом ошибки
console.log("gemini down:", out.join(" "), "| or calls", orCalls);
console.log("usage after errors (refunded):", sq.prepare("SELECT uid,n FROM usage").all().map((x) => x.uid + "=" + x.n).join(","));
gemOk = true; orCalls = 0; console.log("gemini up:", await rec(20), "| or calls", orCalls);
orOk = false; gemOk = false; sq.exec("DELETE FROM fallback"); console.log("both down:", await rec(21), "fallback n:", JSON.stringify(sq.prepare("SELECT * FROM fallback").all()));
