"""Карандаши выровнены со своими элементами, включая длинные названия."""
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

from move_entry_date import NOW, STATE, STUB

ROOT = Path(__file__).resolve().parents[2]
SHOTS = os.environ.get("NOMI_PENCIL_SHOTS")
MEAL = {"n":"Гречка варёная","g":180,"k":198,"p":6,"f":2,"c":38,"meal":"lunch"}
TARGET = "nomi-preview.test"


def test(browser, width, theme):
    ctx = browser.new_context(viewport={"width":width,"height":844}, is_mobile=True,
                              has_touch=True, color_scheme=theme, timezone_id="UTC")
    p = ctx.new_page()
    p.set_default_timeout(7000)
    errors = []
    p.on("pageerror",lambda e: errors.append(str(e)))
    def route(r):
        u = urlparse(r.request.url)
        if u.hostname == "telegram.org":
            return r.fulfill(content_type="application/javascript", body=STUB)
        if u.path == "/recognize":
            return r.fulfill(json={"items":[
                {"name":"Рис варёный с овощами и куриной грудкой","grams":180,"kcal":234,"protein":9,"fat":2,"carbs":44},
                {"name":"Яйцо","grams":55,"kcal":85,"protein":7,"fat":6,"carbs":1},
            ]})
        if u.hostname != TARGET: return r.abort()
        f=ROOT/(unquote(u.path).lstrip("/") or "index.html")
        return r.fulfill(content_type=mimetypes.guess_type(f.name)[0] or "application/octet-stream",
                         body=f.read_bytes()) if f.is_file() else r.fulfill(status=404,body="")
    ctx.route("**/*",route)
    p.clock.set_fixed_time(NOW)
    starter={**STATE, "settings": {"theme":theme},
             "my":[{**MEAL, "n":"Гречка на каждый день", "t":[]}, {**MEAL,"n":"Омлет без веса","g":0,"t":[]}],
             "combos":[{"id":"test-kit","n":"Домашний завтрак","items":[MEAL, {**MEAL,"n":"Плов"}]}],
             "plan":{"type":"lose","start":82,"target":73,"startDate":"2026-11-10","pace":1}}
    p.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(starter))+");")
    p.goto(f"http://{TARGET}/?lang=ru")

    def aligned(pencil, target):
        p.wait_for_function("""([pen,target])=>{
          const icon=document.querySelector(pen),content=document.querySelector(target);
          if (!icon || !content) return false;
          const a=icon.getBoundingClientRect(), b=content.getBoundingClientRect();
          return a.height>0 && b.height>0 && Math.abs(a.y+a.height/2-b.y-b.height/2)<.4;
        }""",arg=[pencil,target])

    def shot(name):
        if SHOTS and width==390:
            p.wait_for_timeout(450)
            p.screenshot(path=str(Path(SHOTS)/name),animations="disabled")

    p.locator('[data-id="plov"]').click()
    aligned(".pe-wrap .pe-ed", "#pe-n")
    aligned("#pe-mb svg", "#pe-ed .food-macro-tile.p")
    shot("Nomi — Запись.png")
    p.locator("#pe-mb").click()
    aligned("#pe-mb svg", "#pe-ed .food-macro-tile.p")
    p.locator("#sh-close").click()
    p.evaluate("__porsiya.openAdd('mine')")
    for i in range(2):
        p.locator(f'[data-mi="{i}"]').click()
        aligned(".pe-wrap .pe-ed", "#po-n")
        p.locator("#sh-back").click()
    p.locator('[data-combo="test-kit"]').click()
    aligned(".pe-wrap .pe-ed", "#cb-n")
    p.locator("#sh-close").click()

    p.evaluate("__porsiya.openAdd()")
    aligned("#h-man .at-ic svg","#h-man .mr-t")
    p.locator("#h-txt").click()
    p.locator("#t-in").fill("Тест неизвестного описания")
    p.locator("#p-re").click()
    p.locator(".res-item").nth(1).wait_for()
    for i in range(2):
        aligned(f'[data-edit="{i}"] svg',f'[data-name="{i}"]')
    assert p.locator('[data-name="0"]').evaluate("e=>e.getBoundingClientRect().height") > 32
    assert p.locator('[data-name="1"]').evaluate("e=>e.getBoundingClientRect().height") < 32
    shot("Nomi — Распознанные блюда.png")
    p.locator("#sh-close").click()

    p.locator('.tab[data-tab="profile"]').click()
    aligned("#pr-name svg",".p-name-line b")
    shot("Nomi — Профиль.png")
    p.locator("#pr-name").click()
    p.locator("#sh-close").click()
    p.evaluate("__porsiya.openGoal()")
    aligned("#pd-edit .pi svg","#pd-edit .pl b")
    assert not errors,errors
    ctx.close()
    print(f"pencils {width} {theme} PASS",flush=True)


if __name__=="__main__":
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for width,theme in [(390,"dark"),(320,"light")]: test(b,width,theme)
        b.close()
