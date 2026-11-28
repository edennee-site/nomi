# 2.1.291: «Половина дня позади» под привычку. 6 типов людей × 40 дней, настоящий h17() из приложения,
# порог как на сервере (проверка сервера отдельно: tests/server/half17.mjs). Сравнение: сколько раз пришло бы раньше и теперь.
import datetime, json, random, sys
from playwright.sync_api import sync_playwright
TG = "window.Telegram={WebApp:{ready(){},expand(){},initData:'',initDataUnsafe:{},themeParams:{},colorScheme:'light',onEvent(){},offEvent(){},MainButton:{hide(){},show(){},setText(){},onClick(){},offClick(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},platform:'ios',version:'7.0',isVersionAtLeast(){return false}}};"
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 1; DAYS = 40; START = datetime.datetime(2026, 9, 1)
# приёмы: (приём, час, доля нормы)
def plan(t, r, d=0):
    if t == "two": return [("lunch", 13, .42), ("dinner", 20, .6)]
    if t == "three": return [("breakfast", 8, .25), ("lunch", 13, .35), ("dinner", 19, .42)]
    if t == "night": return [("breakfast", 22, .3), ("lunch", 22, .35), ("dinner", 22, .37)]
    if t == "forget":  # обычно 3 раза, иногда обед записывает только вечером
        lh = 21 if d % 4 == 3 else 13; return [("breakfast", 8, .25), ("lunch", lh, .35), ("dinner", 19, .42)]
    if t == "two_forget":  # 2 раза, иногда обед не записан к 17:00
        lh = 21 if d % 4 == 1 else 13; return [("snack", 10, .08), ("lunch", lh, .4), ("dinner", 20, .55)]
    if t == "small":  # ест мало весь день (не доходит до нормы)
        return [("breakfast", 8, .12), ("lunch", 13, .18), ("dinner", 19, .3)]
TYPES = ["two", "three", "night", "forget", "two_forget", "small"]
iss = []; res = {}
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(rq):
        u = rq.request.url
        if "telegram.org" in u: return rq.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return rq.abort()
        rq.continue_()
    pg.route("**/*", h); pg.clock.install(time=START); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    for t in TYPES:
        r = random.Random(SEED * 100 + TYPES.index(t))
        prof = {"name": "P", "sex": "m", "age": 30, "height": 180, "weight": 75, "goal": "gain", "steps": 0, "train": {"n": 0, "min": 60, "type": "strength"}, "manual": {"on": False, "k": 0, "p": 0, "f": 0, "c": 0}}
        pg.clock.set_fixed_time(START + datetime.timedelta(hours=9))
        pg.evaluate("(s)=>__porsiya.simTip(s)", {"v": 1, "onboarded": True, "profile": prof, "days": {}, "weights": {}, "settings": {"carry": False}})
        old = new = need = 0
        for d in range(DAYS):
            day = START + datetime.timedelta(days=d); key = day.strftime("%Y-%m-%d"); pl = plan(t, r, d)
            pg.clock.set_fixed_time(day + datetime.timedelta(hours=17))
            o = pg.evaluate("""([key, pl]) => { const P = __porsiya, S = P.state, nk = P.dayNorm(key), d0 = new Date(key + "T00:00:00");
              const L = pl.map(([m, h, f], j) => ({ id: key + j, n: "Гречка с курицей", k: Math.round(nk * f), p: Math.round(150 * f), f: 10, c: 50, g: 300, meal: m, t: +d0 + h * 3600e3 + j, src: "manual" }));
              S.days[key] = L; const now = L.filter((e) => e.t < Date.now()); const k = now.reduce((a, e) => a + e.k, 0), p = now.reduce((a, e) => a + e.p, 0);
              return { k, p, nk, np: 150, logged: now.length > 0, h17: P.h17() }; }""", [key, pl])
            if d < 14: continue  # первые 2 недели набирается история
            lowOld = o["logged"] and o["k"] < o["nk"] * .5
            H = o["h17"] if o["h17"] and o["h17"]["n"] >= 3 else None
            thr = min(.5, H["k"] * .7) if H else .5
            lowNew = o["logged"] and o["k"] < o["nk"] * thr
            old += lowOld; new += lowNew
            forgot = any(m == "lunch" and hh >= 17 for m, hh, f in pl)
            need += forgot
            if t in ("forget", "two_forget") and forgot and o["logged"] and not lowNew: iss.append(f"{t} день {d}: обед не записан, а сообщения нет (k={o['k']}/{o['nk']}, h17={H})")
        res[t] = (old, new, need, DAYS - 14)
        print(f"{t:11s} раньше {old:2d}  теперь {new:2d}  (дней, когда правда забыл обед: {need}) из {DAYS-14}")
    if res["two"][1] > 2: iss.append(f"two: ест 2 раза в день, а сообщений {res['two'][1]}")
    if res["three"][1]: iss.append("three: лишние сообщения")
    if res["small"][1] > 2: iss.append(f"small: всегда ест немного (обед не забывает), а днём сообщений {res['small'][1]}")  # 2.1.292: ему пишет вечерний итог, не дневное
    if errs: iss.append(errs[:3])
    print("ISSUES", iss if iss else "none")
    b.close()
