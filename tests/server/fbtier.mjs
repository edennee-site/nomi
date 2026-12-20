// 20.12: запасной канал по стажу: новичок (до 7 дней) 4 фото / 5 описаний, 7–30 дней 2 / 3, дольше 30 дней 1 / 2; последние 20% общего потолка только новичкам
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
let gem = "ok", orOk = true, prompts = [];
globalThis.fetch = async (u, o = {}) => {
  if (u.includes("generativelanguage")) { const b = JSON.parse(o.body); prompts.push(b.contents[0].parts.map((p) => p.text ? "T" : "I").join("")); if (gem === "busy") return new Response('{"error":{"status":"UNAVAILABLE"}}', { status: 429 }); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"items":[{"name":"Гречка","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":46}]}' }] } }] })); }
  if (u.includes("openrouter")) { const b = JSON.parse(o.body); prompts.push("OR:" + (Array.isArray(b.messages[0].content) ? b.messages[0].content.map((c) => c.type[0]).join("") : "?")); if (!orOk) return new Response("x", { status: 500 }); return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: '{"items":[{"name":"or","grams":1,"kcal":1,"protein":1,"fat":1,"carbs":1}]}' } }] })); }
  if (u.includes("sendMessage")) { try { const t = JSON.parse(o.body).text || ""; if (t.includes("сбоит")) alerts.push(t); } catch (e) {} }
  return new Response('{"ok":true}');
};
const alerts = [];
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", FALLBACK_DAILY: "10", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body) => { const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };

const I = [];
const me = async (id) => { const r = await w.fetch(new Request("https://x/me", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: "{}" }), env); return r.json(); };
const used = (id) => (sq.prepare("SELECT n FROM usage WHERE uid=? AND day=?").get(id, new Date().toISOString().slice(0, 10)) || { n: 0 }).n;
const prem = (id, days) => sq.prepare("INSERT INTO premium (uid, until, charge, paid_until) VALUES (?, ?, 'c', ?) ON CONFLICT(uid) DO UPDATE SET until = excluded.until, paid_until = excluded.paid_until").run(id, Date.now() + 864e5 * days, Date.now() + 864e5 * days);
const day = new Date().toISOString().slice(0, 10);
const fbN = (id, k) => (sq.prepare("SELECT n FROM usage WHERE uid=? AND day=?").get(id, `fb${k}:${day}`) || { n: 0 }).n;
const glob = () => (sq.prepare("SELECT n FROM fallback WHERE day=?").get(day) || { n: 0 }).n;
try { sq.exec("ALTER TABLE users ADD COLUMN created INTEGER"); } catch (e) {}
const user = (id, daysAgo) => sq.prepare("INSERT INTO users (uid, summary, updated, created) VALUES (?, '{}', ?, ?)").run(id, Date.now(), daysAgo == null ? null : Date.now() - daysAgo * 864e5);
user(1001, 1); user(1002, 10); user(1003, 45); user(1004, null); user(1005, 6.9); user(1006, 7.1);
await me(999); sq.exec("CREATE TABLE IF NOT EXISTS fallback (day TEXT PRIMARY KEY, n INTEGER DEFAULT 0)");
gem = "busy";
const ok = async (id, n, body) => { let c = 0; for (let i = 0; i < n; i++) if ((await call(id, body))[0] === 200) c++; return c; };
const reset = () => { sq.prepare("DELETE FROM fallback").run(); sq.prepare("DELETE FROM usage WHERE day LIKE 'fb%'").run(); };
// 1) фото по стажу
for (const [id, want] of [[1001, 4], [1005, 4], [1006, 2], [1002, 2], [1003, 1], [1004, 1]]) { reset(); const c = await ok(id, want + 1, { image: "AAAA" }); if (c !== want || fbN(id, "p") !== want) I.push(`фото ${id}: ${c} из ${want}`); }
// 2) описания по стажу
for (const [id, want] of [[1001, 5], [1002, 3], [1003, 2]]) { reset(); const c = await ok(id, want + 1, { text: "плов 300 г" }); if (c !== want) I.push(`текст ${id}: ${c} из ${want}`); }
// 3) общий потолок 10: давние берут только 8, последние 2 места новичку
reset(); for (let id = 2000; id < 2010; id++) user(id, 40);
let olds = 0; for (let id = 2000; id < 2010; id++) olds += await ok(id, 1, { image: "AAAA" });
if (olds !== 8 || glob() !== 8) I.push(`давние заняли ${olds}, потолок ${glob()}`);
user(1007, 2); const nw = await ok(1007, 3, { image: "AAAA" });
if (nw !== 2 || glob() !== 10) I.push(`новичку досталось ${nw}, потолок ${glob()}`);
// 4) сбой запасного канала у новичка: место возвращается
reset(); orOk = false; await call(1001, { image: "AAAA" }); if (fbN(1001, "p") !== 0 || glob() !== 0) I.push("возврат места у новичка"); orOk = true;
// 5) Plus не зависит от стажа
for (const id of [1003]) sq.prepare("INSERT INTO premium (uid, until, charge, paid_until) VALUES (?, ?, 'c', ?)").run(id, Date.now() + 864e5, Date.now() + 864e5);
reset(); const pc = await ok(1003, 5, { image: "AAAA" }); if (pc !== 5 || fbN(1003, "p") !== 0) I.push(`plus ${pc}`);
console.log(I.length ? "ISSUES\n" + I.join("\n") : "ISSUES none");
