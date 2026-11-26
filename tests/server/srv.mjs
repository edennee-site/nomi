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
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", PREMIUM_STARS: "100", OWNER_IDS: "1", PREVIEW_IDS: "", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (path, id, body = {}) => { const r = await w.fetch(new Request("https://x" + path, { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };
const bot = (upd) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify(upd) }), env);
const pay = (id, first = true) => bot({ message: { from: { id }, chat: { id, type: "private" }, successful_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: "c" + id + (first ? "" : "r"), subscription_expiration_date: Math.floor(Date.now() / 1000) + 30 * 86400, is_recurring: true, is_first_recurring: first } } });
const day = new Date().toISOString().slice(0, 10);
const used = (id) => (sq.prepare("SELECT n FROM usage WHERE uid=? AND day=?").get(id, day) || { n: 0 }).n;
const issues = [];
// 50 пользователей; каждый жмёт много фото параллельно; часть оплачивает посреди
const users = Array.from({ length: 50 }, (_, i) => 1000 + i), payers = new Set(users.filter((_, i) => i % 5 === 0)), stats = { ok: 0, lim: 0, err: 0 };
await Promise.all(users.map(async (id) => {
  const burst = async (n) => Promise.all(Array.from({ length: n }, async () => { const [s, j] = await call("/recognize", id, { image: "AAAA", hint: "x" }); if (s === 200) stats.ok++; else if (s === 429 && /limit/.test(j.error)) stats.lim++; else stats.err++; return [s, j]; }));
  await burst(12);
  let u = used(id); if (u > 5) issues.push(`free ${id} used ${u} > 5`);
  const me = (await call("/me", id))[1]; if (me.left !== Math.max(0, 5 - u)) issues.push(`me.left ${id} ${me.left} vs used ${u}`);
  if (payers.has(id)) {
    const inv = await call("/invoice", id); if (inv[0] !== 200 || !inv[1].link) issues.push("invoice " + id);
    await Promise.all([bot({ pre_checkout_query: { id: "q" + id, from: { id }, currency: "XTR", total_amount: 100, invoice_payload: "premium_30d" } }), pay(id), pay(id)]); // дубль вебхука
    const m = (await call("/me", id))[1]; if (!m.premium || m.limit !== 50) issues.push(`not premium after pay ${id}`);
    await burst(60); u = used(id); if (u > 50) issues.push(`plus ${id} used ${u} > 50`);
    if (u < 45) issues.push(`plus ${id} used only ${u}`);
  }
}));
// владелец
const own = (await call("/me", 1))[1]; if (!own.premium || !own.owner) issues.push("owner");
// продление
await pay(1000, false); const ren = sent.filter((s) => s[0] === "sendMessage" && /продлён/.test(s[1].text)).length; if (!ren) issues.push("renew msg");
// бесплатные пользователи не ходят в OpenRouter: считаем по числу payers
const pre = sent.filter((s) => s[0] === "answerPreCheckoutQuery" && s[1].ok).length; if (pre !== payers.size) issues.push("precheckout " + pre);
// неверная подпись
const bad = await w.fetch(new Request("https://x/me", { method: "POST", headers: { "X-Init-Data": "user=%7B%22id%22%3A5%7D&hash=00" } }), env); if (bad.status !== 401) issues.push("auth");
const badBot = await w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "no" }, body: JSON.stringify({ message: { from: { id: 9 }, successful_payment: {} } }) }), env); 
const fake = sq.prepare("SELECT * FROM premium WHERE uid=9").get(); if (fake) issues.push("fake payment accepted");
console.log("stats", stats, "calls", calls, "payers", payers.size);
console.log("ISSUES", issues.length ? issues : "none");
