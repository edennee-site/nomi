// напоминание «Пора взвеситься»: понедельник 9:00, 7+ дней без веса, число дней, кнопка «Записать вес» (?weigh=1)
import w, { _pick as pick } from "./wk.mjs";
const iss = [];
const L = (day, h, dow = 1) => ({ day, h, dow });
const chk = (name, got, want) => { got = typeof got === "string" ? got.replace(/^\p{Extended_Pictographic}\uFE0F? /u, "") : got; const ok = want instanceof RegExp ? want.test(got || "") : got === want; if (!ok) iss.push(`${name}: ${JSON.stringify(got)}`); else console.log("ok", name, "→", (got || "null").replace(/\n/g, " / ")); };
const mon = "2026-11-30", base = { lang: "ru", day: mon, last: mon, plan: { type: "gain" } };
chk("9 дней", pick({ ...base, lastWeigh: "2026-11-21" }, L(mon, 9)), /^Пора взвеситься, последний вес записан 9 дней назад\.\nЖелательно утром натощак, так норма будет точнее\.$/);
chk("7 дней", pick({ ...base, lastWeigh: "2026-11-23" }, L(mon, 9)), /записан 7 дней назад/);
chk("21 день", pick({ ...base, lastWeigh: "2026-11-09" }, L(mon, 9)), /записан 21 день назад/);
chk("22 дня", pick({ ...base, lastWeigh: "2026-11-08" }, L(mon, 9)), /записан 22 дня назад/);
chk("6 дней → нет", pick({ ...base, lastWeigh: "2026-11-24" }, L(mon, 9)), null);
chk("никогда → без числа", pick({ ...base }, L(mon, 9)), /^Пора взвеситься\.\nЖелательно/);
chk("без цели → нет", pick({ ...base, plan: null, lastWeigh: "2026-11-01" }, L(mon, 9)), null);
chk("вторник → нет", pick({ ...base, lastWeigh: "2026-11-01" }, L("2026-12-01", 9, 2)), null);
chk("10:00 → нет", pick({ ...base, lastWeigh: "2026-11-01" }, L(mon, 10)), null);
chk("en", pick({ ...base, lang: "en", lastWeigh: "2026-11-21" }, L(mon, 9)), /^Time to weigh in, your last weight was logged 9 days ago\.\nIdeally/);
chk("kk", pick({ ...base, lang: "kk", lastWeigh: "2026-11-21" }, L(mon, 9)), /9 күн бұрын/);
chk("uz", pick({ ...base, lang: "uz", lastWeigh: "2026-11-21" }, L(mon, 9)), /9 kun oldin/);
chk("кривая дата → без числа", pick({ ...base, lastWeigh: "мусор" }, L(mon, 9)), /^Пора взвеситься\.\n/);
// кнопка через рассылку
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = { prepare(sql) { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); }, async all() { return { results: st.all(...a) }; } }; return o; }, async batch(list) { for (const q of list) await q.run(); return []; } };
let sent = []; globalThis.fetch = async (u, o = {}) => { sent.push(JSON.parse(o.body)); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", DB, APP_URL: "https://a/" };
const runAll = async (e) => { for (let i = 0; i < 30; i++) { let P; e._slot = i; await w.scheduled({}, e, { waitUntil: (p) => (P = p) }); await P; } delete e._slot; };
try { sq.exec("ALTER TABLE users ADD COLUMN created INTEGER"); } catch (e) {}
// найти ближайший понедельник 9:00 по местному времени: подбираем пояс
const tzMon = Math.round((Date.UTC(2026, 10, 30, 9, 0, 30) - Date.now()) / 60000);
sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted,sent,created) VALUES (?,?,?,?,?,0,?,?)").run(7, "u", tzMon, JSON.stringify({ ...base, lastWeigh: "2026-11-21" }), Date.now() - 3 * 3600e3, "", Date.now() - 30 * 864e5);
await runAll(env);
const m = sent.find((x) => x.chat_id === 7), bt = m && m.reply_markup && m.reply_markup.inline_keyboard[0][0];
if (!m || !/9 дней назад/.test(m.text) || bt.text !== "⚖️ Записать вес" || bt.web_app.url !== "https://a/?weigh=1") iss.push("рассылка " + JSON.stringify(m)); else console.log("ok рассылка с кнопкой", bt.text, bt.web_app.url);
console.log("ISSUES", iss.length ? iss : "none");
