# Долгая жизнь 100 человек (2.1.274): как часто и кому приложение говорит «часто выше/ниже нормы».
# Каждый вечер берём совет дня так же, как приложение (coachPick + отметка «показан»), 120 дней.
# Ждём: у тех, кто держит норму или колеблется вокруг неё, таких советов нет; у переедающих и недоедающих есть, но не чаще раза в неделю и только в нужную сторону.
import datetime, json, random, sys
from playwright.sync_api import sync_playwright
TG = "window.Telegram={WebApp:{ready(){},expand(){},initData:'',initDataUnsafe:{},themeParams:{},colorScheme:'light',onEvent(){},offEvent(){},MainButton:{hide(){},show(){},setText(){},onClick(){},offClick(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},platform:'ios',version:'7.0',isVersionAtLeast(){return false}}};"
N = int(sys.argv[1]) if len(sys.argv) > 1 else 100; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1; DAYS = 120
START = datetime.datetime(2026, 8, 1)
TYPES = ["ideal", "wobble", "over", "over_mild", "under", "weekend", "underlog", "irregular", "lose_hard", "binge", "swing"]
def persona(i):
    r = random.Random(SEED * 1000 + i); t = TYPES[i % len(TYPES)]
    goal = r.choice(["lose", "gain", "keep"]) if t != "lose_hard" else "lose"
    man = r.random() < 0.15
    prof = {"name": "P", "sex": r.choice("mf"), "age": r.randint(18, 55), "height": r.randint(155, 192), "weight": round(r.uniform(52, 100), 1), "goal": goal, "steps": 0,
            "train": {"n": r.choice([0, 0, 3]), "min": 60, "type": "strength"}, "manual": {"on": man, "k": r.randint(1700, 2800) if man else 0, "p": 120, "f": 70, "c": 250}}
    return {"t": t, "r": r, "prof": prof, "goal": "man" if man else goal}
def factor(p, day):
    r, t, dow = p["r"], p["t"], day.weekday()
    if t == "ideal": return r.uniform(0.95, 1.05)
    if t == "wobble": return r.uniform(0.82, 1.18)
    if t == "over": return r.uniform(1.12, 1.4) if r.random() < 0.75 else r.uniform(0.95, 1.05)
    if t == "over_mild": return r.uniform(1.12, 1.25) if r.random() < 0.25 else r.uniform(0.93, 1.03)
    if t == "under": return r.uniform(0.55, 0.78) if r.random() < 0.7 else r.uniform(0.9, 1.0)
    if t == "weekend": return r.uniform(1.25, 1.5) if dow >= 5 else r.uniform(0.92, 1.0)
    if t == "underlog": return r.uniform(0.3, 0.5) if r.random() < 0.4 else r.uniform(0.95, 1.05)
    if t == "irregular": return r.uniform(0.85, 1.15)
    if t == "lose_hard": return r.uniform(0.6, 0.75)
    if t == "swing": return r.uniform(0.35, 0.55) if r.random() < 0.45 else r.uniform(1.4, 1.8)
    if t == "binge": return r.uniform(1.6, 2.0) if r.random() < 0.08 else r.uniform(0.95, 1.03)
iss = []; stats = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(rq):
        u = rq.request.url
        if "telegram.org" in u: return rq.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return rq.abort()
        rq.continue_()
    pg.route("**/*", h); pg.clock.install(time=START); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    for i in range(N):
        p = persona(i); r = p["r"]
        pg.clock.set_fixed_time(START + datetime.timedelta(hours=20))
        pg.evaluate("(s)=>{__porsiya.simTip(s); __porsiya.state.settings.coach = {}; }", {"v": 1, "onboarded": True, "profile": p["prof"], "days": {}, "weights": {}, "settings": {"carry": False, "patSeen": {"x": "x"}}})
        shown = []; truth = []
        for d in range(DAYS):
            day = START + datetime.timedelta(days=d); key = day.strftime("%Y-%m-%d")
            skip = (p["t"] == "irregular" and r.random() < 0.35)
            f = factor(p, day)
            meals = 1 if (p["t"] == "underlog" and f < 0.6) else 3
            pg.clock.set_fixed_time(day + datetime.timedelta(hours=21))
            res = pg.evaluate("""([key, f, meals, skip]) => { const P = __porsiya, S = P.state;
              if (!skip) { const nk = P.dayNorm(key), ms = ["breakfast", "lunch", "dinner"].slice(0, meals); S.days[key] = ms.map((m, j) => ({ id: key + j, n: "Гречка с курицей", k: Math.round(nk * f / meals), p: 30, f: 10, c: 50, g: 300, meal: m, t: Date.now() - (3 - j) * 3600e3, src: "manual" })); }
              const m = P.coachPick(); let out = null;
              if (m) { const cd = (S.settings.coach = S.settings.coach || {}); const d = new Date(); d.setDate(d.getDate() + m.cd); cd[m.key] = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); out = [m.key, m.t, m.x]; }
              return out; }""", [key, f, meals, skip])
            if res and res[0] in ("pato", "patu", "patsw", "week"): shown.append((d, res[0], res[2]))
        st = stats.setdefault(p["t"], {"people": 0, "pato": 0, "patu": 0, "patsw": 0, "week": 0})
        st["people"] += 1
        for d, k, x in shown: st[k] += 1
        pat = [(d, k) for d, k, x in shown if k in ("pato", "patu", "patsw")]
        for j in range(1, len(pat)):
            if pat[j][0] - pat[j - 1][0] < 7: iss.append(f"№{i} {p['t']}: про норму чаще раза в неделю")
        ks = set(k for d, k in pat)
        if p["t"] in ("ideal", "weekend") and pat: iss.append(f"№{i} {p['t']} {p['goal']}: лишнее «{[x for d, k, x in shown if k != 'week'][0][:60]}»")
        if p["t"] in ("over_mild", "binge", "wobble") and len(pat) > 8: iss.append(f"№{i} {p['t']} {p['goal']}: слишком часто ({len(pat)} за 120 дней) при почти ровном питании")
        if p["t"] == "over" and "patu" in ks: iss.append(f"№{i} over: сказали «ниже нормы»")
        if p["t"] in ("under", "lose_hard") and "pato" in ks: iss.append(f"№{i} {p['t']}: сказали «выше нормы»")
        if p["t"] in ("over",) and "pato" not in ks: iss.append(f"№{i} over {p['goal']}: ни разу не сказали про перебор")
        if p["t"] in ("under", "lose_hard") and "patu" not in ks: iss.append(f"№{i} {p['t']} {p['goal']}: ни разу не сказали про недобор")
        sw = [d for d, k, x in shown if k == "patsw"]
        if p["t"] == "swing" and not sw and "pato" not in ks and "patu" not in ks: iss.append(f"№{i} swing {p['goal']}: ни разу не сказали про скачки")
        if p["t"] in ("ideal", "wobble", "weekend", "binge", "over_mild", "underlog") and sw: iss.append(f"№{i} {p['t']}: лишнее «скачут»")
        for j in range(1, len(sw)):
            if sw[j] - sw[j - 1] < 14: iss.append(f"№{i}: «скачут» чаще раза в 2 недели")
        if p["t"] == "underlog" and pat: iss.append(f"№{i} underlog: недозапись приняли за недобор «{shown[0][2][:50]}»")
        if i < 10 or (shown and i % 17 == 0): print(f"№{i} {p['t']:9} {p['goal']:4}:", "; ".join(f"д{d} {k}" for d, k, x in shown[:6]), "|", shown[0][2][:110] if shown else "")
    if errs: iss.append(errs[:2])
    b.close()
print("по типам (советов за 120 дней на человека):")
for t, st in stats.items(): print(f"  {t:9}", {k: round(v / st['people'], 1) for k, v in st.items() if k != 'people'})
print("ISSUES", iss[:20] if iss else "none", len(iss))
