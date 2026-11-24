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
const issues = [];
let r = await post(5, { img: jpg }, false); if (r.status !== 401) issues.push("no auth " + r.status);
r = await post(5, { img: "iVBORw0KGgo" }); if (r.status !== 400) issues.push("png accepted " + r.status);
r = await post(5, { img: "/9j/" + "A".repeat(1700000) }); if (r.status !== 400) issues.push("huge accepted " + r.status);
r = await post(5, { img: jpg }); const j1 = await r.json(); if (!/^https:\/\/nomi\.test\/story\/[a-f0-9]{16}\.jpg$/.test(j1.url || "")) issues.push("url " + JSON.stringify(j1));
const g = await w.fetch(new Request(j1.url), env); const buf = Buffer.from(await g.arrayBuffer());
if (g.status !== 200 || g.headers.get("Content-Type") !== "image/jpeg" || buf.toString("base64") !== jpg) issues.push("get " + g.status);
const j2 = await (await post(5, { img: jpg })).json();
if ((await w.fetch(new Request(j1.url), env)).status !== 404) issues.push("old not deleted");
if ((await w.fetch(new Request(j2.url), env)).status !== 200) issues.push("new missing");
await post(6, { img: jpg }); if (sq.prepare("SELECT COUNT(*) n FROM stories").get().n !== 2) issues.push("count");
if ((await w.fetch(new Request("https://nomi.test/story/zzz.jpg"), env)).headers.get("Content-Type") === "image/jpeg") issues.push("bad id served");
console.log("ISSUES", issues.length ? issues : "none");
// мусор и нагрузка
const iss2 = [];
for (const bad of ["/9j/@@@", "/9j/<script>", "/9j/ AAAA", null, 123, "/9j/" + "A".repeat(10) + "\n"]) { const r = await post(7, { img: bad }); if (r.status !== 400) iss2.push("bad accepted " + JSON.stringify(bad).slice(0, 20)); }
const rj = await w.fetch(new Request("https://nomi.test/story", { method: "POST", headers: { "X-Init-Data": mkInit(7) }, body: "{not json" }), env); if (rj.status !== 400) iss2.push("broken json " + rj.status);
const fake = mkInit(8).replace(/hash=[a-f0-9]+/, "hash=" + "0".repeat(64)); const rf = await w.fetch(new Request("https://nomi.test/story", { method: "POST", headers: { "X-Init-Data": fake }, body: JSON.stringify({ img: jpg }) }), env); if (rf.status !== 401) iss2.push("fake sig " + rf.status);
const rs = await Promise.all(Array.from({ length: 40 }, (_, i) => post(100 + (i % 10), { img: jpg }).then((r) => r.status)));
if (rs.some((x) => x !== 200)) iss2.push("parallel statuses " + [...new Set(rs)]);
const per = sq.prepare("SELECT uid, COUNT(*) n FROM stories GROUP BY uid HAVING n > 1").all(); if (per.length) iss2.push("more than one per user " + JSON.stringify(per));
sq.prepare("UPDATE stories SET at = ? WHERE uid = 100").run(Date.now() - 4 * 864e5); await post(101, { img: jpg });
if (sq.prepare("SELECT COUNT(*) n FROM stories WHERE uid = 100").get().n) iss2.push("old not pruned");
console.log("ISSUES2", iss2.length ? iss2 : "none");
