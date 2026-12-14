// картинка для сторис: загрузка, отдача, одна на пользователя, проверка подписи и формата
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
let beforeFirst = null;
const mk = (sql) => { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { if (beforeFirst) await beforeFirst(sql, args); return st.get(...args) ?? null; }, async run() { st.run(...args); return { success: true }; }, async all() { return { results: st.all(...args) }; } }; return o; };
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
// сжатый дневник от новых версий приложения: сервер хранит как есть и отдаёт сжатым; старые клиенты получают обычный JSON
const gzB64 = async (str) => Buffer.from(await new Response(new Blob([str]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()).toString("base64");
const unB64 = async (b) => await new Response(new Blob([Buffer.from(b, "base64")]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
const D = { days: { "2026-11-25": [{ id: "z1", n: "Гречка", k: 300 }] }, profile: { name: "Тест" } }, Z = await gzB64(JSON.stringify(D));
[c, j] = await st(await call(5, { op: "get", gz: 1 })); const rev5 = j.rev;
[c, j] = await st(await call(5, { op: "put", base: rev5, gz: Z })); if (c !== 200 || j.rev !== rev5 + 1) issues.push("gz put " + c + JSON.stringify(j));
[c, j] = await st(await call(5, { op: "get", gz: 1 })); if (j.gz !== Z || JSON.parse(await unB64(j.gz)).days["2026-11-25"][0].n !== "Гречка") issues.push("gz get");
[c, j] = await st(await call(5, { op: "get" })); if (!j.data || j.data.profile.name !== "Тест") issues.push("old client get after gz put");
[c, j] = await st(await call(5, { op: "put", base: 1, gz: Z })); if (c !== 409 || j.gz !== Z) issues.push("gz 409 " + c);
for (const bad of ["H4sI@@@@@@@@@@@@@@@@@@@@", "notgzip" + "A".repeat(40), 123, "H4sI" + "A".repeat(2000000)]) { const r = await call(5, { op: "put", base: rev5 + 1, gz: bad }); if (r.status < 400) issues.push("bad gz accepted " + String(bad).slice(0, 12)); }
// Одно устройство отложило очистку уже после чтения подтверждённой версии.
async function saveDuringWipe(id, base, matcher) {
  let reached, resume;
  const ready = new Promise(r => { reached = r; }), wait = new Promise(r => { resume = r; });
  beforeFirst = async (sql) => {
    if (!matcher(sql)) return;
    beforeFirst = null; reached(); await wait;
  };
  const wipe = call(id, { op: "del_v2", base });
  const first = await Promise.race([ready.then(() => "paused"), wipe.then(() => "finished")]);
  if (first !== "paused") { beforeFirst = null; resume(); issues.push("delete did not reach guarded database write"); return; }
  const fresh = { days: { d: [{ id: "from-other-device", k: 325 }] } };
  try {
    const [saveCode] = await st(await call(id, { op: "put", base, data: fresh }));
    if (saveCode !== 200) issues.push("concurrent entry was not saved: " + saveCode);
  } finally { resume(); }
  const [wipeCode, body] = await st(await wipe);
  const [, visible] = await st(await call(id, { op: "get" }));
  if (wipeCode !== 409 || body.error !== "conflict" || visible.rev !== base + 1 || visible.data?.days?.d?.[0]?.id !== "from-other-device") issues.push("concurrent entry lost: " + JSON.stringify({ wipeCode, body, visible }));
}
await saveDuringWipe(5, rev5 + 1, sql => sql.startsWith("UPDATE diary SET rev"));
await saveDuringWipe(6, 0, sql => sql.startsWith("INSERT INTO diary ("));
const current = rev5 + 2;
[c, j] = await st(await call(5, { op: "del" }));
if (c !== 409 || j.error !== "refresh") issues.push("legacy unguarded delete was accepted");
for (const invalid of [undefined, null, -1, "1"]) {
  [c, j] = await st(await call(5, { op: "del_v2", base: invalid }));
  if (c !== 400) issues.push("unconfirmed version was accepted");
}
[c, j] = await st(await call(5, { op: "del_v2", base: current }));
if (c !== 200 || j.ok !== true || j.rev !== current + 1) issues.push("fresh confirmation did not delete");
[c, j] = await st(await call(5, { op: "get" }));
if (c !== 200 || !j.data?.wiped) issues.push("confirmed deletion did not propagate");
[c, j] = await st(await call(5, { op: "put", base: current, data: { days: { d: [1] } } }));
if (c !== 409 || !j.data?.wiped) issues.push("old offline snapshot resurrected after delete");
[c, j] = await st(await call(5, { op: "put", base: current + 1, data: { days: { d: [2] } } }));
if (c !== 200 || j.rev !== current + 2) issues.push("new diary after reset did not save");
[c, j] = await st(await call(5, { op: "del_v2", base: current }));
if (c !== 409 || j.error !== "conflict") issues.push("lost-acknowledgment retry deleted again");
[c, j] = await st(await call(5, { op: "get" }));
if (j.data?.days?.d?.[0] !== 2) issues.push("new diary lost after old deletion retry");
console.log("ISSUES", issues.length ? issues : "none");
