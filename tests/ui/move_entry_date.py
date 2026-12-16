"""Перенос даты: общий доступ, отмена, слияние и жесты. Запуск: python tests/ui/move_entry_date.py."""
import datetime as dt
import json
import mimetypes
import os
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SHOTS = os.environ.get("NOMI_MOVE_SCREENSHOTS")

def screenshot(page, name):
    if SHOTS:
        page.screenshot(path=str(Path(SHOTS) / name), animations="disabled")
STUB = Path(__file__).with_name("t5.py").read_text().split('TG_STUB="""')[1].split('"""')[0]
TODAY, YESTERDAY, EARLIER = "2026-12-16", "2026-12-15", "2026-12-14"
NOW = dt.datetime(2026, 12, 16, 14, 30, tzinfo=dt.timezone.utc)
T = int(NOW.timestamp() * 1000)
MEAL = dict(id="plov", n="Домашний плов", g=240, k=432, p=16.8, f=16.8, c=52.8, meal="lunch", t=T, src="text", b="group")
OTHER = dict(id="soup", n="Суп", g=250, k=120, p=4, f=2, c=21, meal="lunch", t=T-86400000, src="text")
STATE = dict(v=1, onboarded=True, profile=dict(name="Алекс", sex="m", age=30, height=175, weight=82, goal="lose"),
             days={TODAY:[MEAL],YESTERDAY:[OTHER]}, weights={"2026-11-03":82}, settings=dict(theme="dark"))


def test(browser, uid, lang, width, is_demo=False):
    theme = "light" if uid == 130085913 else "dark"
    ctx=browser.new_context(viewport={"width":width,"height":780},is_mobile=True,has_touch=True, timezone_id="UTC", color_scheme=theme, reduced_motion="reduce" if lang == "en" else "no-preference")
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
    pg.add_init_script(f"if (!localStorage.getItem({key!r})) localStorage.setItem({key!r},"+json.dumps(json.dumps({**STATE, "settings":{"theme":theme}}))+");")
    pg.goto("http://nomi-preview.test/?lang="+lang+("&demo=1" if is_demo else ""))
    if is_demo:
        # При запуске демо приложение само подставляет демонстрационные данные.
        pg.wait_for_function("window.__porsiya")
        pg.evaluate("([today,e])=>{__porsiya.S().days[today]=[e];__porsiya.editEntry(e.id);}", [TODAY,MEAL])
    else:
        pg.locator('[data-id="plov"]').click()
    if is_demo:
        assert pg.locator("#pe-date").count()==0
        assert pg.locator("#pe-save").is_visible()
    else:
        before=pg.evaluate("JSON.parse(JSON.stringify(__porsiya.S()))")
        assert "·" not in pg.locator(".pe-date-line").inner_text()
        for sel in ("#pe-date .pe-date-chevron", "#pe-meal .mc-ch"):
            assert pg.locator(sel).evaluate("e=>getComputedStyle(e).top") == "0.5px"
        if lang == "ru":
            pg.wait_for_timeout(450)
            screenshot(pg, "Nomi Fit — 1 Дата без точки.png")
        def select_day(k):
            pg.locator('.day[data-k="'+k+'"]').click()
        def current():
            return pg.evaluate("__porsiya.S().days")
        def picker():
            opened=pg.locator("#pe-date").evaluate("""b=>{
              const sheet=document.querySelector('#sheet'), height=sheet.offsetHeight;
              b.click();
              const grid=document.querySelector('#pe-move-grid');
              const frames=sheet.getAnimations().flatMap(a=>a.effect.getKeyframes());
              return {cells:grid?.children.length, height, nextHeight:sheet.offsetHeight,
                      slide:document.querySelector('#sh-body').classList.contains('swap'),
                      resizes:frames.some(f=>'height' in f || 'top' in f)};
            }""")
            assert opened["cells"] == 35 and opened["slide"] and not opened["resizes"], opened
            assert opened["height"] == opened["nextHeight"], opened
            assert not pg.locator("#pe-move-other, [data-move-day], .pe-date-line").count()
            assert pg.locator("#pe-move-go").is_disabled()
        def choose_yesterday():
            pg.locator('[data-date="'+YESTERDAY+'"]').click()
        picker()
        pg.wait_for_timeout(420)
        choose_yesterday()
        assert not pg.locator("#pe-move-go").is_disabled()
        assert pg.locator('[data-date="'+YESTERDAY+'"]').get_attribute("aria-pressed") == "true"
        expect={"ru":"Перенести на 15 декабря","en":"Move to December 15"}.get(lang)
        if expect:
            pg.wait_for_function("x => document.querySelector('#pe-move-go').textContent.trim()===x",arg=expect)
        reverse=pg.locator("#sh-back").evaluate("""b=>{
          b.click(); const sh=document.querySelector('#sheet');
          const frames=sh.getAnimations().flatMap(a=>a.effect.getKeyframes());
          return {editor:!!document.querySelector('#pe-n'), slide:document.querySelector("#sh-body").classList.contains("swap-back"),
                  size:frames.some(f=>'height' in f||'top' in f), height:sh.offsetHeight};
        }""")
        assert reverse["editor"] and reverse["slide"] and not reverse["size"],reverse
        pg.wait_for_timeout(420)
        assert pg.locator("#sheet").evaluate("e=>e.offsetHeight") == reverse["height"]
        assert current() == before["days"]
        picker();choose_yesterday()
        pg.locator("#pe-move-go").evaluate("b=>{b.click();b.click()}")
        out=current()
        assert TODAY not in out
        moved=[x for x in out[YESTERDAY] if x["id"]=="plov"]
        assert moved==[{**MEAL,"t":T-86400000}], moved
        marked=pg.locator('#meals [data-moved]')
        assert marked.count()==1 and marked.get_attribute("data-id")=="plov"
        assert marked.evaluate("e=>getComputedStyle(e).animationName")==("movedEntryHintStill" if lang == "en" else "movedEntryHint")
        pg.locator("#t-undo").click()
        assert current()==before["days"]
        assert pg.locator('#meals [data-moved]').count()==0

        pg.locator('[data-id="plov"]').click();picker()
        assert pg.locator('[data-date="'+TODAY+'"]').is_disabled()
        assert pg.locator('[data-date="'+TODAY+'"]').evaluate("e=>getComputedStyle(e).boxShadow")== "none"
        assert pg.locator('[data-date="'+TODAY+'"]').evaluate("e=>e.classList.contains('today')")
        assert pg.locator('[data-date="2026-12-17"]').is_disabled()
        def paint(k):
            return pg.locator('[data-date="'+k+'"]').evaluate(
                "e => { const s=getComputedStyle(e); return [s.color, s.backgroundColor]; }")
        assert paint(TODAY) == paint("2026-12-17")
        assert pg.locator("#pe-move-next").is_disabled()
        assert pg.locator("#pe-move-grid .cd i").count() == 0
        if lang == "ru":
            # Настоящие touch-события через Chromium, не подстановка кликов по стрелкам.
            cdp=ctx.new_cdp_session(pg)
            def swipe(dx, dy):
                box=pg.locator("#pe-move-grid").bounding_box()
                x=int(box["x"]+box["width"]/2)
                y=int(box["y"]+56)
                cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
                for i in range(1, 7):
                    cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":round(x+dx*i/6),"y":round(y+dy*i/6)}]})
                    pg.wait_for_timeout(18)
                cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
                pg.wait_for_timeout(380)
            swipe(-110, 15) # будущий месяц недоступен
            assert pg.locator("#pe-move-month").inner_text()=="Декабрь 2026"
            swipe(110, 24) # небольшая вертикальная составляющая не закрывает окно
            assert pg.locator("#pe-move-month").inner_text()=="Ноябрь 2026"
            assert pg.locator("#pe-move-go").is_disabled() # свайп не выбирает день
            swipe(68, 115) # вертикальный с уклоном
            swipe(0, 132) # чистый вертикальный
            assert pg.locator("#sheet").evaluate("e=>e.classList.contains('open') && e.style.transform === ''")
            assert pg.locator("#pe-move-month").inner_text()=="Ноябрь 2026"
            swipe(-109, 22)
            assert pg.locator("#pe-move-month").inner_text()=="Декабрь 2026"
            assert pg.locator("#pe-move-go").is_disabled()

        pg.locator("#pe-move-prev").click()
        assert pg.locator('[data-date="2026-11-30"]').count()==1
        assert pg.locator('[data-date="2026-11-02"]').is_disabled()
        assert not pg.locator('[data-date="2026-11-03"]').is_disabled()
        assert pg.locator("#pe-move-prev").is_disabled()
        pg.locator("#pe-move-next").click()
        pg.locator('[data-date="'+EARLIER+'"]').click()
        assert pg.locator('[data-date="'+EARLIER+'"]').get_attribute("aria-pressed")=="true"
        if lang == "ru":
            pg.wait_for_timeout(380)
            screenshot(pg, "Nomi Fit — 3 Календарь переноса.png")
        pg.locator("#pe-move-go").click()
        assert current()[EARLIER]==[{**MEAL,"t":T-2*86400000}]
        pg.wait_for_function("""() => {
          const r=document.querySelector('#meals [data-id="plov"]')?.getBoundingClientRect();
          return r && r.top>=0 && r.bottom<=innerHeight;
        }""")
        if theme == "light":
            pg.wait_for_function("""() => !document.querySelector('#meals [data-id="plov"]').getAnimations().some(a=>a.animationName==='movedEntryHint')""")
            assert pg.locator('#meals [data-id="plov"]').evaluate("e=>getComputedStyle(e).backgroundColor")==pg.locator('#meals .meal-group').evaluate("e=>getComputedStyle(e).backgroundColor")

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
        assert not pg.locator('[data-date="'+TODAY+'"]').is_disabled()
        assert pg.locator('[data-date="'+EARLIER+'"]').is_disabled()
        assert paint(EARLIER) == paint("2026-12-17")
        assert paint(TODAY) != paint(EARLIER)  # today can still be selected
        pg.locator("#sh-close").click()
        assert current()[EARLIER][0]["id"] == "plov"
    assert not issues,issues
    ctx.close()
    print(uid, lang, width, "demo" if is_demo else "", "PASS",flush=True)


if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for args in [(7522707503,"ru",390),(7522707503,"en",320),(130085913,"ru",390),(123456789,"kk",360),(123456789,"uz",360),(7522707503,"ru",390,True)]:
            test(browser,*args)
