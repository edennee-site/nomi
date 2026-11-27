# Все варианты подсказки «что съесть»: снимки и проверки (порция ≤ остатка, нет «0 г», перевод en)
import json, datetime, re, sys
from playwright.sync_api import sync_playwright
td = datetime.date.today(); TS = lambda h: int(datetime.datetime(td.year, td.month, td.day, h).timestamp() * 1000)
NM = {"on": True, "k": 2860, "p": 130, "f": 71, "c": 380}
def S(items, goal="gain", train=False, own=True, manual=True):
    days = {td.isoformat(): [{"id": f"a{i}", "n": n, "k": k, "p": p, "f": f, "c": c, "g": 300, "meal": "lunch", "t": TS(9)} for i, (n, k, p, f, c) in enumerate(items)]} if items else {}
    if own:
        OWN = [("Рисовые хлебцы", 115, 2.5, 0.9, 24, 30), ("Банан", 107, 1.3, 0.4, 27, 120), ("Куриная грудка", 225, 45, 4.5, 0, 150), ("Творог 5%", 218, 31, 9, 5, 180), ("Гречка", 220, 8, 2, 42, 200), ("Миндаль", 175, 6, 15, 6, 30), ("Кефир", 100, 7.5, 2.5, 10, 250)]
        for i in range(1, 7):
            d = td - datetime.timedelta(days=i); days[d.isoformat()] = [{"id": f"o{i}{j}", "n": n, "k": k, "p": p_, "f": f, "c": c, "g": g, "meal": "snack", "t": TS(9) - i * 864e5} for j, (n, k, p_, f, c, g) in enumerate(OWN)]
    tr = {"n": 3, "min": 60, "type": "strength"}
    if train: tr["days"] = [td.weekday(), (td.weekday() + 2) % 7, (td.weekday() + 4) % 7]
    return {"v": 1, "onboarded": True, "profile": {"name": "Т", "sex": "m", "age": 26, "height": 175, "weight": 72, "goal": goal, "train": tr, "steps": 0, "manual": NM if manual else {"on": False, "k": 0, "p": 0, "f": 0, "c": 0}}, "days": days, "weights": {}, "settings": {}}
E = lambda k, p, f, c: [("Еда", k, p, f, c)]
CASES = [
 ("Твой случай: 22:47, белок и жиры закрыты", S(E(2393, 135, 80, 255)), 22),
 ("Тот же вечер, но новичок (своих продуктов нет)", S(E(2393, 135, 80, 255), own=False), 22),
 ("Жиры уже выше нормы, 17:00", S(E(1700, 90, 85, 150)), 17),
 ("Не хватает белка, 18:00", S(E(1500, 60, 40, 200)), 18),
 ("Углеводы закрыты, белка мало, 18:00", S(E(2300, 80, 50, 390)), 18),
 ("Калории закрыты, белка мало, 20:00", S(E(2750, 95, 70, 450)), 20),
 ("Много сладкого, 17:00", S([("Шоколад молочный", 420, 5, 24, 46), ("Торт", 380, 5, 18, 50), ("Плов", 800, 25, 40, 90)]), 17),
 ("День тренировки, 13:00", S(E(900, 60, 30, 100), train=True, manual=False), 13),
 ("Не хватает только жиров, 19:00", S(E(2450, 135, 30, 380)), 19),
 ("Похудение, ночь 22:30, съедено мало", S(E(1300, 100, 40, 120), goal="lose"), 22),
 ("Утро 9:30, только завтрак", S(E(450, 20, 15, 60)), 9),
 ("16:00, обычный остаток", S(E(1900, 115, 50, 250)), 16),
 ("Похудение, 20:00, съедено мало", S(E(1200, 125, 40, 90), goal="lose"), 20),
 ("Набор массы, 20:00, съедено мало", S(E(1500, 110, 40, 180)), 20),
 ("Всё закрыто", S(E(2800, 130, 70, 370)), 21),
 ("Сверх нормы", S(E(3300, 140, 90, 450)), 21),
 ("14:00, ещё нет записей", S([]), 14),
 ("Сладкое по-английски, 17:00", S([("Milk chocolate", 420, 5, 24, 46), ("Cheesecake", 380, 5, 18, 50), ("Plov", 800, 25, 40, 90)]), 17),
 ("Протеиновый батончик не сладкое, 17:00", S([("Протеиновый батончик", 400, 30, 10, 40), ("Плов", 1100, 30, 50, 120)]), 17),
]
lang = sys.argv[1] if len(sys.argv) > 1 else "ru"
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for i, (name, st, hh) in enumerate(CASES):
        pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time=datetime.datetime(td.year, td.month, td.day, hh, 40 if hh in (22, 9) else 5))
        pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(st)))
        pg.goto(f"http://localhost:8765/?lang={lang}"); pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        tip = pg.evaluate("(()=>{const t=document.querySelector('#t-ins .tip');if(!t)return null;return {t:t.querySelector('b').innerText,p:t.querySelector('p').innerText,rows:[...t.querySelectorAll('.sug-r:not(.sug-t)')].map(r=>[r.querySelector('.sug-n').innerText,r.querySelector('.sug-v').innerText])}})()")
        tot = sum(x["k"] for x in st["days"].get(td.isoformat(), []))
        kn = int(re.sub(r"\D", "", pg.inner_text("#v-kn")))
        print(f"{i+1}. {name}: {tip and tip['t']} | {tip and tip['p']}")
        for r in (tip or {}).get("rows", []): print("     ", r[0], "—", r[1])
        if not tip: bad.append((name, "нет")); pg.close(); continue
        if re.search(r"\b0 (г|g)\b", tip["p"]): bad.append((name, "0 г"))
        for n, v in tip["rows"]:
            k = int(re.sub(r"\D", "", v.split("·")[1]))
            if tot <= kn and k > max(kn - tot, 250): bad.append((name, "порция больше остатка", n, v))
        if hh < 18 and tip["rows"]: bad.append((name, "список не должен показываться"))  # новичку на наборе с 2.1.274 можно: набор на ужин из общего списка
        if "англ" in name and "Сладкое" not in tip["t"] and "Sweets" not in tip["t"] and "Shirin" not in tip["t"] and "Тәтті" not in tip["t"]: bad.append((name, "сладкое не найдено", tip["t"]))
        if "батончик не" in name and ("Сладкое" in tip["t"] or "Sweets" in tip["t"]): bad.append((name, "батончик посчитан сладким"))
        if lang != "ru" and re.search(r"[А-Яа-я]", tip["t"] + tip["p"] + "".join(a + c for a, c in tip["rows"] if a not in ("Рисовые хлебцы", "Куриная грудка", "Гречка", "Миндаль", "Кефир", "Творог 5%", "Банан"))): bad.append((name, "не переведено", tip))
        if errs: bad.append(errs)
        if lang == "ru":
            el = pg.locator("#t-ins .tip"); el.scroll_into_view_if_needed(); pg.wait_for_timeout(250); el.screenshot(path=f"/tmp/sa{i}.png")
        pg.close()
    b.close()
print("ISSUES", bad or "none")
