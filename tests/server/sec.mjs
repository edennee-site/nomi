// безопасность и служебные страницы: журнал ошибок без личных данных, кэш /health, отсечка больших тел, мусорная сводка
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); return []; } };
let gcalls = 0; globalThis.fetch = async (u) => { if (String(u).includes("generativelanguage")) gcalls++; return new Response(String(u).includes("generativelanguage") ? JSON.stringify({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }) : '{"ok":true,"data":{"limit":5,"usage":0.1}}'); };
const env = { BOT_TOKEN: "t", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", ALERT_IDS: "1", APP_URL: "https://a/" };
const mkInit = (id, name = "Иван Секретов") => { const user = JSON.stringify({ id, first_name: name, username: "secret_user" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + i); else console.log("ok", n); };
const req = (path, o = {}) => w.fetch(new Request("https://x" + path, o), env);
// 1) ошибки приложения попадают в /errors без имени, id и токенов
for (let i = 0; i < 3; i++) await req("/log", { method: "POST", headers: { "X-Init-Data": mkInit(555777999) }, body: JSON.stringify({ m: "TypeError: x is null token=AbCdEfGhIjKlMnOpQrStUvWxYz0123456789 user 555777999", w: "promise", v: 203, ua: "iPhone", l: "ru" }) });
await req("/log", { method: "POST", body: JSON.stringify({ m: "fake error without signature" }) });
let e = await (await req("/errors")).json();
const txt = JSON.stringify(e);
ok("ошибка в журнале и посчитана 3 раза", e.items.length === 1 && e.items[0].n === 3 && e.items[0].p.startsWith("iPhone") && e.items[0].v === "2.1.84", txt.slice(0, 300));
ok("в журнале нет имени, id, логина и токена", !/Иван|Секретов|secret_user|555777999|AbCdEfGh/.test(txt), txt);
ok("без подписи не пишется", !txt.includes("fake error"));
// 2) /health не тратит квоту при частых вызовах
gcalls = 0; for (let i = 0; i < 5; i++) await req("/health");
ok("/health: Gemini вызван один раз на 5 запросов", gcalls === 1, "вызовов " + gcalls);
gcalls = 0; for (let i = 0; i < 3; i++) await req("/models");
ok("/models: проверка моделей один раз на 3 запроса", gcalls === 6, "вызовов " + gcalls);
// 3) огромные тела отсекаются до разбора
let r = await req("/sync", { method: "POST", headers: { "X-Init-Data": mkInit(1), "Content-Length": "500000" }, body: "{}" });
ok("/sync 500 КБ → 413", r.status === 413, r.status);
r = await req("/recognize", { method: "POST", headers: { "X-Init-Data": mkInit(1), "Content-Length": "5000000" }, body: "{}" });
ok("/recognize 5 МБ → 413", r.status === 413, r.status);
// 4) мусорная сводка не сохраняется
for (const b of ['{"tz":"x"}', '{"tz":99999}', "[1,2]", "null", '{"tz":300,"pad":"' + "a".repeat(40000) + '"}']) {
  r = await req("/sync", { method: "POST", headers: { "X-Init-Data": mkInit(2) }, body: b });
  if (r.status < 400) I.push("мусорная сводка принята " + b.slice(0, 30));
}
r = await req("/sync", { method: "POST", headers: { "X-Init-Data": mkInit(2) }, body: '{"tz":300,"day":"2026-11-25"}' });
ok("нормальная сводка принимается", r.status === 200, r.status);
console.log("ISSUES", I.length ? I : "none");
