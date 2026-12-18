// Nomi Plus: проверка счёта, оплата, повтор того же платежа, продление, возврат, сбой базы при оплате
import w from "../../server/worker.js";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync(new URL("../../server/schema.sql", import.meta.url), "utf8"));
let broken = false;
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const chk = () => { if (broken && /premium/.test(sql)) throw new Error("D1 down"); }; const o = { bind(...x) { a = x; return o; }, async first() { chk(); return st.get(...a) ?? null; }, async run() { chk(); st.run(...a); return {}; }, async all() { chk(); return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); return []; } };
let out = []; globalThis.fetch = async (u, o = {}) => { out.push({ m: String(u).split("/").pop(), b: JSON.parse(o.body || "{}") }); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, APP_URL: "https://a/", ALERT_IDS: "1", PREMIUM_STARS: "100", DAILY_LIMIT: "50" };
const send = (u) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify(u) }), env);
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + i); else console.log("ok", n); };
const pre = (o) => send({ pre_checkout_query: { id: "q", from: { id: 7, language_code: "ru" }, currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", ...o } });
const ans = () => out.find((x) => x.m === "answerPreCheckoutQuery").b;
out = []; await pre({}); ok("верный счёт → ok", ans().ok === true);
out = []; await pre({ total_amount: 50 }); ok("старая цена → отказ с текстом", ans().ok === false && /устарел/.test(ans().error_message));
out = []; await pre({ currency: "USD" }); ok("не звёзды → отказ", ans().ok === false);
out = []; await pre({ invoice_payload: "x" }); ok("чужой payload → отказ", ans().ok === false);
const until = () => (sq.prepare("SELECT until FROM premium WHERE uid=7").get() || {}).until || 0;
const pay = (ch, o = {}) => send({ message: { from: { id: 7, language_code: "ru" }, chat: { id: 7, type: "private" }, successful_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: ch, ...o } } });
const exp1 = Math.floor(Date.now() / 1000) + 30 * 86400;
out = []; await pay("c1", { subscription_expiration_date: exp1, is_recurring: true, is_first_recurring: true });
ok("оплата → Plus на 30 дней", Math.abs(until() - exp1 * 1000) < 1000); ok("сообщение «Добро пожаловать в Nomi Plus»", out.some((x) => /Добро пожаловать в Nomi Plus/.test(x.b.text || "")));
out = []; await pay("c1", { subscription_expiration_date: exp1 + 9999, is_recurring: true, is_first_recurring: true });
ok("тот же платёж второй раз → ничего", Math.abs(until() - exp1 * 1000) < 1000 && out.length === 0);
const exp2 = exp1 + 30 * 86400;
out = [];
await Promise.all(Array.from({ length: 8 }, () => pay("parallel_c2", { subscription_expiration_date: exp2, is_recurring: true })));
const parallelBuyer = out.filter((x) => x.m === "sendMessage" && String(x.b.chat_id) === "7");
const parallelOwner = out.filter((x) => x.m === "sendMessage" && String(x.b.chat_id) === "1");
ok("одинаковый одновременный платёж → по одному уведомлению", parallelBuyer.length === 1 && parallelOwner.length === 1, [parallelBuyer.length, parallelOwner.length]);

out = []; await pay("c2", { subscription_expiration_date: exp2, is_recurring: true }); ok("продление", Math.abs(until() - exp2 * 1000) < 1000 && out.some((x) => /продлён/.test(x.b.text || "")));
out = []; await pay("c3", { subscription_expiration_date: exp1 }); ok("срок не укорачивается", Math.abs(until() - exp2 * 1000) < 1000);
out = []; await send({ message: { from: { id: 7 }, chat: { id: 7, type: "private" }, refunded_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: "c1" } } });
ok("возврат старого платежа → Plus остаётся", until() > Date.now() + 864e5 && out.length === 0);
out = []; await send({ message: { from: { id: 7 }, chat: { id: 7, type: "private" }, refunded_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: "c3" } } });
ok("возврат последнего → Plus выключен", until() <= Date.now() && out.some((x) => /возвращены/.test(x.b.text || "")));
// /me видит выключенный Plus
out = []; await pay("c9", { invoice_payload: "hack", currency: "XTR" }); ok("оплата с чужим payload не даёт Plus", until() <= Date.now());
out = []; broken = true; let r = await pay("c4", { subscription_expiration_date: exp1 }); broken = false;
ok("сбой записи не подтверждает активацию", !out.some((x) => /✅ Plus активирован/.test(x.b?.text || "")));
ok("база упала при оплате → 500, Telegram повторит", r.status === 500, r.status);
r = await pay("c4", { subscription_expiration_date: exp1 }); ok("повтор после сбоя записал Plus", r.status === 200 && until() > Date.now());
broken = true; r = await send({ message: { from: { id: 8 }, chat: { id: 8, type: "private" }, text: "привет" } }); broken = false; ok("обычный сбой → 200", r.status === 200);
console.log("ISSUES", I.length ? I : "none");
// владельцу приходит сообщение о покупке и продлении
{
  out = []; await send({ message: { from: { id: 11, first_name: "Аня", language_code: "ru" }, chat: { id: 11, type: "private" }, successful_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: "n1", is_recurring: true, is_first_recurring: true, subscription_expiration_date: Math.floor(Date.now() / 1000) + 30 * 86400 } } });
  const o = out.filter((x) => x.m === "sendMessage" && String(x.b.chat_id) === "1");
  ok("владельцу «Новая покупка»", o.length === 1 && /Новая покупка.*оплата прошла/.test(o[0].b.text) && /\n✅ Plus активирован/.test(o[0].b.text) && /Аня/.test(o[0].b.text) && /Сейчас с Plus: \d/.test(o[0].b.text), JSON.stringify(o));
  out = []; await send({ message: { from: { id: 11, first_name: "Аня", language_code: "ru" }, chat: { id: 11, type: "private" }, successful_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: "n2", is_recurring: true, subscription_expiration_date: Math.floor(Date.now() / 1000) + 60 * 86400 } } });
  const o2 = out.filter((x) => x.m === "sendMessage" && String(x.b.chat_id) === "1");
  ok("владельцу «Продление»", o2.length === 1 && /Продление.*оплата прошла/.test(o2[0].b.text) && /\n✅ Plus продлён/.test(o2[0].b.text));
  out = []; await send({ message: { from: { id: 11, first_name: "Аня" }, chat: { id: 11, type: "private" }, successful_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: "n2" } } });
  ok("повтор того же платежа → владельцу ничего", !out.some((x) => String(x.b.chat_id) === "1"));
  console.log("ISSUES2", I.length ? I : "none");
}

if (I.length) process.exitCode = 1;
