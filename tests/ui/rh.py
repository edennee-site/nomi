# 2.1.292: час вечерних сообщений (remindHour): через час после обычной последней записи, 19..22; 23 только у тех, кто обычно записывает после 22:00
import datetime
from playwright.sync_api import sync_playwright
TG = "window.Telegram={WebApp:{ready(){},expand(){},initData:'',initDataUnsafe:{},themeParams:{},colorScheme:'light',onEvent(){},offEvent(){},MainButton:{hide(){},show(){},setText(){},onClick(){},offClick(){}},BackButton:{show(){},hide(){},onClick(){},offClick(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},platform:'ios',version:'7.0',isVersionAtLeast(){return false}}};"
CASES = [("мало дней", [(19, 0)] * 3, 21), ("ужин 19:00", [(19, 0)] * 8, 20), ("ужин 20:40", [(20, 40)] * 8, 22), ("ужин 21:30", [(21, 30)] * 8, 22), ("всё в 22:20", [(22, 20)] * 8, 23), ("в 23:30", [(23, 30)] * 8, 23), ("обед 13:00", [(13, 0)] * 8, 19)]
iss = []
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(rq):
        u = rq.request.url
        if "telegram.org" in u: return rq.fulfill(status=200, content_type="application/javascript", body=TG)
        if "workers.dev" in u or "google" in u or "gstatic" in u: return rq.abort()
        rq.continue_()
    pg.route("**/*", h); pg.clock.install(time=datetime.datetime(2026, 9, 20, 9)); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(2000)
    for name, times, want in CASES:
        got = pg.evaluate("""(times) => { const P = __porsiya, days = {}; times.forEach(([h, m], i) => { const d = new Date(2026, 8, 19 - i, h, m); const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
          days[k] = [{ id: "a" + i, n: "Гречка", k: 500, p: 20, f: 5, c: 60, g: 200, meal: "dinner", t: +d, src: "manual" }]; });
          P.simTip({ v: 1, onboarded: true, profile: { name: "P", sex: "m", age: 30, height: 180, weight: 75, goal: "keep", steps: 0, train: { n: 0, min: 60, type: "strength" }, manual: { on: false, k: 0, p: 0, f: 0, c: 0 } }, days, weights: {}, settings: {} }); return P.rh(); }""", times)
        print(("ok " if got == want else "BAD"), name, got, "ждали", want)
        if got != want: iss.append(name)
    if errs: iss.append(errs[:2])
    print("ISSUES", iss or "none"); b.close()
