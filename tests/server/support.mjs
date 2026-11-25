// поддержка: обращения №N. Открытие из приложения и /paysupport, пересылка владельцу, шапка, спасибо один раз, 👌,
// ответ владельца с кнопкой «Закрыть», закрытие человеком и владельцем, повторное открытие ответом, неделя тишины, лимит, блокировка
import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import crypto from "node:crypto";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); return []; } };
let out = [], mid = 1000, blocked = false;
globalThis.fetch = async (u, o = {}) => { const m = String(u).split("/").pop(), b = JSON.parse(o.body || "{}"); out.push({ m, b });
  if (blocked && m === "copyMessage" && b.chat_id === 7) return new Response('{"ok":false,"description":"Forbidden: bot was blocked by the user"}');
  return new Response(JSON.stringify({ ok: true, result: { message_id: ++mid } })); };
let now = Date.now(); Date.now = () => now;
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, APP_URL: "https://a/", ALERT_IDS: "1", OWNER_IDS: "1", ADMIN_IDS: "1" };
const send = (u) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify(u) }), env);
const upd = (message) => send({ message });
const mkInit = (id, lang = "ru") => { const user = JSON.stringify({ id, first_name: "U", language_code: lang }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const openSup = (id, lang = "ru") => w.fetch(new Request("https://x/support", { method: "POST", headers: { "X-Init-Data": mkInit(id, lang) }, body: JSON.stringify({ lang }) }), env);
const um = (x, id = 7, name = "Аня") => ({ message_id: ++mid, from: { id, first_name: name, username: "anya", language_code: "ru" }, chat: { id, type: "private" }, ...x });
const own = (x) => ({ message_id: ++mid, from: { id: 1, first_name: "Эдем" }, chat: { id: 1, type: "private" }, ...x });
const cb = (from, data) => send({ callback_query: { id: "cq" + (++mid), from: { id: from, language_code: "ru" }, data } });
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + JSON.stringify(i).slice(0, 300)); else console.log("ok", n); };
const to = (id, m) => out.filter((x) => x.b.chat_id == id && (!m || x.m === m));
const btn = (x) => x.b.reply_markup && x.b.reply_markup.inline_keyboard && x.b.reply_markup.inline_keyboard[0][0].callback_data;
// 0. без обращения
out = []; await upd(um({ text: "привет" }));
ok("без обращения: не пересылается", !out.some((x) => x.m === "forwardMessage"));
ok("без обращения: подсказка", to(7, "sendMessage").some((x) => /Профиль → Поддержка/.test(x.b.text)));
// 1. «Написать» в приложении → обращение №1
out = []; let r = await openSup(7); const j = await r.json();
const hello = to(7, "sendMessage")[0];
ok("приветствие с номером и кнопкой закрыть", /Обращение №1 открыто/.test(hello.b.text) && btn(hello) === "sc:1", hello);
out = []; await openSup(7); ok("повторное «Написать» → «уже открыто», то же №", to(7, "sendMessage").some((x) => /№1 уже открыто/.test(x.b.text)));
// 2. первое сообщение
out = []; await upd(um({ text: "Фото не распознаётся" }));
ok("владельцу шапка №1 с кнопкой", to(1, "sendMessage").some((x) => /Обращение №1\n/.test(x.b.text) && /Free/.test(x.b.text) && btn(x) === "sc:1"), to(1));
ok("владельцу пересылка", to(1, "forwardMessage").length === 1);
ok("человеку спасибо с кнопкой закрыть", to(7, "sendMessage").some((x) => /Спасибо/.test(x.b.text) && btn(x) === "sc:1"));
// 3. ещё сообщения и фото
out = []; now += 60000; await upd(um({ text: "вот скрин" })); await upd(um({ photo: [{ file_id: "p1" }] })); await upd(um({ voice: { file_id: "v" } }));
ok("без новой шапки и без спасибо", !to(1, "sendMessage").length && !to(7, "sendMessage").length);
ok("все 3 переслал, 3 реакции", to(1, "forwardMessage").length === 3 && to(7, "setMessageReaction").length === 3);
// 4. через 2 часа (обращение открыто) → шапка «продолжение», без спасибо
out = []; now += 2 * 3600000; await upd(um({ text: "ещё вопрос" }));
ok("через 2 ч обращение открыто, шапка «продолжение»", to(1, "sendMessage").some((x) => /№1 \(продолжение\)/.test(x.b.text)) && to(1, "forwardMessage").length === 1 && !to(7, "sendMessage").length);
// 5. ответ владельца
const maps = sq.prepare("SELECT mid FROM sup_map WHERE uid=7 ORDER BY mid").all().map((x) => x.mid);
out = []; await upd(own({ text: "Попробуйте ещё раз", reply_to_message: { message_id: maps[1] } }));
const cp = out.find((x) => x.m === "copyMessage");
ok("ответ ушёл человеку с кнопкой закрыть", cp && cp.b.chat_id === 7 && btn(cp) === "sc:1", out);
ok("владельцу 👍", to(1, "setMessageReaction").length === 1);
out = []; await upd(own({ text: "?", reply_to_message: { message_id: 3 } })); ok("ответ не на обращение → подсказка", to(1, "sendMessage").some((x) => /кому ответить/.test(x.b.text)));
out = []; await upd(own({ text: "привет" })); ok("владелец без ответа → подсказка", to(1, "sendMessage").length === 1 && !out.some((x) => x.m === "forwardMessage"));
// 6. закрывает человек
out = []; await cb(7, "sc:1");
ok("человек закрыл: ему «закрыто» с номером", to(7, "sendMessage").some((x) => /Обращение №1 закрыто/.test(x.b.text)));
ok("владельцу «закрыто пользователем»", to(1, "sendMessage").some((x) => /№1 закрыто пользователем/.test(x.b.text)));
out = []; await cb(7, "sc:1"); ok("повторное нажатие → «уже закрыто», без сообщений", out.some((x) => x.m === "answerCallbackQuery" && /уже закрыто/.test(x.b.text)) && !out.some((x) => x.m === "sendMessage"));
out = []; await upd(um({ text: "спасибо" })); ok("после закрытия сообщения не пересылаются", !out.some((x) => x.m === "forwardMessage") && to(7, "sendMessage").some((x) => /Поддержка/.test(x.b.text)));
// 7. ответ владельца в закрытое → снова открыто
out = []; await upd(own({ text: "Ещё момент", reply_to_message: { message_id: maps[0] } }));
ok("ответ в закрытое: доставлен и обращение открыто снова", out.some((x) => x.m === "copyMessage" && x.b.chat_id === 7) && to(1, "sendMessage").some((x) => /открыто снова/.test(x.b.text)));
const t2 = sq.prepare("SELECT id FROM sup_t WHERE uid=7 AND open=1").get();
out = []; await upd(um({ text: "понял" })); ok("человек снова пишет в открытое", to(1, "forwardMessage").length === 1);
// 8. закрывает владелец
out = []; await cb(1, "sc:" + t2.id);
ok("владелец закрыл: человеку «закрыто», владельцу «закрыто»", to(7, "sendMessage").some((x) => new RegExp("№" + t2.id + " закрыто").test(x.b.text)) && to(1, "sendMessage").some((x) => /✅/.test(x.b.text) && !/пользователем/.test(x.b.text)));
// 9. чужая кнопка
await openSup(7); const t3 = sq.prepare("SELECT id FROM sup_t WHERE uid=7 AND open=1").get();
out = []; await cb(99, "sc:" + t3.id); ok("чужой не может закрыть", sq.prepare("SELECT open FROM sup_t WHERE id=?").get(t3.id).open === 1 && !out.some((x) => x.m === "sendMessage"));
// 10. неделя тишины → закрыто
out = []; now += 8 * 864e5; await upd(um({ text: "через неделю" }));
ok("через 8 дней тишины обращение закрыто, подсказка", !out.some((x) => x.m === "forwardMessage") && to(7, "sendMessage").some((x) => /Поддержка/.test(x.b.text)));
// 11. лимит 20 в час
await openSup(7); out = []; now += 3600000; for (let i = 0; i < 25; i++) await upd(um({ text: "спам " + i }));
ok("переслано не больше 20", to(1, "forwardMessage").length === 20, to(1, "forwardMessage").length);
ok("одно предупреждение", to(7, "sendMessage").filter((x) => /Сообщения получены/.test(x.b.text)).length === 1);
// 12. блокировка
blocked = true; out = []; const mm = sq.prepare("SELECT mid FROM sup_map WHERE uid=7 ORDER BY mid DESC").get().mid;
await upd(own({ text: "ответ", reply_to_message: { message_id: mm } })); ok("не доставлено", to(1, "sendMessage").some((x) => /остановил бота/.test(x.b.text))); blocked = false;
// 13. /paysupport открывает обращение, узбекский
const uz = (x) => ({ message_id: ++mid, from: { id: 8, first_name: "Ali", language_code: "uz" }, chat: { id: 8, type: "private" }, ...x });
out = []; await upd(uz({ text: "/paysupport" })); const ps = to(8, "sendMessage")[0];
ok("/paysupport: текст оплаты с кнопкой закрыть", ps && /Nomi Plus/.test(ps.b.text) && /^sc:\d+$/.test(btn(ps) || ""), ps);
out = []; await upd(uz({ text: "to‘lov o‘tmadi" })); ok("после /paysupport пересылается, Rahmat", out.some((x) => x.m === "forwardMessage") && to(8, "sendMessage").some((x) => /Rahmat/.test(x.b.text)));
// 14. группы, подпись
out = []; await upd({ message_id: ++mid, from: { id: 9 }, chat: { id: 9, type: "group" }, text: "x" }); ok("группа молчит", out.length === 0);
r = await w.fetch(new Request("https://x/support", { method: "POST", headers: { "X-Init-Data": "bad" }, body: "{}" }), env); ok("/support без подписи → 401", r.status === 401);
out = []; await openSup(77, "kk"); ok("казахское приветствие", to(77, "sendMessage").some((x) => /өтініш ашылды/.test(x.b.text)));
console.log("ISSUES", I.length ? I : "none");
