// картинка для сторис: загрузка, отдача, одна на пользователя, проверка подписи и формата
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); return { success: true }; }, async all() { return { results: st.all(...args) }; } }; return o; };
const DB = { prepare: mk, async batch(list) { for (const s of list) await s.run(); return []; } };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 0xff, 0xd9]).toString("base64");
const post = (id, body, auth = true) => w.fetch(new Request("https://nomi.test/story", { method: "POST", headers: auth ? { "X-Init-Data": mkInit(id) } : {}, body: JSON.stringify(body) }), env);
env.DIARY_IDS = "5,6,7";
const call = (id, body, auth = true) => w.fetch(new Request("https://nomi.test/diary", { method: "POST", headers: auth ? { "X-Init-Data": mkInit(id) } : {}, body: typeof body === "string" ? body : JSON.stringify(body) }), env);
const issues = [];
const st = async (r) => [r.status, await r.json()];
let [c, j] = await st(await call(5, { op: "get" }, false)); if (c !== 401) issues.push("noauth " + c);
[c, j] = await st(await call(99, { op: "get" })); if (!j.off) issues.push("not gated");
[c, j] = await st(await call(5, { op: "get" })); if (c !== 200 || j.rev !== 0 || j.data !== null) issues.push("empty get " + JSON.stringify(j));
const big = { days: {}, weights: { "2026-11-01": 80 }, profile: { name: "Эдем" } };
for (let i = 0; i < 1500; i++) { const k = "2025-" + String(1 + (i % 12)).padStart(2, "0") + "-" + String(1 + (i % 28)).padStart(2, "0"); (big.days[k] ||= []).push({ id: "e" + i, n: "Гречка с курицей " + i, k: 300 + i, p: 20, f: 5, c: 40, g: 200, t: Date.now() }); }
[c, j] = await st(await call(5, { op: "put", base: 0, data: big })); if (c !== 200 || j.rev !== 1) issues.push("first put " + c + JSON.stringify(j));
[c, j] = await st(await call(5, { op: "get" })); if (j.rev !== 1 || JSON.stringify(j.data) !== JSON.stringify(big)) issues.push("roundtrip");
[c, j] = await st(await call(5, { op: "put", base: 0, data: { days: {} } })); if (c !== 409 || j.rev !== 1 || !j.data.days) issues.push("stale put not rejected " + c);
[c, j] = await st(await call(5, { op: "put", base: 1, data: { days: { a: [] } } })); if (c !== 200 || j.rev !== 2) issues.push("second put " + c);
[c, j] = await st(await call(6, { op: "get" })); if (j.data !== null) issues.push("leak to other user");
for (const bad of [{ op: "x" }, { op: "put", base: 2, data: null }, { op: "put", base: 2, data: [1] }, { op: "put", base: 2, data: { a: 1 } }]) { const r = await call(5, bad); if (r.status !== 400) issues.push("bad accepted " + JSON.stringify(bad) + r.status); }
if ((await call(5, "{oops")).status !== 400) issues.push("broken json");
// два устройства одновременно: ровно одно выигрывает
const rs = await Promise.all([1, 2, 3, 4, 5].map((n) => call(7, { op: "put", base: 0, data: { days: { d: [n] } } }).then((r) => r.status)));
if (rs.filter((x) => x === 200).length !== 1) issues.push("race " + rs);
const row = sq.prepare("SELECT length(data) l FROM diary WHERE uid = 5").get(); console.log("compressed bytes for 1 day", row.l, "| 1500 entries:", JSON.stringify(big).length, "→ stored", sq.prepare("SELECT length(data) l FROM diary WHERE uid=7").get().l);
console.log("ISSUES", issues.length ? issues : "none");
