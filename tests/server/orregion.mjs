// 05.12: OpenRouter отказывает Google по региону (403) → повтор на модели не от Google (OR_ALT), потом 10 минут сразу к ней
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
let calls = [], block = true, altOk = true;
globalThis.fetch = async (u, o = {}) => {
  if (u.includes("generativelanguage")) return new Response('{"error":{"code":429,"message":"You exceeded your current quota PerDay","status":"RESOURCE_EXHAUSTED"}}', { status: 429 });
  if (u.includes("openrouter.ai/api/v1/chat")) { const b = JSON.parse(o.body); calls.push(b.model + (b.provider ? "+req" : ""));
    if (/^google\//.test(b.model) && block) return new Response('{"error":{"message":"This model is not available in your region.","code":403}}', { status: 403 });
    if (!/^google\//.test(b.model) && !altOk) return new Response('{"error":{"message":"down"}}', { status: 502 });
    return new Response(JSON.stringify({ model: b.model, choices: [{ message: { content: '{"items":[{"name":"Гречка","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":46}]}' } }] })); }
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", FALLBACK_DAILY: "1000", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body) => { const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };
const I = [];
await w.fetch(new Request("https://x/me", { method: "POST", headers: { "X-Init-Data": mkInit(999) }, body: "{}" }), env);
// 1) бесплатный, Gemini без квоты, OpenRouter не даёт Google → Qwen
let [s, j] = await call(50, { image: "AAAA" });
if (s !== 200 || j.items?.[0]?.name !== "Гречка") I.push("free photo " + s + " " + JSON.stringify(j).slice(0, 120));
if (!calls.some((c) => c.startsWith("google/")) || !calls.some((c) => c === "qwen/qwen4-35b-a3b+req")) I.push("calls1 " + calls);
// 2) следующий запрос сразу к Qwen, без попытки Google
calls = []; [s] = await call(51, { text: "гречка 200 г" });
if (s !== 200) I.push("free text " + s); if (calls.some((c) => c.startsWith("google/"))) I.push("google retried during block " + calls);
// 3) Plus тоже работает
sq.prepare("INSERT INTO premium (uid, until, charge, paid_until) VALUES (52, ?, 'c', ?)").run(Date.now() + 864e5, Date.now() + 864e5);
calls = []; [s] = await call(52, { image: "AAAA" }); if (s !== 200) I.push("plus " + s);
// 4) и Qwen упал → честная ошибка, фото не списано
altOk = false; calls = []; [s] = await call(53, { image: "AAAA" }); if (s === 200) I.push("all down but 200");
const n = (sq.prepare("SELECT n FROM usage WHERE uid=53 AND day=?").get(new Date().toISOString().slice(0, 10)) || { n: 0 }).n; if (n !== 0) I.push("spent on fail " + n);
console.log("ISSUES", I.length ? I : "none");
