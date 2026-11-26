# Два аккаунта Telegram на одном телефоне: у каждого свой дневник, ничего не смешивается и не теряется
import json, sys
from playwright.sync_api import sync_playwright
BASE = "http://localhost:8765/"
def stub(uid):
    u = "" if uid is None else f"id:{uid},"
    return """window.Telegram={WebApp:{initData:'',initDataUnsafe:{user:{%sfirst_name:'T'}},platform:'ios',colorScheme:'light',version:'8.0',
 isVersionAtLeast:v=>true,ready(){},expand(){},disableVerticalSwipes(){},setHeaderColor(){},setBackgroundColor(){},setBottomBarColor(){},onEvent(){},offEvent(){},
 BackButton:{onClick(){},offClick(){},show(){},hide(){}},HapticFeedback:{impactOccurred(){},notificationOccurred(){},selectionChanged(){}},contentSafeAreaInset:{top:0},safeAreaInset:{top:0}}};""" % u
ISS = []
def ok(c, m):
    print(("OK   " if c else "FAIL ") + m)
    if not c: ISS.append(m)
def diary(name, n, img=False):
    days = {"2026-11-20": [{"id": f"{name}{i}", "n": f"{name} блюдо {i}", "g": 100, "k": 100, "p": 5, "f": 3, "c": 10, "meal": "lunch", "t": 1, **({"img": "data:image/jpeg;base64," + "A" * 2000} if img else {})} for i in range(n)]}
    return {"v": 2, "onboarded": True, "profile": {"name": name, "sex": "m", "age": 30, "height": 180, "weight": 80, "goal": "keep"}, "days": days, "weights": {}, "my": [], "combos": [], "settings": {}}
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844})
    cur = {"uid": None}
    ctx.route("**/telegram-web-app.js", lambda r: r.fulfill(status=200, content_type="application/javascript", body=stub(cur["uid"])))
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def open_as(uid):
        cur["uid"] = uid; pg.goto(BASE); pg.wait_for_timeout(1300)
        return pg.evaluate("()=>({name:__porsiya.state.profile.name, n:Object.values(__porsiya.state.days).flat().length, onb:__porsiya.state.onboarded, acct:localStorage.getItem('porsiya.acct'), keys:Object.keys(localStorage).sort()})")
    pg.goto(BASE); pg.evaluate("(d)=>{localStorage.clear();localStorage.setItem('porsiya.v1',JSON.stringify(d));localStorage.setItem('porsiya.v1.srv',JSON.stringify({rev:7,dirty:false}));localStorage.setItem('porsiya.v1.st',JSON.stringify({buy:2}))}", diary("Анна", 3, True))
    r = open_as(111); ok(r["name"] == "Анна" and r["n"] == 3 and r["acct"] == "111", f"1 существующий пользователь после обновления: свой дневник на месте {r['name']} {r['n']}")
    r = open_as(111); ok(r["name"] == "Анна" and r["n"] == 3, "2 повторный запуск тем же аккаунтом ничего не трогает")
    r = open_as(222); ok(not r["onb"] and r["n"] == 0 and r["acct"] == "222", f"3 второй аккаунт видит чистое приложение, а не чужой дневник ({r['name']} {r['n']})")
    srv = pg.evaluate("()=>localStorage.getItem('porsiya.v1.srv')"); ok(srv is None, "3б у второго аккаунта нет чужой отметки сервера")
    pg.evaluate("(d)=>{localStorage.setItem('porsiya.v1',JSON.stringify(d));}", diary("Борис", 5))
    r = open_as(111); ok(r["name"] == "Анна" and r["n"] == 3, f"4 вернулись к первому: его дневник ({r['name']} {r['n']})")
    img = pg.evaluate("()=>Object.values(__porsiya.state.days).flat().every(e=>e.img)"); ok(img, "4б миниатюры фото первого аккаунта сохранились")
    sm = pg.evaluate("()=>JSON.parse(localStorage.getItem('porsiya.v1.srv')||'{}').rev"); ok(sm == 7, "4в отметка сервера первого аккаунта вернулась")
    st = pg.evaluate("()=>JSON.parse(localStorage.getItem('porsiya.v1.st')||'{}').buy"); ok(st == 2, "4г счётчики первого аккаунта вернулись")
    r = open_as(222); ok(r["name"] == "Борис" and r["n"] == 5, f"5 снова второй: его дневник ({r['name']} {r['n']})")
    for i in range(6): r = open_as(111 if i % 2 == 0 else 222)
    ok(r["name"] == "Борис" and r["n"] == 5, "6 много переключений туда-обратно")
    r = open_as(111); ok(r["name"] == "Анна" and r["n"] == 3, "6б первый после переключений цел")
    r = open_as(None); ok(r["name"] == "Анна" and r["n"] == 3, "7 без id пользователя (старый Telegram): ничего не трогаем")
    # мало места: прежний дневник уходит без миниатюр, но записи целы
    pg.evaluate("()=>{const big='x'.repeat(1024*1024);let i=0;try{for(;i<20;i++)localStorage.setItem('fill'+i,big)}catch(e){}}")
    pg.evaluate("(d)=>localStorage.setItem('porsiya.v1',JSON.stringify(d))", diary("Анна", 40, True))
    r = open_as(333); ok(r["n"] == 0 and r["acct"] == "333", f"8 мало места: третий аккаунт открылся чистым ({r['n']})")
    pg.evaluate("()=>{for(let i=0;i<20;i++)localStorage.removeItem('fill'+i)}")
    r = open_as(111); ok(r["name"] == "Анна" and r["n"] == 40, f"8б мало места: записи первого целы ({r['n']})")
    pg.goto(BASE + "?demo=1"); pg.wait_for_timeout(1200)
    r = pg.evaluate("()=>localStorage.getItem('porsiya.acct')"); ok(r == "111", "9 демо не меняет аккаунт")
    ok(not errs, "ошибок на странице нет " + "; ".join(errs[:3]))
    b.close()
print("ISSUES", "none" if not ISS else len(ISS))
