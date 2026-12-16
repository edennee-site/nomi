# «Разбор от Nomi» не спорит с репликами Nomi в окнах «Белки», «Жиры», «Углеводы» (2.1.557).
# Сотни дневников за 3 недели: по каждому макро свой рисунок (в норме, мало, много, по-разному, стало лучше, стало хуже),
# сохранённые нормы дней как у живого человека. Правила:
#  - главная проблема «Белка часто не хватает» только если окно «Белки» не говорит, что белка хватало;
#  - «Жиры часто выше нормы» только если окно «Жиры» тоже видит много жиров (или данных в окне мало); «Жиров часто мало» так же;
#  - плашки «Белок/Жиры/Углеводы в норме», «Баланс БЖУ» и заголовок «Калории и белок в норме» только если окно не видит проблемы;
#  - нет мусора в текстах.
# python3 nomicons.py [людей] [зерно] [v]
import sys, json
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 600
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1
V = len(sys.argv) > 3
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
JS = r"""(arg) => {
  const {seed, n} = arg, P = window.__porsiya, out = [];
  let s = seed * 7919 + 17; const R = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const pick = (a) => a[Math.floor(R() * a.length)], rr = (a, b) => a + (b - a) * R();
  const key = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const PAT = ["ok", "ok", "low", "high", "mixed", "better", "worse", "slightlow", "slighthigh"];
  const val = (pat, i) => { // i = дней назад (1..21)
    const recent = i <= 7;
    switch (pat) {
      case "ok": return rr(0.92, 1.08);
      case "low": return rr(0.5, 0.78);
      case "high": return rr(1.25, 1.6);
      case "mixed": return R() < 0.5 ? rr(0.5, 0.75) : rr(0.95, 1.3);
      case "better": return recent ? rr(0.93, 1.07) : rr(0.5, 0.72);
      case "worse": return recent ? rr(0.5, 0.72) : rr(0.93, 1.07);
      case "slightlow": return rr(0.78, 0.9);
      case "slighthigh": return rr(1.1, 1.25);
    }
  };
  const bad = /NaN|undefined|Infinity|\[object/;
  for (let q = 0; q < n; q++) {
    const goal = pick(["lose", "gain", "keep"]), sex = pick(["m", "f"]);
    const pp = pick(PAT), fp = pick(PAT), cp = pick(PAT), kp = pick(["ok", "ok", "high", "low", "mixed", "slighthigh"]);
    const S = { onboarded: true, v: 2, profile: { name: "Тест", sex, age: Math.round(rr(20, 50)), height: Math.round(rr(155, 190)), weight: Math.round(rr(55, 100)), goal, train: { n: 0 } },
      days: {}, weights: {}, normDays: {}, settings: { carry: false }, my: [], combos: [] };
    P.nomi.sim(S);
    for (let i = 1; i <= 21; i++) {
      if (R() < 0.08) continue;
      const d = new Date(); d.setDate(d.getDate() - i); d.setHours(13, 0, 0, 0); const k = key(d);
      const nm = P.wk.nf(k);
      S.normDays[k] = { k: nm.k, p: nm.p, f: nm.f, c: nm.c, effective: nm.k, carry: false, at: +d };
      const pr = nm.p * val(pp, i), fa = nm.f * val(fp, i), ca = nm.c * val(cp, i);
      const kc = 4 * pr + 9 * fa + 4 * ca;
      const parts = [["breakfast", 0.3], ["lunch", 0.4], ["dinner", 0.3]];
      S.days[k] = parts.map(([m, w], j) => ({ id: k + j, n: "Блюдо " + j, meal: m, k: Math.round(kc * w), p: pr * w, f: fa * w, c: ca * w, t: +d + j * 1000 }));
    }
    const Rv = P.nomi.sim(S);
    const mk = { p: P.nomi.macKey("p"), f: P.nomi.macKey("f"), c: P.nomi.macKey("c") };
    const verdict = (x) => { const v = x.slice(1); return /^(Ok|Perfect|Near|Recorded)$/.test(v) ? "Ok" : /^(Low|High|Mixed)$/.test(v) ? v : ""; };
    const m = { p: verdict(mk.p), f: verdict(mk.f), c: verdict(mk.c) };
    const okM = (x) => x === "Ok" || x === "";
    const iss = [];
    const prob = Rv.prob ? Rv.prob.k : "", chips = (Rv.chips || []).map((c) => c.t);
    if (prob === "pro" && m.p === "Ok") iss.push("«Белка часто не хватает», а окно «Белки»: " + mk.p);
    if (prob === "fat" && !(m.f === "High" || m.f === "")) iss.push("«Жиры часто выше нормы», а окно «Жиры»: " + mk.f);
    if (prob === "flo" && !(m.f === "Low" || m.f === "")) iss.push("«Жиров часто мало», а окно «Жиры»: " + mk.f);
    if (chips.includes("Белок в норме") && !okM(m.p)) iss.push("плашка «Белок в норме», а окно «Белки»: " + mk.p);
    if (chips.includes("Жиры в норме") && !okM(m.f)) iss.push("плашка «Жиры в норме», а окно «Жиры»: " + mk.f);
    if (chips.includes("Углеводы в норме") && !okM(m.c)) iss.push("плашка «Углеводы в норме», а окно «Углеводы»: " + mk.c);
    if (chips.includes("Баланс БЖУ") && !(okM(m.p) && okM(m.f) && okM(m.c))) iss.push("плашка «Баланс БЖУ», а окна: " + JSON.stringify(mk));
    if (chips.includes("Белковый завтрак") && m.p === "Low") iss.push("плашка «Белковый завтрак», а окно «Белки»: " + mk.p);
    if (Rv.head && /Калории и белок в норме/.test(Rv.head.s || "") && !okM(m.p)) iss.push("«Калории и белок в норме», а окно «Белки»: " + mk.p);
    const txt = JSON.stringify(Rv) + ["p", "f", "c"].map((k) => P.nomi.mac(k)).join(" ");
    if (bad.test(txt)) iss.push("мусор в тексте");
    out.push({ goal, pp, fp, cp, kp, head: Rv.head && Rv.head.t, prob, chips, mk, iss });
  }
  return out;
}"""
ISS = 0; rows = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=TG) if "telegram.org" in r.request.url else r.continue_())
    pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_function("!!(window.__porsiya && window.__porsiya.nomi && window.__porsiya.nomi.macKey)")
    for chunk in range(0, N, 50):
        rows += pg.evaluate(JS, {"seed": SEED * 100000 + chunk, "n": min(50, N - chunk)})
    b.close()
from collections import Counter
for r in rows:
    for m in r["iss"]:
        ISS += 1
        if ISS <= 15: print("ISS", r["goal"], f"белок {r['pp']} жиры {r['fp']} угл {r['cp']}", "|", m)
print("людей", len(rows), "проблемы:", dict(Counter(r["prob"] or "-" for r in rows)))
print("плашки:", dict(Counter(c for r in rows for c in r["chips"] if "норме" in c or "Баланс" in c)))
if V:
    for r in rows[:12]: print(r["goal"], r["pp"], r["fp"], r["cp"], "|", r["head"], "|", r["prob"], r["chips"], r["mk"])
if errs: print("PAGE ERRORS", errs[:3]); ISS += len(errs)
print("ISSUES none" if ISS == 0 else f"ISSUES {ISS}")
