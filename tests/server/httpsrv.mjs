// локальный сервер дневника для UI-тестов: настоящий worker.js + SQLite
import w from "./wk.mjs";
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
const sq = new DatabaseSync(":memory:"); sq.exec(fs.readFileSync("/home/claude/nomi/server/schema.sql", "utf8"));
const mk = (sql) => { const st = sq.prepare(sql); let args = []; const o = { bind(...a) { args = a; return o; }, async first() { return st.get(...args) ?? null; }, async run() { st.run(...args); return { meta: {} }; }, async all() { return { results: st.all(...args) }; } }; return o; };
const env = { BOT_TOKEN: "t", DB: { prepare: mk, async batch(l) { for (const s of l) await s.run(); return []; } }, DIARY_IDS: "5", APP_URL: "https://a/" };
let down = false;
http.createServer(async (req, res) => {
  let body = ""; for await (const c of req) body += c;
  if (req.url === "/down") { down = true; return res.end("ok"); }
  if (req.url === "/up") { down = false; return res.end("ok"); }
  if (req.url === "/peek") { const r = sq.prepare("SELECT uid, rev, length(data) l FROM diary").all(); return res.end(JSON.stringify(r)); }
  if (down) { res.statusCode = 503; return res.end("{}"); }
  const r = await w.fetch(new Request("https://nomi.test" + req.url, { method: req.method, headers: req.headers, body: req.method === "POST" ? body : undefined }), env);
  res.statusCode = r.status; res.setHeader("Content-Type", "application/json"); res.end(await r.text());
}).listen(8790, () => console.log("up"));
