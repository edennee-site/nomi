// поддержка: кнопка «Сведения» в шапке обращения (тариф, лимиты, заход, дневник, копии), только для получателей обращений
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

await openSup(7); await upd(um({ text: "не работает фото" }));
const head = to(1, "sendMessage").find((x) => /Обращение №/.test(x.b.text || ""));
const kb = head && head.b.reply_markup.inline_keyboard[0];
ok("в шапке две кнопки", kb && kb.length === 2 && kb[1].callback_data === "si:7", kb);
// данные человека
sq.exec("CREATE TABLE IF NOT EXISTS premium (uid INTEGER PRIMARY KEY, until INTEGER, charge TEXT, paid_until INTEGER, gnote INTEGER)");
sq.prepare("INSERT OR REPLACE INTO premium (uid, until, charge, paid_until) VALUES (7, ?, 'c', ?)").run(now + 10 * 864e5, now + 10 * 864e5);
sq.prepare("INSERT INTO usage (uid, day, n) VALUES (7, ?, 3)").run(new Date(now).toISOString().slice(0, 10));
sq.prepare("INSERT OR REPLACE INTO users (uid, name, tz, summary, updated, muted) VALUES (7, 'Аня', 300, ?, ?, 0)").run(JSON.stringify({ lang: "ru", nk: 2000, nEnt: 140, last: "2026-11-26", day: "2026-11-26" }), now - 2 * 36e5);
sq.exec("CREATE TABLE IF NOT EXISTS diary (uid INTEGER PRIMARY KEY, rev INTEGER NOT NULL, at INTEGER, data TEXT NOT NULL)"); sq.exec("CREATE TABLE IF NOT EXISTS diary_bak (uid INTEGER NOT NULL, day TEXT NOT NULL, rev INTEGER, data TEXT NOT NULL, PRIMARY KEY (uid, day))");
sq.prepare("INSERT OR REPLACE INTO diary (uid, rev, at, data) VALUES (7, 57, ?, ?)").run(now - 3 * 36e5, "x".repeat(5000));
sq.prepare("INSERT INTO diary_bak (uid, day, rev, data) VALUES (7, '2026-11-25', 50, 'x'), (7, '2026-11-26', 55, 'x')").run();
out = []; await cb(1, "si:7");
const info = to(1, "sendMessage")[0];
const t = info ? info.b.text : "";
console.log(t);
ok("сведения пришли владельцу", !!info);
ok("тариф", /Nomi Plus до/.test(t)); ok("фото 3 из 50", /фото 3 из 50/.test(t)); ok("заход 2 ч", /2 ч назад/.test(t)); ok("UTC+5", /UTC\+5/.test(t));
ok("записи", /записей 140/.test(t)); ok("дневник", /версия 57/.test(t)); ok("копии", /копий: 2, последняя 26\.11\.2026/.test(t) && /\/restore 7/.test(t));
ok("без мусора", !/undefined|NaN|null/.test(t), t);
// чужой не получает
out = []; await cb(7, "si:7"); ok("человек сам не видит сведения", !to(7, "sendMessage").length);
out = []; await cb(555, "si:7"); ok("посторонний не видит", !out.some((x) => x.m === "sendMessage"));
// 24.12: число «Моих блюд» и наборов сейчас и в самой старой копии (дневник сжатый, копия обычным JSON)
{ const zlib = await import("node:zlib");
  const cur = zlib.gzipSync(JSON.stringify({ my: Array.from({ length: 15 }, (_, i) => ({ n: "b" + i })), combos: [{ id: 1 }] })).toString("base64");
  sq.prepare("INSERT OR REPLACE INTO diary (uid, rev, at, data) VALUES (8, 9, ?, ?)").run(now, cur);
  sq.prepare("INSERT INTO diary_bak (uid, day, rev, data) VALUES (8, '2026-12-10', 3, ?), (8, '2026-12-20', 7, '{\"wiped\":1}')").run(JSON.stringify({ my: [1, 2, 3], combos: [] }));
  out = []; await cb(1, "si:8"); const t3 = (to(1, "sendMessage")[0] || { b: {} }).b.text || "";
  ok("мои блюда сейчас и в копии", /Мои блюда: 15, наборы: 1 \(10\.12\.2026: 3 и 0\) · в окне добавления видно только 12/.test(t3), t3); }
// человек без данных
out = []; await cb(1, "si:999"); const t2 = (to(1, "sendMessage")[0] || { b: {} }).b.text || ""; ok("без данных", /не найден/.test(t2) && /Дневника на сервере нет/.test(t2) && /Free/.test(t2), t2);
console.log("ISSUES", I.length ? I : "none");
