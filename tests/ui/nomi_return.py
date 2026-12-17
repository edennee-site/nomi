"""Synthetic diary, real dashboard and Nomi sheet; no network or real accounts."""
import datetime as dt
import functools
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
NOW = dt.datetime(2026, 12, 17, 10, 20, tzinfo=dt.timezone.utc)
LOCAL = dt.timezone(dt.timedelta(hours=5))
T = {"ru": "Я тут немного соскучился.", "en": "I missed you a little.",
     "uz": "Seni biroz sog‘indim.", "kk": "Сені сәл сағындым."}
H = {"ru": "С возвращением", "en": "Welcome back", "uz": "Yana xush kelibsan", "kk": "Қош келдің"}
SEED = "porsiya.v1"

def diary(offsets, onboarded=True):
    days = {}
    for i in offsets:
        t = NOW-dt.timedelta(days=i)
        days[t.astimezone(LOCAL).date().isoformat()] = [
            dict(id=f"example{i}", n="Суп", k=520, p=31, f=20, c=54, g=310,
                 meal="lunch", t=int(t.timestamp()*1000))]
    return dict(v=1, onboarded=onboarded, days=days, weights={}, diaryStart="2026-12-01",
                profile=dict(name="Test", sex="m", age=30, height=175, weight=82,
                             goal="lose", train=dict(n=2,min=40,type="strength"),
                             steps=0, manual={"on": False}), settings={"theme": "dark"})

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
source = (ROOT/"app.js").read_text()
anchor = "  window.__porsiya = {"
assert source.count(anchor)==1
source=source.replace(anchor, """  window.testReturn={
    active:()=>nmReturnActive(performance.now(),true),
    last:()=>NM_RETURN.lastTear,
    blink:()=>{const m=NM.list.find(x=>x.el.id==="nr-m"); return m ? m.blink : 0;}
  };
"""+anchor)

def open_app(browser, offsets, lang="ru", motion="no-preference", onboarded=True):
    ctx = browser.new_context(viewport={"width":390,"height":804}, is_mobile=True,
                              has_touch=True, locale=lang, timezone_id="Asia/Tashkent",
                              reduced_motion=motion)
    def route(r):
        u = r.request.url
        if u.startswith(url) and "/app.js?" in u:
            return r.fulfill(content_type="text/javascript", body=source)
        if u.startswith(url):
            return r.continue_()
        return r.abort()
    ctx.route("**/*", route)
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.clock.install(time=NOW.isoformat())
    state_json=json.dumps(diary(offsets,onboarded),ensure_ascii=False)
    pg.add_init_script(f"if(!localStorage.getItem('{SEED}')) localStorage.setItem('{SEED}',{json.dumps(state_json)});")
    pg.goto(url+"?lang="+lang,wait_until="load")
    if onboarded:
        pg.locator("#t-ava .nm-sq").wait_for(timeout=6000)
    return ctx,pg,errors

def show_nomi(pg):
    pg.locator("#t-ava").dispatch_event("click")
    pg.locator("#nr-m").wait_for()
    pg.clock.run_for(310)

def done(ctx,errors):
    assert not errors, errors
    ctx.close()

with sync_playwright() as p:
    bin_path = os.getenv("CHROMIUM_EXECUTABLE")
    args = ["--no-sandbox","--disable-dev-shm-usage"] + (["--disable-gpu"] if bin_path else [])
    b = p.chromium.launch(executable_path=bin_path, args=args)
    # Never changes ordinary Nomi, even after one full day; no fake welcome for new users.
    for offs,expected in [([],False),([1],False),([2,4],False),([3],True),([12],True),([0,3],False),([-1],False)]:
        ctx,pg,errors=open_app(b,offs)
        assert pg.evaluate("testReturn.active()")==expected, offs
        assert pg.locator("#t-ava svg image").count()==0, offs
        assert pg.locator('#t-ava .nm-bd[fill^="url("]').count()>=1, offs
        assert (pg.locator('#t-ava .nm-ey[fill="#100d16"]').count()==2)==expected, offs
        if not expected:
            show_nomi(pg)
            assert "🤍" not in pg.locator(".nr-bub").inner_text(), offs
            assert pg.locator(".nr-h").inner_text()!=H["ru"], offs
            assert pg.locator("#nr-m svg image").count()==0, offs
        done(ctx,errors)
    ctx,pg,errors=open_app(b,[3],onboarded=False)
    assert not pg.evaluate("testReturn.active()")
    done(ctx,errors)

    for lang in T:
        ctx,pg,errors=open_app(b,[3,4],lang)
        show_nomi(pg)
        bubble=pg.locator(".nr-bub").inner_text()
        assert T[lang] in bubble and "🤍" in bubble, (lang,bubble)
        assert pg.locator(".nr-h").inner_text()==H[lang], lang
        assert pg.locator("#nr-m svg image").count()==0
        assert pg.locator('#nr-m .nm-bd[fill^="url("]').count()>=1
        done(ctx,errors)
    print("PASS: calendar threshold, returning/new diaries, ordinary mascot, 4 languages")

    ctx,pg,errors=open_app(b,[3,4])
    pg.clock.pause_at(pg.evaluate("new Date(Date.now()+120).toISOString()"))
    show_nomi(pg)
    pg.clock.run_for(650)
    first=pg.evaluate("testReturn.last()")
    assert isinstance(first,(int,float))
    assert pg.locator("#nr-m .tear-bead").count()==1
    native_blinks=[]
    for _ in range(25):
        pg.clock.run_for(80)
        native_blinks.append(pg.evaluate("testReturn.blink()"))
    assert max(native_blinks)>.8 and min(native_blinks)==0, native_blinks
    pg.evaluate("__porsiya.closeSheet()")
    pg.clock.run_for(450)
    show_nomi(pg)
    pg.clock.run_for(1100)
    assert pg.evaluate("testReturn.last()")==first
    pg.clock.fast_forward(round(first+59950-pg.evaluate("performance.now()")))
    assert pg.evaluate("testReturn.last()")==first
    pg.clock.run_for(180)
    assert pg.evaluate("testReturn.last()")>=first+60000
    # A real successful diary write terminates this episode. Reopening and reloading do not restart it.
    pg.evaluate("__porsiya.closeSheet()"); pg.clock.run_for(480)
    add="""__porsiya.wk.addEntries([{n:"Tester soup",k:180,g:300,p:11,f:6,c:20}],"lunch","2026-12-17")"""
    assert pg.evaluate(add)
    pg.clock.run_for(680)
    assert not pg.evaluate("testReturn.active()")
    assert pg.locator("#t-ava svg image").count()==0
    show_nomi(pg)
    assert pg.locator(".nr-h").inner_text()!=H["ru"]
    pg.evaluate("__porsiya.closeSheet()"); pg.clock.run_for(450)
    # Even if today's entry is deleted, the completed greeting doesn't recur that day.
    pg.evaluate("""() => { const s=JSON.parse(localStorage.getItem('porsiya.v1')); delete s.days['2026-12-17']; localStorage.setItem('porsiya.v1',JSON.stringify(s)); }""")
    pg.reload(wait_until="load")
    assert not pg.evaluate("testReturn.active()")
    pg.clock.fast_forward(3*86400000)
    assert pg.evaluate("testReturn.active()")
    done(ctx,errors)
    print("PASS: native blink, minute cooldown across reopening, first food, and another gap")

    ctx,pg,errors=open_app(b,[3],motion="reduce")
    show_nomi(pg)
    pg.clock.run_for(2500)
    assert pg.locator("#nr-m svg image").count()==0
    assert pg.locator(".nr-h").inner_text()==H["ru"]
    assert pg.locator("#nr-m .tear-bead").count()==0
    pg.evaluate("__porsiya.closeSheet()"); pg.clock.run_for(500)
    assert pg.evaluate(add)
    pg.evaluate("__porsiya.wk.render()")
    assert pg.locator("#t-ava svg image").count()==0
    done(ctx,errors)
    print("PASS: reduced motion preserves the greeting and removes the animation")
    b.close()
