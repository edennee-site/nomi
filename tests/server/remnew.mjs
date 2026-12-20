// новые напоминания: итоги месяца 1-го, неделя подряд, спокойное сообщение при переборе на похудении, плато, не больше 2 в день, род
import w, { _pick as pick } from "./wk.mjs";
const iss = [];
const L = (day, h, dow = 3) => ({ day, h, dow });
const chk = (name, got, want) => { if (typeof got === "string" && /^(✅|📊)? ?(Сегодня в норме|Калории сегодня в норме|За сегодня)/u.test(got)) got = null; /* 2.1.292: итог дня — daysum.mjs */ got = typeof got === "string" ? got.replace(/^\p{Extended_Pictographic}\uFE0F? /u, "") : got; const ok = want instanceof RegExp ? want.test(got || "") : got === want; if (!ok) iss.push(`${name}: ${JSON.stringify(got)}`); else console.log("ok", name, "→", (got || "—").split("\n")[0]); };
// итоги месяца
chk("1 дек 11:00, ноябрь 12 дней → итоги ноября", pick({ lang: "ru", day: "2026-11-30", last: "2026-11-30", mon: { k: "2026-11", n: 12 }, pmon: { k: "2026-10", n: 5 } }, L("2026-12-01", 11)), /^Итоги ноября готовы/);
chk("сводка уже за декабрь, ноябрь в pmon", pick({ lang: "en", day: "2026-12-01", last: "2026-12-01", mon: { k: "2026-12", n: 1 }, pmon: { k: "2026-11", n: 4 } }, L("2026-12-01", 11)), /November recap/);
chk("итоги ноября уже открыты в приложении → без сообщения", pick({ lang: "ru", day: "2026-12-01", last: "2026-12-01", mon: { k: "2026-12", n: 1 }, pmon: { k: "2026-11", n: 12, seen: 1 } }, L("2026-12-01", 11)), null);
chk("в ноябре 2 дня → нет", pick({ lang: "ru", day: "2026-11-30", last: "2026-11-30", mon: { k: "2026-11", n: 2 } }, L("2026-12-01", 11)), null);
chk("1 янв → итоги декабря прошлого года", pick({ lang: "kk", day: "2026-12-31", last: "2026-12-31", mon: { k: "2026-12", n: 20 } }, L("2027-01-01", 11)), /^Желтоқсан айының/);
chk("сводка старая (октябрь) → нет", pick({ lang: "ru", day: "2026-10-20", last: "2026-10-20", mon: { k: "2026-10", n: 20 } }, L("2026-12-01", 11)), null);
chk("2-е число → нет", pick({ lang: "ru", day: "2026-11-30", last: "2026-11-30", mon: { k: "2026-11", n: 12 } }, L("2026-12-02", 11)), null);
chk("1-е, но 10:00 → нет", pick({ lang: "ru", day: "2026-11-30", last: "2026-11-30", mon: { k: "2026-11", n: 12 } }, L("2026-12-01", 10)), null);
// неделя подряд
const day = "2026-11-25", base = { lang: "ru", day, last: day, logged: true, nk: 2500, np: 120, k: 2400, p: 118 };
chk("7 дней подряд, мужчина", pick({ ...base, streak: 7, sex: "m" }, L(day, 21)), /записывал еду 7 дней/);
chk("7 дней подряд, женщина", pick({ ...base, streak: 7, sex: "f" }, L(day, 21)), /записывала еду 7 дней/);
chk("7 дней, узбекский", pick({ ...base, lang: "uz", streak: 7 }, L(day, 21)), /7 kun ketma-ket/);
chk("6 дней → нет похвалы", pick({ ...base, streak: 6 }, L(day, 21)), null);
chk("8 дней → нет похвалы", pick({ ...base, streak: 8 }, L(day, 21)), null);
// серия: род
chk("серия 1 день, женщина", pick({ lang: "ru", day: "2026-11-24", last: "2026-11-24", logged: true, streak: 1, sex: "f" }, L(day, 21)), /ты начала серию/);
chk("серия 1 день, мужчина", pick({ lang: "ru", day: "2026-11-24", last: "2026-11-24", logged: true, streak: 1 }, L(day, 21)), /ты начал серию/);
// перебор на похудении
const over = { ...base, goal: "lose", nk: 2000, k: 2700, streak: 3 };
chk("похудение +35% → спокойное", pick({ ...over }, L(day, 21)), /^Сегодня вышло больше нормы/);
chk("похудение +20% → нет", pick({ ...over, k: 2400 }, L(day, 21)), null);
chk("набор +35% → нет", pick({ ...over, goal: "gain" }, L(day, 21)), null);
chk("было 2 дня назад → нет", pick({ ...over, _ol: "2026-11-23" }, L(day, 21)), null);
chk("было 4 дня назад → да", pick({ ...over, _ol: "2026-11-21" }, L(day, 21)), /больше нормы/);
chk("только что в приложении → нет", pick({ ...over }, L(day, 21), 0, 300, { updated: Date.now() }), null);
// плато
const pl = { lang: "ru", day, last: day, logged: true, plat: 1, goal: "lose" };
chk("плато 12:00 → да", pick({ ...pl }, L(day, 12)), /За три недели вес почти не приблизился к цели/);
chk("плато, было 10 дней назад → нет", pick({ ...pl, _pl: "2026-11-15" }, L(day, 12)), null);
chk("плато, было 14 дней назад → да", pick({ ...pl, _pl: "2026-11-11" }, L(day, 12)), /За три недели вес почти не приблизился к цели/);
chk("плато, сводка 5 дней назад → нет", pick({ ...pl, day: "2026-11-20" }, L(day, 12)), null);
chk("нет плато → нет", pick({ ...pl, plat: 0 }, L(day, 12)), null);
// remind(): не больше двух в день, кнопка итогов
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = { prepare(sql) { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); }, async all() { return { results: st.all(...a) }; } }; return o; }, async batch(l) { for (const x of l) await x.run(); return []; } };
let sent = []; globalThis.fetch = async (u, o = {}) => { sent.push(JSON.parse(o.body)); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", DB, APP_URL: "https://a/" };
const runAll = async (e) => { for (let i = 0; i < 30; i++) { let P; e._slot = i; await w.scheduled({}, e, { waitUntil: (p) => (P = p) }); await P; } delete e._slot; };
try { sq.exec("ALTER TABLE users ADD COLUMN created INTEGER"); } catch (e) {}
const now = new Date(), tzFor = (h) => (h - now.getUTCHours()) * 60 - now.getUTCMinutes() + 1;
const tz = tzFor(21), today = new Date(Date.now() + tz * 60000).toISOString().slice(0, 10);
const put = (uid, s, sentStr = "") => sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted,sent,created) VALUES (?,?,?,?,?,0,?,?)").run(uid, "u", tz, JSON.stringify(s), Date.now() - 3 * 3600e3, sentStr, Date.now() - 30 * 864e5);
put(1, { lang: "ru", day: today, last: today, logged: true, streak: 7, nk: 2500, np: 100, k: 2400, p: 99 }, `x||||||${today}:2`); // уже 2 сообщения сегодня
put(2, { lang: "ru", day: today, last: today, logged: true, streak: 7, nk: 2500, np: 100, k: 2400, p: 99 }, `x||||||${today}:1`);
await runAll(env);
const to = sent.map((m) => m.chat_id);
if (to.includes(1)) iss.push("третье сообщение за день ушло"); else console.log("ok третье за день не ушло");
if (!to.includes(2)) iss.push("второе сообщение за день не ушло"); else console.log("ok второе за день ушло");
const row = sq.prepare("SELECT sent FROM users WHERE uid = 2").get().sent; if (row.split("|")[6] !== `${today}:2`) iss.push("счётчик дня " + row); else console.log("ok счётчик", row);
// кнопка итогов: 1-е число
sent = []; sq.exec("DELETE FROM users");
const tzW = Math.round((Date.UTC(2026, 11, 1, 11, 0, 30) - Date.now()) / 60000); // местное время пользователя: 1 декабря 11:00
put(3, { lang: "ru", day: "2026-11-30", last: "2026-11-30", mon: { k: "2026-11", n: 10 } });
sq.prepare("UPDATE users SET tz = ?, updated = ? WHERE uid = 3").run(tzW, Date.now() - 3600e3);
await runAll(env);
const m3 = sent.find((m) => m.chat_id === 3), b3 = m3 && m3.reply_markup.inline_keyboard[0][0];
if (!m3 || !/^(🤩|✨) Итоги ноября/.test(m3.text || m3.caption) || (m3.photo && !/banner-month\.jpg/.test(m3.photo)) || b3.text !== "Открыть итоги" || b3.web_app.url !== "https://a/?wrap=1") iss.push("кнопка итогов " + JSON.stringify(m3)); else console.log("ok сообщение 1-го числа с кнопкой", b3.web_app.url);
console.log("ISSUES", iss.length ? iss : "none");
