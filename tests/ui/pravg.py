# Профиль: норма и БЖУ на сегодня = главный экран; в день тренировки плашка «С учётом тренировки»
import json, re, datetime
from playwright.sync_api import sync_playwright
exec(open('normcons.py').read().split("CASES =")[0])
num = lambda t: int(re.sub(r"[^\d]", "", t or "0") or 0)
tdw = td.weekday()
def mk2(trainToday, carry=False):
    S = mk(carry=carry); S["profile"]["train"]["days"] = [tdw, (tdw + 2) % 7, (tdw + 4) % 7] if trainToday else [(tdw + 1) % 7, (tdw + 3) % 7, (tdw + 5) % 7]; return S
CASES = [("сегодня тренировка", mk2(True), True), ("сегодня отдых", mk2(False), False), ("тренировка+баланс", mk2(True, True), True),
         ("без дней", mk(train=False), False), ("ручная", mk(manual=True), False)]
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, S, tr in CASES:
        for lang in ["ru", "en", "kk", "uz"]:
          for theme in ["light", "dark"]:
            pg = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, color_scheme=theme); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(S)))
            pg.goto(f"http://localhost:8765/?lang={lang}"); pg.wait_for_timeout(1300)
            pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
            mk_ = num(pg.inner_text("#v-kn"))
            mac = [(lambda t: num(t) if t.startswith("из") else 0)(pg.evaluate(f"(document.querySelector('#s-{k}')||{{}}).textContent||''")) for k in "pfc"]
            pg.evaluate("document.querySelector('[data-tab=profile]').click()"); pg.wait_for_timeout(1400)
            pk = num(pg.inner_text("#pr-k")); pm = [num(pg.inner_text(f"#pr-{k}")) for k in "pfc"]
            pill = pg.evaluate("!document.querySelector('#pr-tr').hidden")
            fit = pg.evaluate("(()=>{const c=document.querySelector('#pr-tr').closest('.grad').getBoundingClientRect(),e=document.querySelector('#pr-tr').getBoundingClientRect();return e.right<=c.right-8})()")
            print(name, lang, theme, "главный", mk_, mac, "| профиль", pk, pm, "плашка", pill, pg.inner_text("#pr-tr") if pill else "")
            if pk != mk_: bad.append((name, lang, "норма", pk, mk_))
            if any(a and a != b_ for a, b_ in zip(mac, pm)): bad.append((name, lang, "БЖУ", pm, mac))
            if pill != tr: bad.append((name, lang, "плашка", pill))
            if pill and not fit: bad.append((name, lang, theme, "вылезает"))
            if pill and lang in ("en", "uz") and re.search(r"[А-Яа-я]", pg.inner_text("#pr-tr")): bad.append((lang, "не переведено"))
            if errs: bad.append(errs)
            if name == "сегодня тренировка" and theme == "light" and lang in ("ru", "kk"):
                pg.locator("#pr-k").locator("xpath=ancestor::div[contains(@class,'grad')]").screenshot(path=f"/tmp/pravg_{lang}.png")
            pg.close()
    b.close()
print("ISSUES", bad or "none")
