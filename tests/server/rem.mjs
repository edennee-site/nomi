import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = { prepare(sql) { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); }, async all() { return { results: st.all(...args) }; } }; return o; } };
const sent = []; globalThis.fetch = async (u, o = {}) => { sent.push(JSON.parse(o.body)); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", DB, APP_URL: "https://a/" };
// подбираем tz так, чтобы локально был нужный час/день
const now = new Date(); const want = (h) => { let tz = (h - now.getUTCHours()) * 60 - now.getUTCMinutes() + 1; return tz; };
const day = (tz) => new Date(Date.now() + tz * 60000).toISOString().slice(0, 10);
let id = 1;
for (const lang of ["ru", "en", "kk", "uz"]) {
  const add = (tz, s) => sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted) VALUES (?,?,?,?,?,0)").run(id++, "x", tz, JSON.stringify({ lang, ...s, day: s.day || day(tz) }), Date.now());
  const t21 = want(21), t20 = want(20), t19 = want(19);
  add(t21, { logged: false, streak: 5, rh: 21 });
  add(t21, { logged: true, np: 120, p: 40, rh: 21, pf: { n: lang === "en" ? "Cottage cheese" : "Творог", g: 200, p: 34 } });
  add(t20, { logged: true, goal: "gain", nk: 2600, k: 900, rh: 21 });
  add(t19, { last: new Date(Date.now() + t19 * 60000 - 3 * 864e5).toISOString().slice(0, 10), day: "2000-01-01" });
}
let P; await w.scheduled({}, env, { waitUntil: (p) => (P = p) }); await P;
for (const s of sent) console.log(s.chat_id, s.text.slice(0, 90).replace(/\n/g, " "), "|", s.reply_markup.inline_keyboard[0][0].text);
// итоги недели напрямую
import("./texts.js").then(({ R }) => { for (const l of ["ru","en","kk","uz"]) console.log(R.week(l, { days: 5, inNorm: 4, avgK: 2450, avgP: 118 }, { diff: -0.8, pw: 0.3 }, { to: 74.5, d: "2026-12-23" }).replace(/\n+/g, " | ")); });
