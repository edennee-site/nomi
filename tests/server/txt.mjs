// еда текстом: отдельный лимит 10/100, фото не тратит, возврат при сбое, запасной канал, мусор
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
let gem = "ok", orOk = true, prompts = [];
globalThis.fetch = async (u, o = {}) => {
  if (u.includes("generativelanguage")) { const b = JSON.parse(o.body); prompts.push(b.contents[0].parts.map((p) => p.text ? "T" : "I").join("")); if (gem === "busy") return new Response('{"error":{"status":"UNAVAILABLE"}}', { status: 429 }); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"items":[{"name":"Гречка","grams":200,"kcal":220,"protein":8,"fat":2,"carbs":46}]}' }] } }] })); }
  if (u.includes("openrouter")) { const b = JSON.parse(o.body); prompts.push("OR:" + (Array.isArray(b.messages[0].content) ? b.messages[0].content.map((c) => c.type[0]).join("") : "?")); if (!orOk) return new Response("x", { status: 500 }); return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: '{"items":[{"name":"or","grams":1,"kcal":1,"protein":1,"fat":1,"carbs":1}]}' } }] })); }
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "5", DAILY_LIMIT: "50", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body) => { const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env); return [r.status, await r.json()]; };
const I = [];
// 1) 10 текстов бесплатно, 11-й отказ, параллельно
let res = await Promise.all(Array.from({ length: 20 }, () => call(10, { text: "гречка 200 г" })));
const ok = res.filter((x) => x[0] === 200).length, lim = res.filter((x) => x[0] === 429 && x[1].error === "text_limit").length;
if (ok !== 10 || lim !== 10) I.push(`free text ok=${ok} lim=${lim}`);
// 2) фото-лимит не тронут текстом
const [ps] = await call(10, { image: "AAAA" }); if (ps !== 200) I.push("photo blocked after texts " + ps);
// 3) пустой и мусорный текст
for (const t of ["", " ", "a"]) { const [s] = await call(11, { text: t }); if (s !== 400) I.push("bad text accepted " + JSON.stringify(t)); }
// 4) длинный текст обрезается, промпт только текстовый
prompts = []; await call(12, { text: "x".repeat(5000) }); if (!prompts.every((p) => p === "T")) I.push("text prompt has image " + prompts);
// 5) Gemini занят -> запасной канал, лимит не тратится при полном сбое
gem = "busy"; prompts = []; let [s5, j5] = await call(13, { text: "плов" }); if (s5 !== 200 || j5.items[0].name !== "or") I.push("fallback " + s5);
orOk = false; [s5] = await call(14, { text: "плов" }); const u14 = (sq.prepare("SELECT n FROM usage WHERE uid=14 AND day LIKE 't:%'").get() || { n: 0 }).n;
if (s5 !== 429 || u14 !== 0) I.push(`total fail status=${s5} used=${u14}`);
gem = "ok"; orOk = true;
// 6) Nomi Plus: 100 в день, сначала OpenRouter
sq.exec("CREATE TABLE IF NOT EXISTS premium (uid INTEGER PRIMARY KEY, until INTEGER, charge TEXT)"); sq.prepare("INSERT INTO premium (uid, until, charge) VALUES (?, ?, ?)").run(20, Date.now() + 864e5 * 10, "c");
prompts = []; res = await Promise.all(Array.from({ length: 105 }, () => call(20, { text: "яйца 2 шт" })));
const okp = res.filter((x) => x[0] === 200).length; if (okp !== 100) I.push("plus ok=" + okp); if (!prompts.some((p) => p === "OR:t")) I.push("plus not via openrouter " + prompts[0]);
console.log("ISSUES", I.length ? I : "none");
