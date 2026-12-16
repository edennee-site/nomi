"""Diary lower bound: first onboarding, migration, safe sync, and entry points."""
import datetime as dt
import json
import mimetypes
import os
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright
from move_entry_date import ROOT, STUB, MEAL, OTHER, NOW, TODAY, YESTERDAY, EARLIER, STATE

BOUNDS = "Дневник начинается"
OLDER = "2026-12-13"
ITEM = {"n":"Тест","g":100,"k":180,"p":6,"f":4,"c":30,"src":"manual"}


def make(browser, state=None, lang="ru"):
    ctx=browser.new_context(viewport={"width":360,"height":780},is_mobile=True,has_touch=True,timezone_id="UTC")
    pg=ctx.new_page()
    pg.set_default_timeout(7000)
    errors=[]
    pg.on("pageerror",lambda e:errors.append(str(e)))

    def route(r):
        u=urlparse(r.request.url)
        if u.hostname=="telegram.org":
            return r.fulfill(content_type="text/javascript",body=STUB.replace("user:{first_name:", "user:{id:123456,first_name:"))
        if u.hostname!="nomi-preview.test":
            if u.path in ("/recognize","/voice"):
                errors.append(u.path)
            return r.abort()
        f=ROOT/(unquote(u.path).lstrip("/") or "index.html")
        if f.is_file():
            return r.fulfill(content_type=mimetypes.guess_type(f.name)[0] or "application/octet-stream",body=f.read_bytes())
        return r.fulfill(status=404,body="")

    ctx.route("**/*",route); pg.clock.set_fixed_time(NOW)
    if state is not None:
        pg.add_init_script("if (!localStorage.getItem('porsiya.v1')) localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(state))+");")
    pg.goto("http://nomi-preview.test/?lang="+lang)
    return ctx,pg,errors


def add(pg, day):
    return pg.evaluate("([e,k])=>__porsiya.wk.addEntries([e],'lunch',k)",[ITEM,day])


def start(pg):
    return pg.evaluate("__porsiya.S().diaryStart")


def state(pg):
    return pg.evaluate("__porsiya.S().days")


def run(browser):
    # Новый пользователь: начало сохраняет сама анкета ещё до первого блюда.
    ctx,pg,err=make(browser)
    pg.locator('[data-goal="keep"]').click()
    for _ in range(4):
        pg.locator("#ob-next").click()
    pg.locator("#ob-done").click()
    assert start(pg)==TODAY and state(pg)=={}
    for invalid in (YESTERDAY, "2026-12-17","2026-02-30","no-date"):
        assert add(pg,invalid) is False and not state(pg)
    assert add(pg,TODAY) is True and len(state(pg)[TODAY])==1
    assert pg.evaluate("JSON.parse(localStorage.getItem('porsiya.v1')).diaryStart")==TODAY
    assert not err,err
    ctx.close()
    print("new onboarding and add guards PASS",flush=True)

    # Старый аккаунт: старт до первой еды известен по весу из анкеты.
    source={**STATE,"days":{TODAY:[MEAL]},"weights":{EARLIER:82},"normDays":{YESTERDAY:{"at":1,"k":2000,"p":100,"f":70,"c":240,"effective":2000,"carry":False}}}
    ctx,pg,err=make(browser,source)
    assert start(pg)==EARLIER
    def day(k):
        pg.locator('.day[data-k="'+k+'"]').click()
    pg.locator('[data-id="plov"]').click()
    pg.locator("#pe-date").click()
    pg.locator("#pe-move-other").click()
    assert pg.locator("#pe-move-prev").is_disabled()
    assert pg.locator('[data-date="2026-12-12"]').is_disabled()
    assert not pg.locator('[data-date="'+EARLIER+'"]').is_disabled()
    pg.locator('[data-date="'+EARLIER+'"]').click()
    pg.locator("#pe-move-go").click()
    assert start(pg)==EARLIER and TODAY not in state(pg)
    assert state(pg)[EARLIER][0]["id"]=="plov"
    pg.locator("#t-undo").click()
    assert start(pg)==EARLIER and state(pg)[TODAY][0]["id"]=="plov"
    assert pg.evaluate("__porsiya.S().normDays['2026-12-15'].effective")==2000

    # Экран дневника, +, быстрый ввод и календарь не открывают добавление раньше границы.
    pg.locator('.tab[data-tab="calendar"]').click()
    pg.locator('#s-calendar .cd[data-k="'+OLDER+'"]').click()
    assert pg.locator("#cal-open").count()==0
    assert BOUNDS in pg.locator("#cal-day").inner_text()
    pg.locator('.tab[data-tab="today"]').click()
    # Отдельно проверяем старую неделю: этот день всё ещё можно посмотреть, но не заполнить.
    if pg.locator('#week [data-k="'+OLDER+'"]').count() == 0:
        pg.evaluate("""()=>{const w=document.querySelector("#week");w.ontouchstart({touches:[{clientX:40}]});w.ontouchend({changedTouches:[{clientX:180}]});}""")
    day(OLDER)
    assert pg.locator("#empty-add").count()==0
    assert BOUNDS in pg.locator("#meals").inner_text()
    assert pg.evaluate("__porsiya.openAdd('manual')") is False
    assert not pg.locator("#sheet").evaluate("s=>s.classList.contains('open')")
    assert add(pg,OLDER) is False
    # Добавление задним числом разрешено ровно на дате начала и после неё.
    for valid in (EARLIER,YESTERDAY,TODAY):
        assert add(pg,valid) is True, valid
    assert not err,err
    ctx.close()
    print("legacy weight anchor, move, undo, calendar, guarded entry points PASS",flush=True)

    # Старый дневник без веса: первая известная дата не исчезает после удаления единственной еды.
    old={**STATE,"days":{YESTERDAY:[OTHER]},"weights":{},"normDays":{}}
    ctx,pg,err=make(browser,old)
    assert start(pg)==YESTERDAY
    pg.locator('.day[data-k="'+YESTERDAY+'"]').click()
    pg.locator('[data-id="soup"]').click()
    pg.locator("#pe-del").click()
    pg.wait_for_function("!__porsiya.S().days['2026-12-15']")
    assert start(pg)==YESTERDAY
    pg.reload()
    assert start(pg)==YESTERDAY
    assert add(pg,EARLIER) is False and add(pg,YESTERDAY) is True
    assert not err,err
    ctx.close()
    print("legacy first entry deletion and reload PASS",flush=True)

    # Два телефона, журнал с удалённой первой записью, полная очистка и пустой старый дневник.
    for lang in ("en","kk","uz"):
        ctx,pg,err=make(browser,{**STATE,"days":{},"weights":{},"normDays":{}},lang)
        assert start(pg)==TODAY
        assert add(pg,YESTERDAY) is False
        pg.locator("#toast").wait_for()
        assert BOUNDS not in pg.locator("#toast").inner_text()
        cases=pg.evaluate("""([old,k,t])=>{
          const P=__porsiya;
          const newer={...old,days:{},weights:{},diaryStart:t};
          const preserved={...old,days:{},weights:{},diaryStart:k};
          const reset={...newer,ep:1};
          const remoteLegacy={...newer,diaryStart:undefined,days:old.days};
          P.sm.b=P.svFp(old);
          return [P.svMerge(newer,preserved).diaryStart,P.svMerge(preserved,newer).diaryStart,
            P.svMerge(preserved,reset).diaryStart,P.svMerge(reset,preserved).diaryStart,
            P.svMerge(newer,remoteLegacy).diaryStart];
        }""",[old,YESTERDAY,TODAY])
        assert cases==[YESTERDAY,YESTERDAY,TODAY,TODAY,YESTERDAY],cases
        assert not err,err
        ctx.close()
    print("empty legacy, sync order and reset epoch, translations PASS",flush=True)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        run(browser)
