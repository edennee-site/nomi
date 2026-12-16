"""Dictation in the food-photo description, using fake audio and a local API."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from meal_rhythm import URL, TG, NOW, fixture
from voice_trial import MOCK_MIC

IMAGE = Path(__file__).with_name("plate.jpg")
RESULT = {"items":[{"name":"Рис","grams":100,"kcal":130,"protein":3,"fat":1,"carbs":27,"category":"grain"}]}

def session(browser, plus, *, lang="ru", late=False, width=390):
    ctx=browser.new_context(viewport={"width":width,"height":844},is_mobile=True,has_touch=True)
    page=ctx.new_page();page.set_default_timeout(8000);page.clock.set_fixed_time(NOW)
    page.add_init_script("("+MOCK_MIC+")();")
    page.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(fixture([])))+");")
    premium=dict(premium=plus,owner=False,limit=50 if plus else 5,left=5,ready=True,until=0)
    if not late:
        cached=json.dumps({"u":"424242","t":int(NOW.timestamp()*1000),"p":premium})
        page.add_init_script("localStorage.setItem('porsiya.v1.me',"+json.dumps(cached)+");")
    seen=dict(me=[],voice=[],photo=[],errors=[],delay=False,denyVoice=False,voiceDelay=False,answer="Рис с курицей")
    page.on("pageerror",lambda err: seen["errors"].append(str(err)))
    tg=TG.replace("initData:''","initData:'voice-photo-mock'").replace("user:{first_name:","user:{id:424242,first_name:")
    def route(r):
        u=r.request.url
        if "telegram.org" in u: return r.fulfill(content_type="application/javascript",body=tg)
        if u.startswith(URL): return r.continue_()
        path=urlsplit(u).path.rstrip("/")
        if path=="/me":
            if late:seen["me"].append(r);return
            return r.fulfill(json=premium)
        if path=="/voice/transcribe":
            assert r.request.headers["x-init-data"]=="voice-photo-mock"
            seen["voice"].append(r)
            if seen["voiceDelay"]: return
            if seen["denyVoice"]:return r.fulfill(status=429,json={"error":"voice_quota"})
            return r.fulfill(json={"text":seen["answer"]})
        if path=="/recognize":
            seen["photo"].append((r,r.request.post_data_json))
            if seen["delay"]:return
            return r.fulfill(json=RESULT)
        return r.abort()
    page.route("**/*",route)
    page.goto(URL+"?lang="+lang)
    page.locator("#s-today.active #t-ava").wait_for()
    page.locator("#fab").tap()
    select_photo(page)
    return ctx,page,seen,premium

def select_photo(p):
    p.locator("#f-gal").set_input_files(IMAGE)
    p.locator("#pv img").wait_for()
    p.locator("#p-hint").wait_for()

def record(p):
    row=p.locator(".nv-trial")
    row.locator(".nv-btn").tap()
    row.filter(has=p.locator(".nv-btn[aria-label='Остановить запись']")).wait_for()
    p.evaluate("feedVoice(14,.12)")
    return row

def stop(p):
    p.locator(".nv-trial[data-mode=record] .nv-btn").tap()
    p.locator(".nv-trial[data-mode=idle]").wait_for()

def main():
    exe=os.environ.get("NOMI_TEST_CHROMIUM")
    opts=dict(executable_path=exe,args=["--no-sandbox","--no-zygote","--disable-gpu"]) if exe else {}
    with sync_playwright() as w:
        browser=w.chromium.launch(**opts)
        c,p,s,_=session(browser,False)
        lock=p.locator("#p-hint ~ #voice-plus-note")
        lock.wait_for()
        assert lock.locator(".nv-free-sub").inner_text()=="Доступно в Plus"
        assert lock.locator("button").count()==0
        lock.tap()
        assert p.evaluate("voiceProbe.calls")==0 and not s["voice"]
        p.locator("#p-hint").fill("Гречка")
        p.locator("#p-go").tap()
        p.locator("[data-name]").wait_for()
        assert [req[1]["hint"] for req in s["photo"]]==["Гречка"]
        assert not s["errors"],s["errors"];c.close()

        c,p,s,_=session(browser,True,width=320)
        hint=p.locator("#p-hint");hint.fill("Ужин:")
        record(p)
        assert p.locator("#p-go").is_disabled() and hint.evaluate("e=>e.readOnly")
        stop(p)
        assert hint.input_value()=="Ужин: Рис с курицей"
        assert p.locator("#p-go").is_enabled() and not s["photo"]
        # While photo analysis is in flight, a new recording cannot start.
        s["delay"]=True
        p.locator("#p-go").tap()
        p.locator("#pv.scanning").wait_for()
        assert p.locator(".nv-trial .nv-btn").is_disabled()
        assert hint.evaluate("e=>e.readOnly")
        p.wait_for_timeout(100)
        assert s["photo"][-1][1]["hint"]=="Ужин: Рис с курицей"
        s["photo"][-1][0].fulfill(json=RESULT)
        p.locator("[data-name]").wait_for()
        assert p.locator(".nv-trial").count()==1
        s["delay"]=False
        s["answer"]="без соуса"
        record(p)
        assert p.locator("#r-add").is_disabled()
        stop(p)
        assert hint.input_value()=="Ужин: Рис с курицей без соуса"
        assert len(s["photo"])==1
        assert p.locator("#p-re").is_enabled() and p.locator("#r-add").is_enabled()
        p.locator("#p-re").tap()
        p.wait_for_timeout(600)
        assert s["photo"][-1][1]["hint"]=="Ужин: Рис с курицей без соуса"
        s["answer"]=" много уточнений "*35
        record(p);stop(p)
        assert len(hint.input_value())>300 and "много уточнений" in hint.input_value()
        assert "Сократи описание" in p.locator(".nv-note").inner_text()
        sent=len(s["photo"]);p.locator("#p-re").tap();p.wait_for_timeout(150)
        assert len(s["photo"])==sent
        # Camera/retake transition ends the recording and clears the old draft, without uploading.
        hint.fill("Черновик");before=len(s["voice"]);n=p.evaluate("voiceProbe.stops")
        record(p);p.locator("#p-retake").tap()
        p.locator("#h-txt").wait_for()
        assert p.evaluate("voiceProbe.stops")>n and len(s["voice"])==before
        select_photo(p)
        assert hint.input_value()==""
        # Discard late ASR from the previous photo, even while recording another description.
        s["voiceDelay"]=True
        record(p);p.locator(".nv-trial[data-mode=record] .nv-btn").tap()
        p.wait_for_timeout(160)
        assert len(s["voice"])==before+1
        old=s["voice"][-1]
        p.locator("#p-retake").tap();select_photo(p)
        try: old.fulfill(json={"text":"НЕ ДОЛЖНО ПОЯВИТЬСЯ"})
        except Exception: pass  # an aborted request is the expected path
        p.wait_for_timeout(150)
        assert hint.input_value()==""
        s["voiceDelay"]=False;s["denyVoice"]=True
        record(p);stop(p)
        assert "временно недоступна" in p.locator(".nv-note").inner_text()
        assert hint.input_value()=="" and p.locator("#p-go").is_enabled()
        assert not s["errors"],s["errors"];c.close()

        c,p,s,me=session(browser,True,late=True)
        p.locator("#p-hint").fill("Пишу руками")
        assert p.locator(".nv-trial").count()==0 and s["me"]
        while s["me"]:s["me"].pop().fulfill(json=me)
        p.locator(".nv-trial[data-mode=idle]").wait_for()
        assert p.locator("#p-hint").input_value()=="Пишу руками" and p.evaluate("voiceProbe.calls")==0
        assert not s["errors"],s["errors"];c.close()
        c,p,s,_=session(browser,True,lang="en")
        assert not p.locator("#voice-plus-note").is_visible() and p.locator(".nv-trial").count()==0
        assert p.evaluate("voiceProbe.calls")==0
        assert not s["errors"],s["errors"];c.close()
        browser.close()
    print("Photo voice: Free/Plus, late access, language, append + recalculate, 300-char guard, quota, retake and late response. ISSUES none")

if __name__=="__main__": main()
