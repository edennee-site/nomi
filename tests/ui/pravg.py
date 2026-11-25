# Профиль: у кого выбраны дни тренировок, рядом с нормой «ккал в среднем», у остальных просто «ккал»
import json, re
from playwright.sync_api import sync_playwright
exec(open('normcons.py').read().split("CASES =")[0])
WANT = {"ru": "ккал в среднем", "en": "kcal on average", "kk": "орташа ккал", "uz": "kkal o‘rtacha"}
PLAIN = {"ru": "ккал", "en": "kcal", "kk": "ккал", "uz": "kkal"}
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, S in [("тренировки", mk()), ("без дней", mk(train=False)), ("ручная", mk(manual=True))]:
        for lang in ["ru", "en", "kk", "uz"]:
          for theme in ["light", "dark"]:
            pg = b.new_page(viewport={"width": 360, "height": 640}, device_scale_factor=2, color_scheme=theme); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(S)))
            pg.goto(f"http://localhost:8765/?lang={lang}"); pg.wait_for_timeout(1300)
            pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
            pg.evaluate("document.querySelector('[data-tab=profile]').click()"); pg.wait_for_timeout(900)
            of = pg.inner_text("#pr-kof").strip()
            fit = pg.evaluate("(()=>{const c=document.querySelector('#pr-kof').closest('.grad').getBoundingClientRect(),e=document.querySelector('#pr-kof').getBoundingClientRect(),n=document.querySelector('#pr-k').getBoundingClientRect();return e.right<=c.right-8 && Math.abs(e.bottom-n.bottom)<20})()")
            want = WANT[lang] if name == "тренировки" else PLAIN[lang]
            print(name, lang, theme, repr(of))
            if of != want: bad.append((name, lang, of))
            if not fit: bad.append((name, lang, theme, "не помещается"))
            if errs: bad.append(errs)
            if name == "тренировки" and theme == "light" and lang in ("ru", "kk"):
                pg.locator("#pr-k").locator("xpath=ancestor::div[contains(@class,'grad')]").screenshot(path=f"/tmp/pravg_{lang}.png")
            pg.close()
    b.close()
print("ISSUES", bad or "none")
