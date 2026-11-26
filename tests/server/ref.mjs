// Приглашения друзей: /start r<id>, засчитывается только новый, награды после первой записи, потолок 5, подарок + оплата, «подарок закончился»
import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import crypto from "node:crypto";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); return []; } };
let out = []; globalThis.fetch = async (u, o = {}) => { out.push({ m: String(u).split("/").pop(), b: JSON.parse(o.body || "{}") }); if (String(u).endsWith("/savePreparedInlineMessage")) return new Response(globalThis.__shareFail ? '{"ok":false,"description":"Bad Request: BOT_INLINE_DISABLED"}' : '{"ok":true,"result":{"id":"PID1"}}'); return new Response('{"ok":true}'); };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, APP_URL: "https://a/", ALERT_IDS: "1", OWNER_IDS: "1", PREMIUM_STARS: "100", DAILY_LIMIT: "50", FREE_LIMIT: "5", OPENROUTER_KEY: "k" };
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + i); else console.log("ok", n); };
const bot = (u) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify(u) }), env);
const start = (id, arg) => bot({ message: { from: { id, first_name: "U" + id, language_code: "ru" }, chat: { id, type: "private" }, text: "/start" + (arg ? " " + arg : "") } });
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U", language_code: "ru" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const post = (path, id, body = {}) => w.fetch(new Request("https://x" + path, { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env);
const sync = (id, o = {}) => post("/sync", id, { tz: 300, lang: "ru", nk: 2500, nEnt: 1, day: "2026-11-26", ...o });
const me = async (id) => (await post("/me", id)).json();
const until = (id) => (sq.prepare("SELECT until FROM premium WHERE uid=?").get(id) || {}).until || 0;
const msgs = (id) => out.filter((x) => x.m === "sendMessage" && String(x.b.chat_id) === String(id)).map((x) => x.b.text);
const D = 864e5;

// пригласивший A=100 пользуется
await start(100); await sync(100);
// друг B=200 по ссылке
out = []; await start(200, "r100");
const cap = out.find((x) => x.m === "sendPhoto"); ok("приветствие упоминает подарок", cap && /пригласил друг\. Пройди настройку/.test(cap.b.caption), JSON.stringify(cap && cap.b.caption));
ok("запись приглашения", sq.prepare("SELECT by FROM refs WHERE uid=200").get()?.by === 100);
{ const w0 = (await me(200)).ref; ok("/me: подарок ждёт (wait), ещё не получен", w0.wait > 1e12 && w0.got === 0, JSON.stringify(w0)); }
// анкета (без nk) — ещё не засчитано
out = []; await post("/sync", 200, { tz: 300, ob: 2 }); ok("шаг анкеты ничего не даёт", until(200) === 0 && until(100) === 0);
// настроил, но без еды
out = []; await sync(200, { nEnt: 0 }); ok("без еды ничего", until(200) === 0 && until(100) === 0);
// первая запись
out = []; const sr = await (await sync(200, { nEnt: 1 })).json(); ok("sync сообщает о подарке", sr.ref === 1);
ok("другу 3 дня", Math.abs(until(200) - Date.now() - 3 * D) < 5000);
ok("пригласившему 3 дня", Math.abs(until(100) - Date.now() - 3 * D) < 5000);
ok("сообщение другу", msgs(200).some((t) => /^🎁 Добро пожаловать в Nomi!\n\nДруг дарит тебе 3 дня/.test(t)));
ok("сообщение пригласившему", msgs(100).some((t) => /^🎉 Друг принял твоё приглашение!\n\nТебе в подарок 3 дня Nomi Plus, до /.test(t)));
// повторный sync — не дублирует
const u1 = until(100); out = []; await sync(200, { nEnt: 3 }); ok("второй sync не дублирует", until(100) === u1 && msgs(100).length === 0);
let m = await me(100); ok("/me: ref 1 из 5, gift, Plus", m.ref.n === 1 && m.ref.cap === 5 && m.gift === true && m.sub === false && m.premium === true, JSON.stringify(m));
m = await me(200); ok("/me друга: gift и got", m.gift === true && m.premium === true && m.limit === 50 && m.ref.got > 1e12);
ok("/me пригласившего: got 0", (await me(100)).ref.got === 0);
ok("/me друга после подарка: wait 0", (await me(200)).ref.wait === 0);

// старый пользователь C=300 не засчитывается
await start(300); await sync(300); out = []; await start(300, "r100"); await sync(300, { nEnt: 5 });
ok("существующий не засчитан", !sq.prepare("SELECT uid FROM refs WHERE uid=300").get() && until(300) === 0);
// сам себя
await start(150, "r150"); ok("сам себя нельзя", !sq.prepare("SELECT uid FROM refs WHERE uid=150").get());
// пригласивший не настроен (просто нажал старт)
await start(400); await start(401, "r400"); ok("пригласить может только настроенный", !sq.prepare("SELECT uid FROM refs WHERE uid=401").get());
// нажал старт раньше без ссылки, анкету не прошёл — засчитывается
await start(500); await start(500, "r100"); ok("нажал старт раньше, без настройки — засчитан", sq.prepare("SELECT by FROM refs WHERE uid=500").get()?.by === 100);
// второй пригласивший не перебивает первого
await start(500, "r300"); ok("первый пригласивший остаётся", sq.prepare("SELECT by FROM refs WHERE uid=500").get()?.by === 100);
// мусор в аргументе
await start(600, "rabc"); await start(601, "r1; drop table"); await start(602, "x100"); ok("мусор игнорируется", !sq.prepare("SELECT uid FROM refs WHERE uid IN (600,601,602)").get());
// у кого есть дневник на сервере — не новый
sq.exec("CREATE TABLE IF NOT EXISTS diary (uid INTEGER PRIMARY KEY, rev INTEGER NOT NULL, at INTEGER, data TEXT NOT NULL)"); sq.prepare("INSERT INTO diary VALUES (700,1,0,'{}')").run();
await start(700, "r100"); ok("с дневником на сервере — не новый", !sq.prepare("SELECT uid FROM refs WHERE uid=700").get());

// потолок 5: A приглашает ещё 6 (500 уже в очереди)
for (const id of [500, 801, 802, 803, 804, 805]) { if (id !== 500) await start(id, "r100"); await sync(id); }
m = await me(100); ok("потолок 5", m.ref.n === 5, m.ref.n);
const exp = 1 + 5 * 3; ok("пригласивший получил 15 дней", Math.abs(until(100) - Date.now() - 15 * D) < 60000, (until(100) - Date.now()) / D);
ok("шестой друг тоже получил подарок", until(805) > Date.now() + 2.9 * D);

// подарок + оплата: оплата сверху, подарочные дни не сгорают
const before = until(100) - Date.now();
const pay = (id, ch, o = {}) => bot({ message: { from: { id, language_code: "ru" }, chat: { id, type: "private" }, successful_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: ch, ...o } } });
const exp1 = Math.floor(Date.now() / 1000) + 30 * 86400;
await pay(100, "p1", { subscription_expiration_date: exp1, is_recurring: true, is_first_recurring: true });
ok("оплата + подарок = 30 + оставшиеся дни", Math.abs(until(100) - (exp1 * 1000 + before)) < 60000, (until(100) - Date.now()) / D);
m = await me(100); ok("/me: sub и gift", m.sub === true && m.gift === true);
await pay(100, "p2", { subscription_expiration_date: exp1 + 30 * 86400, is_recurring: true });
ok("продление сохраняет подарочные дни", Math.abs(until(100) - ((exp1 + 30 * 86400) * 1000 + before)) < 60000, (until(100) - Date.now()) / D);
// подарок, полученный при действующей подписке, тоже не сгорает
await start(900, "r200"); await sync(900);
const u2 = until(200); ok("подарок у друга добавился к сроку", u2 > Date.now() + 5.9 * D);

// обычная оплата без подарка: как раньше
await start(950); await sync(950); await pay(950, "q1", { subscription_expiration_date: exp1, is_recurring: true, is_first_recurring: true });
m = await me(950); ok("обычный подписчик: sub, не gift", m.sub === true && m.gift === false && Math.abs(until(950) - exp1 * 1000) < 1000);

// конец подарка
sq.prepare("UPDATE premium SET until = ? WHERE uid = 805").run(Date.now() - 1000);
sq.prepare("UPDATE premium SET until = ?, paid_until = ? WHERE uid = 950").run(Date.now() - 1000, Date.now() - 1000);
out = []; env._slot = 7; env._gift = true; await w.scheduled({}, env, { waitUntil: (p) => p }); await new Promise((r) => setTimeout(r, 50));
ok("сообщение «подарочные дни закончились»", msgs(805).some((t) => /закончились/.test(t)));
const btn = out.find((x) => String(x.b.chat_id) === "805" && /закончились/.test(x.b.text || ""));
ok("кнопка Продлить ведёт в окно Plus", btn && btn.b.reply_markup.inline_keyboard[0][0].web_app.url.endsWith("?plus=1"));
ok("кончилась оплата — не «подарочные»", msgs(950).length === 0);
out = []; await w.scheduled({}, env, { waitUntil: (p) => p }); await new Promise((r) => setTimeout(r, 50));
ok("второй раз не шлём", msgs(805).length === 0);
ok("владельцу (1) не шлём", msgs(1).every((t) => !/закончились/.test(t)));

// возврат звёзд гасит всё
await bot({ message: { from: { id: 950 }, chat: { id: 950, type: "private" }, refunded_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: "q1" } } });
// /pulse
const pl = await (await w.fetch(new Request("https://x/pulse"), env)).json();
ok("/pulse: приглашения", pl.totals.invites.came >= 8 && pl.totals.invites.rewarded === 6 && pl.totals.plus_paid >= 1, JSON.stringify(pl.totals.invites) + " " + pl.totals.plus_paid);
// у кого Plus уже был — «продлён»; владельцу без даты и без дней
await start(960); await sync(960); await pay(960, "w1", { subscription_expiration_date: exp1, is_recurring: true, is_first_recurring: true });
await start(961, "r960"); out = []; await sync(961);
ok("подписчику «продлён на 3 дня»", msgs(960).some((t) => /Nomi Plus продлён на 3 дня, до /.test(t)), JSON.stringify(msgs(960)));
ok("подписчику +3 дня к оплаченному", Math.abs(until(960) - (exp1 * 1000 + 3 * D)) < 5000);
env.OWNER_IDS = "1,111"; await start(111); await sync(111); await start(970, "r111"); out = []; await sync(970);
ok("владельцу без даты", msgs(111).some((t) => /принял твоё приглашение/.test(t) && !/до \d/.test(t) && !/Plus/.test(t)), JSON.stringify(msgs(111)));
ok("владельцу дни не начисляются", until(111) === 0);
ok("владельцу засчитан 1 из 5", (await me(111)).ref.n === 1);
// /reftest: админ сбрасывает своих приглашённых за сутки
env.ADMIN_IDS = "111";
out = []; await bot({ message: { from: { id: 111, language_code: "ru" }, chat: { id: 111, type: "private" }, text: "/reftest" } });
ok("/reftest отвечает", msgs(111).some((t) => /сброшено: 1/.test(t)), JSON.stringify(msgs(111)));
ok("/reftest: друг снова новый", !sq.prepare("SELECT uid FROM refs WHERE uid=970").get() && until(970) === 0 && (await me(111)).ref.n === 0);
await start(970, "r111"); out = []; await sync(970); ok("после сброса приглашение снова засчитано", (await me(111)).ref.n === 1 && until(970) > Date.now());
out = []; await bot({ message: { from: { id: 100, language_code: "ru" }, chat: { id: 100, type: "private" }, text: "/reftest" } });
ok("/reftest не для обычных", sq.prepare("SELECT COUNT(*) AS n FROM refs WHERE by=100").get().n >= 6);
// /share: подготовленное сообщение для tg.shareMessage
out = []; let sh = await post("/share", 100, { lang: "ru" }); let sj = await sh.json();
const pm = out.find((x) => x.m === "savePreparedInlineMessage");
ok("/share отдаёт id", sh.status === 200 && sj.id === "PID1");
ok("/share: текст, пустая строка, ссылка с кодом", pm && pm.b.user_id === 100 && /^Рекомендую Nomi Fit.*в подарок\.\n\nhttps:\/\/t\.me\/nomifit_bot\?start=r100$/.test(pm.b.result.input_message_content.message_text), JSON.stringify(pm && pm.b));
ok("/share: кнопка со ссылкой", pm && pm.b.result.reply_markup.inline_keyboard[0][0].url === "https://t.me/nomifit_bot?start=r100" && pm.b.result.reply_markup.inline_keyboard[0][0].text === "Открыть Nomi Fit");
out = []; await post("/share", 100, { lang: "uz" }); ok("/share на узбекском", /tavsiya qilaman/.test(out[0].b.result.input_message_content.message_text));
globalThis.__shareFail = true; sh = await post("/share", 100, { lang: "ru" }); globalThis.__shareFail = false; ok("/share: Telegram отказал → 502", sh.status === 502);
sh = await w.fetch(new Request("https://x/share", { method: "POST", body: "{}" }), env); ok("/share без подписи → 401", sh.status === 401);
// /reftest не зависит от порядка: друг снова открыл приложение со старыми данными (сводка с nk и дневник вернулись), потом удалил данные (отметка в дневнике)
await bot({ message: { from: { id: 111, language_code: "ru" }, chat: { id: 111, type: "private" }, text: "/reftest" } });
await sync(970, { nEnt: 4 }); sq.prepare("INSERT OR REPLACE INTO diary VALUES (970,5,0,'x')").run();
ok("после сброса старые данные не дают подарок сами", until(970) === 0 && (await me(111)).ref.n === 0);
out = []; await start(970, "r111"); ok("ссылка после /reftest засчитана, хотя сервер помнил старые данные", sq.prepare("SELECT by FROM refs WHERE uid=970").get()?.by === 111 && !sq.prepare("SELECT uid FROM diary WHERE uid=970").get());
await sync(970); ok("и подарок приходит после первого блюда", until(970) > Date.now() && (await me(111)).ref.n === 1);
// обычному существующему пользователю отказ, причина в журнале
await start(300, "r100"); const sk = sq.prepare("SELECT m FROM errs WHERE m LIKE 'ref skip:%'").all().map((x) => x.m);
ok("причина отказа в журнале", sk.some((x) => /уже прошёл настройку/.test(x)), JSON.stringify(sk));
// сервер уже не помнит приглашённого: после /reftest час считается новым любой, кто пришёл по ссылке админа
sq.prepare("DELETE FROM refs WHERE uid=970").run(); sq.prepare("DELETE FROM reftest").run();
out = []; await bot({ message: { from: { id: 111, language_code: "ru" }, chat: { id: 111, type: "private" }, text: "/reftest" } });
ok("/reftest: ответ про час теста", msgs(111).some((t) => /включён на час \(сброшено: 0\)/.test(t)), JSON.stringify(msgs(111)));
await start(970, "r111"); ok("старый тестовый аккаунт по ссылке админа снова новый", sq.prepare("SELECT by FROM refs WHERE uid=970").get()?.by === 111);
await sync(970); ok("подарок после блюда", until(970) > Date.now());
await start(300, "r100"); ok("по ссылке обычного человека существующий по-прежнему не засчитан", !sq.prepare("SELECT uid FROM refs WHERE uid=300").get());
sq.prepare("UPDATE reftest SET at = ?").run(Date.now() - 2 * 36e5); sq.prepare("DELETE FROM refs WHERE uid=970").run();
await start(970, "r111"); ok("через час окно теста закрыто", !sq.prepare("SELECT uid FROM refs WHERE uid=970").get());
console.log("ISSUES", I.length ? I : "none");
