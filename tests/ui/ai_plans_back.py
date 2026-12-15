"""Back from Nomi AI opened through the food menu, using a local account fixture."""
import json
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from meal_rhythm import URL, TG, NOW, fixture

def case(br, premium=False, left=5):
    c=br.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    p=c.new_page()
    p.clock.set_fixed_time(NOW)
    errors, calls=[],[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    tg=TG.replace("initData:''","initData:'test-back'").replace("user:{first_name:","user:{id:4123456,first_name:")
    me={"premium":premium,"limit":50 if premium else 5,"left":left,"free":5,"max":50,"stars":100,"ready":True}
    def route(r):
        u=r.request.url
        calls.append(urlsplit(u).path)
        if "telegram.org" in u:r.fulfill(content_type="application/javascript",body=tg)
        elif urlsplit(u).path=="/me":r.fulfill(json=me)
        elif u.startswith(URL):r.continue_()
        else:r.abort()
    p.route("**/*",route)
    state=fixture([(420,550,550,210)]*7)
    p.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(state))+");")
    p.goto(URL+"?lang=ru")
    p.locator("#fab").tap()
    p.locator("#h-ai").wait_for()
    return c,p,calls,errors

def expect_hub(p):
    assert p.locator("#sheet.open").is_visible()
    assert p.locator("#sh-title").inner_text()=="Добавить еду"
    assert p.locator("#h-ai").is_visible()
    assert not p.locator("#sh-back").is_visible()

exe=os.getenv("NOMI_TEST_CHROMIUM")
with sync_playwright() as s:
    br=s.chromium.launch(**({"executable_path":exe,"args":["--no-sandbox","--no-zygote","--disable-gpu"]} if exe else {}))
    for premium,left,entry in ((False,5,"#h-ai"),(True,10,"#h-ai"),(False,0,"#h-plus")):
        c,p,calls,errors=case(br,premium,left)
        p.locator("#mp-btn").tap()
        p.locator(".menu [data-m=dinner]").tap()
        p.locator("#h-txt").tap()
        p.locator("#t-in").fill("Мой черновик: плов 230 г")
        p.locator("#sh-back").tap()
        p.locator(entry).tap()
        assert p.locator("#sh-title").inner_text()=="Доступ к Nomi AI"
        assert p.get_by_role("button",name="Назад").is_visible()
        assert p.locator("#pm-buy").is_visible()!=premium
        p.get_by_role("button",name="Назад").tap()
        expect_hub(p)
        assert p.locator("#mp-btn").get_attribute("data-v")=="dinner"
        p.locator("#h-txt").tap()
        assert p.locator("#t-in").input_value()=="Мой черновик: плов 230 г"
        p.locator("#sh-back").tap()
        p.locator(entry).tap()
        p.evaluate("Telegram.WebApp.BackButton._f()")
        expect_hub(p)
        p.locator(entry).tap()
        p.locator("#sh-close").tap()
        assert not p.locator("#sheet").evaluate("e=>e.classList.contains('open')")
        assert "/invoice" not in calls and not errors,(calls,errors)
        c.close()
    c,p,calls,errors=case(br)
    p.locator("#sh-close").tap()
    p.locator('.tab[data-tab="profile"]').tap()
    p.locator("#pr-ai").tap()
    assert p.locator("#sh-title").inner_text()=="Доступ к Nomi AI"
    assert not p.locator("#sh-back").is_visible()
    p.evaluate("Telegram.WebApp.BackButton._f()")
    assert not p.locator("#sheet").evaluate("e=>e.classList.contains('open')")
    assert p.locator("#s-profile").evaluate("e=>e.classList.contains('active')")
    assert "/invoice" not in calls and not errors
    br.close()
print("Free / Plus / photo limit: both Back controls restore food menu, meal and draft; Close and profile navigation unchanged. ISSUES none")
