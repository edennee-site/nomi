# 2.1.294: перебор подсказки на главной: часы × что записано × цель × БЖУ. Ищет фразы, которые не подходят к ситуации
# (советует обед, когда он записан; ужин, когда он записан; «доедать не нужно» до ужина; «завтра» в прошлом дне; слова про набор при ручной норме).
# Запуск: tipsweep.py [v]  (v = напечатать все разные тексты с примером ситуации, чтобы прочитать глазами)
import datetime, itertools, re, sys
from playwright.sync_api import sync_playwright
TG = "window.Telegram={WebApp:{ready(){},expand(){},initData:'',initDataUnsafe:{},themeParams:{},colorScheme:'light',onEvent(){},offEvent(){},MainButton:{hide(){},show(){},setText(){},onClick(){},offClick(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},platform:'ios',version:'7.0',isVersionAtLeast(){return false}}};"
V = len(sys.argv) > 1
HOURS = [7, 9, 11, 12, 14, 16, 18, 19, 20, 21, 22, 23]
MEALS = [[], ["breakfast"], ["lunch"], ["breakfast", "lunch"], ["breakfast", "snack"], ["breakfast", "lunch", "dinner"], ["lunch", "dinner"], ["breakfast", "lunch", "snack"], ["dinner"]]
# доля нормы на один приём (ккал, белок, жир, углеводы)
MIX = {"norm": (.3, .3, .3, .3), "lowp": (.3, .08, .3, .35), "fat": (.3, .3, .55, .2), "big": (.5, .5, .5, .5), "small": (.12, .12, .12, .12), "sweet": (.3, .1, .2, .45), "carbhi": (.3, .31, .25, .42), "fatlo": (.3, .31, .15, .36), "carblo": (.3, .31, .42, .18)}
GOALS = ["keep", "lose", "gain", "man"]
iss = []; seen = {}
def check(ctx, title, text, rows=(), meal=False, tt=None, nm=None):
    h, meals, goal, mix, today = ctx; T = (title or "") + " | " + (text or ""); lunch = "lunch" in meals; din = "dinner" in meals
    bad = lambda why: iss.append(f"{why}: {h}:00 {meals} {goal} {mix} {'сегодня' if today else 'прошлый день'} → {T}")
    if re.search(r"(в|на) обед", T) and (lunch or h >= 16): bad("обед уже был или поздно")
    if re.search(r"[Нн]а\sужин", T) and not re.search(r"ужин и перекус|обед и ужин", T) and din: bad("ужин уже записан")
    if re.search(r"обед и ужин|ужин и перекус|на ужин\.", T) and (din or h >= 21): bad("ужин уже записан или поздно")
    if re.search(r"доедать через силу не нужно", T) and not din and h < 21: bad("«доедать не нужно» до ужина")
    if re.search(r"Добери \d+ г белка", T) and not lunch and h < 16 and mix != "big": pass
    if not today and re.search(r"Завтра|Сегодня|пока |ещё можно|Подойд|Например|Добери|Осталось", T): bad("про прошлый день как про сегодня")
    if goal == "man" and re.search(r"набор|похуд|дефицит|профицит", T, re.I): bad("ручная норма, а текст про режим")
    if h < 12 and re.search(r"Отличный день|Добери", T): bad("слишком рано")
    if re.search(r"Отличный день", T) and today and not din and h < 18: bad("«Отличный день» до ужина")
    if re.search(r"[Нн]а\sужин", T) and h >= 21: bad("«на ужин» поздно вечером")
    if not meals and today and not re.search(r"пока нет записей", T) and title: bad("нет записей, а подсказка другая")
    if re.search(r"undefined|NaN|null", T): bad("мусор")
    # 2.1.296: заголовок и список не спорят друг с другом
    sh = lambda r, m: (r[m] * (9 if m == "F" else 4)) / max(1, r["k"])
    if tt and nm and re.search(r"Отличный день", T):
        for m, lo, hi in (("k", .9, 1.1), ("p", .9, 9), ("f", .65, 1.15), ("c", .8, 1.15)):
            if not (lo * nm[m] - 10 <= tt[m] <= hi * nm[m] + 15): bad(f"«Отличный день», а {m} не в норме: {round(tt[m])} из {round(nm[m])}")
    if mix == "fat" and len([m for m in meals if m != "snack"]) >= 2 and re.search(r"Отличный день|Норма почти закрыта", T): bad("жиры сильно выше нормы, а «всё отлично»")
    if meal and not re.match(r"(До нормы ещё|Осталось) ", title or ""): bad("набор на весь остаток под заголовком про другое")
    if rows and re.match(r"Добери", title or "") and any(sh(r, "P") < .3 for r in rows): bad("«Добери белка», а в списке не белковое")
    if rows and re.search(r"почти без жира|нежирн", T) and any(sh(r, "F") > .35 for r in rows): bad("обещали без жира, а в списке жирное")
    if rows and re.search(r"почти без углеводов", T) and any(sh(r, "C") > .35 for r in rows): bad("обещали без углеводов, а в списке углеводы")
    if rows and re.search(r"лёгкое|перекусить", T) and not meal and any(r["k"] > 300 for r in rows): bad("обещали лёгкое, а в списке тяжёлое")
    if rows and re.match(r"Не хватает \d+ г жиров", title or "") and not any(sh(r, "F") > .4 for r in rows): bad("не хватает жиров, а в списке нет жирного")
    if rows and not re.search(r"Например|например|Подойд|Чтобы добрать|подойдёт|можно съесть", T): bad("список без подписи")
    if len(re.findall(r"(?:подойдёт|Подойдёт|Например|Чтобы добрать|можно съесть):", T)) > 1: bad("две подписи перед списком")  # 2.1.306: «Отлично подойдёт: Чтобы добрать:»
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def hd(rq):
        u = rq.request.url
        if "telegram.org" in u: return rq.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return rq.abort()
        rq.continue_()
    pg.route("**/*", hd); D = datetime.datetime(2026, 9, 22)  # вторник
    pg.clock.install(time=D); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    pg.evaluate("window.NOMI_WK = false")
    n = 0
    for h, meals, goal, mix, today in itertools.product(HOURS, MEALS, GOALS, MIX, [True, False]):
        if not today and (h != 14 or not meals): continue
        if today and (("lunch" in meals and h < 11) or ("dinner" in meals and h < 17) or ("snack" in meals and h < 10)): continue  # так не бывает
        pg.clock.set_fixed_time(D + datetime.timedelta(hours=h, minutes=20))
        r = pg.evaluate("""([meals, goal, mix, today]) => { const P = __porsiya, man = goal === "man";
          const prof = { name: "P", sex: "m", age: 30, height: 180, weight: 75, goal: man ? "gain" : goal, steps: 0, train: { n: 0, min: 60, type: "strength" }, manual: { on: man, k: 2300, p: 140, f: 70, c: 270 } };
          const N = { k: 2300, p: 140, f: 70, c: 270 }, d = new Date(), key = (x) => x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
          const day = today ? d : new Date(+d - 3 * 864e5);
          const days = {}; days[key(day)] = meals.map((m, i) => ({ id: "a" + i, n: m === "snack" ? "Яблоко" : "Гречка с курицей", k: Math.round(N.k * mix[0] * (m === "snack" ? .3 : 1)), p: Math.round(N.p * mix[1] * (m === "snack" ? .2 : 1)), f: Math.round(N.f * mix[2] * (m === "snack" ? .2 : 1)), c: Math.round(N.c * mix[3] * (m === "snack" ? .4 : 1)), g: 300, meal: m, t: +day - 1000 - i, src: "manual", sr: 0 }));
          if (!today) { P.simTip({ v: 1, onboarded: true, profile: prof, days, weights: {}, settings: { carry: false, patSeen: { x: "x" } } }); return P.tipFor ? P.tipFor(key(day)) : null; }
          return P.simTip({ v: 1, onboarded: true, profile: prof, days, weights: {}, settings: { carry: false, patSeen: { x: "x" } } }); }""", [meals, goal, MIX[mix], today])
        if r is None: continue
        n += 1; title, text = r.get("title"), r.get("text"); ctx = (h, meals, goal, mix, today)
        check(ctx, title, text, r.get("rows") or [], r.get("meal"), r.get("t"), r.get("nm") and dict(r["nm"], k=r.get("kN") or r["nm"]["k"]))
        k = re.sub(r"\d[\d\s⁠ ]*", "N", (title or "—") + " | " + (text or ""))
        seen.setdefault(k, []).append(ctx)
    # 2.1.301 (скриншот владельца): завтрак и банан 133 ккал в 11:21 записан «обедом» → не «на ужин и перекус», а «на обед и ужин»
    pg.clock.set_fixed_time(D + datetime.timedelta(hours=11, minutes=21))
    r = pg.evaluate("""() => { const d = new Date(), k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      const prof = { name: "P", sex: "m", age: 30, height: 180, weight: 75, goal: "keep", steps: 0, train: { n: 0, min: 60, type: "strength" }, manual: { on: false } };
      const days = {}; days[k] = [{ id: "b1", n: "Омлет", k: 264, p: 18, f: 18, c: 6, meal: "breakfast", t: +d - 3e6 }, { id: "b2", n: "Банан", k: 133, p: 2, f: 1, c: 34, g: 150, meal: "lunch", t: +d }];
      return __porsiya.simTip({ v: 1, onboarded: true, profile: prof, days, weights: {}, settings: { carry: false, patSeen: { x: "x" } } }); }""")
    T = (r.get("title") or "") + " | " + (r.get("text") or "")
    if "обед и ужин" not in T: iss.append("банан записан обедом в 11:21: " + T)
    if errs: iss.append(errs[:3])
    if V:
        for k, L in sorted(seen.items(), key=lambda x: -len(x[1])):
            hs = sorted(set(c[0] for c in L)); print(f"[{len(L)}×, часы {hs[0]}–{hs[-1]}] {k}\n      напр.: {L[0][0]}:00 {L[0][1]} {L[0][2]} {L[0][3]}")
    print("ситуаций", n, "разных текстов", len(seen))
    print("ISSUES", (str(len(iss)) + "\n" + "\n".join(sorted(set(iss))[:40])) if iss else "none"); b.close()
