// 2.1.292: итог дня вечером (rh, по умолчанию 21:00) тем, кто сегодня записывал еду
import { _pick as pick } from "./wk.mjs";
const iss = [], day = "2026-11-27", L = { day, h: 21, dow: 5 }, sun = { day: "2026-11-29", h: 21, dow: 0 };
const chk = (name, got, want) => { const ok = want === null ? got === null : want.test(got || ""); if (!ok) iss.push(`${name}: ${JSON.stringify(got)}`); else console.log("ok", name, "→", (got || "—").replace("\n", " / ")); };
const b = (o) => Object.assign({ lang: "ru", day, last: day, logged: true, goal: "keep", nk: 2000, np: 120, streak: 3 }, o);
chk("в норме, белок в норме", pick(b({ k: 1950, p: 118 }), L), /^✅ Сегодня в норме: 1 950 из 2 000 ккал, белок 118 г\.\nТак держать!$/);
chk("в норме, белка мало (кд белка)", pick(b({ k: 1950, p: 100, }), L), /^✅ Калории сегодня в норме.*\nБелка 100 из 120 г/); // 100 ≥ 0,8×120 → обычного «белок» нет
chk("ниже нормы", pick(b({ k: 1500, p: 110 }), L), /^📊 За сегодня 1 500 из 2 000 ккал.*\nЕсли было что-то ещё/);
chk("выше нормы", pick(b({ k: 2400, p: 110 }), L), /^📊 За сегодня 2 400 из 2 000 ккал, это выше нормы/);
chk("набор, чуть выше", pick(b({ goal: "gain", k: 2300, p: 130 }), L), /для набора это не страшно/);
chk("меньше половины → старое «записано X из Y»", pick(b({ k: 800, p: 50 }), L), /^📝 Сегодня записано/);
chk("в воскресенье нет", pick(b({ day: sun.day, last: sun.day, k: 1950, p: 118 }), sun), null);
chk("сегодня ничего не записано → нет итога", pick(b({ day, last: "2026-11-26", logged: false, k: 0, p: 0, streak: 0 }), L), null);
chk("был в приложении 10 мин назад → нет", pick(b({ k: 1950, p: 118 }), L, null, 300, { updated: Date.now() - 10 * 60000 }), null);
chk("сводка вчерашняя → нет", pick(b({ day: "2026-11-26", last: "2026-11-26", k: 1950, p: 118 }), L), /^(🔥|$)|^null$/);
chk("английский", pick(b({ lang: "en", k: 1950, p: 118 }), L), /^✅ On track today: 1,950 of 2,000 kcal/);
chk("набор, перебор постоянный → без «не страшно»", pick(b({ goal: "gain", k: 2300, p: 130, pat: { g: "gain", n: 12, o: 6, u: 0 } }), Object.assign({}, L, { })), /^📊 За 2 недели|выше нормы\.\nЗавтра/);
chk("ручная норма: без слов про набор", pick(b({ goal: "gain", k: 2300, p: 130, pat: { g: "man", n: 3, o: 0, u: 0 } }), L), /это выше нормы/);
chk("ручная норма: вечером нет «для набора важно»", pick(b({ goal: "gain", k: 1300, p: 110, pat: { g: "man", n: 3, o: 0, u: 0 } }), L), /^📊 За сегодня 1 300/);
chk("время 23:00 принимается", pick(b({ rh: 23, k: 1950, p: 118 }), { day, h: 23, dow: 5 }), /^✅/);
chk("при rh 23 в 21:00 тишина", pick(b({ rh: 23, k: 1950, p: 118 }), L), null);
{ const s17 = { day, h: 17, dow: 5 }, x = (o) => b(Object.assign({ k: 1500, p: 30 }, o)); const one = x({}); one._lp = "2026-11-26";
  chk("белок днём: вчера уже писали про белок → нет", pick(one, s17), null);
  const two = x({}); two._lp = "2026-11-24"; chk("белок днём: 3 дня назад → пишем", pick(two, s17), /^🥩 Белка пока 30 г из 120/); }
console.log("ISSUES", iss.length ? iss : "none");
