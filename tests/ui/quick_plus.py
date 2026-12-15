"""Quick add: real pointer/touch dispatch, no recognition or camera network calls."""
import os
import datetime as dt
from pathlib import Path
from playwright.sync_api import sync_playwright
import meal_rhythm as fixture


def center(locator):
    r = locator.bounding_box()
    assert r, locator
    return r["x"] + r["width"] / 2, r["y"] + r["height"] / 2


class Touch:
    def __init__(self, browser_ctx, page):
        self.cdp = browser_ctx.new_cdp_session(page)

    def __call__(self, event, xy=None):
        points = [] if xy is None else [dict(x=xy[0], y=xy[1], id=1)]
        self.cdp.send("Input.dispatchTouchEvent", dict(type=event, touchPoints=points))


def close(page):
    page.locator("#sh-close").click()
    page.locator("#tabbar:not(.hide)").wait_for()
    page.wait_for_timeout(340)


def ready(browser, lang, width, saved=True, reduced=False, diary=None):
    data = fixture.fixture([(360, 630, 432, 378)] * 14, theme="dark" if lang == "kk" else "light")
    if saved:
        data["my"] = [dict(n="Омлет тест", k=120, p=10, f=7, c=4, g=180, cat="egg")]
        data["combos"] = [dict(id="cb-test", n="Завтрак тест", items=[dict(n="Овсянка", g=160, k=170, p=7, f=4, c=24)])]
    if diary is not None:
        data["days"] = diary
    ctx, page, errors = fixture.page_for(browser, lang, data, width=width)
    if reduced:
        page.emulate_media(reduced_motion="reduce")
    close(page)
    page.evaluate("""() => {
        window.quickCameraCount = 0;
        Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {value: () => {
            quickCameraCount += 1;
            return new Promise(() => {});
        }});
    }""")
    return ctx, page, errors


def gone(page):
    assert page.locator(".qadd-layer:not(.qadd-out)").count() == 0
    page.locator(".qadd-layer").wait_for(state="detached", timeout=900)
    assert page.locator("#sheet.open").count() == 0


def hold(page, touch):
    f = page.locator("#fab")
    touch("touchStart", center(f))
    page.wait_for_timeout(175)
    assert page.locator(".qadd-layer:not(.qadd-out) .qadd-list").count() == 0
    page.locator(".qadd-layer:not(.qadd-out) .qadd-list").wait_for(timeout=1600)
    assert page.locator(".qadd-slot").count() == 3
    assert page.locator(".qadd-dim").evaluate("""e => {
        const c=getComputedStyle(e); return c.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
          c.backdropFilter === 'none' && c.filter === 'none';
    }""")
    assert page.locator(".qadd-slot.on").count() == 0
    assert page.locator(".qadd-slot small").count() == 0
    assert page.locator('.qadd-x use').get_attribute("href") == "#i-plus"
    assert page.locator(".qadd-row").evaluate_all("a=>a.every(e=>getComputedStyle(e).boxShadow==='none')")


def slot(page, name):
    return page.locator(f'.qadd-slot[data-quick="{name}"]')


def choose(page, touch, name):
    hold(page, touch)
    touch("touchMove", center(slot(page, name)))
    page.locator(f'.qadd-slot.on[data-quick="{name}"]').wait_for(timeout=1200)
    assert slot(page, name).locator(".qadd-row").evaluate("e=>getComputedStyle(e).boxShadow") == "none"
    assert not page.locator("#sheet.open").count()
    touch("touchEnd")
    page.locator("#sheet.open").wait_for()
    assert not page.locator(".qadd-layer:not(.qadd-out)").count()


def main():
    exe = os.environ.get("NOMI_TEST_CHROMIUM")
    with sync_playwright() as p:
        browser = p.chromium.launch(**({"executable_path": exe, "args": ["--no-sandbox", "--no-zygote", "--disable-gpu"]} if exe else {}))
        ctx, page, errors = ready(browser, "ru", 390)
        touch = Touch(ctx, page)
        xy = center(page.locator("#fab"))
        page.evaluate("""() => {
          const f=document.querySelector('#fab');
          f.addEventListener('pointerdown',()=>window.holdStart=performance.now());
          new MutationObserver(()=>{
            const l=document.querySelector('.qadd-layer:not(.qadd-out)');
            if(l && !l.dataset.timed) { l.dataset.timed='yes'; window.lastHold=performance.now()-window.holdStart; }
          }).observe(document.body,{childList:true});
        }""")
        touch("touchStart", xy)
        touch("touchEnd")
        page.locator("#h-txt").wait_for()
        assert page.locator("#sh-title").inner_text() == "Добавить еду"
        close(page)
        page.locator("#fab").focus()
        page.keyboard.press("Enter")
        page.locator("#h-txt").wait_for()
        close(page)
        # Too short or scrolling away before a hold never opens the shortcuts or add flow.
        touch("touchStart", xy)
        touch("touchMove", (xy[0] - 34, xy[1] - 40))
        page.wait_for_timeout(560)
        touch("touchEnd")
        gone(page)
        hold(page, touch)
        for name in ("photo", "mine", "text", "mine"):
            touch("touchMove", center(slot(page, name)))
            page.locator(f'.qadd-slot.on[data-quick="{name}"]').wait_for(timeout=1200)
            assert page.locator(".qadd-slot.on").count() == 1
        touch("touchMove", (15, 350))
        page.locator(".qadd-slot.on").wait_for(state="detached", timeout=1200)
        touch("touchEnd")
        gone(page)
        hold(page, touch)
        page.locator(".qadd-on").wait_for()
        ms = page.evaluate("lastHold")
        assert 280 <= ms < 420, ms
        turn = "e => { const m=new DOMMatrix(getComputedStyle(e).transform); return Math.atan2(m.b,m.a)*180/Math.PI; }"
        plus = page.locator(".qadd-x svg")
        page.wait_for_function("""e=>{
            const m=new DOMMatrix(getComputedStyle(e).transform);
            const angle=Math.atan2(m.b,m.a)*180/Math.PI;
            return angle>2 && angle<42;
        }""",arg=plus.element_handle(),timeout=500)
        assert plus.evaluate("e=>getComputedStyle(e).transitionDuration") == "0.22s"
        page.wait_for_timeout(250)
        assert 44 < plus.evaluate(turn) < 46
        touch("touchEnd")  # rotate back during fade-out without choosing
        exiting = page.locator(".qadd-out .qadd-dim")
        assert exiting.count() == 1
        assert plus.evaluate("e=>getComputedStyle(e).transitionDuration") == "0.22s"
        midway = exiting.evaluate("""e => new Promise(resolve => {
          requestAnimationFrame(() => requestAnimationFrame(() => {
            setTimeout(() => {
              const m = new DOMMatrix(getComputedStyle(e.parentElement.querySelector(".qadd-x svg")).transform);
              resolve([Number(getComputedStyle(e).opacity), Math.atan2(m.b,m.a)*180/Math.PI]);
            }, 55);
          }));
        })""")
        halfway, close_angle = midway
        assert 0 < halfway < 1, halfway
        assert 1 < close_angle < 44, close_angle
        gone(page)
        assert page.locator("#fab").evaluate("e=>!e.classList.contains('qadd-held')")
        print(f'Hold about {ms:.0f}ms and real intermediate frames on fade-out')
        hold(page, touch)
        touch("touchMove", center(slot(page, "text")))
        touch("touchCancel")
        gone(page)
        hold(page, touch)
        page.keyboard.press("Escape")
        touch("touchEnd")
        gone(page)
        print("Short touch and keyboard tap unchanged; preview after hold only; glide, clear, cancel and outside release work")
        choose(page, touch, "text")
        assert page.locator("#t-in").is_visible()
        close(page)
        choose(page, touch, "text")
        close(page)
        hold(page, touch)
        assert not page.locator(".qadd-slot.fav").count()  # Uncommitted text attempts never teach the menu.
        assert page.locator(".qadd-slot").evaluate_all("a=>a.map(x=>x.dataset.quick)") == ["text", "mine", "photo"]
        touch("touchCancel")
        choose(page, touch, "mine")
        assert page.locator("#sh-title").inner_text() == "Мои блюда"
        assert page.locator('[data-mi="0"]').inner_text().startswith("Омлет тест")
        assert page.locator('[data-combo="cb-test"]').inner_text().startswith("Завтрак тест")
        page.locator('[data-mi="0"]').click()
        assert page.locator("#po-add").is_visible()
        page.locator("#sh-back").click()
        assert page.locator('[data-mi="0"]').is_visible()
        close(page)
        hold(page, touch)
        touch("touchMove", center(slot(page, "photo")))
        assert page.evaluate("quickCameraCount") == 0
        touch("touchEnd")
        page.locator(".cam").wait_for()
        assert page.evaluate("quickCameraCount") == 1
        page.locator(".cam-x").click()
        close(page)
        page.reload()
        page.locator("#fab").wait_for()
        page.wait_for_timeout(420)
        hold(page, touch)
        assert not page.locator(".qadd-slot.fav").count()
        touch("touchCancel")
        gone(page)
        assert not errors, errors
        ctx.close()
        print("Text and camera route once, saved dishes and portions are preserved, cancelled or preview-only actions do not count")

        for lang, label in (("en", "Take a photo"), ("kk", "Фото түсіру"), ("uz", "Suratga olish")):
            c, p2, errors = ready(browser, lang, 320, saved=False, reduced=(lang == "uz"))
            t2 = Touch(c, p2)
            hold(p2, t2)
            assert slot(p2, "photo").locator("b").inner_text() == label
            assert p2.locator(".qadd-list").evaluate("""e=>{
                const r=e.getBoundingClientRect(); return r.left>=0 && r.right<=innerWidth && r.top>=0;
            }""")
            t2("touchMove", center(slot(p2, "mine")))
            if lang == "uz":
                assert slot(p2, "mine").locator(".qadd-row").evaluate("e=>getComputedStyle(e).transform") == "none"
            t2("touchEnd")
            p2.locator("#qm-new").wait_for()
            assert not p2.locator(".qadd-layer:not(.qadd-out)").count()
            assert not errors, errors
            c.close()
        print("No overflow at 320px; EN, KK, UZ and reduced motion checked")
        # Lots of foods in one photo/manual-free batch do not beat multiple saved barcodes.
        def entries(day, modes):
            base = int((fixture.NOW - dt.timedelta(days=day)).timestamp() * 1000) - 5000
            return [dict(id=f"{day}-{i}", n=f"Запись {i}", k=120, g=100, p=10, f=3, c=13,
                         meal="lunch", src=mode, t=base+i, **({"b": group} if group else {}))
                    for i, (mode, group) in enumerate(modes)]

        key = lambda day: (fixture.NOW - dt.timedelta(days=day)).date().isoformat()
        diary = {key(0): entries(0, [("manual", None)]),
                 key(1): entries(1, [("text", None)] + [("photo", "one-photo")] * 12
                                 + [("label", None), ("barcode", None)]),
                 key(2): entries(2, [("manual", None)] * 3),
                 key(14): entries(14, [("mine", None)] * 20)}
        c, p2, errors = ready(browser, "ru", 390, diary=diary)
        t2 = Touch(c, p2)
        hold(p2, t2)
        ids = lambda: p2.locator(".qadd-slot").evaluate_all("a=>a.map(x=>x.dataset.quick)")
        assert ids() == ["manual", "barcode", "photo"]
        assert p2.locator(".qadd-row").evaluate_all("""a=>new Set(a.map(e=>getComputedStyle(e).backgroundColor)).size===1""")
        t2("touchCancel")
        gone(p2)
        choose(p2, t2, "barcode")
        assert p2.locator("#bc-cam").is_visible()
        close(p2)
        choose(p2, t2, "manual")
        p2.locator("#m-n").fill("Тест ручного ввода")
        p2.locator("#m-k").fill("105")
        p2.locator("#m-add").click()
        p2.locator("#sheet.open").wait_for(state="detached")
        assert p2.evaluate("""()=>Object.values(__porsiya.state.days).flat().some(
            e=>e.n==='Тест ручного ввода' && e.src==='manual')""")
        p2.reload()
        p2.locator("#fab").wait_for()
        p2.wait_for_timeout(420)
        hold(p2, t2)
        assert ids() == ["manual", "barcode", "photo"]
        t2("touchCancel")
        gone(p2)
        assert not errors, errors
        c.close()
        print("Exactly three personalized actions; real manual and barcode paths; batch de-duplication, recency and cut-off checked")
        browser.close()
    print("ISSUES none")


if __name__ == "__main__":
    main()
