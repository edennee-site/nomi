"""Exercise the history weight readout with emulated real touches and a keyboard."""
import os
from playwright.sync_api import sync_playwright
from meal_rhythm import fixture, page_for

WEIGHTS = {
    "2026-11-26": 74.7, "2026-12-02": 74.2, "2026-12-07": 74.1,
    "2026-12-12": 74.0, "2026-12-15": 73.7,
}


def open_history(browser, lang="ru", width=390, theme="light", weights=WEIGHTS):
    data = fixture([(350, 650, 700, 180)] * 14, theme=theme)
    data["weights"] = weights
    ctx, page, errors = page_for(browser, lang, data, width)
    page.locator("#sh-close").click()
    page.locator('.tab[data-tab="history"]').click()
    page.locator("#w-add").wait_for()
    return ctx, page, errors


def wait_at(page, n):
    page.wait_for_function("n=>document.querySelector('#wch').getAttribute('aria-valuenow')===String(n) && !!document.querySelector('#wch .w-read.on')", arg=n)


def main():
    exe = os.getenv("NOMI_TEST_CHROMIUM")
    opts = dict(executable_path=exe, args=["--no-sandbox", "--no-zygote", "--disable-gpu"]) if exe else {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(**opts)
        ctx, page, errors = open_history(browser)
        plot = page.locator("#wch")
        plot.scroll_into_view_if_needed()
        page.wait_for_timeout(450)
        body0 = plot.locator(".wline").get_attribute("d")
        area0 = plot.locator(".warea").get_attribute("d")
        trend0 = plot.locator(".wtrend").get_attribute("d")
        dots0 = plot.locator(".wdot").evaluate_all("es=>es.map(e=>[e.style.left,e.style.top])")
        client = ctx.new_cdp_session(page)
        box = plot.bounding_box()
        points = [plot.locator(".wdot").nth(i).bounding_box() for i in range(5)]
        left, middle, right = [points[i]["x"] + points[i]["width"] / 2 for i in (0, 2, 4)]
        y = box["y"] + box["height"] * .52

        def touch(kind, x=0, yy=y):
            client.send("Input.dispatchTouchEvent", {
                "type": kind,
                "touchPoints": [{"x": x, "y": yy}] if kind in ("touchStart", "touchMove") else [],
            })

        touch("touchStart", left)
        wait_at(page, 1)
        assert plot.locator(".w-read-value").inner_text() == "74,7 кг"
        touch("touchMove", middle)
        wait_at(page, 3)
        assert plot.locator(".w-read-value").inner_text() == "74,1 кг"
        assert "7" in plot.locator(".w-read-date").inner_text()
        touch("touchMove", right)
        wait_at(page, 5)
        assert plot.locator(".w-read-value").inner_text() == "73,7 кг"
        touch("touchEnd")
        assert plot.locator(".w-read.on").count() == 0
        assert plot.locator(".w-focus.on").count() == 0

        # Start on the actual dot: vertical motion cannot scroll or change the date.
        dot_y = points[2]["y"] + points[2]["height"] / 2
        before = plot.bounding_box()["y"]
        touch("touchStart", middle, dot_y)
        wait_at(page, 3)
        page.wait_for_timeout(170)
        pill = plot.locator(".w-read").bounding_box()
        assert abs(dot_y - (pill["y"] + pill["height"]) - 30) < 1
        for dy in (16, 38, 67, 93):
            touch("touchMove", middle, dot_y + dy)
        wait_at(page, 3)
        page.wait_for_timeout(170)
        assert plot.locator(".w-read").bounding_box() == pill
        assert abs(plot.bounding_box()["y"] - before) < 1
        # A diagonal drag still uses the horizontal coordinate, even when most movement is vertical.
        touch("touchMove", right, dot_y + 141)
        wait_at(page, 5)
        assert abs(plot.bounding_box()["y"] - before) < 1
        touch("touchEnd")
        assert plot.locator(".w-read.on").count() == 0

        # An upward drift must not move the label at all or dismiss a point gesture.
        touch("touchStart", middle, dot_y)
        wait_at(page, 3)
        touch("touchMove", middle, dot_y - 76)
        wait_at(page, 3)
        page.wait_for_timeout(175)
        assert plot.locator(".w-read").bounding_box() == pill
        assert abs(plot.bounding_box()["y"] - before) < 1
        touch("touchCancel")
        assert plot.locator(".w-read.on").count() == 0

        # Starting away from a dot preserves the usual vertical swipe and reads no weight.
        empty_x = middle - 28
        empty_y = box["y"] + 18
        assert page.evaluate("([x,y])=>!document.elementFromPoint(x,y)?.closest('.w-touch-point')", [empty_x, empty_y])
        touch("touchStart", empty_x, empty_y)
        for dy in (12, 35, 63, 95):
            touch("touchMove", empty_x + 1, empty_y - dy)
        touch("touchEnd")
        page.wait_for_function("y=>document.querySelector('#wch').getBoundingClientRect().y < y-10", arg=before)
        assert plot.locator(".w-read.on").count() == 0

        # Same path, dotted trend, and point positions after all gestures; ordinary weigh-in stays available.
        assert [plot.locator(sel).get_attribute("d") for sel in (".wline", ".warea", ".wtrend")] == [body0, area0, trend0]
        assert plot.locator(".wdot").evaluate_all("es=>es.map(e=>[e.style.left,e.style.top])") == dots0
        page.locator("#w-add").click()
        assert page.locator("#ws-save").is_visible()
        assert not errors, errors
        ctx.close()

        for lang, width, theme in (("ru", 320, "dark"), ("en", 390, "light"), ("kk", 390, "light"), ("uz", 390, "light")):
            ctx, page, errors = open_history(browser, lang, width, theme)
            page.emulate_media(reduced_motion="reduce")
            plot = page.locator("#wch")
            plot.scroll_into_view_if_needed()
            plot.focus()
            plot.press("Home")
            wait_at(page, 1)
            text = plot.get_attribute("aria-valuetext")
            assert "74" in text and "26" in text, text
            plot.press("ArrowRight")
            wait_at(page, 2)
            text = plot.get_attribute("aria-valuetext")
            assert "74" in text and "2" in text, text
            plot.press("End")
            wait_at(page, 5)
            p, t = plot.bounding_box(), plot.locator(".w-read").bounding_box()
            assert p["x"] <= t["x"] and t["x"] + t["width"] <= p["x"] + p["width"]
            assert plot.locator(".w-read").evaluate("el=>getComputedStyle(el).fontWeight") == "400"
            assert plot.locator(".w-read").evaluate("el=>getComputedStyle(el).transitionDuration === '1e-05s' || parseFloat(getComputedStyle(el).transitionDuration) < .01")
            plot.press("Escape")
            assert plot.locator(".w-read.on").count() == 0
            plot.press("Home")
            wait_at(page, 1)
            page.locator("#w-add").focus()
            assert plot.locator(".w-read.on").count() == 0
            assert not errors, errors
            ctx.close()

        for weights in ({}, {"2026-12-15": 73.7}):
            ctx, page, errors = open_history(browser, weights=weights)
            assert page.locator("#wch,.w-read").count() == 0
            assert page.locator("#w-add").is_visible()
            assert not errors, errors
            ctx.close()
        browser.close()
    print("Point lock, diagonal drag, fixed label position, ordinary vertical scroll, keyboard and four locales: ISSUES none")


if __name__ == "__main__":
    main()
