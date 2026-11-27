# Стандартный список подсказки: у каждого продукта есть цифры и перевод на 3 языка, цифры правдоподобны (ккал сходятся с БЖУ),
# ни один не считается вредным, и подсказка не советует жирное сверх остатка жиров.
import json, re
from playwright.sync_api import sync_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(r):
        u = r.request.url
        if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return r.abort()
        r.continue_()
    pg.route("**/*", h); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    L = pg.evaluate("__porsiya.sugList()"); pg.add_script_tag(url="http://localhost:8765/dict.js"); D = pg.evaluate("window.NOMI_DICT"); bad = []  # 2.1.288: на русской странице переводы не грузятся, берём общий файл dict.js
    print("продуктов:", len(L))
    if len(L) < 120: bad.append(("мало продуктов", len(L)))
    rare = [x["n"] for x in L if re.search("мошкичири|мастав|димлам|долм|лобио|шурп|катык|сузьм|ачичук|маш |лагман|нарын|курт", x["n"].lower())]
    if rare: bad.append(("редкие местные блюда в списке", rare))
    if len(set(x["n"] for x in L)) != len(L): bad.append("повторы")
    for x in L:
        n = x["n"]
        if not x.get("k") or not x.get("g"): bad.append(("нет цифр", n)); continue
        calc = x["p"] * 4 + x["f"] * 9 + x["c"] * 4
        if abs(calc - x["k"]) > max(25, x["k"] * 0.2): bad.append(("ккал не сходятся с БЖУ", n, x["k"], round(calc)))
        if x["junk"]: bad.append(("считается вредным", n))
        if not x["good"]: bad.append(("не проходит как обычная еда", n))
        for l in ("en", "kk", "uz"):
            if not re.search(r"\d", n) and n not in D[l]: bad.append(("нет перевода", l, n))
    # подсказка не выводит жиры за остаток: при любом остатке каждая предложенная порция даёт жира не больше остатка + 6 г
    for kL, pL, fL, cL in [(800, 10, 5, 150), (600, 40, 0, 60), (500, 5, 30, 60), (900, 60, 25, 90), (300, 30, 2, 20), (1200, 80, 40, 120)]:
        out = pg.evaluate("([k,p,f,c])=>__porsiya.sugTry(k,p,f,c)", [kL, pL, fL, cL])
        for x in out:
            if x["F"] > fL + 6.01: bad.append(("жирное сверх остатка", x["n"], x["F"], fL))
            if x["K"] > kL: bad.append(("калорий больше остатка", x["n"]))
        print(f"осталось {kL} ккал, Б {pL} Ж {fL} У {cL}:", ", ".join(f'{x["n"]} {x["g"]} г' for x in out[:6]) or "ничего")
    if errs: bad.append(errs)
    print("ISSUES", bad or "none")
