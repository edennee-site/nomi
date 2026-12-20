// 07.12: запасной платный канал для бесплатных: не больше 2 фото и 3 описаний на человека в день, общий потолок FALLBACK_DAILY, возврат при сбое, /pulse не считает служебные строки, Plus 50 фото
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
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", FALLBACK_DAILY: "6", FB_NEW_RESERVE: "0", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body) => { const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };

const I = [];
const me = async (id) => { const r = await w.fetch(new Request("https://x/me", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: "{}" }), env); return r.json(); };
const used = (id) => (sq.prepare("SELECT n FROM usage WHERE uid=? AND day=?").get(id, new Date().toISOString().slice(0, 10)) || { n: 0 }).n;
const prem = (id, days) => sq.prepare("INSERT INTO premium (uid, until, charge, paid_until) VALUES (?, ?, 'c', ?) ON CONFLICT(uid) DO UPDATE SET until = excluded.until, paid_until = excluded.paid_until").run(id, Date.now() + 864e5 * days, Date.now() + 864e5 * days);
const day = new Date().toISOString().slice(0, 10);
const fbN = (id, k) => (sq.prepare("SELECT n FROM usage WHERE uid=? AND day=?").get(id, `fb${k}:${day}`) || { n: 0 }).n;
const glob = () => (sq.prepare("SELECT n FROM fallback WHERE day=?").get(day) || { n: 0 }).n;
await me(999);
gem = "busy";
// 1) фото: 2 через запасной, 3-е сбой, лимит фото не тратится на сбой
let r = []; for (let i = 0; i < 4; i++) r.push((await call(40, { image: "AAAA" }))[0]);
if (r.filter((s) => s === 200).length !== 2 || fbN(40, "p") !== 2 || used(40) !== 2) I.push(`photo per-user ${r} fb=${fbN(40, "p")} used=${used(40)}`);
// 2) текст: 3 через запасной, 4-е сбой (по одному, параллельно тоже)
r = await Promise.all(Array.from({ length: 6 }, () => call(40, { text: "плов 300 г" })));
if (r.filter((x) => x[0] === 200).length !== 3 || fbN(40, "t") !== 3) I.push(`text per-user ${r.map((x) => x[0])} fb=${fbN(40, "t")}`);
// 3) общий потолок 6: у 40 уже 5; второй человек получает только 1
r = []; for (let i = 0; i < 3; i++) r.push((await call(41, { image: "AAAA" }))[0]);
if (r.filter((s) => s === 200).length !== 1 || glob() !== 6 || fbN(41, "p") !== 1) I.push(`global cap ${r} glob=${glob()} fb41=${fbN(41, "p")}`);
// 4) запасной канал упал: место возвращается и у человека, и в общем потолке
sq.prepare("DELETE FROM fallback").run(); orOk = false;
const [s4] = await call(42, { image: "AAAA" }); if (s4 === 200 || fbN(42, "p") !== 0 || glob() !== 0 || used(42) !== 0) I.push(`refund ${s4} fb=${fbN(42, "p")} glob=${glob()} used=${used(42)}`);
orOk = true;
// 5) Gemini работает: запасной не трогаем, личный запас не тратится
gem = "ok"; const [s5] = await call(43, { image: "AAAA" }); if (s5 !== 200 || fbN(43, "p") !== 0 || glob() !== 0) I.push(`gemini ok used fb`);
// 6) Plus не ограничен запасом: 50 фото через OpenRouter даже при лежащем Gemini, 21-е лимит
gem = "busy"; prem(44, 5); r = []; for (let i = 0; i < 51; i++) r.push((await call(44, { image: "AAAA" }))[0]);
if (r.filter((s) => s === 200).length !== 50 || r[50] !== 429 || fbN(44, "p") !== 0) I.push(`plus 50 ${r.join(",")}`);
let m = await me(44); if (m.limit !== 50 || m.max !== 50) I.push("me plus max " + m.max);
m = await me(45); if (m.max !== 50 || m.limit !== 5) I.push("me free max " + m.max);
// 7) /pulse не считает служебные строки запасного канала как фото
for (const id of [40, 41, 42, 43, 44]) sq.prepare("INSERT OR IGNORE INTO users (uid, summary, updated) VALUES (?, '{}', ?)").run(id, Date.now());
const p = await (await w.fetch(new Request("https://x/pulse"), env)).json();
const ph = p.totals.photos_7d, real = sq.prepare("SELECT SUM(n) s FROM usage WHERE day = ?").get(day).s, fbRows = sq.prepare("SELECT SUM(n) s FROM usage WHERE day LIKE 'fb%'").get().s;
if (!fbRows) I.push("нет служебных строк, проверка пустая");
if (ph !== real) I.push(`pulse photos ${ph} real ${real}`);
// 8) лимит запасного канала исчерпан (наш лимит, не поломка): владельцу НЕ пишем, даже если таких отказов много
sq.prepare("DELETE FROM alerts").run(); alerts.length = 0; gem = "busy"; orOk = true;
for (let id = 60; id < 66; id++) for (let i = 0; i < 4; i++) await call(id, { image: "AAAA" });
for (let id = 60; id < 66; id++) for (let i = 0; i < 5; i++) await call(id, { text: "плов 300 г" });
if (alerts.length) I.push("алерт при исчерпанном лимите: " + alerts.length);
// 9) настоящая поломка: запасной канал отвечает ошибкой → после 10 неудач одно сообщение
sq.prepare("DELETE FROM fallback").run(); sq.prepare("DELETE FROM alerts").run(); orOk = false;
for (let id = 70; id < 82; id++) await call(id, { image: "AAAA" });
if (alerts.length !== 1) I.push("при поломке ждали 1 сообщение, пришло " + alerts.length);
// 10) Plus сбоит (OpenRouter и Gemini лежат) → тоже считается
sq.prepare("DELETE FROM alerts").run(); alerts.length = 0;
for (let id = 90; id < 101; id++) { prem(id, 3); await call(id, { text: "плов 300 г" }); }
if (alerts.length !== 1) I.push("Plus сбои: ждали 1 сообщение, пришло " + alerts.length);
console.log("ISSUES", I.length ? I : "none");
