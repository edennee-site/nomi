// поддержка: пересылка обращений владельцу, шапка раз в 30 мин, спасибо один раз, реакции, ответ владельца, лимит, блокировка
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
let now = Date.now(); const realNow = Date.now; Date.now = () => now;
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, APP_URL: "https://a/", ALERT_IDS: "1", OWNER_IDS: "1", ADMIN_IDS: "1" };
const upd = (message) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify({ message }) }), env);
const um = (x) => ({ message_id: ++mid, from: { id: 7, first_name: "Аня", username: "anya", language_code: "ru" }, chat: { id: 7, type: "private" }, ...x });
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U", language_code: "en" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const openSup = (id, lang = "ru") => w.fetch(new Request("https://x/support", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify({ lang }) }), env);
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + JSON.stringify(i).slice(0, 300)); else console.log("ok", n); };
const to = (id, m) => out.filter((x) => x.b.chat_id == id && (!m || x.m === m));
// 0. без «Написать» сообщение не уходит владельцу, бот отвечает про приложение и поддержку
out = []; await upd(um({ text: "привет" }));
ok("без обращения: не пересылается", !out.some((x) => x.m === "forwardMessage"));
ok("без обращения: подсказка про приложение и поддержку", to(7, "sendMessage").some((x) => /Поддержка/.test(x.b.text) && x.b.reply_markup));
out = []; await upd(um({ photo: [{ file_id: "z" }] })); ok("без обращения: фото без подписи молча", out.length === 0);
// 1. «Написать» в приложении → приветствие, потом первое сообщение
out = []; await openSup(7); ok("«Написать» → бот просит описать", to(7, "sendMessage").some((x) => /Напиши, что случилось/.test(x.b.text)));
out = []; await upd(um({ text: "Фото не распознаётся" }));
ok("владельцу шапка", to(1, "sendMessage").some((x) => /Обращение: Аня \(@anya\)/.test(x.b.text) && /Free/.test(x.b.text)), out);
ok("владельцу пересылка", to(1, "forwardMessage").length === 1);
ok("Ане спасибо с кнопкой", to(7, "sendMessage").length === 1 && /Спасибо/.test(to(7, "sendMessage")[0].b.text) && to(7, "sendMessage")[0].b.reply_markup);
// 2. ещё 3 сообщения, в т.ч. фото и альбом
out = []; now += 60000;
await upd(um({ text: "вот скрин" })); await upd(um({ photo: [{ file_id: "p1" }], media_group_id: "g" })); await upd(um({ photo: [{ file_id: "p2" }], caption: "и ещё", media_group_id: "g" }));
ok("без новой шапки", !to(1, "sendMessage").length, to(1, "sendMessage"));
ok("все 3 переслал", to(1, "forwardMessage").length === 3);
ok("Ане не спамит спасибо", !to(7, "sendMessage").length);
ok("реакции 👌", to(7, "setMessageReaction").length === 3);
// 3. ответ владельца на пересланное фото
const fwdIds = sq.prepare("SELECT mid FROM sup_map WHERE uid=7 ORDER BY mid").all().map((r) => r.mid);
out = []; await upd({ message_id: 5000, from: { id: 1, first_name: "Эдем" }, chat: { id: 1, type: "private" }, text: "Уже починили, попробуйте", reply_to_message: { message_id: fwdIds[2] } });
ok("ответ ушёл Ане", out.some((x) => x.m === "copyMessage" && x.b.chat_id === 7 && x.b.from_chat_id === 1 && x.b.message_id === 5000), out);
ok("владельцу 👍", to(1, "setMessageReaction").length === 1);
// ответ на шапку
out = []; await upd({ message_id: 5001, from: { id: 1 }, chat: { id: 1, type: "private" }, photo: [{ file_id: "x" }], reply_to_message: { message_id: fwdIds[0] } });
ok("ответ фото на шапку", out.some((x) => x.m === "copyMessage" && x.b.chat_id === 7));
// ответ не туда
out = []; await upd({ message_id: 5002, from: { id: 1 }, chat: { id: 1, type: "private" }, text: "?", reply_to_message: { message_id: 1 } });
ok("ответ не на обращение → подсказка", to(1, "sendMessage").some((x) => /кому ответить/.test(x.b.text)));
// владелец пишет без ответа
out = []; await upd({ message_id: 5003, from: { id: 1 }, chat: { id: 1, type: "private" }, text: "привет" });
ok("владелец без ответа → подсказка, без пересылки", to(1, "sendMessage").some((x) => /смахни/.test(x.b.text)) && !out.some((x) => x.m === "forwardMessage"));
// 4. через 31 минуту новая шапка и снова спасибо
out = []; now += 31 * 60000; await upd(um({ text: "снова я" }));
ok("новое обращение: шапка и спасибо", to(1, "sendMessage").some((x) => /Обращение/.test(x.b.text)) && to(7, "sendMessage").some((x) => /Спасибо/.test(x.b.text)));
// 4б. через час тишины обращение закрыто (человек, которому ещё не отвечали)
{ const u10 = (x) => ({ message_id: ++mid, from: { id: 10, first_name: "Олег", language_code: "ru" }, chat: { id: 10, type: "private" }, ...x });
  await openSup(10); out = []; await upd(u10({ text: "вопрос" })); ok("Олег: обращение дошло", out.some((x) => x.m === "forwardMessage"));
  out = []; now += 50 * 60000; await upd(u10({ text: "через 50 мин" })); ok("Олег: через 50 мин ещё открыто", out.some((x) => x.m === "forwardMessage"));
  out = []; now += 61 * 60000; await upd(u10({ text: "через час тишины" }));
  ok("через час без сообщений: снова подсказка, не пересылается", !out.some((x) => x.m === "forwardMessage") && to(10, "sendMessage").some((x) => /Поддержка/.test(x.b.text))); }
// 4в. ответ поддержки открывает обращение на сутки
{ const lastMap = sq.prepare("SELECT mid FROM sup_map WHERE uid=7 ORDER BY at DESC, mid DESC").get().mid;
  out = []; await upd({ message_id: 5100, from: { id: 1 }, chat: { id: 1, type: "private" }, text: "Что именно?", reply_to_message: { message_id: lastMap } });
  out = []; now += 20 * 3600000; await upd(um({ text: "вот подробности" }));
  ok("через 20 ч после ответа поддержки сообщение доходит", out.some((x) => x.m === "forwardMessage")); }
// 5. лимит 20 в час
await openSup(7); out = []; now += 3600000; for (let i = 0; i < 25; i++) await upd(um({ text: "спам " + i }));
ok("переслано не больше 20", to(1, "forwardMessage").length === 20, to(1, "forwardMessage").length);
ok("одно предупреждение о спаме", to(7, "sendMessage").filter((x) => /слишком много/i.test(x.b.text)).length === 1);
// 6. блокировка
blocked = true; out = []; await upd({ message_id: 5004, from: { id: 1 }, chat: { id: 1, type: "private" }, text: "ответ", reply_to_message: { message_id: fwdIds[1] } });
ok("не доставлено → владельцу сообщение", to(1, "sendMessage").some((x) => /остановил бота/.test(x.b.text))); blocked = false;
// 7. команды не уходят в поддержку, /paysupport работает, языки
out = []; await upd(um({ text: "/paysupport" })); ok("/paysupport не пересылается", !out.some((x) => x.m === "forwardMessage") && to(7, "sendMessage").length === 1);
out = []; now += 3600000; await upd({ message_id: ++mid, from: { id: 8, first_name: "Ali", language_code: "uz" }, chat: { id: 8, type: "private" }, text: "salom" });
ok("узбекский без обращения: подсказка", to(8, "sendMessage").some((x) => /Yordam/.test(x.b.text)));
out = []; await upd({ message_id: ++mid, from: { id: 8, first_name: "Ali", language_code: "uz" }, chat: { id: 8, type: "private" }, text: "/paysupport" });
out = []; await upd({ message_id: ++mid, from: { id: 8, first_name: "Ali", language_code: "uz" }, chat: { id: 8, type: "private" }, text: "to‘lov o‘tmadi" });
ok("после /paysupport пересылается, узбекский спасибо", out.some((x) => x.m === "forwardMessage") && to(8, "sendMessage").some((x) => /Rahmat/.test(x.b.text)));
out = []; await upd({ message_id: ++mid, from: { id: 9, first_name: "Asel", language_code: "kk" }, chat: { id: 9, type: "group" }, text: "сәлем" });
ok("группа молчит", out.length === 0);
// 8. открыть поддержку из приложения (/support) — проверка подписи
const r = await w.fetch(new Request("https://x/support", { method: "POST", headers: { "X-Init-Data": "bad" }, body: "{}" }), env);
ok("/support без подписи → 401", r.status === 401);
Date.now = realNow;
out = []; const r2 = await w.fetch(new Request("https://x/support", { method: "POST", headers: { "X-Init-Data": mkInit(77) }, body: JSON.stringify({ lang: "kk" }) }), env);
ok("/support с подписью → приветствие на языке приложения", r2.status === 200 && to(77, "sendMessage").some((x) => /Не болғанын/.test(x.b.text)), out);
Date.now = realNow;
console.log("ISSUES", I.length ? I : "none");
