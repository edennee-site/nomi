# Профиль: строка «В среднем за день. В день тренировки X, в день отдыха Y» совпадает с нормами дней на главном
import json, re, sys
from playwright.sync_api import sync_playwright
exec(open('normcons.py').read().split("CASES =")[0])
num = lambda t: int(re.sub(r"[^\d]", "", t or "0") or 0)
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, S in [("тренировки", mk()), ("без дней", mk(train=False)), ("ручная", mk(manual=True))]:
        for lang in ["ru", "en", "kk", "uz"]:
          for theme in ["light", "dark"]:
            pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2, color_scheme=theme); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(S)))
            pg.goto(f"http://localhost:8765/?lang={lang}"); pg.wait_for_timeout(1300)
            pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
            mains = set()
            if name == "тренировки" and lang == "ru" and theme == "light":
                pg.evaluate("document.querySelector('[data-tab=history]').click()"); pg.wait_for_timeout(400)
                for k in pg.evaluate("[...document.querySelectorAll('#h-days .prow')].map(r=>r.dataset.k)"):
                    pg.evaluate("document.querySelector('[data-tab=history]').click()"); pg.wait_for_timeout(300)
                    pg.evaluate("k=>document.querySelector('#h-days .prow[data-k=\"'+k+'\"]').click()", k); pg.wait_for_timeout(500)
                    mains.add(num(pg.inner_text("#v-kn")))
            pg.evaluate("document.querySelector('[data-tab=profile]').click()"); pg.wait_for_timeout(900)
            vis = pg.evaluate("!document.querySelector('#pr-avg').hidden")
            txt = pg.evaluate("document.querySelector('#pr-avg').textContent") if vis else ""
            k = num(pg.inner_text("#pr-k"))
            nums = [int(x) for x in re.findall(r"\d+", re.sub(r"(?<=\d)[^\w,.]+(?=\d)", "", txt))]
            box = pg.evaluate("(()=>{const c=document.querySelector('#pr-avg').closest('.grad').getBoundingClientRect(),e=document.querySelector('#pr-avg').getBoundingClientRect();return [e.left>=c.left+8,e.right<=c.right-8,e.height]})()")
            print(name, lang, theme, "норма", k, "|", txt, "| главный", sorted(mains))
            if name == "тренировки":
                if not vis or len(nums) != 2: bad.append((name, lang, theme, "нет строки", txt))
                elif mains and set(nums) != mains: bad.append((name, "не совпадает с главным", nums, mains))
                if vis and not (box[0] and box[1]): bad.append((name, lang, theme, "вылезает", box))
                if re.search(r"[А-Яа-я]", txt) and lang in ("en", "uz"): bad.append((lang, "не переведено", txt))
            elif vis: bad.append((name, lang, "строка не должна быть", txt))
            if errs: bad.append(errs)
            if lang in ("ru", "en") and name == "тренировки":
                pg.evaluate("document.querySelector('#pr-k').closest('.grad').scrollIntoView({block:'center'})"); pg.wait_for_timeout(400)
                pg.locator("#pr-k").locator("xpath=ancestor::div[contains(@class,'grad')]").screenshot(path=f"/tmp/pravg_{lang}_{theme}.png")
            pg.close()
    b.close()
print("ISSUES", bad or "none")
