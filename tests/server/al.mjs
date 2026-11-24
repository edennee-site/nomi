import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = { prepare(sql) { const st = sq.prepare(sql); let args = []; const o = {
  bind(...a) { args = a; return o; },
  async first() { await new Promise((r) => setTimeout(r, Math.random() * 3)); return st.get(...args) ?? null; },
  async run() { await new Promise((r) => setTimeout(r, Math.random() * 3)); st.run(...args); return { success: true }; },
  async all() { return { results: st.all(...args) }; } }; return o; } };
let failRate = 0.15, calls = { gemini: 0, or: 0 }, sent = [];
globalThis.fetch = async (u, o = {}) => {
  await new Promise((r) => setTimeout(r, 5 + Math.random() * 40));
  if (u.includes("generativelanguage")) { calls.gemini++; if (Math.random() < failRate) return new Response('{"error":{"status":"UNAVAILABLE"}}', { status: 503 }); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"items":[{"name":"x","grams":1,"kcal":1,"protein":1,"fat":1,"carbs":1}]}' }] } }] })); }
  if (u.includes("openrouter")) { calls.or++; return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: '{"items":[{"name":"or","grams":1,"kcal":1,"protein":1,"fat":1,"carbs":1}]}' } }] })); }
  const b = JSON.parse(o.body || "{}"); sent.push([u.split("/").pop(), b]);
  if (u.includes("createInvoiceLink")) return new Response(JSON.stringify({ ok: true, result: "https://t.me/$inv" }));
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", PREMIUM_STARS: "100", OWNER_IDS: "1", ALERT_IDS: "1", PREVIEW_IDS: "", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (path, id, body = {}) => { const r = await w.fetch(new Request("https://x" + path, { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };
const log = (id, m) => w.fetch(new Request("https://x/log", { method: "POST", headers: id ? { "X-Init-Data": mkInit(id) } : {}, body: JSON.stringify({ w: "window", m, s: "at x", v: 164, l: "ru", p: "ios", ua: "iPhone" }) }), env);
const alerts = () => sent.filter((s) => s[0] === "sendMessage" && s[1].chat_id === "1").map((s) => s[1].text);
sent = []; await log(0, "spam"); console.log("unsigned:", alerts().length);
sent = []; await log(5, "TypeError: x is null"); await log(6, "TypeError: x is null"); await log(7, "Other"); console.log("signed (expect 2):", alerts().length); console.log(alerts()[0]);
// after 3h repeat
sq.exec("UPDATE alerts SET at = at - 4*3600000 WHERE k LIKE 'c:%'"); sent = []; await log(5, "TypeError: x is null"); console.log("after window:", alerts().map(t=>t.split("\n").pop()));
// spam cap
sent = []; for (let i = 0; i < 50; i++) await log(5, "e" + i); console.log("cap total today <=30:", alerts().length);
// recognize failure
failRate = 1; sent = []; sq.exec("DELETE FROM alerts");
const r1 = await call("/recognize", 11, { image: "aaa" }); const r2 = await call("/recognize", 12, { image: "aaa" });
console.log("recog status", r1[0], r1[1], "alerts:", alerts().length); console.log(alerts()[0]);
env.OPENROUTER_KEY = ""; sent = [];
const a = await call("/recognize", 13, { image: "aaa" }); await call("/recognize", 14, { image: "aaa" });
console.log("noOR", a[0], a[1], "alerts:", alerts().length); console.log(alerts()[0]);
