# 2.1.360 «Разбор от Nomi»: симуляция разных людей (цели, пол, привычки) и проверка, что разбор не пустой, честный и не спорит сам с собой.
# Запуск: python3 tests/ui/nomirev.py [людей на тип] [зерно] [v]   (нужен python3 -m http.server 8765 из корня репозитория)
import sys, json, random
from playwright.sync_api import sync_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 4
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 1
V = "v" in sys.argv[3:]
GEN = r"""
([arch, goal, sex, seed, mayo]) => {
  let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const g = (m, d) => m + (rnd() * 2 - 1) * d;
  const key = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const prof = { name: "Тест", sex, age: 30, height: sex === "f" ? 165 : 178, weight: sex === "f" ? 62 : 78, goal: goal === "man" ? "keep" : goal, train: { n: 0 }, steps: 0, manual: { on: goal === "man", k: 2100, p: 120, f: 70, c: 240 } };
  const plan = goal === "lose" ? { type: "lose", start: prof.weight + 1, startDate: key(new Date(Date.now() - 30 * 864e5)), target: prof.weight - 6, pace: 1 }
    : goal === "gain" ? { type: "gain", start: prof.weight - 1, startDate: key(new Date(Date.now() - 30 * 864e5)), target: prof.weight + 6, pace: 1 } : null;
  const base = { onboarded: true, profile: prof, plan, days: {}, weights: {}, settings: { carry: false } };
  const P = window.__porsiya; P.nomi.sim(base);
  const days = {}, weights = {};
  for (let i = 1; i <= 30; i++) {
    const d = new Date(Date.now() - i * 864e5), k = key(d), nm = P.wk.nf(k), wd = d.getDay(), we = wd === 0 || wd === 6;
    if (i % 3 === 0) weights[k] = +(prof.weight + (goal === "lose" ? i * 0.03 : goal === "gain" ? -i * 0.03 : 0) + g(0, 0.2)).toFixed(1);
    let logp = 1, r = g(1, 0.05), pr = g(1, 0.05), fr = g(0.95, 0.05), dn = 0.3, part = false, bf = true;
    if (arch === "over") r = g(1.22, 0.07);
    if (arch === "under") r = g(0.7, 0.06);
    if (arch === "weekend") r = we ? g(1.45, 0.08) : g(1, 0.04);
    if (arch === "dinner") { r = g(1.18, 0.05); dn = 0.58; }
    if (arch === "lowpro") pr = g(0.62, 0.06);
    if (arch === "fatty") fr = g(1.4, 0.08);
    if (arch === "swing") r = rnd() < 0.5 ? g(0.5, 0.05) : g(1.45, 0.08);
    if (arch === "rare") logp = 0.35;
    if (arch === "partial") part = rnd() < 0.55;
    if (arch === "nobf") bf = false;
    if (arch === "recentfat" && i <= 2) fr = g(1.6, 0.05);
    if (arch === "recentover" && i <= 2) r = g(1.35, 0.03);
    if (arch === "newbie" && i > 2) logp = 0;
    if (arch === "new5" && i > 5) logp = 0; else if (arch === "new5") logp = 1;
    if (arch === "lowfat") fr = g(0.45, 0.06);
    if (arch === "over_lowpro") { r = g(1.22, 0.06); pr = g(0.6, 0.06); }
    if (arch === "under_fatty") { r = g(0.7, 0.05); fr = g(1.45, 0.06); }
    if (arch === "under_lowpro") { r = g(0.7, 0.05); pr = g(0.6, 0.06); }
    if (arch === "over_lowfat") { r = g(1.22, 0.06); fr = g(0.45, 0.06); }
    if (arch === "fat_worse") { pr = g(0.72, 0.03); fr = g(1.6, 0.06); }
    if (arch === "pro_worse") { pr = g(0.5, 0.05); fr = g(1.27, 0.04); }
    if (arch === "noisy") { r = g(1, 0.25); pr = g(0.9, 0.25); fr = g(1, 0.25); logp = 0.8; }
    if (rnd() > logp) continue;
    const K = nm.k * r, Pp = nm.p * pr, Ff = nm.f * fr, C = Math.max(0, (K - Pp * 4 - Ff * 9) / 4);
    let split = bf ? [["breakfast", 0.25], ["lunch", 0.35], ["dinner", dn], ["snack", 0.4 - dn + 0.0]] : [["lunch", 0.45], ["dinner", dn + 0.15], ["snack", 0.4 - dn]];
    if (arch === "dinner") split = [["breakfast", 0.15], ["lunch", 0.25], ["dinner", 0.6]];
    if (part) split = [["lunch", 0.35]];
    const L = [];
    split.forEach(([m, w], j) => { if (w <= 0) return; const t = new Date(d); t.setHours(m === "breakfast" ? 8 : m === "lunch" ? 13 : m === "dinner" ? 19 : 16, 0, 0, 0);
      L.push({ id: k + j, n: mayo && m === "lunch" ? "Салат с майонезом" : m === "dinner" ? "Курица с рисом" : "Овсянка", k: Math.round(K * w), p: +(Pp * w).toFixed(1), f: +(Ff * w).toFixed(1), c: +(C * w).toFixed(1), meal: m, t: +t }); });
    days[k] = L;
  }
  base.days = days; base.weights = weights;
  const R = P.nomi.sim(base);
  return R;
}
"""
ARCH = ["lowfat", "over_lowpro", "under_fatty", "under_lowpro", "over_lowfat", "fat_worse", "pro_worse", "recentfat", "recentover", "ideal", "over", "under", "weekend", "dinner", "lowpro", "fatty", "swing", "rare", "partial", "nobf", "newbie", "new5", "noisy"]
GOALS = ["keep", "lose", "gain", "man"]
issues, stat = [], {}
def txt(R):
    out = [R["head"]["t"], R["head"]["s"]] + [c["t"] for c in R["chips"]]
    for k in ("prob", "act", "goal", "swap"):
        if R.get(k): out += [R[k].get("t", ""), R[k].get("s", ""), R[k].get("l", ""), R[k].get("r", "")]
    return [x for x in out if x]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.goto("http://localhost:8765/?demo=1&nomi=1&lang=ru"); pg.wait_for_timeout(2000)
    rnd = random.Random(SEED); n = 0; CH = {}
    for arch in ARCH:
        for gi, goal in enumerate(GOALS):
            for j in range(N):
                n += 1; sex = "f" if (j + gi) % 2 else "m"; mayo = arch in ("ideal", "over") and j % 2 == 0
                R = pg.evaluate(GEN, [arch, goal, sex, rnd.randint(1, 2**30), mayo])
                who = f"{arch}/{goal}/{sex}{'/mayo' if mayo else ''}"
                T = txt(R); bad = lambda m: issues.append(f"{who}: {m} | {json.dumps(R, ensure_ascii=False)[:300]}")
                if not R.get("head") or not R["head"].get("t") or not R["head"].get("s"): bad("нет вывода")
                if not R.get("act"): bad("нет совета на неделю")
                if any(("NaN" in t or "undefined" in t or "null" in t or "Infinity" in t) for t in T): bad("мусор в тексте")
                chips = [c["t"] for c in R["chips"]]; pk = (R.get("prob") or {}).get("k", ""); ht = R["head"]["t"]
                if len(chips) > 3: bad("больше 3 плашек")
                if pk == "pro" and "Белок в норме" in chips: bad("белок и проблема, и успех")
                if pk in ("fat", "rfat") and "Жиры в норме" in chips: bad("жиры и проблема, и успех")
                if pk in ("pro", "rpro") and "Белок в норме" in chips: bad("белок и проблема, и успех (недавние)")
                if R.get("prob") and ht in ("Отличные две недели", "Две недели как по нотам", "Очень ровные две недели", "Сильные две недели", "Ты просто молодец", "Так держать!", "Лучше и не придумаешь", "Ты отлично справляешься"): bad("отличные, но есть проблема")
                # 2.1.418: совет не уводит калории не туда
                at = (R.get("act") or {}).get("t", "")
                if R["mode"] == "under" and any(w in at for w in ("менее жирн", "снизить", "Держись ближе")): bad("недобор, а совет урезать: " + at)
                if R["mode"] == "over" and at.startswith("Добавляй"): bad("перебор, а совет добавлять: " + at)
                if pk == "flo" and "Жиры в норме" in chips: bad("жиров мало и «Жиры в норме»")
                if arch == "fat_worse" and goal in ("keep", "lose", "man") and pk not in ("fat", "rfat"): bad("жиры хуже, а выбрано " + pk)
                if arch == "pro_worse" and pk not in ("pro", "rpro"): bad("белок хуже, а выбрано " + pk)
                if arch == "lowfat" and pk != "flo": bad("мало жиров не найдено: " + pk)
                if arch == "under_fatty" and goal == "gain" and pk == "fat": bad("набор при недоборе: жиры не трогаем")
                GR = {"Калории в норме": "n", "Баланс БЖУ": "np", "Белок в норме": "np", "Жиры в норме": "n", "Углеводы в норме": "n", "Неделя в норме": "n", "Удачные будни": "n", "Удачные выходные": "n", "Без переборов": "n", "Рекорд серии": "s", "Без пропусков": "z", "Полные записи": "z", "Завтрак каждый день": "b", "Белковый завтрак": "bp", "Белок растёт": "p", "Вес идёт к цели": "w", "Разнообразное меню": "o", "Сладкое в меру": "x"}
                gs = [GR.get(c, "s" if c.startswith("Серия") else "?") for c in chips]
                if "?" in gs: bad("неизвестная плашка")
                for q in "npbszwox":
                    if sum(q in g for g in gs) > 1: bad("две плашки одной группы " + q)
                if sum("в норме" in c for c in chips) > 1: bad("дважды «в норме»")
                if len(set(chips)) < len(chips): bad("повтор")
                if pk == "we" and "Удачные выходные" in chips: bad("выходные и проблема, и успех")
                if ht == "Калории часто выше нормы" and ("Неделя в норме" in chips or "Сладкое в меру" in chips): bad("перебор и неделя в норме")
                for c in chips: CH[c.split(" ")[0] if c.startswith("Серия") else c] = CH.get(c.split(" ")[0] if c.startswith("Серия") else c, 0) + 1
                if ht in ("Калории часто выше нормы", "Калории сильно скачут") and ("Без переборов" in chips or "Калории в норме" in chips): bad("перебор и успех по калориям")
                if "набора" in " ".join(T) and goal != "gain": bad("про набор не на наборе")
                if R.get("swap") and goal == "gain": bad("замена на наборе")
                if goal == "man" and R.get("goal"): bad("цель при ручной норме")
                import re
                for t in T:
                    for a, c in re.findall(r"(\d+) из (\d+) дней", t):
                        if int(a) > int(c): bad(f"{a} из {c}")
                # ожидаемое по типу (только на чистых типах, без шума)
                exp = {"over": lambda: ht in ("Калории часто выше нормы", "Калорий часто выходит больше нормы", "Многовато калорий") or pk in ("we", "din"),
                       "weekend": lambda: pk == "we" or goal == "gain",
                       "dinner": lambda: pk == "din" or goal == "gain" or ht == "Калории часто выше нормы",
                       "lowpro": lambda: pk == "pro",
                       "fatty": lambda: pk in ("fat", "pro"),
                       "swing": lambda: ht in ("Калории сильно скачут", "То густо, то пусто", "Дни очень разные", "Калории часто выше нормы", "Калорий часто выходит больше нормы", "Многовато калорий") or R["mode"] == "under",
                       "rare": lambda: pk == "rare" or R.get("empty") or R["logged"] >= 7,
                       "partial": lambda: pk in ("part", "rare") or R.get("empty") or (R["logged"] - R["F"]) < 0.4 * R["logged"],
                       "newbie": lambda: R.get("empty"),
                       "new5": lambda: pk != "rare" and "из 14" not in str(R),  # 2.1.461: новичок 5 дней без «3 из 14»
                       "recentfat": lambda: pk == "rfat",
                       "recentover": lambda: pk == "rkcal" or goal == "gain",
                       "ideal": lambda: ht in ("Отличные две недели", "Две недели как по нотам", "Очень ровные две недели", "Сильные две недели", "Ты просто молодец", "Так держать!", "Лучше и не придумаешь", "Ты отлично справляешься", "Ты на верном пути", "Хороший результат", "Ты хорошо держишься", "Неплохо получается", "Ещё немного, и будет идеально") and not pk,
                       "under": lambda: R["mode"] == "under"}
                if arch in exp and not exp[arch](): bad("не узнан тип")
                if arch == "under" and goal == "lose" and ht not in ("Калорий часто намного меньше нормы", "Ты ешь слишком мало", "Калорий заметно меньше нормы"): bad("недоедание на похудении")
                if mayo and goal in ("keep", "lose", "man") and not R.get("swap"): bad("нет замены майонеза")
                k = (arch, ht, pk, (R.get("act") or {}).get("t", "")); stat[k] = stat.get(k, 0) + 1
    # переводы: окно на en/kk/uz без русских остатков
    for lang in ("en", "kk", "uz"):
        pg2 = b.new_page(viewport={"width": 390, "height": 844}); pg2.goto(f"http://localhost:8765/?demo=1&nomi=1&lang={lang}"); pg2.wait_for_timeout(1800)
        for arch in ARCH:
            for goal in GOALS:
                pg2.evaluate(GEN, [arch, goal, "m", 7, arch == "ideal"])
                pg2.evaluate("window.__porsiya.nomi.sheet()"); pg2.wait_for_timeout(250)
                miss = pg2.evaluate("(window.NOMI_I18N&&NOMI_I18N.miss)?[...NOMI_I18N.miss]:[]")
                if lang != "kk":
                    t = pg2.evaluate("document.querySelector('#sh-body').innerText")
                    if re.search("[А-Яа-яЁё]", t): issues.append(f"{lang} {arch}/{goal}: кириллица: {re.findall('[^\\n]*[А-Яа-яЁё][^\\n]*', t)[:2]}")
                if miss: issues.append(f"{lang} {arch}/{goal}: нет перевода {miss[:3]}")
                pg2.evaluate("window.__porsiya.closeSheet && window.__porsiya.closeSheet()")
print("CHIPS", sorted(CH.items(), key=lambda x: -x[1]))
print("PEOPLE", n)
if V or issues:
    for k, v in sorted(stat.items()): print(v, " | ".join(k))
print("ISSUES", "none" if not issues else len(issues))
for x in issues[:40]: print(" ", x)
