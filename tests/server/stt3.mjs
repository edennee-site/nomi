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
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", PREMIUM_STARS: "100", OWNER_IDS: "1", ADMIN_IDS: "1", PREVIEW_IDS: "", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (path, id, body = {}) => { const r = await w.fetch(new Request("https://x" + path, { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };
const bot = (upd) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify(upd) }), env);
const msg = (id, text) => bot({ message: { from: { id, first_name: "A", language_code: "ru" }, chat: { id, type: "private" }, text } });
sq.exec("INSERT INTO users (uid,name,updated,summary) VALUES (900,'old'," + (Date.now() - 10 * 864e5) + ",'{\"best\":5}')");
await msg(5, "/start"); await call("/sync", 7, { tz: 300, best: 1 }); await call("/sync", 8, { tz: 300, best: 3 });
await call("/me?open=1", 7); await call("/me?open=1", 8); await call("/me?open=1", 8); await call("/me", 8);
sent = []; await msg(1, "/stats"); console.log(sent.map((s) => s[1].text).join("\n"));
