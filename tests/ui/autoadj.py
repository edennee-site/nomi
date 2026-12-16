# Автонастройка цели: 9 месяцев жизни людей с набором и похудением через настоящую логику приложения.
# Тело моделируется отдельно (настоящий расход = расчётный × f, вода ±0,3–0,5 кг, люди едят норму × adh).
# Проверяет:
#  - каждое изменение калорий/темпа ботом идёт в верную сторону по НАСТОЯЩЕМУ темпу тела за 4 недели (не по шуму воды);
#  - норма похудения не ниже безопасного минимума, поправка ±300, темп 0..2, дефицит ≥150 / профицит ≥100 после поправки бота;
#  - решения не чаще раза в 28 дней, не в первые 28 дней цели, не в 28 дней после паузы;
#  - если человек сам ест мимо нормы (и записывает это), норма в эту сторону не меняется (кроме слишком быстрого темпа);
#  - нет качелей (поправка меняет направление не больше раза), нет мусора в плашках, нет ошибок страницы.
# python3 autoadj.py [людей] [зерно] [v]
import sys, json
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 26
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1
V = len(sys.argv) > 3
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]

SIM = r"""async ({seed, idx, V}) => {
  let s = seed * 7919 + idx * 104729 + 17; const R = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const pick = (a) => a[Math.floor(R() * a.length)], rr = (a, b) => a + (b - a) * R(), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) / 0.707; };
  const P = __porsiya, RD = window.__RD || (window.__RD = Date);
  let NOW = 0; class FD extends RD { constructor(...a) { if (a.length === 0) super(NOW); else super(...a); } static now() { return NOW; } }
  window.Date = FD;
  const key = (t) => { const d = new RD(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  // f: настоящий расход / расчётный; adh: сколько ест от нормы; log: записывает ли еду
  const TYPES = {
    gainIdeal: { g: 1, f: [0.98, 1.02], adh: 1 }, gainLowTdee: { g: 1, f: [0.86, 0.9], adh: 1 }, gainHighTdee: { g: 1, f: [1.1, 1.14], adh: 1 },
    gainOvereat: { g: 1, f: [0.98, 1.02], adh: 1.13 }, gainUndereat: { g: 1, f: [0.98, 1.02], adh: 0.86 }, gainFast2: { g: 1, f: [0.88, 0.92], adh: 1, pace: 2 },
    gainNoLog: { g: 1, f: [0.88, 1.12], adh: 1, nolog: 1 },
    loseIdeal: { g: 0, f: [0.98, 1.02], adh: 1 }, loseLowTdee: { g: 0, f: [0.86, 0.9], adh: 1 }, loseHighTdee: { g: 0, f: [1.12, 1.18], adh: 1 },
    loseOvereat: { g: 0, f: [0.98, 1.02], adh: 1.12 }, loseStrict: { g: 0, f: [0.98, 1.02], adh: 0.72 }, loseNoLog: { g: 0, f: [0.86, 1.14], adh: 1, nolog: 1 },
  };
  const names = Object.keys(TYPES), type = names[idx % names.length], T = TYPES[type], gain = !!T.g;
  const sex = R() < 0.55 ? "f" : "m", age = Math.round(rr(19, 55)), height = Math.round(sex === "f" ? rr(155, 178) : rr(166, 190));
  const w0 = Math.round((gain ? rr(sex === "f" ? 50 : 60, sex === "f" ? 64 : 78) : rr(sex === "f" ? 68 : 82, sex === "f" ? 95 : 115)) * 10) / 10;
  const target = gain ? Math.round(w0 + rr(5, 9)) : Math.round(w0 - rr(8, 16));
  const pace = T.pace != null ? T.pace : pick([0, 1, 1, 2]);
  const train = gain || R() < 0.4 ? { n: pick([2, 3, 4]), min: 60, type: pick(["strength", "mixed"]) } : { n: 0, min: 60, type: "strength" };
  let D0 = new RD(2027, 0, 4, 8, 0); /* после 01.12.2026: тренировки по новой формуле */ D0 = +D0 + Math.floor(R() * 60) * 864e5; NOW = D0;
  const startK = key(D0);
  const st = { v: 2, onboarded: true, profile: { name: "Тест", sex, age, height, weight: w0, goal: gain ? "gain" : "lose", train, steps: 0 }, settings: { carry: false },
    plan: { type: gain ? "gain" : "lose", start: w0, startDate: startK, target, pace }, days: {}, weights: { [startK]: w0 }, my: [], combos: [] };
  P.simTip(st); P.save(); P.show("today");
  const S = () => P.state;
  const f = rr(T.f[0], T.f[1]);
  const realTdee = (w) => { const bmr = 10 * w + 6.25 * height - 5 * age + (sex === "f" ? -161 : 5); const tr = (train.n * train.min * ({ strength: 3, cardio: 6, mixed: 4.5 })[train.type] * 3.5 * w) / 200 / 7; return (bmr * 1.2 + tr) * f; };
  const out = { type, sex, w0, target, pace, f: +f.toFixed(2), issues: [], asks: [], acts: [], kmin: 1e9, kmax: -1e9, flips: 0, reached: null, days: 0 };
  const iss = (m) => { if (out.issues.length < 8) out.issues.push(m); };
  const bad = /NaN|undefined|Infinity|\[object/;
  const hist = []; // настоящий вес по дням
  let water = 0, wTrue = w0, lastAuto = null, prev = { kadj: 0, pace }, lastDir = 0, brkEnd = null;
  for (let dayIdx = 0; dayIdx < 270; dayIdx++) {
    NOW = D0 + dayIdx * 864e5; const k = key(NOW); P.toToday();
    water += gauss() * 0.25 - water * 0.35;
    if (dayIdx > 0 && dayIdx % 2 === 0) { const wm = Math.round((wTrue + water) * 10) / 10; S().weights[k] = wm; S().profile.weight = wm; P.save(); }
    const before = S().plan ? { kadj: S().plan.kadj || 0, pace: S().plan.pace, auto: S().plan.auto } : null;
    P.refreshAll(); await new Promise((r) => setTimeout(r, 0));
    const pl = S().plan;
    if (!pl) { out.reached = out.reached ?? dayIdx; break; }
    const note = P.auto.note();
    if (note !== null) { if (bad.test(note)) iss("мусор в плашке: " + note); }
    // проверка решения бота по настоящему телу за 28 дней
    const kadj = pl.kadj || 0, changedK = kadj !== before.kadj, changedP = pl.pace !== before.pace;
    if (pl.auto && pl.auto !== lastAuto) {
      if (lastAuto && P.dayIndex(pl.auto) - P.dayIndex(lastAuto) < 42) iss(`решения через ${P.dayIndex(pl.auto) - P.dayIndex(lastAuto)} дн.`);
      if (dayIdx < 42) iss("решение в первые 42 дня цели");
      lastAuto = pl.auto; out.acts.push([dayIdx, note || ""]);
    }
    if (changedK || changedP) {
      const h28 = hist.length >= 28 ? (hist[hist.length - 1] - hist[hist.length - 28]) / 27 * 7 : null; // кг/нед настоящего тела
      const pi = P.planInfo(), kwPlan = P.planKgWeek(Object.assign({}, pl, { pace: before.pace }));
      const sgn = gain ? 1 : -1, rate = h28 == null ? null : sgn * h28;
      const moreFood = changedK ? kadj > before.kadj : (gain ? pl.pace > before.pace : pl.pace < before.pace);
      if (rate != null) {
        // больше еды только когда тело реально отстаёт (набор) или худеет быстрее плана/безопасного; меньше еды — наоборот
        if (gain && moreFood && rate > kwPlan * 1.0) iss(`д${dayIdx}: набор, добавил еды при настоящем темпе ${rate.toFixed(2)} > плана ${kwPlan.toFixed(2)}`);
        if (gain && !moreFood && rate < kwPlan * 1.0) iss(`д${dayIdx}: набор, убрал еду при настоящем темпе ${rate.toFixed(2)} < плана ${kwPlan.toFixed(2)}`);
        if (!gain && !moreFood && rate > kwPlan * 1.0) iss(`д${dayIdx}: похудение, урезал еду при настоящем темпе ${rate.toFixed(2)} > плана ${kwPlan.toFixed(2)}`);
        if (!gain && moreFood && rate < kwPlan * 0.9 && -h28 / wTrue * 100 < 1) iss(`д${dayIdx}: похудение, добавил еды при темпе ${rate.toFixed(2)} < плана ${kwPlan.toFixed(2)}`);
      }
      if (changedK) {
        const d = Math.sign(kadj - before.kadj); if (lastDir && d !== lastDir) out.flips++; lastDir = d;
        if (T.adh !== 1 && !T.nolog) { // записывает честно и ест мимо нормы: норма в эту сторону не меняется (кроме слишком быстрого темпа)
          const fastNow = h28 != null && (gain ? h28 / wTrue * 100 >= 0.45 : -h28 / wTrue * 100 >= 0.9);
          if (!fastNow && ((T.adh > 1 && !gain && d < 0) || (T.adh < 1 && gain && d > 0) || (T.adh > 1 && gain && d < 0))) iss(`д${dayIdx}: менял норму, хотя записи объясняют (adh ${T.adh})`);
        }
      }
    }
    if (brkEnd && pl.auto && pl.auto !== before.auto && P.dayIndex(k) - P.dayIndex(brkEnd) < 42 && P.dayIndex(k) >= P.dayIndex(brkEnd)) iss("решение меньше чем через 28 дней после паузы");
    // инварианты
    const cn = P.calcNorm(), floor = P.auto.floor();
    out.kmin = Math.min(out.kmin, cn.k); out.kmax = Math.max(out.kmax, cn.k);
    if (bad.test(JSON.stringify(pl)) || !(cn.k > 0)) iss("NaN в плане/норме");
    if (!(pl.pace >= 0 && pl.pace <= 2)) iss("темп вне 0..2: " + pl.pace);
    if (!(Math.abs(kadj) <= 300)) iss("поправка вне ±300: " + kadj);
    const brkNow = (pl.brk && k >= pl.brk.from && k < pl.brk.to) || (pl.brks || []).some((b) => k >= b.from && k < b.to);
    if (!gain && cn.k < floor - 10) iss(`норма ${cn.k} ниже безопасной ${floor}`);
    if (!gain && !brkNow && kadj > 0 && cn.tdee - cn.k < 140) iss(`после поправки дефицит ${cn.tdee - cn.k}`);
    if (gain && kadj < 0 && cn.k - cn.tdee < 90) iss(`после поправки профицит ${cn.k - cn.tdee}`);
    if (pl.brk) brkEnd = pl.brk.to;
    // вопрос бота: случайный ответ
    if (pl.ask) {
      const kind = pl.ask.k; out.asks.push([dayIdx, kind]);
      if (kind === "fastgain" && pl.pace !== 2) iss("вопрос о быстром наборе при темпе " + pl.pace);
      if (kind === "limlose" && cn.k > floor + 60 && cn.k > cn.tdee * 0.75 + 60) iss(`«норма на пределе» при норме ${cn.k}, минимум ${floor}, 75% расхода ${Math.round(cn.tdee * 0.75)}`);
      if (kind === "maxgain" && kadj < 250 && cn.k < cn.tdee * 1.2 - 60) iss("«калории подняты до максимума» при поправке " + kadj + " и норме " + cn.k + " из " + Math.round(cn.tdee * 1.2));
      P.auto.resolve(R() < 0.6); P.refreshAll(); await new Promise((r) => setTimeout(r, 0));
      if (P.auto.note() !== null) { P.auto.dismiss(); }
    }
    if (P.auto.note() !== null) P.auto.dismiss();
    // карточка паузы не падает
    const sm = document.querySelector("#t-smart"); if (sm && bad.test(sm.textContent)) iss("мусор в подсказке: " + sm.textContent.slice(0, 80));
    // еда
    const dn = P.dayNorm(k), eat = dn * T.adh * (1 + gauss() * 0.06);
    if (!T.nolog && R() > 0.04) { NOW = D0 + dayIdx * 864e5 + 5 * 3600e3; const lg = Math.round(eat); S().days[k] = [{ id: "e" + dayIdx, n: "Обед", g: 400, k: lg * 0.6, p: lg * 0.045, f: lg * 0.02, c: lg * 0.06, meal: "lunch", t: NOW, src: "manual" }, { id: "f" + dayIdx, n: "Ужин", g: 300, k: lg * 0.4, p: lg * 0.03, f: lg * 0.013, c: lg * 0.04, meal: "dinner", t: NOW + 1, src: "manual" }]; }
    P.save();
    wTrue += (eat - realTdee(wTrue)) / (gain ? 7700 * 1.2 : 7700) * 1; hist.push(wTrue);
    out.days = dayIdx + 1;
    if (S().plan && P.planInfo().reached) { out.reached = dayIdx; break; }
  }
  if (out.flips > 1) iss(`поправка калорий меняла направление ${out.flips} раз`);
  out.kadjEnd = S().plan ? S().plan.kadj || 0 : null; out.paceEnd = S().plan ? S().plan.pace : null; out.wEnd = +wTrue.toFixed(1);
  out.nActs = out.acts.length; out.actTxt = out.acts.map((a) => a[1].slice(0, 40)); if (!V) delete out.acts;
  window.Date = RD;
  return out;
}"""

ISS = 0; rows = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(r):
        if "telegram.org" in r.request.url: return r.fulfill(status=200, content_type="application/javascript", body=TG)
        return r.continue_()
    pg.route("**/*", h)
    pg.goto("http://localhost:8765/?lang=ru", wait_until="load")
    pg.wait_for_function("() => window.__porsiya && window.__porsiya.auto")
    for idx in range(N):
        r = pg.evaluate(SIM, {"seed": SEED, "idx": idx, "V": V})
        rows.append(r)
        for m in r["issues"]: ISS += 1; print("ISS", idx, r["type"], f"f={r['f']} pace={r['pace']}", m)
    if errs: print("PAGE ERRORS", errs[:3]); ISS += len(errs)
    b.close()
by = {}
for r in rows: by.setdefault(r["type"], []).append(r)
for t, rs in by.items():
    print(f"{t:13} n={len(rs)} решений={sum(r['nActs'] for r in rs):2} вопросов={sum(len(r['asks']) for r in rs):2} поправка={[r['kadjEnd'] for r in rs]} темп={[str(r['pace'])+'→'+str(r['paceEnd']) for r in rs]} цель={sum(1 for r in rs if r['reached'] is not None)}/{len(rs)}")
    from collections import Counter
    c = Counter([a[1] for r in rs for a in r['asks']] + [x or '(вопрос)' for r in rs for x in r['actTxt']])
    print('      ', dict(c))
if V:
    for r in rows:
        print(r["type"], "f", r["f"], "asks", r["asks"]); [print("   ", a[0], a[1][:90]) for a in r.get("acts", [])]
print("ISSUES none" if ISS == 0 else f"ISSUES {ISS}")
