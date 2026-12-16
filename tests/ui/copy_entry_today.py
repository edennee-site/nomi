"""Offline UI regression: python tests/ui/copy_entry_today.py (Playwright Chromium)."""
import datetime as dt
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
STUB = (Path(__file__).with_name("t5.py")).read_text().split('TG_STUB="""')[1].split('"""')[0]
NOW = dt.datetime(2026, 12, 16, 14, 30, tzinfo=dt.timezone.utc)
PAST, TODAY = "2026-12-14", "2026-12-16"
TIMESTAMP = int((NOW - dt.timedelta(days=2)).timestamp() * 1000)
GRAMS = dict(id="plov", n="Домашний плов", k=432, p=16.8, f=16.8, c=52.8, g=240, meal="lunch", t=TIMESTAMP, src="text")
PORTIONS = dict(id="soup", n="Томатный суп", k=120, p=4, f=2, c=21, q=1.5, g=0, meal="lunch", t=TIMESTAMP + 1000, src="manual")
STATE = dict(v=1, onboarded=True, profile=dict(name="Алекс", sex="m", age=30, height=175, weight=82, goal="lose"),
             days={PAST: [GRAMS, PORTIONS]}, weights={}, settings=dict(theme="dark"))
LABELS = {"ru": "Добавить на сегодня", "en": "Add to today", "kk": "Бүгінге қосу", "uz": "Bugunga qo‘shish"}


def run(browser, lang, width):
    ctx = browser.new_context(viewport={"width": width, "height": 760}, is_mobile=True, has_touch=True,
                              timezone_id="UTC", color_scheme="dark")
    unexpected = []

    def route(r):
        u = urlparse(r.request.url)
        if u.hostname == "telegram.org":
            return r.fulfill(content_type="text/javascript", body=STUB)
        if u.hostname != "nomi-preview.test":
            if u.path in ("/recognize", "/voice"):
                unexpected.append(u.path)
            return r.abort()
        f = ROOT / (unquote(u.path).lstrip("/") or "index.html")
        if f.is_file():
            return r.fulfill(content_type=mimetypes.guess_type(f.name)[0] or "application/octet-stream", body=f.read_bytes())
        return r.fulfill(status=404, body="")

    ctx.route("**/*", route)
    p = ctx.new_page()
    p.set_default_timeout(8000)
    p.on("pageerror", lambda e: unexpected.append(str(e)))
    p.clock.set_fixed_time(NOW)
    p.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(STATE))+");")
    p.goto("http://nomi-preview.test/?lang="+lang)
    p.locator(f'.day[data-k="{PAST}"]').click()

    def days():
        return p.evaluate("__porsiya.S().days")

    def open_entry(entry):
        p.locator(f'.item[data-id="{entry}"]').click()

    def check_label(sel, expected):
        p.wait_for_function("([s,t])=>document.querySelector(s)?.textContent.trim()===t", arg=[sel, expected])

    def dec(unit):
        p.locator(f'[data-step="{unit}"] [data-d="-1"]').click()

    before = days()[PAST]
    open_entry("plov")
    check_label("#pe-copy .pe-copy-label", LABELS[lang])
    assert p.locator("#pe-copy").bounding_box()["height"] >= 44
    assert p.locator("#pe-copy").evaluate("el => getComputedStyle(el.parentElement).paddingBottom") == "0px"
    if lang == "ru":
        p.locator("#pe-n").fill("Плов на ужин")
        dec("g")
    p.locator("#pe-copy").click()
    check_label("#sh-title", LABELS[lang])
    assert "432" in p.locator("#pct-add").inner_text() or lang == "ru"
    dec("g")
    p.locator("#pct-meal").click()
    p.locator('.menu button[data-m="dinner"]').click()
    p.locator("#sh-back").click()
    assert days()[PAST] == before and not days().get(TODAY)
    if lang == "ru":
        assert p.locator("#pe-n").input_value() == "Плов на ужин"
        assert "230" in p.locator('[data-step="g"] [data-v]').inner_text()
    p.locator("#pe-copy").click()
    dec("g")
    p.locator("#pct-meal").click()
    p.locator('.menu button[data-m="dinner"]').click()
    want = (220, 396) if lang == "ru" else (230, 414)
    assert str(want[1]) in p.locator("#pct-add").inner_text()
    p.locator("#pct-add").evaluate("b => { b.click(); b.click(); }")
    live = days()
    assert live[PAST] == before and len(live[TODAY]) == 1
    new = live[TODAY][0]
    assert (new["g"], new["k"], new["meal"]) == (*want, "dinner") and new["id"] != "plov"
    if lang == "ru":
        assert new["n"] == "Плов на ужин"
    open_entry(new["id"])
    assert not p.locator("#pe-copy").count()
    p.locator("#sh-close").click()

    p.locator(f'.day[data-k="{PAST}"]').click()
    open_entry("soup")
    p.locator("#pe-copy").click()
    dec("q")
    p.locator("#sh-close").click()
    assert days()[PAST] == before and len(days()[TODAY]) == 1
    open_entry("soup")
    p.locator("#pe-copy").click()
    dec("q")
    assert "80" in p.locator("#pct-add").inner_text()
    p.locator("#pct-add").click()
    live = days()
    assert live[PAST] == before and len(live[TODAY]) == 2
    assert (live[TODAY][1]["g"], live[TODAY][1]["q"], live[TODAY][1]["k"]) == (0, 1, 80)
    assert not unexpected, unexpected
    ctx.close()
    print(lang, width, "PASS", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        path = os.environ.get("NOMI_CHROMIUM")
        b = pw.chromium.launch(executable_path=path, args=["--no-sandbox", "--no-zygote", "--disable-gpu"])
        for lang, width in (("ru", 390), ("en", 320), ("kk", 360), ("uz", 390)):
            run(b, lang, width)
