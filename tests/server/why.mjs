// Nomi Plus и фото: лимит 50 при одновременных фото, сначала OpenRouter, при сбое Gemini, возврат при полном сбое, конец подписки, /me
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
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body) => { const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };

const I = [];
const me = async (id) => { const r = await w.fetch(new Request("https://x/me", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: "{}" }), env); return r.json(); };
const used = (id) => (sq.prepare("SELECT n FROM usage WHERE uid=? AND day=?").get(id, new Date().toISOString().slice(0, 10)) || { n: 0 }).n;
const prem = (id, days) => sq.prepare("INSERT INTO premium (uid, until, charge, paid_until) VALUES (?, ?, 'c', ?) ON CONFLICT(uid) DO UPDATE SET until = excluded.until, paid_until = excluded.paid_until").run(id, Date.now() + 864e5 * days, Date.now() + 864e5 * days);
await me(999); // таблицы сервер создаёт сам при первом обращении
// 1) Plus: 60 фото одновременно → ровно 50, все через OpenRouter
prem(30, 10); prompts = [];
let res = await Promise.all(Array.from({ length: 60 }, () => call(30, { image: "AAAA" })));
let ok = res.filter((x) => x[0] === 200).length, lim = res.filter((x) => x[0] === 429 && x[1].error === "daily_limit").length;
if (ok !== 50 || lim !== 10) I.push(`plus ok=${ok} lim=${lim}`);
if (used(30) !== 50) I.push("plus used " + used(30));
if (prompts.some((p) => !p.startsWith("OR:"))) I.push("plus went to gemini while OR ok");
let m = await me(30); if (!m.premium || m.left !== 0 || m.limit !== 50 || !m.sub) I.push("me plus " + JSON.stringify({ p: m.premium, l: m.left, li: m.limit, s: m.sub }));
// 2) Plus, OpenRouter упал → бесплатный Gemini, фото засчитано один раз
prem(31, 10); orOk = false; prompts = [];
let [s2, j2] = await call(31, { image: "AAAA" });
if (s2 !== 200 || j2.items[0].name !== "Гречка" || used(31) !== 1) I.push(`plus OR fail → gemini ${s2} used=${used(31)}`);
// 3) Plus, всё упало → ошибка и фото не списано
gem = "busy"; let [s3] = await call(31, { image: "AAAA" }); if (s3 === 200 || used(31) !== 1) I.push(`plus total fail ${s3} used=${used(31)}`);
{ const w = sq.prepare("SELECT m FROM errs WHERE w = 'why'").all(); console.log("WHY", JSON.stringify(w)); if (!w.length || !/фото plus \| gem 429/.test(w[0].m) || !/or /.test(w[0].m)) I.push("нет причины в журнале " + JSON.stringify(w)); }
{ const o = sq.prepare("SELECT m FROM errs WHERE w = 'or'").all(); console.log('OR', JSON.stringify(o)); if (!o.length || !/or plus фото: 500/.test(o[0].m)) I.push('нет записи о сбое OpenRouter у Plus'); }
gem = "ok"; orOk = true;
// 4) остаток после каждого фото в ответе = /me
prem(32, 10); for (let i = 0; i < 7; i++) { const [, j] = await call(32, { image: "AAAA" }); const mm = await me(32); if (j.left !== mm.left || mm.left !== 50 - (i + 1)) { I.push(`left mismatch ${j.left} ${mm.left}`); break; } }
// 5) подписка закончилась → бесплатные 5, через Gemini
sq.prepare("INSERT INTO premium (uid, until, charge, paid_until) VALUES (33, ?, 'c', ?)").run(Date.now() - 1000, Date.now() - 1000);
prompts = []; res = await Promise.all(Array.from({ length: 8 }, () => call(33, { image: "AAAA" })));
ok = res.filter((x) => x[0] === 200).length; if (ok !== 5 || prompts.some((p) => p.startsWith("OR:"))) I.push(`expired ok=${ok} ${prompts}`);
m = await me(33); if (m.premium || m.left !== 0 || m.limit !== 5) I.push("me expired " + JSON.stringify(m).slice(0, 120));
// 6) бесплатный: Gemini перегружен → запасной канал, лимит 5 всё равно
gem = "busy"; prompts = []; res = await Promise.all(Array.from({ length: 7 }, () => call(34, { image: "AAAA" })));
ok = res.filter((x) => x[0] === 200).length; if (ok !== 5 || used(34) !== 5) I.push(`free fallback ok=${ok} used=${used(34)}`);
gem = "ok";
// 7) владелец: всегда Plus (50 в день, как у подписчиков; оплачивать не нужно)
res = await Promise.all(Array.from({ length: 70 }, () => call(1, { image: "AAAA" }))); ok = res.filter((x) => x[0] === 200).length; if (ok !== 50) I.push("owner ok=" + ok);
// 8) вчерашний счётчик не мешает сегодня
sq.prepare("INSERT INTO usage (uid, day, n) VALUES (35, '2000-01-01', 999)").run(); prem(35, 5); const [s8] = await call(35, { image: "AAAA" }); if (s8 !== 200) I.push("old day blocks " + s8);
// 9) фото и текст считаются раздельно у Plus
prem(36, 5); for (let i = 0; i < 3; i++) await call(36, { text: "гречка 200 г" }); if (used(36) !== 0) I.push("text spent photo limit " + used(36));
console.log("ISSUES", I.length ? I : "none");
