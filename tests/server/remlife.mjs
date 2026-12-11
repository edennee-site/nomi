// Напоминания за полгода у 150 человек: настоящий cron (все 30 запусков в час), подставное время, разные часовые пояса и привычки.
// Проверяет: не больше 2 сообщений в день (кроме итогов недели), не чаще раза в час, подсказки про еду не сразу после захода в приложение,
// разовые не повторяются, ушедшим через 2 недели тишина, взвешивание только по понедельникам, тексты без мусора.
// Запуск: node remlife.mjs [людей] [дней] [зерно]
import w from "./wk.mjs";
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs";
const NU = +(process.argv[2] || 150), ND = +(process.argv[3] || 182); let seed = +(process.argv[4] || 1);
const R = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, pick = (a) => a[Math.floor(R() * a.length)];
const RealDate = Date; let NOW = RealDate.UTC(2026, 5, 1, 0, 0);
class FD extends RealDate { constructor(...a) { if (!a.length) super(NOW); else super(...a); } static now() { return NOW; } }
globalThis.Date = FD;
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
try { sq.exec("ALTER TABLE users ADD COLUMN created INTEGER"); } catch (e) {}
const DB = { prepare(sql) { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; }, async batch(l) { sq.exec("BEGIN"); try { for (const s of l) await s.run(); sq.exec("COMMIT"); } catch (e) { sq.exec("ROLLBACK"); throw e; } } };
const msgs = []; let tgCalls = 0;
globalThis.fetch = async (u, o = {}) => { const b = JSON.parse(o.body || "{}"); if (/sendMessage|sendPhoto/.test(String(u))) { tgCalls++; msgs.push({ uid: b.chat_id, t: NOW, text: b.text || b.caption, btn: JSON.stringify(b.reply_markup || "") }); } return new Response('{"ok":true,"result":{}}'); };
const env = { BOT_TOKEN: "t", DB, APP_URL: "https://a/" };
const TZ = [300, 300, 300, 180, 0, -300, 330, 345, 540, -600, 840, -720, 60, 120];
const KINDS = ["daily", "daily", "daily", "sporadic", "sporadic", "dropout", "returner", "lazyopen", "noob", "nosetup"];
const U = [];
for (let i = 0; i < NU; i++) {
  const uid = 1000 + i, tz = pick(TZ), kind = pick(KINDS), goal = pick(["gain", "lose", "keep"]), lang = pick(["ru", "ru", "en", "kk", "uz"]);
  const u = { uid, tz, kind, goal, lang, sex: pick(["m", "f"]), plan: goal !== "keep" && R() < .6, nk: 1800 + Math.floor(R() * 1200), np: 80 + Math.floor(R() * 80),
    days: {}, w: {}, startDay: Math.floor(R() * 60), stopDay: kind === "dropout" ? 20 + Math.floor(R() * 100) : 9999, pause: kind === "returner" ? [40 + Math.floor(R() * 40), 10 + Math.floor(R() * 20)] : null, meals: pick([[8, 13, 19], [10, 15, 21], [12, 20], [7, 12, 17, 22]]), opens: [] };
  U.push(u);
}
const loc = (u, t = NOW) => { const d = new RealDate(t + u.tz * 60000); return { day: d.toISOString().slice(0, 10), h: d.getUTCHours(), m: d.getUTCMinutes(), dow: d.getUTCDay() }; };
const addD = (day, n) => new RealDate(RealDate.parse(day) + n * 864e5).toISOString().slice(0, 10);
// как приложение (normPat): последние 7 дней без сегодня, выше 110% нормы / ниже (похудение 80%, набор 90%, иначе 85%)
function patOf(u, day) {
  const lowT = u.goal === "lose" ? 0.8 : u.goal === "gain" ? 0.9 : 0.85; let n = 0, o = 0, un = 0, o7 = 0, u7 = 0, st = 0, sn = 0;
  for (let i = 1; i <= 14; i++) { const x = u.days[addD(day, -i)]; if (!x) continue; n++; st += x.k; sn += u.nk; if (x.k > u.nk * 1.1) { o++; if (i <= 7) o7++; } else if (x.k < u.nk * lowT) { un++; if (i <= 7) u7++; } }
  const r = sn ? st / sn : 1; if (!(n >= 6 && o >= 5 && o7 >= 2 && r > 1.05)) o = 0; if (!(n >= 6 && un >= 5 && u7 >= 2 && r < (u.goal === "lose" ? 0.87 : 0.93))) un = 0;
  return { g: u.goal, n, o, u: un };
}
function summary(u) {
  const L = loc(u), today = L.day, logged = !!u.days[today];
  const ks = Object.keys(u.days).sort(); const last = ks.length ? ks[ks.length - 1] : null;
  let streak = 0, d = logged ? today : addD(today, -1); while (u.days[d]) { streak++; d = addD(d, -1); }
  const dw = (new RealDate(today + "T00:00:00Z").getUTCDay() + 6) % 7, cmon = addD(today, -dw), pmon7 = addD(cmon, -7); let wc = 0, wp = 0; for (let i = 0; i <= dw; i++) if (u.days[addD(cmon, i)] && (u.days[addD(cmon, i)].length ?? 1)) wc++; for (let i = 0; i < 7; i++) if (u.days[addD(pmon7, i)] && (u.days[addD(pmon7, i)].length ?? 1)) wp++;
  const mon = today.slice(0, 7), pm = new RealDate(RealDate.UTC(+today.slice(0, 4), +today.slice(5, 7) - 2, 1)).toISOString().slice(0, 7);
  const cnt = (m) => ks.filter((k) => k.startsWith(m)).length;
  const wks = Object.keys(u.w).sort();
  if (u.kind === "nosetup") return { lang: u.lang, tz: u.tz };
  const t = u.days[today] || { k: 0, p: 0 };
  const pat = patOf(u, today);
  return { pat, tz: u.tz, day: today, logged, k: t.k, p: t.p, nk: u.nk, np: u.np, streak, best: streak, goal: u.goal, plan: u.plan ? { type: u.goal } : null, lastWeigh: wks.length ? wks[wks.length - 1] : null,
    wkc: { w: cmon, days: wc, avgK: 2000, avgP: 100, inNorm: 2, t: [] }, wkp: { w: pmon7, days: wp, avgK: 2000, avgP: 100, inNorm: 2, t: [] }, last, name: "u", rh: 21, nb: u.nk, mon: { k: mon, n: cnt(mon) }, pmon: { k: pm, n: cnt(pm) }, sex: u.sex, plat: u.goal === "lose" && R() < .02 ? 1 : 0, lang: u.lang, nEnt: ks.length };
}
const open = (u) => { u.opens.push(NOW); sq.prepare("UPDATE users SET summary = ?, updated = ? WHERE uid = ?").run(JSON.stringify(summary(u)), NOW, u.uid); };
const T0 = NOW;
for (const u of U) sq.prepare("INSERT INTO users (uid,name,tz,summary,updated,muted,sent,created) VALUES (?,?,?,?,?,0,'',?)").run(u.uid, "u", u.tz, JSON.stringify({ lang: u.lang }), 0, T0 + u.startDay * 864e5);
const t0 = RealDate.now();
for (let hour = 0; hour < ND * 24; hour++) {
  const H0 = T0 + hour * 3600e3; const ev = [];
  for (const u of U) {
    const L = loc(u, H0), dn = Math.floor(hour / 24);
    if (dn < u.startDay) continue;
    if (dn === u.startDay && L.h === 12) { ev.push([Math.floor(R() * 60), u, "join"]); continue; }
    if (dn >= u.stopDay) continue;
    if (u.pause && dn >= u.pause[0] && dn < u.pause[0] + u.pause[1]) continue;
    if (u.kind === "noob" || u.kind === "nosetup") continue;
    const p = u.kind === "daily" ? .92 : u.kind === "lazyopen" ? .7 : .5;
    if (u.meals.includes(L.h) && R() < p) ev.push([Math.floor(R() * 60), u, "meal"]);
    else if (L.h === 9 && L.dow === 1 && R() < .4) ev.push([Math.floor(R() * 60), u, "weigh"]);
    else if (R() < .01) ev.push([Math.floor(R() * 60), u, "look"]);
  }
  ev.sort((a, b) => a[0] - b[0]); let ei = 0;
  for (let slot = 0; slot < 30; slot++) {
    while (ei < ev.length && ev[ei][0] < slot * 2) {
      const [m, u, what] = ev[ei++]; NOW = H0 + m * 60000; const L = loc(u);
      if (what === "meal") { const d = (u.days[L.day] = u.days[L.day] || { k: 0, p: 0 }); const share = u.kind === "lazyopen" ? .2 : 1 / u.meals.length; d.k += Math.round(u.nk * share * (.6 + R() * .9)); d.p += Math.round(u.np * share * (.4 + R())); }
      if (what === "weigh") u.w[L.day] = 70;
      open(u);
    }
    NOW = H0 + slot * 120000;
    env._slot = slot; let P; await w.scheduled({}, env, { waitUntil: (p) => (P = p) }); await P;
  }
}
delete env._slot;
// ---- проверки
const I = []; const by = {}; msgs.forEach((m) => (by[m.uid] = by[m.uid] || []).push(m));
const kindOf = (t) => t.replace(/^\p{Extended_Pictographic}️? /u, "");
let total = 0, weekly = 0, patN = 0; const perKind = {};
for (const u of U) {
  const ms = by[u.uid] || []; total += ms.length; perKind[u.kind] = (perKind[u.kind] || 0) + ms.length;
  const perDay = {}, perHour = {};
  for (const m of ms) {
    const L = loc(u, m.t), isWeek = /Итоги прошлой недели|Last week’s summary|Өткен аптаның қорытындысы|O‘tgan hafta yakuni/.test(m.text);
    if (isWeek && !(L.dow === 1 && L.h === 10)) I.push(`итоги недели не в понедельник 10:00 ${u.uid}`);
    if (isWeek) weekly++;
    if (!isWeek) perDay[L.day] = (perDay[L.day] || 0) + 1;
    const hk = L.day + ":" + L.h; perHour[hk] = (perHour[hk] || 0) + 1;
    if (/undefined|NaN|null|\[object|Infinity/.test(m.text)) I.push(`мусор в тексте ${u.uid}: ${m.text.slice(0, 80)}`);
    if (isWeek) { const lo = u.opens.filter((t) => t <= m.t).pop() || 0; if (!lo || m.t - lo > 3 * 864e5) I.push(`итоги недели без свежей сводки ${u.uid}`); continue; }
    if (m.text.split("\n").length > 4) I.push(`длинное ${u.uid}: ${m.text.slice(0, 60)}`);
    if (!/^\p{Extended_Pictographic}/u.test(m.text)) I.push(`без смайлика ${u.uid}: ${m.text.slice(0, 50)}`);
    const lastOpen = u.opens.filter((t) => t < m.t).pop() || 0; // заход в ту же минуту после рассылки не считается
    if (lastOpen && m.t - lastOpen > 14 * 864e5 + 3600e3) I.push(`ушедшему через ${Math.round((m.t - lastOpen) / 864e5)} дн ${u.uid}: ${kindOf(m.text).slice(0, 40)}`);
    const food = /половина дня|half the day|белка|protein|записано|logged|до нормы|больше нормы|over your norm/i.test(m.text) && !/^⚖/u.test(m.text) && !/серия|streak|A week without|Неделя без пропусков|Bir hafta|Бір апта/i.test(m.text);
    if (food && lastOpen && m.t - lastOpen < 45 * 60000) I.push(`подсказка через ${Math.round((m.t - lastOpen) / 60000)} мин после захода ${u.uid}: ${kindOf(m.text).slice(0, 40)}`);
    if (/^⚖/u.test(m.text) && !(L.dow === 1 && L.h === 9)) I.push(`взвешивание не в понедельник 9:00 ${u.uid} ${L.dow} ${L.h}`);
    if (u.kind === "nosetup" && !/настройка|setup|баптау|sozlash/i.test(m.text)) I.push(`без настройки получил не то ${u.uid}: ${m.text.slice(0, 50)}`);
  }
  Object.entries(perDay).forEach(([d, n]) => { if (n > 2) I.push(`${n} сообщений за день ${u.uid} ${d}`); });
  // про норму за неделю: не чаще раза в 7 дней; «это нормально» на похудении только при разовом переборе
  const pm = ms.filter((m) => /^📊/u.test(m.text) && !/^📊 (За сегодня|Today so far|Бүгін|Bugun)/u.test(m.text)); // 2.1.292: итог дня тоже с 📊 pm.forEach((m, i) => { if (i && m.t - pm[i - 1].t < 6.9 * 864e5) I.push(`про норму чаще раза в неделю ${u.uid}`); const P = patOf(u, loc(u, m.t).day); if (!(P.n >= 6 && (P.o >= 5 || P.u >= 5))) I.push(`про норму без причины ${u.uid} ${JSON.stringify(P)}`); });
  ms.filter((m) => /^🤍/u.test(m.text)).forEach((m) => { const P = patOf(u, loc(u, m.t).day); if (P.o >= 2) I.push(`«нормально» при частом переборе ${u.uid} ${JSON.stringify(P)}`); });
  patN += pm.length;
  Object.entries(perHour).forEach(([h, n]) => { if (n > 1) I.push(`${n} сообщений за час ${u.uid} ${h}`); });
  const once = ms.filter((m) => /Осталась настройка|setup|Начни с одного блюда|Start with one/i.test(m.text)).length; if (once > 2) I.push(`разовые ${once} раз ${u.uid}`);
  const after = ms.filter((m) => m.t >= T0 + u.stopDay * 864e5); const b3 = after.filter((m) => /Три дня без записей|Three days/i.test(m.text)).length, b7 = after.filter((m) => /неделя без записей|week without/i.test(m.text)).length;
  if (u.kind === "dropout" && (b3 > 1 || b7 > 1)) I.push(`ушедшему «давно не был» ${b3}/${b7} ${u.uid}`);
}
const days = ND, perUserDay = total / NU / days;
console.log(`людей ${NU}, дней ${days}, сообщений ${total} (итогов недели ${weekly}), в среднем ${perUserDay.toFixed(2)} в день на человека, ${((RealDate.now() - t0) / 1000).toFixed(0)} с`);
console.log("по типам (на человека в неделю):", Object.fromEntries(Object.entries(perKind).map(([k, v]) => [k, +(v / U.filter((u) => u.kind === k).length / (days / 7)).toFixed(2)])));
const sample = {}; msgs.forEach((m) => { const k = kindOf(m.text).slice(0, 25); sample[k] = (sample[k] || 0) + 1; });
console.log("виды:", Object.entries(sample).sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => `${v}× ${k}`).join(" | "));
const uniq = [...new Set(I.map((x) => x.replace(/\d{4,}.*/, "")))];
console.log("сообщений про норму за неделю:", patN);
console.log("ISSUES", I.length ? I.length + "\n" + I.slice(0, 25).join("\n") + "\nвиды: " + uniq.join(" / ") : "none");
