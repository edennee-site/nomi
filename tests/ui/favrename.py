# 2.1.296: переименование записи, которая сохранена в «Моих блюдах» или в наборе: название там меняется тоже, звёздочка не пропадает
from playwright.sync_api import sync_playwright
TG = "window.Telegram={WebApp:{ready(){},expand(){},initData:'',initDataUnsafe:{},themeParams:{},colorScheme:'light',onEvent(){},offEvent(){},MainButton:{hide(){},show(){},setText(){},onClick(){},offClick(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},platform:'ios',version:'7.0',isVersionAtLeast(){return false}}};"
iss = []
def ok(c, why):
    if not c: iss.append(why)
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def hd(rq):
        u = rq.request.url
        if "telegram.org" in u: return rq.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return rq.abort()
        rq.continue_()
    pg.route("**/*", hd); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    pg.evaluate("window.NOMI_WK = false")
    def setup():
        pg.evaluate("""() => { const S = __porsiya.wk.S(), d = new Date(), k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
          S.days[k] = [{ id: "z1", n: "Гречка", k: 200, p: 7, f: 2, c: 40, g: 150, meal: "lunch", t: Date.now() - 9e5 },
                       { id: "z2", n: "Курица", k: 250, p: 40, f: 8, c: 0, g: 150, meal: "dinner", t: Date.now() - 5e5 },
                       { id: "z3", n: "Рис", k: 200, p: 4, f: 1, c: 44, g: 150, meal: "dinner", t: Date.now() - 4e5 }];
          S.my = [{ n: "Гречка", g: 150, k: 133, p: 4.7, f: 1.3, c: 26.7, t: [] }, { n: "Овсянка", g: 0, k: 300, p: 10, f: 6, c: 50, t: [] }];
          S.combos = [{ id: "cb1", n: "Ужин", items: [{ n: "Курица", g: 150, k: 250, p: 40, f: 8, c: 0 }, { n: "Рис", g: 150, k: 200, p: 4, f: 1, c: 44 }] }];
          __porsiya.wk.render(); }""")
        pg.wait_for_timeout(500)
    def rename(id, nn, star=False):
        pg.click(f'.item[data-id="{id}"]'); pg.wait_for_timeout(700)
        on0 = pg.evaluate("document.querySelector('#pe-fav').classList.contains('on')")
        pg.fill("#pe-n", nn); pg.wait_for_timeout(100)
        on1 = pg.evaluate("document.querySelector('#pe-fav').classList.contains('on')")
        if star: pg.click("#pe-fav"); pg.wait_for_timeout(200)
        pg.wait_for_timeout(900); pg.click("#pe-save"); pg.wait_for_timeout(900)
        return on0, on1
    S = lambda: pg.evaluate("(() => { const S = __porsiya.wk.S(); return { my: S.my.map(x => x.n), cb: S.combos.map(c => c.items.map(x => x.n)) }; })()")
    # 1) одно блюдо в «Моих блюдах»
    setup(); on0, on1 = rename("z1", "Гречка отварная")
    ok(on0 and on1, f"звёздочка в карточке пропала при вводе: {on0} {on1}")
    s = S(); ok(s["my"] == ["Гречка отварная", "Овсянка"], f"«Мои блюда» не переименованы: {s['my']}")
    # 2) набор
    setup(); rename("z2", "Куриная грудка")
    s = S(); ok(s["cb"] == [["Куриная грудка", "Рис"]], f"набор не переименован: {s['cb']}")
    ok(s["my"] == ["Гречка", "Овсянка"], f"«Мои блюда» изменились зря: {s['my']}")
    # 3) переименовали и сняли звёздочку: из «Моих блюд» убирается исходное блюдо
    setup(); rename("z1", "Гречка 2", star=True)
    s = S(); ok(s["my"] == ["Овсянка"], f"снятие звёздочки после правки названия: {s['my']}")
    # 4) новое название уже есть в «Моих блюдах»: исходное не трогаем, дублей нет
    setup(); rename("z1", "Овсянка")
    s = S(); ok(s["my"].count("Овсянка") == 1, f"дубль в «Моих блюдах»: {s['my']}")
    # 5) блюдо не в избранном: «Мои блюда» не меняются
    setup(); pg.evaluate("__porsiya.wk.S().my = [{ n: 'Овсянка', g: 0, k: 300, p: 10, f: 6, c: 50, t: [] }]"); rename("z1", "Гречка 3")
    s = S(); ok(s["my"] == ["Овсянка"], f"лишнее в «Моих блюдах»: {s['my']}")
    ok(not errs, f"ошибки: {errs[:3]}")
    print("ISSUES", ("\n".join(iss)) if iss else "none"); b.close()
