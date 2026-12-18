"""Exercise the three food-result paths through the actual mini-app UI, with synthetic replies."""
import base64
from datetime import datetime
import functools
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
NOW = "2026-12-18T13:00:00+05:00"
DAY = "2026-12-18"
SEED = "porsiya.v1"
DRAFT = SEED + ".food-draft.12345"
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY9sAAAAASUVORK5CYII=")
TG = """
window.Telegram = {WebApp:{
  platform:"ios", colorScheme:"light", initData:"",
  initDataUnsafe:{user:{id:Number(sessionStorage.getItem("draft-test-user") || 12345),language_code:"ru"}},
  ready(){}, expand(){}, onEvent(){}, setHeaderColor(){}, setBackgroundColor(){},setBottomBarColor(){},
  isVersionAtLeast(){return true;},enableClosingConfirmation(){},disableClosingConfirmation(){},
  BackButton:{show(){},hide(){},onClick(){}},
  HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}}
}};
window.NOMI_TF=false;
if(navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("denied","NotAllowedError"));
"""
ITEMS = [dict(name=f"Food {i}", grams=100+i, kcal=90+i, protein=4, fat=6, carbs=12) for i in range(1,6)]
response = {"items": ITEMS, "status": 200}
received = []
hold = threading.Event()
hold.set()

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def do_POST(self):
        payload = json.loads(self.rfile.read(int(self.headers.get("Content-Length",0))) or b"{}")
        if self.path == "/api/recognize":
            received.append(payload)
            hold.wait(8)
            status, data = response["status"], {"items": response["items"]}
        else:
            status, data = 200, {}
        raw = json.dumps(data).encode()
        try:
            self.send_response(status); self.send_header("Content-Type","application/json")
            self.send_header("Content-Length",str(len(raw))); self.end_headers(); self.wfile.write(raw)
        except (BrokenPipeError,ConnectionResetError):
            pass


server = ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}/"
index = (ROOT/"index.html").read_text().replace("https://nomi.eden-nee-mail.workers.dev",url+"api")
state = dict(v=2,onboarded=True,days={},weights={},diaryStart="2026-12-01",
             profile=dict(name="Test",sex="m",age=30,height=175,weight=82,goal="lose",steps=0),
             settings={"theme":"light"})

def stored(pg, key=DRAFT):
    return pg.evaluate("(key)=>JSON.parse(localStorage.getItem(key) || 'null')",key)

def open_add(pg):
    pg.evaluate("__porsiya.openAdd()")
    pg.locator("#h-bar").wait_for()

def close_add(pg):
    pg.locator("#sh-close").dispatch_event("click")
    pg.locator("#sheet").evaluate("s=>{ if(s.classList.contains('open')) throw Error('still open'); }")

def result(pg, n):
    pg.wait_for_function("n=>document.querySelectorAll('.res-item').length===n",arg=n)

def start_photo(pg):
    pg.locator("#f-gal").set_input_files({"name":"test.png","mimeType":"image/png","buffer":PNG})
    pg.locator("#p-go").wait_for()
    pg.locator("#p-go").dispatch_event("click")

def text_tab(pg):
    pg.locator("#h-txt").dispatch_event("click")
    pg.locator("#t-in").fill("A synthetic food description")

def photo_draft(pg, day=DAY):
    open_add(pg)
    start_photo(pg)
    result(pg,5)
    d=stored(pg)
    assert d["source"]=="photo" and len(d["items"])==5 and d["day"]==day
    assert "photo" not in d and "thumb" not in d and "data:image" not in json.dumps(d)
    return d


with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),args=["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"])
    ctx=b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,
                      timezone_id="Asia/Tashkent",locale="ru")
    def route(r):
        u=r.request.url
        if "telegram.org" in u:
            return r.fulfill(body=TG,content_type="application/javascript")
        if u.startswith(url) and u.split("?")[0]==url:
            return r.fulfill(body=index,content_type="text/html")
        if u.startswith(url):
            return r.continue_()
        if "openfoodfacts.org" in u:
            good="4600699501381" in u
            body={"status":1,"product":{"product_name":"Oats","nutriments":{
                "energy-kcal_100g":352,"proteins_100g":12,"fat_100g":6,"carbohydrates_100g":61},
                "product_quantity":400,"serving_quantity":40}} if good else {"status":0}
            return r.fulfill(status=200 if good else 404,json=body,headers={"Access-Control-Allow-Origin":"*"})
        return r.abort()
    ctx.route("**/*",route)
    pg=ctx.new_page()
    pg.set_default_timeout(30000)
    errors=[]
    pg.on("pageerror",lambda e:errors.append(str(e)))
    pg.add_init_script(f"if (!localStorage.getItem('{SEED}')) localStorage.setItem('{SEED}', {json.dumps(json.dumps(state))});")
    pg.clock.set_fixed_time(NOW)
    pg.goto(url+"?lang=ru",wait_until="domcontentloaded")
    pg.wait_for_function("!!window.__porsiya")

    # Photo capture works with all five items; page reload is an interruption, not an explicit close.
    d=photo_draft(pg)
    response["items"]=[]
    pg.locator("#p-hint").fill("Try the same photo again")
    pg.locator("#p-re").dispatch_event("click")
    pg.wait_for_function("document.querySelector('#p-res .alert')?.textContent.includes('Еды на фото не видно')")
    assert stored(pg)["id"]==d["id"] and len(stored(pg)["items"])==5
    close_add(pg)
    assert stored(pg)["id"]==d["id"]
    response["items"]=ITEMS
    pg.reload(wait_until="domcontentloaded")
    pg.wait_for_function("!!window.__porsiya")
    assert not pg.locator("#sheet.open").count()
    open_add(pg)
    assert "5 блюд" in pg.locator("#add-draft").inner_text()
    calls=len(received)
    pg.locator("#add-draft-open").dispatch_event("click")
    result(pg,5)
    assert pg.locator("#sh-title").inner_text()=="Черновик"
    assert not pg.locator("#pv").count() and len(received)==calls
    pg.locator("[data-edit='0']").dispatch_event("click")
    pg.locator("[data-name='0']").fill("Saved renamed food")
    assert stored(pg)["items"][0]["n"]=="Saved renamed food"
    assert stored(pg)["at"]==d["at"]
    pg.locator("#sh-back").dispatch_event("click")
    assert pg.locator("#add-draft").count()==1 and stored(pg)["id"]==d["id"]

    # Failed and late replies cannot replace the previous accepted result.
    text_tab(pg)
    response["status"]=500
    pg.locator("#p-re").dispatch_event("click")
    pg.locator("#er-r").wait_for()
    assert stored(pg)["id"]==d["id"]
    close_add(pg)
    assert stored(pg)["id"]==d["id"]
    open_add(pg)
    text_tab(pg)
    response.update(status=200,items=ITEMS[:2])
    hold.clear()
    seen=len(received)
    pg.locator("#p-re").dispatch_event("click")
    for _ in range(25):
        if len(received)>seen: break
        pg.wait_for_timeout(60)
    assert len(received)>seen
    close_add(pg)
    open_add(pg)
    text_tab(pg)
    hold.set()
    pg.wait_for_timeout(230)
    assert stored(pg)["id"]==d["id"]
    pg.locator("#p-re").dispatch_event("click")
    result(pg,2)
    t=stored(pg)
    assert t["id"]!=d["id"] and t["source"]=="text" and len(t["items"])==2
    pg.reload(wait_until="domcontentloaded"); pg.wait_for_function("!!window.__porsiya")
    open_add(pg)
    pg.locator("#add-draft-open").dispatch_event("click"); result(pg,2)
    assert pg.locator("#t-in").input_value()=="A synthetic food description"
    pg.locator("#r-add").dispatch_event("click")
    assert stored(pg) is None
    assert pg.evaluate(f'__porsiya.state.days["{DAY}"].map(e=>e.src)')==["text","text"]

    # Barcode miss is not a draft. Success preserves custom grams and restores locally.
    open_add(pg)
    pg.locator("#h-bar").dispatch_event("click")
    pg.evaluate("__porsiya.bcLookup('5900000000015')")
    pg.locator("#bc-lab").wait_for()
    assert stored(pg) is None
    pg.evaluate("__porsiya.bcLookup('4600699501381')")
    pg.locator("#po-n").wait_for()
    pg.locator("#po-r").evaluate("e=>{ e.value=95; e.dispatchEvent(new Event('input')); }")
    assert stored(pg)["source"]=="barcode" and stored(pg)["grams"]==95
    pg.reload(wait_until="domcontentloaded"); pg.wait_for_function("!!window.__porsiya")
    open_add(pg); pg.locator("#add-draft-open").dispatch_event("click")
    assert pg.locator("#po-r").input_value()=="95"
    assert pg.locator("#sh-title").inner_text()=="Черновик"
    pg.locator("#po-add").dispatch_event("click")
    assert stored(pg) is None and pg.evaluate(f'__porsiya.state.days["{DAY}"].at(-1).src')=="barcode"

    # A barcode label uses the same draft but keeps its original data source.
    open_add(pg)
    pg.locator("#h-bar").dispatch_event("click")
    pg.evaluate("__porsiya.bcLookup('5900000000015')")
    pg.locator("#bc-lab").wait_for()
    pg.locator("#bc-lab").dispatch_event("click")
    response["items"]=ITEMS[:1]
    pg.locator("#f-gal").set_input_files({"name":"label.png","mimeType":"image/png","buffer":PNG})
    pg.locator("#po-n").wait_for()
    assert stored(pg)["source"]=="barcode" and stored(pg)["food"]["bcl"] and received[-1]["label"]==1
    pg.reload(wait_until="domcontentloaded"); pg.wait_for_function("!!window.__porsiya")
    open_add(pg); pg.locator("#add-draft-open").dispatch_event("click")
    pg.locator("#po-add").dispatch_event("click")
    assert stored(pg) is None and pg.evaluate(f'__porsiya.state.days["{DAY}"].at(-1).src')=="label"

    # Trash animation collapses the row without retaining a draft; explicit result close also clears.
    response["items"]=ITEMS
    photo_draft(pg)
    close_add(pg)
    assert stored(pg) is None
    d=photo_draft(pg)
    pg.reload(wait_until="domcontentloaded"); pg.wait_for_function("!!window.__porsiya")
    open_add(pg)
    pg.locator("#add-draft-del").dispatch_event("click")
    assert stored(pg) is None
    pg.locator("#add-draft").wait_for(state="detached")

    # Moving between dates and accounts doesn't move or leak a saved draft.
    d=photo_draft(pg)
    pg.evaluate("sessionStorage.setItem('draft-test-user','99999')")
    pg.reload(wait_until="domcontentloaded"); pg.wait_for_function("!!window.__porsiya")
    pg.evaluate("__porsiya.state.onboarded=true")  # separate empty test profile
    open_add(pg)
    assert not pg.locator("#add-draft").count() and stored(pg)["id"]==d["id"]
    pg.evaluate("sessionStorage.setItem('draft-test-user','12345')")
    pg.clock.set_fixed_time("2026-12-19T01:00:00+05:00")
    pg.reload(wait_until="domcontentloaded"); pg.wait_for_function("!!window.__porsiya")
    open_add(pg)
    assert "Вчера" in pg.locator("#add-draft").inner_text()
    pg.locator("#add-draft-open").dispatch_event("click"); result(pg,5)
    assert "Вчера" in pg.locator(".add-draft-date").inner_text()
    pg.locator("#r-add").dispatch_event("click")
    assert stored(pg) is None
    assert pg.evaluate(f'__porsiya.state.days["{DAY}"].slice(-5).map(e=>e.src)')==["photo"]*5
    assert not pg.evaluate('(__porsiya.state.days["2026-12-19"]||[]).length')

    pg.evaluate("__porsiya.toToday()")
    d=photo_draft(pg, "2026-12-19")
    pg.clock.set_fixed_time("2026-12-20T02:00:00+05:00")
    pg.reload(wait_until="domcontentloaded"); pg.wait_for_function("!!window.__porsiya")
    open_add(pg)
    assert not pg.locator("#add-draft").count() and stored(pg) is None
    assert not errors,errors
    # Strings localize on the open row and in the restored result; reduced motion deletes immediately.
    for lang,title,resume in (("en","Draft","Continue draft"),("uz","Qoralama","Qoralamani davom ettirish"),("kk","Нобай","Нобайды жалғастыру")):
        sub=b.new_context(viewport={"width":320,"height":700},locale=lang,timezone_id="Asia/Tashkent",reduced_motion="reduce")
        sub.route("**/*",route)
        pp=sub.new_page()
        pp.clock.set_fixed_time(NOW)
        fixture = {**d, "at":int(datetime.fromisoformat(NOW).timestamp()*1000)-60_000, "day":DAY, "id":"locale-case"}
        pp.add_init_script(f"localStorage.setItem('{SEED}', {json.dumps(json.dumps(state))}); localStorage.setItem('{DRAFT}', {json.dumps(json.dumps(fixture))});")
        pp.goto(url+"?lang="+lang,wait_until="domcontentloaded")
        pp.wait_for_function("!!window.__porsiya")
        open_add(pp)
        expect(pp.locator("#add-draft-open b")).to_have_text(resume, timeout=10000)
        expect(pp.locator("#add-draft-open")).to_be_visible(timeout=10000)
        pp.locator("#add-draft-open").dispatch_event("click"); result(pp,5)
        expect(pp.locator("#sh-title")).to_have_text(title, timeout=10000)
        pp.locator("#sh-back").dispatch_event("click")
        pp.locator("#add-draft-del").dispatch_event("click")
        assert not pp.locator("#add-draft").count()
        sub.close()
    print("OK: photo/text/barcode, 5 items, edits, timeout, close, back, trash, original day, separate Telegram accounts, no new recognition on restore")
    b.close()
