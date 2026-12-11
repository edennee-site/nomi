# Набор на остаток для набора массы (2.1.274): продукты складываются в один приём пищи на весь остаток калорий.
import datetime, json, random, sys
from playwright.sync_api import sync_playwright
TG = "window.Telegram={WebApp:{ready(){},expand(){},initData:'',initDataUnsafe:{},themeParams:{},colorScheme:'light',onEvent(){},offEvent(){},MainButton:{hide(){},show(){},setText(){},onClick(){},offClick(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},platform:'ios',version:'7.0',isVersionAtLeast(){return false}}};"
END = datetime.datetime(2026, 11, 27)
iss = []; out = []; SAMPLES = []
def bad(*a): iss.append(" | ".join(str(x) for x in a))
FOOD = {  # на 100 г
 "Гречка варёная": (110, 4.2, 1.1, 21.3, 200, "grain"), "Куриная грудка отварная": (137, 29.8, 1.8, 0.5, 150, "meat"), "Хлеб поджаристый": (300, 9, 4, 58, 40, "bread"),
 "Рис варёный": (130, 2.7, 0.3, 28, 180, "grain"), "Яйцо варёное": (155, 12.6, 10.6, 1.1, 100, "egg"), "Творог 5%": (121, 17, 5, 1.8, 150, "milk"),
 "Банан": (89, 1.1, 0.3, 22.8, 120, "fruit"), "Овсянка": (88, 3, 1.7, 15, 250, "grain"), "Говядина тушёная": (232, 16.8, 18.3, 0, 150, "meat"), "Сыр": (350, 25, 27, 0, 30, "milk")}
def ent(i, n, g, hh, d, meal):
    k, p, f, c, _, cat = FOOD[n]; m = g / 100
    return {"id": "e%d" % i, "n": n, "k": round(k * m), "p": round(p * m, 1), "f": round(f * m, 1), "c": round(c * m, 1), "g": g, "meal": meal, "cat": cat, "ok": 1, "src": "photo",
            "t": int((d + datetime.timedelta(hours=hh)).timestamp() * 1000)}
def state(goal, today, hist=True, w=72):
    days = {}; i = [0]
    if hist:
        for off in range(1, 20):
            d = END - datetime.timedelta(days=off); key = d.strftime("%Y-%m-%d"); L = []
            for n, g, hh, m in (("Гречка варёная", 250, 13, "lunch"), ("Куриная грудка отварная", 200, 13, "lunch"), ("Хлеб поджаристый", 40, 19, "dinner"), ("Творог 5%", 150, 9, "breakfast"), ("Овсянка", 250, 8, "breakfast")):
                i[0] += 1; L.append(ent(i[0], n, g, hh, d, m))
            days[key] = L
    key = END.strftime("%Y-%m-%d"); L = []
    for n, g, hh, m in today: i[0] += 1; L.append(ent(i[0], n, g, hh, END, m))
    if L: days[key] = L
    prof = {"name": "A", "sex": "m", "age": 26, "height": 180, "weight": w, "goal": goal, "steps": 0, "train": {"n": 3, "min": 60, "type": "strength"}, "manual": {"on": False, "k": 0, "p": 0, "f": 0, "c": 0}}
    return {"v": 1, "onboarded": True, "profile": prof, "days": days, "weights": {}, "settings": {"carry": False, "patSeen": {"x": "x"}}}
# разные дни: сколько уже съедено
CASES = [
 ("мой случай: белок закрыт, жиров чуть", "gain", [("Творог 5%", 300, 9, "breakfast"), ("Куриная грудка отварная", 300, 13, "lunch"), ("Яйцо варёное", 200, 13, "lunch"), ("Говядина тушёная", 150, 16, "lunch"), ("Гречка варёная", 200, 13, "lunch")], 19),
 ("белка не хватает, ужина нет", "gain", [("Овсянка", 300, 8, "breakfast"), ("Банан", 120, 11, "snack")], 19),
 ("ужин уже был, много осталось", "gain", [("Овсянка", 250, 8, "breakfast"), ("Гречка варёная", 250, 13, "lunch"), ("Куриная грудка отварная", 150, 13, "lunch"), ("Рис варёный", 150, 19, "dinner")], 20),
 ("осталось около 300", "gain", [("Овсянка", 400, 8, "breakfast"), ("Гречка варёная", 400, 13, "lunch"), ("Куриная грудка отварная", 300, 13, "lunch"), ("Творог 5%", 300, 17, "snack"), ("Хлеб поджаристый", 120, 19, "dinner"), ("Банан", 240, 19, "dinner")], 20),
 ("новичок без истории", "gain", [("Овсянка", 250, 8, "breakfast")], 19),
 ("похудение: без набора", "lose", [("Овсянка", 250, 8, "breakfast")], 19),
 ("поддержание: без набора", "keep", [("Овсянка", 250, 8, "breakfast")], 19),
 ("набор, днём 15:00: списка нет", "gain", [("Овсянка", 250, 8, "breakfast")], 15),
]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    def h(r):
        u = r.request.url
        if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return r.abort()
        r.continue_()
    pg.route("**/*", h); pg.clock.install(time=END + datetime.timedelta(hours=12)); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    def run(name, goal, today, hh, hist=True, w=72, show=True):
        pg.clock.set_fixed_time(END + datetime.timedelta(hours=hh, minutes=30))
        R = pg.evaluate("(s)=>__porsiya.simTip(s)", state(goal, today, hist, w))
        nm, t, kN = R["nm"], R["t"], R["kN"]; kL = kN - t["k"]; pL = nm["p"] - t["p"]; fL = nm["f"] - t["f"]; cL = nm["c"] - t["c"]
        if show: out.append(f"\n== {name}: осталось {round(kL)} ккал, белка {round(pL)} г, жиров {round(fL)} г\n{R['title']}\n{R['text']}\n" + "\n".join(R["shown"]))
        rows = R["rows"]
        if R["meal"]:
            if goal != "gain": bad(name, "набор не на наборе массы")
            sk = sum(x["k"] for x in rows); sf = sum(x["F"] for x in rows)
            if not (len(rows) in (2, 3)): bad(name, "продуктов", len(rows))
            if sk > kL * 1.05 + 10: bad(name, "набор больше остатка", sk, kL)
            if sk < kL * (0.75 if kL <= 850 else 0.6) and kL <= 1000 and fL >= 10 and cL >= 80: bad(name, "набор сильно меньше остатка", sk, kL)
            if sf > max(0, fL) + 6.5: bad(name, "жиров больше остатка", sf, fL)
            if sum(x["P"] for x in rows) > max(pL, 0) + 40 and pL >= 15: bad(name, "белка в наборе намного больше нужного", round(sum(x["P"] for x in rows)), round(pL))
            if pL < 15 and any(x["P"] * 4 / max(1, x["k"]) > 0.5 and x["k"] > 120 for x in rows): bad(name, "белок закрыт, а советуем белковое", rows)
            if not R["shown"][-1].startswith("Вместе около"): bad(name, "нет итога", R["shown"])
            if not (R["text"].replace("\u00a0", " ").endswith("Для ужина отлично подойдёт:") or R["text"].endswith("Чтобы добрать:") or R["text"].endswith(", например:") or ("на ужин." in R["text"] and R["text"].endswith("Отлично подойдёт:"))): bad(name, "подпись", R["text"])
            ws = [x["n"].lower()[:4] for x in rows]
            if len(set(ws)) != len(ws): bad(name, "одна основа дважды", ws)
            for x in rows:
                if x["g"] > 450: bad(name, "порция огромная", x)
            import re as _re
            FR = _re.compile(r"апельсин|яблок|груш|банан|мандарин|киви|грейпфрут|хурм|виноград|изюм|финик|курага|арбуз|дын|персик|слив|ягод|гранат|ананас", _re.I)
            fr = [x for x in rows if FR.search(x["n"])]
            if len(fr) > 1: bad(name, "два фрукта в ужине", [x["n"] for x in rows])
            for x in fr:
                if x["g"] > 200: bad(name, "фрукта больше порции", x["n"], x["g"])
            if fr and rows.index(fr[0]) != len(rows) - 1 and not any(_re.search(r"кефир|творог|молок|йогурт|ряженк|сыр|орех", y["n"], _re.I) for y in rows[rows.index(fr[0]) + 1:]): bad(name, "фрукт не в конце", [x["n"] for x in rows])
            if _re.search(r"хлеб|лаваш|хлебц", rows[0]["n"], _re.I) and any(_re.search(r"гречк|рис|макарон|картоф|овсян|булгур|кур|говяд|индейк|рыб|тунец|яйц", y["n"], _re.I) for y in rows[1:]): bad(name, "хлеб первым", [x["n"] for x in rows])
            SAMPLES.append(" + ".join(f"{x['n']} {x['g']}" for x in rows))
        elif goal == "gain" and hh >= 18 and kL >= 250 and hist and len(R["shown"]) and cL >= 60 and fL >= 10: bad(name, "на наборе вечером нет набора", R["title"], R["shown"])
        if goal != "gain" and R["meal"]: bad(name, "набор не на наборе")
        if "undefined" in (R["text"] or "") or "NaN" in (R["text"] or ""): bad(name, "мусор", R["text"])
        return R
    for c in CASES: run(*c)
    # массово: 300 случайных вечеров на наборе
    rr = random.Random(int(sys.argv[1]) if len(sys.argv) > 1 else 1); nm_ = 0
    for i in range(300):
        names = list(FOOD); today = [(rr.choice(names), rr.choice([50, 100, 150, 200, 250, 300]), rr.choice([8, 13, 17]), rr.choice(["breakfast", "lunch", "snack"])) for _ in range(rr.randint(0, 6))]
        R = run(f"случай {i}", "gain", today, rr.choice([18, 19, 20, 21, 22, 23]), rr.random() < 0.8, rr.choice([55, 65, 72, 85, 100]), show=False)
        nm_ += 1 if R["meal"] else 0
    out.append(f"\nслучайных: 300, с набором {nm_}")
    import collections; out.append("частые наборы:\n" + "\n".join(f"{v}× {k}" for k, v in collections.Counter(_x.split(" + ")[0].rsplit(" ", 1)[0] + " | " + " + ".join(y.rsplit(" ", 1)[0] for y in _x.split(" + ")) for _x in SAMPLES).most_common(25)))
    if errs: bad("ошибки страницы", errs[:3])
    b.close()
print("\n".join(out)); print("ISSUES", iss[:15] if iss else "none", len(iss))
