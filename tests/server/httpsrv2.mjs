// Полный локальный сервер для симуляции многих людей: настоящий worker.js + SQLite, дневник для всех,
// Gemini/OpenRouter/Telegram подставные (Gemini иногда отказывает). Порт 8791.
import w from "./wk.mjs";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); return { success: true, meta: {} }; }, async all() { return { results: st.all(...args) }; }, async raw() { return st.all(...args).map((r) => Object.values(r)); } }; return o; };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB: { prepare: mk, async batch(l) { const out = []; for (const s of l) out.push(await s.run()); return out; } }, GEMINI_KEY: "g", OPENROUTER_KEY: "o",
  FREE_LIMIT: "5", DAILY_LIMIT: "50", FALLBACK_DAILY: "500", PREMIUM_STARS: "100", OWNER_IDS: "1", DIARY_IDS: "*", ADMIN_IDS: "1", ALERT_IDS: "1", APP_URL: "http://localhost:8765/",
  ALLOW_ORIGIN: "http://localhost:8765,http://127.0.0.1:8765" };
const stat = { gemini: 0, or: 0, tg: 0, fail: 0, req: {} };
const real = globalThis.fetch;
globalThis.fetch = async (u, o = {}) => {
  u = String(u);
  await new Promise((r) => setTimeout(r, 20 + Math.random() * 80));
  const item = (n) => JSON.stringify({ items: [{ name: n, category: "dish", grams: 250, kcal: 400, protein: 25, fat: 15, carbs: 40, pack: 0, serving: 0 }] });
  if (u.includes("generativelanguage")) { stat.gemini++; if (Math.random() < 0.2) { stat.fail++; return new Response('{"error":{"status":"UNAVAILABLE"}}', { status: 503 }); } return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: item("Плов") }] } }] })); }
  if (u.includes("openrouter")) { stat.or++; return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: item("Плов") } }] })); }
  if (u.includes("api.telegram.org")) { stat.tg++; return new Response('{"ok":true,"result":true}'); }
  return real(u, o);
};
http.createServer(async (req, res) => {
  let body = ""; for await (const c of req) body += c;
  if (req.url === "/peek") { return res.end(JSON.stringify({ diary: sq.prepare("SELECT uid, rev, data FROM diary").all(), users: sq.prepare("SELECT uid, summary FROM users").all(), usage: sq.prepare("SELECT * FROM usage").all(), stat })); }
  stat.req[req.url] = (stat.req[req.url] || 0) + 1;
  try {
    const r = await w.fetch(new Request("https://nomi.test" + req.url, { method: req.method, headers: req.headers, body: req.method === "POST" ? body : undefined }), env, { waitUntil() {} });
    for (const [k, v] of r.headers) res.setHeader(k, v);
    res.statusCode = r.status; res.end(await r.text());
  } catch (e) { res.statusCode = 500; res.end(JSON.stringify({ error: String(e) })); console.log("ERR", req.url, e); }
}).listen(8791, () => console.log("up"));
