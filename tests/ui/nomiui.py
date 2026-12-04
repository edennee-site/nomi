# 2.1.360 Nomi в шапке: только с флагом, нажатие открывает разбор, утром спит, после записи еды свечение, без ошибок.
from playwright.sync_api import sync_playwright
issues = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(q, **kw):
        pg = b.new_page(viewport={"width": 390, "height": 844}, **kw); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.goto("http://localhost:8765/?demo=1&lang=ru" + q); pg.wait_for_timeout(2200); return pg, errs
    pg, errs = page("")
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
    if not pg.evaluate("document.querySelector('#t-ava').classList.contains('zz')"): issues.append("утром не спит")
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
