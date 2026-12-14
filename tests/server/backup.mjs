// картинка для сторис: загрузка, отдача, одна на пользователя, проверка подписи и формата
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); return { success: true }; }, async all() { return { results: st.all(...args) }; } }; return o; };
const DB = { prepare: mk, async batch(list) { for (const s of list) await s.run(); return []; } };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 0xff, 0xd9]).toString("base64");
const post = (id, body, auth = true) => w.fetch(new Request("https://nomi.test/story", { method: "POST", headers: auth ? { "X-Init-Data": mkInit(id) } : {}, body: JSON.stringify(body) }), env);
// запасные копии дневника: копия дня перед первой записью, /restore для админов, неизвестные команды, мелкие проверки сервера
env.DIARY_IDS = "*"; env.ADMIN_IDS = "1"; env.OWNER_IDS = "1"; env.ALERT_IDS = "1";
const issues = [];
let sent = []; const of = globalThis.fetch; globalThis.fetch = async (u, o = {}) => { if (String(u).includes("api.telegram.org")) { sent.push(JSON.parse(o.body)); return new Response('{"ok":true,"result":{}}'); } return of(u, o); };
const call = (id, body) => w.fetch(new Request("https://nomi.test/diary", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env);
const st = async (r) => [r.status, await r.json()];
let [c, j] = await st(await call(5, { op: "put", base: 0, data: { days: { a: [1] }, plan: { type: "gain" } } }));
[c, j] = await st(await call(5, { op: "put", base: 1, data: { days: { a: [1] } } })); // «цель потерялась»
[c, j] = await st(await call(5, { op: "put", base: 2, data: { days: { a: [1, 2] } } }));
const bak = sq.prepare("SELECT uid, day, rev FROM diary_bak").all();
if (bak.length !== 1 || bak[0].rev !== 1) issues.push("копия дня: ожидалась одна копия версии 1 " + JSON.stringify(bak)); else console.log("ok копия дня = версия 1 (до первой правки за день)");
const bot = (text, from = 1) => w.fetch(new Request("https://nomi.test/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify({ message: { message_id: 1, from: { id: from, first_name: "A", language_code: "ru" }, chat: { id: from, type: "private" }, text } }) }), env);
sent = []; await bot("/restore 5"); if (!/2026|20\d\d-/.test((sent[0] || {}).text || "")) issues.push("список копий " + JSON.stringify(sent)); else console.log("ok список:", sent[0].text.replace(/\n/g, " | "));
const day = bak[0] && bak[0].day;
sent = []; await bot("/restore 5 " + day);
[c, j] = await st(await call(5, { op: "get" }));
if (!j.data || !j.data.plan || j.rev !== 4) issues.push("восстановление " + JSON.stringify(j) + JSON.stringify(sent)); else console.log("ok восстановлено, цель на месте, версия", j.rev);
sent = []; await bot("/restore 5", 2); if (!sent.length || /Копии/.test(sent[0].text)) issues.push("не-админ увидел копии " + JSON.stringify(sent)); else console.log("ok не-админ: подсказка вместо копий");
sent = []; await bot("/help", 3); if (!sent.length || !sent[0].reply_markup) issues.push("неизвестная команда молчит"); else console.log("ok неизвестная команда → подсказка с кнопкой");
sent = []; await bot("/restore 5 1999-01-01"); if (!/нет/.test(sent[0].text)) issues.push("нет копии " + sent[0].text); else console.log("ok нет копии за дату");
// «Удалить всё» тоже оставляет копию
sq.exec("DELETE FROM diary_bak");
[c, j] = await st(await call(5, { op: "del_v2", base: 4 }));
if (c !== 200 || j.rev !== 5) issues.push("очистка по текущей версии " + c);
if (sq.prepare("SELECT count(*) n FROM diary_bak").get().n !== 1) issues.push("копия перед удалением всего"); else console.log("ok копия перед «Удалить всё»");
// картинка не строкой
const rr = await w.fetch(new Request("https://nomi.test/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(5) }, body: JSON.stringify({ image: { length: 5 } }) }), env);
if (rr.status !== 400) issues.push("image object " + rr.status); else console.log("ok картинка-объект → 400");
// initData без даты
const noDate = (() => { const user = JSON.stringify({ id: 5 }); const p = new URLSearchParams({ user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); })();
const rn = await w.fetch(new Request("https://nomi.test/me", { method: "POST", headers: { "X-Init-Data": noDate }, body: "{}" }), env);
if (rn.status !== 401) issues.push("initData без даты " + rn.status); else console.log("ok initData без даты → 401");
// /setup не чаще раза в минуту
sent = []; await w.fetch(new Request("https://nomi.test/setup"), env); const n1 = sent.length; await w.fetch(new Request("https://nomi.test/setup"), env);
if (!n1 || sent.length !== n1) issues.push("setup throttle " + n1 + " " + sent.length); else console.log("ok /setup повтор из кэша");
console.log("ISSUES", issues.length ? issues : "none");
