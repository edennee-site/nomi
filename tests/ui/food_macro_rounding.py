"""In-browser photo result, meal row and exact stored macro precision (synthetic responses)."""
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
source=source.replace(anchor,"""  window.testPhotoMacro={
    open:(gs)=>{
      add=newAdd("photo"); add.meal="lunch"; add.day=todayKey();
      add.photo="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
      add.done=true;
      add.items=mapItems({items:gs.map((g,i)=>({name:"BananaCase"+i,grams:100,kcal:107.8,protein:g,fat:g,carbs:g}))});
      openSheet("Добавить еду",""); renderAdd(0);
    },
    stored:()=>dayEntries(todayKey()).filter(e=>/^BananaCase/.test(e.n)).map(e=>[e.n,e.k,e.p,e.f,e.c,e.src]),
    portion:(grams)=>portion({n:"Banana check",g:grams,k:108,p:.47,f:.47,c:.47}),
  };
"""+anchor)
values=[0,.04,.44,.45,.47,.49,.50,.96,1.45,.5346433]
saved=[0,0,.4,.5,.5,.5,.5,1,1.5,.5]
read=[0,0,.4,.5,.5,.5,.5,1,2,.5]

with sync_playwright() as p:
    bin_path=os.getenv("CHROMIUM_EXECUTABLE")
    b=p.chromium.launch(executable_path=bin_path,args=["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"])
    for lang in ("ru","en","uz","kk"):
        ctx=b.new_context(viewport={"width":390,"height":844},is_mobile=True,
                          has_touch=True,locale=lang,timezone_id="Asia/Tashkent")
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
        pg.clock.install(time=NOW.isoformat())
        diary_json=json.dumps(diary([]),ensure_ascii=False)
        pg.add_init_script(f"localStorage.setItem('{SEED}',{json.dumps(diary_json)});")
        pg.goto(url+"?lang="+lang,wait_until="load")
        pg.locator("#t-ava").wait_for()
        pg.evaluate("(v)=>testPhotoMacro.open(v)",values)
        def fmt(x):
            return str(x)
        for i,(kept,shown) in enumerate(zip(saved,read)):
            for gram in "pfc":
                found=pg.locator(f"#re-{i} [data-macro-read='{gram}']").text_content()
                assert found==fmt(shown),(lang,i,gram,found,fmt(shown))
                assert pg.locator(f"#re-{i} input[data-food-macro='{gram}']").input_value()==fmt(kept)
            assert pg.locator(f"#re-{i} [data-macro-read='k']").text_content()=="108"
        edit=pg.locator("#re-3 input[data-food-macro='f']")
        pg.locator("[data-edit='3']").dispatch_event("click")
        edit.focus()
        edit.fill("0.47" if lang=="en" else "0,47")
        assert edit.input_value()==("0.47" if lang=="en" else "0,47")
        assert pg.locator("#re-3 [data-macro-read='f']").text_content()==fmt(.5)
        pg.locator("#r-add").dispatch_event("click")
        pg.clock.run_for(760)
        stored=pg.evaluate("testPhotoMacro.stored()")
        assert len(stored)==len(saved),(lang,stored)
        for i,(name,k,pro,fat,carb,origin) in enumerate(stored):
            assert name==f"BananaCase{i}" and [k,pro,fat,carb,origin]==[108,saved[i],saved[i],saved[i],"photo"],(lang,i,stored)
            row=pg.locator(".item .it").filter(has_text=name).inner_text()
            # The item uses localized labels. All three macro numbers must agree with preview.
            tokens=[x.strip().split()[-1] for x in row.split("·")[1:]]
            assert tokens==[fmt(read[i])]*3,(lang,i,row,tokens)
        sum_display=str(int(sum(saved)+.5))
        for gram in "pfc":
            assert pg.locator("#v-"+gram).text_content()==sum_display
        # Daily calories stay integral in the overview, meal subtotal and the detail sheet.
        digits=lambda x:''.join(x for x in x if x.isdigit())
        assert digits(pg.locator("#v-k").text_content())==str(108*len(values))
        assert digits(pg.locator("#m-sum").text_content())==str(108*len(values))
        pg.locator("#c-cal").dispatch_event("click")
        kal=pg.locator("#sh-body .d-hero .big .num").text_content()
        assert digits(kal)==str(108*len(values)) and "." not in kal and "," not in kal
        pg.locator("#c-f").dispatch_event("click")
        assert pg.locator("#sh-body .d-hero .big .num").text_content()==sum_display
        for grams in (100,0):
            pg.evaluate("(g)=>testPhotoMacro.portion(g)",grams)
            pg.locator("#po-m .mtag.f").wait_for()
            for gram in "pfc":
                value=pg.locator(f"#po-m .mtag.{gram}").text_content()
                assert fmt(.5) in value,(lang,grams,value)
        assert not errors,errors
        ctx.close()
print("OK: real photo card to meal, 10 precision cases and edit, four languages, calories/storage unchanged")
