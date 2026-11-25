// Gemini и запасной канал: без лишних параллельных запросов, бюджет времени, кэш дневной квоты
const keep = setInterval(() => {}, 1000); // AbortSignal.timeout в Node не держит процесс
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body, e = env) => { const t = Date.now(); const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), e); return [r.status, await r.json(), Date.now() - t]; };
// фото этикетки (штрихкода нет в базе): в Gemini и OpenRouter уходит отдельный промпт, лимит фото тратится как обычно
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
let sent = [], fail = false;
const lab = '{"items":[{"name":"Батончик","category":"sweet","grams":100,"kcal":380,"protein":30,"fat":12,"carbs":40,"pack":60,"serving":0}]}';
globalThis.fetch = async (u, o = {}) => {
  const b = o.body ? JSON.parse(o.body) : {};
  if (u.includes("generativelanguage")) { sent.push(["G", b.contents[0].parts[0].text]); if (fail) return new Response('{"error":{"code":503}}', { status: 503 }); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: lab }] } }] })); }
  if (u.includes("openrouter")) { sent.push(["OR", b.messages[0].content[0].text]); return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: lab } }] })); }
  return new Response('{"ok":true}');
};
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + JSON.stringify(i)); else console.log("ok", n); };
const img = "A".repeat(2000);
let [st, j] = await call(7, { image: img, label: 1, lang: "ru" });
ok("этикетка: 200 и поля pack/serving", st === 200 && j.items[0].pack === 60 && j.items[0].kcal === 380, j);
ok("в Gemini ушёл промпт этикетки", sent.length === 1 && /пищевой ценности/.test(sent[0][1]) && /на 100 г/.test(sent[0][1]), sent.map((x) => x[1].slice(0, 60)));
sent = []; [st, j] = await call(7, { image: img, lang: "ru" });
ok("обычное фото: прежний промпт", /На фото еда/.test(sent[0][1]) && !/пищевой ценности/.test(sent[0][1]));
sent = []; fail = true; [st, j] = await call(7, { image: img, label: 1, lang: "en" });
ok("Gemini упал: запасной канал тоже с промптом этикетки", sent.some((x) => x[0] === "OR" && /пищевой ценности/.test(x[1])) && st === 200, sent.map((x) => x[0]));
fail = false;
sq.prepare("INSERT INTO premium (uid, until) VALUES (8, ?)").run(Date.now() + 864e5);
sent = []; [st, j] = await call(8, { image: img, label: 1 });
ok("Plus: OpenRouter с промптом этикетки", sent[0][0] === "OR" && /пищевой ценности/.test(sent[0][1]), sent.map((x) => x[0]));
const used = sq.prepare("SELECT n FROM usage WHERE uid = 7").get();
ok("лимит: этикетка считается как фото (3 фото у 7)", used && used.n === 3, used);
clearInterval(keep);
console.log("ISSUES", I.length ? I : "none");
