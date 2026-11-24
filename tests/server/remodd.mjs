// кривые сводки и часовые пояса: рассылка не падает, каждый пояс получает вечернее сообщение в свои 21:00
import w, { _pick as pick } from "./wk.mjs";
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8")); try { sq.exec("ALTER TABLE users ADD COLUMN created INTEGER"); } catch (e) {}
const DB = { prepare(sql) { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; }, async batch(l) { for (const x of l) await x.run(); return []; } };
let sent = []; globalThis.fetch = async (u, o = {}) => { sent.push(JSON.parse(o.body)); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", DB, APP_URL: "https://a/" };
const I = [];
// кривые сводки рядом с нормальной
const now = new Date(); const tz21 = (21 - now.getUTCHours()) * 60 - now.getUTCMinutes() + 1, day = new Date(Date.now() + tz21 * 60000).toISOString().slice(0, 10);
const ins = (uid, s, tz = tz21) => sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted,sent,created) VALUES (?,?,?,?,?,0,'',?)").run(uid, "u", tz, typeof s === "string" ? s : JSON.stringify(s), Date.now() - 3600e3, Date.now() - 30 * 864e5);
ins(30, "{not json"); ins(60, { day, last: day, logged: true, k: "много", nk: { a: 1 }, week: "x", streak: "7" }); ins(90, { lang: "xx", day, last: day, logged: true, k: 300, nk: 2500 });
for (let i = 0; i < 30; i++) { env._slot = i; let P; await w.scheduled({}, env, { waitUntil: (p) => (P = p) }); await P; }
if (!sent.some((m) => m.chat_id === 90)) I.push("нормальный не получил из-за соседей");
console.log("ok кривые сводки не ломают рассылку; отправлено", sent.length);
// пояса: +14, -12, +5:30, +5:45, -9:30: на локальные 21:00 вечернее «записано мало»
for (const tz of [840, -720, 330, 345, -570]) {
  const L = (h) => ({ day: "2026-11-25", h, dow: 3 });
  const s = { lang: "ru", day: "2026-11-25", last: "2026-11-25", logged: true, k: 500, nk: 2500 };
  const t = pick({ ...s }, L(21), 0, tz);
  if (!/Сегодня записано/.test(t || "")) I.push("tz " + tz + " → " + t);
}
console.log("ISSUES", I.length ? I : "none");
