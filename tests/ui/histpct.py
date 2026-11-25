# % нормы в «Истории» совпадает с главным экраном (дни тренировок / отдыха)
import json, datetime
from playwright.sync_api import sync_playwright
TG_STUB = ""
td = datetime.date.today()
def k(d): return d.isoformat()
days = {}
for i in range(7):
    d = td - datetime.timedelta(days=i)
    days[k(d)] = [{"id": f"e{i}", "n": "Еда", "k": 2355 - i*50, "p": 140, "f": 80, "c": 240, "g": 500, "m": "lunch", "t": "12:00"}]
wd = [(td - datetime.timedelta(days=i)).isoweekday() % 7 for i in (0, 2, 4)]
S = {"v": 1, "onboarded": True, "profile": {"name": "Т", "sex": "m", "age": 26, "height": 175, "weight": 72, "goal": "gain",
     "train": {"n": 3, "min": 60, "type": "strength", "days": wd}, "steps": 0, "manual": {"on": False, "k": 0, "p": 0, "f": 0, "c": 0}},
     "days": days, "weights": [], "settings": {}}
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.add_init_script(TG_STUB + "localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(S)))
    pg.goto("http://localhost:8765/?lang=ru"); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelector('[data-tab=history]').click()"); pg.wait_for_timeout(900)
    rows = pg.evaluate("[...document.querySelectorAll('#h-days .prow')].map(r=>[r.dataset.k, r.querySelector('.pv2 span').textContent])")
    for i,(key, txt) in enumerate(rows):
        pg.evaluate("document.querySelector('[data-tab=history]').click()"); pg.wait_for_timeout(500)
        pg.evaluate("i=>document.querySelectorAll('#h-days .prow')[i].click()", i); pg.wait_for_timeout(700)
        chip = pg.evaluate("(document.querySelector('#cal-chip')||{}).textContent||(document.querySelector('.sheet .chip,.sheet .mtag')||{}).textContent")
        print(key, "история:", txt, "| главный:", chip)
        if txt.split('%')[0] != (chip or '').split('%')[0]: bad.append(key)
        pg.evaluate("document.querySelector('.sheet .close,.sh-x')&&document.querySelector('.sheet .close,.sh-x').click()"); pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    print("ISSUES", bad or "none")
    b.close()
