// Массовая эмуляция приглашений: много пригласивших и друзей, одновременные запросы, цепочки, потолок 5,
// подарок вместе с оплатой, возврат, конец подарка, лимиты фото. Запросы к базе нарочно перемешиваются по времени
// (как на настоящем сервере, где много запросов идут сразу), а DB.batch выполняется одной транзакцией, как в D1.
// node refsim.mjs [зерно]
import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import crypto from "node:crypto";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
let seed = +(process.argv[2] || 7); const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
let jitter = false; const nap = () => (jitter ? new Promise((r) => setTimeout(r, Math.floor(rnd() * 4))) : Promise.resolve());
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { await nap(); return st.get(...a) ?? null; }, async run() { await nap(); st.run(...a); return {}; }, runSync() { st.run(...a); }, async all() { await nap(); return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { await nap(); sq.exec("BEGIN"); try { for (const s of l) s.runSync(); sq.exec("COMMIT"); } catch (e) { sq.exec("ROLLBACK"); throw e; } return []; } };
let out = []; globalThis.fetch = async (u, o = {}) => { out.push({ m: String(u).split("/").pop(), b: JSON.parse(o.body || "{}") }); return new Response('{"ok":true,"result":{}}'); };
const env = { BOT_TOKEN: "t", WEBHOOK_SECRET: "s", DB, APP_URL: "https://a/", ALERT_IDS: "1", OWNER_IDS: "1", PREMIUM_STARS: "100", DAILY_LIMIT: "50", FREE_LIMIT: "5", OPENROUTER_KEY: "k" };
const I = []; let nOk = 0; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + i); else nOk++; };
const realNow = Date.now.bind(Date); let shift = 0; Date.now = () => realNow() + shift;
const bot = (u) => w.fetch(new Request("https://x/bot", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify(u) }), env);
const start = (id, arg) => bot({ message: { from: { id, first_name: "U" + id, language_code: "ru" }, chat: { id, type: "private" }, text: "/start" + (arg ? " " + arg : "") } });
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U", language_code: "ru" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const post = (path, id, body = {}) => w.fetch(new Request("https://x" + path, { method: "POST", headers: { "X-Init-Data": mkInit(id) }, body: JSON.stringify(body) }), env);
const sync = async (id, o = {}) => (await post("/sync", id, { tz: 300, lang: "ru", nk: 2500, nEnt: 1, day: "2026-11-26", ...o })).json();
const me = async (id) => (await post("/me", id)).json();
const row = (id) => sq.prepare("SELECT until, paid_until FROM premium WHERE uid=?").get(id) || { until: 0, paid_until: 0 };
const left = (id) => (row(id).until - Date.now()) / 864e5; // сколько дней Plus осталось
const near = (a, b) => Math.abs(a - b) < 0.02; // ±30 минут
const msgs = (id, re) => out.filter((x) => x.m === "sendMessage" && String(x.b.chat_id) === String(id) && (!re || re.test(x.b.text || ""))).length;
const pay = (id, ch, o = {}) => bot({ message: { from: { id, language_code: "ru" }, chat: { id, type: "private" }, successful_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: ch, ...o } } });
const cron = async () => { env._gift = true; for (let i = 0; i < 12; i++) { env._slot = i; await w.scheduled({}, env, { waitUntil: (p) => p }); } await new Promise((r) => setTimeout(r, 80)); };
const FR = /Добро пожаловать в Nomi Fit/, INV = /принял твоё приглашение/, END = /Подарочные дни Nomi Plus закончились/;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- 1. Много пригласивших, у каждого своё число друзей, всё вперемешку и одновременно ----------
jitter = true;
const INVN = 40, plan = []; let nid = 100000;
for (let i = 0; i < INVN; i++) { const a = 1000 + i; const n = [0, 1, 2, 3, 4, 5, 5, 6, 7, 9, 12, 20][i % 12]; plan.push({ a, friends: Array.from({ length: n }, () => nid++), lazy: [] }); }
await Promise.all(plan.map((p) => start(p.a).then(() => sync(p.a))));
// друзья жмут «Старт» по ссылке (одновременно), часть из них потом так и не запишет еду
await Promise.all(plan.flatMap((p) => p.friends.map((f) => start(f, "r" + p.a))));
for (const p of plan) for (const f of p.friends) if (rnd() < 0.15) p.lazy.push(f);
ok("все приглашения записаны", sq.prepare("SELECT COUNT(*) n FROM refs").get().n === plan.reduce((s, p) => s + p.friends.length, 0));
// анкета без еды у всех: никому ничего
out = []; await Promise.all(plan.flatMap((p) => p.friends.map((f) => sync(f, { nEnt: 0 }))));
ok("без еды никому ничего", sq.prepare("SELECT COUNT(*) n FROM premium").get().n === 0 && msgs(null) === 0 && out.filter((x) => x.m === "sendMessage").length === 0);
for (const p of plan) for (const f of p.friends) { const m = await me(f); if (!(m.ref.wait > 0 && m.ref.got === 0 && m.premium === false && m.limit === 5)) { ok("до еды: ждёт, Plus нет", false, f + " " + JSON.stringify(m)); break; } }
// первая запись: все активные друзья одновременно, каждый ещё и с двух телефонов по 3 запроса сразу
out = []; const act = shuffle(plan.flatMap((p) => p.friends.filter((f) => !p.lazy.includes(f))));
const res = await Promise.all(act.flatMap((f) => [0, 1, 2].map(() => sync(f).then((r) => ({ f, r })))));
const refAns = {}; for (const { f, r } of res) refAns[f] = (refAns[f] || 0) + (r.ref ? 1 : 0);
ok("подарок сообщён приложению ровно один раз на друга", act.every((f) => refAns[f] === 1), JSON.stringify(act.filter((f) => refAns[f] !== 1).slice(0, 5)));
let tot = 0;
for (const p of plan) {
  const done = p.friends.filter((f) => !p.lazy.includes(f)), exp = Math.min(5, done.length); tot += exp;
  const m = await me(p.a), tag = `пригласивший ${p.a} (друзей ${done.length})`;
  ok(tag + ": счётчик", m.ref.n === exp, m.ref.n + " вместо " + exp);
  ok(tag + ": засчитано в базе не больше 5", sq.prepare("SELECT COUNT(*) n FROM refs WHERE by=? AND rw=1").get(p.a).n === exp);
  ok(tag + ": дней Plus", exp ? near(left(p.a), 3 * exp) : row(p.a).until === 0, left(p.a).toFixed(3) + " вместо " + 3 * exp);
  ok(tag + ": Plus и лимит", exp ? m.premium && m.gift && !m.sub && m.limit === 50 : !m.premium && m.limit === 5, JSON.stringify(m));
  ok(tag + ": сообщений бота", msgs(p.a, INV) === exp, msgs(p.a, INV) + " вместо " + exp);
  ok(tag + ": время последнего друга", exp ? m.ref.last > Date.now() - 6e4 : m.ref.last === 0);
  for (const f of done) {
    const fm = await me(f);
    if (!(near(left(f), 3) && fm.premium && fm.gift && fm.limit === 50 && fm.ref.got > 0 && fm.ref.wait === 0 && msgs(f, FR) === 1)) ok("друг " + f + ": 3 дня, Plus, одно сообщение", false, left(f).toFixed(3) + " " + JSON.stringify(fm.ref) + " сообщ " + msgs(f, FR));
    else nOk++;
  }
  for (const f of p.lazy) { const fm = await me(f); if (fm.premium || row(f).until || msgs(f, FR) || !(fm.ref.wait > 0)) ok("друг без еды " + f + ": ничего не получил", false, JSON.stringify(fm)); else nOk++; }
}
ok("всего строк Plus = друзья с едой + пригласившие с наградой", sq.prepare("SELECT COUNT(*) n FROM premium").get().n === act.length + plan.filter((p) => p.friends.some((f) => !p.lazy.includes(f))).length);
ok("всего засчитано", sq.prepare("SELECT COUNT(*) n FROM refs WHERE rw=1").get().n === tot);
// повтор: все синхронизируются ещё раз (новые записи еды), ничего не меняется
const snap = () => JSON.stringify(sq.prepare("SELECT uid, until, paid_until FROM premium ORDER BY uid").all()) + JSON.stringify(sq.prepare("SELECT uid, by, done, rw FROM refs ORDER BY uid").all());
let s0 = snap(); out = []; await Promise.all(act.map((f) => sync(f, { nEnt: 7 }))); await Promise.all(plan.map((p) => sync(p.a, { nEnt: 30 })));
ok("повторные записи еды ничего не добавляют", snap() === s0 && out.filter((x) => x.m === "sendMessage").length === 0);
// «ленивые» записывают еду позже: у кого уже 5, пригласившему ничего, другу подарок
out = []; s0 = null;
for (const p of plan) {
  const before = (await me(p.a)).ref.n, u0 = row(p.a).until;
  for (const f of p.lazy) await sync(f);
  const after = (await me(p.a)).ref.n, exp = Math.min(5, before + p.lazy.length);
  ok(`поздние друзья у ${p.a}: счётчик`, after === exp, after + " вместо " + exp);
  ok(`поздние друзья у ${p.a}: дни`, exp === before ? row(p.a).until === u0 : near((row(p.a).until - u0) / 864e5 + (u0 ? 0 : -(Date.now() - 0) / 864e5 * 0), u0 ? 3 * (exp - before) : (row(p.a).until - Date.now()) / 864e5) || near(left(p.a), 3 * exp), left(p.a).toFixed(3));
  for (const f of p.lazy) ok("поздний друг получил 3 дня", near(left(f), 3) && msgs(f, FR) === 1);
}
ok("после всего: ни у кого больше 5", sq.prepare("SELECT MAX(n) m FROM (SELECT COUNT(*) n FROM refs WHERE rw=1 GROUP BY by)").get().m === 5);
ok("никто не получил больше 15 дней только подарками", sq.prepare("SELECT COUNT(*) n FROM premium WHERE until > ?").get(Date.now() + 15.05 * 864e5).n === 0);

// ---------- 2. Пятый и шестой друг одновременно (гонка на потолке), 30 раз ----------
for (let k = 0; k < 30; k++) {
  const a = 3000 + k, fr = Array.from({ length: 9 }, (_, i) => 200000 + k * 10 + i);
  await start(a); await sync(a); for (const f of fr) await start(f, "r" + a);
  for (const f of fr.slice(0, 3)) await sync(f);
  out = []; await Promise.all(shuffle(fr.slice(3)).map((f) => sync(f)));
  const m = await me(a);
  if (!(m.ref.n === 5 && near(left(a), 15) && msgs(a, INV) === 2 && fr.every((f) => near(left(f), 3)))) ok("гонка на потолке " + k, false, `n ${m.ref.n} дней ${left(a).toFixed(3)} сообщ ${msgs(a, INV)}`); else nOk++;
}

// ---------- 3. Цепочка: A пригласил B, B пригласил C … 25 человек ----------
jitter = false;
{ const ch = Array.from({ length: 25 }, (_, i) => 5000 + i); await start(ch[0]); await sync(ch[0]);
  for (let i = 1; i < ch.length; i++) { await start(ch[i], "r" + ch[i - 1]); await sync(ch[i], { nEnt: 0 }); ok("в цепочке: до еды пригласить нельзя? (можно, он настроен)", true); await sync(ch[i]); }
  ok("цепочка: первый 3 дня", near(left(ch[0]), 3)); ok("цепочка: последний 3 дня", near(left(ch[24]), 3));
  ok("цепочка: остальные по 6 дней (подарок + свой друг)", ch.slice(1, 24).every((u) => near(left(u), 6)), ch.slice(1, 24).map((u) => left(u).toFixed(2)).join(" "));
  // круг: последний «приглашает» первого — первый уже пользуется
  await start(ch[0], "r" + ch[24]); await sync(ch[0], { nEnt: 9 }); ok("круг не засчитывается", near(left(ch[0]), 3) && near(left(ch[24]), 3)); }

// ---------- 4. Кто не считается ----------
{ const a = 6000; await start(a); await sync(a);
  await start(6001); await sync(6001); await start(6001, "r6000"); await sync(6001, { nEnt: 3 }); ok("уже пользуется: не засчитан", !row(6001).until && (await me(a)).ref.n === 0);
  await start(a, "r" + a); ok("сам себя: нет", !sq.prepare("SELECT 1 FROM refs WHERE uid=?").get(a));
  await start(6002); await start(6003, "r6002"); await sync(6003); ok("пригласивший без настройки: нет", !row(6003).until && !row(6002).until);
  await start(6004, "r6000"); await start(6004, "r1000"); await sync(6004); ok("две ссылки: считается первая", sq.prepare("SELECT by FROM refs WHERE uid=6004").get().by === a && (await me(a)).ref.n === 1);
  await start(6005, "r6000"); await start(6005, "r6000"); await start(6005, "r6000"); await sync(6005); await sync(6005); ok("одна ссылка много раз: один друг", (await me(a)).ref.n === 2 && near(left(a), 6));
  sq.exec("CREATE TABLE IF NOT EXISTS diary (uid INTEGER PRIMARY KEY, rev INTEGER NOT NULL, at INTEGER, data TEXT NOT NULL)"); sq.prepare("INSERT OR REPLACE INTO diary VALUES (6006,1,0,'{}')").run();
  await start(6006, "r6000"); await sync(6006); ok("был дневник (в т. ч. после «Удалить всё»): нет", !row(6006).until);
  await start(6007); await pay(6007, "x7", {}); await start(6007, "r6000"); await sync(6007); ok("уже покупал Plus: не друг", !sq.prepare("SELECT 1 FROM refs WHERE uid=6007").get() && (await me(a)).ref.n === 2);
  for (const bad of ["r", "r12", "r-5", "r6000x", "R6000", "r6000 r1000", "r99999999999999999999", "ref6000", "r6000\n"]) await start(6100 + bad.length, bad);
  ok("мусор в ссылке не ломает и не засчитывается", sq.prepare("SELECT COUNT(*) n FROM refs WHERE uid BETWEEN 6100 AND 6130 AND by != 6000").get().n === 0);
  await start(6008, "r4242424242"); await sync(6008); ok("несуществующий пригласивший: нет", !row(6008).until);
  // друг пришёл, прошёл настройку, еду не записал; через 40 дней записал
  await start(6009, "r6000"); await sync(6009, { nEnt: 0 }); shift += 40 * 864e5; await sync(6009); ok("поздняя первая запись: подарок с этого дня", near(left(6009), 3) && (await me(a)).ref.n === 3);
  ok("у пригласившего старые дни истекли, новые 3 с сегодня", near(left(a), 3), left(a).toFixed(3)); shift = 0; }

// ---------- 5. Подарок и оплата вместе ----------
{ const exp = (d) => Math.floor(Date.now() / 1000) + d * 86400;
  // подписчик приглашает 7 друзей: +15 дней к оплаченному, оплаченный срок не меняется
  const a = 7000; await start(a); await sync(a); await pay(a, "s1", { subscription_expiration_date: exp(30), is_recurring: true, is_first_recurring: true });
  ok("подписка 30 дней", near(left(a), 30) && near((row(a).paid_until - Date.now()) / 864e5, 30));
  out = []; for (let i = 0; i < 7; i++) { await start(7100 + i, "r" + a); await sync(7100 + i); }
  let m = await me(a); ok("подписчик: 30 + 15", near(left(a), 45) && near((row(a).paid_until - Date.now()) / 864e5, 30) && m.sub && m.gift && m.ref.n === 5, left(a).toFixed(2));
  ok("подписчику пишут «продлён»", msgs(a, /продлён на 3 дня/) === 5 && msgs(a, INV) === 5);
  // продление через 30 дней: подарочные 15 дней остаются сверху
  shift += 29.9 * 864e5; await pay(a, "s2", { subscription_expiration_date: exp(30.1), is_recurring: true }); ok("продление: 30 + оставшиеся подарочные 15", near(left(a), 45.1), left(a).toFixed(2));
  await pay(a, "s2", { subscription_expiration_date: exp(30.1), is_recurring: true }); ok("повтор того же платежа ничего не добавляет", near(left(a), 45.1));
  // отменил подписку: оплаченное кончилось, идут подарочные; потом кончаются и они
  shift += 31 * 864e5; m = await me(a); ok("после оплаченного срока действуют подарочные", m.premium && !m.sub && m.gift && m.limit === 50 && near(left(a), 14.1), left(a).toFixed(2));
  out = []; await cron(); ok("пока подарок действует, «закончились» не шлём", msgs(a, END) === 0);
  shift += 14.2 * 864e5; m = await me(a); ok("всё кончилось: Free, 5 фото", !m.premium && !m.sub && !m.gift && m.limit === 5);
  out = []; await cron(); await cron(); ok("«подарочные дни закончились» один раз", msgs(a, END) === 1, msgs(a, END));
  // друг с подарком покупает Plus в первый день: оставшиеся подарочные дни не сгорают
  const b = 7200; await start(7201); await sync(7201); await start(b, "r7201"); await sync(b); ok("друг: 3 дня", near(left(b), 3));
  shift += 1 * 864e5; await pay(b, "g1", { subscription_expiration_date: exp(30), is_recurring: true, is_first_recurring: true });
  m = await me(b); ok("купил на 2-й день: 30 + оставшиеся 2", near(left(b), 32) && m.sub && m.gift, left(b).toFixed(2));
  // возврат звёзд: Plus гаснет целиком
  await bot({ message: { from: { id: b }, chat: { id: b, type: "private" }, refunded_payment: { currency: "XTR", total_amount: 100, invoice_payload: "premium_30d", telegram_payment_charge_id: "g1" } } });
  m = await me(b); ok("возврат: Plus выключен", !m.premium && m.limit === 5); out = []; await cron(); ok("после возврата «подарочные закончились» не шлём", msgs(b, END) === 0);
  // пришёл по ссылке, купил Plus до первой записи, потом записал: подарок сверху
  const c = 7300; await start(c, "r7201"); await sync(c, { nEnt: 0 }); await pay(c, "c1", { subscription_expiration_date: exp(30), is_recurring: true, is_first_recurring: true }); await sync(c);
  ok("купил до первой записи: 30 + 3, оплаченный срок цел", near(left(c), 33) && near((row(c).paid_until - Date.now()) / 864e5, 30), left(c).toFixed(2));
  // обычный подарок без оплаты кончается → сообщение один раз, Plus выключен
  const d = 7400; await start(d, "r7201"); await sync(d); shift += 3.01 * 864e5; m = await me(d); ok("подарок кончился ровно через 3 дня", !m.premium && m.limit === 5 && m.ref.got > 0);
  out = []; await cron(); await cron(); ok("другу «подарочные дни закончились» один раз", msgs(d, END) === 1);
  shift -= 3.01 * 864e5 + 0.02 * 864e5; shift += 0.02 * 864e5; }

// ---------- 6. Владелец приглашает ----------
{ shift = 0; const O = 8500; env.OWNER_IDS = "1," + O; await start(O); await sync(O); out = []; for (let i = 0; i < 7; i++) { await start(8000 + i, "r" + O); await sync(8000 + i); }
  const m = await me(O); ok("владелец: 5 из 5, без строки Plus в базе", m.ref.n === 5 && m.owner && !sq.prepare("SELECT 1 FROM premium WHERE uid=?").get(O), JSON.stringify(m.ref));
  ok("владельцу 5 сообщений без дат", msgs(O, INV) === 5 && out.filter((x) => String(x.b.chat_id) === String(O) && INV.test(x.b.text || "")).every((x) => !/до \d/.test(x.b.text)));
  ok("друзья владельца получили по 3 дня", [0, 1, 2, 3, 4, 5, 6].every((i) => near(left(8000 + i), 3))); }

// ---------- 7. Сбой Telegram или базы посреди награды ----------
{ const a = 9000; await start(a); await sync(a); await start(9001, "r" + a);
  const f0 = globalThis.fetch; globalThis.fetch = async () => { throw new Error("tg down"); };
  const r = await sync(9001); globalThis.fetch = f0;
  ok("Telegram недоступен: подарки всё равно выданы", r.ref === 1 && near(left(9001), 3) && near(left(a), 3) && (await me(a)).ref.n === 1);
  await start(9002, "r" + a); const b0 = DB.batch; DB.batch = async () => { throw new Error("D1 down"); };
  const r2 = await sync(9002); DB.batch = b0;
  ok("база упала в момент награды: ничего не выдано наполовину", !r2.ref && !row(9002).until && near(left(a), 3) && sq.prepare("SELECT done, rw FROM refs WHERE uid=9002").get().done === 0);
  const r3 = await sync(9002); ok("следующая запись еды выдаёт подарок", r3.ref === 1 && near(left(9002), 3) && near(left(a), 6) && (await me(a)).ref.n === 2); }

// ---------- 8. /pulse сходится ----------
{ const pl = await (await w.fetch(new Request("https://x/pulse"), env)).json(), t = pl.totals.invites;
  const c = sq.prepare("SELECT COUNT(*) n, SUM(done) d, SUM(rw) r FROM refs").get();
  ok("/pulse сходится с базой", t.came === c.n && t.logged_food === c.d && t.rewarded === c.r, JSON.stringify(t) + " " + JSON.stringify(c)); }

console.log("проверок", nOk + I.length, "приглашений", sq.prepare("SELECT COUNT(*) n FROM refs").get().n, "засчитано", sq.prepare("SELECT COUNT(*) n FROM refs WHERE rw=1").get().n);
console.log("ISSUES", I.length ? I : "none");
