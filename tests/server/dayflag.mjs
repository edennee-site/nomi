// Gemini и запасной канал: без лишних параллельных запросов, бюджет времени, кэш дневной квоты
const keep = setInterval(() => {}, 1000); // AbortSignal.timeout в Node не держит процесс
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
// поведение с Gemini: без лишних параллельных запросов, укладывается во время, дневная квота запоминается, поминутная — повтор
let mode = {}, calls = [];
const items = '{"items":[{"name":"Плов","category":"dish","grams":300,"kcal":500,"protein":20,"fatg":20,"carbs":60}]}';
const okG = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: items }] } }] }));
globalThis.fetch = async (u, o = {}) => {
  if (u.includes("generativelanguage")) {
    const m = u.split("/models/")[1].split(":")[0]; calls.push("G:" + m);
    if (mode.g === "slow") { await new Promise((r) => setTimeout(r, 4000)); return okG(); }
    if (mode.g === "hang") return new Promise((_, rej) => o.signal && o.signal.addEventListener("abort", () => rej(new Error("abort"))));
    if (mode.g === "day") return new Response('{"error":{"code":429,"message":"You exceeded your current quota' + " ".repeat(300) + '","details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]}}', { status: 429 });
    if (mode.g === "rpm" && calls.filter((c) => c.startsWith("G:")).length <= 4) return new Response('{"error":{"code":429,"message":"per minute"}}', { status: 429 });
    return okG();
  }
  if (u.includes("openrouter")) {
    calls.push("OR");
    if (mode.or === "hang") return new Promise((_, rej) => o.signal && o.signal.addEventListener("abort", () => rej(new Error("abort"))));
    return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: items } }] }));
  }
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", FREE_LIMIT: "50", DAILY_LIMIT: "50", OWNER_IDS: "1", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = async (id, body, e = env) => { const t = Date.now(); const r = await w.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), e); return [r.status, await r.json(), Date.now() - t]; };
const used = (id, day = new Date().toISOString().slice(0, 10)) => (sq.prepare("SELECT n FROM usage WHERE uid = ? AND day = ?").get(id, day) || { n: 0 }).n;
const I = []; const ok = (n, c, info = "") => { if (!c) I.push(n + " " + info); else console.log("ok", n, info); };
const e0 = { ...env, OPENROUTER_KEY: "" };
mode = { g: "day" }; calls = [];
let [st, j] = await call(21, { image: "AAAA" }, e0);
ok("фото: дневная квота → day", st === 429 && j.day === 1, JSON.stringify(j));
[st, j] = await call(22, { text: "плов с бараниной 300 г" }, e0);
ok("текст: дневная квота (из памяти) → day", st === 429 && j.day === 1, JSON.stringify(j));
[st, j] = await call(1, { image: "AAAA" }, { ...e0 });
ok("Plus/владелец без day", !j.day, st + " " + JSON.stringify(j));
const w2 = (await import("./wk.mjs?x=" + Date.now())).default;
mode = { g: "rpm" }; calls = [];
const call2 = async (id, b) => { const r = await w2.fetch(new Request("https://x/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(b) }), { ...e0, RECOG_BUDGET: "6000" }); return [r.status, await r.json()]; };
mode = { g: "rpm2" };
globalThis.fetch = (f => async (u, o) => u.includes("generativelanguage") ? new Response('{"error":{"code":429,"message":"per minute"}}', { status: 429 }) : f(u, o))(globalThis.fetch);
[st, j] = await call2(23, { image: "AAAA" });
ok("поминутный лимит без day", st === 429 && !j.day, JSON.stringify(j));
console.log("ISSUES", I.length ? I : "none"); clearInterval(keep); process.exit(0);
