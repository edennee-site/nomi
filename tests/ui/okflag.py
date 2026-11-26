# Отметка Nomi AI «можно советовать» (ok) доходит от ответа сервера до записи в дневнике и сбрасывается при правке названия.
import json
from playwright.sync_api import sync_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
ITEMS = [{"name": "Том ям", "category": "soup", "grams": 300, "kcal": 180, "protein": 12, "fat": 8, "carbs": 14, "ok": True}, {"name": "Десерт дня", "category": "dish", "grams": 120, "kcal": 200, "protein": 12, "fat": 6, "carbs": 24, "ok": False}, {"name": "Гречка", "category": "grain", "grams": 200, "kcal": 220, "protein": 8, "fat": 2, "carbs": 46}]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True).new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    def h(r):
        u = r.request.url
        if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=TG)
        if "googleapis" in u or "gstatic" in u: return r.abort()
        if u.endswith("/recognize"): return r.fulfill(status=200, content_type="application/json", body=json.dumps({"items": ITEMS}))
        if u.endswith("/me") or u.endswith("/sync") or u.endswith("/log"): return r.fulfill(status=200, content_type="application/json", body="{}")
        r.continue_()
    pg.route("**/*", h); pg.goto("http://localhost:8765/?demo=1&lang=ru"); pg.wait_for_timeout(1500)
    pg.evaluate("if(!Telegram.WebApp.initData) Telegram.WebApp.initData='x=1'")
    bad = []
    def add(edit=False):
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove()); __porsiya.openAdd()"); pg.wait_for_timeout(700)
        pg.click("#h-txt"); pg.wait_for_timeout(600); pg.fill("#t-in", "том ям, десерт, гречка"); pg.click("#p-re"); pg.wait_for_timeout(1500)
        if edit:
            pg.evaluate("(()=>{const i=document.querySelector('[data-name=\"0\"]'); i.value='Том ям острый'; i.dispatchEvent(new Event('input',{bubbles:true}))})()"); pg.wait_for_timeout(300)
        pg.evaluate("document.querySelector('#p-add, #sh-foot .btn').click()"); pg.wait_for_timeout(1200)
    add()
    get = "(()=>{const S=__porsiya.state; return Object.values(S.days).flat().filter(e=>e.src==='text').map(e=>[e.n,e.ok===undefined?null:e.ok])})()"
    got = dict(pg.evaluate(get)); print(got)
    if got.get("Том ям") != 1: bad.append(("ok:true не дошло", got))
    if got.get("Десерт дня") != 0: bad.append(("ok:false не дошло", got))
    if got.get("Гречка") is not None: bad.append(("без отметки должна быть пустая", got))
    g = lambda n, ok: pg.evaluate("([n,ok])=>__porsiya.goodFood(n,[{ok:ok===null?undefined:ok}],{k:170,p:10,f:5,c:20})", [n, ok])
    if not g("Том ям", got.get("Том ям")): bad.append("Том ям с отметкой должен советоваться")
    if g("Десерт дня", got.get("Десерт дня")): bad.append("Десерт дня не должен советоваться")
    if g("Том ям", None): bad.append("Том ям без отметки не должен советоваться")
    add(True); got2 = dict(pg.evaluate(get)); print(got2)
    if got2.get("Том ям острый", "нет") is not None: bad.append(("после правки названия отметка должна сброситься", got2))
    if errs: bad.append(errs)
    print("ISSUES", bad or "none")
