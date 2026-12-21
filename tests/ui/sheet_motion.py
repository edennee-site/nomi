"""Opening bottom sheets gets the frame budget; a closed sheet cannot keep animating.
Serve the repository (python -m http.server 8765) before running this test.
"""
import os
from playwright.sync_api import sync_playwright

URL = os.getenv("NOMI_TEST_URL", "http://localhost:8765")
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv("CHROME_BIN"), args=["--no-sandbox", "--no-zygote"])
    for theme in ("light", "dark"):
        pg = b.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                        has_touch=True, color_scheme=theme, timezone_id="Asia/Tashkent")
        pg.route("**/*", lambda r: r.continue_() if r.request.url.startswith(URL + "/") else r.abort())
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL + "/?demo=1&lang=ru", wait_until="domcontentloaded")
        pg.wait_for_selector("#t-ava.nmi")
        pg.wait_for_timeout(650)
        for sel, title in (("#c-p", "Белки"), ("#t-ava", "Разбор от Nomi"),
                           ("#c-f", "Жиры"), ("#c-c", "Углеводы")):
            during = pg.evaluate("""async sel => {
              let paints = 0;
              const set = Element.prototype.setAttribute;
              Element.prototype.setAttribute = function(k, v) {
                if (k === "d" && this.classList.contains("nm-ey")) paints++;
                return set.call(this, k, v);
              };
              try {
                document.querySelector(sel).click();
                const initial = paints; // the first, static pose is visible immediately
                await new Promise(r => setTimeout(r, 230));
                return paints - initial;
              } finally { Element.prototype.setAttribute = set; }
            }""", sel)
            assert during == 0, (theme, title, during)
            assert pg.locator("#sh-title").text_content() == title
            pg.wait_for_timeout(520)
            face = pg.locator("#sh-body .nm-ey").first
            assert face.count(), title
            d0 = face.get_attribute("d")
            assert d0 and pg.evaluate("getComputedStyle(document.querySelector('#sh-body')).overflowY") == "auto"
            pg.wait_for_function("""old => document.querySelector("#sh-body .nm-ey").getAttribute("d") !== old""", arg=d0)
            pg.locator("#sh-close").click()
            pg.wait_for_timeout(520)
            d1 = face.get_attribute("d")
            pg.wait_for_timeout(250)
            assert face.get_attribute("d") == d1, (theme, title, "closed SVG still repaints")
        assert not errs, errs
        print("OK", theme, flush=True)
        pg.close()
    b.close()
