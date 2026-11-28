// 2.1.291: «Половина дня позади» под привычку человека (h17 = обычная доля калорий/белка к 17:00)
import { _pick as pick } from "./wk.mjs";
const iss = [], day = "2026-11-28", L = { day, h: 17, dow: 6 };
const chk = (name, got, want) => { const ok = want instanceof RegExp ? want.test(got || "") : got === want; if (!ok) iss.push(`${name}: ${JSON.stringify(got)}`); else console.log("ok", name); };
const base = (o) => Object.assign({ lang: "ru", day, last: day, goal: "gain", nk: 2500, np: 150 }, o);
const half = /Половина дня/, prot = /Белка/;
chk("без истории: 40% → пишем", pick(base({ k: 1000, p: 100 }), L), half);
chk("без истории: 60% → нет", pick(base({ k: 1500, p: 100 }), L), null);
chk("обычно 35%: сегодня 33% → нет", pick(base({ k: 825, p: 100, h17: { k: 0.35, p: 0.4, n: 6 } }), L), null);
chk("обычно 35%: сегодня 20% → пишем", pick(base({ k: 500, p: 100, h17: { k: 0.35, p: 0.4, n: 6 } }), L), half);
chk("обычно 70%: сегодня 45% → пишем как раньше", pick(base({ k: 1125, p: 100, h17: { k: 0.7, p: 0.7, n: 6 } }), L), half);
chk("обычно 70%: сегодня 55% → нет (строже не делаем)", pick(base({ k: 1375, p: 100, h17: { k: 0.7, p: 0.7, n: 6 } }), L), null);
chk("мало дней истории (2) → как раньше", pick(base({ k: 825, p: 100, h17: { k: 0.35, p: 0.4, n: 2 } }), L), half);
chk("белок: обычно 30%, сегодня 25% → нет", pick(base({ k: 1500, p: 37, h17: { k: 0.6, p: 0.3, n: 5 } }), L), null);
chk("белок: обычно 30%, сегодня 15% → пишем", pick(base({ k: 1500, p: 22, h17: { k: 0.6, p: 0.3, n: 5 } }), L), prot);
chk("белок без p в h17 → как раньше", pick(base({ k: 1500, p: 50, h17: { k: 0.6, p: null, n: 5 } }), L), prot);
chk("мусор в h17 → как раньше", pick(base({ k: 1000, p: 100, h17: { k: "x", p: {}, n: 9 } }), L), half);
chk("ест всё вечером (0%) → нет", pick(base({ k: 300, p: 100, h17: { k: 0, p: 0, n: 7 } }), L), null);
console.log("ISSUES", iss.length ? iss : "none");
