// бот: команды на 4 языках, группы, обычный текст, /stop и /start, сбой базы не приводит к повтору от Telegram
import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
let broken = false;
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const chk = () => { if (broken && !/errs/.test(sql)) throw new Error("D1 down"); }; const o = { bind(...x) { a = x; return o; }, async first() { chk(); return st.get(...a) ?? null; }, async run() { chk(); st.run(...a); return {}; }, async all() { chk(); return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); return []; } };
let out = []; globalThis.fetch = async (u, o = {}) => { const b = JSON.parse(o.body || "{}"); out.push({ m: String(u).split("/").pop(), b }); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, APP_URL: "https://a/", ADMIN_IDS: "1", ALERT_IDS: "1" };
const upd = (message) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify({ message }) }), env);
const msg = (id, text, lang = "ru", chat = "private") => ({ from: { id, first_name: "Тест Юзер", language_code: lang }, chat: { id, type: chat }, text });
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + i); else console.log("ok", n); };
const caption = () => { const x = out.find((o) => o.m === "sendPhoto" || o.m === "sendMessage"); return x ? x.b.caption || x.b.text : ""; };
for (const [l, re] of [["ru", /Тест/], ["en", /[A-Za-z]/], ["kk", /[әіңғүұқөһ]/], ["uz", /[A-Za-z‘]/]]) { out = []; await upd(msg(10 + l.length + l.charCodeAt(0), "/start", l)); ok(`/start ${l}`, re.test(caption()) && out[0].b.reply_markup, caption().slice(0, 40)); }
out = []; let r = await w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "bad" }, body: "{}" }), env); ok("чужой секрет → 403", r.status === 403);
out = []; await upd(msg(50, "привет", "ru", "group")); ok("в группе молчит", out.length === 0);
out = []; await upd(msg(51, "что поесть?")); ok("обычный текст → подсказка с кнопкой, владельцу ничего", out.length === 1 && /приложении/.test(out[0].b.text) && /Поддержка/.test(out[0].b.text) && out[0].b.reply_markup.inline_keyboard[0][0].web_app);
out = []; await upd(msg(52, "/start")); await upd(msg(52, "/stop")); ok("/stop → muted", sq.prepare("SELECT muted FROM users WHERE uid=52").get().muted === 1);
await upd(msg(52, "/start")); ok("/start снова → muted 0", sq.prepare("SELECT muted FROM users WHERE uid=52").get().muted === 0);
out = []; await upd(msg(53, "/stats")); ok("/stats не админу → без статистики, только подсказка", out.length === 1 && !/Всего/.test(JSON.stringify(out)) && !!JSON.stringify(out).includes("reply_markup"));
out = []; await upd(msg(1, "/stats")); ok("/stats админу", out.length === 1 && /Всего/.test(out[0].b.text));
broken = true; r = await upd(msg(54, "/start")); broken = false;
ok("база упала → Telegram получает 200 (не повторит)", r.status === 200, r.status);
const e = sq.prepare("SELECT m, w FROM errs").all(); ok("сбой записан в журнал ошибок", e.some((x) => x.w === "bot" && /D1 down/.test(x.m)), JSON.stringify(e));
r = await w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: "{broken json" }), env); ok("битый JSON → 200", r.status === 200);
console.log("ISSUES", I.length ? I : "none");
