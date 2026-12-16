"""Проба переноса даты: аккаунт А, обычный аккаунт, отмена и слияние. Запуск: python tests/ui/move_entry_date.py."""
import datetime as dt
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
STUB = Path(__file__).with_name("t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
TODAY, YESTERDAY, EARLIER = "2026-12-16", "2026-12-15", "2026-12-14"
NOW = dt.datetime(2026, 12, 16, 14, 30, tzinfo=dt.timezone.utc)
T = int(NOW.timestamp() * 1000)
MEAL = dict(id="plov", n="Домашний плов", g=240, k=432, p=16.8, f=16.8, c=52.8, meal="lunch", t=T, src="text", b="group")
OTHER = dict(id="soup", n="Суп", g=250, k=120, p=4, f=2, c=21, meal="lunch", t=T-86400000, src="text")
STATE = dict(v=1, onboarded=True, profile=dict(name="Алекс", sex="m", age=30, height=175, weight=82, goal="lose"),
             days={TODAY:[MEAL],YESTERDAY:[OTHER]}, weights={}, settings=dict(theme="dark"))


def test(browser, uid, lang, width, is_demo=False):
    ctx=browser.new_context(viewport={"width":width,"height":780},is_mobile=True,has_touch=True, timezone_id="UTC")
    pg=ctx.new_page()
    pg.set_default_timeout(7000)
    issues=[]
    pg.on("pageerror",lambda e:issues.append(str(e)))

    def route(r):
        u=urlparse(r.request.url)
        if u.hostname=="telegram.org":
            return r.fulfill(content_type="text/javascript",body=STUB.replace("user:{first_name:",f"user:{{id:{uid},first_name:"))
        if u.hostname!="nomi-preview.test":
            if u.path in ("/recognize","/voice"):
                issues.append(u.path)
            return r.abort()
        f=ROOT/(unquote(u.path).lstrip("/") or "index.html")
        if f.is_file():
            return r.fulfill(content_type=mimetypes.guess_type(f.name)[0] or "application/octet-stream",body=f.read_bytes())
        return r.fulfill(status=404,body="")

    ctx.route("**/*",route)
    pg.clock.set_fixed_time(NOW)
    key = "porsiya.demo" if is_demo else "porsiya.v1"
    pg.add_init_script(f"if (!localStorage.getItem({key!r})) localStorage.setItem({key!r},"+json.dumps(json.dumps(STATE))+");")
    pg.goto("http://nomi-preview.test/?lang="+lang+("&demo=1" if is_demo else ""))
    if is_demo:
        # При запуске демо приложение само подставляет демонстрационные данные.
        pg.wait_for_function("window.__porsiya")
        pg.evaluate("([today,e])=>{__porsiya.S().days[today]=[e];__porsiya.editEntry(e.id);}", [TODAY,MEAL])
    else:
        pg.locator('[data-id="plov"]').click()
    if uid != 7522707503 or is_demo:
        assert pg.locator("#pe-date").count()==0
        assert pg.locator("#pe-save").is_visible()
    else:
        before=pg.evaluate("JSON.parse(JSON.stringify(__porsiya.S()))")
        def select_day(k):
            pg.locator('.day[data-k="'+k+'"]').click()
        def current():
            return pg.evaluate("__porsiya.S().days")
        def picker():
            pg.locator("#pe-date").click()
        def choose_yesterday():
            pg.locator('[data-move-day="'+YESTERDAY+'"]').click()
        picker()
        assert pg.locator("#pe-move-go").is_disabled()
        assert pg.locator('[data-move-day="'+TODAY+'"]').count()==0
        choose_yesterday()
        assert not pg.locator("#pe-move-go").is_disabled()
        expect={"ru":"Перенести на 15 декабря","en":"Move to December 15"}[lang]
        pg.wait_for_function("x => document.querySelector('#pe-move-go').textContent.trim()===x",arg=expect)
        pg.locator("#sh-back").click()
        assert current() == before["days"]
        picker();choose_yesterday()
        pg.locator("#pe-move-go").evaluate("b=>{b.click();b.click()}")
        out=current()
        assert TODAY not in out
        moved=[x for x in out[YESTERDAY] if x["id"]=="plov"]
        assert moved==[{**MEAL,"t":T-86400000}], moved
        pg.locator("#t-undo").click()
        assert current()==before["days"]

        pg.locator('[data-id="plov"]').click();picker()
        pg.locator("#pe-move-other").click()
        field=pg.locator("#pe-move-input")
        field.fill(TODAY)
        assert pg.locator("#pe-move-go").is_disabled()
        field.fill("2026-12-17")
        assert pg.locator("#pe-move-go").is_disabled()
        field.fill(EARLIER)
        pg.locator("#pe-move-go").click()
        assert current()[EARLIER]==[{**MEAL,"t":T-2*86400000}]
        # Против второй копии с тем же id и более новой посторонней записью.
        # Проверяем объединение в обе стороны с известной общей версией.
        merged=pg.evaluate("""([base, earlier, today]) => {
          const P=__porsiya, next=structuredClone(P.S()), remote=structuredClone(base);
          P.sm.b=P.svFp(base);
          remote.days[today].push({...remote.days[today][0],id:'another'});
          return [P.svMerge(next,remote),P.svMerge(remote,next)].map(x=>{
            const rows=Object.entries(x.days).flatMap(([k,a])=>a.filter(e=>e.id==='plov').map(e=>[k,e.t,e.k]));
            return [rows,x.days[today].some(e=>e.id==='another')];
          });
        }""",[before,EARLIER,TODAY])
        assert merged==[[[[EARLIER,T-2*86400000,432]],True]]*2,merged

        pg.reload()
        select_day(EARLIER)
        assert pg.locator('[data-id="plov"]').count()==1
        pg.locator('[data-id="plov"]').click()
        assert pg.locator("#pe-copy").count()==1  # существующее копирование не исчезает
        picker()
        assert pg.locator('[data-move-day="'+TODAY+'"]').count()==1
    assert not issues,issues
    ctx.close()
    print(uid, lang, width, "demo" if is_demo else "", "PASS",flush=True)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for args in [(7522707503,"ru",390),(7522707503,"en",320),(130085913,"ru",390),(7522707503,"ru",390,True)]:
            test(browser,*args)
