// итоги недели (пн 10:00 за прошлую неделю) и «Пора взвеситься» не уходят тем, кто давно не открывал приложение (сводка устарела)
import { _pick as pick } from "./wk.mjs";
const iss = [], L = (day, h, dow) => ({ day, h, dow });
const chk = (name, got, want) => { const ok = want instanceof RegExp ? want.test(got || "") : got === want; if (!ok) iss.push(`${name}: ${JSON.stringify(got)}`); else console.log("ok", name); };
const mon = "2026-11-30", pw = "2026-11-23", wk = { w: pw, days: 5, avgK: 2400, avgP: 120, inNorm: 4, t: [] };
chk("итоги: сводка сегодня (wkp)", pick({ lang: "ru", day: mon, last: mon, wkp: wk }, L(mon, 10, 1)), /Итоги прошлой недели/);
chk("итоги: сводка вчера в воскресенье (wkc)", pick({ lang: "ru", day: "2026-11-29", last: "2026-11-29", wkc: wk }, L(mon, 10, 1)), /Итоги прошлой недели/);
chk("итоги: сводка в субботу (wkc)", pick({ lang: "ru", day: "2026-11-28", last: "2026-11-28", wkc: wk }, L(mon, 10, 1)), /Итоги прошлой недели/);
chk("итоги: сводка 3 дня назад → нет", pick({ lang: "ru", day: "2026-11-27", last: "2026-11-27", wkc: wk }, L(mon, 10, 1)), null);
chk("итоги: сводка 3 недели назад → нет", pick({ lang: "ru", day: "2026-11-08", last: "2026-11-08", wkc: wk }, L(mon, 10, 1)), null);
chk("итоги: неделя не та → нет", pick({ lang: "ru", day: mon, last: mon, wkp: { ...wk, w: "2026-11-16" } }, L(mon, 10, 1)), null);
chk("итоги: меньше 3 дней → нет", pick({ lang: "ru", day: mon, last: mon, wkp: { ...wk, days: 2 } }, L(mon, 10, 1)), null);
chk("итоги: старое поле week в воскресенье 20:00 → нет", pick({ lang: "ru", day: "2026-11-29", last: "2026-11-29", week: wk }, L("2026-11-29", 20, 0)), null);
chk("итоги: не в 10:00 → нет", pick({ lang: "ru", day: mon, last: mon, wkp: wk }, L(mon, 11, 1)), null);
chk("вес: заходил 10 дней назад → да", pick({ lang: "ru", day: "2026-11-20", last: "2026-11-20", plan: {}, lastWeigh: "2026-11-01" }, L(mon, 9, 1)), /Пора взвеситься/);
chk("вес: не заходил 20 дней → нет", pick({ lang: "ru", day: "2026-11-10", last: "2026-11-10", plan: {}, lastWeigh: "2026-11-01" }, L(mon, 9, 1)), null);
console.log("ISSUES", iss.length ? iss : "none");
