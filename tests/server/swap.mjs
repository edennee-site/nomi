// 2.1.366 ночная «простая замена»: только у кого Nomi включён, ночью 3–5 по его времени, заходил за последние сутки,
// не на наборе, раз в сутки; ответ нейросети проверяется; /me отдаёт замену
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
let answer = '{"none":false,"from":"Салат с майонезом","title":"Замени майонез сметаной","sub":"В салате выйдет примерно на 160 ккал меньше","save":160}', calls = 0, gemDown = false;
globalThis.fetch = async (u, o = {}) => {
  if (u.includes("generativelanguage")) { calls++; if (gemDown) return new Response('{"error":{}}', { status: 429 }); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: answer }] } }] })); }
  if (u.includes("openrouter")) { calls++; return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: answer } }] })); }
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const me = async (id) => (await w.fetch(new Request("https://x/me", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: "{}" }), env)).json();
await me(999);
const I = [], h = new Date().getUTCHours(), tzAt = (lh) => { let t = ((lh - h) % 24 + 24) % 24; if (t > 14) t -= 24; return t * 60; };
const ff = [{ n: "Салат с майонезом", c: 6, k: 420 }, { n: "Гречка", c: 9, k: 220 }];
const user = (uid, o = {}) => { const s = { tz: tzAt(o.lh ?? 4), lang: "ru", nk: 2000, day: "x", nm: 1, g: "lose", ff, ...o.s }; sq.prepare("INSERT OR REPLACE INTO users (uid, name, tz, summary, updated, created, muted, sent) VALUES (?, 'U', ?, ?, ?, ?, 0, '')").run(uid, s.tz, JSON.stringify(s), o.upd ?? Date.now() - 3600e3, Date.now() - 30 * 864e5); };
const cron = async () => { for (let i = 0; i < 30; i++) { env._slot = i; let P; await w.scheduled({}, env, { waitUntil: (p) => (P = p) }); await P; } };
const row = (uid) => sq.prepare("SELECT * FROM swaps WHERE uid = ?").get(uid);
await cron(); // сервер сам добавляет колонки
user(10); user(11, { lh: 14 }); user(12, { s: { g: "gain" } }); user(13, { s: { nm: 0 } }); user(14, { upd: Date.now() - 2 * 864e5 }); user(15, { s: { ff: [] } });
await cron();
if (!row(10)) I.push("нет замены ночью"); else { const d = JSON.parse(row(10).data); if (d.t !== "Замени майонез сметаной" || d.from !== "Салат с майонезом") I.push("замена " + row(10).data); }
for (const [u, why] of [[11, "днём"], [12, "на наборе"], [13, "без Nomi"], [14, "не заходил"], [15, "без блюд"]]) if (row(u)) I.push("замена " + why);
let m = await me(10); if (!m.swap || m.swap.t !== "Замени майонез сметаной") I.push("/me без замены " + JSON.stringify(m.swap));
// второй раз за ту же ночь не спрашиваем
let c0 = calls; await cron(); if (calls !== c0) I.push("повторный запрос в ту же ночь");
// плохие ответы отбрасываются (none)
const bad = ['{"none":false,"from":"Пицца","title":"Замени пиццу","sub":"x","save":100}', '{"none":false,"from":"Салат с майонезом","title":"Замени","sub":"меньше","save":5}', '{"none":false,"from":"Салат с майонезом","title":"Пей таблетки для похудения","sub":"Минус 200 ккал","save":200}', '{"none":false,"from":"Гречка","title":"Замени гречку","sub":"Минус 200 ккал","save":200}'];
for (const [i, b] of bad.entries()) { answer = b; user(20 + i); }
await cron();
for (let i = 0; i < bad.length; i++) { const r = row(20 + i); if (!r || !JSON.parse(r.data).none) I.push("плохой ответ принят " + bad[i].slice(0, 60)); }
m = await me(20); if (!m.swap || !m.swap.none) I.push("/me none " + JSON.stringify(m.swap));
// нейросеть не ответила вовсе → ничего не записали (попробуем в следующий запуск), Gemini упал → OpenRouter
answer = '{"none":true}'; gemDown = true; user(30); await cron(); if (!row(30) || !JSON.parse(row(30).data).none) I.push("OpenRouter запасной не сработал");
// не больше 8 запросов за один запуск
answer = '{"none":true}'; gemDown = false; for (let i = 0; i < 40; i++) user(100 + i * 30); calls = 0; env._slot = 100 % 30; { let P; await w.scheduled({}, env, { waitUntil: (p) => (P = p) }); await P; } if (calls > 8) I.push("за запуск запросов " + calls);
console.log("ISSUES", I.length ? I : "none");
