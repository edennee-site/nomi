"""Sensory-only trial for account A: local Telegram stubs, no live service calls."""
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
A = 7522707503
with sync_playwright() as p:
    launch = dict(executable_path=chromium, args=["--no-sandbox", "--no-zygote", "--disable-dev-shm-usage"]) if chromium else {}
    b = p.chromium.launch(**launch)
    for i, (who, has_init, touch, theme, width) in enumerate([
        (A, True, True, "dark", 393), (A, True, True, "light", 320),
        (777, True, True, "dark", 393), (777, True, True, "light", 320),
        (A, False, True, "dark", 393), (A, True, False, "dark", 780),
    ]):
        context=b.new_context(viewport={"width":width,"height":852},is_mobile=touch,has_touch=touch,device_scale_factor=2,
                              timezone_id="Asia/Tashkent",reduced_motion="reduce")
        page=context.new_page();page.set_default_timeout(11000)
        errors=[]
        page.on("pageerror", lambda e: errors.append(str(e)))
        def route(r):
            if "telegram.org" in r.request.url:
                tg=TG.replace("user:{first_name:",f"user:{{id:{who},first_name:")
                if has_init:
                    tg=tg.replace("initData:''","initData:'user=test&hash=stub'")
                return r.fulfill(content_type="application/javascript",body=tg)
            if r.request.url.startswith(url):return r.continue_()
            if r.request.url.rstrip("/").split("/")[-1] in ("me","sync","pulse","stats","stat"):return r.fulfill(json={})
            return r.abort()
        page.route("**/*",route)
        data=fixture([],theme=theme);data["profile"]["manual"]["k"]=1860
        data["days"]["2026-12-18"]=[dict(id="sample",n="Творог",k=172,p=21,f=6,c=8,g=140,meal="snack")]
        page.clock.set_fixed_time("2026-12-18T20:08:49+05:00")
        page.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(data))+");")
        page.goto(url+"?lang=ru",wait_until="domcontentloaded")
        page.locator("#tabbar:not(.hide)").wait_for()
        eligible=who==A and has_init
        assert page.locator("html.nav-glass-a").count()==int(eligible)
        enabled=eligible and touch
        blur=page.locator(".bfade").evaluate("(e)=>getComputedStyle(e,'::before').backdropFilter")
        inner=page.locator("#navp").evaluate("(e)=>getComputedStyle(e).backdropFilter")
        if enabled:
            assert blur=="blur(8px) saturate(0.95)" and inner=="none",(blur,inner)
            assert page.locator(".bfade").evaluate("(e)=>getComputedStyle(e,'::before').pointerEvents")=="none"
            assert page.locator(".bfade").evaluate("(e)=>e.clientHeight")==120
            if os.getenv("NOMI_NAV_PREVIEW"):
                page.evaluate("scrollTo(0,28)")
                page.screenshot(path=Path(os.environ["NOMI_NAV_PREVIEW"])/("nav-a-"+theme+".png"),scale="device")
        else:
            assert blur=="none" and inner==("blur(20px) saturate(1.4)" if touch else "none"),(blur,inner)
        if touch:
            page.locator('.tab[data-tab="history"]').tap()
            page.locator("#s-history.active").wait_for()
            page.locator("#fab").tap()
            page.wait_for_function("document.querySelector('#tabbar').classList.contains('hide')")
            assert page.locator(".bfade").evaluate("(e)=>getComputedStyle(e,'::before').content")=="none"
        assert not errors, errors
        print("OK",i,"preview" if enabled else "unchanged",theme,width,flush=True)
        context.close()
    b.close()
server.shutdown()
