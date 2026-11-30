// 30.11: новичок прошёл настройку и ушёл без еды → одно сообщение через 2–3 часа, днём, один раз
import { _pick as pick } from "./wk.mjs";
const iss = [], H = 36e5, now = Date.now(), day = "2026-11-30", L = (h) => ({ day, h, dow: 1 });
const chk = (name, got, want) => { const ok = want instanceof RegExp ? want.test(got || "") : got === want; if (!ok) iss.push(`${name}: ${JSON.stringify(got)}`); else console.log("ok", name); };
const s = (x = {}) => Object.assign({ lang: "ru", day, nk: 1800, np: 100 }, x);
chk("2,5 ч после настройки, 15:00", pick(s(), L(15), now - 3 * H, 300, { updated: now - 2.5 * H }), /Твоя норма готова/);
chk("1 ч — рано", pick(s(), L(15), now - 3 * H, 300, { updated: now - 1 * H }), null);
chk("3,5 ч — окно прошло", pick(s(), L(15), now - 4 * H, 300, { updated: now - 3.5 * H }), null);
chk("ночью 23:00 — нет", pick(s(), L(23), now - 3 * H, 300, { updated: now - 2.5 * H }), null);
chk("рано утром 7:00 — нет", pick(s(), L(7), now - 3 * H, 300, { updated: now - 2.5 * H }), null);
chk("уже отправляли — нет", pick(s({ _once: true }), L(15), now - 3 * H, 300, { updated: now - 2.5 * H }), null);
chk("есть еда — нет", pick(s({ last: day, logged: 1, k: 500 }), L(15), now - 3 * H, 300, { updated: now - 2.5 * H }), null);
chk("без настройки — нет", pick({ lang: "ru" }, L(15), now - 3 * H, 300, { updated: now - 2.5 * H }), null);
chk("старый пользователь (пришёл 5 дней назад) — нет", pick(s(), L(15), now - 120 * H, 300, { updated: now - 2.5 * H }), null);
chk("en", pick(s({ lang: "en" }), L(15), now - 3 * H, 300, { updated: now - 2.5 * H }), /norm is ready/);
chk("9:00 на следующий день как раньше", pick(s({ _once: true }), { day: "2026-12-01", h: 9, dow: 2 }, Date.parse("2026-11-30T10:00:00Z"), 300, { updated: now - 20 * H }), /завтрака/);
console.log("ISSUES", iss.length ? iss : "none");
