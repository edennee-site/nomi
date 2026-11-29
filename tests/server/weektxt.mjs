// 2.1.307: все варианты воскресных итогов недели (печать для владельца + проверки)
import { R } from "./texts.js";
const iss = [], out = [];
const base = { days: 5, avgK: 2613, avgP: 164 };
const cases = [
  ["5+ дней в норме", { ...base, days: 7, inNorm: 5, o: 1, u: 1 }],
  ["3–4 дня в норме", { ...base, inNorm: 3, o: 1, u: 1 }],
  ["мало в норме, чаще перебор", { ...base, inNorm: 1, o: 3, u: 1 }],
  ["мало в норме, чаще недобор", { ...base, inNorm: 1, o: 1, u: 3 }],
  ["мало в норме, поровну", { ...base, days: 4, inNorm: 2, o: 1, u: 1 }],
  ["старое приложение без o/u", { ...base, inNorm: 1 }],
];
for (const l of ["ru", "en", "kk", "uz"]) for (const [n, w] of cases) {
  const t = R.week(l, w, null, null, null);
  if (/undefined|NaN|null/.test(t)) iss.push(l + " " + n + ": " + t);
  if (l === "ru") out.push("— " + n + "\n" + t);
}
const extra = R.week("ru", { ...base, inNorm: 3, o: 1, u: 1 }, { diff: -1.2, pw: 0.3 }, { to: 72.8, d: "2026-12-24" }, { it: [{ m: "fat", n: 3, g: 2, ok: 0 }], today: 1 });
if (/undefined|NaN|Темп/.test(extra) || !/Текущий этап цели: 72,8 кг к 24 декабря\./.test(extra)) iss.push("extra " + extra);
if (!/1 день/.test(R.week("ru", { ...base, inNorm: 1 }, null, null, null))) iss.push("падеж 1 день");
if (process.argv[2] === "v") console.log(out.join("\n\n") + "\n\n— со всеми строками\n" + extra);
console.log("ISSUES", iss.length ? iss.join("\n") : "none");
