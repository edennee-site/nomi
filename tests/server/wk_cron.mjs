// Monday weekly summaries: real scheduler, in-memory SQLite, fake clock/Telegram.
import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import w from "./wk.mjs";
const sq = new DatabaseSync(":memory:");
sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = {
  prepare(sql) {
    const st = sq.prepare(sql); let args = [];
    const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); }, async all() { return {results: st.all(...args)}; } };
    return o;
  },
  async batch(l) { for (const x of l) await x.run(); }
};
const RealDate = Date;
let now = RealDate.UTC(2027, 0, 4, 10);
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length === 0) super(now); else super(...a); }
  static now() { return now; }
};
let sent = [];
globalThis.fetch = async (u, o) => {
  assert.match(String(u), /^https:\/\/api\.telegram\.org\/botfake\/send(Photo|Message)$/);
  sent.push(JSON.parse(o.body));
  return new Response('{"ok":true}');
};
const E = {BOT_TOKEN:"fake", DB, APP_URL:"https://a.test/", _slot: 1};
const tick = async () => {
  let task; await w.scheduled({}, E, {waitUntil(p) { task = p; }}); return task;
};
await tick(); // ensure users.created exists
const current = {w:"2027-01-04", days:7};
const prior = {w:"2026-12-28", days:3, avgK:1800, avgP:90, inNorm:3, t:[{m:"fat", n:2, g:2, ok:1, bx:0}]};
for (const tz of [840, 345, -570, -720]) {
  for (const [snapshot, field, expect] of [
    ["2027-01-04", "wkp", true], ["2027-01-03", "wkc", true], ["2027-01-02", "wkc", true],
    ["2027-01-01", "wkc", false], ["2027-01-04", null, false],
  ]) {
    sq.exec("DELETE FROM users");
    const s = {lang:"ru", day:snapshot, last:snapshot, wkc:current, rh:21};
    if (field) s[field] = prior;
    const localMonday = RealDate.UTC(2027,0,4,10);
    now = localMonday - tz * 60_000 - 1000;
    sq.prepare("INSERT INTO users(uid, tz, summary, updated, sent, muted) VALUES (31, ?, ?, ?, '', 0)").run(tz, JSON.stringify(s), now - 45 * 60000);
    sent = [];
    await tick();
    assert.equal(sent.length, 0, `early ${tz}: ${snapshot}`);
    now += 1000;
    await tick(); await tick();
    assert.equal(sent.length, Number(expect), `send-once ${tz}: ${snapshot}/${field}`);
    if (expect) {
      assert.match(sent[0].caption || sent[0].text, /Записи: 3 из 7 дней/);
      assert.match(sent[0].caption || sent[0].text, /Задание недели выполнено/);
    }
  }
}
console.log("ISSUES none: 20 weekly timing/dedup scenarios");
