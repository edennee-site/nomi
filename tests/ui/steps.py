# «Первые шаги» новичка (2.1.215): демо-анкета включает карточку, шаги отмечаются сами, «Всё готово» с хлопушкой, «Приступить» убирает навсегда,
# поддержание = одна карточка, у старых пользователей карточки нет, карточка «Поставь цель» на главной не дублируется. python3 steps.py
import json
from playwright.sync_api import sync_playwright
TG = open("/home/claude/ptest/t5.py").read().split('TG_STUB="""')[1].split('"""')[0]
bad = []; ok = lambda c, m: print("ok" if c else "BAD", m) or (None if c else bad.append(m))
def prof(goal): return {"name": "Аня", "sex": "f", "age": 27, "height": 165, "weight": 68, "goal": goal, "steps": 0, "train": {"n": 0, "min": 60, "type": "strength"}, "manual": {"on": False, "k": 0, "p": 0, "f": 0, "c": 0}}
def st(goal, plan=False, fs=True, food=False):
    s = {"v": 1, "onboarded": True, "profile": prof(goal), "days": {}, "weights": {"2026-11-26": 68}, "settings": {"carry": True}}
    if fs: s["settings"]["fs"] = {"at": "2026-11-26"}
    if plan: s["plan"] = {"type": "lose", "start": 68, "startDate": "2026-11-26", "target": 60, "pace": 1}
    if food: s["days"]["2026-11-26"] = [{"id": "e1", "n": "Гречка", "g": 200, "k": 220, "p": 8, "f": 2, "c": 42, "meal": "lunch", "t": 1764146400000}]
    return s
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []
    def page(state=None, url="http://localhost:8765/?lang=ru"):
        c = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, timezone_id="Asia/Tashkent"); pg = c.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/*", lambda r: r.fulfill(status=200, content_type="application/javascript", body=TG) if "telegram.org" in r.request.url else (r.abort() if ("workers.dev" in r.request.url or "gstatic" in r.request.url) else r.continue_()))
        if state is not None: pg.add_init_script(f"if(!sessionStorage.getItem('x')){{sessionStorage.setItem('x',1);localStorage.setItem('porsiya.v1', {json.dumps(json.dumps(state))});}}")
        pg.clock.install(time="2026-11-26T14:00:00+05:00"); pg.goto(url); pg.wait_for_timeout(1800); return pg
    txt = lambda pg: pg.evaluate("(document.querySelector('#t-steps')||{}).innerText||''")
    goalcta = lambda pg: pg.evaluate("!!document.querySelector('#t-goal .goal-cta')")
    # 1. похудение без цели
    pg = page(st("lose")); t = txt(pg)
    ok("Первые шаги" in t and "0 из 2" in t and "Поставь цель" in t, "без цели: 0 из 2"); ok(not goalcta(pg), "без цели: карточка «Поставь цель» на главной не дублируется")
    # цель появилась → 1 из 2
    pg.evaluate("window._box=document.querySelector('#t-steps .stp');__porsiya.state.plan={type:'lose',start:68,startDate:'2026-11-26',target:60,pace:1};__porsiya.save();__porsiya.refreshAll()"); pg.wait_for_timeout(500)
    ok(pg.evaluate("window._box===document.querySelector('#t-steps .stp')"), "цель: карточка обновлена на месте, без перерисовки")
    ok(pg.evaluate("!!document.querySelector('#stp-goal.done.tick')"), "цель: галочка появилась с анимацией")
    ok(pg.evaluate("document.querySelector('.stp-bar i').style.width") == "50%", "цель: полоска 50% (плавно)")
    ok("Рассчитаем норму" in txt(pg) and txt(pg).count("Nomi") == 1, "подписи не начинаются обе с Nomi")
    ok("1 из 2" in txt(pg), "цель поставлена: 1 из 2")
    # нажатие на шаг еды открывает «Добавить еду»
    pg.click("#stp-food"); pg.wait_for_timeout(700); ok(pg.evaluate("!!document.querySelector('#sheet.open')"), "шаг еды открывает окно"); pg.keyboard.press("Escape"); pg.evaluate("document.querySelector('#scrim')&&document.querySelector('#scrim').click()"); pg.wait_for_timeout(600)
    # еда записана → «Всё готово» с анимацией
    pg.evaluate("__porsiya.state.days['2026-11-26']=[{id:'e1',n:'Гречка',g:200,k:220,p:8,f:2,c:42,meal:'lunch',t:Date.now()}];__porsiya.save();__porsiya.show('today',{force:true})"); pg.wait_for_timeout(300)
    t = txt(pg); ok("Всё готово" in t and "Приступить" in t, "оба шага: «Всё готово»")
    ok(pg.evaluate("!!document.querySelector('#t-steps .stp.pop')"), "переход к «Всё готово» с анимацией")
    ok(pg.evaluate("getComputedStyle(document.querySelector('.stp-emo')).visibility") == "visible", "без сети виден обычный 🎉")
    pg.screenshot(path="/tmp/stp_done.png")
    pg.click("#stp-go"); pg.wait_for_timeout(900); ok(txt(pg) == "", "«Приступить» убирает карточку")
    pg.reload(); pg.wait_for_timeout(1800); ok(txt(pg) == "", "после перезапуска карточки нет"); ok(pg.evaluate("__porsiya.state.settings.fs.done") == 1, "отметка done сохранена")
    # 2. цель уже есть из анкеты
    pg = page(st("lose", plan=True)); ok("1 из 2" in txt(pg), "цель из анкеты: сразу 1 из 2"); pg.screenshot(path="/tmp/stp_1.png")
    # 3. поддержание
    pg = page(st("keep")); t = txt(pg); ok("Запиши первый приём пищи" in t and "из 2" not in t and "Добавить еду" in t, "поддержание: одна карточка"); ok(not goalcta(pg), "поддержание: нет «Поставь цель» на главной")
    pg.screenshot(path="/tmp/stp_keep.png")
    pg.evaluate("__porsiya.state.days['2026-11-26']=[{id:'e1',n:'Гречка',g:200,k:220,p:8,f:2,c:42,meal:'lunch',t:Date.now()}];__porsiya.save();__porsiya.show('today',{force:true})"); pg.wait_for_timeout(300)
    ok(txt(pg) == "", "поддержание: после записи карточка исчезла")
    pg.evaluate("__porsiya.show('profile')"); pg.wait_for_timeout(500); ok("При поддержании не нужна" in pg.inner_text("#pr-plan"), "профиль: «При поддержании не нужна»")
    # 4. старый пользователь без отметки
    pg = page(st("lose", fs=False)); ok(txt(pg) == "", "старый пользователь: карточки нет"); ok(goalcta(pg), "старый пользователь: «Поставь цель» на месте")
    # 5. английский
    pg = page(st("lose", plan=True), "http://localhost:8765/?lang=en"); t = txt(pg); ok("First steps" in t and "Log your first meal" in t, "английский: " + t.replace("\n", " | ")[:90])
    # 6. демо-ссылка: анкета, после неё карточка
    pg = page(None, "http://localhost:8765/?demo=steps&lang=ru")
    ok(pg.evaluate("!!document.querySelector('#ob-next')"), "демо: открылась анкета")
    pg.click('[data-goal="lose"]'); pg.wait_for_timeout(300)
    for i in range(12):
        n = pg.query_selector("#ob-next")
        if not n: break
        n.click(); pg.wait_for_timeout(700)
    pg.get_by_role("button", name="Начать").click(); pg.wait_for_timeout(1500); t = txt(pg); ok("Первые шаги" in t, "демо: после анкеты «Первые шаги» (" + t.replace("\n", " | ")[:60] + ")")
    pg.screenshot(path="/tmp/stp_demo.png")
    b.close()
ok(not errs, "ошибки: " + str(errs[:3]))
print("ISSUES", "none" if not bad else bad)
