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
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + i); else console.log("ok", n); };
const errs = () => { try { return sq.prepare("SELECT m, n FROM errs").all(); } catch (e) { return []; } };
// ошибки приложения: владельцу не пишем, в журнал пишем (только с подписью Telegram)
sent = []; await log(0, "spam"); ok("без подписи: ни сообщения, ни журнала", alerts().length === 0 && !errs().some((e) => /spam/.test(e.m)));
sent = []; await log(5, "TypeError: x is null"); await log(6, "TypeError: x is null"); await log(7, "Other");
ok("ошибки приложения владельцу не шлём", alerts().length === 0, JSON.stringify(alerts()));
ok("но в журнале они есть", errs().some((e) => /x is null/.test(e.m)) && errs().some((e) => /Other/.test(e.m)), JSON.stringify(errs()));
sent = []; for (let i = 0; i < 50; i++) await log(5, "e" + i); ok("поток ошибок приложения: тишина", alerts().length === 0);
// фото не распозналось: единичные сбои молча, в журнал; 10 за 3 часа → одно сообщение простыми словами
failRate = 1; env.OPENROUTER_KEY = ""; sent = [];
for (let i = 0; i < 9; i++) await call("/recognize", 100 + i, { image: "aaa" });
ok("9 сбоев фото: владельцу ничего", alerts().length === 0, JSON.stringify(alerts()));
ok("сбои фото в журнале", errs().some((e) => /^r:/.test(e.m)), JSON.stringify(errs().map((e) => e.m)));
await call("/recognize", 120, { image: "aaa" });
ok("10-й сбой: одно короткое сообщение", alerts().length === 1 && /Распознавание фото сбоит: 10 неудач/.test(alerts()[0]) && !/id \d|503|UNAVAILABLE|@/.test(alerts()[0]), JSON.stringify(alerts()));
for (let i = 0; i < 15; i++) await call("/recognize", 130 + i, { image: "aaa" });
ok("дальше в те же 3 часа не повторяем", alerts().length === 1, alerts().length);
sq.exec("UPDATE alerts SET at = at - 4*3600000 WHERE k = 'q:r'"); sent = [];
for (let i = 0; i < 9; i++) await call("/recognize", 200 + i, { image: "aaa" }); ok("новое окно: счёт заново, 9 сбоев молча", alerts().length === 0);
await call("/recognize", 220, { image: "aaa" }); ok("и снова одно сообщение на 10-м", alerts().length === 1);
// текст
sent = []; for (let i = 0; i < 10; i++) await call("/recognize", 300 + i, { text: "гречка 200 г" });
ok("текст: одно сообщение на 10-м сбое", alerts().length === 1 && /Распознавание текста сбоит/.test(alerts()[0]), JSON.stringify(alerts()));
// оплата: по-прежнему сразу
failRate = 0; sent = [];
await w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify({ message: { from: { id: 77 }, chat: { id: 77, type: "private" }, successful_payment: { currency: "USD", total_amount: 5, invoice_payload: "zzz", telegram_payment_charge_id: "c1" } } }) }), env);
ok("странная оплата: владельцу сразу", alerts().some((t) => /Странная оплата/.test(t)), JSON.stringify(alerts()));
console.log("ISSUES", I.length ? I : "none");
