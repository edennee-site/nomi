// 19.12: OpenRouter «Access denied by security policy» (403) на всех моделях → повтор того же запроса через паузу, без 10-минутного ухода на Qwen
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
let calls = [], deny = 0, region = false;
const ok = (m) => new Response(JSON.stringify({ model: m, choices: [{ message: { content: '{"items":[{"name":"Гречка","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":46}]}' } }] }));
globalThis.fetch = async (u, o = {}) => {
  if (u.includes("generativelanguage")) return new Response('{"error":{"code":429,"message":"You exceeded your current quota PerDay","status":"RESOURCE_EXHAUSTED"}}', { status: 429 });
  if (u.includes("openrouter.ai/api/v1/chat")) { const b = JSON.parse(o.body); calls.push(b.model);
    if (deny > 0) { deny--; return new Response('{ "success": false, "error": "Access denied by security policy." }', { status: 403 }); }
    if (region && /^google\//.test(b.model)) return new Response('{"error":{"message":"This model is not available in your region.","code":403}}', { status: 403 });
    return ok(b.model); }
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", FALLBACK_DAILY: "1000", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body) => { const t = Date.now(); const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json(), Date.now() - t]; };
const I = [];
await w.fetch(new Request("https://x/me", { method: "POST", headers: { "X-Init-Data": mkInit(999) }, body: "{}" }), env);
for (const id of [60, 61, 62, 63, 64]) sq.prepare("INSERT INTO premium (uid, until, charge, paid_until) VALUES (?, ?, 'c', ?)").run(id, Date.now() + 864e5, Date.now() + 864e5);
// 1) Plus фото: первый отказ по security policy → повтор проходит, на Google
deny = 1; calls = []; let [s, j] = await call(60, { image: "AAAA" });
if (s !== 200 || j.items?.[0]?.name !== "Гречка") I.push("plus photo 1 denial " + s);
if (calls.length !== 2 || calls.some((c) => !c.startsWith("google/"))) I.push("calls1 " + calls);
// 2) следующий запрос сразу к Google (без 10-минутного ухода на Qwen)
calls = []; [s] = await call(61, { text: "гречка 200 г" });
if (s !== 200 || calls[0] && !calls[0].startsWith("google/")) I.push("not google after sec " + calls);
// 3) два отказа подряд → третий раз проходит
deny = 2; calls = []; [s] = await call(62, { text: "гречка 200 г" });
if (s !== 200 || calls.length !== 3) I.push("two denials " + s + " " + calls);
// 4) отказывает всё время → честная ошибка, быстро, фото не списано
deny = 99; calls = []; let t; [s, j, t] = await call(63, { image: "AAAA" });
if (s === 200) I.push("all denied but 200"); if (t > 30000) I.push("too slow " + t); if (calls.length > 3) I.push("too many retries " + calls.length);
const n = (sq.prepare("SELECT n FROM usage WHERE uid=63 AND day=?").get(new Date().toISOString().slice(0, 10)) || { n: 0 }).n; if (n !== 0) I.push("spent on fail " + n);
// 5) отказ по региону модели — как раньше, сразу Qwen
deny = 0; region = true; calls = []; [s] = await call(64, { image: "AAAA" });
if (s !== 200 || !calls.some((c) => /qwen/.test(c))) I.push("region alt " + s + " " + calls);
console.log("ISSUES", I.length ? I : "none");
