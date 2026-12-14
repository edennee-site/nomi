"""Closing monthly recap before its first frame must stop its canvas animation."""
import os
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE = os.environ.get("NOMI_TEST_URL", "http://localhost:8765")
TG=Path(__file__).with_name("t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
with sync_playwright() as p:
    b=p.chromium.launch()
    pg=b.new_page()
    pg.route("**/*",lambda r:r.fulfill(body=TG,content_type="text/javascript") if "telegram.org" in r.request.url else r.continue_() if urlsplit(r.request.url).netloc == urlsplit(BASE).netloc else r.abort())
    pg.goto(BASE + "/?demo=1&lang=ru")
    pg.wait_for_selector("#s-today.active")
    pg.evaluate("""() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.names={}; window.requestAnimationFrame = fn => {names[fn.name]=(names[fn.name] || 0)+1; return raf(fn);};
      __porsiya.openWrap(__porsiya.lastWrap()); document.querySelector('.wrap .wr-x').click();
    }""")
    pg.wait_for_timeout(900)
    print(pg.evaluate("names"))
    assert pg.locator(".wrap").count()==0
    assert pg.evaluate("!names.pdraw"), "Monthly recap canvas remains scheduled after immediate close"
    # Normal opening still draws the recap; closing it stops the same loop.
    pg.evaluate("__porsiya.openWrap(__porsiya.lastWrap())")
    pg.wait_for_function("names.pdraw >= 2")
    assert pg.locator(".wrap.on").count() == 1
    pg.evaluate("document.querySelector('.wrap .wr-x').click(); window.atClose = names.pdraw")
    pg.wait_for_timeout(650)
    assert pg.locator(".wrap").count() == 0
    assert pg.evaluate("names.pdraw === atClose")
    print("Immediate close and normal reopening: ISSUES none")
    b.close()
