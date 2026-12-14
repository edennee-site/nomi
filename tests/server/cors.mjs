import w from "./wk.mjs";
const env = { ALLOW_ORIGIN: "https://edennee-site.github.io,https://nomi-fit.edennee.uz", DB: { prepare: () => ({ bind() { return this; }, async first() { return null; }, async all() { return { results: [] }; }, async run() { return {}; } }) } };
const I = []; const ok = (n, c, i = "") => { if (!c) I.push(n + " " + i); else console.log("ok", n); };
for (const [o, exp] of [["https://nomi-fit.edennee.uz", "https://nomi-fit.edennee.uz"], ["https://edennee-site.github.io", "https://edennee-site.github.io"], ["https://evil.example", "https://edennee-site.github.io"], [null, "https://edennee-site.github.io"]]) {
  const h = o ? { Origin: o } : {};
  const r1 = await w.fetch(new Request("https://x/me", { method: "OPTIONS", headers: h }), env);
  const r2 = await w.fetch(new Request("https://x/me", { method: "POST", headers: h, body: "{}" }), env);
  ok("CORS " + o, r1.headers.get("Access-Control-Allow-Origin") === exp && r2.headers.get("Access-Control-Allow-Origin") === exp, r1.headers.get("Access-Control-Allow-Origin") + " " + r2.headers.get("Access-Control-Allow-Origin"));
}
const one = await w.fetch(new Request("https://x/me", { method: "OPTIONS", headers: { Origin: "https://nomi-fit.edennee.uz" } }), { ALLOW_ORIGIN: "https://edennee-site.github.io" });
ok("один адрес: как раньше", one.headers.get("Access-Control-Allow-Origin") === "https://edennee-site.github.io");
const diary = await w.fetch(new Request("https://x/diary", { method: "OPTIONS" }), env);
ok("версия протокола без доступа к дневнику", diary.status === 200 && diary.headers.get("X-Nomi-Diary-Version") === "2");
console.log("ISSUES", I.length ? I : "none");
