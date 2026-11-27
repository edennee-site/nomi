import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = { prepare(sql) { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); }, async all() { return { results: st.all(...args) }; } }; return o; }, async batch(l) { for (const x of l) await x.run(); return []; } };
let sent = []; globalThis.fetch = async (u, o = {}) => { sent.push(JSON.parse(o.body)); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", DB, APP_URL: "https://a/" };
const runAll = async (e) => { for (let i = 0; i < 30; i++) { let P; e._slot = i; await w.scheduled({}, e, { waitUntil: (p) => (P = p) }); await P; } delete e._slot; };
const now = new Date(); const want = (h) => (h - now.getUTCHours()) * 60 - now.getUTCMinutes() + 1;
const dAgo = (tz, n) => new Date(Date.now() + tz * 60000 - n * 864e5).toISOString().slice(0, 10);
await w.fetch(new Request("https://x/none"), env).catch(() => {});
try { sq.exec("ALTER TABLE users ADD COLUMN created INTEGER"); } catch (e) {}
const cases = []; let id = 1;
const add = (name, h, s0, createdDaysAgo = 30, lang = "ru") => { const tz = want(h); const s = typeof s0 === "function" ? s0(tz) : s0; cases.push([id, name]); sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted,created) VALUES (?,?,?,?,?,0,?)").run(id++, "x", tz, JSON.stringify({ lang, rh: 21, day: dAgo(tz, 0), ...(typeof s === "function" ? s(tz) : s) }), s && s._upd ? s._upd : Date.now() - 2 * 36e5, createdDaysAgo === 0 ? null : Date.now() - createdDaysAgo * 864e5); };
add("streak: ел вчера, сегодня пусто → серия", 21, (tz) => ({ logged: false, last: dAgo(tz, 1), streak: 5 }));
add("устаревшая серия: ел 2 дня назад → miss (не серия)", 21, (tz) => ({ logged: false, last: dAgo(tz, 2), streak: 5, day: dAgo(tz, 2) }));
add("сегодня ел → ничего", 21, (tz) => ({ logged: true, last: dAgo(tz, 0), streak: 5, np: 100, p: 95 }));


add("новичок день 1 13:00 → first", 13, { last: null }, 1);
add("новичок день 2 13:00 → ничего", 13, { last: null }, 2);
add("новичок день 3 13:00 → first", 13, { last: null }, 3);
add("новичок день 1 в 21:00 → ничего", 21, { last: null }, 1);
add("3 дня без записей 19:00 → back", 19, (tz) => ({ last: dAgo(tz, 3), day: dAgo(tz, 3) }));
add("5 дней → ничего", 19, (tz) => ({ last: dAgo(tz, 5), day: dAgo(tz, 5) }));
add("7 дней → back7", 19, (tz) => ({ last: dAgo(tz, 7), day: dAgo(tz, 7) }));
add("en first", 13, { last: null }, 1, "en");
const T = (tz) => ({ logged: true, last: dAgo(tz, 0), nk: 2500, np: 120 });
add("17:00 съел 30% (набор) → halfK", 17, (tz) => ({ ...T(tz), goal: "gain", k: 750, p: 60 }));
add("17:00 похудение 20% → ничего (на похудении не шлём)", 17, (tz) => ({ ...T(tz), goal: "lose", k: 500, p: 60 }));
add("17:00 похудение 20%, белок 30 г → halfP", 17, (tz) => ({ ...T(tz), goal: "lose", k: 500, p: 30 }));
add("17:00 поддержание 40% → halfK", 17, (tz) => ({ ...T(tz), goal: "keep", k: 1000, p: 60 }));
add("17:00 калории ок, белок 30 г → halfP", 17, (tz) => ({ ...T(tz), goal: "keep", k: 1500, p: 30 }));
add("17:00 сидел в приложении 10 мин назад → ничего", 17, (tz) => ({ ...T(tz), goal: "gain", k: 500, p: 20, _upd: Date.now() - 10 * 60000 }));
add("17:00 ничего не ел сегодня → ничего (вечер разберётся)", 17, (tz) => ({ logged: false, last: dAgo(tz, 1), nk: 2500, np: 120, k: 0 }));
add("21:00 записано 900 из 2500 → forgot", 21, (tz) => ({ ...T(tz), goal: "keep", k: 900, p: 100 }));
add("21:00 набор 1800 из 2500 → gain", 21, (tz) => ({ ...T(tz), goal: "gain", k: 1800, p: 110 }));
add("21:00 норма ок, белок 70 → prot", 21, (tz) => ({ ...T(tz), goal: "keep", k: 2300, p: 70 }));
add("21:00 всё в норме → ничего", 21, (tz) => ({ ...T(tz), goal: "keep", k: 2400, p: 115 }));
const addRaw = (name, h, summary, created) => { const tz = want(h); cases.push([id, name]); sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted,created) VALUES (?,?,?,?,?,0,?)").run(id++, "x", tz, summary, Date.now(), created); };
addRaw("без настройки, день 1 13:00 → setup", 13, '{"lang":"ru"}', Date.now() - 864e5);
addRaw("без настройки, день 2 → ничего", 13, '{"lang":"ru"}', Date.now() - 2 * 864e5);
addRaw("старый без даты, без настройки → setup один раз", 13, '{}', null);
add("старый без даты, настроен, без еды → first один раз", 13, { last: null }, 0);
add("uz miss", 21, (tz) => ({ logged: false, last: dAgo(tz, 2) }), 30, "uz");
await runAll(env);
for (const [i, n] of cases) { const s = sent.find((x) => x.chat_id === i); console.log(n.padEnd(52), "→", s ? s.text.replace(/\n/g, " ⏎ ") : "—"); }
// повторный запуск в тот же час не шлёт дубль
sent = []; await runAll(env); console.log("дубли в тот же час:", sent.length);
// на следующий день в 13:00 старые без даты не получают повторно
sq.exec("UPDATE users SET sent = REPLACE(sent, substr(sent, 1, instr(sent, '|') - 1), 'x')");
sent = []; await runAll(env); console.log("повтор разовых:", sent.filter((x) => /настройка|одного блюда/.test(x.text)).map((x) => (cases.find((c) => c[0] === x.chat_id) || [])[1]));
