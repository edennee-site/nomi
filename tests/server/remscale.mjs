// рассылка под нагрузкой: за один запуск cron не больше 50 внешних запросов и 50 запросов к базе (лимиты бесплатного Cloudflare)
import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const iss = [];
async function run(N) {
  const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
  try { sq.exec("ALTER TABLE users ADD COLUMN created INTEGER"); } catch (e) {}
  let q = 0; const DB = { prepare(sql) { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { q++; return st.get(...a) ?? null; }, async run() { q++; st.run(...a); return {}; }, async all() { q++; return { results: st.all(...a) }; } }; return o; }, async batch(l) { q++; for (const x of l) st2(x); return []; } };
  const st2 = (x) => x.run && x._raw ? 0 : x.run().then(() => q--); // statements в batch считаем одним запросом
  let f = 0, msgs = new Set(), alerts = 0;
  globalThis.fetch = async (u, o = {}) => { f++; const b = JSON.parse(o.body); if (String(b.text || "").includes("платный Cloudflare")) alerts++; else msgs.add(b.chat_id); return new Response('{"ok":true}'); };
  const now = new Date(), tz = (21 - now.getUTCHours()) * 60 - now.getUTCMinutes() + 1, day = new Date(Date.now() + tz * 60000).toISOString().slice(0, 10);
  const ins = sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted,sent,created) VALUES (?,?,?,?,?,0,'',?)");
  for (let i = 1; i <= N; i++) ins.run(1000 + i, "u", tz, JSON.stringify({ lang: "ru", day, last: day, logged: true, k: 500, nk: 2500, np: 100, p: 20 }), Date.now() - 2 * 3600e3, Date.now() - 30 * 864e5);
  const env = { BOT_TOKEN: "t", DB, APP_URL: "https://a/", ALERT_IDS: "1" };
  let maxF = 0, maxQ = 0;
  for (let i = 0; i < 30; i++) { f = 0; q = 0; env._slot = i; let P; await w.scheduled({}, env, { waitUntil: (p) => (P = p) }); await P; maxF = Math.max(maxF, f); maxQ = Math.max(maxQ, q); }
  return { N, maxF, maxQ, got: msgs.size, alerts };
}
for (const N of [100, 1000, 3000]) {
  const r = await run(N); console.log(r);
  if (r.maxF > 50) iss.push(`N=${N}: внешних запросов за запуск ${r.maxF}`);
  if (r.maxQ > 50) iss.push(`N=${N}: запросов к базе за запуск ${r.maxQ}`);
  if (N <= 1000 && r.got !== N) iss.push(`N=${N}: дошло ${r.got}`);
  if (N === 3000 && !r.alerts) iss.push("нет предупреждения о переполнении");
}
console.log("ISSUES", iss.length ? iss : "none");
