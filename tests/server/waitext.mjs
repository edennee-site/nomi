// 22.12: у Plus текст: OpenRouter 403 на все повторы + Gemini без квоты → Workers AI выручает; у бесплатных Workers AI не зовём
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
let ai = 0, aiMode = "ok";
globalThis.fetch = async (u, o = {}) => {
  if (u.includes("generativelanguage")) return new Response('{"error":{"code":429,"message":"You exceeded your current quota PerDay","status":"RESOURCE_EXHAUSTED"}}', { status: 429 });
  if (u.includes("openrouter.ai/api/v1/chat")) return new Response('{ "success": false, "error": "Access denied by security policy." }', { status: 403 });
  return new Response('{"ok":true}');
};
const AI = { async run(model, inp) { ai++;
  if (aiMode === "fail") throw new Error("boom");
  if (aiMode === "slow") return new Promise(() => {});
  if (aiMode === "str") return { response: '```json\n{"items":[{"name":"Гречка","grams":"200","kcal":220,"protein":8,"fat":-1,"carbs":46}]}\n```' };
  if (!inp.response_format || !inp.messages?.[0]?.content.includes("Описание")) throw new Error("bad input");
  return { response: { items: [{ name: " Гречка ", grams: 200, kcal: 220, protein: 8, fat: 2, carbs: 46 }, { name: "", kcal: 5 }] } }; } };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, AI, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", FALLBACK_DAILY: "0", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/", RECOG_BUDGET: "30000" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body) => { const t = Date.now(); const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json(), Date.now() - t]; };
const I = [];
await w.fetch(new Request("https://x/me", { method: "POST", headers: { "X-Init-Data": mkInit(999) }, body: "{}" }), env);
for (const id of [70, 71, 72, 73]) sq.prepare("INSERT INTO premium (uid, until, charge, paid_until) VALUES (?, ?, 'c', ?)").run(id, Date.now() + 864e5, Date.now() + 864e5);
const used = (id) => (sq.prepare("SELECT n FROM usage WHERE uid=? AND day=?").get(id, "t:" + new Date().toISOString().slice(0, 10)) || { n: 0 }).n;
// 1) Plus: всё отказало → Workers AI
let [s, j, t] = await call(70, { text: "гречка 200 г" });
if (s !== 200 || j.items?.length !== 1 || j.items[0].name !== "Гречка") I.push("plus wai " + s + JSON.stringify(j));
if (t > 30000) I.push("slow " + t); if (used(70) !== 1) I.push("counted " + used(70));
// 2) ответ строкой в ```json, числа строкой и отрицательные чинятся
aiMode = "str"; [s, j] = await call(71, { text: "гречка" });
if (s !== 200 || j.items?.[0]?.grams !== 200 || j.items[0].fat !== 0) I.push("str " + s + JSON.stringify(j));
// 3) Workers AI тоже упал → честная ошибка, лимит возвращён
aiMode = "fail"; [s, j] = await call(72, { text: "гречка" });
if (s === 200) I.push("fail but 200"); if (used(72) !== 0) I.push("spent on fail " + used(72));
// 4) Workers AI молчит → ответ укладывается в бюджет
aiMode = "slow"; [s, j, t] = await call(73, { text: "гречка" });
if (s === 200) I.push("slow but 200"); if (t > 31000) I.push("over budget " + t);
// 5) бесплатный: Workers AI не зовём
aiMode = "ok"; ai = 0; [s] = await call(80, { text: "гречка" });
if (ai !== 0) I.push("free used wai"); if (s === 200) I.push("free 200?");
console.log("ISSUES", I.length ? I : "none");
