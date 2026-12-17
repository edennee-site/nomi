"""Seasonal festive hat UI, exercised with a stub Telegram SDK and no network."""
import datetime as dt
import functools
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
NOW = dt.datetime(2026, 12, 25, 10, 20, tzinfo=dt.timezone.utc)
START = dt.datetime(2026, 12, 24, 19, tzinfo=dt.timezone.utc)
END = dt.datetime(2027, 1, 7, 19, tzinfo=dt.timezone.utc)
LOCAL = dt.timezone(dt.timedelta(hours=5))
T = {"ru": "Я тут немного соскучился.", "en": "I missed you a little.",
     "uz": "Seni biroz sog‘indim.", "kk": "Сені сәл сағындым."}
H = {"ru": "С возвращением", "en": "Welcome back", "uz": "Yana xush kelibsan", "kk": "Қош келдің"}
SEED = "porsiya.v1"

def diary(offsets, onboarded=True, now=NOW):
    days = {}
    for i in offsets:
        t = now-dt.timedelta(days=i)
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
source=(ROOT/"app.js").read_text()
anchor="  window.__porsiya = {"
assert source.count(anchor)==1
source=source.replace(anchor,"""  window.testWinter={
    appear:(id)=>{const m=NM.list.find(m=>m.el.id===id); nmPlay(m,"wink",true);},
    mountElsewhere:()=>{const el=document.createElement("div"); el.id="winter-unrelated"; document.body.append(el); nmMake(el,34);}
  };
"""+anchor)
def open_app(browser, user, launch=True, motion="no-preference", offsets=(0,), now=NOW, zone="Asia/Tashkent"):
    ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                            timezone_id=zone,reduced_motion=motion)
    def route(r):
        u=r.request.url
        if u.startswith(url) and "/app.js?" in u:
            return r.fulfill(content_type="text/javascript",body=source)
        if u.startswith(url):
            return r.continue_()
        return r.abort()
    ctx.route("**/*",route)
    pg=ctx.new_page()
    errors=[]
    pg.on("pageerror",lambda e:errors.append(str(e)))
    pg.clock.install(time=now.isoformat())
    pg.clock.pause_at((now+dt.timedelta(seconds=1)).isoformat())
    data=json.dumps(diary(offsets,now=now),ensure_ascii=False)
    tg="null" if user is None else json.dumps({"initData":"synthetic=1" if launch else "",
        "initDataUnsafe":{"user":{"id":user,"first_name":"Test","language_code":"ru"}},"platform":"ios"})
    pg.add_init_script(f"""
      Math.random=()=>.51;
      localStorage.setItem('{SEED}',{json.dumps(data)});
      const tg={tg};
      if (tg) {{
        const noop=()=>{{}};
        Object.assign(tg,{{ready:noop,expand:noop,onEvent:noop,
          setHeaderColor:noop,setBackgroundColor:noop,setBottomBarColor:noop,
          BackButton:{{show:noop,hide:noop,onClick:noop,offClick:noop}},
          SettingsButton:{{show:noop,hide:noop,onClick:noop,offClick:noop}},
          isVersionAtLeast:()=>false,HapticFeedback:{{impactOccurred:noop,selectionChanged:noop}}
        }});
        window.Telegram={{WebApp:tg}};
      }}
    """)
    pg.goto(url+"?lang=ru&nomi=1",wait_until="load")
    pg.locator("#t-ava .nm-sq").wait_for(timeout=6000)
    return ctx,pg,errors

HAT="#t-ava .nm-winter"
HERO="#nr-m .nm-winter"
A=7522707503
def assert_access(pg, present):
    assert pg.locator(HAT).count()==int(present)
    assert pg.locator("#t-ava .nm-ey").count()==2
    def sizing(id):
        return pg.locator(f"#{id} .nm-sq > svg").evaluate("""el=>{
            const st=getComputedStyle(el), tr=st.transform;
            return [tr==="none"?1:new DOMMatrix(tr).a,el.parentElement.offsetWidth,el.clientWidth];
        }""")
    ratio, parent_size, svg_size = sizing("t-ava")
    assert abs(ratio-(.88 if present else 1))<.001, ratio
    assert parent_size==svg_size and parent_size>0
    assert pg.locator("[class*='snow']").count()==0
    pg.evaluate("testWinter.mountElsewhere()")
    assert pg.locator("#winter-unrelated .nm-winter").count()==0
    pg.locator("#t-ava").dispatch_event("click")
    pg.locator("#nr-m .nm-sq").wait_for()
    assert pg.locator(HERO).count()==int(present)
    assert pg.locator("#nr-m .nm-ey").count()==2
    ratio, parent_size, svg_size = sizing("nr-m")
    assert abs(ratio-(.88 if present else 1))<.001, ratio
    assert parent_size==svg_size and parent_size>0
    if present:
        for scope in (HAT,HERO):
            assert pg.locator(scope).get_attribute("pointer-events")=="none"
            assert pg.locator(scope).get_attribute("aria-hidden")=="true"
            assert pg.locator(scope+" [stop-color='#f14346']").count()==1
        ids=pg.locator(".nm-winter [id]").evaluate_all("(nodes)=>nodes.map(n=>n.id)")
        assert ids and len(ids)==len(set(ids))
        assert pg.locator(HAT+" path").first.evaluate("(p)=>p.getBBox().width")>0

with sync_playwright() as p:
    bin_path=os.getenv("CHROMIUM_EXECUTABLE")
    b=p.chromium.launch(executable_path=bin_path,args=["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"])
    for user,launch,now,present in [
        (A,True,dt.datetime(2026,12,17,17,0,tzinfo=dt.timezone.utc),False),
        (A,True,START-dt.timedelta(minutes=1),False),(424242,True,START-dt.timedelta(minutes=1),False),
        (A,True,START,True),(424242,True,START,True),(None,False,START,True),
        (130085913,True,END-dt.timedelta(minutes=1),True),
        (A,True,END,False),(424242,True,END,False),
        (A,True,dt.datetime(2027,12,25,12,tzinfo=dt.timezone.utc),False),
    ]:
        ctx,pg,errors=open_app(b,user,launch,now=now)
        assert_access(pg,present)
        assert not errors,errors
        ctx.close()
    # Live midnight boundaries in the same app session, and while less motion is enabled.
    for now,was,will in [(START-dt.timedelta(seconds=30),0,1),(END-dt.timedelta(seconds=30),1,0)]:
        ctx,pg,errors=open_app(b,424242,motion="reduce",now=now)
        assert pg.locator(HAT).count()==was
        pg.clock.fast_forward(30_000)
        assert pg.locator(HAT).count()==will
        assert not errors,errors
        ctx.close()
    # Same absolute moment, different local days: Tashkent has started, Berlin has not.
    ctx,pg,errors=open_app(b,424242,now=START+dt.timedelta(minutes=1),zone="Europe/Berlin")
    assert pg.locator(HAT).count()==0
    assert not errors,errors
    ctx.close()
    # Movement is local to the hat; a wink still uses the original eye paths.
    ctx,pg,errors=open_app(b,A)
    cap=pg.locator(HAT+" [data-nmw='crown']")
    pom=pg.locator(HAT+" [data-nmw='ball']")
    eye=pg.locator("#t-ava .nm-ey").nth(1)
    brim_before=pg.locator(HAT).get_attribute("transform")
    pose0=cap.get_attribute("d"); pom0=pom.get_attribute("transform"); eye0=eye.get_attribute("d")
    pg.evaluate("testWinter.appear('t-ava')");pg.clock.run_for(160)
    assert cap.get_attribute("d")!=pose0 and pom.get_attribute("transform")!=pom0
    assert eye.get_attribute("d")!=eye0
    assert pg.locator(HAT).get_attribute("transform")==brim_before
    assert not errors,errors
    if os.getenv("WINTER_SCREENSHOT"):pg.screenshot(path=os.environ["WINTER_SCREENSHOT"])
    ctx.close()
    # The holiday layer does not disable the earlier return expression or tear.
    ctx,pg,errors=open_app(b,A,offsets=(3,))
    pg.clock.run_for(400)
    assert pg.locator("#t-ava .nm-ey[fill='#100d16']").count()==2
    assert_access(pg,True)
    pg.clock.run_for(1800)
    assert pg.locator("#nr-m .tear-bead").count()==1
    assert not errors,errors
    ctx.close()
    ctx,pg,errors=open_app(b,A,motion="reduce")
    pom=pg.locator(HAT+" [data-nmw='ball']")
    pose=pom.get_attribute("transform")
    pg.clock.run_for(3000)
    assert pom.get_attribute("transform")==pose and pose
    assert not errors,errors
    ctx.close()
print("OK: winter hat Dec 25 through Jan 7 local only, live switch, no snow, wink/return and reduced motion")
