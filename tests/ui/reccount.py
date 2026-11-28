# 2.1.297: «Записей» в профиле: всё, что добавлено за один раз (фото с 5 блюдами, набор), одна запись; старые записи без поля b считаются по времени подряд
from playwright.sync_api import sync_playwright
TG = "window.Telegram={WebApp:{ready(){},expand(){},initData:'',initDataUnsafe:{},themeParams:{},colorScheme:'light',onEvent(){},offEvent(){},MainButton:{hide(){},show(){},setText(){},onClick(){},offClick(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},platform:'ios',version:'7.0',isVersionAtLeast(){return false}}};"
iss = []
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def hd(rq):
        u = rq.request.url
        if "telegram.org" in u: return rq.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return rq.abort()
        rq.continue_()
    pg.route("**/*", hd); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    def prof():
        pg.click('.tab[data-tab="profile"]'); pg.wait_for_timeout(600)
        v = pg.evaluate("[...document.querySelectorAll('span')].find(s => s.textContent === 'Записей').nextElementSibling.textContent")
        pg.click('.tab[data-tab="today"]'); pg.wait_for_timeout(400); return int(v.replace(" ", "").replace(" ", ""))
    pg.evaluate("""() => { const S = __porsiya.wk.S(); S.days = {}; const t0 = new Date(2026, 10, 20, 9).getTime();
      // старые записи без b: фото из 3 блюд (время подряд), одно блюдо вручную, ещё фото из 2 блюд в тот же завтрак позже
      S.days["2026-11-20"] = [
        { id: "a1", n: "Яйца", k: 150, p: 12, f: 10, c: 1, g: 100, meal: "breakfast", t: t0, src: "photo" },
        { id: "a2", n: "Хлеб", k: 150, p: 5, f: 2, c: 28, g: 60, meal: "breakfast", t: t0 + 1, src: "photo" },
        { id: "a3", n: "Кофе", k: 20, p: 1, f: 1, c: 2, g: 200, meal: "breakfast", t: t0 + 2, src: "photo" },
        { id: "a4", n: "Банан", k: 90, p: 1, f: 0, c: 20, g: 100, meal: "breakfast", t: t0 + 60000, src: "db" },
        { id: "a5", n: "Сыр", k: 100, p: 7, f: 8, c: 0, g: 30, meal: "breakfast", t: t0 + 90000, src: "photo" },
        { id: "a6", n: "Масло", k: 70, p: 0, f: 8, c: 0, g: 10, meal: "breakfast", t: t0 + 90001, src: "photo" } ];
      __porsiya.wk.render(); }""")
    n = prof()
    if n != 3: iss.append(f"старые записи: {n}, ждали 3")
    pg.evaluate("""() => { const A = __porsiya.wk.addEntries;
      A([{ n: "Плов", k: 500, p: 20, f: 20, c: 60, g: 300, src: "photo" }, { n: "Салат", k: 80, p: 2, f: 5, c: 6, g: 150, src: "photo" }, { n: "Чай", k: 5, p: 0, f: 0, c: 1, g: 200, src: "photo" }, { n: "Лепёшка", k: 250, p: 8, f: 2, c: 50, g: 100, src: "photo" }, { n: "Компот", k: 60, p: 0, f: 0, c: 15, g: 200, src: "photo" }], "lunch");
      A([{ n: "Яблоко", k: 50, p: 0, f: 0, c: 12, g: 100, src: "db" }], "snack");
      A([{ n: "Курица", k: 250, p: 40, f: 8, c: 0, g: 150, src: "combo" }, { n: "Рис", k: 200, p: 4, f: 1, c: 44, g: 150, src: "combo" }], "dinner");
      __porsiya.wk.render(); }""")
    n = prof()
    if n != 6: iss.append(f"после фото из 5 блюд, яблока и набора: {n}, ждали 6")
    if errs: iss.append(errs[:3])
    print("ISSUES", "\n".join(map(str, iss)) if iss else "none"); b.close()
