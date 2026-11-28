# 2.1.288: переводы грузятся по языку. Русскому не грузятся вовсе, остальным только свой файл; смена языка догружает файл и переводит экран;
# без сети смена языка не ломает приложение: тост и прежний язык
import sys
from playwright.sync_api import sync_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
iss = []
def ok(c, m):
    print(("ok  " if c else "BAD ") + m)
    if not c: iss.append(m)
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(lang, block=False):
        pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []; got = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        def h(r):
            u = r.request.url
            if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
            if "workers.dev" in u or "google" in u or "gstatic" in u: return r.abort()
            if "/dict" in u:
                got.append(u.split("/")[-1].split("?")[0])
                if block: return r.abort()
            r.continue_()
        pg.route("**/*", h)
        pg.goto(f"http://localhost:8765/?demo=1" + (f"&lang={lang}" if lang else "")); pg.wait_for_timeout(2200)
        return pg, errs, got
    # 1) русский: файлов переводов нет
    pg, errs, got = page("ru")
    ok(got == [], f"ru: переводы не грузятся ({got})")
    ok("Сегодня" in pg.inner_text("body"), "ru: экран на русском")
    # смена на английский через окно «Язык»
    pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    pg.click('.tab[data-tab="profile"]'); pg.wait_for_timeout(500)
    pg.click('#pr-lang'); pg.wait_for_timeout(600)
    pg.click('[data-lang="en"]'); pg.wait_for_timeout(1500)
    ok(got == ["dict-en.js"], f"ru→en: догружен только en ({got})")
    t = pg.inner_text("body")
    ok("Profile" in t and "Профиль" not in t, "ru→en: экран переведён")
    ok(pg.inner_text("#pr-lang .pv").strip() == "English", f"ru→en: в строке «Язык» написано English ({pg.inner_text('#pr-lang .pv').strip()})")
    pg.click('.tab[data-tab="today"]'); pg.wait_for_timeout(800)
    ok("Today" in pg.inner_text("body") or "Calories" in pg.inner_text("body"), "en: главный экран переведён")
    # en→kk→ru→uz
    for l, word in (("kk", "Профиль"), ("uz", "Profil")):
        pg.click('.tab[data-tab="profile"]'); pg.wait_for_timeout(400)
        pg.click('#pr-lang'); pg.wait_for_timeout(600)
        pg.click(f'[data-lang="{l}"]'); pg.wait_for_timeout(1500)
        ok(f"dict-{l}.js" in got, f"→{l}: файл загружен")
        ok(word in pg.inner_text("body"), f"→{l}: экран на {l}")
        nm = {"kk": "Қазақша", "uz": "O‘zbekcha"}[l]; ok(pg.inner_text("#pr-lang .pv").strip() == nm, f"→{l}: в строке «Язык» {nm} ({pg.inner_text('#pr-lang .pv').strip()})")
    ok(not errs, f"ошибок нет {errs[:2]}")
    pg.close()
    # 2) английский при запуске: грузится только свой файл
    for l in ("en", "kk", "uz"):
        pg, errs, got = page(l)
        ok(got == [f"dict-{l}.js"], f"{l} при запуске: только свой файл ({got})")
        ok(not any("а" <= c <= "я" for c in pg.inner_text("#tabbar").lower()) if l != "kk" else True, f"{l}: панель вкладок переведена")
        ok(not errs, f"{l}: ошибок нет {errs[:1]}")
        pg.close()
    # 3) без сети смена языка: тост, язык прежний, без ошибок
    pg, errs, got = page("ru", block=True)
    pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    pg.click('.tab[data-tab="profile"]'); pg.wait_for_timeout(500)
    pg.click('#pr-lang'); pg.wait_for_timeout(600)
    pg.click('[data-lang="en"]'); pg.wait_for_timeout(1500)
    t = pg.inner_text("body")
    ok("Не удалось загрузить язык" in t, "без сети: тост")
    ok("Профиль" in t, "без сети: экран остался русским")
    ok(pg.inner_text("#pr-lang .pv").strip() == "Русский", "без сети: в строке «Язык» Русский")
    ok(pg.evaluate("NOMI_I18N.pref") == "ru" or pg.evaluate("NOMI_I18N.pref") == "auto", f"без сети: выбор языка вернулся ({pg.evaluate('NOMI_I18N.pref')})")
    ok(not errs, f"без сети: ошибок нет {errs[:2]}")
    pg.close()
    b.close()
print("ISSUES", iss if iss else "none")
