# 2.1.302: переключатель вытягивается только после нажатия; пока палец держит строку (или прокручивает), кружок не тянется
from playwright.sync_api import sync_playwright
iss = []
with sync_playwright() as pw:
    b = pw.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844}, has_touch=False); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/*", lambda r: r.abort() if ("workers.dev" in r.request.url or "telegram.org" in r.request.url) else r.continue_())
    pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(1500)
    pg.click(".tab[data-tab=profile]"); pg.wait_for_timeout(600)
    W = "() => parseFloat(getComputedStyle(document.querySelector('#pc-t .toggle'), '::after').width)"
    bx = pg.locator("#pc-t").bounding_box(); pg.mouse.move(bx["x"] + 40, bx["y"] + 20)
    pg.mouse.down(); pg.wait_for_timeout(700); w = pg.evaluate(W)
    if w > 24.5: iss.append(f"держу палец: кружок вытянут {w}")
    pg.mouse.up(); pg.wait_for_timeout(600)
    on0 = pg.evaluate("document.querySelector('#pc-t .toggle').classList.contains('on')"); ws = []; pg.click('#pc-t')
    for i in range(12): ws.append(pg.evaluate(W)); pg.wait_for_timeout(40)
    if max(ws) < 28: iss.append(f"после нажатия не вытянулся: {ws}")
    pg.wait_for_timeout(500)
    if pg.evaluate(W) > 24.5: iss.append("после анимации кружок не вернулся")
    on = pg.evaluate("document.querySelector('#pc-t .toggle').classList.contains('on')")
    ws = []; pg.click("#pc-t")
    for i in range(12): ws.append(pg.evaluate(W)); pg.wait_for_timeout(40)
    if max(ws) < 28: iss.append(f"обратно не вытянулся: {ws}")
    if pg.evaluate("document.querySelector('#pc-t .toggle').classList.contains('on')") == on: iss.append("не переключился")
    pg.wait_for_timeout(500); bb = pg.evaluate("(() => { const t = document.querySelector('#pc-t .toggle'), a = getComputedStyle(t, '::after'); return [t.classList.contains('on'), a.transform, a.width]; })()"); print("итог", bb)
    if errs: iss.append(errs[:2])
    print("ISSUES", iss or "none"); b.close()
