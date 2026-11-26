import time
# «Пригласить друга» (2.1.188): строка под Nomi AI в профиле, окно с полоской, состояние 5 из 5, ссылка в Telegram, перевод, вылезания; окно Plus у подарочного Plus
import json, sys
from playwright.sync_api import sync_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
bad = []
def fit(pg, sel):
    return pg.evaluate("(s)=>[...document.querySelectorAll(s+' *')].every(e=>{const r=e.getBoundingClientRect();return r.width==0||(r.left>=-1&&r.right<=innerWidth+1)})", sel)
with sync_playwright() as p:
    b = p.chromium.launch()
    # 1) демо: строка и окно на 4 языках, 2 темы, 2 ширины
    for lang in ["ru", "en", "kk", "uz"]:
      for th, vw in [("light", 390), ("dark", 360)]:
        pg = b.new_page(viewport={"width": vw, "height": 760}, device_scale_factor=2); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(f"http://localhost:8765/?demo=1&lang={lang}"); pg.wait_for_timeout(1700)
        pg.evaluate(f"document.documentElement.dataset.theme='{th}'"); pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click('.tab[data-tab="profile"]'); pg.wait_for_timeout(900)
        row = pg.inner_text("#pr-ref"); 
        order = pg.evaluate("(()=>{const a=document.querySelector('#pr-ai'),r=document.querySelector('#pr-ref');return !!a && a.getBoundingClientRect().bottom < r.getBoundingClientRect().top})()")
        pg.evaluate("document.querySelector('#pr-ref').scrollIntoView({block:'center'})"); pg.wait_for_timeout(300)
        if vw == 390: pg.screenshot(path=f"/tmp/shots/rf_prof_{lang}_{th}.png")
        pg.click("#pr-ref"); pg.wait_for_timeout(900)
        sh = pg.inner_text("#sheet"); f = fit(pg, "#sheet")
        if vw == 390: pg.screenshot(path=f"/tmp/shots/rf_sheet_{lang}_{th}.png")
        pg.click("#rf-go"); pg.wait_for_timeout(500); toast = pg.inner_text("#toast")
        miss = pg.evaluate("(window.NOMI_I18N&&NOMI_I18N.miss)?[...NOMI_I18N.miss].filter(x=>/друг|Plus|Приглаш|Засчит|Отправь|демо/i.test(x)):[]") if lang != "ru" else []
        print(lang, th, vw, "|", row.replace("\n", " / "), "| под AI:", order, "| влезает:", f, "| тост:", toast)
        if not order: bad.append((lang, "не под Nomi AI"))
        if not f: bad.append((lang, th, vw, "вылезает"))
        if "0 из 5" not in sh and lang == "ru": bad.append(("нет 0 из 5", sh))
        if lang in ("en", "uz", "kk") and any(w in sh + row + toast for w in ["Пригласить", "друг", "Отправь", "Засчит"]): bad.append((lang, "не переведено", sh))
        if miss: bad.append((lang, "MISS", miss))
        if errs: bad.append(errs)
        pg.close()
    # 2) настоящий режим (заглушка Telegram + подставной сервер): 2 из 5, 5 из 5, ссылка, окно Plus у подарка и подписки
    TG2 = TG.replace("initData:''", "initData:'query_id=1&user=x&hash=abc'").replace("user:{first_name:'Эдем'", "user:{id:777001,first_name:'Эдем'")
    pg0 = b.new_page(); pg0.goto("http://localhost:8765/?demo=1"); pg0.wait_for_timeout(1500)
    DEMO_STATE = pg0.evaluate("localStorage.getItem('porsiya.demo')"); pg0.close()
    for case in ["n2", "full", "free", "gift", "sub"]:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        me = {"premium": case in ("gift", "sub"), "owner": False, "until": 1797000000000 if case in ("gift", "sub") else 0, "sub": case == "sub", "gift": case == "gift", "limit": 50, "left": 50, "stars": 100, "free": 5, "max": 50, "ready": True,
              "ref": {"n": {"n2": 2, "full": 5}.get(case, 0), "cap": 5, "days": 3}}
        def mkh(me):
          def h(r, *_):
            u = r.request.url
            if "telegram.org" in u: r.fulfill(status=200, content_type="application/javascript", body=TG2); return
            if u.startswith("https://api.test/") or "workers.dev" in u:
                body = json.dumps(me) if u.endswith("/me") or "/me?" in u else ('{"rev":0}' if u.endswith("/diary") else "{}")
                r.fulfill(status=200, content_type="application/json", body=body, headers={"Access-Control-Allow-Origin": "*"}); return
            if "googleapis" in u or "gstatic" in u or "openfoodfacts" in u: r.abort(); return
            r.continue_()
          return h
        pg.route("**/*", mkh(me))
        pg.add_init_script("try{ if(!localStorage.getItem('porsiya.v1.ref')) localStorage.setItem('porsiya.v1.ref', JSON.stringify({n:5,got:1})) }catch(e){}")
        pg.add_init_script("window.NOMI_API='https://api.test'; try{ if(!localStorage.getItem('porsiya.v1')) localStorage.setItem('porsiya.v1', " + json.dumps(DEMO_STATE) + ") }catch(e){}")
        pg.goto("http://localhost:8765/?lang=ru"); pg.wait_for_timeout(2600)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.click('.tab[data-tab="profile"]'); pg.wait_for_timeout(1400)
        if not pg.query_selector("#pr-ref"): bad.append((case, "нет строки")); print(case, "нет строки"); ctx.close(); continue
        row = pg.inner_text("#pr-ref")
        if case in ("n2", "full", "free"):
            pg.click("#pr-ref"); pg.wait_for_timeout(900); sh = pg.inner_text("#sheet")
            on = pg.evaluate("document.querySelectorAll('.ref-bars span.on').length")
            pg.screenshot(path=f"/tmp/shots/rf_{case}.png")
            pg.evaluate("()=>{window.__links=[];Telegram.WebApp.openTelegramLink=(u)=>window.__links.push(u)}")
            pg.click("#rf-go"); pg.wait_for_timeout(400); links = pg.evaluate("window.__links")
            closed = pg.evaluate("!document.querySelector('#rf-go') || !document.querySelector('#sheet').classList.contains('open')")
            pg.wait_for_timeout(1200); t1 = pg.evaluate("document.querySelector('#toast').classList.contains('show')")
            print(case, "| окно закрылось:", closed, "| тоста нет:", not t1)
            if not closed or t1: bad.append((case, "окно/тост", closed, t1))
            print(case, "|", row.replace("\n", " / "), "| полосок", on, "|", links[:1])
            want = {"n2": 2, "full": 5, "free": 0}[case]
            if on != want: bad.append((case, "полоски", on))
            if case == "full" and ("тебе" in row or "вы оба" in sh or "Все 5 друзей засчитаны" not in sh): bad.append((case, "текст 5 из 5", row, sh))
            if case != "full" and ("тебе и другу" not in row or "вы оба" not in sh): bad.append((case, "текст", row, sh))
            if not links or "t.me/share/url" not in links[0] or "start%3Dr777001" not in links[0] or "Nomi%20Plus" not in links[0] or "&text=" in links[0] or not links[0].endswith("%0A%0Ahttps%3A%2F%2Ft.me%2Fnomifit_bot%3Fstart%3Dr777001"): bad.append((case, "ссылка", links))
        else:
            pg.click("#pr-ai"); pg.wait_for_timeout(1000); sh = pg.inner_text("#sheet")
            pg.screenshot(path=f"/tmp/shots/rf_{case}.png", full_page=False)
            print(case, "| окно Plus: Действует", "Действует до" in sh, "| Оплачено", "Оплачено до" in sh, "| Отменить", "Отменить подписку" in sh)
            if case == "gift" and ("Действует до" not in sh or "Отменить подписку" in sh): bad.append((case, sh[-200:]))
            if case == "sub" and ("Оплачено до" not in sh or "Отменить подписку" not in sh): bad.append((case, sh[-200:]))
        # ?plus=1 открывает окно Nomi AI
        if case == "free":
            pg.goto("http://localhost:8765/?plus=1&lang=ru"); pg.wait_for_timeout(3200)
            t = pg.evaluate("(document.querySelector('#sheet.open, #sheet')||{}).innerText||''")
            print("?plus=1 →", "Доступ к Nomi AI" in t)
            if "Доступ к Nomi AI" not in t: bad.append(("plus=1 не открыл окно", t[:80]))
        if errs: bad.append((case, errs))
        ctx.close()
    # 3) окно внутри приложения: друг получил подарок / приглашение принято / владелец; один раз
    for case in ["friend", "inviter", "owner", "en", "wait"]:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        me = {"premium": True, "owner": case == "owner", "until": 0 if case == "owner" else 1797000000000, "sub": False, "gift": case != "owner", "limit": 50, "left": 50, "stars": 100, "free": 5, "max": 50, "ready": True,
              "ref": {"n": 0 if case in ("friend", "wait") else 1, "cap": 5, "days": 3, "got": 1795000000000 if case == "friend" else 0, "wait": 1795000000001 if case == "wait" else 0}}
        if case == "wait": me.update({"premium": False, "gift": False, "until": 0, "limit": 5})
        pg.route("**/*", mkh(me))
        pg.add_init_script("window.NOMI_API='https://api.test'; try{ if(!localStorage.getItem('porsiya.v1')) localStorage.setItem('porsiya.v1', " + json.dumps(DEMO_STATE) + ") }catch(e){}")
        pg.goto("http://localhost:8765/?lang=" + ("en" if case == "en" else "ru")); pg.wait_for_timeout(4200)
        t = pg.evaluate("document.querySelector('#rn-ok') ? document.querySelector('#sheet').innerText : ''"); f = fit(pg, "#sheet")
        pg.screenshot(path=f"/tmp/shots/rn_{case}.png")
        print(case, "|", t.replace("\n", " / ")[:230], "| влезает", f)
        want = {"friend": ["Подарок от друга", "3 дня Nomi Plus в подарок", "до 50 в день", "Действует до"], "inviter": ["Приглашение принято", "+3 дня Nomi Plus", "1 из 5", "Действует до"], "owner": ["Приглашение принято", "Друг уже в Nomi", "1 из 5"], "wait": ["Тебя пригласил друг", "Запиши первое блюдо", "После первой записи включатся 3 дня Nomi Plus в подарок", "Понятно"], "en": ["Invitation accepted", "+3 days of Nomi Plus", "1 of 5", "Active until", "Great"]}[case]
        for w in want:
            if w not in t: bad.append((case, "нет", w, t))
        if case == "owner" and ("Действует до" in t or "+3" in t): bad.append((case, "дата у владельца", t))
        if case in ("friend", "wait") and "Приглашено" in t: bad.append((case, "полоска у друга"))
        if case == "wait" and ("Действует до" in t or "Отлично" in t or "Подарок от друга" in t): bad.append((case, "выглядит как выданный подарок", t))
        if case == "en" and any(x in t for x in ["Друг", "Спасибо", "Приглаш"]): bad.append((case, "не переведено", t))
        if not f: bad.append((case, "вылезает"))
        if t: pg.click("#rn-ok"); pg.wait_for_timeout(700)
        pg.reload(); pg.wait_for_timeout(4200)
        if pg.query_selector("#rn-ok"): bad.append((case, "показано второй раз"))
        if case == "friend":
            # старая отметка от прошлого приглашения (после сброса теста) не мешает показать новое; открытое окно не теряет показ
            pg.evaluate("localStorage.setItem('porsiya.v1.ref', JSON.stringify({n:3,got:1}))"); pg.reload(); pg.wait_for_timeout(1500)
            pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())"); pg.click("#fab"); pg.wait_for_timeout(3500)
            early = bool(pg.query_selector("#rn-ok")); pg.click("#sh-close"); pg.wait_for_timeout(2600)
            late = bool(pg.query_selector("#rn-ok")); print("friend: при открытом окне:", early, "| после закрытия:", late)
            if early or not late: bad.append((case, "повтор после сброса / открытое окно", early, late))
        if errs: bad.append((case, errs))
        ctx.close()
    # 3б) новый телефон (отметок нет): давно закончившийся подарок и старые приглашения не всплывают; свежие двое друзей → «+6 дней»
    now = int(time.time() * 1000)
    for case, ref, prem, want in [("stale_gift", {"n": 0, "got": now - 30 * 86400000, "wait": 0, "last": 0}, False, ""), ("stale_inv", {"n": 3, "got": 0, "wait": 0, "last": now - 20 * 86400000}, False, ""),
                                  ("two_new", {"n": 2, "got": 0, "wait": 0, "last": now - 3600000}, True, "+6 дней Nomi Plus"), ("two_new_en", {"n": 2, "got": 0, "wait": 0, "last": now - 3600000}, True, "+6 days of Nomi Plus")]:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        me = {"premium": prem, "owner": False, "until": now + 6 * 86400000 if prem else now - 27 * 86400000, "sub": False, "gift": prem, "limit": 50 if prem else 5, "left": 5, "stars": 100, "free": 5, "max": 50, "ready": True, "ref": dict(ref, cap=5, days=3)}
        pg.route("**/*", mkh(me))
        pg.add_init_script("window.NOMI_API='https://api.test'; try{ if(!localStorage.getItem('porsiya.v1')) localStorage.setItem('porsiya.v1', " + json.dumps(DEMO_STATE) + ") }catch(e){}")
        pg.goto("http://localhost:8765/?lang=" + ("en" if case.endswith("_en") else "ru")); pg.wait_for_timeout(4200)
        t = pg.evaluate("document.querySelector('#sheet.open #rn-ok') ? document.querySelector('#sheet').innerText : ''")
        print(case, "|", t.replace("\n", " / ")[:160])
        if (want == "" and t) or (want and want not in t): bad.append((case, "ожидалось: " + (want or "без окна"), t))
        if want and t: pg.click("#rn-ok"); pg.wait_for_timeout(1500)
        pg.reload(); pg.wait_for_timeout(4200)
        if pg.query_selector("#sheet.open #rn-ok"): bad.append((case, "окно после перезапуска"))
        if errs: bad.append((case, errs))
        ctx.close()
    # 4) tg.shareMessage: отправлено → окно закрыто и тост; отмена → окно на месте, тоста нет; сервер отказал → старый способ ссылкой
    for case in ["sent", "cancel", "srvfail"]:
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2); pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        me = {"premium": False, "owner": False, "until": 0, "limit": 5, "left": 5, "stars": 100, "free": 5, "max": 50, "ready": True, "ref": {"n": 0, "cap": 5, "days": 3, "got": 0}}
        base = mkh(me)
        def mk2(case, base):
            def h(r, *_):
                if r.request.url.endswith("/share"):
                    r.fulfill(status=502 if case == "srvfail" else 200, content_type="application/json", body='{"error":"share"}' if case == "srvfail" else '{"id":"PID9"}', headers={"Access-Control-Allow-Origin": "*"}); return
                base(r)
            return h
        pg.route("**/*", mk2(case, base))
        pg.add_init_script("window.NOMI_API='https://api.test'; try{ if(!localStorage.getItem('porsiya.v1')) localStorage.setItem('porsiya.v1', " + json.dumps(DEMO_STATE) + ") }catch(e){}")
        pg.goto("http://localhost:8765/?lang=ru"); pg.wait_for_timeout(2600)
        pg.evaluate("document.querySelectorAll('.celeb,.coach,.ach-ban').forEach(e=>e.remove())")
        pg.evaluate("(ok)=>{window.__sm=[];window.__links=[];Telegram.WebApp.shareMessage=(id,cb)=>{window.__sm.push(id);setTimeout(()=>cb(ok),600)};Telegram.WebApp.openTelegramLink=(u)=>window.__links.push(u)}", case != "cancel")
        pg.click('.tab[data-tab="profile"]'); pg.wait_for_timeout(1300); pg.click("#pr-ref"); pg.wait_for_timeout(900)
        pg.click("#rf-go"); pg.wait_for_timeout(300); mid = pg.evaluate("document.querySelector('#toast').classList.contains('show')"); pg.wait_for_timeout(1500)
        sm = pg.evaluate("window.__sm"); links = pg.evaluate("window.__links"); open_ = pg.evaluate("document.querySelector('#sheet').classList.contains('open') && !!document.querySelector('#rf-go')"); toast = pg.evaluate("document.querySelector('#toast').classList.contains('show') ? document.querySelector('#toast').innerText : ''")
        print(case, "| shareMessage:", sm, "| ссылок:", len(links), "| окно открыто:", open_, "| тост:", toast)
        if mid: bad.append((case, "тост раньше времени"))
        if case == "sent" and (sm != ["PID9"] or links or open_ or toast): bad.append((case, sm, links, open_, toast))
        if case == "cancel" and (sm != ["PID9"] or links or not open_ or toast): bad.append((case, sm, links, open_, toast))
        if case == "srvfail" and (sm or len(links) != 1 or "start%3Dr777001" not in links[0] or toast or open_): bad.append((case, sm, links, open_, toast))
        if errs: bad.append((case, errs))
        ctx.close()
    b.close()
print("ISSUES", bad or "none")
