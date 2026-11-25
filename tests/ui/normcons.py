# Сверка: одна и та же норма и % на главном, в подробностях калорий, в Истории (строка, столбик), в Календаре, цвет дня.
import json, datetime, re, sys
from playwright.sync_api import sync_playwright
td = datetime.date.today()
K = lambda d: d.isoformat()
def num(t): return int(re.sub(r"[^\d]", "", t or "0") or 0)
eat = [2355, 1800, 2900, 2100, 2500, 1500, 2650]
def mk(train=True, carry=False, manual=False, goal="gain", sex="m"):
    days = {}
    for i, k in enumerate(eat):
        d = td - datetime.timedelta(days=i)
        days[K(d)] = [{"id": f"e{i}", "n": "Еда", "k": k, "p": 120, "f": 70, "c": 250, "g": 500, "meal": "lunch", "t": int(datetime.datetime(d.year, d.month, d.day, 13).timestamp()*1000)}]
    wd = [(td - datetime.timedelta(days=i)).isoweekday() % 7 for i in (0, 2, 4)]
    tr = {"n": 3, "min": 60, "type": "strength"}
    if train: tr["days"] = wd
    return {"v": 1, "onboarded": True, "profile": {"name": "Т", "sex": sex, "age": 26, "height": 175, "weight": 72, "goal": goal, "train": tr, "steps": 0,
            "manual": {"on": manual, "k": 2500 if manual else 0, "p": 150 if manual else 0, "f": 70 if manual else 0, "c": 300 if manual else 0}},
            "days": days, "weights": {}, "settings": {"carry": carry}}
CASES = {"без тренировок": mk(train=False), "тренировки": mk(), "тренировки+баланс недели": mk(carry=True),
         "ручная норма": mk(manual=True), "похудение, женщина, баланс": mk(goal="lose", sex="f", carry=True)}
only = sys.argv[1:]
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, S in CASES.items():
        if only and name not in only: continue
        pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(S)))
        pg.goto("http://localhost:8765/?lang=ru"); pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        norms = set()
        for i, k in enumerate(eat):
            key = K(td - datetime.timedelta(days=i))
            # История: строка
            pg.evaluate("document.querySelector('[data-tab=history]').click()"); pg.wait_for_timeout(450)
            row = pg.evaluate("k=>{const r=document.querySelector('#h-days .prow[data-k=\"'+k+'\"]');return r&&[r.querySelector('.pv2 span').textContent,r.querySelector('.pi').className]}", key)
            # История: столбик (есть только за последние 7 дней)
            leg = None
            if pg.evaluate("k=>!!document.querySelector('#hbars .hb[data-k=\"'+k+'\"]')", key):
                pg.evaluate("k=>document.querySelector('#hbars .hb[data-k=\"'+k+'\"]').click()", key); pg.wait_for_timeout(150)
                leg = num(pg.inner_text("#h-nk"))
            # Главный экран этого дня
            pg.evaluate("k=>document.querySelector('#h-days .prow[data-k=\"'+k+'\"]').click()", key); pg.wait_for_timeout(700)
            chip, kn = pg.inner_text("#cal-chip"), num(pg.inner_text("#v-kn"))
            # Подробности калорий
            pg.evaluate("document.querySelector('#c-cal').click()"); pg.wait_for_timeout(700)
            sch, sof = pg.inner_text(".d-hero .chip"), num(pg.inner_text(".d-hero .of"))
            pg.evaluate("document.querySelector('#sh-close').click()"); pg.wait_for_timeout(600)
            # Календарь
            pg.evaluate("document.querySelector('[data-tab=calendar]').click()"); pg.wait_for_timeout(450)
            pg.evaluate("k=>document.querySelector('#cal-grid .cd[data-k=\"'+k+'\"]').click()", key); pg.wait_for_timeout(450)
            cal = pg.inner_text("#cal-day .mtag.k")
            v = eat[i]; pct = round(v / kn * 100)
            want = "t-pro" if v > kn * 1.1 else "t-cal" if v >= kn * 0.9 else "t-n"
            vals = {"главный": num(chip), "подробности": num(sch), "история": num(row[0]), "календарь": num(cal)}
            line = f"{name} {key} съел {v} норма {kn} → {vals}" + (f" легенда {leg}" if leg else "") + f" цвет {row[1].split()[1]}"
            prob = []
            if len(set(vals.values())) != 1 or vals["главный"] != pct: prob.append("проценты")
            if sof != kn: prob.append(f"подробности норма {sof}")
            if leg and leg != kn: prob.append("легенда")
            if want not in row[1]: prob.append(f"цвет {want}")
            norms.add(kn)
            print(("!! " if prob else "   ") + line + (" " + ",".join(prob) if prob else ""))
            if prob: bad.append(line)
        if name.startswith("тренировки") and len(norms) < 2: bad.append(name + ": нормы дней не различаются")
        if errs: bad.append(name + " ERR " + str(errs))
        pg.close()
    b.close()
print("ISSUES", bad or "none")
