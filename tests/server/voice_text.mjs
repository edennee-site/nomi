import crypto from "node:crypto";
import assert from "node:assert/strict";
import worker from "../../server/worker.js";

const items = { items: [] };
const A = 7522707503;
const key = "local-voice-fixture";
const prompts = [];
globalThis.fetch = async (url, init) => {
  assert.match(String(url), /generativelanguage/);
  const payload = JSON.parse(init.body);
  prompts.push(payload.contents[0].parts[0].text);
  return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(items) }] } }] });
};
const DB = { prepare(sql) {
  let uid; const statement = { bind(id) { uid=id; return statement; }, async first() {
    if (sql.startsWith("SELECT until, paid_until FROM premium") && uid===321) return {until:Date.now()+86400000,paid_until:Date.now()+86400000};
    if (sql.startsWith("INSERT INTO usage")) return { n: 1 };
    return null;
  }, async run() { return {}; } };
  return statement;
} };
function header(id) {
  const p = new URLSearchParams({ auth_date: String(Date.now()/1000|0), user: JSON.stringify({ id, first_name: "fixture" }) });
  const check = [...p.entries()].sort().map(([k, v]) => k + "=" + v).join("\n");
  const sec = crypto.createHmac("sha256", "WebAppData").update(key).digest();
  p.set("hash", crypto.createHmac("sha256", sec).update(check).digest("hex"));
  return p.toString();
}
const env = { BOT_TOKEN: key, GEMINI_KEY: "fake", OWNER_IDS: String(A), DB };
function request(text, id) {
  return worker.fetch(new Request("https://fixture.invalid/recognize", {
    method:"POST", headers: id ? { "X-Init-Data": header(id) } : {}, body:JSON.stringify({ text, lang:"ru" }),
  }), env);
}
const end="последнее: яблоко 190 г";
const phrase="Овсянка 180 г. ".repeat(95)+end;
assert.equal((await request(phrase)).status,401);
assert.equal((await request(phrase,A)).status,200);
assert.ok(prompts.at(-1).includes(end));
assert.equal((await request(phrase,321)).status,200);
assert.ok(prompts.at(-1).includes(end));
assert.equal((await request(phrase,130085913)).status,400);
assert.equal((await request("Кофе 150 мл",130085913)).status,200);
assert.ok(prompts.at(-1).includes("Кофе 150 мл"));
const n=prompts.length;
const r=await request("а".repeat(3001),A);
assert.equal(r.status,400);
assert.equal((await r.json()).error,"text_too_long");
assert.equal(prompts.length,n);
console.log("Owner and active Plus: complete long text; Free: 500 chars, no silent truncation; oversized rejected before model; ISSUES none");
