import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../../server/worker.js";

const sq = new DatabaseSync(":memory:");
sq.exec(readFileSync(new URL("../../server/schema.sql", import.meta.url), "utf8"));
sq.exec("DROP TABLE voice_adoption"); // an existing deployment has no table yet
let broken = false, holdInsert, primary = "Плов 230 г", gemini = "Айран 250 мл";
const DB = {
  prepare(sql) {
    const st = sq.prepare(sql);
    let a = [];
    const result = {
      bind(...b) { a = b; return result; },
      async first() { return st.get(...a) ?? null; },
      async all() { return {results: st.all(...a)}; },
      async run() {
        if (holdInsert && /^INSERT INTO voice_adoption/.test(sql)) await holdInsert;
        if (broken && /^INSERT INTO voice_adoption/.test(sql)) throw new Error("fixture D1 unavailable");
        return st.run(...a);
      },
    };
    return result;
  },
};
const OWNER = 8011, ADMIN = 8012, ONE = 8013, TWO = 8014, FREE = 8015;
const token = "voice-adoption-local-fixture";
const env = {
  DB, BOT_TOKEN: token, WEBHOOK_SECRET: "voice-adoption-webhook-fixture",
  OWNER_IDS: String(OWNER), ADMIN_IDS: String(ADMIN), VIP_IDS: [ADMIN, ONE, TWO].join(","),
  OPENROUTER_KEY: "audio-fixture", APP_URL: "https://app.invalid/",
  AI: { async run() { if (primary instanceof Error) throw primary; return { text: primary }; } },
};
const sent = [];
globalThis.fetch = async (url, o) => {
  if (String(url).startsWith("https://api.telegram.org/")) {
    sent.push(JSON.parse(o.body)); return Response.json({ok: true});
  }
  assert.match(String(url), /^https:\/\/openrouter\.ai\//);
  return Response.json({choices: [{message: {content: gemini}}]});
};
function auth(id) {
  const p = new URLSearchParams({auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify({id})});
  const k = crypto.createHmac("sha256","WebAppData").update(token).digest();
  p.set("hash", crypto.createHmac("sha256",k).update([...p.entries()].sort().map(([key,val])=>key+"="+val).join("\n")).digest("hex"));
  return p.toString();
}
function wav() {
  const b = Buffer.alloc(32044);
  b.write("RIFF"); b.writeUInt32LE(32036,4); b.write("WAVEfmt ",8); b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20); b.writeUInt16LE(1,22); b.writeUInt32LE(16000,24); b.writeUInt32LE(32000,28);
  b.writeUInt16LE(2,32); b.writeUInt16LE(16,34); b.write("data",36); b.writeUInt32LE(32000,40);
  return b;
}
async function voice(id, ctx) {
  return worker.fetch(new Request("https://test.invalid/voice/transcribe", {
    method: "POST", headers: {"X-Init-Data": auth(id), "Content-Type": "audio/wav"}, body: wav(),
  }), env, ctx);
}
async function stats(id) {
  sent.length = 0;
  const r = await worker.fetch(new Request("https://test.invalid/bot", {
    method: "POST", headers: {"X-Telegram-Bot-Api-Secret-Token": env.WEBHOOK_SECRET},
    body: JSON.stringify({message: {text: "/stats", from: {id}, chat: {id, type: "private"}}}),
  }), env);
  assert.equal(r.status, 200);
  return sent.map(r => r.text).join("\n");
}
function totals(people, transcripts) {
  const exists = sq.prepare("SELECT name FROM sqlite_master WHERE name = 'voice_adoption'").get();
  const x = exists ? sq.prepare("SELECT COUNT(*) AS people, COALESCE(SUM(n), 0) AS transcripts FROM voice_adoption").get() : {people: 0, transcripts: 0};
  assert.equal(x.people, people);
  assert.equal(x.transcripts, transcripts);
}
const reportShape = /^📊 Nomi Fit\n\nБот\nВсего пользователей: \d+\nНовых сегодня: \d+\nПостоянных: \d+\n\nПриложение для iPhone\nЦифры сейчас не пришли, попробуй позже$/;
assert.match(await stats(ADMIN), reportShape);
assert.equal(sq.prepare("SELECT name FROM sqlite_master WHERE name = 'voice_adoption'").get(), undefined);
assert.doesNotMatch(await stats(FREE), /Всего пользователей|Голосовой ввод|Успешных расшифровок/);
assert.equal((await voice(FREE)).status, 403);
assert.equal((await voice(OWNER)).status, 200);
assert.equal((await voice(ADMIN)).status, 200);
totals(0, 0);

let resume;
holdInsert = new Promise(r => { resume = r; });
const tasks = [];
let r = await voice(ONE, {waitUntil(p) { tasks.push(p); }});
assert.deepEqual(await r.json(), {text: "Плов 230 г"}); // still available while the write is pending
assert.equal(tasks.length, 1);
totals(0, 0);
resume();
await Promise.all(tasks);
holdInsert = undefined;
totals(1, 1);
await Promise.all([voice(ONE), voice(ONE), voice(ONE), voice(ONE), voice(ONE)]);
totals(1, 6);

primary = " ";
assert.deepEqual(await (await voice(TWO)).json(), {text: ""});
primary = new Error("fixture unavailable");
assert.equal((await voice(TWO)).status, 503);
totals(1, 6);
primary = new Error("3036 daily free allocation");
r = await voice(TWO);
assert.deepEqual(await r.json(), {text: "Айран 250 мл"});
gemini = "";
assert.deepEqual(await (await voice(TWO)).json(), {text: ""});
totals(2, 7);

broken = true;
primary = "Без потери расшифровки";
assert.deepEqual(await (await voice(TWO)).json(), {text: primary});
totals(2, 7);
const text = await stats(ADMIN);
assert.match(text, reportShape);
assert.doesNotMatch(text, /Голосовой ввод|Успешных расшифровок/);
assert.doesNotMatch(text, /Плов|Айран|801[1-5]/);
// цифры приложения приходят по закрытой связи; без связи, при сбое или странном ответе бот отвечает как раньше
const from = [], line = (f) => { env.APP = {fetch: async (u, o) => { from.push([u, o?.method]); return f(); }}; };
line(() => Response.json({people: 5, fresh: 1, regular: 1, plus: 0}));
const full = await stats(ADMIN);
assert.match(full, /\n\nПриложение для iPhone\nВсего пользователей: 5\nНовых сегодня: 1\nПостоянных: 1\nNomi Plus: 0$/);
console.log(full);
assert.deepEqual(from, [["https://api-nomi.edennee.uz/internal/telegram/stats", undefined]]);
assert.equal((await stats(FREE)).includes("iPhone"), false); assert.equal(from.length, 1);
for (const f of [() => new Response("x", {status: 404}), () => new Response("нет"), () => Response.json({}), () => Response.json(null), () => { throw new Error("нет связи"); }]) { line(f); assert.match(await stats(ADMIN), reportShape); }
delete env.APP;
const entries = sq.prepare("SELECT person,n FROM voice_adoption").all();
assert.ok(entries.every(x => /^[a-f0-9]{64}$/.test(x.person)));
assert.deepEqual(entries.map(x => x.n).sort(), [1, 6]);
const options = await worker.fetch(new Request("https://test.invalid/voice/transcribe", {method:"OPTIONS"}), env);
assert.equal(options.headers.get("X-Nomi-Voice-Protocol"), "3");
assert.equal(options.headers.get("X-Nomi-Voice-Stats-Revision"), "2");
console.log("Admin stats omit voice, both engines, unique people, no owner/admin/empty/failed, non-blocking write, private keys only: ISSUES none");
