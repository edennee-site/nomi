# 2.1.360 Nomi в шапке: только с флагом, нажатие открывает разбор, утром спит, после записи еды свечение, без ошибок.
from playwright.sync_api import sync_playwright
issues = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(q, off=False, **kw):
        pg = b.new_page(viewport={"width": 390, "height": 844}, **kw); errs = []
        if off: pg.add_init_script("window.NOMI_MASCOT = false")
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.goto("http://localhost:8765/?demo=1&lang=ru" + q); pg.wait_for_timeout(2200); return pg, errs
    pg, errs = page("", off=True)  # с 2.1.367 Nomi у всех; выключенный — для проверки, что без него всё как раньше
    if pg.evaluate("!!document.querySelector('#t-ava.nmi')"): issues.append("без флага Nomi в шапке")
    pg.click("#t-ava"); pg.wait_for_timeout(600)
    if pg.evaluate("document.querySelector('#sh-title') && document.querySelector('#sh-title').textContent === 'Разбор от Nomi'"): issues.append("без флага открылся разбор")
    pg, errs = page("&nomi=1")
    if not pg.evaluate("!!document.querySelector('#t-ava.nmi svg .nm-ey')"): issues.append("нет Nomi в шапке")
    d1 = pg.evaluate("document.querySelector('#t-ava .nm-ey').getAttribute('d')"); pg.wait_for_timeout(3500)
    pg.click("#t-ava"); pg.wait_for_timeout(900)
    if pg.evaluate("document.querySelector('#sh-title').textContent") != "Разбор от Nomi": issues.append("не открылся разбор")
    if not pg.evaluate("!!document.querySelector('#nr-m .nm-ey')"): issues.append("нет Nomi в окне")
    t = pg.evaluate("document.querySelector('#sh-body').innerText")
    if any(x in t for x in ("NaN", "undefined", "null")): issues.append("мусор в окне")
    pg.keyboard.press("Escape"); pg.evaluate("window.__porsiya.closeSheet && window.__porsiya.closeSheet()"); pg.wait_for_timeout(700)
    # утро без записей: спит (z), после записи еды просыпается и светится
    pg.evaluate("(()=>{const S=window.__porsiya.S();const k=new Date();const key=k.getFullYear()+'-'+String(k.getMonth()+1).padStart(2,'0')+'-'+String(k.getDate()).padStart(2,'0');delete S.days[key];})()")
    pg.wait_for_timeout(400)
    # 2.1.412: до 7:00 спит (z), с 7:00 до первой еды сонный, без z
    zz, hr = pg.evaluate("[document.querySelector('#t-ava').classList.contains('zz'), new Date().getHours()]")
    if hr < 7 and not zz: issues.append("до 7 утра не спит")
    if hr >= 7 and zz: issues.append("после 7 утра спит с z")
    pg.evaluate("window.__porsiya.wk.addEntries([{n:'Овсянка',k:300,p:10,f:6,c:50,g:200}],'breakfast')"); pg.wait_for_timeout(500)
    if not pg.evaluate("document.querySelector('#t-ava').classList.contains('glow')"): issues.append("нет свечения после еды")
    if pg.evaluate("document.querySelector('#t-ava').classList.contains('zz')"): issues.append("после еды всё ещё спит")
    if errs: issues.append("ошибки: " + "; ".join(errs[:3]))
    # без анимаций (prefers-reduced-motion): рисуется, но не двигается
    pg, errs = page("&nomi=1", reduced_motion="reduce")
    a = pg.evaluate("document.querySelector('#t-ava .nm-ey').getAttribute('d')"); pg.wait_for_timeout(1500); b2 = pg.evaluate("document.querySelector('#t-ava .nm-ey').getAttribute('d')")
    if a != b2: issues.append("при reduced motion двигается")
    if errs: issues.append("ошибки reduced: " + "; ".join(errs[:3]))
print("ISSUES", "none" if not issues else issues)
# 2.1.366: замена от Nomi AI из /me важнее запасных правил; «не нужно» убирает карточку; на наборе замены нет
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.goto("http://localhost:8765/?demo=1&lang=ru&nomi=1"); pg.wait_for_timeout(1800)
    GEN = open(__file__.replace("nomiui.py", "nomirev.py")).read().split('GEN = r"""')[1].split('"""')[0]
    R = pg.evaluate(GEN, ["ideal", "keep", "m", 3, True])
    if not R.get("swap") or "майонез" not in R["swap"]["t"]: issues.append("запасное правило не сработало")
    pg.evaluate("window.__porsiya.nomi.swap({t:'Замени сок на целый фрукт', s:'Так выйдет на 90 ккал меньше'})")
    R = pg.evaluate("window.__porsiya.nomi.review()")
    if not R.get("swap") or R["swap"]["t"] != "Замени сок на целый фрукт": issues.append("замена от ИИ не показана " + str(R.get("swap")))
    pg.evaluate("window.__porsiya.nomi.swap({none:1})"); R = pg.evaluate("window.__porsiya.nomi.review()")
    if R.get("swap"): issues.append("при «не нужно» карточка осталась")
    pg.evaluate("window.__porsiya.nomi.swap({t:'X', s:'Y'})"); R = pg.evaluate(GEN, ["ideal", "gain", "m", 3, True])
    if R.get("swap"): issues.append("замена на наборе")
print("ISSUES2", "none" if not issues else issues)
