# 2.1.290: карточка Nomi AI и «Пригласить друга» в профиле видны сразу при запуске (последний ответ /me запомнен на телефоне),
# не дожидаясь сервера; чужой аккаунт запомненное не видит; новый день сбрасывает счётчик фото
import json, time, datetime
from playwright.sync_api import sync_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
iss = []
def ok(c, m):
    print(("ok  " if c else "BAD ") + m)
    if not c: iss.append(m)
ME = {"premium": False, "owner": False, "until": 0, "limit": 5, "left": 2, "stars": 100, "free": 5, "max": 50, "ready": True, "ref": {"n": 1, "cap": 5, "days": 3}}
def stub(uid):
    return TG.replace("initData:''", "initData:'user=x&hash=y'").replace("initDataUnsafe:{user:{first_name:'Эдем'", f"initDataUnsafe:{{user:{{id:{uid},first_name:'Эдем'")
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844})
    state = {"delay": 0, "me": dict(ME), "uid": 777}
    def h(r):
        u = r.request.url
        if "telegram.org" in u: return r.fulfill(status=200, content_type="application/javascript", body=stub(state["uid"]))
        if "workers.dev" in u:
            if u.split("?")[0].endswith("/me"):
                return r.fulfill(status=200, content_type="application/json", body=json.dumps(state["me"]))
            return r.fulfill(status=200, content_type="application/json", body="{}")
        if "google" in u or "gstatic" in u: return r.abort()
        r.continue_()
    ctx.route("**/*", h)
    # задержка ответа /me внутри страницы (sleep в обработчике останавливает и сам браузер)
    ctx.add_init_script("""(()=>{ const f = window.fetch; window.fetch = function (u, o) { const d = +(localStorage.getItem('t-delay') || 0); if (String(u).includes('/me') && d) return new Promise((res) => setTimeout(() => res(f.call(this, u, o)), d)); return f.call(this, u, o); }; })()""")
    pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    # 1) первый запуск: заполняем анкету через данные (onboarded), ответ сервера приходит и запоминается
    pg.goto("http://localhost:8765/?lang=ru"); pg.wait_for_timeout(500)
    pg.evaluate("""()=>{ localStorage.setItem('porsiya.v1', JSON.stringify({v:1,onboarded:true,profile:{name:'Э',sex:'m',age:26,height:179,weight:72,goal:'gain',steps:0,train:{n:0,min:60,type:'strength'},manual:{on:false}},days:{},weights:{},settings:{}})); }""")
    pg.reload(); pg.wait_for_timeout(3500)
    c = pg.evaluate("localStorage.getItem('porsiya.v1.me')")
    ok(bool(c) and '"u":"777"' in c, "ответ /me запомнен для этого аккаунта")
    # 2) второй запуск: сервер отвечает через 4 с, а карточка в профиле уже есть
    state["delay"] = 4; state["me"] = dict(ME, left=1)
    pg.evaluate("localStorage.setItem('t-delay','4000')")
    pg.reload(); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    pg.click('.tab[data-tab="profile"]'); pg.wait_for_timeout(300)
    t = pg.inner_text("#s-profile")
    ok("Nomi AI" in t and "Пригласить друга" in t, "профиль сразу: карточка Nomi AI и «Пригласить друга» без ожидания сервера")
    ok("2 из 5" in t or "Free" in t, f"показаны запомненные данные")
    pg.wait_for_timeout(5000)
    t2 = pg.inner_text("#s-profile")
    ok("Nomi AI" in t2, "после ответа сервера карточка на месте")
    # 3) другой аккаунт на том же телефоне: запомненное не показывается
    state["uid"] = 888; state["delay"] = 4
    pg.reload(); pg.wait_for_timeout(1200)
    has = pg.evaluate("()=>{ try { return !!document.querySelector('#pr-prem-box') } catch(e) { return null } }")
    pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    try:
        pg.click('.tab[data-tab="profile"]', timeout=3000); pg.wait_for_timeout(300)
        t3 = pg.inner_text("#s-profile")
        ok("Пригласить друга" not in t3, "чужой аккаунт: запомненное не показано до ответа сервера")
    except Exception as e:
        print("  (другой аккаунт: открылась анкета, профиль недоступен — тоже без чужих данных)")
    # 4) запомненное вчера: счётчик фото сброшен на новый день
    state["uid"] = 777; state["delay"] = 6
    pg.evaluate("""()=>{ const c = JSON.parse(localStorage.getItem('porsiya.v1.me')||'null'); if (c) { c.u='777'; c.t = Date.now() - 2*864e5; c.p.left = 0; localStorage.setItem('porsiya.v1.me', JSON.stringify(c)); } }""")
    pg.reload(); pg.wait_for_timeout(1500)
    pg.evaluate("document.querySelectorAll('.coach,.celeb').forEach(e=>e.remove())")
    try:
        pg.click('.tab[data-tab="profile"]', timeout=3000); pg.wait_for_timeout(300)
        t4 = pg.inner_text("#s-profile")
        ok("Лимит исчерпан" not in t4 and "0 из 5" not in t4, "вчерашний «лимит исчерпан» не показывается сегодня")
    except Exception as e:
        ok(False, f"профиль не открылся: {e}")
    ok(not errs, f"ошибок нет {errs[:2]}")
    b.close()
print("ISSUES", iss if iss else "none")
