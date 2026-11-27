// Проверка выгрузки базы перед переездом: node dumpcheck.mjs <файл.sql>
// Файл = результат `npx wrangler d1 export nomi --remote --output nomi.sql`. Загружает его в пустую базу и проверяет:
// каждый дневник читается (сжатый или обычный), сколько людей, записей, подписок, копий; ничего не пишет на сервер.
// Без аргумента делает свою пробную выгрузку из schema_full.sql и проверяет её.
import { DatabaseSync } from "node:sqlite"; import fs from "node:fs"; import zlib from "node:zlib";
const f = process.argv[2], sq = new DatabaseSync(":memory:");
if (f) sq.exec(fs.readFileSync(f, "utf8"));
else {
  sq.exec(fs.readFileSync("/home/claude/nomi/server/schema_full.sql", "utf8"));
  const d = { v: 2, onboarded: true, profile: { name: "A" }, days: { "2026-11-26": [{ id: "a", n: "Гречка", k: 200 }] } };
  sq.prepare("INSERT INTO diary VALUES (1, 3, 1, ?), (2, 1, 1, ?), (3, 1, 1, 'испорчено')").run(zlib.gzipSync(JSON.stringify(d)).toString("base64"), JSON.stringify(d));
  sq.prepare("INSERT INTO users (uid, summary, updated) VALUES (1, '{}', 1), (2, '{}', 1)").run();
}
const tables = sq.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((x) => x.name);
const need = ["users", "usage", "diary", "diary_bak", "premium", "refs", "sup_t", "sup_map", "sup_u", "stories", "fallback", "alerts", "errs", "kv"];
const I = [];
need.forEach((t) => { if (!tables.includes(t)) console.log("нет таблицы (сервер создаст сам):", t); });
const cnt = (t) => (tables.includes(t) ? sq.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get().c : 0);
console.log("людей:", cnt("users"), "дневников:", cnt("diary"), "копий:", cnt("diary_bak"), "подписок:", cnt("premium"), "обращений:", cnt("sup_t"));
let ok = 0, ents = 0;
const read = (z) => (z.startsWith("H4sI") ? JSON.parse(zlib.gunzipSync(Buffer.from(z, "base64")).toString()) : JSON.parse(z));
for (const r of tables.includes("diary") ? sq.prepare("SELECT uid, rev, data FROM diary").all() : []) {
  try { const d = read(r.data); if (d.wiped) { ok++; continue; } ents += Object.values(d.days || {}).reduce((a, x) => a + (x || []).length, 0); ok++; }
  catch (e) { I.push(`дневник ${r.uid} (версия ${r.rev}) не читается`); }
}
for (const r of tables.includes("diary_bak") ? sq.prepare("SELECT uid, day, data FROM diary_bak").all() : []) { try { read(r.data); } catch (e) { I.push(`копия ${r.uid} ${r.day} не читается`); } }
console.log("дневников читается:", ok, "записей еды всего:", ents);
console.log("ISSUES", I.length ? I : "none");
