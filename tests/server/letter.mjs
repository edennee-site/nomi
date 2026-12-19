// 18.12 «Письмо от Nomi»: только LETTER_IDS, раз в неделю, платный OpenRouter, проверка ответа (числа только из фактов, без диет), потолок в день
import w from "./wk.mjs";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let a = []; const o = { bind(...x) { a = x; return o; }, async first() { return st.get(...a) ?? null; }, async run() { st.run(...a); return {}; }, async all() { return { results: st.all(...a) }; } }; return o; };
const DB = { prepare: mk, async batch(l) { for (const s of l) await s.run(); } };
let answer = { text: "Эдем, на прошлой неделе ты записал еду все 7 дней, без пропусков. Продолжай в том же духе, это уже привычка." }, calls = 0, gem = 0;
globalThis.fetch = async (u) => {
  if (u.includes("generativelanguage")) { gem++; return new Response("{}", { status: 500 }); }
  if (u.includes("openrouter")) { calls++; return new Response(JSON.stringify({ model: "or", choices: [{ message: { content: JSON.stringify(answer) } }] })); }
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
