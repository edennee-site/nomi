// часто выше / ниже нормы (2.1.274): сообщение бота по сводке pat из приложения; «это нормально» только при разовом переборе
import { _pick as pick } from "./wk.mjs";
const iss = [], L = (day, h, dow) => ({ day, h, dow });
const chk = (name, got, want, not) => { if (typeof got === "string" && /^(✅|📊)? ?(Сегодня в норме|Калории сегодня в норме|За сегодня)/u.test(got)) got = null; /* 2.1.292: итог дня проверяется в daysum.mjs */ const ok = (want === null ? got === null : want.test(got || "")) && !(not && not.test(got || "")); if (!ok) iss.push(`${name}: ${JSON.stringify(got)}`); else console.log("ok", name, "→", JSON.stringify(got).slice(0, 90)); };
const d = "2026-11-25", base = (o) => Object.assign({ lang: "ru", day: d, last: d, logged: true, k: 1500, p: 120, nk: 2000, np: 130, streak: 3 }, o);
const E = L(d, 21, 3);
chk("похудение, перебор 4 дня", pick(base({ goal: "lose", pat: { g: "lose", n: 12, o: 6, u: 0 } }), E), /📊 Калории выше цели 6 дней за 2 недели\.\nНе урезай еду резко/);
chk("поддержание, недобор 3 дня", pick(base({ goal: "keep", pat: { g: "keep", n: 10, o: 0, u: 5 } }), E), /5 дней ниже нормы\.\nТак вес начнёт снижаться/);
chk("набор, недобор 5 дней", pick(base({ goal: "gain", pat: { g: "gain", n: 12, o: 0, u: 5 } }), E), /5 дней ниже нормы\.\nБез запаса калорий набор не идёт/);
chk("похудение, недобор: «сильно»", pick(base({ goal: "lose", pat: { g: "lose", n: 12, o: 0, u: 7 } }), E), /По дневнику калории заметно ниже цели/);
chk("ручная норма", pick(base({ goal: "keep", pat: { g: "man", n: 12, o: 5, u: 0 } }), E), /своей нормы/);
chk("4 дня — ещё нормально, без сообщения", pick(base({ goal: "keep", pat: { g: "keep", n: 12, o: 4, u: 0 }, k: 1900 }), E), null);
chk("мало дней с записями", pick(base({ goal: "keep", pat: { g: "keep", n: 5, o: 5, u: 0 }, k: 1900 }), E), null);
chk("уже писали 3 дня назад", pick(base({ goal: "keep", pat: { g: "keep", n: 12, o: 6, u: 0 }, k: 1900, _pt: "2026-11-22" }), E), null);
chk("писали 7 дней назад — можно снова", pick(base({ goal: "keep", pat: { g: "keep", n: 12, o: 6, u: 0 }, k: 1900, _pt: "2026-11-18" }), E), /выше нормы/);
chk("был в приложении — молчим", pick(base({ goal: "keep", pat: { g: "keep", n: 12, o: 6, u: 0 }, k: 1900 }), E, undefined, undefined, { updated: Date.now() }), null);
chk("сводка вчерашняя — молчим", pick(base({ goal: "keep", day: "2026-11-24", last: "2026-11-24", pat: { g: "keep", n: 12, o: 6, u: 0 }, k: 1900 }), E), /🔥/, /📊/);
chk("днём не пишем", pick(base({ goal: "keep", pat: { g: "keep", n: 12, o: 6, u: 0 }, k: 1900 }), L(d, 15, 3)), null);
// «это нормально» на похудении
chk("разовый перебор → нормально", pick(base({ goal: "lose", k: 2800, pat: { g: "lose", n: 12, o: 1, u: 0 } }), E), /🤍 Сегодня вышло больше нормы/);
chk("перебор не разовый (2) → без «нормально»", pick(base({ goal: "lose", k: 2800, pat: { g: "lose", n: 12, o: 2, u: 0 } }), E), null, /нормально/);
chk("скачки калорий → без «нормально»", pick(base({ goal: "lose", k: 2800, pat: { g: "lose", n: 12, o: 0, u: 0, sw: 1 } }), E), null, /нормально/);
chk("перебор частый (4) → про неделю", pick(base({ goal: "lose", k: 2800, pat: { g: "lose", n: 12, o: 6, u: 0 } }), E), /Калории выше цели 6 дней за 2 недели\.\nНе урезай еду резко/, /нормально/);
chk("старое приложение без pat → как раньше", pick(base({ goal: "lose", k: 2800 }), E), /🤍/);
for (const l of ["en", "kk", "uz"]) {
  chk(l + " over", pick(base({ lang: l, goal: "lose", pat: { g: "lose", n: 12, o: 6, u: 0 } }), E), /📊 .*6/);
  chk(l + " under gain", pick(base({ lang: l, goal: "gain", pat: { g: "gain", n: 12, o: 0, u: 5 } }), E), /📊 .*5/);
}
chk("мусор в pat", pick(base({ goal: "keep", k: 1900, pat: { g: "zzz", n: "x", o: null } }), E), null, /undefined|NaN/);
chk("мусор g", pick(base({ goal: "keep", k: 1900, pat: { g: "zzz", n: 12, o: 5, u: 0 } }), E), /Так вес начнёт понемногу расти/);
console.log("ISSUES", iss.length ? iss : "none");
