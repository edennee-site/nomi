# Подсказка «что съесть»: подбирает продукты под то, чего не хватает (белки/жиры/углеводы), порция влезает в остаток
import json, datetime, re
from playwright.sync_api import sync_playwright
td = datetime.date.today()
NM = {"on": True, "k": 2860, "p": 130, "f": 71, "c": 380}
def S(tot, goal="gain", own=False):
    ts = int(datetime.datetime(td.year, td.month, td.day, 9).timestamp() * 1000)
    days = {td.isoformat(): [{"id": "a", "n": "Еда", "k": tot[0], "p": tot[1], "f": tot[2], "c": tot[3], "g": 500, "meal": "lunch", "t": ts}]}
    if own:
        for i in range(1, 5):
            d = td - datetime.timedelta(days=i)
            days[d.isoformat()] = [{"id": f"o{i}", "n": "Рисовые хлебцы", "k": 115, "p": 2.5, "f": 0.9, "c": 24, "g": 30, "meal": "snack", "t": ts - i * 864e5}]
    return {"v": 1, "onboarded": True, "profile": {"name": "Т", "sex": "m", "age": 26, "height": 175, "weight": 72, "goal": goal, "train": {"n": 3, "min": 60, "type": "strength"}, "steps": 0, "manual": NM}, "days": days, "weights": {}, "settings": {}}
CASES = [
  ("мой случай 22:47 (белок и жиры закрыты)", S((2393, 135, 80, 255)), 22, {"fatmax": 3}),
  ("то же со своими хлебцами", S((2393, 135, 80, 255), own=True), 22, {"fatmax": 3, "own": "Рисовые хлебцы"}),
  ("белка мало 18:00", S((1500, 60, 40, 200)), 18, {"title": "белка"}),
  ("обычный остаток 16:00", S((1900, 115, 50, 250)), 16, {}),
  ("похудение вечер 20:00", S((1200, 125, 40, 90), goal="lose"), 20, {}),
  ("маленький остаток 21:00", S((2700, 130, 70, 345)), 21, {}),
  ("утро 9:00", S((400, 20, 10, 60)), 9, {"none": 1}),
]
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for lang in ["ru", "en"]:
      for name, st, hh, chk in CASES:
        pg = b.new_page(viewport={"width": 360, "height": 800}, device_scale_factor=2); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.clock.install(time=datetime.datetime(td.year, td.month, td.day, hh, 5))
        pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(st)))
        pg.goto(f"http://localhost:8765/?lang={lang}"); pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        tip = pg.evaluate("(()=>{const t=document.querySelector('#t-ins .tip');if(!t)return null;return {t:t.querySelector('b').innerText,p:t.querySelector('p').innerText,rows:[...t.querySelectorAll('.sug-r')].map(r=>[r.querySelector('.sug-n').innerText,r.querySelector('.sug-v').innerText]),fit:[...t.querySelectorAll('.sug-r')].every(r=>r.getBoundingClientRect().right<=t.getBoundingClientRect().right-10)}})()")
        kleft = NM["k"] - st["days"][td.isoformat()][0]["k"]
        print(f"[{lang}] {name}: {tip and tip['t']} | {tip and tip['p']}")
        for r in (tip or {}).get("rows", []): print("     ", r[0], "—", r[1])
        if not tip: bad.append((name, "нет подсказки")); pg.close(); continue
        if " 0 г" in tip["p"] or " 0 g" in tip["p"]: bad.append((name, "0 г"))
        for n, v in tip["rows"]:
            k = int(re.sub(r"\D", "", v.split("·")[1]))
            if k > kleft: bad.append((name, "порция больше остатка", n, v))
        if chk.get("none") and tip["rows"]: bad.append((name, "утром не нужно"))
        if chk.get("own") and lang == "ru" and not any(chk["own"] == r[0] for r in tip["rows"]): bad.append((name, "нет своего продукта"))
        if lang == "en" and re.search(r"[А-Яа-я]", tip["t"] + tip["p"] + "".join(a + b_ for a, b_ in tip["rows"] if a != "Рисовые хлебцы")): bad.append((name, "не переведено", tip))
        if not tip["fit"]: bad.append((name, "вылезает"))
        if errs: bad.append(errs)
        if lang == "ru" and name.startswith("мой случай"): pg.locator("#t-ins .tip").screenshot(path="/tmp/sug_ru.png")
        if lang == "en" and name.startswith("мой случай"): pg.locator("#t-ins .tip").screenshot(path="/tmp/sug_en.png")
        pg.close()
    b.close()
print("ISSUES", bad or "none")
