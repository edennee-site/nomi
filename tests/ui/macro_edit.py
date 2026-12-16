"""Единый редактор КБЖУ, проверка одной карточки и запасного пути (без вызова ИИ)."""
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

from move_entry_date import NOW, STATE, STUB

ROOT = Path(__file__).resolve().parents[2]
TARGET = "nomi-preview.test"
STUB = STUB.replace("user:{first_name:", "user:{id:130085913,first_name:")


def test(browser, lang, width, theme, reduced):
    ctx = browser.new_context(viewport={"width":width,"height":800}, is_mobile=True, has_touch=True,
                              color_scheme=theme, reduced_motion=reduced, timezone_id="UTC")
    p = ctx.new_page()
    p.set_default_timeout(7000)
    errors, requests = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))

    def route(r):
        u = urlparse(r.request.url)
        if u.hostname == "telegram.org":
            return r.fulfill(content_type="application/javascript", body=STUB)
        if u.path == "/recognize":
            body = json.loads(r.request.post_data)
            if "image" in body:
                return r.fulfill(json={"items":[
                    {"name":"Рис варёный","grams":180,"kcal":234,"protein":5,"fat":1,"carbs":50},
                    {"name":"Яйцо","grams":110,"kcal":171,"protein":14,"fat":12,"carbs":1}]})
            requests.append(body)
            item = {"name":"Каша из тестовой базы","grams":90,"kcal":99,"protein":4,"fat":2,"carbs":16}
            if body["text"].startswith("Каша с соусом"):
                return r.fulfill(json={"items":[item]})
            if body["text"].startswith("Рис и картофель"):
                return r.fulfill(json={"items":[item,{**item,"name":"Картофель"}]})
            if body["text"].startswith("Переполненная квота"):
                return r.fulfill(status=429,json={"error":"text_limit"})
            if body["text"].startswith("Данные повреждены"):
                return r.fulfill(json={"items":[{**item,"grams":0}]})
            return r.fulfill(json={"items":[]})
        if u.hostname != TARGET:
            return r.abort()
        f = ROOT/(unquote(u.path).lstrip("/") or "index.html")
        return r.fulfill(content_type=mimetypes.guess_type(f.name)[0] or "application/octet-stream",
                         body=f.read_bytes()) if f.is_file() else r.fulfill(status=404,body="")

    ctx.route("**/*",route)
    p.clock.set_fixed_time(NOW)
    seed = {**STATE,"settings": {**STATE["settings"],"theme":theme}}
    p.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(seed))+");")
    p.goto(f"http://{TARGET}/?lang={lang}")
    p.locator('[data-id="plov"]').click()
    p.locator('.pe-wrap .pe-ed').tap()
    assert p.locator('#pe-n').evaluate("e=>document.activeElement===e && e.selectionStart===e.value.length && e.selectionEnd===e.value.length")
    p.locator('#pe-n').blur()
    def centered(group, kind):
        return group.locator('.food-macro-tile:not(.k)').evaluate_all("""(tiles,kind)=>tiles.every(tile=>{
          let a=tile.getBoundingClientRect(), b=tile.querySelector(kind).getBoundingClientRect();
          return Math.abs(a.y+a.height/2-b.y-b.height/2)<.6 && Math.abs(a.x+a.width/2-b.x-b.width/2)<.6;
        })""",kind)
    assert centered(p.locator('#pe-ed'),'.food-macro-read')
    def check_pen_center():
        p.wait_for_function("""() => {
          const icon=document.querySelector('#pe-mb svg').getBoundingClientRect();
          const pill=document.querySelector('#pe-ed .food-macro-tile.p').getBoundingClientRect();
          return Math.abs(icon.y + icon.height/2 - pill.y - pill.height/2) < .35;
        }""")
    check_pen_center()

    p.locator("#pe-mb").click()
    saved = p.locator("#pe-ed")
    assert saved.locator("input:not([readonly])").count()==4
    p.wait_for_timeout(370)
    assert centered(saved,'.food-macro-write')
    check_pen_center()
    saved.locator('.food-macro-tile.k').tap()
    assert saved.locator('[data-pv="k"]').evaluate("e=>e===document.activeElement")
    assert saved.locator('.food-macro-tile.k').evaluate("e=>getComputedStyle(e).boxShadow")== "none"
    assert saved.locator(".food-macro-tile.k").evaluate("e=>getComputedStyle(e).transitionDuration.split(',')[0]")==("0s" if reduced=="reduce" else "0.35s")
    saved.locator('[data-pv="k"]').fill("350")
    assert p.locator("#pe-k").inner_text()=="350"
    p.locator("#pe-mb").click()
    assert saved.locator("input[readonly]").count()==4
    check_pen_center()
    assert saved.locator(".food-macro-tile.k").evaluate("e=>getComputedStyle(e).transitionDuration.split(',')[0]")==("0s" if reduced=="reduce" else "0.315s")
    p.locator("#pe-save").click()
    assert p.evaluate("__porsiya.S().days['2026-12-16'][0].k") == 350

    p.evaluate("__porsiya.openAdd('manual')")
    p.locator("#m-n").fill("Test manual")
    p.locator("#m-p").fill("20")
    assert p.locator("#m-add").inner_text().find("80") >= 0
    assert p.locator("#m-p").evaluate("e=>getComputedStyle(e.closest('label')).backgroundColor") != "rgba(0, 0, 0, 0)"
    p.locator("#sh-close").click()
    p.locator('.tab[data-tab="profile"]').click()
    p.locator("#pm-t").click()
    norm = p.locator("#pm-f .food-macro-fields")
    assert norm.locator("input:not([readonly])").count()==4
    norm.locator('[data-m="p"]').fill("110")
    assert p.evaluate("__porsiya.S().profile.manual.p")==110
    p.locator("#pm-t").click()
    p.locator('.tab[data-tab="today"]').click()

    if lang == "ru":
        p.evaluate("__porsiya.openAdd()")
        p.locator("#h-txt").click()
        p.wait_for_function("!!window.TFOOD")
        p.locator("#t-in").fill("рис варёный 180 г, 2 яйца")
        p.locator("#p-re").click()
        rice = p.locator(".res-item").first
        second = p.locator(".res-item").nth(1)
        second.wait_for()
        title = rice.locator("[data-name]")
        go = rice.locator("[data-fix-go]")
        original = second.inner_text()
        assert not requests
        assert rice.locator(".food-macro-read").first.inner_text() == "234 ккал"
        assert rice.locator("[data-fix]").evaluate("e=>e.inert")
        rice.locator("[data-edit]").click()
        assert not title.evaluate("e=>e.readOnly")
        assert title.evaluate("e=>document.activeElement===e && e.selectionStart===e.value.length && e.selectionEnd===e.value.length")
        # Сразу после перехода с названия фокус получает именно нажатая плашка.
        p.evaluate("""() => {window.macroFocusTrace=[];document.addEventListener('focusin', e=>window.macroFocusTrace.push(e.target.dataset.foodMacro || 'other'));}""")
        rice.locator('.food-macro-tile.p').tap()
        p.wait_for_timeout(420)
        assert rice.locator('[data-mv="0:p"]').evaluate("e=>e===document.activeElement")
        assert p.evaluate("window.macroFocusTrace") == ["p"]
        assert rice.locator("input[data-mv]:not([readonly])").count()==4
        assert rice.locator("[data-fix]").evaluate("e=>e.inert")
        title.fill("Гречка варёная")
        go.click()
        p.wait_for_function("document.querySelector('#r-sum').textContent==='369'")
        assert not requests
        assert rice.locator('[data-mv="0:k"]').input_value()=="198"
        assert second.inner_text()==original
        assert "180" in rice.locator('[data-v]').inner_text()
        title.fill("Каша с соусом")
        go.click()
        p.wait_for_function("document.querySelector('#r-sum').textContent==='369' && document.querySelector('[data-name]').value==='Каша из тестовой базы'")
        assert requests[-1]=={"text":"Каша с соусом 180 г","lang":"ru"}
        assert rice.locator('[data-mv="0:k"]').input_value()=="198" # 99 на 90 г → 198 на 180 г.
        for bad in ("ыыы лдд","Рис и картофель","Переполненная квота","Данные повреждены"):
            title.fill(bad)
            go.click()
            rice.locator("[data-fix-error]:visible").wait_for()
            assert rice.locator('[data-mv="0:k"]').input_value()=="198"
            assert second.inner_text()==original
            assert "180" in rice.locator('[data-v]').inner_text()
        rice.locator('[data-mv="0:k"]').fill("225")
        p.wait_for_function("document.querySelector('#r-sum').textContent==='396'")
        p.locator("#r-add").click()
        p.wait_for_function("__porsiya.S().days['2026-12-16'].length===3")
        entries=p.evaluate("__porsiya.S().days['2026-12-16']")
        assert entries[1]["k"]==225 and entries[1]["g"]==180
        assert entries[2]["k"]==171
        # Фото использует тот же редактор; изображение и ответ провайдера синтетические.
        p.evaluate("__porsiya.openAdd()")
        p.locator("#f-gal").set_input_files({"name":"mock.png","mimeType":"image/png","buffer":p.screenshot()})
        p.locator("#p-go").click()
        p.locator('.res-item').nth(1).wait_for()
        rice=p.locator('.res-item').first
        rice.locator('[data-edit]').click()
        rice.locator('[data-name]').fill("Гречка варёная")
        rice.locator('[data-fix-go]').click()
        p.wait_for_function("document.querySelector('#r-sum').textContent==='369'")
        assert rice.locator('[data-mv="0:k"]').input_value()=="198"

    assert not errors, errors
    ctx.close()
    print(f"{lang} {width} {theme} {reduced} PASS",flush=True)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),
                                   args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for case in [("ru",390,"light","no-preference"),("en",320,"dark","reduce"),
                     ("kk",360,"dark","no-preference"),("uz",360,"light","no-preference")]:
            test(browser,*case)
        browser.close()
