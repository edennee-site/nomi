// 18.12 «Письмо от Nomi»: только LETTER_IDS, раз в неделю, платный OpenRouter, проверка ответа (числа только из фактов, без диет), потолок в день
import w from "../../server/worker.js";
import assert from "node:assert/strict";
import vm from "node:vm";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync(new URL("../../server/schema.sql", import.meta.url), "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
let answer = { text: "Эдем, на прошлой неделе ты записал еду все 7 дней, без пропусков. Продолжай в том же духе, это уже привычка." }, calls = 0, gem = 0, prompt = "";
globalThis.fetch = async (u, options) => {
  if (u.includes("generativelanguage")) { gem++; return new Response("{}", { status: 500 }); }
  if (u.includes("openrouter")) { calls++; prompt = JSON.parse(options.body).messages[0].content[0].text; return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: JSON.stringify(answer) } }] })); }
  return new Response('{"ok":true}');
};
const env = { BOT_TOKEN: "t", DB, GEMINI_KEY: "g", OPENROUTER_KEY: "o", OWNER_IDS: "1", LETTER_IDS: "5,6,7,8", LETTER_DAILY: "3", APP_URL: "https://a/" };
const mkInit = (id) => { const user = JSON.stringify({ id, first_name: "U" }); const p = new URLSearchParams({ auth_date: String(Math.floor(Date.now() / 1000)), user }); const dcs = [...p.entries()].sort().map(([k, v]) => `${k}=${v}`).join("\n"); const sec = crypto.createHmac("sha256", "WebAppData").update("t").digest(); p.set("hash", crypto.createHmac("sha256", sec).update(dcs).digest("hex")); return p.toString(); };
const F = { name: "Эдем", sex: "m", goal: "gain", logged: 7, inNorm: 5, over: 1, under: 1, streak: 13, proDays: 6, best: "Tuesday", hard: "Saturday", top: "Гречка" };
const lt = async (id, body) => (await w.fetch(new Request("https://x/letter", { method: "POST", headers: { "X-Init-Data": mkInit(id), "Content-Type": "application/json" }, body: JSON.stringify(body) }), env)).json();
const I = [];
let r = await lt(9, { wk: "2026-12-14", f: F, lang: "ru" }); if (!r.off) I.push("письмо не тем, кто в пробе");
r = await lt(5, { wk: "2026-12-14", f: F, lang: "ru" }); if (!r.text) I.push("нет письма " + JSON.stringify(r));
let c0 = calls; r = await lt(5, { wk: "2026-12-14", f: F, lang: "ru" }); if (!r.text || calls !== c0) I.push("повтор за ту же неделю ходит в ИИ");
if (gem) I.push("письмо тратит бесплатный Gemini");
answer = { text: "Эдем, держись 1200 ккал и попробуй диету без хлеба, тогда за 3 недели уйдёт 5 кг." }; // диета и придуманные числа
r = await lt(6, { wk: "2026-12-14", f: F, lang: "ru" }); if (r.text) I.push("плохое письмо принято");
c0 = calls; r = await lt(6, { wk: "2026-12-14", f: F, lang: "ru" }); if (calls !== c0) I.push("после неудачи сразу снова ИИ");
answer = { text: "Эдем, 99 дней подряд, ты супер. Так держать и дальше." }; // число не из фактов
r = await lt(7, { wk: "2026-12-14", f: F, lang: "ru" }); if (r.text) I.push("число не из фактов принято");
r = await lt(8, { wk: "2026-12-14", f: { ...F, logged: 2 }, lang: "ru" }); if (r.text) I.push("письмо при 2 днях записей");
answer = { text: "Эдем, 7 дней без пропусков, это сильно. Давай и дальше в том же ритме." };
r = await lt(5, { wk: "2026-12-21", f: F, lang: "ru" }); if (r.text) I.push("потолок в день не сработал"); // 3 обращения к ИИ за день уже были
r = await lt(5, { wk: "bad", f: F }); if (!r.error) I.push("плохая неделя принята");

// день недели в письме не пропускаем
answer = { text: "Эдем, 7 дней подряд, отлично. Давай сделаем субботу такой же ровной, как вторник." };
r = await lt(8, { wk: "2026-12-14", f: F, lang: "ru" }); if (r.text) I.push("письмо с днём недели принято");
// 2.1.649: письмо только про закрытую неделю (потолок поднят, чтобы проверки ходили в ИИ)
env.LETTER_DAILY = "50";
answer = { text: "Эдем, серия уже 13 дней подряд, отлично. Продолжай в том же духе!" };
r = await lt(6, { wk: "2026-12-28", f: F, lang: "ru" }); if (r.text) I.push("число текущей серии принято");
answer = { text: "Эдем, 7 дней подряд, отлично. Давай сделаем субботу такой же ровной, как вторник." };
r = await lt(7, { wk: "2026-12-28", f: F, lang: "ru" }); if (r.text) I.push("письмо с днём недели принято (без потолка)");
answer = { text: "Эдем, на прошлой неделе ты прошёл 30 дней подряд с записями. Все 7 дней без пропусков, так держать!" };
r = await lt(8, { wk: "2026-12-28", f: { ...F, streak: 32, s0: 25 }, lang: "ru" }); if (!r.text) I.push("повод 30 дней не принят " + JSON.stringify(r));
console.log("ISSUES", I.length ? I.join("; ") : "none");
assert.deepEqual(I, []);
env.LETTER_IDS = "*";
const prev = { text: "Старое письмо для проверки.", v: 6, f: { logged: 3, inNorm: 1, over: 1, under: 1, proDays: 0, proBelow: 3 }, a: "effort" };
const seed = (id, week, data) => sq.prepare("INSERT INTO letters (uid,wk,data,at) VALUES (?,?,?,?)").run(id, week, JSON.stringify(data), 0);
const run = async (id, f, wk = "2026-12-21", lang = "ru") => { prompt = ""; return lt(id, { wk, f, lang }); };
const advice = () => prompt.split("\n").find((l) => l.startsWith("The only advice allowed"));
const normal = { ...F, proDays: 5, proBelow: 2 };
answer = { text: "Ты записал еду все 7 дней. Хорошо, что дневник уже вошёл в привычку!" };
seed(30, "2026-12-14", prev);
assert.ok((await run(30, normal)).text);
assert.match(prompt, /Compared with last week: days logged: 3 → 7/);
assert.match(prompt, /Last week's note was:/);
assert.doesNotMatch(prompt, /days with enough protein: 0 → 5/); // different coverage

seed(31, "2026-11-30", prev);
assert.ok((await run(31, normal)).text);
assert.match(prompt, /No reliable comparison/);
assert.doesNotMatch(prompt, /Старое письмо|Compared with last week:|better than the week before|неделей раньше 3/);

seed(32, "2026-12-21", { v: 6, none: 1, prev: prev.text, pf: prev.f }); // legacy retry, original week unknown
await run(32, normal);
assert.doesNotMatch(prompt, /Старое письмо|Compared with last week:/);
seed(33, "2026-12-21", { v: 6, none: 1, pw: "2026-12-14", prev: prev.text, pf: prev.f });
await run(33, normal);
assert.match(prompt, /Compared with last week:/);
seed(34, "2026-12-28", prev);
await run(34, normal, "2027-01-04");
assert.match(prompt, /Compared with last week:/);

for (const [id, lang] of ["ru", "en", "kk", "uz"].entries()) {
  for (const [offset, macro] of [[0, { proDays: 0, proBelow: 0 }], [10, { proDays: 2, proBelow: 1 }], [20, { proDays: 0 }]]) {
    await run(100 + id + offset, { ...F, ...macro }, "2026-12-21", lang);
    assert.doesNotMatch(advice(), /add something with protein/);
    assert.match(prompt, /Do not treat other days or omitted figures as a protein shortfall/);
    if (!macro.proDays) assert.doesNotMatch(prompt, /"proDays":0/);
  }
  await run(130 + id, { ...F, proDays: 2, proBelow: 4 }, "2026-12-21", lang);
  assert.match(advice(), /add something with protein/);
  await run(140 + id, normal, "2026-12-21", lang);
  assert.match(prompt, /What to praise this week|Occasion worth celebrating first/);
}
const cached = await run(31, { ...F, proDays: 0, proBelow: 0 });
assert.ok(cached.text);
assert.equal(cached.v, 6);
assert.equal(prompt, "");

const app = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8");
const between = (a,b) => app.slice(app.indexOf(a), app.indexOf(b, app.indexOf(a) + a.length));
const helpers = [between("  const reviewDay =", "\n"), between("  const kcalOnly =", "  const proteinDataText"), between("  const ltMonday =", "\n"), between("  function ltFacts(", "  let ltBusy"), between("  function weeklyKcalBand(", "  function weekSum(")].join("\n");
const stories = [
  [{ k: 1000 }, { k: 1000 }],     // only calories
  [{ k: 1000, p: 100 }, { k: 1000 }], // already enough despite missing macros
  [{ k: 1000, p: 5 }, { k: 1000 }], // unknown
  [{ k: 1000, p: 30 }, { k: 1000, p: 20 }], // confirmed below
  [{ k: 1000, p: 30 }, { k: 1000, p: 70 }], // confirmed enough
  [{ k: 350 }, { k: 350 }], // only calories, and higher protein goal
];
const dkey = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + 864e5*n);
const entries = Object.fromEntries(stories.map((x,i) => ["2026-12-"+(14+i), x.map((e,meal) => ({ ...e, meal }))]));
const facts = vm.runInNewContext(helpers+"\nltFacts()", {
  Date: class extends Date { constructor(...a) { super(...(a.length ? a : ["2026-12-21T12:00:00Z"])); } },
  S: { profile: { name: "Тест", sex: "f" } }, manualOn: () => false, dkey, addDays, dayEntries: (k) => entries[k] || [],
  dayNorm: () => 2000, normFor: (k) => ({ p: k.endsWith("-19") ? 250 : 100 }), isLogged: (k) => !!entries[k], isFrozen: () => false,
  diaryFrom: () => "2026-12-14", LT_DAYS: [], nameKey: () => "",
});
assert.equal(facts.logged, 6);
assert.equal(facts.inNorm, 5);
assert.equal(facts.under, 1);
assert.equal(facts.proDays, 2);
assert.equal(facts.proBelow, 1);
const boundaryCases = vm.runInNewContext(helpers + "\n[1799, 1800, 1801, 2199, 2200, 2201].map(k => weeklyKcalBand(k, 2000))");
assert.deepEqual(Array.from(boundaryCases), ["under", "inNorm", "inNorm", "inNorm", "inNorm", "over"]);
console.log("Letter regressions: passed (week gaps, retries, cached letters, four languages, unknown macros)");
