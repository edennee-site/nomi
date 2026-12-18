"""Local-only Plus sheet checks. No live invoice, payment, or Telegram calls."""
import functools
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from meal_rhythm import fixture, TG


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


root = Path(__file__).resolve().parents[2]
server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
chromium = os.environ.get("NOMI_TEST_CHROMIUM")
prefix = {"ru": "Лимит помогает", "en": "Limits help", "kk": "Лимит жүктемені", "uz": "Limit yuklamani"}
with sync_playwright() as p:
    launch = dict(executable_path=chromium, args=["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage", "--disable-gpu"]) if chromium else {}
    browser = p.chromium.launch(**launch)
    for idx, lang in enumerate(prefix):
        for theme in ("light", "dark"):
            for active in (False, True):
                width = 320 if idx % 2 == 0 else 390
                reduced = lang in ("kk", "uz")
                context = browser.new_context(viewport={"width": width, "height": 800},
                    is_mobile=True, has_touch=True, reduced_motion="reduce" if reduced else "no-preference")
                page = context.new_page()
                page.set_default_timeout(10000)
                state = {"invoice": 0, "paid": False, "ready": lang != "uz" or active}
                errors = []
                page.on("pageerror", lambda e: errors.append(str(e)))

                def route(r):
                    req = r.request
                    u = req.url
                    if "telegram.org" in u:
                        stub = TG.replace("initData:''", "initData:'user=x&hash=y'")
                        stub = stub.replace("user:{first_name:", "user:{id:777,first_name:")
                        stub += ";window.Telegram.WebApp.openInvoice=(url,cb)=>{window.invoiceURL=url; window.invoiceCalls=(window.invoiceCalls||0)+1; window.payDone=cb;};"
                        return r.fulfill(content_type="text/javascript", body=stub)
                    if u.startswith(url):
                        return r.continue_()
                    endpoint = u.split("?")[0].rsplit("/", 1)[-1]
                    if endpoint == "me":
                        on = active or state["paid"]
                        data = dict(premium=on, owner=False, until=1799000000000 if on else 0, sub=on,
                                    limit=50 if on else 5, left=3, stars=100, free=5, max=50, ready=state["ready"])
                        return r.fulfill(json=data)
                    if endpoint == "invoice":
                        state["invoice"] += 1
                        assert req.post_data_json == {"lang": lang}
                        return r.fulfill(json={"link": "https://t.me/fake-invoice"})
                    if endpoint in ("sync", "stat", "stats", "health"):
                        return r.fulfill(json={})
                    return r.abort()

                page.route("**/*", route)
                page.clock.install(time="2026-12-18T18:47:00+05:00")
                page.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(fixture([], theme=theme)))+");")
                page.goto(url+"?lang="+lang, wait_until="domcontentloaded")
                page.locator('.tab[data-tab="profile"]').click()
                page.locator("#pr-ai").click()
                cards = page.locator("#sheet.open .np-plans .tier")
                assert cards.count() == 2
                assert cards.evaluate_all("(xs)=>xs.every(x=>x.tagName==='DIV'&&x.tabIndex===-1&&!x.onclick)")
                assert cards.locator(".t-now").count() == 1
                assert cards.nth(int(active)).locator(".t-now").count() == 1
                assert cards.nth(1).locator(".np-fx").count() == 1
                desc = page.locator("#sheet.open .why [data-notr]").inner_text()
                assert desc.startswith(prefix[lang]) and all(n in desc for n in ("5","50")), desc
                if lang == "ru":
                    assert "В бесплатном тарифе" in desc and "Free" not in desc
                page.wait_for_function("!!document.querySelector('.np-pro.np-painted')")
                assert cards.locator(".tr-h").evaluate_all("(xs)=>xs.every(e=>e.scrollWidth<=e.clientWidth)")
                assert page.locator(".np-pro").evaluate("el=>getComputedStyle(el).backgroundColor===getComputedStyle(el.previousElementSibling).backgroundColor")
                assert page.locator(".np-pro .np-canvas, .np-pro .np-ring").count() == 1
                if theme == "light":
                    assert page.locator(".np-dot").count() == 0
                    canvas = page.locator(".np-canvas")
                    white = canvas.evaluate("""e=>{const p=e.getContext('2d').getImageData(0,0,e.width,e.height); const mid=4*(Math.floor(e.height/2)*e.width+Math.floor(e.width/2));return [p.data[mid+3],p.data.some((x,i)=>i%4===3&&x>128)]}""")
                    assert white == [0, True]
                    snapshot = canvas.evaluate("(e)=>e.toDataURL()")
                    page.wait_for_timeout(160)
                    assert (canvas.evaluate("(e)=>e.toDataURL()") == snapshot) == reduced
                else:
                    assert page.locator(".np-dot").count() >= 7
                    assert page.locator(".np-rotor").evaluate("(e)=>e.getAnimations().length") == int(not reduced)
                expected_buy = int(not active and state["ready"])
                assert page.locator("#pm-buy").count() == expected_buy
                cards.nth(0).click()
                cards.nth(1).click()
                assert page.locator("#pm-buy").count() == expected_buy
                assert cards.nth(int(active)).locator(".t-now").count() == 1 and state["invoice"] == 0
                if not active and state["ready"] and lang == "ru" and theme == "light":
                    page.locator("#pm-buy").click()
                    page.wait_for_function("window.invoiceURL==='https://t.me/fake-invoice'")
                    page.evaluate("payDone('cancelled')")
                    assert page.locator("#pm-buy").is_enabled() and state["invoice"] == 1
                    page.wait_for_timeout(900)
                    page.locator("#pm-buy").click()
                    page.wait_for_function("window.invoiceCalls===2")
                    state["paid"] = True
                    page.evaluate("payDone('paid')")
                    page.locator("#sheet.open .pw-t").wait_for()
                    assert page.locator(".np-fx").count() == 0 and state["invoice"] == 2
                else:
                    page.locator("#sh-close").click()
                    page.wait_for_function("document.querySelectorAll('.np-fx').length===0")
                    if lang == "en" and theme == "dark":
                        page.locator("#pr-ai").click()
                        page.locator("#sheet.open .np-ring").wait_for()
                        page.evaluate("document.documentElement.dataset.theme='light'")
                        page.locator("#sheet.open .np-canvas").wait_for()
                        assert page.locator(".np-dot").count() == 0
                        page.locator("#sh-close").click()
                        page.wait_for_function("document.querySelectorAll('.np-fx').length===0")
                assert not errors, errors
                print("OK", lang, theme, width, "Plus" if active else "Free", flush=True)
                context.close()
    browser.close()
server.shutdown()
