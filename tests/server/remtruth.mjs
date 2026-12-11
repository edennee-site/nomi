// Глобальная проверка уведомлений (28.11): настоящий cron, 13 типов людей × N, 10 недель. Про каждое сообщение проверяем, что оно ПРАВДА
// (цифры и условия совпадают с тем, что человек реально записал к этой минуте) и считаем пользу: сколько сообщений «преждевременных»
// (человек и так записал это позже в тот же день), сколько дней подряд одно и то же, сколько в день.
// Запуск: node remtruth.mjs [людей на тип] [дней] [зерно] [v]
import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const PER = +(process.argv[2] || 6), ND = +(process.argv[3] || 70); let seed = +(process.argv[4] || 1); const V = process.argv[5] === "v";
const R = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, pick = (a) => a[Math.floor(R() * a.length)], rnd = (a, b) => a + R() * (b - a);
const RealDate = Date; let NOW = RealDate.UTC(2026, 5, 1, 0, 0); // понедельник
class FD extends RealDate { constructor(...a) { if (!a.length) super(NOW); else super(...a); } static now() { return NOW; } }
globalThis.Date = FD;
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
try { sq.exec("ALTER TABLE users ADD COLUMN created INTEGER"); } catch (e) {}
const DB = { prepare(sql) { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; }, async batch(l) { sq.exec("BEGIN"); try { for (const s of l) await s.run(); sq.exec("COMMIT"); } catch (e) { sq.exec("ROLLBACK"); throw e; } } };
const msgs = [];
globalThis.fetch = async (u, o = {}) => { const b = JSON.parse(o.body || "{}"); if (/sendMessage|sendPhoto/.test(String(u))) msgs.push({ uid: b.chat_id, t: NOW, text: b.text || b.caption }); return new Response('{"ok":true,"result":{}}'); };
const env = { BOT_TOKEN: "t", DB, APP_URL: "https://a/" };
// тип: приёмы [приём, час, доля нормы], f = множитель калорий, skip = доля пропущенных дней
const TYPES = {
  three:   { m: [["breakfast", 8, .27], ["lunch", 13, .35], ["dinner", 19, .38]] },
  two:     { m: [["lunch", 13, .42], ["dinner", 20, .58]] },
  late:    { m: [["breakfast", 10, .25], ["lunch", 15, .35], ["dinner", 21, .4]], lateMin: 30 }, // ужин в 21:30+
  night:   { m: [["breakfast", 22, .27], ["lunch", 22, .35], ["dinner", 22, .38]] },               // всё записывает разом в 22:xx
  forget:  { m: [["breakfast", 8, .27], ["lunch", 13, .35], ["dinner", 19, .38]], forget: .3 },    // обед иногда записывает только вечером
  nodinner:{ m: [["breakfast", 8, .27], ["lunch", 13, .35], ["dinner", 19, .38]], drop: .35 },     // ужин иногда не записывает вовсе
  under:   { m: [["breakfast", 9, .27], ["lunch", 14, .35], ["dinner", 19, .38]], f: [.62, .8] },
  over:    { m: [["breakfast", 9, .27], ["lunch", 14, .35], ["dinner", 19, .38]], f: [1.15, 1.45] },
  lowprot: { m: [["breakfast", 9, .27], ["lunch", 14, .35], ["dinner", 19, .38]], pf: [.45, .7] },
  sporadic:{ m: [["breakfast", 9, .3], ["lunch", 14, .35], ["dinner", 20, .35]], skip: .5 },
  weekdays:{ m: [["breakfast", 8, .27], ["lunch", 13, .35], ["dinner", 19, .38]], wk: 1 },          // по выходным не записывает
  dropout: { m: [["breakfast", 8, .27], ["lunch", 13, .35], ["dinner", 19, .38]], stop: 1 },
  noob:    { m: [] },
};
const U = [];
for (const kind of Object.keys(TYPES)) for (let i = 0; i < PER; i++) {
  const T = TYPES[kind], goal = ["gain", "lose", "keep"][i % 3];
  U.push({ uid: 1000 + U.length, tz: pick([300, 300, 180, 0, -300, 540]), kind, T, goal, lang: "ru", sex: pick(["m", "f"]), plan: goal !== "keep" && i % 2 === 0, nk: 1700 + Math.floor(R() * 1300), np: 90 + Math.floor(R() * 70),
    days: {}, w: {}, opens: [], stopDay: T.stop ? 20 + Math.floor(R() * 25) : 9999, today: [] });
}
const loc = (u, t = NOW) => { const d = new RealDate(t + u.tz * 60000); return { day: d.toISOString().slice(0, 10), h: d.getUTCHours(), m: d.getUTCMinutes(), dow: d.getUTCDay() }; };
const addD = (day, n) => new RealDate(RealDate.parse(day) + n * 864e5).toISOString().slice(0, 10);
const tot = (u, day, t = Infinity) => { const L = (u.days[day] || []).filter((e) => e.t <= t); return { k: L.reduce((a, e) => a + e.k, 0), p: L.reduce((a, e) => a + e.p, 0), n: L.length, meals: new Set(L.map((e) => e.meal)).size }; };
const med = (a) => { a = a.slice().sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
// как в приложении
function h17(u, today) {
  const K = [], P = [];
  for (let i = 1; i <= 14; i++) { const k = addD(today, -i), L = u.days[k]; if (!L || !L.length) continue; const t = tot(u, k); if (t.meals < 2) continue;
    let ek = 0, ep = 0; L.forEach((e) => { if (e.h < 17) { ek += e.k; ep += e.p; } }); K.push(ek / u.nk); if (t.p >= u.np * .8) P.push(ep / u.np); }
  if (K.length < 3) return null; const r2 = (x) => Math.round(Math.min(1, Math.max(0, x)) * 100) / 100;
  return { k: r2(med(K)), p: P.length >= 3 ? r2(med(P)) : null, n: K.length };
}
function remindHour(u) {
  const hs = Object.keys(u.days).sort().slice(-14).map((k) => Math.max(...u.days[k].map((e) => e.h + e.min / 60))).filter((h) => h >= 12).sort((a, b) => a - b);
  if (hs.length < 5) return 21; const md = hs[Math.floor(hs.length / 2)]; return Math.min(md >= 22 ? 23 : 22, Math.max(19, Math.round(md + 1)));
}
function streakOf(u, today, t = Infinity) { let n = 0, d = tot(u, today, t).n ? today : addD(today, -1); while (u.days[d] && u.days[d].length) { n++; d = addD(d, -1); } return n; }
function summary(u) {
  const L = loc(u), today = L.day, t = tot(u, today), ks = Object.keys(u.days).filter((k) => u.days[k].length).sort(), last = ks[ks.length - 1] || null;
  const dw = (new RealDate(today + "T00:00:00Z").getUTCDay() + 6) % 7, cmon = addD(today, -dw), pmon7 = addD(cmon, -7); let wc = 0, wp = 0; for (let i = 0; i <= dw; i++) if (u.days[addD(cmon, i)] && (u.days[addD(cmon, i)].length ?? 1)) wc++; for (let i = 0; i < 7; i++) if (u.days[addD(pmon7, i)] && (u.days[addD(pmon7, i)].length ?? 1)) wp++;
  const wks = Object.keys(u.w).sort();
  return { tz: u.tz, day: today, logged: t.n > 0, k: t.k, p: t.p, nk: u.nk, np: u.np, streak: streakOf(u, today), goal: u.goal, plan: u.plan ? { type: u.goal } : null, lastWeigh: wks[wks.length - 1] || null,
    wkc: { w: cmon, days: wc, avgK: 2000, avgP: 100, inNorm: 2, t: [] }, wkp: { w: pmon7, days: wp, avgK: 2000, avgP: 100, inNorm: 2, t: [] }, last, name: "u", rh: remindHour(u), h17: h17(u, today), sex: u.sex, lang: u.lang, nEnt: ks.length, pat: { g: u.goal, n: 0, o: 0, u: 0 } };
}
const open = (u) => { u.opens.push(NOW); sq.prepare("UPDATE users SET summary = ?, updated = ? WHERE uid = ?").run(JSON.stringify(summary(u)), NOW, u.uid); };
const T0 = NOW;
for (const u of U) sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted,sent,created) VALUES (?,?,?,?,?,0,'',?)").run(u.uid, "u", u.tz, JSON.stringify({ lang: u.lang }), 0, T0);
for (const u of U) { NOW = T0 + 60000; sq.prepare("UPDATE users SET summary = ?, updated = ? WHERE uid = ?").run(JSON.stringify(u.kind === "noob" ? { tz: u.tz, day: loc(u).day, logged: false, k: 0, p: 0, nk: u.nk, np: u.np, goal: u.goal, lang: "ru", last: null } : { lang: "ru" }), NOW, u.uid); }
for (let hour = 0; hour < ND * 24; hour++) {
  const H0 = T0 + hour * 3600e3, ev = [];
  for (const u of U) {
    const L = loc(u, H0), dn = Math.floor((H0 + u.tz * 60000 - T0) / 864e5), T = u.T;
    if (!T.m.length || dn >= u.stopDay) continue;
    if (L.h === 0) { // план на день
      u.today = [];
      const skip = (T.skip && R() < T.skip) || (T.wk && (L.dow === 0 || L.dow === 6));
      if (!skip) { const f = T.f ? rnd(...T.f) : rnd(.93, 1.07), pf = T.pf ? rnd(...T.pf) : rnd(.85, 1.1);
        for (const [meal, h, sh] of T.m) { let hh = h, mm = Math.floor(rnd(T.lateMin || 5, 55));
          if (T.forget && meal === "lunch" && R() < T.forget) hh = 21; if (T.drop && meal === "dinner" && R() < T.drop) continue;
          u.today.push({ meal, h: hh, min: mm, k: Math.round(u.nk * sh * f * rnd(.9, 1.1)), p: Math.round(u.np * sh * pf * rnd(.85, 1.15)) }); } }
    }
    for (const e of u.today) if (e.h === L.h) ev.push([e.min, u, e]);
    if (L.h === 9 && L.dow === 1 && u.plan && R() < .5) ev.push([10, u, "weigh"]);
  }
  ev.sort((a, b) => a[0] - b[0]); let ei = 0;
  for (let slot = 0; slot < 30; slot++) {
    while (ei < ev.length && ev[ei][0] <= slot * 2) { const [m, u, e] = ev[ei++]; NOW = H0 + m * 60000; const L = loc(u);
      if (e === "weigh") u.w[L.day] = 70; else (u.days[L.day] = u.days[L.day] || []).push(Object.assign({ t: NOW }, e)); open(u); }
    NOW = H0 + slot * 120000; env._slot = slot; let P; await w.scheduled({}, env, { waitUntil: (p) => (P = p) }); await P;
  }
}
// ---------- проверка правды
const I = [], num = (s) => +String(s).replace(/[^\d]/g, ""), by = {}; msgs.forEach((m) => (by[m.uid] = by[m.uid] || []).push(m));
const KN = [["⚙", "setup"], ["🍳", "first"], ["🍽", "first2"], ["⏰", "half"], ["📉", "plat"], ["🔥", "streak"], ["🌱", "miss"], ["📝", "forgot"], ["💪", "gain"], ["🏆", "week7"], ["🤍", "over"], ["👋", "back3"], ["😢", "back7"], ["⚖", "weigh"], ["🎉", "week"], ["🤩", "wrap"], ["✅", "dayok"]];
const kindOf = (t) => { for (const [e, k] of KN) if (t.startsWith(e)) return k; if (t.startsWith("🥩")) return /пока/.test(t) ? "halfP" : "prot"; if (t.startsWith("📊")) return /За сегодня/.test(t) ? (/выше нормы/.test(t) ? "dayhi" : "daylo") : "pat"; return "?"; };
const stat = {}; const S = (kind) => (stat[kind] = stat[kind] || { people: 0, days: 0, n: 0, kinds: {}, pre: {}, two: 0, run: 0, runK: "" });
const FOOD = ["half", "halfP", "forgot", "gain", "prot", "daylo", "streak", "dayok", "dayhi"];
for (const u of U) {
  const ms = by[u.uid] || [], st = S(u.kind); st.people++; st.days += ND; st.n += ms.length; const perDay = {}; let prevK = "", prevD = "", run = 0;
  for (const m of ms) {
    const L = loc(u, m.t), K = kindOf(m.text), t = tot(u, L.day, m.t), all = tot(u, L.day), bad = (why) => I.push(`${u.kind}/${u.goal} ${L.day} ${L.h}:00 [${K}] ${why} :: ${m.text.replace(/\n/g, " / ")}`);
    st.kinds[K] = (st.kinds[K] || 0) + 1; if (K !== "week") perDay[L.day] = (perDay[L.day] || 0) + 1;
    if (K === "?") bad("неизвестный вид");
    const y = tot(u, addD(L.day, -1)), nums = (m.text.match(/\d[\d ]*/g) || []).map(num);
    if (K === "half") { if (L.h !== 17) bad("не в 17"); if (u.goal === "lose") bad("на похудении"); if (!t.n) bad("сегодня нет записей"); if (nums[0] !== Math.round(t.k / u.nk * 100)) bad(`процент ${Math.round(t.k / u.nk * 100)}`); if (t.k >= u.nk * .5) bad("уже больше половины"); }
    if (K === "halfP" || K === "prot") { const pv = ms.filter((x) => x.t < m.t && /^🥩/u.test(x.text)).pop(); if (pv && m.t - pv.t < 2.7 * 864e5) bad("белок чаще раза в 3 дня"); }
    if (K === "halfP") { if (L.h !== 17) bad("не в 17"); if (nums[0] !== t.p || nums[1] !== u.np) bad(`белок ${t.p}/${u.np}`); if (t.p >= u.np * .4) bad("белка уже 40%+"); }
    if (K === "forgot") { if (nums[0] !== t.k || nums[1] !== u.nk) bad(`ккал ${t.k}/${u.nk}`); if (t.k >= u.nk * .5 || !t.n) bad("условие"); }
    if (K === "gain") { if (u.goal !== "gain") bad("не набор"); if (nums[0] !== u.nk - t.k) bad(`остаток ${u.nk - t.k}`); if (t.k >= u.nk * .8) bad("уже 80%+"); }
    if (K === "prot") { if (nums[0] !== Math.round(u.np - t.p)) bad(`остаток белка ${u.np - t.p}`); if (t.p >= u.np * .8) bad("белка уже 80%+"); }
    if (K === "dayok" || K === "daylo" || K === "dayhi") { if (nums[0] !== t.k || nums[1] !== u.nk) bad(`ккал ${t.k}/${u.nk}`); const d = t.k - u.nk;
      if (K === "dayok" && Math.abs(d) > u.nk * .1) bad("не в норме"); if (K === "daylo" && !(d < -u.nk * .1 || (d > u.nk * .1 && u.goal === "gain" && /для набора/.test(m.text)))) bad("не ниже нормы"); if (K === "dayhi" && !(d > u.nk * .1)) bad("не выше нормы");
      if (K === "dayok" && /Так держать/.test(m.text) && t.p < u.np * .9) bad("похвала при нехватке белка"); if (/для набора/.test(m.text) && u.goal !== "gain") bad("«для набора» не на наборе"); }
    if (K === "streak") { if (t.n) bad("сегодня уже есть записи"); if (!y.n) bad("вчера не было записей"); const sn = streakOf(u, L.day, m.t); if (/Серия из/.test(m.text) && nums[0] !== sn) bad(`серия ${sn}`); }
    if (K === "miss") { if (t.n || y.n || !tot(u, addD(L.day, -2)).n) bad("условие пропуска"); }
    if (K === "back3" || K === "back7") { const n = K === "back3" ? 3 : 7; for (let i = 0; i < n; i++) if (tot(u, addD(L.day, -i), i ? Infinity : m.t).n) bad(`запись ${i} дн назад`); if (!tot(u, addD(L.day, -n)).n) bad("последняя запись не в тот день"); }
    if (K === "weigh") { if (!(L.dow === 1 && L.h === 9) || !u.plan) bad("условие"); const lw = Object.keys(u.w).filter((k) => k < L.day || (k === L.day && false)).sort().pop(); if (lw && (RealDate.parse(L.day) - RealDate.parse(lw)) / 864e5 < 7) bad("вес был недавно"); }
    if (K === "week7") { if (streakOf(u, L.day, m.t) !== 7 || !t.n) bad("серия не 7"); }
    if (K === "week" && !(L.dow === 1 && L.h === 10)) bad("не пн 10:00");
    if (K === "first2" && Object.keys(u.days).some((k) => k < L.day || (k === L.day && t.n))) bad("уже есть записи");
    if (K === "first2" && (L.h < 9 || L.h > 21)) bad("ночью");
    if (K === "first" && Object.keys(u.days).some((k) => k < L.day || (k === L.day && t.n))) bad("уже есть записи");
    if (/undefined|NaN|null|Infinity/.test(m.text)) bad("мусор");
    // польза: «преждевременное» — после сообщения человек сам в этот же день записал ещё (для итога дня — калорий стало заметно больше)
    if (FOOD.includes(K)) { st.pre[K] = st.pre[K] || [0, 0]; st.pre[K][1]++; if (all.k > t.k * 1.05 + 30) st.pre[K][0]++; }
    // одно и то же много дней подряд (итог дня «в норме» не считаем: он и задуман ежедневным)
    if (K !== "dayok" && K !== "week") { if (K === prevK && addD(prevD, 1) === L.day) run++; else run = 1; if (run > st.run) { st.run = run; st.runK = K; } prevK = K; prevD = L.day; }
  }
  for (const [d, n] of Object.entries(perDay)) { if (n > 2) I.push(`${u.kind} ${d}: ${n} сообщений за день`); if (n === 2) st.two++; }
  // тот, кто исправно пишет, должен получать итог дня почти каждый будний день
}
console.log(`людей ${U.length}, дней ${ND}, сообщений ${msgs.length}`);
for (const [k, s] of Object.entries(stat)) {
  const pre = Object.entries(s.pre).filter(([, v]) => v[1] >= 5).map(([q, v]) => `${q} ${Math.round(v[0] / v[1] * 100)}% из ${v[1]}`).join(", ");
  console.log(`\n${k}: ${(s.n / s.people / (ND / 7)).toFixed(1)} в неделю на человека; дней с двумя ${Math.round(s.two / s.days * 100)}%; подряд одно и то же: ${s.run} дн (${s.runK})`);
  console.log("  виды:", Object.entries(s.kinds).sort((a, b) => b[1] - a[1]).map(([q, n]) => `${q} ${(n / s.people / (ND / 7)).toFixed(1)}`).join(" | "));
  if (pre) console.log("  преждевременных:", pre);
}
if (V) { const seen = {}; for (const m of msgs) { const K = kindOf(m.text); if ((seen[K] = (seen[K] || 0) + 1) <= 2) console.log(`[${K}]`, m.text.replace(/\n/g, " / ")); } }
console.log("\nISSUES", I.length ? I.length + "\n" + [...new Set(I.map((x) => x.replace(/\d{4}-\d\d-\d\d/g, "D").replace(/\d+/g, "N")))].slice(0, 30).join("\n") + "\nпримеры:\n" + I.slice(0, 12).join("\n") : "none");
