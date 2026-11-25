// итоги недели и «Пора взвеситься» не уходят тем, кто давно не открывал приложение (сводка устарела)
import { _pick as pick } from "./wk.mjs";
const iss = [], L = (day, h, dow) => ({ day, h, dow });
const chk = (name, got, want) => { const ok = want instanceof RegExp ? want.test(got || "") : got === want; if (!ok) iss.push(`${name}: ${JSON.stringify(got)}`); else console.log("ok", name); };
const sun = "2026-11-29", wk = { days: 5, avgK: 2400, avgP: 120, inNorm: 4 };
chk("итоги: сводка сегодня", pick({ lang: "ru", day: sun, last: sun, week: wk }, L(sun, 20, 0)), /./);
chk("итоги: сводка вчера", pick({ lang: "ru", day: "2026-11-28", last: "2026-11-28", week: wk }, L(sun, 20, 0)), /./);
chk("итоги: сводка 3 дня назад → нет", pick({ lang: "ru", day: "2026-11-26", last: "2026-11-26", week: wk }, L(sun, 20, 0)), null);
chk("итоги: сводка 3 недели назад → нет", pick({ lang: "ru", day: "2026-11-08", last: "2026-11-08", week: wk }, L(sun, 20, 0)), null);
const mon = "2026-11-30";
chk("вес: заходил 10 дней назад → да", pick({ lang: "ru", day: "2026-11-20", last: "2026-11-20", plan: {}, lastWeigh: "2026-11-01" }, L(mon, 9, 1)), /Пора взвеситься/);
chk("вес: не заходил 20 дней → нет", pick({ lang: "ru", day: "2026-11-10", last: "2026-11-10", plan: {}, lastWeigh: "2026-11-01" }, L(mon, 9, 1)), null);
console.log("ISSUES", iss.length ? iss : "none");
