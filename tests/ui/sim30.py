# Эмуляция: 100 разных людей ведут дневник месяц (кто полезное, кто вредное, кто переедает, кто недоедает, кто пишет «вкусняшка»),
# для каждого смотрим подсказку «что съесть» в разные дни и часы и проверяем: счёт остатка, тексты, список продуктов.
# python3 sim30.py [людей] [зерно] [v — печатать примеры]
import json, random, re, sys, datetime, collections
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 100; SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1; VERB = len(sys.argv) > 3
rnd = random.Random(SEED)
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
TZ = datetime.timezone(datetime.timedelta(hours=5)); END = datetime.datetime(2026, 11, 26, tzinfo=TZ)
# название, ккал, Б, Ж, У на 100 г, обычная порция г, метка: g обычная еда, b вредное, f жирное блюдо, категория для «фото»
G = [("Гречка", 110, 4.2, 1.1, 21, 200, "grain"), ("Гречневая каша", 110, 4.2, 1.1, 21, 220, "grain"), ("Рис варёный", 130, 2.7, 0.3, 28, 200, "grain"), ("Овсяная каша", 88, 3, 1.7, 15, 250, "grain"), ("Макароны", 140, 5, 1, 28, 200, "grain"),
     ("Картофель варёный", 82, 2, 0.4, 17, 200, "grain"), ("Куриная грудка", 165, 31, 3.6, 0, 150, "meat"), ("Курица запечённая", 190, 27, 9, 0, 150, "meat"), ("Индейка", 150, 25, 5, 0, 150, "meat"), ("Говядина тушёная", 220, 26, 13, 0, 150, "meat"),
     ("Котлета куриная", 190, 18, 10, 8, 120, "meat"), ("Лосось", 208, 20, 13, 0, 150, "fish"), ("Минтай", 80, 17.6, 1, 0, 180, "fish"), ("Тунец консервированный", 116, 26, 1, 0, 100, "fish"), ("Яйцо варёное", 155, 13, 11, 1, 110, "egg"),
     ("Омлет", 150, 10, 11, 2, 150, "egg"), ("Творог 5%", 121, 17, 5, 3, 180, "milk"), ("Творог", 121, 17, 5, 3, 200, "milk"), ("Йогурт греческий", 70, 10, 2, 4, 200, "milk"), ("Кефир", 40, 3, 1, 4, 250, "milk"), ("Сыр", 360, 25, 28, 0, 40, "milk"),
     ("Банан", 89, 1.1, 0.3, 23, 120, "fruit"), ("Яблоко", 52, 0.3, 0.2, 14, 180, "fruit"), ("Апельсин", 43, 0.9, 0.2, 8, 200, "fruit"), ("Овощной салат", 60, 1.5, 3.5, 6, 200, "veg"), ("Огурцы и помидоры", 20, 1, 0.2, 4, 200, "veg"),
     ("Борщ", 50, 2, 2, 6, 350, "soup"), ("Куриный суп", 45, 3.5, 1.5, 4.5, 350, "soup"), ("Хлеб чёрный", 215, 7, 1.2, 42, 40, "bread"), ("Грецкие орехи", 654, 15, 65, 7, 30, "nut"), ("Чечевица", 116, 9, 0.4, 20, 200, "grain"),
     ("Протеиновый коктейль", 60, 10, 1, 3, 300, "shaker"), ("Гречка с курицей", 140, 11, 3.5, 16, 300, "dish"), ("Рис с курицей", 150, 11, 4, 18, 300, "dish"), ("Лаваш с курицей", 151, 9.3, 4.9, 17.3, 300, "dish")]
B = [("Торт", 380, 5, 18, 50, 120, "sweet"), ("Наполеон", 390, 5, 24, 38, 120, "sweet"), ("Шоколад", 540, 7, 31, 57, 50, "sweet"), ("Печенье", 440, 6, 16, 68, 60, "sweet"), ("Овсяное печенье", 430, 6, 15, 68, 60, "sweet"), ("Мороженое", 230, 3.7, 15, 20, 100, "sweet"),
     ("Чипсы", 530, 6, 32, 52, 80, "fast"), ("Бургер", 260, 13, 13, 22, 220, "fast"), ("Пицца", 250, 11, 10, 30, 300, "fast"), ("Картофель фри", 310, 4, 15, 40, 150, "fast"), ("Шаурма", 220, 10, 11, 20, 350, "fast"), ("Кола", 42, 0, 0, 10.6, 330, "drink"),
     ("Сок апельсиновый", 46, 0.5, 0, 11, 250, "drink"), ("Кофе 3 в 1", 235, 3, 6, 40, 110, "drink"), ("Сладкий чай", 28, 0, 0, 7, 250, "drink"), ("Колбаса", 257, 13, 22, 1.5, 80, "meat"), ("Сосиски", 266, 11, 24, 1.6, 100, "meat"),
     ("Бутерброд с колбасой", 280, 11, 15, 26, 120, "dish"), ("Пирожок с картошкой", 290, 6, 12, 40, 100, "dough"), ("Доширак", 450, 9, 18, 62, 90, "dish"), ("Пончик", 400, 5, 22, 45, 70, "sweet"), ("Энергетик", 45, 0, 0, 11, 450, "drink"),
     ("Круассан", 406, 8, 21, 46, 70, "sweet"), ("Сникерс", 490, 8, 24, 60, 50, "sweet"), ("Наггетсы", 290, 15, 18, 16, 150, "fast"), ("Хот-дог", 270, 10, 15, 24, 150, "fast"), ("Жареная картошка", 190, 2.8, 9.5, 23, 250, "grain"),
     ("Салат оливье", 200, 5.5, 16, 8, 200, "veg"), ("Блины со сгущёнкой", 300, 6, 10, 46, 200, "dough"), ("Сырники", 220, 13, 9, 22, 200, "dough"), ("Пиво", 43, 0.3, 0, 3.6, 500, "drink"), ("Молочный коктейль", 110, 3, 4, 16, 300, "drink")]
F = [("Плов", 200, 6, 10, 22, 300, "dish"), ("Манты", 230, 10, 13, 20, 250, "dough"), ("Пельмени", 275, 12, 14, 26, 250, "dough"), ("Котлета свиная жареная", 340, 15, 28, 8, 120, "dish"), ("Салат с маслом", 110, 1.5, 9, 6, 200, "veg")]
GEN = [("Buckwheat", 110, 4.2, 1.1, 21, 200, "grain"), ("Chicken breast", 165, 31, 3.6, 0, 150, "meat"), ("Greek yogurt", 70, 10, 2, 4, 200, "milk"), ("Boiled egg", 155, 13, 11, 1, 110, "egg"), ("Oatmeal", 88, 3, 1.7, 15, 250, "grain"), ("Banana", 89, 1.1, 0.3, 23, 120, "fruit"), ("Rice", 130, 2.7, 0.3, 28, 200, "grain"), ("Salmon", 208, 20, 13, 0, 150, "fish")]
BEN = [("Burger", 260, 13, 13, 22, 220, "fast"), ("Pizza", 250, 11, 10, 30, 300, "fast"), ("Chocolate bar", 540, 7, 31, 57, 50, "sweet"), ("Coke", 42, 0, 0, 10.6, 330, "drink"), ("French fries", 310, 4, 15, 40, 150, "fast"), ("Donut", 400, 5, 22, 45, 70, "sweet"), ("Orange juice", 46, 0.5, 0, 11, 250, "drink"), ("Potato chips", 530, 6, 32, 52, 80, "fast")]
VAGUE = ["Вкусняшка", "Перекус", "Обед", "Еда", "Мой завтрак", "Ужин дома", "Что-то", "123", "Tasty", "Нямка", "Блюдо", "хз"]
EXOK = [("Том ям", 60, 4, 2.7, 5, 350, "soup"), ("Шакшука", 95, 6, 6, 5, 250, "dish"), ("Поке", 130, 8, 4, 16, 350, "dish"), ("Рататуй", 55, 1.2, 2.5, 7, 250, "veg")]
EXNO = [("Карбонара", 290, 11, 16, 26, 300, "dish"), ("Рамен", 140, 6, 6, 16, 450, "soup"), ("Хачапури", 280, 11, 13, 30, 200, "dough"), ("Запечённые роллы", 210, 7, 9, 26, 250, "fish")]
LABEL = {}
for L, lab in ((G, "g"), (GEN, "g"), (B, "b"), (BEN, "b"), (F, "f"), (EXOK, "x1"), (EXNO, "x0")):
    for x in L: LABEL[x[0]] = lab
for v in VAGUE: LABEL[v] = "v"
ARCH = ["healthy", "healthy", "junk", "mixed", "mixed", "over", "under", "protein", "fatty", "sweet", "vague", "english", "onemeal", "photo", "newbie", "sparse", "noq", "exotic", "aierr", "drinks"]
def persona(i):
    a = ARCH[i % len(ARCH)]; r = random.Random(SEED * 1000 + i)
    goal = r.choice(["gain", "lose", "keep"]); sex = r.choice("mf"); w = r.uniform(50, 105)
    prof = {"name": "P%d" % i, "sex": sex, "age": r.randint(18, 60), "height": r.randint(155, 195), "weight": round(w, 1), "goal": goal, "steps": r.choice([0, 0, 6000, 10000]),
            "train": {"n": r.choice([0, 2, 3, 4]), "min": 60, "type": r.choice(["strength", "cardio", "mixed"])}, "manual": {"on": False, "k": 0, "p": 0, "f": 0, "c": 0}}
    if r.random() < 0.25: prof["train"]["days"] = sorted(r.sample(range(7), max(1, prof["train"]["n"] or 2)))
    if r.random() < 0.2: k = r.randint(1500, 3200); prof["manual"] = {"on": True, "k": k, "p": r.randint(70, 180), "f": r.randint(45, 100), "c": r.randint(120, 420)}
    return {"i": i, "a": a, "prof": prof, "carry": r.random() < 0.5, "r": r, "days": 30 if a != "newbie" else 3}
def pick(pers):
    a, r = pers["a"], pers["r"]
    def one(pool): return r.choice(pool)
    w = {"healthy": [(G, 95), (B, 5)], "junk": [(B, 75), (G, 20), (F, 5)], "mixed": [(G, 55), (B, 30), (F, 15)], "over": [(G, 45), (B, 35), (F, 20)], "under": [(G, 80), (B, 20)], "protein": [(G[6:21], 85), (G, 10), (B, 5)],
         "fatty": [(F, 50), (G, 35), (B, 15)], "sweet": [(B[:6] + B[20:24], 55), (G, 45)], "vague": [(G, 30), (B, 20)], "english": [(GEN, 60), (BEN, 40)], "onemeal": [(G, 60), (B, 40)], "photo": [(G, 60), (B, 30), (F, 10)],
         "newbie": [(G, 70), (B, 30)], "sparse": [(G, 60), (B, 40)], "noq": [(G, 60), (B, 40)], "exotic": [(EXOK, 35), (EXNO, 25), (G, 30), (B, 10)], "aierr": [(G, 50), (B, 50)], "drinks": [(B[11:15] + B[21:22] + B[30:32], 45), (G, 55)]}[a]
    tot = sum(x[1] for x in w); z = r.uniform(0, tot)
    for pool, wt in w:
        z -= wt
        if z <= 0: return one(pool)
    return one(w[0][0])
def build(pers):
    r, a = pers["r"], pers["a"]; days = {}; uid = [0]
    fav = [pick(pers) for _ in range(r.randint(6, 12))]  # у человека свой набор привычной еды
    for off in range(pers["days"] - 1, -1, -1):
        d = END - datetime.timedelta(days=off); key = d.strftime("%Y-%m-%d")
        if a == "sparse" and r.random() < 0.55 and off: continue
        n = {"onemeal": 1, "over": r.randint(6, 9), "under": r.randint(2, 3), "junk": r.randint(4, 7)}.get(a, r.randint(3, 6)); ents = []
        hours = sorted(r.sample([7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22], min(n, 12)))
        for hh in hours:
            f = r.choice(fav) if r.random() < 0.75 else pick(pers); name, k, p, fa, c, g, cat = f
            g2 = max(10, round(g * r.uniform(0.6, 1.5) * (1.5 if a == "over" else 0.75 if a == "under" else 1) / 5) * 5); m = g2 / 100; uid[0] += 1
            e = {"id": "e%d_%d" % (pers["i"], uid[0]), "n": name, "k": round(k * m), "p": round(p * m, 1), "f": round(fa * m, 1), "c": round(c * m, 1), "g": g2, "meal": "breakfast" if hh < 11 else "lunch" if hh < 16 else "dinner" if hh < 21 else "snack",
                 "t": int((d + datetime.timedelta(hours=hh, minutes=r.randint(0, 50))).timestamp() * 1000), "src": "db"}
            lab = LABEL[name]
            if a in ("photo", "exotic", "aierr") or (a in ("mixed", "healthy", "junk") and r.random() < 0.4):
                e["src"] = "photo"; e["cat"] = cat; e["ok"] = 1 if lab in ("g", "x1") else 0
                if lab == "f": e["ok"] = r.choice([0, 1])  # жирное блюдо нейросеть может счесть обычной едой
                if a == "aierr" and lab == "b" and r.random() < 0.5: e["ok"] = 1  # нейросеть ошиблась: вредное помечено «можно»
            if a == "noq" and r.random() < 0.6: e["g"] = 0; e["q"] = 1
            if a == "vague" and r.random() < 0.5: e["n"] = r.choice(VAGUE); e.pop("cat", None); e.pop("ok", None); e["src"] = "manual"
            if a == "mixed" and r.random() < 0.1: e["n"] = e["n"].lower()
            ents.append(e)
        days[key] = ents
    return {"v": 1, "onboarded": True, "profile": pers["prof"], "days": days, "weights": {}, "settings": {"carry": pers["carry"], "patSeen": {}}}
BASE_L = {n.lower(): LABEL[n] for n in LABEL}
def lab_of(n): return BASE_L.get(n.lower(), LABEL.get(n))
num = lambda s: int(re.sub(r"[^\d]", "", s))
ISS = collections.OrderedDict(); STAT = collections.Counter(); BASE = collections.Counter(); SAMPLES = []
def bad(kind, *info):
    ISS.setdefault(kind, []).append(info)
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844}, timezone_id="Asia/Tashkent"); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(r):
        u = r.request.url
        if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return r.abort()
        r.continue_()
    pg.route("**/*", h); pg.clock.install(time=END + datetime.timedelta(hours=12)); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    SUGN = set(x["n"] for x in pg.evaluate("__porsiya.sugList()"))
    for i in range(N):
        pers = persona(i); st = build(pers); keys = sorted(st["days"])
        evald = [0] + ([3, 9, 17] if len(keys) > 20 else [])
        for off in evald:
            day = END - datetime.timedelta(days=off); key = day.strftime("%Y-%m-%d")
            for hh in (8, 10, 12, 14, 16, 18, 19, 20, 21, 22, 23):
                now = day + datetime.timedelta(hours=hh, minutes=30); nowms = int(now.timestamp() * 1000)
                s2 = dict(st); s2["days"] = {k: [e for e in v if e["t"] <= nowms] for k, v in st["days"].items() if k <= key}; s2["days"] = {k: v for k, v in s2["days"].items() if v}
                s2["settings"] = dict(st["settings"], patSeen={"x": "x"})
                pg.clock.set_fixed_time(now)
                R = pg.evaluate("(s)=>__porsiya.simTip(s)", s2); STAT["проверок"] += 1
                today = s2["days"].get(key, []); tk = sum(e["k"] for e in today); tp = sum(e["p"] for e in today); tf = sum(e["f"] for e in today); tc = sum(e["c"] for e in today)
                nm, t, kN = R["nm"], R["t"], R["kN"]; who = f"№{i} {pers['a']} {pers['prof']['goal']} день-{off} {hh}:30"
                # 1. счёт
                if abs(t["k"] - tk) > 0.6 or abs(t["p"] - tp) > 0.1 or abs(t["f"] - tf) > 0.1 or abs(t["c"] - tc) > 0.1: bad("сумма за день не сходится", who, t, tk)
                if not (1150 <= kN <= 5500) or not (30 <= nm["p"] <= 320) or not (20 <= nm["f"] <= 220) or nm["c"] < 30: bad("норма неправдоподобна", who, kN, nm)
                if not pers["prof"]["manual"]["on"] and abs(nm["p"] * 4 + nm["f"] * 9 + nm["c"] * 4 - nm["k"]) > nm["k"] * 0.06: bad("норма БЖУ не сходится с калориями", who, nm)
                if abs(kN - nm["k"]) > nm["k"] * 0.25 + 1: bad("перенос недели больше четверти нормы", who, kN, nm["k"])
                if not pers["carry"] and kN != nm["k"]: bad("перенос выключен, а норма изменена", who, kN, nm["k"])
                kL, pL, fL, cL = kN - t["k"], nm["p"] - t["p"], nm["f"] - t["f"], nm["c"] - t["c"]
                title, text, rows = R["title"], R["text"], R["rows"]
                if title is None:
                    STAT["без подсказки"] += 1
                    if today and kL > 150 and hh >= 12 and t["k"] <= kN * 1.1: bad("есть остаток, а подсказки нет", who, round(kL), round(pL))
                    continue
                full = title + " " + text
                if re.search(r"NaN|undefined|Infinity|null|-\d", full) or re.search(r"(?<![\d ⁠])0 (г|ккал)", full): bad("мусор в тексте", who, full)
                STAT["вид: " + re.sub(r"[\d ⁠ ]+", " N ", title).strip()] += 1
                # 2. текст совпадает с цифрами
                m = re.match(r"Осталось ([\d ⁠ ]+) ккал", title)
                if m and abs(num(m.group(1)) - kL) > 1: bad("«Осталось N ккал» не равно остатку", who, title, kL)
                m = re.match(r"Сверх нормы на ([\d ⁠ ]+) ккал", title)
                if m and (abs(num(m.group(1)) - (-kL)) > 1 or rows): bad("«Сверх нормы» неверно или со списком", who, title, kL, rows)
                if "С учётом недели всё в порядке" in text and (pers["carry"] or R["wb"]["bal"] < -kL - 1): bad("«с учётом недели всё в порядке», а это не так", who, round(R["wb"]["bal"]), round(-kL))
                fl = min(nm["k"], max(nm.get("bmr", 0) * 0.9, 1200 if pers["prof"]["sex"] == "f" else 1500))
                if kN < fl - 1: bad("норма дня ниже безопасного минимума", who, kN, fl)
                if title.startswith("Жиры выше нормы") and fL >= -15 and pL > 20 and hh >= 12: bad("небольшой перебор жиров главнее большой нехватки белка", who, round(fL), round(pL))
                if title.startswith("Добери") and fL < -5 and kL >= 200 and "нежирн" not in text: bad("жиры выше нормы, а про нежирный белок не сказано", who, text)
                if title.startswith("Добери") and fL < -5 and any(x["F"] > 6.5 for x in rows): bad("жиры выше нормы, а в списке жирное", who, [(x["n"], round(x["F"], 1)) for x in rows])
                if t["k"] > kN * 1.1 and (not title.startswith("Сверх нормы") or rows): bad("перебор, а подсказка не про перебор", who, title, rows)
                m = re.match(r"До нормы ещё ([\d ⁠ ]+) ккал", title)
                if m and abs(num(m.group(1)) - kL) > 1: bad("«До нормы ещё» не равно остатку", who, title, kL)
                m = re.match(r"Добери (\d+) г белка", title)
                if m and (abs(int(m.group(1)) - pL) > 0.6 or pL <= 20): bad("«Добери N г белка» неверно", who, title, pL)
                m = re.search(r"Белка осталось (\d+) г", text)
                if m and (abs(int(m.group(1)) - pL) > 0.6 or pL <= 3): bad("«Белка осталось N г» неверно", who, text, pL)
                if "Белок уже закрыт" in text and pL > 3: bad("«Белок уже закрыт», а не закрыт", who, round(pL, 1))
                if "Белок и жиры уже закрыты" in text and (pL > 3 or fL > 5): bad("«Белок и жиры закрыты», а не закрыты", who, round(pL, 1), round(fL, 1))
                if "белок закрыт" in text and pL > 3: bad("«белок закрыт» (Отличный день), а осталось больше 3 г", who, round(pL, 1))
                if "Белок и углеводы уже закрыты" in text and (pL > 3 or cL > 10): bad("«Белок и углеводы закрыты», а не закрыты", who, round(pL, 1), round(cL, 1))
                if "Углеводы уже закрыты" in text and cL > 10: bad("«Углеводы уже закрыты», а не закрыты", who, round(cL, 1))
                if "Калории уже закрыты" in text and kL > 0: bad("«Калории уже закрыты», а остаток есть", who, round(kL))
                m = re.match(r"Жиры выше нормы на (\d+) г", title)
                if m and abs(int(m.group(1)) - (-fL)) > 0.6: bad("«Жиры выше нормы» неверно", who, title, fL)
                m = re.match(r"Не хватает (\d+) г жиров", title)
                if m and abs(int(m.group(1)) - fL) > 0.6: bad("«Не хватает жиров» неверно", who, title, fL)
                if "Отличный день" in title and abs(kL) > kN * 0.1 + 1: bad("«Отличный день» при большом отклонении", who, round(kL))
                if title.startswith("Осталось") and kL <= 0: bad("«Осталось» при нуле", who, kL)
                # 3. список продуктов
                if rows:
                    STAT["со списком"] += 1
                    if hh < 18: bad("список до 18:00", who, title)
                    if len(R["shown"]) - (1 if R.get("meal") else 0) != len(rows): bad("показано не то, что подобрано", who)
                    if R.get("meal"):
                        STAT["набор на ужин"] += 1
                        if pers["prof"]["goal"] != "gain": bad("набор не на наборе массы", who)
                        if sum(x["k"] for x in rows) > kL * 1.05 + 10: bad("набор больше остатка", who, sum(x["k"] for x in rows), round(kL))
                        if sum(x["F"] for x in rows) > max(fL, 0) + 6.5: bad("набор выводит жиры за норму", who, [(x["n"], round(x["F"], 1)) for x in rows], round(fL, 1))
                        if not R["shown"][-1].startswith("Вместе около"): bad("набор без итога", who)
                    if not re.search(r"апример:|подойдёт:|на.ужин:|добрать:", text): bad("список без вводных слов", who, text)
                    names = [x["n"] for x in rows]
                    if len(set(n.lower() for n in names)) != len(names): bad("повтор в списке", who, names)
                    if not R.get("meal") and sum(1 for x in rows if x["own"]) < 2: bad("меньше двух своих продуктов", who, names)
                    snack = "перекусить" in text or title.startswith("До нормы ещё") and pers["prof"]["goal"] != "gain" and "Сладкого сегодня" not in text or "лёгкое и белковое" in text
                    for x in rows:
                        n = x["n"]; lab = lab_of(n) if x["own"] else None
                        if x["own"]:
                            STAT["свой продукт в списке"] += 1
                            if lab in ("b", "v", "x0", "f"): bad({"b": "ВРЕДНОЕ в списке", "v": "НЕПОНЯТНОЕ в списке", "x0": "помеченное «нельзя» в списке", "f": "ЖИРНОЕ блюдо в списке"}[lab], who, n, round(x["g"]), x["k"])
                            if lab is None: bad("неизвестный продукт в списке", who, n)
                        else:
                            STAT["продукт из списка базы"] += 1; BASE[n] += 1
                            if n not in SUGN: bad("продукт не из утверждённого списка", who, n)
                        if x["g"] < 15 or x["k"] < 30: bad("слишком маленькая порция", who, n, x["g"], x["k"])
                        lim = 250 if snack else max(kL, 0)
                        if x["k"] > lim + 30: bad("порция больше остатка калорий", who, n, x["k"], round(lim), title)
                        if not R.get("meal") and x["F"] > max(fL, 0) + 6.5: bad("порция выводит жиры за норму", who, n, round(x["F"], 1), round(fL, 1), title)
                        if snack and (x["k"] > 280 or n in R["mealy"]): bad("для вечернего перекуса слишком тяжело", who, n, x["k"])
                    if title.startswith("Добери") and not any(x["P"] * 4 / max(1, x["k"]) >= 0.3 for x in rows): bad("нужен белок, а в списке нет белкового", who, [(x["n"], round(x["P"])) for x in rows])
                    if title.startswith("Добери") and not R.get("meal") and any(x["P"] * 4 / max(1, x["k"]) < 0.29 for x in rows): bad("нужен белок, а в списке есть не белковое (2.1.284)", who, [(x["n"], round(x["P"]), x["k"]) for x in rows])
                    if title.startswith("Добери") and not R.get("meal") and sum(1 for x in rows if x["P"] * 4 / max(1, x["k"]) < 0.2) >= 2: bad("нужен белок, а большинство в списке не белковое", who, [(x["n"], round(x["P"])) for x in rows])
                    if "углеводами почти без жира" in text and "белком и" not in text and any(x["F"] > 6.5 or x["P"] * 4 / max(1, x["k"]) > 0.5 for x in rows): bad("нужны углеводы без жира, а в списке жирное или чистый белок", who, [(x["n"], round(x["P"]), round(x["F"])) for x in rows])
                    if "нежирным белком" in text and not R.get("meal") and any(x["P"] * 4 / max(1, x["k"]) < 0.3 for x in rows): bad("нужен нежирный белок, а в списке не белковое", who, [(x["n"], round(x["P"])) for x in rows])
                    if len(set(n.lower().split()[0] for n in names)) != len(names): bad("в списке два похожих продукта", who, names)
                    if title.startswith("Жиры выше нормы") and any(x["F"] > 6.5 for x in rows): bad("жиры перебраны, а в списке жирное", who, [(x["n"], round(x["F"], 1)) for x in rows])
                    if title.startswith("Сладкое") and any(re.search("финик|курага|изюм|виноград|хурм|банан", x["n"].lower()) for x in rows): STAT["после сладкого советуем сладкий фрукт"] += 1
                else:
                    if hh >= 18 and kL > 150 and t["k"] <= kN * 1.1: STAT["вечером без списка (общие слова)"] += 1
                if hh in (19, 21) and off == 0 and len(SAMPLES) < 400: SAMPLES.append((who, f"съедено {round(t['k'])} из {kN}, Б {round(pL)} Ж {round(fL)} У {round(cL)} осталось", title, text, [f"{x['n']} {round(x['g'])} г · {x['k']} ккал" + ("" if x["own"] else " (база)") for x in rows]))
    if errs: bad("ошибки в приложении", errs[:5])
    b.close()
print("=== статистика"); [print(f"  {v:6d}  {k}") for k, v in STAT.most_common()]
if VERB:
    print("=== примеры"); rs = random.Random(5); [print(" ", *x, sep="\n    ") for x in rs.sample(SAMPLES, min(40, len(SAMPLES)))]
print("=== из базы:", BASE.most_common(12), "разных", len(BASE))
print("=== проблемы")
for k, v in ISS.items():
    print(f"  {len(v):5d}  {k}"); [print("          ", *x) for x in v[:4]]
print("ISSUES", "none" if not ISS else {k: len(v) for k, v in ISS.items()})
