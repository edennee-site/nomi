"""Real Nomi sheets with synthetic responses for food photo fallback."""
import base64,json,os
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright,expect
from meal_rhythm import TG,URL,fixture

PNG=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY9sAAAAASUVORK5CYII=")
FOOD={"items":[{"name":"Тестовое блюдо","grams":150,"kcal":210,"protein":14,"fat":8,"carbs":21}]}
DAY="2026-12-20"
NOW=datetime(2026,12,20,12,tzinfo=timezone.utc)

def session(browser,lang):
    c=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,reduced_motion="reduce")
    p=c.new_page(); p.set_default_timeout(7000); p.clock.set_fixed_time(NOW)
    calls=[]; errors=[]; responses=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        u=r.request.url
        if "telegram.org" in u: return r.fulfill(body=TG,content_type="text/javascript")
        if u.startswith(URL): return r.continue_()
        if "workers.dev" in u:
            h={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type,X-Init-Data","Access-Control-Allow-Methods":"GET,POST,OPTIONS"}
            if r.request.method=="OPTIONS": return r.fulfill(status=200,headers=h)
            if u.endswith("/recognize"):
                calls.append(r.request.post_data_json)
                status,data=responses.pop(0)
                return r.fulfill(status=status,json=data,headers=h)
            return r.fulfill(status=200,json={},headers=h)
        return r.abort()
    c.route("**/*",route)
    seed=fixture([],theme="dark" if lang in ("ru","kk") else "light")
    p.add_init_script("localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(seed))+"); window.NOMI_TF=true;")
    p.goto(URL+"?lang="+lang)
    p.wait_for_function("!!window.__porsiya")
    return c,p,calls,errors,responses

def photo(p,description=""):
    p.evaluate("__porsiya.openAdd()")
    p.locator("#f-gal").set_input_files({"name":"test.png","mimeType":"image/png","buffer":PNG})
    if description: p.locator("#p-hint").fill(description)
    assert p.locator("#photo-to-text").count()==0
    p.locator("#p-go").click()

def main():
    with sync_playwright() as w:
        b=w.chromium.launch(executable_path=os.getenv("NOMI_TEST_CHROMIUM"),args=["--no-sandbox","--disable-gpu"])
        for lang,title in (("ru","Описать словами"),("en","Describe in words"),("kk",None),("uz",None)):
            c,p,calls,errors,rs=session(b,lang)
            rs.extend([(503,{}),(503,{}),(200,FOOD)])
            photo(p,"Банан 120 г")
            alt=p.locator("#photo-to-text")
            alt.wait_for()
            if title and lang=="ru": expect(alt).to_have_text(title)
            if lang!="ru": assert "Описать словами" not in alt.inner_text()
            p.locator("#er-r").click(); alt.wait_for()
            p.locator("#er-r").click(); expect(p.locator("#r-add")).to_be_visible()
            assert alt.count()==0 and len(calls)==3
            assert not errors,errors
            c.close()
            print(lang, "repeat failure, retry success: OK")
        for limit in ("free_limit","daily_limit","busy_day",None):
            c,p,calls,errors,rs=session(b,"ru")
            rs.append((429,{"error":limit,"day":True} if limit=="busy_day" else {"error":limit}) if limit else (200,{"items":[]}))
            desc="Банан 120 г" if limit else ""
            photo(p,desc)
            alt=p.locator("#photo-to-text")
            alt.wait_for()
            assert p.locator("#er-r").count()==0
            assert p.locator("#er-s" if limit else "#r-more").is_visible()
            alt.click(); expect(p.locator("#t-in")).to_have_value(desc)
            assert len(calls)==1
            if desc:
                p.locator("#p-re").click()
                expect(p.locator("#r-add")).to_be_visible()
                assert len(calls)==1, "a known local food took a server request"
            else:
                expect(p.locator("#p-re")).to_be_disabled()
            assert not errors,errors
            c.close()
            print(limit, "no futile retry; text/local fallback: OK")
        c,p,calls,errors,rs=session(b,"ru")
        rs.extend([(429,{"error":"free_limit"}),(429,{"error":"text_limit"})])
        photo(p,"Тестзззп неизвестное блюдо")
        p.locator("#photo-to-text").click()
        p.locator("#p-re").click()
        expect(p.locator("#p-res .alert b")).to_have_text("Лимит на сегодня исчерпан")
        expect(p.locator("#er-s")).to_be_visible()
        expect(p.locator("#t-in")).to_have_value("Тестзззп неизвестное блюдо")
        assert len(calls)==2 and not errors
        print("both quotas: manual entry stays available")
        c.close()
        b.close()

if __name__=="__main__":
    main()
