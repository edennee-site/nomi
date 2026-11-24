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
// 1) медленный ответ (4 с): вторая модель не запускается
mode = { g: "slow" }; calls = [];
let [st, j, ms] = await call(10, { image: "AAAA" });
ok("медленный Gemini: один запрос", st === 200 && calls.filter((c) => c.startsWith("G:")).length === 1, `${st} ${calls} ${ms}мс`);
// 2) всё висит: ответ в пределах бюджета, запасной канал успел, лимит списан один раз
mode = { g: "hang" }; calls = []; const e6 = { ...env, RECOG_BUDGET: "8000" };
[st, j, ms] = await call(11, { image: "AAAA" }, e6);
ok("всё висит: уложились во время и спас запасной канал", st === 200 && ms < 8500 && calls.includes("OR"), `${st} ${ms}мс ${calls}`);
// 3) и запасной висит: ошибка вовремя, лимит возвращён
mode = { g: "hang", or: "hang" }; calls = [];
[st, j, ms] = await call(12, { image: "AAAA" }, e6);
ok("всё висит, запасной тоже: ошибка вовремя и лимит вернулся", st >= 400 && ms < 8500 && used(12) === 0, `${st} ${ms}мс used=${used(12)}`);
// 4) дневная квота кончилась: запоминаем, следующее фото сразу в запасной канал
mode = { g: "day" }; calls = [];
[st] = await call(13, { image: "AAAA" }); const g1 = calls.filter((c) => c.startsWith("G:")).length;
calls = []; [st, j, ms] = await call(14, { image: "AAAA" });
ok("дневная квота: второй раз Gemini не дёргаем", st === 200 && g1 > 0 && !calls.some((c) => c.startsWith("G:")) && calls.includes("OR"), `первый ${g1} запросов, второй ${calls} ${ms}мс`);
// текст тоже идёт сразу в запасной
calls = []; [st] = await call(15, { text: "гречка 200 г" });
ok("дневная квота: текст сразу в запасной", st === 200 && !calls.some((c) => c.startsWith("G:")), `${calls}`);
console.log("ISSUES", I.length ? I : "none");
clearInterval(keep);
