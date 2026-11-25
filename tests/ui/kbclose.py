# Закрытие окна при открытой клавиатуре: окно ждёт, пока клавиатура уберётся (экран вырастет), и только потом уезжает
import json, datetime
from playwright.sync_api import sync_playwright
src=open('sugall.py').read(); exec(src[:src.index("CASES = [")])
St = S(E(1500, 60, 40, 200), own=False)
bad = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for mode in ["kb", "nokb", "x", "blurfirst", "short"]:
        pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(St)))
        pg.goto("http://localhost:8765/?lang=ru"); pg.wait_for_timeout(1300)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.evaluate("__porsiya.editEntry('a0')")
        pg.wait_for_timeout(700)
        inp = pg.query_selector("#pe-n")
        if not inp: bad.append((mode, "нет поля")); print(pg.inner_text("#sh-title") if pg.query_selector("#sh-title") else "?"); pg.close(); continue
        inp.focus(); pg.wait_for_timeout(100)
        if mode != "nokb": pg.set_viewport_size({"width": 390, "height": 500}); pg.wait_for_timeout(500)
        if mode in ("nokb", "blurfirst", "short"): pg.evaluate("document.activeElement.blur()")
        sel = "#sh-close" if mode == "x" else "#pe-save"
        pg.evaluate(f"document.querySelector('{sel}').click()")
        pg.wait_for_timeout(60)
        open1 = pg.evaluate("document.querySelector('#sheet').classList.contains('open')")
        focused = pg.evaluate("!!(document.activeElement && document.activeElement.matches('input,textarea'))")
        if mode == "short": pg.wait_for_timeout(1100)  # экран так и остался низким (свернули Telegram): закрыться всё равно
        elif mode != "nokb":
            pg.wait_for_timeout(150 if mode == "blurfirst" else 0)
            pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(600)
        else: pg.wait_for_timeout(400)
        open2 = pg.evaluate("document.querySelector('#sheet').classList.contains('open')")
        print(mode, "сразу после нажатия окно открыто:", open1, "| поле в фокусе:", focused, "| после:", open2, errs)
        if mode not in ("nokb",) and not open1: bad.append((mode, "закрылось раньше клавиатуры"))
        if focused: bad.append((mode, "клавиатура не убрана"))
        if open2: bad.append((mode, "не закрылось"))
        if errs: bad.append(errs)
        pg.close()
    # открыть другое окно, пока ждём: новое не должно закрыться
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.add_init_script("localStorage.setItem('porsiya.v1', %s);" % json.dumps(json.dumps(St)))
    pg.goto("http://localhost:8765/?lang=ru"); pg.wait_for_timeout(1300)
    pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
    pg.evaluate("__porsiya.editEntry('a0')"); pg.wait_for_timeout(700)
    pg.focus("#pe-n"); pg.set_viewport_size({"width": 390, "height": 500}); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('#sh-close').click()"); pg.wait_for_timeout(50)
    pg.evaluate("document.querySelector('#fab').click()"); pg.wait_for_timeout(900)
    st = pg.evaluate("[document.querySelector('#sheet').classList.contains('open'), document.querySelector('#sh-title').textContent]")
    print("новое окно во время ожидания:", st)
    if not st[0]: bad.append("новое окно закрылось")
    pg.close(); b.close()
print("ISSUES", bad or "none")
