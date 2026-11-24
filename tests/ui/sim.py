import asyncio, json, datetime as D, sys
from playwright.async_api import async_playwright
BASE = "http://localhost:8765/"
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]

# Генератор состояния: N дней истории, вес по траектории, еда около нормы с шумом
GEN = r"""
(sc) => {
  const pad = (n) => String(n).padStart(2, "0"), dk = (d) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  let seed = sc.seed || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const now = new Date(); const start = new Date(now); start.setDate(start.getDate() - sc.days); start.setHours(12,0,0,0);
  const P = __porsiya; const S = P.state;
  Object.assign(S.profile, sc.profile); S.onboarded = true; S.profile.weight = sc.w0;
  S.days = {}; S.weights = {}; S.game = null;
  if (sc.plan) S.plan = Object.assign({ start: sc.w0, startDate: dk(start) }, sc.plan); else S.plan = null;
  const meals = [["breakfast", 0.25, 8], ["lunch", 0.35, 13], ["dinner", 0.3, 19], ["snack", 0.1, 16]];
  for (let i = 0; i <= sc.days; i++) {
    const d = new Date(start); d.setDate(d.getDate() + i); const k = dk(d);
    const frac = i / sc.days, w = Math.round((sc.w0 + (sc.w1 - sc.w0) * frac + (rnd() - 0.5) * 0.6) * 10) / 10;
    if (i % (sc.weighEvery || 7) === 0 || i === sc.days) { S.weights[k] = w; S.profile.weight = w; }
    if (sc.skip && sc.skip(i)) continue;
    if (i === sc.days && !sc.todayFood) continue;
    const n = P.calcNorm(); const target = n.k * (sc.eat || 1) * (1 + (rnd() - 0.5) * (sc.noise ?? 0.16));
    S.days[k] = meals.map(([m, f, h], j) => { const kc = target * f; const t = new Date(d); t.setHours(h, 5, 0, 0);
      return { id: k + j, n: ["Овсянка", "Курица с рисом", "Рыба с овощами", "Йогурт"][j], cat: "dish", g: 250, k: Math.round(kc),
        p: Math.round(n.p * f * (sc.pro || 1) * (0.9 + rnd() * 0.2)), f: Math.round(n.f * f), c: Math.round(n.c * f), meal: m, t: +t, src: rnd() < 0.3 ? "photo" : "manual" }; });
  }
  localStorage.setItem("porsiya.v1", JSON.stringify(S));
}
"""
DUMP = r"""
() => { const P = __porsiya, S = P.state, n = P.calcNorm(), pi = P.planInfo(), st = P.streakInfo(), A = P.achList();
  const lv = A.reduce((a,t)=>a+t.st,0);
  return { norm: n, weight: S.profile.weight, plan: S.plan, pi: pi && { kw: +pi.kw.toFixed(2), km: +pi.km.toFixed(2), end: pi.end.toISOString().slice(0,10), expected: +pi.expected.toFixed(1), cur: pi.cur, done: +pi.done.toFixed(2), diff: +pi.diff.toFixed(2), reached: pi.reached, ms: pi.ms.map(m=>[m.d.toISOString().slice(0,10), m.exp, m.ok, !!m.cur]) },
    streak: st, stages: lv, tracks: A.map(t => `${t.t}:${t.st}`).join(", ") } }
"""
SC = {
  "lose_f": dict(desc="Женщина 32, 78 кг, худеет к 68 (умеренно), 70 дней, по плану",
    profile=dict(sex="f", age=32, height=165, goal="lose", train=dict(n=2, min=45, type="mixed"), steps=7000),
    w0=78, w1=74.6, days=70, plan=dict(type="lose", target=68, pace=1)),
  "gain_m": dict(desc="Мужчина 24, 64 кг, набирает к 70, 56 дней, белок высокий",
    profile=dict(sex="m", age=24, height=180, goal="gain", train=dict(n=4, min=60, type="strength"), steps=5000),
    w0=64, w1=65.6, days=56, plan=dict(type="gain", target=70, pace=1), pro=1.1, eat=1.02),
  "wrong_dir": dict(desc="Мужчина 40, 95 кг, хочет худеть, но вес растёт, переедает",
    profile=dict(sex="m", age=40, height=178, goal="lose", train=dict(n=0, min=0, type="strength"), steps=0),
    w0=95, w1=96.4, days=42, plan=dict(type="lose", target=85, pace=1), eat=1.18),
  "skipper": dict(desc="Пропуски: заполняет через день, 30 дней",
    profile=dict(sex="f", age=27, height=170, goal="keep", train=dict(n=3, min=40, type="cardio"), steps=8000),
    w0=60, w1=60.2, days=30, skip=None, weighEvery=10),
  "reached": dict(desc="Цель достигнута раньше срока: 70→66 за 50 дней",
    profile=dict(sex="f", age=29, height=168, goal="lose", train=dict(n=3, min=50, type="mixed"), steps=9000),
    w0=70, w1=65.9, days=50, plan=dict(type="lose", target=66, pace=1)),
  "fresh": dict(desc="Новичок: 2 дня",
    profile=dict(sex="m", age=35, height=175, goal="lose", train=dict(n=0, min=0, type="strength"), steps=0),
    w0=88, w1=88, days=2, plan=dict(type="lose", target=80, pace=0), todayFood=True),
}

async def run(names):
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name in names:
            sc = SC[name]
            ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
            pg = await ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            async def h(r):
                u = r.request.url
                if "telegram.org" in u: await r.fulfill(status=200, content_type="application/javascript", body=TG); return
                if "googleapis" in u or "gstatic" in u: await r.abort(); return
                await r.continue_()
            await pg.route("**/*", h)
            await pg.clock.set_system_time(D.datetime.now().replace(hour=14, minute=0))
            await pg.goto(BASE); await pg.wait_for_timeout(1200)
            js_sc = {k: v for k, v in sc.items() if k not in ("skip", "desc")}
            skip = "(i)=>i%2===1" if name == "skipper" else "null"
            await pg.evaluate(f"(sc)=>{{sc.skip={skip}; ({GEN})(sc)}}", js_sc)
            await pg.reload(); await pg.wait_for_timeout(1800)
            await pg.evaluate("document.querySelectorAll('.celeb,.ach-ban').forEach(e=>e.remove())")
            d = await pg.evaluate(DUMP)
            print(f"\n### {name}: {sc['desc']}")
            print(json.dumps(d, ensure_ascii=False, default=str)[:1800])
            await pg.screenshot(path=f"/home/claude/ptest/sim-{name}-today.png")
            if await pg.query_selector("#t-goal"):
                await pg.click("#t-goal"); await pg.wait_for_timeout(900)
                await pg.screenshot(path=f"/home/claude/ptest/sim-{name}-goal.png")
                print("goal sheet:", (await pg.inner_text("#sheet"))[:500].replace("\n", " | "))
                await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(700)
            if await pg.query_selector("[data-check]"):
                await pg.click("[data-check]"); await pg.wait_for_timeout(900)
                print("check sheet:", (await pg.inner_text("#sheet"))[:500].replace("\n", " | "))
                await pg.screenshot(path=f"/home/claude/ptest/sim-{name}-check.png")
                await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(700)
            await pg.click("#t-streak"); await pg.wait_for_timeout(1000)
            await pg.screenshot(path=f"/home/claude/ptest/sim-{name}-rewards.png", full_page=False)
            print("rewards:", (await pg.inner_text("#sheet"))[:700].replace("\n", " | "))
            await pg.evaluate("Telegram.WebApp.BackButton._f && Telegram.WebApp.BackButton._f()"); await pg.wait_for_timeout(700)
            await pg.click(".tab[data-tab=history]"); await pg.wait_for_timeout(1300)
            await pg.screenshot(path=f"/home/claude/ptest/sim-{name}-hist.png", full_page=True)
            print("ERR:", errs)
            await ctx.close()
        await b.close()

asyncio.run(run(sys.argv[1:] or list(SC)))
