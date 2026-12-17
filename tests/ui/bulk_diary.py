"""Real diary UI: multi-selection, native calendar, atomic changes and undo."""
import json, mimetypes, os
from pathlib import Path
from urllib.parse import unquote, urlparse
from playwright.sync_api import expect, sync_playwright
from move_entry_date import STUB, NOW, TODAY, YESTERDAY, EARLIER, STATE, MEAL, OTHER

ROOT = Path(__file__).resolve().parents[2]
LABELS = {
    "ru": ("Выбрано 3", "Выбрано 3 записи", "Убрать из дневника?"),
    "en": ("Selected 3", "Selected 3 entries", "Remove from diary?"),
    "kk": ("Таңдалды: 3", "Таңдалды: 3 жазба", "Күнделіктен алып тастау керек пе?"),
    "uz": ("Tanlandi: 3", "Tanlandi: 3 ta yozuv", "Kundalikdan olib tashlansinmi?"),
}
CAL_LABELS = {
    "ru": ("Перенести записи", "Перенести на 15 декабря", "Декабрь 2026"),
    "en": ("Move entries", "Move to December 15", "December 2026"),
    "kk": ("Жазбаларды көшіру", "15 желтоқсан күніне көшіру", "Желтоқсан 2026"),
    "uz": ("Yozuvlarni ko‘chirish", "15-dekabr sanasiga ko‘chirish", "Dekabr 2026"),
}
DATE = '[data-date="'+YESTERDAY+'"]'
TEST_ROWS = [
    MEAL,
    dict(MEAL,id="egg",n="Омлет",meal="breakfast",g=130,k=226,p=15.6,f=14,c=9.7,t=MEAL["t"]-21600000),
    dict(MEAL,id="fruit",n="Яблоко",meal="snack",g=140,k=70,p=.4,f=.2,c=17,t=MEAL["t"]+3600000),
    dict(MEAL,id="bread",n="Лепёшка",meal="lunch",g=45,k=122,p=4,f=1,c=24,t=MEAL["t"]+1)
]

def setup(b,lang,width):
    theme = "light" if lang in ("en","kk") else "dark"
    ctx = b.new_context(viewport={"width":width,"height":830},is_mobile=True,has_touch=True,
                        reduced_motion="reduce" if lang=="en" else "no-preference",
                        timezone_id="UTC",color_scheme=theme)
    p = ctx.new_page()
    p.set_default_timeout(7000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    def route(r):
        u=urlparse(r.request.url)
        if u.hostname=="telegram.org": return r.fulfill(content_type="text/javascript",body=STUB.replace("user:{first_name:","user:{id:123456789,first_name:"))
        if u.hostname!="bulk.nomitest.test": return r.abort()
        f=ROOT/(unquote(u.path).lstrip("/") or "index.html")
        if f.is_file(): return r.fulfill(content_type=mimetypes.guess_type(f.name)[0] or "application/octet-stream",body=f.read_bytes())
        return r.fulfill(status=404)
    ctx.route("**/*",route)
    p.clock.set_fixed_time(NOW)
    seed={**STATE,"days":{TODAY:TEST_ROWS,YESTERDAY:[OTHER]},"settings":{"theme":theme,"coachDay":TODAY},
          "my":[dict(id="my1",n="Сохранённый омлет",g=130,k=226,p=15.6,f=14,c=9.7)],
          "combos":[dict(id="c1",n="Набор",items=[MEAL,OTHER])]}
    p.add_init_script("if (!localStorage.getItem('porsiya.v1')) localStorage.setItem('porsiya.v1',"+json.dumps(json.dumps(seed))+");")
    p.goto("http://bulk.nomitest.test/?lang="+lang)
    p.locator('#meals [data-id="plov"]').wait_for()
    return ctx,p,errors

def test(b,lang,width):
    ctx,p,errors=setup(b,lang,width)
    cdp=ctx.new_cdp_session(p)
    selected=p.locator("#meals .item[data-picked]")
    state=lambda:p.evaluate("JSON.parse(JSON.stringify(__porsiya.S()))")
    locations=lambda:p.evaluate("Array.from(document.querySelectorAll('#meals .item')).map(e=>[e.getBoundingClientRect().top,e.offsetHeight])")
    row=lambda s:p.locator('#meals [data-id="'+s+'"]')
    def gesture(id,dx=0,dy=0,delay=440):
        r=row(id);r.scroll_into_view_if_needed()
        box=r.bounding_box()
        # A fully on-screen row may still sit behind the fixed Telegram nav.
        if box["y"]+box["height"]*.5 > 730 or box["y"] < 30:
            r.evaluate("e=>e.scrollIntoView({block:'center',behavior:'instant'})")
            p.wait_for_timeout(140)
            box=r.bounding_box()
        x,y=round(box["x"]+box["width"]*.55),round(box["y"]+box["height"]*.5)
        def touch(t,pts):cdp.send("Input.dispatchTouchEvent",{"type":t,"touchPoints":pts})
        touch("touchStart",[{"x":x,"y":y}])
        if dx or dy:
            for i in range(1,5):
                touch("touchMove",[{"x":round(x+dx*i/4),"y":round(y+dy*i/4)}])
                p.wait_for_timeout(28)
        p.wait_for_timeout(delay)
        touch("touchEnd",[])
        p.wait_for_timeout(120)
    def pick_three():
        p.wait_for_timeout(550)
        gesture("plov")
        assert selected.count()==1
        assert not p.locator("#sheet").evaluate("e=>e.classList.contains('open')")
        row("egg").tap()
        row("fruit").tap()
        assert selected.count()==3
        assert p.locator("#diary-pick-count").inner_text()==LABELS[lang][0]
        assert p.locator("#diary-pick-exit").evaluate("e=>e.getBoundingClientRect().right <= innerWidth")
    assert not p.locator("#diary-pick").evaluate("e=>!e.inert")
    start=state()
    if lang=="ru":
        row("plov").tap()
        assert p.locator("#pe-n").is_visible()
        p.locator("#sh-close").tap()
        gesture("plov",dy=-98)
        assert selected.count()==0
        gesture("plov",dx=-96,delay=410)
        assert selected.count()==0 and row("plov").evaluate("e=>e.parentElement.classList.contains('open')")
        row("plov").tap()
        p.wait_for_timeout(340)
        row("plov").scroll_into_view_if_needed()
        orig=locations()
        gesture("plov")
        assert selected.count()==1 and locations()==orig
        assert not p.locator("#tabbar").evaluate("e=>e.classList.contains('hide')")
        p.locator("#diary-pick-exit").evaluate("e=>e.click()")
        p.wait_for_timeout(210)
        assert selected.count()==0 and locations()==orig
    pick_three()
    p.locator("#diary-pick-move").tap()
    expect(p.locator("#sh-title")).to_have_text(CAL_LABELS[lang][0])
    expect(p.locator("#pe-move-month")).to_have_text(CAL_LABELS[lang][2])
    assert p.locator(DATE).is_enabled()
    assert p.locator('[data-date="'+TODAY+'"]').is_disabled()
    assert p.locator('[data-date="2026-12-17"]').is_disabled()
    p.locator("#pe-move-prev").tap()
    assert p.locator('[data-date="2026-11-02"]').is_disabled()
    assert p.locator('[data-date="2026-11-03"]').is_enabled()
    p.locator("#pe-move-next").tap()
    p.locator(DATE).tap()
    assert p.locator(DATE).get_attribute("aria-pressed")=="true"
    expect(p.locator("#pe-move-go")).to_have_text(CAL_LABELS[lang][1])
    p.locator("#sh-close").tap()
    assert state()["days"]==start["days"] and selected.count()==3
    p.locator("#diary-pick-move").tap()
    p.locator(DATE).tap()
    p.locator("#pe-move-go").evaluate("e=>{e.click();e.click()}")
    out=state()
    originals={e["id"]:e for e in start["days"][TODAY]}
    assert [e["id"] for e in out["days"][TODAY]]==["bread"]
    after={e["id"]:e for e in out["days"][YESTERDAY]}
    assert set(after)=={"soup","plov","fruit","egg"}
    for i in ("plov","fruit","egg"):
        assert after[i]=={**originals[i],"t":originals[i]["t"]-86400000}
    assert out["my"]==start["my"] and out["combos"]==start["combos"]
    assert out["diaryStart"]==start["diaryStart"]
    assert selected.count()==0
    if lang=="ru":
        # The second phone kept the old dates and added another entry. Merge
        # against the shared state and keep each moved id exactly once.
        result=p.evaluate("""([base,moved,from,to])=>{
          const P=__porsiya, old=structuredClone(base);
          P.sm.b=P.svFp(base);
          old.days[from].push({...old.days[from][0],id:'other-phone'});
          return [P.svMerge(moved,old),P.svMerge(old,moved)].map(s=>{
            return [Object.values(s.days).flat().filter(e=>e.id==='egg').length,
             s.days[to].some(e=>e.id==='egg'),s.days[from].some(e=>e.id==='other-phone')];
          });
        }""",[start,out,TODAY,YESTERDAY])
        assert result==[[1,True,True],[1,True,True]]
    p.locator("#t-undo").evaluate("e=>{e.click();e.click()}")
    same=lambda a,b: {k:sorted(v,key=lambda x:x["id"]) for k,v in a.items()}=={k:sorted(v,key=lambda x:x["id"]) for k,v in b.items()}
    assert same(state()["days"],start["days"])
    # Past-to-today is allowed even when today was disabled as the source.
    p.locator('#week [data-k="'+YESTERDAY+'"]').evaluate("e=>e.click()")
    row("soup").press("Shift+Space")
    p.locator("#diary-pick-move").tap()
    expect(p.locator('[data-date="'+TODAY+'"]')).to_be_enabled()
    expect(p.locator(DATE)).to_be_disabled()
    p.locator('[data-date="'+TODAY+'"]').tap()
    p.locator("#pe-move-go").tap()
    assert "soup" in [e["id"] for e in state()["days"][TODAY]]
    p.locator("#t-undo").tap()
    assert same(state()["days"],start["days"])
    p.locator('#week [data-k="'+TODAY+'"]').evaluate("e=>e.click()")
    pick_three()
    p.locator("#diary-pick-del").tap()
    expect(p.locator("#sh-title")).to_have_text(LABELS[lang][2])
    expect(p.locator(".diary-pick-question p")).to_have_text(LABELS[lang][1])
    expect(p.locator(".diary-pick-question p")).to_be_visible()
    p.locator("#dp-cancel").tap()
    assert same(state()["days"],start["days"]) and selected.count()==3
    p.locator("#diary-pick-del").tap()
    p.locator("#dp-delete").evaluate("e=>{e.click();e.click()}")
    assert [e["id"] for e in state()["days"][TODAY]]==["bread"]
    assert state()["my"]==start["my"] and state()["combos"]==start["combos"]
    p.locator("#t-undo").tap()
    assert same(state()["days"],start["days"]) and selected.count()==0
    if lang=="ru":
        pick_three()
        p.locator("#diary-pick-del").tap()
        # Simulate a conflicting update after opening the confirmation.
        p.evaluate("d=>{__porsiya.S().days[d].find(e=>e.id==='egg').g+=5}",TODAY)
        p.locator("#dp-delete").tap()
        assert len(state()["days"][TODAY])==4 and selected.count()==0
        pick_three()
        p.locator('#week [data-k="'+YESTERDAY+'"]').evaluate("e=>e.click()")
        assert selected.count()==0 and not p.locator("#diary-pick").evaluate("e=>!e.inert")
        p.reload()
        assert selected.count()==0
    assert not errors,errors
    ctx.close()
    print(lang,width,"bulk selection, calendar, move, delete and undo PASS",flush=True)

if __name__=="__main__":
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get("NOMI_CHROMIUM"),args=["--no-sandbox","--no-zygote","--disable-gpu"])
        for lang,width in (("ru",390),("en",320),("kk",360),("uz",360)): test(b,lang,width)
        b.close()
    print("ISSUES none")
