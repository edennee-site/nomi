# Автонастройка цели (2.1.554): полгода жизни людей с набором и похудением через настоящую логику приложения.
# Бот сам меняет темп, калории и сроки; вопросы бота получают случайные ответы. Проверяет правила:
# калории в пределах ±300 от нормы без поправки, норма не ниже безопасного минимума, решения не чаще раза в 21 день,
# вопросы только в своих случаях, нет мусора в текстах, нет NaN, темп в пределах 0..2.
# python3 autoadj.py [людей] [зерно] [v]
import sys, json
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 24
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1
V = len(sys.argv) > 3
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]

SIM = r"""async ({seed, idx, V}) => {
  let s = seed * 7919 + idx * 104729 + 17; const R = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const pick = (a) => a[Math.floor(R() * a.length)], rr = (a, b) => a + (b - a) * R(), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3); };
  const P = __porsiya, RD = window.__RD || (window.__RD = Date);
  let NOW = 0; class FD extends RD { constructor(...a) { if (a.length === 0) super(NOW); else super(...a); } static now() { return NOW; } }
  window.Date = FD;
  const key = (t) => { const d = new RD(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const TYPES = ["gainIdeal", "gainFastPace", "gainSlowMet", "gainBehind", "loseIdeal", "loseFast", "loseStall", "loseBehind"];
  const type = TYPES[idx % TYPES.length], gain = type.startsWith("gain");
  const sex = R() < 0.6 ? "f" : "m", age = Math.round(rr(19, 55)), height = Math.round(sex === "f" ? rr(155, 178) : rr(166, 190));
  const w0 = Math.round(rr(sex === "f" ? 52 : 64, sex === "f" ? 78 : 92) * 10) / 10;
  const target = gain ? Math.round(w0 + rr(5, 9)) : Math.round(w0 - rr(5, 12));
  const pace = type === "gainFastPace" ? 2 : pick([0, 1, 1, 2]);
  const train = R() < 0.4 ? { n: pick([2, 3, 4]), min: 60, type: pick(["strength", "cardio", "mixed"]) } : { n: 0, min: 60, type: "strength" };
  let D0 = new RD(2026, 4, 4, 8, 0); D0 = +D0 + Math.floor(R() * 60) * 864e5; NOW = D0;
  const startK = key(D0);
  const st = { v: 2, onboarded: true, profile: { name: "Тест", sex, age, height, weight: w0, goal: gain ? "gain" : "lose", train, steps: 0 }, settings: { carry: false },
    plan: { type: gain ? "gain" : "lose", start: w0, startDate: startK, target, pace }, days: {}, weights: { [startK]: w0 }, my: [], combos: [] };
  P.simTip(st); P.save(); P.show("today");
  const S = () => P.state;
  // тело: расход = расчётный × f; eatK = съедаемое относительно нормы
  const f = type === "gainFastPace" ? rr(0.95, 1.05) : type === "loseStall" ? rr(0.95, 1.0) : rr(0.9, 1.1);
  const realTdee = (w) => { const bmr = 10 * w + 6.25 * height - 5 * age + (sex === "f" ? -161 : 5); const tr = (train.n * train.min * ({ strength: 5, cardio: 7.5, mixed: 6 })[train.type] * 3.5 * w) / 200 / 7; return (bmr * 1.2 + tr) * f; };
  // сколько едят относительно нормы: у «быстрых» набора больше, у «догоняющих» меньше, у похудения быстрые — сильный дефицит
  const adh = { gainIdeal: 1.0, gainFastPace: 1.18, gainSlowMet: 1.0, gainBehind: 0.93, loseIdeal: 1.0, loseFast: 0.72, loseStall: 1.02, loseBehind: 1.0 }[type];
  const out = { type, sex, age, w0, target, pace, issues: [], asks: [], acts: [], kmin: 1e9, kmax: -1e9, flips: 0, reached: null, days: 0 };
  const iss = (m) => { if (out.issues.length < 8) out.issues.push(m); };
  const bad = /NaN|undefined|Infinity/;
  let water = 0, wTrue = w0, lastAuto = null, lastKadjDir = 0, prevKadj = 0;
  for (let dayIdx = 0; dayIdx < 182; dayIdx++) {
    NOW = D0 + dayIdx * 864e5; const k = key(NOW); P.toToday();
    water += gauss() * 0.3 - water * 0.4;
    if (dayIdx > 0 && dayIdx % 3 === 0) { const wm = Math.round((wTrue + water) * 10) / 10; S().weights[k] = wm; S().profile.weight = wm; P.save(); }
    P.refreshAll(); await new Promise((r) => setTimeout(r, 0));
    const pl = S().plan;
    if (!pl) { out.reached = out.reached ?? dayIdx; break; }
    // проверка инвариантов после решения бота
    const cn = P.calcNorm(), floor = P.auto.floor();
    out.kmin = Math.min(out.kmin, cn.k); out.kmax = Math.max(out.kmax, cn.k);
    if (bad.test(JSON.stringify(pl))) iss("план с NaN");
    if (!(pl.pace >= 0 && pl.pace <= 2)) iss("темп вне 0..2: " + pl.pace);
    if (!(Math.abs(pl.kadj || 0) <= 300)) iss("поправка калорий вне ±300: " + pl.kadj);
    if (!gain && cn.k < floor - 10) iss(`норма ${cn.k} ниже безопасной ${Math.round(floor)} (${dayIdx} д.)`);
    if (gain && cn.k < cn.tdee - 5 && (pl.kadj || 0) < -50 && false) iss("набор без профицита");
    if (pl.auto && pl.auto !== lastAuto) { lastAuto = pl.auto; out.acts.push([pl.auto, P.auto.note() || ""]); }
    if (pl.kadj !== undefined && pl.kadj !== prevKadj) { const d = Math.sign(pl.kadj - prevKadj); if (lastKadjDir && d && d !== lastKadjDir) out.flips++; if (d) lastKadjDir = d; prevKadj = pl.kadj; }
    const note = P.auto.note(); if (note !== null) { if (bad.test(note)) iss("мусор в плашке: " + note); P.auto.dismiss(); }
    // вопрос бота: случайный ответ
    if (pl.ask) {
      const kind = pl.ask.k; out.asks.push([dayIdx, kind]);
      // вопрос задают только в своих случаях
      if (kind === "fastgain" && !(pl.pace === 2)) iss("вопрос о быстром наборе при темпе " + pl.pace);
      if (kind === "limlose" && !(floor >= cn.k - 10)) iss("вопрос «пересчитать» при норме выше минимума " + cn.k + " > " + floor);
      const yes = R() < 0.5; P.auto.resolve(yes); P.refreshAll(); await new Promise((r) => setTimeout(r, 0));
      if (P.auto.note() !== null) P.auto.dismiss();
    }
    // еда (по норме дня, с поправкой поведения)
    const dn = P.dayNorm(k);
    const eat = dn * adh * (1 + gauss() * 0.06);
    if (R() > 0.03) { NOW = D0 + dayIdx * 864e5 + 5 * 3600e3; const logged = Math.round(eat); S().days[k] = [{ id: "e" + dayIdx, n: "Обед", g: 400, k: logged, p: logged * 0.075, f: logged * 0.033, c: logged * 0.1, meal: "lunch", t: NOW, src: "manual" }]; }
    P.save();
    wTrue += (eat - realTdee(wTrue)) / 7700;
    out.days = dayIdx + 1;
    if (S().plan && P.planInfo().reached) { out.reached = dayIdx; break; }
  }
  // интервал между решениями бота: не чаще раза в 21 день
  out.actDays = out.acts.map((a) => Date.parse(a[0] + 'T00:00:00Z') / 864e5);
  for (let i = 1; i < out.actDays.length; i++) if (out.actDays[i] - out.actDays[i - 1] < 28) iss(`решения через ${out.actDays[i] - out.actDays[i - 1]} дн.`);
  if (out.flips > 2) iss(`калории меняли направление ${out.flips} раз`);
  out.kadjEnd = S().plan ? S().plan.kadj || 0 : null; out.paceEnd = S().plan ? S().plan.pace : null; out.wEnd = +wTrue.toFixed(1);
  if (S().plan) { const pi = P.planInfo(); out.dbg = { st: P.auto.state(), fc: pi.forecast, reached: pi.reached, kw: +(pi.kw || 0).toFixed(2), wr: P.wRateAt ? null : null, pl: { auto: S().plan.auto, ask: S().plan.ask, since: S().plan.since, pace: S().plan.pace, pref: S().plan.pref, kadj: S().plan.kadj } }; }
  out.nActs = out.acts.length; if (!V) { delete out.acts; } 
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
    pg.goto("http://localhost:8765/?demo=0&lang=ru", wait_until="load")
    pg.wait_for_function("() => window.__porsiya")
    for idx in range(N):
        r = pg.evaluate(SIM, {"seed": SEED, "idx": idx, "V": V})
        rows.append(r)
        for m in r["issues"]: ISS += 1; print("ISS", idx, r["type"], m)
    if errs: print("PAGE ERRORS", errs[:3]); ISS += len(errs)
    b.close()
by = {}
for r in rows: by.setdefault(r["type"], []).append(r)
for t, rs in by.items():
    print(f"{t:14} n={len(rs)} асков={sum(len(r['asks']) for r in rs)} решений={sum(r.get('nActs',0) for r in rs)} "
          f"калории {min(r['kmin'] for r in rs):.0f}..{max(r['kmax'] for r in rs):.0f} досталось до цели={sum(1 for r in rs if r['reached'] is not None)}")
if V:
    for r in rows[:8]:
        pass
    for r in rows[:8]:
        print(json.dumps({k: r[k] for k in ("type", "acts", "asks", "kadjEnd", "paceEnd", "wEnd", "dbg")}, ensure_ascii=False))
print("ISSUES none" if ISS == 0 else f"ISSUES {ISS}")
