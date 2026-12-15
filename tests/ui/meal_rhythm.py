"""Nomi's meal-rhythm card. Run with a local static server; no live requests."""
import ast
import datetime as dt
import json
import os
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

DIR = Path(__file__).parent
URL = os.environ.get("NOMI_TEST_URL", "http://127.0.0.1:8765").rstrip("/") + "/"
NOW = dt.datetime(2026, 12, 15, 12, 30, tzinfo=dt.timezone.utc)
MEALS = ("breakfast", "lunch", "dinner", "snack")
TG = next(n.value.value for n in ast.parse((DIR / "t5.py").read_text()).body
          if isinstance(n, ast.Assign) and n.targets[0].id == "TG_STUB")
TEXT = {
    "ru": ("Ритм питания", "11 из 14 дней", "калорий приходится на ужин"),
    "en": ("Meal patterns", "11 of 14 days", "of calories come from dinner"),
    "kk": ("Тамақтану ырғағы", "11 / 14 күн", "калория кешкі асқа тиесілі"),
    "uz": ("Ovqatlanish ritmi", "11 / 14 kun", "kaloriya kechki ovqatga to‘g‘ri keladi"),
}


def fixture(pattern, invalid=False, theme="light"):
    keys = lambda i: (NOW - dt.timedelta(days=i)).date().isoformat()
    days = {}
    for i, kcal in enumerate(pattern, 1):
        if kcal:
            days[keys(i)] = [dict(id=f"e{i}-{j}", n="Пример", k=n, p=20, f=10,
                                  c=25, g=190, meal=m) for j, (m, n) in
                             enumerate(zip(MEALS, kcal)) if n is not None]
    if invalid:
        # A large single meal, a tiny two-meal day, and out-of-window entries.
        days[keys(12)] = [dict(n="Пример", meal="dinner", k=1800)]
        days[keys(13)] = [dict(n="Пример", meal="breakfast", k=25), dict(n="Пример", meal="lunch", k=25)]
        for i in [-1, 0, 15]:
            days[keys(i)] = [dict(n="Пример", meal="snack", k=9950), dict(n="Пример", meal="dinner", k=50)]
    return dict(v=1, onboarded=True, days=days, weights={},
                profile=dict(name="Алекс", sex="m", age=31, height=175, weight=80, goal="keep",
                             train=dict(n=0, min=0, type="strength"),
                             manual=dict(on=True, k=1800, p=90, f=60, c=225)),
                settings=dict(theme=theme, carry=False, coachDay=keys(0)))


def page_for(browser, lang, data, width=390, old=None):
    ctx = browser.new_context(viewport={"width": width, "height": 844}, is_mobile=True, has_touch=True,
                              timezone_id="UTC")
    page = ctx.new_page()
    page.clock.set_fixed_time(NOW)
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))

    def route(r):
        u = r.request.url
        if "telegram.org" in u:
            r.fulfill(content_type="text/javascript", body=TG)
        elif u.startswith(URL):
            if old and "/app.js?" in u:
                r.fulfill(content_type="text/javascript", body=old)
            else:
                r.continue_()
        else:
            r.abort()

    page.route("**/*", route)
    page.add_init_script("localStorage.setItem('porsiya.v1'," + json.dumps(json.dumps(data)) + ");")
    page.goto(URL + "?lang=" + lang)
    page.locator("#s-today.active #t-ava").wait_for()
    page.locator("#t-ava").click()
    page.locator("#sheet.open .nr-h").wait_for()
    return ctx, page, errs


def main():
    sample = fixture([(342, 558, 684, 216)] * 11, invalid=True)
    # The mean of daily shares is not the share from pooled calorie totals.
    average = fixture([(320, 80, 320, 80), (100, 300, 1400, 200)] * 2 + [(320, 80, 320, 80)])
    few = fixture([(300, 400, 700, 100)] * 4)
    ties = fixture([(250, 250, 250, 250)] * 5, theme="dark")
    with sync_playwright() as p:
        chromium = os.environ.get("NOMI_TEST_CHROMIUM")
        b = p.chromium.launch(**({"executable_path": chromium, "args": ["--no-sandbox", "--no-zygote",
                            "--disable-gpu"]} if chromium else {}))
        for lang in TEXT:
            c, page, errs = page_for(b, lang, sample, width=320 if lang != "ru" else 390)
            box = page.locator(".nr-rhythm")
            for sel, expect in zip((".card-t", ".nr-rhythm-days", ".nr-rhythm-focus span"), TEXT[lang]):
                page.wait_for_function("([s,t])=>document.querySelector(s)?.textContent.trim()===t",
                                       arg=[".nr-rhythm " + sel, expect])
            assert box.locator(".nr-rhythm-focus b").inner_text() == "38%"
            assert box.locator(".nr-rhythm-meals b").all_inner_texts() == ["19%", "31%", "12%"]
            assert box.locator(".nr-rhythm-dots, .drow").count() == 0
            rule = box.locator(".nr-rhythm-rule")
            assert rule.get_attribute("aria-hidden") == "true" and not rule.inner_text()
            assert rule.evaluate("e=>e.getBoundingClientRect().height") == 1
            assert box.locator(".nr-rhythm-head").evaluate("""e=>
                Math.abs(e.querySelector('.card-t').getBoundingClientRect().top -
                         e.querySelector('.nr-rhythm-days').getBoundingClientRect().top) < 0.5
            """)
            assert box.evaluate("""e => {
                const rect = s => e.querySelector(s).getBoundingClientRect();
                const focus = rect('.nr-rhythm-focus'), rule = rect('.nr-rhythm-rule'),
                      meals = rect('.nr-rhythm-meals');
                return rule.y > focus.bottom && rule.bottom < meals.y && rule.width === meals.width;
            }""")
            assert box.locator("svg").count() == 0
            assert box.evaluate("e=>e.nextElementSibling?.classList.contains('nr-end')")
            assert box.evaluate("e=>e.scrollWidth<=e.clientWidth")
            assert box.locator(".nr-rhythm-meals").evaluate("""e=>{
                const a=[...e.querySelectorAll('span')].map(x=>x.getBoundingClientRect()), r=e.getBoundingClientRect();
                return Math.abs(a[0].left-r.left)<1 && Math.abs((a[1].left+a[1].right-r.left-r.right)/2)<1
                  && Math.abs(a[2].right-r.right)<1;
            }""")
            assert not errs, errs
            print(lang, "11 of 14, four percentages, static divider and top alignment, no overflow")
            c.close()
        c, page, errs = page_for(b, "ru", few)
        assert page.locator(".nr-rhythm").count() == 0 and not errs
        c.close()
        c, page, errs = page_for(b, "ru", average)
        assert page.locator(".nr-rhythm-focus b").inner_text() == "52%"
        assert page.locator(".nr-rhythm-meals b").all_inner_texts() == ["26%", "12%", "10%"] and not errs
        c.close()
        c, page, errs = page_for(b, "ru", ties)
        assert page.locator(".nr-rhythm-focus span").inner_text() == "калорий приходится на завтрак"
        assert page.locator(".nr-rhythm-meals b").all_inner_texts() == ["25%", "25%", "25%"] and not errs
        assert page.locator(".nr-rhythm-rule").evaluate("e=>getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'")
        c.close()
        # Optional exact baseline: prior review blocks and text remain in the same order.
        baseline = os.environ.get("NOMI_RHYTHM_BASE")
        if baseline:
            old = subprocess.check_output(["git", "show", f"{baseline}:app.js"], cwd=DIR.parent.parent)
            def old_blocks(code=None):
                c, page, errs = page_for(b, "ru", sample, old=code)
                x = page.evaluate("""()=>[...document.querySelector('#sh-body').children]
                           .filter(x=>!x.classList.contains('nr-rhythm')).map(x=>[x.className,x.innerText])""")
                assert not errs, errs
                c.close()
                return x
            assert old_blocks(old) == old_blocks()
        b.close()
    print("ISSUES none")


if __name__ == "__main__":
    main()
