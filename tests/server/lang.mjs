import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const DB = { prepare(sql) { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); }, async all() { return { results: st.all(...args) }; } }; return o; } };
const sent = []; let prompts = [];
globalThis.fetch = async (u, o = {}) => { const b = JSON.parse(o.body || "{}"); 
  if (u.includes("generativelanguage")) { prompts.push(b.contents[0].parts[0].text.match(/Названия пиши ([^,]*)/)[1]); return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"items":[]}' }] } }] })); }
  sent.push([u.split("/").pop(), b]); if (u.includes("createInvoiceLink")) return new Response('{"ok":true,"result":"x"}'); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, GEMINI_KEY: "g", FREE_LIMIT: "5", DAILY_LIMIT: "50", PREMIUM_STARS: "100", OWNER_IDS: "", APP_URL: "https://a/" };
const mkInit = (id, lc) => { const user = JSON.stringify({ id, first_name: "U", language_code: lc }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const call = (path, id, lc, body) => w.fetch(new Request("https://x" + path, { method: "POST", headers: { "X-Init-Data": mkInit(id, lc) }, body: JSON.stringify(body) }), env);
const bot = (upd) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify(upd) }), env);
for (const [id, lc] of [[1, "ru"], [2, "en"], [3, "kk"], [4, "uz"], [5, "de"]]) {
  await bot({ message: { from: { id, first_name: "Ali", language_code: lc }, chat: { id, type: "private" }, text: "/start" } });
  await call("/recognize", id, lc, { image: "AAAA" });
  await call("/invoice", id, lc, {});
  await bot({ message: { from: { id, language_code: lc }, successful_payment: { currency: "XTR", total_amount: 100, subscription_expiration_date: Math.floor(Date.now() / 1000) + 30 * 86400, is_first_recurring: true } } });
}
// пользователь выбрал узбекский в приложении при русском Telegram
await call("/sync", 6, "ru", { tz: 300, lang: "uz", day: "2026-11-23", logged: false, streak: 4 });
await bot({ message: { from: { id: 6, language_code: "ru" }, chat: { id: 6 }, text: "/stop" } });
for (const s of sent) console.log(s[0], JSON.stringify(s[1].caption || s[1].text || s[1].description || "").slice(0, 70), s[1].prices ? s[1].prices[0].label : "", s[1].reply_markup ? s[1].reply_markup.inline_keyboard[0][0].text : "");
console.log("prompts:", prompts);
await w.fetch(new Request("https://x/setup"), env);
const cmds = sent.filter((x) => x[0] === "setMyCommands").map((x) => (x[1].language_code || "default") + ":" + x[1].commands[1].description);
console.log(cmds);
// напоминания
const mod = fs.readFileSync("wk.mjs", "utf8");
