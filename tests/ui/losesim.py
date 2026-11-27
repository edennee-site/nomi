# Похудение: полгода жизни разных людей по дням через настоящую логику приложения (норма, план, сверка с целью,
# уточнение нормы, плато, неделя на поддержании, советы). Тело моделируется отдельно: настоящий расход отличается
# от расчётного, люди переедают/недоедают, недописывают, пропускают дни, вес «гуляет» из-за воды.
# Проверяет правила (норма не ниже безопасной, тексты совпадают с данными, нет ложных тревог) и собирает итоги по типам людей.
# python3 losesim.py [людей] [зерно] [v]
import sys, json
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 120
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1
V = len(sys.argv) > 3
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]

SIM = r"""async ({seed, idx, V}) => {
  let s = seed * 7919 + idx * 104729 + 17; const R = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const pick = (a) => a[Math.floor(R() * a.length)], rr = (a, b) => a + (b - a) * R(), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) / 1.0; };
  const P = __porsiya, RD = window.__RD || (window.__RD = Date);
  let NOW = 0; class FD extends RD { constructor(...a) { if (a.length === 0) super(NOW); else super(...a); } static now() { return NOW; } }
  window.Date = FD;
  const key = (t) => { const d = new RD(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const TYPES = ["ideal", "ideal", "slowmet", "fastmet", "underlog", "overeat", "strict", "irregular", "plateau", "weekend"];
  const type = TYPES[idx % TYPES.length];
  const sex = R() < 0.6 ? "f" : "m", age = Math.round(rr(19, 58)), height = Math.round(sex === "f" ? rr(152, 178) : rr(165, 192));
  const bmiS = rr(25, 38), w0 = Math.round(bmiS * (height / 100) ** 2 * 10) / 10;
  const lossWant = Math.min(Math.round(rr(4, 30)), Math.round(w0 - 22 * (height / 100) ** 2));
  const target = Math.round(w0 - Math.max(3, lossWant)), pace = pick([0, 1, 1, 2]);
  const train = R() < 0.4 ? { n: pick([2, 3, 4]), min: 60, type: pick(["strength", "cardio", "mixed"]) } : { n: 0, min: 60, type: "strength" };
  let D0 = new RD(2026, 4, 4, 8, 0); D0 = +D0 + Math.floor(R() * 60) * 864e5; NOW = D0;
  const startK = key(D0);
  const st = { v: 2, onboarded: true, profile: { name: "Тест", sex, age, height, weight: w0, goal: "lose", train, steps: 0 }, settings: { carry: R() < 0.5 },
    plan: { type: "lose", start: w0, startDate: startK, target, pace }, days: {}, weights: { [startK]: w0 }, my: [], combos: [] };
  P.simTip(st); P.save(); P.show("today");
  const S = () => P.state;
  // тело: настоящий расход = расчётный × f (с поправкой на вес), плюс адаптация обмена
  let f = 1, adh = 1, under = 0, skip = 0.03, wFreq = pick([2, 3, 4, 7]), ad = 0, weekend = 0;
  if (type === "slowmet") f = rr(0.84, 0.9); if (type === "fastmet") f = rr(1.08, 1.15);
  if (type === "underlog") under = rr(0.12, 0.25); if (type === "overeat") adh = rr(1.08, 1.18); if (type === "strict") adh = rr(0.72, 0.82);
  if (type === "irregular") { skip = 0.35; wFreq = 7; } if (type === "plateau") ad = rr(0.06, 0.1); if (type === "weekend") weekend = rr(0.35, 0.6);
  const accAdapt = R() < 0.75, accShift = R() < 0.6, accBrk = R() < 0.5;
  let wTrue = w0, water = 0;
  const realTdee = (w) => { const bmr = 10 * w + 6.25 * height - 5 * age + (sex === "f" ? -161 : 5); const tr = (train.n * train.min * ({ strength: 5, cardio: 7.5, mixed: 6 })[train.type] * 3.5 * w) / 200 / 7; return (bmr * 1.2 + tr) * f; };
  const out = { type, sex, age, height, w0, target, pace, carry: st.settings.carry, f: +f.toFixed(2), issues: [], ev: [], texts: [], first: {}, normMin: 1e9, normMax: 0 };
  const iss = (m) => { if (out.issues.length < 6) out.issues.push(m); };
  const bad = /NaN|undefined|Infinity|null/;
  const seenH = {}; let lastDir = 0, flips = 0, idealAdapt = 0;
  let dayIdx = 0, reached = null, lastCheck = "", adaptN = 0, platN = 0, brkN = 0, behindIdeal = 0, wrongIdeal = 0, behindTotal = 0, aheadN = 0;
  const pl0 = P.planInfo(); out.planWeeks = +(pl0.weeks).toFixed(1); out.kw = +pl0.kw.toFixed(2);
  const n0 = P.calcNorm(); out.n0 = n0.k; out.tdee0 = n0.tdee; out.bmr0 = n0.bmr;
  for (dayIdx = 0; dayIdx < 182; dayIdx++) {
    NOW = D0 + dayIdx * 864e5; const k = key(NOW); P.toToday();
    // взвешивание утром
    water += (gauss() * 0.35 - water * 0.4);
    if (dayIdx > 0 && (dayIdx % wFreq === 0 || (wFreq >= 7 && R() < 0.05))) {
      const wm = Math.round((wTrue + water) * 10) / 10; S().weights[k] = wm; S().profile.weight = wm; P.save();
      if (S().plan) {
        const pi = P.planInfo(); P.planCheck(); await new Promise((r) => setTimeout(r, 0));
        const body = (document.querySelector("#sh-body") || {}).textContent || "", acts = [...document.querySelectorAll("[data-pc]")].map((b) => b.dataset.pc);
        const hb = document.querySelector(".pc-hero b"), head = hb ? hb.textContent.trim() : "", ptxt = (document.querySelector(".pc-hero p") || {}).textContent || "";
        if (bad.test(body)) iss("сверка: мусор в тексте " + body.slice(0, 80));
        // текст совпадает с данными
        let m;
        if ((m = head.match(/^Отстаёшь на ([\d,]+) кг/))) { if (!(pi.diff <= -0.6)) iss(`«${head}» при diff ${pi.diff.toFixed(2)}`); behindTotal++; if (type === "ideal" && pi.wk >= 3) behindIdeal++; out.first.behind = out.first.behind || dayIdx; }
        if (/^Вес идёт в другую сторону/.test(head)) { if (!(pi.tw > S().plan.start + 0.4)) iss(`«${head}» при тренде ${pi.tw.toFixed(1)} и старте ${S().plan.start}`); if (type === "ideal") wrongIdeal++; out.first.wrong = out.first.wrong || dayIdx; }
        if (/^Впереди на/.test(head)) { if (!(pi.diff >= 0.6)) iss(`«${head}» при diff ${pi.diff.toFixed(2)}`); aheadN++; }
        if (/^Цель достигнута/.test(head)) { if (!(pi.cur <= S().plan.target + 0.05)) iss(`«Цель достигнута» при ${pi.cur} > ${S().plan.target}`); if (reached == null) reached = dayIdx; }
        lastCheck = head;
        out.ev.push([dayIdx, wm, +pi.tw.toFixed(1), +pi.expected.toFixed(1), head.slice(0, 40)]); const hk = (head + ptxt.slice(0, 80)).replace(/[\d,\s ]+/g, "#"); if (head && !seenH[hk]) { seenH[hk] = 1; out.texts.push(head + " | " + ptxt); }
        // реакция человека
        let a = "ok";
        if (acts.includes("new") && /Цель достигнута/.test(head)) a = "keep";
        else if (acts.includes("shift") && accShift && R() < 0.5) a = "shift";
        else if (acts.includes("slower") && R() < 0.3) a = "slower";
        const b = document.querySelector(`[data-pc="${a}"]`) || document.querySelector("[data-pc=ok]");
        if (b) b.click(); else P.closeSheet();
        await new Promise((r) => setTimeout(r, 0));
        if (a === "shift") out.ev.push([dayIdx, "пересчитал план"]);
        if (a === "keep") { out.ev.push([dayIdx, "цель достигнута → поддержание"]); break; }
      }
    }
    // главный экран: умные подсказки
    if (dayIdx % 1 === 0) {
      P.refreshAll(); await new Promise((r) => setTimeout(r, 0));
      const sm = document.querySelector("#t-smart"), t = sm ? sm.textContent : "";
      if (bad.test(t)) iss("подсказка: мусор " + t.slice(0, 80));
      if (t.trim() && !seenH["S" + t.replace(/[\d\s ,]+/g, "#").slice(0, 60)]) { seenH["S" + t.replace(/[\d\s ,]+/g, "#").slice(0, 60)] = 1; out.texts.push("ПОДСКАЗКА: " + t.trim().replace(/\s+/g, " ")); }
      if (/Норму можно уточнить/.test(t)) {
        const nOld = P.calcNorm().k, ai = P.adaptInfo(), m = t.match(/(снизим|поднимем) норму до ([\d\s ]+) ккал|поднять до ([\d\s ]+) ккал/);
        const nNew = m ? +String(m[2] || m[3]).replace(/\D/g, "") : null;
        if (m && /снизим/.test(m[0]) && !(nNew < nOld)) iss(`«снизим» ${nOld}→${nNew}`);
        if (m && /подним/.test(m[0]) && !(nNew > nOld)) iss(`«поднимем» ${nOld}→${nNew}`);
        if (out.first.adapt == null) out.first.adapt = dayIdx;
        if (accAdapt) { document.querySelector("#sm-ok").click(); adaptN++; const nN = P.calcNorm().k; out.ev.push([dayIdx, `уточнил норму ${nOld}→${nN}`]);
          if (Math.abs(nN - nOld) < 30) iss(`уточнение без изменения нормы ${nOld}→${nN}`); const dir = Math.sign(nN - nOld); if (lastDir && dir && dir !== lastDir) flips++; if (dir) lastDir = dir;
          if (type === "ideal") idealAdapt++; }
        else document.querySelector("#sm-no").click();
      } else if (/Вес стоит 3 недели/.test(t)) {
        platN++; if (out.first.plat == null) out.first.plat = dayIdx;
        const re = document.querySelector("#sm-re"); if (re && accShift) { re.click(); out.ev.push([dayIdx, "плато → пересчитал план"]); } else document.querySelector("#sm-hide").click();
      } else if (/на дефиците/.test(t) && document.querySelector("#sm-brk")) {
        if (out.first.brk == null) out.first.brk = dayIdx;
        if (accBrk) { document.querySelector("#sm-brk").click(); brkN++; out.ev.push([dayIdx, "неделя на поддержании"]); } else document.querySelector("#sm-brk-no").click();
      }
      await new Promise((r) => setTimeout(r, 0));
      try { const cl = P.coachList(); for (const c of cl) { if (bad.test(c.t + c.x)) iss("совет: мусор " + c.t); if (/^pace-down/.test(c.key) && type === "ideal") behindIdeal += 0; } } catch (e) { iss("советы: " + e.message); }
    }
    // норма дня и проверки безопасности
    const cn = P.calcNorm(), dn = P.dayNorm(k), floor = Math.max(cn.bmr * 0.9, sex === "f" ? 1200 : 1500);
    if (!S().plan || S().plan.type !== "lose") { /* после цели */ }
    else {
      if (cn.k < floor - 10) iss(`норма ${cn.k} ниже безопасной ${Math.round(floor)}`);
      if (dn < Math.min(cn.k, floor) - 10) iss(`норма дня ${dn} ниже безопасной ${Math.round(floor)}`);
      const brk = S().plan.brk && k >= S().plan.brk.from && k < S().plan.brk.to;
      if (!brk && cn.k > cn.tdee + 5 && cn.k > floor + 10) iss(`похудение без дефицита: норма ${cn.k}, расход ${cn.tdee}`);
      if (!brk && cn.k < cn.tdee * 0.75 - 10 && cn.k > floor + 10) iss(`дефицит больше 25%: норма ${cn.k}, расход ${cn.tdee}`);
      out.normMin = Math.min(out.normMin, cn.k); out.normMax = Math.max(out.normMax, cn.k);
    }
    // еда
    let eat = dn * adh * (1 + gauss() * 0.1);
    const wd = new RD(NOW).getDay(); if (weekend && (wd === 0 || wd === 6)) eat *= 1 + weekend;
    if (type === "strict" && dayIdx % 10 === 9) eat *= 1.5; // срыв после жёсткого дефицита
    if (R() >= skip) { NOW = D0 + dayIdx * 864e5 + 5 * 3600e3; const logged = Math.round(eat * (1 - under)); S().days[k] = [{ id: "e" + dayIdx, n: "Обед", g: 400, k: logged, p: logged * 0.075, f: logged * 0.033, c: logged * 0.1, meal: "lunch", t: NOW, src: "manual" }]; }
    P.save();
    // тело
    const adapt = ad && dayIdx > 42 ? 1 - ad : 1;
    wTrue += (eat - realTdee(wTrue) * adapt) / 7700;
  }
  const pi = S().plan ? P.planInfo() : null;
  const kwP = pl0.kw, elapsedW = dayIdx / 7, planned = Math.min(w0 - target, kwP * elapsedW), ratio = planned > 0 ? (w0 - wTrue) / planned : 1;
  Object.assign(out, { ratio: +ratio.toFixed(2), flips, idealAdapt, reached, days: dayIdx, wEnd: +wTrue.toFixed(1), adaptN, platN, brkN, behindIdeal, wrongIdeal, behindTotal, aheadN, lastCheck, nEnd: P.calcNorm().k, planWeeksEnd: pi ? +pi.weeks.toFixed(1) : null });
  if (!V) delete out.ev;
  window.Date = RD;
  return out;
}"""

ISS = 0; rows = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(r):
        u = r.request.url
        if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "gstatic" in u or "jsdelivr" in u: return r.abort()
        return r.continue_()
    pg.route("**/*", h)
    pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    for i in range(N):
        try: r = pg.evaluate(SIM, {"seed": SEED, "idx": i, "V": V})
        except Exception as e: r = {"type": "?", "issues": ["исключение " + str(e)[:300]]}
        if errs: r.setdefault("issues", []).append("ошибка " + errs[0][:200]); errs.clear()
        rows.append(r)
        if r.get("issues"):
            ISS += 1
            if ISS <= 15: print("BAD", i, r.get("type"), r["issues"])
        if V and i < 6: print(json.dumps(r, ensure_ascii=False)[:3000])
    b.close()
json.dump(rows, open("/tmp/losesim.json", "w"), ensure_ascii=False)
# итоги по типам
from collections import defaultdict
G = defaultdict(list)
for r in rows: G[r.get("type")].append(r)
print("\nтип | людей | результат к плану (среднее) | смен направления нормы | уточнений у идеальных")
for t, L in G.items():
    L = [x for x in L if "w0" in x]
    if L: print(f"{t} | {len(L)} | {sum(x['ratio'] for x in L)/len(L):.2f} | {sum(x['flips'] for x in L)} | {sum(x['idealAdapt'] for x in L)}")
print("\nтип | людей | дошли до цели | за сколько недель (план) | уточнили норму | плато | пауза | «отстаёшь» на человека | мин. норма")
for t, L in G.items():
    L = [x for x in L if "w0" in x]
    if not L: continue
    rch = [x for x in L if x["reached"] is not None]
    wk = sum(x["reached"] / 7 for x in rch) / max(1, len(rch)); pw = sum(x["planWeeks"] for x in rch) / max(1, len(rch))
    print(f"{t} | {len(L)} | {len(rch)} | {wk:.1f} ({pw:.1f}) | {sum(1 for x in L if x['adaptN'])} | {sum(1 for x in L if x['platN'])} | {sum(1 for x in L if x['brkN'])} | {sum(x['behindTotal'] for x in L)/len(L):.1f} | {min(x['normMin'] for x in L)}")
ideal = [x for x in rows if x.get("type") == "ideal"]
print("идеальные: ложное «отстаёшь» после 3 недель:", sum(x["behindIdeal"] for x in ideal), " ложное «в другую сторону»:", sum(x["wrongIdeal"] for x in ideal))
print("людей", N, "ISSUES", "none" if not ISS else ISS)
