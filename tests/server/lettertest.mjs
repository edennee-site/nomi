// /lettertest: админу приходят 14 писем, не админу ничего
import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
const sent = [], prompts = [];
globalThis.fetch = async (u, o) => {
  if (u.includes("openrouter")) { prompts.push(JSON.stringify(JSON.parse(o.body).messages)); }
  if (u.includes("openrouter")) return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: JSON.stringify({ text: "Эдем, ты записывал еду 7 дней из 7, это здорово. Продолжай в том же духе!" }) } }] }));
  if (u.includes("sendMessage")) sent.push(JSON.parse(o.body));
  return new Response('{"ok":true,"result":{}}');
};
const env = { BOT_TOKEN: "t", DB, OPENROUTER_KEY: "o", ADMIN_IDS: "7", WEBHOOK_SECRET: "s", APP_URL: "https://a/" };
const up = (id) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s", "Content-Type": "application/json" }, body: JSON.stringify({ message: { chat: { id, type: "private" }, from: { id, first_name: "A" }, text: "/lettertest" } }) }), env);
const I = [];
await up(7); const a = sent.filter((m) => m.chat_id === 7);
if (a.length !== 10) I.push("админу сообщений " + a.length);
if (!a.some((m) => /7 дней из 7/.test(m.text))) I.push("нет текста письма");
if (prompts.filter((p) => p.includes("No reliable comparison")).length !== 3) I.push("первых писем не 3");
if (prompts.filter((p) => p.includes("Compared with last week") || p.includes("Last week looked the same")).length !== 6) I.push("сравнения с прошлой неделей не 6");
if (!prompts.some((p) => p.includes("Last week's note was"))) I.push("прошлое письмо не передаётся");
if (!prompts.some((p) => p.includes("passed 30 days"))) I.push("нет повода «серия 30»");
sent.length = 0; await up(9); if (sent.some((m) => /Пишу/.test(m.text))) I.push("не админу тоже пишет");
console.log(a.slice(1, 3).map((m) => m.text).join("\n---\n"));
console.log("ISSUES", I.length ? I.join("; ") : "none");
